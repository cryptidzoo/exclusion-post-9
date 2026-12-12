/* Screen effects: film grain, damage, lightning, toasts, subtitles, drunk wobble, stress distortion */
(function (EP) {
  'use strict';
  const $ = EP.$;
  let grainCtx, grainImg, grainOn = EP.store.get('grain', true);
  let dmgT = 0, flashT = 0, wobble = 0, wobbleT = 0, stress = 0;
  let subtitleTimer = 0;

  function init() {
    const g = $('grain');
    g.width = 220; g.height = 140;
    grainCtx = g.getContext('2d');
    grainImg = grainCtx.createImageData(g.width, g.height);
    g.style.display = grainOn ? '' : 'none';
  }
  function setGrain(on) { grainOn = on; EP.store.set('grain', on); $('grain').style.display = on ? '' : 'none'; }

  let frame = 0;
  function update(dt) {
    frame++;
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
    const sat = 0.78 - s * 0.25;
    view.style.filter = `saturate(${sat.toFixed(2)}) contrast(1.08) ${blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : ''} ${Math.abs(hue) > 0.5 ? `hue-rotate(${hue.toFixed(1)}deg)` : ''}`;
    if (wobble > 0.02) {
      const sk = Math.sin(t * 1.3) * wobble * 2.2, sc = 1 + wobble * 0.02 * Math.sin(t * 0.9);
      view.style.transform = `skewX(${sk.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    } else view.style.transform = '';
    const v = 45 - s * 15;
    $('vignette').style.background = `radial-gradient(ellipse at center,rgba(0,0,0,0) ${v}%,rgba(0,0,0,${(0.72 + s * 0.2).toFixed(2)}) 100%)`;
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

  EP.fx = { init, update, damage, lightning, drunk, setStress, blackout, uv, toast, subtitle, radio, clearRadio, setGrain, get grainOn() { return grainOn; } };
})(window.EP);
