/* Rigged human figures: other players, hired guards, the shopkeeper and the lieutenant.
   Each figure has hips, thighs, shins, boots, a torso, upper arms, forearms, hands, a neck and a
   face, with gear (gas mask, body armour, helmets, caps) and a weapon that can be swapped. Every
   bone's meshes are merged per material so a figure costs about twenty draw calls.
   Animations: idle breathing, walking (knees and elbows bend), aiming, pulling a lever, and a death
   fall where the knees buckle and the body topples. */
(function (EP) {
  'use strict';
  const mats = {};
  // colours are given as you would see them on screen, so convert them to the renderer's linear space
  function M(hex, o) { const k = hex + ':' + JSON.stringify(o || {}); if (!mats[k]) { const m = new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.85 }, o || {})); m.color = new THREE.Color(hex).convertSRGBToLinear(); if (o && o.emissive) m.emissive = new THREE.Color(o.emissive).convertSRGBToLinear(); mats[k] = m; } return mats[k]; }
  const geoCache = {};
  function G(kind, a, b, c, d) { const k = kind + a + ',' + b + ',' + c + ',' + d; if (!geoCache[k]) geoCache[k] = kind === 'box' ? new THREE.BoxGeometry(a, b, c) : kind === 'cyl' ? new THREE.CylinderGeometry(a, b, c, d || 10) : kind === 'sph' ? new THREE.SphereGeometry(a, b || 12, c || 9) : kind === 'cone' ? new THREE.ConeGeometry(a, b, c || 8) : new THREE.TorusGeometry(a, b, c || 6, d || 14); return geoCache[k]; }
  function add(p, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) { const m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); m.rotation.set(rx || 0, ry || 0, rz || 0); if (sx) m.scale.set(sx, sy, sz); p.add(m); return m; }
  const box = (p, w, h, d, mat, x, y, z, rx, ry, rz) => add(p, G('box', w, h, d), mat, x, y, z, rx, ry, rz);
  const cyl = (p, r1, r2, h, mat, x, y, z, rx, ry, rz, seg) => add(p, G('cyl', r1, r2, h, seg || 16), mat, x, y, z, rx, ry, rz);
  const sph = (p, r, mat, x, y, z, sx, sy, sz) => add(p, G('sph', r, 12, 9), mat, x, y, z, 0, 0, 0, sx, sy, sz);

  // merge the direct mesh children of a group into one mesh per material
  function merge(group) {
    const byMat = new Map(), keep = [];
    for (const ch of group.children.slice()) {
      if (!ch.isMesh || ch.userData.keep) { keep.push(ch); continue; }
      ch.updateMatrix();
      const g = ch.geometry.index ? ch.geometry.toNonIndexed() : ch.geometry.clone();
      g.applyMatrix4(ch.matrix);
      if (!byMat.has(ch.material)) byMat.set(ch.material, []);
      byMat.get(ch.material).push(g);
      group.remove(ch);
    }
    for (const [mat, list] of byMat) {
      let n = 0; list.forEach((g) => { n += g.attributes.position.count; });
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
      let o = 0;
      list.forEach((g) => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); });
      const out = new THREE.BufferGeometry();
      out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      out.computeBoundingSphere();
      group.add(new THREE.Mesh(out, mat));
    }
  }

  // ---------- face ----------
  // smooth spheres for the face, so it reads as a person and not as balls
  const sphH = (p, r, mat, x, y, z, sx, sy, sz) => add(p, G('sph', r, 24, 18), mat, x, y, z, 0, 0, 0, sx, sy, sz);
  function face(head, o, skin) {
    const white = M(0xe9e2d6, { roughness: 0.25 }), iris = M(o.eye || 0x4a5a48, { roughness: 0.15 }), pupil = M(0x050505, { roughness: 0.1 });
    const brow = M(o.hair || 0x3a2a1a, { roughness: 0.95 }), lipU = M(0x9a5a4c, { roughness: 0.5 }), lipL = M(0xa8665a, { roughness: 0.45 });
    const skinD = M(new THREE.Color(o.skin || 0xd8a888).multiplyScalar(0.82).getHex(), { roughness: 0.7 }), lid = skin, sock = M(new THREE.Color(o.skin || 0xd8a888).multiplyScalar(0.6).getHex(), { roughness: 0.8 });
    sphH(head, 0.118, skin, 0, 0.1, -0.005, 0.9, 1.08, 1.02);              // cranium
    sphH(head, 0.09, skin, 0, 0.035, 0.028, 0.92, 0.82, 0.96);             // lower face
    sphH(head, 0.062, skin, 0, -0.005, 0.05, 0.86, 0.62, 0.9);              // jaw line and chin
    sphH(head, 0.026, skin, 0, -0.02, 0.098, 1.15, 0.75, 0.8);              // chin point
    sphH(head, 0.07, skin, 0, 0.14, 0.062, 1.25, 0.32, 0.6);                // brow ridge
    [-1, 1].forEach((s) => {
      // ears: rim, bowl and lobe
      sphH(head, 0.026, skin, s * 0.108, 0.095, -0.008, 0.38, 1.0, 0.72); sphH(head, 0.016, skinD, s * 0.112, 0.095, -0.004, 0.25, 0.8, 0.5); sphH(head, 0.011, skin, s * 0.108, 0.07, -0.002, 0.45, 0.8, 0.7);
      // eyes set in sockets, with lids over the top of the eyeball
      sphH(head, 0.024, sock, s * 0.041, 0.113, 0.086, 1.25, 0.85, 0.6);
      sphH(head, 0.0175, white, s * 0.041, 0.113, 0.094);
      sphH(head, 0.0088, iris, s * 0.041, 0.113, 0.108, 1, 1, 0.45);
      sphH(head, 0.0042, pupil, s * 0.041, 0.113, 0.1115, 1, 1, 0.4);
      add(head, new THREE.SphereGeometry(0.0188, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), lid, s * 0.041, 0.1135, 0.0945, -0.25, 0, 0);   // upper lid
      add(head, new THREE.SphereGeometry(0.0182, 16, 8, 0, Math.PI * 2, Math.PI * 0.68, Math.PI * 0.32), lid, s * 0.041, 0.113, 0.094, 0.2, 0, 0); // lower lid
      box(head, 0.044, 0.008, 0.012, brow, s * 0.045, 0.141, 0.106, 0.1, s * -0.15, s * -0.1);  // brows
      sphH(head, 0.026, skin, s * 0.058, 0.074, 0.08, 1.05, 0.72, 0.62);      // cheekbones
      sphH(head, 0.018, skinD, s * 0.026, 0.053, 0.106, 0.6, 1.0, 0.5);       // smile lines beside the mouth
      sphH(head, 0.0062, sock, s * 0.0085, 0.064, 0.123, 1.3, 0.7, 0.9);       // nostrils
      sphH(head, 0.0095, skin, s * 0.011, 0.068, 0.118, 1.1, 0.85, 1);         // nose wings
    });
    // the nose: a bridge down from the brow to a rounded tip
    add(head, G('box', 0.016, 0.05, 0.022), skin, 0, 0.096, 0.112, -0.32, 0, 0);
    sphH(head, 0.0125, skin, 0, 0.072, 0.124, 1.15, 0.95, 1);
    box(head, 0.008, 0.012, 0.006, skinD, 0, 0.052, 0.117);                   // philtrum
    // lips: a thinner upper, a fuller lower
    sphH(head, 0.022, lipU, 0, 0.041, 0.108, 1.15, 0.28, 0.45);
    sphH(head, 0.021, lipL, 0, 0.031, 0.106, 1.05, 0.34, 0.48);
    box(head, 0.036, 0.0025, 0.006, sock, 0, 0.036, 0.115);                   // the line of the mouth
    if (o.mustache) box(head, 0.06, 0.014, 0.014, brow, 0, 0.05, 0.116);
    if (o.stubble) sphH(head, 0.091, M(0x2a2620, { transparent: true, opacity: 0.3, roughness: 1 }), 0, 0.025, 0.034, 0.96, 0.74, 0.97);
    if (o.hairCut !== false && !o.mask) { // short military haircut visible below the hat
      sphH(head, 0.121, brow, 0, 0.118, -0.016, 0.92, 0.98, 1.0);
    }
  }
  // GP-5 style rubber hood with round glass eyepieces and a filter canister
  function gasMask(head) {
    const rub = M(0x3d4436, { roughness: 0.55 }), rim = M(0x8a7a4a, { metalness: 0.7, roughness: 0.35 }), glass = M(0x1a2622, { roughness: 0.05, metalness: 0.6 }), can = M(0x4a5236, { metalness: 0.4, roughness: 0.5 });
    sph(head, 0.128, rub, 0, 0.1, 0.0, 0.95, 1.1, 1.04);
    sph(head, 0.095, rub, 0, 0.03, 0.035, 0.98, 0.8, 1.0);
    [-1, 1].forEach((s) => {
      cyl(head, 0.031, 0.031, 0.022, rim, s * 0.045, 0.118, 0.112, Math.PI / 2, 0, 0, 14);
      cyl(head, 0.025, 0.025, 0.024, glass, s * 0.045, 0.118, 0.116, Math.PI / 2, 0, 0, 14);
      box(head, 0.012, 0.03, 0.2, rub, s * 0.11, 0.16, -0.02, 0, 0, 0);       // head straps
    });
    cyl(head, 0.03, 0.036, 0.06, rub, 0, 0.03, 0.13, Math.PI / 2 - 0.5, 0, 0);    // snout
    cyl(head, 0.045, 0.045, 0.1, can, 0, -0.01, 0.17, Math.PI / 2 - 0.6, 0, 0, 14); // filter
    for (let k = 0; k < 3; k++) cyl(head, 0.047, 0.047, 0.008, rim, 0, -0.01 + 0.02 * Math.cos(0.97) * (k - 1), 0.17 + 0.03 * (k - 1), Math.PI / 2 - 0.6, 0, 0, 14);
  }
  /* the players' mask, from Julian's picture: a cloth hood pulled over the head, a scarf of grey fur round the neck,
     a dark rubber face with two big round steel-rimmed eyepieces (a cross brace over one), a small valve between them,
     a round grilled filter over the mouth, a filter canister on each cheek and a ribbed hose running back over the
     shoulder */
  function hoodMask(head) {
    const rub = M(0x46484a, { roughness: 0.5 }), rubD = M(0x252628, { roughness: 0.55 }), steel = M(0x8a8c8e, { metalness: 0.85, roughness: 0.32 }), steelD = M(0x4a4c4e, { metalness: 0.8, roughness: 0.4 });
    const glass = M(0x0c1013, { roughness: 0.04, metalness: 0.6 }), cloth = M(0x55565a, { roughness: 1, side: THREE.DoubleSide }), clothD = M(0x3c3d40, { roughness: 1 }), fur = M(0x77746f, { roughness: 1 });
    // hood: over the top and sides, open at the front, a fold of cloth round the face
    add(head, new THREE.SphereGeometry(0.152, 28, 18, Math.PI * 0.66, Math.PI * 1.68, 0, Math.PI * 0.8), cloth, 0, 0.105, -0.02, 0, 0, 0, 1.04, 1.12, 1.08);
    add(head, new THREE.SphereGeometry(0.16, 20, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.3), cloth, 0, 0.06, -0.04, 0, 0, 0, 1.15, 1.0, 1.1);   // where the hood falls onto the shoulders
    add(head, new THREE.TorusGeometry(0.118, 0.02, 8, 24, Math.PI * 1.35), clothD, 0, 0.095, 0.08, 0, 0, Math.PI * 1.32, 0.95, 1.18, 1);
    // the rubber face
    sphH(head, 0.122, rub, 0, 0.085, 0.022, 0.9, 1.0, 1.0);
    sphH(head, 0.085, rub, 0, 0.03, 0.058, 0.95, 0.85, 1.0);
    [-1, 1].forEach((s) => {
      const ex = s * 0.05, ey = 0.12, ez = 0.122, ry = s * 0.22;
      add(head, G('cyl', 0.043, 0.046, 0.026, 24), rubD, ex, ey, ez - 0.004, Math.PI / 2, 0, ry);            // eyepiece housing
      add(head, new THREE.TorusGeometry(0.04, 0.007, 8, 24), steel, ex + Math.sin(ry) * 0.012, ey, ez + 0.01, 0, ry, 0); // steel rim
      add(head, G('cyl', 0.035, 0.035, 0.006, 24), glass, ex + Math.sin(ry) * 0.01, ey, ez + 0.008, Math.PI / 2, 0, ry); // glass
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; sph(head, 0.0035, steelD, ex + Math.cos(a) * 0.04 * Math.cos(ry) + Math.sin(ry) * 0.014, ey + Math.sin(a) * 0.04, ez + 0.013 - Math.cos(a) * 0.04 * Math.sin(ry)); } // rim screws
      // a filter canister on each cheek, angled out and forward
      const fx = s * 0.09, fy = 0.015, fz = 0.1, fr = s * 0.95;
      add(head, G('cyl', 0.022, 0.03, 0.03, 16), rub, fx - s * 0.012, fy, fz - 0.008, Math.PI / 2, 0, -fr * 0.0 + 0, 1, 1, 1).rotation.set(Math.PI / 2, 0, -fr);
      const c = add(head, G('cyl', 0.042, 0.042, 0.055, 24), steelD, fx, fy, fz); c.rotation.set(Math.PI / 2, 0, -fr);
      const cr = add(head, new THREE.TorusGeometry(0.042, 0.005, 6, 24), steel, fx + Math.sin(fr) * 0.028, fy, fz + Math.cos(fr) * 0.028); cr.rotation.set(0, fr, 0);
      const cf = add(head, G('cyl', 0.036, 0.036, 0.004, 24), rubD, fx + Math.sin(fr) * 0.029, fy, fz + Math.cos(fr) * 0.029); cf.rotation.set(Math.PI / 2, 0, -fr);
      const tri = add(head, G('cone', 0.016, 0.003, 3), steelD, fx + Math.sin(fr) * 0.032, fy, fz + Math.cos(fr) * 0.032); tri.rotation.set(Math.PI / 2, 0, -fr);
      box(head, 0.012, 0.028, 0.2, rubD, s * 0.112, 0.15, -0.03, 0, 0, s * 0.1);                               // straps
    });
    // the cross brace over the left eyepiece
    [1, -1].forEach((d) => box(head, 0.07, 0.006, 0.006, steelD, -0.05 - 0.004, 0.12, 0.137, 0, -0.22, d * 0.785));
    // the valve between the eyes
    add(head, G('cyl', 0.016, 0.018, 0.02, 16), steelD, 0, 0.148, 0.135, Math.PI / 2 - 0.3, 0, 0); add(head, new THREE.TorusGeometry(0.016, 0.004, 6, 16), steel, 0, 0.15, 0.145, -0.3, 0, 0);
    // the mouth filter: a short drum with a grille and a steel ring, and a pleated neck under it
    add(head, G('cyl', 0.036, 0.04, 0.03, 20), rub, 0, 0.035, 0.132, Math.PI / 2 - 0.25, 0, 0);
    add(head, G('cyl', 0.042, 0.042, 0.03, 24), steelD, 0, 0.03, 0.155, Math.PI / 2 - 0.25, 0, 0);
    add(head, new THREE.TorusGeometry(0.042, 0.006, 6, 24), steel, 0, 0.034, 0.17, -0.25, 0, 0);
    add(head, G('cyl', 0.035, 0.035, 0.003, 24), M(0x0a0a0a, { roughness: 0.8 }), 0, 0.034, 0.171, Math.PI / 2 - 0.25, 0, 0);
    for (let k = -3; k <= 3; k++) { box(head, 0.064, 0.002, 0.003, steelD, 0, 0.034 + k * 0.0085 * Math.cos(0.25), 0.173 + k * 0.0085 * Math.sin(0.25) * -1, -0.25, 0, 0); box(head, 0.002, 0.064, 0.003, steelD, k * 0.0085, 0.034, 0.173, -0.25, 0, 0); }
    for (let k = 0; k < 4; k++) add(head, G('cyl', 0.03 - k * 0.002, 0.032 - k * 0.002, 0.012, 16), k % 2 ? rubD : rub, 0, -0.005 - k * 0.012, 0.118 - k * 0.006, Math.PI / 2 - 0.9, 0, 0);
    // the fur scarf round the neck
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; sph(head, 0.04, fur, Math.cos(a) * 0.1, -0.075 + Math.sin(k * 2.3) * 0.008, Math.sin(a) * 0.085 + 0.01, 1, 0.8, 1); }
    // the hose: from the right canister, back over the shoulder
    const pts = [new THREE.Vector3(0.115, 0.01, 0.085), new THREE.Vector3(0.17, -0.02, 0.0), new THREE.Vector3(0.2, -0.12, -0.12), new THREE.Vector3(0.16, -0.3, -0.2), new THREE.Vector3(0.1, -0.45, -0.19)];
    const hose = add(head, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.016, 8, false), rubD); void hose;
    for (let k = 1; k < 22; k++) { const cv = new THREE.CatmullRomCurve3(pts), p = cv.getPoint(k / 22), t = cv.getTangent(k / 22); const r = add(head, G('cyl', 0.019, 0.019, 0.006, 8), rub, p.x, p.y, p.z); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t); }
  }
  /* the guards' mask, from Julian's picture: a pale grey GP-5 rubber hood with two round glass eyes in steel rims and
     a corrugated hose from the snout down the chest to the bag on the hip */
  function gp5Mask(head) {
    const rub = M(0xa29e92, { roughness: 0.6 }), rubD = M(0x7c786e, { roughness: 0.65 }), rim = M(0x9a9c9e, { metalness: 0.8, roughness: 0.3 }), glass = M(0x8a9a9c, { roughness: 0.03, metalness: 0.3, transparent: true, opacity: 0.55 }), dark = M(0x15181a, { roughness: 0.1 });
    sphH(head, 0.127, rub, 0, 0.1, -0.002, 0.94, 1.1, 1.04);
    sphH(head, 0.094, rub, 0, 0.03, 0.036, 0.98, 0.8, 1.0);
    [-1, 1].forEach((s) => {
      add(head, G('cyl', 0.036, 0.038, 0.024, 24), rubD, s * 0.047, 0.118, 0.106, Math.PI / 2, 0, s * 0.15);
      add(head, new THREE.TorusGeometry(0.033, 0.006, 8, 24), rim, s * 0.049, 0.118, 0.12, 0, s * 0.15, 0);
      add(head, G('cyl', 0.03, 0.03, 0.004, 24), dark, s * 0.048, 0.118, 0.114, Math.PI / 2, 0, s * 0.15);
      add(head, G('cyl', 0.03, 0.03, 0.004, 24), glass, s * 0.049, 0.118, 0.119, Math.PI / 2, 0, s * 0.15);
    });
    add(head, G('cyl', 0.028, 0.034, 0.05, 16), rub, 0, 0.03, 0.128, Math.PI / 2 - 0.55, 0, 0);
    add(head, G('cyl', 0.03, 0.03, 0.03, 16), rim, 0, 0.015, 0.152, Math.PI / 2 - 0.6, 0, 0);
    const pts = [new THREE.Vector3(0, 0.0, 0.16), new THREE.Vector3(0.0, -0.1, 0.17), new THREE.Vector3(-0.03, -0.3, 0.17), new THREE.Vector3(-0.08, -0.55, 0.16), new THREE.Vector3(-0.15, -0.75, 0.15)];
    const cv = new THREE.CatmullRomCurve3(pts); add(head, new THREE.TubeGeometry(cv, 28, 0.017, 8, false), rubD);
    for (let k = 1; k < 30; k++) { const p = cv.getPoint(k / 30), t = cv.getTangent(k / 30); const r = add(head, G('cyl', 0.02, 0.02, 0.008, 8), rub, p.x, p.y, p.z); r.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t); }
  }
  function hat(head, kind, o) {
    if (kind === 'ushanka') {
      const fur = M(o.furColor || 0x5a554c, { roughness: 1 }), top = M(o.hatColor || 0x4a4e44, { roughness: 0.95 }), star = M(0xc0201a, { emissive: 0x300000 }), gold = M(0xc9a227, { metalness: 0.8, roughness: 0.3 });
      cyl(head, 0.138, 0.142, 0.1, top, 0, 0.2, -0.005);
      cyl(head, 0.148, 0.15, 0.06, fur, 0, 0.165, -0.005);
      box(head, 0.2, 0.07, 0.04, fur, 0, 0.215, 0.13, -0.25, 0, 0);            // front flap turned up
      [-1, 1].forEach((s) => box(head, 0.035, 0.13, 0.13, fur, s * 0.14, 0.08, -0.01, 0, 0, s * -0.12)); // ear flaps
      box(head, 0.2, 0.06, 0.04, fur, 0, 0.12, -0.13);
      add(head, G('cone', 0.022, 0.012, 5), star, 0, 0.225, 0.152, Math.PI / 2 - 0.25, 0, 0);
      cyl(head, 0.012, 0.012, 0.004, gold, 0, 0.225, 0.153, Math.PI / 2 - 0.25, 0, 0, 10);
    } else if (kind === 'cap') { // officer's peaked cap: crown, red band, black visor, gold badge
      const crown = M(o.hatColor || 0x4a5240, { roughness: 0.8 }), band = M(0xa8221a), vis = M(0x111111, { roughness: 0.3 }), gold = M(0xd4af37, { metalness: 0.85, roughness: 0.25 });
      cyl(head, 0.165, 0.125, 0.07, crown, 0, 0.255, -0.005);
      cyl(head, 0.127, 0.124, 0.05, band, 0, 0.2, -0.005);
      box(head, 0.16, 0.012, 0.075, vis, 0, 0.18, 0.12, 0.28, 0, 0);
      box(head, 0.13, 0.008, 0.008, gold, 0, 0.19, 0.127);                     // chin cord
      sph(head, 0.022, gold, 0, 0.215, 0.125, 1, 1, 0.4);                       // cockade
      add(head, G('cone', 0.03, 0.015, 5), M(0xc0201a, { emissive: 0x300000 }), 0, 0.265, 0.13, Math.PI / 2 - 0.4, 0, 0);
    } else if (kind === 'ssh68') { // the Soviet steel helmet: a high dome, a short flared brim all round
      const st = M(o.hatColor || 0x58603a, { metalness: 0.3, roughness: 0.62 });
      add(head, new THREE.SphereGeometry(0.152, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), st, 0, 0.165, -0.005, 0, 0, 0, 1, 1.05, 1.08);
      add(head, G('cyl', 0.153, 0.172, 0.05, 28), st, 0, 0.145, -0.005, 0, 0, 0, 1, 1, 1.07);
      add(head, new THREE.TorusGeometry(0.171, 0.006, 6, 28), st, 0, 0.121, -0.005, Math.PI / 2, 0, 0, 1, 1.07, 1);
      [-1, 1].forEach((s) => box(head, 0.012, 0.13, 0.02, M(0x3a2a1a), s * 0.12, 0.04, 0.02, 0, 0, s * 0.15)); // chin strap
    } else if (kind === 'helmet') {
      const st = M(o.hatColor || 0x3e4a34, { metalness: 0.4, roughness: 0.6 });
      add(head, new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), st, 0, 0.13, -0.01, 0, 0, 0, 1, 0.95, 1.05);
    } else if (kind === 'flatcap') {
      const c = M(o.hatColor || 0x3a3228);
      cyl(head, 0.13, 0.128, 0.05, c, 0, 0.21, -0.01); box(head, 0.15, 0.01, 0.07, c, 0, 0.19, 0.11, 0.2, 0, 0);
    }
  }
  // ---------- weapons held in the right hand ----------
  function weaponMesh(kind) {
    const g = new THREE.Group(), metal = M(0x26282a, { metalness: 0.75, roughness: 0.4 }), wood = M(0x9a5a2a, { roughness: 0.55 });
    if (kind === 'rifle') { // AK-pattern rifle
      box(g, 0.05, 0.07, 0.42, metal, 0, 0, 0.1); cyl(g, 0.012, 0.012, 0.42, metal, 0, 0.015, 0.5, Math.PI / 2, 0, 0, 6);
      box(g, 0.046, 0.05, 0.22, wood, 0, -0.005, 0.32); box(g, 0.042, 0.09, 0.28, wood, 0, -0.03, -0.22, 0.12, 0, 0);
      box(g, 0.035, 0.16, 0.05, metal, 0, -0.1, 0.17, -0.4, 0, 0); box(g, 0.03, 0.08, 0.04, wood, 0, -0.07, -0.02, 0.3, 0, 0);
      box(g, 0.008, 0.03, 0.008, metal, 0, 0.05, 0.62);
    } else if (kind === 'shotgun') { box(g, 0.05, 0.06, 0.6, metal, 0, 0, 0.25); box(g, 0.045, 0.045, 0.3, wood, 0, -0.03, 0.3); box(g, 0.045, 0.1, 0.3, wood, 0, -0.04, -0.15, 0.15, 0, 0); }
    else if (kind === 'pistol') { box(g, 0.03, 0.045, 0.17, metal, 0, 0.03, 0.06); box(g, 0.028, 0.09, 0.04, wood, 0, -0.02, -0.0, 0.2, 0, 0); }
    else if (kind === 'baton') cyl(g, 0.015, 0.02, 0.5, metal, 0, 0, 0.22, Math.PI / 2, 0, 0, 8);
    else if (kind === 'hammer') { cyl(g, 0.014, 0.017, 0.32, wood, 0, 0, 0.12, Math.PI / 2, 0, 0, 8); box(g, 0.03, 0.04, 0.11, metal, 0, 0.0, 0.28, 0, Math.PI / 2, 0); }
    else if (kind === 'paper') box(g, 0.2, 0.004, 0.28, M(0xe6dcc3), 0, 0.02, 0.08, 0.6, 0, 0);
    else if (kind === 'folder') { box(g, 0.24, 0.032, 0.32, M(0x2c1a0b), 0, 0.02, 0.1, 0.9, 0, 0); box(g, 0.2, 0.004, 0.28, M(0xe6dcc3), 0, 0.03, 0.1, 0.9, 0, 0); }
    else if (kind === 'passport') box(g, 0.08, 0.008, 0.11, M(0x7a2a1a), 0, 0.02, 0.05, 0.9, 0, 0);
    else if (kind === 'notebook') { box(g, 0.18, 0.02, 0.24, M(0x6a4a2a), 0, 0.02, 0.08, 0.9, 0, 0); box(g, 0.15, 0.022, 0.2, M(0xf0ece0), 0, 0.03, 0.085, 0.9, 0, 0); }
    else if (kind === 'sheet') box(g, 0.15, 0.003, 0.2, M(0xf0ece0), 0, 0.02, 0.07, 0.9, 0, 0);
    else if (kind.indexOf('marker_') === 0) { const c = { g: 0x2f9a3a, y: 0xd9b42a, r: 0xb3241b }[kind.slice(-1)]; cyl(g, 0.012, 0.012, 0.13, M(0xe8e4d8), 0, 0, 0.03, 1.2, 0, 0, 8); cyl(g, 0.013, 0.013, 0.04, M(c), 0, 0.02, -0.03, 1.2, 0, 0, 8); }
    else if (kind === 'jerry') { box(g, 0.1, 0.26, 0.2, M(0x8a1a12, { roughness: 0.5, metalness: 0.3 }), 0, -0.16, 0.02); box(g, 0.03, 0.03, 0.1, M(0x2a2a2a), 0, -0.02, 0.02); }
    else if (kind === 'parcel') box(g, 0.24, 0.16, 0.18, M(0x8a6a3a), 0, -0.04, 0.1);
    else if (kind === 'corpse') { box(g, 0.3, 0.22, 0.9, M(0x2a2630, { roughness: 0.6 }), -0.08, -0.12, 0.25, 0, 0.2, 0); box(g, 0.31, 0.03, 0.06, M(0xc01818, { emissive: 0x901010 }), -0.08, -0.0, 0.25, 0, 0.2, 0); }
    else if (kind === 'polebag') { cyl(g, 0.16, 0.14, 1.9, M(0x4e5536, { roughness: 0.95 }), 0, 0.3, -0.05, 0.25, 0, 0.5, 10); }
    else if (kind === 'brkbag') { box(g, 0.4, 0.28, 0.15, M(0x4a3220, { roughness: 0.7 }), 0, -0.12, 0.1); box(g, 0.41, 0.02, 0.16, M(0x3a2818), 0, 0.02, 0.1); }
    else if (kind === 'labbox') { box(g, 0.28, 0.16, 0.2, M(0x8a9094, { metalness: 0.6, roughness: 0.35 }), 0, -0.06, 0.12); box(g, 0.29, 0.02, 0.21, M(0x3a7a4a), 0, 0.03, 0.12); }
    else if (kind === 'bag') { sph(g, 0.17, M(0x0c0c0e, { roughness: 0.25, metalness: 0.2 }), 0, -0.2, 0.02, 1, 1.3, 0.9); cyl(g, 0.02, 0.045, 0.08, M(0x0c0c0e, { roughness: 0.25 }), 0, -0.02, 0.02); }
    merge(g);
    return g;
  }

  // ---------- the figure ----------
  function build(o) {
    o = o || {};
    const root = new THREE.Group();          // world position and heading
    const pose = new THREE.Group(); root.add(pose); // death fall pivots around the feet
    const coat = M(o.coat || 0x6e7064, { roughness: 0.9 }), coatD = M(new THREE.Color(o.coat || 0x6e7064).multiplyScalar(0.75).getHex(), { roughness: 0.9 });
    const trim = M(o.trim || 0xa8221a), gold = M(o.buttons || 0xd4af37, { metalness: 0.85, roughness: 0.25 });
    const pants = M(o.pants || 0x4a4c42), boot = M(0x141210, { roughness: 0.45, metalness: 0.1 }), leather = M(0x3a2414, { roughness: 0.6 });
    const skin = M(o.skin || 0xd6a486, { roughness: 0.58 }), glove = M(o.gloves ? 0x1a1814 : (o.skin || 0xd8a888), { roughness: 0.7 });
    const hips = new THREE.Group(); hips.position.y = 0.93; pose.add(hips);
    // legs: thigh -> knee -> shin -> tall boot
    const legs = [-1, 1].map((s) => {
      const thigh = new THREE.Group(); thigh.position.set(s * 0.1, -0.02, 0); hips.add(thigh);
      cyl(thigh, 0.078, 0.064, 0.44, pants, 0, -0.22, 0);
      sph(thigh, 0.07, pants, 0, -0.16, 0.012, 1, 2.0, 1.05);                    // thigh muscle
      sph(thigh, 0.05, pants, 0, -0.43, 0.02, 1, 0.9, 1);                        // knee
      const knee = new THREE.Group(); knee.position.y = -0.44; thigh.add(knee);
      cyl(knee, 0.062, 0.05, 0.22, pants, 0, -0.1, 0);
      sph(knee, 0.055, pants, 0, -0.1, -0.012, 1, 1.6, 1);                       // calf
      cyl(knee, 0.064, 0.058, 0.28, boot, 0, -0.3, 0);
      box(knee, 0.1, 0.07, 0.25, boot, 0, -0.46, 0.045);
      merge(thigh); merge(knee);
      return { thigh, knee };
    });
    // torso
    const torso = new THREE.Group(); hips.add(torso);
    cyl(torso, 0.2, 0.19, 0.5, coat, 0, 0.33, 0, 0, 0, 0, 12).scale.z = 0.66;
    sph(torso, 0.2, coat, 0, 0.56, 0, 1.1, 0.5, 0.66);                          // shoulders
    sph(torso, 0.17, coat, 0, 0.44, 0.03, 1.1, 0.8, 0.82);                      // chest
    sph(torso, 0.17, coat, 0, 0.44, -0.02, 1.08, 0.85, 0.78);                   // back
    cyl(torso, 0.2, 0.25, 0.4, coat, 0, -0.08, 0, 0, 0, 0, 12).scale.z = 0.7;  // greatcoat skirt
    cyl(torso, 0.205, 0.205, 0.06, leather, 0, 0.11, 0, 0, 0, 0, 12).scale.z = 0.68; // belt
    box(torso, 0.07, 0.055, 0.02, gold, 0, 0.11, 0.142);                         // buckle
    box(torso, 0.02, 0.5, 0.012, coatD, 0, 0.36, 0.135);                         // front seam
    for (let k = 0; k < 4; k++) [-1, 1].forEach((s) => sph(torso, 0.013, gold, s * 0.065, 0.2 + k * 0.1, 0.13 - k * 0.002, 1, 1, 0.6)); // two rows of brass buttons
    [-1, 1].forEach((s) => {
      box(torso, 0.05, 0.035, 0.012, trim, s * 0.05, 0.62, 0.11, -0.3, 0, 0);    // red collar tabs
      box(torso, 0.13, 0.016, 0.06, o.officer ? gold : trim, s * 0.17, 0.6, 0, 0, 0, s * 0.18); // shoulder boards
      if (o.officer) box(torso, 0.13, 0.017, 0.012, trim, s * 0.17, 0.602, 0, 0, 0, s * 0.18);
      box(torso, 0.07, 0.008, 0.01, coatD, s * 0.1, 0.42, 0.133);                 // chest pockets
      box(torso, 0.08, 0.06, 0.008, coatD, s * 0.1, 0.39, 0.132);
    });
    cyl(torso, 0.07, 0.075, 0.08, coat, 0, 0.66, 0.0);                           // collar
    if (o.officer) {
      // cross strap, medal ribbons, a star
      box(torso, 0.04, 0.62, 0.01, leather, 0.0, 0.36, 0.14, 0, 0, 0.55);
      [0xc0201a, 0xd4af37, 0x2a5aa8, 0x3a8a3a].forEach((c, k) => box(torso, 0.025, 0.014, 0.008, M(c), -0.13 + k * 0.026, 0.48, 0.134));
      add(torso, G('cone', 0.022, 0.01, 5), gold, -0.1, 0.43, 0.14, Math.PI / 2, 0, 0);
    }
    if (o.kit === 'soviet') {
      const lth = M(0x4a2e1a, { roughness: 0.55 }), canvas = M(0xa49674, { roughness: 1 }), canvasD = M(0x857858, { roughness: 1 });
      box(torso, 0.035, 0.62, 0.012, lth, 0.06, 0.35, 0.142, 0, 0, -0.5);                          // shoulder strap across the chest
      box(torso, 0.03, 0.5, 0.012, lth, -0.09, 0.4, 0.14, 0, 0, 0.08);                             // second strap down the left
      box(torso, 0.03, 0.5, 0.012, lth, -0.09, 0.4, -0.14, 0, 0, 0.08);
      add(torso, G('box', 0.2, 0.18, 0.09), canvas, -0.22, 0.02, 0.07, 0, -0.35, 0.06);           // the canvas gas-mask bag on the left hip
      add(torso, G('box', 0.205, 0.07, 0.095), canvasD, -0.22, 0.09, 0.07, 0, -0.35, 0.06);
      add(torso, G('box', 0.025, 0.06, 0.01), lth, -0.19, 0.06, 0.12, 0, -0.35, 0);
      add(torso, G('box', 0.13, 0.15, 0.07), canvas, 0.21, 0.04, -0.04, 0, 0.4, 0);               // bread bag on the right
      // a canvas rucksack on the back: a main bag, a flap with two buckled straps, side pockets, a rolled blanket on top
      { const bag = M(0x6a6a48, { roughness: 1 }), bagD = M(0x55553a, { roughness: 1 }), bk = M(0x8a8478, { metalness: 0.6, roughness: 0.4 });
        add(torso, G('box', 0.3, 0.34, 0.15), bag, 0, 0.36, -0.22); sph(torso, 0.15, bag, 0, 0.3, -0.24, 1.0, 0.75, 0.55);
        add(torso, G('box', 0.31, 0.13, 0.16), bagD, 0, 0.5, -0.225, -0.1, 0, 0);
        [-0.08, 0.08].forEach((x) => { box(torso, 0.03, 0.26, 0.008, lth, x, 0.42, -0.305); box(torso, 0.035, 0.02, 0.01, bk, x, 0.4, -0.308); });
        [-1, 1].forEach((sd) => add(torso, G('box', 0.06, 0.16, 0.11), bagD, sd * 0.18, 0.3, -0.22));
        add(torso, G('cyl', 0.05, 0.05, 0.34, 12), M(0x4a4a3a, { roughness: 1 }), 0, 0.6, -0.21, 0, 0, Math.PI / 2); }
      [[0xd8d8d0, -0.11], [0xc0201a, -0.07]].forEach(([c, x]) => { box(torso, 0.024, 0.03, 0.006, M(c, { metalness: 0.4, roughness: 0.4 }), x, 0.46, 0.142); add(torso, G('cone', 0.012, 0.008, 5), M(0xd4af37, { metalness: 0.8, roughness: 0.3 }), x, 0.465, 0.146, Math.PI / 2, 0, 0); });
    }
    if (o.apron) box(torso, 0.3, 0.55, 0.02, M(0x6a5a40), 0, 0.15, 0.145);
    const neck = new THREE.Group(); neck.position.y = 0.66; torso.add(neck); cyl(neck, 0.05, 0.056, 0.1, skin, 0, 0.05, 0.01, 0, 0, 0, 16); sph(neck, 0.012, skin, 0, 0.065, 0.048, 1, 1.4, 0.7); // neck and Adam's apple
    // arms: shoulder -> elbow -> forearm -> hand
    const arms = [-1, 1].map((s) => {
      const sh = new THREE.Group(); sh.position.set(s * 0.25, 0.56, 0); torso.add(sh);
      sph(sh, 0.065, coat, 0, 0, 0);
      cyl(sh, 0.06, 0.052, 0.3, coat, 0, -0.15, 0);
      sph(sh, 0.058, coat, 0, -0.11, 0, 1, 1.9, 1);                              // upper arm
      sph(sh, 0.072, coat, s * 0.012, 0.0, 0, 1, 0.85, 1);                        // shoulder
      const el = new THREE.Group(); el.position.y = -0.3; sh.add(el);
      cyl(el, 0.052, 0.045, 0.26, coat, 0, -0.13, 0);
      cyl(el, 0.054, 0.054, 0.035, trim, 0, -0.25, 0);                           // red cuff
      cyl(el, 0.03, 0.034, 0.03, glove, 0, -0.275, 0.002);                       // wrist
      box(el, 0.068, 0.07, 0.032, glove, 0, -0.31, 0.005);                       // palm
      for (let f = 0; f < 4; f++) { const fx = (f - 1.5) * 0.016, fl = [0.04, 0.046, 0.044, 0.036][f]; cyl(el, 0.0075, 0.007, fl, glove, fx, -0.345 - fl / 2, 0.012, 0.35, 0, 0, 6); } // fingers, curled a little
      cyl(el, 0.009, 0.008, 0.045, glove, s * -0.036, -0.3, 0.025, 0.6, 0, s * 0.5, 6);        // thumb
      merge(sh); merge(el);
      const hand = new THREE.Group(); hand.position.set(0, -0.31, 0.02); el.add(hand);
      return { sh, el, hand };
    });
    // head
    const head = new THREE.Group(); head.position.y = 0.72; torso.add(head);
    const headInner = new THREE.Group(); head.add(headInner); face(headInner, o, skin);
    const maskG = new THREE.Group(); head.add(maskG); if (o.maskStyle === 'hood') hoodMask(maskG); else if (o.maskStyle === 'gp5') gp5Mask(maskG); else gasMask(maskG); merge(maskG);
    const hatG = new THREE.Group(); head.add(hatG); hat(hatG, o.hat || 'ushanka', o); merge(hatG);
    merge(headInner);
    // body armour: a black plate carrier with grey plates, grey straps and black pouches with grey buckles
    const armor = new THREE.Group(); torso.add(armor);
    const vest = M(0x1b1c1e, { roughness: 0.85 }), plate = M(0x5c5f63, { roughness: 0.55, metalness: 0.35 }), strap = M(0x6a6d70, { roughness: 0.8 });
    const pouch = M(0x121314, { roughness: 0.9 }), buckle = M(0x8a8d90, { roughness: 0.4, metalness: 0.6 });
    cyl(armor, 0.228, 0.218, 0.44, vest, 0, 0.35, 0, 0, 0, 0, 12).scale.z = 0.72;
    box(armor, 0.25, 0.27, 0.03, plate, 0, 0.42, 0.168); box(armor, 0.25, 0.29, 0.03, plate, 0, 0.4, -0.168);
    box(armor, 0.27, 0.018, 0.034, strap, 0, 0.295, 0.17); box(armor, 0.27, 0.018, 0.034, strap, 0, 0.55, 0.17);
    [-0.085, 0, 0.085].forEach((x) => { box(armor, 0.072, 0.1, 0.05, pouch, x, 0.2, 0.185); box(armor, 0.03, 0.022, 0.012, buckle, x, 0.235, 0.212); });
    [-1, 1].forEach((s) => { box(armor, 0.075, 0.03, 0.36, strap, s * 0.13, 0.6, 0, 0, 0, s * 0.12); box(armor, 0.03, 0.2, 0.26, vest, s * 0.215, 0.28, 0); });
    box(armor, 0.07, 0.09, 0.04, pouch, -0.08, 0.5, 0.195); box(armor, 0.012, 0.11, 0.012, M(0x0a0a0a), -0.065, 0.6, 0.2);
    box(armor, 0.09, 0.035, 0.008, M(0xb8b8b0), 0.07, 0.5, 0.185);
    merge(armor);
    merge(torso); merge(hips); merge(neck);
    // weapon slot in the right hand
    const weapon = new THREE.Group(); arms[1].hand.add(weapon);
    const mountT = new THREE.Group(); torso.add(mountT);
    // name tag and flashlight beam
    let tag = null;
    if (o.name) { tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: EP.tex.nameTag(o.name, o.tagColor || '#e6dfc4'), depthTest: false, transparent: true })); tag.scale.set(1.2, 0.3, 1); tag.position.y = 2.25; root.add(tag); }
    const beam = new THREE.Mesh(new THREE.ConeGeometry(0.8, 4, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide }));
    beam.rotation.x = -Math.PI / 2; beam.position.set(0, 0.1, 2.2); head.add(beam); beam.visible = false;
    root.userData = { pose, hips, torso, head, headInner, hatG, maskG, armor, legs, arms, weapon, mountT, tag, beam, phase: Math.random() * 6, fall: 0, wkind: '', reach: 0, aim: 0, o };
    setGear(root, { mask: !!o.mask, armor: !!o.armor });
    setWeapon(root, o.weapon || '');
    root.scale.setScalar(o.scale || 0.92);
    return root;
  }
  function setGear(g, gear) {
    const u = g.userData;
    u.maskG.visible = !!gear.mask; u.headInner.visible = !gear.mask || !!u.o.faceUnderMask; u.armor.visible = !!gear.armor;
    // the face disappears under the rubber hood
    if (gear.mask) u.headInner.visible = false;
    // the hood goes on over the head: the hat comes off
    if (u.o.maskStyle === 'hood' && u.hatG) u.hatG.visible = !gear.mask;
  }
  function setWeapon(g, kind) {
    const u = g.userData; if (u.wkind === kind) return; u.wkind = kind;
    while (u.weapon.children.length) u.weapon.remove(u.weapon.children[0]);
    const long = kind === 'rifle' || kind === 'shotgun';
    (long ? u.mountT : u.arms[1].hand).add(u.weapon);
    u.weapon.position.set(0, 0, 0); u.weapon.rotation.set(0, 0, 0);
    if (kind) { const w = weaponMesh(kind); u.weapon.add(w); if (kind === 'baton' || kind === 'hammer') w.rotation.x = -0.5; }
  }
  function hideHead(g, on) { const u = g.userData; u.head.visible = !on; if (u.tag) u.tag.visible = !on; u.arms.forEach((a) => { a.sh.visible = !on; }); }

  // two-bone arm solver: puts the hand on a point given in torso space, elbow towards the pole
  const _d = new THREE.Vector3(), _h = new THREE.Vector3(), _e = new THREE.Vector3(), _p = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _t = new THREE.Vector3();
  function ikArm(arm, tx, ty, tz, px, py, pz) {
    const S = arm.sh.position, a = 0.3, b = 0.31;
    _d.set(tx - S.x, ty - S.y, tz - S.z);
    const L = EP.clamp(_d.length(), 0.12, a + b - 0.004);
    const bend = Math.PI - Math.acos(EP.clamp((a * a + b * b - L * L) / (2 * a * b), -1, 1));
    arm.el.rotation.set(-bend, 0, 0);
    _h.set(0, -a - b * Math.cos(bend), b * Math.sin(bend)).normalize();
    _d.normalize();
    _q1.setFromUnitVectors(_h, _d);
    // twist about the shoulder-hand line so the elbow hangs towards the pole
    _e.set(0, -a, 0).applyQuaternion(_q1); _e.addScaledVector(_d, -_e.dot(_d));
    _p.set(px, py, pz); _p.addScaledVector(_d, -_p.dot(_d));
    if (_e.lengthSq() > 1e-6 && _p.lengthSq() > 1e-6) {
      _t.crossVectors(_e, _p);
      const ang = Math.atan2(_t.dot(_d), _e.dot(_p));
      _q2.setFromAxisAngle(_d, ang); _q1.premultiply(_q2);
    }
    arm.sh.quaternion.copy(_q1);
  }
  const GRIPS = { rifle: [[0, -0.07, -0.02], [0, -0.01, 0.26]], shotgun: [[0, -0.07, -0.06], [0, -0.03, 0.28]] };
  const _g = new THREE.Vector3();
  // state: { moving 0..1, dead, aim (rifle up), crouch, reach (lever pull, 0..1 time) }
  function animate(g, dt, st) {
    const u = g.userData, L = u.legs, A = u.arms;
    if (u.o && u.o.glb && EP.m3d && EP.m3d.animHuman(g, dt, st)) return;
    if (st.dead) {
      u.fall = Math.min(1, u.fall + dt * 1.3);
      const k = EP.smooth(Math.min(1, u.fall / 0.45)), f = EP.smooth(EP.clamp((u.fall - 0.3) / 0.7, 0, 1));
      // knees buckle, then the body pitches forward onto the ground
      u.hips.position.y = 0.93 - k * 0.38 + f * 0.25;
      L.forEach((l, i) => { l.thigh.rotation.x = -k * (1.1 + i * 0.15) + f * 1.0; l.knee.rotation.x = k * 1.6 - f * 1.3; });
      u.torso.rotation.x = k * 0.35 + f * 0.1; u.head.rotation.x = k * 0.2;
      A.forEach((a, i) => { a.sh.rotation.set(-k * 0.4 - f * (2.6 + i * 0.2), 0, (i ? 1 : -1) * (0.15 + f * 0.4)); a.el.rotation.x = -k * 0.6; });
      if (u.tag) u.tag.position.y = 2.25 - f * 1.55;
      u.pose.rotation.x = f * 1.45; u.pose.position.y = f * 0.12; u.pose.position.z = f * 0.1;
      u.weapon.visible = f < 0.6;
      return;
    }
    if (u.fall > 0) { u.fall = 0; if (u.tag) u.tag.position.y = 2.25; u.pose.rotation.x = 0; u.pose.position.set(0, 0, 0); u.hips.position.y = 0.93; u.weapon.visible = true; u.torso.rotation.x = 0; u.head.rotation.x = 0; }
    const mv = st.moving || 0, rifle = u.wkind === 'rifle' || u.wkind === 'shotgun';
    u.phase += dt * (mv > 0.1 ? 7.5 * Math.max(0.7, mv) : 1.6);
    const s = Math.sin(u.phase), c = Math.cos(u.phase);
    const swing = 0.55 * Math.min(1, mv);
    L[0].thigh.rotation.x = s * swing; L[1].thigh.rotation.x = -s * swing;
    L[0].knee.rotation.x = Math.max(0, -s) * swing * 1.5 + Math.max(0, c) * 0.05; L[1].knee.rotation.x = Math.max(0, s) * swing * 1.5;
    const cr = st.crouch || 0;
    if (cr > 0.05) { L.forEach((l) => { l.thigh.rotation.x -= cr * 0.9; l.knee.rotation.x += cr * 1.4; }); }
    u.hips.position.y = 0.93 - cr * 0.3 + (mv > 0.1 ? Math.abs(c) * 0.035 : Math.sin(u.phase) * 0.004);
    u.torso.rotation.x = cr * 0.25 + mv * 0.06;
    u.aim = EP.damp(u.aim, st.aim ? 1 : 0, 8, dt);
    u.reach = st.reach != null ? st.reach : 0;
    const R = A[1], Lf = A[0];
    const deskItem = ['folder', 'passport', 'paper', 'notebook', 'sheet', 'marker_g', 'marker_y', 'marker_r', 'labbox', 'parcel'].includes(u.wkind);
    if (st.work && !(u.reach > 0)) {
      // at work: head down over the desk, the right hand scribbling or turning pages, the left steadying the papers
      u.workT = (u.workT || 0) + dt; const wt = u.workT, wr = st.work === 1;
      R.sh.rotation.set(-1.05 + Math.sin(wt * (wr ? 22 : 6)) * (wr ? 0.05 : 0.12), 0.25, 0.25); R.el.rotation.x = -1.0 + Math.cos(wt * (wr ? 29 : 5)) * (wr ? 0.07 : 0.1);
      Lf.sh.rotation.set(-0.85, -0.2, -0.2); Lf.el.rotation.x = -1.1;
      u.weapon.visible = true; if (st.pitch != null) u.head.rotation.x = EP.clamp(-st.pitch, -0.7, 0.7) + 0.25; return;
    }
    if (deskItem && !(u.reach > 0)) {
      R.sh.rotation.set(-0.95 - s * swing * 0.1, 0.1, 0.12); R.el.rotation.x = -0.75; Lf.sh.rotation.set(s * swing * 0.6, 0, -0.08); Lf.el.rotation.x = -0.3;
      u.weapon.visible = true; if (st.pitch != null) u.head.rotation.x = EP.clamp(-st.pitch, -0.7, 0.7); return;
    }
    if (u.reach > 0) {
      // reach forward, grab, pull down
      const t = u.reach, up = Math.sin(Math.min(1, t * 2) * Math.PI / 2), pull = EP.clamp((t - 0.45) / 0.4, 0, 1);
      R.sh.rotation.set(-1.6 * up + pull * 1.0, 0, 0.1); R.el.rotation.x = -0.4 * up;
      Lf.sh.rotation.set(s * swing * 0.6, 0, 0); Lf.el.rotation.x = -0.2;
      u.weapon.visible = false;
    } else if (rifle) {
      // low ready, or shouldered while aiming
      const a = u.aim;
      // the rifle across the body at low ready, shouldered when aiming; both hands are solved onto it:
      // the right on the pistol grip, the left under the handguard
      u.weapon.position.set(EP.lerp(0.06, 0.14, a), EP.lerp(0.32, 0.55, a) + (mv > 0.1 ? Math.abs(c) * 0.012 : 0), EP.lerp(0.22, 0.2, a));
      u.weapon.rotation.set(EP.lerp(0.35, 0, a), EP.lerp(-0.55, -0.04, a), EP.lerp(0.3, 0, a));
      u.weapon.updateMatrix();
      const gp = GRIPS[u.wkind] || GRIPS.rifle;
      _g.set(gp[0][0], gp[0][1], gp[0][2]).applyMatrix4(u.weapon.matrix); ikArm(R, _g.x, _g.y, _g.z, 0.7, -1, -0.3);
      _g.set(gp[1][0], gp[1][1], gp[1][2]).applyMatrix4(u.weapon.matrix); ikArm(Lf, _g.x, _g.y, _g.z, -0.6, -1, -0.1);
      u.weapon.visible = true;
    } else {
      const holding = !!u.wkind;
      R.sh.rotation.set(holding ? -0.35 - s * swing * 0.3 : -s * swing * 0.8, 0, 0.08); R.el.rotation.x = holding ? -0.7 : -0.25 - Math.max(0, -s) * swing * 0.5;
      Lf.sh.rotation.set(s * swing * 0.8, 0, -0.08); Lf.el.rotation.x = -0.25 - Math.max(0, s) * swing * 0.5;
      u.weapon.visible = true;
    }
    if (st.pitch != null) u.head.rotation.x = EP.clamp(-st.pitch, -0.7, 0.7);
  }
  EP.human = { build, animate, setGear, setWeapon, hideHead, merge, M };
})(window.EP);
