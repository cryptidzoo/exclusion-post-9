/* The changed: monster types, models, host-side AI (pathing through breaches and doors), client rendering */
(function (EP) {
  'use strict';
  const TYPES = {
    husk:     { i: 0, hp: 70,  speed: 1.7, dmg: 12, fence: 9,  r: 0.4, h: 1.8, bounty: 2,  pitch: 70,  name: 'Husk' },
    crawler:  { i: 1, hp: 35,  speed: 3.8, dmg: 7,  fence: 5,  r: 0.35, h: 0.7, bounty: 1, pitch: 140, name: 'Crawler' },
    bloater:  { i: 2, hp: 90,  speed: 1.05, dmg: 35, fence: 70, r: 0.6, h: 1.7, bounty: 3, pitch: 50,  name: 'Bloater' },
    stalker:  { i: 3, hp: 110, speed: 2.7, dmg: 20, fence: 10, r: 0.4, h: 2.7, bounty: 4, pitch: 90,  name: 'Stalker' },
    screamer: { i: 4, hp: 60,  speed: 1.9, dmg: 10, fence: 4,  r: 0.4, h: 1.9, bounty: 4, pitch: 200, name: 'Screamer' },
    brute:    { i: 5, hp: 380, speed: 1.35, dmg: 35, fence: 30, r: 0.8, h: 2.6, bounty: 8, pitch: 40, name: 'Brute' },
    mimic:    { i: 6, hp: 80,  speed: 1.5, dmg: 25, fence: 8,  r: 0.4, h: 1.8, bounty: 3,  pitch: 110, name: 'Mimic' },
    shepherd: { i: 7, hp: 2600, speed: 1.15, dmg: 50, fence: 80, r: 1.6, h: 5.5, bounty: 40, pitch: 28, name: 'The Shepherd' },
    // the main enemy: a decayed humanoid with black eyes and spikes through its arms; it regenerates,
    // so one guard alone cannot bring it down, two can
    mutant:   { i: 8, hp: 100, speed: 2.0, dmg: 15, fence: 12, r: 0.42, h: 1.85, bounty: 3, pitch: 80, name: 'Mutant', regen: 8 },
    // a heavier mutant: triple the health, a little slower
    tank:     { i: 9, hp: 500, speed: 1.55, dmg: 25, fence: 24, r: 0.58, h: 2.35, bounty: 9, pitch: 48, name: 'Tank', regen: 8 },
    // day 10: a huge, thick mutant that knuckle-walks like a gorilla: ten times a mutant's health,
    // double its damage, one blow kills a guard, and it lunges across the ground at you
    behemoth: { i: 10, hp: 1000, speed: 1.9, dmg: 30, fence: 70, r: 1.05, h: 3.3, bounty: 80, pitch: 26, name: 'The Behemoth' },
    // every third night: a towering mutant that tears through the quarantine zone's fence and the cell
    // walls and carries the people inside off into the forest
    mega: { i: 11, hp: 1500, speed: 1.75, dmg: 40, fence: 22, r: 1.45, h: 7.8, bounty: 60, pitch: 20, name: 'The Mega Mutant' },
    // small, quick mutants that run in a pack around a brute (night 5)
    brood: { i: 12, hp: 45, speed: 2.7, dmg: 8, fence: 6, r: 0.3, h: 1.15, bounty: 2, pitch: 150, name: 'Brood', regen: 4 },
    // day 8, in Kamenka: big, hunched, 350 health, but it hits no harder than a mutant: a two-fisted slam
    hulk: { i: 13, hp: 500, speed: 1.6, dmg: 15, fence: 20, r: 0.75, h: 2.9, bounty: 10, pitch: 38, name: 'Large mutant' },
    // day 3, the radio base: a huge grey spider with tentacles and spikes (radiobase.js steers, builds and animates it)
    spider: { i: 14, hp: 3200, speed: 5.0, dmg: 20, fence: 0, r: 1.5, h: 2.6, bounty: 50, pitch: 30, name: 'The Spider' }
  };
  const BY_I = Object.keys(TYPES);
  const flesh = () => new THREE.MeshStandardMaterial({ color: 0x5e4c44, roughness: 0.9 });
  const dark = () => new THREE.MeshStandardMaterial({ color: 0x3a2e28, roughness: 0.8 });
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xff3020 });
  function S(r, m, x, y, z, p, sx, sy, sz) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), m); s.position.set(x, y, z); if (sx) s.scale.set(sx, sy, sz); p.add(s); return s; }
  function C(r1, r2, h, m, x, y, z, p) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 8), m); c.position.set(x, y, z); p.add(c); return c; }
  // the mutants' skin: raw pink-red, mottled darker, with purple veins branching over it (drawn once, shared)
  let _mskin = null;
  function mutantSkinTex() {
    if (_mskin) return _mskin;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = EP.RNG(808);
    g.fillStyle = '#c8968a'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 260; k++) { const x = r.range(0, 256), y = r.range(0, 256), rr = r.range(4, 22); g.fillStyle = 'rgba(' + (r.range(0, 1) < 0.5 ? '120,50,45' : '230,180,165') + ',' + r.range(0.05, 0.18) + ')'; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
    g.lineCap = 'round';
    for (let k = 0; k < 22; k++) { let x = r.range(0, 256), y = r.range(0, 256), a = r.range(0, 6.28), w = r.range(1.2, 2.6); g.strokeStyle = 'rgba(80,30,60,' + r.range(0.35, 0.7) + ')'; for (let s2 = 0; s2 < 9; s2++) { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); a += r.range(-0.6, 0.6); x += Math.cos(a) * r.range(6, 14); y += Math.sin(a) * r.range(6, 14); g.lineTo(x, y); g.stroke(); w *= 0.88; if (r.range(0, 1) < 0.25) { g.lineWidth = w * 0.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a + 1.2) * 10, y + Math.sin(a + 1.2) * 10); g.stroke(); } } }
    _mskin = new THREE.CanvasTexture(c); _mskin.wrapS = _mskin.wrapT = THREE.RepeatWrapping; _mskin.encoding = THREE.sRGBEncoding; _mskin.anisotropy = 8; return _mskin;
  }
  function limb(len, r, m) { const g = new THREE.Group(); const c = C(r, r * 0.7, len, m, 0, -len / 2, 0, g); c.userData.len = len; return g; }

  function build(type, seed) {
    if (type === 'spider' && EP.rb) return EP.rb.buildSpider(seed);
    const g = new THREE.Group(); const u = { type, limbs: [], phase: Math.random() * 10, mats: [] };
    const fm = flesh(), dm = dark(); u.mats.push(fm, dm);
    if (type === 'tank') {
      const inner = build('mutant', seed); const u2 = inner.userData; inner.scale.set(1.35, 1.3, 1.4); g.add(inner); (u2.fangs || []).forEach((f) => { f.visible = false; });
      const plate = new THREE.MeshStandardMaterial({ color: 0x3a3630, roughness: 0.6, metalness: 0.2 });
      for (let k = 0; k < 6; k++) { const pl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.05), plate); pl.position.set((k % 2 ? 0.08 : -0.08), 1.0 + Math.floor(k / 2) * 0.17, 0.16); pl.rotation.x = 0.3; u2.body.add(pl); }
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), plate); hump.position.set(0, 1.45, -0.14); u2.body.add(hump);
      g.userData = Object.assign(u2, { type: 'tank', inner }); return g;
    }
    if (type === 'hulk') {
      // a mutant grown huge: wide shoulders, long heavy arms, a hump of grey growths on its back
      const inner = build('mutant', seed); const u2 = inner.userData; inner.scale.set(1.75, 1.55, 1.7); g.add(inner); (u2.fangs || []).forEach((f) => { f.visible = false; });
      const growth = new THREE.MeshStandardMaterial({ color: 0x4a3a40, roughness: 0.8 }), vein = new THREE.MeshStandardMaterial({ color: 0x3a1a3a, emissive: 0x6a1a8a, emissiveIntensity: 0.6 });
      for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09 + (k % 3) * 0.04, 8, 6), growth); b.position.set((k % 2 ? 0.1 : -0.1) + Math.sin(k) * 0.05, 1.2 + (k % 4) * 0.09, -0.16 - (k % 3) * 0.03); u2.body.add(b); }
      for (let k = 0; k < 4; k++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.3, 0.015), vein); v.position.set(-0.12 + k * 0.08, 1.15, 0.17); v.rotation.z = (k - 1.5) * 0.3; u2.body.add(v); }
      g.userData = Object.assign(u2, { type: 'hulk', inner }); return g;
    }
    if (type === 'brood') {
      const inner = build('mutant', seed); const u2 = inner.userData; inner.scale.set(0.62, 0.62, 0.62); g.add(inner);
      g.userData = Object.assign(u2, { type: 'brood', inner }); return g;
    }
    if (type === 'mega') {
      const skin = new THREE.MeshStandardMaterial({ color: 0x6b6c67, roughness: 0.62, metalness: 0.12, map: EP.visitors.decayTex() }), bone = new THREE.MeshStandardMaterial({ color: 0xcfc2a2, roughness: 0.4 });
      const inky = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.22, metalness: 0.25 });
      const raw = new THREE.MeshStandardMaterial({ color: 0x5a0e0a, roughness: 0.3, metalness: 0.1, emissive: 0x2a0000, emissiveIntensity: 0.6 });
      const blackEye = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.02, metalness: 0.6 }), glow = new THREE.MeshBasicMaterial({ color: 0xff3a12 }), hot = new THREE.MeshBasicMaterial({ color: 0xffb040 });
      const vein = new THREE.MeshStandardMaterial({ color: 0x1a0000, emissive: 0xff2010, emissiveIntensity: 1.4, roughness: 0.6 });
      u.mats.push(skin); u.vein = vein;
      const body = new THREE.Group(); g.add(body); u.body = body;
      // back-bent legs with clawed feet
      u.legs = [-1, 1].map((sd) => {
        const th = new THREE.Group(); th.position.set(sd * 0.6, 2.25, -0.35); body.add(th);
        C(0.32, 0.22, 1.3, skin, 0, -0.6, 0.18, th).rotation.x = 0.35;
        const kn = new THREE.Group(); kn.position.set(0, -1.2, 0.45); th.add(kn);
        C(0.21, 0.14, 1.2, skin, 0, -0.55, -0.22, kn).rotation.x = -0.45;
        for (let k = 0; k < 3; k++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.35, 5), bone); cl.position.set((k - 1) * 0.13, -1.12, 0.05); cl.rotation.x = Math.PI / 2 + 0.3; kn.add(cl); }
        return th;
      });
      // a hunched chest split open over a burning core, belly below
      S(1.05, skin, 0, 3.25, 0.35, body, 1.05, 0.95, 0.9).rotation.x = 0.6;
      S(0.78, skin, 0, 2.45, -0.15, body, 1.0, 0.9, 0.9);
      S(0.62, raw, 0, 3.0, 0.95, body, 1, 1.25, 0.6);
      u.core = S(0.36, glow, 0, 3.0, 1.22, body, 1, 1.3, 0.7); S(0.2, hot, 0, 3.0, 1.38, body, 1, 1.3, 0.6);
      for (let k = 0; k < 7; k++) { const rb = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.045, 4, 12, Math.PI), bone); rb.position.set(0, 2.6 + k * 0.17, 0.95 - k * 0.06); rb.rotation.set(Math.PI / 2 + 0.6, 0, Math.PI); body.add(rb); }
      for (let k = 0; k < 14; k++) { const vn = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5 + Math.random() * 0.6, 4), vein); const a = Math.random() * Math.PI * 2; vn.position.set(Math.cos(a) * 0.95, 2.6 + Math.random() * 1.1, Math.sin(a) * 0.8); vn.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); body.add(vn); }
      // two rows of long bone spikes down the spine
      for (let k = 0; k < 12; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.6 + (k % 6) * 0.14, 5), bone); sp.position.set((k % 2 ? 0.28 : -0.28), 4.05 - Math.floor(k / 2) * 0.33, -0.25 - Math.floor(k / 2) * 0.12); sp.rotation.set(-0.9, 0, (k % 2 ? -0.35 : 0.35)); body.add(sp); }
      // six big black tentacles out of the shoulders and back, thick at the root, whip-thin at the tip
      u.tents = [];
      for (let t = 0; t < 6; t++) {
        const sd = t % 2 ? 1 : -1, row = Math.floor(t / 2);
        const base = new THREE.Group(); base.position.set(sd * (0.45 + row * 0.22), 3.85 - row * 0.32, -0.4 - row * 0.18); base.rotation.set(-0.75 - row * 0.15, 0, sd * (0.55 + row * 0.3)); body.add(base);
        let par = base;
        for (let j = 0; j < 8; j++) { const jg = new THREE.Group(); jg.position.y = j ? 0.4 : 0; par.add(jg); C(Math.max(0.03, 0.16 - j * 0.018), Math.max(0.035, 0.18 - j * 0.018), 0.44, inky, 0, 0.2, 0, jg); if (j % 2 === 1) { const sk = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 4), inky); sk.position.set(0, 0.2, -0.12 + j * 0.004); sk.rotation.x = -1.2; jg.add(sk); } u.tents.push({ g: jg, t, j }); par = jg; }
      }
      /* the head: a long, eyeless skull with a crown of bone. Its whole face splits open sideways: two hinged
         cheek-mandibles packed with hooked teeth swing apart and a lower jaw drops, baring a wet red maw with a
         ring of teeth round a glowing throat */
      const head = new THREE.Group(); head.position.set(0, 3.5, 1.4); body.add(head); u.head = head;
      head.scale.setScalar(1.5);
      const gum = new THREE.MeshStandardMaterial({ color: 0x7a1410, roughness: 0.25, metalness: 0.05, emissive: 0x3a0402, emissiveIntensity: 0.7 });
      const fang = new THREE.MeshStandardMaterial({ color: 0xe8dcc0, roughness: 0.25, metalness: 0.05 });
      S(0.46, skin, 0, 0.12, -0.12, head, 0.82, 0.72, 1.5);                     // the long smooth skull, no eyes at all
      S(0.3, skin, 0, 0.3, -0.5, head, 1.1, 0.7, 1.2);                          // the swell at the back of it
      for (let k = 0; k < 6; k++) { const cr = new THREE.Mesh(new THREE.ConeGeometry(0.05 - k * 0.004, 0.42 - k * 0.03, 5), bone); cr.position.set(0, 0.42 - k * 0.02, 0.05 - k * 0.16); cr.rotation.x = -1.0 - k * 0.08; head.add(cr); }
      for (let k = 0; k < 2; k++) { const hn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.9, 6), bone); hn.position.set(k ? 0.28 : -0.28, 0.28, -0.35); hn.rotation.set(-1.15, 0, k ? -0.55 : 0.55); head.add(hn); }
      // the maw behind the face: red, wet, a ring of teeth round the burning throat
      S(0.3, gum, 0, -0.12, 0.38, head, 1.15, 0.9, 0.7);
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, tt = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.12, 4), fang); tt.position.set(Math.cos(a) * 0.15, -0.12 + Math.sin(a) * 0.12, 0.56); tt.rotation.z = a + Math.PI / 2; head.add(tt); }
      S(0.12, glow, 0, -0.12, 0.5, head, 1.2, 1, 0.6); S(0.07, hot, 0, -0.12, 0.55, head);
      // the cheek-mandibles: hinged at the back of the face, each one a curved blade of skin lined with hooked teeth
      u.mand = [-1, 1].map((sd) => {
        const hg = new THREE.Group(); hg.position.set(sd * 0.2, -0.06, 0.18); hg.userData.sd = sd; head.add(hg);
        const plate = S(0.32, skin, sd * 0.06, 0, 0.3, hg, 0.48, 0.95, 1.3);
        void plate; S(0.24, gum, -sd * 0.05, 0, 0.33, hg, 0.25, 0.72, 1.1);
        for (let k = 0; k < 7; k++) { const tt = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.17 + (k % 2) * 0.06, 4), fang); tt.position.set(-sd * 0.09, 0.2 - k * 0.065, 0.32 + Math.sin(k * 0.6) * 0.12); tt.rotation.z = sd * Math.PI / 2; tt.rotation.y = sd * 0.25; hg.add(tt); }
        const hook = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.36, 5), bone); hook.position.set(-sd * 0.02, -0.05, 0.68); hook.rotation.set(Math.PI / 2, 0, 0); hook.rotation.z = -sd * 0.5; hg.add(hook);
        return hg;
      });
      // the lower jaw drops open under them: long fangs along its edge
      const jaw = new THREE.Group(); jaw.position.set(0, -0.26, 0.12); head.add(jaw); u.jaw = jaw;
      const jm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.62), skin); jm.position.set(0, -0.05, 0.25); jaw.add(jm);
      S(0.16, gum, 0, 0.01, 0.28, jaw, 1, 0.3, 1.6);
      for (let k = -3; k <= 3; k++) { const tt = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.2 + (Math.abs(k) % 2) * 0.08, 4), fang); tt.position.set(k * 0.045, 0.08, 0.53 - Math.abs(k) * 0.03); jaw.add(tt); }
      // strings of drool between the jaws
      for (let k = 0; k < 4; k++) { const dr = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.004, 0.32, 3), gum); dr.position.set(-0.12 + k * 0.08, -0.22, 0.48); head.add(dr); }
      // long arms that reach the ground, four huge claws on each hand
      u.arms = [-1, 1].map((sd) => {
        const sh = new THREE.Group(); sh.position.set(sd * 1.2, 3.55, 0.45); body.add(sh);
        S(0.4, skin, 0, 0.05, 0, sh, 1, 0.85, 0.9);
        S(0.24, skin, 0, -0.55, 0.06, sh, 1, 1.6, 1);
        C(0.21, 0.12, 1.6, skin, 0, -0.8, 0, sh);
        const el = new THREE.Group(); el.position.y = -1.6; sh.add(el);
        S(0.17, bone, 0, 0, -0.08, el);
        C(0.15, 0.09, 1.55, skin, 0, -0.78, 0, el);
        for (let k = 0; k < 3; k++) S(0.06, vein, sd * 0.06, -0.3 - k * 0.45, 0.1, el);
        for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.4, 5), bone); sp.position.set(sd * 0.18, -0.35 - k * 0.4, -0.12); sp.rotation.z = -sd * 1.2; el.add(sp); }
        const hand = new THREE.Group(); hand.position.y = -1.75; el.add(hand);
        // a giant clenched fist: a heavy block of a hand, four fat knuckles, a thumb across, bone studs on the knuckles
        S(0.52, skin, 0, -0.1, 0.05, hand, 1.05, 0.95, 1.1);
        for (let k = 0; k < 4; k++) { S(0.17, skin, (k - 1.5) * 0.24, -0.38, 0.36, hand, 1, 0.9, 1); const st = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 5), bone); st.position.set((k - 1.5) * 0.24, -0.4, 0.55); st.rotation.x = Math.PI / 2; hand.add(st); }
        S(0.16, skin, sd * -0.42, -0.2, 0.3, hand, 1.4, 0.8, 0.9);
        S(0.3, skin, 0, 0.32, 0, hand, 1, 0.8, 1);
        return { sh, el, hand };
      });
      u.carrySlot = new THREE.Group(); u.carrySlot.position.set(0, -0.2, 0.35); u.arms[1].hand.add(u.carrySlot);
      g.scale.setScalar(1.85); // taller than a house, bent low over its knuckles
      g.userData = u; return g;
    }
    if (type === 'behemoth') {
      const skin = new THREE.MeshStandardMaterial({ color: 0x433c34, roughness: 0.95, map: EP.visitors.decayTex() }), bone = new THREE.MeshStandardMaterial({ color: 0xcfc2a2, roughness: 0.5 });
      const blackEye = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.02, metalness: 0.4 }); u.mats.push(skin);
      const body = new THREE.Group(); g.add(body); u.body = body;
      // a hunched barrel of a torso leaning forward over its fists
      S(0.95, skin, 0, 1.95, 0.15, body, 1.25, 0.95, 1.05).rotation.x = 0.5;
      S(0.75, skin, 0, 1.35, -0.35, body, 1.0, 0.8, 0.9);
      for (let k = 0; k < 6; k++) { const rb = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 4, 12, Math.PI), bone); rb.position.set(0, 1.55 + k * 0.16, 0.55 - k * 0.05); rb.rotation.set(Math.PI / 2 + 0.6, 0, Math.PI); body.add(rb); }
      for (let k = 0; k < 9; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.5 + Math.random() * 0.3, 5), bone); sp.position.set((k % 3 - 1) * 0.35, 2.5 - Math.floor(k / 3) * 0.3, -0.35 - Math.floor(k / 3) * 0.15); sp.rotation.x = -1.1; body.add(sp); }
      const head = new THREE.Group(); head.position.set(0, 2.05, 1.05); body.add(head); u.head = head;
      S(0.3, skin, 0, 0, 0, head, 1.1, 0.85, 1.0);
      S(0.05, blackEye, -0.11, 0.06, 0.26, head); S(0.05, blackEye, 0.11, 0.06, 0.26, head);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.14), new THREE.MeshBasicMaterial({ color: 0x0a0202 })); jaw.position.set(0, -0.16, 0.2); head.add(jaw); u.jaw = jaw;
      for (let k = -4; k <= 4; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.08, 4), bone); t.position.set(k * 0.035, -0.1, 0.27); t.rotation.x = Math.PI; head.add(t); }
      // long arms down to the ground, huge fists
      [-1, 1].forEach((sd) => { const a = limb(2.1, 0.22, skin); a.position.set(sd * 1.05, 2.4, 0.45); a.rotation.x = -0.25; body.add(a); u.limbs.push(a); S(0.32, skin, 0, -2.15, 0.05, a, 1.1, 0.8, 1.2); for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.35, 5), bone); sp.position.set(sd * 0.18, -0.4 - k * 0.38, -0.1); sp.rotation.z = -sd * 1.2; a.add(sp); } });
      [-1, 1].forEach((sd) => { const l = limb(1.0, 0.24, skin); l.position.set(sd * 0.5, 1.05, -0.45); body.add(l); u.limbs.push(l); S(0.26, skin, 0, -1.05, 0.12, l, 1, 0.6, 1.4); });
    } else if (type === 'mutant') {
      const skin = new THREE.MeshStandardMaterial({ color: 0x4e4a40, roughness: 0.95, map: EP.visitors.decayTex() });
      const rag = new THREE.MeshStandardMaterial({ color: 0x2e2a22, roughness: 1 });
      const bone = new THREE.MeshStandardMaterial({ color: 0xcfc2a2, roughness: 0.5 });
      const blackEye = new THREE.MeshStandardMaterial({ color: 0xff1408, emissive: 0xff1006, emissiveIntensity: 1.6, roughness: 0.2 }); // red eyes that glow in the dark (Julian)
      u.mats.push(skin);
      const body = new THREE.Group(); g.add(body); u.body = body;
      const torso = C(0.16, 0.19, 0.68, skin, 0, 1.18, 0.02, body); torso.rotation.x = 0.28;
      // exposed ribs and rags
      for (let k = 0; k < 4; k++) { const rb = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.012, 4, 10, Math.PI), bone); rb.position.set(0, 1.08 + k * 0.09, 0.08); rb.rotation.set(Math.PI / 2 + 0.3, 0, Math.PI); body.add(rb); }
      C(0.17, 0.21, 0.3, rag, 0, 0.83, 0, body);
      const head = new THREE.Group(); head.position.set(0, 1.62, 0.16); body.add(head); u.head = head;
      S(0.125, skin, 0, 0, 0, head, 0.88, 1.15, 0.95);
      S(0.03, blackEye, -0.045, 0.02, 0.105, head, 1.2, 0.9, 0.6); S(0.03, blackEye, 0.045, 0.02, 0.105, head, 1.2, 0.9, 0.6);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), new THREE.MeshBasicMaterial({ color: 0x0a0202 })); jaw.position.set(0, -0.085, 0.1); head.add(jaw); u.jaw = jaw;
      for (let k = -2; k <= 2; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.025, 4), bone); t.position.set(k * 0.014, -0.06, 0.112); t.rotation.x = Math.PI; head.add(t); }
      S(0.05, skin, 0.09, 0.07, -0.02, head); // swelling
      // spiky arms with claws
      [-1, 1].forEach((sd) => {
        const a = limb(0.78, 0.045, skin); a.position.set(sd * 0.21, 1.44, 0.1); a.rotation.x = -1.1; body.add(a); u.limbs.push(a);
        for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16 + Math.random() * 0.08, 5), bone); sp.position.set(sd * 0.04, -0.15 - k * 0.12, -0.03); sp.rotation.z = -sd * 1.25; sp.rotation.x = -0.4; a.add(sp); }
        for (let k = -1; k <= 1; k++) { const cl = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.14, 4), bone); cl.position.set(k * 0.025, -0.84, 0.01); cl.rotation.x = Math.PI + 0.2; a.add(cl); }
      });
      [-1, 1].forEach((sd) => { const l = limb(0.82, 0.06, rag); l.position.set(sd * 0.1, 0.82, 0); body.add(l); u.limbs.push(l); });
      // spikes out of the back
      for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.22, 5), bone); sp.position.set((k - 2) * 0.06, 1.25 + (k % 2) * 0.12, -0.16); sp.rotation.x = -1.0; body.add(sp); }
      // fangs: two long, yellowed canines over the lip (the small ones keep them; the big ones lose them in build)
      u.fangs = [-1, 1].map((sd) => { const f = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.075, 5), bone); f.position.set(sd * 0.032, -0.06, 0.115); f.rotation.x = Math.PI + 0.12; head.add(f); return f; });
      // tentacles out of the back (Julian): wet, tapering, each a chain of segments that coils and reaches
      const tent = new THREE.MeshStandardMaterial({ color: 0x3e2a2a, roughness: 0.35, metalness: 0.05 }), sucker = new THREE.MeshStandardMaterial({ color: 0x6a4040, roughness: 0.5 });
      u.tents = [];
      [[-0.09, 1.38, -0.7, 0.5], [0.09, 1.38, 0.7, 0.5], [-0.07, 1.18, -1.2, 0.9], [0.07, 1.18, 1.2, 0.9]].forEach(([x, y, yaw, up], i) => {
        const root = new THREE.Group(); root.position.set(x, y, -0.15); root.rotation.set(-0.9 - up * 0.3, yaw * 0.6, yaw * 0.4); body.add(root);
        const segs = []; let parent = root, r = 0.05;
        for (let k = 0; k < 8; k++) {
          const L = 0.17 - k * 0.01, sg = new THREE.Group(); sg.position.y = k ? segs[k - 1].userData.L : 0; parent.add(sg);
          const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.82, r, L, 6), tent); c.position.y = L / 2; sg.add(c);
          if (k % 2) { const su = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 5, 4), sucker); su.position.set(0, L / 2, r * 0.8); sg.add(su); }
          sg.userData.L = L; segs.push(sg); parent = sg; r *= 0.84;
        }
        u.tents.push({ segs, ph: i * 1.7 + Math.random() * 2, sp: 1.6 + Math.random() * 0.8 });
      });
      u.limbs = [u.limbs[0], u.limbs[1], u.limbs[2], u.limbs[3]];
    } else if (type === 'husk' || type === 'screamer') {
      const body = new THREE.Group(); g.add(body); u.body = body;
      const torso = C(0.17, 0.2, 0.7, fm, 0, 1.15, 0, body); torso.rotation.x = 0.35;
      C(0.15, 0.17, 0.3, dm, 0, 0.8, 0, body);
      const head = new THREE.Group(); head.position.set(0, 1.58, 0.18); body.add(head); u.head = head;
      S(0.13, fm, 0, 0, 0, head, 0.9, 1.2, 1);
      S(0.025, eyeM, -0.045, 0.02, 0.11, head); S(0.025, eyeM, 0.045, 0.02, 0.11, head);
      const jaw = new THREE.Mesh(new THREE.BoxGeometry(type === 'screamer' ? 0.12 : 0.08, type === 'screamer' ? 0.16 : 0.04, 0.04), new THREE.MeshBasicMaterial({ color: 0x0a0202 }));
      jaw.position.set(0, -0.08, 0.1); head.add(jaw); u.jaw = jaw;
      [-1, 1].forEach((s) => { const a = limb(0.75, 0.05, fm); a.position.set(s * 0.22, 1.45, 0.12); a.rotation.x = -1.2; body.add(a); u.limbs.push(a); });
      [-1, 1].forEach((s) => { const l = limb(0.8, 0.065, dm); l.position.set(s * 0.1, 0.82, 0); body.add(l); u.limbs.push(l); });
      if (type === 'screamer') { for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.25, 5), fm); sp.position.set((k - 2) * 0.05, 0.1, -0.08); sp.rotation.x = -0.6; head.add(sp); } }
      // tumours
      S(0.08, fm, 0.14, 1.35, -0.08, body); S(0.05, fm, -0.12, 1.1, 0.12, body);
    } else if (type === 'crawler') {
      const body = new THREE.Group(); g.add(body); u.body = body;
      S(0.25, fm, 0, 0.42, 0, body, 0.8, 0.6, 1.5);
      const head = new THREE.Group(); head.position.set(0, 0.45, 0.42); body.add(head); u.head = head;
      S(0.12, fm, 0, 0, 0, head, 1, 0.9, 1.1);
      for (let k = 0; k < 4; k++) S(0.018, eyeM, (k - 1.5) * 0.035, 0.04, 0.11, head);
      for (let k = 0; k < 6; k++) { const s = k < 3 ? -1 : 1; const l = limb(0.55, 0.035, fm); l.position.set(s * 0.18, 0.45, -0.25 + (k % 3) * 0.25); l.rotation.z = s * 1.0; body.add(l); u.limbs.push(l); }
    } else if (type === 'bloater') {
      const body = new THREE.Group(); g.add(body); u.body = body;
      const belly = S(0.6, new THREE.MeshStandardMaterial({ color: 0x8a8a5a, roughness: 0.4, emissive: 0x2a3a00, emissiveIntensity: 0.5 }), 0, 1.0, 0, body, 1, 1.05, 1);
      u.belly = belly; u.mats.push(belly.material);
      const head = new THREE.Group(); head.position.set(0, 1.75, 0.2); body.add(head); u.head = head;
      S(0.14, fm, 0, 0, 0, head); S(0.03, eyeM, -0.05, 0.03, 0.12, head); S(0.03, eyeM, 0.05, 0.03, 0.12, head);
      for (let k = 0; k < 12; k++) { const a = Math.random() * 6.28, b = Math.random() * 3; S(0.06 + Math.random() * 0.06, new THREE.MeshBasicMaterial({ color: 0xb8ff40 }), Math.cos(a) * Math.sin(b) * 0.58, 1.0 + Math.cos(b) * 0.6, Math.sin(a) * Math.sin(b) * 0.58, body); }
      [-1, 1].forEach((s) => { const l = limb(0.5, 0.11, dm); l.position.set(s * 0.25, 0.5, 0); body.add(l); u.limbs.push(l); });
      [-1, 1].forEach((s) => { const a = limb(0.6, 0.06, fm); a.position.set(s * 0.6, 1.3, 0.1); a.rotation.z = s * 0.4; body.add(a); u.limbs.push(a); });
    } else if (type === 'stalker') {
      const sm = new THREE.MeshStandardMaterial({ color: 0x1a1614, roughness: 0.9, transparent: true, opacity: 0.08 }); u.mats = [sm]; u.ghost = sm;
      const body = new THREE.Group(); g.add(body); u.body = body;
      C(0.1, 0.13, 1.3, sm, 0, 1.8, 0, body);
      const head = new THREE.Group(); head.position.set(0, 2.62, 0.05); body.add(head); u.head = head;
      S(0.11, sm, 0, 0, 0, head, 0.8, 1.6, 0.9);
      const ee = new THREE.MeshBasicMaterial({ color: 0xf0f0ff, transparent: true, opacity: 0.1 }); u.eyes = ee;
      S(0.02, ee, -0.035, 0.05, 0.08, head); S(0.02, ee, 0.035, 0.05, 0.08, head);
      [-1, 1].forEach((s) => { const a = limb(1.5, 0.035, sm); a.position.set(s * 0.15, 2.4, 0); a.rotation.z = s * 0.1; body.add(a); u.limbs.push(a); });
      [-1, 1].forEach((s) => { const l = limb(1.2, 0.05, sm); l.position.set(s * 0.08, 1.2, 0); body.add(l); u.limbs.push(l); });
    } else if (type === 'brute') {
      const body = new THREE.Group(); g.add(body); u.body = body;
      S(0.6, fm, 0, 1.7, 0.1, body, 1.2, 1, 0.9); S(0.45, dm, 0, 1.05, 0, body, 1, 0.9, 0.8);
      const head = new THREE.Group(); head.position.set(0, 2.25, 0.45); body.add(head); u.head = head;
      S(0.16, fm, 0, 0, 0, head); S(0.03, eyeM, -0.06, 0.03, 0.13, head); S(0.03, eyeM, 0.06, 0.03, 0.13, head);
      [-1, 1].forEach((s) => { const a = limb(1.3, 0.16, fm); a.position.set(s * 0.75, 2.0, 0.1); body.add(a); u.limbs.push(a); S(0.22, dm, 0, -1.35, 0, a); });
      [-1, 1].forEach((s) => { const l = limb(0.75, 0.16, dm); l.position.set(s * 0.25, 0.78, 0); body.add(l); u.limbs.push(l); });
      for (let k = 0; k < 6; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.4, 5), new THREE.MeshStandardMaterial({ color: 0xc8b8a0 })); sp.position.set((Math.random() - 0.5) * 0.9, 2.1 + Math.random() * 0.3, -0.3); sp.rotation.x = -0.7; body.add(sp); }
    } else if (type === 'mimic') {
      const fake = EP.visitors.generate(seed || 1, 1, 999);
      fake.mimic = true; fake.vis.twitch = false;
      const human = EP.visitors.build(fake); g.add(human); u.human = human; u.body = human.userData.body; u.head = human.userData.head;
    } else if (type === 'shepherd') {
      const body = new THREE.Group(); g.add(body); u.body = body;
      const bm = new THREE.MeshStandardMaterial({ color: 0x5a4a42, roughness: 0.65 }); u.mats.push(bm);
      S(1.3, bm, 0, 3.6, 0, body, 1, 1.3, 0.9);
      C(0.5, 0.8, 2.0, bm, 0, 2.0, 0, body);
      const head = new THREE.Group(); head.position.set(0, 5.1, 0.6); body.add(head); u.head = head;
      S(0.5, bm, 0, 0, 0, head, 1, 1.4, 1);
      for (let k = 0; k < 9; k++) S(0.06 + Math.random() * 0.05, eyeM, (Math.random() - 0.5) * 0.7, (Math.random() - 0.3) * 0.8, 0.45, head);
      // antler-like spines
      for (let k = 0; k < 8; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.4, 5), bm); sp.position.set((k - 3.5) * 0.15, 0.7, -0.1); sp.rotation.z = (k - 3.5) * 0.25; head.add(sp); }
      for (let k = 0; k < 6; k++) { const s = k < 3 ? -1 : 1; const a = limb(3.2, 0.12, bm); a.position.set(s * 1.0, 4.2 - (k % 3) * 0.5, 0.2); a.rotation.z = s * (0.3 + (k % 3) * 0.25); body.add(a); u.limbs.push(a); }
      [-1, 1].forEach((s) => { const l = limb(2.2, 0.3, bm); l.position.set(s * 0.5, 2.2, 0); body.add(l); u.limbs.push(l); });
    }
    g.userData = u;
    return g;
  }

  // the mega's face opens with its jaw: the two cheek-mandibles swing apart, and twitch while it is open
  function megaFace(u, p) {
    if (!u.mand) return; const o = EP.clamp((u.jaw.rotation.x - 0.1) / 0.9, 0, 1);
    u.mand.forEach((m) => { m.rotation.y = m.userData.sd * (-0.14 + o * 1.1 + Math.sin(p * 13 + m.userData.sd) * 0.05 * o); m.rotation.z = -m.userData.sd * o * 0.18; });
  }
  function animate(g, dt, st, speedFrac, lit) {
    if (g.userData.spider) { EP.rb.animSpider(g, dt, st, speedFrac, g.userData.hpF); return; }
    if (g.userData.type === 'mutant' && EP.m3d && EP.m3d.animMutant(g, dt, st, speedFrac)) { g.userData.phase += dt * (0.5 + speedFrac); return; }
    const u = g.userData; u.phase += dt * (0.5 + speedFrac);
    const p = u.phase, t = u.type;
    if (u.cutTents) u.cutTents.forEach((tn) => tn.chain.forEach((c, i) => { if (i) { c.rotation.x = 0.32 + Math.sin(p * 2.2 + tn.ph + i * 0.7) * (st === 2 ? 0.05 : 0.2); c.rotation.z = Math.sin(p * 1.6 + tn.ph + i) * 0.12; } }));
    if (u.tents) { // the back tentacles coil and reach, faster when it attacks, limp once it is dead
      const tt = performance.now() / 1000, k2 = st === 2 ? 0.15 : st === 1 ? 2.2 : 1;
      u.tents.forEach((T) => T.segs.forEach((sg, k) => { const w = tt * T.sp * k2 + T.ph - k * 0.7; sg.rotation.x = Math.sin(w) * (0.18 + k * 0.03) + (st === 2 ? 0.25 : -0.08); sg.rotation.z = Math.cos(w * 0.8) * (0.14 + k * 0.025); }));
    }
    if (st === 2) { ragdoll(u, dt); return; }
    if (u.rd) u.rd = null;
    const attack = st === 1;
    u.atk = attack ? (u.atk || 0) + dt : 0;
    if (t === 'hulk') {
      // a heavy rolling walk, hunched; the attack is both fists raised high and brought down together
      const s = Math.sin(p * 3.0);
      u.limbs[2].rotation.x = s * 0.4 * speedFrac; u.limbs[3].rotation.x = -s * 0.4 * speedFrac;
      u.body.rotation.x = 0.35 + (attack ? 0 : Math.sin(p * 1.5) * 0.05);
      if (attack) {
        // one slam every 1.6 s: rise for 0.9 s, down in 0.2 s, hold
        const k = (p % 1.6) / 1.6, up = k < 0.56 ? k / 0.56 : k < 0.69 ? 1 - (k - 0.56) / 0.13 : 0;
        const a = -0.6 - up * 2.5; u.limbs[0].rotation.x = a; u.limbs[1].rotation.x = a; u.body.rotation.x = 0.35 - up * 0.5 + (k > 0.56 && k < 0.8 ? 0.35 : 0);
        u.limbs[0].rotation.z = 0.25 * up; u.limbs[1].rotation.z = -0.25 * up;
      } else { u.limbs[0].rotation.x = -0.3 + Math.sin(p * 3) * 0.6 * speedFrac; u.limbs[1].rotation.x = -0.3 - Math.sin(p * 3) * 0.6 * speedFrac; u.limbs[0].rotation.z = 0.3 + Math.sin(p * 1.5) * 0.12; u.limbs[1].rotation.z = -0.3 - Math.sin(p * 1.5 + 1) * 0.12; u.body.rotation.y = Math.sin(p * 3) * 0.14 * speedFrac; u.body.rotation.z = Math.sin(p * 1.5) * 0.07; }
      if (u.jaw) u.jaw.scale.y = attack ? 1.6 : 1;
    } else if (t === 'husk' || t === 'screamer' || t === 'mutant' || t === 'tank' || t === 'brood') {
      /* an open, lurching walk: long strides, the arms swinging loose and wide against the legs, the torso twisting
         and rolling with every step. The attack is a real swing: one arm wound up high and back, whipped down and
         across with the whole body turning into it, then the other arm. */
      const s = Math.sin(p * 4.2), c = Math.cos(p * 4.2), sf = speedFrac, A0 = u.limbs[0], A1 = u.limbs[1];
      u.limbs[2].rotation.x = s * 0.62 * sf; u.limbs[3].rotation.x = -s * 0.62 * sf;
      u.limbs[2].rotation.z = 0.06; u.limbs[3].rotation.z = -0.06;
      if (attack) {
        const per = t === 'tank' ? 1.3 : 1.15, k = (u.atk % per) / per, which = Math.floor(u.atk / per) % 2, sd = which ? -1 : 1;
        const wind = k < 0.42 ? EP.smooth(k / 0.42) : k < 0.56 ? 1 - EP.smooth((k - 0.42) / 0.14) : 0;
        const strike = k < 0.42 ? 0 : k < 0.56 ? EP.smooth((k - 0.42) / 0.14) : 1 - EP.smooth((k - 0.56) / 0.44);
        const S2 = which ? A1 : A0, O = which ? A0 : A1;
        S2.rotation.x = -0.5 - wind * 2.3 + strike * 0.3; S2.rotation.z = sd * (wind * 0.75 - strike * 0.9);
        O.rotation.x = -0.9 + wind * 0.4 - strike * 0.3; O.rotation.z = -sd * (0.25 + strike * 0.2);
        u.body.rotation.y = sd * (-wind * 0.45 + strike * 0.55); u.body.rotation.x = 0.05 + strike * 0.28 - wind * 0.12; u.body.rotation.z = 0;
        u.body.position.y = -strike * 0.05;
      } else {
        // arms swing against the legs, loose and wide; at rest they hang and sway
        const sw = 0.25 + 0.55 * sf;
        A0.rotation.x = -0.32 - s * sw; A1.rotation.x = -0.32 + s * sw;
        A0.rotation.z = 0.28 + Math.sin(p * 2.1) * 0.14 + sf * 0.12; A1.rotation.z = -0.28 - Math.sin(p * 2.1 + 1.3) * 0.14 - sf * 0.12;
        u.body.rotation.y = s * 0.2 * sf; u.body.rotation.x = EP.damp(u.body.rotation.x, 0.08 * sf, 6, dt);
        u.body.rotation.z = Math.sin(p * 2.1) * (0.06 + 0.06 * sf); u.body.position.y = Math.abs(c) * 0.06 * sf;
      }
      if (Math.random() < 0.02) u.head.rotation.z = (Math.random() - 0.5) * 0.8; else u.head.rotation.z = EP.damp(u.head.rotation.z, 0, 3, dt);
      u.head.rotation.x = attack ? -0.15 : Math.sin(p * 2.1) * 0.12;
      if (u.jaw) u.jaw.scale.y = attack || t === 'screamer' ? 1 + Math.abs(Math.sin(p * 8)) : 1;
    } else if (t === 'crawler') {
      u.limbs.forEach((l, i) => { l.rotation.x = Math.sin(p * 14 + i * 1.7) * 0.5 * speedFrac; });
      u.body.position.y = Math.abs(Math.sin(p * 14)) * 0.04;
      if (attack) u.head.position.z = 0.42 + Math.abs(Math.sin(p * 10)) * 0.15;
    } else if (t === 'bloater') {
      const pulse = 1 + Math.sin(p * 3) * 0.04 + (attack ? Math.sin(p * 20) * 0.05 : 0);
      u.belly.scale.set(pulse, pulse * 1.05, pulse);
      u.limbs[0].rotation.x = Math.sin(p * 3) * 0.3 * speedFrac; u.limbs[1].rotation.x = -Math.sin(p * 3) * 0.3 * speedFrac;
      u.body.rotation.z = Math.sin(p * 1.5) * 0.12;
    } else if (t === 'stalker') {
      const s = Math.sin(p * 3);
      u.limbs[2].rotation.x = s * 0.4 * speedFrac; u.limbs[3].rotation.x = -s * 0.4 * speedFrac;
      u.limbs[0].rotation.x = attack ? -1.4 + Math.sin(p * 10) : Math.sin(p * 1.3) * 0.15;
      u.limbs[1].rotation.x = attack ? -1.4 - Math.sin(p * 10) : -Math.sin(p * 1.3) * 0.15;
      const op = EP.clamp(lit, 0.04, 0.95);
      u.ghost.opacity = EP.damp(u.ghost.opacity, op, 6, dt); u.eyes.opacity = Math.max(0.35, u.ghost.opacity);
      u.head.rotation.z = Math.sin(p * 0.7) * 0.3;
    } else if (t === 'brute') {
      const s = Math.sin(p * 2.6);
      u.limbs[2].rotation.x = s * 0.4 * speedFrac; u.limbs[3].rotation.x = -s * 0.4 * speedFrac;
      u.limbs[0].rotation.x = attack ? -Math.abs(Math.sin(p * 5)) * 2.2 : -s * 0.55 * Math.max(0.3, speedFrac); u.limbs[1].rotation.x = attack ? -Math.abs(Math.cos(p * 5)) * 2.2 : s * 0.55 * Math.max(0.3, speedFrac);
      u.limbs[0].rotation.z = 0.25 + Math.sin(p * 1.3) * 0.1; u.limbs[1].rotation.z = -0.25 - Math.sin(p * 1.3 + 1) * 0.1;
      u.body.rotation.z = s * 0.08; u.body.rotation.y = attack ? Math.sin(p * 5) * 0.3 : s * 0.12 * speedFrac;
    } else if (t === 'mimic') {
      if (u.human) {
        const hostile = st === 3;
        EP.visitors.animate(u.human, dt, speedFrac > 0.1 ? 'walk' : 'idle');
        u.human.scale.y = EP.damp(u.human.scale.y, hostile ? 1.35 : 1, 3, dt);
        u.human.scale.x = EP.damp(u.human.scale.x, hostile ? 0.8 : 1, 3, dt);
        if (hostile) { u.head.rotation.z = Math.sin(p * 9) * 0.6; u.human.userData.armL.rotation.x = -1.4 + Math.sin(p * 11) * 0.6; u.human.userData.armR.rotation.x = -1.4 - Math.sin(p * 11) * 0.6; }
      }
    } else if (t === 'mega' && u.script && u.script.n === 'roar') {
      // the roar at the wire: it rears up tall, throws its arms wide, head back, jaws open, then beats its chest
      const sc = u.script; sc.t += dt; const k = sc.t, A0 = u.arms[0], A1 = u.arms[1], L = (a, b2, f) => a + (b2 - a) * EP.clamp(f, 0, 1);
      const up = k < 0.8 ? EP.smooth(k / 0.8) : k < 3.4 ? 1 : 1 - EP.smooth((k - 3.4) / 0.8), beat = k > 2.0 && k < 3.4;
      u.body.rotation.x = L(0.42, -0.35, up); u.body.position.y = L(-0.25, 0.55, up); u.body.rotation.z = Math.sin(k * 3) * 0.04 * up;
      // both arms up and out, mirrored whichever side each shoulder is on
      const wide = beat ? 0.35 : 0.85, s0 = A0.sh.position.x >= 0 ? 1 : -1;
      A0.sh.rotation.x = beat ? -1.5 + Math.abs(Math.sin(k * 10)) * 0.6 : L(-0.5, -2.3, up); A1.sh.rotation.x = beat ? -1.5 + Math.abs(Math.cos(k * 10)) * 0.6 : L(-0.5, -2.3, up);
      A0.sh.rotation.z = s0 * wide * up; A1.sh.rotation.z = -s0 * wide * up; A0.el.rotation.x = beat ? -1.9 : L(-0.2, -0.5, up); A1.el.rotation.x = A0.el.rotation.x;
      u.head.rotation.x = L(0, -0.55, up) + (k > 0.8 && k < 2.0 ? Math.sin(k * 30) * 0.03 : 0); u.jaw.rotation.x = L(0.12, 1.1, up);
      u.legs[0].rotation.x = 0.05; u.legs[1].rotation.x = -0.05;
      { const q = 1 + Math.sin(p * 9) * 0.15 * up; u.core.scale.set(q, 1.3 * q, 0.7 * q); } u.vein.emissiveIntensity = 1.6 + up * 1.4 + Math.sin(p * 12) * 0.6;
      megaFace(u, p);
      if (k > 4.3) u.script = null;
    } else if (t === 'mega' && u.script) {
      // the scripted fist slam: it rears up, locks both fists overhead, brings them down on the jeep, then roars
      const sc = u.script; sc.t += dt; const k = sc.t, A0 = u.arms[0], A1 = u.arms[1], L = (a, b2, f) => a + (b2 - a) * EP.clamp(f, 0, 1);
      let bx, by, sh, el, sz, jaw;
      if (k < 1.1) { const f = k / 1.1, e = f * f * (3 - 2 * f); bx = L(0.42, -0.32, e); by = L(-0.25, 0.45, e); sh = L(-0.5, -3.05, e); el = L(-0.2, -0.55, e); sz = L(0, 0.32, e); jaw = L(0.12, 0.7, e); }
      else if (k < 1.32) { const f = (k - 1.1) / 0.22, e = f * f; bx = L(-0.32, 0.9, e); by = L(0.45, -0.7, e); sh = L(-3.05, -0.55, e); el = L(-0.55, -0.05, e); sz = L(0.32, 0.12, e); jaw = 0.9; }
      else if (k < 2.3) { const f = (k - 1.32) / 0.98, w = Math.sin(f * 18) * 0.04 * (1 - f); bx = 0.9 + w; by = -0.7 + w; sh = -0.55; el = -0.05; sz = 0.12; jaw = L(0.9, 0.3, f); }
      else if (k < 3.0) { const f = (k - 2.3) / 0.7, e = f * f * (3 - 2 * f); bx = L(0.9, -0.05, e); by = L(-0.7, 0.2, e); sh = L(-0.55, -1.6, e); el = L(-0.05, -1.9, e); sz = L(0.12, 0.6, e); jaw = L(0.3, 1.0, e); }
      else { const f = Math.min(1, (k - 3.0) / 1.4); bx = -0.05; by = 0.2; sh = -1.6 + Math.abs(Math.sin(k * 9)) * 0.5; el = -1.9; sz = 0.6; jaw = 1.0 - f * 0.6; if (k > 4.4) u.script = null; }
      u.body.rotation.x = bx; u.body.position.y = by; u.body.rotation.z = 0;
      A0.sh.rotation.x = k > 3.0 ? sh : sh; A1.sh.rotation.x = k > 3.0 ? -1.6 + Math.abs(Math.cos(k * 9)) * 0.5 : sh; A0.el.rotation.x = el; A1.el.rotation.x = el; A0.sh.rotation.z = -sz; A1.sh.rotation.z = sz;
      u.legs[0].rotation.x = k > 1.1 && k < 2.3 ? -0.35 : 0.05; u.legs[1].rotation.x = k > 1.1 && k < 2.3 ? 0.25 : -0.05;
      u.jaw.rotation.x = jaw; u.head.rotation.x = k > 3.0 ? -0.4 : k < 1.1 ? -0.2 * (k / 1.1) : 0.2; megaFace(u, p);
      { const q = 1 + Math.sin(p * 6) * 0.1; u.core.scale.set(q, 1.3 * q, 0.7 * q); } u.vein.emissiveIntensity = 1.6 + Math.sin(p * 9) * 0.8;
    } else if (t === 'mega') {
      // a heavy, swaying lumber; the arms swing low and smash down; the core and veins pulse
      const gal = u.gallop ? 1 : 0, cad = gal ? 3.4 : 2.0, s = Math.sin(p * cad), c2 = Math.cos(p * cad), carrying = u.carrySlot && u.carrySlot.children.length > 0;
      // hunched forward over the knuckles; galloping drops it lower still
      u.body.rotation.x = EP.damp(u.body.rotation.x, attack ? 0.15 : 0.42 + gal * 0.12, 4, dt);
      u.legs[0].rotation.x = s * (0.45 + gal * 0.35) * speedFrac; u.legs[1].rotation.x = -s * (0.45 + gal * 0.35) * speedFrac;
      u.body.position.y = Math.abs(c2) * (0.16 + gal * 0.22) * speedFrac - 0.25; u.body.rotation.z = s * 0.08 * (1 - gal * 0.5);
      const smash = attack ? Math.abs(Math.sin(p * 4.5)) : 0;
      // knuckle-walk: each arm reaches forward and plants as the opposite leg pushes; in a gallop both arms swing together
      const a0 = gal ? -0.55 - c2 * 0.75 : -0.5 - s * 0.6, a1 = gal ? -0.55 - c2 * 0.75 : -0.5 + s * 0.6;
      const idle = !attack && speedFrac < 0.15, beat = idle && Math.sin(p * 0.35) > 0.82;
      if (beat) { // chest beat: fists pound the chest in turn
        u.arms[0].sh.rotation.x = -1.6 + Math.abs(Math.sin(p * 9)) * 0.5; u.arms[0].el.rotation.x = -1.9; u.arms[0].sh.rotation.z = -0.6;
        u.arms[1].sh.rotation.x = -1.6 + Math.abs(Math.cos(p * 9)) * 0.5; u.arms[1].el.rotation.x = -1.9; u.arms[1].sh.rotation.z = 0.6;
      } else { u.arms[0].sh.rotation.z = EP.damp(u.arms[0].sh.rotation.z, 0, 6, dt); u.arms[1].sh.rotation.z = EP.damp(u.arms[1].sh.rotation.z, 0, 6, dt);
        u.arms[0].sh.rotation.x = attack ? -2.4 + smash * 2.4 : a0 * Math.max(speedFrac, 0.35); u.arms[0].el.rotation.x = attack ? -0.3 : -0.2 + (gal ? c2 * 0.3 : 0);
        if (carrying) { u.arms[1].sh.rotation.x = -0.6; u.arms[1].el.rotation.x = -1.6; u.carrySlot.rotation.x = 2.2; }
        else { u.arms[1].sh.rotation.x = attack ? -2.4 + Math.abs(Math.cos(p * 4.5)) * 2.4 : a1 * Math.max(speedFrac, 0.35); u.arms[1].el.rotation.x = attack ? -0.3 : -0.2 + (gal ? c2 * 0.3 : 0); } }
      u.jaw.rotation.x = attack ? 0.5 + Math.abs(Math.sin(p * 8)) * 0.3 : 0.12 + Math.sin(p * 1.3) * 0.08;
      { const k = 1 + Math.sin(p * 6) * 0.1; u.core.scale.set(k, 1.3 * k, 0.7 * k); } u.vein.emissiveIntensity = 1.1 + Math.sin(p * 3) * 0.6;
      u.tents.forEach((q) => { q.g.rotation.x = Math.sin(p * 2.4 + q.t + q.j * 0.7) * 0.3; q.g.rotation.z = Math.cos(p * 1.9 + q.t * 1.3 + q.j) * 0.25; });
      if (Math.random() < 0.015) u.head.rotation.z = (Math.random() - 0.5) * 0.7; else u.head.rotation.z = EP.damp(u.head.rotation.z, 0, 4, dt);
      u.head.rotation.x = Math.sin(p * 0.9) * 0.1; megaFace(u, p);
    } else if (t === 'behemoth') {
      // knuckle-walk: arms and legs alternate, the whole body rolls forward
      const s = Math.sin(p * 2.6);
      u.limbs[0].rotation.x = -0.25 + s * 0.55 * speedFrac + (attack ? -Math.abs(Math.sin(p * 6)) * 1.6 : 0);
      u.limbs[1].rotation.x = -0.25 - s * 0.55 * speedFrac + (attack ? -Math.abs(Math.cos(p * 6)) * 1.6 : 0);
      u.limbs[2].rotation.x = -s * 0.45 * speedFrac; u.limbs[3].rotation.x = s * 0.45 * speedFrac;
      u.body.rotation.z = s * 0.07 * speedFrac; u.body.position.y = Math.abs(Math.cos(p * 2.6)) * 0.12 * speedFrac;
      u.head.rotation.x = Math.sin(p * 1.3) * 0.12; if (u.jaw) u.jaw.scale.y = attack ? 1.5 + Math.abs(Math.sin(p * 9)) * 1.5 : 1;
      if (u.lunge) u.body.rotation.x = -0.35; else u.body.rotation.x = EP.damp(u.body.rotation.x, 0, 6, dt);
    } else if (t === 'shepherd') {
      const s = Math.sin(p * 1.6);
      u.limbs.forEach((l, i) => { if (i < 6) l.rotation.x = Math.sin(p * 1.2 + i) * 0.5 + (attack ? Math.sin(p * 6 + i) * 0.6 : 0); });
      u.limbs[6].rotation.x = s * 0.35 * speedFrac; u.limbs[7].rotation.x = -s * 0.35 * speedFrac;
      u.head.rotation.y = Math.sin(p * 0.5) * 0.4;
    }
  }

  /* ---- death: a full ragdoll. The body topples from the feet like a felled pole, faster and faster, hits the ground,
     bounces once or twice and settles; the arms fly up as it goes over and flop out when it lands, the legs buckle and
     splay, the head whips and lolls. Four ways of landing (on the back, face down, twisted to either side), fixed by
     the monster so the body that stays on the ground lies exactly as it fell. */
  const RAG_HUNCH = { hulk: 1, mega: 1, behemoth: 1, brute: 1, bloater: 0 };
  function ragParts(u) {
    const parts = [], add = (o, role, side) => { if (o) parts.push({ o, role, side, vx: 0, vz: 0, x0: o.rotation.x, z0: o.rotation.z }); };
    if (u.type === 'mega') { u.arms.forEach((a, i) => { add(a.sh, 'arm', i ? 1 : -1); add(a.el, 'fore', i ? 1 : -1); }); u.legs.forEach((l, i) => add(l, 'leg', i ? 1 : -1)); }
    else if (u.human) { const h = u.human.userData; add(h.armL, 'arm', -1); add(h.armR, 'arm', 1); add(h.legL, 'leg', -1); add(h.legR, 'leg', 1); }
    else if (u.type === 'crawler') u.limbs.forEach((l, i) => add(l, 'claw', i < 3 ? -1 : 1));
    else if (u.type === 'bloater') u.limbs.forEach((l, i) => add(l, i < 2 ? 'leg' : 'arm', i % 2 ? 1 : -1));
    else if (u.type === 'shepherd') u.limbs.forEach((l, i) => add(l, i < 6 ? 'arm' : 'leg', i < 6 ? (i < 3 ? -1 : 1) : (i === 6 ? -1 : 1)));
    else u.limbs.forEach((l, i) => add(l, i < 2 ? 'arm' : 'leg', i % 2 ? 1 : -1));
    return parts;
  }
  function ragdoll(u, dt) {
    if (!u.body) return;
    const h = Math.min(dt, 0.05);
    if (!u.rd) {
      const pose = (u.pose != null ? u.pose : 0) & 3, r = EP.RNG(EP.hash('rag', u.type, pose));
      const dir = RAG_HUNCH[u.type] || u.type === 'crawler' ? 1 : pose % 2 ? 1 : -1; // hunched things go down on their faces
      const scale = u.type === 'mega' ? 2.2 : u.type === 'shepherd' ? 2 : u.type === 'behemoth' || u.type === 'hulk' ? 1.5 : u.type === 'crawler' ? 0.6 : 1;
      u.rd = { pose, dir, a: u.body.rotation.x, w: dir * 0.7, end: u.type === 'crawler' ? 0.25 : u.type === 'mega' ? 1.25 : 1.45, k: 9.5 / scale, twist: (pose >= 2 ? (pose === 2 ? 1 : -1) : r.range(-0.3, 0.3)) * 0.42, landed: 0, settled: false, t: 0,
        roll: u.type === 'crawler' ? (pose % 2 ? 1 : -1) * Math.PI * 0.92 : 0, parts: ragParts(u),
        headY: r.range(0.5, 1.0) * (r.next() < 0.5 ? -1 : 1), headX: r.range(-0.2, 0.4), y0: u.body.position.y, ry0: u.body.rotation.y, rz0: u.body.rotation.z };
      const R = u.rd;
      // where each limb ends up, limp on the ground
      R.parts.forEach((q, i) => {
        const rr = EP.RNG(EP.hash('ragl', u.type, pose, i)), back = dir < 0;
        if (q.role === 'arm') { q.tx = back ? rr.range(-0.5, 0.35) - (i % 2 ? 0.2 : 0) : (pose === 1 ? -2.7 + rr.range(-0.3, 0.3) : rr.range(-0.4, 0.2)); q.tz = q.side * (back ? rr.range(0.9, 1.5) : rr.range(0.3, 0.9)); if (pose >= 2 && q.side === (pose === 2 ? 1 : -1)) { q.tx = -1.2; q.tz = -q.side * 0.5; } }
        else if (q.role === 'fore') { q.tx = rr.range(-0.9, -0.2); q.tz = 0; }
        else if (q.role === 'leg') { q.tx = rr.range(-0.35, 0.25) + (i % 2 && pose === 1 ? -0.7 : 0); q.tz = q.side * rr.range(0.08, 0.35); }
        else { q.tx = rr.range(-1.2, -0.4); q.tz = q.side * 0.3; } // a crawler's legs curl up
        // while it goes over: arms thrown up and out, legs kicking
        q.fx = q.role === 'arm' ? (back ? -2.3 : -0.2) + rr.range(-0.3, 0.3) : q.role === 'leg' ? rr.range(-0.6, 0.4) : q.tx;
        q.fz = q.role === 'arm' ? q.side * rr.range(0.5, 1.1) : q.tz;
      });
    }
    const R = u.rd; R.t += h;
    const B = u.body;
    // the topple
    if (!R.settled) {
      R.w += R.dir * R.k * (Math.sin(Math.min(1.5, Math.abs(R.a))) + 0.22) * h; R.a += R.w * h;
      if (R.dir * R.a >= R.end) {
        R.a = R.dir * R.end;
        if (!R.landed) { R.landed = 1; R.parts.forEach((q, i) => { const kick = ((i * 7919) % 13 - 6) / 6; q.vx += kick * 5 * R.dir; q.vz += q.side * 4; }); R.hw = -R.dir * 5; }
        R.w = -R.w * 0.28; if (Math.abs(R.w) < 0.6 || R.landed > 2) { R.settled = true; R.w = 0; } else R.landed++;
      }
    } else R.a = EP.damp(R.a, R.dir * R.end, 10, h);
    const f = EP.clamp(Math.abs(R.a) / R.end, 0, 1);
    B.rotation.x = R.a; B.rotation.z = R.rz0 * (1 - f) + R.twist * f + (R.roll ? R.roll * EP.smooth(EP.clamp(R.t / 0.6, 0, 1)) : 0); B.rotation.y = R.ry0 * (1 - f);
    B.position.y = R.y0 * (1 - f) - f * (u.type === 'crawler' ? -0.25 : 0.14);
    // the limbs: springs that chase the flailing pose while it falls and the limp pose once it is down
    const stiff = R.landed ? 34 : 22, damp = R.landed ? 6.5 : 4;
    R.parts.forEach((q) => {
      const tx = R.landed ? q.tx : q.fx, tz = R.landed ? q.tz : q.fz;
      q.vx += ((tx - q.o.rotation.x) * stiff - q.vx * damp) * h; q.vz += ((tz - q.o.rotation.z) * stiff - q.vz * damp) * h;
      q.o.rotation.x += q.vx * h; q.o.rotation.z += q.vz * h;
    });
    // the head whips back on impact and lolls to one side
    if (u.head) {
      R.hv = (R.hv || 0) + (R.hw || 0); R.hw = 0;
      const hx = R.landed ? R.headX : -R.dir * 0.35;
      R.hv += ((hx - u.head.rotation.x) * 30 - R.hv * 5) * h; u.head.rotation.x += R.hv * h;
      u.head.rotation.y = EP.damp(u.head.rotation.y, R.landed ? R.headY : 0, 4, h); u.head.rotation.z = EP.damp(u.head.rotation.z, R.landed ? R.headY * 0.4 : 0, 4, h);
    }
    if (u.jaw && u.jaw.rotation) u.jaw.rotation.x = EP.damp(u.jaw.rotation.x, 0.5, 4, h);
    if (u.tents) u.tents.forEach((q) => { q.g.rotation.x = EP.damp(q.g.rotation.x, 0.25 + q.j * 0.05, 3, h); });
  }

  // =================== HOST SIMULATION ===================
  let nextId = 1;
  /* ---- the lab mark. Very rare (1 in 20 of the humanoid kinds), never out on a jeep mission. A marked one has red
     eyes, a few black tentacles on its back and a red cut down its chest; the cut is part of the torso, so it is
     still there on the corpse. */
  const CUT_TYPES = ['husk', 'stalker', 'screamer', 'mimic', 'mutant', 'tank'], CUT_CHANCE = 1 / 20;
  const cutM = new THREE.MeshStandardMaterial({ color: 0xc01818, emissive: 0xb01010, emissiveIntensity: 1.4, roughness: 0.3 });
  const cutLipM = new THREE.MeshStandardMaterial({ color: 0x3a0606, roughness: 0.5 });
  const redEyeM = new THREE.MeshBasicMaterial({ color: 0xff1608 });
  const tentM = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.3, metalness: 0.15 });
  const _rc = new THREE.Raycaster();
  function surfaceHit(root, from, dir) {
    const meshes = []; root.traverse((o) => { if (o.isMesh && o.material !== eyeM && o.material !== redEyeM) meshes.push(o); });
    _rc.set(from, dir); _rc.far = 10; const h = _rc.intersectObjects(meshes, false)[0]; return h ? h.point : null;
  }
  function markCut(g, type) {
    const u = g.userData || {}, T = TYPES[type] || TYPES.mutant, body = u.body || g, head = u.head;
    if (u.cutDone) return; u.cutDone = 1;
    g.updateMatrixWorld(true);
    const hp = head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, T.h * 0.88, 0.15), k = T.h / 1.85;
    const cy = hp.y - 0.36 * k;
    /* the cut: four ragged red strips on a dark lip, laid on the front of the chest */
    const fr = surfaceHit(body, new THREE.Vector3(0.02, cy, 4), new THREE.Vector3(0, 0, -1)) || new THREE.Vector3(0, cy, T.r * 0.9);
    const cut = new THREE.Group(), L = 0.34 * k;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(0.075 * k, L + 0.05 * k, 0.03), cutLipM); cut.add(lip);
    for (let i = 0; i < 4; i++) { const sg = new THREE.Mesh(new THREE.BoxGeometry(0.035 * k, L / 4 + 0.03 * k, 0.03), cutM); sg.position.set(i % 2 ? 0.012 * k : -0.012 * k, L / 2 - L / 8 - i * L / 4, 0.012); sg.rotation.z = i % 2 ? 0.28 : -0.28; cut.add(sg); }
    cut.position.copy(body.worldToLocal(fr.clone())); cut.position.z += 0.005; cut.rotation.z = 0.45; body.add(cut);
    /* red eyes */
    let eyes = 0;
    if (head) head.traverse((o) => { if (o.isMesh && (o.material === eyeM || (o.material && o.material.color && o.material.color.getHex() < 0x101010 && o.geometry && o.geometry.type === 'SphereGeometry'))) { o.material = redEyeM; eyes++; } });
    if (!eyes && head) [-1, 1].forEach((sd) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), redEyeM); e.position.set(sd * 0.045, 0.02, 0.12); head.add(e); });
    /* three black tentacles out of the upper back, curling up and over */
    const bk = surfaceHit(body, new THREE.Vector3(0, cy + 0.08 * k, -4), new THREE.Vector3(0, 0, 1)) || new THREE.Vector3(0, cy + 0.08 * k, -T.r * 0.8);
    const base = body.worldToLocal(bk.clone()); u.cutTents = [];
    for (let t = 0; t < 3; t++) {
      let parent = new THREE.Group(); parent.position.set(base.x + (t - 1) * 0.09 * k, base.y + (t === 1 ? 0.07 : 0) * k, base.z - 0.01); parent.rotation.set(-0.9 - (t === 1 ? 0.25 : 0), (t - 1) * 0.55, 0); body.add(parent);
      const chain = [parent];
      for (let s2 = 0; s2 < 6; s2++) {
        const r0 = (0.032 - s2 * 0.0045) * k, len = (0.13 - s2 * 0.008) * k;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(Math.max(0.006, r0 - 0.004 * k), Math.max(0.008, r0), len, 6), tentM); seg.position.y = len / 2; parent.add(seg);
        const nx = new THREE.Group(); nx.position.y = len; nx.rotation.x = 0.32; parent.add(nx); parent = nx; chain.push(nx);
      }
      u.cutTents.push({ chain, ph: t * 2.1 + Math.random() });
    }
  }
  function spawn(world, type, x, z, extra) {
    const T = TYPES[type];
    const m = { id: nextId++, t: type, x, z, hp: T.hp, st: 0, ry: 0, cd: 0, seg: -1, life: 0, stuck: 0, lx: x, lz: z, side: Math.random() * 2 - 1, scream: 6 + Math.random() * 6, summon: 10 };
    if (extra) Object.assign(m, extra);
    if (!(extra && 'rc' in extra) && CUT_TYPES.indexOf(type) >= 0 && !(EP.veh && EP.veh.onMission && EP.veh.onMission(world)) && Math.random() < CUT_CHANCE) m.rc = 1;
    if (m.rc && EP.veh && EP.veh.onMission && EP.veh.onMission(world)) m.rc = 0;
    world.monsters.push(m);
    return m;
  }
  function setNextId(n) { nextId = Math.max(nextId, n); }

  // pick the next point for monster m on its way to target p, through rooms, doors and breaches
  function waypoint(m, p, world, W) {
    const mr = W.roomOf(m.x, m.z), pr = W.roomOf(p.x, p.z);
    const outside = (r) => r === 'out' || r === 'pen';
    if (mr === pr) return { x: p.x, z: p.z, direct: true };
    if (outside(mr)) {
      if (outside(pr)) return { x: p.x, z: p.z, direct: true };
      const b = nearestBreach(m, W, false, p);
      if (b) return b;
      const seg = assignSeg(m, W);
      if (!seg) return { x: p.x, z: p.z };
      const T = TYPES[m.t];
      const ox = seg.x + seg.nx * (T.r + 0.35) + (seg.alongX ? m.side * (seg.len * 0.35) : 0);
      const oz = seg.z + seg.nz * (T.r + 0.35) + (seg.alongX ? 0 : m.side * (seg.len * 0.35));
      return { x: ox, z: oz, seg };
    }
    if (outside(pr)) {
      if (mr === 'booth' && windowBroken(W)) return { x: -27.4, z: 0 };
      if (mr !== 'yard') { const h = W.nextHop(mr, 'yard', m.x, m.z); if (h) return h; }
      const b = nearestBreach(m, W, true); if (b) return b;
      return { x: p.x, z: p.z };
    }
    const h = W.nextHop(mr, pr, m.x, m.z);
    if (h) return h;
    return { x: p.x, z: p.z };
  }
  function windowBroken(W) { const s = W.segments.find((q) => q.kind === 'window'); return s && s.hp <= 0; }
  function breaches(W) {
    const out = [];
    W.segments.forEach((s) => {
      if (s.covered || s.qzone) return;
      if (s.kind === 'fence' && s.hp <= 0) out.push(s);
      if (s.kind === 'window' && s.hp <= 0) out.push(s);
      if (s.kind === 'gate' && (s.hp <= 0 || s.doors.some((d) => W.doors[d] && W.doors[d].amt > 0.5))) out.push(s);
    });
    return out;
  }
  function nearestBreach(m, W, fromInside, p) {
    const list = breaches(W); if (!list.length) return null;
    let best = null, bd = 1e9;
    for (const s of list) { const d = EP.dist2(m.x, m.z, s.x, s.z) + (p ? EP.dist2(s.x, s.z, p.x, p.z) * 0.6 : 0); if (d < bd) { bd = d; best = s; } }
    if (!fromInside && best.kind !== 'gate' && best.kind !== 'window') {
      const segDist = (() => { const sg = assignSeg(m, W); return sg ? EP.dist2(m.x, m.z, sg.x, sg.z) : 1e9; })();
      if (bd > segDist + 26) return null; // breach too far: keep chewing the nearest wire
    }
    const outside = { x: best.x + best.nx * 1.3, z: best.z + best.nz * 1.3 };
    const inner = { x: best.x - best.nx * 1.5, z: best.z - best.nz * 1.5 };
    const side = (m.x - best.x) * best.nx + (m.z - best.z) * best.nz; // >0 outside the wire
    if (!fromInside) {
      if (side > 0.35 && EP.dist2(m.x, m.z, outside.x, outside.z) > 0.8) return { x: outside.x, z: outside.z, breach: best };
      return { x: inner.x, z: inner.z, breach: best, through: true };
    }
    if (side < -0.35 && EP.dist2(m.x, m.z, inner.x, inner.z) > 0.8) return { x: inner.x, z: inner.z, breach: best };
    return { x: outside.x, z: outside.z, breach: best, through: true };
  }
  function assignSeg(m, W) {
    let s = m.seg >= 0 ? W.segments[m.seg] : null;
    if (!s || s.hp <= 0) {
      let best = null, bd = 1e9;
      W.segments.forEach((q) => { if (q.hp > 0 && !q.covered && !q.qzone) { const d = EP.dist2(m.x, m.z, q.x, q.z) + Math.random() * 4; if (d < bd) { bd = d; best = q; } } });
      s = best; m.seg = s ? s.i : -1;
    }
    return s;
  }

  // ---- the mega mutant: through the zone fence, through a cell wall, grab someone, carry them off ----
  const megaFilter = (c) => c.kind === 'wall' || c.kind === 'fence';
  const MEGA_TAKES = 3; // per raid, then it goes back to the forest
  function megaPlan(m, world) {
    if ((m.taken || 0) >= MEGA_TAKES) return false;
    const X = EP.worldExtra, counts = [0, 0, 0, 0, 0];
    (world.cell || []).forEach((c) => { counts[X.cellOf(c.seat).c]++; });
    const side = m.x > X.ZONE_C[0] ? 1 : -1;
    let best = -1, bs = 0;
    X.CELLS.forEach((cl) => { if (!counts[cl.c]) return; const sc = counts[cl.c] * 10 + (cl.side === side ? 5 : 0); if (sc > bs) { bs = sc; best = cl.c; } });
    if (best < 0) return false;
    const cl = X.CELLS[best], r = TYPES.mega.r, Z = X.ZONE, route = [];
    // on the wrong side of the zone it goes round the north end
    if (side !== cl.side) route.push({ x: side > 0 ? Z.maxX + 5 : Z.minX - 5, z: Z.maxZ + 5 }, { x: cl.fenceX + cl.side * 5, z: Z.maxZ + 5 });
    route.push({ x: cl.fenceX + cl.side * 4.5, z: cl.cz });
    route.push({ x: cl.fenceX + cl.side * (r + 0.35), z: cl.cz, seg: cl.fenceSeg });
    route.push({ x: cl.wallX + cl.side * (r + 0.35), z: cl.cz, seg: cl.panelSeg });
    route.push({ x: (cl.x0 + cl.x1) / 2, z: cl.cz, grab: cl.c });
    m.route = route; m.ms = 'go'; m.tc = cl.c;
    return true;
  }
  // ---- night 8: the changed go for the quarantine block: through the zone fence by a cell; then most hunt the
  // guards in the yard, and two break the cell wall and let the people inside out
  function qzPlan(m, world) {
    const X = EP.worldExtra, counts = [0, 0, 0, 0, 0];
    (world.cell || []).forEach((c) => { counts[X.cellOf(c.seat).c]++; });
    const side = m.x > X.ZONE_C[0] ? 1 : -1;
    let best = 0, bs = -1;
    X.CELLS.forEach((cl) => { const sc = (m.qz === 2 ? counts[cl.c] * 10 : 0) + (cl.side === side ? 6 : 0) + Math.random() * 4; if (sc > bs) { bs = sc; best = cl.c; } });
    const cl = X.CELLS[best], r = TYPES[m.t].r, Z = X.ZONE, jz = (Math.random() - 0.5) * 2.4, route = [];
    if (side !== cl.side) route.push({ x: side > 0 ? Z.maxX + 5 : Z.minX - 5, z: Z.maxZ + 5 }, { x: cl.fenceX + cl.side * 5, z: Z.maxZ + 5 });
    route.push({ x: cl.fenceX + cl.side * 4.5, z: cl.cz + jz });
    route.push({ x: cl.fenceX + cl.side * (r + 0.35), z: cl.cz + jz, seg: cl.fenceSeg, breach: 1 });
    if (m.qz === 2) { route.push({ x: cl.wallX + cl.side * (r + 0.35), z: cl.cz + jz * 0.4, seg: cl.panelSeg }); route.push({ x: (cl.x0 + cl.x1) / 2, z: cl.cz, free: cl.c }); }
    m.route = route;
  }
  function qzTick(m, world, dt, alive, W, out, T, filter) {
    if (!m.route) qzPlan(m, world);
    // whoever comes within reach gets clawed
    if (m.cd <= 0) for (const q of alive) if (EP.dist2(q.x, q.z, m.x, m.z) < T.r + 0.9) { m.cd = 1.15; m.st = 1; m.ry = Math.atan2(q.x - m.x, q.z - m.z); out.hits.push([q.peer, T.dmg, m.t]); out.fx.push(['bite', m.x, m.z]); return true; }
    const it = m.route[0];
    if (!it) { m.qz = 0; m.zone = 1; m.route = null; return false; }
    const dx = it.x - m.x, dz = it.z - m.z, d = Math.hypot(dx, dz);
    if (it.seg != null && it.seg >= 0 && d < 0.8) {
      const sg = W.segments[it.seg];
      if (sg && sg.hp > 0) { m.st = 1; m.moving = 0; m.ry = Math.atan2(-sg.nx, -sg.nz); out.segDmg.push([sg.i, T.fence * dt]); if (Math.random() < dt * 1.5) out.fx.push(['fence', sg.x, sg.z]); return true; }
      if (it.breach && !world.qzb) { world.qzb = 1; out.fx.push(['qzbreach', sg ? sg.x : m.x, sg ? sg.z : m.z]); }
      m.route.shift();
      if (it.breach && m.qz === 1) { m.qz = 0; m.zone = 1; m.route = null; return false; }
      return true;
    }
    if (it.free != null && d < 0.9) {
      // they open the cell: the people inside run for the forest
      const X = EP.worldExtra, gone = (world.cell || []).filter((c) => X.cellOf(c.seat).c === it.free).slice(0, 3);
      world.cell = world.cell.filter((c) => gone.indexOf(c) < 0);
      if (gone.length) { world.money = Math.max(0, (world.money || 0) - 20 * gone.length); world.freed = (world.freed || 0) + gone.length; out.fx.push(['qfree' + gone.length, it.free, 0]); }
      m.qz = 0; m.zone = 1; m.route = null; return false;
    }
    if (d > 0.25) {
      const sp = T.speed * 1.1; let nx = m.x + dx / d * Math.min(d, sp * dt), nz = m.z + dz / d * Math.min(d, sp * dt);
      [nx, nz] = W.collide(nx, nz, T.r * 0.8, filter); m.x = nx; m.z = nz; m.ry = EP.angLerp(m.ry, Math.atan2(dx, dz), Math.min(1, dt * 6)); m.moving = 1; m.st = 0;
    } else m.route.shift();
    return true;
  }
  function megaExit(cl) { const r = TYPES.mega.r; return [{ x: cl.wallX + cl.side * (r + 0.35), z: cl.cz }, { x: cl.fenceX + cl.side * (r + 0.35), z: cl.cz }, { x: cl.fenceX + cl.side * 4.5, z: cl.cz }, { x: cl.fenceX + cl.side * 34, z: cl.cz, escape: 1 }]; }
  function megaTick(m, world, dt, alive, W, out) {
    const T = TYPES.mega;
    m.swing = Math.max(0, (m.swing || 0) - dt);
    if (!m.route || !m.route.length) {
      if (!megaPlan(m, world)) { if (m.ms) { m.flee = true; out.fx.push(['megaleave', m.x, m.z]); return true; } return false; }
    }
    // swats whoever gets in reach, without stopping
    if (m.cd <= 0) for (const q of alive) { if (EP.dist2(q.x, q.z, m.x, m.z) < T.r + 1.3) { m.cd = 1.5; m.swing = 0.6; out.hits.push([q.peer, T.dmg, 'mega']); out.fx.push(['megaslam', m.x, m.z]); break; } }
    const it = m.route[0];
    const dx = it.x - m.x, dz = it.z - m.z, d = Math.hypot(dx, dz);
    if (it.seg != null && it.seg >= 0 && d < 0.7) {
      const sg = W.segments[it.seg];
      if (sg && sg.hp > 0) { m.st = 1; m.moving = 0; m.ry = Math.atan2(-sg.nx, -sg.nz); m.slamT = (m.slamT == null ? 0.9 : m.slamT) - dt; if (m.slamT <= 0) { m.slamT = 1.8; m.swing = 0.6; out.segDmg.push([sg.i, sg.kind === 'concrete' ? 71 : 9999]); out.fx.push(['megaslam', sg.x, sg.z]); } if (Math.random() < dt * 2.4) out.fx.push([sg.kind === 'concrete' ? 'megawall' : 'megafence', sg.x, sg.z]); return true; }
    }
    if (d > 0.5) {
      if (m.chargeT == null) m.chargeT = 0; m.chargeT -= dt; if (m.chargeT < -4) m.chargeT = 2.2; const galloping = m.chargeT > 0 || d < 14;
      m.gallop = galloping ? 1 : 0; const sp = T.speed * (m.carry ? 1.15 : 1) * (galloping ? 1.7 : 1);
      let nx = m.x + dx / d * Math.min(d, sp * dt), nz = m.z + dz / d * Math.min(d, sp * dt);
      [nx, nz] = W.collide(nx, nz, T.r * 0.7, megaFilter);
      const moved = Math.hypot(nx - m.x, nz - m.z);
      m.stuck = moved < sp * dt * 0.2 ? (m.stuck || 0) + dt : 0;
      if (m.stuck > 2.5) { m.stuck = 0; nx = it.x; nz = it.z; } // shoulders through whatever is in the way
      m.x = nx; m.z = nz; m.moving = 1; m.st = m.swing > 0 ? 1 : 0; m.ry = EP.angLerp(m.ry, Math.atan2(dx, dz), Math.min(1, dt * 3));
      return true;
    }
    m.route.shift();
    const X = EP.worldExtra;
    if (it.grab != null) {
      const cl = X.CELLS[it.grab], inCell = (world.cell || []).filter((c) => X.cellOf(c.seat).c === cl.c);
      if (inCell.length) { const v = inCell.find((c) => c.k) || inCell[0]; world.cell = world.cell.filter((c) => c !== v); m.carry = { i: v.i, day: v.day, k: v.k, seat: v.seat }; out.fx.push(['megagrab', m.x, m.z]); }
      m.route = megaExit(cl); m.ms = m.carry ? 'carry' : 'leave';
    } else if (it.escape) {
      if (m.carry) { out.stolen.push(m.carry); m.carry = null; m.taken = (m.taken || 0) + 1; }
      m.route = null;
    }
    return true;
  }

  // host tick: players = [{peer,x,z,alive}], returns events
  // fence gates and small fence doors hold the changed back until the gate is broken (interior doors they burst)
  const GATE_IDS = { gate: 1, gate2: 1, egate: 1, egate2: 1, mailgate: 1, mailgate2: 1, sdoor: 1, lgate: 1, zgate: 1 };
  let gateSeg = null;
  function gateShut(W, c) {
    if (!gateSeg) { gateSeg = {}; W.segments.forEach((sg) => { if (sg.kind === 'gate' && sg.doors) sg.doors.forEach((id) => { gateSeg[id] = sg; }); }); }
    const d = W.doors[c.ref]; if (!d || d.amt > 0.5) return false;
    const sg = gateSeg[c.ref]; return !(sg && sg.hp <= 0);
  }
  // the quarantine zone, its hallway and the block are not theirs to attack: only the mega mutant goes there
  function inQuarantine(x, z) {
    const X = EP.worldExtra; if (!X || !X.ZONE) return false;
    const Z = X.ZONE, H = X.HALL;
    return (x > Z.minX - 0.4 && x < Z.maxX + 0.4 && z > Z.minZ - 0.4 && z < Z.maxZ + 0.4) || (x > H.minX - 0.4 && x < H.maxX + 0.4 && z > H.minZ && z < H.maxZ);
  }
  const DECOY = { peer: null, x: -2, z: 4, alive: true, decoy: true };
  function hostTick(world, dt, players, W, out) {
    const alive = players.filter((p) => p.alive);
    const baseT = alive.filter((p) => !inQuarantine(p.x, p.z));
    const wb = windowBroken(W);
    // monsters burst interior doors, not fence gates, and once the booth window is smashed climb in over the desk
    const filter = (c) => (c.kind !== 'door' || (GATE_IDS[c.ref] && gateShut(W, c))) && !(wb && c.minX < -25.5 && (c.kind === 'win' || (c.kind === 'furn' && c.maxX < -24)));
    for (const m of world.monsters) {
      const T = TYPES[m.t];
      m.life += dt;
      if (m.st === 2) { m.dead = (m.dead || 0) + dt; continue; }
      m.cd = Math.max(0, m.cd - dt);
      if (m.t === 'spider') { if (EP.rb) EP.rb.spiderTick(m, world, dt, alive, W, out, filter); continue; }
      // mimic: walks to gate and knocks until someone gets close or the gate opens
      if (m.t === 'mimic' && m.st !== 3) {
        const near = alive.some((p) => EP.dist2(p.x, p.z, m.x, m.z) < 3.2 && W.roomOf(p.x, p.z) === 'out');
        const gateOpen = W.doors.gate.amt > 0.4 || W.segments.find((s) => s.kind === 'gate').hp <= 0;
        if (near || gateOpen || m.hp < TYPES.mimic.hp || m.life > 70) { m.st = 3; out.fx.push(['scream', m.x, m.z]); }
        else {
          const tx = -28.2, tz = 16 + m.side;
          const d = EP.dist2(m.x, m.z, tx, tz);
          if (d > 0.4) { m.x += (tx - m.x) / d * T.speed * dt; m.z += (tz - m.z) / d * T.speed * dt; m.ry = Math.atan2(tx - m.x, tz - m.z); m.moving = 1; }
          else { m.moving = 0; m.ry = Math.PI / 2; m.knock = (m.knock || 0) - dt; if (m.knock <= 0) { m.knock = 7; out.fx.push(['knock', -26.2, 16]); out.fx.push(['plea', m.x, m.z]); } }
          continue;
        }
      }
      if (T.regen && m.hp < T.hp) m.hp = Math.min(T.hp, m.hp + T.regen * dt);
      if (m.kb) { // knockback from a baton blow
        const [kx, kz] = W.collide(m.x + m.kb[0] * dt * 6, m.z + m.kb[1] * dt * 6, T.r * 0.8, filter); m.x = kx; m.z = kz;
        m.kbT = (m.kbT || 0) - dt; if (m.kbT <= 0) m.kb = null; m.moving = 0; continue;
      }
      // a monster that gave up walks back into the forest and disappears
      if (m.flee) {
        const d0 = Math.hypot(m.x, m.z) || 1, sp = T.speed * 1.2;
        let nx = m.x + m.x / d0 * sp * dt, nz = m.z + m.z / d0 * sp * dt; [nx, nz] = W.collide(nx, nz, T.r * 0.8, filter);
        m.ry = Math.atan2(m.x, m.z); m.x = nx; m.z = nz; m.moving = 1; m.st = 0;
        if (d0 > 62) m.gone = true;
        continue;
      }
      if (m.linger && m.win && alive.some((q) => EP.dist2(q.x, q.z, m.x, m.z) < 7)) { m.win = 0; m.seg = -1; } // someone came out for it: now it hunts them
      if (m.expd || m.chase) continue; // the expedition's mega and day 8's chase are steered by their own scripts
      if (m.qz && qzTick(m, world, dt, alive, W, out, T, filter)) continue;
      if (m.t === 'mega' && (world.day || 0) < 10) { m.hp = Math.max(1, m.hp); if (!m.flee && m.hp <= T.hp - 800) { m.flee = true; m.route = null; out.fx.push(['megaretreat', m.x, m.z]); continue; } }
      if (m.t === 'mega' && megaTick(m, world, dt, alive, W, out)) continue;
      // the brood keeps close around its brute until something to bite is near
      if (m.lead) {
        const L = world.monsters.find((q) => q.id === m.lead && q.st !== 2 && !q.gone);
        const prey = alive.some((p) => EP.dist2(p.x, p.z, m.x, m.z) < 8);
        if (L && !prey && L.st !== 1) {
          const a = m.slot * 1.57 + L.ry, tx = L.x + Math.sin(a) * 1.9, tz = L.z + Math.cos(a) * 1.9, d = EP.dist2(m.x, m.z, tx, tz);
          if (d > 0.3) { const sp = d > 3 ? T.speed : TYPES.brute.speed * 1.1; let nx = m.x + (tx - m.x) / d * Math.min(d, sp * dt), nz = m.z + (tz - m.z) / d * Math.min(d, sp * dt); [nx, nz] = W.collide(nx, nz, T.r * 0.8, filter); m.ry = EP.angLerp(m.ry, Math.atan2(tx - m.x, tz - m.z), Math.min(1, dt * 8)); m.x = nx; m.z = nz; m.moving = 1; }
          else { m.moving = 0; m.ry = EP.angLerp(m.ry, L.ry, Math.min(1, dt * 4)); }
          m.st = 0; continue;
        }
        m.lead = 0;
      }
      // forest path mutants wander near their nest until someone comes close
      if (m.home) {
        let tgt = null, td = m.aggro ? 34 : 17;
        for (const q of alive) { const d = EP.dist2(q.x, q.z, m.x, m.z); if (d < td && W.roomOf(q.x, q.z) === 'out' && (!m.rbz || W.rayWalls(m.x, m.z, (q.x - m.x) / (d || 1), (q.z - m.z) / (d || 1), d) >= d - 0.6)) { td = d; tgt = q; } }
        if (EP.dist2(m.x, m.z, m.home[0], m.home[1]) > 60) tgt = null;
        if (!tgt) {
          m.aggro = false;
          if (!m.wp || EP.dist2(m.x, m.z, m.wp[0], m.wp[1]) < 0.6) m.wp = [m.home[0] + (Math.random() - 0.5) * 12, m.home[1] + (Math.random() - 0.5) * 12];
          const dx = m.wp[0] - m.x, dz = m.wp[1] - m.z, d = Math.hypot(dx, dz) || 1, sp = T.speed * (EP.dist2(m.x, m.z, m.home[0], m.home[1]) > 14 ? 1 : 0.35);
          let nx = m.x + dx / d * sp * dt, nz = m.z + dz / d * sp * dt; [nx, nz] = W.collide(nx, nz, T.r * 0.8, filter);
          m.x = nx; m.z = nz; m.ry = EP.angLerp(m.ry, Math.atan2(dx, dz), Math.min(1, dt * 4)); m.moving = 1; m.st = 0;
          continue;
        }
        if (!m.aggro) out.fx.push(['scream', m.x, m.z]);
        m.aggro = true;
      }
      if (!alive.length) { m.moving = 0; continue; }
      // nearest living target at the main base; with everyone in the quarantine zone they go for the base anyway
      let pool = baseT.length ? baseT : [DECOY];
      // one that turned in the block stays in the quarantine yard and hunts whoever comes out to it
      if (m.zone) { const zp = alive.filter((q) => inQuarantine(q.x, q.z)); if (!m.wz || EP.dist2(m.x, m.z, m.wz[0], m.wz[1]) < 1.5) m.wz = [-24 + Math.random() * 10, 25.5 + Math.random() * 3]; pool = zp.length ? zp : [{ peer: null, x: m.wz[0], z: m.wz[1], alive: true, decoy: true }]; }
      let p = pool[0], pd = 1e9;
      for (const q of pool) { const d = EP.dist2(q.x, q.z, m.x, m.z); if (d < pd) { pd = d; p = q; } }
      // screamer keeps distance and screams
      if (m.t === 'screamer') {
        m.scream -= dt;
        if (m.scream <= 0) { m.scream = 9 + Math.random() * 5; out.fx.push(['scream', m.x, m.z]); out.stress.push([m.x, m.z, 14]);
          for (let k = 0; k < 2; k++) out.spawn.push(['crawler', m.x + Math.random() * 2 - 1, m.z + Math.random() * 2 - 1]); }
      }
      if (m.t === 'shepherd') {
        m.summon -= dt;
        if (m.summon <= 0) { m.summon = 13; out.fx.push(['roar', m.x, m.z]); for (let k = 0; k < 3; k++) out.spawn.push([Math.random() < 0.5 ? 'husk' : 'crawler', m.x + Math.random() * 4 - 2, m.z + Math.random() * 4 - 2]); }
      }
      if (m.t === 'behemoth') {
        m.lcd = Math.max(0, (m.lcd == null ? 3 : m.lcd) - dt);
        if (m.lunge) {
          m.lunge.t -= dt; const sp = 10;
          let nx = m.x + m.lunge.dx * sp * dt, nz = m.z + m.lunge.dz * sp * dt; [nx, nz] = W.collide(nx, nz, T.r * 0.8, filter); m.x = nx; m.z = nz; m.moving = 1; m.st = 1;
          for (const q of alive) if (!m.lunge.hit[q.peer] && EP.dist2(q.x, q.z, m.x, m.z) < T.r + 1.0) { m.lunge.hit[q.peer] = 1; const isG = String(q.peer).length < 8 && String(q.peer).charAt(0) === 'g'; out.hits.push([q.peer, isG ? 999 : T.dmg, 'behemoth']); out.fx.push(['slam', m.x, m.z]); }
          if (m.lunge.t <= 0) { m.lunge = null; m.lcd = 4 + Math.random() * 3; }
          continue;
        }
        if (m.lcd <= 0 && pd > 3 && pd < 11) { m.lunge = { t: 0.65, dx: (p.x - m.x) / pd, dz: (p.z - m.z) / pd, hit: {} }; m.ry = Math.atan2(p.x - m.x, p.z - m.z); out.fx.push(['roarb', m.x, m.z]); continue; }
      }
      const wp = waypoint(m, p, world, W);
      let tx = wp.x, tz = wp.z;
      if (m.t === 'screamer' && W.roomOf(m.x, m.z) === 'out' && W.roomOf(p.x, p.z) !== 'out' && m.hp > 20) {
        const dc = EP.dist2(m.x, m.z, 0, 0); if (dc < 26) { tx = m.x * 1.2; tz = m.z * 1.2; } else if (dc < 30) { tx = m.x; tz = m.z; }
      }
      const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz);
      const atSeg = wp.seg && d < 0.6;
      const reach = T.r + 0.9;
      const canHitPlayer = !p.decoy && pd < reach && W.roomOf(m.x, m.z) === W.roomOf(p.x, p.z);
      if (canHitPlayer) {
        m.st = 1; m.moving = 0; m.ry = Math.atan2(p.x - m.x, p.z - m.z);
        if (m.t === 'bloater') { explode(m, world, W, players, out); continue; }
        if (m.cd <= 0) { m.cd = m.t === 'crawler' ? 0.7 : m.t === 'shepherd' || m.t === 'behemoth' || m.t === 'hulk' ? 1.6 : 1.15; const isG = String(p.peer).length < 8 && String(p.peer).charAt(0) === 'g'; out.hits.push([p.peer, m.t === 'behemoth' && isG ? 999 : T.dmg, m.t]); out.fx.push([m.t === 'behemoth' || m.t === 'hulk' ? 'slam' : 'bite', m.x, m.z]); }
      } else if (atSeg) {
        m.st = 1; m.moving = 0; m.ry = Math.atan2(-wp.seg.nx, -wp.seg.nz);
        if (m.t === 'bloater') { explode(m, world, W, players, out); continue; }
        if (wp.seg.kind === 'window' && W.shutterDown) {
          // steel over the glass: after 1d10 seconds of clawing at it, the monster gives up
          if (m.giveUp == null) m.giveUp = 5;
          if (m.linger == null) m.linger = Math.random() < 0.5 ? 1 : 0;
          if (m.linger) { if (!m.lingerSaid) { m.lingerSaid = 1; out.fx.push(['linger', m.x, m.z]); } }
          else { m.giveUp -= dt; if (m.giveUp <= 0) { m.flee = true; out.fx.push(['giveup', m.x, m.z]); } }
          if (Math.random() < dt * 2) out.fx.push(['shutterhit', -26.2, 0]);
          continue;
        }
        m.giveUp = null;
        // the glass takes five blows; anything else is clawed at steadily
        if (wp.seg.kind === 'window') { m.wcd = (m.wcd == null ? 0.6 : m.wcd) - dt; if (m.wcd <= 0) { m.wcd = 1.3; out.segDmg.push([wp.seg.i, 1]); out.fx.push(['glasshit', -26.1, 0]); } }
        else out.segDmg.push([wp.seg.i, T.fence * dt]);
        if (Math.random() < dt * 1.5) out.fx.push(['fence', wp.seg.x, wp.seg.z]);
      } else {
        m.st = m.t === 'mimic' ? 3 : 0;
        const sp = T.speed * (m.t === 'mimic' ? 2.6 : 1) * (W.env.fog > 0.07 ? 1.1 : 1);
        if (d > 0.05) {
          let nx = m.x + dx / d * sp * dt, nz = m.z + dz / d * sp * dt;
          [nx, nz] = W.collide(nx, nz, T.r * 0.8, filter);
          // monsters do not overlap each other much
          for (const o of world.monsters) { if (o === m || o.st === 2) continue; const ox = nx - o.x, oz = nz - o.z, od = Math.hypot(ox, oz), rr = (T.r + TYPES[o.t].r) * 0.8; if (od < rr && od > 0.001) { nx += ox / od * (rr - od) * 0.5; nz += oz / od * (rr - od) * 0.5; } }
          [nx, nz] = W.collide(nx, nz, T.r * 0.8, filter);
          const moved = Math.hypot(nx - m.x, nz - m.z);
          m.stuck = moved < sp * dt * 0.25 ? m.stuck + dt : Math.max(0, m.stuck - dt);
          if (m.stuck > 1.0) { m.side = -m.side; nx += (-dz / d) * m.side * 0.6 * dt * 4; nz += (dx / d) * m.side * 0.6 * dt * 4; if (m.stuck > 3) { m.seg = -1; m.stuck = 0; } }
          m.x = nx; m.z = nz; m.ry = EP.angLerp(m.ry, Math.atan2(dx, dz), Math.min(1, dt * 6)); m.moving = 1;
        }
        // burst through closed doors on the way
        for (const id in W.doors) { const door = W.doors[id]; if (!door.open && !GATE_IDS[id] && id !== 'pen' && EP.dist2(door.x, door.z, m.x, m.z) < 1.1) out.doors.push(id); }
      }
    }
    // remove corpses after a while
    // a mega mutant that slips away into the trees takes its captive with it
    world.monsters.forEach((m) => { if (m.gone && m.carry) { out.stolen.push(m.carry); m.carry = null; } });
    world.monsters = world.monsters.filter((m) => !(m.st === 2 && m.dead > (m.t === 'spider' ? 25 : 4)) && !m.gone);
  }
  function explode(m, world, W, players, out) {
    m.st = 2; m.hp = 0; m.dead = 3.6;
    out.fx.push(['boom', m.x, m.z]);
    players.forEach((p) => { if (!p.alive) return; const d = EP.dist2(p.x, p.z, m.x, m.z); if (d < 4) out.hits.push([p.peer, Math.round(TYPES.bloater.dmg * (1 - d / 4.5)), 'bloater']); });
    W.segments.forEach((s) => { const d = EP.dist2(s.x, s.z, m.x, m.z); if (d < 3.4 && s.hp > 0 && !s.qzone) out.segDmg.push([s.i, TYPES.bloater.fence * (1 - d / 4)]); }); // never the quarantine block's walls
    world.monsters.forEach((o) => { if (o !== m && o.st !== 2 && EP.dist2(o.x, o.z, m.x, m.z) < 3) { o.hp -= 40; if (o.hp <= 0) { o.st = 2; o.dead = 0; } } });
  }

  // =================== CLIENT RENDER ===================
  const views = new Map(); // id -> {g, type, x, z, ry, tx, tz, tr, st, growl}
  // play a scripted pose sequence on a monster's model (the mega's fist slam)
  function script(id, name) { const v = views.get(+id); if (v) v.g.userData.script = { n: name, t: 0 }; return !!v; }
  function syncViews(list, scene, dt, camPos, flashOn, camDir, lightningKick) {
    const seen = new Set();
    for (const m of list) {
      seen.add(m.id);
      let v = views.get(m.id);
      if (!v) {
        const g = build(m.t, m.id * 7); g.userData.pose = m.id & 3;
        g.position.set(m.x, 0, m.z); scene.add(g);
        v = { g, type: m.t, x: m.x, z: m.z, ry: m.ry, growl: 1 + Math.random() * 5, st: m.st };
        // the one marked for the lab: a long red cut down its chest
        if (m.rc) markCut(g, m.t);
        views.set(m.id, v);
      }
      v.tx = m.x; v.tz = m.z; v.tr = m.ry; v.st = m.st; v.hp = m.hp; v.moving = m.moving; v.lunge = m.st === 1 && !!m.moving;
      if (m.t === 'spider') { v.g.userData.hpF = m.hp / TYPES.spider.hp; v.g.userData.rear = EP.damp(v.g.userData.rear || 0, m.rear ? 1 : 0, 5, dt); }
    }
    for (const [id, v] of views) {
      if (!seen.has(id)) { scene.remove(v.g); views.delete(id); continue; }
      const px = v.x, pz = v.z;
      v.x = EP.damp(v.x, v.tx, 10, dt); v.z = EP.damp(v.z, v.tz, 10, dt); v.ry = EP.angLerp(v.ry, v.tr, Math.min(1, dt * 8));
      v.g.position.set(v.x, EP.world.heightAt(v.x, v.z, 0), v.z); v.g.rotation.y = v.ry;
      v.g.userData.lunge = !!v.lunge;
      if (v.type === 'mega' && dt > 0) {
        v.sp = EP.damp(v.sp || 0, Math.hypot(v.x - px, v.z - pz) / dt, 3, dt); v.g.userData.gallop = v.sp > TYPES.mega.speed * 1.3;
        // heavy footfalls you feel in your feet: faster in a gallop, louder and shakier the closer it is
        if (v.sp > 0.5) { v.stepT = (v.stepT || 0) - dt; if (v.stepT <= 0) { const gal = v.g.userData.gallop, P = EP.player, d = EP.dist2(P.x, P.z, v.x, v.z); v.stepT = gal ? 0.34 : 0.6; if (d < 70) { EP.audio.footfall ? EP.audio.footfall(v.x, v.z, Math.min(1, 1.25 - d / 70)) : EP.audio.thud(v.x, v.z, 1); if (d < 32) P.shake = Math.max(P.shake || 0, (1 - d / 32) * (gal ? 0.55 : 0.3)); } } }
      }
      const T = TYPES[v.type];
      const spd = v.moving ? 1 : 0;
      // stalker visibility
      let lit = 0.05;
      if (v.type === 'stalker') {
        const dx = v.x - camPos.x, dz = v.z - camPos.z, d = Math.hypot(dx, dz);
        if (flashOn && d < 24) { const dot = (dx * camDir.x + dz * camDir.z) / (d || 1); if (dot > 0.9) lit = 0.9; else if (dot > 0.8) lit = 0.45; }
        if (d < 2.6) lit = Math.max(lit, 0.6);
        if (lightningKick > 0) lit = 1;
      }
      animate(v.g, dt, v.st, spd, lit);
      void px;
      if (v.type === 'mega' && v.st !== 2) {
        v.step = (v.step || 0) - dt;
        if (v.moving && v.step <= 0) { v.step = 1.05; EP.audio.thud(v.x, v.z, 1.1); const d = EP.dist2(v.x, v.z, camPos.x, camPos.z); if (d < 24 && EP.player) EP.player.shake = Math.max(EP.player.shake || 0, 0.22 * (1 - d / 24)); }
      }
      if (v.st === 1 && v.lst !== 1 && v.st !== 2 && (v.shoutT || 0) <= 0) { v.shoutT = 2.5; EP.audio.attackShout && EP.audio.attackShout(v.type, v.x, v.z); v.growl = Math.max(v.growl, 2); } // a shout as it lunges (Julian)
      v.shoutT = (v.shoutT || 0) - dt; v.lst = v.st;
      v.growl -= dt;
      if (v.growl <= 0 && v.st !== 2) { v.growl = (v.type === 'mega' || v.type === 'spider' ? 5 : 3) + Math.random() * 6; EP.audio.voice(v.type, v.x, v.z, T.pitch); }
    }
  }
  function clearViews(scene) { for (const [, v] of views) scene.remove(v.g); views.clear(); }
  // raycast for shooting: returns {id, dist, head}
  function rayHit(ox, oy, oz, dx, dy, dz, maxD) {
    let best = null;
    for (const [id, v] of views) {
      if (v.st === 2) continue;
      const T = TYPES[v.type];
      // the spider can be up on a hall wall: aim at where its body is drawn
      const wo = v.type === 'spider' && v.g.userData.wk ? v.g.userData : null;
      const cx = v.x + (wo ? wo.vx : 0), cz = v.z + (wo ? wo.vz : 0);
      // closest approach of ray to vertical axis through (cx, cz)
      const wx = cx - ox, wz = cz - oz;
      const hl = dx * dx + dz * dz; if (hl < 1e-6) continue;
      const t = (wx * dx + wz * dz) / hl; if (t < 0 || t > maxD) continue;
      const px = ox + dx * t, pz = oz + dz * t, py = oy + dy * t;
      const rr = T.r * (v.type === 'crawler' ? 1.3 : 1.15);
      if ((px - cx) ** 2 + (pz - cz) ** 2 > rr * rr) continue;
      if (py < 0 || py > T.h + (wo ? 1.2 : 0)) continue;
      const dist = t * Math.sqrt(hl + dy * dy);
      if (!best || dist < best.dist) best = { id, dist, head: py > T.h * 0.82, type: v.type };
    }
    return best;
  }
  function nearestTo(x, z) { let b = null, bd = 1e9; for (const [, v] of views) { if (v.st === 2) continue; const d = EP.dist2(x, z, v.x, v.z); if (d < bd) { bd = d; b = v; } } return b ? { v: b, d: bd } : null; }
  function viewsList() { return views; }



  // =================== DOGS (host) ===================
  /* Dogs: each one heels on its owner, a little behind and to one side, and goes wherever the owner goes, inside the
     wire or out in the forest. It walks the owner's own footsteps (so it takes the same doors, gates and corners), trots
     or sprints to keep up, and if it ever gets stuck or left far behind it catches up at the owner's heel. It bites
     anything that comes for the owner or for it, as hard as a guard's rifle round (12). H tells your dogs to stay
     where they are or to heel again. Dogs never go out on a jeep mission: they wait by the kennel. */
  const DOG_DMG = 12, DOG_DOOR = (c) => c.kind !== 'door';
  // can a dog run straight there? walls and fences block it, doors and gates do not (it slips through)
  function rayMove(W, ox, oz, tx, tz) {
    const dx0 = tx - ox, dz0 = tz - oz, maxD = Math.hypot(dx0, dz0); if (maxD < 0.3) return true;
    const dx = dx0 / maxD, dz = dz0 / maxD, r = 0.22;
    for (const c of W.colliders) {
      if (!c.on || c.kind === 'door' || c.lvl === 1 || c.lvl === 3) continue;
      const minX = c.minX - r, maxX = c.maxX + r, minZ = c.minZ - r, maxZ = c.maxZ + r;
      let tmin = 0, tmax = maxD;
      if (Math.abs(dx) < 1e-9) { if (ox < minX || ox > maxX) continue; } else { let t1 = (minX - ox) / dx, t2 = (maxX - ox) / dx; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) continue; }
      if (Math.abs(dz) < 1e-9) { if (oz < minZ || oz > maxZ) continue; } else { let t1 = (minZ - oz) / dz, t2 = (maxZ - oz) / dz; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) continue; }
      if (tmin < maxD - 0.3 && tmax > 0.05) return false;
    }
    return true;
  }
  function dogTeleport(d, owner, W) {
    const h = d.oh || 0, side = d.side || 1;
    let x = owner.x - Math.sin(h) * 1.4 + Math.cos(h) * side * 0.7, z = owner.z - Math.cos(h) * 1.4 - Math.sin(h) * side * 0.7;
    if (!rayMove(W, owner.x, owner.z, x, z)) { x = owner.x + Math.cos(h) * side * 0.6; z = owner.z - Math.sin(h) * side * 0.6; if (!rayMove(W, owner.x, owner.z, x, z)) { x = owner.x; z = owner.z; } }
    [x, z] = W.collide(x, z, 0.28, DOG_DOOR);
    Object.assign(d, { x, z, oc: [[owner.x, owner.z]], stuckT: 0, pgx: x, pgz: z });
  }
  function hostPets(world, dt, W, out, players) {
    const order = {};
    for (const d of world.pets) {
      if (d.hp <= 0) continue;
      d.cd = Math.max(0, (d.cd || 0) - dt);
      const owner = players.find((p) => p.peer === d.owner && p.alive) || players.find((p) => p.alive);
      // which of the owner's dogs this is: the first walks on the right, the second on the left
      const k = order[d.owner] = (order[d.owner] || 0) + 1; d.side = k % 2 ? 1 : -1;
      const away = !!(owner && (owner.vh || (EP.veh && EP.veh.onMission && EP.veh.onMission(world))));
      if (owner) {
        // the owner's heading, from how they move; their footsteps, one every 0.7 m
        if (d.ox != null) { const mx = owner.x - d.ox, mz = owner.z - d.oz; if (mx * mx + mz * mz > 0.0004) d.oh = Math.atan2(mx, mz); d.osp = EP.damp(d.osp || 0, Math.hypot(mx, mz) / Math.max(dt, 1e-3), 6, dt); }
        d.ox = owner.x; d.oz = owner.z;
        if (!d.oc) d.oc = [];
        const l = d.oc[d.oc.length - 1]; if (!l || EP.dist2(l[0], l[1], owner.x, owner.z) > 0.7) { d.oc.push([owner.x, owner.z]); if (d.oc.length > 80) d.oc.shift(); }
      }
      // closest threat near the dog or its owner
      let best = null, bd = 12;
      for (const m of world.monsters) {
        if (m.st === 2 || (m.t === 'mimic' && m.st !== 3) || m.flee || m.gone) continue;
        const dd = Math.min(EP.dist2(d.x, d.z, m.x, m.z), owner && !away && !d.stay ? EP.dist2(owner.x, owner.z, m.x, m.z) + 2 : 99);
        if (dd < bd) { bd = dd; best = m; }
      }
      let tx, tz, sp, direct = false;
      if (best) { tx = best.x; tz = best.z; sp = 6.8; d.mode = 1; }
      else if (owner && d.stay) { tx = d.stay[0]; tz = d.stay[1]; sp = 3.2; d.mode = 0; }
      else if (owner) {
        d.mode = 0;
        const h = d.oh || 0, dOwn = EP.dist2(d.x, d.z, owner.x, owner.z);
        // at heel: 1.2 m behind, 0.75 m to the side
        tx = owner.x - Math.sin(h) * 1.2 + Math.cos(h) * d.side * 0.75; tz = owner.z - Math.cos(h) * 1.2 - Math.sin(h) * d.side * 0.75;
        sp = dOwn > 7 ? 7.2 : dOwn > 3 ? Math.max(4.6, (d.osp || 0) * 1.15) : Math.max(2.4, (d.osp || 0) * 1.05);
        // dogs don't climb: with the owner upstairs they wait at the foot of the stairs
        if (owner.y > 1.5) { const Q = EP.worldExtra.QB; if (owner.x > Q.minX && owner.x < Q.maxX && owner.z > Q.minZ && owner.z < Q.maxZ) { tx = -16.1 + (d.side > 0 ? 0.7 : -0.7); tz = 35.3; } else if (W.GBARR && owner.x > W.GBARR.minX - 0.5 && owner.x < W.GBARR.maxX + 2 && owner.z > W.GBARR.minZ - 1 && owner.z < W.GBARR.maxZ + 1) { tx = 25.0 + (d.side > 0 ? 0.8 : -0.8); tz = 21.6; } }
        // left far behind (the owner ran off, took a ladder, a gate shut): catch up at the owner's heel
        else if (!away && (dOwn > 30 || (d.stuckT || 0) > 2.2 || (d.pdT || 0) > 3)) { dogTeleport(d, owner, W); d.moving = 0; d.pd = null; d.pdT = 0; continue; }
        // not getting any closer to the owner for three seconds (sliding along a wall, behind a shut gate): catch up
        if (dOwn > 5) { if (d.pd == null || dOwn < d.pd - 0.5) { d.pd = dOwn; d.pdT = 0; } else d.pdT = (d.pdT || 0) + dt; } else { d.pd = null; d.pdT = 0; }
      }
      else { d.moving = 0; continue; }
      /* dogs never go out on a jeep mission: with the owner in a jeep or out on one, they wait by the kennel */
      if (away && !best) { const kx = EP.worldExtra.KENNEL; tx = kx[0] - 2.2 + (d.side > 0 ? 0.8 : -0.8); tz = kx[1] - 0.6; sp = 3.4; d.mode = 0; d.oc = null; }
      // the way there: straight if nothing is in between, otherwise along the owner's footsteps, otherwise door to door
      let wx = tx, wz = tz;
      // the route is worked out a few times a second: straight there, or the latest of the owner's footsteps in reach
      d.rp = (d.rp || 0) - dt;
      if (d.rp <= 0 || !d.wp) {
        d.rp = 0.25;
        if (rayMove(W, d.x, d.z, tx, tz)) d.wp = null;
        else {
          d.wp = 'hop';
          if (!best && !away && !d.stay && d.oc && d.oc.length) { for (let i = d.oc.length - 1, n = 0; i >= 0 && n < 30; i -= 2, n++) { const c = d.oc[i]; if (rayMove(W, d.x, d.z, c[0], c[1])) { d.wp = [c[0], c[1]]; break; } } }
        }
      }
      if (Array.isArray(d.wp)) { wx = d.wp[0]; wz = d.wp[1]; direct = true; if (EP.dist2(d.x, d.z, wx, wz) < 0.4) d.rp = 0; }
      else if (d.wp === 'hop') { const rd = W.roomOf(d.x, d.z), rt = W.roomOf(tx, tz); if (rd !== rt) { const hop = W.nextHop(rd, rt, d.x, d.z); if (hop) { wx = hop.x; wz = hop.z; } } }
      void direct;
      const dx = tx - d.x, dz = tz - d.z, dist = Math.hypot(dx, dz);
      if (best && dist < TYPES[best.t].r + 0.75) {
        d.moving = 0; d.ry = Math.atan2(dx, dz); d.stuckT = 0;
        // a bite is worth a guard's rifle round, on the guard's rhythm; each one is a lunge the clients play
        if (d.cd <= 0) {
          d.cd = 1.25 + Math.random() * 0.25; d.bt = ((d.bt || 0) + 1) % 8;
          best.hp -= DOG_DMG; if (best.t === 'mega' && (world.day || 0) < 10) best.hp = Math.max(1, best.hp);
          out.fx.push(['bark', d.x, d.z]);
          if (best.hp <= 0 && best.st !== 2) { best.st = 2; best.dead = 0; out.kills.push(best); } else if (best.t !== 'mega' && best.t !== 'behemoth') { best.kb = [dx / (dist || 1) * 0.6, dz / (dist || 1) * 0.6]; best.kbT = 0.12; }
        }
      } else if (dist > 0.35) {
        const ex = wx - d.x, ez = wz - d.z, ed = Math.hypot(ex, ez) || 1;
        let nx = d.x + ex / ed * Math.min(ed, sp * dt), nz = d.z + ez / ed * Math.min(ed, sp * dt);
        [nx, nz] = W.collide(nx, nz, 0.28, DOG_DOOR);
        const moved = Math.hypot(nx - d.x, nz - d.z);
        d.stuckT = moved < sp * dt * 0.25 ? (d.stuckT || 0) + dt : Math.max(0, (d.stuckT || 0) - dt * 2);
        d.x = nx; d.z = nz; d.ry = EP.angLerp(d.ry || 0, Math.atan2(ex, ez), Math.min(1, dt * 10)); d.moving = sp > 5 ? 2 : 1; d.idle = 0;
        if (d.stuckT > 2.2 && best) { d.stuckT = 0; best = null; } // can't reach it: give up on that one
      } else {
        d.stuckT = 0; d.idle = (d.idle || 0) + dt; d.moving = d.idle > 2.5 ? 3 : 0; // sits down when the owner stands still
        if (owner && !best) d.ry = EP.angLerp(d.ry || 0, d.stay ? Math.atan2(owner.x - d.x, owner.z - d.z) : (d.oh || 0), Math.min(1, dt * 4));
      }
    }
    world.pets = world.pets.filter((d) => { if (d.hp <= 0) { out.fx.push(['dogdead', d.x, d.z]); return false; } return true; });
  }
  // H: your dogs stay where they stand, or come back to heel
  function petCommand(world, peer, players) {
    const mine = world.pets.filter((d) => d.owner === peer); if (!mine.length) return '';
    const stay = !mine.some((d) => d.stay);
    mine.forEach((d) => { d.stay = stay ? [d.x, d.z] : null; d.oc = null; d.stuckT = 0; });
    if (!stay) { const o = players.find((p) => p.peer === peer); if (o) mine.forEach((d) => { if (EP.dist2(d.x, d.z, o.x, o.z) > 30) dogTeleport(d, o, EP.world); }); }
    return stay ? 'dogstay' : 'dogheel';
  }
  /* the post's dogs, from Julian's picture: a lean tan shepherd with a black muzzle and ears, a deep chest and a tucked
     waist, wearing a black tactical vest with a grab handle, a black helmet with goggles over the eyes.
     Unarmoured dogs (strays) keep the same body in their own coat colour. Same size and rig as before. */
  function dogModel(col, armoured) {
    const g = new THREE.Group(), rig = new THREE.Group(); g.add(rig);
    const mal = armoured !== false;
    const fur = new THREE.MeshStandardMaterial({ color: mal ? 0xb98a52 : (col || 0x5a4630), roughness: 0.9, map: dogFurTex() }), furD = new THREE.MeshStandardMaterial({ color: mal ? 0x1c1712 : new THREE.Color(col || 0x5a4630).multiplyScalar(0.55).getHex(), roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x0c0a08, roughness: 0.3 }), mouthM = new THREE.MeshStandardMaterial({ color: 0x9a3a44, roughness: 0.5 }), toothM = new THREE.MeshStandardMaterial({ color: 0xeee6d6, roughness: 0.4 });
    const Sd = (r, m, x, y, z, p, sx, sy, sz) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), m); s.position.set(x, y, z); if (sx) s.scale.set(sx, sy, sz); p.add(s); return s; };
    const Cd = (r1, r2, h, m, x, y, z, p) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 12), m); c.position.set(x, y, z); p.add(c); return c; };
    // body: a deep chest, a tucked-up waist, round haunches, a dark saddle along the back
    Sd(0.16, fur, 0, 0.52, 0.17, rig, 0.85, 1.05, 1.15);
    Sd(0.12, fur, 0, 0.53, -0.06, rig, 0.85, 0.85, 1.5);
    Sd(0.13, fur, 0, 0.53, -0.24, rig, 0.92, 0.95, 1.0);
    Sd(0.1, furD, 0, 0.6, -0.04, rig, 0.8, 0.5, 2.3);
    const neck = Cd(0.075, 0.1, 0.2, fur, 0, 0.65, 0.3, rig); neck.rotation.x = 0.85;
    // head: a wedge narrowing to a long black muzzle, upright black ears
    const head = new THREE.Group(); head.position.set(0, 0.68, 0.36); rig.add(head);
    Sd(0.085, fur, 0, 0.02, 0, head, 1.0, 0.95, 1.1);
    const snout = Cd(0.035, 0.06, 0.16, furD, 0, -0.005, 0.12, head); snout.rotation.x = Math.PI / 2;
    Sd(0.055, furD, 0, 0.0, 0.07, head, 1, 0.85, 0.9);
    Sd(0.022, dark, 0, 0.01, 0.205, head, 1.1, 0.8, 0.8);                                // nose
    const jaw = new THREE.Group(); jaw.position.set(0, -0.04, 0.08); head.add(jaw);
    const jm = Cd(0.025, 0.04, 0.13, furD, 0, -0.008, 0.06, jaw); jm.rotation.x = Math.PI / 2;
    const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.12), mouthM); tongue.position.set(0, 0.008, 0.08); jaw.add(tongue);
    [-1, 1].forEach((sd) => { const t = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.03, 4), toothM); t.position.set(sd * 0.025, 0.012, 0.115); jaw.add(t); const t2 = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.03, 4), toothM); t2.rotation.x = Math.PI; t2.position.set(sd * 0.025, -0.03, 0.18); head.add(t2); });
    [-1, 1].forEach((s) => { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.11, 6), furD); ear.position.set(s * 0.05, 0.11, -0.025); ear.rotation.z = -s * 0.25; ear.scale.z = 0.45; head.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), dark); eye.position.set(s * 0.045, 0.035, 0.065); head.add(eye); });
    // legs: one pivot at the shoulder or hip, a muscled upper leg, a thin lower leg, a paw
    const legs = [[-0.075, 0.2], [0.075, 0.2], [-0.08, -0.25], [0.08, -0.25]].map(([x, z], i) => { const l = new THREE.Group(); l.position.set(x, 0.4, z); rig.add(l);
      const back = i >= 2; Sd(0.05, fur, 0, -0.08, back ? -0.01 : 0.0, l, 0.85, 2.1, back ? 1.4 : 1.05);
      const lo = Cd(0.03, 0.022, 0.27, fur, 0, -0.25, back ? -0.03 : 0.01, l); lo.rotation.x = back ? 0.18 : -0.04;
      Sd(0.03, furD, 0, -0.385, 0.025, l, 0.9, 0.55, 1.35); return l; });
    const tail = new THREE.Group(); tail.position.set(0, 0.58, -0.33); rig.add(tail);
    const tm = Cd(0.03, 0.012, 0.32, fur, 0, 0, -0.15, tail); tm.rotation.x = Math.PI / 2; Sd(0.022, furD, 0, 0, -0.3, tail, 1, 1, 2); tail.rotation.x = -0.6;
    if (mal) {
      // the black vest: a body wrap with straps, webbing loops, a grab handle; a helmet and goggles on the head
      const nyl = new THREE.MeshStandardMaterial({ color: 0x1a1b1c, roughness: 0.85 }), web = new THREE.MeshStandardMaterial({ color: 0x2a2b2c, roughness: 0.8 }), buckle = new THREE.MeshStandardMaterial({ color: 0x3a3c3e, roughness: 0.5, metalness: 0.4 });
      const shell = new THREE.MeshStandardMaterial({ color: 0x202224, roughness: 0.4, metalness: 0.1 }), lens = new THREE.MeshStandardMaterial({ color: 0x3a4a9a, roughness: 0.05, metalness: 0.9, emissive: 0x2a1a4a, emissiveIntensity: 0.4 });
      Sd(0.15, nyl, 0, 0.55, 0.03, rig, 0.98, 0.95, 1.9);
      for (let k = 0; k < 4; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.025, 0.035), web); st.position.set(0, 0.62, -0.14 + k * 0.1); rig.add(st); }
      [-1, 1].forEach((sd) => { for (let k = 0; k < 3; k++) { const lp = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.1, 0.07), web); lp.position.set(sd * 0.145, 0.53, -0.12 + k * 0.11); rig.add(lp); } const bk = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.04), buckle); bk.position.set(sd * 0.15, 0.44, 0.12); rig.add(bk); });
      const band = Cd(0.1, 0.1, 0.03, web, 0, 0.47, 0.18, rig); band.rotation.x = 0.2;                      // chest strap
      const handle = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 6, 12, Math.PI), web); handle.position.set(0, 0.7, -0.02); rig.add(handle);
      const collar = Cd(0.09, 0.09, 0.04, web, 0, 0.66, 0.29, rig); collar.rotation.x = Math.PI / 2 - 0.6;
      // helmet: a shell over the skull with holes for the ears, a little mount on top
      const hs = new THREE.Mesh(new THREE.SphereGeometry(0.095, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), shell); hs.position.set(0, 0.04, -0.005); hs.scale.set(1.05, 0.9, 1.15); head.add(hs);
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.035, 0.05), shell); mount.position.set(0, 0.125, 0.0); head.add(mount);
      // goggles: two big tinted lenses in one frame, a strap round the head
      [-1, 1].forEach((s) => { const lf = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 14), shell); lf.rotation.set(Math.PI / 2, 0, -s * 0.35); lf.position.set(s * 0.043, 0.04, 0.075); head.add(lf);
        const ln = new THREE.Mesh(new THREE.SphereGeometry(0.027, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.4), lens); ln.rotation.set(Math.PI / 2, 0, -s * 0.35); ln.position.set(s * 0.046, 0.04, 0.083); head.add(ln); });
      const gs = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.008, 4, 20), nyl); gs.position.set(0, 0.04, 0.0); gs.rotation.x = Math.PI / 2; gs.scale.set(1, 1.15, 1); head.add(gs);
    }
    g.userData = { rig, head, jaw, legs, tail, phase: Math.random() * 6, flip: 0, lunge: 0, sit: 0, gait: 0 };
    return g;
  }
  let _dfur = null;
  function dogFurTex() {
    if (_dfur) return _dfur;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = EP.RNG(77);
    g.fillStyle = '#d8c0a0'; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 900; k++) { const x = r.range(0, 128), y = r.range(0, 128); g.strokeStyle = 'rgba(' + (r.range(0, 1) < 0.5 ? '90,60,30' : '255,240,220') + ',' + r.range(0.1, 0.3) + ')'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-1, 1), y + r.range(3, 6)); g.stroke(); }
    _dfur = new THREE.CanvasTexture(c); _dfur.wrapS = _dfur.wrapT = THREE.RepeatWrapping; _dfur.repeat.set(3, 3); _dfur.encoding = THREE.sRGBEncoding; return _dfur;
  }
  // death: the dog flips onto its back in one motion, legs in the air, and lies still
  function dogDeath(g, dt) {
    const u = g.userData; u.flip = Math.min(1, u.flip + dt * 3.2); if (u.rig) { u.rig.rotation.set(0, 0, 0); u.rig.position.set(0, 0, 0); } if (u.jaw) u.jaw.rotation.x = 0.35;
    const k = EP.smooth(u.flip);
    g.rotation.z = k * Math.PI; g.position.y = Math.sin(k * Math.PI) * 0.35 + k * 0.78;
    u.legs.forEach((l, i) => { l.rotation.x = k * (i % 2 ? 0.5 : -0.5); l.rotation.z = k * (i < 2 ? 0.3 : -0.3); });
    u.head.rotation.x = k * 0.5; u.tail.rotation.y = 0;
  }
  /* trot (1) or gallop (2), sit when still, a snarl with the head low when fighting, and on every bite a lunge:
     crouch back on the haunches, spring forward with the jaws wide, snap them shut and shake, then drop back */
  function animateDog(g, dt, moving, attack, sit) {
    const u = g.userData; if (!u.rig) return;
    const gal = moving === 2;
    u.gait = EP.damp(u.gait || 0, moving ? 1 : 0, 8, dt);
    u.phase += dt * (gal ? 17 : moving ? 12 : 4);
    u.sit = EP.damp(u.sit || 0, sit && !attack ? 1 : 0, 6, dt);
    const ph = u.phase, gk = u.gait;
    // legs: a trot moves the diagonals together; a gallop the front pair, then the back pair
    u.legs.forEach((l, i) => {
      const front = i < 2, left = i % 2 === 0;
      const off = gal ? (front ? 0 : Math.PI * 0.9) + (left ? 0 : 0.35) : (left === front ? 0 : Math.PI);
      let rx = Math.sin(ph + off) * (gal ? 0.85 : 0.6) * gk;
      if (!front) rx += u.sit * 1.25; // haunches fold when it sits
      l.rotation.x = rx; l.position.y = !front ? 0.4 - u.sit * 0.12 : 0.4;
    });
    let rz = 0, ry = gal ? Math.sin(ph * 2) * 0.03 * gk : Math.abs(Math.sin(ph)) * 0.015 * gk, rx = gal ? Math.sin(ph) * 0.08 * gk : 0;
    rx -= u.sit * 0.42; // sits up: the front rises, the back drops
    let headX = attack ? 0.25 + Math.sin(ph * 3) * 0.06 : Math.sin(ph * 0.3) * 0.08 - u.sit * 0.25, jawX = attack ? 0.25 + Math.abs(Math.sin(ph * 5)) * 0.15 : (moving && gal ? 0.18 : 0.04);
    let tailX = attack ? -1.1 : -0.6 + u.sit * 0.5, tailY = attack ? Math.sin(ph * 6) * 0.08 : Math.sin(ph * 1.5) * (moving ? 0.4 : 0.6);
    if (u.lunge > 0) {
      u.lunge = Math.max(0, u.lunge - dt / 0.55); const t = 1 - u.lunge; // 0 → 1 over 0.55 s
      const crouch = t < 0.25 ? EP.smooth(t / 0.25) : 1 - EP.smooth(EP.clamp((t - 0.25) / 0.15, 0, 1));
      const spring = t < 0.25 ? 0 : t < 0.55 ? EP.smooth((t - 0.25) / 0.3) : 1 - EP.smooth(EP.clamp((t - 0.55) / 0.45, 0, 1));
      const snap = t > 0.45 && t < 0.75 ? Math.sin((t - 0.45) / 0.3 * Math.PI) : 0;
      u.rig.position.z = -crouch * 0.12 + spring * 0.42; ry = crouch * -0.06 + spring * 0.14;
      rx = crouch * 0.22 - spring * 0.32;
      u.legs.forEach((l, i) => { if (i < 2) l.rotation.x = -spring * 1.1 + crouch * 0.4; else l.rotation.x = crouch * 0.7 + spring * 0.5; });
      headX = 0.1 - spring * 0.35 + snap * 0.2; jawX = t < 0.5 ? 0.15 + spring * 0.55 : 0.7 * (1 - EP.smooth(EP.clamp((t - 0.5) / 0.08, 0, 1))) + snap * 0.1;
      rz = snap * Math.sin(t * 60) * 0.12; // the shake
    } else u.rig.position.z = EP.damp(u.rig.position.z, 0, 10, dt);
    u.rig.rotation.x = rx; u.rig.rotation.z = rz; u.rig.position.y = ry;
    u.head.rotation.x = headX; u.head.rotation.z = rz * 0.5; u.jaw.rotation.x = jawX;
    u.tail.rotation.x = tailX; u.tail.rotation.y = tailY;
  }


  // =================== GUARDS (host) ===================
  // weak hired guards: they hold a post and fire at the nearest changed in sight
  /* Guards remember where they have walked. Whenever one leaves its patrol or post for a job (an escort, cover on a
     cull, anything that moves it off its shift), it drops a breadcrumb every metre; when the job is done it walks the
     crumbs back in reverse to the exact spot it left, with any loops cut out (down to the gate and back up the same
     lane becomes one straight walk), and only then picks its patrol up again. */
  function crumb(g) {
    if (!g.trail) g.trail = [[g.x, g.z]];
    const l = g.trail[g.trail.length - 1];
    if (EP.dist2(l[0], l[1], g.x, g.z) > 1.0) { g.trail.push([g.x, g.z]); if (g.trail.length > 400) g.trail.splice(1, 1); }
  }
  function retrace(trail) {
    const out = [];
    for (const p of trail || []) {
      let k = -1;
      for (let i = 0; i < out.length - 2; i++) if (EP.dist2(out[i][0], out[i][1], p[0], p[1]) < 1.6) { k = i; break; }
      if (k >= 0) out.length = k + 1; else out.push(p);
    }
    return out.reverse();
  }
  function walkBack(g, dt, W) {
    const p = g.ret[0], d = EP.dist2(g.x, g.z, p[0], p[1]);
    if (d < 0.45) { g.ret.shift(); if (!g.ret.length) { g.ret = null; g.moving = 0; } return; }
    let nx = g.x + (p[0] - g.x) / d * 1.8 * dt, nz = g.z + (p[1] - g.z) / d * 1.8 * dt; [nx, nz] = W.collide(nx, nz, 0.3, (c) => c.kind !== 'door');
    g.stuckR = Math.hypot(nx - g.x, nz - g.z) < 0.3 * dt ? (g.stuckR || 0) + dt : 0; if (g.stuckR > 2) { g.ret.shift(); g.stuckR = 0; if (!g.ret.length) g.ret = null; }
    g.x = nx; g.z = nz; g.ry = EP.angLerp(g.ry || 0, Math.atan2(p[0] - g.x, p[1] - g.z), Math.min(1, dt * 6)); g.moving = 1;
  }
  /* A guard that gets stuck in any way goes back to where guards start (the barracks door, the block entrance, or
     its own post): walled in, walking without getting anywhere, lost off the map, or on one job far too long. */
  const homeOf = (g) => (g.station && g.post ? g.post : g.qz ? [-19.5 + ((g.slot || 3) - 3) * 0.8, 26.6] : [16.2, 16.5]); // every hired guard's home is the barracks door
  function inSolid(g, W) {
    for (const c of W.colliders) { if (!c.on || c.kind === 'door' || c.kind === 'pen' || !(c.lvl === 0 || c.lvl === 2 || c.lvl == null)) continue; if (g.x > c.minX + 0.05 && g.x < c.maxX - 0.05 && g.z > c.minZ + 0.05 && g.z < c.maxZ - 0.05) return true; }
    return false;
  }
  function unstick(world, g, dt, W, out) {
    const h = homeOf(g), atHome = EP.dist2(g.x, g.z, h[0], h[1]) < 0.8;
    let why = '';
    if (!isFinite(g.x) || !isFinite(g.z) || Math.hypot(g.x, g.z) > (W.MAP_R || 500)) why = 'lost';
    if (!why && !atHome) { g.inWall = inSolid(g, W) ? (g.inWall || 0) + dt : 0; if (g.inWall > 2) why = 'wall'; }
    if (!why && g.moving && !g.aim) {
      if (!g.pg) g.pg = { x: g.x, z: g.z, t: 0 };
      g.pg.t += dt; if (EP.dist2(g.x, g.z, g.pg.x, g.pg.z) > 0.6) { g.pg.x = g.x; g.pg.z = g.z; g.pg.t = 0; } else if (g.pg.t > 8) why = 'stalled';
    } else if (!g.moving) g.pg = null;
    if (!why && g.task) { g.taskT = (g.taskT || 0) + dt; if (g.taskT > (g.task.cull ? 300 : 150)) why = 'job'; } else if (!g.task) g.taskT = 0;
    if (!why) return false;
    if (g.task && g.task.esc != null && world.esc) { const e = world.esc.find((q) => q.i === g.task.esc); if (e) { e.g = (e.g || []).filter((id) => id !== g.id); if (e.lead === g.id && e.st === 'walk') e.st = 'player'; } }
    Object.assign(g, { x: h[0], z: h[1], task: null, trail: null, ret: null, pi: null, wait: 0, stuck: 0, stuckR: 0, pg: null, taskT: 0, inWall: 0, moving: 0, path: [] });
    out.fx.push(['greset', h[0], h[1]]);
    return true;
  }
  /* the base: the fenced yard, the motor pool and garage, the check lane outside the window (where guards fetch
     citizens), the fenced hallway and the whole quarantine zone */
  const BASE_BOXES = [[-26.8, 26.8, -22.8, 22.8], [25.4, 48.2, -22.8, -3.2], [-31.5, -23.2, -15.5, 7.6]];
  function inBase(x, z) { if (inQuarantine(x, z)) return true; for (const b of BASE_BOXES) if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) return true; return false; }
  const BARRACKS_DOOR = [16.2, 16.5];
  /* a guard who ends up outside the base for any reason is put back at the barracks door (the block's own guards at
     the block entrance), except while a jeep mission is out */
  /* the guards on the base list never leave it: the ones a Humvee mission needs are taken off the list for the
     mission (they ride out in the jeeps), so anyone else found outside is walked back */
  function leftBase(world, g, W, out, mission) {
    void mission; if (g.crew || inBase(g.x, g.z) || !isFinite(g.x) || !isFinite(g.z)) return false;
    const h = g.armor ? homeOf(g) : BARRACKS_DOOR; // the block's guards wear armour; the base's guards go to the barracks door
    if (g.task && g.task.esc != null && world.esc) { const e = world.esc.find((q) => q.i === g.task.esc); if (e) { e.g = (e.g || []).filter((id) => id !== g.id); if (e.lead === g.id && e.st === 'walk') e.st = 'player'; } }
    Object.assign(g, { x: h[0], z: h[1], task: null, trail: null, ret: null, pi: null, wait: 0, stuck: 0, stuckR: 0, pg: null, taskT: 0, inWall: 0, moving: 0, path: [] });
    out.fx.push(['greset', h[0], h[1]]);
    return true;
  }
  function hostGuards(world, dt, W, out, mission) {
    for (const g of world.guards) {
      if (g.hp <= 0) continue;
      g.cd = Math.max(0, (g.cd || 0) - dt);
      if (leftBase(world, g, W, out, mission)) continue;
      if (unstick(world, g, dt, W, out)) continue;
      if (g.task) { crumb(g); g.ret = null; continue; } // on a job (moved by the game): leave a trail
      if (g.trail) { g.ret = retrace(g.trail); g.trail = null; if (g.ret.length < 2) g.ret = null; }
      let best = null, bd = 26;
      for (const m of world.monsters) {
        if (m.st === 2 || (m.t === 'mimic' && m.st !== 3) || (m.t === 'stalker' && Math.random() < 0.5)) continue;
        const d = EP.dist2(g.x, g.z, m.x, m.z); if (d >= bd) continue;
        const dx = (m.x - g.x) / d, dz = (m.z - g.z) / d;
        if (W.rayWalls(g.x, g.z, dx, dz, d) < d - 0.5) continue;
        bd = d; best = m;
      }
      g.aim = best ? 1 : 0;
      if (!best && g.ret) { walkBack(g, dt, W); continue; }
      if (best) {
        g.ry = Math.atan2(best.x - g.x, best.z - g.z); g.moving = 0;
        if (g.cd <= 0) {
          g.cd = 1.25 + Math.random() * 0.25;
          out.fx.push(['gshot', g.x, g.z, best.x, best.z]);
          if (Math.random() < 0.8) {
            best.hp -= 12; if (best.t === 'mega' && (world.day || 0) < 10) best.hp = Math.max(1, best.hp);
            if (best.hp <= 0 && best.st !== 2) { best.st = 2; best.dead = 0; out.kills.push(best); }
          }
        }
      } else if (g.station) {
        // the block's station guards hold their posts and face the door
        const tx = g.post[0], tz = g.post[1], d = EP.dist2(g.x, g.z, tx, tz);
        if (d > 0.3) { let nx = g.x + (tx - g.x) / d * 1.6 * dt, nz = g.z + (tz - g.z) / d * 1.6 * dt; [nx, nz] = W.collide(nx, nz, 0.3, (c) => c.kind !== 'door'); g.x = nx; g.z = nz; g.ry = EP.angLerp(g.ry || 0, Math.atan2(tx - g.x, tz - g.z), Math.min(1, dt * 6)); g.moving = 1; }
        else { g.moving = 0; g.ry = EP.angLerp(g.ry || 0, g.face != null ? g.face : Math.PI, Math.min(1, dt * 3)); }
      } else {
        // walk the patrol loop, pausing a moment at each point
        const P = g.qz ? EP.worldExtra.QPATROL : W.PATROL; if (g.pi == null) { if (g.qz) { let bi = 0, bd = 1e9; P.forEach((q, k) => { const dd = EP.dist2(q[0], q[1], g.x, g.z); if (dd < bd) { bd = dd; bi = k; } }); g.pi = bi; } else g.pi = (g.slot * 2) % P.length; }
        const tgt = P[g.pi], tx = tgt[0] + ((g.slot % 3) - 1) * 1.2, tz = tgt[1] + (g.slot % 2 ? 1 : -1) * 0.8, d = EP.dist2(g.x, g.z, tx, tz);
        if (g.wait > 0) { g.wait -= dt; g.moving = 0; }
        else if (d > 0.4) {
          const ox = g.x, oz = g.z; if (W.navStep(g, tx, tz, 1.6, dt) < 0.45) { g.pi = (g.pi + (g.qz && g.slot % 2 ? P.length - 1 : 1)) % P.length; g.nav = null; } // round the walls, never through them (Julian)
          g.stuck = Math.hypot(g.x - ox, g.z - oz) < 0.4 * dt ? (g.stuck || 0) + dt : 0; if (g.stuck > 2.5) { g.pi = (g.pi + 1) % P.length; g.stuck = 0; g.nav = null; }
          g.moving = 1;
        } else { const st = g.qz && g.slot % 2 ? P.length - 1 : 1; g.pi = (g.pi + st) % P.length; g.wait = 0; g.moving = 1; } // straight on to the next point, no stopping to look round (Julian)
      }
    }
    const before = world.guards.length;
    world.guards = world.guards.filter((g) => { if (g.hp <= 0) { out.fx.push(['gdead', g.x, g.z]); return false; } return true; });
    return before - world.guards.length;
  }
  // melee: the nearest living monster within reach in front of the attacker
  function meleeHit(x, z, dx, dz, reach) {
    let best = null, bd = reach;
    for (const [id, v] of views) {
      if (v.st === 2) continue;
      const T = TYPES[v.type];
      const wo = v.type === 'spider' && v.g.userData.wk ? v.g.userData : null;
      const ox = v.x + (wo ? wo.vx : 0) - x, oz = v.z + (wo ? wo.vz : 0) - z, d = Math.hypot(ox, oz) - T.r * 0.6;
      if (d > bd) continue;
      if ((ox * dx + oz * dz) / (Math.hypot(ox, oz) || 1) < 0.55) continue;
      bd = d; best = { id, x: v.x, z: v.z, type: v.type };
    }
    return best;
  }

  // bodies that stay where the changed fell: the monster in its final dying pose, baked into a few
  // meshes so dozens of them cost little to draw
  function corpse(type, seed, cut, pose) {
    const g = build(type, seed || 1); g.userData.pose = pose != null ? pose : (seed || 0) & 3;
    if (cut) markCut(g, type);
    for (let i = 0; i < 70; i++) animate(g, 0.05, 2, 0, 0.05);
    g.updateMatrixWorld(true);
    const byMat = new Map();
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const geo = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); geo.applyMatrix4(o.matrixWorld);
      const mat = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!byMat.has(mat)) byMat.set(mat, []); byMat.get(mat).push(geo);
    });
    const out = new THREE.Group();
    for (const [mat, list] of byMat) {
      let n = 0; list.forEach((q) => { n += q.attributes.position.count; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o2 = 0;
      list.forEach((q) => { pos.set(q.attributes.position.array, o2 * 3); if (q.attributes.normal) nor.set(q.attributes.normal.array, o2 * 3); o2 += q.attributes.position.count; q.dispose(); });
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); bg.computeBoundingSphere();
      const m2 = mat.clone(); m2.map = null; m2.needsUpdate = true; if (m2.color) m2.color.multiplyScalar(0.7); if (m2.emissive && m2.emissiveIntensity) m2.emissiveIntensity *= 0.2; if (m2.transparent && m2.opacity < 0.5) m2.opacity = 0.5;
      out.add(new THREE.Mesh(bg, m2));
    }
    return out;
  }
  const cubeGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26), cubeMat = new THREE.MeshStandardMaterial({ color: 0x020203, metalness: 0.85, roughness: 0.22, emissive: 0x050008, emissiveIntensity: 1 });
  function cube() { const m = new THREE.Mesh(cubeGeo, cubeMat); m.position.y = 0.13; const g = new THREE.Group(); g.add(m); return g; }

  // network packing
  function pack(list) { return list.map((m) => { const r = [m.id, TYPES[m.t].i, Math.round(m.x * 10), Math.round(m.z * 10), Math.max(0, Math.round(m.hp)), m.st, Math.round(m.ry * 100), (m.moving ? 1 : 0) + (m.rc ? 2 : 0) + (m.rear ? 4 : 0)]; if (m.t === 'mega') r.push(m.carry ? m.carry.i : -1, m.carry ? m.carry.day : 0); return r; }); }
  function unpack(arr) { return (arr || []).map((a) => ({ id: a[0], t: BY_I[a[1]] || 'husk', x: a[2] / 10, z: a[3] / 10, hp: a[4], st: a[5], ry: a[6] / 100, moving: a[7] & 1, rc: a[7] & 2, rear: a[7] & 4, ci: a[8] == null ? -1 : a[8], cday: a[9] || 0 })); }

  EP.monsters = { retrace, script, TYPES, BY_I, build, animate, corpse, cube, spawn, setNextId, hostTick, hostGuards, hostPets, petCommand, dogModel: (c, a) => { const g = dogModel(c, a); if (a === true) g.userData.glbDog = 1; return g; }, dogDeath: (g, dt) => { dogDeath(g, dt); if (g.userData.glbDog && EP.m3d) EP.m3d.animDog(g); }, animateDog: (g, dt, mv, at, sit) => { animateDog(g, dt, mv, at, sit); if (g.userData.glbDog && EP.m3d) EP.m3d.animDog(g); }, meleeHit, syncViews, clearViews, rayHit, nearestTo, viewsList, pack, unpack, breaches };
})(window.EP);
