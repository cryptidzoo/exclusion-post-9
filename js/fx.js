/* Screen effects: film grain, damage, lightning, toasts, subtitles, drunk wobble, stress distortion */
(function (EP) {
  'use strict';
  const $ = EP.$;
  let grainCtx, grainImg, grainOn = EP.store.get('grain2', false); // the crackling grain is gone by default: the fog does the work now
  let dmgT = 0, flashT = 0, wobble = 0, wobbleT = 0, stress = 0;
  let subtitleTimer = 0;

  function init() {
    const g = $('grain');
    g.width = 220; g.height = 140;
    grainCtx = g.getContext('2d');
    grainImg = grainCtx.createImageData(g.width, g.height);
    g.style.display = grainOn ? '' : 'none';
    document.body.classList.toggle('newlook', !oldOn);
  }
  /* the old, worn look (Julian): a warm faded grade, dirt and a hair on the lens, dust and scratches flicking
     past like old film, and a heavier vignette. A canvas over the view, no filter on the 3D picture itself */
  let oldOn = EP.store.get('old1', true), aged = null, ax = null, lens = null, ageT = 0, scr = [];
  function lensDirt(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); const R = Math.random;
    for (let i = 0; i < 26; i++) { const px = R() * w, py = R() * h, r = 6 + R() * 40, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, `rgba(60,48,30,${(0.05 + R() * 0.1).toFixed(2)})`); g.addColorStop(1, 'rgba(60,48,30,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); }
    x.strokeStyle = 'rgba(20,16,10,.35)'; x.lineWidth = 0.8; // a hair caught at the edge
    x.beginPath(); let hx = w * (0.82 + R() * 0.1), hy = h * 0.9; x.moveTo(hx, hy); for (let i = 0; i < 6; i++) { hx += (R() - 0.6) * 18; hy -= 6 + R() * 10; x.quadraticCurveTo(hx + (R() - 0.5) * 20, hy + 5, hx, hy); } x.stroke();
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(30,24,16,${(0.15 + R() * 0.3).toFixed(2)})`; x.fillRect(R() * w, R() * h, 1 + R() * 1.5, 1 + R() * 1.5); }
    // burnt, darkened corners like an old print
    const e = x.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62); e.addColorStop(0, 'rgba(40,28,12,0)'); e.addColorStop(1, 'rgba(40,28,12,.45)'); x.fillStyle = e; x.fillRect(0, 0, w, h);
    return c;
  }
  function setOld(on) { oldOn = on; EP.store.set('old1', on); document.body.classList.toggle('newlook', !on); }
  function updateOld(dt) {
    if (!oldOn) return;
    if (!aged) { aged = $('aged'); if (!aged) return; aged.width = 480; aged.height = 300; ax = aged.getContext('2d'); lens = lensDirt(480, 300); }
    ageT -= dt; if (ageT > 0) return; ageT = 0.07; const R = Math.random, w = 480, h = 300;
    ax.clearRect(0, 0, w, h); ax.drawImage(lens, 0, 0);
    for (let i = 0, n = 2 + ((R() * 5) | 0); i < n; i++) { ax.fillStyle = R() < 0.7 ? 'rgba(15,12,8,.55)' : 'rgba(235,225,200,.35)'; const r = 0.6 + R() * 1.6; ax.beginPath(); ax.arc(R() * w, R() * h, r, 0, 7); ax.fill(); }
    if (R() < 0.06) scr.push({ x: R() * w, life: 0.15 + R() * 0.6, a: 0.12 + R() * 0.18 });
    scr = scr.filter((s) => (s.life -= 0.07) > 0); scr.forEach((s) => { s.x += (R() - 0.5) * 2; ax.strokeStyle = `rgba(220,210,180,${s.a.toFixed(2)})`; ax.lineWidth = 0.7; ax.beginPath(); ax.moveTo(s.x, 0); ax.lineTo(s.x + (R() - 0.5) * 4, h); ax.stroke(); });
    if (R() < 0.04) { ax.strokeStyle = 'rgba(20,15,10,.4)'; ax.lineWidth = 0.6; ax.beginPath(); const cx = R() * w, cy = R() * h; ax.moveTo(cx, cy); ax.bezierCurveTo(cx + 8, cy - 6, cx + 4, cy + 10, cx + 14, cy + 4); ax.stroke(); } // a fibre
    const t = $('oldtone'); if (t) t.style.opacity = (0.2 + R() * 0.04).toFixed(3); // the faint flicker of an old projector
  }
  function setGrain(on) { grainOn = on; EP.store.set('grain2', on); $('grain').style.display = on ? '' : 'none'; }

  let frame = 0, lastVig = '';
  function update(dt) {
    frame++;
    updateOld(dt);
    if (grainOn && grainCtx && frame % 2 === 0) {
      const d = grainImg.data;
      for (let i = 0; i < d.length; i += 4) { const v = (Math.random() * 255) | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      grainCtx.putImageData(grainImg, 0, 0);
    }
    if (dmgT > 0) { dmgT = Math.max(0, dmgT - dt * 1.6); }
    $('dmg').style.opacity = String(Math.min(1, dmgT));
    if (flashT > 0) { flashT = Math.max(0, flashT - dt * 3); $('flash').style.opacity = String(flashT * 0.75); }
    if (subtitleTimer > 0) { subtitleTimer -= dt; if (subtitleTimer <= 0) $('subtitle').style.display = 'none'; }
    // drunk / stress distortions via CSS filter on the 3D canvas
    if (wobbleT > 0) wobbleT -= dt; else wobble = EP.damp(wobble, 0, 0.5, dt);
    const view = $('view');
    const t = performance.now() / 1000;
    const s = EP.clamp((stress - 55) / 45, 0, 1);
    const blur = wobble * 1.4 + s * 0.8 * (0.5 + 0.5 * Math.sin(t * 1.7));
    const hue = s * 18 * Math.sin(t * 0.6);
    const sat = 1 - s * 0.3;
    // no filter at all on a calm screen: the picture stays sharp and the frame stays cheap
    const fl = s > 0.01 || blur > 0.05 ? `saturate(${sat.toFixed(2)}) contrast(1.04) ${blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : ''} ${Math.abs(hue) > 0.5 ? `hue-rotate(${hue.toFixed(1)}deg)` : ''}` : '';
    if (view.style.filter !== fl) view.style.filter = fl;
    if (wobble > 0.02) {
      const sk = Math.sin(t * 1.3) * wobble * 2.2, sc = 1 + wobble * 0.02 * Math.sin(t * 0.9);
      view.style.transform = `skewX(${sk.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    } else view.style.transform = '';
    const v = (oldOn ? 52 : 62) - s * 25, vb = `radial-gradient(ellipse at center,rgba(0,0,0,0) ${v.toFixed(0)}%,rgba(0,0,0,${((oldOn ? 0.5 : 0.32) + s * 0.4).toFixed(2)}) 100%)`;
    if (vb !== lastVig) { lastVig = vb; $('vignette').style.background = vb; }
  }

  function damage(a) { dmgT = Math.min(1.2, dmgT + (a || 0.6)); }
  function lightning() { flashT = 1; }
  function drunk(sec) { wobble = Math.min(1, wobble + 0.7); wobbleT = sec || 25; }
  function setStress(s) { stress = s; }
  function blackout(on) { $('blackout').style.opacity = on ? '1' : '0'; }
  function uv(on) { $('uvtint').style.background = on ? 'rgba(70,20,160,.35)' : 'rgba(80,20,170,0)'; }

  function toast(text, cls, ms) {
    const el = document.createElement('div');
    el.className = 'toast ' + (cls || '');
    el.textContent = text;
    $('toasts').appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .5s'; el.style.opacity = '0'; }, (ms || 2600));
    setTimeout(() => el.remove(), (ms || 2600) + 600);
    while ($('toasts').children.length > 4) $('toasts').firstChild.remove();
  }
  function subtitle(text, sec) {
    const el = $('subtitle'); el.textContent = text; el.style.display = 'block'; subtitleTimer = sec || 4;
  }
  const radioLines = [];
  function radio(text) {
    radioLines.push(text); while (radioLines.length > 4) radioLines.shift();
    const box = $('radioBox'); box.textContent = '';
    radioLines.forEach((l, i) => { const d = document.createElement('div'); d.textContent = '▸ ' + l; d.style.opacity = String(0.45 + 0.55 * (i + 1) / radioLines.length); box.appendChild(d); });
    EP.audio.radio(0.5);
  }
  function clearRadio() { radioLines.length = 0; $('radioBox').textContent = ''; }

  EP.fx = { init, update, damage, lightning, drunk, setStress, blackout, uv, toast, subtitle, radio, clearRadio, setGrain, get grainOn() { return grainOn; }, setOld, get oldOn() { return oldOn; } };
})(window.EP);
