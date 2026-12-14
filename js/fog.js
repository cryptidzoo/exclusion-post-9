/* From day 3 the fog rolls in off the forest every day.
   Each morning starts fairly clear. Some time between 09:00 and 10:00 (it differs from day to day) a bank of fog
   comes in from one side: low, slow-drifting banks of white roll across the ground toward the base and past it,
   and the air thickens behind them until you see a fraction as far. It stays through the evening and the night.
   Every client works it out from the day, the seed and the clock, so everyone sees the same fog. */
(function (EP) {
  'use strict';
  const F = {}, N = 52, SPAN = 52;
  const _white = new THREE.Color(1, 1, 1);
  let sprites = null, lastDay = -1, said = false, texs = null;
  /* a bank of fog: dozens of soft overlapping puffs of different sizes, a few thin wisps through it, densest along
     the bottom where it lies on the ground */
  function blobTex(seed) {
    const r = EP.RNG(EP.hash(11, 'fogtex', seed)), c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
    for (let k = 0; k < 46; k++) {
      const x = 30 + r.range(0, 196), y = 56 + r.range(-26, 34), rad = r.range(12, 42) * (1 - Math.abs(x - 128) / 300), gr = g.createRadialGradient(x, y, 0, x, y, rad);
      const a = 0.16 + r.range(0, 0.18) + (y > 70 ? 0.08 : 0);
      gr.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')'); gr.addColorStop(0.6, 'rgba(255,255,255,' + (a * 0.4).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
    }
    for (let k = 0; k < 18; k++) { const y = r.range(40, 100), x0 = r.range(10, 120), w = r.range(60, 130); const gr = g.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.09)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x0, y, w, r.range(2, 6)); }
    // fade every edge out so a bank never shows a hard border
    const id = g.getImageData(0, 0, 256, 128), d = id.data;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 256; x++) { const e = Math.min(1, x / 40, (255 - x) / 40, y / 34, (127 - y) / 18); d[(y * 256 + x) * 4 + 3] *= Math.max(0, e); }
    g.putImageData(id, 0, 0);
    return new THREE.CanvasTexture(c);
  }
  function build() {
    texs = [0, 1, 2, 3, 4].map(blobTex); sprites = [];
    for (let i = 0; i < N; i++) {
      const m = new THREE.SpriteMaterial({ map: texs[i % texs.length], color: 0xb8c0b8, transparent: true, opacity: 0, depthWrite: false, fog: false });
      const s = new THREE.Sprite(m), low = i % 3 !== 0, sz = low ? 14 + Math.random() * 16 : 24 + Math.random() * 22; s.scale.set(sz, sz * (low ? 0.34 : 0.5), 1); s.visible = false; EP.world.scene.add(s);
      sprites.push({ s, m, ox: (Math.random() * 2 - 1) * SPAN, oz: (Math.random() * 2 - 1) * SPAN, y: low ? 0.5 + Math.random() * 1.8 : 2.5 + Math.random() * 4, op: low ? 0.6 + Math.random() * 0.35 : 0.35 + Math.random() * 0.25, ph: Math.random() * 6, sp: 0.7 + Math.random() * 0.7 });
    }
  }
  // how far the fog has come in today: 0 clear, 1 fully in
  function ramp(S) {
    if (!S || S.day < 3) return 0;
    if (S.ph === 'dawn') return 1;
    if (S.ph !== 'day') return 0.15;
    const r = EP.RNG(EP.hash(S.seed || 1, 'fog', S.day)), start = 540 + r.range(0, 60), len = 50;
    return EP.clamp(((S.clock || 480) - start) / len, 0, 1);
  }
  F.ramp = ramp;
  F.windDir = (S) => { const r = EP.RNG(EP.hash((S && S.seed) || 1, 'fogw', (S && S.day) || 3)), a = r.range(0, Math.PI * 2); return [Math.sin(a), Math.cos(a)]; };
  // extra density on top of the day's weather
  F.extra = (S) => { const k = ramp(S), d = EP.clamp((k - 0.35) / 0.65, 0, 1); return d * (0.022 + Math.min(0.016, Math.max(0, (S ? S.day : 3) - 3) * 0.003)); };
  F.update = (S, dt, clear) => {
    if (!EP.world || !EP.world.scene) return;
    if (!sprites) build();
    const k = ramp(S), P = EP.player, under = P.y < -3, W = EP.world;
    if (S && S.day !== lastDay) { lastDay = S.day; said = false; }
    if (S && S.ph === 'day' && S.day >= 3 && k > 0.01 && k < 0.5 && !said) { said = true; EP.fx.toast('Fog is rolling in off the forest.', 'warn', 4000); }
    const [wx, wz] = F.windDir(S), sp = 1.1, sev = S ? EP.clamp((S.day - 2) / 9, 0, 1) : 0, front = -SPAN + k * (SPAN * 2.4);
    const col = W.scene.fog ? W.scene.fog.color : null, now = performance.now() / 1000;
    sprites.forEach((q) => {
      // drift with the wind, wrapping round the player so the banks never run out
      q.ox += wx * sp * q.sp * dt; q.oz += wz * sp * q.sp * dt;
      if (q.ox > SPAN) q.ox -= SPAN * 2; if (q.ox < -SPAN) q.ox += SPAN * 2; if (q.oz > SPAN) q.oz -= SPAN * 2; if (q.oz < -SPAN) q.oz += SPAN * 2;
      const d = Math.hypot(q.ox, q.oz), along = q.ox * wx + q.oz * wz;
      // the bank comes in from upwind: nothing downwind of its front edge yet
      const inFront = EP.clamp((front - along) / 12, 0, 1), near = EP.clamp((d - 4) / 8, 0, 1), far = EP.clamp((SPAN - d) / 10, 0, 1);
      const op = under || clear || k <= 0 || (EP.rb && EP.rb.zoneAt && EP.rb.zoneAt(P.x, P.z, P.y)) ? 0 : q.op * (0.45 + sev * 0.75) * Math.min(1, k * 1.6) * inFront * near * far * (0.8 + Math.sin(now * 0.4 + q.ph) * 0.2);
      q.s.visible = op > 0.01; q.m.opacity = op;
      if (q.s.visible) { q.s.position.set(P.x + q.ox, q.y + Math.sin(now * 0.3 + q.ph) * 0.2, P.z + q.oz); if (col) q.m.color.copy(col).lerp(_white, 0.22).multiplyScalar(1.12); }
    });
  };
  EP.fogRoll = F;
})(window.EP);
