/* Procedural canvas textures for the checkpoint */
(function (EP) {
  'use strict';
  const cache = {};
  function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, rx, ry) {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 8;
    return t;
  }
  function speckle(g, w, h, n, base, vary, alpha) {
    for (let i = 0; i < n; i++) {
      const v = base + (Math.random() - 0.5) * vary;
      g.fillStyle = `rgba(${v | 0},${v | 0},${v | 0},${alpha || 0.15})`;
      const s = Math.random() * 3 + 0.5;
      g.fillRect(Math.random() * w, Math.random() * h, s, s);
    }
  }

  /* age and dirt over a texture: rain streaks running down from the top, damp and grime gathered at the foot, mould
     blooms, chipped spots, hairline cracks and dark smears; strength 0..1 */
  function grunge(g, w, h, k, warm, noCrack) {
    k = k == null ? 1 : k;
    for (let i = 0; i < 30 * k; i++) { const x = Math.random() * w, ww = 2 + Math.random() * w * 0.04, len = h * (0.2 + Math.random() * 0.8); const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(20,22,16,' + (0.25 + Math.random() * 0.25) * k + ')'); gr.addColorStop(1, 'rgba(20,22,16,0)'); g.fillStyle = gr; g.fillRect(x, 0, ww, len); }
    const foot = g.createLinearGradient(0, h * 0.62, 0, h); foot.addColorStop(0, 'rgba(28,30,18,0)'); foot.addColorStop(1, 'rgba(28,30,18,' + 0.6 * k + ')'); g.fillStyle = foot; g.fillRect(0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < 26 * k; i++) { const x = Math.random() * w, y = Math.random() * h, r = 6 + Math.random() * w * 0.08; const gr = g.createRadialGradient(x, y, 0, x, y, r); const c = Math.random() < 0.45 ? '34,44,26' : warm ? '90,60,30' : '24,22,20'; gr.addColorStop(0, 'rgba(' + c + ',' + (0.3 + Math.random() * 0.3) * k + ')'); gr.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    for (let i = 0; i < 40 * k; i++) { g.fillStyle = 'rgba(' + (Math.random() < 0.5 ? '200,196,186' : '18,18,16') + ',' + (0.2 + Math.random() * 0.3) + ')'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 1 + Math.random() * 5, 1 + Math.random() * 3, Math.random() * 3, 0, 7); g.fill(); }
    g.lineCap = 'round';
    if (!noCrack) for (let i = 0; i < 7 * k; i++) { let x = Math.random() * w, y = Math.random() * h, a = Math.random() * 6.28; g.strokeStyle = 'rgba(14,14,12,' + (0.4 + Math.random() * 0.35) + ')'; let lw = 1.8; for (let s = 0; s < 10; s++) { g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); a += (Math.random() - 0.5) * 1.1; x += Math.cos(a) * (4 + Math.random() * 10); y += Math.sin(a) * (4 + Math.random() * 10); g.lineTo(x, y); g.stroke(); lw = Math.max(0.6, lw * 0.88); } }
  }
  function make(name) {
    if (cache[name]) return cache[name];
    let c, g, t;
    switch (name) {
      case 'chain': {
        c = canvas(128, 128); g = c.getContext('2d');
        g.clearRect(0, 0, 128, 128);
        g.strokeStyle = 'rgba(150,158,150,1)'; g.lineWidth = 3.2;
        for (let i = -128; i < 256; i += 32) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
          g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke();
        }
        t = tex(c, 2, 1.2); break;
      }
      case 'chainTorn': {
        c = canvas(128, 128); g = c.getContext('2d');
        g.strokeStyle = 'rgba(140,140,130,1)'; g.lineWidth = 3;
        for (let i = -128; i < 256; i += 32) {
          g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 128, 128); g.stroke();
          g.beginPath(); g.moveTo(i + 128, 0); g.lineTo(i, 128); g.stroke();
        }
        g.globalCompositeOperation = 'destination-out';
        g.beginPath(); g.ellipse(64, 74, 34, 46, 0.3, 0, Math.PI * 2); g.fill();
        g.globalCompositeOperation = 'source-over';
        t = tex(c, 2, 1.2); break;
      }
      case 'concrete': {
        c = canvas(512, 512); g = c.getContext('2d');
        g.fillStyle = '#6c6d66'; g.fillRect(0, 0, 512, 512);
        speckle(g, 512, 512, 12000, 110, 80, 0.2);
        g.fillStyle = 'rgba(40,45,35,.25)';
        for (let i = 0; i < 30; i++) { g.fillRect(Math.random() * 512, 0, 1 + Math.random() * 3, 512 * Math.random()); }
        grunge(g, 512, 512, 0.25); // interiors stay tidy (Julian): a light touch of age, the cracks come as decals
        g.strokeStyle = 'rgba(30,30,30,.45)'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512);
        t = tex(c); break;
      }
      case 'asphalt': {
        c = canvas(256, 256); g = c.getContext('2d');
        g.fillStyle = '#2b2c2a'; g.fillRect(0, 0, 256, 256);
        speckle(g, 256, 256, 5000, 70, 60, 0.25);
        g.strokeStyle = 'rgba(10,10,10,.6)'; g.lineWidth = 1.5;
        for (let i = 0; i < 6; i++) { g.beginPath(); let x = Math.random() * 256, y = Math.random() * 256; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 40; y += (Math.random() - 0.5) * 40; g.lineTo(x, y); } g.stroke(); }
        t = tex(c); break;
      }
      case 'ground': {
        c = canvas(256, 256); g = c.getContext('2d');
        g.fillStyle = '#2a2f22'; g.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 2500; i++) { const v = Math.random(); g.fillStyle = v > 0.5 ? 'rgba(70,78,48,.35)' : 'rgba(30,26,18,.4)'; g.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 4, 1 + Math.random() * 2); }
        for (let i = 0; i < 30; i++) { g.fillStyle = 'rgba(20,18,12,.35)'; g.beginPath(); g.ellipse(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 18, 3 + Math.random() * 10, Math.random() * 3, 0, Math.PI * 2); g.fill(); }
        t = tex(c, 60, 60); break;
      }
      case 'planks': {
        c = canvas(256, 256); g = c.getContext('2d');
        for (let i = 0; i < 8; i++) {
          const v = 70 + Math.random() * 25; g.fillStyle = `rgb(${v + 18 | 0},${v | 0},${v - 22 | 0})`; g.fillRect(0, i * 32, 256, 32);
          g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, i * 32, 256, 2);
          for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(30,20,10,.25)'; g.fillRect(Math.random() * 256, i * 32 + Math.random() * 30, 20 + Math.random() * 60, 1); }
          for (let k = 0; k < 2; k++) { g.fillStyle = 'rgba(20,14,8,.5)'; g.beginPath(); g.arc(Math.random() * 256, i * 32 + 16, 1.5 + Math.random() * 2, 0, 7); g.fill(); }
        }
        grunge(g, 256, 256, 0.18, true, true);
        t = tex(c); break;
      }
      case 'wallpaper': {
        c = canvas(128, 128); g = c.getContext('2d');
        g.fillStyle = '#4e5e4a'; g.fillRect(0, 0, 128, 64);
        g.fillStyle = '#8c8a74'; g.fillRect(0, 64, 128, 64);
        g.fillStyle = '#2f3a2c'; g.fillRect(0, 62, 128, 4);
        speckle(g, 128, 128, 800, 60, 60, 0.15);
        g.fillStyle = 'rgba(60,40,20,.25)'; for (let i = 0; i < 6; i++) g.fillRect(Math.random() * 128, 66 + Math.random() * 20, 2, 30 + Math.random() * 40);
        for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(150,145,130,.55)'; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 8, 2 + Math.random() * 6, Math.random() * 3, 0, 7); g.fill(); }
        grunge(g, 128, 128, 0.12, true, true);
        t = tex(c); break;
      }
      case 'metal': { // the original rusted metal (Julian): same inside and out, no cracks, no added grime
        c = canvas(128, 128); g = c.getContext('2d');
        for (let x = 0; x < 128; x++) { const v = 85 + Math.sin(x / 128 * Math.PI * 16) * 22; g.fillStyle = `rgb(${v | 0},${v + 4 | 0},${v | 0})`; g.fillRect(x, 0, 1, 128); }
        for (let i = 0; i < 20; i++) { g.fillStyle = 'rgba(110,50,20,.3)'; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 4 + Math.random() * 12, 2 + Math.random() * 20, 0, 0, Math.PI * 2); g.fill(); }
        t = tex(c); break;
      }
      case 'tiles': {
        c = canvas(128, 128); g = c.getContext('2d');
        g.fillStyle = '#3c3a33'; g.fillRect(0, 0, 128, 128);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 90 + Math.random() * 20; g.fillStyle = (x + y) % 2 ? `rgb(${v | 0},${v - 6 | 0},${v - 16 | 0})` : `rgb(${v - 40 | 0},${v - 44 | 0},${v - 46 | 0})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); }
        speckle(g, 128, 128, 600, 40, 40, 0.2);
        for (let i = 0; i < 3; i++) { const x = (Math.random() * 4 | 0) * 32, y = (Math.random() * 4 | 0) * 32; g.strokeStyle = 'rgba(10,10,8,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 4, y + Math.random() * 30); g.lineTo(x + 16, y + 14); g.lineTo(x + 28, y + Math.random() * 30); g.stroke(); }
        grunge(g, 128, 128, 0.1, false, true);
        t = tex(c, 4, 4); break;
      }
      // ---- the quarantine block: textures laid out per 3 m of wall (UVs are in world metres / 3) ----
      case 'qconc': { // weathered precast panels: seams, bolt holes bleeding rust, rain streaks, grime at the foot
        c = canvas(512, 512); g = c.getContext('2d');
        g.fillStyle = '#76766d'; g.fillRect(0, 0, 512, 512);
        speckle(g, 512, 512, 9000, 118, 70, 0.18);
        for (let i = 0; i < 26; i++) { const x = Math.random() * 512, w = 3 + Math.random() * 14, len = 80 + Math.random() * 380; const gr = g.createLinearGradient(0, 0, 0, len); gr.addColorStop(0, 'rgba(28,30,24,.38)'); gr.addColorStop(1, 'rgba(28,30,24,0)'); g.fillStyle = gr; g.fillRect(x, 0, w, len); }
        const foot = g.createLinearGradient(0, 380, 0, 512); foot.addColorStop(0, 'rgba(30,34,22,0)'); foot.addColorStop(1, 'rgba(30,34,22,.55)'); g.fillStyle = foot; g.fillRect(0, 380, 512, 132);
        for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${40 + Math.random() * 30 | 0},${50 + Math.random() * 30 | 0},28,.25)`; g.beginPath(); g.arc(Math.random() * 512, 470 + Math.random() * 42, 4 + Math.random() * 14, 0, 7); g.fill(); }
        [[22, 22], [490, 22], [22, 490], [490, 490], [256, 22], [256, 490]].forEach(([x, y]) => { const gr = g.createLinearGradient(0, y, 0, y + 150); gr.addColorStop(0, 'rgba(110,52,22,.55)'); gr.addColorStop(1, 'rgba(110,52,22,0)'); g.fillStyle = gr; g.fillRect(x - 3, y, 6 + Math.random() * 4, 150); g.fillStyle = '#2a2620'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); });
        g.strokeStyle = 'rgba(20,20,18,.75)'; g.lineWidth = 5; g.strokeRect(2, 2, 508, 508);
        g.strokeStyle = 'rgba(200,200,190,.12)'; g.lineWidth = 2; g.strokeRect(7, 7, 498, 498);
        g.strokeStyle = 'rgba(22,22,20,.6)'; g.lineWidth = 1.3;
        for (let k = 0; k < 4; k++) { g.beginPath(); let x = Math.random() * 512, y = Math.random() * 512; g.moveTo(x, y); for (let t = 0; t < 9; t++) { x += (Math.random() - 0.5) * 40; y += Math.random() * 30; g.lineTo(x, y); } g.stroke(); }
        t = tex(c); break;
      }
      case 'qinner': { // institutional two-tone: oil-green to 1.1 m with a dark line, whitewash above with water stains
        c = canvas(512, 512); g = c.getContext('2d');
        const band = 512 - Math.round(512 * 1.1 / 3);
        g.fillStyle = '#b3ad95'; g.fillRect(0, 0, 512, band);
        speckle(g, 512, band, 6000, 170, 70, 0.14);
        const top = g.createLinearGradient(0, 0, 0, band); top.addColorStop(0, 'rgba(60,62,44,.38)'); top.addColorStop(0.35, 'rgba(60,62,44,.08)'); top.addColorStop(1, 'rgba(60,62,44,.16)'); g.fillStyle = top; g.fillRect(0, 0, 512, band);
        for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(118,116,106,.7)'; g.beginPath(); const px = Math.random() * 512, py = Math.random() * band * 0.9; g.moveTo(px, py); for (let k = 0; k < 7; k++) g.lineTo(px + (Math.random() - 0.5) * 50, py + (Math.random() - 0.5) * 36); g.fill(); }
        for (let i = 0; i < 18; i++) { const x = Math.random() * 512, y = Math.random() * band * 0.8, r = 20 + Math.random() * 80; const gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(110,84,40,.34)'); gr.addColorStop(0.75, 'rgba(110,84,40,.18)'); gr.addColorStop(1, 'rgba(110,84,40,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, r, r * (0.6 + Math.random() * 0.8), 0, 0, 7); g.fill(); }
        for (let i = 0; i < 160; i++) { g.fillStyle = 'rgba(40,48,30,.25)'; g.fillRect(Math.random() * 512, Math.random() * 60, 2, 2); }
        for (let i = 0; i < 10; i++) { const x = Math.random() * 512, len = 30 + Math.random() * 120; g.fillStyle = 'rgba(110,90,50,.16)'; g.fillRect(x, Math.random() * 40, 3, len); }
        g.fillStyle = '#4a6656'; g.fillRect(0, band, 512, 512 - band);
        speckle(g, 512, 512 - band, 2200, 70, 40, 0.1);
        g.strokeStyle = 'rgba(200,210,190,.22)'; g.lineWidth = 1.2;
        for (let i = 0; i < 40; i++) { const x = Math.random() * 512, y = band + 10 + Math.random() * (512 - band - 20); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 10); g.stroke(); }
        for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(120,120,112,.75)'; g.beginPath(); g.ellipse(Math.random() * 512, band + 20 + Math.random() * (480 - band), 4 + Math.random() * 14, 3 + Math.random() * 7, Math.random() * 3, 0, 7); g.fill(); }
        g.fillStyle = '#23261f'; g.fillRect(0, band - 3, 512, 7);
        for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(60,80,66,.55)'; g.fillRect(Math.random() * 512, band + 3, 2, 6 + Math.random() * 30); }
        const sk = g.createLinearGradient(0, 470, 0, 512); sk.addColorStop(0, 'rgba(20,20,16,0)'); sk.addColorStop(1, 'rgba(20,20,16,.6)'); g.fillStyle = sk; g.fillRect(0, 470, 512, 42);
        t = tex(c); break;
      }
      case 'qtiles': { // worn floor tiles, some cracked or missing, dark grime in the joints
        c = canvas(256, 256); g = c.getContext('2d');
        g.fillStyle = '#2a2a24'; g.fillRect(0, 0, 256, 256);
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          if (Math.random() < 0.035) { g.fillStyle = '#3a3830'; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); speckle(g, 256, 256, 0, 0, 0, 0); continue; }
          const v = 112 + Math.random() * 24; g.fillStyle = (x + y) % 2 ? `rgb(${v | 0},${v - 4 | 0},${v - 22 | 0})` : `rgb(${v - 58 | 0},${v - 48 | 0},${v - 56 | 0})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
          if (Math.random() < 0.12) { g.strokeStyle = 'rgba(20,20,16,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x * 32 + Math.random() * 30, y * 32 + 1); g.lineTo(x * 32 + Math.random() * 30, y * 32 + 31); g.stroke(); }
        }
        speckle(g, 256, 256, 2500, 60, 50, 0.16);
        for (let i = 0; i < 6; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 20 + Math.random() * 50; const gr = g.createRadialGradient(x, y, 2, x, y, r); gr.addColorStop(0, 'rgba(40,34,20,.35)'); gr.addColorStop(1, 'rgba(40,34,20,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
        t = tex(c); break;
      }
      case 'bark': {
        c = canvas(64, 128); g = c.getContext('2d');
        g.fillStyle = '#2a221a'; g.fillRect(0, 0, 64, 128);
        for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(10,8,6,.5)'; g.fillRect(Math.random() * 64, Math.random() * 128, 2, 10 + Math.random() * 30); }
        t = tex(c); break;
      }
      default: return null;
    }
    cache[name] = t;
    return t;
  }

  // text signs
  function sign(lines, opts) {
    opts = opts || {};
    const w = opts.w || 512, h = opts.h || 256;
    const c = canvas(w, h), g = c.getContext('2d');
    g.fillStyle = opts.bg || '#c8bfa4'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 1500, 90, 80, 0.12);
    g.strokeStyle = opts.border || '#7a1a12'; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = opts.fg || '#2a1a10'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const n = lines.length;
    lines.forEach((l, i) => {
      const size = (i === 0 ? (opts.size || 64) : (opts.size2 || 34));
      g.font = `700 ${size}px Oswald, Impact, sans-serif`;
      g.fillText(l, w / 2, h / 2 + (i - (n - 1) / 2) * (opts.gap || 70));
    });
    // grime
    for (let i = 0; i < 10; i++) { g.fillStyle = 'rgba(60,40,20,.18)'; g.fillRect(Math.random() * w, Math.random() * h * 0.4, 3, h * Math.random()); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  function trefoil() {
    const c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#d9b42a'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#111'; g.beginPath(); g.arc(128, 128, 16, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 - Math.PI / 2; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 96, a - 0.52, a + 0.52); g.closePath(); g.fill(); }
    g.fillStyle = '#d9b42a'; g.beginPath(); g.arc(128, 128, 26, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#111'; g.beginPath(); g.arc(128, 128, 16, 0, Math.PI * 2); g.fill();
    return new THREE.CanvasTexture(c);
  }
  function nameTag(text, color) {
    const c = canvas(256, 64), g = c.getContext('2d');
    g.font = '600 34px Oswald, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.45)'; const w = Math.min(250, g.measureText(text).width + 24); g.fillRect(128 - w / 2, 8, w, 48);
    g.fillStyle = color || '#e6dfc4'; g.fillText(text, 128, 33);
    return new THREE.CanvasTexture(c);
  }


  // spray-paint graffiti on a transparent canvas
  const TAGS = ['THEY WALK AT NIGHT', 'NO EXIT', 'LET US IN', 'BLACK EYES = RUN', 'VOLKOV LIES', 'POST 9 IS DEAD', 'DON\'T OPEN', 'WE SEE YOU', 'GO HOME', 'COUNT YOUR GUARDS', 'IT WAS IN THE WATER', 'THE TOWER HEARS'];
  function graffiti(seed) {
    const r = EP.RNG(seed);
    const w = 512, h = 256, c = canvas(w, h), g = c.getContext('2d');
    const col = r.pick(['#b3241b', '#e8e2d0', '#1a1a1a', '#3f7a3a', '#c9a227', '#3a5aa8']);
    g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
    const kind = r.int(0, 3);
    if (kind <= 1) {
      const text = r.pick(TAGS);
      g.save(); g.translate(w / 2, h / 2); g.rotate(r.range(-0.12, 0.12));
      g.font = `700 ${text.length > 12 ? 44 : 64}px Impact, "Oswald", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = col; g.shadowBlur = 6; g.fillText(text, 0, 0); g.shadowBlur = 0;
      const tw = Math.min(w - 20, g.measureText(text).width);
      for (let i = 0; i < 9; i++) { const x = r.range(-tw / 2, tw / 2); g.lineWidth = r.range(1.5, 3.5); g.beginPath(); g.moveTo(x, 18); g.lineTo(x, 18 + r.range(15, 70)); g.stroke(); }
      g.restore();
    } else if (kind === 2) { // staring eye
      g.lineWidth = 9; g.beginPath(); g.ellipse(w / 2, h / 2, 150, 70, 0, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(w / 2, h / 2, 40, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 7; i++) { const x = w / 2 + r.range(-120, 120); g.lineWidth = 3; g.beginPath(); g.moveTo(x, h / 2 + 60); g.lineTo(x, h / 2 + 60 + r.range(20, 70)); g.stroke(); }
    } else { // tally of the dead + scrawl
      g.lineWidth = 7;
      const n = r.int(3, 6);
      for (let k = 0; k < n; k++) { const x0 = 60 + k * 75; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x0 + i * 13, 60); g.lineTo(x0 + i * 13 + r.range(-4, 4), 170); g.stroke(); } g.beginPath(); g.moveTo(x0 - 8, 150); g.lineTo(x0 + 52, 80); g.stroke(); }
      g.font = '700 34px Impact, sans-serif'; g.fillText(r.pick(['DAYS', 'GONE', 'TAKEN']), 70, 225);
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  }

  // hand-scrawled words on a transparent canvas: scratched, painted or written with a finger
  function scrawl(lines, o) {
    o = o || {};
    const w = o.w || 512, h = o.h || 256, c = canvas(w, h), g = c.getContext('2d'), r = EP.RNG(o.seed || 7);
    const col = o.color || '#5a1410', size = o.size || 52;
    g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round'; g.textBaseline = 'middle';
    const lh = h / (lines.length + 1);
    lines.forEach((line, li) => {
      g.font = `${o.weight || 700} ${size}px ${o.font || '"Segoe Print", "Bradley Hand", "Comic Sans MS", cursive'}`;
      const tw = g.measureText(line).width, sc = Math.min(1, (w - 30) / tw);
      let x = (w - tw * sc) / 2; const y = lh * (li + 1);
      for (const ch of line) {
        g.save(); g.translate(x, y + r.range(-4, 4)); g.rotate(r.range(-0.12, 0.12)); g.scale(sc * r.range(0.9, 1.12), sc * r.range(0.9, 1.15));
        if (o.scratch) { g.lineWidth = 1.6; g.strokeText(ch, 0, 0); } else g.fillText(ch, 0, 0);
        g.restore();
        const cw = g.measureText(ch).width * sc;
        if (o.drips && ch !== ' ' && r.next() < 0.3) { g.lineWidth = r.range(1.5, 3.5); g.beginPath(); g.moveTo(x + cw / 2, y + size * 0.3 * sc); g.lineTo(x + cw / 2 + r.range(-2, 2), y + size * 0.3 * sc + r.range(8, 46)); g.stroke(); }
        x += cw;
      }
    });
    if (o.tally) { g.lineWidth = 3; for (let k = 0; k < o.tally; k++) { const gx = 20 + (k % 8) * 58, gy = h - 70 + Math.floor(k / 8) * -62; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(gx + i * 9, gy); g.lineTo(gx + i * 9 + r.range(-3, 3), gy + 46); g.stroke(); } g.beginPath(); g.moveTo(gx - 5, gy + 36); g.lineTo(gx + 36, gy + 8); g.stroke(); } }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  // a child's crayon drawing: little houses, a tall many-eyed thing carrying a stick figure away
  function crayon() {
    const c = canvas(384, 512), g = c.getContext('2d'), r = EP.RNG(31);
    g.fillStyle = '#e9e2cc'; g.fillRect(0, 0, 384, 512); speckle(g, 384, 512, 900, 200, 40, 0.15);
    g.lineCap = 'round'; g.lineJoin = 'round';
    const line = (col, wdt, pts) => { g.strokeStyle = col; g.lineWidth = wdt; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0] + r.range(-2, 2), p[1] + r.range(-2, 2)) : g.moveTo(p[0], p[1]))); g.stroke(); };
    line('#3a6a2a', 6, [[0, 470], [384, 462]]);
    [[40, 400], [120, 410], [300, 405]].forEach(([x, y]) => { line('#7a3a1a', 5, [[x, y], [x + 50, y], [x + 50, y + 55], [x, y + 55], [x, y]]); line('#a8221a', 5, [[x - 6, y], [x + 25, y - 30], [x + 56, y]]); });
    line('#111', 9, [[190, 90], [180, 260], [150, 420]]); line('#111', 9, [[180, 260], [215, 420]]);
    line('#111', 7, [[188, 140], [110, 260], [92, 340]]); line('#111', 7, [[188, 140], [270, 210], [300, 160]]);
    g.fillStyle = '#111'; g.beginPath(); g.ellipse(192, 80, 34, 28, 0, 0, 7); g.fill();
    g.fillStyle = '#d82a1a'; [[178, 72], [205, 70], [190, 90], [170, 88], [212, 88], [192, 60]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); });
    line('#2a4a9a', 4, [[300, 150], [300, 120]]); g.strokeStyle = '#2a4a9a'; g.beginPath(); g.arc(300, 110, 10, 0, 7); g.stroke(); line('#2a4a9a', 4, [[300, 130], [288, 142]]); line('#2a4a9a', 4, [[300, 130], [312, 142]]); line('#2a4a9a', 4, [[300, 150], [290, 168]]); line('#2a4a9a', 4, [[300, 150], [311, 168]]);
    g.fillStyle = '#2a2a2a'; g.font = '700 34px "Comic Sans MS", "Segoe Print", cursive'; g.fillText('HE TAKES ONE', 70, 500);
    g.fillStyle = '#d8b43a'; g.beginPath(); g.arc(330, 50, 26, 0, 7); g.fill();
    return new THREE.CanvasTexture(c);
  }
  // a faded propaganda poster whose smiling face has had its eyes scratched out
  function poster() {
    const c = canvas(384, 512), g = c.getContext('2d'), r = EP.RNG(53);
    g.fillStyle = '#c9b48a'; g.fillRect(0, 0, 384, 512); speckle(g, 384, 512, 1800, 160, 60, 0.18);
    g.fillStyle = '#9a2a1a'; g.fillRect(0, 0, 384, 120); g.fillRect(0, 430, 384, 82);
    g.fillStyle = '#f0e2c0'; g.font = '900 46px Impact, "Oswald", sans-serif'; g.textAlign = 'center'; g.fillText('STAY CALM', 192, 78);
    g.font = '700 28px Impact, "Oswald", sans-serif'; g.fillText('YOU ARE BEING HELPED', 192, 482);
    g.fillStyle = '#e8c8a0'; g.beginPath(); g.arc(192, 270, 110, 0, 7); g.fill();
    g.strokeStyle = '#3a2a1a'; g.lineWidth = 6; g.beginPath(); g.arc(192, 290, 60, 0.2, Math.PI - 0.2); g.stroke();
    g.strokeStyle = '#1a1210'; g.lineWidth = 5;
    [[150, 240], [234, 240]].forEach(([x, y]) => { for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(x + r.range(-26, 26), y + r.range(-20, 20)); g.lineTo(x + r.range(-26, 26), y + r.range(-20, 20)); g.stroke(); } });
    g.fillStyle = 'rgba(80,60,30,.35)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(r.range(0, 384), r.range(0, 512), r.range(20, 60), r.range(10, 40), 0, 0, 7); g.fill(); }
    g.fillStyle = '#4a3a2a'; g.beginPath(); g.moveTo(384, 0); g.lineTo(300, 0); g.lineTo(384, 70); g.fill();
    return new THREE.CanvasTexture(c);
  }
  // a big stencil, half worn away
  function stencil(text, o) {
    o = o || {};
    const w = o.w || 1024, h = o.h || 192, c = canvas(w, h), g = c.getContext('2d'), r = EP.RNG(o.seed || 11);
    g.fillStyle = o.color || 'rgba(150,30,22,.85)'; g.font = `900 ${o.size || 150}px Impact, "Oswald", "Arial Black", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, w / 2, h / 2 + 6);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(0,0,0,${r.range(0.3, 1)})`; g.fillRect(r.range(0, w), r.range(0, h), r.range(1, 9), r.range(1, 6)); }
    for (let i = 0; i < 9; i++) g.fillRect(r.range(0, w), 0, r.range(2, 6), h);
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = o.color || 'rgba(150,30,22,.85)'; for (let i = 0; i < 26; i++) { const x = r.range(w * 0.1, w * 0.9); g.fillRect(x, h * 0.78, 3, r.range(10, 40)); }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
  }
  function clockFace() {
    const c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#e8e2d0'; g.beginPath(); g.arc(128, 128, 124, 0, 7); g.fill();
    g.strokeStyle = '#222'; g.lineWidth = 8; g.stroke();
    g.fillStyle = '#222'; g.font = '700 30px Oswald, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 1; k <= 12; k++) { const a = k / 12 * Math.PI * 2; g.fillText(String(k), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96); }
    g.fillStyle = 'rgba(90,70,30,.3)'; g.beginPath(); g.arc(90, 170, 40, 0, 7); g.fill();
    return new THREE.CanvasTexture(c);
  }

  EP.tex = { make, sign, trefoil, nameTag, canvas, graffiti, scrawl, crayon, poster, stencil, clockFace };
})(window.EP);
