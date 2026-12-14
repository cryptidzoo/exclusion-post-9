/* The motor pool and the jeeps.
   - Outside the east fence: a long concrete lane the mail truck drives down, and a motor pool wrapped in two
     fences with a side door, a big sliding vehicle gate and five jeeps (500 health each). The first guard you
     hire stands watch over them.
   - Jeeps: E takes the wheel, F takes the roof machine gun (turns a full 360°, 5 damage a round, never runs dry).
     The driver's own client drives the jeep and reports it in presence; the host keeps the record.
   - Day 5 expedition: an AI jeep with two base guards leads the way out the back gate down a mud track deep into
     the forest; the changed come out of the trees; far out, the mega mutant smashes the lead jeep with its fist
     and fights you until it has taken 1200 damage, then crashes back into the woods. Drive home and report. */
(function (EP) {
  'use strict';
  const V = {};
  const POOL = { minX: 26.2, maxX: 46, minZ: -21.6, maxZ: -4.2 };
  const OUTER = { maxX: 47.4, maxZ: -3.0 };
  const GATE = { x: 47.4, z0: -16.4, z1: -8.6 };
  const HOME = [[30.5, -17.2], [33.5, -17.2], [36.5, -17.2], [39.5, -17.2], [42.5, -17.2]];
  const ROUTE = [[52, -12.5], [64, -14], [78, -20], [92, -28], [106, -33], [120, -36], [134, -36], [148, -32], [160, -26]];
  const MEGA_AT = 6; // the lead jeep stops at this waypoint and the mega comes out of the trees
  const POST = [44.4, -5.6];
  const JHP = 500, MG_DMG = 5, MG_RATE = 0.09, EXP_DMG = 1200, JEEP_COST = 180, MAX_JEEPS = 5;
  Object.assign(V, { POOL, HOME, POST, ROUTE });
  const inBox = (x, z, b, pad) => { pad = pad || 0; return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad; };
  // the mud track is kept clear of trees
  V.clear = (x, z) => inBox(x, z, { minX: 26, maxX: 70, minZ: -24, maxZ: 13 }, 2) || ROUTE.some((p, i) => { const q = ROUTE[i + 1]; if (!q) return EP.dist2(x, z, p[0], p[1]) < 7; const dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz, t = EP.clamp(((x - p[0]) * dx + (z - p[1]) * dz) / l2, 0, 1); return EP.dist2(x, z, p[0] + dx * t, p[1] + dz * t) < 5; });

  // ---------------------------------------------------------------- models
  /* A tan, full-size military Humvee: wide low body, long flat hood with a slatted grille, big fenders over
     run-flat tyres, a four-door armoured cab built from panels (so the driver sees a cockpit, not the inside of a
     box), a roof hatch with a rotating gun shield, and an M2 .50 calibre on its cradle. The userData keeps the same
     parts the rest of the game drives: body, tur (turret yaw), pitchG (gun pitch), flash, fire, wheel. */
  // sand and dust on the tan paint: grime gathered low, scuffs and streaks, a little rust at the edges
  let _dust = null;
  function dustTex() {
    if (_dust) return _dust;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = EP.RNG(3311);
    g.fillStyle = '#e8e0d0'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 500; k++) { const x = r.range(0, 256), y = r.range(0, 256), rr = r.range(2, 14); g.fillStyle = 'rgba(' + (r.range(0, 1) < 0.6 ? '150,125,90' : '255,250,235') + ',' + r.range(0.04, 0.16) + ')'; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 60; k++) { const x = r.range(0, 256); g.strokeStyle = 'rgba(110,90,60,' + r.range(0.06, 0.18) + ')'; g.lineWidth = r.range(1, 4); g.beginPath(); g.moveTo(x, r.range(0, 120)); g.lineTo(x + r.range(-4, 4), r.range(140, 256)); g.stroke(); }
    const gr = g.createLinearGradient(0, 150, 0, 256); gr.addColorStop(0, 'rgba(120,96,64,0)'); gr.addColorStop(1, 'rgba(120,96,64,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    _dust = new THREE.CanvasTexture(c); _dust.encoding = THREE.sRGBEncoding; _dust.wrapS = _dust.wrapT = THREE.RepeatWrapping; return _dust;
  }
  function jeepModel(lead) {
    const g = new THREE.Group(), body = new THREE.Group(); g.add(body); g.userData.noTop = true; /* moves: never a table */
    const M = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.7 }, o || {}));
    const dust = dustTex();
    const tan = M(lead ? 0xc8a878 : 0xd8bc8a, { roughness: 0.78, metalness: 0.08, map: dust }), tanD = M(lead ? 0xae9064 : 0xbca070, { roughness: 0.82, metalness: 0.06, map: dust });
    const dark = M(0x1c1d1a, { roughness: 0.85 }), steel = M(0x2e302e, { metalness: 0.75, roughness: 0.38 }), gunM = M(0x262826, { metalness: 0.8, roughness: 0.32 });
    const glass = M(0x3a4a50, { transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.3 }), olive = M(0x4a5236, { roughness: 0.6 }), brass = M(0xb08a3a, { metalness: 0.7, roughness: 0.35 });
    const bx = (w, h, d, m, x, y, z, p) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); (p || body).add(b); return b; };
    const cy = (r, h, m, x, y, z, p, seg) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg || 14), m); c.position.set(x, y, z); (p || body).add(c); return c; };
    // chassis, lower hull and the long hood
    bx(1.95, 0.24, 4.4, dark, 0, 0.6, 0);
    bx(2.16, 0.5, 4.5, tan, 0, 0.97, 0);
    const hood = bx(2.06, 0.16, 1.62, tan, 0, 1.3, 1.5); hood.rotation.x = 0.045;
    bx(0.06, 0.03, 1.5, tanD, -0.42, 1.39, 1.5); bx(0.06, 0.03, 1.5, tanD, 0.42, 1.39, 1.5);
    // fenders over the wheels, flared
    [[-0.98, 1.5], [0.98, 1.5], [-0.98, -1.45], [0.98, -1.45]].forEach(([x, z]) => { bx(0.3, 0.1, 1.2, tanD, x, 1.24, z); bx(0.3, 0.32, 0.08, tanD, x, 1.06, z + 0.6); bx(0.3, 0.32, 0.08, tanD, x, 1.06, z - 0.6); });
    // the slatted grille, headlights set into it, bumper and tow hooks
    bx(1.6, 0.46, 0.06, dark, 0, 1.03, 2.27);
    for (let k = 0; k < 9; k++) bx(0.07, 0.42, 0.04, tanD, -0.6 + k * 0.15, 1.03, 2.31);
    [-0.78, 0.78].forEach((x) => { const hl = cy(0.1, 0.05, M(0xeeeecc, { emissive: 0xffeebb, emissiveIntensity: lead ? 0.8 : 0.25 }), x, 1.1, 2.3, body, 12); hl.rotation.x = Math.PI / 2; bx(0.26, 0.22, 0.04, dark, x, 1.1, 2.28); });
    bx(2.22, 0.2, 0.22, dark, 0, 0.72, 2.36); [-0.55, 0.55].forEach((x) => { const h = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 5, 10), steel); h.position.set(x, 0.72, 2.5); h.rotation.y = Math.PI / 2; body.add(h); });
    bx(2.22, 0.2, 0.2, dark, 0, 0.74, -2.32); [-0.86, 0.86].forEach((x) => bx(0.14, 0.08, 0.03, M(0x601010, { emissive: 0x801010, emissiveIntensity: 0.4 }), x, 1.12, -2.26));
    // the cab: door panels, pillars, roof and rear wall as separate plates
    const z0 = -1.55, z1 = 0.66, yb = 1.22, yw = 1.55, yt = 1.95, zc = (z0 + z1) / 2, L = z1 - z0;
    [-1.04, 1.04].forEach((x) => {
      bx(0.06, yw - yb, L, tan, x, (yb + yw) / 2, zc);
      [z1 - 0.03, 0.02, z0 + 0.03].forEach((pz) => bx(0.07, yt - yw, 0.1, tan, x, (yw + yt) / 2, pz));
      [[0.34, 0.56], [-0.78, 0.62]].forEach(([cz, len]) => bx(0.02, yt - yw - 0.08, len, glass, x, (yw + yt) / 2, cz));
      [0.62, 0.0, -0.62].forEach((pz) => bx(0.075, yw - yb - 0.04, 0.015, dark, x, (yb + yw) / 2, pz));
      [0.35, -0.3].forEach((pz) => bx(0.08, 0.035, 0.14, steel, x * 1.02, 1.47, pz));
      // a side mirror on a short arm
      bx(0.22, 0.03, 0.03, steel, x * 1.1, 1.66, 0.62); bx(0.04, 0.2, 0.14, dark, x * 1.21, 1.66, 0.62);
    });
    bx(2.1, 0.09, L + 0.1, tan, 0, yt + 0.04, zc);
    bx(2.08, yt - yb, 0.06, tan, 0, (yb + yt) / 2, z0);
    // windshield: two flat armoured panes in a thick frame
    [-0.5, 0.5].forEach((x) => { const p = bx(0.9, 0.36, 0.03, glass, x, 1.75, z1 + 0.02); p.rotation.x = -0.1; });
    bx(2.08, 0.06, 0.08, tan, 0, yt - 0.02, z1); bx(2.08, 0.07, 0.08, tan, 0, yw, z1 + 0.04); bx(0.08, yt - yw, 0.08, tan, 0, (yw + yt) / 2, z1 + 0.02);
    // the rear deck behind the cab
    bx(2.08, 0.32, 0.78, tan, 0, 1.38, -1.95); bx(2.0, 0.04, 0.7, tanD, 0, 1.56, -1.95);
    // inside: dashboard, seats and the steering wheel
    bx(1.95, 0.24, 0.28, dark, 0, 1.38, 0.5); bx(0.3, 0.12, 0.02, M(0x202020, { emissive: 0x3a6a3a, emissiveIntensity: 0.4 }), -0.45, 1.45, 0.355);
    const wheel = new THREE.Group(); wheel.position.set(-0.45, 1.5, 0.36); wheel.rotation.x = -1.05; body.add(wheel);
    { const r = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.022, 6, 18), dark); wheel.add(r); bx(0.36, 0.03, 0.03, dark, 0, 0, 0, wheel); cy(0.025, 0.3, dark, 0, 0, -0.15, wheel, 6).rotation.x = Math.PI / 2; }
    [[-0.45, -0.05], [0.45, -0.05], [-0.45, -1.05], [0.45, -1.05]].forEach(([x, z]) => { bx(0.55, 0.12, 0.55, olive, x, 1.08, z); bx(0.55, 0.5, 0.1, olive, x, 1.35, z - 0.28); });
    // run-flat tyres with geared hubs
    [[-0.95, 1.5], [0.95, 1.5], [-0.95, -1.45], [0.95, -1.45]].forEach(([x, z]) => {
      const w = cy(0.4, 0.34, dark, x, 0.46, z, body, 24); w.rotation.z = Math.PI / 2;
      [-1, 1].forEach((sd) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.1, 10, 28), dark); t.position.set(x + sd * 0.08, 0.46, z); t.rotation.y = Math.PI / 2; body.add(t); });
      for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2; const tb = bx(0.24, 0.03, 0.08, M(0x141513, { roughness: 0.95 }), x, 0.46 + Math.sin(a) * 0.445, z + Math.cos(a) * 0.445); tb.rotation.x = -a; tb.rotation.y = (k % 2 ? 0.25 : -0.25); }
      const h = cy(0.24, 0.4, tanD, x, 0.46, z, body, 10); h.rotation.z = Math.PI / 2;
      const hb = cy(0.1, 0.44, steel, x, 0.46, z, body, 8); hb.rotation.z = Math.PI / 2;
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; bx(0.42, 0.06, 0.06, dark, x, 0.46 + Math.sin(a) * 0.38, z + Math.cos(a) * 0.38).rotation.x = -a; }
    });
    // whip antenna on the rear deck, a jerry can on the tailgate
    cy(0.012, 2.2, steel, 0.88, 2.65, -2.1, body, 5); bx(0.16, 0.42, 0.3, olive, -0.75, 1.75, -2.22);
    // the roof hatch ring the gunner stands in
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.06, 6, 20), steel); ring.rotation.x = Math.PI / 2; ring.position.set(0, yt + 0.12, -0.75); body.add(ring);
    // turret: yaw group with the gun shield; pitch group with the M2
    const tur = new THREE.Group(); tur.position.set(0, 2.12, -0.75); body.add(tur);
    { const shield = M(lead ? 0xa88e60 : 0xb69a6a, { roughness: 0.7, metalness: 0.2 });
      const fp = (w, x) => { const p = bx(w, 0.62, 0.05, shield, x, 0.12, 0.5, tur); p.rotation.x = -0.12; return p; };
      fp(0.5, -0.4); fp(0.5, 0.4); bx(0.32, 0.24, 0.05, shield, 0, 0.32, 0.52, tur).rotation.x = -0.12;
      [-1, 1].forEach((sd) => { const wg = bx(0.05, 0.56, 0.6, shield, sd * 0.7, 0.1, 0.25, tur); wg.rotation.y = sd * 0.5; });
      [-0.4, 0.4].forEach((x) => bx(0.14, 0.08, 0.02, glass, x, 0.3, 0.53, tur));
      // the armoured box the gunner stands in: tall plates with thick bullet-proof windows, as on the picture
      const gpk = (w, x, z, ry) => { const pg = new THREE.Group(); pg.position.set(x, 0.62, z); pg.rotation.y = ry; tur.add(pg); bx(w, 0.08, 0.06, shield, 0, -0.17, 0, pg); bx(w, 0.06, 0.06, shield, 0, 0.2, 0, pg); bx(0.06, 0.42, 0.06, shield, -w / 2 + 0.03, 0, 0, pg); bx(0.06, 0.42, 0.06, shield, w / 2 - 0.03, 0, 0, pg); bx(w - 0.1, 0.3, 0.04, glass, 0, 0.01, 0, pg); };
      gpk(0.95, 0, 0.5, 0); gpk(0.6, -0.62, 0.15, Math.PI / 2 + 0.5); gpk(0.6, 0.62, 0.15, -Math.PI / 2 - 0.5); gpk(0.7, -0.55, -0.35, Math.PI / 2); gpk(0.7, 0.55, -0.35, -Math.PI / 2);
      cy(0.06, 0.55, steel, 0, -0.2, 0.05, tur, 8); }
    const pitchG = new THREE.Group(); pitchG.position.set(0, 0.06, 0.05); tur.add(pitchG);
    // M2 .50: receiver, perforated barrel jacket, long barrel, flash hider, spade grips, feed cover, ammo can and belt
    bx(0.17, 0.17, 0.62, gunM, 0, 0, 0, pitchG); bx(0.15, 0.04, 0.5, steel, 0, 0.105, 0.02, pitchG);
    const jk = cy(0.058, 0.42, gunM, 0, 0.0, 0.52, pitchG, 12); jk.rotation.x = Math.PI / 2;
    for (let k = 0; k < 6; k++) { const r = cy(0.064, 0.025, steel, 0, 0.0, 0.36 + k * 0.065, pitchG, 12); r.rotation.x = Math.PI / 2; }
    const brl = cy(0.03, 0.78, gunM, 0, 0.0, 1.1, pitchG, 10); brl.rotation.x = Math.PI / 2;
    const fh = cy(0.05, 0.12, gunM, 0, 0.0, 1.52, pitchG, 10); fh.rotation.x = Math.PI / 2;
    [-0.075, 0.075].forEach((x) => { bx(0.03, 0.16, 0.03, gunM, x, -0.02, -0.38, pitchG); bx(0.05, 0.05, 0.06, dark, x, -0.1, -0.4, pitchG); });
    bx(0.12, 0.03, 0.03, steel, 0, 0.04, -0.37, pitchG);
    bx(0.04, 0.06, 0.12, steel, 0, 0.14, -0.12, pitchG); bx(0.02, 0.08, 0.02, steel, 0, 0.17, 0.32, pitchG);
    bx(0.14, 0.2, 0.3, olive, -0.2, -0.05, 0.02, pitchG); bx(0.1, 0.03, 0.06, olive, -0.2, 0.06, 0.02, pitchG);
    for (let k = 0; k < 4; k++) bx(0.06, 0.02, 0.03, brass, -0.12 + k * 0.012, 0.03 - k * 0.025, 0.02, pitchG);
    bx(0.05, 0.1, 0.16, steel, 0, -0.12, 0.05, pitchG);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffc060, transparent: true, opacity: 0 })); flash.position.set(0, 0.0, 1.62); pitchG.add(flash);
    // fire for when it is wrecked
    const fire = new THREE.Group(); fire.visible = false; g.add(fire);
    for (let k = 0; k < 6; k++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.25 + Math.random() * 0.2, 0.9 + Math.random() * 0.6, 6), new THREE.MeshBasicMaterial({ color: k % 2 ? 0xff7a20 : 0xffc040, transparent: true, opacity: 0.8 })); f.position.set((Math.random() - 0.5) * 1.4, 1.6, (Math.random() - 0.5) * 2.8); fire.add(f); }
    if (lead) { const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.22), M(0x8a1a12, { side: THREE.DoubleSide })); fl.position.set(0.88 + 0.18, 3.6, -2.1); body.add(fl); }
    g.userData = { body, tur, pitchG, flash, fire, wheel, wreck: 0 };
    return g;
  }
  /* a figure sitting in a seat: thighs forward, knees bent */
  function seatPose(h) { const u = h.userData; if (!u || !u.legs) return h; u.legs.forEach((l) => { l.thigh.rotation.x = -1.45; l.knee.rotation.x = 1.5; }); return h; }

  // ---------------------------------------------------------------- build
  let R = null;
  V.build = function (A) {
    const { M, box, cyl, plane, addCol, makeDoor, interact } = A;
    const W = EP.world, scene = W.scene, T = EP.tex;
    R = { jeeps: [], ai: null };
    const conc = M(0x8a8c84, T.make('concrete')), steelD = M(0x3a3e40, T.make('metal'), { m: 0.6 });
    const sign = (lines, o) => M(0xffffff, T.sign(lines, o));
    // the mail truck's lane: two long concrete walls running out from the mail gate
    [4.6, 11.4].forEach((z) => { box(44, 3.2, 0.4, conc, 48.6, 1.6, z); addCol(26.6, 70.6, z - 0.2, z + 0.2, 'wall'); for (let x = 28; x < 70; x += 6) box(0.5, 3.4, 0.6, conc, x, 1.7, z); });
    plane(3.0, 0.7, sign(['MAIL LANE', 'TRUCKS ONLY'], { bg: '#c8bfa4', border: '#3a2a1a', size: 64, size2: 26, gap: 60 }), 30, 3.3, 4.38, Math.PI);
    { const mud = M(0x4a3c2a, T.make('asphalt')); const f = new THREE.Mesh(new THREE.PlaneGeometry(44, 6.4), mud); f.rotation.x = -Math.PI / 2; f.position.set(48.6, 0.012, 8); scene.add(f); }
    // the mail truck: drives down the lane to the mail gate on mail days, waits, and backs out again
    { const t = new THREE.Group(); t.visible = false; t.userData.noTop = true; scene.add(t); const cab = M(0x3a4a2a, null, { m: 0.3, r: 0.6 }), tarp = M(0x4a4a3a, T.make('planks'), { r: 0.95 }), blk = M(0x151515);
      const bxx = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); t.add(b); return b; };
      bxx(1.9, 1.5, 2.0, cab, 0, 1.35, 1.9); bxx(1.7, 0.6, 0.06, new THREE.MeshStandardMaterial({ color: 0x8ab0c0, transparent: true, opacity: 0.5 }), 0, 1.75, 2.92); bxx(2.1, 1.9, 3.8, tarp, 0, 1.65, -1.0); bxx(2.0, 0.3, 6.0, blk, 0, 0.6, 0.0);
      bxx(1.2, 0.6, 0.05, sign(['ПОЧТА · MAIL'], { bg: '#c8bfa4', size: 60, w: 384, h: 120 }), 0, 1.9, -2.92).rotation.y = Math.PI;
      [[-0.95, 2.0], [0.95, 2.0], [-0.95, -1.6], [0.95, -1.6], [-0.95, -2.6], [0.95, -2.6]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.32, 14), blk); w.rotation.z = Math.PI / 2; w.position.set(x, 0.45, z); t.add(w); });
      [-0.6, 0.6].forEach((x) => { const hl = bxx(0.25, 0.18, 0.05, M(0xeeeecc, null, { e: 0xffeebb, ei: 1 }), x, 1.0, 2.92); void hl; });
      t.rotation.y = -Math.PI / 2; R.truck = { g: t, t: -1 }; }
    // the motor pool: chain fence, and a second fence outside it
    const chainM = () => { const m = new THREE.MeshStandardMaterial({ map: T.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xa8b0a6, metalness: 0.5, roughness: 0.6 }); return m; };
    const fence = (x0, z0, x1, z1, h) => {
      const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.1) return; const alongX = Math.abs(z1 - z0) < 0.01, cm = chainM(); cm.map.repeat.set(len / 1.6, h / 1.6);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h), cm); p.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); if (!alongX) p.rotation.y = Math.PI / 2; scene.add(p);
      for (let k = 0; k <= Math.ceil(len / 2.5); k++) { const t = Math.min(1, k * 2.5 / len); cyl(0.05, 0.05, h + 0.3, steelD, x0 + (x1 - x0) * t, (h + 0.3) / 2, z0 + (z1 - z0) * t, 6); }
      for (let t = 0.2; t < len; t += 0.5) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 4, 10), steelD); c.position.set(x0 + (x1 - x0) * t / len, h + 0.26, z0 + (z1 - z0) * t / len); c.rotation.y = alongX ? 0 : Math.PI / 2; scene.add(c); }
      if (alongX) addCol(Math.min(x0, x1), Math.max(x0, x1), z0 - 0.1, z0 + 0.1, 'wall'); else addCol(x0 - 0.1, x0 + 0.1, Math.min(z0, z1), Math.max(z0, z1), 'wall');
    };
    fence(26.2, POOL.maxZ, 28.6, POOL.maxZ, 3.2); fence(29.8, POOL.maxZ, POOL.maxX, POOL.maxZ, 3.2);
    fence(POOL.maxX, POOL.maxZ, POOL.maxX, -9.2, 3.2); fence(POOL.maxX, -15.8, POOL.maxX, POOL.minZ, 3.2);
    fence(26.2, OUTER.maxZ, 28.6, OUTER.maxZ, 2.6); fence(29.8, OUTER.maxZ, OUTER.maxX, OUTER.maxZ, 2.6);
    fence(OUTER.maxX, OUTER.maxZ, OUTER.maxX, GATE.z1, 2.6); fence(OUTER.maxX, GATE.z0, OUTER.maxX, POOL.minZ, 2.6);
    makeDoor('mpdoor', 'motor pool door', 28.6, POOL.maxZ, 1.2, 'x', 1, -1.5, chainM(), 2.6);
    makeDoor('mpdoor2', 'motor pool outer door', 28.6, OUTER.maxZ, 1.2, 'x', 1, -1.5, chainM(), 2.4);
    plane(2.4, 0.6, sign(['MOTOR POOL', 'POST 9 · 5 VEHICLES'], { bg: '#c8bfa4', border: '#203a20', size: 64, size2: 26, gap: 60 }), 32.5, 2.6, OUTER.maxZ + 0.08, 0);
    { const f = new THREE.Mesh(new THREE.PlaneGeometry(POOL.maxX - POOL.minX, POOL.maxZ - POOL.minZ), M(0x5a5a52, T.make('concrete'))); f.rotation.x = -Math.PI / 2; f.position.set((POOL.minX + POOL.maxX) / 2, 0.01, (POOL.minZ + POOL.maxZ) / 2); scene.add(f); }
    // the big sliding vehicle gate in the outer fence, on rails, with a yellow motor box
    const gw = GATE.z1 - GATE.z0, gate = new THREE.Group(); gate.position.set(GATE.x + 0.12, 0, (GATE.z0 + GATE.z1) / 2); scene.add(gate);
    { const cm = chainM(); cm.map.repeat.set(gw / 1.6, 2.0); const p = new THREE.Mesh(new THREE.PlaneGeometry(gw, 3.0), cm); p.rotation.y = Math.PI / 2; p.position.y = 1.6; gate.add(p);
      [-gw / 2, 0, gw / 2].forEach((z) => box(0.1, 3.2, 0.1, steelD, 0, 1.6, z, gate)); box(0.1, 0.1, gw, steelD, 0, 3.15, 0, gate); box(0.1, 0.1, gw, steelD, 0, 0.12, 0, gate); box(0.08, 0.08, gw * 1.1, steelD, 0, 1.6, 0, gate).rotation.x = 0.36;
      for (let k = 0; k < 4; k++) { const wh = cyl(0.1, 0.1, 0.06, steelD, 0, 0.1, -gw / 2 + 0.4 + k * (gw - 0.8) / 3, 10, gate); wh.rotation.z = Math.PI / 2; } }
    box(0.12, 0.06, gw * 2.1, steelD, GATE.x + 0.12, 0.03, (GATE.z0 + GATE.z1) / 2 + gw * 0.5);
    box(0.5, 0.8, 0.5, M(0xd9b42a), GATE.x - 0.6, 0.4, GATE.z0 - 0.6); const glamp = cyl(0.08, 0.08, 0.12, M(0x3a2a0a, null, { e: 0xff8a1a, ei: 0 }), GATE.x - 0.6, 0.88, GATE.z0 - 0.6, 10);
    const gcol = addCol(GATE.x - 0.1, GATE.x + 0.3, GATE.z0, GATE.z1, 'wall');
    R.gate = { g: gate, z: gate.position.z, col: gcol, lamp: glamp, a: 0 };
    interact.push({ id: 'mpgate', x: GATE.x - 0.6, y: 0.9, z: GATE.z0 - 0.6, r: 2.0, hit: [0.3, 0.4], label: () => (V.S() && V.S().veh && V.S().veh.g ? 'Close the vehicle gate' : 'Open the vehicle gate'), use: () => { EP.player.reach('push'); V.act('veh', 'gate'); } });
    plane(1.6, 0.5, sign(['VEHICLE GATE'], { bg: '#d9b42a', fg: '#111', border: '#111', size: 70, w: 512, h: 150 }), POOL.maxX - 0.08, 2.4, -12.5, -Math.PI / 2);
    // the guard post by the door
    box(1.6, 2.5, 1.6, M(0x4a5a3a, T.make('planks')), POST[0] + 0.5, 1.25, POST[1] + 0.2); box(1.9, 0.12, 1.9, steelD, POST[0] + 0.5, 2.55, POST[1] + 0.2); addCol(POST[0] - 0.3, POST[0] + 1.3, POST[1] - 0.6, POST[1] + 1.0, 'furn');
    interact.push({ id: 'mpreport', x: POST[0] + 0.5, y: 1.4, z: POST[1] - 0.65, r: 2.2, hit: [0.5, 0.5], cond: () => { const S = V.S(); return !!(S && S.veh && S.veh.ex === 6); }, label: () => 'Report what you saw to the lieutenant (field telephone)', use: () => { EP.audio.radio && EP.audio.radio(0.4); V.act('veh', 'report'); } });
    // the garage: a carport over the five bays and the requisition desk at its west end
    { const roofM = M(0x5a5e58, T.make('metal'), { m: 0.5, r: 0.6 }), postM = steelD;
      const x0 = 28.6, x1 = 44.4, zb = -20.4, zf = -14.2, hr = 3.4;
      for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 4) { box(0.16, hr, 0.16, postM, x, hr / 2, zb); box(0.16, hr, 0.16, postM, x, hr / 2, zf); addCol(x - 0.1, x + 0.1, zb - 0.1, zb + 0.1, 'prop'); addCol(x - 0.1, x + 0.1, zf - 0.1, zf + 0.1, 'prop'); }
      const rf = box(x1 - x0 + 0.8, 0.08, zf - zb + 1.2, roofM, (x0 + x1) / 2, hr + 0.15, (zb + zf) / 2); rf.rotation.x = -0.06;
      box(x1 - x0 + 0.4, 2.2, 0.1, roofM, (x0 + x1) / 2, 1.1 + 1.2, zb - 0.15); addCol(x0, x1, zb - 0.25, zb - 0.05, 'wall');
      plane(3.2, 0.7, sign(['GARAGE · ГАРАЖ', 'NEW JEEPS: REQUISITION DESK'], { bg: '#c8bfa4', border: '#203a20', size: 60, size2: 24, gap: 58 }), (x0 + x1) / 2, hr - 0.25, zf + 0.12, 0);
      const dg = new THREE.Group(); dg.position.set(27.3, 0, -13.2); scene.add(dg);
      box(0.8, 0.82, 1.5, M(0x4a3a2a, T.make('planks')), 0, 0.41, 0, dg); box(0.9, 0.05, 1.6, M(0x3a2e22, T.make('planks')), 0, 0.845, 0, dg);
      box(0.22, 0.12, 0.3, M(0x2a3a2a), 0.05, 0.93, 0.3, dg); box(0.3, 0.02, 0.4, M(0xd8d0b8), 0.05, 0.875, -0.25, dg);
      addCol(26.9, 27.7, -13.95, -12.45, 'furn');
      interact.push({ id: 'mpbuy', x: 27.3, y: 1.0, z: -13.2, r: 2.2, hit: [0.45, 0.45], label: () => V.buyLabel(), use: () => V.buy() }); }
    // five jeeps, parked nose out
    HOME.forEach(([x, z], i) => {
      const m = jeepModel(false); m.position.set(x, 0, z); scene.add(m); R.jeeps.push({ m, col: addCol(x - 1.1, x + 1.1, z - 2.4, z + 2.4, 'furn'), x, z, ry: 0 });
      interact.push({ id: 'jeep' + i, dyn: m, x, y: 1.3, z, r: 3.2, hit: [1.0, 0.8], cond: () => !EP.player.veh, label: () => V.label(i), use: () => V.enter(i, 0) });
    });
    R.ai = jeepModel(true); R.ai.visible = false; scene.add(R.ai);
    R.aiGuards = [0, 1].map((k) => {
      const h = EP.human.build({ coat: 0x4a5a3a, pants: 0x3a4030, trim: 0x4a5a3a, buttons: 0x8a8a6a, hat: 'ushanka', stubble: true, skin: 0xd8a888, hair: 0x2a2018, name: 'Guard' }); h.scale.setScalar(0.95);
      if (k === 0) { seatPose(h); h.position.set(-0.45, 0.2, -0.05); R.ai.userData.body.add(h); }
      else { h.position.set(0, -1.0, -0.42); R.ai.userData.tur.add(h); } // the gunner stands behind the .50 and swings with it
      return h;
    });
    // tracers from the .50
    R.tracers = []; for (let k = 0; k < 6; k++) { const gm = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, 1)]); const ln = new THREE.Line(gm, new THREE.LineBasicMaterial({ color: 0xffd070, transparent: true, opacity: 0 })); ln.frustumCulled = false; scene.add(ln); R.tracers.push({ ln, t: 0 }); }
    R.dead = [];
    // the mud track into the forest
    const mud = M(0x3e3022, T.make('asphalt'));
    let prev = [48, -12.5];
    ROUTE.forEach((p) => { const dx = p[0] - prev[0], dz = p[1] - prev[1], l = Math.hypot(dx, dz); const f = new THREE.Mesh(new THREE.PlaneGeometry(5.5, l + 3), mud); f.rotation.x = -Math.PI / 2; f.rotation.z = -Math.atan2(dx, dz) + Math.PI; f.position.set((p[0] + prev[0]) / 2, 0.02, (p[1] + prev[1]) / 2); scene.add(f); prev = p; });
  };

  // ---------------------------------------------------------------- host
  function fresh() { return { j: HOME.map(([x, z]) => ({ hp: JHP, x, z, ry: 0, home: 1, dr: '', gn: '', gy: 0, gp: 0 })), g: 0, ai: null, ex: 0, et: 0, ed: 0 }; }
  V.ensure = (w) => { if (!w.veh) w.veh = fresh(); return w.veh; };
  /* out on a jeep mission (no marked mutants spawn out there) */
  V.onMission = (w) => !!((w.veh && w.veh.ex >= 2 && w.veh.ex <= 5) || (EP.d10 && EP.d10.onMission(w)));
  V.tick = (w, dt, A, players) => {
    const vs = V.ensure(w);
    vs.j.forEach((j) => { j.dr = ''; j.gn = ''; });
    // riders: whoever reports a seat in their presence
    players.forEach((p) => {
      const vh = p.vh; if (!vh || !p.alive) return; const j = vs.j[vh[0]]; if (!j || j.hp <= 0) return;
      if (vh[1] === 0 && !j.dr) { j.dr = p.peer; j.x = p.x; j.z = p.z; j.ry = vh[2] / 100; j.home = 0; }
      else if (vh[1] === 1 && !j.gn) { j.gn = p.peer; j.gy = vh[3] / 100; j.gp = vh[4] / 100; if (j.aiHelp) { j.x = p.x - Math.sin(vh[2] / 100) * -1.1; j.z = p.z - Math.cos(vh[2] / 100) * -1.1; j.ry = vh[2] / 100; j.home = 0; } }
    });
    players.forEach((p) => { const vh = p.vh; if (vh && vh[1] === 0 && vs.j[vh[0]] && vs.j[vh[0]].dr === p.peer) { const j = vs.j[vh[0]], ry = vh[2] / 100, c = Math.cos(ry), sn = Math.sin(ry); j.x = p.x + 0.45 * c - 0.25 * sn; j.z = p.z - 0.45 * sn - 0.25 * c; j.ry = ry; } });
    // the changed claw at jeeps they pass; the mega crushes them
    for (const m of w.monsters) {
      if (m.st === 2 || m.gone || m.expd) continue;
      vs.j.forEach((j) => { if (j.hp <= 0) return; const r = m.t === 'mega' ? 4.0 : 2.3; if (EP.dist2(m.x, m.z, j.x, j.z) < r) { j.hp = Math.max(0, j.hp - (m.t === 'mega' ? 90 : 8) * dt); if (j.hp <= 0) A.fx('jeepdead', j.x, j.z); } });
    }
    expTick(w, vs, dt, A, players);
  };
  // ---- the day 5 expedition
  function expTick(w, vs, dt, A, players) {
    const def = EP.days.get(w.day);
    if (!def.expedition || w.ph !== 'day') return;
    if (!vs.ex && w.vi >= w.vcount && w.vs === 'none' && !w.lv && !(w.esc && w.esc.length)) { vs.ex = 1; vs.et = 0; A.fx('expcall', 0, 0); }
    if (!vs.ex) return;
    vs.et += dt;
    const mine = vs.j.filter((j) => j.dr || j.gn), lead = vs.ai;
    // a lone player gets a base guard in the jeep: he drives if they take the gun, he shoots if they drive
    if (players.length === 1) mine.forEach((j) => { j.aiHelp = 1; });
    const near = (x, z, r) => mine.some((j) => EP.dist2(j.x, j.z, x, z) < r);
    if (vs.ex === 1 && mine.some((j) => j.x > GATE.x + 1.5)) {
      vs.ex = 2; vs.et = 0; vs.ai = { x: 54, z: -13.5, ry: Math.PI / 2, wp: 1, hp: 1, spd: 0, gy: 0, f: 0, cd: 0 }; A.fx('expgo', 54, -13);
      // two of your own hired guards crew the lead jeep (the motor pool guard last); they leave the base with it
      const pick = w.guards.filter((g) => g.slot !== 0 && !g.base).slice(0, 2); if (pick.length < 2) { const g0 = w.guards.find((g) => g.slot === 0 && !g.base); if (g0) pick.push(g0); } if (pick.length < 2) w.guards.filter((g) => g.base && pick.indexOf(g) < 0).slice(0, 2 - pick.length).forEach((g) => pick.push(g));
      w.guards = w.guards.filter((g) => pick.indexOf(g) < 0); vs.crew = pick.length; A.fx('expcrew' + vs.crew, 0, 0);
      // a guard rides with a lone player: if they took the gun, he drives; if they drive, he takes the gun
    }
    if (vs.ex >= 2 && lead && vs.ex < 4) {
      const wp = ROUTE[Math.min(lead.wp, ROUTE.length - 1)], dx = wp[0] - lead.x, dz = wp[1] - lead.z, d = Math.hypot(dx, dz);
      const behind = !near(lead.x, lead.z, 32), stop = vs.ex === 3 || lead.wp > MEGA_AT;
      const want = stop || behind ? 0 : 7.5; lead.spd = EP.damp(lead.spd, want, 2, dt);
      if (d < 3) lead.wp = Math.min(lead.wp + 1, ROUTE.length - 1);
      lead.ry = EP.angLerp(lead.ry, Math.atan2(dx, dz), Math.min(1, dt * 2)); lead.x += Math.sin(lead.ry) * lead.spd * dt; lead.z += Math.cos(lead.ry) * lead.spd * dt;
      // the changed come out of the trees along the way, a few at a time
      if (vs.ex === 2 && lead.wp >= 2 && !(vs.wave & (1 << lead.wp)) && lead.wp < MEGA_AT) { vs.wave = (vs.wave || 0) | (1 << lead.wp); /* deeper into the redwoods more of them come out from between the trunks, and the large ones with them */ const n = 3 + Math.max(0, lead.wp - 3); for (let k = 0; k < n; k++) { const a = k * 2.1 + lead.wp, rr = 18 + (k % 3) * 3; EP.monsters.spawn(w, k % 3 === 2 ? 'brood' : 'mutant', lead.x + Math.cos(a) * rr, lead.z + Math.sin(a) * rr); } if (lead.wp >= 4) { const sd = lead.wp % 2 ? 1 : -1, wpn = ROUTE[Math.min(lead.wp + 1, ROUTE.length - 1)], dx2 = wpn[0] - lead.x, dz2 = wpn[1] - lead.z, l2 = Math.hypot(dx2, dz2) || 1; EP.monsters.spawn(w, 'hulk', lead.x + dx2 / l2 * 12 - dz2 / l2 * 16 * sd, lead.z + dz2 / l2 * 12 + dx2 / l2 * 16 * sd); } A.fx('expwave', lead.x, lead.z); }
      if (vs.ex === 2 && lead.wp > MEGA_AT) { vs.ex = 3; vs.et = 0; A.fx('expstop', lead.x, lead.z); }
      if (!lead.dead) aiGun(w, vs, lead, dt, A);
      if (vs.ex === 3 && vs.et > 4 && !vs.megaId) {
        const m = EP.monsters.spawn(w, 'mega', lead.x + 14, lead.z - 10); m.expd = 1; m.route = null; vs.megaId = m.id; vs.ed = 0; A.fx('expmega', m.x, m.z);
      }
    }
    // the mega: runs at the lead jeep, smashes it, then hunts the players' jeeps until it has taken 1200
    const mega = vs.megaId && w.monsters.find((q) => q.id === vs.megaId);
    if (mega && mega.st !== 2) {
      // it cannot die: whatever hits it is counted, and its health is topped back up
      const MHP = EP.monsters.TYPES.mega.hp; if (mega.hp < MHP) { vs.ed = (vs.ed || 0) + (MHP - Math.max(-400, mega.hp)); mega.hp = MHP; }
      if (vs.ex === 3) {
        const dx = lead.x - mega.x, dz = lead.z - mega.z, d = Math.hypot(dx, dz);
        if (d > 3.2) { const sp = 6.5 * dt; mega.x += dx / d * sp; mega.z += dz / d * sp; mega.ry = Math.atan2(dx, dz); mega.moving = 1; mega.gallop = 1; mega.st = 0; }
        else { mega.moving = 0; mega.gallop = 0; mega.st = 0; mega.ry = Math.atan2(dx, dz); if (!mega.smash) A.fx('expwind', mega.id, 0); mega.smash = (mega.smash || 0) + dt; if (mega.smash > 1.3 && !lead.dead) { lead.dead = 1; lead.f = 0; A.fx('expsmash', lead.x, lead.z); if (vs.crew) { A.fx('expcrewdead' + vs.crew, lead.x, lead.z); vs.crew = 0; } } if (mega.smash > 4.5) { vs.ex = 4; vs.et = 0; A.fx('expfight', mega.x, mega.z); } }
      } else if (vs.ex === 4) {
        // it goes for the nearest jeep, or for whoever is on foot
        let tg = null, td = 1e9; mine.concat(players.filter((p) => p.alive && !p.vh).map((p) => ({ x: p.x, z: p.z, hp: 1, foot: 1 }))).forEach((j) => { const dd = EP.dist2(j.x, j.z, mega.x, mega.z); if (dd < td) { td = dd; tg = j; } });
        if (tg) { const dx = tg.x - mega.x, dz = tg.z - mega.z, d = Math.hypot(dx, dz); if (d > 3.6) { const sp = 5.2 * dt; mega.x += dx / d * sp; mega.z += dz / d * sp; mega.moving = 1; mega.gallop = d > 10 ? 1 : 0; mega.st = 0; } else { mega.moving = 0; mega.st = 1; mega.cd = (mega.cd || 0) - dt; if (mega.cd <= 0) { mega.cd = 2.2; if (!tg.foot) { tg.hp = Math.max(0, tg.hp - 45); if (tg.hp <= 0) A.fx('jeepdead', tg.x, tg.z); } A.fx('megaslam', mega.x, mega.z); players.forEach((p) => { if (EP.dist2(p.x, p.z, mega.x, mega.z) < 5) A.hit(p.peer, 18, 'mega'); }); } } mega.ry = Math.atan2(dx, dz); }
        if (vs.ed >= EXP_DMG) { vs.ex = 5; vs.et = 0; mega.expFlee = 1; /* it crashes off into the trees on its own, not by the generic flee that would vanish it out here */ A.fx('expretreat', mega.x, mega.z); }
      }
    }
    if (vs.ex === 5 && mega) { mega.x += 7 * dt; mega.z -= 5 * dt; mega.moving = 1; mega.gallop = 1; mega.st = 0; mega.ry = Math.atan2(7, -5); if (vs.et > 7) { mega.gone = 1; w.monsters = w.monsters.filter((q) => q !== mega); } }
    if (vs.ex === 5 && (mine.some((j) => inBox(j.x, j.z, POOL)) || players.some((p) => p.alive && inBox(p.x, p.z, POOL)))) { vs.ex = 6; A.fx('exphome', 36, -12); }
  }
  // the lead jeep's .50 cal: the gunner swings onto the nearest of the changed and hammers it; stopped in the
  // forest with nothing in sight he rakes the trees where the crashing comes from
  function aiGun(w, vs, lead, dt, A) {
    lead.cd = (lead.cd || 0) - dt; lead.f = 0;
    let tg = null, td = 48;
    for (const m of w.monsters) { if (m.st === 2 || m.gone || m.expFlee) continue; const d = EP.dist2(m.x, m.z, lead.x, lead.z); if (d < td) { td = d; tg = m; } }
    let want;
    if (tg) want = Math.atan2(tg.x - lead.x, tg.z - lead.z) - lead.ry;
    else if (vs.ex === 3 && vs.et > 1.2) want = Math.atan2(14, -10) - lead.ry + Math.sin(vs.et * 0.9) * 0.7;
    else { lead.gy = EP.angLerp(lead.gy || 0, 0, Math.min(1, dt * 2)); return; }
    const diff = Math.atan2(Math.sin(want - (lead.gy || 0)), Math.cos(want - (lead.gy || 0))); lead.gy = (lead.gy || 0) + EP.clamp(diff, -2.6 * dt, 2.6 * dt);
    if (Math.abs(diff) > 0.25) return;
    lead.f = 1;
    if (!tg || lead.cd > 0) return;
    lead.cd = 0.15;
    if (Math.random() < 0.7) {
      tg.hp -= 9;
      if (tg.t !== 'mega' && tg.hp <= 0 && tg.st !== 2) { tg.st = 2; tg.dead = 0; w.money += Math.ceil(EP.monsters.TYPES[tg.t].bounty / 2); w.st[2]++; A.fx('kill:' + tg.t, tg.x, tg.z); }
    }
  }
  V.report = (w, A) => { const vs = V.ensure(w); if (vs.ex === 6) { vs.ex = 7; w.money += 60; A.fx('expdone', 0, 0); } };
  // the expedition day does not end until the patrol is back and reported (the clock waits for it)
  V.blocksDayEnd = (w) => !!(EP.days.get(w.day).expedition && !(w.veh && w.veh.ex >= 7));
  V.action = (w, peer, a, A) => {
    const vs = V.ensure(w), sub = a[2];
    if (sub === 'gate') { vs.g = vs.g ? 0 : 1; A.fx(vs.g ? 'mpgateopen' : 'mpgateshut', GATE.x, -12.5); return; }
    if (sub === 'fix') { const j = vs.j[a[3] | 0]; if (j && j.hp > 0) j.hp = Math.min(JHP, j.hp + 25); return; }
    if (sub === 'report') { V.report(w, A); return; }
    if (sub === 'buy') {
      /* the garage: a new jeep replaces a burnt-out one (the wreck is towed off); never more than five */
      const i = vs.j.findIndex((j) => j.hp <= 0); if (i < 0) { A.fx('jeepfull', HOME[0][0], HOME[0][1]); return; }
      if (w.money < JEEP_COST) { A.fx('jeepcash', HOME[0][0], HOME[0][1]); return; }
      w.money -= JEEP_COST; Object.assign(vs.j[i], { hp: JHP, x: HOME[i][0], z: HOME[i][1], ry: 0, home: 1, dr: '', gn: '', gy: 0, gp: 0, aiHelp: 0 });
      A.fx('jeepnew:' + i, HOME[i][0], HOME[i][1]); return;
    }
  };
  V.onBrief = (w) => { const vs = V.ensure(w); vs.ai = null; vs.ex = 0; vs.megaId = 0; vs.wave = 0; vs.j.forEach((j, i) => { if (!j.dr && !j.gn) { j.x = HOME[i][0]; j.z = HOME[i][1]; j.ry = 0; j.home = 1; } }); };
  V.pack = (w) => {
    const vs = V.ensure(w);
    return [vs.g, vs.ex, Math.round(vs.ed || 0), vs.ai ? [Math.round(vs.ai.x * 10), Math.round(vs.ai.z * 10), Math.round(vs.ai.ry * 100), vs.ai.dead ? 1 : 0, Math.round((vs.ai.gy || 0) * 100), vs.ai.f ? 1 : 0] : 0,
      vs.j.map((j) => (j.home && !j.dr && !j.gn && j.hp > 0 ? (j.hp >= JHP ? 0 : Math.max(1, Math.round(j.hp))) : [Math.round(j.hp), Math.round(j.x * 10), Math.round(j.z * 10), Math.round(j.ry * 100), j.dr, j.gn, Math.round(j.gy * 100), Math.round(j.gp * 100), j.aiHelp ? 1 : 0]))];
  };
  V.unpack = (k) => {
    const o = fresh(); if (!Array.isArray(k)) return o;
    o.g = k[0]; o.ex = k[1]; o.ed = k[2]; o.ai = Array.isArray(k[3]) ? { x: k[3][0] / 10, z: k[3][1] / 10, ry: k[3][2] / 100, dead: k[3][3], gy: (k[3][4] || 0) / 100, f: k[3][5] || 0 } : null;
    (k[4] || []).forEach((q, i) => { const j = o.j[i]; if (!j) return; if (Array.isArray(q)) Object.assign(j, { hp: q[0], x: q[1] / 10, z: q[2] / 10, ry: q[3] / 100, dr: q[4] || '', gn: q[5] || '', gy: q[6] / 100, gp: q[7] / 100, aiHelp: q[8], home: 0 }); else j.hp = q === 0 ? JHP : q; });
    return o;
  };

  // ---------------------------------------------------------------- client
  let C = null; V.bindClient = (c) => { C = c; }; V.S = () => (C ? C.S() : null); V.act = (...a) => { if (C) C.act(...a); };
  V.buyLabel = () => { const S = V.S(); if (!S || !S.veh) return ''; const ok = S.veh.j.filter((j) => j.hp > 0).length; return ok >= MAX_JEEPS ? 'Garage: all ' + MAX_JEEPS + ' jeeps on hand (a new one only replaces a burnt-out jeep)' : 'Requisition a new jeep (' + JEEP_COST + ' coins) · jeeps ' + ok + '/' + MAX_JEEPS; };
  V.buy = () => {
    const S = V.S(); if (!S || !S.veh) return;
    if (S.veh.j.every((j) => j.hp > 0)) { EP.fx.toast('All five jeeps are on hand. The garage only replaces burnt-out ones.', 'warn', 2600); return; }
    if (S.money < JEEP_COST) { EP.fx.toast('A new jeep costs ' + JEEP_COST + ' coins. The post fund has ' + S.money + '.', 'warn', 2600); return; }
    EP.player.reach('push'); V.act('veh', 'buy');
  };
  V.label = (i) => { const S = V.S(), j = S && S.veh && S.veh.j[i]; if (!j) return ''; if (j.hp <= 0) return 'Jeep ' + (i + 1) + ': burnt out'; return 'Jeep ' + (i + 1) + ' (' + Math.round(j.hp) + '/' + JHP + ') · E: drive · F: take the machine gun' + (j.hp < JHP ? ' · hammer repairs' : ''); };
  V.enter = (i, role) => {
    const S = V.S(), P = EP.player, j = S && S.veh && S.veh.j[i]; if (!j || j.hp <= 0 || P.veh) return;
    if (role === 0 && j.dr) { EP.fx.toast('Someone is already driving that jeep.', 'warn', 1500); return; }
    if (role === 1 && j.gn) { EP.fx.toast('Someone is already on that gun.', 'warn', 1500); return; }
    P.veh = { i, role, x: j.x, z: j.z, ry: j.ry, spd: 0, gy: 0, gp: 0, fireT: 0, steer: 0, pry: j.ry }; P.yaw = j.ry + Math.PI; P.pitch = -0.05;
    EP.audio.door(j.x, j.z, true); if (role === 0) EP.audio.engine && EP.audio.engine(true);
    EP.fx.toast(role === 0 ? 'Driving. W/S throttle and brake, A/D steer, V first/third person, E to get out.' : 'On the gun. Mouse aims (all the way round), hold the mouse button to fire, F to get down.', 'good', 3500);
  };
  V.exit = () => {
    const P = EP.player; if (!P.veh) return; const v = P.veh, side = v.role === 0 ? -1.4 : 0;
    const S = V.S(), j = S && S.veh && S.veh.j[v.i], ry = j ? j.ry : v.ry, jx = j ? j.x : v.x, jz = j ? j.z : v.z;
    let [x, z] = EP.world.collide(jx + Math.cos(ry) * (side || 1.5) * -1, jz + Math.sin(ry) * (side || 1.5), 0.35);
    P.x = x; P.z = z; P.y = EP.world.heightAt(x, z, 0); P.veh = null; EP.audio.door(jx, jz, false);
  };
  V.forceOut = () => { const P = EP.player; if (P.veh) { V.exit(); if (EP.audio.engine) EP.audio.engine(false); } };
  // presence: [jeep, role, ry*100, gun yaw*100, gun pitch*100]
  V.presence = () => { const v = EP.player.veh; return v ? [v.i, v.role, Math.round(v.ry * 100), Math.round(v.gy * 100), Math.round(v.gp * 100)] : 0; };
  // called by the player update in place of walking
  V.ride = (dt, cam, keys) => {
    const P = EP.player, v = P.veh, S = V.S(), W = EP.world; if (!S || !S.veh) return;
    const j = S.veh.j[v.i]; if (!j || j.hp <= 0) { V.exit(); return; }
    const drive = v.role === 0 || (j.aiHelp && v.role === 1 && !j.dr);
    if (v.role === 0) {
      const thr = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), st = (keys.KeyA ? 1 : 0) - (keys.KeyD ? 1 : 0);
      v.spd = EP.damp(v.spd, thr > 0 ? 15 : thr < 0 ? (v.spd > 0.5 ? 0 : -5) : v.spd * 0.6, thr ? 1.2 : 0.8, dt);
      v.steer = EP.damp(v.steer, st, 5, dt); v.ry += v.steer * dt * EP.clamp(v.spd / 6, -1, 1) * 1.6;
      let nx = v.x + Math.sin(v.ry) * v.spd * dt, nz = v.z + Math.cos(v.ry) * v.spd * dt;
      const [cx, cz] = W.collide(nx, nz, 1.3, (c) => c.kind !== 'furn' || !/^jeepcol/.test(c.ref || ''));
      if (Math.hypot(cx - nx, cz - nz) > 0.05) v.spd *= 0.4; v.x = cx; v.z = cz;
      EP.audio.engineRev && EP.audio.engineRev(Math.abs(v.spd) / 15);
    } else if (drive) {
      // a guard drives for the lone gunner: out of the vehicle gate once it is open, behind the lead jeep, then home
      const vs = S.veh, ai = vs.ai, L = (EP.d10 && EP.d10.follow(S, v)) || (vs.ex >= 5 ? (v.x > GATE.x + 1 && Math.abs(v.z + 12.6) > 1.2 ? [GATE.x + 5, -12.6] : [36, -12.6]) : ai && !ai.dead ? [ai.x - Math.sin(ai.ry) * 12, ai.z - Math.cos(ai.ry) * 12] : vs.ex >= 1 && vs.g ? (v.x < GATE.x - 5 && Math.abs(v.z + 12.6) > 1.2 ? [GATE.x - 5, -12.6] : [58, -13]) : [v.x, v.z]);
      const dx = L[0] - v.x, dz = L[1] - v.z, d = Math.hypot(dx, dz); v.spd = EP.damp(v.spd, d > 3 ? Math.min(11, d) : 0, 1.5, dt);
      if (d > 0.8) v.ry = EP.angLerp(v.ry, Math.atan2(dx, dz), Math.min(1, dt * 1.8));
      const nx = v.x + Math.sin(v.ry) * v.spd * dt, nz = v.z + Math.cos(v.ry) * v.spd * dt, [cx, cz] = W.collide(nx, nz, 1.3, (c) => c.kind !== 'furn' || !/^jeepcol/.test(c.ref || ''));
      if (Math.hypot(cx - nx, cz - nz) > 0.05) v.spd *= 0.4; v.x = cx; v.z = cz;
    } else { v.x = j.x; v.z = j.z; v.ry = j.ry; }
    // the view turns with the jeep
    if (v.role === 0) P.yaw += v.ry - v.pry; v.pry = v.ry;
    // the seat: driver front left, gunner standing at the mount
    const seat = v.role === 0 ? [-0.45, 1.15, -0.05] : [0, 1.75, -0.75], c = Math.cos(v.ry), s = Math.sin(v.ry);
    P.x = v.x + seat[0] * c + seat[2] * s; P.z = v.z - seat[0] * s + seat[2] * c; P.y = W.heightAt(v.x, v.z, 0);
    cam.rotation.order = 'YXZ'; cam.rotation.set(P.pitch, P.yaw, 0);
    if (v.role === 0 && V.thirdP) {
      /* third person: an orbit camera behind and above the jeep (V switches) */
      const fx = -Math.sin(P.yaw) * Math.cos(P.pitch), fy = Math.sin(P.pitch), fz = -Math.cos(P.yaw) * Math.cos(P.pitch), hl = Math.hypot(fx, fz) || 1;
      /* pulled in so it never ends up behind a wall */
      const D = Math.max(2.2, Math.min(7.5, W.rayWalls(v.x, v.z, -fx / hl, -fz / hl, 7.5) - 0.45));
      const cx = v.x - fx / hl * D, cz = v.z - fz / hl * D, cy = Math.max(P.y + 1.4, P.y + 2.6 - fy * D);
      cam.position.set(cx, cy, cz);
    } else if (v.role === 0) cam.position.set(P.x, P.y + seat[1] + 0.6, P.z);
    // the gunner looks down the barrel from just behind the pivot
    else { const fx = -Math.sin(P.yaw) * Math.cos(P.pitch), fz = -Math.cos(P.yaw) * Math.cos(P.pitch); cam.position.set(P.x - fx * 0.95, P.y + 2.12 + 0.55 - Math.sin(P.pitch) * 0.6, P.z - fz * 0.95); }
    if (v.role === 1) {
      v.gy = P.yaw + Math.PI - v.ry; v.gp = EP.clamp(P.pitch, -0.35, 0.6);
      v.fireT -= dt;
      if (!keys.mouse0) v.fireT = Math.max(v.fireT, 0);
      if (keys.mouse0 && P.locked && v.fireT <= 0) {
        // rounds this frame (a slow frame still fires the full rate)
        let n = 0; while (v.fireT <= 0 && n < 6) { v.fireT += MG_RATE; n++; }
        const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
        const hit = EP.monsters.rayHit(cam.position.x, cam.position.y, cam.position.z, dir.x, dir.y, dir.z, 120);
        if (hit) EP.bus.emit('hitMonster', +hit.id, MG_DMG * n, null);
        EP.audio.rifleShot(P.x + dir.x * 2, P.z + dir.z * 2); P.recoil = Math.min(0.06, (P.recoil || 0) + 0.02); V.flashT = 0.05;
      }
    }
  };
  // a lone driver gets a guard on the gun: he shoots whatever is close
  V.aiGunner = (dt) => {
    const P = EP.player, v = P.veh, S = V.S(); if (!v || v.role !== 0 || !S || !S.veh) return; const j = S.veh.j[v.i]; if (!j || !j.aiHelp) return;
    v.aiT = (v.aiT || 0) - dt; if (v.aiT > 0) return; v.aiT = 0.12;
    let best = null, bd = 30; (S.monsters || []).forEach((m) => { if (m.st === 2) return; const d = EP.dist2(m.x, m.z, v.x, v.z); if (d < bd) { bd = d; best = m; } });
    if (best) { EP.bus.emit('hitMonster', best.id, MG_DMG, null); EP.audio.rifleShot(v.x, v.z); v.aiGy = Math.atan2(best.x - v.x, best.z - v.z) - v.ry; }
  };
  // dust and wreckage thrown up by the slam
  const parts = [];
  function burst(x, z) {
    if (!R) return; const sc = EP.world.scene, y0 = EP.world.heightAt(x, z, 0);
    for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.4 + Math.random() * 0.5, 7, 5), new THREE.MeshBasicMaterial({ color: 0x4a443c, transparent: true, opacity: 0.3, depthWrite: false })); const a = Math.random() * 6.28; m.position.set(x + Math.cos(a) * 0.8, y0 + 0.5, z + Math.sin(a) * 0.8); sc.add(m); parts.push({ m, vx: Math.cos(a) * (2 + Math.random() * 3), vy: 0.6 + Math.random() * 1.2, vz: Math.sin(a) * (2 + Math.random() * 3), t: 0, life: 1.8 + Math.random(), dust: 1 }); }
    const mats = [new THREE.MeshStandardMaterial({ color: 0x4a5a3a }), new THREE.MeshStandardMaterial({ color: 0x1a1c18 }), new THREE.MeshStandardMaterial({ color: 0x9ab0b8, transparent: true, opacity: 0.6 })];
    for (let k = 0; k < 22; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.08 + Math.random() * 0.35, 0.04 + Math.random() * 0.1, 0.08 + Math.random() * 0.3), mats[k % 3]); const a = Math.random() * 6.28; m.position.set(x, y0 + 1.0, z); sc.add(m); parts.push({ m, vx: Math.cos(a) * (3 + Math.random() * 6), vy: 4 + Math.random() * 6, vz: Math.sin(a) * (3 + Math.random() * 6), t: 0, life: 6, spin: Math.random() * 12 }); }
  }
  // the jeep going up: a ball of fire that swells and dies, black smoke climbing off it
  function fireball(x, z) {
    if (!R) return; const sc = EP.world.scene, y0 = EP.world.heightAt(x, z, 0);
    const f = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffa030, transparent: true, opacity: 0.95, depthWrite: false })); f.position.set(x, y0 + 1.2, z); f.scale.setScalar(0.3); sc.add(f); parts.push({ m: f, t: 0, life: 0.7, fb: 1 });
    for (let k = 0; k < 8; k++) { const sm = new THREE.Mesh(new THREE.SphereGeometry(0.7 + Math.random() * 0.6, 8, 6), new THREE.MeshBasicMaterial({ color: 0x1a1814, transparent: true, opacity: 0.6, depthWrite: false })); sm.position.set(x + (Math.random() - 0.5) * 1.5, y0 + 1.5, z + (Math.random() - 0.5) * 1.5); sc.add(sm); parts.push({ m: sm, vx: (Math.random() - 0.5) * 0.8, vy: 1.4 + Math.random() * 1.2, vz: (Math.random() - 0.5) * 0.8, t: 0, life: 4 + Math.random() * 2, dust: 1 }); }
    if (EP.dist2(EP.player.x, EP.player.z, x, z) < 40) EP.player.shake = Math.max(EP.player.shake || 0, 0.7);
  }
  // the driver and the gunner, thrown clear and dead beside the wreck
  function deadCrew(x, z) {
    if (!R || !EP.human) return;
    if (!R.dead.length) [[-1.9, 1.0, 0.4], [2.1, -0.6, 2.6]].forEach(() => { const h = EP.human.build({ coat: 0x4a5a3a, pants: 0x3a4030, trim: 0x4a5a3a, buttons: 0x8a8a6a, hat: 'ushanka', stubble: true, skin: 0xb89a88, hair: 0x2a2018, name: '' }); h.rotation.order = 'YXZ'; EP.world.scene.add(h); R.dead.push(h); });
    [[-1.9, 1.0, 0.4], [2.1, -0.6, 2.6]].forEach(([dx, dz, ry], i) => { const h = R.dead[i]; h.visible = true; h.position.set(x + dx, 0.16, z + dz); h.rotation.set(-Math.PI / 2, ry, 0); });
  }
  function tickParts(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i]; q.t += dt; const m = q.m, gy = EP.world.heightAt(m.position.x, m.position.z, 0);
      if (q.fb) { const k = q.t / q.life; m.scale.setScalar(0.3 + k * 4.2); m.material.opacity = 0.95 * (1 - k); m.material.color.setHex(k < 0.4 ? 0xffb040 : 0xa04010); }
      else if (q.dust) { m.position.x += q.vx * dt; m.position.y += q.vy * dt; m.position.z += q.vz * dt; q.vx *= 0.96; q.vz *= 0.96; m.scale.setScalar(1 + q.t * 2.2); m.material.opacity = 0.3 * (1 - q.t / q.life); }
      else if (m.position.y > gy + 0.05) { q.vy -= 18 * dt; m.position.x += q.vx * dt; m.position.y += q.vy * dt; m.position.z += q.vz * dt; m.rotation.x += q.spin * dt; m.rotation.z += q.spin * 0.7 * dt; if (m.position.y < gy + 0.05) { m.position.y = gy + 0.05; q.vy = 0; } }
      if (q.t > q.life) { m.parent && m.parent.remove(m); m.geometry.dispose(); parts.splice(i, 1); }
    }
  }
  const tmp = new THREE.Vector3();
  V._R = () => R;
  V.update = (S, dt) => {
    if (!R || !S || !S.veh) return;
    const vs = S.veh, P = EP.player, me = P.veh;
    V.aiGunner(dt);
    /* in third person you can see yourself at the wheel */
    if (!R.selfDr) { R.selfDr = EP.human.build({ coat: 0x4e5048, pants: 0x3a4030, trim: 0xa8221a, buttons: 0x8a8a6a, hat: 'ushanka', stubble: true, skin: 0xd8a888, hair: 0x2a2018, name: '' }); R.selfDr.scale.setScalar(0.95); R.selfDr.visible = false; }
    { const show = me && me.role === 0 && V.thirdP && R.jeeps[me.i]; if (show) { const bd = R.jeeps[me.i].m.userData.body; if (R.selfDr.parent !== bd) { bd.add(R.selfDr); seatPose(R.selfDr); } R.selfDr.position.set(-0.45, 0.2, -0.05); } R.selfDr.visible = !!show; }
    // gate
    R.gate.a = EP.damp(R.gate.a, vs.g ? 1 : 0, 1.2, dt); R.gate.g.position.z = R.gate.z + R.gate.a * (GATE.z1 - GATE.z0 + 0.4); R.gate.col.on = R.gate.a < 0.7;
    R.gate.lamp.material.emissiveIntensity = Math.abs(R.gate.a - (vs.g ? 1 : 0)) > 0.02 ? (Math.sin(performance.now() / 90) > 0 ? 2 : 0.2) : 0;
    vs.j.forEach((j, i) => {
      const r = R.jeeps[i], m = r.m, mine = me && me.i === i;
      const x = mine ? me.x : j.x, z = mine ? me.z : j.z, ry = mine ? me.ry : j.ry;
      if (mine) { m.position.set(x, 0, z); m.rotation.y = ry; } else { m.position.x = EP.damp(m.position.x, x, 10, dt); m.position.z = EP.damp(m.position.z, z, 10, dt); m.rotation.y = EP.angLerp(m.rotation.y, ry, Math.min(1, dt * 10)); }
      m.position.y = EP.world.heightAt(m.position.x, m.position.z, 0);
      { const ca = Math.abs(Math.cos(m.rotation.y)), sa = Math.abs(Math.sin(m.rotation.y)), hx = 1.1 * ca + 2.4 * sa, hz = 1.1 * sa + 2.4 * ca; r.col.minX = m.position.x - hx; r.col.maxX = m.position.x + hx; r.col.minZ = m.position.z - hz; r.col.maxZ = m.position.z + hz; } r.col.ref = 'jeepcol' + i; r.col.on = !mine;
      const u = m.userData; const gy = mine && me.role === 1 ? me.gy : mine && me.aiGy != null ? me.aiGy : j.gy; u.tur.rotation.y = EP.angLerp(u.tur.rotation.y, gy, Math.min(1, dt * 12)); u.pitchG.rotation.x = -(mine && me.role === 1 ? me.gp : j.gp || 0);
      u.flash.material.opacity = mine && V.flashT > 0 ? 1 : 0; u.fire.visible = j.hp <= 0; if (j.hp <= 0) { u.body.rotation.z = 0.08; u.fire.children.forEach((f, k) => { f.scale.y = 0.8 + Math.sin(performance.now() / 80 + k) * 0.3; }); }
      if (u.wheel) u.wheel.rotation.z = mine && me.role === 0 ? -me.steer * 1.4 : 0;
      u.body.position.y = mine && me.role === 0 ? Math.sin(performance.now() / 60) * 0.01 * Math.min(1, Math.abs(me.spd)) : 0;
    });
    // the mail truck's run: in from the far end of the lane, stop at the gate, back out
    if (R.truck && R.truck.t >= 0) {
      const tr = R.truck; tr.t += dt; const k = tr.t, g = tr.g; g.visible = true;
      const x = k < 9 ? 74 - 41 * EP.smooth(k / 9) : k < 15 ? 33 : k < 24 ? 33 + 41 * EP.smooth((k - 15) / 9) : 74;
      g.position.set(x, 0, 8); if (k > 24) { g.visible = false; tr.t = -1; }
    }
    V.flashT = (V.flashT || 0) - dt;
    tickParts(dt);
    // the lead jeep
    const ai = vs.ai, A = R.ai;
    A.visible = !!ai; if (!ai) R.dead.forEach((h) => { h.visible = false; });
    if (ai) {
      A.position.x = EP.damp(A.position.x, ai.x, 8, dt); A.position.z = EP.damp(A.position.z, ai.z, 8, dt); A.rotation.y = EP.angLerp(A.rotation.y, ai.ry, Math.min(1, dt * 8)); A.position.y = EP.world.heightAt(A.position.x, A.position.z, 0);
      const u = A.userData;
      if (ai.dead) { u.wreck = Math.min(1, u.wreck + dt * 2.5); u.body.scale.y = 1 - u.wreck * 0.45; u.body.rotation.z = u.wreck * 0.5; u.body.position.y = -u.wreck * 0.2; u.fire.visible = true; R.aiGuards.forEach((h) => { h.visible = false; }); u.fire.children.forEach((f, k) => { f.scale.y = 0.8 + Math.sin(performance.now() / 70 + k) * 0.35; }); }
      else {
        u.wreck = 0; u.body.scale.y = 1; u.body.rotation.z = 0; u.fire.visible = false; R.aiGuards.forEach((h) => { h.visible = true; }); R.dead.forEach((h) => { h.visible = false; });
        u.tur.rotation.y = EP.angLerp(u.tur.rotation.y, ai.gy || 0, Math.min(1, dt * 10));
        // the .50 hammering: a flash at the muzzle, a heavy report, a tracer out along the barrel
        R.fT = (R.fT || 0) - dt; u.flash.material.opacity = Math.max(0, u.flash.material.opacity - dt * 20);
        if (ai.f && R.fT <= 0) {
          R.fT = 0.15; u.flash.material.opacity = 1; u.flash.scale.setScalar(1.6);
          const mz = new THREE.Vector3(0, 0.02, 1.6); u.pitchG.localToWorld(mz); const dir = new THREE.Vector3(0, 0, 1).applyQuaternion(u.pitchG.getWorldQuaternion(new THREE.Quaternion()));
          EP.audio.rifleShot(mz.x, mz.z); if (EP.dist2(EP.player.x, EP.player.z, mz.x, mz.z) < 14) EP.player.shake = Math.max(EP.player.shake || 0, 0.08);
          const tr = R.tracers.find((q) => q.t <= 0) || R.tracers[0]; const pos = tr.ln.geometry.attributes.position; pos.setXYZ(0, mz.x, mz.y, mz.z); pos.setXYZ(1, mz.x + dir.x * 45, mz.y + dir.y * 45 + (Math.random() - 0.5) * 0.6, mz.z + dir.z * 45); pos.needsUpdate = true; tr.t = 0.07;
        }
      }
      R.tracers.forEach((q) => { q.t -= dt; q.ln.material.opacity = q.t > 0 ? 0.9 : 0; });
    }
  };
  V.fx = (type, x, z) => {
    if (type.indexOf('jeepnew:') === 0) { EP.audio.buy(); EP.fx.toast('A new jeep is in bay ' + (+type.slice(8) + 1) + '. −' + JEEP_COST + ' coins.', 'good', 3200); return true; }
    if (type === 'jeepfull') { EP.fx.toast('All five jeeps are on hand.', 'warn', 2200); return true; }
    if (type === 'jeepcash') { EP.fx.toast('Not enough coins for a new jeep (' + JEEP_COST + ').', 'warn', 2200); return true; }
    const A = EP.audio;
    if (type === 'mail' && R && R.truck) { R.truck.t = 0; A.engine && A.engine(60, 8); return false; }
    if (type === 'mpgateopen' || type === 'mpgateshut') { A.conveyor(x, z, 2.2); return true; }
    if (type === 'jeepdead') { A.thud(x, z, 1); A.glass && A.glass(x, z); EP.fx.toast('A jeep is wrecked!', 'bad', 2500); return true; }
    if (type === 'expcall') { A.radioBell && A.radioBell(); EP.fx.radio('Lieutenant Sokolov: Post 9, the patrol saw something far bigger than the usual out past the mud road. Take a jeep from the motor pool, open the vehicle gate and follow the lead jeep. Two of our guards are in it. Do not try to kill the thing. Find it, then come back.'); EP.fx.toast('Expedition: go to the motor pool (outside the east gate), take a jeep (E drives, F takes the gun) and open the vehicle gate.', 'warn', 7000); return true; }
    if (type === 'expgo') { A.engine && A.engine(true); EP.fx.toast('The lead jeep pulls out ahead of you. Keep up with it.', '', 3500); return true; }
    if (type === 'expwave') { A.growl(x, z, 1, 1.0, 1.5); EP.fx.toast('Movement in the trees!', 'bad', 2000); return true; }
    if (type === 'expstop') { EP.fx.radio('Lead jeep: Stopping. Something in the trees. Something big. Contact left!'); return true; }
    if (type === 'expmega') { A.sting(); (A.shout ? A.shout(x, z, 1.8, 75, 1.5) : A.growl(x, z, 18, 1.6, 3)); return true; }
    if (type === 'expwind') { EP.monsters.script(x, 'slam'); const v = R && R.ai; A.growl(v ? v.position.x : 0, v ? v.position.z : 0, 18, 1.7, 3.2); EP.fx.subtitle('It rises up over the lead jeep and locks its fists together over its head…', 2.5); return true; }
    if (/^expcrew\d$/.test(type)) { const n = +type.slice(7); EP.fx.toast(n === 2 ? 'Two of your hired guards crew the lead jeep: one at the wheel, one on the .50 cal.' : n === 1 ? 'One of your hired guards rides in the lead jeep, with a Command soldier.' : 'No hired guards to spare: two Command soldiers crew the lead jeep.', '', 5000); return true; }
    if (/^expcrewdead\d$/.test(type)) { const n = +type.slice(11); setTimeout(() => EP.fx.toast(n === 2 ? 'Both of your guards in the lead jeep are dead. They will not be coming back to the base.' : 'Your guard in the lead jeep is dead. He will not be coming back to the base.', 'bad', 6000), 2200); return true; }
    if (type === 'expsmash') { burst(x, z); fireball(x, z); A.explosion(x, z); setTimeout(() => A.explosion(x, z), 380); deadCrew(x, z);  A.clang && A.clang(x, z); A.thud(x, z, 1); setTimeout(() => { A.thud(x, z, 1); A.glass && A.glass(x, z); }, 160); EP.fx.subtitle('Its fist comes down on the lead jeep. The jeep folds in half.', 4); EP.player.shake = 0.6; return true; }
    if (type === 'expfight') { EP.fx.toast('It is coming for you. Pour fire into it: it has to take 1200 damage before it gives up.', 'bad', 5000); return true; }
    if (type === 'expretreat') { A.growl(x, z, 16, 1.6, 3); EP.fx.toast('It shrugs off one last burst and crashes back into the woods. Drive back to the base.', 'warn', 5000); return true; }
    if (type === 'exphome') { EP.fx.toast('Back in the motor pool. Report what you saw at the radio by the booth door (or the post here).', '', 5000); return true; }
    if (type === 'expdone') { A.chime(); EP.fx.radio('Lieutenant Sokolov: A mega mutant. Out there, in our forest. And it took the lead jeep like a toy. Good work, Post 9. +60 coins.'); return true; }
    return false;
  };
  V.expText = (S) => {
    const vs = S && S.veh; if (!vs || !vs.ex) return null;
    return ['', 'Expedition: take a jeep at the motor pool (outside the east gate), open the vehicle gate', 'Follow the lead jeep down the mud road', 'The lead jeep has stopped: something is in the trees', 'Fight the mega mutant: ' + Math.min(EXP_DMG, Math.round(vs.ed)) + '/' + EXP_DMG + ' damage', 'Drive back to the motor pool', 'Report to the lieutenant at the motor pool post', 'Expedition done'][vs.ex];
  };
  /* shared with day 10 */
  V.jeepModel = jeepModel; V.seatPose = seatPose; V.burst = burst; V.fireball = fireball; V.GATE = GATE; V.JHP = JHP;
  EP.veh = V;
})(window.EP);
