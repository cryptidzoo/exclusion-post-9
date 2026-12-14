/* Research Lab 9: the old quarantine site across the road, rebuilt as a two-storey research building.
   - The check lane is fenced in all round; big sliding steel doors replace the old boom barriers, and a
     small gate in its west fence leads across the road to the lab.
   - Power: two generators (a lever each) and five breaker boxes with two levers each.
   - Ground floor: the dissection table with an overhead bone saw, a robot arm that lifts tissue into three
     sample tubes, a cabinet of pull-out sample boxes, an incinerator chute and a delivery hatch in the south
     wall. Mutant bodies with a red cut on the chest are carried here: saw, extract three samples, pack them, seal the box,
     send it through the hatch: +10 coins.
   - Upstairs: a holding cell with a chained mutant, where citizens marked for KILL are brought, and a
     biowaste bin.
   Host state lives in w.lab; the client animates from it with local timers. */
(function (EP) {
  'use strict';
  const L = {};
  const LAB = { minX: -47, maxX: -37, minZ: -6, maxZ: 8 };
  const UY = 3.2, H1 = 3.2, H2 = 2.8;
  const LRAMP = { minX: -38.95, maxX: -37.2, minZ: 0.6, maxZ: 6.0 };   // the inside stairs, rising to the north... to +z
  const LANE = { minX: -30.2, maxX: -26, minZ: -10.5, maxZ: 6.4 };      // the fenced check lane
  const QSCREEN = { z: -11.6, gap: -13.4 };                              // concrete in front of and beside the queue
  const CELL = { minX: -47, maxX: -41.6, minZ: -6, maxZ: -2.4 };       // upstairs
  const CELLDOOR = [-43.4, -2.4], CELL_IN = [-44.6, -4.1], CAGED = [-45.9, -4.9];
  const TABLE = [-42.4, 1.2], RACK = [-41.4, 4.0], BOXSPOT = [-43.3, 4.0], ARMBASE = [-42.4, 3.35];
  const CAB = [-46.55, 5.0], HATCH = [-40.6, 7.85], CHUTE = [-44.25, 1.2], BIN = [-39.6, -4.4];
  const GENS = [[-46.1, -3.7], [-46.1, -1.4]];
  const BRK = [-46.0, -44.6, -43.2, -41.8, -40.4];
  const T_SAW = 4.5, T_EXT = 2.4, T_PACK = 3.8, T_DLV = 3.6, PAY = 10;
  const inBox = (x, z, b, pad) => { pad = pad || 0; return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad; };
  Object.assign(L, { LAB, LANE, UY, CELLDOOR, HATCH });

  // ---------- queries used by the world ----------
  L.height = (x, z, y) => {
    if (inBox(x, z, LRAMP)) return EP.clamp(UY * (z - LRAMP.minZ) / (LRAMP.maxZ - 0.15 - LRAMP.minZ), 0, UY);
    if (inBox(x, z, LAB, 0.3) && y != null && y > 1.5) return UY;
    return null;
  };
  L.room = (x, z) => (inBox(x, z, LAB) ? 'lab' : null);
  L.indoor = (x, z) => inBox(x, z, LAB);
  L.clear = (x, z) => inBox(x, z, LAB, 5) || inBox(x, z, LANE, 3) || (x > -38 && x < -29 && z > -4 && z < 0);
  L.inLane = (x, z) => inBox(x, z, LANE, 0.1);

  // ======================= HOST =======================
  function fresh() { return { g: 0, lv: 0, st: 0, t: 0, n: 0, bx: 0, hb: '', hs: 0, dv: 0, t2: 0, cab: 0, tk: 0, ct: 0, cr: {} }; }
  L.ensure = (w) => { if (!w.lab) w.lab = fresh(); if (!w.lab.cr) w.lab.cr = {}; return w.lab; };
  L.powered = (w) => { const b = w && w.lab; return !!b && (b.g & 3) === 3 && b.lv === 1023; };
  L.onBrief = (w) => { const b = L.ensure(w); b.g = 0; }; // the generators run dry overnight; the breakers stay where they were
  L.holding = (w, peer) => { const b = w.lab; if (!b) return null; if (b.cr && b.cr[peer] != null) return 'corpse'; if (b.hb && b.hb === peer) return 'labbox'; return null; };
  L.tick = (w, dt, A) => {
    const b = L.ensure(w);
    if (b.st === 2) { b.t += dt; if (b.t >= T_SAW) { b.st = 3; b.t = 0; A.fx('labopen', TABLE[0], TABLE[1]); } }
    else if (b.st === 4) { b.t += dt; if (b.t >= T_EXT) { b.n++; b.t = 0; b.st = b.n >= 3 ? 5 : 3; A.fx(b.n >= 3 ? 'labsamples' : 'labtube', RACK[0], RACK[1]); } }
    else if (b.st === 6) { b.t += dt; if (b.t >= T_PACK) { b.st = 0; b.t = 0; b.n = 0; b.ct = 0; b.bx = 2; A.fx('labsealed', BOXSPOT[0], BOXSPOT[1]); } }
    if (b.dv) { b.t2 += dt; if (b.t2 >= T_DLV) { b.dv = 0; b.t2 = 0; w.money += PAY; w.todayEarn = (w.todayEarn || 0) + PAY; A.fx('labpaid', HATCH[0], HATCH[1]); if (b.bh) { b.bh = 0; w.money += 40; w.lab6 = 4; A.fx('lab6done', HATCH[0], HATCH[1]); } } }
  };
  // a = [seq, 'lab', sub, arg]
  L.action = (w, peer, a, A) => {
    const b = L.ensure(w), sub = a[2], arg = a[3], held = L.holding(w, peer) || A.holding(w, peer);
    const pw = L.powered(w);
    if (sub === 'gen') { const bit = 1 << (arg & 1); b.g ^= bit; A.fx((b.g & bit) ? 'labgenon' : 'labgenoff', GENS[arg & 1][0], GENS[arg & 1][1]); if (L.powered(w)) A.fx('labpower', -42, 1); return; }
    if (sub === 'lever') { const i = arg | 0; if (i < 0 || i > 9) return; b.lv ^= 1 << i; const on = !!(b.lv & (1 << i)); A.fx(on ? 'lablevon' : 'lablevoff', BRK[i >> 1], -5.8); if (on && L.powered(w)) A.fx('labpower', -42, 1); return; }
    if (sub === 'table') {
      if (b.st === 0) {
        if (b.cr[peer] == null) { A.grant(w, peer, 'labnobody'); return; }
        b.ct = b.cr[peer]; delete b.cr[peer]; b.st = 1; b.t = 0; A.fx('labstrap', TABLE[0], TABLE[1]); return;
      }
      if (b.st === 1) { if (!pw) { A.grant(w, peer, 'labdark'); return; } b.st = 2; b.t = 0; A.fx('labsaw', TABLE[0], TABLE[1]); return; }
      if (b.st === 3) { if (!pw) { A.grant(w, peer, 'labdark'); return; } b.st = 4; b.t = 0; A.fx('labext', TABLE[0], TABLE[1]); return; }
      return;
    }
    if (sub === 'rack') {
      if (b.st !== 5) return;
      if (b.hb !== peer || b.hs !== 0) { A.grant(w, peer, 'labneedbox'); return; }
      if (!pw) { A.grant(w, peer, 'labdark'); return; }
      if (b.bx) { A.grant(w, peer, 'labcounter'); return; }
      b.hb = ''; b.hs = 0; b.bx = 1; b.st = 6; b.t = 0; b.bh = b.ct >= 10000 ? 1 : 0; A.fx('labpack', BOXSPOT[0], BOXSPOT[1]); return;
    }
    if (sub === 'counter') { if (b.bx === 2 && !held) { b.bx = 0; b.hb = peer; b.hs = 1; A.fx('labtake', BOXSPOT[0], BOXSPOT[1]); } return; }
    if (sub === 'cab') {
      const i = arg & 3, bit = 1 << i;
      if ((b.cab & bit) && !(b.tk & bit) && !held) { b.tk |= bit; b.hb = peer; b.hs = 0; A.fx('labbox:' + i, CAB[0], CAB[1]); return; }
      if ((b.cab & bit) && held === 'labbox' && b.hs === 0 && (b.tk & bit)) { b.tk &= ~bit; b.hb = ''; A.fx('labboxback:' + i, CAB[0], CAB[1]); return; }
      b.cab ^= bit; if (!(b.cab & bit)) b.tk &= ~bit; A.fx(((b.cab & bit) ? 'labcabopen:' : 'labcabshut:') + i, CAB[0], CAB[1]); return;
    }
    if (sub === 'hatch') {
      if (b.dv) return;
      if (b.hb !== peer || b.hs !== 1) { A.grant(w, peer, 'labneedsealed'); return; }
      if (!pw) { A.grant(w, peer, 'labdark'); return; }
      b.hb = ''; b.hs = 0; b.dv = 1; b.t2 = 0; A.fx('labdeliver', HATCH[0], HATCH[1]); return;
    }
  };
  L.pack = (w) => {
    const b = L.ensure(w), cr = []; for (const p in b.cr) cr.push(p, b.cr[p]);
    return [b.g, b.lv, b.st, Math.round(b.t * 10), b.n, b.bx, b.hb, b.hs, b.dv, Math.round(b.t2 * 10), b.cab, b.tk, b.ct].concat(cr);
  };
  L.unpack = (k) => {
    const a = Array.isArray(k) ? k : [], b = fresh();
    if (a.length >= 13) { b.g = a[0]; b.lv = a[1]; b.st = a[2]; b.t = a[3] / 10; b.n = a[4]; b.bx = a[5]; b.hb = a[6] || ''; b.hs = a[7]; b.dv = a[8]; b.t2 = a[9] / 10; b.cab = a[10]; b.tk = a[11]; b.ct = a[12]; for (let i = 13; i + 1 < a.length; i += 2) b.cr[a[i]] = a[i + 1]; }
    return b;
  };

  // ======================= BUILD =======================
  let R = null; // client meshes
  L.build = function (A) {
    const { M, box, cyl, plane, wallX, wallZ, addCol, makeDoor, DOOR, WIN, interact } = A;
    const W = EP.world, scene = W.scene, T = EP.tex;
    R = { gens: [], brk: [], drawers: [], tubes: [], lamps: [] };
    const conc = M(0x8a8c86, T.make('concrete')), concD = M(0x5e605a, T.make('concrete')), tile = M(0xd8dcd6, T.make('tiles'));
    const steel = M(0xa8aeb0, T.make('metal'), { m: 0.7, r: 0.35 }), steelD = M(0x3a3e40, T.make('metal'), { m: 0.6, r: 0.45 }), paint = M(0xc8d0c8, T.make('concrete'));
    const rubber = M(0x1a1a1a, null, { r: 0.8 }), yellow = M(0xd9b42a, null, { r: 0.6 }), red = M(0x8a1a12, null, { r: 0.5 });
    const chain = () => { const m = new THREE.MeshStandardMaterial({ map: T.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xa8b0a6, metalness: 0.5, roughness: 0.6 }); return m; };
    const sign = (lines, o) => M(0xffffff, T.sign(lines, o));
    const setLvl = A.setLvl || (() => {});
    const floor = (w, d, mat, x, y, z) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat); f.rotation.x = -Math.PI / 2; f.position.set(x, y, z); scene.add(f); return f; };

    // ---------- the fenced check lane with its steel doors ----------
    const fence = (x0, z0, x1, z1, h) => {
      const len = Math.hypot(x1 - x0, z1 - z0), along = Math.abs(z1 - z0) < 0.01, cm = chain(); cm.map.repeat.set(len / 1.6, h / 1.6);
      const p = new THREE.Mesh(new THREE.PlaneGeometry(len, h), cm); p.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); if (!along) p.rotation.y = Math.PI / 2; scene.add(p);
      for (let k = 0; k <= Math.ceil(len / 2.5); k++) { const t = Math.min(1, k * 2.5 / len); cyl(0.05, 0.05, h + 0.3, steelD, x0 + (x1 - x0) * t, (h + 0.3) / 2, z0 + (z1 - z0) * t, 6); }
      for (let t = 0.2; t < len; t += 0.45) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 4, 10), steelD); c.position.set(x0 + (x1 - x0) * t / len, h + 0.28, z0 + (z1 - z0) * t / len); c.rotation.y = along ? 0 : Math.PI / 2; scene.add(c); }
      if (along) addCol(Math.min(x0, x1), Math.max(x0, x1), z0 - 0.1, z0 + 0.1, 'wall'); else addCol(x0 - 0.1, x0 + 0.1, Math.min(z0, z1), Math.max(z0, z1), 'wall');
    };
    const LH = 3.4;
    fence(LANE.minX, LANE.minZ, LANE.minX, -2.6, LH); fence(LANE.minX, -1.4, LANE.minX, LANE.maxZ, LH);
    fence(-27.2, LANE.minZ, LANE.maxX, LANE.minZ, LH);
    // a second, lower fence outside the first: the lane is double-wrapped
    fence(LANE.minX - 0.9, LANE.minZ - 0.9, LANE.minX - 0.9, -3.4, 2.2); fence(LANE.minX - 0.9, -0.6, LANE.minX - 0.9, LANE.maxZ, 2.2);
    makeDoor('labgate', 'gate to the research lab', LANE.minX, -2.6, 1.2, 'z', 1, 1.5, chain(), 2.6);
    plane(1.6, 0.42, sign(['RESEARCH LAB  →'], { bg: '#d8dcd6', border: '#1a4a6a', fg: '#1a2a3a', size: 70, w: 512, h: 130 }), LANE.minX + 0.08, 2.95, -2.0, Math.PI / 2);
    // sliding steel doors: north (citizens in) and south (passed citizens out)
    const steelDoor = (id, x0, x1, z, slide) => {
      const w = x1 - x0, h = 3.1, g = new THREE.Group(); g.position.set((x0 + x1) / 2, 0, z); scene.add(g);
      const leafM = M(0x5a6064, T.make('metal'), { m: 0.6, r: 0.45 });
      box(w, h, 0.14, leafM, 0, h / 2 + 0.05, 0, g);
      for (let k = 0; k < 6; k++) box(w - 0.1, 0.06, 0.2, steelD, 0, 0.35 + k * 0.5, 0, g);
      for (let k = 0; k < Math.floor(w / 0.3); k++) { box(0.15, 0.22, 0.16, k % 2 ? rubber : yellow, -w / 2 + 0.15 + k * 0.3, 0.16, 0, g); }
      box(0.1, 0.5, 0.2, steelD, w / 2 - 0.15, 1.2, 0.0, g);
      // frame, track and a warning lamp that turns while it moves
      const fx = (x0 + x1) / 2;
      box(0.22, h + 0.4, 0.3, steelD, x0 - 0.11, (h + 0.4) / 2, z); box(0.22, h + 0.4, 0.3, steelD, x1 + 0.11, (h + 0.4) / 2, z);
      box(w + slide * 1.0 + 0.6, 0.18, 0.3, steelD, fx - slide / 2, h + 0.35, z);
      const lampM = M(0x3a2a0a, null, { e: 0xff8a1a, ei: 0 }); const lamp = cyl(0.09, 0.09, 0.14, lampM, x1 + 0.11, h + 0.55, z, 10);
      const col = addCol(x0, x1, z - 0.12, z + 0.12, 'wall');
      return { g, x: fx, slide, up: 0, target: 0, col, lamp, lampM, w };
    };
    // the citizens still waiting stand behind solid concrete: nobody at the window can see who is next
    { const cw = M(0x86857c, T.make('concrete')), cp = M(0x707068, T.make('concrete')), CH = 3.4;
      const slabX = (x0, x1, z) => { box(x1 - x0, CH, 0.4, cw, (x0 + x1) / 2, CH / 2, z); for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.max(1, Math.round((x1 - x0) / 3))) box(0.5, CH + 0.15, 0.55, cp, x, (CH + 0.15) / 2, z); addCol(x0, x1, z - 0.22, z + 0.22, 'wall'); };
      const slabZ = (x, z0, z1) => { box(0.4, CH, z1 - z0, cw, x, CH / 2, (z0 + z1) / 2); for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / Math.max(1, Math.round((z1 - z0) / 3))) box(0.55, CH + 0.15, 0.5, cp, x, (CH + 0.15) / 2, z); addCol(x - 0.22, x + 0.22, z0, z1, 'wall'); };
      slabX(-35.6, LANE.minX - 0.9, QSCREEN.z); slabZ(LANE.minX - 0.9, -22, QSCREEN.gap); }
    W.barriers = { north: steelDoor('n', -29.9, -27.3, LANE.minZ, -2.75), south: steelDoor('s', -30.1, -28.05, LANE.maxZ, -2.15) };

    // ---------- the lab building ----------
    const B = LAB;
    floor(B.maxX - B.minX, B.maxZ - B.minZ, tile, (B.minX + B.maxX) / 2, 0.02, (B.minZ + B.maxZ) / 2);
    wallX(B.maxX, B.minZ, B.maxZ, H1, 0.3, conc, [DOOR(-2.6, -1.4), WIN(3.0, 4.6)]);
    wallX(B.minX, B.minZ, B.maxZ, H1, 0.3, conc, [WIN(-0.5, 1.0)]);
    wallZ(B.minZ, B.minX, B.maxX, H1, 0.3, conc, []);
    wallZ(B.maxZ, B.minX, B.maxX, H1, 0.3, conc, [{ a: HATCH[0] - 0.47, b: HATCH[0] + 0.47, y0: 1.0, y1: 1.98 }]);
    makeDoor('labdoor', 'research lab door', B.maxX, -2.6, 1.2, 'z', 1, 1.5, M(0x4a5a6a, T.make('metal'), { m: 0.5 }), 2.2);
    plane(2.4, 0.6, sign(['RESEARCH LAB 9', 'BIOHAZARD · AUTHORISED STAFF'], { bg: '#d8dcd6', border: '#1a4a6a', fg: '#1a2a3a', size: 64, size2: 24, gap: 66 }), B.maxX + 0.17, 2.6, -2.0, Math.PI / 2);
    { const tre = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), M(0xffffff, T.trefoil ? T.trefoil() : null, { at: 0.1 })); tre.position.set(B.maxX + 0.17, 2.6, 0.2); tre.rotation.y = Math.PI / 2; scene.add(tre); }
    // a little path across the road to the door
    { const pm = M(0x6b675c, T.make('asphalt')); floor(7.0, 1.6, pm, -33.5, 0.015, -2.0); }
    // and a fence on both sides of it all the way across, so the walk to the lab feels safe
    fence(LANE.minX - 0.9, -3.4, B.maxX, -3.4, 2.6); fence(LANE.minX - 0.9, -0.6, B.maxX, -0.6, 2.6);
    // upper floor: slab with the stair opening, walls, roof
    const slab = (x0, x1, z0, z1) => { box(x1 - x0, 0.14, z1 - z0, concD, (x0 + x1) / 2, UY - 0.07, (z0 + z1) / 2); floor(x1 - x0, z1 - z0, tile, (x0 + x1) / 2, UY + 0.005, (z0 + z1) / 2); };
    slab(B.minX, LRAMP.minX, B.minZ, B.maxZ); slab(LRAMP.minX, B.maxX, B.minZ, LRAMP.minZ); slab(LRAMP.minX, B.maxX, LRAMP.maxZ, B.maxZ);
    setLvl(1);
    wallX(B.maxX, B.minZ, B.maxZ, H2, 0.3, conc, [WIN(-4.5, -3.0), WIN(1.5, 3.0)], 'wall', 1, UY);
    wallX(B.minX, B.minZ, B.maxZ, H2, 0.3, conc, [WIN(2.0, 3.5)], 'wall', 1, UY);
    wallZ(B.minZ, B.minX, B.maxX, H2, 0.3, conc, [WIN(-40.5, -39.0)], 'wall', 1, UY);
    wallZ(B.maxZ, B.minX, B.maxX, H2, 0.3, conc, [WIN(-45.5, -44.0)], 'wall', 1, UY);
    addCol(LRAMP.minX - 0.12, LRAMP.minX, LRAMP.minZ, LRAMP.maxZ, 'wall', null, 1); addCol(LRAMP.minX, LRAMP.maxX, LRAMP.minZ - 0.1, LRAMP.minZ + 0.02, 'wall', null, 1);
    setLvl(0);
    addCol(LRAMP.minX, LRAMP.maxX, 3.7, LRAMP.maxZ, 'prop', null, 0);
    box(B.maxX - B.minX + 0.4, 0.2, B.maxZ - B.minZ + 0.4, concD, (B.minX + B.maxX) / 2, UY + H2 + 0.1, (B.minZ + B.maxZ) / 2);
    box(B.maxX - B.minX + 0.8, 0.12, B.maxZ - B.minZ + 0.8, M(0x2c2f2b, T.make('metal')), (B.minX + B.maxX) / 2, UY + H2 + 0.26, (B.minZ + B.maxZ) / 2);
    // the inside stairs: a steel ramp with treads and a rail
    { const len = Math.hypot(LRAMP.maxZ - 0.15 - LRAMP.minZ, UY);
      const rp = box(LRAMP.maxX - LRAMP.minX, 0.12, len, steelD, (LRAMP.minX + LRAMP.maxX) / 2, UY / 2, (LRAMP.minZ + LRAMP.maxZ - 0.15) / 2); rp.rotation.x = -Math.atan2(UY, LRAMP.maxZ - 0.15 - LRAMP.minZ);
      for (let k = 1; k < 14; k++) { const t = k / 14; box(LRAMP.maxX - LRAMP.minX, 0.03, 0.06, yellow, (LRAMP.minX + LRAMP.maxX) / 2, UY * t + 0.07, LRAMP.minZ + (LRAMP.maxZ - 0.15 - LRAMP.minZ) * t); }
      const rl = box(0.05, 0.05, len, steel, LRAMP.minX - 0.05, UY / 2 + 1.0, (LRAMP.minZ + LRAMP.maxZ) / 2); rl.rotation.x = -Math.atan2(UY, LRAMP.maxZ - LRAMP.minZ);
      box(0.05, 0.05, LRAMP.maxZ - LRAMP.minZ, steel, LRAMP.minX - 0.06, UY + 1.0, (LRAMP.minZ + LRAMP.maxZ) / 2); box(LRAMP.maxX - LRAMP.minX, 0.05, 0.05, steel, (LRAMP.minX + LRAMP.maxX) / 2, UY + 1.0, LRAMP.minZ);
      [LRAMP.minZ, 3.3, LRAMP.maxZ].forEach((z) => cyl(0.025, 0.025, 1.0, steel, LRAMP.minX - 0.06, UY + 0.5, z, 5)); }

    // ---------- lights (dark until the power is on) ----------
    const panelM = M(0x223040, null, { e: 0xdcefff, ei: 0, r: 0.3 }); R.panelM = panelM;
    [[-44.5, -2.5], [-40.0, -2.5], [-44.5, 3.5], [-40.5, 3.5]].forEach(([x, z]) => { box(1.3, 0.05, 0.32, steelD, x, H1 - 0.06, z); box(1.2, 0.02, 0.24, panelM, x, H1 - 0.09, z); });
    [[-44.5, -1.0], [-40.5, 4.5]].forEach(([x, z]) => { box(1.3, 0.05, 0.32, steelD, x, UY + H2 - 0.06, z); box(1.2, 0.02, 0.24, panelM, x, UY + H2 - 0.09, z); });
    [[-44.5, 2.85, -2.5], [-40.5, 2.85, 3.5], [-44.5, UY + 2.45, -1.0], [-40.5, UY + 2.45, 4.5]].forEach((p) => W.LAMPS.push([p[0], p[1], p[2], 'lab']));
    const emM = M(0x200404, null, { e: 0xff2010, ei: 1 }); box(0.16, 0.08, 0.06, emM, B.maxX - 0.2, 2.45, -2.0); R.emM = emM;

    // ---------- power: two generators and five breaker boxes ----------
    const genM = M(0x3d5a3a, T.make('metal'), { m: 0.45, r: 0.55 });
    GENS.forEach(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
      box(1.0, 1.05, 1.5, genM, 0, 0.6, 0, g); box(1.06, 0.1, 1.56, steelD, 0, 0.05, 0, g);
      cyl(0.32, 0.32, 0.1, steelD, 0.0, 1.13, 0.2, 16, g); cyl(0.07, 0.07, 1.6, steelD, -0.3, 1.9, -0.5, 8, g);
      for (let k = 0; k < 5; k++) box(0.02, 0.5, 0.06, steelD, 0.51, 0.65, -0.45 + k * 0.15, g);
      const fan = new THREE.Group(); fan.position.set(0.0, 1.19, 0.2); g.add(fan); for (let k = 0; k < 3; k++) { const bl = box(0.5, 0.01, 0.08, steel, 0, 0, 0, fan); bl.rotation.y = k * Math.PI / 3; }
      const lamp = cyl(0.04, 0.04, 0.03, M(0x111111, null, { e: 0xff2a1a, ei: 1 }), 0.51, 0.95, 0.45, 8, g); lamp.rotation.z = Math.PI / 2;
      plane(0.5, 0.2, sign(['GEN ' + (i + 1)], { bg: '#d9b42a', border: '#111', size: 90, w: 256, h: 100 }), x + 0.515, 0.95, z - 0.2, Math.PI / 2);
      const piv = new THREE.Group(); piv.position.set(x + 0.55, 0.6, z + 0.2); scene.add(piv);
      box(0.08, 0.2, 0.16, steelD, 0, 0, 0, piv); const arm = new THREE.Group(); piv.add(arm);
      cyl(0.025, 0.025, 0.55, EP.world.leverMats().m, 0, 0.27, 0, 8, arm); const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), EP.world.leverMats().tip); knob.position.y = 0.56; arm.add(knob);
      addCol(x - 0.5, x + 0.6, z - 0.75, z + 0.75, 'furn');
      R.gens.push({ g, fan, lamp, arm, a: 0.9, v: 0, pn: 0 });
      interact.push({ id: 'labgen' + i, x: x + 0.6, y: 0.85, z: z + 0.2, r: 1.8, hit: [0.25, 0.35], label: () => L.label('gen', i), use: () => L.use('gen', i) });
    });
    BRK.forEach((x, i) => {
      const z = B.minZ + 0.22, y = 1.45, g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
      box(0.9, 0.8, 0.2, M(0x4a5048, T.make('metal'), { m: 0.5 }), 0, 0, 0, g); box(0.82, 0.72, 0.01, M(0x1a1c1a), 0, 0, 0.101, g);
      plane(0.3, 0.1, sign(['L' + (i + 1)], { bg: '#d9b42a', border: '#111', size: 90, w: 256, h: 100 }), x, y + 0.33, z + 0.11, 0);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0x111111, null, { e: 0xff2a1a, ei: 1 })); lamp.position.set(0.33, 0.3, 0.11); g.add(lamp);
      const levs = [-0.18, 0.18].map((dx) => {
        box(0.12, 0.3, 0.05, steelD, dx, -0.02, 0.12, g); const p = new THREE.Group(); p.position.set(dx, -0.02, 0.15); g.add(p);
        box(0.025, 0.24, 0.025, EP.world.leverMats().m, -0.04, 0.12, 0, p); box(0.025, 0.24, 0.025, EP.world.leverMats().m, 0.04, 0.12, 0, p);
        const hnd = cyl(0.022, 0.022, 0.13, EP.world.leverMats().tip, 0, 0.24, 0, 8, p); hnd.rotation.z = Math.PI / 2;
        p.rotation.x = 0.9; return { p, v: 0, pn: 0 };
      });
      R.brk.push({ g, lamp, levs });
      [0, 1].forEach((k) => interact.push({ id: 'lablev' + (i * 2 + k), x: x + (k ? 0.18 : -0.18), y, z: z + 0.2, r: 1.8, hit: [0.13, 0.25], label: () => L.label('lever', i * 2 + k), use: () => L.use('lever', i * 2 + k) }));
    });
    plane(2.4, 0.4, sign(['POWER · BOTH GENERATORS + ALL 10 LEVERS'], { bg: '#d8dcd6', border: '#111', size: 34, w: 1024, h: 170 }), -43.2, 2.45, B.minZ + 0.17, 0);

    // ---------- dissection: table, saw gantry, robot arm, tube rack, chute ----------
    const [tx, tz] = TABLE;
    box(2.4, 0.08, 1.0, steel, tx, 0.86, tz); [[-1.05, -0.4], [1.05, -0.4], [-1.05, 0.4], [1.05, 0.4]].forEach((o) => cyl(0.04, 0.04, 0.84, steelD, tx + o[0], 0.42, tz + o[1], 6));
    const top = new THREE.Group(); top.position.set(tx - 1.2, 0.92, tz); scene.add(top); // hinged on the west edge so it can tip into the chute
    box(2.36, 0.04, 0.94, M(0xc8ccc8, null, { m: 0.8, r: 0.25 }), 1.18, 0, 0, top); box(2.36, 0.06, 0.04, steel, 1.18, 0.03, -0.47, top); box(2.36, 0.06, 0.04, steel, 1.18, 0.03, 0.47, top);
    [0.6, 1.2, 1.8].forEach((x) => box(0.06, 0.02, 0.96, M(0x3a2a1a), x, 0.03, 0, top));
    addCol(tx - 1.2, tx + 1.2, tz - 0.5, tz + 0.5, 'furn');
    R.top = top; R.bodyHold = new THREE.Group(); R.bodyHold.position.set(1.18, 0.05, 0); top.add(R.bodyHold);
    // overhead gantry with the bone saw
    [[-1.3, -0.65], [1.3, -0.65], [-1.3, 0.65], [1.3, 0.65]].forEach((o) => cyl(0.05, 0.05, 2.55, steelD, tx + o[0], 1.27, tz + o[1], 6));
    box(2.7, 0.08, 0.1, steelD, tx, 2.55, tz - 0.65); box(2.7, 0.08, 0.1, steelD, tx, 2.55, tz + 0.65);
    const carriage = new THREE.Group(); carriage.position.set(tx, 2.55, tz); scene.add(carriage); box(0.3, 0.14, 1.4, steel, 0, 0, 0, carriage);
    const sawArm = new THREE.Group(); carriage.add(sawArm); box(0.1, 0.9, 0.1, steelD, 0, -0.45, 0, sawArm);
    const motor = cyl(0.11, 0.11, 0.2, M(0x2a4a6a, null, { m: 0.5 }), 0, -0.9, 0, 12, sawArm); motor.rotation.z = Math.PI / 2;
    const blade = new THREE.Group(); blade.position.set(0.14, -0.9, 0); sawArm.add(blade);
    { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.008, 24), M(0xdadfe0, null, { m: 0.95, r: 0.15 })); d.rotation.z = Math.PI / 2; blade.add(d); for (let k = 0; k < 12; k++) { const tth = box(0.01, 0.03, 0.03, steelD, 0, Math.cos(k * 0.52) * 0.2, Math.sin(k * 0.52) * 0.2, blade); tth.rotation.x = k * 0.52; } }
    const sawGuard = box(0.04, 0.12, 0.42, yellow, 0.18, -0.78, 0, sawArm); void sawGuard;
    R.carriage = carriage; R.sawArm = sawArm; R.blade = blade;
    const lampHead = cyl(0.25, 0.32, 0.12, steelD, tx + 0.6, 2.35, tz, 16); void lampHead; const lampFace = cyl(0.24, 0.24, 0.01, M(0x202020, null, { e: 0xfff6e0, ei: 0 }), tx + 0.6, 2.28, tz, 16); R.opLamp = lampFace;
    // the robot arm between table and counter
    const [ax, az] = ARMBASE; const armG = new THREE.Group(); armG.position.set(ax, 0.92, az); scene.add(armG);
    cyl(0.18, 0.22, 0.1, steelD, 0, 0.05, 0, 14, armG); const yawG = new THREE.Group(); yawG.position.y = 0.1; armG.add(yawG);
    cyl(0.1, 0.12, 0.2, M(0xd9b42a, null, { m: 0.3 }), 0, 0.1, 0, 12, yawG);
    const sh = new THREE.Group(); sh.position.y = 0.22; yawG.add(sh); box(0.09, 0.62, 0.09, M(0xd9b42a, null, { m: 0.3 }), 0, 0.31, 0, sh);
    const el = new THREE.Group(); el.position.y = 0.62; sh.add(el); cyl(0.06, 0.06, 0.12, steelD, 0, 0, 0, 10, el).rotation.z = Math.PI / 2; box(0.07, 0.55, 0.07, M(0xd9b42a, null, { m: 0.3 }), 0, 0.27, 0, el);
    const wr = new THREE.Group(); wr.position.y = 0.55; el.add(wr); cyl(0.04, 0.05, 0.08, steelD, 0, 0.04, 0, 8, wr);
    const fingers = [-1, 1].map((sgn) => { const f = new THREE.Group(); f.position.set(sgn * 0.03, 0.08, 0); wr.add(f); box(0.015, 0.1, 0.03, steel, 0, 0.05, 0, f); return f; });
    const organ = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), M(0x5a0e1a, null, { r: 0.25, e: 0x2a0410, ei: 0.4 })); organ.scale.set(1.2, 0.8, 1); organ.position.y = 0.16; wr.add(organ); organ.visible = false;
    R.arm = { yawG, sh, el, wr, fingers, organ };
    // counter with the tube rack, the pump and the box spot
    box(3.4, 0.9, 0.8, steelD, -42.4, 0.45, 4.0); box(3.5, 0.05, 0.86, steel, -42.4, 0.92, 4.0); addCol(-44.15, -40.65, 3.57, 4.43, 'furn');
    const [rx, rz] = RACK; box(0.5, 0.04, 0.16, steelD, rx, 1.0, rz); box(0.5, 0.18, 0.02, steelD, rx, 1.07, rz + 0.08);
    const glass = new THREE.MeshStandardMaterial({ color: 0xcfe8f0, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.1, depthWrite: false });
    const liqM = new THREE.MeshStandardMaterial({ color: 0x9a2ad8, emissive: 0x6a1aa8, emissiveIntensity: 1.1, roughness: 0.2 });
    [-0.15, 0, 0.15].forEach((dx, k) => {
      const tg = new THREE.Group(); tg.position.set(rx + dx, 1.02, rz); scene.add(tg);
      const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.2, 12), glass); gl.position.y = 0.1; tg.add(gl);
      const cap = cyl(0.033, 0.033, 0.03, M(0xd8d8d8), 0, 0.215, 0, 10, tg); void cap;
      const lq = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 10), liqM); lq.position.y = 0.01; lq.scale.y = 0.001; tg.add(lq);
      R.tubes.push({ g: tg, lq, home: [rx + dx, 1.02, rz], k });
    });
    // the pump: a squat box with a rotor behind glass and a hose to the rack
    box(0.3, 0.3, 0.28, M(0xd8dcd6, null, { r: 0.5 }), rx + 0.55, 1.1, rz); const rotor = new THREE.Group(); rotor.position.set(rx + 0.55, 1.12, rz - 0.15); scene.add(rotor);
    for (let k = 0; k < 3; k++) { const rb = box(0.18, 0.03, 0.02, steelD, 0, 0, 0, rotor); rb.rotation.z = k * Math.PI / 3; } R.rotor = rotor;
    { const hose = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.012, 6, 16, Math.PI), M(0x9a3ad8, null, { r: 0.4 })); hose.position.set(rx + 0.3, 1.24, rz); scene.add(hose); }
    // the open sample box on the counter (lid hinged at the back), and three tube slots inside it
    const boxG = new THREE.Group(); boxG.position.set(BOXSPOT[0], 0.95, BOXSPOT[1]); scene.add(boxG); boxG.visible = false;
    box(0.36, 0.16, 0.26, steel, 0, 0.08, 0, boxG); box(0.3, 0.02, 0.2, M(0x2a2a2a), 0, 0.15, 0, boxG);
    const lidP = new THREE.Group(); lidP.position.set(0, 0.165, 0.13); boxG.add(lidP); box(0.37, 0.02, 0.27, steel, 0, 0.01, -0.135, lidP);
    const tag = box(0.14, 0.004, 0.09, yellow, 0, 0.022, -0.135, lidP); tag.visible = false;
    R.box = { g: boxG, lid: lidP, tag };
    // incinerator chute on the west side of the table
    box(0.7, 0.9, 1.1, steelD, CHUTE[0], 0.45, CHUTE[1]); const flap = new THREE.Group(); flap.position.set(CHUTE[0] + 0.35, 0.9, CHUTE[1]); scene.add(flap); box(0.7, 0.03, 1.0, steel, -0.35, 0, 0, flap);
    const glow = box(0.6, 0.02, 0.9, M(0x200800, null, { e: 0xff5a10, ei: 0 }), CHUTE[0], 0.86, CHUTE[1]); R.flap = flap; R.glow = glow;
    plane(0.6, 0.2, sign(['INCINERATOR'], { bg: '#b8281e', fg: '#f0e6d0', border: '#f0e6d0', size: 60, w: 512, h: 170 }), CHUTE[0] - 0.36, 0.7, CHUTE[1], -Math.PI / 2);
    addCol(CHUTE[0] - 0.35, CHUTE[0] + 0.35, CHUTE[1] - 0.55, CHUTE[1] + 0.55, 'furn');
    interact.push({ id: 'labtable', x: tx, y: 1.05, z: tz, r: 2.3, hit: [1.1, 0.4], label: () => L.label('table'), use: () => L.use('table') });
    interact.push({ id: 'labrack', x: rx, y: 1.1, z: rz, r: 1.9, hit: [0.4, 0.2], label: () => L.label('rack'), use: () => L.use('rack') });
    interact.push({ id: 'labcounter', x: BOXSPOT[0], y: 1.05, z: BOXSPOT[1], r: 1.9, hit: [0.25, 0.2], cond: () => L.S() && L.S().lab && L.S().lab.bx === 2, label: () => 'Take the sealed sample box', use: () => L.use('counter') });

    // ---------- the cabinet of sample boxes ----------
    box(0.6, 1.7, 1.7, M(0x5a6a7a, T.make('metal'), { m: 0.5 }), CAB[0], 0.85, CAB[1]); addCol(CAB[0] - 0.3, CAB[0] + 0.35, CAB[1] - 0.85, CAB[1] + 0.85, 'furn');
    plane(0.9, 0.22, sign(['SAMPLE BOXES'], { bg: '#d8dcd6', border: '#1a4a6a', fg: '#1a2a3a', size: 60, w: 512, h: 130 }), CAB[0] + 0.31, 1.82, CAB[1], Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const y = 0.3 + i * 0.38, g = new THREE.Group(); g.position.set(CAB[0] + 0.3, y, CAB[1]); scene.add(g);
      box(0.04, 0.32, 1.5, M(0x6a7a8a, T.make('metal'), { m: 0.5 }), 0, 0, 0, g); box(0.04, 0.04, 0.4, steel, 0.04, 0.08, 0, g);
      box(0.5, 0.02, 1.4, steelD, -0.27, -0.14, 0, g); box(0.5, 0.2, 0.02, steelD, -0.27, -0.05, -0.7, g); box(0.5, 0.2, 0.02, steelD, -0.27, -0.05, 0.7, g);
      const bx = new THREE.Group(); bx.position.set(-0.27, -0.13, 0); g.add(bx); box(0.3, 0.14, 0.22, steel, 0, 0.07, 0, bx); box(0.31, 0.02, 0.23, steel, 0, 0.15, 0, bx);
      R.drawers.push({ g, bx, a: 0 });
      interact.push({ id: 'labcab' + i, x: CAB[0] + 0.4, y, z: CAB[1], r: 1.8, hit: [0.25, 0.17], label: () => L.label('cab', i), use: () => L.use('cab', i) });
    }

    // ---------- the delivery hatch in the south wall ----------
    const [hx, hz] = HATCH;
    box(1.1, 0.06, 0.7, steelD, hx, 0.98, hz - 0.3); box(1.2, 0.98, 0.05, steelD, hx, 0.49, hz - 0.62);
    const rollers = []; for (let k = 0; k < 5; k++) { const r = cyl(0.03, 0.03, 0.8, steel, hx, 1.03, hz - 0.55 + k * 0.13, 8); r.rotation.z = Math.PI / 2; rollers.push(r); }
    const shutter = box(0.9, 0.9, 0.04, M(0x8a9094, T.make('metal'), { m: 0.6 }), hx, 1.5, hz - 0.12);
    for (let k = 0; k < 6; k++) box(0.9, 0.012, 0.05, steelD, hx, 1.1 + k * 0.15, hz - 0.13);
    const hlamp = cyl(0.05, 0.05, 0.04, M(0x111111, null, { e: 0xff2a1a, ei: 1 }), hx + 0.62, 1.9, hz - 0.18, 10); hlamp.rotation.x = Math.PI / 2;
    plane(1.2, 0.3, sign(['SAMPLE DELIVERY · +' + PAY], { bg: '#d8dcd6', border: '#1a4a6a', fg: '#1a2a3a', size: 52, w: 640, h: 160 }), hx, 2.2, hz - 0.16, Math.PI);
    const travel = new THREE.Group(); travel.position.set(hx, 1.06, hz - 0.4); scene.add(travel); travel.visible = false;
    box(0.3, 0.16, 0.22, steel, 0, 0.08, 0, travel); box(0.31, 0.02, 0.23, steel, 0, 0.17, 0, travel); box(0.14, 0.004, 0.09, yellow, 0, 0.182, 0, travel);
    // outside: the receiving booth the box rolls into
    box(1.6, 2.4, 1.4, M(0x6a6e66, T.make('metal'), { m: 0.4 }), hx, 1.2, hz + 0.85); box(1.8, 0.1, 1.6, steelD, hx, 2.45, hz + 0.85);
    addCol(hx - 0.55, hx + 0.55, hz - 0.72, hz - 0.1, 'furn'); addCol(hx - 0.8, hx + 0.8, hz + 0.15, hz + 1.55, 'wall');
    R.hatch = { shutter, lamp: hlamp, rollers, travel };
    interact.push({ id: 'labhatch', x: hx, y: 1.2, z: hz - 0.35, r: 1.9, hit: [0.5, 0.35], label: () => L.label('hatch'), use: () => L.use('hatch') });

    // ---------- upstairs: the holding cell with its chained mutant, the bin, a little desk ----------
    const y = UY, bars = M(0x2a2c2c, null, { m: 0.7, r: 0.4 });
    setLvl(1);
    for (let x = CELL.minX + 0.15; x < CELL.maxX; x += 0.16) { if (x > -44.0 && x < -42.8) continue; cyl(0.015, 0.015, H2, bars, x, y + H2 / 2, CELL.maxZ, 5); }
    for (let z = CELL.minZ + 0.15; z < CELL.maxZ; z += 0.16) cyl(0.015, 0.015, H2, bars, CELL.maxX, y + H2 / 2, z, 5);
    box(CELL.maxX - CELL.minX, 0.08, 0.08, bars, (CELL.minX + CELL.maxX) / 2, y + 1.0, CELL.maxZ); box(0.08, 0.08, CELL.maxZ - CELL.minZ, bars, CELL.maxX, y + 1.0, (CELL.minZ + CELL.maxZ) / 2);
    addCol(CELL.minX, -44.0, CELL.maxZ - 0.06, CELL.maxZ + 0.06, 'bars', null, 1); addCol(-42.8, CELL.maxX, CELL.maxZ - 0.06, CELL.maxZ + 0.06, 'bars', null, 1); addCol(CELL.maxX - 0.06, CELL.maxX + 0.06, CELL.minZ, CELL.maxZ, 'bars', null, 1);
    setLvl(0);
    { const dm = new THREE.MeshStandardMaterial({ color: 0x2a2c2c, metalness: 0.7, roughness: 0.4 }); makeDoor('labcell', 'holding cell door', -44.0, CELL.maxZ, 1.2, 'x', 1, 1.5, dm, 2.3, y, 1); }
    floor(CELL.maxX - CELL.minX - 0.2, CELL.maxZ - CELL.minZ - 0.2, M(0x5a4a3a, T.make('concrete')), (CELL.minX + CELL.maxX) / 2, y + 0.012, (CELL.minZ + CELL.maxZ) / 2);
    const mut = EP.monsters.build('mutant', 9917); mut.position.set(CAGED[0], y, CAGED[1]); mut.rotation.y = 0.8; scene.add(mut); R.mutant = mut;
    for (let k = 0; k < 6; k++) { const lk = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.01, 4, 8), steelD); lk.position.set(CELL.minX + 0.2 + k * 0.12, y + 1.1 - k * 0.07, CAGED[1] - 0.1); lk.rotation.y = k % 2 ? Math.PI / 2 : 0; scene.add(lk); }
    plane(1.4, 0.4, sign(['SPECIMEN 3', 'DO NOT FEED'], { bg: '#d8dcd6', border: '#8a1a12', fg: '#3a0a08', size: 64, size2: 26, gap: 60 }), -42.0, y + 2.25, CELL.maxZ + 0.05, 0);
    // the biowaste bin
    { const bg = new THREE.Group(); bg.position.set(BIN[0], y, BIN[1]); scene.add(bg); cyl(0.32, 0.28, 0.85, M(0xc8a020, null, { m: 0.3, r: 0.5 }), 0, 0.43, 0, 14, bg); const bl = cyl(0.34, 0.34, 0.05, M(0x8a6a10, null, { m: 0.3 }), 0, 0.88, 0, 14, bg); R.binLid = bl;
      plane(0.4, 0.4, M(0xffffff, T.trefoil ? T.trefoil() : null), BIN[0] + 0.31, y + 0.5, BIN[1], Math.PI / 2);
      setLvl(1); addCol(BIN[0] - 0.33, BIN[0] + 0.33, BIN[1] - 0.33, BIN[1] + 0.33, 'furn'); setLvl(0);
      interact.push({ id: 'labbin', x: BIN[0], y: y + 0.85, z: BIN[1], r: 1.8, hit: [0.35, 0.3], label: () => L.label('bin'), use: () => L.use('bin') }); }
    // a desk with a microscope and a shelf of jars
    box(1.6, 0.06, 0.7, M(0x5a432c, T.make('planks')), -45.4, y + 0.76, 5.6); [[-0.7, -0.3], [0.7, -0.3], [-0.7, 0.3], [0.7, 0.3]].forEach((o) => cyl(0.03, 0.03, 0.76, steelD, -45.4 + o[0], y + 0.38, 5.6 + o[1], 5));
    box(0.14, 0.04, 0.18, M(0x222222), -45.6, y + 0.81, 5.6); cyl(0.03, 0.03, 0.3, M(0x222222), -45.6, y + 0.98, 5.55, 8); cyl(0.025, 0.02, 0.12, M(0xd8d8d8), -45.6, y + 1.15, 5.65, 8);
    setLvl(1); addCol(-46.25, -44.55, 5.2, 6.0, 'furn'); setLvl(0);
    for (let k = 0; k < 3; k++) box(0.3, 0.03, 1.6, M(0x4a3f30, T.make('planks')), -46.7, y + 0.6 + k * 0.5, 1.2);
    for (let k = 0; k < 9; k++) { const jx = -46.7, jz = 0.6 + (k % 3) * 0.55, jy = y + 0.75 + Math.floor(k / 3) * 0.5; const j = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.22, 10), new THREE.MeshStandardMaterial({ color: [0x7a9a5a, 0x9a6a3a, 0x6a3a7a][k % 3], transparent: true, opacity: 0.75, roughness: 0.1 })); j.position.set(jx, jy, jz); scene.add(j); }
    setLvl(1); addCol(-46.85, -46.55, 0.4, 2.0, 'furn'); setLvl(0);
    // portals so walkers can find their way in
    W.PORTALS.push(['out', 'lab', -36.4, -2.0, -37.6, -2.0]);
    const X = EP.worldExtra; if (X && X.ROUTE_DOORS) X.ROUTE_DOORS.push(['labgate', LANE.minX, -2.0], ['labdoor', B.maxX, -2.0], ['labcell', CELLDOOR[0], CELLDOOR[1]]);
  };

  // ======================= CLIENT =======================
  let C = null; // { S, act, peer, held, toast }
  L.bindClient = (c) => { C = c; };
  L.S = () => (C ? C.S() : null);
  const lab = () => { const S = L.S(); return S && S.lab; };
  L.label = (what, i) => {
    const b = lab(); if (!b) return '';
    const held = C.held();
    if (what === 'gen') return ((b.g >> i) & 1) ? 'Stop lab generator ' + (i + 1) : 'Pull the lever: start lab generator ' + (i + 1);
    if (what === 'lever') return 'Throw lever ' + ((i & 1) + 1) + ' of breaker L' + ((i >> 1) + 1) + ((b.lv >> i) & 1 ? ' (on)' : ' (off)');
    if (what === 'table') {
      if (b.st === 0) return held === 'corpse' ? 'Lay the body on the table and strap it down' : 'Dissection table (bring a red-cut body)';
      if (b.st === 1) return L.powered(L.S()) ? 'Start the bone saw' : 'No power: start both generators and throw all ten levers';
      if (b.st === 2) return 'The saw is cutting…';
      if (b.st === 3) return 'Run the arm: extract tissue sample ' + (b.n + 1) + ' of 3';
      if (b.st === 4) return 'Extracting…';
      if (b.st === 5) return 'Three samples taken: pack them into a box at the tube rack';
      return 'Packing…';
    }
    if (what === 'rack') return b.st === 5 ? (held === 'labbox' && !b.hs ? 'Pack the three tubes into the box' : 'Get an empty sample box from the cabinet') : 'Sample tubes (' + Math.min(3, b.n) + '/3)';
    if (what === 'cab') { const open = (b.cab >> i) & 1, taken = (b.tk >> i) & 1; if (!open) return 'Pull out drawer ' + (i + 1); if (!taken && !held) return 'Take an empty sample box'; if (taken && held === 'labbox' && !b.hs) return 'Put the box back'; return 'Push drawer ' + (i + 1) + ' shut'; }
    if (what === 'hatch') return b.dv ? 'Delivering…' : held === 'labbox' && b.hs ? 'Send the sealed box through the hatch (+' + PAY + ')' : 'Delivery hatch (bring a sealed sample box)';
    if (what === 'bin') return EP.game.bagFill() != null ? 'Empty the trash bag into the biowaste bin' : 'Biowaste bin';
    return '';
  };
  L.use = (what, i) => {
    if (!C) return; const P = EP.player;
    if (what === 'gen') { P.reach('pull'); C.act('lab', 'gen', i); return; }
    if (what === 'lever') { P.reach('flip'); C.act('lab', 'lever', i); return; }
    if (what === 'cab') { P.reach('pull'); C.act('lab', 'cab', i); return; }
    if (what === 'bin') { EP.fx.toast('Bring a full trash bag here: the bin takes bodies and cubes too.', '', 2000); return; }
    P.reach('push'); C.act('lab', what, i);
  };
  const MSG = { labnobody: 'Bring a body with a red cut on its chest: lift it in the yard and carry it here.', labdark: 'The lab has no power: both generators and all ten breaker levers.', labneedbox: 'You need an empty sample box from the cabinet.', labcounter: 'Take the sealed box off the counter first.', labneedsealed: 'Only a sealed sample box goes through the hatch.' };
  L.grantMsg = (k) => MSG[k];

  // local animation timers, restarted whenever the host's stage changes
  const ls = { st: -1, t: 0, dv: -1, t2: 0, ct: -1, corpse: null, n: 0, bx: -1 };
  const tmp = new THREE.Vector3();
  function spring(o, key, tgt, dt, k, d) { const h = Math.min(dt, 1 / 30); if (o[key + 'v'] == null) o[key + 'v'] = 0; o[key + 'v'] += ((tgt - o[key]) * (k || 300) - o[key + 'v'] * (d || 15)) * h; o[key] += o[key + 'v'] * h; }
  function setArm(yaw, s, e, w, grip) { const a = R.arm; a.yawG.rotation.y = yaw; a.sh.rotation.z = s; a.el.rotation.z = e; a.wr.rotation.z = w; a.fingers[0].rotation.z = grip; a.fingers[1].rotation.z = -grip; }
  L.update = (S, dt) => {
    if (!R || !S || !S.lab) return;
    const W = EP.world, b = S.lab, pw = L.powered(S);
    W.env.labpower = pw;
    // steel doors of the lane
    for (const id in W.barriers) { const d = W.barriers[id]; const moving = Math.abs(d.up - d.target) > 0.02; d.up = EP.damp(d.up, d.target, 1.8, dt); d.g.position.x = d.x + d.slide * EP.smooth(EP.clamp(d.up, 0, 1)); d.col.on = d.up < 0.6; d.lampM.emissiveIntensity = moving ? (Math.sin(performance.now() / 90) > 0 ? 2 : 0.2) : 0; if (moving && !d.snd) { d.snd = 1; EP.audio.conveyor(d.x, -1, 1.6); } if (!moving) d.snd = 0; }
    R.panelM.emissiveIntensity = pw ? 1.4 : 0; R.emM.emissiveIntensity = pw ? 0.2 : 1; R.opLamp.material.emissiveIntensity = pw ? 1.6 : 0;
    // generators and levers
    R.gens.forEach((g, i) => { const on = (b.g >> i) & 1; spring(g, 'a', on ? -0.9 : 0.9, dt, 260, 13); g.arm.rotation.z = g.a; g.fan.rotation.y += dt * (on ? 28 : 0); g.lamp.material.emissive.setHex(on ? 0x3aff3a : 0xff2a1a); g.g.position.y = on ? Math.sin(performance.now() / 23 + i) * 0.004 : 0; if (on && !g.pn) { const wp = g.arm.localToWorld(tmp.set(0, 0.56, 0)); W.sparks(wp.x, wp.y, wp.z, 14); } g.pn = on; });
    R.brk.forEach((bx, i) => { let both = true; bx.levs.forEach((lv, k) => { const on = (b.lv >> (i * 2 + k)) & 1; if (!on) both = false; if (lv.a == null) lv.a = on ? -0.9 : 0.9; spring(lv, 'a', on ? -0.9 : 0.9, dt, 420, 16); lv.p.rotation.x = lv.a; if (on && !lv.pn) { const wp = lv.p.localToWorld(tmp.set(0, 0.24, 0)); W.sparks(wp.x, wp.y, wp.z, 10); } lv.pn = on; }); bx.lamp.material.emissive.setHex(both ? 0x3aff3a : 0xff2a1a); });
    // stage timers
    if (b.st !== ls.st) { ls.st = b.st; ls.t = b.t; } else ls.t += dt;
    if (b.dv !== ls.dv) { ls.dv = b.dv; ls.t2 = b.t2; } else if (b.dv) ls.t2 += dt;
    // the body on the table
    const wantBody = b.st >= 1 && b.st <= 6 && !(b.st === 6 && ls.t > 1.6);
    if (wantBody && (!ls.corpse || ls.ct !== b.ct)) { if (ls.cut) R.bodyHold.remove(ls.cut); if (ls.corpse) R.bodyHold.remove(ls.corpse); const type = EP.monsters.BY_I[b.ct] || 'mutant';
      if (b.ct >= 10000) { const k = b.ct - 10000; ls.corpse = EP.visitors.build(EP.visitors.generate(S.seed, Math.floor(k / 100), k % 100)); ls.corpse.rotation.set(-Math.PI / 2, 0, Math.PI / 2); ls.corpse.position.y = 0.2; ls.corpse.scale.setScalar(0.85); }
      else { ls.corpse = EP.monsters.corpse(type, 4242, true); ls.corpse.scale.setScalar(type === 'brute' || type === 'mega' ? 0.45 : 0.8); ls.corpse.rotation.y = Math.PI / 2; } ls.corpse.position.set(0, b.ct >= 10000 ? 0.18 : 0.02, 0); R.bodyHold.add(ls.corpse);
      const cut = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.06), new THREE.MeshStandardMaterial({ color: 0x5a0a0a, emissive: 0x3a0505, emissiveIntensity: 0.6 })); cut.position.set(0, 0.32, 0); cut.visible = false; R.bodyHold.add(cut); ls.cut = cut; ls.ct = b.ct; }
    if (!wantBody && ls.corpse) { R.bodyHold.remove(ls.corpse); if (ls.cut) R.bodyHold.remove(ls.cut); ls.corpse = null; ls.ct = -1; }
    if (ls.cut) ls.cut.visible = b.st >= 3 && b.st <= 6;
    // the saw: down, spin, back up
    let sawDown = 0, spin = 0;
    if (b.st === 2) { const t = ls.t; sawDown = t < 0.8 ? EP.smooth(t / 0.8) : t > T_SAW - 0.8 ? 1 - EP.smooth((t - (T_SAW - 0.8)) / 0.8) : 1; spin = t < T_SAW - 0.4 ? 1 : 0; R.carriage.position.x = TABLE[0] + Math.sin(EP.clamp((t - 0.8) / (T_SAW - 1.6), 0, 1) * Math.PI) * -0.5 + 0.25;
      if (spin && sawDown > 0.9 && Math.random() < dt * 22) { const wp = R.blade.localToWorld(tmp.set(0, -0.18, 0)); W.sparks(wp.x, wp.y, wp.z, 6, Math.random() < 0.5 ? 0xa01010 : 0xffd27a, 0.35); } }
    else R.carriage.position.x = EP.damp(R.carriage.position.x, TABLE[0], 4, dt);
    R.sawArm.position.y = EP.damp(R.sawArm.position.y, -sawDown * 0.62, 10, dt); R.blade.rotation.x += dt * spin * 60;
    // the arm: reach into the body, close, lift, swing to the rack, drop the sample in; the tube fills
    if (b.st === 4) {
      const t = ls.t / T_EXT, k = R.tubes[Math.min(2, b.n)];
      let yaw, s, e, w, grip = 0.5;
      if (t < 0.3) { const q = EP.smooth(t / 0.3); yaw = EP.lerp(0, Math.PI, q * 0) + 0; s = EP.lerp(0, 1.0, q); e = EP.lerp(0, 1.3, q); w = EP.lerp(0, 0.4, q); }
      else if (t < 0.42) { yaw = 0; s = 1.0; e = 1.3; w = 0.4; grip = EP.lerp(0.5, 0.05, (t - 0.3) / 0.12); R.arm.organ.visible = true; if (!ls.sq) { ls.sq = 1; EP.audio.squelch(TABLE[0], TABLE[1]); } }
      else if (t < 0.75) { const q = EP.smooth((t - 0.42) / 0.33); yaw = EP.lerp(0, Math.PI, q); s = EP.lerp(1.0, 0.55, q); e = EP.lerp(1.3, 1.4, q); w = 0.4; grip = 0.05; }
      else if (t < 0.85) { yaw = Math.PI; s = 0.55; e = 1.4; w = 0.4; grip = EP.lerp(0.05, 0.5, (t - 0.75) / 0.1); if (R.arm.organ.visible) { R.arm.organ.visible = false; EP.audio.glassClink(RACK[0], RACK[1], 1); EP.audio.pump(RACK[0], RACK[1]); } }
      else { const q = EP.smooth((t - 0.85) / 0.15); yaw = EP.lerp(Math.PI, 0, q); s = EP.lerp(0.55, 0, q); e = EP.lerp(1.4, 0, q); w = EP.lerp(0.4, 0, q); }
      setArm(yaw, s, e, w, grip);
      if (t > 0.78) k.lq.scale.y = EP.clamp((t - 0.78) / 0.2, 0.001, 1);
      R.rotor.rotation.z += dt * (t > 0.75 ? 14 : 0);
    } else { ls.sq = 0; R.arm.organ.visible = false; const a = R.arm; setArm(EP.damp(a.yawG.rotation.y, 0, 4, dt), EP.damp(a.sh.rotation.z, 0, 4, dt), EP.damp(a.el.rotation.z, 0, 4, dt), EP.damp(a.wr.rotation.z, 0, 4, dt), 0.5); }
    // tubes: filled ones glow in the rack; while packing they lift one by one into the box
    const filled = b.st === 4 ? b.n : b.st === 5 ? 3 : b.st === 6 ? 3 : Math.min(3, b.n);
    R.tubes.forEach((tb, k) => {
      if (b.st !== 4 || k !== b.n) tb.lq.scale.y = k < filled ? 1 : 0.001;
      if (b.st === 6) {
        const t0 = 1.0 + k * 0.55, q = EP.clamp((ls.t - t0) / 0.5, 0, 1), sq = EP.smooth(q);
        const to = [BOXSPOT[0] - 0.09 + k * 0.09, 1.0, BOXSPOT[1]];
        tb.g.position.set(EP.lerp(tb.home[0], to[0], sq), EP.lerp(tb.home[1], to[1], sq) + Math.sin(q * Math.PI) * 0.25, EP.lerp(tb.home[2], to[2], sq));
        tb.g.visible = ls.t < 3.0; if (q >= 1 && !tb.clink) { tb.clink = 1; EP.audio.glassClink(to[0], to[2], 0.9 + k * 0.08); }
      } else { tb.g.position.set(...tb.home); tb.g.visible = true; tb.clink = 0; }
    });
    // the box on the counter: open while packing, lid shuts, a hiss, the tag goes on
    R.box.g.visible = b.bx >= 1;
    if (b.st === 6) { const lt = EP.clamp((ls.t - 2.8) / 0.4, 0, 1); R.box.lid.rotation.x = -1.9 * (1 - EP.smooth(lt)); R.box.tag.visible = ls.t > 3.3; if (ls.t > 3.2 && !ls.hs) { ls.hs = 1; EP.audio.hiss(BOXSPOT[0], BOXSPOT[1]); EP.audio.stamp(); } }
    else { ls.hs = 0; R.box.lid.rotation.x = b.bx === 2 ? 0 : -1.9; R.box.tag.visible = b.bx === 2; }
    // the remains tip into the incinerator while the tubes are packed
    let tip = 0; if (b.st === 6) { const t = ls.t; tip = t < 0.4 ? 0 : t < 1.3 ? EP.smooth((t - 0.4) / 0.9) : t < 2.2 ? 1 : 1 - EP.smooth((t - 2.2) / 0.8); if (t > 0.9 && !ls.burn) { ls.burn = 1; EP.audio.engine && EP.audio.thud(CHUTE[0], CHUTE[1], 0.7); EP.audio.hiss(CHUTE[0], CHUTE[1]); } if (ls.corpse) { ls.corpse.position.x = -tip * 1.1; ls.corpse.visible = t < 1.6; } }
    else { ls.burn = 0; if (ls.corpse) { ls.corpse.position.x = 0; ls.corpse.visible = true; } }
    R.top.rotation.z = tip * 0.55; R.flap.rotation.z = -tip * 1.3; R.glow.material.emissiveIntensity = b.st === 6 && ls.t > 0.9 && ls.t < 3.2 ? 1.5 + Math.sin(performance.now() / 60) * 0.5 : 0;
    // cabinet drawers slide out
    R.drawers.forEach((d, i) => { const open = (b.cab >> i) & 1; spring(d, 'a', open ? 1 : 0, dt, 160, 14); d.g.position.x = CAB[0] + 0.3 + d.a * 0.5; d.bx.visible = !((b.tk >> i) & 1); });
    // the hatch: the box rolls in on the rollers, the shutter rises and drops, the lamp turns green
    const H = R.hatch;
    if (b.dv) {
      const t = ls.t2; const up = t < 0.5 ? EP.smooth(t / 0.5) : t < 2.4 ? 1 : 1 - EP.smooth((t - 2.4) / 0.5);
      H.shutter.position.y = 1.5 + up * 0.85; H.travel.visible = t < 2.3; H.travel.position.z = HATCH[1] - 0.4 + EP.smooth(EP.clamp((t - 0.6) / 1.5, 0, 1)) * 1.2;
      H.rollers.forEach((r) => { r.rotation.x += dt * (t > 0.6 && t < 2.2 ? 16 : 0); });
      H.lamp.material.emissive.setHex(t > 2.9 ? 0x3aff3a : 0xffa020); if (!ls.cv) { ls.cv = 1; EP.audio.conveyor(HATCH[0], HATCH[1], 2.0); }
    } else { ls.cv = 0; H.shutter.position.y = EP.damp(H.shutter.position.y, 1.5, 6, dt); H.travel.visible = false; H.lamp.material.emissive.setHex(pw ? 0x3aff3a : 0xff2a1a); }
    // the caged specimen: sways and watches, lunges when someone is put in with it
    const doom = (S.esc || []).find((e) => e.st === 'doom');
    if (doom) { R.mutant.position.x = EP.damp(R.mutant.position.x, doom.x - 0.5, 5, dt); R.mutant.position.z = EP.damp(R.mutant.position.z, doom.z - 0.4, 5, dt); R.mutant.rotation.y = Math.atan2(doom.x - R.mutant.position.x, doom.z - R.mutant.position.z); EP.monsters.animate(R.mutant, dt, 1, 1, 1); }
    else { R.mutant.position.x = EP.damp(R.mutant.position.x, CAGED[0], 2, dt); R.mutant.position.z = EP.damp(R.mutant.position.z, CAGED[1], 2, dt); const P = EP.player; R.mutant.rotation.y = EP.angLerp(R.mutant.rotation.y, Math.atan2(P.x - R.mutant.position.x, P.z - R.mutant.position.z), Math.min(1, dt * 2)); EP.monsters.animate(R.mutant, dt, 0, 0.1, 1); }
  };
  // fx from the host
  L.fx = (type, x, z) => {
    const A = EP.audio;
    if (type === 'labgenon') { A.lever(x, z, true); setTimeout(() => { A.thud(x, z, 0.8); A.clunk(); }, 220); EP.fx.toast('Lab generator running.', 'good', 1500); return true; }
    if (type === 'labgenoff') { A.lever(x, z, false); return true; }
    if (type === 'lablevon') { A.lever(x, z, true); return true; }
    if (type === 'lablevoff') { A.lever(x, z, false); return true; }
    if (type === 'labpower') { A.bigSwitch(true); setTimeout(() => A.chime(), 300); EP.fx.toast('Research lab powered: the lights come up.', 'good', 2500); return true; }
    if (type === 'labstrap') { A.thud(x, z, 0.7); setTimeout(() => { A.click(900, 0.12, 0.02); A.click(700, 0.1, 0.02); }, 250); setTimeout(() => A.click(950, 0.12, 0.02), 500); return true; }
    if (type === 'labsaw') { A.lever(x, z, true); setTimeout(() => A.saw(x, z, T_SAW - 0.2), 150); return true; }
    if (type === 'labopen') { A.squelch(x, z); EP.fx.toast('Opened. Run the arm three times for the samples.', '', 2200); return true; }
    if (type === 'labext') { A.click(1200, 0.08, 0.01); A.hiss(x, z); return true; }
    if (type === 'labtube') { A.click(1500, 0.08, 0.008); return true; }
    if (type === 'labsamples') { A.chime(); EP.fx.toast('Three samples. Take an empty box from the cabinet and pack them at the rack.', 'good', 3000); return true; }
    if (type === 'labpack') { A.slide && A.slide(); A.click(800, 0.1, 0.02); return true; }
    if (type === 'labsealed') { A.chime(); EP.fx.toast('Box sealed. Send it through the delivery hatch.', 'good', 2500); return true; }
    if (type === 'labtake') { A.metal(x, z, 0.25); return true; }
    if (type.indexOf('labcabopen') === 0) { A.cabinet(x, z, true); A.slide && A.slide(); return true; }
    if (type.indexOf('labcabshut') === 0) { A.cabinet(x, z, false); return true; }
    if (type.indexOf('labboxback') === 0 || type.indexOf('labbox:') === 0) { A.metal(x, z, 0.3); return true; }
    if (type === 'labdeliver') { A.hiss(x, z); A.lever(x, z, true); return true; }
    if (type === 'labpaid') { A.chime(); A.buy && A.buy(); EP.fx.toast('Samples received at the booth: +' + PAY + ' coins.', 'good', 2500); return true; }
    if (type === 'labkill') { A.growl(x, z, 0.9, 1.0, 1.4); setTimeout(() => A.scream(x, z, 0.9), 300); setTimeout(() => { A.squelch(x, z); A.thud(x, z, 0.8); }, 900); EP.fx.toast('The specimen takes the condemned citizen.', 'bad', 2600); return true; }
    if (type === 'labin') { A.door(x, z, false); return true; }
    return false;
  };
  EP.lab = L;
})(window.EP);
