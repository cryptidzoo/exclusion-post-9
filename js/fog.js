/* From day 3 the fog rolls in off the forest every day.
   Each morning starts fairly clear. Some time between 09:00 and 10:00 (it differs from day to day) a bank of fog
   comes in from one side: low, slow-drifting banks of white roll across the ground toward the base and past it,
   and the air thickens behind them until you see a fraction as far. It stays through the evening and the night.
   Every client works it out from the day, the seed and the clock, so everyone sees the same fog. */
(function (EP) {
  'use strict';
  const F = {}, N = 28, SPAN = 46;
  let sprites = null, lastDay = -1, said = false, tex = null;
  function blobTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let k = 0; k < 7; k++) {
      const x = 40 + Math.random() * 48, y = 44 + Math.random() * 40, r = 26 + Math.random() * 30, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
    const t = new THREE.CanvasTexture(c); return t;
  }
  function build() {
    tex = blobTex(); sprites = [];
    for (let i = 0; i < N; i++) {
      const m = new THREE.SpriteMaterial({ map: tex, color: 0xb8c0b8, transparent: true, opacity: 0, depthWrite: false, fog: true });
      const s = new THREE.Sprite(m); const sz = 14 + Math.random() * 14; s.scale.set(sz, sz * 0.38, 1); s.visible = false; EP.world.scene.add(s);
      sprites.push({ s, m, ox: (Math.random() * 2 - 1) * SPAN, oz: (Math.random() * 2 - 1) * SPAN, y: 0.6 + Math.random() * 2.2, op: 0.25 + Math.random() * 0.3, ph: Math.random() * 6 });
    }
  }
  // how far the fog has come in today: 0 clear, 1 fully in
  function ramp(S) {
    if (!S || S.day < 3) return 0;
    if (S.ph === 'evening' || S.ph === 'night') return 1;
    if (S.ph === 'dawn') return 0.6;
    if (S.ph !== 'day') return 0.15;
    const r = EP.RNG(EP.hash(S.seed || 1, 'fog', S.day)), start = 540 + r.range(0, 60), len = 50;
    return EP.clamp(((S.clock || 480) - start) / len, 0, 1);
  }
  F.windDir = (S) => { const r = EP.RNG(EP.hash((S && S.seed) || 1, 'fogw', (S && S.day) || 3)), a = r.range(0, Math.PI * 2); return [Math.sin(a), Math.cos(a)]; };
  // extra density on top of the day's weather
  F.extra = (S) => { const k = ramp(S), d = EP.clamp((k - 0.35) / 0.65, 0, 1); return d * (0.022 + Math.min(0.016, Math.max(0, (S ? S.day : 3) - 3) * 0.003)); };
  F.update = (S, dt) => {
    if (!EP.world || !EP.world.scene) return;
    if (!sprites) build();
    const k = ramp(S), P = EP.player, under = P.y < -3, W = EP.world;
    if (S && S.day !== lastDay) { lastDay = S.day; said = false; }
    if (S && S.ph === 'day' && S.day >= 3 && k > 0.01 && k < 0.5 && !said) { said = true; EP.fx.toast('Fog is rolling in off the forest.', 'warn', 4000); }
    const [wx, wz] = F.windDir(S), sp = 1.1, front = -SPAN + k * (SPAN * 2.4);
    const col = W.scene.fog ? W.scene.fog.color : null, now = performance.now() / 1000;
    sprites.forEach((q) => {
      // drift with the wind, wrapping round the player so the banks never run out
      q.ox += wx * sp * dt; q.oz += wz * sp * dt;
      if (q.ox > SPAN) q.ox -= SPAN * 2; if (q.ox < -SPAN) q.ox += SPAN * 2; if (q.oz > SPAN) q.oz -= SPAN * 2; if (q.oz < -SPAN) q.oz += SPAN * 2;
      const d = Math.hypot(q.ox, q.oz), along = q.ox * wx + q.oz * wz;
      // the bank comes in from upwind: nothing downwind of its front edge yet
      const inFront = EP.clamp((front - along) / 12, 0, 1), near = EP.clamp((d - 4) / 8, 0, 1), far = EP.clamp((SPAN - d) / 10, 0, 1);
      const op = under || k <= 0 ? 0 : q.op * Math.min(1, k * 1.6) * inFront * near * far * (0.85 + Math.sin(now * 0.4 + q.ph) * 0.15);
      q.s.visible = op > 0.01; q.m.opacity = op;
      if (q.s.visible) { q.s.position.set(P.x + q.ox, q.y + Math.sin(now * 0.3 + q.ph) * 0.2, P.z + q.oz); if (col) q.m.color.copy(col).multiplyScalar(1.9); }
    });
  };
  EP.fogRoll = F;
})(window.EP);
