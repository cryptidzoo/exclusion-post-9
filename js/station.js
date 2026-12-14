/* Day 3: the lieutenant shows a KILL, the power dies, and the blood leads to the old power station.
   - The fourth citizen of day 3 is the lieutenant's lesson: he walks into the booth and talks you through the red mark.
   - Then the base goes black: the generator lever is thrown off and two generators are drained. Under UV a blood
     trail runs from the generator shed out of the east gate, down the corridor and on to Lesnoy-3.
   - Lesnoy-3: a sliding gate in the outer fence and another in an inner ring round the station building, each with
     its lever. Three breakers inside the building (the old relay switches 1-3: the switchgear room, the transmitter
     hall and the control room upstairs). With three thrown, the blast door of the bunker behind the building rolls
     open: a long wide hallway with rooms both sides, three of the changed in the dark, and breaker four in the
     middle room on the left.
   - Back at the base: refill the two empty generators, throw the lever, turn on and tune both radios. Then the
     window opens again for the last six citizens. The tenth changes at the glass into a big one that goes for the
     guards and the gate; once it is dead, the block guard reports the three held since yesterday have turned. */
(function (EP) {
  'use strict';
  const S3 = {};
  const BK = { minX: 98, maxX: 118, minZ: 48.5, maxZ: 66 };   // the bunker
  const RING = { minX: 94.5, maxX: 121.5, minZ: 29.3, maxZ: 47.5 };
  const G1 = { x0: 114, x1: 118, z: 22 }, G2 = { x0: 105.2, x1: 108.8, z: RING.minZ };
  const L1 = [112.4, 21.0], L2 = [104.2, 28.5], B4 = [98.45, 57.2], BDOOR = { x0: 107.1, x1: 108.9, z: BK.minZ };
  const GEN_TRAIL = [[10, 17.5], [15, 12], [21, 6], [25.5, 1.5]];
  const inBox = (x, z, b, pad) => { pad = pad || 0; return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad; };
  Object.assign(S3, { BK, RING });
  S3.indoor = (x, z) => inBox(x, z, BK);

  // ---------------------------------------------------------------- build
  let R = null;
  S3.build = function (A) {
    const { M, box, cyl, plane, wallX, wallZ, addCol, DOOR, interact } = A;
    const W = EP.world, scene = W.scene, T = EP.tex, X = EP.worldExtra;
    R = {};
    const conc = M(0x7a7a72, T.make('concrete')), concD = M(0x55554e, T.make('concrete')), steel = M(0x3a3e40, T.make('metal'), { m: 0.6 });
    const sign = (lines, o) => M(0xffffff, T.sign(lines, o));
    const chainM = (len, h) => { const m = new THREE.MeshStandardMaterial({ map: T.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xa8b0a6, metalness: 0.5, roughness: 0.6 }); m.map.repeat.set(len / 1.6, h / 1.6); return m; };
    const fence = (x0, z0, x1, z1, h) => {
      const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.1) return; const alongX = Math.abs(z1 - z0) < 0.01;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h), chainM(len, h)); p.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); if (!alongX) p.rotation.y = Math.PI / 2; scene.add(p);
      for (let k = 0; k <= Math.ceil(len / 2.6); k++) { const t = Math.min(1, k * 2.6 / len); cyl(0.05, 0.05, h + 0.3, steel, x0 + (x1 - x0) * t, (h + 0.3) / 2, z0 + (z1 - z0) * t, 6); }
      if (alongX) addCol(Math.min(x0, x1), Math.max(x0, x1), z0 - 0.1, z0 + 0.1, 'wall'); else addCol(x0 - 0.1, x0 + 0.1, Math.min(z0, z1), Math.max(z0, z1), 'wall');
    };
    // a sliding chain gate on wheels, with a collider that follows it
    const slider = (x0, x1, z, slideBy) => {
      const w = x1 - x0, g = new THREE.Group(); g.position.set((x0 + x1) / 2, 0, z); scene.add(g);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.8), chainM(w, 2.8)); p.position.y = 1.5; g.add(p);
      [-w / 2, w / 2].forEach((x) => box(0.1, 3.0, 0.1, steel, x, 1.5, 0, g)); box(w, 0.1, 0.1, steel, 0, 2.95, 0, g); box(w, 0.1, 0.1, steel, 0, 0.1, 0, g); box(w * 1.08, 0.07, 0.07, steel, 0, 1.5, 0, g).rotation.z = 0.5;
      box(w * 2.1, 0.06, 0.14, steel, (x0 + x1) / 2 + slideBy / 2, 0.03, z);
      const col = addCol(x0, x1, z - 0.15, z + 0.15, 'wall');
      return { g, x: g.position.x, by: slideBy, col, a: 0, x0, x1 };
    };
    const lever = (x, z, ry, label, id, fn) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
      box(0.4, 1.2, 0.3, M(0x5a5a4a, T.make('metal'), { m: 0.4 }), 0, 0.6, 0, g); box(0.42, 0.5, 0.06, M(0xd9b42a), 0, 0.95, 0.16, g);
      const piv = new THREE.Group(); piv.position.set(0, 1.0, 0.2); g.add(piv); cyl(0.025, 0.025, 0.55, EP.world.leverMats().m, 0, 0.27, 0, 6, piv); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), EP.world.leverMats().tip); kn.position.y = 0.55; piv.add(kn); piv.rotation.x = 0.9;
      addCol(x - 0.25, x + 0.25, z - 0.2, z + 0.2, 'furn');
      interact.push({ id, x, y: 1.1, z, r: 2.0, hit: [0.3, 0.4], label, use: fn });
      return piv;
    };
    // ---- the UV trail: from the generator shed, out of the east gate, along the corridor and up to Lesnoy-3
    const bm = new THREE.MeshBasicMaterial({ color: 0x3a5cff, transparent: true, opacity: 0.9, depthWrite: false });
    const trail = new THREE.Group(); scene.add(trail); trail.visible = false; W.psTrail = trail;
    const pts = GEN_TRAIL.concat(X.PS_TRAIL || []), rr = EP.RNG(303);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az);
      for (let t = 0; t < len; t += 0.9 + rr.next() * 0.9) { const k = t / len, d = new THREE.Mesh(new THREE.CircleGeometry(0.08 + rr.next() * 0.16, 7), bm); d.rotation.x = -Math.PI / 2; d.position.set(ax + (bx - ax) * k + (rr.next() - 0.5) * 0.6, 0.035, az + (bz - az) * k + (rr.next() - 0.5) * 0.6); trail.add(d); }
    }
    // and on through the station grounds to the bunker door
    [[116, 24], [114, 27], [109, 28.6], [107.5, 29.8], [104, 30.5]].forEach(([x, z]) => { const d = new THREE.Mesh(new THREE.CircleGeometry(0.22, 7), bm); d.rotation.x = -Math.PI / 2; d.position.set(x, 0.035, z); trail.add(d); });
    { const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 2.2), new THREE.MeshStandardMaterial({ color: 0x3a0808, roughness: 0.3 })); sm.rotation.x = -Math.PI / 2; sm.rotation.z = 0.7; sm.position.set(10.5, 0.03, 17); scene.add(sm); }
    // ---- the dirt path itself
    { const dirt = M(0x4a3e2c, T.make('ground')); const P2 = X.PS_TRAIL || []; for (let i = 0; i < P2.length - 1; i++) { const [ax, az] = P2[i], [bx, bz] = P2[i + 1], len = Math.hypot(bx - ax, bz - az); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.2, len + 1.2), dirt); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(bx - ax, bz - az) + Math.PI; m.position.set((ax + bx) / 2, 0.022, (az + bz) / 2); scene.add(m); } }
    // ---- outer gate and its lever; the inner ring with its own gate and lever
    R.g1 = slider(G1.x0, G1.x1, G1.z, 4.2);
    R.l1 = lever(L1[0], L1[1], Math.PI, () => (S3.S() && S3.S().ps && S3.S().ps.g1 ? 'Close the outer gate' : 'Open the outer gate (lever)'), 'psl1', () => { EP.player.reach('pull'); S3.act('ps', 'l1'); });
    plane(2.8, 0.7, sign(['LESNOY-3 · POWER STATION', 'SUBSTATION No. 2 · DANGER: HIGH VOLTAGE'], { bg: '#d9b42a', fg: '#111', border: '#111', size: 50, size2: 22, gap: 56, w: 768 }), 113.6, 3.2, G1.z - 0.12, Math.PI);
    fence(RING.minX, RING.minZ, G2.x0, RING.minZ, 2.6); fence(G2.x1, RING.minZ, RING.maxX, RING.minZ, 2.6);
    fence(RING.maxX, RING.minZ, RING.maxX, RING.maxZ, 2.6); fence(RING.minX, RING.minZ, RING.minX, RING.maxZ, 2.6);
    fence(RING.minX, RING.maxZ, 106, RING.maxZ, 2.6); fence(110, RING.maxZ, RING.maxX, RING.maxZ, 2.6);
    R.g2 = slider(G2.x0, G2.x1, G2.z, 3.8);
    R.l2 = lever(L2[0], L2[1], Math.PI, () => (S3.S() && S3.S().ps && S3.S().ps.g2 ? 'Close the inner gate' : 'Open the inner gate (lever)'), 'psl2', () => { EP.player.reach('pull'); S3.act('ps', 'l2'); });
    // ---- the bunker: dug into an earth mound, a blast door, a long wide hallway and three rooms each side
    const H = 3.0, wIn = M(0x6a6a62, T.make('concrete')), D = (a, b) => DOOR(a, b);
    wallZ(BK.minZ, BK.minX, BK.maxX, H, 0.4, conc, [D(BDOOR.x0, BDOOR.x1)]);
    wallZ(BK.maxZ, BK.minX, BK.maxX, H, 0.4, conc);
    wallX(BK.minX, BK.minZ, BK.maxZ, H, 0.4, conc); wallX(BK.maxX, BK.minZ, BK.maxZ, H, 0.4, conc);
    const rz = [BK.minZ, 54.3, 60.1, BK.maxZ];
    [106, 110].forEach((x) => wallX(x, BK.minZ, BK.maxZ, H, 0.25, wIn, [D(50.6, 52.0), D(56.5, 57.9), D(62.3, 63.7)]));
    [54.3, 60.1].forEach((z) => { wallZ(z, BK.minX, 106, H, 0.25, wIn); wallZ(z, 110, BK.maxX, H, 0.25, wIn); });
    { const f = new THREE.Mesh(new THREE.PlaneGeometry(BK.maxX - BK.minX, BK.maxZ - BK.minZ), M(0x4a4a44, T.make('concrete'))); f.rotation.x = -Math.PI / 2; f.position.set((BK.minX + BK.maxX) / 2, 0.015, (BK.minZ + BK.maxZ) / 2); scene.add(f); }
    box(BK.maxX - BK.minX + 0.6, 0.3, BK.maxZ - BK.minZ + 0.6, concD, (BK.minX + BK.maxX) / 2, H + 0.15, (BK.minZ + BK.maxZ) / 2);
    // the mound over it
    { const earth = M(0x3e3a2a, T.make('ground')); const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), earth); m.scale.set((BK.maxX - BK.minX) * 0.62, 2.2, (BK.maxZ - BK.minZ) * 0.66); m.position.set((BK.minX + BK.maxX) / 2, H + 0.1, (BK.minZ + BK.maxZ) / 2 + 0.4); scene.add(m);
      [[BK.minX - 1.6, 0.5], [BK.maxX + 1.6, -0.5]].forEach(([x, rz2]) => { const s2 = box(3.2, 3.4, BK.maxZ - BK.minZ + 1, earth, x, 1.2, (BK.minZ + BK.maxZ) / 2); s2.rotation.z = rz2; }); }
    // the blast door: steel, rolls aside into the wall
    { const g = new THREE.Group(); g.position.set((BDOOR.x0 + BDOOR.x1) / 2, 0, BDOOR.z - 0.05); scene.add(g); const dw = BDOOR.x1 - BDOOR.x0;
      box(dw, 2.4, 0.22, M(0x4a5048, T.make('metal'), { m: 0.6 }), 0, 1.2, 0, g); for (let k = 0; k < 4; k++) box(dw * 0.96, 0.06, 0.26, steel, 0, 0.35 + k * 0.55, 0, g); box(0.16, 0.5, 0.06, M(0xd9b42a), dw * 0.32, 1.2, -0.14, g);
      const lamp = cyl(0.08, 0.08, 0.1, M(0x3a0a0a, null, { e: 0xff2a1a, ei: 1.5 }), (BDOOR.x0 + BDOOR.x1) / 2, 2.75, BDOOR.z - 0.3, 10); lamp.rotation.x = Math.PI / 2;
      R.bd = { g, x: g.position.x, col: addCol(BDOOR.x0, BDOOR.x1, BDOOR.z - 0.25, BDOOR.z + 0.15, 'wall'), a: 0, lamp };
      plane(2.0, 0.5, sign(['SHELTER · BREAKER 4', 'OPENS WITH 1-2-3'], { bg: '#c8bfa4', border: '#3a1a1a', size: 50, size2: 26, gap: 52 }), 108, 3.35, BK.minZ - 0.22, Math.PI); }
    // dim red emergency lamps down the hall; rubble, beds, crates in the rooms
    R.em = [];
    for (let z = 50; z < BK.maxZ; z += 4) { const l = box(0.25, 0.1, 0.12, M(0x2a0a08, null, { e: 0xff3a1a, ei: 0.25 }), 108, H - 0.12, z); R.em.push(l); }
    [[100, 50.5], [103.5, 52.5], [113, 50.4], [116, 53], [101, 62.5], [104.5, 64.5], [112.5, 62], [116.5, 64.8]].forEach(([x, z], k) => { const c = box(1.0, 0.7 + (k % 3) * 0.2, 0.8, M(k % 2 ? 0x4a3a2a : 0x3a4030, T.make(k % 2 ? 'planks' : 'metal')), x, 0.4, z); c.rotation.y = k * 0.7; addCol(x - 0.5, x + 0.5, z - 0.45, z + 0.45, 'furn'); });
    [[112.5, 57.2], [116.2, 57.2]].forEach(([x, z]) => { box(0.9, 0.45, 2.0, M(0x5a5a52, T.make('metal')), x, 0.25, z); box(0.8, 0.12, 1.8, M(0x6a6050), x, 0.52, z); addCol(x - 0.45, x + 0.45, z - 1.0, z + 1.0, 'furn'); });
    // breaker four: a tall cabinet in the middle room on the left
    { const g = new THREE.Group(); g.position.set(B4[0], 0, B4[1]); g.rotation.y = Math.PI / 2; scene.add(g);
      box(1.2, 2.1, 0.5, M(0x5a6a5a, T.make('metal'), { m: 0.5 }), 0, 1.05, 0, g); box(0.9, 0.5, 0.04, M(0xd9b42a), 0, 1.75, 0.26, g);
      const np = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), sign(['4'], { size: 150, w: 256, h: 170, bg: '#d9b42a', border: '#111' })); np.position.set(0, 1.76, 0.285); g.add(np);
      const piv = new THREE.Group(); piv.position.set(0, 1.1, 0.27); g.add(piv); box(0.08, 0.5, 0.08, M(0x1a1a1a), 0, 0.25, 0, piv); piv.rotation.x = 2.3;
      const lamp = cyl(0.04, 0.04, 0.04, M(0x200a08, null, { e: 0xff2a1a, ei: 1.2 }), 0.4, 1.4, 0.28, 8, g); lamp.rotation.x = Math.PI / 2;
      addCol(B4[0] - 0.3, B4[0] + 0.3, B4[1] - 0.65, B4[1] + 0.65, 'furn'); R.b4 = { piv, lamp };
      interact.push({ id: 'psb4', x: B4[0] + 0.35, y: 1.2, z: B4[1], r: 2.0, hit: [0.4, 0.5], label: () => { const s = S3.S(); return s && s.ps && (s.ps.b & 8) ? 'Breaker 4 is on' : 'Throw breaker 4'; }, use: () => { EP.player.reach('pull'); S3.act('ps', 'b4'); } }); }
  };

  // ---------------------------------------------------------------- host
  let A = null; S3.bind = (api) => { A = api; };
  const fresh = () => ({ s: 0, g1: 0, g2: 0, b: 0, bd: 0 });
  S3.ensure = (w) => { if (!w.ps) w.ps = fresh(); return w.ps; };
  const near = (w, x, z, r) => A.players().some((p) => p.alive && EP.dist2(p.x, p.z, x, z) < r);
  S3.onBrief = (w) => { w.ps = fresh(); };
  S3.active = (w) => !!(w.ps && w.ps.s >= 1 && w.ps.s < 5);
  S3.tick = (w, dt, H) => {
    if (EP.rb || w.day !== 3 || w.ph !== 'day') return; // day 3 now goes to the radio base (radiobase.js)
    const ps = S3.ensure(w), f = w.flags;
    // the lieutenant's lesson on the fourth citizen
    if (!f.kd && w.vi === 3 && w.vs === 'window') { f.kd = 1; w.sc = 'kd1'; w.scT = 0; H.ltSpawn(w, 6.7, -2.2); H.ltGo(w, [[-16.8, 3.15]]); }
    if (w.sc === 'kd1' && H.ltArrived(w)) { H.setDoor(w, 'booth', true); w.escOpen.booth = 1; w.sc = 'kd2'; w.scT = 0; H.ltGo(w, [[-19.6, 3.15], [-24.2, 3.4]]); }
    else if (w.sc === 'kd2' && H.ltArrived(w)) { w.sc = 'kd3'; w.scT = 0; A.fx('lt:kill1', w.lt.x, w.lt.z); }
    else if (w.sc === 'kd3') { w.lt.ry = -Math.PI / 2; if (w.scT > 9 && !f.kd2) { f.kd2 = 1; A.fx('lt:kill2', w.lt.x, w.lt.z); } if (w.vi >= 4) { w.sc = 'kd4'; w.scT = 0; A.fx('lt:kill3', w.lt.x, w.lt.z); } }
    else if (w.sc === 'kd4' && w.scT > 5) { w.sc = 'kd5'; H.ltGo(w, [[-19.6, 3.15], [-16.6, 3.15]]); }
    else if (w.sc === 'kd5' && H.ltArrived(w)) { H.setDoor(w, 'booth', false); delete w.escOpen.booth; w.sc = 'kd6'; w.scT = 0; H.ltGo(w, [[6.7, -2.2]]); }
    else if (w.sc === 'kd6' && w.scT > 4) {
      if (H.ltArrived(w)) w.lt = null;
      // the lights die: the lever is thrown off and two of the generators are drained
      w.sc = ''; ps.s = 2; w.lever = 0; w.fuel[0] = 0; w.fuel[1] = 0; w.radio = [0, 0]; w.lock = [0, 0]; A.fx('psout', 0, 0);
    }
    if (w.sc === 'kd6' && H.ltArrived(w)) w.lt = null;
    // the station's breakers come from the relay switches 1-3; with all three the bunker door opens
    if (ps.s === 2 && (ps.b & 7) === 7) {
      ps.s = 3; ps.bd = 1; A.fx('psbunker', 108, BK.minZ);
      [[102, 57.5], [108, 60], [114, 51.5]].forEach(([x, z]) => EP.monsters.spawn(w, 'mutant', x, z, { home: [x, z] }));
    }
    // back at the base: two generators filled, the lever, both radios online
    if (ps.s === 4 && w.fuel[0] > 40 && w.fuel[1] > 40 && w.lever && w.radio[0] && w.radio[1] && w.lock[0] && w.lock[1]) { ps.s = 5; A.fx('psdone', 0, 0); }
    // the tenth citizen changes at the glass into a big one that goes for the guards and the gate
    if (ps.s >= 5 && !f.big && w.vi === 9 && w.vs === 'none' && !w.sc) {
      f.big = 1; w.vi = 10; const m = EP.monsters.spawn(w, 'tank', -27.6, 0.4); m.ry = Math.PI / 2; f.bigId = m.id; w.sc = 'd3big'; w.scT = 0; A.fx('d3big', -27, 0);
    }
    if (w.sc === 'd3big' && w.scT > 3 && !w.monsters.some((m) => m.id === f.bigId && m.st !== 2 && !m.gone)) {
      // the block guard on the radio: the three held since yesterday have turned
      w.sc = 'd3turn'; w.scT = 0; A.fx('d3turn', -19.5, 26);
      const fill = w.cell.filter((c) => c.filler).slice(0, 3); w.cell = w.cell.filter((c) => !fill.includes(c));
      for (let k = 0; k < 3; k++) { const m = EP.monsters.spawn(w, 'mutant', -21 + k * 1.5, 25.8); if (m) { m.zone = 1; m.st = 0; } }
    }
    if (w.sc === 'd3turn' && w.scT > 3 && !w.monsters.some((m) => m.zone && m.st !== 2 && !m.gone)) { w.sc = ''; A.fx('d3clear', -19.5, 26); }
  };
  S3.holdDay = (w) => !EP.rb && w.day === 3 && !!((w.ps && w.ps.s >= 1 && w.ps.s < 5) || w.sc === 'd3big' || w.sc === 'd3turn' || (w.sc && w.sc.indexOf('kd') === 0));
  S3.buzzBlocked = (w) => (EP.rb || w.day !== 3 ? '' : w.sc && w.sc.indexOf('kd') === 0 && w.sc !== 'kd3' ? 'scene' : w.ps && w.ps.s >= 2 && w.ps.s < 5 ? 'power' : w.sc === 'd3big' ? 'winatk' : w.sc === 'd3turn' ? 'turned' : '');
  // the station's switches: during the trip the relay switches 1-3 are its breakers
  S3.rcsw = (w, i) => { const ps = w.ps; if (EP.rb || !ps || w.day !== 3 || ps.s < 2 || ps.s > 3 || i > 2) return false; if (!(ps.b & (1 << i))) { ps.b |= 1 << i; w.rc.sw[i] = 1; A.fx('psbrk' + i, 0, 0); } return true; };
  S3.action = (w, peer, a) => {
    const ps = S3.ensure(w), sub = a[2];
    if (sub === 'l1') { if (!EP.rb && w.day === 3 && ps.s < 2) { A.fx('pslocked', 0, 0); return; } ps.g1 = ps.g1 ? 0 : 1; A.fx(ps.g1 ? 'psgate' : 'psgateshut', 116, 22); return; }
    if (sub === 'l2') { if (!EP.rb && w.day === 3 && ps.s < 2) { A.fx('pslocked', 0, 0); return; } ps.g2 = ps.g2 ? 0 : 1; A.fx(ps.g2 ? 'psgate' : 'psgateshut', 107, RING.minZ); return; }
    if (sub === 'b4') { if (!ps.bd || ps.s !== 3) return; ps.b |= 8; ps.s = 4; A.fx('pson', B4[0], B4[1]); return; }
  };
  S3.pack = (w) => { const ps = S3.ensure(w); return [ps.s, ps.g1, ps.g2, ps.b, ps.bd]; };
  S3.unpack = (k) => (Array.isArray(k) ? { s: k[0], g1: k[1], g2: k[2], b: k[3], bd: k[4] } : fresh());

  // ---------------------------------------------------------------- client
  let C = null; S3.bindClient = (c) => { C = c; }; S3.S = () => (C ? C.S() : null); S3.act = (...a) => { if (C) C.act(...a); };
  S3.update = (S, dt, uvOn) => {
    if (!R || !S) return; const ps = S.ps || fresh();
    const slide = (o, open) => { o.a = EP.damp(o.a, open ? 1 : 0, 1.4, dt); o.g.position.x = o.x + o.a * o.by; o.col.on = o.a < 0.7; };
    slide(R.g1, ps.g1); slide(R.g2, ps.g2);
    R.l1.rotation.x = EP.damp(R.l1.rotation.x, ps.g1 ? -0.9 : 0.9, 8, dt); R.l2.rotation.x = EP.damp(R.l2.rotation.x, ps.g2 ? -0.9 : 0.9, 8, dt);
    R.bd.a = EP.damp(R.bd.a, ps.bd ? 1 : 0, 0.8, dt); R.bd.g.position.x = R.bd.x - R.bd.a * 1.9; R.bd.col.on = R.bd.a < 0.6;
    R.bd.lamp.material.emissive.setHex(ps.bd ? 0x3aff3a : 0xff2a1a);
    const on = !!(ps.b & 8); R.b4.piv.rotation.x = EP.damp(R.b4.piv.rotation.x, on ? 0.4 : 2.3, 8, dt); R.b4.lamp.material.emissive.setHex(on ? 0x3aff3a : 0xff2a1a);
    const fl = 0.18 + (Math.sin(performance.now() / 130) > 0.6 ? 0.2 : 0); R.em.forEach((l) => { l.material.emissiveIntensity = on ? 1.2 : fl; });
    if (EP.world.psTrail) EP.world.psTrail.visible = !!uvOn && S.day === 3 && ps.s >= 2 && ps.s < 4;
  };
  S3.fx = (type, x, z) => {
    const Au = EP.audio;
    if (type === 'psout') { Au.explosion && Au.explosion(10, 17, 0.4); Au.siren && Au.siren(); EP.fx.subtitle('Every light in the base dies at once.', 4); setTimeout(() => EP.fx.radio('Lieutenant Sokolov: Dark. All of it. The lever is thrown and two of the generators are bled dry: somebody did this. Look at the shed with your UV lamp. Whatever bled there walked out of the east gate toward Lesnoy-3, the old power station. Follow it. Our line runs through that station: no station, no light.'), 1800); EP.fx.toast('Blackout. Switch your flashlight to UV (F, then U) and follow the blood from the generator shed.', 'bad', 7000); return true; }
    if (type === 'pslocked') { EP.fx.toast('The lever is dead: nothing to open yet.', '', 1800); return true; }
    if (type === 'psgate' || type === 'psgateshut') { Au.conveyor(x, z, 2.0); Au.lever && Au.lever(); return true; }
    if (type.indexOf('psbrk') === 0) { Au.bigSwitch(true); Au.clunk(); EP.fx.toast('Station breaker ' + (+type.slice(5) + 1) + ' thrown.', 'good', 2200); return true; }
    if (type === 'psbunker') { Au.conveyor(x, z, 3.0); Au.growl(x, z + 6, 1, 1.1, 2); EP.fx.toast('Three breakers: somewhere behind the building a heavy door rolls open. The bunker. Breaker 4 is down there.', 'warn', 6000); return true; }
    if (type === 'pson') { Au.bigSwitch(true); Au.hum && Au.hum(); EP.fx.radio('Lieutenant Sokolov: I see current on the line! Good. Now come home: the two empty generators need fuel, the lever needs throwing, and both radios need tuning. Then we open the window again.'); return true; }
    if (type === 'psdone') { Au.chime(); EP.fx.toast('Power and radios back. The window opens again: six more citizens today.', 'good', 5000); return true; }
    if (type === 'd3big') { Au.sting(); Au.glassHit && Au.glassHit(x, z); Au.growl(x, z, 14, 1.4, 3); EP.fx.subtitle('The last one at the glass doubles over, and keeps growing.', 4); EP.fx.toast('It is out in the lane, going for the guards and the gate. Kill it!', 'bad', 5000); return true; }
    if (type === 'd3turn') { Au.radio && Au.radio(1.0); EP.fx.radio('Block guard: Post 9! The three we have held since yesterday: they have turned! They are loose in the quarantine yard. Put them down and bag them!'); Au.scream && Au.scream(x, z); return true; }
    if (type === 'd3clear') { EP.fx.toast('The block is quiet. Bag the bodies, then end the day.', '', 4000); return true; }
    return false;
  };
  S3.tasks = (S, add) => {
    if (!S || S.day !== 3 || !S.ps || !S.ps.s) return;
    const ps = S.ps;
    if (ps.s >= 2) { add(ps.s >= 3 || (ps.b & 7) === 7 || !!ps.g1, 'Follow the blood (UV) to the Lesnoy-3 power station'); add(!!ps.g1 && !!ps.g2, 'Open both station gates (a lever each)'); add((ps.b & 7) === 7, 'Throw breakers 1-3 in the station (' + [0, 1, 2].filter((i) => ps.b & (1 << i)).length + '/3)'); }
    if (ps.s >= 3) add(!!(ps.b & 8), 'Breaker 4: in the bunker, middle room on the left');
    if (ps.s >= 4) { add(S.fuel[0] > 40 && S.fuel[1] > 40, 'Fill the two empty generators (jerry cans)'); add(!!S.lever, 'Throw the generator lever'); add(!!(S.radio[0] && S.radio[1] && S.lock[0] && S.lock[1]), 'Turn on and tune both radios'); }
  };
  EP.ps = S3;
})(window.EP);
