/* New parts of the map, built into the world's scene with its helpers:
   - the quarantine complex on the checkpoint side, north of the yard: a fenced hallway along the
     outside of the west fence (yard gate in, a lane gate down to the citizen at the window), a fenced
     zone with a motorised gate, and a two-storey concrete block. Downstairs the guard station (food
     on the desks, two guards, the kennel desk) and five barred cells of five seats; upstairs the
     block store and the works room. Its own power: a generator with a lever and a fuel pump on the
     west side, a power room with two breakers and a radio on the east side.
   - the dumpster in the yard and the trash-bag bin in the booth.
   - the second guard barracks (built when bought), the mail gate in the east fence with lockers and a
     contraband cage, the small door in the south fence, a blood trail that glows only in UV light, the
     clearing, the dropped pistol and the empty village of Kamenka.
   - the Volkovo grid substation in the forest north-east: a large concrete complex on a raised
     platform reached by wide stairs, with turbines, valves, a control room and a master switch. */
(function (EP) {
  'use strict';
  const X = {};
  const UY = 3.0;
  // quarantine complex (checkpoint side, north of the yard)
  const HALL = { minX: -28, maxX: -26, minZ: 6.4, maxZ: 24 };
  const ZONE = { minX: -28, maxX: -10, minZ: 24, maxZ: 62 };
  const QB = { minX: -25, maxX: -14, minZ: 28, maxZ: 57.33 };
  const PROOM = { minX: -12.9, maxX: -10.35, minZ: 38, maxZ: 42 };
  const RAMP3 = { minX: -17.6, maxX: -14.6, minZ: 36.4, maxZ: 41.25 };
  const STATION_Z = 36, CORR = { x0: -21, x1: -18 }, UPG_Z = 52, ROW = 16 / 3;
  // grid substation
  const GP = { minX: 64, maxX: 104, minZ: -82, maxZ: -46 }, GH = 1.4;
  const GSTAIR = { minX: 79, maxX: 89, minZ: -46, maxZ: -41.5 };
  const GB = { minX: 68, maxX: 100, minZ: -78, maxZ: -52 };
  // the grid path leaves the east gate down the corridor between the mail lane and the motor pool
  const GRID_PATH = [[30, 1], [50, 1], [56.5, -1], [58.5, -12], [60, -24], [70, -32], [84, -40]]; // round the walled vehicle apron
  // day 3: the blood trail from the east gate to the old power station (Lesnoy-3)
  const PS_TRAIL = [[27, 1], [52, 1.5], [74, 2.5], [95, 9], [112, 8], [116, 23]];
  // the Lesnoy-3 radio relay complex, south of the forest road (day 6): a two-storey relay station,
  // a generator hall, a lattice mast and dishes inside a fence, five power switches to throw
  const RC = { minX: 92, maxX: 140, minZ: 22, maxZ: 70 };
  const MB = { minX: 98, maxX: 118, minZ: 30, maxZ: 44 }, MBH = 3.2;
  const RCR = { minX: 105.4, maxX: 107.6, minZ: 34.4, maxZ: 41.2 };
  const GENH = { minX: 124, maxX: 136, minZ: 28, maxZ: 38 };
  const RC_ROAD = [[112, 8], [116, 23]];
  const MAST = [124, 57];
  // the forest trail: out of the side door, a long dirt track between two planted rows of pines to a fork; the right
  // branch (west) is the old patrol route (day 2: the dead guards far down it, the pack, the empty hamlet of Ozerki),
  // the left branch (east) runs up to Kamenka (day 8)
  const TRUNK = [[-8, 22.8], [-7.2, 30], [-4.5, 40], [-1.5, 52], [0, 66], [1, 82], [2, 100], [3, 118], [3, 134]];
  const FORK = [3, 139];
  const RIGHT = [[3, 139], [-3, 150], [-9, 161], [-13.5, 173], [-16.5, 186], [-18.5, 199], [-19.5, 213], [-20, 227]];
  const LEFT = [[3, 139], [12, 150], [22, 162], [32, 174], [42, 186], [50, 196], [56, 201]];
  const HAMLET = { x: -21, z: 241 };
  const TRAIL = TRUNK.concat(RIGHT).concat([[HAMLET.x + 0.5, HAMLET.z - 9]]);
  const VILLAGE = { x: 60, z: 215 };
  X.RC = RC; X.MB = MB; X.GENH = GENH; X.MAST = MAST; X.RC_C = [(RC.minX + RC.maxX) / 2, (RC.minZ + RC.maxZ) / 2];
  X.HALL = HALL; X.ZONE = ZONE; X.QB = QB; X.PROOM = PROOM; X.RAMP3 = RAMP3; X.GP = GP; X.GB = GB; X.VILLAGE = VILLAGE; X.TRAIL = TRAIL;
  X.TRUNK = TRUNK; X.RIGHT = RIGHT; X.LEFT = LEFT; X.HAMLET = HAMLET; X.TRAIL_K = TRUNK.concat(LEFT);
  X.DEAD = [[-15.2, 181.2, 2.4, 0.3], [-18.9, 191.5, -0.8, -0.2]];
  X.CLEARING = [-19, 204]; X.PISTOL = [-14.5, 182.4]; X.SIDE_DOOR = [-8, 22]; X.PISTOL2 = [-18.1, 192.8]; X.PS_TRAIL = PS_TRAIL; X.FORK = FORK; X.GRID_PATH = GRID_PATH;
  // five cells of five: three on the west side of the corridor, two on the east (the stairs take the third slot)
  X.CELLS = [];
  [[0, 36, 36 + ROW], [0, 36 + ROW, 36 + 2 * ROW], [0, 36 + 2 * ROW, UPG_Z], [1, 36 + ROW, 36 + 2 * ROW], [1, 36 + 2 * ROW, UPG_Z]].forEach(([east, z0, z1], c) => {
    const x0 = east ? CORR.x1 : QB.minX, x1 = east ? QB.maxX : CORR.x0, cz = (z0 + z1) / 2, front = east ? CORR.x1 : CORR.x0, s1 = east ? 1 : -1;
    const back = east ? x1 - 0.5 : x0 + 0.5, chairX = east ? x0 + 1.6 : x1 - 1.6, face = east ? -Math.PI / 2 : Math.PI / 2;
    const seats = [[back, cz - 1.45, face], [back, cz, face], [back, cz + 1.45, face], [chairX, z0 + 0.7, 0], [chairX, z1 - 0.7, Math.PI]];
    X.CELLS.push({ c, east, x0, x1, z0, z1, cz, front, door: [front - s1 * 0.9, cz], inside: [front + s1 * 0.8, cz], seats, wallX: east ? QB.maxX : QB.minX, side: east ? 1 : -1, fenceX: east ? ZONE.maxX : ZONE.minX });
  });
  X.SEATS = []; X.CELLS.forEach((cl) => cl.seats.forEach((st) => X.SEATS.push(st)));
  X.cellOf = (seat) => X.CELLS[Math.max(0, Math.floor(seat / 5)) % 5];
  // escort routes: base -> lane (where the citizen waits outside the window) -> hallway -> zone -> block
  X.TO_GATE = [[-16, 6], [-22, 8], [-23, 16], [-24.8, 16], [-27, 16], [-27, 7.4], [-27, 5.4], [-27.3, 3.4]];
  X.TO_BLOCK = [[-27, 5.4], [-27, 12], [-27, 22.6], [-27, 25.2], [-22.5, 26.6], [-19.5, 27.2], [-19.5, 29.6], [-19.5, 35.6]];
  X.TO_CELL = (seat) => { const cl = X.cellOf(seat); return X.TO_BLOCK.concat([[-19.5, cl.cz]]); };
  X.ENTER = (seat) => { const cl = X.cellOf(seat), st = X.SEATS[Math.max(0, seat) % X.SEATS.length]; return [[cl.front + (cl.east ? 0.3 : -0.3), cl.cz], cl.inside.slice(), [st[0], st[1]]]; };
  X.AUTO_GATES = [['lgate', -27, 6.4], ['zgate', -27, 24]];
  X.ROUTE_DOORS = [['gate', -26, 16], ['lgate', -27, 6.4], ['zgate', -27, 24], ['qdoor', -19.5, 28]].concat(X.CELLS.map((cl) => ['qcell' + cl.c, cl.front, cl.cz]));
  X.BREAKOUT = [-31, 38];
  X.KENNEL = [-16.0, 31.3];
  X.SGUARD_POSTS = [[-21.6, 35.2], [-17.9, 29.2]];
  X.DUMPSTER = [-21.5, 20.9];
  X.BAGBIN = [-19.1, -4.25];
  X.QGEN = [-26.75, 32.6]; X.QLEVER = [-26.6, 29.9]; X.QPUMP = [-27.0, 35.3];
  X.FOOD = [[-23.85, 31.0], [-22.95, 31.0], [-23.85, 33.4], [-22.95, 33.4]];
  // the loop the block guards walk around the outside of the block, inside the zone fence
  X.QPATROL = [[-19.5, 26.2], [-25.65, 26.6], [-25.65, 45], [-25.65, 59.5], [-19.5, 59.6], [-13.4, 59.5], [-13.4, 45], [-13.4, 35], [-12.6, 26.6]];
  X.ZONE_C = [(ZONE.minX + ZONE.maxX) / 2, (ZONE.minZ + ZONE.maxZ) / 2];
  // where the mega mutant comes from: out on the road to the west, or the trees to the east
  X.MEGA_SPAWN = (east) => (east ? [10, 50] : [-48, 46]);
  X.MAIL_DROP = [22.4, 8];
  X.LOCKER_POS = []; // filled in build
  X.CONTRA = [18.4, 4.6];
  X.BARR2 = { minX: -16, maxX: -9, minZ: -20.5, maxZ: -14.5 };

  function inBox(x, z, b, p) { p = p || 0; return x > b.minX - p && x < b.maxX + p && z > b.minZ - p && z < b.maxZ + p; }
  function segDist(x, z, pts) {
    let best = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = (bx - ax) ** 2 + (bz - az) ** 2;
      const t = EP.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, 0, 1);
      best = Math.min(best, EP.dist2(x, z, ax + (bx - ax) * t, az + (bz - az) * t));
    }
    return best;
  }
  // trees and rocks stay out of these places
  /* the long concrete wall is closed at both ends: on the west it turns north and then east to the hallway, walling in
     the lab and the check lane, with a chain-link gate where the road comes in; on the east it walls in the vehicle
     apron outside the motor pool, with a chain-link vehicle gate for the jeeps */
  X.WALL_W = [[-52, -22], [-52, 12], [-34.4, 12]]; X.WALL_W2 = []; X.ROADGATE = { x0: -34.4, x1: -28.4, z: 12, west: true };   // ends short of the fenced hallway (x -28..-26)
  X.WALL_E = [[52, -22], [52, -17.6]]; X.WALL_E2 = [[52, -7.4], [52, -3], [47.4, -3]]; X.APRONGATE = { x: 52, z0: -17.6, z1: -7.4 };
  X.WALLED = { minX: -52, maxX: -28.4, minZ: -22, maxZ: 12 };
  X.clear = (x, z) => inBox(x, z, X.WALLED, 1.5) || segDist(x, z, X.WALL_E) < 2 || segDist(x, z, X.WALL_E2) < 2 || inBox(x, z, { minX: 47, maxX: 52.5, minZ: -22, maxZ: -2.5 }) || (EP.lab && EP.lab.clear(x, z)) || (EP.veh && EP.veh.clear(x, z)) || (EP.town && EP.town.clear(x, z)) || (EP.rb && EP.rb.clear(x, z)) || inBox(x, z, ZONE, 6) || segDist(x, z, TRUNK) < 3.0 || segDist(x, z, RIGHT) < 3.0 || segDist(x, z, LEFT) < 3.0 || EP.dist2(x, z, FORK[0], FORK[1]) < 6.5 || EP.dist2(x, z, HAMLET.x, HAMLET.z) < 40 || segDist(x, z, PS_TRAIL) < 3.2 || EP.dist2(x, z, VILLAGE.x, VILLAGE.z) < 22 || inBox(x, z, GP, 8) || segDist(x, z, GRID_PATH) < 4 || inBox(x, z, RC, 8) || segDist(x, z, RC_ROAD) < 4;
  X.indoor = (x, z) => (EP.lab && EP.lab.indoor(x, z)) || (EP.rb && EP.rb.indoor(x, z)) || inBox(x, z, QB) || inBox(x, z, PROOM) || inBox(x, z, GB) || inBox(x, z, X.BARR2) || inBox(x, z, MB) || inBox(x, z, GENH);
  // rooms for walking between doorways (dogs, guards, the lieutenant)
  X.room = (x, z) => {
    if (EP.lab) { const lr = EP.lab.room(x, z); if (lr) return lr; }
    if (inBox(x, z, MB)) return x < 105 ? 'rcsw' : x > 108 ? 'rctx' : 'rchall';
    if (inBox(x, z, GENH)) return 'rcgen';
    if (inBox(x, z, HALL)) return 'hall';
    if (inBox(x, z, PROOM)) return 'qpower';
    if (inBox(x, z, QB)) {
      if (z > UPG_Z) return 'qupg';
      if (z < STATION_Z || (x > CORR.x1 && z < 36 + ROW)) return 'qstation';
      if (x > CORR.x0 && x < CORR.x1) return 'qcorr';
      for (const cl of X.CELLS) if (x > cl.x0 && x < cl.x1 && z > cl.z0 && z < cl.z1) return 'qcell' + cl.c;
      return 'qcorr';
    }
    if (inBox(x, z, ZONE)) return 'qzone';
    return null;
  };
  // floor height: the stairs in the quarantine block, its upper floor, and the substation platform
  X.height = (x, z, y) => {
    if (EP.lab) { const lh = EP.lab.height(x, z, y); if (lh != null) return lh; }
    if (EP.rb && EP.rb.height) { const rh = EP.rb.height(x, z, y); if (rh != null) return rh; }
    if (inBox(x, z, RCR)) return EP.clamp(MBH * (z - RCR.minZ) / (RCR.maxZ - 0.15 - RCR.minZ), 0, MBH);
    if (inBox(x, z, MB, 0.4) && y != null && y > 1.5) return MBH;
    if (inBox(x, z, RAMP3)) return EP.clamp(UY * (z - RAMP3.minZ) / (RAMP3.maxZ - 0.15 - RAMP3.minZ), 0, UY);
    if (inBox(x, z, QB) && y != null && y > 1.5) return UY;
    if (inBox(x, z, GSTAIR)) return EP.clamp(GH * (GSTAIR.maxZ - z) / (GSTAIR.maxZ - GSTAIR.minZ), 0, GH);
    if (inBox(x, z, GP)) return GH;
    return null;
  };

  X.build = function (A) {
    const { M, box, cyl, plane, wallX, wallZ, addCol, makeDoor, makeSegment, DOOR, WIN, interact, inst } = A;
    const G = A.geos();
    const W = EP.world, scene = W.scene;
    const conc = M(0x7a7a70, EP.tex.make('concrete')), concD = M(0x5e5e56, EP.tex.make('concrete')), metal = M(0x4a5048, EP.tex.make('metal'), { m: 0.5 });
    const wood = M(0x5a432c, EP.tex.make('planks')), tiles = M(0xffffff, EP.tex.make('tiles')), planks = M(0xffffff, EP.tex.make('planks'));
    const chainMat = (rx, ry) => { const m = new THREE.MeshStandardMaterial({ map: EP.tex.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xa8b0a6, metalness: 0.5, roughness: 0.6 }); m.map.repeat.set(rx, ry); m.map.needsUpdate = true; return m; };
    const floor = (w, d, mat, x, y, z) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); f.rotation.x = -Math.PI / 2; f.position.set(x, y, z); scene.add(f); return f; };
    const sign = (lines, o) => M(0xffffff, EP.tex.sign(lines, o));
    function fenceRun(x0, z0, x1, z1, h, col, kind, noCoil) {
      const len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(z1 - z0) < 0.01;
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h), chainMat(len / 1.6, h / 1.6)); p.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); if (!along) p.rotation.y = Math.PI / 2; scene.add(p);
      for (let k = 0; k <= Math.ceil(len / 3); k++) { const t = Math.min(1, k * 3 / len); inst('qpost', G.post, G.mats.post, x0 + (x1 - x0) * t, 1.55 * h / 3.1, z0 + (z1 - z0) * t, 0, 0, 0, 1, h / 3.1, 1); }
      if (!noCoil) for (let t = 0.2; t < len; t += 0.42) inst('coil', G.coil, G.mats.wire, x0 + (x1 - x0) * t / len, h + 0.15, z0 + (z1 - z0) * t / len, 0, along ? Math.PI / 2 : 0, 0);
      if (col !== false) { if (along) addCol(Math.min(x0, x1), Math.max(x0, x1), z0 - 0.1, z0 + 0.1, kind || 'wall'); else addCol(x0 - 0.1, x0 + 0.1, Math.min(z0, z1), Math.max(z0, z1), kind || 'wall'); }
    }
    // ================= the Lesnoy-3 radio relay complex =================
    function buildRadioComplex() {
      const rcC = M(0xffffff, EP.tex.make('qconc')), rcIn = M(0xffffff, EP.tex.make('qinner'), { r: 0.7 });
      const fIn = (f) => { const a = [rcC, rcC, rcC, rcC, rcC, rcC]; a[f] = rcIn; return a; };
      const steel = M(0x4a4e48, EP.tex.make('metal'), { m: 0.6, r: 0.5 }), dark = M(0x1e201c, null, { r: 0.6 }), rust = M(0x5a3a24, null, { m: 0.5, r: 0.7 });
      const c0 = scene.children.length;
      W.rcBulbs = []; W.rcScreens = []; W.rcSwitches = []; W.rcMastLights = [];
      const rcLamp = (x, y, z, post) => {
        if (post) { cyl(0.08, 0.11, y, steel, x, y / 2, z, 8); box(0.9, 0.08, 0.14, steel, x + 0.4, y, z); }
        const hx = post ? x + 0.8 : x, b = new THREE.Mesh(new THREE.SphereGeometry(post ? 0.14 : 0.09, 8, 6), M(0x222222, null, { e: 0xd8f0d0, ei: 0 }));
        b.position.set(hx, y - 0.1, z); scene.add(b); W.rcBulbs.push(b);
        if (!post) { cyl(0.008, 0.008, 0.4, M(0x111111), x, y + 0.2, z, 4); cyl(0.06, 0.22, 0.14, M(0x2a3a28, null, { m: 0.4, side: THREE.DoubleSide }), x, y + 0.02, z, 12); }
        W.LAMPS.push([hx, y - 0.35, z, 'rc']);
      };
      // big knife switch in a steel cabinet, numbered; ry turns its face into the room
      const swPanel = (x, y, z, ry, i) => {
        const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
        box(0.7, 1.0, 0.26, steel, 0, 0, 0, g); box(0.6, 0.9, 0.01, dark, 0, 0, 0.131, g);
        box(0.5, 0.08, 0.06, M(0xc0b090, null, { m: 0.6 }), 0, -0.18, 0.16, g);
        const lv = new THREE.Group(); lv.position.set(0, -0.18, 0.18); g.add(lv);
        [-0.12, 0.12].forEach((dx) => box(0.03, 0.42, 0.02, W.leverMats().m, dx, 0.21, 0, lv));
        box(0.3, 0.05, 0.05, W.leverMats().m, 0, 0.42, 0, lv); box(0.08, 0.14, 0.08, W.leverMats().tip, 0, 0.5, 0, lv);
        lv.rotation.x = 2.3;
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M(0x111111, null, { e: 0xff2a1a, ei: 1.2 })); lamp.position.set(0.25, 0.38, 0.15); g.add(lamp);
        { const np = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), sign([String(i + 1)], { size: 150, w: 256, h: 170, bg: '#d9b42a', border: '#111' })); np.position.set(0, 0.33, 0.135); g.add(np); }
        W.rcSwitches[i] = { lever: lv, lamp };
        const fx = Math.sin(ry), fz = Math.cos(ry);
        interact.push({ id: 'rcsw' + i, x: x + fx * 0.3, y: y + 0.05, z: z + fz * 0.3, r: 2.0, hit: [0.4, 0.5], label: () => EP.game.rcLabel(i), use: () => EP.bus.emit('rcsw', i) });
        return g;
      };
      // ---- grounds: fence with an open gateway, dirt road in from the forest road, concrete apron
      const dirt = M(0x4a3e2c, (() => { const t = EP.tex.make('ground').clone(); t.repeat.set(1, 4); t.needsUpdate = true; return t; })());
      { const [a, b] = RC_ROAD, len = Math.hypot(b[0] - a[0], b[1] - a[1]); const m = new THREE.Mesh(new THREE.PlaneGeometry(4.5, len + 2), dirt); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(b[0] - a[0], b[1] - a[1]) + Math.PI; m.position.set((a[0] + b[0]) / 2, 0.026, (a[1] + b[1]) / 2); scene.add(m); }
      floor(RC.maxX - RC.minX - 1, RC.maxZ - RC.minZ - 1, M(0x6a6a62, (() => { const t = EP.tex.make('asphalt').clone(); t.repeat.set(8, 8); t.needsUpdate = true; return t; })()), (RC.minX + RC.maxX) / 2, 0.02, (RC.minZ + RC.maxZ) / 2);
      fenceRun(RC.minX, RC.minZ, 114, RC.minZ, 2.8); fenceRun(118, RC.minZ, RC.maxX, RC.minZ, 2.8);
      fenceRun(RC.maxX, RC.minZ, RC.maxX, RC.maxZ, 2.8); fenceRun(RC.minX, RC.maxZ, RC.maxX, RC.maxZ, 2.8); fenceRun(RC.minX, RC.minZ, RC.minX, RC.maxZ, 2.8);
      // the gate lies flat where it fell
      { const gl = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.6), chainMat(2.2, 1.6)); gl.rotation.x = -Math.PI / 2; gl.rotation.z = 0.25; gl.position.set(117.4, 0.08, 20.6); scene.add(gl); }
      plane(3.0, 0.75, sign(['LESNOY-3 · RADIO RELAY', 'RESTRICTED · MINISTRY OF COMMUNICATIONS'], { bg: '#c8bfa4', border: '#203a20', size: 54, size2: 22, gap: 58, w: 768 }), 111.4, 2.3, RC.minZ - 0.06, Math.PI);
      // a signpost at the fork on the forest road
      cyl(0.06, 0.06, 2.4, M(0x3a3226), 110.5, 1.2, 10.8, 6); plane(1.5, 0.4, sign(['LESNOY-3 →'], { bg: '#c8bfa4', border: '#203a20', size: 70, w: 512, h: 140 }), 110.5, 2.15, 10.86, 0);
      // guard hut by the gate, with the night log on its desk
      { const hx = 109, hz = 25.6, hm = M(0x7a7266, EP.tex.make('planks'));
        wallZ(hz - 1.3, hx - 1.3, hx + 1.3, 2.4, 0.12, hm, [WIN(hx - 0.6, hx + 0.6)]); wallZ(hz + 1.3, hx - 1.3, hx + 1.3, 2.4, 0.12, hm);
        wallX(hx - 1.3, hz - 1.3, hz + 1.3, 2.4, 0.12, hm); wallX(hx + 1.3, hz - 1.3, hz + 1.3, 2.4, 0.12, hm, [DOOR(hz - 0.2, hz + 0.75)]);
        box(2.9, 0.1, 2.9, rust, hx, 2.45, hz);
        box(1.2, 0.05, 0.6, M(0x5a432c, EP.tex.make('planks')), hx - 0.5, 0.78, hz - 0.85); addCol(hx - 1.1, hx + 0.1, hz - 1.15, hz - 0.55, 'furn');
        box(0.24, 0.03, 0.32, M(0x5a1a12), hx - 0.6, 0.82, hz - 0.85); box(0.22, 0.005, 0.3, M(0xe8e2c8), hx - 0.6, 0.836, hz - 0.85);
        interact.push({ id: 'rclog', x: hx - 0.6, y: 0.9, z: hz - 0.85, r: 2.0, hit: [0.2, 0.15], label: () => 'Read the night log', use: () => EP.bus.emit('rclog') });
        rcLamp(hx, 2.2, hz, false); }
      // an abandoned truck, drums, crates
      { const tg = new THREE.Group(); tg.position.set(99.5, 0, 26); tg.rotation.y = 0.3; scene.add(tg); const tm = M(0x3d4a2c, null, { m: 0.3, r: 0.7 });
        box(2.2, 1.4, 1.9, tm, 0, 1.2, 1.8, tg); box(2.3, 1.8, 3.6, M(0x4a4a3a, null, { r: 0.9 }), 0, 1.6, -1.0, tg); box(2.0, 0.8, 0.2, dark, 0, 1.6, 2.76, tg);
        [[-1.1, 2.0], [1.1, 2.0], [-1.1, -1.8], [1.1, -1.8]].forEach(([x, z]) => cyl(0.45, 0.45, 0.3, M(0x111111), x, 0.45, z, 12, tg).rotation.z = Math.PI / 2);
        addCol(98.0, 101.3, 22.8, 29.0, 'furn'); }
      [[120, 25], [120.8, 25.4], [121.3, 24.6], [137, 40.5], [137.6, 41.4]].forEach(([x, z], k) => { cyl(0.3, 0.3, 0.9, k % 2 ? rust : M(0x2a4a2a, null, { m: 0.4 }), x, 0.45, z, 12); addCol(x - 0.32, x + 0.32, z - 0.32, z + 0.32, 'furn'); });
      [[95.5, 33], [95.5, 34.3], [96.6, 33.6]].forEach(([x, z]) => { box(1.1, 0.9, 1.1, M(0x6a5a3a, EP.tex.make('planks')), x, 0.45, z); addCol(x - 0.55, x + 0.55, z - 0.55, z + 0.55, 'furn'); });
      // ---- the relay station: two storeys of concrete; switchgear west, transmitters east, control room upstairs
      wallZ(MB.minZ, MB.minX, MB.maxX, MBH, 0.3, fIn(4), [DOOR(106.4, 107.8), WIN(100, 102), WIN(112.5, 114.5)]);
      wallZ(MB.maxZ, MB.minX, MB.maxX, MBH, 0.3, fIn(5), [WIN(101, 103), WIN(113, 115)]);
      wallX(MB.minX, MB.minZ, MB.maxZ, MBH, 0.3, fIn(0), [WIN(39, 41)]);
      wallX(MB.maxX, MB.minZ, MB.maxZ, MBH, 0.3, fIn(1), [WIN(33, 35)]);
      wallX(105, MB.minZ, MB.maxZ, MBH, 0.2, rcIn, [DOOR(31.2, 32.4)]);
      wallX(108, MB.minZ, MB.maxZ, MBH, 0.2, rcIn, [DOOR(31.2, 32.4)]);
      floor(MB.maxX - MB.minX, MB.maxZ - MB.minZ, M(0xffffff, (() => { const t = EP.tex.make('qtiles').clone(); t.repeat.set(8, 6); t.needsUpdate = true; return t; })(), { r: 0.6 }), (MB.minX + MB.maxX) / 2, 0.03, (MB.minZ + MB.maxZ) / 2);
      plane(2.6, 0.5, sign(['RELAY STATION LESNOY-3'], { bg: '#c8bfa4', size: 70, w: 768 }), 107.1, 2.75, MB.minZ - 0.17, Math.PI);
      // switchgear: breaker cabinets down both long walls, switch 1 on the far wall
      for (let k = 0; k < 4; k++) { [MB.minZ + 0.65, MB.maxZ - 0.65].forEach((z, si) => { if (si === 0 && k > 2) return; const x = 99.2 + k * 1.3; box(1.1, 2.0, 0.9, steel, x, 1.0, z); box(0.9, 0.6, 0.01, dark, x, 1.3, z + (si ? -0.455 : 0.455)); for (let d = 0; d < 3; d++) box(0.06, 0.06, 0.02, M(0x111111, null, { e: 0x3a8a3a, ei: 0 }), x - 0.25 + d * 0.25, 1.75, z + (si ? -0.46 : 0.46)); addCol(x - 0.55, x + 0.55, z - 0.45, z + 0.45, 'furn'); }); }
      swPanel(MB.minX + 0.3, 1.4, 37.0, Math.PI / 2, 0);
      // transmitters: tall cabinets with valve windows in the middle of the hall, switch 2 on the east wall
      for (let k = 0; k < 4; k++) { const z = 34.2 + k * 1.6; box(1.6, 2.3, 1.2, M(0x5a6a5a, EP.tex.make('metal'), { m: 0.5 }), 113, 1.15, z); for (let d = 0; d < 4; d++) { const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 8), M(0x222222, null, { e: 0xff8a3a, ei: 0 })); tb.position.set(112.18, 1.5, z - 0.4 + d * 0.27); scene.add(tb); W.rcScreens.push(tb); } }
      addCol(112.2, 113.8, 33.6, 40.0, 'furn');
      swPanel(MB.maxX - 0.3, 1.4, 40.6, -Math.PI / 2, 1);
      // the stairs up in the hall
      const rLen = Math.hypot(RCR.maxZ - 0.15 - RCR.minZ, MBH);
      const ramp = box(RCR.maxX - RCR.minX, 0.12, rLen, steel, (RCR.minX + RCR.maxX) / 2, MBH / 2, (RCR.minZ + RCR.maxZ - 0.15) / 2); ramp.rotation.x = -Math.atan2(MBH, RCR.maxZ - 0.15 - RCR.minZ);
      for (let k = 0; k < 15; k++) { const t = k / 15; box(RCR.maxX - RCR.minX, 0.03, 0.06, M(0x2a2a26), (RCR.minX + RCR.maxX) / 2, MBH * t + 0.07, RCR.minZ + (RCR.maxZ - 0.15 - RCR.minZ) * t); }
      const railM = M(0x6a3a2a, null, { m: 0.5 });
      [RCR.minX - 0.05, RCR.maxX + 0.05].forEach((x) => { box(0.05, 0.05, RCR.maxZ - RCR.minZ, railM, x, MBH / 2 + 1.0, (RCR.minZ + RCR.maxZ) / 2).rotation.x = -Math.atan2(MBH, RCR.maxZ - RCR.minZ); });
      // upper floor slab with the stair opening
      const pl = M(0x6a5a44, EP.tex.make('planks')), cD = M(0x5a5a54, EP.tex.make('concrete'));
      const slab = (x0, x1, z0, z1) => { box(x1 - x0, 0.14, z1 - z0, cD, (x0 + x1) / 2, MBH - 0.07, (z0 + z1) / 2); floor(x1 - x0, z1 - z0, pl, (x0 + x1) / 2, MBH + 0.005, (z0 + z1) / 2); };
      slab(MB.minX, RCR.minX, MB.minZ, MB.maxZ); slab(RCR.maxX, MB.maxX, MB.minZ, MB.maxZ); slab(RCR.minX, RCR.maxX, MB.minZ, 34); slab(RCR.minX, RCR.maxX, RCR.maxZ, MB.maxZ);
      A.setLvl(1);
      wallZ(MB.minZ, MB.minX, MB.maxX, 3.0, 0.3, fIn(4), [WIN(99.5, 102), WIN(103, 105), WIN(109.5, 112), WIN(113.5, 116)], 'wall', 1, MBH);
      wallZ(MB.maxZ, MB.minX, MB.maxX, 3.0, 0.3, fIn(5), [WIN(99, 102), WIN(103.5, 106.5), WIN(108.5, 111.5), WIN(113, 116)], 'wall', 1, MBH);
      wallX(MB.minX, MB.minZ, MB.maxZ, 3.0, 0.3, fIn(0), [WIN(33, 35), WIN(39, 41)], 'wall', 1, MBH);
      wallX(MB.maxX, MB.minZ, MB.maxZ, 3.0, 0.3, fIn(1), [WIN(33, 35), WIN(39, 41)], 'wall', 1, MBH);
      addCol(RCR.minX, RCR.maxX, 33.9, 34.05, 'wall', null, 1);
      addCol(RCR.minX - 0.12, RCR.minX - 0.02, 34, RCR.maxZ - 0.6, 'wall', null, 1); addCol(RCR.maxX + 0.02, RCR.maxX + 0.12, 34, RCR.maxZ - 0.6, 'wall', null, 1);
      A.setLvl(0);
      [RCR.minX - 0.05, RCR.maxX + 0.05].forEach((x) => { box(0.05, 0.05, RCR.maxZ - 34.4, railM, x, MBH + 1.0, (34 + RCR.maxZ - 0.6) / 2); [34.1, 37, 40].forEach((z) => cyl(0.025, 0.025, 1.0, railM, x, MBH + 0.5, z, 5)); });
      box(RCR.maxX - RCR.minX, 0.05, 0.05, railM, (RCR.minX + RCR.maxX) / 2, MBH + 1.0, 34.0);
      box(MB.maxX - MB.minX + 0.5, 0.22, MB.maxZ - MB.minZ + 0.5, cD, (MB.minX + MB.maxX) / 2, MBH + 3.11, (MB.minZ + MB.maxZ) / 2);
      // the control room: consoles under the south windows, switch 3 is the master key in the middle
      const y2 = MBH;
      box(17, 0.95, 0.8, M(0x3a4030, null, { m: 0.4 }), 108, y2 + 0.48, MB.maxZ - 0.6);
      A.setLvl(1); addCol(99.5, 116.5, MB.maxZ - 1.0, MB.maxZ - 0.2, 'furn'); A.setLvl(0);
      for (let k = 0; k < 10; k++) { const sc = box(0.55, 0.38, 0.03, M(0x000000, null, { e: k % 3 ? 0x3aff6a : 0xd9b42a, ei: 0 }), 100 + k * 1.75, y2 + 1.2, MB.maxZ - 0.92); sc.rotation.x = -0.35; W.rcScreens.push(sc); }
      swPanel(108.6, y2 + 1.25, MB.maxZ - 1.15, Math.PI, 2);
      // a reel-to-reel recorder and a sector map
      box(0.7, 0.75, 0.5, M(0x5a432c, EP.tex.make('planks')), 100.2, y2 + 0.38, 32.0); A.setLvl(1); addCol(99.8, 100.6, 31.7, 32.3, 'furn'); A.setLvl(0);
      box(0.5, 0.2, 0.35, M(0x8a8a80, null, { m: 0.3 }), 100.2, y2 + 0.85, 32.0);
      W.rcReels = [-0.12, 0.12].map((dx) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.02, 14), M(0x222222)); r.position.set(100.2 + dx, y2 + 0.96, 32.0); scene.add(r); return r; });
      plane(3.0, 1.8, sign(['SECTOR 9', 'LESNOY · ZARETSK · VOLKOVO-2'], { bg: '#d8d0b0', border: '#3a3a2a', size: 70, size2: 26, gap: 80, w: 768, h: 460 }), 108, y2 + 1.7, MB.minZ + 0.17, 0);
      // ---- the generator hall
      const gw = M(0x7a7066, EP.tex.make('concrete'));
      wallX(GENH.minX, GENH.minZ, GENH.maxZ, 4.0, 0.3, gw, [{ a: 31.5, b: 34.5, y0: 0, y1: 3.2 }]);
      wallX(GENH.maxX, GENH.minZ, GENH.maxZ, 4.0, 0.3, gw); wallZ(GENH.minZ, GENH.minX, GENH.maxX, 4.0, 0.3, gw, [WIN(127, 129), WIN(131, 133)]); wallZ(GENH.maxZ, GENH.minX, GENH.maxX, 4.0, 0.3, gw);
      box(GENH.maxX - GENH.minX + 0.5, 0.2, GENH.maxZ - GENH.minZ + 0.5, rust, (GENH.minX + GENH.maxX) / 2, 4.1, (GENH.minZ + GENH.maxZ) / 2);
      floor(GENH.maxX - GENH.minX, GENH.maxZ - GENH.minZ, M(0x5a5a54, EP.tex.make('concrete')), (GENH.minX + GENH.maxX) / 2, 0.03, (GENH.minZ + GENH.maxZ) / 2);
      [29.9, 36.1].forEach((z) => { box(5.0, 1.6, 1.5, M(0x4a5a3a, null, { m: 0.5 }), 129.5, 0.8, z); cyl(0.4, 0.4, 5.0, M(0x6a2a1a, null, { m: 0.4 }), 129.5, 1.9, z, 12).rotation.z = Math.PI / 2; cyl(0.1, 0.1, 2.2, dark, 127.5, 3.0, z, 6); addCol(126.9, 132.1, z - 0.8, z + 0.8, 'furn'); });
      plane(2.4, 0.5, sign(['GENERATOR HALL'], { bg: '#c8bfa4', size: 70, w: 640 }), GENH.minX - 0.17, 3.6, 33, -Math.PI / 2);
      swPanel(GENH.maxX - 0.3, 1.4, 33.0, -Math.PI / 2, 3);
      // ---- the mast: a lattice tower with red lights, a junction cabinet at its foot (switch 4)
      { const [mx, mz] = MAST, H = 38, legM = M(0x8a3a2a, null, { m: 0.6, r: 0.5 });
        const leg = (bx, bz) => { const tx = mx + bx * 0.25, tz = mz + bz * 0.25, x0 = mx + bx * 1.6, z0 = mz + bz * 1.6; A.strut([x0, 0, z0], [tx, H, tz], legM, 0.11, 'rcleg'); addCol(x0 - 0.2, x0 + 0.2, z0 - 0.2, z0 + 0.2, 'prop'); };
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => leg(a, b));
        for (let yy = 1.5; yy < H; yy += 2.6) { const w0 = 1.6 - 1.35 * yy / H, w1 = 1.6 - 1.35 * (yy + 2.6) / H; for (let sd = 0; sd < 4; sd++) { const ang = sd * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang);
          const ax = mx + (ca * w0 - sa * w0), az = mz + (sa * w0 + ca * w0), bx = mx + (ca * w0 + sa * w0), bz = mz + (sa * w0 - ca * w0);
          A.strut([ax, yy, az], [bx, yy, bz], legM, 0.035, 'rcbr');
          const cx2 = mx + (ca * w1 + sa * w1), cz2 = mz + (sa * w1 - ca * w1); A.strut([ax, yy, az], [cx2, yy + 2.6, cz2], legM, 0.03, 'rcbr'); } }
        [H * 0.5, H * 0.75, H].forEach((yy) => { const l = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), M(0x330000, null, { e: 0xff1a0a, ei: 0 })); l.position.set(mx, yy + 0.2, mz); scene.add(l); W.rcMastLights.push(l); });
        box(5.5, 0.3, 5.5, cD, mx, 0.15, mz);
        fenceRun(mx - 3.5, mz - 3.5, mx - 0.8, mz - 3.5, 2.2, false, 'wall', true); fenceRun(mx + 0.8, mz - 3.5, mx + 3.5, mz - 3.5, 2.2, false, 'wall', true);
        fenceRun(mx + 3.5, mz - 3.5, mx + 3.5, mz + 3.5, 2.2, false, 'wall', true); fenceRun(mx - 3.5, mz + 3.5, mx + 3.5, mz + 3.5, 2.2, false, 'wall', true); fenceRun(mx - 3.5, mz - 3.5, mx - 3.5, mz + 3.5, 2.2, false, 'wall', true);
        addCol(mx - 3.6, mx - 0.8, mz - 3.6, mz - 3.4, 'wall'); addCol(mx + 0.8, mx + 3.6, mz - 3.6, mz - 3.4, 'wall'); addCol(mx + 3.4, mx + 3.6, mz - 3.5, mz + 3.5, 'wall'); addCol(mx - 3.6, mx + 3.6, mz + 3.4, mz + 3.6, 'wall'); addCol(mx - 3.6, mx - 3.4, mz - 3.5, mz + 3.5, 'wall');
        swPanel(mx, 1.0, mz - 2.2, Math.PI, 4); addCol(mx - 0.4, mx + 0.4, mz - 2.4, mz - 2.0, 'furn');
        // cables from the mast to the station
        for (let k = 0; k < 6; k++) box(0.4, 0.15, 1.9, dark, mx - 1 - k * 0.15, 0.08, mz - 5 - k * 1.9); }
      // ---- dishes on pedestals
      const dish = (x, z, r, ry) => { cyl(0.3, 0.45, 2.6, cD, x, 1.3, z, 10); addCol(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'prop');
        const g = new THREE.Group(); g.position.set(x, 2.7, z); g.rotation.y = ry; scene.add(g);
        const d = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 10, 0, Math.PI * 2, 0, 0.62), M(0xc8c4b8, null, { m: 0.3, r: 0.5, side: THREE.DoubleSide })); d.rotation.x = -0.75; d.position.y = r * 0.35; g.add(d);
        const fh = cyl(0.04, 0.04, r * 0.9, steel, 0, r * 0.35 + r * 0.25, r * 0.32, 5, g); fh.rotation.x = -0.75; box(0.2, 0.2, 0.3, dark, 0, r * 0.35 + r * 0.55, r * 0.6, g); };
      dish(100, 55, 3.0, 0.4); dish(104, 64.5, 2.2, -0.3); dish(135, 52, 2.6, 2.4);
      // lamp posts around the apron, dark until the power is back; lights inside too
      [[101, 28], [113, 27.5], [122, 27.5], [134, 27], [96, 47], [118, 48], [131, 47], [112, 62]].forEach(([x, z]) => rcLamp(x, 5.0, z, true));
      [[101.5, 37], [106.5, 31.5], [113, 31.5], [115.5, 41.5], [129.5, 33]].forEach(([x, z]) => rcLamp(x, 2.85, z, false));
      [[102, 38], [110, 38], [114, 33]].forEach(([x, z]) => rcLamp(x, MBH + 2.75, z, false));
      // world-space UVs on the new concrete
      scene.updateMatrixWorld(true);
      const isQ = (m) => (Array.isArray(m) ? m.some(isQ) : m && m.map && (m.map === EP.tex.make('qconc') || m.map === EP.tex.make('qinner')));
      scene.children.slice(c0).forEach((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'BoxGeometry' && isQ(o.material)) fitUV(o, 3); });
      // doorways for dogs and the changed
      W.PORTALS.push(['out', 'rchall', 107.1, 29.3, 107.1, 30.7], ['rchall', 'rcsw', 105.7, 31.8, 104.3, 31.8], ['rchall', 'rctx', 107.3, 31.8, 108.7, 31.8], ['out', 'rcgen', 123.3, 33, 124.7, 33]);
    }
    function lamp(x, y, z, parent) { const g = new THREE.Group(); g.position.set(x, y, z); (parent || scene).add(g); cyl(0.008, 0.008, 0.5, M(0x111111), 0, 0.25, 0, 4, g); cyl(0.06, 0.24, 0.16, M(0x2a3a28, null, { m: 0.4, side: THREE.DoubleSide }), 0, 0, 0, 12, g); const b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), M(0x222222, null, { e: 0xffd08a, ei: 1.5 })); b.position.y = -0.06; g.add(b); (W.extraBulbs = W.extraBulbs || []).push(b); return g; }
    function tower(x, z, ry) {
      const h = 7.0, g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; scene.add(g);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c) => cyl(0.1, 0.13, h, G.mats.wood, c[0] * 1.0, h / 2, c[1] * 1.0, 6, g));
      box(2.7, 0.15, 2.7, G.mats.wood, 0, h, 0, g);
      [[0, -1.3, 2.7, 0.08], [0, 1.3, 2.7, 0.08], [-1.3, 0, 0.08, 2.7], [1.3, 0, 0.08, 2.7]].forEach((q) => box(q[2], 0.9, q[3], G.mats.wood, q[0], h + 0.5, q[1], g));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.2, 1.2, 4), M(0x2a2d2a, EP.tex.make('metal'))); roof.position.set(0, h + 2.7, 0); roof.rotation.y = Math.PI / 4; g.add(roof);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c) => cyl(0.05, 0.05, 2.1, G.mats.wood, c[0] * 1.22, h + 1.1, c[1] * 1.22, 5, g));
      const lp = new THREE.Group(); lp.position.set(0, h + 1.2, 0); g.add(lp); box(0.35, 0.28, 0.35, M(0x2a2a2a, null, { m: 0.6 }), 0, 0, 0, lp);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(3.0, 24, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xeaf0ff, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide })); beam.geometry.translate(0, -12, 0); beam.rotation.x = Math.PI / 2 + 0.4; lp.add(beam);
      W.towerBeams.push({ lamp: lp, beam, a: Math.random() * 6, s: 0.22 + Math.random() * 0.1 });
      addCol(x - 1.15, x + 1.15, z - 1.15, z + 1.15, 'prop');
    }

    // ================= the quarantine complex =================
    // UVs in world metres so the 3 m concrete panels and the painted band line up on every piece of wall
    function fitUV(m, per) {
      const g = m.geometry; if (!g || !g.attributes.uv || !g.attributes.normal) return;
      const pos = g.attributes.position, uv = g.attributes.uv, nrm = g.attributes.normal, v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(nrm, i).applyMatrix3(nm).normalize();
        let u, w;
        if (Math.abs(n.x) > 0.7) { u = n.x > 0 ? -v.z : v.z; w = v.y; } else if (Math.abs(n.z) > 0.7) { u = n.z > 0 ? v.x : -v.x; w = v.y; } else { u = v.x; w = v.z; }
        uv.setXY(i, u / per, w / per);
      }
      uv.needsUpdate = true;
    }
    const decalMat = (map, o) => new THREE.MeshStandardMaterial(Object.assign({ map, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, o || {}));
    function decal(map, w, h, x, yy, z, ry, o) { return plane(w, h, decalMat(map, o), x, yy, z, ry); }
    function buildUncanny() {
      const B = QB, scrawl = EP.tex.scrawl;
      // world-space UVs for every wall of the block and the power room
      scene.updateMatrixWorld(true);
      const isQ = (m) => (Array.isArray(m) ? m.some(isQ) : m && m.map && (m.map === EP.tex.make('qconc') || m.map === EP.tex.make('qinner')));
      scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.geometry && o.geometry.type === 'BoxGeometry' && isQ(o.material)) fitUV(o, 3); });
      // stencils on the facades: КАРАНТИН (quarantine) down both long sides, a big 9 over the door
      const st1 = EP.tex.stencil('КАРАНТИН', { seed: 3 }), st2 = EP.tex.stencil('КАРАНТИН', { seed: 8 }), st9 = EP.tex.stencil('9', { w: 256, h: 320, size: 300, seed: 5 });
      decal(st1, 9, 1.7, B.minX - 0.165, 4.55, 38.25, -Math.PI / 2);
      decal(st2, 9, 1.7, B.maxX + 0.165, 4.55, 39.25, Math.PI / 2);
      decal(st9, 1.5, 1.9, -19.5, 4.75, B.minZ - 0.165, Math.PI);
      decal(EP.tex.stencil('НЕ СМОТРИ В ОКНА', { w: 1024, h: 160, size: 92, seed: 21, color: 'rgba(230,226,208,.75)' }), 3.4, 0.55, -22.6, 0.75, B.minZ - 0.162, Math.PI);
      // barred, filthy windows
      const glassM = new THREE.MeshStandardMaterial({ color: 0x24302a, transparent: true, opacity: 0.62, roughness: 0.12, metalness: 0.4, side: THREE.DoubleSide, depthWrite: false });
      const rustM = M(0x4a3020, null, { m: 0.6, r: 0.6 });
      const dress = (axis, pos, a, b, y0, out) => {
        const mid = (a + b) / 2, len = b - a, wy = y0 + 1.575;
        if (axis === 'x') { plane(len, 0.85, glassM, pos, wy, mid, Math.PI / 2); for (let k = 0; k < 5; k++) box(0.03, 0.9, 0.03, rustM, pos + out * 0.19, wy, a + (k + 0.5) * len / 5); [-0.3, 0.3].forEach((dy) => box(0.03, 0.03, len, rustM, pos + out * 0.19, wy + dy, mid)); }
        else { plane(len, 0.85, glassM, mid, wy, pos, 0); for (let k = 0; k < 5; k++) box(0.03, 0.9, 0.03, rustM, a + (k + 0.5) * len / 5, wy, pos + out * 0.19); [-0.3, 0.3].forEach((dy) => box(len, 0.03, 0.03, rustM, mid, wy + dy, pos + out * 0.19)); }
      };
      [[-24, -22.6], [-16.4, -15]].forEach((w) => dress('z', B.minZ, w[0], w[1], 0, -1)); [[-23.5, -22], [-17, -15.5]].forEach((w) => dress('z', B.minZ, w[0], w[1], UY, -1));
      [[-23.6, -22.2], [-16.8, -15.4]].forEach((w) => dress('z', B.maxZ, w[0], w[1], 0, 1)); [[-23, -21.5], [-17.5, -16]].forEach((w) => dress('z', B.maxZ, w[0], w[1], UY, 1));
      [[30.6, 32.2], [54, 55.6]].forEach((w) => dress('x', B.minX, w[0], w[1], 0, -1)); [[31, 32.5], [44, 45.5], [52, 53.5]].forEach((w) => dress('x', B.minX, w[0], w[1], UY, -1));
      dress('x', B.maxX, 54, 55.6, 0, 1); [[31, 32.5], [46, 47.5], [52, 53.5]].forEach((w) => dress('x', B.maxX, w[0], w[1], UY, 1));
      // a caged red lamp over the door, a loudspeaker on the corner
      box(0.3, 0.05, 0.25, rustM, -19.5, 2.62, B.minZ - 0.27);
      W.qDoorLamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), M(0x220000, null, { e: 0xff2010, ei: 0 })); W.qDoorLamp.position.set(-19.5, 2.5, B.minZ - 0.3); scene.add(W.qDoorLamp);
      for (let k = 0; k < 4; k++) { const cb = box(0.012, 0.2, 0.012, rustM, -19.5 + Math.cos(k * 1.57) * 0.1, 2.5, B.minZ - 0.3 + Math.sin(k * 1.57) * 0.1); void cb; }
      const spk = new THREE.Group(); spk.position.set(B.minX + 0.4, 2.85, B.minZ - 0.15); spk.rotation.y = Math.PI + 0.45; scene.add(spk);
      box(0.06, 0.06, 0.45, rustM, 0, 0, 0.22, spk);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.55, 14, 1, true), M(0x5a5e52, null, { m: 0.5, side: THREE.DoubleSide })); horn.rotation.x = -Math.PI / 2 + 0.35; horn.position.set(0, -0.06, 0.62); spk.add(horn);
      W.qSpeaker = [B.minX + 0.3, B.minZ - 0.6];
      // words inside: scratched into the cells, painted in the back room, a question upstairs
      const cellText = [['I AM STILL ME', { tally: 7, seed: 2 }], ['COUNT YOUR FINGERS', { seed: 4, color: '#2a1a14' }], ['ОНИ СЛЫШАТ', { seed: 6, scratch: true, color: '#3a2a22', size: 64 }], ['DON\'T LET IT SEE YOU', { seed: 9, color: '#4a120c' }], ['26 DAYS', { tally: 5, seed: 12, color: '#2a2018' }]];
      X.CELLS.forEach((cl, i) => { const [txt, o] = cellText[i]; decal(scrawl([txt], Object.assign({ size: 54 }, o)), 2.4, 1.2, (cl.x0 + cl.x1) / 2, 1.55, cl.z0 + 0.115, 0); });
      decal(scrawl(['IT COMES', 'EVERY THIRD NIGHT'], { seed: 14, color: '#7a1410', size: 60, drips: true, h: 320 }), 2.6, 1.6, -16.4, 1.75, UPG_Z + 0.115, 0);
      decal(scrawl(['WHO SLEEPS IN', 'THE FOURTH BUNK?'], { seed: 15, color: '#1e1a16', size: 58, h: 300 }), 2.4, 1.4, -21.5, UY + 1.55, B.maxZ - 0.165, Math.PI);
      decal(scrawl(['DON\'T LET', 'THE LIGHTS GO OUT'], { seed: 16, color: '#6a1610', size: 56, drips: true, h: 300 }), 1.5, 0.9, PROOM.minX + 0.115, 1.45, 39.6, Math.PI / 2);
      decal(EP.tex.poster(), 0.78, 1.04, B.maxX - 0.165, 1.6, 34.9, -Math.PI / 2, { transparent: false, depthWrite: true });
      decal(EP.tex.crayon(), 0.5, 0.66, B.minX + 0.165, 1.35, 29.3, Math.PI / 2, { transparent: false, depthWrite: true });
      // small handprints by the back-room door, at a child's height
      const hp = (() => { const c = EP.tex.canvas(256, 256), g = c.getContext('2d'), r = EP.RNG(41); g.fillStyle = 'rgba(30,16,12,.8)'; for (let k = 0; k < 5; k++) { const x = 40 + r.range(0, 170), y = 60 + r.range(0, 140), a = r.range(-0.5, 0.5); g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.ellipse(0, 10, 14, 17, 0, 0, 7); g.fill(); [-12, -5, 2, 9].forEach((fx, i) => { g.beginPath(); g.ellipse(fx, -12 - (i === 1 || i === 2 ? 6 : 2), 3.5, 9, 0, 0, 7); g.fill(); }); g.beginPath(); g.ellipse(16, 4, 3.5, 8, 0.8, 0, 7); g.fill(); g.restore(); } return new THREE.CanvasTexture(c); })();
      decal(hp, 0.7, 0.7, -20.55, 1.0, UPG_Z - 0.115, Math.PI);
      // the station clock runs backwards
      const ck = new THREE.Group(); ck.position.set(-21.6, 2.25, B.minZ + 0.17); scene.add(ck);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24), new THREE.MeshStandardMaterial({ map: EP.tex.clockFace(), roughness: 0.6 })); ck.add(face);
      cyl(0.235, 0.235, 0.04, M(0x2a2a26, null, { m: 0.5 }), 0, 0, -0.02, 20, ck).rotation.x = Math.PI / 2;
      const hand = (len, wdt, col, zz) => { const hg = new THREE.Group(); hg.position.z = zz; ck.add(hg); box(wdt, len, 0.008, M(col), 0, len / 2 - 0.02, 0, hg); return hg; };
      W.qClock = { h: hand(0.11, 0.018, 0x111111, 0.01), m: hand(0.16, 0.012, 0x111111, 0.015), s: hand(0.18, 0.005, 0xa8221a, 0.02) };
      W.qClock.h.rotation.z = -1.95; W.qClock.m.rotation.z = -0.5;
      // a wheelchair facing the corner, a chair facing the wall
      const wc = new THREE.Group(); wc.position.set(-24.3, 0, 28.75); wc.rotation.y = -Math.PI / 2 - 0.15; scene.add(wc);
      const wcM = M(0x6a6e66, null, { m: 0.6, r: 0.5 }), seatM = M(0x2a2a26);
      [-1, 1].forEach((sd) => { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 20), wcM); wh.rotation.y = Math.PI / 2; wh.position.set(sd * 0.3, 0.32, -0.05); wc.add(wh); cyl(0.05, 0.05, 0.03, wcM, sd * 0.24, 0.07, 0.3, 8, wc).rotation.z = Math.PI / 2; box(0.025, 0.55, 0.025, wcM, sd * 0.25, 0.75, -0.25, wc); box(0.025, 0.025, 0.4, wcM, sd * 0.25, 0.7, 0.05, wc); });
      box(0.5, 0.05, 0.45, seatM, 0, 0.5, 0.02, wc); box(0.5, 0.4, 0.04, seatM, 0, 0.8, -0.24, wc);
      addCol(-24.75, -23.9, 28.4, 29.1, 'furn');
      { const g = new THREE.Group(); g.position.set(-24.35, 0, 53.1); g.rotation.y = -Math.PI / 2; scene.add(g); const cm = M(0x6a4a2a, EP.tex.make('planks')); box(0.44, 0.05, 0.42, cm, 0, 0.45, 0, g); box(0.44, 0.45, 0.04, cm, 0, 0.7, -0.2, g); [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach((q) => cyl(0.018, 0.018, 0.45, M(0x3a3e38, null, { m: 0.6 }), q[0], 0.22, q[1], 5, g)); addCol(-24.6, -24.1, 52.85, 53.35, 'furn'); }
      // puddles on the tiles that catch the tube light
      const pud = (() => { const c = EP.tex.canvas(128, 128), g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.7, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(64, 64, 62, 44, 0.3, 0, 7); g.fill(); return new THREE.CanvasTexture(c); })();
      const pudM = new THREE.MeshStandardMaterial({ color: 0x3a3c32, alphaMap: pud, transparent: true, opacity: 0.5, roughness: 0.04, metalness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
      [[-19.8, 37.8, 1.4], [-19.1, 45.6, 1.0], [-19.6, 50.2, 1.7], [-21.8, 29.4, 0.9], [-17.2, 55.6, 1.2]].forEach(([x, z, sc]) => { const pm = new THREE.Mesh(new THREE.PlaneGeometry(sc, sc * 0.8), pudM); pm.rotation.x = -Math.PI / 2; pm.rotation.z = x * 3.1; pm.position.set(x, 0.036, z); scene.add(pm); });
      // the thing at the end of the corridor (shown by the director, only at night, only from far away)
      const wt = new THREE.Group(); wt.position.set(-19.5, 0, 49.2); wt.rotation.y = Math.PI; wt.scale.setScalar(1.08); wt.visible = false; scene.add(wt);
      const blk = new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: 1 }), pale = new THREE.MeshStandardMaterial({ color: 0xe0dacb, roughness: 0.6, emissive: 0x6a6a62, emissiveIntensity: 0.8 });
      [-0.09, 0.09].forEach((sd) => cyl(0.045, 0.035, 1.05, blk, sd, 0.53, 0, 6, wt));
      cyl(0.15, 0.1, 1.05, blk, 0, 1.55, 0, 8, wt);
      [-1, 1].forEach((sd) => { const ar = cyl(0.03, 0.02, 1.25, blk, sd * 0.2, 1.35, 0.02, 6, wt); ar.rotation.z = sd * 0.08; });
      const hd = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 10), pale); hd.scale.set(0.85, 1.25, 0.9); hd.position.set(0.04, 2.2, 0.02); hd.rotation.z = 0.5; wt.add(hd);
      [-0.035, 0.035].forEach((ex) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), new THREE.MeshBasicMaterial({ color: 0x000000 })); e.position.set(ex, 0.02, 0.1); hd.add(e); });
      W.qWatcher = wt;
    }
    const H3 = 3.0, gateM = () => chainMat(1.2, 1.6);
    const gravel = M(0x6b675c, (() => { const t = EP.tex.make('asphalt').clone(); t.repeat.set(2, 10); t.needsUpdate = true; return t; })());
    const qLamps = [];
    const tubeHousing = M(0x3a3e38, null, { m: 0.5, r: 0.5 }), chainM = M(0x222222, null, { m: 0.6 });
    function qTube(x, yy, z, bad, ceil) {
      const g = new THREE.Group(); g.position.set(x, yy, z); scene.add(g);
      box(0.24, 0.06, 1.35, tubeHousing, 0, 0.04, 0, g);
      const tm = M(0x2a2e2a, null, { e: 0xd6f5dc, ei: 0, r: 0.3 });
      [-0.055, 0.055].forEach((dx) => { const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.22, 8), tm); tb.rotation.x = Math.PI / 2; tb.position.set(dx, -0.015, 0); g.add(tb); if (dx < 0) { tb.userData = { bad: !!bad, fl: 1, t: Math.random() * 5, burst: 0, x, y: yy, z }; (W.qBulbs = W.qBulbs || []).push(tb); } });
      const L = Math.max(0.05, ceil - yy - 0.07); [-0.55, 0.55].forEach((dz) => cyl(0.006, 0.006, L, chainM, 0, 0.07 + L / 2, dz, 4, g));
      W.LAMPS.push([x, yy - 0.25, z, 'q']); qLamps.push(g); return g;
    }
    const qLamp = (x, yy, z, parent) => { const g = lamp(x, yy, z, parent); const bb = g.children[g.children.length - 1]; W.extraBulbs.splice(W.extraBulbs.indexOf(bb), 1); (W.qBulbs = W.qBulbs || []).push(bb); W.LAMPS.push([x, yy - 0.25, z, 'q']); qLamps.push(g); return g; };
    // --- the hallway: outside the west fence, from the lane gate (by the window) up to the zone gate
    const HALLH = 4.6; // a taller fence down the hallway: nothing gets over it
    fenceRun(HALL.minX, HALL.minZ, HALL.minX, ZONE.minZ, HALLH);
    fenceRun(HALL.maxX, 22, HALL.maxX, ZONE.minZ, HALLH);
    floor(HALL.maxX - HALL.minX, ZONE.minZ - HALL.minZ, gravel, (HALL.minX + HALL.maxX) / 2, 0.018, (HALL.minZ + ZONE.minZ) / 2);
    makeDoor('lgate', 'lane gate (to the window)', HALL.minX + 0.05, HALL.minZ, 1.9, 'x', 1, -1.45, gateM(), 2.6);
    plane(1.8, 0.45, sign(['CHECK LANE'], { bg: '#d9b42a', border: '#111', size: 80 }), -27, 2.85, HALL.minZ + 0.06, 0);
    [10, 16, 22].forEach((z) => { cyl(0.05, 0.05, 3.2, G.mats.post, HALL.minX + 0.08, 1.6, z, 6); box(0.4, 0.1, 0.25, M(0x2a2a2a, null, { e: 0xffe0a0, ei: 0.8 }), HALL.minX + 0.3, 3.15, z); });
    // --- the zone fence: sections the mega mutant can tear open (repair them with the hammer)
    const zoneSeg = (x0, z0, x1, z1) => {
      makeSegment(x0, z0, x1, z1, 'fence');
      const sg = A.segments[A.segments.length - 1]; sg.qzone = true;
      const cx = X.ZONE_C[0], cz = X.ZONE_C[1];
      if (sg.alongX) { sg.nx = 0; sg.nz = Math.sign(sg.z - cz); } else { sg.nx = Math.sign(sg.x - cx); sg.nz = 0; }
      inst('qpost', G.post, G.mats.post, x0, 1.55, z0); inst('qpost', G.post, G.mats.post, x1, 1.55, z1);
      return sg;
    };
    for (let x = HALL.maxX; x < ZONE.maxX - 0.01; x += 4) zoneSeg(x, ZONE.minZ, Math.min(ZONE.maxX, x + 4), ZONE.minZ);
    const ZB = [ZONE.minZ, 28, 32, STATION_Z, 36 + ROW, 36 + 2 * ROW, UPG_Z, 57, ZONE.maxZ];
    for (let k = 0; k < ZB.length - 1; k++) { zoneSeg(ZONE.minX, ZB[k], ZONE.minX, ZB[k + 1]); zoneSeg(ZONE.maxX, ZB[k], ZONE.maxX, ZB[k + 1]); }
    for (let x = ZONE.minX; x < ZONE.maxX - 0.01; x += 3.6) zoneSeg(x, ZONE.maxZ, Math.min(ZONE.maxX, x + 3.6), ZONE.maxZ);
    makeDoor('zgate', 'quarantine zone gate', HALL.minX + 0.05, ZONE.minZ, 1.9, 'x', 1, -1.45, gateM(), 2.6);
    box(0.3, 0.4, 0.3, M(0x3a3e38, null, { m: 0.6 }), HALL.maxX + 0.25, 2.2, ZONE.minZ + 0.2);
    W.zGateLamp = box(0.14, 0.14, 0.14, M(0x221100, null, { e: 0xffa020, ei: 0 }), HALL.maxX + 0.25, 2.5, ZONE.minZ + 0.2);
    plane(2.6, 0.6, sign(['QUARANTINE ZONE', 'GATE OPENS BY ITSELF · BLOCK POWER'], { bg: '#d9b42a', border: '#111', size: 60, size2: 24, gap: 56 }), -21.5, 2.6, ZONE.minZ - 0.06, Math.PI);
    floor(ZONE.maxX - ZONE.minX - 0.4, ZONE.maxZ - ZONE.minZ - 0.4, M(0x6b675c, (() => { const t = EP.tex.make('asphalt').clone(); t.repeat.set(5, 9); t.needsUpdate = true; return t; })()), (ZONE.minX + ZONE.maxX) / 2, 0.015, (ZONE.minZ + ZONE.maxZ) / 2);
    // --- the block: two storeys of concrete
    const B = QB, h1 = 3.0, h2 = 2.7;
    const qconc = M(0xffffff, EP.tex.make('qconc')), qin = M(0xffffff, EP.tex.make('qinner'), { r: 0.7 });
    const outer = qconc, paint = qin, cellW = qin;
    // box faces: 0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z; the inside face of each outer wall is painted
    const inFace = (f) => { const a = [qconc, qconc, qconc, qconc, qconc, qconc]; a[f] = qin; return a; };
    const S_IN = inFace(4), N_IN = inFace(5), W_IN = inFace(0), E_IN = inFace(1);
    const cellsW = X.CELLS.filter((cl) => !cl.east), cellsE = X.CELLS.filter((cl) => cl.east);
    wallZ(B.minZ, B.minX, B.maxX, h1, 0.3, S_IN, [DOOR(-20.2, -18.8), WIN(-24, -22.6), WIN(-16.4, -15)]);
    wallZ(B.maxZ, B.minX, B.maxX, h1, 0.3, N_IN, [WIN(-23.6, -22.2), WIN(-16.8, -15.4)]);
    wallX(B.minX, B.minZ, B.maxZ, h1, 0.3, W_IN, [WIN(30.6, 32.2), { a: cellsW[0].z0, b: cellsW[cellsW.length - 1].z1, y0: 0, y1: h1 }, WIN(54, 55.6)]);
    wallX(B.maxX, B.minZ, B.maxZ, h1, 0.3, E_IN, [{ a: cellsE[0].z0, b: cellsE[cellsE.length - 1].z1, y0: 0, y1: h1 }, WIN(54, 55.6)]);
    // each cell's outer wall is a slab the mega mutant can smash; rebuild it with the hammer and bricks
    const crackM = new THREE.MeshBasicMaterial({ map: (() => { const c = EP.tex.canvas(128, 128), g = c.getContext('2d'); g.strokeStyle = 'rgba(20,18,14,.85)'; g.lineWidth = 2.2; for (let k = 0; k < 6; k++) { g.beginPath(); let px = 64, py = 64; g.moveTo(px, py); const a0 = k * 1.05 + Math.random() * 0.4; for (let t = 0; t < 7; t++) { px += Math.cos(a0 + (Math.random() - 0.5)) * 9; py += Math.sin(a0 + (Math.random() - 0.5)) * 9; g.lineTo(px, py); } g.stroke(); } return new THREE.CanvasTexture(c); })(), transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const rubM = M(0x7a7a70, EP.tex.make('concrete')), rebarM = M(0x5a3a2a, null, { m: 0.6 });
    X.CELLS.forEach((cl) => {
      const x = cl.wallX, len = cl.z1 - cl.z0, g = new THREE.Group(); g.position.set(x, 0, cl.cz); scene.add(g);
      const panel = box(0.3, h1, len, cl.side < 0 ? W_IN : E_IN, 0, h1 / 2, 0, g);
      const cracks = new THREE.Mesh(new THREE.PlaneGeometry(len * 0.9, h1 * 0.9), crackM); cracks.rotation.y = Math.PI / 2; cracks.position.set(cl.side * 0.16, h1 / 2, 0); cracks.visible = false; g.add(cracks);
      const cracks2 = cracks.clone(); cracks2.position.x = -cl.side * 0.16; g.add(cracks2);
      const rubble = new THREE.Group(); g.add(rubble); rubble.visible = false;
      for (let k = 0; k < 9; k++) { const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + Math.random() * 0.22, 0), rubM); rk.position.set((Math.random() - 0.5) * 1.6, 0.12, (Math.random() - 0.5) * len * 0.8); rk.rotation.set(Math.random() * 3, Math.random() * 3, 0); rubble.add(rk); }
      [[-1, 0.4], [1, 0.4]].forEach(([e]) => { const edge = box(0.3, h1, 0.25, outer, 0, h1 / 2, e * (len / 2 - 0.12), rubble); void edge; });
      box(0.32, 0.5, len, outer, 0, h1 - 0.25, 0, rubble);
      for (let k = 0; k < 5; k++) { const rb = cyl(0.012, 0.012, 1.2, rebarM, 0, 2.2 - Math.random() * 0.4, (k - 2) * len * 0.18, 5, rubble); rb.rotation.x = (Math.random() - 0.5) * 1.2; }
      const col = addCol(x - 0.15, x + 0.15, cl.z0, cl.z1, 'wall');
      const sg = { i: A.segments.length, kind: 'concrete', qzone: true, cell: cl.c, x, z: cl.cz, x0: x, z0: cl.z0, x1: x, z1: cl.z1, len, alongX: false, nx: cl.side, nz: 0, hp: 140, max: 140, group: g, panel, cracks: [cracks, cracks2], rubble, col, shake: 0 };
      A.segments.push(sg); cl.panelSeg = sg.i;
    });
    // the zone fence section in front of each cell's outer wall
    X.CELLS.forEach((cl) => { const sg = A.segments.find((q) => q.qzone && q.kind === 'fence' && !q.alongX && Math.abs(q.x - cl.fenceX) < 0.05 && cl.cz >= Math.min(q.z0, q.z1) && cl.cz <= Math.max(q.z0, q.z1)); cl.fenceSeg = sg ? sg.i : -1; });
    makeDoor('qdoor', 'quarantine block door', -20.2, B.minZ, 1.4, 'x', 1, -1.6, M(0x4a5048, EP.tex.make('metal'), { m: 0.5 }), 2.2);
    floor(B.maxX - B.minX, B.maxZ - B.minZ, M(0xffffff, (() => { const t = EP.tex.make('qtiles').clone(); t.repeat.set((B.maxX - B.minX) / 2.4, (B.maxZ - B.minZ) / 2.4); t.needsUpdate = true; return t; })(), { r: 0.55 }), (B.minX + B.maxX) / 2, 0.03, (B.minZ + B.maxZ) / 2);
    plane(3.6, 0.7, sign(['QUARANTINE BLOCK 9'], { bg: '#c8bfa4', size: 72 }), -19.5, h1 + 0.4, B.minZ - 0.17, Math.PI);
    // cells: concrete side walls, barred fronts with a barred door each
    wallZ(STATION_Z, B.minX, CORR.x0, h1, 0.2, cellW);
    cellsW.slice(0, -1).forEach((cl) => wallZ(cl.z1, B.minX, CORR.x0, h1, 0.2, cellW));
    wallZ(cellsE[0].z0, CORR.x1, B.maxX, h1, 0.2, cellW); cellsE.slice(0, -1).forEach((cl) => wallZ(cl.z1, CORR.x1, B.maxX, h1, 0.2, cellW));
    const barM = M(0x3a3c3a, null, { m: 0.75, r: 0.35 }), barGeo = new THREE.CylinderGeometry(0.018, 0.018, h1 - 0.1, 6);
    const barTex = (() => { const c = EP.tex.canvas(64, 128), g = c.getContext('2d'); g.clearRect(0, 0, 64, 128); g.fillStyle = '#3a3c3a'; for (let x = 4; x < 64; x += 16) g.fillRect(x, 0, 5, 128); g.fillRect(0, 0, 64, 8); g.fillRect(0, 60, 64, 6); g.fillRect(0, 120, 64, 8); const t = new THREE.CanvasTexture(c); return t; })();
    const barDoorM = new THREE.MeshStandardMaterial({ map: barTex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.4 });
    // bars stop people, not bullets or a guard's line of sight
    const bars = (x, z0, z1) => { for (let z = z0 + 0.08; z < z1; z += 0.17) inst('qbar', barGeo, barM, x, (h1 - 0.1) / 2, z); [0.12, 1.2, h1 - 0.15].forEach((yy) => box(0.05, 0.06, z1 - z0, barM, x, yy, (z0 + z1) / 2)); addCol(x - 0.06, x + 0.06, z0, z1, 'bars'); };
    const chairM = M(0x6a4a2a, EP.tex.make('planks')), steel = M(0x3a3e38, null, { m: 0.6 });
    const chair = (x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); box(0.44, 0.05, 0.42, chairM, 0, 0.45, 0, g); box(0.44, 0.45, 0.04, chairM, 0, 0.7, -0.2, g); [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach((q) => cyl(0.018, 0.018, 0.45, steel, q[0], 0.22, q[1], 5, g)); };
    X.CELLS.forEach((cl) => {
      bars(cl.front, cl.z0 + 0.1, cl.cz - 0.62); bars(cl.front, cl.cz + 0.62, cl.z1 - 0.1);
      box(0.06, 0.6, 1.24, barM, cl.front, h1 - 0.3, cl.cz);
      makeDoor('qcell' + cl.c, 'cell ' + (cl.c + 1) + ' door', cl.front, cl.cz - 0.6, 1.2, 'z', 1, cl.east ? -1.5 : 1.5, barDoorM, 2.3);
      plane(1.0, 0.32, sign(['CELL ' + (cl.c + 1) + ' · 5 SEATS'], { bg: '#d9b42a', border: '#111', size: 56, w: 384, h: 120 }), cl.front + (cl.east ? -0.08 : 0.08), 2.62, cl.cz - 1.4, cl.east ? -Math.PI / 2 : Math.PI / 2);
      const bx2 = cl.seats[0][0]; box(0.5, 0.06, cl.z1 - cl.z0 - 1.0, M(0x5a432c, EP.tex.make('planks')), bx2, 0.45, cl.cz); box(0.08, 0.45, cl.z1 - cl.z0 - 1.0, steel, bx2 + (cl.east ? 0.2 : -0.2), 0.22, cl.cz);
      addCol(bx2 - 0.28, bx2 + 0.28, cl.z0 + 0.5, cl.z1 - 0.5, 'furn');
      chair(cl.seats[3][0], cl.seats[3][1], 0); chair(cl.seats[4][0], cl.seats[4][1], Math.PI);
      cyl(0.16, 0.13, 0.3, M(0x5a5e58, null, { m: 0.5 }), (cl.x0 + cl.x1) / 2, 0.15, cl.z1 - 0.35, 10);
      box(0.8, 0.08, 1.7, M(0x5a5a48), (cl.x0 + cl.x1) / 2 + (cl.east ? 0.3 : -0.3), 0.05, cl.cz + 0.2);
    });
    // the guard station at the front: desks with food that never runs out, the kennel desk
    const white = M(0xe8e4d8, null, { r: 0.4 });
    [31.0, 33.4].forEach((z) => {
      box(1.9, 0.06, 0.8, wood, -23.4, 0.78, z); [[-24.25, -0.32], [-22.55, -0.32], [-24.25, 0.32], [-22.55, 0.32]].forEach((q) => cyl(0.03, 0.03, 0.78, steel, q[0], 0.39, z + q[1], 5));
      addCol(-24.35, -22.45, z - 0.42, z + 0.42, 'furn');
      chair(-23.85, z - 0.75, 0); chair(-22.95, z + 0.75, Math.PI);
    });
    const foodM = { bread: M(0xb07a3a), crust: M(0x8a5a2a), saus: M(0x8a3a2a), soup: M(0x9a5a2a, null, { r: 0.3 }), pot: M(0xd8c07a), mug: M(0x5a6a7a, null, { m: 0.3 }) };
    X.FOOD.forEach(([x, z], k) => {
      const g = new THREE.Group(); g.position.set(x, 0.81, z); scene.add(g);
      cyl(0.15, 0.12, 0.02, white, 0, 0.01, 0, 18, g);
      if (k % 2 === 0) { box(0.16, 0.06, 0.08, foodM.bread, -0.03, 0.05, 0.02, g); box(0.16, 0.012, 0.08, foodM.crust, -0.03, 0.08, 0.02, g); const sa = cyl(0.022, 0.022, 0.14, foodM.saus, 0.03, 0.04, -0.05, 8, g); sa.rotation.z = Math.PI / 2; }
      else { cyl(0.1, 0.07, 0.07, white, 0, 0.045, 0, 14, g); cyl(0.085, 0.085, 0.01, foodM.soup, 0, 0.075, 0, 14, g); [[0.12, 0.06], [-0.11, 0.07]].forEach((q) => { const pp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), foodM.pot); pp.position.set(q[0], 0.035, q[1]); g.add(pp); }); }
      cyl(0.035, 0.03, 0.09, foodM.mug, 0.17, 0.045, 0.1, 10, g);
      interact.push({ id: 'food:' + k, x, y: 0.86, z, r: 2.2, hit: [0.2, 0.12], label: () => EP.game.foodLabel(), use: () => EP.bus.emit('eat', k) });
    });
    // kennel desk: the dog seller stands behind the counter, crates beside him
    box(0.7, 1.0, 2.6, wood, -16.0, 0.5, 31.3); box(0.8, 0.06, 2.7, M(0x3a2a1a), -16.0, 1.02, 31.3); addCol(-16.35, -15.65, 30.0, 32.6, 'furn');
    [28.9, 33.7].forEach((z) => { box(0.9, 0.75, 0.9, M(0x6a5a3a, EP.tex.make('planks')), -14.6, 0.38, z); box(0.02, 0.55, 0.7, M(0x1a1a1a), -15.06, 0.38, z); addCol(-15.05, -14.15, z - 0.45, z + 0.45, 'furn'); });
    plane(2.0, 0.6, sign(['KENNEL', 'ARMOURED DOGS · 40 COINS'], { bg: '#2a3a28', fg: '#e6dcc3', border: '#c9a227', size: 64, size2: 26, gap: 56 }), B.maxX - 0.17, 2.2, 31.3, -Math.PI / 2);
    X.kennelKeeper = [-14.8, 0, 31.3];
    interact.push({ id: 'kennel', x: -16.0, y: 1.25, z: 31.3, r: 2.4, hit: [0.5, 0.45], label: () => 'Buy an armoured dog from the kennel master', use: () => EP.bus.emit('kennel') });
    plane(1.2, 0.8, sign(['STATION 9', 'FOOD IS FREE · EAT'], { bg: '#d8d0b8', size: 52, size2: 26, gap: 56 }), B.minX + 0.17, 1.7, 34.0, Math.PI / 2);
    // stairs up, with a rail on the corridor side
    const rampLen = Math.hypot(RAMP3.maxZ - 0.15 - RAMP3.minZ, UY);
    const ramp = box(RAMP3.maxX - RAMP3.minX, 0.12, rampLen, metal, (RAMP3.minX + RAMP3.maxX) / 2, UY / 2, (RAMP3.minZ + RAMP3.maxZ - 0.15) / 2); ramp.rotation.x = -Math.atan2(UY, RAMP3.maxZ - 0.15 - RAMP3.minZ);
    for (let k = 0; k < 14; k++) { const t = k / 14; box(RAMP3.maxX - RAMP3.minX, 0.03, 0.06, M(0x2a2a26), (RAMP3.minX + RAMP3.maxX) / 2, UY * t + 0.07, RAMP3.minZ + (RAMP3.maxZ - 0.15 - RAMP3.minZ) * t); }
    const railM = M(0x6a3a2a, null, { m: 0.5 });
    box(0.05, 0.05, RAMP3.maxZ - RAMP3.minZ, railM, RAMP3.minX - 0.05, UY / 2 + 1.0, (RAMP3.minZ + RAMP3.maxZ) / 2).rotation.x = -Math.atan2(UY, RAMP3.maxZ - RAMP3.minZ);
    addCol(RAMP3.minX - 0.12, RAMP3.minX - 0.02, RAMP3.minZ + 0.8, RAMP3.maxZ, 'wall', null, 2);
    plane(0.9, 0.3, sign(['UPSTAIRS · STORE · REST'], { size: 44, w: 512, h: 160, bg: '#d9b42a', border: '#111' }), -16.1, 2.45, STATION_Z - 0.12, Math.PI);
    [-16.45, -15.75].forEach((x) => cyl(0.006, 0.006, 0.4, M(0x111111), x, 2.78, STATION_Z - 0.12, 4));
    // the upgrade room at the back of the ground floor, behind its own door
    wallZ(UPG_Z, B.minX, B.maxX, h1, 0.2, cellW, [DOOR(-20.1, -18.9)]);
    makeDoor('qupg', 'upgrade room door', -20.1, UPG_Z, 1.2, 'x', 1, -1.6, M(0x4a5a48, EP.tex.make('metal'), { m: 0.5 }), 2.2);
    plane(1.8, 0.45, sign(['UPGRADES · WORKS'], { size: 66, bg: '#c8bfa4' }), -19.5, 2.62, UPG_Z - 0.11, Math.PI);
    const pipeM = M(0x6a5a3a, null, { m: 0.7, r: 0.4 }), red = M(0x8a2a1a, null, { m: 0.5 });
    cyl(0.8, 0.8, 2.0, M(0x4a4e48, EP.tex.make('metal'), { m: 0.7 }), -23.6, 1.0, 55.8, 16); addCol(-24.45, -22.75, 54.95, 56.65, 'furn');
    for (let k = 0; k < 4; k++) { const pp = cyl(0.07, 0.07, 8, pipeM, -19.5, 2.0 + k * 0.22, B.maxZ - 0.24, 8); pp.rotation.z = Math.PI / 2; }
    for (let x = -23; x <= -16; x += 1.75) box(0.06, 0.8, 0.1, steel, x, 2.33, B.maxZ - 0.2);
    for (let k = 0; k < 3; k++) { const gear = new THREE.Mesh(new THREE.TorusGeometry(0.35 - k * 0.08, 0.06, 6, 12), M(0x8a7a4a, null, { m: 0.8, r: 0.3 })); gear.position.set(-16.6 + k * 0.75, 1.5 + k * 0.3, B.maxZ - 0.25); scene.add(gear); (W.gears = W.gears || []).push(gear); }
    for (let k = 0; k < 4; k++) { const ga = cyl(0.1, 0.1, 0.04, M(0xe8e4d8), -21.4 + k * 0.6, 1.6, B.maxZ - 0.2, 12); ga.rotation.x = Math.PI / 2; box(0.01, 0.08, 0.01, red, -21.4 + k * 0.6, 1.62, B.maxZ - 0.17); }
    box(2.2, 0.08, 0.8, wood, -15.4, 0.9, 54.6); box(2.2, 0.9, 0.06, wood, -15.4, 0.45, 54.95); addCol(-16.5, -14.3, 54.2, 55.0, 'furn');
    for (let k = 0; k < 5; k++) box(0.18, 0.1, 0.12, M([0x8a8a84, 0x5a3a2a, 0xa8221a][k % 3], null, { m: 0.5 }), -16.2 + k * 0.4, 0.99, 54.5);
    const stand = new THREE.Group(); stand.position.set(-19.5, 0, 55.4); scene.add(stand);
    cyl(0.04, 0.06, 1.05, steel, 0, 0.52, 0, 6, stand); const tab = box(0.5, 0.34, 0.04, M(0x1a1a1a, null, { m: 0.4 }), 0, 1.15, 0, stand); tab.rotation.x = 0.5;
    const scr = box(0.44, 0.28, 0.01, M(0x000000, null, { e: 0x5ab0ff, ei: 1.2 }), 0, 1.165, -0.025, stand); scr.rotation.x = 0.5; W.tabletScreen = scr;
    addCol(-19.8, -19.2, 55.1, 55.7, 'furn');
    interact.push({ id: 'tablet', x: -19.5, y: 1.15, z: 55.1, r: 2.2, hit: [0.32, 0.25], label: () => 'Use the building upgrade tablet', use: () => EP.bus.emit('upgrades') });
    // upper floor slab with the stair opening, walls and roof
    const slab = (x0, x1, z0, z1) => { box(x1 - x0, 0.12, z1 - z0, concD, (x0 + x1) / 2, UY - 0.06, (z0 + z1) / 2); floor(x1 - x0, z1 - z0, planks, (x0 + x1) / 2, UY + 0.005, (z0 + z1) / 2); };
    slab(B.minX, RAMP3.minX, B.minZ, B.maxZ); slab(RAMP3.maxX, B.maxX, B.minZ, B.maxZ); slab(RAMP3.minX, RAMP3.maxX, B.minZ, STATION_Z); slab(RAMP3.minX, RAMP3.maxX, RAMP3.maxZ, B.maxZ);
    A.setLvl(1);
    wallZ(B.minZ, B.minX, B.maxX, h2, 0.3, S_IN, [WIN(-23.5, -22), WIN(-17, -15.5)], 'wall', 1, UY);
    wallZ(B.maxZ, B.minX, B.maxX, h2, 0.3, N_IN, [WIN(-23, -21.5), WIN(-17.5, -16)], 'wall', 1, UY);
    wallX(B.minX, B.minZ, B.maxZ, h2, 0.3, W_IN, [WIN(31, 32.5), WIN(44, 45.5), WIN(52, 53.5)], 'wall', 1, UY);
    wallX(B.maxX, B.minZ, B.maxZ, h2, 0.3, E_IN, [WIN(31, 32.5), WIN(46, 47.5), WIN(52, 53.5)], 'wall', 1, UY);
    wallZ(42.5, B.minX, RAMP3.minX - 0.2, h2, 0.15, paint, [DOOR(-21.4, -20.2)], 'wall', 1, UY);
    addCol(RAMP3.minX, RAMP3.maxX, STATION_Z - 0.05, STATION_Z + 0.1, 'wall', null, 1);
    A.setLvl(0);
    box(RAMP3.maxX - RAMP3.minX, 0.05, 0.05, railM, (RAMP3.minX + RAMP3.maxX) / 2, UY + 1.0, STATION_Z + 0.02);
    [RAMP3.minX + 0.05, (RAMP3.minX + RAMP3.maxX) / 2, RAMP3.maxX - 0.05].forEach((x) => cyl(0.025, 0.025, 1.0, railM, x, UY + 0.5, STATION_Z + 0.02, 5));
    box(B.maxX - B.minX + 0.4, 0.2, B.maxZ - B.minZ + 0.4, concD, (B.minX + B.maxX) / 2, UY + h2 + 0.1, (B.minZ + B.maxZ) / 2);
    box(B.maxX - B.minX + 0.8, 0.12, B.maxZ - B.minZ + 0.8, M(0x2c2f2b, EP.tex.make('metal')), (B.minX + B.maxX) / 2, UY + h2 + 0.26, (B.minZ + B.maxZ) / 2);
    // upstairs: the block store at the front, the guards' rest room at the back
    const y = UY;
    box(3.4, 1.0, 0.7, wood, -21.6, y + 0.5, 31.0); box(3.5, 0.06, 0.8, M(0x3a2a1a), -21.6, y + 1.02, 31.0);
    A.setLvl(1); addCol(-23.3, -19.9, 30.65, 31.35, 'furn'); A.setLvl(0);
    box(0.4, 0.25, 0.35, M(0x2a2a2a, null, { m: 0.5 }), -20.4, y + 1.18, 31.0);
    [[-24.5, 35.2], [-24.5, 38.4]].forEach(([x, z]) => { [0.5, 1.1, 1.7].forEach((hh) => box(0.5, 0.04, 2.4, M(0x4a3f30, EP.tex.make('planks')), x, y + hh, z)); for (let k = 0; k < 9; k++) box(0.22, 0.2, 0.18, M([0x8a2a1a, 0x2a5a8a, 0x8a7a2a, 0x3d4a2c][k % 4]), x, y + 0.62 + (k % 3) * 0.6, z - 0.9 + Math.floor(k / 3) * 0.9); });
    A.setLvl(1); addCol(-24.8, -24.2, 34.0, 39.6, 'furn'); A.setLvl(0);
    X.shopkeeper2 = [-21.6, y, 29.8];
    plane(2.6, 0.6, sign(['BLOCK STORE', 'MEDICINE · AMMUNITION · BRICKS'], { bg: '#2a3a28', fg: '#e6dcc3', border: '#c9a227', size: 60, size2: 22, gap: 56 }), -21.6, y + 2.1, B.minZ + 0.17, 0);
    interact.push({ id: 'shop2', x: -21.6, y: y + 1.2, z: 31.5, r: 2.2, hit: [0.6, 0.5], label: () => 'Buy from the block store', use: () => EP.bus.emit('shop2') });
    // the living quarters upstairs: bunks for the block guards, a table, a stove, lockers, and the duty roster
    const bm2 = M(0x3a3e38, null, { m: 0.6 }), mat2 = M(0x5a5a48), blanket = M(0x3a4a34), pillow = M(0xd8d2c0);
    const bunk = (x, z) => {
      [0.45, 1.5].forEach((hh) => { box(0.95, 0.12, 2.0, mat2, x, y + hh, z); box(0.9, 0.06, 1.3, blanket, x, y + hh + 0.08, z + 0.3); box(0.6, 0.08, 0.32, pillow, x, y + hh + 0.1, z - 0.75); });
      [[-0.47, -1], [0.47, -1], [-0.47, 1], [0.47, 1]].forEach((o) => cyl(0.03, 0.03, 1.9, bm2, x + o[0], y + 0.95, z + o[1], 6));
      box(0.03, 0.03, 0.5, bm2, x + 0.47, y + 1.05, z - 0.3); box(0.03, 0.03, 0.5, bm2, x + 0.47, y + 0.85, z - 0.3);
      A.setLvl(1); addCol(x - 0.52, x + 0.52, z - 1.05, z + 1.05, 'furn'); A.setLvl(0);
    };
    [[-24.1, 46.2], [-24.1, 50.4], [-24.1, 54.6], [-20.0, 55.3]].forEach(([x, z]) => bunk(x, z));
    const lw = M(0x5a432c, EP.tex.make('planks'));
    // the roster desk against the partition, where block guards are hired
    box(1.8, 0.06, 0.8, lw, -23.2, y + 0.8, 43.0); box(1.8, 0.8, 0.06, lw, -23.2, y + 0.4, 42.66);
    box(0.32, 0.01, 0.42, M(0xe6dcc3), -23.4, y + 0.84, 42.95); box(0.012, 0.012, 0.16, M(0x20307a), -23.0, y + 0.845, 42.95);
    A.setLvl(1); addCol(-24.1, -22.3, 42.6, 43.4, 'furn'); A.setLvl(0);
    plane(1.5, 0.75, sign(['BLOCK GUARDS', 'HIRE HERE · MAX 3 · PAID FROM FUND'], { bg: '#c8bfa4', border: '#203a20', size: 54, size2: 22, gap: 60 }), -23.2, y + 1.85, 42.62, 0);
    interact.push({ id: 'qrecruit', x: -23.2, y: y + 0.95, z: 43.05, r: 1.9, hit: [0.6, 0.35], label: () => EP.game.qRecruitLabel(), use: () => EP.bus.emit('qrecruit') });
    // a table with tea glasses and cards, four stools
    box(1.6, 0.06, 0.9, lw, -17.4, y + 0.76, 52.4); [[-0.72, -0.38], [0.72, -0.38], [-0.72, 0.38], [0.72, 0.38]].forEach((o) => cyl(0.03, 0.03, 0.76, bm2, -17.4 + o[0], y + 0.38, 52.4 + o[1], 5));
    A.setLvl(1); addCol(-18.25, -16.55, 51.9, 52.9, 'furn'); A.setLvl(0);
    [[-18.6, 52.4], [-16.2, 52.4], [-17.4, 51.4], [-17.4, 53.4]].forEach(([x, z]) => { cyl(0.18, 0.18, 0.05, lw, x, y + 0.46, z, 10); cyl(0.025, 0.025, 0.45, bm2, x, y + 0.22, z, 5); });
    [[-17.8, 52.3], [-17.1, 52.55], [-16.9, 52.2]].forEach(([x, z]) => { const gl = cyl(0.03, 0.025, 0.09, new THREE.MeshStandardMaterial({ color: 0x8a5a2a, transparent: true, opacity: 0.7, roughness: 0.1 }), x, y + 0.84, z, 8); void gl; });
    for (let k = 0; k < 5; k++) box(0.06, 0.004, 0.09, M(0xe8e4d8), -17.6 + k * 0.08, y + 0.795, 52.6 - k * 0.02).rotation.y = k * 0.4;
    // a cast-iron stove with its pipe up through the roof, a kettle on top
    box(0.7, 0.8, 0.6, M(0x2a2a28, null, { m: 0.5, r: 0.6 }), -15.0, y + 0.4, 56.3); box(0.3, 0.2, 0.02, M(0x1a0a04, null, { e: 0xff5a1a, ei: 0.8 }), -15.0, y + 0.35, 55.99);
    cyl(0.08, 0.08, 1.9, M(0x2a2a28, null, { m: 0.5 }), -15.0, y + 1.75, 56.4, 8); cyl(0.12, 0.1, 0.14, M(0x6a6e66, null, { m: 0.6 }), -14.9, y + 0.88, 56.2, 10);
    A.setLvl(1); addCol(-15.4, -14.6, 55.95, 56.65, 'furn'); A.setLvl(0);
    // a row of steel lockers on the east wall, one hanging open
    for (let k = 0; k < 4; k++) { const z = 45.2 + k * 0.62; box(0.5, 1.9, 0.6, M(0x4a5a4a, EP.tex.make('metal'), { m: 0.5 }), -14.42, y + 0.95, z); for (let v = 0; v < 3; v++) box(0.01, 0.02, 0.3, M(0x1a1a1a), -14.67, y + 1.6 + v * 0.05, z); }
    { const dg = new THREE.Group(); dg.position.set(-14.67, y, 47.06); dg.rotation.y = -1.1; scene.add(dg); box(0.02, 1.8, 0.58, M(0x4a5a4a, EP.tex.make('metal'), { m: 0.5 }), 0, 0.95, -0.29, dg); }
    A.setLvl(1); addCol(-14.7, -14.15, 44.9, 47.6, 'furn'); A.setLvl(0);
    // a rug and a radio on a crate
    { const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), M(0x6a2a1a, null, { r: 0.95 })); rug.rotation.x = -Math.PI / 2; rug.position.set(-17.4, y + 0.012, 52.4); scene.add(rug); }
    box(0.6, 0.5, 0.5, M(0x6a5a3a, EP.tex.make('planks')), -24.4, y + 0.25, 56.7); box(0.4, 0.22, 0.2, M(0x3a3d32, null, { m: 0.3 }), -24.4, y + 0.61, 56.7);
    A.setLvl(1); addCol(-24.7, -24.1, 56.45, 56.95, 'furn'); A.setLvl(0);
    plane(1.8, 0.5, sign(['LIVING QUARTERS'], { size: 62, bg: '#c8bfa4', w: 640, h: 180 }), -18.6, y + 2.15, 42.62, 0);
    [[-19.5, 2.7, 31, 0], [-22.9, 2.7, 32.2, 0], [-16.2, 2.7, 31.4, 0], [-19.5, 2.7, 39, 0], [-19.5, 2.7, 44.2, 0], [-19.5, 2.7, 49.4, 1], [-19.5, 2.7, 54.7, 0], [-21.5, UY + 2.55, 33.5, 0], [-15.8, UY + 2.55, 45, 0], [-21.5, UY + 2.55, 49.5, 1]].forEach((q) => qTube(q[0], q[1], q[2], q[3], q[1] > UY ? UY + h2 : UY - 0.12));
    // --- the power room east of the block: two breakers and the block radio
    const P = PROOM, conc2 = qconc;
    wallZ(P.minZ, P.minX, P.maxX, 2.6, 0.2, conc2, [DOOR(-12.2, -11.2)]); wallZ(P.maxZ, P.minX, P.maxX, 2.6, 0.2, conc2);
    wallX(P.minX, P.minZ, P.maxZ, 2.6, 0.2, conc2); wallX(P.maxX, P.minZ, P.maxZ, 2.6, 0.2, conc2);
    box(P.maxX - P.minX + 0.4, 0.15, P.maxZ - P.minZ + 0.4, concD, (P.minX + P.maxX) / 2, 2.68, (P.minZ + P.maxZ) / 2);
    floor(P.maxX - P.minX, P.maxZ - P.minZ, M(0x8a8a80, EP.tex.make('concrete')), (P.minX + P.maxX) / 2, 0.025, (P.minZ + P.maxZ) / 2);
    makeDoor('pdoor', 'power room door', -12.2, P.minZ, 1.0, 'x', 1, -1.6, M(0x4a5048, EP.tex.make('metal'), { m: 0.5 }), 2.2);
    plane(1.4, 0.4, sign(['BLOCK POWER'], { bg: '#d9b42a', border: '#111', size: 80 }), (P.minX + P.maxX) / 2, 2.35, P.minZ - 0.11, Math.PI);
    W.qBreakers = [];
    [-12.3, -11.2].forEach((x, i) => {
      const yb = 1.45, z = P.maxZ - 0.16, g = new THREE.Group(); g.position.set(x, yb, z); scene.add(g);
      box(0.55, 0.75, 0.16, M(0x4a5048, EP.tex.make('metal'), { m: 0.5 }), 0, 0, 0, g); box(0.47, 0.67, 0.01, M(0x1a1c1a), 0, 0, -0.081, g);
      const sw = [0, 1, 2].map((k) => { const pv = new THREE.Group(); pv.position.set(-0.14 + k * 0.14, 0, -0.09); g.add(pv); box(0.05, 0.18, 0.04, W.leverMats().m, 0, 0.06, 0, pv); box(0.054, 0.04, 0.044, W.leverMats().tip, 0, 0.15, 0, pv); return pv; });
      const lampB = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0x111111, null, { e: 0xff2a1a, ei: 1 })); lampB.position.set(0, 0.45, -0.05); g.add(lampB);
      const door = new THREE.Group(); door.position.set(-0.275, 0, -0.085); g.add(door);
      box(0.55, 0.75, 0.02, M(0x5a6258, EP.tex.make('metal'), { m: 0.5 }), 0.275, 0, -0.01, door); box(0.02, 0.08, 0.03, M(0xb0a070, null, { m: 0.8 }), 0.5, 0, -0.03, door);
      plane(0.22, 0.09, sign(['Q' + (i + 1)], { size: 100, w: 256, h: 120, bg: '#d9b42a', border: '#111' }), x, yb + 0.3, z - 0.105, Math.PI);
      W.qBreakers.push({ g, sw, lamp: lampB, door, open: 0, n: 0 });
      interact.push({ id: 'qbreaker' + i, x, y: yb, z: z - 0.2, r: 2.0, hit: [0.3, 0.4], label: () => EP.game.qBreakerLabel(i), use: () => EP.bus.emit('qbreaker', i) });
    });
    box(0.7, 0.06, 1.2, wood, -10.85, 0.8, 39.6); box(0.06, 0.8, 1.2, wood, -11.18, 0.4, 39.6); addCol(-11.2, -10.5, 39.0, 40.2, 'furn');
    const rg = new THREE.Group(); rg.position.set(-10.85, 0.83, 39.6); rg.rotation.y = -Math.PI / 2; scene.add(rg);
    box(0.8, 0.45, 0.38, M(0x3a3d32, null, { m: 0.3 }), 0, 0.23, 0, rg);
    const qFace = box(0.6, 0.26, 0.01, M(0x101410, null, { e: 0x204020, ei: 0 }), 0, 0.27, -0.195, rg);
    const qLampR = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M(0x111111, null, { e: 0xff2a1a, ei: 0 })); qLampR.position.set(-0.32, 0.4, -0.19); rg.add(qLampR);
    const knob = cyl(0.05, 0.05, 0.04, M(0x888888, null, { m: 0.7 }), 0.3, 0.1, -0.21, 12, rg); knob.rotation.x = Math.PI / 2;
    cyl(0.008, 0.008, 0.8, M(0x666666, null, { m: 0.8 }), 0.3, 0.85, 0.1, 5, rg).rotation.z = -0.2;
    W.qRadio = { face: qFace, lamp: qLampR };
    interact.push({ id: 'qradio', x: -11.0, y: 1.1, z: 39.6, r: 2.0, hit: [0.35, 0.3], label: () => EP.game.qRadioLabel(), use: () => EP.bus.emit('qradio') });
    qTube(-11.6, 2.4, 40, 0, 2.6);
    // --- the block's generator on the west side: lever, fuel pump and gauge
    const [gx, gz] = X.QGEN, gg = new THREE.Group(); gg.position.set(gx, 0, gz); scene.add(gg);
    box(1.0, 1.0, 1.6, M(0x5a6a3a, null, { m: 0.5 }), 0, 0.6, 0, gg);
    cyl(0.32, 0.32, 1.3, M(0x8a2a1a, null, { m: 0.4 }), 0, 1.4, 0, 12, gg).rotation.x = Math.PI / 2;
    cyl(0.06, 0.06, 1.4, M(0x2a2a2a), -0.3, 1.9, -0.5, 6, gg);
    W.qGenLamp = box(0.02, 0.1, 0.1, M(0x000000, null, { e: 0xff2a1a, ei: 1 }), 0.51, 0.95, 0.5, gg);
    box(0.02, 0.08, 0.5, M(0x111111), 0.51, 0.95, -0.2, gg);
    W.qGauge = box(0.025, 0.06, 0.48, M(0x000000, null, { e: 0xd9b45a, ei: 1 }), 0.525, 0.95, -0.2, gg);
    plane(0.5, 0.22, sign(['BLOCK GEN'], { size: 90, w: 384, h: 160 }), gx + 0.52, 1.35, gz, Math.PI / 2);
    W.qGen = gg;
    addCol(gx - 0.55, gx + 0.55, gz - 0.85, gz + 0.85, 'furn');
    interact.push({ id: 'qgen', x: gx + 0.55, y: 1.0, z: gz, r: 2.2, hit: [0.5, 0.5], label: () => EP.game.qGenLabel(), use: () => EP.bus.emit('qgenuse') });
    const [lx, lz] = X.QLEVER;
    box(0.3, 1.0, 0.3, M(0x3a3d3a, null, { m: 0.6 }), lx, 0.5, lz); addCol(lx - 0.18, lx + 0.18, lz - 0.18, lz + 0.18, 'furn');
    const qlp = new THREE.Group(); qlp.position.set(lx + 0.05, 1.02, lz); scene.add(qlp);
    box(0.045, 0.5, 0.045, W.leverMats().m, 0, 0.25, 0, qlp); const qk = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), W.leverMats().tip); qk.position.y = 0.5; qlp.add(qk);
    W.qLever = qlp;
    interact.push({ id: 'qlever', x: lx + 0.1, y: 1.3, z: lz, r: 2.0, hit: [0.25, 0.35], label: () => EP.game.qLeverLabel(), use: () => EP.bus.emit('qlever') });
    const [px, pz] = X.QPUMP;
    cyl(0.32, 0.32, 0.9, M(0x8a2a1a, null, { m: 0.4 }), px, 0.45, pz, 14); cyl(0.33, 0.33, 0.04, M(0x5a1a10, null, { m: 0.4 }), px, 0.6, pz, 14);
    cyl(0.03, 0.03, 0.7, M(0x555555, null, { m: 0.8 }), px, 1.2, pz, 6);
    const ph = new THREE.Group(); ph.position.set(px, 1.5, pz); scene.add(ph); box(0.5, 0.04, 0.04, M(0x2a2a2a, null, { m: 0.6 }), 0.2, 0, 0, ph); const phk = cyl(0.03, 0.03, 0.12, M(0x111111), 0.45, 0, 0, 6, ph); phk.rotation.x = Math.PI / 2;
    W.qPumpHandle = ph;
    const hose = cyl(0.025, 0.025, 2.5, M(0x1a1a1a), px + 0.2, 0.12, pz - 1.4, 6); hose.rotation.x = Math.PI / 2;
    addCol(px - 0.35, px + 0.35, pz - 0.35, pz + 0.35, 'furn');
    interact.push({ id: 'qpump', x: px + 0.2, y: 1.3, z: pz, r: 2.0, hit: [0.4, 0.4], label: () => EP.game.qPumpLabel(), use: () => EP.bus.emit('qpump') });
    plane(1.8, 0.5, sign(['GENERATOR · LEVER · FUEL PUMP'], { bg: '#d9b42a', border: '#111', size: 44, w: 768 }), ZONE.minX + 0.08, 2.4, 32.6, Math.PI / 2);
    W.qLamps = qLamps;
    buildUncanny();
    // --- the dumpster in the yard and the bag bin in the booth
    const [dx, dz] = X.DUMPSTER, dg = new THREE.Group(); dg.position.set(dx, 0, dz); scene.add(dg);
    const green = M(0x2e4a32, EP.tex.make('metal'), { m: 0.55, r: 0.5 });
    box(2.0, 1.15, 1.2, green, 0, 0.72, 0, dg); box(2.1, 0.08, 1.3, M(0x223826, null, { m: 0.5 }), 0, 1.3, 0, dg);
    [[-0.85, -0.5], [0.85, -0.5], [-0.85, 0.5], [0.85, 0.5]].forEach((q) => cyl(0.08, 0.08, 0.06, M(0x111111), q[0], 0.08, q[1], 10, dg).rotation.x = Math.PI / 2);
    const lid = new THREE.Group(); lid.position.set(0, 1.34, 0.6); dg.add(lid); box(2.05, 0.06, 1.25, M(0x1e3a22, null, { m: 0.5 }), 0, 0.03, -0.62, lid); W.dumpLid = lid;
    plane(1.2, 0.35, sign(['WASTE · BAGS ONLY'], { size: 60, bg: '#c8bfa4' }), dx, 0.95, dz - 0.61, Math.PI);
    addCol(dx - 1.05, dx + 1.05, dz - 0.62, dz + 0.62, 'furn');
    interact.push({ id: 'dumpster', x: dx, y: 1.1, z: dz - 0.5, r: 2.4, hit: [0.9, 0.6], cond: () => EP.game.bagFill() != null, label: () => EP.game.dumpLabel(), use: () => EP.bus.emit('dump') });
    const [bbx, bbz] = X.BAGBIN;
    cyl(0.28, 0.25, 0.8, M(0x4a4e48, EP.tex.make('metal'), { m: 0.5 }), bbx, 0.4, bbz, 14);
    const roll = cyl(0.09, 0.09, 0.3, M(0x111111, null, { r: 0.3 }), bbx, 0.9, bbz, 12); roll.rotation.z = Math.PI / 2;
    plane(0.5, 0.22, sign(['TRASH BAGS'], { size: 70, w: 384, h: 150, bg: '#c8bfa4' }), bbx, 0.55, bbz + 0.29, 0);
    addCol(bbx - 0.3, bbx + 0.3, bbz - 0.3, bbz + 0.3, 'furn');
    interact.push({ id: 'bagbin', x: bbx, y: 0.9, z: bbz, r: 2.2, hit: [0.3, 0.3], cond: () => EP.game.bagFill() == null, label: () => 'Take a trash bag', use: () => EP.bus.emit('takebag') });

    // doorways between the new rooms, for anyone walking room to room
    // (each point sits within 0.7 m of the room boundary, so walkers switch rooms before turning back)
    W.PORTALS.push(['yard', 'hall', -25.4, 16, -26.6, 16], ['hall', 'out', -27, 6.9, -27, 5.8], ['hall', 'qzone', -27, 23.4, -27, 24.6],
      ['qzone', 'qstation', -19.5, 27.4, -19.5, 28.6], ['qstation', 'qcorr', -19.5, 35.4, -19.5, 36.6], ['qzone', 'qpower', -11.7, 37.4, -11.7, 38.6], ['qcorr', 'qupg', -19.5, 51.4, -19.5, 52.6]);
    X.CELLS.forEach((cl) => W.PORTALS.push(['qcorr', 'qcell' + cl.c, cl.front + (cl.east ? -0.55 : 0.55), cl.cz, cl.front + (cl.east ? 0.55 : -0.55), cl.cz]));
    // the hallway covers this stretch of the west fence: the changed cannot get at it from outside
    A.segments.forEach((sg) => { if (Math.abs(sg.x + 26) < 0.01 && sg.z > 5 && sg.z < 22) sg.covered = true; });

    // ================= second guard barracks (appears when bought) =================
    const b2 = new THREE.Group(); scene.add(b2); b2.visible = false; W.barr2 = b2;
    const R2 = X.BARR2, brick = M(0x5e5a50, EP.tex.make('concrete'));
    const bx = (w, hh, d, m, x, yy, z) => box(w, hh, d, m, x, yy, z, b2);
    bx(R2.maxX - R2.minX, 2.8, 0.25, brick, (R2.minX + R2.maxX) / 2, 1.4, R2.minZ); bx(0.25, 2.8, R2.maxZ - R2.minZ, brick, R2.minX, 1.4, (R2.minZ + R2.maxZ) / 2); bx(0.25, 2.8, R2.maxZ - R2.minZ, brick, R2.maxX, 1.4, (R2.minZ + R2.maxZ) / 2);
    bx(2.5, 2.8, 0.25, brick, R2.minX + 1.25, 1.4, R2.maxZ); bx(3.3, 2.8, 0.25, brick, R2.maxX - 1.65, 1.4, R2.maxZ); bx(1.2, 0.55, 0.25, brick, R2.minX + 3.1, 2.53, R2.maxZ);
    bx(R2.maxX - R2.minX + 0.4, 0.2, R2.maxZ - R2.minZ + 0.4, brick, (R2.minX + R2.maxX) / 2, 2.9, (R2.minZ + R2.maxZ) / 2);
    const bunkPost = M(0x3a3e38, null, { m: 0.6 }), bunkCols = [];
    for (let k = 0; k < 3; k++) {
      const bxx = R2.minX + 1 + k * 2.2, bz = R2.minZ + 1.4;
      bx(0.9, 0.12, 2.0, M(0x5a5a48), bxx, 0.45, bz); bx(0.9, 0.12, 2.0, M(0x5a5a48), bxx, 1.4, bz);
      [[-0.45, -1], [0.45, -1], [-0.45, 1], [0.45, 1]].forEach((o) => bx(0.05, 1.8, 0.05, bunkPost, bxx + o[0], 0.9, bz + o[1]));
      bunkCols.push(addCol(bxx - 0.5, bxx + 0.5, bz - 1.05, bz + 1.05, 'furn'));
    }
    const sgn = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), sign(['BARRACKS B'], { size: 80, bg: '#c8bfa4' })); sgn.position.set((R2.minX + R2.maxX) / 2 + 1, 2.4, R2.maxZ + 0.14); b2.add(sgn);
    W.barr2Cols = [addCol(R2.minX, R2.maxX, R2.minZ - 0.12, R2.minZ + 0.12, 'wall'), addCol(R2.minX - 0.12, R2.minX + 0.12, R2.minZ, R2.maxZ, 'wall'), addCol(R2.maxX - 0.12, R2.maxX + 0.12, R2.minZ, R2.maxZ, 'wall'), addCol(R2.minX, R2.minX + 2.5, R2.maxZ - 0.12, R2.maxZ + 0.12, 'wall'), addCol(R2.maxX - 3.3, R2.maxX, R2.maxZ - 0.12, R2.maxZ + 0.12, 'wall')].concat(bunkCols);
    W.barr2Cols.forEach((c) => { c.on = false; });
    W.setBarracks2 = (on) => { b2.visible = !!on; W.barr2Cols.forEach((c) => { c.on = !!on; }); };
    interact.push({ id: 'recruit2', x: (R2.minX + R2.maxX) / 2, y: 1.0, z: R2.maxZ - 1.2, r: 1.8, cond: () => b2.visible, label: () => EP.game.recruitLabel(), use: () => EP.bus.emit('recruit') });

    // ================= mail gate, lockers and the contraband cage =================
    const mgm = chainMat(1.2, 1.6);
    makeDoor('mailgate', 'mail gate', 26, 6.05, 1.95, 'z', 1, 1.5, mgm, 2.6); makeDoor('mailgate2', 'mail gate', 26, 9.95, 1.95, 'z', -1, -1.5, mgm, 2.6);
    W.doors.mailgate.pair = 'mailgate2'; W.doors.mailgate2.pair = 'mailgate';
    A.segments.push({ i: A.segments.length, kind: 'gate', doors: ['mailgate', 'mailgate2'], x: 26, z: 8, x0: 26, z0: 6, x1: 26, z1: 10, len: 4, alongX: false, nx: 1, nz: 0, hp: 160, max: 160, shake: 0, col: { on: true } });
    plane(2.2, 0.55, sign(['MAIL GATE'], { bg: '#c8bfa4', size: 80 }), 26.15, 2.9, 8, -Math.PI / 2);
    box(0.08, 0.08, 2.9, G.mats.post, 26.08, 3.15, 8);
    // lockers under a shed roof
    const shedZ = 11.6;
    box(7.6, 0.1, 2.0, M(0x3a3e38, EP.tex.make('metal'), { m: 0.4 }), 20.8, 2.6, shedZ - 0.4).rotation.x = -0.08;
    [17.2, 24.4].forEach((x) => cyl(0.06, 0.06, 2.6, G.mats.post, x, 1.3, shedZ - 1.2, 6));
    box(7.4, 2.2, 0.3, conc, 20.8, 1.1, shedZ + 0.4); addCol(17.1, 24.5, shedZ + 0.25, shedZ + 0.55, 'wall'); addCol(17.15, 24.45, shedZ - 0.15, shedZ + 0.25, 'furn');
    EP.story.LOCKERS.forEach((name, i) => {
      // fifteen lockers in two tiers: eight below, seven above
      const top = i >= 8, x = 17.6 + (top ? 0.46 + (i - 8) * 0.92 : i * 0.92), y0 = top ? 1.0 : 0, g = new THREE.Group(); g.position.set(x, y0, shedZ + 0.05); scene.add(g);
      box(0.86, 0.95, 0.4, M(top ? 0x4a5a5a : 0x4a5a4a, EP.tex.make('metal'), { m: 0.5 }), 0, 0.48, 0, g);
      for (let k = 0; k < 3; k++) box(0.5, 0.015, 0.01, M(0x222222), 0, 0.78 + k * 0.05, -0.205, g);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.16), sign([name], { size: 90, w: 384, h: 120, bg: '#e6dcc3', border: '#203a20' })); lab.position.set(0, 0.5, -0.21); lab.rotation.y = Math.PI; g.add(lab);
      X.LOCKER_POS.push([x, shedZ - 0.4]);
      interact.push({ id: 'locker:' + i, x, y: y0 + 0.5, z: shedZ - 0.3, r: 1.5, dot: 0.7, hit: [0.4, 0.42], cond: () => EP.game.holdingParcel(), label: () => 'Put the parcel in ' + name + '\'s locker', use: () => EP.bus.emit('mailLocker', i) });
    });
    // contraband cage with the list of what is forbidden
    const [cx, cz] = X.CONTRA;
    fenceRun(cx - 1.2, cz - 1.0, cx + 1.2, cz - 1.0, 2.0, true, 'furn'); fenceRun(cx - 1.2, cz + 1.0, cx + 1.2, cz + 1.0, 2.0, true, 'furn');
    fenceRun(cx - 1.2, cz - 1.0, cx - 1.2, cz + 1.0, 2.0, true, 'furn'); fenceRun(cx + 1.2, cz - 1.0, cx + 1.2, cz + 0.0, 2.0, true, 'furn');
    box(0.8, 0.6, 0.6, M(0x5a2a1a, EP.tex.make('planks')), cx - 0.4, 0.3, cz); box(0.5, 0.4, 0.5, M(0x4a3a2a, EP.tex.make('planks')), cx + 0.5, 0.2, cz + 0.4);
    plane(1.4, 0.45, sign(['CONTRABAND'], { size: 80, bg: '#b8281e', fg: '#f0e6d0', border: '#f0e6d0' }), cx, 2.3, cz - 1.05, Math.PI);
    interact.push({ id: 'contra', x: cx + 1.25, y: 1.0, z: cz + 0.5, r: 1.9, cond: () => EP.game.holdingParcel(), label: () => 'Throw the parcel in the contraband cage', use: () => EP.bus.emit('mailContra') });
    const listTex = (() => { const c = EP.tex.canvas(384, 512), g = c.getContext('2d'); g.fillStyle = '#e6dcc3'; g.fillRect(0, 0, 384, 512); g.strokeStyle = '#8a1a12'; g.lineWidth = 10; g.strokeRect(6, 6, 372, 500); g.fillStyle = '#8a1a12'; g.font = '700 36px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('CONTRABAND', 192, 56); g.fillStyle = '#2a1a10'; g.font = '22px Oswald, sans-serif'; g.textAlign = 'left'; EP.story.CONTRABAND.forEach((t, i) => g.fillText('• ' + t, 30, 104 + i * 38)); return new THREE.CanvasTexture(c); })();
    const board = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), M(0xffffff, listTex)); board.position.set(cx + 1.6, 1.5, cz - 1.0); scene.add(board); board.rotation.y = Math.PI;
    cyl(0.04, 0.04, 2.0, G.mats.post, cx + 1.6, 1.0, cz - 0.98, 6);
    interact.push({ id: 'contralist', x: cx + 1.6, y: 1.5, z: cz - 1.4, r: 1.6, label: () => 'Read the contraband list', use: () => EP.bus.emit('contralist') });
    { const b2 = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.0), M(0xffffff, listTex)); b2.position.set(25.85, 1.6, 4.6); b2.rotation.y = -Math.PI / 2; scene.add(b2);
      interact.push({ id: 'contralist2', x: 25.7, y: 1.6, z: 4.6, r: 1.8, label: () => 'Read the contraband list (posted on the fence)', use: () => EP.bus.emit('contralist') }); }
    // parcels on the ground (shown by the game)
    W.parcels = [];
    const pm = [M(0x9a7a4a, EP.tex.make('planks')), M(0xb09060), M(0x7a6a4a)];
    for (let i = 0; i < 20; i++) {
      const g = new THREE.Group(); g.visible = false; scene.add(g);
      const s0 = 0.75 + (i % 3) * 0.12;
      box(0.42 * s0, 0.3 * s0, 0.34 * s0, pm[i % 3], 0, 0.15 * s0, 0, g); box(0.44 * s0, 0.02, 0.06, M(0x2a2a22), 0, 0.3 * s0 + 0.01, 0, g);
      const tag = box(0.14, 0.005, 0.09, M(0xe6dcc3), 0.06, 0.3 * s0 + 0.02, 0.08, g); void tag;
      W.parcels.push(g);
      interact.push({ id: 'parcel:' + i, x: 0, y: 0.4, z: 0, r: 1.7, dot: 0.55, cond: () => EP.game.parcelOnGround(i), label: () => EP.game.parcelLabel(i), use: () => EP.bus.emit('mailPick', i), dyn: g });
    }

    // ================= south door, blood trail, clearing, pistol, village =================
    makeDoor('sdoor', 'small door in the south fence', -8.6, 22, 1.2, 'x', 1, -1.6, chainMat(0.8, 1.4), 2.3);
    A.segments.push({ i: A.segments.length, kind: 'gate', doors: ['sdoor'], x: -8, z: 22, x0: -8.6, z0: 22, x1: -7.4, z1: 22, len: 1.2, alongX: true, nx: 0, nz: 1, hp: 140, max: 140, shake: 0, col: { on: true } });
    // blood only shows under the UV lamp
    const trail = new THREE.Group(); trail.visible = false; scene.add(trail); W.uvTrail = trail;
    const bm = new THREE.MeshBasicMaterial({ color: 0x3a5cff, transparent: true, opacity: 0.9, depthWrite: false });
    const rr = EP.RNG(31);
    for (let i = 0; i < TRAIL.length - 1; i++) {
      const [ax, az] = TRAIL[i], [bx2, bz2] = TRAIL[i + 1], len = Math.hypot(bx2 - ax, bz2 - az);
      for (let t = 0; t < len; t += 0.95) {
        const sp = new THREE.Mesh(new THREE.CircleGeometry(0.08 + rr.next() * 0.12, 7), bm); sp.rotation.x = -Math.PI / 2;
        sp.position.set(ax + (bx2 - ax) * t / len + rr.range(-0.4, 0.4), 0.03, az + (bz2 - az) * t / len + rr.range(-0.4, 0.4)); trail.add(sp);
        if (rr.next() < 0.3) { const dr = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.5), bm); dr.rotation.x = -Math.PI / 2; dr.rotation.z = rr.next() * 3; dr.position.copy(sp.position); trail.add(dr); }
      }
    }
    const logM0 = M(0x4a3a2a, EP.tex.make('planks'));
    // a pool of it in the clearing
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.1, 14), bm); pool.rotation.x = -Math.PI / 2; pool.position.set(X.CLEARING[0], 0.031, X.CLEARING[1]); trail.add(pool);
    // the pistol: a dull steel shape in the grass with a glint that catches the eye
    const pg = new THREE.Group(); pg.position.set(X.PISTOL[0], 0.05, X.PISTOL[1]); pg.rotation.y = 0.7; scene.add(pg); W.groundPistol = pg;
    box(0.04, 0.03, 0.18, M(0x2a2c2a, null, { m: 0.8, r: 0.3 }), 0, 0.02, 0, pg); box(0.035, 0.02, 0.06, M(0x5a3a20), 0, 0.0, -0.08, pg).rotation.x = 0.3;
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9 })); glint.position.y = 0.08; pg.add(glint);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.25, 3.5, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })); shaft.position.y = 1.75; pg.add(shaft);
    pg.userData = { glint, shaft };
    interact.push({ id: 'groundPistol', x: X.PISTOL[0], y: 0.3, z: X.PISTOL[1], r: 2.0, dot: 0.4, cond: () => pg.visible, label: () => 'Take the dead guard\'s pistol', use: () => EP.bus.emit('groundPistol', 1) });
    // two of the Post 9 patrol, dead on the trail with their pistols beside them
    if (EP.human) X.DEAD.forEach(([x, z, ry, rz]) => {
      const h = EP.human.build({ coat: 0x4a5a3a, pants: 0x3a4030, trim: 0x4a5a3a, buttons: 0x8a8a6a, hat: 'ushanka', stubble: true, skin: 0xb89a88, hair: 0x2a2018, name: '' });
      h.rotation.set(-Math.PI / 2, 0, rz, 'YXZ'); h.rotation.y = ry; h.position.set(x, 0.18, z); scene.add(h);
      const u = h.userData; if (u && u.armL) { u.armL.rotation.x = -2.2; u.armR && (u.armR.rotation.z = -0.6); }
      const bp = new THREE.Mesh(new THREE.CircleGeometry(0.9, 12), new THREE.MeshStandardMaterial({ color: 0x3a0808, roughness: 0.25 })); bp.rotation.x = -Math.PI / 2; bp.position.set(x + 0.3, 0.03, z + 0.2); scene.add(bp);
      addCol(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'prop');
    });
    { const pg2 = new THREE.Group(); pg2.position.set(X.PISTOL2[0], 0.05, X.PISTOL2[1]); pg2.rotation.y = -0.5; scene.add(pg2); W.groundPistol2 = pg2;
      box(0.04, 0.03, 0.18, M(0x2a2c2a, null, { m: 0.8, r: 0.3 }), 0, 0.02, 0, pg2); box(0.035, 0.02, 0.06, M(0x5a3a20), 0, 0.0, -0.08, pg2).rotation.x = 0.3;
      const gl2 = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a0, transparent: true, opacity: 0.9 })); gl2.position.y = 0.08; pg2.add(gl2);
      interact.push({ id: 'groundPistol2', x: X.PISTOL2[0], y: 0.3, z: X.PISTOL2[1], r: 2.0, dot: 0.4, cond: () => pg2.visible, label: () => 'Take the second guard\'s pistol', use: () => EP.bus.emit('groundPistol', 2) }); }
    // the fork: a signpost, the village up the trail, the old power station off to the east
    { const fx = X.FORK[0] + 3.4, fz = X.FORK[1] - 5.2; cyl(0.07, 0.07, 2.8, logM0, fx, 1.4, fz, 6);
      const arrow = (lines, y, ry, col) => { const g = new THREE.Group(); g.position.set(fx, y, fz); g.rotation.y = ry; scene.add(g); const b = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.42), sign(lines, { bg: col, fg: '#f0ece0', border: '#1a1a1a', size: 46, size2: 26, gap: 50, w: 512, h: 128 })); b.position.x = 0.8; g.add(b); const b2 = b.clone(); b2.rotation.y = Math.PI; b2.position.z = -0.01; g.add(b2); };
      arrow(['КАМЕНКА · KAMENKA', 'left fork'], 2.45, -0.93, '#2a5a8a'); arrow(['PATROL ROUTE · OZERKI', 'right fork'], 2.0, -2.09, '#6a5a2a'); }
    // a wall inside a rotated group: short boxes along it so the walls block without a fat invisible box
    function wallCols(g, x0, z0, x1, z1) {
      const a = new THREE.Vector3(x0, 0, z0).applyMatrix4(g.matrixWorld), b = new THREE.Vector3(x1, 0, z1).applyMatrix4(g.matrixWorld);
      const n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.6));
      for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, ax = a.x + (b.x - a.x) * t0, az = a.z + (b.z - a.z) * t0, bx = a.x + (b.x - a.x) * t1, bz = a.z + (b.z - a.z) * t1; addCol(Math.min(ax, bx) - 0.1, Math.max(ax, bx) + 0.1, Math.min(az, bz) - 0.1, Math.max(az, bz) + 0.1, 'prop'); }
    }
    // Kamenka: an abandoned village with every door open
    const V = VILLAGE, logM = M(0x4a3a2a, EP.tex.make('planks')), roofM = M(0x3a3028, EP.tex.make('planks')), vr = EP.RNG(77);
    [[-10, 0, 0.1], [8, -4, -0.2], [-9, 12, 0.3], [9, 10, -0.1], [0, 18, 0]].forEach(([dx, dz, ry], i) => {
      const g = new THREE.Group(); g.position.set(V.x + dx, 0, V.z + dz); g.rotation.y = ry + (dx > 0 ? -Math.PI / 2 : Math.PI / 2); scene.add(g);
      const w = 5, d = 4, hh = 2.4;
      box(w, hh, 0.2, logM, 0, hh / 2, -d / 2, g); box(0.2, hh, d, logM, -w / 2, hh / 2, 0, g); box(0.2, hh, d, logM, w / 2, hh / 2, 0, g);
      box(1.8, hh, 0.2, logM, -1.6, hh / 2, d / 2, g); box(1.8, hh, 0.2, logM, 1.6, hh / 2, d / 2, g); box(1.4, 0.5, 0.2, logM, 0, hh - 0.25, d / 2, g);
      const door = box(1.1, 1.9, 0.06, M(0x3a2a1a, EP.tex.make('planks')), 0.9, 0.95, d / 2 + 0.55, g); door.rotation.y = 1.4;
      if (i !== 2) { [-1, 1].forEach((sd) => { const rf = box(w + 0.6, 0.1, d * 0.62, roofM, 0, hh + 0.55, sd * d * 0.25, g); rf.rotation.x = sd * 0.55; }); }
      else box(w * 0.5, 0.1, d * 0.5, roofM, 1, 0.3, 0.3, g).rotation.z = 0.4;
      box(0.6, 0.6, 0.02, M(0x101010), -1.6, 1.4, d / 2 + 0.11, g);
      g.updateMatrixWorld(true);
      [[-w / 2, -d / 2, w / 2, -d / 2], [-w / 2, -d / 2, -w / 2, d / 2], [w / 2, -d / 2, w / 2, d / 2], [-w / 2, d / 2, -0.7, d / 2], [0.7, d / 2, w / 2, d / 2]].forEach((q) => wallCols(g, q[0], q[1], q[2], q[3]));
    });
    // well, cart, laundry, a fallen fence
    cyl(0.8, 0.85, 0.8, M(0x6a6a60, EP.tex.make('concrete')), V.x, 0.4, V.z + 5, 14); addCol(V.x - 0.85, V.x + 0.85, V.z + 4.15, V.z + 5.85, 'prop');
    [[-0.7, 0], [0.7, 0]].forEach((q) => cyl(0.05, 0.05, 1.6, logM, V.x + q[0], 1.2, V.z + 5, 5)); box(1.6, 0.08, 0.08, logM, V.x, 2.0, V.z + 5);
    const cart = new THREE.Group(); cart.position.set(V.x + 4, 0, V.z + 3); cart.rotation.set(0, 0.6, 0.35); scene.add(cart); box(1.6, 0.4, 1.0, logM, 0, 0.6, 0, cart); addCol(V.x + 3.3, V.x + 4.7, V.z + 2.3, V.z + 3.7, 'prop'); [[-0.8, 0.5], [0.8, 0.5]].forEach((q) => { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 12), logM); wh.position.set(q[0] * 0.6, 0.4, q[1]); cart.add(wh); });
    cyl(0.04, 0.04, 2.2, logM, V.x - 4, 1.1, V.z + 6, 5); cyl(0.04, 0.04, 2.2, logM, V.x - 1, 1.1, V.z + 9, 5);
    for (let k = 0; k < 4; k++) { const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), M([0xd8d0c0, 0x8a3a2a, 0x4a5a7a, 0xc8c0a0][k], null, { side: THREE.DoubleSide })); cl.position.set(V.x - 4 + (k + 0.5) * 0.75, 1.75, V.z + 6 + (k + 0.5) * 0.75); cl.rotation.y = -0.785; scene.add(cl); }
    plane(1.6, 0.5, sign(['КАМЕНКА · KAMENKA'], { bg: '#2a5a8a', fg: '#f0f0e8', size: 56 }), V.x + 2, 1.6, V.z - 12, 0);
    cyl(0.05, 0.05, 1.4, G.mats.post, V.x + 2, 0.7, V.z - 12.05, 5);

    // ================= the grid substation =================
    const dirt = M(0x4a3e2c, (() => { const t = EP.tex.make('ground').clone(); t.repeat.set(1, 6); t.needsUpdate = true; return t; })());
    for (let i = 0; i < GRID_PATH.length - 1; i++) {
      const [ax, az] = GRID_PATH[i], [bx3, bz3] = GRID_PATH[i + 1], len = Math.hypot(bx3 - ax, bz3 - az);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4, len + 1.5), dirt); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(bx3 - ax, bz3 - az) + Math.PI; m.position.set((ax + bx3) / 2, 0.027, (az + bz3) / 2); scene.add(m);
    }
    plane(2.2, 0.7, sign(['GRID SUBSTATION', 'VOLKOVO-2 · NORTH-EAST'], { bg: '#d9b42a', border: '#111', size: 54, size2: 26, gap: 56 }), 40, 2.2, 1.2, -Math.PI / 4);
    cyl(0.05, 0.05, 2.2, G.mats.post, 40, 1.1, 1.1, 5);
    const gc = M(0x8a8a82, EP.tex.make('concrete')), gcd = M(0x5a5a54, EP.tex.make('concrete'));
    // platform and the wide stairs up to it
    box(GP.maxX - GP.minX, GH, GP.maxZ - GP.minZ, gcd, (GP.minX + GP.maxX) / 2, GH / 2, (GP.minZ + GP.maxZ) / 2);
    floor(GP.maxX - GP.minX, GP.maxZ - GP.minZ, M(0x6e6e66, EP.tex.make('concrete')), (GP.minX + GP.maxX) / 2, GH + 0.01, (GP.minZ + GP.maxZ) / 2);
    const steps = 7;
    for (let k = 0; k < steps; k++) { const t = (k + 1) / steps; box(GSTAIR.maxX - GSTAIR.minX, GH * t, (GSTAIR.maxZ - GSTAIR.minZ) / steps, gc, (GSTAIR.minX + GSTAIR.maxX) / 2, GH * t / 2, GSTAIR.maxZ - (k + 0.5) * (GSTAIR.maxZ - GSTAIR.minZ) / steps); }
    [GSTAIR.minX - 0.15, GSTAIR.maxX + 0.15].forEach((x) => { const r = box(0.08, 0.08, 5, railM, x, GH + 0.9, (GSTAIR.minZ + GSTAIR.maxZ) / 2); r.rotation.x = -0.3; });
    // the platform edge: low parapet, open only at the stairs
    addCol(GP.minX, GSTAIR.minX, GP.maxZ - 0.15, GP.maxZ + 0.15, 'wall'); addCol(GSTAIR.maxX, GP.maxX, GP.maxZ - 0.15, GP.maxZ + 0.15, 'wall');
    addCol(GP.minX - 0.15, GP.minX + 0.15, GP.minZ, GP.maxZ, 'wall'); addCol(GP.maxX - 0.15, GP.maxX + 0.15, GP.minZ, GP.maxZ, 'wall'); addCol(GP.minX, GP.maxX, GP.minZ - 0.15, GP.minZ + 0.15, 'wall');
    addCol(GSTAIR.minX - 0.2, GSTAIR.minX, GSTAIR.minZ, GSTAIR.maxZ, 'wall'); addCol(GSTAIR.maxX, GSTAIR.maxX + 0.2, GSTAIR.minZ, GSTAIR.maxZ, 'wall');
    [[GP.minX, GSTAIR.minX], [GSTAIR.maxX, GP.maxX]].forEach(([a, b]) => box(b - a, 0.5, 0.25, gc, (a + b) / 2, GH + 0.25, GP.maxZ - 0.12));
    box(0.25, 0.5, GP.maxZ - GP.minZ, gc, GP.minX + 0.12, GH + 0.25, (GP.minZ + GP.maxZ) / 2); box(0.25, 0.5, GP.maxZ - GP.minZ, gc, GP.maxX - 0.12, GH + 0.25, (GP.minZ + GP.maxZ) / 2);
    box(GP.maxX - GP.minX, 0.5, 0.25, gc, (GP.minX + GP.maxX) / 2, GH + 0.25, GP.minZ + 0.12);
    // the main hall: tall concrete walls with a big gate in front
    const HH = 9, gy = GH;
    const big = (w, hh, d, x, yy, z, m) => box(w, hh, d, m || gc, x, gy + yy, z);
    big(GB.maxX - GB.minX, HH, 0.6, (GB.minX + GB.maxX) / 2, HH / 2, GB.minZ, gc); addCol(GB.minX, GB.maxX, GB.minZ - 0.3, GB.minZ + 0.3, 'wall');
    big(0.6, HH, GB.maxZ - GB.minZ, GB.minX, HH / 2, (GB.minZ + GB.maxZ) / 2); addCol(GB.minX - 0.3, GB.minX + 0.3, GB.minZ, GB.maxZ, 'wall');
    big(0.6, HH, GB.maxZ - GB.minZ, GB.maxX, HH / 2, (GB.minZ + GB.maxZ) / 2); addCol(GB.maxX - 0.3, GB.maxX + 0.3, GB.minZ, GB.maxZ, 'wall');
    big(82.5 - GB.minX, HH, 0.6, (GB.minX + 82.5) / 2, HH / 2, GB.maxZ); addCol(GB.minX, 82.5, GB.maxZ - 0.3, GB.maxZ + 0.3, 'wall');
    big(GB.maxX - 85.5, HH, 0.6, (85.5 + GB.maxX) / 2, HH / 2, GB.maxZ); addCol(85.5, GB.maxX, GB.maxZ - 0.3, GB.maxZ + 0.3, 'wall');
    big(3, HH - 4, 0.6, 84, 4 + (HH - 4) / 2, GB.maxZ);
    big(GB.maxX - GB.minX + 1, 0.5, GB.maxZ - GB.minZ + 1, (GB.minX + GB.maxX) / 2, HH + 0.25, (GB.minZ + GB.maxZ) / 2, gcd);
    // pilasters and a band of high windows
    for (let x = GB.minX + 2; x < GB.maxX; x += 4) big(0.5, HH, 0.4, x, HH / 2, GB.maxZ + 0.4, gcd);
    for (let x = GB.minX + 4; x < GB.maxX - 2; x += 4) box(1.4, 0.9, 0.05, M(0x1a2622, null, { m: 0.6, r: 0.1 }), x, gy + HH - 1.4, GB.maxZ + 0.32);
    plane(8, 1.2, sign(['VOLKOVO-2 GRID SUBSTATION'], { bg: '#c8bfa4', size: 64 }), 84, gy + HH - 2.6, GB.maxZ + 0.32, 0);
    floor(GB.maxX - GB.minX, GB.maxZ - GB.minZ, M(0x6a6a62, EP.tex.make('tiles')), (GB.minX + GB.maxX) / 2, gy + 0.02, (GB.minZ + GB.maxZ) / 2);
    makeDoor('griddoor', 'substation gate', 82.5, GB.maxZ, 1.5, 'x', 1, -1.5, M(0x4a5048, EP.tex.make('metal'), { m: 0.6 }), 4, gy);
    makeDoor('griddoor2', 'substation gate', 85.5, GB.maxZ, 1.5, 'x', -1, 1.5, M(0x4a5048, EP.tex.make('metal'), { m: 0.6 }), 4, gy);
    W.doors.griddoor.pair = 'griddoor2'; W.doors.griddoor2.pair = 'griddoor';
    // remove the plain open/close prompts: the gate only moves with the lever
    for (let i = interact.length - 1; i >= 0; i--) if (interact[i].id === 'door:griddoor' || interact[i].id === 'door:griddoor2') interact.splice(i, 1);
    // gate lever outside
    const lv = new THREE.Group(); lv.position.set(88.4, gy, GB.maxZ + 1.4); scene.add(lv);
    box(0.4, 1.0, 0.3, M(0x3a3d3a, null, { m: 0.6 }), 0, 0.5, 0, lv); const lp2 = new THREE.Group(); lp2.position.set(0, 1.0, 0); lv.add(lp2);
    box(0.045, 0.5, 0.045, W.leverMats().m, 0, 0.25, 0, lp2); { const tk = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), W.leverMats().tip); tk.position.y = 0.5; lp2.add(tk); } W.gridLever = lp2;
    addCol(88.2, 88.6, GB.maxZ + 1.25, GB.maxZ + 1.55, 'furn');
    interact.push({ id: 'gridgate', x: 88.4, y: gy + 1.1, z: GB.maxZ + 1.6, r: 1.8, label: () => EP.game.gridLabel('gate'), use: () => EP.bus.emit('grid', 'gate') });
    // three turbines with valve wheels
    W.valves = [];
    [74, 84, 94].forEach((x, i) => {
      const t = cyl(2.0, 2.0, 5.0, M(0x4a5a4a, EP.tex.make('metal'), { m: 0.6 }), x, gy + 2.6, -66, 20); t.rotation.x = Math.PI / 2;
      cyl(1.4, 1.4, 0.4, M(0x3a3e38, null, { m: 0.7 }), x, gy + 2.6, -63.3, 18).rotation.x = Math.PI / 2;
      box(4.2, 0.5, 6, gcd, x, gy + 0.25, -66); addCol(x - 2.1, x + 2.1, -69, -63, 'furn');
      for (let k = 0; k < 6; k++) box(0.15, 4.6, 0.15, M(0x6a5a3a, null, { m: 0.7 }), x - 2.2 + (k % 2) * 4.4, gy + 2.6, -68.5 + Math.floor(k / 2) * 2.5);
      const vw = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.04, 6, 16), M(0xa8221a, null, { m: 0.5 })); vw.position.set(x + 1.8, gy + 1.3, -62.4); scene.add(vw);
      [0, Math.PI / 2].forEach((a) => { const sp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.035, 0.035), M(0xa8221a, null, { m: 0.5 })); sp.rotation.z = a; vw.add(sp); });
      cyl(0.08, 0.08, 1.3, M(0x6a5a3a, null, { m: 0.7 }), x + 1.8, gy + 0.65, -62.55, 8);
      cyl(0.06, 0.06, 0.2, M(0x6a5a3a, null, { m: 0.7 }), x + 1.8, gy + 1.3, -62.5, 8).rotation.x = Math.PI / 2;
      W.valves.push(vw);
      interact.push({ id: 'valve' + i, x: x + 1.8, y: gy + 1.3, z: -62.1, r: 1.8, label: () => EP.game.gridLabel('valve', i), use: () => EP.bus.emit('grid', 'valve', i) });
      plane(0.8, 0.3, sign(['TURBINE ' + (i + 1)], { size: 70, w: 384, h: 140, bg: '#d9b42a', border: '#111' }), x, gy + 3.55, -63.08, 0);
    });
    // control room at the back with the master switch
    big(14, 3.2, 0.25, 84, 1.6, -71, M(0xd8d4c4, EP.tex.make('wallpaper')));
    big(0.25, 3.2, 7, 77, 1.6, -74.5, M(0xd8d4c4, EP.tex.make('wallpaper'))); addCol(76.88, 77.12, -78, -71, 'wall');
    big(0.25, 3.2, 7, 91, 1.6, -74.5, M(0xd8d4c4, EP.tex.make('wallpaper'))); addCol(90.88, 91.12, -78, -71, 'wall');
    box(1.4, 2.25, 0.27, M(0x101010), 84, gy + 1.12, -70.99); // doorway
    addCol(77, 83.3, -71.12, -70.88, 'wall'); addCol(84.7, 91, -71.12, -70.88, 'wall');
    box(6, 1.0, 0.8, M(0x3a4030, null, { m: 0.4 }), 84, gy + 0.5, -77.2); addCol(81, 87, -77.6, -76.8, 'furn');
    box(6.2, 0.75, 0.1, M(0x2e3428, null, { m: 0.4 }), 84, gy + 1.42, -77.64);
    for (let k = 0; k < 8; k++) box(0.5, 0.35, 0.02, M(0x000000, null, { e: k % 3 ? 0x3a7a3a : 0xd9b42a, ei: 0.7 }), 81.4 + k * 0.75, gy + 1.5, -77.58);
    const ms = new THREE.Group(); ms.position.set(84, gy + 1.15, -76.7); scene.add(ms); box(0.6, 0.8, 0.2, M(0x5a6258, EP.tex.make('metal'), { m: 0.5 }), 0, 0, 0, ms);
    const mh = new THREE.Group(); mh.position.set(0, 0, 0.14); ms.add(mh); box(0.06, 0.4, 0.06, M(0xc0201a), 0, 0.2, 0.06, mh); W.masterSwitch = mh;
    interact.push({ id: 'master', x: 84, y: gy + 1.3, z: -76.1, r: 1.8, label: () => EP.game.gridLabel('master'), use: () => EP.bus.emit('grid', 'master') });
    W.LAMPS.push([84, gy + 6, -60], [84, gy + 2.6, -74]);
    // transformers and pylons outside
    [[66.5, -60], [66.5, -70], [101.5, -60], [101.5, -70]].forEach(([x, z]) => { box(2.2, 2.4, 2.6, M(0x4a5a4a, EP.tex.make('metal'), { m: 0.5 }), x, gy + 1.2, z); for (let k = 0; k < 3; k++) cyl(0.08, 0.12, 0.9, M(0x8a6a4a), x - 0.6 + k * 0.6, gy + 2.85, z, 8); });
    [[66.5, -60], [66.5, -70], [101.5, -60], [101.5, -70]].forEach(([x, z]) => addCol(x - 1.1, x + 1.1, z - 1.3, z + 1.3, 'furn'));
    cyl(1.0, 1.3, 16, gcd, 98, gy + 8, -80, 14);
    W.gridZone = { x: 84, z: -64, r: 18 };
    buildRadioComplex();
    if (EP.lab) EP.lab.build(A);
    if (EP.veh) EP.veh.build(A);
    if (EP.ps) EP.ps.build(A);
    if (EP.rb) EP.rb.build(A);
    if (EP.town) EP.town.build(A);
    if (EP.cull) EP.cull.build(A);
    if (EP.d10) EP.d10.build(A);
  };

  EP.worldExtra = X;
})(window.EP);
