/* Day 3: the radio base "Luch" at the end of the middle path through the forest.
   - The third citizen goes for the glass. When it is dead every light in the post dies and stays dead: the lever
     will not hold. The lieutenant walks up to the guards and sends them down the middle path at the fork to the radio
     base, a huge concrete block deep in the forest. The daily checks are called off: the mission replaces them.
   - Five large breakers bring the line back, and 30 mini breakers feed them. Each large breaker only takes when the
     mini breakers of its part of the base are on.
   - Floor 1 (made smaller, Dec 2026): steps up to a blast door, a stairwell up to floor 2 in the entrance hall, the old back stairs walled off; minis: 3 by large breaker 1 (west room), 5 along the west cross hall, 2 along the east.
   - Floor 1 (older notes): a huge main hall (one mini breaker), a hallway north with two big rooms (west: desk, shelves and large
     breaker 1 with three mini breakers on it; east: a broken cell, fallen desks, three small ones and a locked trapdoor),
     a cross hall west and east with three rooms each side (east: two mini breakers, ammo and batteries; west: four
     mini breakers), the stairs up at the junction. Twelve small ones in all. Red emergency lamps.
   - Floor 2 (ten times the floor below, pitch black but for red lamps): a reinforced door opened by working its lock,
     a check room, a second door shot down (five pistol rounds or one shotgun shell), a front hall, the very long
     middle hall and the right and left halls, joined at the back. A large grey spider with tentacles and spikes hunts
     the halls (3200 health); every 80 damage it takes, it runs. The cell room behind a fence gate holds 35 of the
     changed in steel cells, five mini breakers and large breaker 2 (four levers and a button): once it is on, the
     changed start breaking out and in four minutes they are loose. The right hall: ten big rooms, coins and ammo, four
     mini breakers and large breaker 3 behind a grey door you shoot open. The left hall: ten rooms, one mini breaker,
     large breaker 4 and the five-digit code for the trapdoor on floor 1.
   - The bunker under the trapdoor: a long steel hall with ten rooms each side, twelve small ones, ten mini breakers;
     at its end a gargantuan lit room under a cone, a glass dome and a spire. Before the last breaker can be thrown the
     spider comes down the spire and lands with a crash. It hunts whoever is closest or hurts it most, lunges, bites,
     stabs with its spiked arms, and at every 35% of its health lost it stops and fires volleys of grey spikes.
   - With the fifth breaker on, power comes back at the post: back to the window for the last seven citizens.
   All three levels are closed interiors at ground height in different parts of the forest; stairs, the trapdoor and
   the ladder take the guards between them. Host state lives in w.rb. */
(function (EP) {
  'use strict';
  const RB = {};
  const inBox = (x, z, b, pad) => { pad = pad || 0; return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad; };
  const B = (minX, maxX, minZ, maxZ) => ({ minX, maxX, minZ, maxZ });
  const segD = (x, z, pts) => { let best = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = EP.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L, 0, 1); best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t)); } return best; };

  // ---------------------------------------------------------------- layout
  // the middle path: on from the fork, straight north between the other two branches
  // (in world coordinates: it threads between the hamlet and Kamenka and runs on far to the north)
  const ROAD = [[3, 139], [8, 155], [14, 175], [21, 200], [24, 235], [22, 270], [16, 310], [8, 350], [2, 380], [0, 391]];
  // floor 1
  // (smaller than it was: 80 m across and 50 deep)
  const F1 = B(-40, 40, 290, 340), F1H = 3.0, MAINH = 7.5;
  const MR = B(-22, 22, 290, 308), CH = B(-3, 3, 308, 322), RA = B(-17, -3, 308, 322), RBX = B(3, 17, 308, 322);
  const XH = B(-40, 40, 322, 328), ST = B(-4, 4, 328, 336);
  const F1S = [[-40, -32.3], [-32.3, -24.6], [-24.6, -17]], F1N = [[-40, -28], [-28, -16], [-16, -4]];
  const ENTRY = { x0: -2.6, x1: 2.6, z: 290 }, DOORH = 4.6, STEPH = 0.9;
  /* a sliding steel door in every room's doorway on floor 1 (Julian): the twelve small rooms off the cross hall, then
     the two big rooms off the hallway. ax: the wall runs along x or z. rb.rd holds one open bit per door */
  const RDOORS = [];
  [[-40, -32.3], [-32.3, -24.6], [-24.6, -17], [-40, -28], [-28, -16], [-16, -4]].forEach(([a, b], k) => [1, -1].forEach((sd) => { const north = k >= 3; RDOORS.push({ x: sd * (a + b) / 2, z: north ? 328 : 322, ax: 'x', north }); }));
  RDOORS.push({ x: -3, z: 315, ax: 'z' }, { x: 3, z: 315, ax: 'z', north: true });
  const TRAP = [8, 318];
  // the stairwell up to floor 2: a concrete flight along the east wall of the entrance hall, a landing and a steel door
  const MST = B(18.2, 21.6, 293, 305), MLAND = B(18.2, 21.6, 305, 308.2), MSTH = 4.2;
  // floor 2
  const F2 = B(-100, 100, 362, 500), F2H = 3.0;
  const LD = B(-5, 5, 362, 370), CK = B(-7, 7, 370, 380), FH = B(-64, 64, 380, 390), MH = B(-7, 7, 390, 488);
  const CR = B(7, 37, 394, 430), R1 = B(-25, -7, 394, 412), R2 = B(-25, -7, 412, 430);
  const RH = B(52, 64, 380, 500), LH = B(-64, -52, 380, 500), BH = B(-64, 64, 488, 500);
  const RZ = [390, 409.6, 429.2, 448.8, 468.4, 488];   // five rooms along each long hall
  const BRM = B(64, 98, 448.8, 500);                     // the very large room behind the grey door
  const D1 = { x0: -2, x1: 2, z: 370 }, D2 = { x0: -2, x1: 2, z: 380 }, DBR = { x: 64, z0: 462, z1: 468 };
  const CGATE = { x: 7, z0: 404, z1: 412 };
  const CELLS = []; for (let k = 0; k < 7; k++) CELLS.push({ x0: 32, x1: 37, z0: 395 + k * 5, z1: 400 + k * 5 });
  // the bunker under the trapdoor
  const BKE = B(-150, -138, 244, 252), BKH = B(-149, -139, 252, 352), BKHH = 3.0;
  const BKW = B(-165, -149, 252, 352), BKEA = B(-139, -123, 252, 352);
  const GR = { x: -150, z: 402, r: 48, h: 11, apex: 92 }, GRB = B(-200, -100, 352, 452);
  const DOME = { x: -150, z: 402, r: 10 }, LAND = [-150, 380];
  // where each level's guards arrive
  const ARR = { f2: [0, 364.6, 0], f2back: [15.5, 299, Math.PI / 2], bk: [-144, 246.2, 0], bkback: [TRAP[0] - 1.6, TRAP[1], Math.PI / 2] };
  const SPAWN_F1 = [[-15, 299], [14, 297], [-6, 305], [8, 304], [11, 311], [5, 320], [-8, 318], [0, 325], [24, 325], [34, 325], [-24, 325], [-36, 325]];
  const SPAWN_BK = [];
  for (let k = 0; k < 12; k++) { const west = k % 2 === 0, i = [0, 1, 3, 4, 6, 7, 8, 9, 2, 5, 1, 8][k]; SPAWN_BK.push([west ? -157 : -131, 257 + i * 10]); }
  const PATROL = [[0, 393], [0, 484], [58, 494], [58, 386], [0, 385], [-58, 386], [-58, 494], [0, 494], [0, 440]];
  const STAGE = { NONE: 0, DARK: 1, ON: 2, DONE: 3 };

  /* the breakers. sec: which large breaker they feed (0..4). Mini breakers carry a wall facing (ry) */
  const MINI = [
    /* floor 1 (10): three on the panel beside large breaker 1 in the room on your right off the entrance hallway,
       five along the right-hand (west) side of the cross hall, two along its left-hand (east) side */
    { x: -16.6, z: 312.4, ry: Math.PI / 2, sec: 0, panel: 1 }, { x: -16.6, z: 313.4, ry: Math.PI / 2, sec: 0, panel: 1 }, { x: -16.6, z: 314.4, ry: Math.PI / 2, sec: 0, panel: 1 },
    /* (Julian: every mini breaker inside a room, behind its door) five in the west rooms, two in the east ones, each on
       the room's east wall facing in */
    { x: -32.7, z: 318.5, ry: -Math.PI / 2, sec: 0 }, { x: -25.0, z: 318.5, ry: -Math.PI / 2, sec: 0 }, { x: -17.4, z: 318.5, ry: -Math.PI / 2, sec: 0 }, { x: -28.4, z: 331.5, ry: -Math.PI / 2, sec: 0 }, { x: -16.4, z: 331.5, ry: -Math.PI / 2, sec: 0 },
    { x: 31.9, z: 318.5, ry: -Math.PI / 2, sec: 0 }, { x: 27.6, z: 331.5, ry: -Math.PI / 2, sec: 0 },
    // floor 2 (10): the cell room (5), the right hall (4), the left hall (1)
    { x: 9, z: 394.4, ry: 0, sec: 1 }, { x: 14, z: 394.4, ry: 0, sec: 1 }, { x: 19, z: 394.4, ry: 0, sec: 1 }, { x: 9, z: 429.6, ry: Math.PI, sec: 1 }, { x: 14, z: 429.6, ry: Math.PI, sec: 1 },
    { x: 97.6, z: 398, ry: -Math.PI / 2, sec: 2 }, { x: 37.4, z: 420, ry: Math.PI / 2, sec: 2 }, { x: 97.6, z: 440, ry: -Math.PI / 2, sec: 2 }, { x: 37.4, z: 478, ry: Math.PI / 2, sec: 2 },
    { x: -97.6, z: 458, ry: Math.PI / 2, sec: 3 },
    // the bunker (10): one in every second room
    ...[0, 2, 4, 6, 8].map((i) => ({ x: -164.6, z: 257 + i * 10, ry: Math.PI / 2, sec: 4 })),
    ...[1, 3, 5, 7, 9].map((i) => ({ x: -123.4, z: 257 + i * 10, ry: -Math.PI / 2, sec: 4 }))
  ];
  const NMINI = MINI.length; // 30
  const SEC_MASK = [0, 1, 2, 3, 4].map((s) => MINI.reduce((a, m, i) => (m.sec === s ? a | (1 << i) : a), 0));
  const LARGE = [
    { x: -16.4, z: 317.4, ry: Math.PI / 2, name: 'Large breaker 1 (floor 1, room on the right of the entrance hallway)' },
    { x: 20, z: 412, ry: -Math.PI / 2, name: 'Large breaker 2 (cell room)', levers: 4 },
    { x: 97.2, z: 485, ry: -Math.PI / 2, name: 'Large breaker 3 (behind the grey door)' },
    { x: -97.2, z: 478, ry: Math.PI / 2, name: 'Large breaker 4 (left hall)' },
    { x: -150, z: 449.4, ry: Math.PI, name: 'The last large breaker (under the cone)', levers: 4 }
  ];
  /* things to pick up. Floor 1: two sets of four shotgun slugs in the right-hand hallway; in the left-hand one two
     batteries, sixteen pistol rounds and four more slugs. Floor 2's right hall: coins, rounds and shells. The bunker: enough rounds and shells to kill the spider */
  const PICK = [
    // floor 1: all of it inside the rooms now, in the front corner by the door (Julian)
    { x: -39.0, z: 320.6, k: 'shells', n: 4 }, { x: -27.0, z: 329.4, k: 'shells', n: 4 },
    { x: 18.0, z: 320.6, k: 'battery', n: 1 }, { x: 29.0, z: 329.4, k: 'battery', n: 1 }, { x: 33.3, z: 320.6, k: 'ammo', n: 8 }, { x: 5.0, z: 329.4, k: 'ammo', n: 8 }, { x: 17.0, z: 329.4, k: 'shells', n: 4 },
    { x: 44, z: 396, k: 'coins', n: 10 }, { x: 80, z: 402, k: 'ammo', n: 8 }, { x: 44, z: 438, k: 'shells', n: 4 }, { x: 80, z: 420, k: 'coins', n: 15 },
    { x: 44, z: 476, k: 'ammo', n: 7 }, { x: 80, z: 438, k: 'shells', n: 3 }, { x: 88, z: 470, k: 'coins', n: 10 }, { x: -80, z: 400, k: 'battery', n: 1 },
    // the bunker: ammunition for the last fight, in six rooms on each side and two crates at the end of the hall
    ...[0, 2, 4, 6, 8, 9].map((i, k) => ({ x: -154, z: 255 + i * 10, k: k % 2 ? 'shells' : 'ammo', n: k % 2 ? 6 : 12 })),
    ...[1, 3, 5, 7, 8, 9].map((i, k) => ({ x: -134, z: 255 + i * 10, k: k % 2 ? 'ammo' : 'shells', n: k % 2 ? 12 : 6 })),
    { x: -146.5, z: 344, k: 'shells', n: 8 }, { x: -141.5, z: 344, k: 'ammo', n: 16 },
    // (Julian) a second shotgun in the left (east) big room, and four more shells in a room off the left hallway
    { x: 5.0, z: 320.8, k: 'shotgun', n: 1 }, { x: 25.6, z: 320.6, k: 'shells', n: 4 }
  ]; // 31 in all: rb.pk holds one bit each (31 is the most it can hold)
  const NOTE = [-90, 480]; // the trapdoor code, pinned up in the left hall
  /* where the three levels really stand. They are laid out above side by side (design coordinates) and each level is
     moved as a whole to its own place in the forest when it is built: floor 1 at the end of the middle path, far north
     of the villages; floor 2, and the bunker with the cone room, are only reached by the stairs and the trapdoor, so
     they stand out of the way in the empty south of the map. */
  const LEVELS = [
    { k: 'f1', box: B(-67, 67, 279, 359.4), dx: 0, dz: 110 }, // (floor 1 is smaller now, still inside this box)
    { k: 'f2', box: B(-101, 101, 360.6, 501), dx: 0, dz: -841 },
    { k: 'bk', box: B(-201, -99, 243, 453), dx: 0, dz: -573 }
  ];
  const offAt = (x, z) => { const L = LEVELS.find((q) => inBox(x, z, q.box)); return L ? [L.dx, L.dz] : [0, 0]; };
  const lvl = (k) => LEVELS.find((q) => q.k === k);
  const mvBox = (b, L) => { b.minX += L.dx; b.maxX += L.dx; b.minZ += L.dz; b.maxZ += L.dz; return b; };
  const mvPt = (p, L) => { p[0] += L.dx; p[1] += L.dz; return p; };
  const mvXZ = (o, L, xs, zs) => { xs.forEach((k) => { o[k] += L.dx; }); zs.forEach((k) => { o[k] += L.dz; }); return o; };
  Object.assign(RB, { ROAD, F1, F2, GRB, BKH, LAND, MINI, LARGE });

  // queries for the world
  const regions = [F1, F2, B(-166, -122, 244, 352), GRB];
  let placed = false;
  RB.height = (x, z, y) => {
    if (!placed) return null;
    if (inBox(x, z, MST)) return MSTH * EP.clamp((z - MST.minZ) / (MST.maxZ - MST.minZ), 0, 1);
    if (inBox(x, z, MLAND) && y != null && y > 1.5) return MSTH;
    const ax = Math.abs(x - (ENTRY.x0 + ENTRY.x1) / 2), z0 = ENTRY.z;
    if (ax < 5.5 && z > z0 - 7 && z < z0 - 3) return STEPH * Math.min(4, Math.floor(z - (z0 - 7)) + 1) / 4;
    if (ax < 5.5 && z >= z0 - 3 && z < z0 + 0.4) return STEPH;
    if (ax < 3 && z >= z0 + 0.4 && z < z0 + 3.4) return STEPH * (3 - Math.min(3, Math.floor((z - z0 - 0.4) / 0.75))) / 4;
    return null;
  };
  RB.inside = (x, z) => regions.some((r) => inBox(x, z, r));
  RB.region = (x, z) => (inBox(x, z, F1) ? 'f1' : inBox(x, z, F2) ? 'f2' : inBox(x, z, regions[2]) ? 'bk' : inBox(x, z, GRB) ? 'gr' : '');
  // the forest is planted before anything is moved, so the clearings are worked out in world coordinates here
  const regionsW = [mvBox(Object.assign({}, F1), lvl('f1')), mvBox(Object.assign({}, F2), lvl('f2')), mvBox(B(-166, -122, 244, 352), lvl('bk')), mvBox(Object.assign({}, GRB), lvl('bk')), mvBox(B(-14, 14, 279, 292), lvl('f1'))];
  RB.clear = (x, z) => regionsW.some((r) => inBox(x, z, r, 6)) || segD(x, z, ROAD) < 4.2;
  RB.indoor = (x, z) => RB.inside(x, z);
  // the dark: floor 1 has red emergency lamps, floor 2 is pitch black, the bunker hall dim; the cone room is lit
  RB.zoneAt = (x, z, y) => { if (y > 9 && !(RB.region(x, z) === 'gr' && y < GR.apex)) return null; const r = RB.region(x, z); if (r === 'f1') return { dark: 1, hemi: 0.07, fog: 0.032 }; if (r === 'f2') return { dark: 1, hemi: 0.005, fog: 0.075 }; if (r === 'bk') return { dark: 1, hemi: 0.05, fog: 0.035 }; if (r === 'gr' && EP.dist2(x, z, GR.x, GR.z) < GR.r + 1) return { lit: 1, hemi: 0.55, fog: 0.006 }; return null; };
  RB.code = (seed) => String(10000 + (EP.hash(seed >>> 0, 'rbcode') % 90000));

  // ---------------------------------------------------------------- build helpers
  let R = null, W = null, A0 = null;
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(1, 1, 1), _p = new THREE.Vector3();
  /* static geometry is merged per material per region: thousands of boxes become a handful of draw calls */
  function merger() {
    const lists = new Map();
    const add = (mat, geo, x, y, z, ry, rx, rz, sx, sy, sz) => {
      const o = offAt(x, z); _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(x + o[0], y, z + o[1]); _s.set(sx || 1, sy || 1, sz || 1); _m4.compose(_p, _q, _s);
      const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(_m4);
      if (!lists.has(mat)) lists.set(mat, []); lists.get(mat).push(g);
    };
    return {
      box: (mat, w, h, d, x, y, z, ry) => add(mat, new THREE.BoxGeometry(w, h, d), x, y, z, ry),
      cyl: (mat, rt, rb, h, x, y, z, seg) => add(mat, new THREE.CylinderGeometry(rt, rb, h, seg || 10), x, y, z),
      geo: add,
      build(parent) {
        for (const [mat, gs] of lists) {
          let n = 0; gs.forEach((g) => { n += g.attributes.position.count; });
          const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
          for (const g of gs) {
            const P = g.attributes.position.array, N = g.attributes.normal.array, c = g.attributes.position.count;
            pos.set(P, o * 3); nor.set(N, o * 3);
            // world-space UVs, 3 m to a tile, so walls of any size share the same texture scale
            for (let i = 0; i < c; i++) {
              const ax = Math.abs(N[i * 3]), ay = Math.abs(N[i * 3 + 1]), px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2];
              let u, v; if (ay > ax && ay > Math.abs(N[i * 3 + 2])) { u = px; v = pz; } else if (ax > Math.abs(N[i * 3 + 2])) { u = pz; v = py; } else { u = px; v = py; }
              uv[(o + i) * 2] = u / 3; uv[(o + i) * 2 + 1] = v / 3;
            }
            o += c; g.dispose();
          }
          const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          geo.computeBoundingSphere(); const mesh = new THREE.Mesh(geo, mat); mesh.userData.mg = 1; parent.add(mesh);
        }
        lists.clear();
      }
    };
  }
  /* an axis-aligned wall from (x0,z0) to (x1,z1) with gaps [a,b] (along its length) and its colliders */
  function wall(mg, mat, x0, z0, x1, z1, h, th, gaps, y0) {
    y0 = y0 || 0; const alongX = Math.abs(z1 - z0) < 0.01, a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1), a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const gs = (gaps || []).slice().sort((p, q) => p[0] - q[0]); let cur = a0; const pieces = [];
    for (const g of gs) { if (g[0] > cur) pieces.push([cur, g[0]]); if (g[2] != null && g[2] < h) mg.box(mat, alongX ? g[1] - g[0] : th, h - g[2], alongX ? th : g[1] - g[0], alongX ? (g[0] + g[1]) / 2 : x0, y0 + (g[2] + h) / 2, alongX ? z0 : (g[0] + g[1]) / 2); cur = g[1]; }
    if (cur < a1) pieces.push([cur, a1]);
    for (const [a, b] of pieces) {
      if (alongX) { mg.box(mat, b - a, h, th, (a + b) / 2, y0 + h / 2, z0); A0.addCol(a, b, z0 - th / 2, z0 + th / 2, 'wall'); }
      else { mg.box(mat, th, h, b - a, x0, y0 + h / 2, (a + b) / 2); A0.addCol(x0 - th / 2, x0 + th / 2, a, b, 'wall'); }
    }
  }
  const DG = (c, w) => [c - (w || 2.6) / 2, c + (w || 2.6) / 2, 2.6]; // a doorway, 2.6 m high
  function sign(lines, o) { return A0.M(0xffffff, EP.tex.sign(lines, o)); }
  function signAt(parent, lines, o, w, h, x, y, z, ry) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sign(lines, o)); p.position.set(x, y, z); p.rotation.y = ry || 0; parent.add(p); return p; }

  // ---------------------------------------------------------------- build
  RB.build = function (A1) {
    // colliders and interactions go in where their level really stands
    const A = Object.assign({}, A1, {
      addCol: (x0, x1, z0, z1, k, ref, lv) => { const o = offAt((x0 + x1) / 2, (z0 + z1) / 2); if (lv == null && inBox((x0 + x1) / 2, (z0 + z1) / 2, F1, 1)) lv = 2; /* floor 1's walls also stop you up on the stair landing */ return A1.addCol(x0 + o[0], x1 + o[0], z0 + o[1], z1 + o[1], k, ref, lv); },
      interact: { push: (...its) => its.forEach((it) => { const o = offAt(it.x, it.z); it.x += o[0]; it.z += o[1]; A1.interact.push(it); }) }
    });
    A0 = A; W = EP.world; const scene = W.scene, T = EP.tex, M = A.M;
    R = { groups: {}, mini: [], large: [], picks: [], doors: {}, caged: null, spikes: new Map() };
    const conc = M(0x7c7d76, T.make('concrete')), concD = M(0x4f504b, T.make('concrete')), concL = M(0x8e8f88, T.make('concrete'));
    const floorM = M(0x55564f, T.make('concrete')), steel = M(0x4a5054, T.make('metal'), { m: 0.6, r: 0.45 }), steelD = M(0x2c3033, T.make('metal'), { m: 0.6, r: 0.5 });
    const wood = M(0x5a432c, T.make('planks')), paperM = M(0xd8d0b8), redLamp = M(0x2a0806, null, { e: 0xff2a14, ei: 1.4 }), greenGlow = M(0x0a2a0a, null, { e: 0x3aff6a, ei: 1.2 });
    const tile = M(0x9a9c94, T.make('tiles')), earth = M(0x3e3a2a, T.make('ground')), glass = M(0x9ad0e0, null, { t: true, op: 0.22, m: 0.2, r: 0.05, side: THREE.DoubleSide, dw: false });
    R.mats = { steel, steelD, redLamp, greenGlow, glass, conc };
    const grp = (k) => { const g = new THREE.Group(); scene.add(g); R.groups[k] = g; return g; };
    const pushLamp = (x, y, z, k) => { const o = offAt(x, z); W.LAMPS.push([x + o[0], y, z + o[1], k]); };
    const road = grp('road'), shell = grp('shell'), g1 = grp('f1'), g2 = grp('f2'), gb = grp('bk'), gg = grp('gr');
    const lamp = (parent, x, y, z, rot) => { const l = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.22), redLamp); l.position.set(x, y, z); if (rot) l.rotation.y = rot; parent.add(l); pushLamp(x, y - 0.3, z, 'rb'); return l; };

    // ---- the road out from the fork, and a cleared apron in front of the base
    { const dirt = M(0x4a3e2c, T.make('ground'));
      for (let i = 0; i < ROAD.length - 1; i++) { const [ax, az] = ROAD[i], [bx, bz] = ROAD[i + 1], len = Math.hypot(bx - ax, bz - az); const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, len + 1.4), dirt); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(bx - ax, bz - az) + Math.PI; m.position.set((ax + bx) / 2, 0.024, (az + bz) / 2); road.add(m); }
      const ap = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), M(0x5e5e58, T.make('asphalt'))); ap.rotation.x = -Math.PI / 2; ap.position.set(0, 0.026, 284); shell.add(ap);
      signAt(shell, ['ОБЪЕКТ «ЛУЧ»', 'RADIO BASE LUCH · RESTRICTED'], { bg: '#8a8270', border: '#3a1a1a', size: 54, size2: 24, gap: 60, w: 768 }, 4.2, 1.1, 0, STEPH + DOORH + 2.0, ENTRY.z - 0.52, Math.PI);
      // a road sign back at the fork
      { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), steelD); p.position.set(5.6, 1.2, 146); shell.add(p); signAt(shell, ['↑ ЛУЧ', 'RADIO BASE'], { bg: '#d9b42a', fg: '#111', border: '#111', size: 60, size2: 28, gap: 60 }, 1.2, 0.6, 5.6, 2.3, 146.06, 0); } }

    // ---- outside: one enormous concrete block over floors 1 and 2, with masts and dishes on the roof
    { const mg = merger(), H = 13; const concX = M(0x3c3d39, T.make('concrete'));
      const outer = (b, h, th) => { const cm = b === F1 ? concX : concD; wall(mg, cm, b.minX, b.minZ, b.maxX, b.minZ, h, th, b === F1 ? [[ENTRY.x0, ENTRY.x1, STEPH + DOORH]] : []); wall(mg, cm, b.minX, b.maxZ, b.maxX, b.maxZ, h, th); wall(mg, cm, b.minX, b.minZ, b.minX, b.maxZ, h, th); wall(mg, cm, b.maxX, b.minZ, b.maxX, b.maxZ, h, th); };
      outer(F1, H, 1.0); outer(F2, H + 4, 1.0);
      mg.box(concD, F1.maxX - F1.minX + 1, 1.2, F1.maxZ - F1.minZ + 1, 0, H + 0.6, (F1.minZ + F1.maxZ) / 2);
      mg.box(concD, F2.maxX - F2.minX + 1, 1.2, F2.maxZ - F2.minZ + 1, 0, H + 4.6, (F2.minZ + F2.maxZ) / 2);
      // ribs down the front, a heavy canopy over the door
      for (let x = F1.minX + 4; x <= F1.maxX - 4; x += 12) if (Math.abs(x) > 7) mg.box(concD, 1.2, H, 1.0, x, H / 2, F1.minZ - 0.9);
      // concrete steps up to a raised landing, and a heavy canopy on two square pillars over the blast door
      for (let k = 0; k < 4; k++) { const hh = STEPH * (k + 1) / 4; mg.box(concL, 11, hh, 1.0, 0, hh / 2, ENTRY.z - 6.5 + k); mg.box(concD, 11, 0.04, 0.06, 0, hh + 0.01, ENTRY.z - 7 + k + 0.03); }
      mg.box(concL, 11, STEPH, 3.4, 0, STEPH / 2, ENTRY.z - 1.3);
      { const top = STEPH + DOORH + 0.9; mg.box(concD, 12, 0.8, 5.0, 0, top, ENTRY.z - 2.5); [-5.0, 5.0].forEach((x) => { mg.box(concD, 0.8, top, 0.8, x, top / 2, ENTRY.z - 4.6); A.addCol(x - 0.4, x + 0.4, ENTRY.z - 5.0, ENTRY.z - 4.2, 'prop'); }); }
      // the ominous bits: black slits for windows high up, barbed wire coiled along the roof edge
      for (let x = F1.minX + 8; x <= F1.maxX - 8; x += 12) if (Math.abs(x) > 7) mg.box(M(0x050505), 3.0, 0.35, 0.2, x + 6, H - 3, F1.minZ - 0.45);
      for (let x = F1.minX + 1; x < F1.maxX; x += 1.6) mg.geo(steelD, new THREE.TorusGeometry(0.42, 0.025, 4, 10), x, H + 1.65, F1.minZ - 0.2, Math.PI / 2, 0, 0);
      for (let x = F1.minX; x <= F1.maxX; x += 6) mg.box(steelD, 0.08, 1.0, 0.08, x, H + 1.6, F1.minZ - 0.2);
      // the roof: lattice masts, dishes, a row of aerials
      [[-26, 320], [26, 320], [-70, 440], [70, 440], [0, 470]].forEach(([x, z], k) => { const y0 = z > 360 ? H + 5.2 : H + 1.2, hh = 18 + k * 3; for (let s = 0; s < 4; s++) { const a = s * Math.PI / 2 + Math.PI / 4; mg.box(steelD, 0.18, hh, 0.18, x + Math.cos(a) * 1.1, y0 + hh / 2, z + Math.sin(a) * 1.1); } for (let y = 2; y < hh; y += 3) mg.box(steelD, 2.4, 0.1, 2.4, x, y0 + y, z); mg.box(redLamp, 0.4, 0.4, 0.4, x, y0 + hh + 0.3, z); });
      [[-20, 440, 0.6], [20, 420, -0.5], [60, 380, 2.4]].forEach(([x, z, r]) => { const d = new THREE.Mesh(new THREE.SphereGeometry(5, 16, 8, 0, Math.PI * 2, 0, 1.0), concL); d.position.set(x, H + 9, z); d.rotation.set(Math.PI * 0.7, r, 0); shell.add(d); mg.box(concL, 1.0, 4, 1.0, x, H + 6.6, z); });
      for (let x = -90; x <= 90; x += 9) mg.cyl(steelD, 0.05, 0.05, 6, x, H + 7.6, 498, 5);
      // the bunker level is dug in under a long earth mound, and the cone room's roof rises out of the forest
      { const m = new THREE.Mesh(new THREE.BoxGeometry(48, 3, 112), earth); m.position.set(-144, 1.2, 298); shell.add(m); }
      { const cone = new THREE.Mesh(new THREE.ConeGeometry(GR.r + 1.5, GR.apex - GR.h + 2, 40, 1, true), concD); cone.position.set(GR.x, GR.h + (GR.apex - GR.h) / 2, GR.z); shell.add(cone);
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(GR.r + 1.5, GR.r + 1.5, GR.h, 40, 1, true), concD); cyl.position.set(GR.x, GR.h / 2, GR.z); shell.add(cyl); }
      mg.build(shell);
      // nothing walks through the cone room's round wall
      for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, x = GR.x + Math.cos(a) * (GR.r + 0.6), z = GR.z + Math.sin(a) * (GR.r + 0.6); A.addCol(x - 6.6, x + 6.6, z - 6.6, z + 6.6, 'wall'); }
      // the entrance: a huge rusted blast door in two steel leaves, up on the landing; they slide apart once the base has a mission for you
      const dg = new THREE.Group(); dg.position.y = STEPH; shell.add(dg); const leaves = [];
      const rust = M(0x4a3a30, T.make('metal'), { m: 0.55, r: 0.6 }), hz = M(0xffffff, (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#d9b42a'; g.fillRect(0, 0, 128, 32); g.fillStyle = '#111'; for (let k = -2; k < 10; k++) { g.beginPath(); g.moveTo(k * 16, 32); g.lineTo(k * 16 + 8, 32); g.lineTo(k * 16 + 24, 0); g.lineTo(k * 16 + 16, 0); g.fill(); } const t = new THREE.CanvasTexture(c); return t; })());
      [-1, 1].forEach((sd) => { const l = new THREE.Group(); l.position.set(sd * 1.3, 0, ENTRY.z - 0.1); dg.add(l);
        const lm = new THREE.Mesh(new THREE.BoxGeometry(2.6, DOORH, 0.45), rust); lm.position.y = DOORH / 2; l.add(lm);
        for (let k = 0; k < 7; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.55), steelD); r.position.set(0, 0.35 + k * (DOORH - 0.6) / 6, 0); l.add(r); }
        const st = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.35), hz); st.position.set(0, 0.25, -0.24); st.rotation.y = Math.PI; l.add(st);
        for (let k = 0; k < 10; k++) { const rv = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 4), steelD); rv.position.set(-sd * 1.15, 0.3 + k * 0.45, -0.24); l.add(rv); }
        leaves.push({ m: l, sd }); });
      { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 18), steelD); wh.position.set(0, STEPH + DOORH * 0.5, ENTRY.z - 0.42); shell.add(wh); }
      // a stencilled warning and two red lamps that never go out, rust and black stains running down from the roof
      signAt(shell, ['☠ ОПАСНО ☠', 'DANGER · LETHAL · KEEP OUT'], { bg: '#7a1a12', fg: '#f0e0c0', border: '#111', size: 50, size2: 22, gap: 56 }, 2.0, 0.9, -7.2, STEPH + 2.2, ENTRY.z - 0.54, Math.PI);
      [-3.4, 3.4].forEach((x) => { const lp = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.2), redLamp); lp.position.set(x, STEPH + DOORH - 0.4, ENTRY.z - 0.6); shell.add(lp); });
      { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'); for (let k = 0; k < 26; k++) { const x = Math.random() * 256, w = 3 + Math.random() * 16, len = 120 + Math.random() * 380, gr = g.createLinearGradient(0, 0, 0, len); const col = Math.random() < 0.15 ? '46,26,14' : '6,6,5'; gr.addColorStop(0, 'rgba(' + col + ',0.6)'); gr.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = gr; g.fillRect(x, 0, w, len); }
        const st = M(0xffffff, new THREE.CanvasTexture(c), { t: true, dw: false }); for (let x = F1.minX + 3; x < F1.maxX - 3; x += 9) { if (Math.abs(x) < 6) continue; const pl = new THREE.Mesh(new THREE.PlaneGeometry(8, H), st); pl.position.set(x, H / 2, F1.minZ - 0.52); pl.rotation.y = Math.PI; shell.add(pl); } }
      const lampE = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.12, 10), M(0x3a0a0a, null, { e: 0xff2a1a, ei: 1.5 })); lampE.rotation.x = Math.PI / 2; lampE.position.set(0, STEPH + DOORH + 0.35, ENTRY.z - 0.6); shell.add(lampE);
      R.doors.entry = { leaves, a: 0, col: A.addCol(ENTRY.x0, ENTRY.x1, ENTRY.z - 0.3, ENTRY.z + 0.2, 'wall'), lamp: lampE }; }

    // ---- floor 1
    { const mg = merger(), h = F1H;
      mg.box(floorM, F1.maxX - F1.minX, 0.1, F1.maxZ - F1.minZ, 0, 0.0, (F1.minZ + F1.maxZ) / 2);
      // ceilings: the main hall is tall, everything else low
      mg.box(concD, MR.maxX - MR.minX, 0.3, MR.maxZ - MR.minZ, 0, MAINH + 0.15, (MR.minZ + MR.maxZ) / 2);
      mg.box(concD, F1.maxX - F1.minX, 0.3, F1.maxZ - MR.maxZ, 0, h + 0.15, (MR.maxZ + F1.maxZ) / 2);
      mg.box(concD, F1.maxX - MR.maxX, 0.3, MR.maxZ - MR.minZ, (F1.maxX + MR.maxX) / 2, h + 0.15, (MR.minZ + MR.maxZ) / 2); mg.box(concD, MR.minX - F1.minX, 0.3, MR.maxZ - MR.minZ, (F1.minX + MR.minX) / 2, h + 0.15, (MR.minZ + MR.maxZ) / 2);
      // the main hall's own walls (the outer shell is the south wall)
      wall(mg, conc, MR.minX, MR.minZ, MR.minX, MR.maxZ, MAINH, 0.5); wall(mg, conc, MR.maxX, MR.minZ, MR.maxX, MR.maxZ, MAINH, 0.5);
      wall(mg, conc, MR.minX, MR.maxZ, MR.maxX, MR.maxZ, MAINH, 0.5, [[CH.minX, CH.maxX, 3.0]]);
      // the hallway north and its two big rooms
      wall(mg, conc, CH.minX, CH.minZ, CH.minX, CH.maxZ, h, 0.3, [DG((CH.minZ + CH.maxZ) / 2, 2.6)]); wall(mg, conc, CH.maxX, CH.minZ, CH.maxX, CH.maxZ, h, 0.3, [DG((CH.minZ + CH.maxZ) / 2, 2.6)]);
      wall(mg, conc, RA.minX, RA.minZ, RA.minX, RA.maxZ, h, 0.3); wall(mg, conc, RBX.maxX, RBX.minZ, RBX.maxX, RBX.maxZ, h, 0.3);
      // the cross hall: rooms south (beyond the two big rooms) and north, doorways into each
      wall(mg, conc, F1.minX, XH.minZ, RA.minX, XH.minZ, h, 0.3, F1S.map(([a, b]) => DG((a + b) / 2)));
      wall(mg, conc, RA.minX, XH.minZ, CH.minX, XH.minZ, h, 0.3); wall(mg, conc, CH.maxX, XH.minZ, RBX.maxX, XH.minZ, h, 0.3);
      wall(mg, conc, RBX.maxX, XH.minZ, F1.maxX, XH.minZ, h, 0.3, F1S.map(([a, b]) => DG(-(a + b) / 2)));
      wall(mg, conc, F1.minX, XH.maxZ, ST.minX, XH.maxZ, h, 0.3, F1N.map(([a, b]) => DG((a + b) / 2)));
      wall(mg, conc, ST.maxX, XH.maxZ, F1.maxX, XH.maxZ, h, 0.3, F1N.map(([a, b]) => DG(-(a + b) / 2)));
      F1S.forEach(([a, b]) => { wall(mg, conc, a, MR.maxZ, a, XH.minZ, h, 0.3); wall(mg, conc, -a, MR.maxZ, -a, XH.minZ, h, 0.3); });
      F1N.forEach(([a, b]) => { wall(mg, conc, b, XH.maxZ, b, F1.maxZ, h, 0.3); wall(mg, conc, -b, XH.maxZ, -b, F1.maxZ, h, 0.3); });
      wall(mg, conc, F1.minX, MR.maxZ, MR.minX, MR.maxZ, h, 0.3); wall(mg, conc, MR.maxX, MR.maxZ, F1.maxX, MR.maxZ, h, 0.3);
      // the old stairwell at the back is bricked up: a plain concrete wall across it
      wall(mg, conc, ST.minX, ST.minZ, ST.minX, ST.maxZ, h, 0.3); wall(mg, conc, ST.maxX, ST.minZ, ST.maxX, ST.maxZ, h, 0.3);
      wall(mg, concL, ST.minX, ST.minZ + 0.2, ST.maxX, ST.minZ + 0.2, h, 0.45);
      // inside the blast door, four steps back down from the landing to the hall floor
      for (let k = 0; k < 4; k++) { const hh = STEPH * (3 - k) / 4; if (hh > 0) mg.box(concL, 6.0, hh, 0.75, 0, hh / 2, ENTRY.z + 0.4 + k * 0.75 + 0.375); }
      mg.box(concL, 6.0, STEPH, 0.5, 0, STEPH / 2, ENTRY.z + 0.15);
      // the stairwell up to floor 2: along the east wall of the entrance hall, a landing at the top and a steel door
      { const n = 14, dz = (MST.maxZ - MST.minZ) / n, cx = (MST.minX + MST.maxX) / 2, wd = MST.maxX - MST.minX;
        for (let k = 0; k < n; k++) { const hh = MSTH * (k + 1) / n; mg.box(concL, wd, hh, dz, cx, hh / 2, MST.minZ + (k + 0.5) * dz); mg.box(steelD, wd, 0.03, 0.06, cx, hh + 0.015, MST.minZ + k * dz + 0.03); }
        mg.box(concL, wd, MSTH, MLAND.maxZ - MLAND.minZ, cx, MSTH / 2, (MLAND.minZ + MLAND.maxZ) / 2);
        // a steel handrail up the open side
        const len = Math.hypot(MST.maxZ - MST.minZ, MSTH); mg.geo(steelD, new THREE.CylinderGeometry(0.04, 0.04, len, 6), MST.minX + 0.05, MSTH / 2 + 1.0, (MST.minZ + MST.maxZ) / 2, 0, Math.atan2(MST.maxZ - MST.minZ, MSTH), 0);
        for (let k = 0; k <= 6; k++) { const z = MST.minZ + 0.4 + k * (MST.maxZ - MST.minZ - 0.6) / 6, y0 = MSTH * (z - MST.minZ) / (MST.maxZ - MST.minZ); mg.box(steelD, 0.05, 1.0, 0.05, MST.minX + 0.05, y0 + 0.5, z); }
        mg.box(steelD, 0.05, 1.0, MLAND.maxZ - MLAND.minZ, MLAND.minX + 0.05, MSTH + 0.5, (MLAND.minZ + MLAND.maxZ) / 2);
        A.addCol(MST.minX - 0.15, MST.minX + 0.15, MST.minZ + 1.2, MLAND.maxZ, 'furn');
        mg.box(steel, 1.5, 2.4, 0.12, cx, MSTH + 1.2, MR.maxZ - 0.3); mg.box(steelD, 1.7, 0.12, 0.16, cx, MSTH + 2.45, MR.maxZ - 0.3);
        signAt(g1, ['ЭТАЖ 2 ↑', 'FLOOR 2'], { bg: '#c8bfa4', border: '#3a1a1a', size: 60, size2: 30, gap: 60 }, 1.2, 0.6, cx, MSTH + 3.0, MR.maxZ - 0.38, Math.PI);
        signAt(g1, ['ЭТАЖ 2 ↑', 'STAIRS TO FLOOR 2'], { bg: '#c8bfa4', border: '#3a1a1a', size: 56, size2: 26, gap: 58 }, 1.2, 0.6, MST.minX - 0.3, 2.0, MST.minZ + 0.3, Math.PI); }
      // main hall: rows of radio consoles, racks of valve sets and computer cabinets, cable trays overhead
      for (let row = 0; row < 2; row++) for (let k = 0; k < 4; k++) { const x = -15 + k * 9.5, z = 297.5 + row * 6.5; mg.box(steel, 4.4, 1.0, 1.1, x, 0.5, z); mg.box(steelD, 4.4, 0.7, 0.3, x, 1.35, z + 0.4); A.addCol(x - 2.2, x + 2.2, z - 0.55, z + 0.55, 'furn'); }
      for (let k = 0; k < 4; k++) { const z = 295 + k * 3.6; [MR.minX + 0.9].forEach((x) => { mg.box(steelD, 1.2, 3.2, 2.6, x, 1.6, z); A.addCol(x - 0.6, x + 0.6, z - 1.3, z + 1.3, 'furn'); }); }
      for (let x = -20; x <= 20; x += 10) mg.box(steelD, 0.5, 0.15, MR.maxZ - MR.minZ - 2, x, MAINH - 0.6, (MR.minZ + MR.maxZ) / 2);
      // west big room: a desk, bookshelves, the breaker cabinet
      mg.box(wood, 3.0, 0.08, 1.4, -9, 0.82, 313); [[-10.4, 312.4], [-7.6, 312.4], [-10.4, 313.6], [-7.6, 313.6]].forEach(([x, z]) => mg.box(wood, 0.08, 0.82, 0.08, x, 0.41, z)); A.addCol(-10.5, -7.5, 312.3, 313.7, 'furn');
      mg.box(paperM, 0.5, 0.01, 0.35, -9.3, 0.87, 313.1); mg.box(steelD, 0.5, 0.35, 0.4, -8.2, 1.03, 312.9);
      for (let k = 0; k < 3; k++) { const x = -12.5 + k * 3.6; mg.box(wood, 3.2, 2.6, 0.5, x, 1.3, RA.maxZ - 0.4); for (let s = 0; s < 4; s++) mg.box(M(k % 2 ? 0x6a2a1a : 0x2a3a5a), 2.9, 0.42, 0.32, x, 0.5 + s * 0.6, RA.maxZ - 0.5); A.addCol(x - 1.6, x + 1.6, RA.maxZ - 0.7, RA.maxZ - 0.1, 'furn'); }
      // east big room: a cell with its bars torn open, desks on their sides, the trapdoor
      { const cx0 = 11.4, cz0 = 308.4; mg.box(conc, 0.3, h, 5, cx0, h / 2, cz0 + 2.5); A.addCol(cx0 - 0.15, cx0 + 0.15, cz0, cz0 + 5, 'wall');
        for (let k = 0; k < 7; k++) { const x = cx0 + 0.4 + k * 0.75; const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.8, 6), steelD); bar.position.set(x, 1.4, cz0 + 5); if (k > 2 && k < 6) { bar.rotation.z = (k - 4) * 0.5; bar.rotation.x = 0.6; bar.position.z += 0.4; } g1.add(bar); }
        mg.box(steelD, 5.4, 0.08, 0.08, cx0 + 2.7, 2.8, cz0 + 5); }
      [[5, 311, 1.2], [14, 319.5, -0.6]].forEach(([x, z, r]) => { mg.geo(wood, new THREE.BoxGeometry(1.6, 0.08, 0.9), x, 0.45, z, r, 0, Math.PI / 2); mg.geo(wood, new THREE.BoxGeometry(1.6, 0.8, 0.08), x, 0.05, z, r); A.addCol(x - 0.9, x + 0.9, z - 0.6, z + 0.6, 'furn'); });
      // rooms off the cross hall: shelving, lockers, old valve radios on tables
      F1S.concat(F1N).forEach(([a, b], k) => [1, -1].forEach((sd) => {
        const north = k >= 3, x0 = sd > 0 ? a : -b, x1 = sd > 0 ? b : -a, z0 = north ? XH.maxZ : MR.maxZ, z1 = north ? F1.maxZ : XH.minZ;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        mg.box(steel, 2.2, 0.85, 1.0, cx, 0.43, cz); A.addCol(cx - 1.1, cx + 1.1, cz - 0.5, cz + 0.5, 'furn');
        mg.box(steelD, 0.6, 0.45, 0.45, cx - 0.5, 1.08, cz); mg.box(steelD, 0.5, 0.35, 0.4, cx + 0.5, 1.03, cz);
        const wz = north ? z1 - 0.5 : z0 + 0.5; for (let s = 0; s < 3; s++) { const lx = x0 + 1.5 + s * 1.4; mg.box(steelD, 1.0, 2.2, 0.5, lx, 1.1, wz); } A.addCol(x0 + 0.9, x0 + 5.1, wz - 0.25, wz + 0.25, 'furn');
      }));
      mg.build(g1);
      // red emergency lamps everywhere on this floor
      for (let x = -16; x <= 16; x += 16) for (let z = 295; z <= 305; z += 9) lamp(g1, x, MAINH - 0.2, z);
      [311.5, 318.5].forEach((z) => lamp(g1, 0, h - 0.1, z)); [-10, 10].forEach((x) => lamp(g1, x, h - 0.1, 315));
      for (let x = -36; x <= 36; x += 12) lamp(g1, x, h - 0.1, 325);
      F1S.concat(F1N).forEach(([a, b], k) => [1, -1].forEach((sd) => lamp(g1, sd * (a + b) / 2, h - 0.1, k >= 3 ? 334 : 315)));
      // a sliding steel door in every room's doorway (Julian): E to open or shut, it slides into the wall
      { const doorM = M(0x575d58, T.make('metal'), { m: 0.55, r: 0.5 }), rimM = M(0x2a2e30, T.make('metal'), { m: 0.6 }), stripeM = M(0xb89a20), winM = M(0x1a2224, null, { m: 0.3, r: 0.2 });
        R.rdoors = RDOORS.map((d, i) => {
          const grp = new THREE.Group(); grp.position.set(d.x, 0, d.z); if (d.ax === 'z') grp.rotation.y = Math.PI / 2; g1.add(grp);
          [-1, 1].forEach((sd) => { const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.6, 0.36), rimM); post.position.set(sd * 1.36, 1.3, 0); grp.add(post); });
          const top = new THREE.Mesh(new THREE.BoxGeometry(2.84, 0.14, 0.36), rimM); top.position.set(0, 2.62, 0); grp.add(top);
          const leaf = new THREE.Group(); grp.add(leaf);
          const slab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.55, 0.08), doorM); slab.position.y = 1.28; leaf.add(slab);
          [-1, 1].forEach((f) => { const win = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.09), winM); win.position.set(-0.6, 1.75, 0); leaf.add(win); const st = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.09), stripeM); st.position.set(0, 0.2, 0); leaf.add(st); void f; });
          [-1, 1].forEach((f) => { const hd = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.4, 0.05), rimM); hd.position.set(-1.05, 1.15, f * 0.07); leaf.add(hd); });
          const no = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), sign([String(i + 1).padStart(2, '0')], { size: 120, w: 256, h: 150, bg: '#c8bfa4', border: '#3a1a1a' }));
          no.position.set(0.7, 2.15, d.north ? -0.05 : 0.05); if (d.north) no.rotation.y = Math.PI; leaf.add(no);
          const col = d.ax === 'x' ? A.addCol(d.x - 1.3, d.x + 1.3, d.z - 0.12, d.z + 0.12, 'wall') : A.addCol(d.x - 0.12, d.x + 0.12, d.z - 1.3, d.z + 1.3, 'wall');
          A.interact.push({ id: 'rbrdoor' + i, x: d.x, y: 1.3, z: d.z, r: 2.2, hit: [0.9, 1.0], label: () => (RB.rdOpen(i) ? 'Shut the door' : 'Open the door'), use: () => { EP.player.reach('push'); act('rdoor', i); } });
          return { leaf, col, a: 0 };
        }); }
      // the trapdoor: a steel hatch in the floor with a keypad beside it
      { const hg = new THREE.Group(); hg.position.set(TRAP[0], 0.06, TRAP[1]); g1.add(hg);
        const fr = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 1.7), steelD); hg.add(fr);
        const piv = new THREE.Group(); piv.position.set(-0.7, 0.05, 0); hg.add(piv); const lid = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 1.4), steel); lid.position.set(0.7, 0, 0); piv.add(lid);
        for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.04, 0.08), steelD); r.position.set(0.7, 0.05, -0.45 + k * 0.45); piv.add(r); }
        const hole = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), M(0x020202)); hole.rotation.x = -Math.PI / 2; hole.position.y = 0.02; hg.add(hole);
        const kp = new THREE.Group(); kp.position.set(TRAP[0] + 1.3, 0, TRAP[1] + 0.9); g1.add(kp);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.1, 0.12), steelD); post.position.y = 0.55; kp.add(post);
        const pad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.08), steel); pad.position.set(0, 1.2, 0); kp.add(pad);
        const kl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.04), M(0x200a08, null, { e: 0xff2a1a, ei: 1.5 })); kl.position.set(0.09, 1.34, 0.05); kp.add(kl);
        R.doors.trap = { piv, a: 0, kl };
        A.interact.push({ id: 'rbkeypad', x: TRAP[0] + 1.3, y: 1.2, z: TRAP[1] + 0.9, r: 1.8, hit: [0.25, 0.3], label: () => (RB.trapOpen() ? 'The trapdoor is unlocked' : 'Keypad: enter the five-digit code'), use: () => { if (!RB.trapOpen()) openKeypad(); } });
        A.interact.push({ id: 'rbtrap', x: TRAP[0], y: 0.4, z: TRAP[1], r: 1.8, hit: [0.6, 0.3], label: () => (RB.trapOpen() ? 'Climb down the ladder into the bunker' : 'A locked steel trapdoor'), use: () => { if (RB.trapOpen()) travel('bk'); else EP.fx.toast('Locked. The keypad beside it wants a five-digit code.', 'warn', 2400); } }); }
      A.interact.push({ id: 'rbstairs', x: (MST.minX + MST.maxX) / 2, y: MSTH + 1.3, z: MR.maxZ - 0.6, r: 2.2, hit: [0.75, 1.2], label: () => 'Open the stairwell door: up to floor 2', use: () => travel('f2') });
      signAt(g1, ['ОПАСНО · DANGER', 'NO ENTRY BELOW'], { bg: '#d9b42a', fg: '#111', border: '#111', size: 44, size2: 24, gap: 50 }, 1.1, 0.5, RBX.maxX - 0.17, 1.8, 318, -Math.PI / 2); }

    // ---- floor 2
    { const mg = merger(), h = F2H;
      mg.box(floorM, F2.maxX - F2.minX, 0.1, F2.maxZ - F2.minZ, 0, 0.0, (F2.minZ + F2.maxZ) / 2);
      mg.box(concD, F2.maxX - F2.minX, 0.3, F2.maxZ - F2.minZ, 0, h + 0.15, (F2.minZ + F2.maxZ) / 2);
      // landing, the lock door, the check room, the door you shoot down
      wall(mg, conc, LD.minX, LD.minZ, LD.minX, LD.maxZ, h, 0.4); wall(mg, conc, LD.maxX, LD.minZ, LD.maxX, LD.maxZ, h, 0.4); wall(mg, conc, LD.minX, LD.minZ, LD.maxX, LD.minZ, h, 0.4);
      wall(mg, conc, CK.minX, D1.z, CK.maxX, D1.z, h, 0.5, [[D1.x0, D1.x1, 2.8]]);
      wall(mg, conc, CK.minX, CK.minZ, CK.minX, CK.maxZ, h, 0.4); wall(mg, conc, CK.maxX, CK.minZ, CK.maxX, CK.maxZ, h, 0.4);
      wall(mg, conc, FH.minX, D2.z, FH.maxX, D2.z, h, 0.5, [[D2.x0, D2.x1, 2.8]]);
      // a desk and benches in the check room
      mg.box(wood, 2.4, 0.08, 1.0, -4.2, 0.8, 375); mg.box(wood, 2.2, 0.8, 0.9, -4.2, 0.4, 375); A.addCol(-5.4, -3.0, 374.5, 375.5, 'furn');
      mg.box(steelD, 0.6, 0.6, 3.0, 5.6, 0.3, 375); A.addCol(5.3, 5.9, 373.5, 376.5, 'furn');
      // the halls: front hall north wall, middle hall walls, the long halls, the back hall
      wall(mg, conc, FH.minX, FH.maxZ, LH.maxX, FH.maxZ, h, 0.4); wall(mg, conc, RH.minX, FH.maxZ, FH.maxX, FH.maxZ, h, 0.4);
      wall(mg, conc, LH.maxX, FH.maxZ, MH.minX, FH.maxZ, h, 0.4, [[-52, -25]].map(([a, b]) => DG((a + b) / 2, 0.01)).filter(() => false));
      wall(mg, conc, MH.maxX, FH.maxZ, RH.minX, FH.maxZ, h, 0.4);
      wall(mg, conc, MH.minX, FH.maxZ, MH.minX, BH.minZ, h, 0.4, [DG((R1.minZ + R1.maxZ) / 2, 2.8), DG((R2.minZ + R2.maxZ) / 2, 2.8)]);
      wall(mg, conc, MH.maxX, FH.maxZ, MH.maxX, BH.minZ, h, 0.4, [[CGATE.z0, CGATE.z1, 2.8]]);
      wall(mg, conc, LH.minX, FH.minZ, LH.minX, F2.maxZ, h, 0.4, RZ.slice(0, 5).map((z, i) => DG((z + RZ[i + 1]) / 2, 2.8)));
      wall(mg, conc, LH.maxX, FH.maxZ, LH.maxX, BH.minZ, h, 0.4, RZ.slice(0, 5).map((z, i) => DG((z + RZ[i + 1]) / 2, 2.8)));
      wall(mg, conc, RH.minX, FH.maxZ, RH.minX, BH.minZ, h, 0.4, RZ.slice(0, 5).map((z, i) => DG((z + RZ[i + 1]) / 2, 2.8)));
      wall(mg, conc, RH.maxX, FH.minZ, RH.maxX, F2.maxZ, h, 0.4, RZ.slice(0, 3).map((z, i) => DG((z + RZ[i + 1]) / 2, 2.8)).concat([DG((RZ[3] + BRM.minZ) / 2 + 0.5, 2.8), [DBR.z0, DBR.z1, 2.8]]));
      wall(mg, conc, LH.maxX, BH.minZ, MH.minX, BH.minZ, h, 0.4); wall(mg, conc, MH.maxX, BH.minZ, RH.minX, BH.minZ, h, 0.4);
      // room partitions along both long halls
      for (let i = 1; i < 5; i++) { const z = RZ[i]; wall(mg, conc, F2.minX, z, LH.minX, z, h, 0.3); wall(mg, conc, LH.maxX, z, R1.minX, z, h, 0.3); wall(mg, conc, CR.maxX, z, RH.minX, z, h, 0.3); if (i < 4) wall(mg, conc, RH.maxX, z, BRM.maxX, z, h, 0.3); }
      wall(mg, conc, LH.maxX, RZ[5], R1.minX, RZ[5], h, 0.3); wall(mg, conc, CR.maxX, RZ[5], RH.minX, RZ[5], h, 0.3); wall(mg, conc, F2.minX, RZ[5], LH.minX, RZ[5], h, 0.3);
      wall(mg, conc, RH.maxX, BRM.minZ, BRM.maxX, BRM.minZ, h, 0.3); wall(mg, conc, BRM.maxX, FH.maxZ, BRM.maxX, F2.maxZ, h, 0.3); wall(mg, conc, F2.minX + 2, FH.maxZ, F2.minX + 2, F2.maxZ, h, 0.3);
      wall(mg, conc, R1.minX, R1.minZ, R1.minX, R2.maxZ, h, 0.3); wall(mg, conc, R1.minX, R1.minZ, R1.maxX, R1.minZ, h, 0.3); wall(mg, conc, R1.minX, R1.maxZ, R1.maxX, R1.maxZ, h, 0.3); wall(mg, conc, R2.minX, R2.maxZ, R2.maxX, R2.maxZ, h, 0.3);
      wall(mg, conc, R1.minX, R2.maxZ, R1.minX, RZ[5], h, 0.3);
      wall(mg, conc, CR.minX, CR.minZ, CR.maxX, CR.minZ, h, 0.4); wall(mg, conc, CR.minX, CR.maxZ, CR.maxX, CR.maxZ, h, 0.4); wall(mg, conc, CR.maxX, CR.minZ, CR.maxX, CR.maxZ, h, 0.4);
      wall(mg, conc, CR.minX, CR.maxZ, CR.minX, RZ[5], h, 0.3); wall(mg, conc, CR.maxX, CR.maxZ, CR.maxX, RZ[5], h, 0.3);
      // the cell room: seven steel cells along its back wall, five of the changed in each
      CELLS.forEach((c) => { wall(mg, steelD, c.x0, c.z1, c.x1, c.z1, h, 0.2); A.addCol(c.x0 - 0.1, c.x0 + 0.1, c.z0, c.z1, 'wall'); });
      R.cellBars = [];
      CELLS.forEach((c, ci) => { const bars = new THREE.Group(); bars.position.set(c.x0, 0, (c.z0 + c.z1) / 2); g2.add(bars); for (let k = 0; k < 9; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, h - 0.2, 6), steelD); b.position.set(0, h / 2, -2.2 + k * 0.55); bars.add(b); } const top = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 5), steelD); top.position.y = h - 0.15; bars.add(top); R.cellBars.push({ g: bars, ci }); });
      R.cellCol = A.addCol(31.85, 32.15, CELLS[0].z0, CELLS[6].z1, 'wall');
      // desks and racks in the rooms, scattered paper, toppled chairs
      /* the rooms are stripped: one desk left behind, lockers pulled over onto the floor, and everything else scattered.
         The halls are wrecked: rubble along the walls, ceiling panels hanging down or fallen, torn cables, papers, stains.
         A fixed seed, so every guard in co-op walks round the same wreckage. */
      const tr = EP.RNG(1880), rg = (a, b) => tr.range(a, b);
      const lockerM = M(0x46544c, T.make('metal'), { m: 0.45, r: 0.55 }), lockerD = M(0x2e3832, T.make('metal'), { m: 0.45, r: 0.6 });
      const cardM = M(0x6e5638), rubM = M(0x6a6b64, T.make('concrete')), rubD = M(0x45463f, T.make('concrete')), cableM = M(0x111111), chairM = M(0x3a3430, null, { m: 0.3 }), glassG = M(0x6a8a80, null, { m: 0.2, r: 0.2 });
      const keepOut = [...MINI, ...LARGE, ...PICK].filter((o) => inBox(o.x, o.z, F2)).map((o) => [o.x, o.z]).concat([NOTE, [0, 380], [0, 370]]);
      const freeAt = (x, z, r) => keepOut.every(([px, pz]) => (px - x) ** 2 + (pz - z) ** 2 > r * r);
      const clutter = (x, z, n, spread) => { for (let c = 0; c < n; c++) { const px = x + rg(-spread, spread), pz = z + rg(-spread, spread); if (!freeAt(px, pz, 1.2)) continue; const kind = tr.next ? tr.next() : Math.random(); const t = rg(0, 1);
          if (t < 0.38) mg.geo(paperM, new THREE.BoxGeometry(0.3, 0.004, 0.42), px, 0.012 + c * 0.0005, pz, rg(0, 6.28));
          else if (t < 0.6) { const s = rg(0.3, 0.6); mg.geo(cardM, new THREE.BoxGeometry(s, s * 0.8, s), px, s * 0.35, pz, rg(0, 6.28), rg(-0.3, 0.3), t < 0.5 ? Math.PI / 2 : 0); }
          else if (t < 0.72) mg.geo(glassG, new THREE.CylinderGeometry(0.04, 0.04, 0.28, 6), px, 0.04, pz, rg(0, 6.28), 0, Math.PI / 2);
          else if (t < 0.84) mg.geo(steelD, new THREE.BoxGeometry(0.32, 0.06, 0.26), px, 0.03, pz, rg(0, 6.28), rg(-0.2, 0.2));
          else { mg.geo(chairM, new THREE.BoxGeometry(0.45, 0.05, 0.45), px, 0.25, pz, rg(0, 6.28), Math.PI / 2 - 0.2); mg.geo(chairM, new THREE.CylinderGeometry(0.02, 0.02, 0.45, 5), px + 0.2, 0.06, pz, rg(0, 6.28), 0, Math.PI / 2); }
          void kind; } };
      const roomsF2 = [];
      const furnish = (b, k, doorX) => {
        roomsF2.push(b); const w = b.maxX - b.minX, d = b.maxZ - b.minZ, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
        // keep the half by the door clear: things go in the far half
        const fx = doorX == null ? cx : doorX > cx ? b.minX + w * 0.32 : b.maxX - w * 0.32;
        // the desk, a little askew, a chair kicked over beside it
        const dx = fx + rg(-w * 0.12, w * 0.12), dz = cz + rg(-d * 0.18, d * 0.18), dr = rg(-0.35, 0.35);
        if (freeAt(dx, dz, 2.2)) { mg.geo(steel, new THREE.BoxGeometry(2.0, 0.06, 0.95), dx, 0.78, dz, dr); [-0.92, 0.92].forEach((o) => mg.geo(steelD, new THREE.BoxGeometry(0.06, 0.75, 0.9), dx + Math.cos(dr) * o, 0.38, dz - Math.sin(dr) * o, dr)); mg.geo(steelD, new THREE.BoxGeometry(0.5, 0.5, 0.85), dx + Math.cos(dr) * 0.6, 0.45, dz - Math.sin(dr) * 0.6, dr); A.addCol(dx - 1.05, dx + 1.05, dz - 0.6, dz + 0.6, 'furn');
          mg.box(paperM, 0.4, 0.01, 0.3, dx + 0.3, 0.82, dz + 0.1, dr + 0.3); mg.geo(chairM, new THREE.BoxGeometry(0.45, 0.05, 0.45), dx - 0.4, 0.25, dz + 1.0, rg(0, 6), Math.PI / 2 - 0.15); }
        // lockers: two or three pulled over flat, one more leaning on the wall
        const nL = 2 + (k % 2);
        for (let l = 0; l < nL; l++) { const lx = fx + rg(-w * 0.2, w * 0.2), lz = (l % 2 ? b.minZ + 1.2 : b.maxZ - 1.2) + rg(-0.4, 0.4), lr = rg(0, 6.28); if (!freeAt(lx, lz, 1.8)) continue;
          mg.geo(lockerM, new THREE.BoxGeometry(1.9, 0.5, 0.6), lx, 0.25, lz, lr, 0, rg(-0.08, 0.08)); mg.geo(lockerD, new THREE.BoxGeometry(1.7, 0.02, 0.5), lx, 0.51, lz, lr); A.addCol(lx - 0.5, lx + 0.5, lz - 0.5, lz + 0.5, 'furn'); }
        { const wx = (doorX != null && doorX > cx) ? b.minX + 0.45 : b.maxX - 0.45, wz = cz + rg(-d * 0.3, d * 0.3); if (freeAt(wx, wz, 1.6)) { mg.geo(lockerM, new THREE.BoxGeometry(0.6, 1.9, 0.5), wx, 0.9, wz, Math.PI / 2, 0, (wx < cx ? -1 : 1) * 0.35); A.addCol(wx - 0.6, wx + 0.6, wz - 0.4, wz + 0.4, 'furn'); } }
        clutter(fx, cz, 30, Math.min(w, d) * 0.42);
      };
      for (let i = 0; i < 5; i++) { furnish(B(F2.minX + 2, LH.minX, RZ[i], RZ[i + 1]), i, LH.minX); furnish(B(LH.maxX, R1.minX, RZ[i], RZ[i + 1]), i + 1, LH.maxX); furnish(B(37, RH.minX, RZ[i], RZ[i + 1]), i + 2, RH.minX); if (i < 3) furnish(B(RH.maxX, BRM.maxX, RZ[i], RZ[i + 1]), i + 3, RH.maxX); }
      furnish(B(RH.maxX, BRM.maxX, RZ[3], BRM.minZ), 1, RH.maxX); furnish(R1, 0, R1.minX); furnish(R2, 1, R2.minX);
      // the halls, wrecked
      const doorsAt = []; RZ.slice(0, 5).forEach((z, i) => { const m = (z + RZ[i + 1]) / 2; [LH.minX, LH.maxX, RH.minX, RH.maxX].forEach((x) => doorsAt.push([x, m])); });
      doorsAt.push([MH.minX, (R1.minZ + R1.maxZ) / 2], [MH.minX, (R2.minZ + R2.maxZ) / 2], [MH.maxX, (CGATE.z0 + CGATE.z1) / 2], [DBR.x, (DBR.z0 + DBR.z1) / 2], [RH.maxX, (RZ[3] + BRM.minZ) / 2 + 0.5]);
      const nearDoor = (x, z) => doorsAt.some(([px, pz]) => Math.abs(px - x) < 2.5 && Math.abs(pz - z) < 2.8);
      const halls = [[FH, 'x'], [MH, 'z'], [LH, 'z'], [RH, 'z'], [BH, 'x']];
      halls.forEach(([hb, ax]) => {
        const len = ax === 'x' ? hb.maxX - hb.minX : hb.maxZ - hb.minZ;
        for (let s = 2; s < len - 2; s += rg(2.6, 4.6)) {
          const side = tr.range(0, 1) < 0.5 ? -1 : 1;
          const along = (ax === 'x' ? hb.minX : hb.minZ) + s;
          const wallPos = ax === 'x' ? (side < 0 ? hb.minZ + 0.9 : hb.maxZ - 0.9) : (side < 0 ? hb.minX + 0.9 : hb.maxX - 0.9);
          const x = ax === 'x' ? along : wallPos, z = ax === 'x' ? wallPos : along;
          if (nearDoor(x, z) || !freeAt(x, z, 2)) continue;
          // a heap of broken concrete against the wall
          const n = 3 + ((tr.range(0, 1) * 5) | 0); for (let r = 0; r < n; r++) { const s2 = rg(0.15, 0.5); mg.geo(r % 2 ? rubM : rubD, new THREE.BoxGeometry(s2 * rg(0.8, 1.6), s2, s2 * rg(0.8, 1.4)), x + rg(-0.7, 0.7), s2 * 0.4, z + rg(-0.7, 0.7), rg(0, 6.28), rg(-0.5, 0.5), rg(-0.5, 0.5)); }
          const roll = rg(0, 1);
          if (roll < 0.22) { // a ceiling panel down: one end still up in the frame, the other on the floor
            const off = side * -rg(2.2, 3.2), px = ax === 'x' ? along + 1.5 : (hb.minX + hb.maxX) / 2 - off * 0 + side * 2.6, pz = ax === 'x' ? (hb.minZ + hb.maxZ) / 2 + side * 2.2 : along + 1.5; void off;
            if (!nearDoor(px, pz) && freeAt(px, pz, 2.5)) { mg.geo(concD, new THREE.BoxGeometry(1.2, 0.08, 2.6), px, 0.55, pz, ax === 'x' ? Math.PI / 2 : 0, 0.42 * (tr.range(0, 1) < 0.5 ? 1 : -1), 0); A.addCol(px - 0.6, px + 0.6, pz - 0.6, pz + 0.6, 'furn'); }
          } else if (roll < 0.4) { // torn cables hanging out of the ceiling
            for (let c = 0; c < 3; c++) { const cl = rg(0.6, 1.8); mg.geo(cableM, new THREE.CylinderGeometry(0.015, 0.015, cl, 4), x + rg(-1.5, 1.5) * (ax === 'x' ? 1 : 0) + (ax === 'x' ? 0 : -side * rg(0.8, 2.5)), h - cl / 2, z + rg(-1.5, 1.5) * (ax === 'x' ? 0 : 1) + (ax === 'x' ? -side * rg(0.8, 2.5) : 0), 0, rg(-0.25, 0.25), rg(-0.25, 0.25)); }
          } else if (roll < 0.55) { // a locker or cabinet pulled over across the edge of the hall
            mg.geo(lockerM, new THREE.BoxGeometry(1.9, 0.5, 0.6), x, 0.25, z, ax === 'x' ? rg(-0.4, 0.4) : Math.PI / 2 + rg(-0.4, 0.4)); A.addCol(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 'furn');
          } else if (roll < 0.68) { // a broken light fitting on the floor in its glass
            mg.geo(steelD, new THREE.BoxGeometry(1.2, 0.1, 0.25), x + rg(-0.5, 0.5), 0.05, z + rg(-0.5, 0.5), rg(0, 6.28), 0, 0.15); for (let c = 0; c < 5; c++) mg.geo(glassG, new THREE.BoxGeometry(0.08, 0.01, 0.06), x + rg(-1, 1), 0.01, z + rg(-1, 1), rg(0, 6.28));
          }
          clutter(ax === 'x' ? along : (hb.minX + hb.maxX) / 2, ax === 'x' ? (hb.minZ + hb.maxZ) / 2 : along, 4, 2.6);
        }
      });
      // stains on the floor and walls, and black cracks: one canvas, drawn once
      { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); const rr = EP.RNG(188);
        for (let k = 0; k < 18; k++) { const x = rr.range(30, 226), y = rr.range(30, 226), r = rr.range(10, 60); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(14,9,6,0.9)'); gr.addColorStop(1, 'rgba(18,12,8,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
        g.strokeStyle = 'rgba(5,5,5,0.9)'; for (let k = 0; k < 6; k++) { let x = rr.range(40, 216), y = rr.range(40, 216), a = rr.range(0, 6.28); g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 7; s++) { a += rr.range(-0.7, 0.7); x += Math.cos(a) * rr.range(8, 18); y += Math.sin(a) * rr.range(8, 18); g.lineTo(x, y); g.lineWidth = Math.max(1, 3 - s * 0.4); } g.stroke(); }
        const stainM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
        const smg = merger();
        halls.forEach(([hb, ax]) => { const len = ax === 'x' ? hb.maxX - hb.minX : hb.maxZ - hb.minZ; for (let s = 1; s < len; s += rg(3, 7)) { const along = (ax === 'x' ? hb.minX : hb.minZ) + s, sz = rg(2.5, 5); const x = ax === 'x' ? along : rg(hb.minX + 1, hb.maxX - 1), z = ax === 'x' ? rg(hb.minZ + 1, hb.maxZ - 1) : along;
          smg.geo(stainM, new THREE.PlaneGeometry(sz, sz), x, 0.03, z, rg(0, 6.28), -Math.PI / 2);
          if (tr.range(0, 1) < 0.6) { const side = tr.range(0, 1) < 0.5 ? -1 : 1, ws = rg(1.2, 2.6); if (ax === 'x') smg.geo(stainM, new THREE.PlaneGeometry(ws, ws), along, rg(0.6, 2.2), side < 0 ? hb.minZ + 0.22 : hb.maxZ - 0.22, side < 0 ? 0 : Math.PI); else smg.geo(stainM, new THREE.PlaneGeometry(ws, ws), side < 0 ? hb.minX + 0.22 : hb.maxX - 0.22, rg(0.6, 2.2), along, side < 0 ? Math.PI / 2 : -Math.PI / 2); } } });
        roomsF2.forEach((rb2) => { for (let k = 0; k < 4; k++) { const sz = rg(2.5, 5.5); smg.geo(stainM, new THREE.PlaneGeometry(sz, sz), rg(rb2.minX + 2, rb2.maxX - 2), 0.03, rg(rb2.minZ + 2, rb2.maxZ - 2), rg(0, 6.28), -Math.PI / 2); } });
        smg.build(g2); }
      // the big room: transmitter cabinets and a bank of valve racks round the breaker
      for (let k = 0; k < 5; k++) { const z = 455 + k * 8; mg.box(steelD, 1.6, 2.6, 4.0, 80, 1.3, z); A.addCol(79.2, 80.8, z - 2, z + 2, 'furn'); }
      mg.build(g2);
      // pitch black: only the red lamps, far apart
      for (let z = 400; z <= 484; z += 28) { lamp(g2, 0, h - 0.1, z); lamp(g2, 58, h - 0.1, z + 14); lamp(g2, -58, h - 0.1, z + 7); }
      for (let x = -42; x <= 42; x += 42) { lamp(g2, x, h - 0.1, 385); lamp(g2, x + 21, h - 0.1, 494); }
      lamp(g2, 0, h - 0.1, 375); lamp(g2, 22, h - 0.1, 412); lamp(g2, 81, h - 0.1, 474); lamp(g2, -81, h - 0.1, 474);
      // the reinforced door with its lock, and the door to shoot down
      const heavy = (x0, x1, z, along) => { const g = new THREE.Group(); g.position.set(along ? (x0 + x1) / 2 : x0, 0, along ? z : (x1 + z) / 2); if (!along) g.rotation.y = Math.PI / 2; g2.add(g); const w2 = along ? x1 - x0 : x1 - z; const leaf = new THREE.Group(); g.add(leaf); const lm = new THREE.Mesh(new THREE.BoxGeometry(w2, 2.8, 0.3), steel); lm.position.y = 1.4; leaf.add(lm); for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.BoxGeometry(w2 + 0.04, 0.12, 0.36), steelD); r.position.set(0, 0.35 + k * 0.7, 0); leaf.add(r); } for (let k = 0; k < 6; k++) { const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 6), steelD); bolt.rotation.x = Math.PI / 2; bolt.position.set(-w2 / 2 + 0.2 + (k % 2) * (w2 - 0.4), 0.5 + Math.floor(k / 2) * 0.9, 0); leaf.add(bolt); } return { g, leaf, a: 0 }; };
      R.doors.d1 = heavy(D1.x0, D1.x1, D1.z, true); R.doors.d1.col = A.addCol(D1.x0, D1.x1, D1.z - 0.3, D1.z + 0.3, 'wall');
      { const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.05, 6, 16), steelD); wheel.position.set(0, 1.35, -0.2); R.doors.d1.leaf.add(wheel); R.doors.d1.wheel = wheel; const kl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.04), M(0x200a08, null, { e: 0xff2a1a, ei: 1.5 })); kl.position.set(1.4, 1.8, -0.18); R.doors.d1.leaf.add(kl); R.doors.d1.kl = kl; }
      R.doors.d2 = heavy(D2.x0, D2.x1, D2.z, true); R.doors.d2.col = A.addCol(D2.x0, D2.x1, D2.z - 0.3, D2.z + 0.3, 'wall');
      R.doors.br = heavy(DBR.x, DBR.z0, DBR.z1, false); R.doors.br.col = A.addCol(DBR.x - 0.3, DBR.x + 0.3, DBR.z0, DBR.z1, 'wall');
      R.doors.br.leaf.children[0].material = M(0x6e7276, T.make('metal'), { m: 0.5, r: 0.5 });
      signAt(g2, ['ГРУППА 3', 'BREAKER 3 · SHOOT THE LOCK'], { bg: '#c8bfa4', border: '#3a1a1a', size: 50, size2: 22, gap: 56 }, 1.4, 0.6, RH.maxX - 0.25, 2.4, (DBR.z0 + DBR.z1) / 2, -Math.PI / 2);
      A.interact.push({ id: 'rbd1', x: 0, y: 1.35, z: D1.z - 0.35, r: 1.9, hit: [0.6, 0.5], label: () => (RB.doorOpen(1) ? 'The reinforced door is open' : 'Work the lock on the reinforced door'), use: () => { if (!RB.doorOpen(1)) openLock(); } });
      A.interact.push({ id: 'rbback2', x: 0, y: 1.3, z: LD.minZ + 0.8, r: 2.0, label: () => 'Go back down the stairs to floor 1', use: () => travel('f2back') });
      // the fence gate to the cell room: chain link on a steel frame, it opens for anyone who walks up
      { const g = new THREE.Group(); g.position.set(CGATE.x, 0, CGATE.z0); g2.add(g); const len = CGATE.z1 - CGATE.z0; const cm = new THREE.MeshStandardMaterial({ map: T.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xa8b0a6, metalness: 0.5, roughness: 0.6 }); cm.map.repeat.set(len / 1.6, 2.7 / 1.6);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.7), cm); p.rotation.y = Math.PI / 2; p.position.set(0, 1.4, len / 2); g.add(p);
        [0, len].forEach((z) => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 0.1), steelD); s.position.set(0, 1.4, z); g.add(s); });
        R.doors.cg = { g, a: 0, col: A.addCol(CGATE.x - 0.15, CGATE.x + 0.15, CGATE.z0, CGATE.z1, 'wall'), z0: CGATE.z0 }; }
      // the code for the trapdoor, pinned to the wall in a left-hall room
      { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), M(0xe8e0c8)); n.position.set(NOTE[0], 1.5, NOTE[1] + 0.02); g2.add(n); R.note = n;
        A.interact.push({ id: 'rbnote', x: NOTE[0], y: 1.5, z: NOTE[1] + 0.2, r: 1.8, hit: [0.25, 0.3], label: () => 'Read the note pinned to the wall', use: () => { const S0 = EP.game.state; if (!S0) return; const c = RB.code(S0.seed); EP.fx.subtitle('A note in pencil: "TRAPDOOR, FLOOR 1 · ' + c.split('').join(' ') + ' · DO NOT GO DOWN ALONE"', 9); EP.fx.toast('Trapdoor code: ' + c, 'good', 9000); act('note'); } }); }
      // the 35 in the cells: a merged figure, instanced
      buildCaged(g2); }

    // ---- the bunker
    { const mg = merger(), h = BKHH, sm = M(0x5e646a, T.make('metal'), { m: 0.55, r: 0.5 }), smD = M(0x3c4248, T.make('metal'), { m: 0.55, r: 0.5 });
      mg.box(smD, 44, 0.1, 110, -144, 0.0, 298);
      mg.box(smD, 44, 0.3, 110, -144, h + 0.15, 298);
      wall(mg, sm, BKE.minX, BKE.minZ, BKE.maxX, BKE.minZ, h, 0.4); wall(mg, sm, BKE.minX, BKE.minZ, BKE.minX, BKE.maxZ, h, 0.4); wall(mg, sm, BKE.maxX, BKE.minZ, BKE.maxX, BKE.maxZ, h, 0.4);
      wall(mg, sm, BKE.minX, BKE.maxZ, BKH.minX, BKE.maxZ, h, 0.4); wall(mg, sm, BKH.maxX, BKE.maxZ, BKE.maxX, BKE.maxZ, h, 0.4);
      const doorsW = [], doorsE = []; for (let i = 0; i < 10; i++) { doorsW.push(DG(257 + i * 10, 2.6)); doorsE.push(DG(257 + i * 10, 2.6)); }
      wall(mg, sm, BKH.minX, BKH.minZ, BKH.minX, BKH.maxZ, h, 0.4, doorsW); wall(mg, sm, BKH.maxX, BKH.minZ, BKH.maxX, BKH.maxZ, h, 0.4, doorsE);
      wall(mg, sm, BKW.minX, BKW.minZ, BKW.minX, BKW.maxZ, h, 0.4); wall(mg, sm, BKEA.maxX, BKEA.minZ, BKEA.maxX, BKEA.maxZ, h, 0.4);
      wall(mg, sm, BKW.minX, BKW.minZ, BKH.minX, BKW.minZ, h, 0.4); wall(mg, sm, BKH.maxX, BKEA.minZ, BKEA.maxX, BKEA.minZ, h, 0.4);
      wall(mg, sm, BKW.minX, BKW.maxZ, BKH.minX, BKW.maxZ, h, 0.4); wall(mg, sm, BKH.maxX, BKEA.maxZ, BKEA.maxX, BKEA.maxZ, h, 0.4);
      for (let i = 1; i < 10; i++) { const z = 252 + i * 10; wall(mg, sm, BKW.minX, z, BKH.minX, z, h, 0.3); wall(mg, sm, BKH.maxX, z, BKEA.maxX, z, h, 0.3); }
      // ribs, pipes and bunks: a steel bunker
      for (let z = 254; z < 352; z += 4) { mg.box(smD, 10, 0.3, 0.3, -144, h - 0.15, z); [BKH.minX + 0.3, BKH.maxX - 0.3].forEach((x) => mg.box(smD, 0.3, h, 0.3, x, h / 2, z)); }
      mg.cyl(M(0x5a4a3a, null, { m: 0.4 }), 0.18, 0.18, 100, -139.6, h - 0.6, 302, 8);
      for (let i = 0; i < 10; i++) [[-161, 1], [-127, -1]].forEach(([x, sd]) => { const z = 254.5 + i * 10; mg.box(smD, 2.0, 0.5, 0.9, x, 0.6, z); mg.box(M(0x6a6050), 1.9, 0.12, 0.8, x, 0.9, z); A.addCol(x - 1, x + 1, z - 0.45, z + 0.45, 'furn'); mg.box(smD, 1.0, 1.6, 1.0, x + sd * 2.4, 0.8, z + 6); A.addCol(x + sd * 2.4 - 0.5, x + sd * 2.4 + 0.5, z + 5.5, z + 6.5, 'furn'); });
      // the ladder back up
      for (let k = 0; k < 7; k++) mg.box(steelD, 0.9, 0.06, 0.06, -144, 0.3 + k * 0.4, BKE.minZ + 0.25); [-0.45, 0.45].forEach((o) => mg.box(steelD, 0.06, 3.0, 0.06, -144 + o, 1.5, BKE.minZ + 0.25));
      mg.build(gb);
      for (let z = 256; z < 352; z += 8) lamp(gb, -144, h - 0.1, z);
      for (let i = 0; i < 10; i++) { lamp(gb, -157, h - 0.1, 257 + i * 10); lamp(gb, -131, h - 0.1, 257 + i * 10); }
      lamp(gb, -144, h - 0.1, 248);
      A.interact.push({ id: 'rbladder', x: -144, y: 1.6, z: BKE.minZ + 0.6, r: 2.0, hit: [0.5, 1.2], label: () => 'Climb the ladder back up to floor 1', use: () => travel('bkback') });
      signAt(gb, ['УБЕЖИЩЕ 3', 'SHELTER 3 · ГРУППА 5 →'], { bg: '#c8bfa4', border: '#3a1a1a', size: 52, size2: 24, gap: 56 }, 1.6, 0.6, -144, 2.4, BKE.maxZ - 0.25, Math.PI); }

    // ---- the cone room: lit white, a glass dome in the middle, a spire up to the apex
    { const mg = merger(), wallM = M(0x9a9c96, T.make('concrete')), floorG = M(0x6a6c66, T.make('concrete'));
      mg.box(floorG, GRB.maxX - GRB.minX, 0.1, GRB.maxZ - GRB.minZ, GR.x, 0.0, GR.z);
      // the hall from the bunker runs in through the round wall
      wall(mg, M(0x5e646a, T.make('metal'), { m: 0.55 }), BKH.minX, BKH.maxZ, BKH.minX, GR.z - GR.r + 2, BKHH, 0.4); wall(mg, M(0x5e646a, T.make('metal'), { m: 0.55 }), BKH.maxX, BKH.maxZ, BKH.maxX, GR.z - GR.r + 2, BKHH, 0.4);
      mg.build(gg);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(GR.r, GR.r, GR.h, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x9a9c96, map: T.make('concrete'), roughness: 0.92, side: THREE.BackSide })); inner.position.set(GR.x, GR.h / 2, GR.z); gg.add(inner);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(GR.r, GR.apex - GR.h, 48, 6, true), new THREE.MeshStandardMaterial({ color: 0x8a8c86, map: T.make('concrete'), roughness: 0.95, side: THREE.BackSide })); cone.position.set(GR.x, GR.h + (GR.apex - GR.h) / 2, GR.z); gg.add(cone);
      // rings of white lamps up the cone
      for (let ring = 0; ring < 5; ring++) { const y = GR.h + ring * 14, rr = GR.r * (1 - (y - GR.h) / (GR.apex - GR.h)) - 0.6; const n = Math.max(6, Math.round(rr * 0.8)); for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2; const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.25, 0.25), M(0x3a3a30, null, { e: 0xfff0d0, ei: 2.2 })); l.position.set(GR.x + Math.cos(a) * rr, y, GR.z + Math.sin(a) * rr); l.rotation.y = -a; gg.add(l); } }
      [[GR.x, 9, GR.z - 30], [GR.x - 26, 9, GR.z], [GR.x + 26, 9, GR.z], [GR.x, 9, GR.z + 30]].forEach(([x, y, z]) => pushLamp(x, y, z, 'rbw'));
      // the dome and the spire
      const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME.r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), glass); dome.position.set(DOME.x, 0, DOME.z); gg.add(dome);
      const ringB = new THREE.Mesh(new THREE.CylinderGeometry(DOME.r + 0.4, DOME.r + 0.6, 0.6, 40), M(0x4a5054, T.make('metal'), { m: 0.6 })); ringB.position.set(DOME.x, 0.3, DOME.z); gg.add(ringB);
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const rib = new THREE.Mesh(new THREE.TorusGeometry(DOME.r, 0.08, 4, 24, Math.PI / 2), steelD); rib.position.set(DOME.x, 0, DOME.z); rib.rotation.set(0, a, Math.PI / 2); rib.rotation.order = 'YZX'; gg.add(rib); }
      const core = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.2, 6, 12), M(0x3a3e40, T.make('metal'), { m: 0.7 })); core.position.set(DOME.x, 3, DOME.z); gg.add(core);
      const glow = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), M(0x203040, null, { e: 0x6ad0ff, ei: 1.8 })); glow.position.set(DOME.x, 6.4, DOME.z); gg.add(glow); R.core = glow;
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 1.3, GR.apex - 6, 10), M(0x5a5e60, T.make('metal'), { m: 0.7 })); spire.position.set(DOME.x, 6 + (GR.apex - 6) / 2, DOME.z); gg.add(spire);
      A.addCol(DOME.x - DOME.r * 0.75, DOME.x + DOME.r * 0.75, DOME.z - DOME.r * 0.75, DOME.z + DOME.r * 0.75, 'wall');
      // the floor cracks where it lands
      { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.strokeStyle = 'rgba(20,18,16,0.95)'; g.lineCap = 'round'; const rr = EP.RNG(77);
        for (let k = 0; k < 14; k++) { let x = 128, y = 128, a = k / 14 * Math.PI * 2 + rr.range(-0.2, 0.2); g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { a += rr.range(-0.5, 0.5); x += Math.cos(a) * rr.range(10, 22); y += Math.sin(a) * rr.range(10, 22); g.lineTo(x, y); g.lineWidth = Math.max(1, 5 - s); } g.stroke(); }
        g.fillStyle = 'rgba(30,26,22,0.8)'; g.beginPath(); g.arc(128, 128, 26, 0, Math.PI * 2); g.fill();
        const tx = new THREE.CanvasTexture(cv); const cr = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false })); cr.rotation.x = -Math.PI / 2; cr.position.set(LAND[0], 0.06, LAND[1]); cr.visible = false; gg.add(cr); R.crack = cr; }
      signAt(gg, ['ГРУППА 5', 'MAIN BREAKER · FINAL'], { bg: '#c8bfa4', border: '#3a1a1a', size: 54, size2: 24, gap: 60 }, 2.0, 0.7, LARGE[4].x, 3.6, LARGE[4].z + 0.3, Math.PI);
      // the spider's way in: a model that comes down the spire before the real one is spawned
      R.cine = RB.buildSpider(5); R.cine.visible = false; gg.add(R.cine); }

    // ---- the breakers
    MINI.forEach((mb, i) => buildMini(mb, i));
    LARGE.forEach((lb, i) => buildLarge(lb, i));
    PICK.forEach((p, i) => buildPick(p, i));
    // the static interiors are only drawn while somebody's camera is inside them
    ['f1', 'f2', 'bk', 'gr'].forEach((k) => { R.groups[k].visible = false; });
    relocate();
  };
  /* move every level to where it really stands: the meshes built in design coordinates, then every layout constant the
     game logic reads (merged geometry, colliders, interactions and lamps were placed in world coordinates already) */
  let moved = false;
  function relocate() {
    const box3 = new THREE.Box3(), c = new THREE.Vector3();
    Object.keys(R.groups).forEach((k) => { if (k === 'road') return; R.groups[k].children.forEach((o) => { if (o.userData.mg || o.isInstancedMesh) return; box3.setFromObject(o); if (box3.isEmpty()) return; box3.getCenter(c); const d = offAt(c.x, c.z); o.position.x += d[0]; o.position.z += d[1]; }); });
    R.caged.list.forEach((q) => { const d = offAt(q.x, q.z); q.x += d[0]; q.z += d[1]; });
    if (moved) { if (R.doors.cg) R.doors.cg.z0 += lvl('f2').dz; return; }
    moved = true;
    const f1 = lvl('f1'), f2 = lvl('f2'), bk = lvl('bk');
    if (R.doors.cg) R.doors.cg.z0 += f2.dz;
    [...MINI, ...LARGE, ...PICK].forEach((o) => { const d = offAt(o.x, o.z); o.x += d[0]; o.z += d[1]; });
    [F1, MR, CH, RA, RBX, XH, ST, MST, MLAND].forEach((b) => mvBox(b, f1)); placed = true; mvXZ(ENTRY, f1, ['x0', 'x1'], ['z']); mvPt(TRAP, f1); SPAWN_F1.forEach((p) => mvPt(p, f1));
    [F2, LD, CK, FH, MH, CR, R1, R2, RH, LH, BH, BRM].forEach((b) => mvBox(b, f2)); for (let i = 0; i < RZ.length; i++) RZ[i] += f2.dz;
    [D1, D2].forEach((d) => mvXZ(d, f2, ['x0', 'x1'], ['z'])); [DBR, CGATE].forEach((d) => mvXZ(d, f2, ['x'], ['z0', 'z1'])); CELLS.forEach((d) => mvXZ(d, f2, ['x0', 'x1'], ['z0', 'z1']));
    PATROL.forEach((p) => mvPt(p, f2)); mvPt(NOTE, f2);
    [BKE, BKH, BKW, BKEA, GRB, regions[2]].forEach((b) => mvBox(b, bk)); mvXZ(GR, bk, ['x'], ['z']); mvXZ(DOME, bk, ['x'], ['z']); mvPt(LAND, bk); SPAWN_BK.forEach((p) => mvPt(p, bk));
    mvPt(ARR.f2, f2); mvPt(ARR.f2back, f1); mvPt(ARR.bk, bk); mvPt(ARR.bkback, f1);
  }

  // a mini breaker on the wall: a grey box, a black lever, a lamp
  function buildMini(mb, i) {
    const M = A0.M, g = new THREE.Group(); g.position.set(mb.x, 1.3, mb.z); g.rotation.y = mb.ry; R.groups[regionKey(mb.x, mb.z)].add(g);
    // big enough to spot across a dark room: a yellow and black hazard plate, a fat lever, a bright lamp and a glowing strip
    if (!R.hzM) { const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.fillStyle = '#e8c020'; q.fillRect(0, 0, 64, 64); q.fillStyle = '#111'; for (let k = -4; k < 8; k++) { q.beginPath(); q.moveTo(k * 16, 64); q.lineTo(k * 16 + 8, 64); q.lineTo(k * 16 + 72, 0); q.lineTo(k * 16 + 64, 0); q.fill(); } R.hzM = M(0xffffff, new THREE.CanvasTexture(c), { e: 0x302800, ei: 0.6 }); }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.8, 0.03), R.hzM); plate.position.z = -0.04; g.add(plate);
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.16), M(0x6e7276, EP.tex.make('metal'), { m: 0.5 })); g.add(bx);
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.09), M(0xd9b42a)); lbl.position.set(0, 0.2, 0.082); g.add(lbl);
    const piv = new THREE.Group(); piv.position.set(0, -0.02, 0.09); g.add(piv); const lv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.2, 0.07), M(0x1a1a1a)); lv.position.y = 0.1; piv.add(lv); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0xb02a1a)); knob.position.y = 0.2; piv.add(knob); piv.rotation.x = 2.2;
    const lampM = M(0x200a08, null, { e: 0xff2a1a, ei: 2.2 }); const lp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), lampM); lp.position.set(0.14, -0.19, 0.09); g.add(lp);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.035, 0.03), lampM); strip.position.set(0, 0.42, 0.0); g.add(strip);
    R.mini.push({ piv, lampM, on: false });
    const off = 0.3, ix = mb.x + Math.sin(mb.ry) * off, iz = mb.z + Math.cos(mb.ry) * off;
    A0.interact.push({ id: 'rbmini' + i, x: ix, y: 1.3, z: iz, r: 1.6, hit: [0.22, 0.25], label: () => (RB.miniOn(i) ? 'Mini breaker: on' : 'Flip the mini breaker on'), use: () => { if (!RB.miniOn(i)) { EP.player.reach('pull'); act('mini', i); } } });
  }
  // the large breakers: a tall cabinet with an armoured lever arm; two of them have four levers and a red button
  function buildLarge(lb, i) {
    const M = A0.M, g = new THREE.Group(); g.position.set(lb.x, 0, lb.z); g.rotation.y = lb.ry; R.groups[regionKey(lb.x, lb.z)].add(g);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.3, 0.6), M(0x5a6a5a, EP.tex.make('metal'), { m: 0.5 })); cab.position.y = 1.15; g.add(cab);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.24), M(0xffffff, EP.tex.sign([String(i + 1)], { size: 150, w: 256, h: 128, bg: '#d9b42a', border: '#111' }))); plate.position.set(0, 2.0, 0.305); g.add(plate);
    const lampM = M(0x200a08, null, { e: 0xff2a1a, ei: 1.4 }); const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), lampM); lp.rotation.x = Math.PI / 2; lp.position.set(0.55, 2.0, 0.31); g.add(lp);
    // gauges and a hazard band
    [-0.45, 0.45].forEach((x) => { const gg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 14), M(0xe8e4d4)); gg.rotation.x = Math.PI / 2; gg.position.set(x, 1.62, 0.31); g.add(gg); });
    const band = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.12), M(0xffffff, EP.tex.make('hazard') || null, {})); band.position.set(0, 0.25, 0.305); band.material.color.setHex(0xd9b42a); g.add(band);
    const rec = { lampM, levers: [], btn: null, arm: null };
    if (lb.levers) {
      for (let k = 0; k < 4; k++) { const piv = new THREE.Group(); piv.position.set(-0.54 + k * 0.36, 1.05, 0.32); g.add(piv); const h = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.06), A0.M(0x8e918c, null, { m: 0.7, r: 0.35 })); h.position.y = 0.16; piv.add(h); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), A0.M(0xa8221a)); kn.position.y = 0.33; piv.add(kn); piv.rotation.x = 2.1; rec.levers.push(piv);
        const wx = lb.x + Math.sin(lb.ry) * 0.6 + Math.cos(lb.ry) * (-0.54 + k * 0.36), wz = lb.z + Math.cos(lb.ry) * 0.6 - Math.sin(lb.ry) * (-0.54 + k * 0.36);
        A0.interact.push({ id: 'rblv' + i + '_' + k, x: wx, y: 1.15, z: wz, r: 1.6, hit: [0.12, 0.25], label: () => (RB.leverOn(i, k) ? 'Lever ' + (k + 1) + ' is up' : 'Push lever ' + (k + 1) + ' up'), use: () => { if (!RB.leverOn(i, k)) { EP.player.reach('pull'); act('lever', i, k); } } }); }
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.07, 14), A0.M(0x7a0a08, null, { e: 0xff2a1a, ei: 0.3 })); btn.rotation.x = Math.PI / 2; btn.position.set(0, 0.62, 0.33); g.add(btn); rec.btn = btn;
      const bx = lb.x + Math.sin(lb.ry) * 0.6, bz = lb.z + Math.cos(lb.ry) * 0.6;
      A0.interact.push({ id: 'rbbtn' + i, x: bx, y: 0.62, z: bz, r: 1.6, hit: [0.14, 0.14], label: () => RB.largeLabel(i, true), use: () => { if (!RB.largeOn(i)) { EP.player.reach('push'); act('large', i); } } });
    } else {
      // the armoured lever on the side: a long arm with a T-handle swinging in a guard
      const pv = new THREE.Group(); pv.position.set(0.86, 1.2, 0.05); g.add(pv);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 12), M(0x2c3033, null, { m: 0.7 })); hub.rotation.z = Math.PI / 2; pv.add(hub);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), A0.M(0x8e918c, null, { m: 0.7, r: 0.35 })); arm.position.set(0.06, 0.35, 0); pv.add(arm);
      const th = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 8), A0.M(0xc9ab78)); th.rotation.x = Math.PI / 2; th.position.set(0.06, 0.72, 0); pv.add(th);
      const guard = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.03, 4, 16, Math.PI), M(0x2c3033, null, { m: 0.7 })); guard.rotation.y = Math.PI / 2; guard.position.set(0.95, 1.2, 0.05); g.add(guard);
      pv.rotation.x = 2.4; rec.arm = pv;
      const ax = lb.x + Math.sin(lb.ry) * 0.6 + Math.cos(lb.ry) * 0.86, az = lb.z + Math.cos(lb.ry) * 0.6 - Math.sin(lb.ry) * 0.86;
      A0.interact.push({ id: 'rblg' + i, x: ax, y: 1.3, z: az, r: 1.8, hit: [0.3, 0.45], label: () => RB.largeLabel(i, false), use: () => { if (!RB.largeOn(i)) { EP.player.reach('pull'); act('large', i); } } });
    }
    A0.addCol(lb.x - 0.85, lb.x + 0.85, lb.z - 0.85, lb.z + 0.85, 'furn');
    R.large.push(rec);
  }
  function buildPick(p, i) {
    const M = A0.M, g = new THREE.Group(); g.position.set(p.x, 0, p.z); R.groups[regionKey(p.x, p.z)].add(g);
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.5), M(p.k === 'coins' ? 0x3a3a30 : 0x3a4a2a, EP.tex.make('metal'), { m: 0.3 })); crate.position.y = 0.25; g.add(crate);
    const lbl = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.14), M(0xffffff, EP.tex.sign([{ ammo: 'ПАТРОНЫ', shells: 'ДРОБЬ', battery: 'БАТАРЕИ', coins: 'КАССА', shotgun: 'ДРОБОВИК' }[p.k]], { size: 60, w: 256, h: 90, bg: '#d9b42a', border: '#111' }))); lbl.position.set(0, 0.3, 0.255); g.add(lbl);
    R.picks.push(g);
    const name = { ammo: p.n + ' pistol rounds', shells: p.n + ' shotgun shells', battery: 'a flashlight battery', coins: p.n + ' coins (to the post fund)', shotgun: 'the shotgun' }[p.k];
    A0.interact.push({ id: 'rbpick' + i, x: p.x, y: 0.45, z: p.z, r: 1.7, hit: [0.4, 0.3], label: () => (RB.picked(i) ? 'Empty' : 'Take ' + name), use: () => takePick(p, i) });
  }
  function regionKey(x, z) { const r = RB.region(x, z); return r === 'gr' ? 'gr' : r || 'f1'; }

  /* the caged ones: one low-poly figure merged into a single geometry, drawn 35 times as an InstancedMesh */
  function buildCaged(parent) {
    const parts = [], body = new THREE.MeshStandardMaterial({ color: 0x5e4c44, roughness: 0.9 });
    const add = (geo, x, y, z, rx, rz) => { _e.set(rx || 0, 0, rz || 0); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(1, 1, 1); _m4.compose(_p, _q, _s); const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(_m4); parts.push(g); };
    add(new THREE.CylinderGeometry(0.2, 0.15, 0.7, 7), 0, 1.15, 0, 0.25); add(new THREE.SphereGeometry(0.15, 8, 6), 0, 1.65, 0.12);
    add(new THREE.CylinderGeometry(0.05, 0.04, 0.75, 5), -0.26, 1.05, 0.12, -0.5, 0.25); add(new THREE.CylinderGeometry(0.05, 0.04, 0.75, 5), 0.26, 1.05, 0.12, -0.6, -0.25);
    add(new THREE.CylinderGeometry(0.07, 0.05, 0.85, 5), -0.1, 0.42, 0); add(new THREE.CylinderGeometry(0.07, 0.05, 0.85, 5), 0.1, 0.42, 0);
    let n = 0; parts.forEach((g) => { n += g.attributes.position.count; });
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0; parts.forEach((g) => { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    const im = new THREE.InstancedMesh(geo, body, 35); im.frustumCulled = false; parent.add(im);
    const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 4), A0.M(0x200000, null, { e: 0xff1a0a, ei: 2 }), 70); eyes.frustumCulled = false; parent.add(eyes);
    const list = [], r = EP.RNG(99);
    CELLS.forEach((c) => { for (let k = 0; k < 5; k++) list.push({ x: c.x0 + 0.9 + r.range(0, 3.4), z: c.z0 + 0.7 + r.range(0, 3.6), ry: -Math.PI / 2 + r.range(-0.8, 0.8), ph: r.range(0, 6), s: r.range(0.92, 1.12) }); });
    R.caged = { im, eyes, list };
  }

  // ---------------------------------------------------------------- the spider model
  /* low and wrong: a wet black body slung almost on the floor, long pale bony legs whose knees stand up past its back,
     a cluster of burning red eyes, two long ivory fangs, bristles on every leg, a head that sits crooked and snaps
     from one angle to another. Everything hangs under wallG, which turns it onto a wall when it runs along a hall. */
  RB.buildSpider = function (seed) {
    const g = new THREE.Group(), u = { spider: true, type: 'spider', legs: [], tents: [], spikes: [], wounds: [], phase: (seed || 1) * 1.3, mats: [], time: 0, tick: 0, wk: 0, side: 0, wd: 2, rayT: 0, htT: 0, htZ: 0.45, htY: 0 };
    const skin = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.95, metalness: 0.0 }), skinD = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.95 }); // matte, furred (Julian's picture)
    const bone = new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: 0.95 }), boneD = new THREE.MeshStandardMaterial({ color: 0x202022, roughness: 0.9 }), shin = new THREE.MeshStandardMaterial({ color: 0x161618, roughness: 0.95 });
    const black = new THREE.MeshStandardMaterial({ color: 0x070707, roughness: 0.35 }), eyeM = new THREE.MeshStandardMaterial({ color: 0x301800, emissive: 0xff7a00, emissiveIntensity: 1.3, roughness: 0.15 }); // glowing amber, like the picture
    const fangM = new THREE.MeshStandardMaterial({ color: 0xd8ccb0, roughness: 0.3 });
    const wound = new THREE.MeshStandardMaterial({ color: 0x2a0606, emissive: 0x3a0000, emissiveIntensity: 0.6, roughness: 0.3 });
    u.mats.push(skin, skinD);
    const wallG = new THREE.Group(); g.add(wallG); u.wall = wallG;
    const root = new THREE.Group(); wallG.add(root); u.root = root; root.position.y = 0.95;
    const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10), skin); thorax.scale.set(1.1, 0.6, 1.25); root.add(thorax);
    const abd = new THREE.Mesh(new THREE.SphereGeometry(1.25, 16, 12), skinD); abd.scale.set(0.95, 0.8, 1.3); abd.position.set(0, 0.55, -1.7); abd.rotation.x = -0.35; root.add(abd); u.abd = abd;
    // a pale ridge of knuckled spine down the abdomen
    for (let k = 0; k < 7; k++) { const kb = new THREE.Mesh(new THREE.SphereGeometry(0.15 - k * 0.012, 8, 6), boneD); const a = -0.2 + k * 0.32; kb.position.set(0, 0.55 + Math.cos(a) * 1.0, -1.7 + Math.sin(a) * 1.55); kb.scale.set(1, 0.7, 1.3); root.add(kb); }
    const head = new THREE.Group(); head.position.set(0, 0.12, 1.0); root.add(head); u.head = head;
    const hm = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), skin); hm.scale.set(1, 0.8, 0.95); head.add(hm);
    // eight eyes: two big ones in front, six packed round them, all burning red
    [[-0.13, 0.2, 0.42, 0.11], [0.13, 0.2, 0.42, 0.11], [-0.3, 0.24, 0.32, 0.07], [0.3, 0.24, 0.32, 0.07], [-0.07, 0.34, 0.38, 0.06], [0.07, 0.34, 0.38, 0.06], [-0.36, 0.1, 0.24, 0.05], [0.36, 0.1, 0.24, 0.05]].forEach(([x, y, z, r]) => { const e = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), eyeM); e.position.set(x, y, z); head.add(e); });
    // two long curved fangs hanging from thick black bases
    u.mand = [-1, 1].map((sd) => { const m = new THREE.Group(); m.position.set(sd * 0.17, -0.18, 0.36); head.add(m); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.3, 7), black); b.rotation.x = Math.PI / 2 + 0.3; b.position.z = 0.1; m.add(b);
      const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.7, 6), fangM); f1.position.set(0, -0.28, 0.28); f1.rotation.x = Math.PI - 0.25; m.add(f1); const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.42, 6), fangM); f2.position.set(0, -0.66, 0.2); f2.rotation.x = Math.PI + 0.55; m.add(f2); return m; });
    for (let t = 0; t < 4; t++) { const base = new THREE.Group(); base.position.set(-0.24 + t * 0.16, -0.32, 0.3); head.add(base); const chain = []; let par = base; for (let s = 0; s < 5; s++) { const seg = new THREE.Group(); seg.position.y = s ? -0.2 : 0; par.add(seg); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.045 - s * 0.007, 0.05 - s * 0.007, 0.22, 6), black); c.position.y = -0.1; seg.add(c); chain.push(seg); par = seg; } u.tents.push({ chain, ph: t * 1.7 }); }
    // spikes along the back, short enough to clear a low ceiling
    for (let k = 0; k < 9; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.07 + (k % 3) * 0.02, 0.45 + (k % 4) * 0.12, 6), skinD); const a = (k / 8) * Math.PI - Math.PI / 2; sp.position.set(Math.sin(a) * 0.55, 1.15 + Math.cos(a) * 0.15, -1.1 - (k % 5) * 0.4); sp.rotation.set(-0.5, 0, -Math.sin(a) * 0.7); root.add(sp); u.spikes.push(sp); }
    for (let k = 0; k < 5; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.36, 6), skinD); sp.position.set(-0.4 + k * 0.2, 0.48, 0.1 - Math.abs(k - 2) * 0.1); sp.rotation.x = -0.25; root.add(sp); }
    // eight legs: a short thick thigh up to a knee that stands higher than its back, then a long thin shin to the floor
    const brG = new THREE.ConeGeometry(0.022, 0.26, 4);
    for (let k = 0; k < 8; k++) {
      const sd = k < 4 ? -1 : 1, i = k % 4, hip = new THREE.Group(); hip.position.set(sd * 0.6, 0, 0.6 - i * 0.48); root.add(hip);
      const spread = 0.9 - i * 0.55; hip.userData.base = sd > 0 ? -spread : Math.PI + spread; hip.rotation.y = hip.userData.base;
      const up = new THREE.Group(); hip.add(up); const ul = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 1.7, 7), bone); ul.rotation.z = Math.PI / 2; ul.position.x = 0.85; up.add(ul);
      for (let s = 0; s < 4; s++) { const br = new THREE.Mesh(brG, black); br.position.set(0.3 + s * 0.36, 0.08, (s % 2 ? 1 : -1) * 0.05); br.rotation.set((s % 2 ? 1 : -1) * 0.5, 0, -0.5); up.add(br); }
      const knee = new THREE.Group(); knee.position.x = 1.7; up.add(knee); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), boneD); kn.scale.set(1, 1.3, 1); knee.add(kn);
      const lo = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.028, 2.6, 7), shin); lo.position.y = -1.3; knee.add(lo);
      for (let s = 0; s < 4; s++) { const br = new THREE.Mesh(brG, black); br.position.set(0.05, -0.35 - s * 0.5, (s % 2 ? 1 : -1) * 0.03); br.rotation.z = -1.1; knee.add(br); }
      const tip = new THREE.Mesh(new THREE.ConeGeometry(i === 0 ? 0.08 : 0.04, i === 0 ? 0.55 : 0.3, 6), black); tip.position.y = i === 0 ? -2.82 : -2.7; tip.rotation.x = Math.PI; knee.add(tip);
      if (i === 0) for (let s = 0; s < 3; s++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.24, 5), black); sp.position.set(0.06, -0.9 - s * 0.55, 0); sp.rotation.z = -1.2; knee.add(sp); }
      u.legs.push({ hip, up, knee, sd, i, ph: (i % 2 ? Math.PI : 0) + (sd > 0 ? Math.PI : 0) });
    }
    /* (Julian's picture) long shaggy grey-black hair over the body, head and every leg: thin strands, instanced per part
       so they move with it */
    const hairG = new THREE.ConeGeometry(0.04, 0.4, 3); hairG.translate(0, 0.2, 0);
    const hairM = new THREE.MeshStandardMaterial({ color: 0x1e1e21, roughness: 1 }), hairM2 = new THREE.MeshStandardMaterial({ color: 0x38383d, roughness: 1 });
    const hr = EP.RNG((seed || 3) * 7 + 1), _m4 = new THREE.Matrix4(), _q4 = new THREE.Quaternion(), _p4 = new THREE.Vector3(), _d4 = new THREE.Vector3(), _s4 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
    const fur = (parent, n, at, len, mat) => { const im = new THREE.InstancedMesh(hairG, mat || hairM, n); im.frustumCulled = false;
      for (let k = 0; k < n; k++) { at(_p4, _d4); _d4.normalize(); _d4.x += hr.range(-0.7, 0.7); _d4.y += hr.range(-0.6, 0.2); _d4.z += hr.range(-0.9, 0.5); _d4.normalize(); _q4.setFromUnitVectors(UP, _d4); const l = len * hr.range(0.6, 1.4); _s4.set(1, l, 1); _m4.compose(_p4, _q4, _s4); im.setMatrixAt(k, _m4); }
      parent.add(im); return im; };
    const onSphere = (r) => (p, d) => { const u2 = hr.range(-1, 1), a = hr.range(0, Math.PI * 2), q = Math.sqrt(1 - u2 * u2); d.set(q * Math.cos(a), u2 * 0.8 + 0.2, q * Math.sin(a)); p.copy(d).normalize().multiplyScalar(r * 0.97); };
    fur(thorax, 520, onSphere(0.85), 0.9); fur(thorax, 160, onSphere(0.85), 0.8, hairM2); fur(abd, 900, onSphere(1.25), 1.0); fur(abd, 260, onSphere(1.25), 0.9, hairM2); fur(hm, 260, onSphere(0.5), 0.55); fur(hm, 60, onSphere(0.5), 0.5, hairM2);
    u.legs.forEach((L) => {
      fur(L.up, 150, (p, d) => { const x = hr.range(0.1, 1.65), a = hr.range(0, Math.PI * 2); d.set(0.35, Math.cos(a), Math.sin(a)); p.set(x, Math.cos(a) * 0.09, Math.sin(a) * 0.09); }, 0.6); fur(L.up, 40, (p, d) => { const x = hr.range(0.1, 1.65), a = hr.range(0, Math.PI * 2); d.set(0.35, Math.cos(a), Math.sin(a)); p.set(x, Math.cos(a) * 0.09, Math.sin(a) * 0.09); }, 0.55, hairM2);
      fur(L.knee, 200, (p, d) => { const y = hr.range(-2.5, -0.1), a = hr.range(0, Math.PI * 2), r = 0.075 + (0.028 - 0.075) * (-y / 2.6); d.set(Math.cos(a), -0.35, Math.sin(a)); p.set(Math.cos(a) * r, y, Math.sin(a) * r); }, 0.5); fur(L.knee, 50, (p, d) => { const y = hr.range(-2.5, -0.1), a = hr.range(0, Math.PI * 2), r = 0.075 + (0.028 - 0.075) * (-y / 2.6); d.set(Math.cos(a), -0.35, Math.sin(a)); p.set(Math.cos(a) * r, y, Math.sin(a) * r); }, 0.45, hairM2);
    });
    // spikes all round its body: a ring round the thorax, two rows down the sides of the abdomen
    const spikeM = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.4 }), spikeT = new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 0.5 });
    const spike = (parent, x, y, z, dx, dy, dz, l) => { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.06, l, 6), spikeM); sp.geometry.translate(0, l / 2, 0); _d4.set(dx, dy, dz).normalize(); sp.quaternion.setFromUnitVectors(UP, _d4); sp.position.set(x, y, z); parent.add(sp);
      const tp = new THREE.Mesh(new THREE.ConeGeometry(0.025, l * 0.25, 5), spikeT); tp.geometry.translate(0, l * 0.875, 0); sp.add(tp); u.spikes.push(sp); return sp; };
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; spike(root, Math.cos(a) * 0.9, 0.12, Math.sin(a) * 1.0, Math.cos(a), 0.35, Math.sin(a), 0.5 + (k % 3) * 0.12); }
    for (let k = 0; k < 10; k++) [-1, 1].forEach((sd) => { const t = k / 9, z = -0.6 - t * 2.3, y = 0.55 + Math.sin(t * Math.PI) * 0.6; spike(root, sd * (0.95 + Math.sin(t * Math.PI) * 0.25), y, z, sd, 0.5, -0.2, 0.42 + (k % 2) * 0.18); });
    /* four big tentacles out of the underside, long enough to reach the floor (or the wall when it runs on one): they
       slap down and push as it moves (animated in animSpider) */
    const tentM = new THREE.MeshStandardMaterial({ color: 0x1e1e20, roughness: 0.6, metalness: 0.05 }), suckM = new THREE.MeshStandardMaterial({ color: 0x4a3a3a, roughness: 0.5 });
    u.bigT = [[-1, -0.9, 0.1], [1, -0.9, 0.1], [-1, -2.3, 0.25], [1, -2.3, 0.25]].map(([sd, z, y], ti) => {
      const base = new THREE.Group(); base.position.set(sd * 0.75, y, z); base.rotation.set(0.2, 0, sd * 1.05); root.add(base);
      const segs = []; let par = base, r = 0.17;
      for (let k = 0; k < 10; k++) { const L = 0.44, sg = new THREE.Group(); sg.position.y = k ? -L : 0; par.add(sg); const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.86, L, 8), tentM); c.position.y = -L / 2; sg.add(c);
        if (k % 2) { const su = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 6, 4), suckM); su.position.set(0, -L / 2, r * 0.8); sg.add(su); }
        if (k % 3 === 1) spike(sg, sd * r * 0.9, -L / 2, 0, sd, 0.1, 0, 0.22);
        segs.push(sg); par = sg; r *= 0.86; }
      return { base, segs, sd, ph: ti * 1.6 };
    });
    const wr = EP.RNG(seed || 3);
    for (let k = 0; k < 14; k++) { const w = new THREE.Mesh(new THREE.SphereGeometry(0.12 + wr.range(0, 0.14), 8, 6), wound); const onAbd = k % 2 === 0; const a = wr.range(0, Math.PI * 2); if (onAbd) w.position.set(Math.cos(a) * 0.95, 0.55 + Math.sin(a) * 0.6, -1.7 + wr.range(-0.9, 0.9)); else w.position.set(Math.cos(a) * 0.75, Math.abs(Math.sin(a)) * 0.4, wr.range(-0.6, 0.6)); w.scale.set(1, 0.35, 1.6); w.lookAt(0, 0.45, -1.0); w.visible = false; root.add(w); u.wounds.push(w); }
    g.userData = u; g.scale.setScalar(1.0);
    return g;
  };
  /* on a wall: when it runs down a floor-2 hall at a chase it climbs the nearer wall and runs along it on its side; when it
     reaches you it drops back down to strike. Worked out here from where its model is, so the host never needs to know. */
  function spiderWall(g, u, dt, st) {
    const px = g.position.x, pz = g.position.z;
    if (u.lx != null && dt > 0) u.spd = EP.damp(u.spd || 0, Math.min(30, Math.hypot(px - u.lx, pz - u.lz) / dt), 4, dt);
    u.lx = px; u.lz = pz;
    const want = st === 0 && g.parent && EP.world && EP.world.rayWalls && RB.region(px, pz) === 'f2' && (u.spd || 0) > 3.6 && (u.spd || 0) < 9;
    u.rayT -= dt;
    if (want && u.rayT <= 0) {
      u.rayT = 0.1; const ry = g.rotation.y, lx = Math.cos(ry), lz = -Math.sin(ry);
      const dR = EP.world.rayWalls(px, pz, lx, lz, 8.5), dL = EP.world.rayWalls(px, pz, -lx, -lz, 8.5);
      if (u.side && (u.side > 0 ? dR : dL) < 8.5) u.wd = u.side > 0 ? dR : dL;
      else if (Math.min(dR, dL) < 7.5) { u.side = dR <= dL ? 1 : -1; u.wd = Math.min(dR, dL); }
      else if (u.wk < 0.05) u.side = 0;
    }
    const tgt = want && u.side ? 1 : 0;
    u.wk = EP.damp(u.wk, tgt, tgt ? 3.5 : 7, dt); if (u.wk < 0.002) u.wk = 0;
    const k = u.wk, s = u.side || 1;
    const sc = 1 - 0.15 * k, th = s * Math.PI / 2 * k, ox = s * Math.max(0, u.wd - 0.05) * k;
    u.wall.rotation.z = th; u.wall.position.set(ox, 1.45 * k, 0); u.wall.scale.setScalar(sc);
    // where its body is drawn, off the spot the host has it at: shots and blows aim there (monsters.rayHit / meleeHit)
    const bx = ox - Math.sin(th) * 0.95 * sc, ry2 = g.rotation.y; u.vx = bx * Math.cos(ry2); u.vz = -bx * Math.sin(ry2);
  }
  /* a jerky, stop-motion walk: the legs only take a new pose eleven times a second, the head snaps between crooked
     angles. Attacks: a bite, a smash with the front legs and the tentacles, a stab with a spiked front leg; it rears up
     to fire spikes. Dying: the legs curl under it, it drops, twitches and goes still. */
  RB.animSpider = function (g, dt, st, speedFrac, hpFrac) {
    const u = g.userData; u.phase += dt * (0.8 + speedFrac * 2.6); u.time = (u.time || 0) + dt;
    const p = u.phase, root = u.root;
    if (u.wall) spiderWall(g, u, dt, st);
    if (u.bigT) { // the big tentacles: slap down and drag back as it runs, stretch toward the wall when it is on one, sag when dead
      const run = st === 2 ? 0 : EP.clamp(speedFrac || 0, 0, 1), wk = u.wk || 0;
      u.bigT.forEach((T) => { const w = p * 2.2 + T.ph; T.base.rotation.z = T.sd * (st === 2 ? 1.45 : 1.05 + 0.25 * Math.sin(w) * (0.3 + run) - wk * 0.2); T.base.rotation.x = 0.2 + Math.cos(w) * 0.45 * run;
        T.segs.forEach((sg, k) => { if (!k) return; const ww = w - k * 0.55; sg.rotation.z = T.sd * (st === 2 ? 0.08 : (-0.07 + Math.sin(ww) * (0.06 + 0.05 * run))); sg.rotation.x = Math.cos(ww * 0.9) * 0.08 * (0.4 + run); }); });
    }
    const shown = Math.round((1 - EP.clamp(hpFrac == null ? 1 : hpFrac, 0, 1)) * u.wounds.length);
    u.wounds.forEach((w, k) => { w.visible = k < shown; });
    if (u.hpShade !== shown) { u.hpShade = shown; const t = shown / u.wounds.length; u.mats[0].color.setRGB(0.165 + t * 0.15, 0.145 - t * 0.06, 0.15 - t * 0.06); }
    if (st === 2) {
      u.dieT = (u.dieT || 0) + dt; const t = Math.min(1, u.dieT / 1.4);
      root.position.y = EP.lerp(0.95, 0.35, EP.smooth(t)); root.rotation.z = Math.sin(t * Math.PI) * 0.35 * (u.dieSide || 1); root.rotation.x = -0.15 * t;
      const tw = u.dieT < 4 ? Math.sin(u.dieT * 26) * 0.12 * (1 - u.dieT / 4) : 0;
      u.legs.forEach((L, k) => { L.up.rotation.z = EP.lerp(L.up.rotation.z, 1.35 + tw * (k % 2 ? 1 : -1), Math.min(1, dt * 4)); L.knee.rotation.z = EP.lerp(L.knee.rotation.z, -2.5, Math.min(1, dt * 4)); });
      u.tents.forEach((tn) => tn.chain.forEach((c, i) => { if (i) c.rotation.x = EP.lerp(c.rotation.x, 0.5, Math.min(1, dt * 2)); }));
      if (u.head) u.head.rotation.x = EP.lerp(u.head.rotation.x, 0.35, Math.min(1, dt * 3));
      return;
    }
    u.dieT = 0;
    const limp = hpFrac != null && hpFrac < 0.33, a = u.atk;
    if (a) { a.t += dt; if (a.t > 0.9) u.atk = null; }
    const at = a ? a.t : 0, sw = a ? Math.sin(Math.min(1, at / 0.9) * Math.PI) : 0;
    // the head: crooked, snapping to a new angle every second or so, and every frame a tiny shiver
    u.htT -= dt; if (u.htT <= 0) { u.htT = 0.35 + Math.random() * 1.6; u.htZ = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.55); u.htY = (Math.random() - 0.5) * 0.7; }
    const sh = Math.sin(u.time * 47) * 0.015;
    u.head.rotation.z = EP.damp(u.head.rotation.z, u.htZ, 28, dt) + sh; u.head.rotation.y = EP.damp(u.head.rotation.y, u.htY, 28, dt); u.head.rotation.x = 0.12 + (a && a.k === 'bite' ? -sw * 0.4 : 0);
    if (a && a.k === 'bite') { u.head.position.z = 1.0 + sw * 0.8; u.mand.forEach((m, i) => { m.rotation.y = (i ? -1 : 1) * (0.6 - Math.abs(Math.sin(at * 18)) * 0.6); }); }
    else { u.head.position.z = 1.0; u.mand.forEach((m, i) => { m.rotation.y = (i ? -1 : 1) * (0.12 + Math.max(0, Math.sin(u.time * 9 + i)) * 0.18); }); }
    u.abd.scale.y = 0.8 + Math.sin(u.time * 2.1) * 0.05;
    u.tents.forEach((tn) => tn.chain.forEach((c, i) => { if (!i) return; const smash = a && a.k === 'smash' ? Math.sin(Math.min(1, at / 0.9) * Math.PI * 2) * 0.8 : 0; c.rotation.x = 0.3 + Math.sin(u.time * 3.4 + tn.ph + i * 0.8) * 0.3 - smash; c.rotation.z = Math.sin(u.time * 2.3 + tn.ph + i) * 0.22; }));
    u.spikes.forEach((s, k) => { s.scale.y = 1 + (u.rear || 0) * 0.35 + Math.sin(u.time * 6 + k) * 0.03; });
    // the body and legs: a new pose only on the tick (stop motion), except mid-attack where it moves smoothly
    u.tick -= dt; if (u.tick > 0 && !a) return;
    u.tick = speedFrac > 0 ? 1 / 11 : 1 / 6;
    root.position.y = 0.95 + Math.abs(Math.sin(p * 3)) * 0.07 * speedFrac + (u.rear || 0) * 0.5;
    root.rotation.x = 0.06 - (u.rear || 0) * 0.45; root.rotation.z = Math.sin(p * 1.3) * 0.06;
    // standing still, one leg at a time lifts and taps the floor, as if it were tasting it
    if (!speedFrac && Math.random() < 0.12) u.tap = (Math.random() * 8) | 0;
    u.legs.forEach((L, k) => {
      const s = Math.sin(p * 3 + L.ph), lift = Math.max(0, s) * 0.42 * speedFrac;
      L.hip.rotation.y = L.hip.userData.base + Math.cos(p * 3 + L.ph) * 0.26 * speedFrac * L.sd;
      L.up.rotation.z = 1.0 + lift; L.knee.rotation.z = -0.59 - lift * 0.6;
      if (!speedFrac && u.tap === k) { const tp = Math.abs(Math.sin(u.time * 7)); L.up.rotation.z = 1.0 + tp * 0.25; L.knee.rotation.z = -0.59 - tp * 0.35; }
      if (limp && k === 6) { L.up.rotation.z = 1.3; L.knee.rotation.z = -1.7; }
    });
    if (a && (a.k === 'smash' || a.k === 'pierce' || a.k === 'lunge')) {
      const fr = a.k === 'pierce' ? [u.legs[0]] : [u.legs[0], u.legs[4]];
      fr.forEach((L) => { const up = at < 0.45 ? at / 0.45 : Math.max(0, 1 - (at - 0.45) / 0.2); L.up.rotation.z = 1.0 + up * 0.6; L.knee.rotation.z = -0.59 + up * (a.k === 'pierce' ? 1.4 : 0.6); L.hip.rotation.y = L.hip.userData.base - L.sd * up * 0.6; });
      if (a.k !== 'pierce') root.rotation.x = -sw * 0.3;
    }
  };
  // ---------------------------------------------------------------- host
  let A = null; RB.bind = (api) => { A = api; };
  const fresh = () => ({ rd: 0, s: 0, mb: 0, lb: 0, lv: [0, 0], d: 0, dh: [0, 0], ct: -1, bo: 0, s1: 0, s2: 0, st: 0, pk: 0, cr: 0, in1: 0, in2: 0, in3: 0, spk: [], sid: 1 });
  RB.ensure = (w) => { if (!w.rb) w.rb = fresh(); return w.rb; };
  RB.onBrief = (w) => { w.rb = fresh(); };
  const day3 = (w) => w.day === 3 && !w.endless;
  RB.blackout = (w) => !!(w && w.rb && w.day === 3 && w.rb.s >= STAGE.DARK && w.rb.s < STAGE.DONE);
  RB.active = (w) => !!(w && w.rb && w.day === 3 && w.rb.s === STAGE.ON);
  const playersIn = (r) => A.players().filter((p) => p.alive && RB.region(p.x, p.z) === r);
  RB.tick = (w, dt, H) => {
    if (!day3(w) || w.ph !== 'day') return;
    const rb = RB.ensure(w), f = w.flags;
    // the third citizen went for the glass; once it is dead, the dark and the lieutenant
    if (!f.rb0 && f.winX && w.sc === '' && w.vs === 'none' && !w.monsters.some((m) => m.id === f.winId && m.st !== 2 && !m.gone)) {
      f.rb0 = 1; rb.s = STAGE.DARK; w.lever = 0; w.radio = [0, 0]; w.lock = [0, 0]; A.fx('rbout', 0, 0);
      w.sc = 'rb1'; w.scT = 0; H.ltSpawn(w, 6.7, -2.2);
    }
    if (w.sc === 'rb1' && w.lt) {
      // he walks up to whichever guard is closest and tells them where to go
      const ps = A.players().filter((p) => p.alive && !p.ug); let tg = ps[0], td = 1e9; ps.forEach((p) => { const d = EP.dist2(p.x, p.z, w.lt.x, w.lt.z); if (d < td) { td = d; tg = p; } });
      if (tg && (w.scT > 0.5 || !w.lt.path.length)) { w.scT = 0; if (td > 2.6) H.ltGo(w, routeTo(w.lt.x, w.lt.z, tg.x, tg.z)); else { w.lt.path = []; } }
      if (tg && td <= 2.8) { w.sc = 'rb2'; w.scT = 0; w.lt.path = []; w.lt.ry = Math.atan2(tg.x - w.lt.x, tg.z - w.lt.z); A.fx('lt:rb1', w.lt.x, w.lt.z); }
      if (f.rbT == null) f.rbT = 0; f.rbT += dt; if (f.rbT > 70 && w.sc === 'rb1') { w.sc = 'rb2'; w.scT = 0; A.fx('lt:rb1', w.lt.x, w.lt.z); }
    }
    else if (w.sc === 'rb2') { if (w.scT > 11 && !f.rb2) { f.rb2 = 1; A.fx('lt:rb2', w.lt ? w.lt.x : 0, w.lt ? w.lt.z : 0); } if (w.scT > 22) { w.sc = 'rb3'; w.scT = 0; startMission(w, rb); if (w.lt) H.ltGo(w, [[6.7, -2.2]]); } }
    else if (w.sc === 'rb3') { if (H.ltArrived(w) || w.scT > 25) { w.lt = null; w.sc = ''; } }
    if (rb.s !== STAGE.ON) return;
    // the lever does not hold while the line is dead
    w.lever = 0;
    // who has been where: the floors fill up with the changed the first time somebody walks in
    if (!rb.in1 && playersIn('f1').length) { rb.in1 = 1; A.fx('rbin1', 0, F1.minZ + 10); }
    if (!rb.in2 && A.players().some((p) => p.alive && RB.region(p.x, p.z) === 'f2' && p.z > D2.z + 1)) { rb.in2 = 1; const m = EP.monsters.spawn(w, 'spider', PATROL[1][0], PATROL[1][1], { rbz: 1, nb: 1, rc: 0, mode: 'patrol', wpi: 1 }); if (m) { rb.s1 = m.id; m.ry = Math.PI; } A.fx('rbspider1', PATROL[1][0], PATROL[1][1]); }
    if (!rb.in3 && playersIn('bk').length) { rb.in3 = 1; SPAWN_BK.forEach(([x, z]) => EP.monsters.spawn(w, 'mutant', x, z, { home: [x, z], rbz: 1, nb: 1, rc: 0 })); }
    // the cells: four minutes after breaker 2, the changed tear the bars out
    if (rb.ct > 0) { rb.ct = Math.max(0, rb.ct - dt); if (rb.ct <= 0 && !rb.bo) breakout(w, rb); }
    // the spider in the cone room: it waits up the spire until a guard walks in under it
    if (!rb.s2 && (rb.lb & 15) === 15 && A.players().some((p) => p.alive && RB.region(p.x, p.z) === 'gr' && Math.hypot(p.x - GR.x, p.z - GR.z) < 42)) { rb.s2 = 1; rb.st = 0; A.fx('rbcine', GR.x, GR.z); }
    if (rb.s2 === 1) { rb.st += dt; if (rb.st > 7.4) { rb.s2 = 2; const m = EP.monsters.spawn(w, 'spider', LAND[0], LAND[1], { rbz: 1, nb: 1, rc: 0, boss: 1, mode: 'hunt', dmgBy: {} }); if (m) { rb.s1b = m.id; m.ry = Math.PI; } A.fx('rbland', LAND[0], LAND[1]); } }
    if (rb.s2 === 2 && !w.monsters.some((m) => m.id === rb.s1b && m.st !== 2)) { rb.s2 = 3; A.fx('rbbossdead', LAND[0], LAND[1]); }
    // spikes in flight
    if (rb.spk.length) {
      const ps = A.players().filter((p) => p.alive);
      rb.spk = rb.spk.filter((s) => {
        s.t += dt; const sp = SPK_SPEED * dt; s.x += Math.sin(s.a) * sp; s.z += Math.cos(s.a) * sp;
        if (s.t > 3.2 || Math.hypot(s.x - GR.x, s.z - GR.z) > GR.r - 0.4 || inBox(s.x, s.z, B(DOME.x - DOME.r * 0.75, DOME.x + DOME.r * 0.75, DOME.z - DOME.r * 0.75, DOME.z + DOME.r * 0.75))) return false;
        for (const p of ps) if (EP.dist2(p.x, p.z, s.x, s.z) < 0.6) { A.hit(p.peer, 1, 'spike'); return false; }
        return true;
      });
    }
    // all five: the line is live again
    if ((rb.lb & 31) === 31) { rb.s = STAGE.DONE; w.lever = 1; w.fuel = w.fuel.map((f2) => Math.max(f2, 70)); w.radio = [1, 1]; w.lock = [1, 1]; if (w.duty) { w.duty.all = 1; } A.fx('rbdone', 0, 0); }
  };
  // the lieutenant's way to a guard: out of the bunker mound round the buildings if they are far
  function routeTo(x0, z0, x1, z1) { return [[x1, z1]]; }
  function startMission(w, rb) {
    rb.s = STAGE.ON; A.fx('rbgo', 0, 0);
    // the mission replaces the daily checks: nothing is fined today
    if (w.duty) { w.duty.d = 0x7fffffff; w.duty.all = 1; }
    SPAWN_F1.forEach(([x, z]) => EP.monsters.spawn(w, 'mutant', x, z, { home: [x, z], rbz: 1, nb: 1, rc: 0 }));
  }
  function breakout(w, rb) {
    rb.bo = 1; A.fx('rbbreak', (CR.minX + CR.maxX) / 2, (CR.minZ + CR.maxZ) / 2);
    let n = 0; const cap = 70;
    CELLS.forEach((c) => { for (let k = 0; k < 5; k++) { if (w.monsters.length >= cap) return; const m = EP.monsters.spawn(w, k === 4 && n % 3 === 0 ? 'crawler' : 'mutant', c.x0 + 1 + (k % 3) * 1.1, c.z0 + 1 + Math.floor(k / 3) * 2.2, { rbz: 1, nb: 1, rc: 0 }); if (m) n++; } });
  }
  RB.holdDay = (w) => !!(day3(w) && w.rb && w.rb.s >= STAGE.DARK && w.rb.s < STAGE.DONE) || (day3(w) && w.sc && /^rb/.test(w.sc));
  RB.buzzBlocked = (w) => (!day3(w) ? '' : w.sc && /^rb[12]$/.test(w.sc) ? 'scene' : w.rb && w.rb.s >= STAGE.DARK && w.rb.s < STAGE.DONE ? 'rbpower' : '');
  RB.action = (w, peer, a) => {
    const rb = RB.ensure(w), sub = a[2];
    if (sub === 'rdoor') { const i = a[3] | 0, d = RDOORS[i]; if (!d) return; rb.rd = (rb.rd || 0) ^ (1 << i); const o = offAt(d.x, d.z); A.fx('rbrdoor:' + i, d.x + o[0], d.z + o[1]); return; }
    if (rb.s !== STAGE.ON) return;
    if (sub === 'mini') { const i = a[3] | 0; if (i < 0 || i >= NMINI || (rb.mb & (1 << i))) return; rb.mb |= 1 << i; A.fx('rbmini:' + i, MINI[i].x, MINI[i].z); return; }
    if (sub === 'lever') { const i = a[3] | 0, k = a[4] | 0; if (!LARGE[i] || !LARGE[i].levers || k < 0 || k > 3) return; const li = i === 1 ? 0 : 1; if (rb.lv[li] & (1 << k)) return; if ((rb.mb & SEC_MASK[i]) !== SEC_MASK[i]) { A.fx('rbneedmini:' + i, LARGE[i].x, LARGE[i].z); return; } rb.lv[li] |= 1 << k; A.fx('rblever', LARGE[i].x, LARGE[i].z); return; }
    if (sub === 'large') {
      const i = a[3] | 0; if (!LARGE[i] || (rb.lb & (1 << i))) return;
      if ((rb.mb & SEC_MASK[i]) !== SEC_MASK[i]) { A.fx('rbneedmini:' + i, LARGE[i].x, LARGE[i].z); return; }
      if (LARGE[i].levers && rb.lv[i === 1 ? 0 : 1] !== 15) { A.fx('rbneedlev:' + i, LARGE[i].x, LARGE[i].z); return; }
      if (i === 4 && rb.s2 !== 3) { A.fx('rbnotyet', LARGE[i].x, LARGE[i].z); return; }
      rb.lb |= 1 << i; A.fx('rblarge:' + i, LARGE[i].x, LARGE[i].z);
      if (i === 1) { rb.ct = 240; A.fx('rbcells', (CR.minX + CR.maxX) / 2, (CR.minZ + CR.maxZ) / 2); }
      return;
    }
    if (sub === 'd1') { if (!(rb.d & 2)) { rb.d |= 2; A.fx('rbd1', 0, D1.z); } return; }
    if (sub === 'shoot') {
      // door 2 and the grey door: five pistol rounds, or a single shotgun blast, or ten blows of a hammer or baton
      const which = a[3] === 'br' ? 1 : 0, bit = which ? 8 : 4; if (rb.d & bit) return;
      const add = a[4] === 'shotgun' || a[4] === 'rifle' ? 5 : a[4] === 'pistol' ? 1 : 0.5; rb.dh[which] = Math.min(5, rb.dh[which] + add);
      if (rb.dh[which] >= 5) { rb.d |= bit; A.fx(which ? 'rbbrdoor' : 'rbd2', which ? DBR.x : 0, which ? (DBR.z0 + DBR.z1) / 2 : D2.z); } else A.fx('rbding', which ? DBR.x : 0, which ? (DBR.z0 + DBR.z1) / 2 : D2.z);
      return;
    }
    if (sub === 'trap') { if (String(a[3]) === RB.code(w.seed) && !(rb.d & 16)) { rb.d |= 16; A.fx('rbtrap', TRAP[0], TRAP[1]); } else if (!(rb.d & 16)) A.fx('rbwrong', TRAP[0], TRAP[1]); return; }
    if (sub === 'pick') { const i = a[3] | 0; if (!PICK[i] || (rb.pk & (1 << i))) return; rb.pk |= 1 << i; if (PICK[i].k === 'coins') { w.money += PICK[i].n; A.fx('rbcoins:' + PICK[i].n, PICK[i].x, PICK[i].z); } return; }
    if (sub === 'note') { rb.cr = 1; return; }
  };
  // ---- the spider: on floor 2 it hunts the halls and, at the first bullet, sprints off through the walls; in the cone room it is the boss
  const SPK_SPEED = 9.0;
  RB.spiderHurt = (w, m, peer, amt) => {
    if (m.boss) { m.dmgBy = m.dmgBy || {}; m.dmgBy[peer] = (m.dmgBy[peer] || 0) + amt; const T = EP.monsters.TYPES.spider; const lost = 1 - m.hp / T.hp; const stage = lost >= 0.7 ? 2 : lost >= 0.35 ? 1 : 0; if (stage > (m.vol || 0) && m.hp > 0) { m.vol = stage; m.spkT = 35; m.burst = 0; m.bcd = 1.2; m.mode = 'spikes'; A.fx('rbvolley', m.x, m.z); } return; }
    m.acc = (m.acc || 0) + amt; if (m.acc >= 30 && m.mode !== 'flee') { m.acc = 0; m.mode = 'flee'; m.fleeT = 14; const far = PATROL.slice().sort((a, b) => EP.dist2(b[0], b[1], m.x, m.z) - EP.dist2(a[0], a[1], m.x, m.z))[0]; m.flee2 = far; A.fx('rbflee', m.x, m.z); }
  };
  function spStep(m, tx, tz, sp, dt, W, filter, ghost) {
    const dx = tx - m.x, dz = tz - m.z, d = Math.hypot(dx, dz); if (d < 0.05) { m.moving = 0; return d; }
    let nx = m.x + dx / d * Math.min(d, sp * dt), nz = m.z + dz / d * Math.min(d, sp * dt);
    if (!ghost) [nx, nz] = W.collide(nx, nz, 1.2, filter);
    const moved = Math.hypot(nx - m.x, nz - m.z); m.stuck = moved < sp * dt * 0.2 ? (m.stuck || 0) + dt : 0;
    m.x = nx; m.z = nz; m.ry = EP.angLerp(m.ry, Math.atan2(dx, dz), Math.min(1, dt * 7)); m.moving = 1; return d;
  }
  const canSee = (W, m, p, maxD) => { const d = EP.dist2(m.x, m.z, p.x, p.z); if (d > maxD) return false; return W.rayWalls(m.x, m.z, (p.x - m.x) / (d || 1), (p.z - m.z) / (d || 1), d) >= d - 0.5; };
  RB.spiderTick = (m, w, dt, alive, W, out, filter) => {
    const reg = RB.region(m.x, m.z), here = alive.filter((p) => RB.region(p.x, p.z) === reg);
    m.cd = Math.max(0, (m.cd || 0) - dt);
    if (m.boss) { bossTick(m, w, dt, here, W, out, filter); return; }
    // ---- floor 2
    if (m.mode === 'flee') { m.fleeT -= dt; const d = spStep(m, m.flee2[0], m.flee2[1], 13.5, dt, W, filter, 1); m.st = 0; /* straight through the walls, back into the dark */ if (m.fleeT <= 0 || d < 1.5) { m.mode = 'patrol'; m.wpi = PATROL.indexOf(m.flee2); if (m.wpi < 0) m.wpi = 0; } return; }
    let tgt = null, td = 1e9; for (const p of here) { const d = EP.dist2(p.x, p.z, m.x, m.z); if (d < td && (m.mode === 'chase' ? d < 40 : canSee(W, m, p, 26))) { td = d; tgt = p; } }
    if (tgt && m.mode !== 'chase') { m.mode = 'chase'; out.fx.push(['rbshriek', m.x, m.z]); }
    if (!tgt) { if (m.mode === 'chase') m.mode = 'patrol'; const wp = PATROL[m.wpi || 0]; const d = spStep(m, wp[0], wp[1], 2.6, dt, W, filter); m.st = 0; if (d < 2 || m.stuck > 2) { m.wpi = ((m.wpi || 0) + 1) % PATROL.length; m.stuck = 0; } return; }
    const reach = 2.7;
    if (td < reach) {
      m.moving = 0; m.st = 1; m.ry = EP.angLerp(m.ry, Math.atan2(tgt.x - m.x, tgt.z - m.z), Math.min(1, dt * 8));
      if (m.cd <= 0) { m.cd = 1.9; const k = (m.atkN = (m.atkN || 0) + 1) % 2 ? 'bite' : 'smash'; out.hits.push([tgt.peer, 20, k === 'bite' ? 'spbite' : 'spsmash']); out.fx.push(['spa:' + m.id + ':' + k, m.x, m.z]); }
      return;
    }
    m.st = 0; spStep(m, tgt.x, tgt.z, 5.0, dt, W, filter);
  };
  function bossTick(m, w, dt, here, W, out, filter) {
    const rb = w.rb;
    // stay in the round room, away from the dome
    const clampRoom = () => { const dx = m.x - GR.x, dz = m.z - GR.z, d = Math.hypot(dx, dz); if (d > GR.r - 3) { m.x = GR.x + dx / d * (GR.r - 3); m.z = GR.z + dz / d * (GR.r - 3); } };
    if (!here.length) { m.moving = 0; m.st = 0; return; }
    // who it goes for: whoever has hurt it most lately, if they have hurt it enough; otherwise the closest
    m.dmgBy = m.dmgBy || {}; for (const k in m.dmgBy) m.dmgBy[k] = Math.max(0, m.dmgBy[k] - dt * 6);
    let tgt = here[0], td = 1e9; here.forEach((p) => { const d = EP.dist2(p.x, p.z, m.x, m.z); if (d < td) { td = d; tgt = p; } });
    let best = null, bv = 60; here.forEach((p) => { const v = m.dmgBy[p.peer] || 0; if (v > bv) { bv = v; best = p; } }); if (best) { tgt = best; td = EP.dist2(best.x, best.z, m.x, m.z); }
    m.rear = 0;
    if (m.mode === 'spikes') {
      // thirty-five seconds of volleys with pauses in between: it stands its ground and fires at one guard, then the other
      m.spkT -= dt; m.moving = 0; m.st = 0;
      if (m.spkT <= 0) { m.mode = 'hunt'; out.fx.push(['rbvolleyend', m.x, m.z]); return; }
      m.bcd -= dt;
      if (m.burst > 0) {
        m.burst -= dt; m.rear = 1;
        const p = here[(m.bt || 0) % here.length] || tgt; m.ry = EP.angLerp(m.ry, Math.atan2(p.x - m.x, p.z - m.z), Math.min(1, dt * 10));
        m.fireT = (m.fireT || 0) - dt;
        while (m.fireT <= 0) { m.fireT += 0.085; if (rb.spk.length < 16) { const lead = 0.25, ax = Math.atan2(p.x - m.x, p.z - m.z) + (Math.random() - 0.5) * 0.16; rb.spk.push({ id: rb.sid = (rb.sid % 999) + 1, x: m.x + Math.sin(ax) * 2.2, z: m.z + Math.cos(ax) * 2.2, a: ax, t: 0 }); void lead; } }
        if (m.burst <= 0) { m.bcd = 1.5 + Math.random() * 0.8; m.bt = (m.bt || 0) + 1; }
      } else if (m.bcd <= 0) { m.burst = 2.2; m.fireT = 0; out.fx.push(['rbspkfire', m.x, m.z]); }
      return;
    }
    if (m.lunge) {
      m.lunge.t -= dt; m.st = 1;
      let nx = m.x + m.lunge.dx * 12 * dt, nz = m.z + m.lunge.dz * 12 * dt; [nx, nz] = W.collide(nx, nz, 1.2, filter); m.x = nx; m.z = nz; clampRoom(); m.moving = 1;
      for (const q of here) if (!m.lunge.hit[q.peer] && EP.dist2(q.x, q.z, m.x, m.z) < 2.6) { m.lunge.hit[q.peer] = 1; out.hits.push([q.peer, 5, 'splunge']); }
      if (m.lunge.t <= 0) { m.lunge = null; m.lcd = 3.5 + Math.random() * 2; }
      return;
    }
    m.lcd = Math.max(0, (m.lcd == null ? 2 : m.lcd) - dt);
    if (m.lcd <= 0 && td > 4 && td < 11) { m.lunge = { t: 0.55, dx: (tgt.x - m.x) / td, dz: (tgt.z - m.z) / td, hit: {} }; m.ry = Math.atan2(tgt.x - m.x, tgt.z - m.z); out.fx.push(['spa:' + m.id + ':lunge', m.x, m.z]); return; }
    if (td < 2.8) {
      m.moving = 0; m.st = 1; m.ry = EP.angLerp(m.ry, Math.atan2(tgt.x - m.x, tgt.z - m.z), Math.min(1, dt * 8));
      if (m.cd <= 0) { m.cd = 1.45; const k = (m.atkN = (m.atkN || 0) + 1) % 2 ? 'bite' : 'pierce'; out.hits.push([tgt.peer, 20, k === 'bite' ? 'spbite' : 'sppierce']); out.fx.push(['spa:' + m.id + ':' + k, m.x, m.z]); }
      return;
    }
    m.st = 0; spStep(m, tgt.x, tgt.z, 4.6, dt, W, filter); clampRoom();
  }
  RB.pack = (w) => { const rb = RB.ensure(w); if (!rb.s) return 0; return [rb.s, rb.mb, rb.lb, rb.lv[0], rb.lv[1], rb.d, Math.round(rb.dh[0] * 2), Math.round(rb.dh[1] * 2), Math.ceil(rb.ct), rb.bo, rb.s2, Math.round(rb.st * 10), rb.pk, rb.cr, rb.spk.map((s) => [s.id, Math.round(s.x * 10), Math.round(s.z * 10), Math.round(s.a * 100)]), rb.rd || 0]; };
  RB.unpack = (k) => (Array.isArray(k) ? { s: k[0], mb: k[1], lb: k[2], lv: [k[3], k[4]], d: k[5], dh: [k[6] / 2, k[7] / 2], ct: k[8], bo: k[9], s2: k[10], st: k[11] / 10, pk: k[12], cr: k[13], spk: (k[14] || []).map((s) => ({ id: s[0], x: s[1] / 10, z: s[2] / 10, a: s[3] / 100 })), rd: k[15] || 0 } : fresh());

  // ---------------------------------------------------------------- client
  let C = null; RB.bindClient = (c) => { C = c; };
  const S = () => (C ? C.S() : null);
  const rbS = () => { const s = S(); return s && s.rb ? s.rb : null; };
  function act(...a) { if (C) C.act('rb', ...a); }
  RB.miniOn = (i) => { const r = rbS(); return !!(r && (r.mb & (1 << i))); };
  RB.largeOn = (i) => { const r = rbS(); return !!(r && (r.lb & (1 << i))); };
  RB.leverOn = (i, k) => { const r = rbS(); return !!(r && (r.lv[i === 1 ? 0 : 1] & (1 << k))); };
  RB.doorOpen = (n) => { const r = rbS(); return !!(r && (r.d & (1 << n))); };
  RB.trapOpen = () => RB.doorOpen(4);
  RB.rdOpen = (i) => { const r = rbS(); return !!(r && ((r.rd || 0) & (1 << i))); };
  RB.picked = (i) => { const r = rbS(); return !!(r && (r.pk & (1 << i))); };
  const secCount = (r, i) => { let n = 0; MINI.forEach((m, k) => { if (m.sec === i && (r.mb & (1 << k))) n++; }); return n; };
  const secTotal = (i) => MINI.filter((m) => m.sec === i).length;
  RB.largeLabel = (i, btn) => {
    const r = rbS(); if (!r || r.s !== STAGE.ON) return LARGE[i].name;
    if (r.lb & (1 << i)) return LARGE[i].name + ': on';
    if ((r.mb & SEC_MASK[i]) !== SEC_MASK[i]) return LARGE[i].name + ' · dead: mini breakers ' + secCount(r, i) + '/' + secTotal(i);
    if (LARGE[i].levers && r.lv[i === 1 ? 0 : 1] !== 15) return LARGE[i].name + ' · push up all four levers first';
    if (i === 4 && r.s2 !== 3) return LARGE[i].name + ' · not while it lives';
    return btn ? 'Press the button: ' + LARGE[i].name : 'Throw ' + LARGE[i].name;
  };
  function takePick(p, i) {
    if (RB.picked(i)) return; const P = EP.player; EP.player.reach('grab');
    if (p.k === 'ammo') { P.inv.ammo.pistol += p.n; EP.fx.toast('+' + p.n + ' pistol rounds', 'good', 1800); }
    else if (p.k === 'shells') { P.inv.ammo.shells += p.n; EP.fx.toast('+' + p.n + ' shotgun shells', 'good', 1800); }
    else if (p.k === 'shotgun') {
      if (P.inv.guns && P.inv.guns.shotgun) { P.inv.ammo.shells += 6; EP.fx.toast('You already carry a shotgun: you take its six shells instead', 'good', 2400); }
      else { if (!P.give('shotgun', 1)) { EP.fx.toast('Your three slots are full. Drop something first.', 'warn', 1800); return; } P.inv.ammo.shells += 4; EP.fx.toast('A shotgun, loaded, and four spare shells', 'good', 2400); }
    }
    else if (p.k === 'battery') { if (!P.give('battery', 1)) { EP.fx.toast('Your hands are full.', 'warn', 1500); return; } EP.fx.toast('A flashlight battery', 'good', 1800); }
    EP.audio.click(700, 0.06); if (P.renderHotbar) P.renderHotbar(); act('pick', i);
  }
  // ---- moving between the levels: a short fade, like the bunker hatch at the post
  function travel(where) {
    const P = EP.player, s = S(); if (!s) return;
    if (P.held || (EP.game.carrying && EP.game.carrying())) { EP.fx.toast('Put down what you are carrying first.', 'warn', 1800); return; }
    const to = ARR[where]; if (!to) return;
    const f = EP.$('fade'); f.textContent = ''; f.classList.add('on');
    EP.audio.door && EP.audio.door(P.x, P.z, true);
    setTimeout(() => { P.x = to[0]; P.z = to[1]; P.y = 0; P.yaw = to[2] + Math.PI; P.pitch = 0; P.vx = P.vz = 0; }, 420);
    setTimeout(() => f.classList.remove('on'), 1000);
  }
  // ---- the lock on the reinforced door: stop the needle in the green, five times
  let ui = null;
  RB.uiOpen = () => !!(ui && ui.style.display !== 'none');
  function openUI() { if (!ui) { ui = document.createElement('div'); ui.id = 'rbui'; ui.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);z-index:60;font:15px/1.4 system-ui,sans-serif;color:#eee'; document.body.appendChild(ui); } ui.style.display = 'flex'; if (document.exitPointerLock) document.exitPointerLock(); if (EP.player.clearKeys) EP.player.clearKeys(); }
  function closeUI() { if (ui) { ui.style.display = 'none'; ui.innerHTML = ''; } if (raf) cancelAnimationFrame(raf); raf = 0; }
  let raf = 0;
  const box = (title, body, foot) => '<div style="background:#1d201c;border:1px solid #555;border-radius:8px;padding:18px 22px;min-width:380px;max-width:480px;box-shadow:0 10px 40px #000"><div style="font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#d9c48a;margin-bottom:4px">Radio base Luch</div><div style="font-size:18px;font-weight:700;margin-bottom:10px">' + title + '</div>' + body + '<div style="margin-top:14px;text-align:right">' + (foot || '') + '<button id="rbx" style="background:#333;color:#ddd;border:1px solid #666;border-radius:4px;padding:5px 12px;cursor:pointer">Leave it (Esc)</button></div></div>';
  function openLock() {
    openUI(); let pins = 0, pos = 0, dir = 1, zone = 0.5, wdt = 0.36; const NP = 3;
    const draw = () => { ui.innerHTML = box('Work the lock', '<div>Three pins hold the bolt. Stop the needle in the wide green band to set each one (click or Space). Miss, and just try again.</div><div style="display:flex;gap:8px;justify-content:center;margin:12px 0">' + [0, 1, 2].map((k) => '<div style="width:22px;height:40px;border-radius:4px;background:' + (k < pins ? '#3f8a3a' : '#3a3d39') + ';border:1px solid #777"></div>').join('') + '</div><div id="rbbar" style="position:relative;height:26px;background:#2a2d29;border:1px solid #777;border-radius:4px;overflow:hidden"><div id="rbz" style="position:absolute;top:0;bottom:0;background:#3f8a3a"></div><div id="rbn" style="position:absolute;top:-2px;bottom:-2px;width:4px;background:#e8d27a"></div></div><div style="margin-top:10px;text-align:center"><button id="rbgo" style="background:#4a5a3a;color:#eee;border:1px solid #8a9a6a;border-radius:4px;padding:6px 18px;cursor:pointer">Set the pin</button></div>'); ui.querySelector('#rbx').onclick = closeUI; ui.querySelector('#rbgo').onclick = tryPin; place(); };
    const place = () => { const z = ui.querySelector('#rbz'), n = ui.querySelector('#rbn'); if (!z || !n) return; z.style.left = ((zone - wdt / 2) * 100) + '%'; z.style.width = (wdt * 100) + '%'; n.style.left = 'calc(' + (pos * 100) + '% - 2px)'; };
    const tryPin = () => { if (Math.abs(pos - zone) <= wdt / 2) { pins++; EP.audio.click(880, 0.06); EP.audio.clunk && EP.audio.clunk(); if (pins >= NP) { closeUI(); act('d1'); return; } wdt = Math.max(0.3, wdt - 0.02); zone = 0.25 + Math.random() * 0.5; } else { EP.audio.click(150, 0.1); } draw(); };
    RB._tryPin = tryPin;
    let last = performance.now(); const step = (t) => { const dtt = Math.min(0.05, (t - last) / 1000); last = t; pos += dir * dtt * 0.42; if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; } place(); raf = requestAnimationFrame(step); };
    draw(); raf = requestAnimationFrame(step);
  }
  // ---- the keypad by the trapdoor
  function openKeypad() {
    openUI(); let code = '';
    const draw = (msg) => { ui.innerHTML = box('Trapdoor keypad', '<div style="font:700 28px/1 monospace;letter-spacing:.3em;text-align:center;background:#0e100e;color:#8adf8a;padding:10px;border:1px solid #555;border-radius:4px">' + (code.padEnd(5, '·')) + '</div><div style="color:#d9a;min-height:20px;margin-top:6px;text-align:center">' + (msg || '') + '</div><div style="display:grid;grid-template-columns:repeat(3,64px);gap:8px;justify-content:center;margin-top:8px">' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].map((k) => '<button data-k="' + k + '" style="height:44px;background:#2e322d;color:#eee;border:1px solid #777;border-radius:4px;font:700 18px system-ui;cursor:pointer">' + k + '</button>').join('') + '</div>');
      ui.querySelector('#rbx').onclick = closeUI; ui.querySelectorAll('button[data-k]').forEach((b) => { b.onclick = () => press(b.dataset.k); }); };
    const press = (k) => { EP.audio.click(k === 'OK' ? 900 : 620, 0.04); if (k === 'C') code = ''; else if (k === 'OK') { if (code.length === 5) { act('trap', code); const s = S(); if (s && code === RB.code(s.seed)) { closeUI(); return; } code = ''; draw('Wrong code.'); return; } } else if (code.length < 5) code += k; draw(); };
    RB._press = press; draw();
  }
  window.addEventListener('keydown', (e) => {
    if (!RB.uiOpen()) return;
    if (e.code === 'Escape') { closeUI(); e.preventDefault(); return; }
    if (e.code === 'Space' && RB._tryPin && ui.querySelector('#rbgo')) { RB._tryPin(); e.preventDefault(); return; }
    if (/^Digit\d$/.test(e.code) && RB._press && ui.querySelector('button[data-k]')) RB._press(e.code.slice(5));
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && RB._press && ui.querySelector('button[data-k]')) RB._press('OK');
    if (e.code === 'Backspace' && RB._press && ui.querySelector('button[data-k]')) RB._press('C');
  });
  // ---- shooting the doors
  RB.rayDoor = (o, d, maxD) => {
    const r = rbS(); if (!r || r.s !== STAGE.ON) return null; let best = null;
    const test = (id, bit, x0, x1, z0, z1) => { if (r.d & bit) return; const t = rayBox(o.x, o.z, d.x, d.z, x0, x1, z0, z1); if (t != null && t < maxD) { const y = o.y + d.y * t; if (y > 0 && y < 2.8 && (!best || t < best.dist)) best = { id, dist: t }; } };
    test('d2', 4, D2.x0, D2.x1, D2.z - 0.25, D2.z + 0.25); test('br', 8, DBR.x - 0.25, DBR.x + 0.25, DBR.z0, DBR.z1);
    return best;
  };
  function rayBox(ox, oz, dx, dz, x0, x1, z0, z1) { let t0 = 0, t1 = 1e9; for (const [o, d, a, b] of [[ox, dx, x0, x1], [oz, dz, z0, z1]]) { if (Math.abs(d) < 1e-9) { if (o < a || o > b) return null; } else { let ta = (a - o) / d, tb = (b - o) / d; if (ta > tb) [ta, tb] = [tb, ta]; t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) return null; } } return t0; }
  RB.shootDoor = (id, gun) => act('shoot', id, gun);
  RB.meleeDoor = (x, z, dx, dz, reach) => { const r = rbS(); if (!r || r.s !== STAGE.ON) return null; const o = { x, z, y: 1.3 }, hit = RB.rayDoor(o, { x: dx, z: dz, y: 0 }, reach); if (hit) { act('shoot', hit.id, 'melee'); return hit; } return null; };
  // knocked back by a smash or a lunge
  RB.knock = (P) => { let best = null, bd = 1e9; for (const [, v] of EP.monsters.viewsList()) { if (v.type !== 'spider' || v.st === 2) continue; const d = EP.dist2(v.x, v.z, P.x, P.z); if (d < bd) { bd = d; best = v; } } if (!best || bd > 8) return; const dx = P.x - best.x, dz = P.z - best.z, d = Math.hypot(dx, dz) || 1; P.kbx = dx / d * 9; P.kbz = dz / d * 9; P.kbT = 0.35; P.shake = Math.max(P.shake || 0, 0.4); };
  RB.update = (S0, dt) => {
    if (!R) return;
    const cam = W.camera.position, reg = RB.region(cam.x, cam.z);
    R.groups.f1.visible = reg === 'f1' || (inBox(cam.x, cam.z, B(-20, 20, ENTRY.z - 20, ENTRY.z + 2)) && rbS() && rbS().s >= STAGE.ON);
    R.groups.f2.visible = reg === 'f2'; R.groups.bk.visible = reg === 'bk' || reg === 'gr'; R.groups.gr.visible = reg === 'gr' || (reg === 'bk' && cam.z > BKH.minZ + 68);
    const r = S0 && S0.rb && S0.day === 3 ? S0.rb : fresh();
    // entrance: open while the mission is on and somebody stands near it
    { const e = R.doors.entry, P = EP.player, near = r.s === STAGE.ON && (EP.dist2(P.x, P.z, 0, ENTRY.z) < 7 || nearAny(S0, 0, ENTRY.z, 7)); e.a = EP.damp(e.a, near ? 1 : 0, 2.4, dt); e.leaves.forEach((l) => { l.m.position.x = l.sd * (1.3 + e.a * 2.4); }); e.col.on = e.a < 0.6; e.lamp.material.emissive.setHex(r.s === STAGE.ON ? 0x3aff3a : 0xff2a1a); }
    if (!R.groups.f1.visible && !R.groups.f2.visible && !R.groups.bk.visible && !R.groups.gr.visible) return;
    R.mini.forEach((m, i) => { const on = !!(r.mb & (1 << i)); m.piv.rotation.x = EP.damp(m.piv.rotation.x, on ? 0.6 : 2.2, 12, dt); if (m.on !== on) { m.on = on; m.lampM.emissive.setHex(on ? 0x3aff3a : 0xff2a1a); } });
    R.large.forEach((L, i) => { const on = !!(r.lb & (1 << i)); L.lampM.emissive.setHex(on ? 0x3aff3a : 0xff2a1a); if (L.arm) L.arm.rotation.x = EP.damp(L.arm.rotation.x, on ? 0.5 : 2.4, 6, dt); L.levers.forEach((lv, k) => { const up = !!(r.lv[i === 1 ? 0 : 1] & (1 << k)); lv.rotation.x = EP.damp(lv.rotation.x, up ? 0.4 : 2.1, 10, dt); }); if (L.btn) { L.btn.position.z = 0.33 - (on ? 0.03 : 0); L.btn.material.emissiveIntensity = on ? 0.4 : r.lv[i === 1 ? 0 : 1] === 15 ? 0.8 + Math.sin(performance.now() / 160) * 0.6 : 0.2; } });
    if (R.rdoors) R.rdoors.forEach((d, i) => { const o = !!((r.rd || 0) & (1 << i)); d.a = EP.damp(d.a, o ? 1 : 0, 5, dt); d.leaf.position.x = d.a * 2.45; d.col.on = d.a < 0.5; });
    R.picks.forEach((g, i) => { const t = !!(r.pk & (1 << i)); g.children.forEach((c, k) => { if (k === 1) c.visible = !t; }); g.children[0].material.color.setHex(t ? 0x222220 : (PICK[i].k === 'coins' ? 0x3a3a30 : 0x3a4a2a)); });
    // doors
    { const d1 = R.doors.d1, o1 = !!(r.d & 2); d1.a = EP.damp(d1.a, o1 ? 1 : 0, 1.6, dt); d1.leaf.position.y = d1.a * 2.7; d1.col.on = d1.a < 0.7; d1.kl.material.emissive.setHex(o1 ? 0x3aff3a : 0xff2a1a); d1.wheel.rotation.z += o1 && d1.a < 0.95 ? dt * 6 : 0; }
    [['d2', 4, 0], ['br', 8, 1]].forEach(([k, bit, wi]) => { const dd = R.doors[k], o = !!(r.d & bit); if (o) { dd.a = Math.min(1, dd.a + dt * 1.6); const t = dd.a; dd.leaf.rotation.x = -EP.smooth(t) * (Math.PI / 2 - 0.02); dd.leaf.position.z = -t * 1.6; dd.leaf.position.y = Math.sin(t * Math.PI) * 0.5; } else { dd.leaf.rotation.x = 0; dd.leaf.position.set(0, 0, 0); dd.a = 0; const hits = r.dh[wi] || 0; dd.leaf.rotation.z = Math.sin(performance.now() / 40) * 0.003 * hits; } dd.col.on = !o; });
    { const cg = R.doors.cg, P = EP.player, near = EP.dist2(P.x, P.z, CGATE.x, (CGATE.z0 + CGATE.z1) / 2) < 6 || nearAny(S0, CGATE.x, (CGATE.z0 + CGATE.z1) / 2, 6) || (r.bo && 1); cg.a = EP.damp(cg.a, near ? 1 : 0, 2.0, dt); cg.g.position.z = cg.z0 - cg.a * 7.6; cg.col.on = cg.a < 0.6; }
    { const tr = R.doors.trap, o = !!(r.d & 16); tr.a = EP.damp(tr.a, o ? 1 : 0, 2.2, dt); tr.piv.rotation.z = tr.a * 1.9; tr.kl.material.emissive.setHex(o ? 0x3aff3a : 0xff2a1a); }
    // the cells: they shake harder as the four minutes run down; then the bars come out and the figures are gone
    if (R.groups.f2.visible && R.caged) {
      const t = performance.now() / 1000, rage = r.ct > 0 ? 1 - r.ct / 240 : 0, gone = !!r.bo; const im = R.caged.im, ey = R.caged.eyes;
      R.caged.list.forEach((c, k) => { const sh = rage > 0 ? Math.sin(t * (8 + rage * 18) + c.ph) * (0.03 + rage * 0.12) : Math.sin(t * 0.7 + c.ph) * 0.02; _e.set(0, c.ry + sh * 2, sh); _q.setFromEuler(_e); _p.set(c.x + (rage > 0 ? Math.sin(t * 5 + c.ph) * rage * 0.4 : 0), gone ? -10 : 0, c.z); _s.set(c.s, c.s, c.s); _m4.compose(_p, _q, _s); im.setMatrixAt(k, _m4);
        [-1, 1].forEach((sd, j) => { const ex = c.x + Math.sin(c.ry) * 0.25 * c.s + Math.cos(c.ry) * sd * 0.05, ez = c.z + Math.cos(c.ry) * 0.25 * c.s - Math.sin(c.ry) * sd * 0.05; _p.set(ex, gone ? -10 : 1.68 * c.s, ez); _s.set(1, 1, 1); _q.identity(); _m4.compose(_p, _q, _s); ey.setMatrixAt(k * 2 + j, _m4); }); });
      im.instanceMatrix.needsUpdate = true; ey.instanceMatrix.needsUpdate = true;
      R.cellBars.forEach((b, i) => { if (gone) { b.g.visible = false; return; } b.g.visible = true; b.g.rotation.z = rage > 0 ? Math.sin(t * 22 + i) * rage * 0.03 : 0; b.g.position.x = CELLS[i].x0 + (rage > 0.6 ? Math.sin(t * 30 + i) * 0.04 : 0); });
      R.cellCol.on = !gone;
      if (rage > 0 && !gone) { R.rattle = (R.rattle || 0) - dt; if (R.rattle <= 0) { R.rattle = 0.35 + (1 - rage) * 1.2; EP.audio.clank && EP.audio.clank(CELLS[0].x0 + 2, CELLS[0].z0 + Math.random() * 35, 0.4 + rage * 0.6); } }
    }
    // the cone room: the spider coming down the spire, the crack where it lands, spikes in the air
    if (R.groups.gr.visible) {
      if (R.core) R.core.material.emissiveIntensity = (r.lb & 16) ? 3.2 : 1.4 + Math.sin(performance.now() / 300) * 0.4;
      R.crack.visible = r.s2 >= 2;
      const cn = R.cine;
      if (r.s2 === 1) {
        cn.visible = true; R.cineT = Math.max(R.cineT || 0, r.st); R.cineT += dt; const t = R.cineT;
        if (t < 6) { const k = t / 6; cn.position.set(DOME.x, EP.lerp(GR.apex - 8, 9, EP.smooth(k)), DOME.z + 1.6); cn.rotation.set(Math.PI / 2, 0, 0); RB.animSpider(cn, dt, 0, 0.9, 1); if (Math.random() < dt * 4) EP.audio.clank && EP.audio.clank(DOME.x, DOME.z, 0.5); }
        else { const k = EP.clamp((t - 6) / 1.3, 0, 1); cn.rotation.set(Math.PI / 2 * (1 - k), Math.PI, 0); cn.position.set(EP.lerp(DOME.x, LAND[0], k), 9 * (1 - k) + Math.sin(k * Math.PI) * 6, EP.lerp(DOME.z + 1.6, LAND[1], k)); RB.animSpider(cn, dt, 0, 0.2, 1); }
      } else { cn.visible = false; R.cineT = 0; }
      // spikes: extrapolated from the host's last word on each one
      const now = performance.now() / 1000, seen = new Set();
      (r.spk || []).forEach((s) => { seen.add(s.id); let v = R.spikes.get(s.id); if (!v) { const m = new THREE.Mesh(spikeGeo(), spikeMat()); m.rotation.order = 'YXZ'; W.scene.add(m); v = { m }; R.spikes.set(s.id, v); } if (v.sx !== s.x || v.sz !== s.z) { v.sx = s.x; v.sz = s.z; v.t0 = now; } const tt = now - v.t0; v.m.position.set(s.x + Math.sin(s.a) * SPK_SPEED * tt, 1.2, s.z + Math.cos(s.a) * SPK_SPEED * tt); v.m.rotation.set(Math.PI / 2, s.a, 0); });
      for (const [id, v] of R.spikes) if (!seen.has(id)) { W.scene.remove(v.m); R.spikes.delete(id); }
    } else if (R.spikes.size) { for (const [, v] of R.spikes) W.scene.remove(v.m); R.spikes.clear(); }
  };
  let _sg = null, _sm = null;
  const spikeGeo = () => _sg || (_sg = new THREE.ConeGeometry(0.07, 0.75, 6));
  const spikeMat = () => _sm || (_sm = new THREE.MeshStandardMaterial({ color: 0x8a8c8e, roughness: 0.5, metalness: 0.2, emissive: 0x202020 }));
  function nearAny(S0, x, z, r) { const rm = EP.game.remotePositions ? EP.game.remotePositions() : []; return rm.some((p) => EP.dist2(p.x, p.z, x, z) < r); }

  RB.fx = (type, x, z) => {
    const Au = EP.audio;
    if (type === 'rbout') { Au.explosion && Au.explosion(10, 17, 0.4); Au.siren && Au.siren(); EP.fx.subtitle('Every light in the post dies at once, and nothing brings it back.', 4); EP.fx.toast('Blackout. The generator lever will not hold.', 'bad', 5000); return true; }
    if (type === 'rbgo') { EP.fx.toast('Mission: the radio base. Gas mask on, out of the side door, up the forest trail, straight on at the fork.', 'warn', 8000); EP.audio.bell && EP.audio.bell(); return true; }
    if (type === 'rbin1') { Au.growl && Au.growl(x, z + 10, 70, 1, 1.4); EP.fx.subtitle('Red lamps. Dust. Something breathing somewhere in the dark.', 4); return true; }
    if (type.indexOf('rbmini:') === 0) { Au.click(1200, 0.05); Au.clunk && Au.clunk(); W.sparks && W.sparks(x, 1.3, z, 8, 0xffd27a); const r = rbS(); if (r) { const i = +type.slice(7), sec = MINI[i].sec; EP.fx.toast('Mini breaker on · ' + secCount(r, sec) + '/' + secTotal(sec) + ' here · ' + countBits(r.mb) + '/30 in all', 'good', 2000); } return true; }
    if (type.indexOf('rbneedmini:') === 0) { const r = rbS(), i = +type.slice(11); EP.fx.toast('Dead. This breaker needs its mini breakers on first (' + (r ? secCount(r, i) : 0) + '/' + secTotal(i) + ').', 'warn', 3000); Au.click(150, 0.1); return true; }
    if (type.indexOf('rbneedlev:') === 0) { EP.fx.toast('Push up all four levers before the button.', 'warn', 2400); Au.click(150, 0.1); return true; }
    if (type === 'rbnotyet') { EP.fx.toast('Not while that thing is alive.', 'bad', 2400); return true; }
    if (type === 'rblever') { Au.lever && Au.lever(); Au.clunk && Au.clunk(); return true; }
    if (type.indexOf('rblarge:') === 0) { const i = +type.slice(8); Au.bigSwitch && Au.bigSwitch(true); Au.hum && Au.hum(); W.sparks && W.sparks(x, 1.6, z, 22, 0x9aff9a); const r = rbS(); EP.fx.toast(LARGE[i].name + ' is ON · ' + (r ? countBits(r.lb) : i + 1) + '/5 large breakers', 'good', 4000); return true; }
    if (type === 'rbcells') { Au.siren && Au.siren(3); EP.fx.subtitle('Behind the bars, thirty-five heads turn at once. The steel starts to groan.', 5); EP.fx.toast('The cells are failing: in four minutes the changed are loose. Get out of the cell room.', 'bad', 7000); return true; }
    if (type === 'rbbreak') { Au.explosion && Au.explosion(x, z, 0.6); Au.scream && Au.scream(x, z); EP.fx.toast('The cells are open. Thirty-five of them, loose on floor 2.', 'bad', 6000); return true; }
    if (type === 'rbd1') { Au.conveyor && Au.conveyor(x, z, 2.5); Au.clunk && Au.clunk(); EP.fx.toast('The bolt slides back: the reinforced door grinds up.', 'good', 3000); return true; }
    if (type === 'rbding') { Au.clank && Au.clank(x, z, 0.9); return true; }
    if (type === 'rbd2' || type === 'rbbrdoor') { Au.explosion && Au.explosion(x, z, 0.35); Au.clank && Au.clank(x, z, 1.2); EP.fx.toast(type === 'rbd2' ? 'The lock gives: the door flies open.' : 'The grey door bursts open.', 'good', 2600); return true; }
    if (type === 'rbtrap') { Au.clunk && Au.clunk(); Au.door && Au.door(x, z, true); EP.fx.toast('Green light. The trapdoor unlocks with a heavy clack.', 'good', 3000); return true; }
    if (type === 'rbwrong') { Au.click(150, 0.12); return true; }
    if (type.indexOf('rbrdoor:') === 0) { (Au.slide || Au.clunk || (() => {}))(); return true; }
    if (type.indexOf('rbcoins:') === 0) { Au.chime && Au.chime(); EP.fx.toast('+' + type.slice(8) + ' coins to the post fund', 'good', 2000); return true; }
    if (type === 'rbspider1') { setTimeout(() => { Au.shout && Au.shout(x, z, 1.6, 190, 1.0); }, 600); return true; }
    if (type === 'rbshriek') { Au.shout && Au.shout(x, z, 1.6, 200, 0.9); return true; }
    if (type === 'rbflee') { Au.shout && Au.shout(x, z, 1.3, 210, 0.6); EP.fx.toast('Hurt, it scuttles off into the dark.', '', 2000); return true; }
    if (type.indexOf('spa:') === 0) { const [, id, k] = type.split(':'); const v = EP.monsters.viewsList().get(+id); if (v) v.g.userData.atk = { k, t: 0 }; Au.growl && Au.growl(x, z, 34, 1.6, 0.6); if (k === 'smash' || k === 'lunge') Au.thud && Au.thud(x, z, 1); return true; }
    if (type === 'rbcine') { Au.siren && Au.siren(2); EP.fx.subtitle('High above, something is climbing down the spire.', 6); for (let k = 0; k < 8; k++) setTimeout(() => Au.clank && Au.clank(x, z, 0.5), k * 700); return true; }
    if (type === 'rbland') { Au.explosion && Au.explosion(x, z, 1); Au.shout && Au.shout(x, z, 2.0, 170, 1.4); EP.player.shake = Math.max(EP.player.shake || 0, 0.9); EP.fx.subtitle('It lands with a roar. The concrete splits under it.', 4); EP.fx.toast('Kill the spider before you touch the last breaker.', 'bad', 5000); return true; }
    if (type === 'rbvolley') { Au.shout && Au.shout(x, z, 1.7, 200, 1.0); EP.fx.toast('It rears up: SPIKES! Keep moving.', 'bad', 3000); return true; }
    if (type === 'rbspkfire') { Au.click && Au.click(300, 0.05); return true; }
    if (type === 'rbvolleyend') { Au.shout && Au.shout(x, z, 1.4, 185, 0.8); return true; }
    if (type === 'rbbossdead') { Au.sting && Au.sting(); EP.fx.subtitle('It folds its legs under itself and does not move again.', 6); EP.fx.toast('The spider is dead. The last breaker: four levers and the button.', 'good', 6000); return true; }
    if (type === 'rbdone') { Au.chime && Au.chime(); Au.hum && Au.hum(); setTimeout(() => EP.fx.radio('Lieutenant Sokolov: Current on the line! The post is lit, the radios are up. Come home, comrade: seven more citizens are waiting at the window.'), 1500); EP.fx.toast('All five breakers: power is back at the post.', 'good', 6000); return true; }
    return false;
  };
  const countBits = (n) => { let c = 0; for (let k = 0; k < 31; k++) if (n & (1 << k)) c++; return c; };
  RB.tasks = (S0, add) => {
    if (!S0 || S0.day !== 3 || !S0.rb || !S0.rb.s) return; const r = S0.rb;
    if (r.s === STAGE.DARK) { add(false, 'Blackout: the lieutenant is coming'); return; }
    if (r.s === STAGE.DONE) { add(true, 'Radio base: all five breakers on, power is back'); return; }
    add(!!r.mb || !!r.lb || inBox(EP.player.x, EP.player.z, F1), 'Go to the radio base: side door, forest trail, straight on at the fork');
    add(countBits(r.lb) === 5, 'Large breakers ' + countBits(r.lb) + '/5 · mini breakers ' + countBits(r.mb) + '/30');
    add(!!(r.lb & 1), 'Floor 1: mini breakers ' + secCount(r, 0) + '/10 (3 in the room on the right of the entrance hallway, 5 in the rooms off the right-hand hallway, 2 in the rooms off the left: open the doors), then large breaker 1');
    if (r.lb & 1 || RB.region(EP.player.x, EP.player.z) === 'f2') {
      add(!!(r.d & 2), 'Floor 2: work the lock on the reinforced door');
      add(!!(r.d & 4), 'Shoot the second door open (5 pistol rounds or 1 shotgun shell)');
      add(!!(r.lb & 2), 'Cell room: mini breakers ' + secCount(r, 1) + '/5, four levers and the button');
      if (r.ct > 0) add(false, 'The cells break in ' + Math.floor(r.ct / 60) + ':' + String(r.ct % 60).padStart(2, '0'));
      add(!!(r.lb & 4), 'Right hall: mini breakers ' + secCount(r, 2) + '/4, large breaker 3 behind the grey door (shoot it)');
      add(!!(r.lb & 8), 'Left hall: mini breaker ' + secCount(r, 3) + '/1 and large breaker 4' + (r.cr ? '' : '; find the trapdoor code'));
    }
    if (r.cr) add(!!(r.d & 16), 'Trapdoor (floor 1, east room): code ' + RB.code(S0.seed));
    if (r.d & 16) { add(secCount(r, 4) === 10, 'Bunker: mini breakers ' + secCount(r, 4) + '/10'); add(r.s2 === 3, r.s2 >= 2 ? 'Kill the spider' : 'The last breaker is under the cone at the end of the bunker hall'); add(!!(r.lb & 16), 'The last breaker: four levers, then the button'); }
  };
  EP.rb = RB;
})(window.EP);
