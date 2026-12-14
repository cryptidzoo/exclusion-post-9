/* Day 8: Kamenka is going bad.
   - After the second citizen the lieutenant comes into the booth: the village up the north trail is spreading the
     infection from black and purple spots in the ground. Steel poles pressed down into them stop it.
   - In Kamenka: three large mutants (350 health, a two-fisted slam that hits like a normal mutant's claws) and a
     crate with two bags: a long pole bag with six poles, and a breaker bag with three mini breakers.
   - Black spot: carry the pole bag to it, E: a pole goes in and is pressed down; the tip lights green.
   - Purple spot: a pole goes in the same way (its tip blinks amber). Then whoever carries the breaker bag presses
     E: a mini breaker comes out in front of their eyes; click its four little levers on; then E on the pole and the
     breaker is fitted to it, clamped, click; the tip lights green.
   - With all six sealed, the mega mutant comes out of the forest behind the village and chases everyone all the way
     back down the trail, footfalls shaking the ground. When the last of you is inside the base it stops at the
     side door, roars, turns, and goes back into the trees. Then the window opens again. */
(function (EP) {
  'use strict';
  const T8 = {};
  const NP = 6, NB = 3, NL = 4;
  // spots, as offsets from the village centre; t: 'b' black, 'p' purple (r = its numeral)
  const SPOT_OFF = [[-3, -5, 'b'], [3.5, -1, 'p', 0], [5.5, 14, 'b'], [-3, 13.5, 'p', 1], [-14.5, 6, 'b'], [13.5, 3, 'p', 2]];
  const CRATE_OFF = [-3.2, -9.2], HULK_OFF = [[0, 9], [-7, 4], [8, 5]];
  // the mega's way down: out of the trees north of the village, through it, then down the trail to the side door
  const VPATH = [[0, 40], [1, 24], [4.5, 18], [4, 6], [2, -6], [1, -8]];
  const DOOR_OUT = [-8, 30.2]; let HOME_WOODS = [60, 270];
  const ROMAN = ['I', 'II', 'III'];
  let SP = [], CR = null, MPATH = [];
  const peerish = (v) => typeof v === 'string' && v !== 'c';
  // behind the wire: the base yard, the booth hall, or the quarantine zone
  const inBase = (x, z) => (x > -28.5 && x < 26 && z > -22 && z < 22) || (x > -28 && x < -10 && z > 23.5 && z < 62);
  T8.inBase = inBase;

  // ---------------------------------------------------------------- build
  let R = null;
  T8.build = function (A) {
    const { M, box, cyl, addCol, interact } = A;
    const W = EP.world, scene = W.scene, T = EP.tex, X = EP.worldExtra, V = X.VILLAGE;
    SP = SPOT_OFF.map(([dx, dz, t, r]) => ({ x: V.x + dx, z: V.z + dz, t, r: r == null ? -1 : r }));
    CR = [V.x + CRATE_OFF[0], V.z + CRATE_OFF[1]];
    MPATH = VPATH.map(([dx, dz]) => [V.x + dx, V.z + dz]).concat(X.TRAIL_K.slice(0, X.TRAIL_K.length - 1).reverse()); HOME_WOODS = [V.x + 2, V.z + 55]; /* down the left fork and the long trail to the side door */
    R = { spots: [], poles: [], brk: [] };
    const sign = (lines, o) => M(0xffffff, T.sign(lines, o));
    // ---- more of Kamenka: it was a proper little town once
    const logM = M(0x4a3a2a, T.make('planks')), roofM = M(0x3a3028, T.make('planks')), plM = M(0x6a6458, T.make('concrete'));
    const house = (dx, dz, rot, w, d, hh, mat, roofless) => {
      const g = new THREE.Group(), x = V.x + dx, z = V.z + dz; g.position.set(x, 0, z); g.rotation.y = rot * Math.PI / 2; scene.add(g);
      box(w, hh, 0.2, mat, 0, hh / 2, -d / 2, g); box(0.2, hh, d, mat, -w / 2, hh / 2, 0, g); box(0.2, hh, d, mat, w / 2, hh / 2, 0, g);
      box((w - 1.4) / 2, hh, 0.2, mat, -(w + 1.4) / 4, hh / 2, d / 2, g); box((w - 1.4) / 2, hh, 0.2, mat, (w + 1.4) / 4, hh / 2, d / 2, g); box(1.4, 0.5, 0.2, mat, 0, hh - 0.25, d / 2, g);
      if (!roofless) [-1, 1].forEach((sd) => { const rf = box(w + 0.6, 0.1, d * 0.62, roofM, 0, hh + 0.55, sd * d * 0.25, g); rf.rotation.x = sd * 0.55; });
      box(0.6, 0.6, 0.02, M(0x101010), -w / 4, hh * 0.58, d / 2 + 0.11, g); box(0.6, 0.6, 0.02, M(0x101010), w / 4, hh * 0.58, -d / 2 - 0.11, g);
      // walls as colliders (quarter turns only, so the boxes are exact); the houses are props to fight round
      const sw = rot % 2 ? d : w, sd2 = rot % 2 ? w : d;
      addCol(x - sw / 2 - 0.1, x + sw / 2 + 0.1, z - sd2 / 2 - 0.1, z - sd2 / 2 + 0.1, 'wall'); addCol(x - sw / 2 - 0.1, x + sw / 2 + 0.1, z + sd2 / 2 - 0.1, z + sd2 / 2 + 0.1, 'wall');
      addCol(x - sw / 2 - 0.1, x - sw / 2 + 0.1, z - sd2 / 2, z + sd2 / 2, 'wall'); addCol(x + sw / 2 - 0.1, x + sw / 2 + 0.1, z - sd2 / 2, z + sd2 / 2, 'wall');
      return g;
    };
    [[-20, -3, 1, 5, 4, 2.4, logM], [19.5, -2, 3, 5, 4, 2.4, logM], [-19, 20, 1, 6, 4.5, 2.6, logM], [18, 22, 3, 5, 4, 2.4, logM], [-6, 29, 0, 6, 4, 2.6, plM], [8, 30, 0, 7, 5, 3.0, plM, true]].forEach((h) => house(...h));
    // a water tower, a burnt car, a shrine
    { const tx = V.x + 14, tz = V.z - 12; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => cyl(0.1, 0.12, 7, logM, tx + a * 1.2, 3.5, tz + b * 1.2, 6)); cyl(1.8, 1.8, 2.4, M(0x4a4a44, T.make('metal'), { m: 0.5 }), tx, 8.2, tz, 16); addCol(tx - 1.4, tx + 1.4, tz - 1.4, tz + 1.4, 'prop'); }
    { const cx = V.x - 12, cz = V.z - 8, g = new THREE.Group(); g.position.set(cx, 0, cz); g.rotation.y = 0.7; scene.add(g); const rust = M(0x4a2a1a, T.make('metal'), { m: 0.3, r: 0.9 }); box(1.7, 0.6, 4, rust, 0, 0.55, 0, g); box(1.5, 0.5, 2, rust, 0, 1.1, -0.2, g); addCol(cx - 1.6, cx + 1.6, cz - 1.6, cz + 1.6, 'prop'); }
    { const sx = V.x + 1, sz = V.z + 22; box(0.6, 1.6, 0.4, plM, sx, 0.8, sz); box(0.5, 0.05, 0.05, M(0xc9a227), sx, 1.75, sz - 0.21); }
    // ---- the infected spots: a black or purple stain round a hole, the ground cracked; they swell slowly
    const steel = new THREE.MeshStandardMaterial({ color: 0x8a9094, metalness: 0.75, roughness: 0.35 });
    SP.forEach((s, k) => {
      const g = new THREE.Group(); g.position.set(s.x, 0, s.z); scene.add(g);
      const col = s.t === 'b' ? 0x050505 : 0x2a0a3a, glow = s.t === 'b' ? 0x1a1020 : 0x8a2ae0;
      const stain = new THREE.Mesh(new THREE.CircleGeometry(1.3, 20), new THREE.MeshStandardMaterial({ color: col, roughness: 0.15, metalness: 0.2, emissive: glow, emissiveIntensity: s.t === 'b' ? 0.15 : 0.6 }));
      stain.rotation.x = -Math.PI / 2; stain.position.y = 0.03; g.add(stain);
      const veins = new THREE.Group(); g.add(veins); const vm = new THREE.MeshStandardMaterial({ color: col, emissive: glow, emissiveIntensity: s.t === 'b' ? 0.2 : 0.9, roughness: 0.2 });
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + k, l = 1.2 + (i % 3) * 0.7; const v = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.02, l), vm); v.position.set(Math.sin(a) * (1.1 + l / 2), 0.035, Math.cos(a) * (1.1 + l / 2)); v.rotation.y = a; veins.add(v); }
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.05, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide })); hole.position.y = 0.04; g.add(hole);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.05, 6, 16), new THREE.MeshStandardMaterial({ color: 0x2a2420, roughness: 0.9 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.05; g.add(rim);
      const bubbles = []; for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), vm); b.position.set(Math.sin(i * 1.7) * 0.7, 0.02, Math.cos(i * 1.7) * 0.7); g.add(b); bubbles.push(b); }
      const mk = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.3), sign([s.t === 'b' ? 'BLACK' : 'PURPLE ' + ROMAN[s.r]], { bg: s.t === 'b' ? '#1a1a1a' : '#4a1a6a', fg: '#e8e0d0', size: 70, w: 256, h: 110, border: '#888' }));
      mk.position.set(0, 0.6, -1.9); mk.rotation.y = Math.PI; g.add(mk); cyl(0.03, 0.03, 0.7, M(0x5a5a52), s.x, 0.35, s.z - 1.95, 5);
      R.spots.push({ g, stain, veins, vm, bubbles, sm: stain.material, t0: Math.random() * 10 });
      // the pole that goes into this spot
      R.poles.push(poleModel(scene, steel, k));
      // and, for a purple one, the mini breaker that is clamped onto it
      if (s.t === 'p') { const b = breakerModel(); b.g.visible = false; scene.add(b.g); R.brk[k] = b; }
      interact.push({ id: 'twspot' + k, x: s.x, y: 0.6, z: s.z, r: 2.6, dot: 0.35, cond: () => spotReady(k), label: () => spotLabel(k), use: () => spotUse(k) });
    });
    // ---- the crate dropped at the edge of the village, with the two bags on it
    { const g = new THREE.Group(); g.position.set(CR[0], 0, CR[1]); g.rotation.y = 0.2; scene.add(g); const wood = M(0x5a4a2a, T.make('planks'));
      box(2.2, 0.5, 0.9, wood, 0, 0.25, 0, g); box(2.25, 0.06, 0.06, M(0x2a2a2a), 0, 0.42, 0.46, g); box(2.25, 0.06, 0.06, M(0x2a2a2a), 0, 0.42, -0.46, g);
      const lbl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), sign(['ЗОНДЫ · PROBES'], { bg: '#c8bfa4', size: 60, w: 512, h: 130, border: '#203a20' })); lbl.position.set(0, 0.25, 0.46); g.add(lbl);
      addCol(CR[0] - 1.2, CR[0] + 1.2, CR[1] - 0.65, CR[1] + 0.65, 'prop'); R.crate = g; }
    // ---- the pole bag: a long olive canvas bag, the six pole tops showing at its mouth
    { const g = new THREE.Group(); scene.add(g); const canvas = M(0x4e5536, null, { r: 0.95 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 1.9, 12), canvas); body.rotation.z = Math.PI / 2; body.position.y = 0.17; g.add(body);
      for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.018, 5, 14), M(0x2a2418)); st.rotation.y = Math.PI / 2; st.position.set(-0.6 + k * 0.6, 0.17, 0); g.add(st); }
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 4, 18, Math.PI), M(0x2a2418)); strap.position.set(0, 0.3, 0); g.add(strap);
      const tops = []; for (let k = 0; k < NP; k++) { const tp = new THREE.Group(); tp.position.set(1.0, 0.17 + (k % 3 - 1) * 0.07, (k < 3 ? -0.05 : 0.05)); g.add(tp); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 6), steel); sh.rotation.z = Math.PI / 2; sh.position.x = 0.1; tp.add(sh); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), M(0x2a2a26)); kn.position.x = 0.26; tp.add(kn); tops.push(tp); }
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.12), sign(['ЗОНДЫ ×6'], { bg: '#c8bfa4', size: 60, w: 256, h: 100 })); tag.position.set(-0.3, 0.17, 0.176); g.add(tag);
      R.pbag = { g, tops };
      interact.push({ id: 'twpbag', dyn: g, x: 0, y: 0.4, z: 0, r: 2.3, dot: 0.3, cond: () => { const S = T8.S(); const b = S && S.tw && S.tw.pb; return !!(S && S.tw && S.tw.s === 2 && b && (b === 'c' || Array.isArray(b)) && !T8.held()); }, label: () => { const S = T8.S(); return 'Take the pole bag (' + (S ? S.tw.pn : 0) + ' poles)'; }, use: () => { EP.player.reach('grab'); T8.act('tw', 'tpb'); } });
    }
    // ---- the breaker bag: a stiff leather satchel with three mini breakers in it
    { const g = new THREE.Group(); scene.add(g); const leather = M(0x4a3220, null, { r: 0.7 });
      box(0.42, 0.3, 0.16, leather, 0, 0.15, 0, g); const flap = box(0.43, 0.02, 0.17, M(0x3a2818), 0, 0.31, 0.0, g); flap.rotation.x = -0.15; box(0.06, 0.08, 0.02, M(0xb0a070, null, { m: 0.8 }), 0, 0.24, 0.09, g);
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.09), sign(['АВТОМАТЫ ×3'], { bg: '#d9b42a', fg: '#111', size: 58, w: 256, h: 80 })); tag.position.set(0, 0.12, 0.082); g.add(tag);
      R.bbag = { g };
      interact.push({ id: 'twbbag', dyn: g, x: 0, y: 0.4, z: 0, r: 2.3, dot: 0.3, cond: () => { const S = T8.S(); const b = S && S.tw && S.tw.bb; return !!(S && S.tw && S.tw.s === 2 && b && (b === 'c' || Array.isArray(b)) && !T8.held()); }, label: () => { const S = T8.S(); return 'Take the breaker bag (' + (S ? S.tw.bn : 0) + ' mini breakers)'; }, use: () => { EP.player.reach('grab'); T8.act('tw', 'tbb'); } });
    }
  };
  function poleModel(scene, steel, k) {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 8), steel); shaft.position.y = 1.1; g.add(shaft);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.22, 8), steel); spike.rotation.x = Math.PI; spike.position.y = -0.1; g.add(spike);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.5, 6), steel); handle.rotation.z = Math.PI / 2; handle.position.y = 2.0; g.add(handle);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 8), new THREE.MeshStandardMaterial({ color: 0xd9b42a })); band.position.y = 1.6; g.add(band);
    const tipM = new THREE.MeshStandardMaterial({ color: 0x2a2a26, emissive: 0x000000, emissiveIntensity: 2.0, roughness: 0.3 });
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), tipM); tip.position.y = 2.28; g.add(tip);
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), new THREE.MeshBasicMaterial({ color: 0x4aff6a, transparent: true, opacity: 0, depthWrite: false })); halo.position.y = 2.28; g.add(halo);
    g.rotation.y = k * 0.7;
    return { g, tipM, halo, anim: -1, th: [0, 0, 0], was: 0 };
  }
  // a mini breaker: a small grey case, four little levers, a lamp, and a clamp that bites round the pole
  function breakerModel() {
    const g = new THREE.Group(), bm = new THREE.MeshStandardMaterial({ color: 0x8a8a74, metalness: 0.4, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.08), bm); g.add(body);
    const face = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.17), new THREE.MeshStandardMaterial({ color: 0x2a2a26 })); face.position.z = 0.041; g.add(face);
    const lm = new THREE.MeshStandardMaterial({ color: 0xb0b0a8, metalness: 0.5 });
    for (let l = 0; l < NL; l++) { const lv = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.035, 0.01), lm); lv.position.set(-0.045 + l * 0.03, 0.0, 0.055); lv.rotation.x = 0.7; g.add(lv); }
    const lampM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0x3aff5a, emissiveIntensity: 1.6 }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), lampM); lamp.position.set(0.05, 0.07, 0.045); g.add(lamp);
    // the clamp: two jaws behind the case that swing shut round the shaft
    const jawM = new THREE.MeshStandardMaterial({ color: 0x3a3c3a, metalness: 0.7, roughness: 0.4 }), jaws = [];
    [-1, 1].forEach((sd) => { const piv = new THREE.Group(); piv.position.set(sd * 0.03, 0, -0.05); g.add(piv); const j = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.08), jawM); j.position.set(0, 0, -0.04); piv.add(j); jaws.push(piv); });
    const lever = new THREE.Group(); lever.position.set(0.085, 0, 0); g.add(lever); const lh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.09, 0.012), EP.world.leverMats().m); lh.position.y = 0.045; lever.add(lh); { const lt = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.02, 0.016), EP.world.leverMats().tip); lt.position.y = 0.092; lever.add(lt); }
    return { g, jaws, lever, lampM, anim: -1, clicked: 0 };
  }
  // the village needs a wider clearing in the trees now it is a town
  T8.clear = (x, z) => { const V = EP.worldExtra && EP.worldExtra.VILLAGE; return !!V && EP.dist2(x, z, V.x, V.z + 6) < 31; };

  // ---------------------------------------------------------------- what E does at a spot
  function spotReady(k) {
    const S = T8.S(), t = S && S.tw, h = T8.held(); if (!t || t.s !== 2) return false;
    if (h === 'polebag') return t.sp[k] === 0;
    if (h === 'brkbag') return SP[k].t === 'p' && t.sp[k] === 2;
    return false;
  }
  function spotLabel(k) {
    const S = T8.S(), t = S && S.tw, h = T8.held(), s = SP[k];
    if (h === 'polebag') return t.pn > 0 ? (s.t === 'b' ? 'Press a pole down into the black spot' : 'Press a pole into purple spot ' + ROMAN[s.r]) : 'The pole bag is empty';
    return T8.armed() ? 'Fit the mini breaker onto the pole' : 'Take out a mini breaker first (E away from the pole) and flick its levers on';
  }
  function spotUse(k) {
    const S = T8.S(), t = S && S.tw, h = T8.held();
    if (h === 'polebag') { if (!t.pn) { EP.fx.toast('The pole bag is empty.', 'warn', 1800); return; } EP.player.reach('push'); T8.act('tw', 'place', k); return; }
    if (h === 'brkbag') { if (!T8.armed()) { T8.openPanel(); return; } EP.player.reach('push'); T8.act('tw', 'attach', k); }
  }

  // ---------------------------------------------------------------- host
  let A = null; T8.bind = (api) => { A = api; };
  const fresh = () => ({ s: 0, pb: 'c', pn: NP, bb: 'c', bn: NB, bo: 0, bl: 0, sp: Array(NP).fill(0), st: Array(NP).fill(0), mid: 0, ct: 0 });
  T8.ensure = (w) => { if (!w.tw) w.tw = fresh(); return w.tw; };
  T8.onBrief = (w) => { w.tw = fresh(); };
  T8.holding = (w, peer) => { const t = w.tw; if (!t || !peer) return null; if (t.pb === peer) return 'polebag'; if (t.bb === peer) return 'brkbag'; return null; };
  T8.tick = (w, dt, H) => {
    const def = EP.days.get(w.day); if (!def.town || w.ph !== 'day') return;
    const t = T8.ensure(w), f = w.flags;
    // after the second citizen, the lieutenant walks into the booth
    if (!f.tw0 && w.vi === 2 && w.vs === 'none' && !w.sc) { f.tw0 = 1; t.s = 1; w.sc = 'tw1'; w.scT = 0; H.ltSpawn(w, 6.7, -2.2); H.ltGo(w, [[-16.8, 3.15]]); }
    if (w.sc === 'tw1' && H.ltArrived(w)) { H.setDoor(w, 'booth', true); w.escOpen.booth = 1; w.sc = 'tw2'; w.scT = 0; H.ltGo(w, [[-19.6, 3.15], [-22.6, 2.6]]); }
    else if (w.sc === 'tw2' && H.ltArrived(w)) { w.sc = 'tw3'; w.scT = 0; A.fx('lt:town1', w.lt.x, w.lt.z); }
    else if (w.sc === 'tw3') { w.lt.ry = -Math.PI / 2 + 0.6; if (w.scT > 12 && !f.tw2) { f.tw2 = 1; A.fx('lt:town2', w.lt.x, w.lt.z); } if (w.scT > 24) { w.sc = 'tw4'; w.scT = 0; H.ltGo(w, [[-19.6, 3.15], [-16.6, 3.15]]); } }
    else if (w.sc === 'tw4' && H.ltArrived(w)) {
      H.setDoor(w, 'booth', false); delete w.escOpen.booth; w.sc = 'tw5'; w.scT = 0; H.ltGo(w, [[6.7, -2.2]]);
      // the quest is on: three large ones wait in the village
      t.s = 2; const V = EP.worldExtra.VILLAGE; HULK_OFF.forEach(([dx, dz]) => EP.monsters.spawn(w, 'hulk', V.x + dx, V.z + dz, { home: [V.x + dx, V.z + dz] })); A.fx('twgo', 0, 0);
    }
    else if (w.sc === 'tw5' && (H.ltArrived(w) || w.scT > 20)) { w.lt = null; w.sc = ''; }
    if (t.s === 2) {
      // whoever left the game drops what they carried back on the crate
      const peers = new Set(A.players().map((p) => p.peer));
      if (peerish(t.pb) && !peers.has(t.pb)) t.pb = 'c';
      if (peerish(t.bb) && !peers.has(t.bb)) { t.bb = 'c'; if (t.bo) { t.bo = 0; t.bl = 0; } }
      // a pole being pressed in: black spots seal when it is down; purple ones wait for a breaker
      t.sp.forEach((v, k) => {
        if (v === 1) { t.st[k] += dt; if (t.st[k] > 2.4) { if (SP[k].t === 'b') { t.sp[k] = 3; A.fx('twsealed', SP[k].x, SP[k].z); } else { t.sp[k] = 2; A.fx('twarmed', SP[k].x, SP[k].z); } } }
        if (v === 4) { t.st[k] += dt; if (t.st[k] > 1.4) { t.sp[k] = 3; A.fx('twsealed', SP[k].x, SP[k].z); } }
      });
      if (t.sp.every((v) => v === 3)) { t.s = 3; t.ct = 0; A.fx('twall', 0, 0); }
    }
    else if (t.s >= 3 && t.s < 8) chaseTick(w, t, dt);
  };
  // ---- the chase home
  const megaFilter = (c) => c.kind === 'wall' || c.kind === 'fence';
  function stepTo(m, x, z, sp, dt) {
    const dx = x - m.x, dz = z - m.z, d = Math.hypot(dx, dz); if (d < 0.05) { m.moving = 0; return d; }
    let nx = m.x + dx / d * Math.min(d, sp * dt), nz = m.z + dz / d * Math.min(d, sp * dt);
    [nx, nz] = EP.world.collide(nx, nz, EP.monsters.TYPES.mega.r * 0.8, megaFilter);
    m.x = nx; m.z = nz; m.ry = EP.angLerp(m.ry, Math.atan2(dx, dz), Math.min(1, dt * 5)); m.moving = 1; m.st = 0; return d;
  }
  const nearIdx = (x, z) => { let bi = 0, bd = 1e9; MPATH.forEach((p, i) => { const d = EP.dist2(x, z, p[0], p[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
  function chaseTick(w, t, dt) {
    t.ct += dt;
    let m = t.mid && w.monsters.find((q) => q.id === t.mid && !q.gone);
    if (t.s === 3) {
      // a pause, a crash in the trees north of the village, and it comes out
      if (t.ct > 3 && !m) { const p0 = MPATH[0]; m = EP.monsters.spawn(w, 'mega', p0[0], p0[1]); m.chase = 1; m.ry = Math.PI; t.mid = m.id; A.fx('twchase', m.x, m.z); }
      if (m && t.ct > 6) { t.s = 4; t.ct = 0; }
      return;
    }
    if (!m) { t.s = 8; A.fx('twdone', 0, 0); return; }
    m.hp = Math.max(1, m.hp);
    const alive = A.players().filter((p) => p.alive), outside = alive.filter((p) => !inBase(p.x, p.z) && !p.ug);
    if (t.s === 4) {
      if (!outside.length) { t.s = 5; t.ct = 0; return; }
      // the nearest one still out there; along the trail unless they are close, then straight at them
      let p = outside[0], pd = 1e9; outside.forEach((q) => { const d = EP.dist2(q.x, q.z, m.x, m.z); if (d < pd) { pd = d; p = q; } });
      const mi = nearIdx(m.x, m.z), pi = nearIdx(p.x, p.z);
      let tx = p.x, tz = p.z;
      if (pd > 13 && Math.abs(pi - mi) > 1) { const j = EP.clamp(mi + (pi > mi ? 1 : -1), 0, MPATH.length - 1); tx = MPATH[j][0]; tz = MPATH[j][1]; if (EP.dist2(m.x, m.z, tx, tz) < 2.5) { const j2 = EP.clamp(j + (pi > mi ? 1 : -1), 0, MPATH.length - 1); tx = MPATH[j2][0]; tz = MPATH[j2][1]; } }
      stepTo(m, tx, tz, 4.6, dt);
      // anyone it reaches gets swatted aside; it does not stop
      m.cd = Math.max(0, (m.cd || 0) - dt);
      if (m.cd <= 0) for (const q of alive) if (EP.dist2(q.x, q.z, m.x, m.z) < EP.monsters.TYPES.mega.r + 1.4) { m.cd = 1.5; A.hit(q.peer, 22, 'mega'); A.fx('megaslam', m.x, m.z); break; }
      return;
    }
    if (t.s === 5) {
      // up to the wire outside the side door, then stop
      const d = stepTo(m, DOOR_OUT[0], DOOR_OUT[1], 3.2, dt);
      if (d < 2.5 || t.ct > 8) { t.s = 6; t.ct = 0; m.moving = 0; m.ry = Math.atan2(-8 - m.x, 18 - m.z); A.fx('twroar', m.id, 0); }
      return;
    }
    if (t.s === 6) { m.moving = 0; m.ry = Math.atan2(-8 - m.x, 18 - m.z); if (t.ct > 4.6) { t.s = 7; t.ct = 0; A.fx('twturn', m.x, m.z); } return; }
    if (t.s === 7) {
      // it turns its back on the base and walks off up the trail into the trees
      const mi = nearIdx(m.x, m.z), j = Math.max(0, mi - 1), tgt = mi === 0 ? HOME_WOODS : MPATH[j];
      stepTo(m, tgt[0], tgt[1], 2.6, dt);
      if (EP.dist2(m.x, m.z, HOME_WOODS[0], HOME_WOODS[1]) < 4 || t.ct > 70) { m.gone = true; w.monsters = w.monsters.filter((q) => q !== m); t.s = 8; A.fx('twdone', 0, 0); }
    }
  }
  T8.hulksLeft = (S) => (S && S.monsters ? S.monsters.filter((m) => m.t === 'hulk' && m.st !== 2).length : 0);
  T8.holdDay = (w) => !!(EP.days.get(w.day).town && ((w.tw && w.tw.s >= 1 && w.tw.s < 8) || (w.sc && w.sc.indexOf('tw') === 0)));
  T8.buzzBlocked = (w) => (!EP.days.get(w.day).town ? '' : w.sc && w.sc.indexOf('tw') === 0 && w.sc !== 'tw5' ? 'scene' : w.tw && w.tw.s === 2 ? 'town' : w.tw && w.tw.s >= 3 && w.tw.s < 8 ? 'chase' : '');
  T8.action = (w, peer, a) => {
    const t = T8.ensure(w), sub = a[2]; if (t.s !== 2) return;
    const mine = A.holding(w, peer), me = A.players().find((q) => q.peer === peer);
    if (sub === 'tpb') { if (mine || !(t.pb === 'c' || Array.isArray(t.pb))) return; t.pb = peer; A.fx('twbag', 0, 0); return; }
    if (sub === 'tbb') { if (mine || !(t.bb === 'c' || Array.isArray(t.bb))) return; t.bb = peer; A.fx('twbag', 0, 0); return; }
    if (sub === 'drop') { const at = [Math.round((+a[3] || 0) * 10), Math.round((+a[4] || 0) * 10)]; if (t.pb === peer) t.pb = at; else if (t.bb === peer) { t.bb = at; if (t.bo) { t.bo = 0; t.bl = 0; t.bn++; } } return; }
    if (sub === 'place') {
      const k = a[3] | 0; if (t.pb !== peer || t.pn <= 0 || !SP[k] || t.sp[k] !== 0) return;
      if (!me || EP.dist2(me.x, me.z, SP[k].x, SP[k].z) > 4) return;
      t.pn--; t.sp[k] = 1; t.st[k] = 0; A.fx('twplace', SP[k].x, SP[k].z); return;
    }
    if (sub === 'bout') { if (t.bb !== peer || t.bo) return; if (t.bn <= 0) { A.grant(w, peer, 'tw_empty'); return; } t.bn--; t.bo = 1; t.bl = 0; return; }
    if (sub === 'lv') { const l = a[3] | 0; if (t.bb !== peer || !t.bo || l < 0 || l >= NL) return; t.bl |= 1 << l; A.fx('twlever', 0, 0); return; }
    if (sub === 'attach') {
      const k = a[3] | 0; if (t.bb !== peer || !t.bo || t.bl !== (1 << NL) - 1 || !SP[k] || SP[k].t !== 'p') return;
      if (t.sp[k] !== 2) { A.grant(w, peer, t.sp[k] === 3 ? 'tw_done' : 'tw_nopole'); return; }
      if (!me || EP.dist2(me.x, me.z, SP[k].x, SP[k].z) > 4) return;
      t.bo = 0; t.bl = 0; t.sp[k] = 4; t.st[k] = 0; A.fx('twattach', SP[k].x, SP[k].z);
    }
  };
  T8.grantMsg = (k) => ({ tw_nopole: 'No pole in that spot yet: someone has to press one in first.', tw_done: 'That spot is already sealed.', tw_empty: 'The breaker bag is empty.' })[k] || null;
  T8.pack = (w) => { const t = T8.ensure(w); if (!t.s) return 0; return [t.s, t.pb, t.pn, t.bb, t.bn, t.bo, t.bl, t.sp]; };
  T8.unpack = (k) => { if (!Array.isArray(k)) return fresh(); return { s: k[0], pb: k[1], pn: k[2], bb: k[3], bn: k[4], bo: k[5], bl: k[6], sp: k[7] }; };

  // ---------------------------------------------------------------- client
  let C = null; T8.bindClient = (c) => { C = c; }; T8.S = () => (C ? C.S() : null); T8.act = (...a) => { if (C) C.act(...a); };
  T8.held = () => { const S = T8.S(); return S && S.tw && C ? T8.holding(S, C.peer()) : null; };
  T8.boxOut = () => { const S = T8.S(); return !!(S && S.tw && S.tw.bo && T8.held() === 'brkbag'); };
  T8.armed = () => { const S = T8.S(); return !!(T8.boxOut() && S.tw.bl === (1 << NL) - 1); };
  T8.update = (S, dt) => {
    if (!R || !S) return; const t = S.tw || fresh(), now = performance.now() / 1000;
    const day8 = !!EP.days.get(S.day).town && S.ph === 'day' && t.s >= 1 && t.s < 3;
    // spots: they breathe and bubble while open, go dull once sealed
    R.spots.forEach((r, k) => {
      const v = t.sp[k] || 0, open = v !== 3, sz = open ? 1 + (day8 ? Math.min(0.5, (S.t || 0) / 900) : 0) + Math.sin(now * 1.3 + r.t0) * 0.04 : 0.85;
      r.stain.scale.setScalar(EP.damp(r.stain.scale.x, sz, 1.5, dt)); r.veins.scale.setScalar(r.stain.scale.x);
      r.sm.emissiveIntensity = open ? (SP[k].t === 'b' ? 0.15 : 0.5 + Math.sin(now * 2 + r.t0) * 0.25) : 0.02; r.vm.emissiveIntensity = open ? (SP[k].t === 'b' ? 0.2 : 0.9) : 0.02;
      r.bubbles.forEach((b, i) => { const ph = (now * 0.6 + i * 0.27 + r.t0) % 1; b.visible = open; b.position.y = 0.02 + ph * 0.05; b.scale.setScalar(open ? 0.4 + ph * 0.8 : 0.01); });
      // the pole: it drops in, then three hard shoves push it down, a hand's width each
      const p = R.poles[k], s = SP[k];
      if (!v) { p.g.visible = false; p.anim = -1; p.was = 0; }
      else {
        if (!p.was) { p.was = 1; p.anim = v === 1 ? 0 : 9; p.th = [0, 0, 0]; }
        p.anim += dt; const a = p.anim; let y;
        if (a < 0.35) y = 1.3 - (a / 0.35) * 1.0;
        else if (a < 2.15) { const n = Math.min(2, Math.floor((a - 0.35) / 0.6)), ph = ((a - 0.35) - n * 0.6) / 0.6; y = 0.3 - n * 0.22 - Math.min(1, ph / 0.3) * 0.22; if (!p.th[n] && ph > 0.28) { p.th[n] = 1; EP.audio.thud(s.x, s.z, 0.5); EP.audio.metal(s.x, s.z, 0.35); } }
        else y = -0.36;
        p.g.rotation.z = a < 2.2 && a > 0.35 ? Math.sin(a * 40) * 0.015 : 0;
        p.g.visible = true; p.g.position.set(s.x, y, s.z); setTip(p, v, now);
      }
      // the mini breaker on a purple pole: it slides in, the clamp jaws bite, the lever snaps down, click
      const b = R.brk[k];
      if (b) {
        if (v < 3 && v !== 4) { b.g.visible = false; b.anim = -1; b.clicked = 0; }
        else {
          if (b.anim < 0) b.anim = v === 4 ? 0 : 9;
          b.anim += dt; const a = b.anim, ry = k * 0.7, py = p.g.position.y + 1.35;
          const fx = Math.sin(ry), fz = Math.cos(ry), slide = a < 0.55 ? 1 - EP.smooth(a / 0.55) : 0;
          b.g.visible = true; b.g.position.set(s.x + fx * (0.085 + slide * 0.55), py + slide * 0.18, s.z + fz * (0.085 + slide * 0.55)); b.g.rotation.set(0, ry, 0);
          const jaw = a < 0.55 ? 0.9 : a < 0.8 ? 0.9 - (a - 0.55) / 0.25 * 0.9 : 0; b.jaws[0].rotation.y = -jaw; b.jaws[1].rotation.y = jaw;
          const lv = a < 0.8 ? -1.2 : a < 0.95 ? -1.2 + (a - 0.8) / 0.15 * 1.2 : 0; b.lever.rotation.x = lv;
          if (!b.clicked && a > 0.95) { b.clicked = 1; if (v === 4) { EP.audio.click(2200, 0.05, 0.04); EP.audio.click(900, 0.06, 0.1); } }
          b.lampM.emissiveIntensity = a > 0.95 ? 1.6 : 0;
        }
      }
    });
    // the bags: on the crate, on the ground, or carried
    const bagAt = (o, st, ox, oz, y) => { if (st === 'c') { o.g.visible = true; o.g.position.set(CR[0] + ox, y, CR[1] + oz); o.g.rotation.set(0, 0.2, 0); } else if (Array.isArray(st)) { o.g.visible = true; o.g.position.set(st[0] / 10, 0.0, st[1] / 10); o.g.rotation.set(0, 0.9, 0); } else o.g.visible = false; };
    bagAt(R.pbag, t.pb, -0.1, -0.1, 0.5); bagAt(R.bbag, t.bb, 0.75, 0.18, 0.5);
    R.pbag.tops.forEach((tp, i) => { tp.visible = i < (t.pn == null ? NP : t.pn); });
    panelTick(S, dt, t, now);
  };
  // the lamp on the pole's tip: dark while it goes in, amber blinking while it waits for its breaker, green when sealed
  function setTip(r, st, now) {
    const on = st === 3, wait = st === 2 || st === 4;
    r.tipM.emissive.setHex(on ? 0x3aff5a : wait ? (Math.sin(now * 6) > 0 ? 0xffa020 : 0x301800) : 0x000000);
    r.halo.material.opacity = on ? 0.35 + Math.sin(now * 3) * 0.08 : wait ? 0.08 : 0; r.halo.material.color.setHex(on ? 0x4aff6a : 0xffa020);
  }

  // ---------------------------------------------------------------- a mini breaker, up in front of your eyes
  let PN = null;
  function buildPanel() {
    const cam = EP.world.camera, g = new THREE.Group(); g.visible = false; cam.add(g); g.position.set(0, -0.02, -0.42); g.rotation.x = 0.1;
    const basic = (c, o) => new THREE.MeshBasicMaterial(Object.assign({ color: c, depthTest: false, depthWrite: false }, o || {}));
    const add = (geo, m, x, y, z, ro, p) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.renderOrder = ro; (p || g).add(me); return me; };
    const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); return new THREE.CanvasTexture(c); };
    add(new THREE.BoxGeometry(0.3, 0.3, 0.06), basic(0x6a6a5a), 0, 0, -0.03, 990);
    add(new THREE.PlaneGeometry(0.27, 0.27), basic(0x2a2a26), 0, 0, 0.001, 991);
    add(new THREE.PlaneGeometry(0.3, 0.01), basic(0x8a8a74), 0, 0.15, 0.002, 991); add(new THREE.PlaneGeometry(0.3, 0.01), basic(0x4a4a3e), 0, -0.15, 0.002, 991);
    // screws in the corners, the title plate, a little warning sticker
    [[-0.12, 0.12], [0.12, 0.12], [-0.12, -0.12], [0.12, -0.12]].forEach(([x, y]) => add(new THREE.CircleGeometry(0.007, 10), basic(0x9a9a8a), x, y, 0.003, 992));
    add(new THREE.PlaneGeometry(0.2, 0.034), basic(0xffffff, { map: tex(512, 88, (c) => { c.fillStyle = '#d9b42a'; c.fillRect(0, 0, 512, 88); c.fillStyle = '#111'; c.font = '700 40px monospace'; c.textAlign = 'center'; c.fillText('АВТОМАТ · BREAKER', 256, 58); }) }), 0, 0.095, 0.003, 992);
    add(new THREE.PlaneGeometry(0.11, 0.026), basic(0xffffff, { map: tex(256, 60, (c) => { c.fillStyle = '#b02a1a'; c.fillRect(0, 0, 256, 60); c.fillStyle = '#fff'; c.font = '700 30px monospace'; c.textAlign = 'center'; c.fillText('ALL 4 ON', 128, 41); }) }), -0.05, -0.1, 0.003, 992);
    const lamp = add(new THREE.CircleGeometry(0.014, 16), basic(0xff2a1a), 0.09, -0.1, 0.003, 993);
    const levers = [];
    for (let l = 0; l < NL; l++) {
      const x = -0.075 + l * 0.05, y = 0.0;
      add(new THREE.BoxGeometry(0.03, 0.05, 0.012), basic(0x151513), x, y, 0.006, 992);
      add(new THREE.PlaneGeometry(0.02, 0.012), basic(0xffffff, { map: tex(64, 40, (c) => { c.fillStyle = '#c8bfa4'; c.fillRect(0, 0, 64, 40); c.fillStyle = '#111'; c.font = '700 30px monospace'; c.textAlign = 'center'; c.fillText(String(l + 1), 32, 31); }) }), x, y + 0.04, 0.007, 993);
      add(new THREE.PlaneGeometry(0.012, 0.005), basic(0x3aff5a), x, y - 0.033, 0.007, 993).visible = true;
      const piv = new THREE.Group(); piv.position.set(x, y, 0.013); g.add(piv);
      add(new THREE.BoxGeometry(0.009, 0.042, 0.009), basic(0x9a9d98), 0, 0.021, 0, 994, piv);
      add(new THREE.SphereGeometry(0.01, 10, 8), basic(0xc9ab78), 0, 0.044, 0, 995, piv);
      const hit = add(new THREE.BoxGeometry(0.045, 0.08, 0.04), basic(0xffffff, { transparent: true, opacity: 0 }), x, y, 0.02, 996); hit.userData = { l };
      levers.push({ piv, hit, a: -0.8, pend: 0 });
    }
    PN = { g, lamp, levers, open: false, hits: levers.map((lv) => lv.hit), ray: new THREE.Raycaster(), doneT: 0 };
    document.addEventListener('mousedown', onPanelClick, true);
    document.addEventListener('keydown', (e) => { if (!PN || !PN.open) return; if (e.code === 'KeyE' || e.code === 'Escape' || e.code === 'KeyQ') { e.preventDefault(); e.stopPropagation(); T8.closePanel(); } }, true);
  }
  function onPanelClick(e) {
    if (!PN || !PN.open || e.button !== 0) return;
    const cv = EP.world.renderer ? EP.world.renderer.domElement : document.querySelector('canvas'), rc = cv.getBoundingClientRect();
    const v = new THREE.Vector2(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1);
    EP.world.camera.updateMatrixWorld(true); PN.ray.setFromCamera(v, EP.world.camera);
    const hit = PN.ray.intersectObjects(PN.hits, false)[0]; if (!hit) return;
    e.preventDefault(); e.stopPropagation();
    T8.flip(hit.object.userData.l);
  }
  T8.flip = (l) => {
    const S = T8.S(), t = S && S.tw; if (!PN || !t || !t.bo) return; const lv = PN.levers[l];
    if (t.bl & (1 << l)) { EP.audio.click(600, 0.03); return; }
    lv.pend = 0.8; EP.audio.click(1300, 0.04, 0.09); setTimeout(() => EP.audio.click(700, 0.05, 0.12), 90);
    T8.act('tw', 'lv', l);
  };
  function panelTick(S, dt, t, now) {
    if (!PN) return;
    if (PN.open && T8.held() !== 'brkbag') T8.closePanel();
    PN.g.visible = PN.open; if (!PN.open) return;
    // it comes up out of the bag into view
    PN.oa = Math.min(1, (PN.oa || 0) + dt * 4); PN.g.position.y = -0.02 - (1 - EP.smooth(PN.oa)) * 0.3; PN.g.rotation.z = (1 - PN.oa) * 0.4;
    const all = t.bo && t.bl === (1 << NL) - 1;
    PN.lamp.material.color.setHex(all ? 0x3aff5a : 0xff2a1a);
    PN.levers.forEach((lv, l) => {
      lv.pend = Math.max(0, lv.pend - dt); const on = !!(t.bl & (1 << l)) || lv.pend > 0;
      const tgt = on ? 0.8 : -0.8; lv.a = EP.damp(lv.a, tgt, 18, dt); lv.piv.rotation.x = lv.a + (Math.abs(lv.a - tgt) < 0.05 && on ? Math.sin(now * 40) * 0.01 : 0);
    });
    // all four on: a beat to see the green lamp, then it goes back to your hand ready to fit
    if (all) { PN.doneT += dt; if (PN.doneT > 0.9) { T8.closePanel(); EP.fx.toast('Mini breaker on. Walk to a purple spot with a pole in it and press E to fit it.', 'good', 4000); } } else PN.doneT = 0;
  }
  T8.openPanel = () => {
    const S = T8.S(), t = S && S.tw; if (!t) return;
    if (!PN) buildPanel(); if (PN.open) { T8.closePanel(); return; }
    if (!t.bo) { if (!t.bn) { EP.fx.toast('The breaker bag is empty.', 'warn', 2000); return; } T8.act('tw', 'bout'); }
    PN.open = true; PN.oa = 0; PN.doneT = 0; PN.levers.forEach((lv) => { lv.a = -0.8; lv.pend = 0; });
    EP.player.unlock(); EP.player.clearKeys && EP.player.clearKeys(); EP.player.busy = true;
    EP.audio.bagRustle && EP.audio.bagRustle(); EP.audio.metal(null, null, 0.2);
    EP.fx.toast('Click each of the four levers to flick it on. E or Esc: back to your hand.', '', 3500);
  };
  T8.closePanel = () => { if (!PN || !PN.open) return; PN.open = false; PN.g.visible = false; EP.player.busy = false; if (C && C.canLock && C.canLock()) EP.player.lock(); };
  T8.panelOpen = () => !!(PN && PN.open);

  // ---------------------------------------------------------------- effects
  const runners = [];
  T8.fx = (type, x, z) => {
    const Au = EP.audio;
    if (type === 'twgo') { EP.fx.toast('Out of the side door, down the long trail and take the LEFT fork to Kamenka. Kill the three large mutants, then seal all six spots: the pole bag and the breaker bag are on the crate.', 'warn', 8000); return true; }
    if (type === 'twbag') { Au.bagRustle && Au.bagRustle(); return true; }
    if (type === 'twplace') { Au.metal(x, z, 0.4); return true; }
    if (type === 'twarmed') { Au.click(900, 0.05, 0.1); EP.fx.toast('The pole is in. Its tip blinks amber: it needs a mini breaker from the breaker bag.', '', 3500); return true; }
    if (type === 'twlever') { return true; }
    if (type === 'twattach') { Au.metal(x, z, 0.3); return true; }
    if (type === 'twsealed') { Au.chime(); EP.fx.toast('Spot sealed: the tip glows green.', 'good', 2200); return true; }
    if (type === 'twall') { Au.bell(); EP.fx.toast('All six sealed.', 'good', 2500); setTimeout(() => { Au.sting(); EP.fx.radio('Lieutenant Sokolov: Six green lights. Good. Now listen to me: the patrol post north of Kamenka just went quiet. Something big is moving through the trees toward you. Do not fight it. RUN. Back down the trail, through the side door. Now!'); }, 1500); return true; }
    if (type === 'twchase') { (Au.shout ? Au.shout(x, z, 1.7, 75, 1.4) : 0); Au.explosion && Au.explosion(x, z, 0.25); EP.fx.subtitle('Trees crack and fall behind the village. It is coming.', 3.5); EP.player.shake = Math.max(EP.player.shake || 0, 0.4); EP.fx.toast('RUN! Down the trail to the base!', 'bad', 5000); return true; }
    if (type === 'twroar') {
      const v = EP.monsters.script(x, 'roar'); void v; const m = (T8.S() && T8.S().monsters || []).find((q) => q.id === x);
      const mx = m ? m.x : -8, mz = m ? m.z : 30; (Au.shout ? Au.shout(mx, mz, 1.7, 75, 1.4) : 0); setTimeout(() => (Au.shout ? Au.shout(mx, mz, 1.7, 75, 1.4) : 0), 1600);
      EP.player.shake = Math.max(EP.player.shake || 0, 0.7); EP.fx.subtitle('It stops at the wire and roars at you.', 4); return true;
    }
    if (type === 'twturn') { EP.fx.subtitle('Then it turns its back on you and goes back into the trees.', 4); return true; }
    if (type === 'twdone') { Au.bell(); EP.fx.radio('Lieutenant Sokolov: …It is gone. Kamenka is sealed and you are all alive. Back to the window, Post 9: there are still people waiting.'); return true; }
    if (type === 'qzbreach') { Au.siren(); (Au.shout ? Au.shout(x, z, 1.7, 75, 1.4) : 0); EP.fx.toast('They are through the quarantine fence! Some are going for the cells!', 'bad', 5000); return true; }
    if (/^qfree\d$/.test(type)) {
      const n = +type.slice(5), cl = EP.worldExtra.CELLS[x | 0];
      Au.thud(cl ? cl.wallX : 0, cl ? cl.cz : 0, 1); Au.scream(cl ? cl.wallX : 0, cl ? cl.cz : 0);
      EP.fx.toast(n + ' of the quarantined broke out through the hole and ran into the forest. -' + 20 * n + ' coins.', 'bad', 5000);
      if (cl && EP.human) for (let k = 0; k < n; k++) {
        const h = EP.human.build({ coat: [0x5a4a3a, 0x3a4a5a, 0x6a5a4a][k % 3], pants: 0x2a2a2a, skin: 0xd8b8a0, hair: 0x2a2018, name: '' }); EP.world.scene.add(h);
        const path = [[(cl.x0 + cl.x1) / 2, cl.cz + (k - 1) * 0.5], [cl.wallX + cl.side * 0.8, cl.cz + (k - 1) * 0.6], [cl.fenceX + cl.side * 1.5, cl.cz + (k - 1) * 0.8], [cl.fenceX + cl.side * 30, cl.cz + (k - 1) * 4]];
        h.position.set(path[0][0], 0, path[0][1]); runners.push({ h, path, i: 1, wait: k * 0.5 });
      }
      return true;
    }
    return false;
  };
  T8.tickRunners = (dt) => {
    for (let i = runners.length - 1; i >= 0; i--) {
      const r = runners[i]; if (r.wait > 0) { r.wait -= dt; continue; }
      const tg = r.path[r.i], h = r.h; if (!tg) { EP.world.scene.remove(h); runners.splice(i, 1); continue; }
      const dx = tg[0] - h.position.x, dz = tg[1] - h.position.z, d = Math.hypot(dx, dz), sp = 4.2 * dt;
      if (d < sp) { r.i++; continue; } h.position.x += dx / d * sp; h.position.z += dz / d * sp; h.rotation.y = Math.atan2(dx, dz);
      EP.human.animate && EP.human.animate(h, dt, { moving: 1, run: 1 });
    }
  };
  T8.tasks = (S, add) => {
    if (!S || !S.tw || S.tw.s < 2 || !EP.days.get(S.day).town) return;
    const t = S.tw, left = T8.hulksLeft(S), b = t.sp.filter((v, k) => v === 3 && SP[k].t === 'b').length, p = t.sp.filter((v, k) => v === 3 && SP[k].t === 'p').length;
    add(t.s >= 3 || left === 0, 'Kill the large mutants in Kamenka (' + (3 - Math.min(3, left)) + '/3)');
    add(b === 3, 'Black spots: a pole from the pole bag, pressed down (' + b + '/3)');
    add(p === 3, 'Purple spots: a pole, then a mini breaker flicked on and fitted (' + p + '/3)');
    if (t.s >= 3) add(t.s >= 6, 'RUN back down the trail into the base');
  };
  EP.town = T8;
})(window.EP);
