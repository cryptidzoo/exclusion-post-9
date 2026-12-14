/* The checkpoint and the land around it: compound with the check room, bunker, two-floor radio tower,
   generators, guard barracks, shop, guard towers, long wall with graffiti, east gate and the forest
   path, a large map ringed by mountains, colliders on two levels, a room graph, and lights. */
(function (EP) {
  'use strict';
  const W = {};
  let scene, camera, renderer;
  const colliders = [];       // {minX,maxX,minZ,maxZ,kind,ref,on,lvl}  lvl: 0 ground, 1 upper floor, 2 both, 3 underground bunker
  let DEF_LVL = 0;
  const doors = {}, segments = [], interact = [], lights = {};
  const INST = {};            // instanced batches

  // ---------- layout ----------
  const F = { minX: -26, maxX: 26, minZ: -22, maxZ: 22 };
  const BOOTH = { minX: -26, maxX: -18, minZ: -5, maxZ: 5 };
  const BUNKER = { minX: 2, maxX: 24, minZ: -20, maxZ: -6 };
  const RADIO = { minX: -6, maxX: 2, minZ: 13, maxZ: 20 };
  const GBARR = { minX: 17, maxX: 24, minZ: 13, maxZ: 20 };
  const SHOP = { minX: -20, maxX: -11, minZ: 10, maxZ: 18 };
  const PEN = { minX: -44, maxX: -36, minZ: 4, maxZ: 14 };
  const RAMP = { minX: -7.85, maxX: -6.1, minZ: 14.6, maxZ: 20.2 };
  const LANDING = { minX: -8, maxX: -6.0, minZ: 12.4, maxZ: 14.6 };
  const UPPER_Y = 3.0, UG_Y = -12;   // the bunker lies underground below its concrete mound
  const ROAD_X = -31, MAP_R = 520;
  const SUB = {
    common: { minX: 2, maxX: 12, minZ: -20, maxZ: -6 }, bunks: { minX: 12, maxX: 24, minZ: -20, maxZ: -14 },
    kitchen: { minX: 12, maxX: 18, minZ: -14, maxZ: -6 }, store: { minX: 18, maxX: 24, minZ: -14, maxZ: -10 }, wash: { minX: 18, maxX: 24, minZ: -10, maxZ: -6 }
  };
  const PATH = [[27, 0], [34, 1], [46, 7], [60, 3], [76, -8], [94, -5], [112, 8], [130, 5], [148, -6], [164, -3], [178, -4]];
  Object.assign(W, { F, BOOTH, BUNKER, RADIO, GBARR, SHOP, PEN, ROAD_X, SUB, PATH, MAP_R, UPPER_Y, UG_Y });
  W.BUNKER_TOP = { x: 6.7, z: -2.7, yaw: Math.PI };
  W.BRAMP = { minX: 24.25, maxX: 25.85, minZ: 14.6, maxZ: 20.5 };   // barracks outside stairs (with the upgrade)
  W.BLAND = { minX: 24.25, maxX: 25.85, minZ: 13.0, maxZ: 14.6 };       // where you come out of the hatch house
  W.BUNKER_BOTTOM = { x: 6.6, z: -7.3, yaw: 0 };           // foot of the ladder underground
  W.BUNKS = [[13.4, -16.6], [16.4, -16.6], [19.4, -16.6], [21.5, -16.0]];
  W.SHIFT_BOX = [-18.16, 1.45, 1.55];
  W.BUZZER = [-24.78, 0.875, 2.32];
  W.WINDOW_SPOT = { x: -27.1, z: 0 };
  W.SPAWN = { x: -21, z: 1 };
  W.SLOTS = {
    counterId: [-25.6, 0.875, -0.5], counterPaper: [-25.6, 0.875, 0.5], folder: [-24.9, 0.875, -1.25], folder2: [-24.92, 0.875, -0.12],
    nb1: [-24.95, 0.875, 1.0], nb2: [-24.95, 0.875, 1.9], nb3: [-25.5, 0.875, -1.66], cup: [-24.85, 0.875, -2.15], cabinet: [-25.4, 0, -4.45]
  };
  W.GENS = [[5.6, 18], [9, 18], [12.4, 18]];
  W.GUARD_POSTS = [[-14, -11], [12, 1], [-14, 7], [0, -2], [-4, 8], [8, 10], [-8, -2], [16, -2]];
  // the loop the guards walk while nobody needs escorting
  W.PATROL = [[-16, 4], [-14, -10], [0.8, -13], [0, -3], [20, -4.6], [14, 0], [12, 10], [-4, 9], [-21, 12]]; // a loop round the inside of the yard
  W.NESTS = [[52, 6], [70, -2], [88, -9], [106, 4], [124, 9], [142, -2], [160, -8], [172, 2]];
  W.CACHE = [181, -2];

  // little bursts of sparks (breakers, the lab saw)
  const sparkList = [];
  W.sparks = function (x, y, z, n, col, life) {
    const N = n || 12, pos = new Float32Array(N * 3), vel = [];
    for (let i = 0; i < N; i++) { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; vel.push([(Math.random() - 0.5) * 2.6, Math.random() * 2.2 + 0.3, (Math.random() - 0.5) * 2.6]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({ color: col || 0xffd27a, size: 0.04, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    scene.add(p); sparkList.push({ p, vel, t: 0, life: life || 0.55 }); if (sparkList.length > 30) { const o = sparkList.shift(); scene.remove(o.p); }
  };
  // breaker boxes: the steel door swings on its hinge, each switch snaps over with a springy overshoot and a spark
  W.animBreaker = function (b, open, n, dt) {
    b.doorA = EP.damp(b.doorA || 0, open ? 1 : 0, 7, dt); b.door.rotation.y = -b.doorA * 1.9 + Math.sin(b.doorA * Math.PI) * 0.05;
    if (b.pn == null) b.pn = n;
    const h = Math.min(dt, 1 / 30);
    b.sw.forEach((sw, k) => {
      const tgt = k < n ? -0.9 : 0.6, u = sw.userData; if (u.v == null) { u.v = 0; sw.rotation.x = tgt; }
      u.v += ((tgt - sw.rotation.x) * 420 - u.v * 17) * h; sw.rotation.x += u.v * h;
    });
    if (n > b.pn && b.sw[n - 1]) { const wp = b.sw[n - 1].getWorldPosition(new THREE.Vector3()); W.sparks(wp.x, wp.y + 0.08, wp.z, n >= b.sw.length ? 18 : 9, n >= b.sw.length ? 0x9aff9a : 0xffd27a); }
    b.pn = n;
  };
  function M(color, map, o) {
    o = o || {};
    return new THREE.MeshStandardMaterial({ color, map: map || null, roughness: o.r != null ? o.r : 0.92, metalness: o.m || 0, transparent: !!o.t, opacity: o.op != null ? o.op : 1, alphaTest: o.at || 0, side: o.side || THREE.FrontSide, emissive: o.e || 0x000000, emissiveIntensity: o.ei != null ? o.ei : 1, depthWrite: o.dw != null ? o.dw : true });
  }
  function box(w, h, d, mat, x, y, z, parent) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); (parent || scene).add(m); return m; }
  function cyl(rt, rb, h, mat, x, y, z, seg, parent) { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), mat); m.position.set(x, y, z); (parent || scene).add(m); return m; }
  function addCol(minX, maxX, minZ, maxZ, kind, ref, lvl) { const c = { minX, maxX, minZ, maxZ, kind: kind || 'wall', ref: ref || null, on: true, lvl: lvl != null ? lvl : DEF_LVL }; colliders.push(c); return c; }
  function plane(w, h, mat, x, y, z, ry) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.set(x, y, z); p.rotation.y = ry || 0; scene.add(p); return p; }
  // batch repeated objects into one InstancedMesh per kind (far fewer draw calls)
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
  function inst(name, geo, mat, x, y, z, rx, ry, rz, sx, sy, sz) {
    const b = INST[name] || (INST[name] = { geo, mat, list: [] });
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx || 1, sy || 1, sz || 1);
    b.list.push(new THREE.Matrix4().compose(_p, _q, _s));
  }
  function instMatrix(name, geo, mat, m) { const b = INST[name] || (INST[name] = { geo, mat, list: [] }); b.list.push(m.clone()); }
  /* instanced props are split into 40 m chunks, each with its own bounding sphere, so the frustum test works per
     chunk (three r128 tests an InstancedMesh by its base geometry at the origin, which made whole forests blink
     out) and chunks past the fog are skipped */
  const CHUNK = 40; let CULL_R = 140; W.chunks = [];
  function flushInst() {
    const _c = new THREE.Vector3(), _s = new THREE.Vector3(), _qq = new THREE.Quaternion();
    for (const k in INST) {
      const b = INST[k]; b.geo.computeBoundingSphere(); const gs = b.geo.boundingSphere;
      const far = k === 'peak', cells = new Map();
      for (const m of b.list) { const key = far ? 'all' : Math.floor(m.elements[12] / CHUNK) + ',' + Math.floor(m.elements[14] / CHUNK); let l = cells.get(key); if (!l) { l = []; cells.set(key, l); } l.push(m); }
      for (const list of cells.values()) {
        const box = new THREE.Box3();
        for (const m of list) { m.decompose(_c, _qq, _s); const r = gs.radius * Math.max(_s.x, _s.y, _s.z); _c.copy(gs.center).applyMatrix4(m); box.expandByPoint(_c.clone().addScalar(r)); box.expandByPoint(_c.addScalar(-r)); }
        const geo = b.geo.clone(), im = new THREE.InstancedMesh(geo, b.mat, list.length);
        list.forEach((m, i) => im.setMatrixAt(i, m)); im.instanceMatrix.needsUpdate = true;
        geo.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
        if (far) im.frustumCulled = false;
        scene.add(im);
        if (!far) W.chunks.push({ im, x: geo.boundingSphere.center.x, z: geo.boundingSphere.center.z, r: geo.boundingSphere.radius });
      }
    }
  }
  function cullChunks(cx, cz) {
    for (const c of W.chunks) { const dx = c.x - cx, dz = c.z - cz, R = CULL_R + c.r; c.im.visible = dx * dx + dz * dz < R * R; }
  }
  /* every lever in the game: a grey steel handle with a little tan tip */
  const LEVER = { m: null, tip: null };
  W.leverMats = () => { if (!LEVER.m) { LEVER.m = new THREE.MeshStandardMaterial({ color: 0x8e918c, metalness: 0.7, roughness: 0.35 }); LEVER.tip = new THREE.MeshStandardMaterial({ color: 0xc9ab78, roughness: 0.6, metalness: 0.05 }); } return LEVER; };
  const G = {}; // shared geometries
  function geos() {
    G.coil = new THREE.TorusGeometry(0.18, 0.012, 4, 10);
    G.post = new THREE.CylinderGeometry(0.07, 0.08, 3.1, 8);
    G.strut = new THREE.CylinderGeometry(1, 1, 1, 5);
    G.rock = new THREE.DodecahedronGeometry(1, 0);
    G.peak = new THREE.ConeGeometry(1, 1, 7);
    G.trunk = new THREE.CylinderGeometry(0.06, 0.17, 1, 7); G.trunk.translate(0, 0.5, 0);
    G.cone = spruceGeo();
    G.mats = { wire: M(0x6b6b62, null, { m: 0.8, r: 0.4 }), post: M(0x4a4e4a, null, { m: 0.6, r: 0.5 }), rock: M(0x4a4c46, EP.tex.make('concrete')), peak: M(0x2a2e2a), trunk: M(0x8e8a84, EP.tex.make('bark')), needle: M(0xffffff, needleTex(), { r: 0.95 }), dead: M(0x2e2a24), red: M(0x8a3a2a, null, { m: 0.6, r: 0.5 }), white: M(0xd0d0c8, null, { m: 0.6, r: 0.5 }), wood: M(0x3a342a, EP.tex.make('planks')) };
    G.mats.needle.vertexColors = true;
  }
  /* a spruce crown, unit height and radius, cheap enough to instance tens of thousands of times: four drooping whorls of
     branches, each a ragged skirt with a jagged hem, narrowing up to a thin spike, dark inside and lighter at the tips */
  function spruceGeo() {
    const pos = [], col = [], uv = [], r = EP.RNG(4242), seg = 8;
    const tiers = [[0.0, 0.42, 0.78], [0.24, 0.62, 0.6], [0.46, 0.8, 0.42], [0.66, 1.0, 0.24]];
    const dk = [0.3, 0.42, 0.3], lt = [0.62, 0.8, 0.55];
    tiers.forEach(([y0, y1, rad]) => {
      const rim = []; for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2 + r.range(-0.15, 0.15), rr = rad * r.range(0.82, 1.12); rim.push([Math.cos(a) * rr, y0 + r.range(-0.03, 0.02), Math.sin(a) * rr, k / seg]); }
      const tip = [0, y1, 0];
      for (let k = 0; k < seg; k++) { const p0 = rim[k], p1 = rim[(k + 1) % seg];
        pos.push(tip[0], tip[1], tip[2], p1[0], p1[1], p1[2], p0[0], p0[1], p0[2]);
        col.push(...dk.map((c) => c * 0.9), ...lt, ...lt.map((c) => c * 0.92)); uv.push(0.5, 1, p1[3] + 0.1, 0, p0[3], 0);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
  // needles: dark green streaks and lighter new growth, tiled over the crowns
  // grey steel gone to rust: orange-brown blooms, streaks running down, dark pitting
  let _rust = null;
  function rustTex() {
    if (_rust) return _rust;
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = EP.RNG(7171);
    g.fillStyle = '#c8c6c0'; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 220; k++) { const x = r.range(0, 256), y = r.range(0, 256), rr = r.range(3, 20); g.fillStyle = 'rgba(' + (r.range(0, 1) < 0.65 ? '140,70,30' : '60,50,44') + ',' + r.range(0.1, 0.35) + ')'; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 70; k++) { const x = r.range(0, 256), y = r.range(0, 200); g.strokeStyle = 'rgba(120,60,24,' + r.range(0.15, 0.4) + ')'; g.lineWidth = r.range(1, 3); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r.range(-3, 3), y + r.range(20, 60)); g.stroke(); }
    _rust = new THREE.CanvasTexture(c); _rust.encoding = THREE.sRGBEncoding; _rust.wrapS = _rust.wrapT = THREE.RepeatWrapping; _rust.anisotropy = 8; return _rust;
  }
  function needleTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = EP.RNG(5150);
    g.fillStyle = '#26382a'; g.fillRect(0, 0, 128, 128);
    for (let k = 0; k < 1400; k++) { const x = r.range(0, 128), y = r.range(0, 128), l = r.range(3, 8), a = r.range(-0.6, 0.6) - Math.PI / 2; g.strokeStyle = r.range(0, 1) < 0.2 ? 'rgba(120,150,90,0.55)' : r.range(0, 1) < 0.5 ? 'rgba(16,28,18,0.7)' : 'rgba(60,84,58,0.6)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t;
  }
  function strut(a, b, mat, r, name) {
    const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b), len = va.distanceTo(vb);
    const mid = va.clone().add(vb).multiplyScalar(0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), vb.clone().sub(va).normalize());
    instMatrix(name, G.strut, mat, new THREE.Matrix4().compose(mid, q, new THREE.Vector3(r, len, r)));
  }

  function wallX(x, z0, z1, h, th, mat, openings, kind, lvl, y0) {
    y0 = y0 || 0; openings = (openings || []).slice().sort((p, q) => p.a - q.a);
    let cur = z0; const pieces = [];
    for (const o of openings) { if (o.a > cur) pieces.push([cur, o.a, 0, h]); if (o.y0 > 0) pieces.push([o.a, o.b, 0, o.y0]); if (o.y1 < h) pieces.push([o.a, o.b, o.y1, h]); cur = o.b; }
    if (cur < z1) pieces.push([cur, z1, 0, h]);
    for (const p of pieces) box(th, p[3] - p[2], p[1] - p[0], mat, x, y0 + (p[2] + p[3]) / 2, (p[0] + p[1]) / 2);
    cur = z0;
    for (const o of openings) { if (o.a > cur) addCol(x - th / 2, x + th / 2, cur, o.a, kind, null, lvl); if (o.y0 > 0) addCol(x - th / 2, x + th / 2, o.a, o.b, 'win', null, lvl); cur = o.b; }
    if (cur < z1) addCol(x - th / 2, x + th / 2, cur, z1, kind, null, lvl);
  }
  function wallZ(z, x0, x1, h, th, mat, openings, kind, lvl, y0) {
    y0 = y0 || 0; openings = (openings || []).slice().sort((p, q) => p.a - q.a);
    let cur = x0; const pieces = [];
    for (const o of openings) { if (o.a > cur) pieces.push([cur, o.a, 0, h]); if (o.y0 > 0) pieces.push([o.a, o.b, 0, o.y0]); if (o.y1 < h) pieces.push([o.a, o.b, o.y1, h]); cur = o.b; }
    if (cur < x1) pieces.push([cur, x1, 0, h]);
    for (const p of pieces) box(p[1] - p[0], p[3] - p[2], th, mat, (p[0] + p[1]) / 2, y0 + (p[2] + p[3]) / 2, z);
    cur = x0;
    for (const o of openings) { if (o.a > cur) addCol(cur, o.a, z - th / 2, z + th / 2, kind, null, lvl); if (o.y0 > 0) addCol(o.a, o.b, z - th / 2, z + th / 2, 'win', null, lvl); cur = o.b; }
    if (cur < x1) addCol(cur, x1, z - th / 2, z + th / 2, kind, null, lvl);
  }
  const DOOR = (a, b) => ({ a, b, y0: 0, y1: 2.25 });
  const WIN = (a, b) => ({ a, b, y0: 1.15, y1: 2.0 });

  function makeDoor(id, label, hx, hz, len, axis, dir, swing, mat, h, y0, lvl) {
    const pivot = new THREE.Group(); pivot.position.set(hx, y0 || 0, hz); scene.add(pivot);
    h = h || 2.2;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(axis === 'x' ? len : 0.08, h, axis === 'x' ? 0.08 : len), mat);
    leaf.position.set(axis === 'x' ? dir * len / 2 : 0, h / 2, axis === 'x' ? 0 : dir * len / 2); pivot.add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), M(0xb0a070, null, { m: 0.8, r: 0.3 }));
    knob.position.set(axis === 'x' ? dir * (len - 0.12) : 0.07, 1.0, axis === 'x' ? 0.07 : dir * (len - 0.12)); pivot.add(knob);
    const cx = axis === 'x' ? hx + dir * len / 2 : hx, cz = axis === 'x' ? hz : hz + dir * len / 2;
    const col = axis === 'x' ? addCol(Math.min(hx, hx + dir * len), Math.max(hx, hx + dir * len), hz - 0.06, hz + 0.06, 'door', id, lvl)
      : addCol(hx - 0.06, hx + 0.06, Math.min(hz, hz + dir * len), Math.max(hz, hz + dir * len), 'door', id, lvl);
    const d = { id, label, pivot, leaf, open: false, amt: 0, swing: swing || 1.6, col, x: cx, z: cz, y: (y0 || 0) + 1.1 };
    doors[id] = d;
    interact.push({ id: 'door:' + id, x: cx, y: d.y, z: cz, r: 1.7, label: () => (d.open ? 'Close ' : 'Open ') + label, use: () => EP.bus.emit('door', id) });
    return d;
  }
  function setDoor(id, open, silent) { const d = doors[id]; if (!d || d.open === open) return; d.open = open; if (!silent) EP.audio.door(d.x, d.z, open); }

  function makeSegment(x0, z0, x1, z1, kind) {
    const i = segments.length;
    const len = Math.hypot(x1 - x0, z1 - z0), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, alongX = Math.abs(z1 - z0) < 0.01;
    const g = new THREE.Group(); g.position.set(mx, 0, mz); if (!alongX) g.rotation.y = Math.PI / 2; scene.add(g);
    const mk = (name, col) => { const m = new THREE.MeshStandardMaterial({ map: EP.tex.make(name).clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: col, roughness: 0.6, metalness: 0.5 }); m.map.repeat.set(len / 1.6, 2.2 / 1.6); m.map.needsUpdate = true; return m; };
    const chainMat = mk('chain', 0xa8b0a6), tornMat = mk('chainTorn', 0x988f86);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.6), chainMat); panel.position.y = 1.35; g.add(panel);
    const railMat = G.mats.post;
    cyl(0.03, 0.03, len, railMat, 0, 2.66, 0, 6, g).rotation.z = Math.PI / 2;
    for (let k = -len / 2 + 0.2; k < len / 2; k += 0.42) inst('coil', G.coil, G.mats.wire, mx + (alongX ? k : 0), 2.95, mz + (alongX ? 0 : k), 0, alongX ? Math.PI / 2 : 0, 0);
    const planks = new THREE.Group(); g.add(planks);
    const pm = M(0x5b4632, EP.tex.make('planks'));
    for (let k = 0; k < 3; k++) { const p = box(len * 0.7, 0.18, 0.05, pm, 0, 0.6 + k * 0.5, 0.06, planks); p.rotation.z = (k - 1) * 0.12; }
    planks.visible = false;
    const col = alongX ? addCol(Math.min(x0, x1), Math.max(x0, x1), mz - 0.12, mz + 0.12, 'fence', i) : addCol(mx - 0.12, mx + 0.12, Math.min(z0, z1), Math.max(z0, z1), 'fence', i);
    const nx = alongX ? 0 : Math.sign(mx), nz = alongX ? Math.sign(mz) : 0;
    segments.push({ i, kind: kind || 'fence', x: mx, z: mz, x0, z0, x1, z1, len, alongX, nx, nz, hp: 100, max: 100, group: g, panel, chainMat, tornMat, planks, col, shake: 0 });
  }
  function setSegHP(i, hp, max) {
    const s = segments[i]; if (!s) return;
    const prev = s.hp; s.hp = hp; if (max) s.max = max;
    const f = s.hp / s.max;
    if (s.kind === 'fence') { s.panel.visible = f > 0; s.panel.material = f < 0.5 ? s.tornMat : s.chainMat; s.col.on = f > 0; s.planks.visible = s.max > 100 && f > 0; }
    else if (s.kind === 'window') {
      W.windowGlass.visible = f > 0; W.windowCracks.visible = f > 0 && f < 0.7;
      W.windowCracks.material.opacity = f < 0.35 ? 0.95 : 0.55;
      if (f <= 0 && prev > 0) EP.audio.glass && EP.audio.glass(-26, 0);
    } else if (s.kind === 'concrete') {
      s.panel.visible = f > 0; s.cracks.forEach((c) => { c.visible = f > 0 && f < 0.65; }); s.rubble.visible = f <= 0; s.col.on = f > 0;
      if (f <= 0 && prev > 0) { EP.audio.explosion && EP.audio.explosion(s.x, s.z); }
    } else if (s.kind === 'gate') { s.broken = f <= 0; s.doors.forEach((d) => { if (doors[d]) doors[d].leaf.visible = !s.broken; }); }
    if (hp < prev - 0.5) s.shake = 0.35;
  }

  // ---------- build ----------
  W.api = { M, box, cyl, plane, wallX, wallZ, addCol, makeDoor, makeSegment, DOOR, WIN, interact, inst, strut, geos: () => G, doors, segments, colliders, setLvl: (l) => { DEF_LVL = l; } };
  function build(container) {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    W.maxPR = Math.min(window.devicePixelRatio || 1, 2); W.pr = W.maxPR;
    renderer.setPixelRatio(W.pr); renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d110f); scene.fog = new THREE.FogExp2(0x1a201c, 0.04);
    camera = new THREE.PerspectiveCamera(EP.store.get('fov', 75), window.innerWidth / window.innerHeight, 0.04, 420);
    scene.add(camera);
    W.scene = scene; W.camera = camera; W.renderer = renderer;
    geos();
    lights.hemi = new THREE.HemisphereLight(0x9aa8a0, 0x1a1712, 0.55); scene.add(lights.hemi);
    lights.moon = new THREE.DirectionalLight(0xaab8d0, 0.35); lights.moon.position.set(-30, 50, 20); scene.add(lights.moon); scene.add(lights.moon.target);
    lights.flash = new THREE.SpotLight(0xfff1d0, 0, 26, 0.42, 0.45, 1.6); camera.add(lights.flash); lights.flash.position.set(0.15, -0.1, 0);
    lights.flash.target.position.set(0, -0.2, -5); camera.add(lights.flash.target);
    const floods = [[-22, 18, 7, -34, 30], [22, -2, 7, 40, -2], [22, 19, 7, 34, 32]];
    lights.floods = floods.map((f) => {
      const L = new THREE.SpotLight(0xf3e3b0, 0, 46, 0.8, 0.5, 1.4); L.position.set(f[0], f[2], f[1]); L.target.position.set(f[3], 0, f[4]); scene.add(L); scene.add(L.target);
      cyl(0.09, 0.11, f[2], M(0x3c403c, null, { m: 0.6 }), f[0], f[2] / 2, f[1]);
      const head = box(0.7, 0.4, 0.45, M(0x2a2d2a, null, { m: 0.5 }), f[0], f[2], f[1]); head.lookAt(f[3], 0, f[4]);
      L.userData.lens = box(0.6, 0.3, 0.02, M(0x000000, null, { e: 0xfff0c0, ei: 0 }), 0, 0, 0.24, head);
      return L;
    });
    // two interior lights follow the player to the nearest lit rooms
    lights.pool = [0, 1].map(() => { const L = new THREE.PointLight(0xffd59a, 0, 12, 1.7); scene.add(L); return L; });
    W.LAMPS = [[-22, 2.6, 0], [7, 2.6 + UG_Y, -13], [18, 2.6 + UG_Y, -17], [15, 2.6 + UG_Y, -10], [21, 2.6 + UG_Y, -10], [-2, 2.4, 16.5], [-2, 5.3, 16.5], [20.5, 2.5, 16.5], [-15.5, 3.2, 14], [5, 2.6 + UG_Y, -8], [-21, 2.0, -16.6]];
    const cordM = M(0x111111), shadeM = M(0x2a3a28, null, { m: 0.4, side: THREE.DoubleSide });
    W.bulbs = W.LAMPS.map((p) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), M(0x222222, null, { e: 0xffd08a, ei: 0 })); b.position.set(p[0], p[1] + 0.2, p[2]); scene.add(b);
      cyl(0.008, 0.008, 0.7, cordM, p[0], p[1] + 0.62, p[2], 4); cyl(0.07, 0.26, 0.16, shadeM, p[0], p[1] + 0.3, p[2], 12);
      return b;
    });

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), M(0x6a7258, (() => { const t = EP.tex.make('ground').clone(); t.repeat.set(200, 200); t.needsUpdate = true; return t; })()));
    ground.rotation.x = -Math.PI / 2; scene.add(ground);
    const grav = EP.tex.make('asphalt').clone(); grav.repeat.set(18, 15); grav.needsUpdate = true;
    const yard = new THREE.Mesh(new THREE.PlaneGeometry(52, 44), M(0x6b675c, grav)); yard.rotation.x = -Math.PI / 2; yard.position.y = 0.01; scene.add(yard);
    const rt = EP.tex.make('asphalt').clone(); rt.repeat.set(2, 210); rt.needsUpdate = true;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 1100), M(0x55554f, rt)); road.rotation.x = -Math.PI / 2; road.position.set(ROAD_X, 0.02, 0); scene.add(road);
    const stop = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.4), M(0xa02a20)); stop.rotation.x = -Math.PI / 2; stop.position.set(ROAD_X, 0.035, -1.8); scene.add(stop);

    buildBooth(); buildBunker(); buildRadio(); buildGenerators(); buildGuardBarracks(); buildShop(); buildGrime(); buildLtHouse();
    buildFence(); buildLongWall(); buildRoadside(); buildTowers(); buildPath();
    if (EP.worldExtra) EP.worldExtra.build(W.api);
    if (EP.forest) EP.forest.build(W.api);
    buildLand(); buildGrove(); buildRain();
    flushInst();
    window.addEventListener('resize', resize);
  }
  function resize() { if (!renderer) return; renderer.setSize(window.innerWidth, window.innerHeight); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); }

  // ===== check room =====
  /* ===== age, dirt and wrongness: decals of leaks, mould, handprints, scratched tallies and scrawl on the base's
     walls and floors, and a few things left where they should not be. All visual, nothing networked. ===== */
  const decalTex = {};
  function dtex(kind) {
    if (decalTex[kind]) return decalTex[kind];
    const c = EP.tex.canvas(256, 256), g = c.getContext('2d'); g.clearRect(0, 0, 256, 256);
    const R = Math.random, blot = (x, y, r, col, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(' + col + ',' + a + ')'); gr.addColorStop(0.7, 'rgba(' + col + ',' + a * 0.6 + ')'); gr.addColorStop(1, 'rgba(' + col + ',0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
    if (kind === 'leak') { // brown water damage running down from the ceiling, with a dark tide line
      for (let i = 0; i < 12; i++) blot(128 + (R() - 0.5) * 120, 10 + R() * 40, 30 + R() * 40, '70,52,30', 0.35);
      for (let i = 0; i < 16; i++) { const x = 40 + R() * 176, len = 60 + R() * 190, w = 2 + R() * 9; const gr = g.createLinearGradient(0, 20, 0, len); gr.addColorStop(0, 'rgba(60,44,24,.55)'); gr.addColorStop(1, 'rgba(60,44,24,0)'); g.fillStyle = gr; g.fillRect(x, 20, w, len); }
      g.strokeStyle = 'rgba(40,28,14,.55)'; g.lineWidth = 2.5; g.beginPath(); for (let x = 20; x <= 236; x += 8) g.lineTo(x, 70 + Math.sin(x * 0.07) * 14 + R() * 8); g.stroke();
    } else if (kind === 'mould') {
      for (let i = 0; i < 40; i++) blot(128 + (R() - 0.5) * 150, 128 + (R() - 0.5) * 150, 6 + R() * 30, R() < 0.5 ? '20,26,14' : '36,44,22', 0.25 + R() * 0.35);
      for (let i = 0; i < 300; i++) { g.fillStyle = 'rgba(14,18,10,' + (0.3 + R() * 0.5) + ')'; g.fillRect(128 + (R() - 0.5) * 200 * R(), 128 + (R() - 0.5) * 200 * R(), 1.5, 1.5); }
    } else if (kind === 'hand') { // dark handprints dragged down the wall
      const hand = (x, y, s, a, rot) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.fillStyle = 'rgba(52,14,10,' + a + ')';
        g.beginPath(); g.ellipse(0, 0, 15, 18, 0, 0, 7); g.fill();
        [[-13, -20, -0.5, 13], [-5, -30, -0.15, 17], [4, -31, 0.05, 18], [12, -26, 0.25, 15], [18, -2, 0.9, 11]].forEach(([fx, fy, fr, fl]) => { g.save(); g.translate(fx, fy); g.rotate(fr); g.beginPath(); g.ellipse(0, -fl * 0.4, 3.6, fl * 0.62, 0, 0, 7); g.fill(); g.restore(); });
        g.restore(); };
      for (let i = 0; i < 3; i++) { const x = 60 + i * 62 + R() * 20, y = 60 + R() * 50, a = 0.55 + R() * 0.3; hand(x, y, 1 + R() * 0.2, a, (R() - 0.5) * 0.5);
        const gr = g.createLinearGradient(0, y + 10, 0, y + 120 + R() * 60); gr.addColorStop(0, 'rgba(52,14,10,' + a * 0.6 + ')'); gr.addColorStop(1, 'rgba(52,14,10,0)'); g.fillStyle = gr; for (let k = -2; k <= 2; k++) g.fillRect(x + k * 6 - 2, y + 10, 3.5, 170); }
    } else if (kind === 'tally') { // days counted, scratched into the paint with something sharp
      g.strokeStyle = 'rgba(214,206,186,.85)'; g.lineCap = 'round';
      let n = 0; for (let row = 0; row < 5; row++) for (let grp = 0; grp < 5; grp++) { if (n++ > 21) break; const ox = 18 + grp * 46, oy = 24 + row * 48;
        for (let k = 0; k < 4; k++) { g.lineWidth = 2 + R(); g.beginPath(); g.moveTo(ox + k * 8 + R() * 2, oy + R() * 3); g.lineTo(ox + k * 8 + (R() - 0.5) * 4, oy + 34 + R() * 4); g.stroke(); }
        g.lineWidth = 2.2; g.beginPath(); g.moveTo(ox - 4, oy + 28); g.lineTo(ox + 32, oy + 6); g.stroke(); }
      g.strokeStyle = 'rgba(30,24,18,.5)'; g.lineWidth = 1; g.stroke();
    } else if (kind.startsWith('scrawl:')) { // a few words scratched or smeared, hardly readable
      const txt = kind.slice(7).split('|'); g.font = 'bold 44px serif'; g.textAlign = 'center';
      txt.forEach((t, i) => { for (let k = 0; k < 3; k++) { g.fillStyle = k < 2 ? 'rgba(40,12,8,.45)' : 'rgba(30,8,6,.8)'; g.save(); g.translate(128 + (R() - 0.5) * 3, 90 + i * 60 + (R() - 0.5) * 3); g.rotate((R() - 0.5) * 0.08); g.scale(0.95 + R() * 0.1, 1.1); g.fillText(t, 0, 0); g.restore(); } });
      for (let i = 0; i < 8; i++) { const x = 30 + R() * 196, y = 100 + R() * 80; const gr = g.createLinearGradient(0, y, 0, y + 50); gr.addColorStop(0, 'rgba(36,10,6,.5)'); gr.addColorStop(1, 'rgba(36,10,6,0)'); g.fillStyle = gr; g.fillRect(x, y, 2.5, 50); }
    } else if (kind === 'floor') { // a dark old stain with a drag mark leading away
      for (let i = 0; i < 14; i++) blot(110 + (R() - 0.5) * 70, 120 + (R() - 0.5) * 70, 20 + R() * 34, '30,18,12', 0.3 + R() * 0.25);
      g.fillStyle = 'rgba(30,18,12,.28)'; for (let k = 0; k < 4; k++) g.fillRect(130, 104 + k * 9 + R() * 3, 120, 5);
    } else if (kind === 'crack') { // a hairline crack in a concrete wall, branching, with a little spalling
      g.lineCap = 'round'; const walk = (x, y, a, n, lw) => { for (let s = 0; s < n; s++) { g.strokeStyle = 'rgba(18,18,16,' + (0.55 + R() * 0.3) + ')'; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); a += (R() - 0.5) * 0.9; x += Math.cos(a) * (6 + R() * 9); y += Math.sin(a) * (6 + R() * 9); g.lineTo(x, y); g.stroke(); lw = Math.max(0.6, lw * 0.93); if (R() < 0.12 && n > 6) walk(x, y, a + (R() < 0.5 ? 0.9 : -0.9), (n / 2) | 0, lw * 0.8); } };
      walk(30 + R() * 40, 20 + R() * 40, 0.9 + R() * 0.4, 22, 2.4);
      for (let i = 0; i < 5; i++) blot(60 + R() * 140, 60 + R() * 140, 4 + R() * 6, '40,40,36', 0.25);
    } else if (kind === 'photo') { // an old family photograph, every face scratched out
      g.fillStyle = '#d8ccb0'; g.fillRect(16, 30, 224, 196); g.fillStyle = '#5a5244'; g.fillRect(28, 42, 200, 150);
      const gr = g.createLinearGradient(0, 42, 0, 192); gr.addColorStop(0, '#8a8270'); gr.addColorStop(1, '#4a4436'); g.fillStyle = gr; g.fillRect(28, 42, 200, 150);
      [[70, 0.95], [112, 1.1], [150, 0.7], [190, 1.0]].forEach(([x, s]) => { g.fillStyle = '#2e2a22'; g.beginPath(); g.ellipse(x, 192 - 58 * s, 18 * s, 50 * s, 0, 0, 7); g.fill(); g.fillStyle = '#b8a888'; g.beginPath(); g.arc(x, 192 - 118 * s, 13 * s, 0, 7); g.fill();
        g.strokeStyle = 'rgba(10,8,6,.95)'; g.lineWidth = 2; for (let k = 0; k < 14; k++) { g.beginPath(); g.moveTo(x - 15 * s + R() * 6, 192 - 130 * s + R() * 24 * s); g.lineTo(x + 15 * s - R() * 6, 192 - 130 * s + R() * 24 * s); g.stroke(); } });
      g.fillStyle = 'rgba(80,60,30,.25)'; g.fillRect(16, 30, 224, 196);
    }
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; decalTex[kind] = t; return t;
  }
  function decal(kind, w, h, x, y, z, ry, op, floor) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: dtex(kind), transparent: true, opacity: op == null ? 1 : op, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.set(x, y, z); if (floor) { m.rotation.x = -Math.PI / 2; m.rotation.z = ry || 0; } else m.rotation.y = ry || 0; m.renderOrder = 1; scene.add(m); return m;
  }
  function buildGrime() {
    const B = BOOTH, G = GBARR, S = SHOP, Rr = RADIO, PI = Math.PI;
    // inside, everything is kept tidy (Julian): only a few cracks in the concrete walls here and there, a tally scratched by a bunk
    decal('crack', 0.9, 0.9, B.minX + 0.135, 2.1, -3.0, PI / 2, 0.85); decal('crack', 0.7, 0.7, B.minX + 0.6, 0.6, B.minZ + 0.135, 0, 0.8); decal('crack', 0.8, 0.8, B.maxX - 1.2, 2.3, B.maxZ - 0.135, PI, 0.8);
    decal('crack', 0.9, 0.9, G.maxX - 0.135, 2.0, 18.6, -PI / 2, 0.85); decal('crack', 0.7, 0.7, 21.8, 0.7, G.maxZ - 0.135, PI, 0.8);
    decal('tally', 0.55, 0.55, G.maxX - 0.135, 1.75, 15.1, -PI / 2, 0.75);
    decal('photo', 0.26, 0.26, G.minX + 0.135, 1.6, 18.8, PI / 2, 1);
    // outside walls: rust and rain streaks, mould at the foot
    decal('leak', 3.2, 2.6, B.minX - 0.135, 1.6, -1.5, -PI / 2, 0.85); decal('leak', 2.4, 2.4, G.maxX + 0.135, 1.5, 15.5, PI / 2, 0.85); decal('mould', 2.2, 1.4, G.maxX + 0.135, 0.6, 18.4, PI / 2, 0.9);
    decal('crack', 1.2, 1.2, B.minX - 0.135, 0.9, 3.0, -PI / 2, 0.9);
    // a chair turned to face the corner of the barracks, as if someone was made to sit there
    { const ch = new THREE.Group(), wm = M(0x4a3a28, EP.tex.make('planks')); ch.position.set(23.35, 0, 19.35); ch.rotation.y = PI * 0.25 + PI; scene.add(ch);
      box(0.44, 0.04, 0.42, wm, 0, 0.46, 0, ch); box(0.44, 0.5, 0.04, wm, 0, 0.73, -0.2, ch);
      [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(([x, z]) => box(0.035, 0.46, 0.035, wm, x, 0.23, z, ch));
      addCol(23.05, 23.7, 19.05, 19.7, 'furn'); }
    // a pair of boots set neatly side by side, toes to the wall, in the booth's back corner
    { const bm = M(0x141210, null, { r: 0.5 }); [-0.09, 0.09].forEach((dx) => { box(0.1, 0.3, 0.12, bm, -25.62 + dx, 0.15, -4.62); box(0.1, 0.08, 0.26, bm, -25.62 + dx, 0.04, -4.69); }); }
    // a stopped wall clock in the barracks, hands at 3:17
    { const cg = new THREE.Group(); cg.position.set(G.minX + 0.14, 2.15, 18.0); cg.rotation.y = PI / 2; scene.add(cg);
      cyl(0.16, 0.16, 0.04, M(0x2a2620), 0, 0, 0, 16, cg).rotation.x = PI / 2; const face = cyl(0.14, 0.14, 0.01, M(0xd8ccb0), 0, 0, 0.022, 16, cg); face.rotation.x = PI / 2;
      const hm = M(0x111111); const hh = box(0.012, 0.08, 0.005, hm, 0, 0, 0.03, cg); hh.geometry.translate(0, 0.04, 0); hh.rotation.z = -(3 + 17 / 60) / 12 * PI * 2; const mh = box(0.008, 0.12, 0.005, hm, 0, 0, 0.032, cg); mh.geometry.translate(0, 0.06, 0); mh.rotation.z = -17 / 60 * PI * 2; }
  }
  /* lamps that do not quite work: the barracks bulb stutters in bursts, the booth's dips now and then */
  const FLICK = { 7: { every: [3, 9], burst: [0.3, 1.4], t: 4, b: 0, v: 1 }, 0: { every: [18, 40], burst: [0.08, 0.2], t: 25, b: 0, v: 1 }, 8: { every: [7, 16], burst: [0.15, 0.6], t: 9, b: 0, v: 1 } };
  function updateFlicker(dt) {
    for (const k in FLICK) { const f = FLICK[k];
      if (f.b > 0) { f.b -= dt; f.v = Math.random() < 0.45 ? 0.04 + Math.random() * 0.2 : 0.7 + Math.random() * 0.3; if (f.b <= 0) f.v = 1; }
      else { f.t -= dt; f.v = EP.damp(f.v, 0.92 + Math.sin(blink * 50) * 0.04, 10, dt); if (f.t <= 0) { f.t = f.every[0] + Math.random() * (f.every[1] - f.every[0]); f.b = f.burst[0] + Math.random() * (f.burst[1] - f.burst[0]); } } }
  }
  const flickOf = (i) => (FLICK[i] ? FLICK[i].v : 1);
  /* ===== the lieutenant's hut (Julian): a small plank house in the south-west corner of the yard, where Lt. Sokolov
     sleeps and writes when he is not out with you. A cot, a desk under the window, a stove, papers everywhere. ===== */
  const LTH = { minX: -23.5, maxX: -18.5, minZ: -19.5, maxZ: -14.5 };
  W.LTH = LTH;
  function buildLtHouse() {
    const L = LTH, h = 2.6, th = 0.16, cxh = (L.minX + L.maxX) / 2, czh = (L.minZ + L.maxZ) / 2;
    const plank = M(0x5e4a34, EP.tex.make('planks')), plankD = M(0x4a3a28, EP.tex.make('planks')), dark = M(0x2a2018, EP.tex.make('planks'));
    // a low concrete footing, then the walls: the door on the north side facing the yard, a window by the desk (east), one by the cot (west), one at the back
    box(L.maxX - L.minX + 0.3, 0.18, L.maxZ - L.minZ + 0.3, M(0x5a5850, EP.tex.make('concrete')), cxh, 0.09, czh);
    wallZ(L.maxZ, L.minX, L.maxX, h, th, plank, [DOOR(-21.7, -20.6), WIN(-20.0, -19.1)]);
    wallZ(L.minZ, L.minX, L.maxX, h, th, plank, [WIN(-21.6, -20.6)]);
    wallX(L.minX, L.minZ, L.maxZ, h, th, plank, [WIN(-17.6, -16.7)]);
    wallX(L.maxX, L.minZ, L.maxZ, h, th, plank, [WIN(-17.6, -16.4)]);
    // corner posts and a gabled roof of dark boards, the ridge running east-west, with a tin stove pipe
    [[L.minX, L.minZ], [L.maxX, L.minZ], [L.minX, L.maxZ], [L.maxX, L.maxZ]].forEach(([x, z]) => box(0.2, h + 0.05, 0.2, dark, x, h / 2, z));
    const rise = 1.0, half = (L.maxZ - L.minZ) / 2 + 0.45, sl = Math.atan2(rise, half), rl = Math.hypot(rise, half);
    [-1, 1].forEach((sd) => { const r = box(L.maxX - L.minX + 0.7, 0.1, rl, dark, cxh, h + rise / 2, czh + sd * half / 2); r.rotation.x = sd * sl; });
    [L.minX, L.maxX].forEach((x) => { const sh = new THREE.Shape(); sh.moveTo(-half + 0.45, 0); sh.lineTo(half - 0.45, 0); sh.lineTo(0, rise * (half - 0.45) / half); sh.lineTo(-half + 0.45, 0); const gm = new THREE.Mesh(new THREE.ShapeGeometry(sh), plankD); gm.material.side = THREE.DoubleSide; gm.position.set(x, h, czh); gm.rotation.y = Math.PI / 2; scene.add(gm); });
    cyl(0.07, 0.07, 1.4, M(0x3a3632, null, { m: 0.6, r: 0.5 }), -19.2, h + 0.9, -18.6, 8);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(L.maxX - L.minX, L.maxZ - L.minZ), M(0xffffff, EP.tex.make('planks'))); fl.rotation.x = -Math.PI / 2; fl.position.set(cxh, 0.19, czh); scene.add(fl);
    box(L.maxX - L.minX, 0.05, L.maxZ - L.minZ, plankD, cxh, h - 0.03, czh); // ceiling boards
    makeDoor('ltdoor', 'the lieutenant\'s door', -21.7, L.maxZ, 1.1, 'x', 1, -1.6, M(0x4a3a28, EP.tex.make('planks')));
    plane(0.5, 0.2, M(0xffffff, EP.tex.sign(['Лейтенант', 'Lt. Sokolov'], { bg: '#d8ccb0', border: '#3a2a1a', size: 56, size2: 40, gap: 52, w: 384, h: 150 })), -20.4, 2.1, L.maxZ + 0.09, 0);
    // the cot along the west wall: an iron frame, a grey blanket, a flat pillow
    const iron = M(0x2a2c2a, null, { m: 0.6, r: 0.5 });
    box(0.85, 0.05, 1.95, iron, -22.95, 0.55, -17.9); [[-0.4, -0.95], [0.4, -0.95], [-0.4, 0.95], [0.4, 0.95]].forEach(([dx, dz]) => cyl(0.02, 0.02, 0.42, iron, -22.95 + dx, 0.38, -17.9 + dz, 5));
    box(0.82, 0.12, 1.9, M(0x6a6a60, null, { r: 0.95 }), -22.95, 0.63, -17.9); box(0.84, 0.06, 1.2, M(0x4a4e44, null, { r: 0.95 }), -22.95, 0.71, -17.5); box(0.55, 0.1, 0.32, M(0xc8c4b4, null, { r: 0.9 }), -22.95, 0.74, -18.65);
    addCol(-23.4, -22.5, -18.9, -16.9, 'furn');
    // the desk under the east window: papers in heaps, an open ledger, an ink bottle, a lamp; a chair turned to it
    box(0.8, 0.05, 1.4, plankD, -19.05, 0.95, -17.0); [[-0.35, -0.65], [0.35, -0.65], [-0.35, 0.65], [0.35, 0.65]].forEach(([dx, dz]) => box(0.05, 0.75, 0.05, plankD, -19.05 + dx, 0.56, -17.0 + dz));
    addCol(-19.5, -18.6, -17.75, -16.25, 'furn');
    const paper = M(0xe0d8c0, null, { r: 0.95 }), paper2 = M(0xc8bea4, null, { r: 0.95 });
    for (let k = 0; k < 6; k++) { const p = box(0.21, 0.004, 0.3, k % 2 ? paper : paper2, -19.1 + (Math.random() - 0.5) * 0.4, 0.98 + k * 0.004, -17.0 + (Math.random() - 0.5) * 0.9); p.rotation.y = (Math.random() - 0.5) * 0.8; }
    [[-18.85, -16.5], [-18.85, -17.55]].forEach(([x, z]) => { for (let k = 0; k < 14; k++) box(0.21, 0.004, 0.3, k % 3 ? paper : paper2, x, 0.98 + k * 0.006, z).rotation.y = (Math.random() - 0.5) * 0.15; });
    box(0.32, 0.02, 0.46, M(0x3a2418), -19.2, 0.985, -17.0); box(0.3, 0.004, 0.42, paper, -19.2, 0.998, -17.0); // the open ledger he writes in
    cyl(0.03, 0.035, 0.06, M(0x101418, null, { r: 0.1, m: 0.2 }), -18.85, 1.01, -17.3, 8);
    { const lm = M(0x2b4a33, null, { m: 0.4 }); cyl(0.07, 0.08, 0.03, lm, -18.8, 0.99, -17.65, 10); cyl(0.01, 0.01, 0.35, lm, -18.8, 1.16, -17.65, 4); const sh2 = cyl(0.04, 0.1, 0.1, lm, -18.85, 1.33, -17.6, 10); sh2.rotation.z = 0.4;
      W.ltLamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0x222222, null, { e: 0xffc070, ei: 0 })); W.ltLamp.position.set(-18.87, 1.29, -17.6); scene.add(W.ltLamp); }
    W.ltChair = new THREE.Group(); W.ltChair.position.set(-19.75, 0.19, -17.0); W.ltChair.rotation.y = Math.PI / 2; scene.add(W.ltChair);
    box(0.42, 0.04, 0.42, plankD, 0, 0.45, 0, W.ltChair); box(0.42, 0.5, 0.04, plankD, 0, 0.72, -0.2, W.ltChair); [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([x, z]) => box(0.035, 0.45, 0.035, plankD, x, 0.225, z, W.ltChair));
    // crumpled pages on the floor round the desk, and pages pinned all over the wall beside it, too many of them
    for (let k = 0; k < 9; k++) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.05 + Math.random() * 0.03, 0), paper); c.position.set(-19.4 - Math.random() * 1.1, 0.23, -17.0 + (Math.random() - 0.5) * 1.6); c.rotation.set(Math.random() * 3, Math.random() * 3, 0); scene.add(c); }
    for (let k = 0; k < 16; k++) { const p = plane(0.2, 0.28, k % 4 ? paper : paper2, -19.4 + (k % 4) * 0.25 - 0.2, 1.3 + Math.floor(k / 4) * 0.3 + (Math.random() - 0.5) * 0.06, L.minZ + 0.09 + k * 0.0005, 0); p.rotation.z = (Math.random() - 0.5) * 0.25; }
    // a small iron stove in the back corner, a shelf of files, his greatcoat and cap on a hook by the door
    box(0.5, 0.7, 0.5, M(0x1c1c1a, null, { m: 0.5, r: 0.6 }), -19.2, 0.54, -18.85); addCol(-19.45, -18.95, -19.1, -18.6, 'furn');
    box(0.25, 0.04, 1.2, plankD, -23.3, 1.7, -15.6); for (let k = 0; k < 7; k++) box(0.2, 0.28, 0.06, M([0x3a4a2a, 0x5a3a24, 0x2a3a4a][k % 3]), -23.3, 1.86, -16.1 + k * 0.13);
    box(0.05, 0.05, 0.12, dark, -22.3, 1.8, L.maxZ - 0.12); box(0.36, 1.0, 0.1, M(0x5a6250, null, { r: 0.9 }), -22.3, 1.25, L.maxZ - 0.16); cyl(0.13, 0.13, 0.08, M(0x5a6250), -22.3, 1.92, L.maxZ - 0.2, 12);
    decal('leak', 1.4, 1.6, L.minX - 0.09, 1.6, -16.0, -Math.PI / 2, 0.8); decal('mould', 1.2, 0.8, L.maxX + 0.09, 0.4, -18.5, Math.PI / 2, 0.8);
  }
  function buildBooth() {
    const conc = M(0x7a7c74, EP.tex.make('concrete')), paper = M(0xffffff, EP.tex.make('wallpaper')), B = BOOTH, h = 3.0, th = 0.25;
    wallX(B.minX, B.minZ, B.maxZ, h, th, conc, [{ a: -1.4, b: 1.4, y0: 0.95, y1: 2.15 }]);
    wallX(B.maxX, B.minZ, B.maxZ, h, th, conc, [DOOR(2.6, 3.7)]);
    wallZ(B.minZ, B.minX, B.maxX, h, th, conc, [WIN(-21, -19.6)]);
    wallZ(B.maxZ, B.minX, B.maxX, h, th, conc);
    plane(7.5, h, paper, -22, h / 2, B.maxZ - 0.13, Math.PI); plane(7.5, h, paper, -22, h / 2, B.minZ + 0.13, 0);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 10), M(0xffffff, EP.tex.make('tiles'))); fl.rotation.x = -Math.PI / 2; fl.position.set(-22, 0.03, 0); scene.add(fl);
    box(8.6, 0.25, 10.6, conc, -22, h + 0.12, 0); box(8.9, 0.08, 10.9, M(0x2c2f2b, EP.tex.make('metal')), -22, h + 0.29, 0);
    plane(4, 1, M(0xffffff, EP.tex.sign(['POST 9', 'SANITARY CONTROL · PRESENT DOCUMENTS'], { size2: 30 })), B.minX - 0.14, 2.65, 0, -Math.PI / 2);
    // thick glass barrier, crack overlay and the steel shutter outside
    W.windowGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.2, 2.8), M(0x9fb4a8, null, { t: true, op: 0.16, r: 0.05, m: 0.3, dw: false }));
    W.windowGlass.position.set(B.minX - 0.02, 1.55, 0); scene.add(W.windowGlass);
    W.windowCracks = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.2), new THREE.MeshBasicMaterial({ map: crackTex(), transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
    W.windowCracks.position.set(B.minX + 0.005, 1.55, 0); W.windowCracks.rotation.y = Math.PI / 2; W.windowCracks.visible = false; scene.add(W.windowCracks);
    box(0.3, 0.35, 3.2, M(0x3a3d3a, EP.tex.make('metal'), { m: 0.6 }), B.minX - 0.2, 2.35, 0); // shutter housing
    W.shutter = box(0.06, 1.3, 2.95, M(0x5a5e58, EP.tex.make('metal'), { m: 0.7, r: 0.45 }), B.minX - 0.2, 2.9, 0); W.shutter.userData.t = 0;
    // shutter lever left of the window, conditions sheet right of it, reference further right
    const lb = box(0.12, 0.5, 0.3, M(0x3a3d3a, null, { m: 0.6 }), B.minX + 0.18, 1.35, -3.3);
    void lb;
    const lp = new THREE.Group(); lp.position.set(B.minX + 0.28, 1.35, -3.3); scene.add(lp);
    box(0.035, 0.38, 0.035, W.leverMats().m, 0, 0.19, 0, lp); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), W.leverMats().tip); kn.position.y = 0.38; lp.add(kn);
    W.shutterLever = lp;
    plane(0.5, 0.3, M(0xffffff, EP.tex.sign(['SHUTTER'], { size: 90, w: 384, h: 200, bg: '#d9b42a', border: '#111' })), B.minX + 0.14, 1.85, -3.3, Math.PI / 2);
    interact.push({ id: 'shutterlever', x: B.minX + 0.35, y: 1.4, z: -3.3, r: 1.6, label: () => EP.game.shutterLabel(), use: () => EP.bus.emit('shutter') });
    plane(0.6, 0.8, M(0xffffff, condTex()), B.minX + 0.14, 1.55, 3.25, Math.PI / 2);
    interact.push({ id: 'conditions', x: B.minX + 0.35, y: 1.5, z: 3.25, r: 1.6, label: () => 'Read the conditions sheet', use: () => EP.bus.emit('rulebook') });
    plane(0.55, 0.75, M(0xffffff, EP.tex.sign(['REFERENCE', 'VALID REASONS'], { bg: '#e6dcc3', border: '#203a20', size: 52, size2: 28, gap: 64, w: 384, h: 512 })), B.minX + 0.14, 1.55, 4.3, Math.PI / 2);
    interact.push({ id: 'refsheet', x: B.minX + 0.35, y: 1.5, z: 4.3, r: 1.5, label: () => 'Read the reference sheet (valid reasons)', use: () => EP.bus.emit('refsheet') });
    // desk under the window
    const wood = M(0x5a432c, EP.tex.make('planks'));
    box(0.5, 0.06, 2.6, M(0x6a6a62, null, { m: 0.6 }), B.minX - 0.35, 0.97, 0);
    box(1.3, 0.07, 5.0, wood, -25.2, 0.82, 0); box(0.06, 0.8, 5.0, wood, -24.58, 0.4, 0);
    box(0.5, 0.02, 1.9, M(0x3a3226), -25.55, 0.865, 0);
    addCol(-25.9, -24.5, -2.55, 2.55, 'furn');
    const lampM = M(0x2b4a33, null, { m: 0.4 });
    cyl(0.08, 0.1, 0.03, lampM, -25.65, 0.87, 2.35); cyl(0.01, 0.01, 0.42, lampM, -25.65, 1.07, 2.35).rotation.z = 0.3; cyl(0.04, 0.12, 0.12, lampM, -25.55, 1.27, 2.35).rotation.z = -0.6;
    // desk items (moved and animated by the game)
    const S = W.SLOTS, I = {};
    // the case file: a back board with the papers on it and a cover on a hinge along the left edge, so it can open
    I.folder = (() => {
      const g = new THREE.Group(), tan = M(0x2c1a0b, null, { r: 1 });
      box(0.36, 0.022, 0.48, M(0x24150a, null, { r: 1 }), 0, -0.016, 0, g); box(0.372, 0.012, 0.492, M(0x1a0f06, null, { r: 1 }), 0, -0.016, 0, g); /* a thick padded back, its edge rounded over */ const stack = box(0.3, 0.004, 0.42, M(0xe6dcc3), 0.0, -0.003, 0.0, g);
      const piv = new THREE.Group(); piv.position.set(-0.18, 0, 0); g.add(piv);
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.016, 0.48), [tan, tan, new THREE.MeshStandardMaterial({ map: folderTex(), roughness: 0.9 }), tan, tan, tan]); cover.position.set(0.18, 0.008, 0); piv.add(cover); { const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.48, 10), tan); spine.rotation.x = Math.PI / 2; spine.position.set(0, -0.004, 0); piv.add(spine); }
      g.userData.cover = cover; g.userData.coverPiv = piv; g.userData.stack = stack; scene.add(g); return g;
    })();
    // the spare folder (a second, empty one can wait on the desk)
    I.folder2 = (() => { const g = new THREE.Group(); box(0.36, 0.034, 0.48, M(0x2c1a0b, null, { r: 1 }), 0, 0, 0, g); box(0.372, 0.018, 0.492, M(0x1a0f06, null, { r: 1 }), 0, 0, 0, g); box(0.2, 0.002, 0.05, M(0xd8c8a0), 0, 0.018, -0.17, g); scene.add(g); g.visible = false; return g; })();
    const nb = (col) => { const g = new THREE.Group(); box(0.26, 0.012, 0.36, M(0x2e1c0c), 0, 0, 0, g); const pages = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.3), new THREE.MeshStandardMaterial({ map: null, color: 0xf0ece0, roughness: 0.9 })); pages.position.set(0, 0.012, 0.015); g.add(pages); g.userData.pages = pages; box(0.1, 0.022, 0.04, M(col, null, { m: 0.7 }), 0, 0.02, -0.16, g); scene.add(g); return g; };
    I.nb1 = nb(0x8a8a8a); I.nb2 = nb(0x8a2a1a); I.nb3 = nb(0x2a5a9a);
    // a printed tag along the top of each clipboard: which notebook it is, readable before you pick it up
    [[I.nb1, 'PAPERS', '#4a4a4a'], [I.nb2, 'BODY EXAM', '#8a2a1a'], [I.nb3, 'VITALS', '#2a5a9a']].forEach(([g, t, c]) => {
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.06), M(0xffffff, EP.tex.sign([t], { bg: c, fg: '#f2eee2', border: '#1d1a14', size: 64, w: 512, h: 128 })));
      tag.rotation.x = -Math.PI / 2; tag.position.set(0, 0.035, 0.185); g.add(tag); });
    // the scanner (issued on day 3): a squat grey box with a green screen, the radiation reader and the thermometer
    {
      const mg = new THREE.Group(); mg.position.set(-25.56, 0.875, -2.2); mg.rotation.y = Math.PI / 2; scene.add(mg); mg.visible = false;
      const grey = M(0xb8b4a4, null, { r: 0.6 }), dark = M(0x2a2c28, null, { r: 0.5 });
      box(0.34, 0.24, 0.24, grey, 0, 0.12, 0, mg); box(0.3, 0.2, 0.02, dark, 0, 0.13, 0.115, mg);
      const cv = EP.tex.canvas(256, 160), tex = new THREE.CanvasTexture(cv);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.17), new THREE.MeshBasicMaterial({ map: tex })); scr.position.set(0, 0.13, 0.127); mg.add(scr);
      [-0.1, -0.04].forEach((x) => cyl(0.012, 0.012, 0.02, M(0x8a1a12), x, 0.03, 0.125, 8, mg).rotation.x = Math.PI / 2);
      box(0.05, 0.03, 0.08, dark, 0.12, 0.015, 0.2, mg); cyl(0.004, 0.004, 0.16, dark, 0.12, 0.02, 0.15, 4, mg).rotation.x = Math.PI / 2;
      // beside it: a yellow radiation reader with its probe, and a white thermometer gun
      { const yel = M(0xd9b42a, null, { r: 0.5 }); box(0.16, 0.1, 0.11, yel, -0.3, 0.05, 0.02, mg); box(0.1, 0.05, 0.005, M(0x1a1a14), -0.3, 0.07, 0.077, mg); cyl(0.022, 0.022, 0.16, M(0x6a6a62, null, { m: 0.6 }), -0.42, 0.025, 0.06, 10, mg).rotation.z = Math.PI / 2; box(0.04, 0.012, 0.02, M(0xffffff), -0.3, 0.103, 0.0, mg);
        const tg = new THREE.Group(); tg.position.set(0.3, 0.0, 0.05); tg.rotation.y = -0.4; mg.add(tg); const wh = M(0xe8e6de, null, { r: 0.4 }); box(0.05, 0.05, 0.14, wh, 0, 0.06, 0, tg); box(0.035, 0.09, 0.04, wh, 0, 0.02, -0.05, tg).rotation.x = 0.3; box(0.03, 0.02, 0.005, M(0x2a4a8a), 0, 0.075, -0.071, tg); }
      mg.userData = { canvas: cv, tex };
      W.vitalsMon = mg;
    }
    I.id = (() => { const g = new THREE.Group(); box(0.11, 0.008, 0.15, M(0x7a2a1a), 0, 0, 0, g); box(0.07, 0.003, 0.03, M(0xc9a227, null, { m: 0.6 }), 0, 0.005, -0.03, g); scene.add(g); return g; })();
    I.paper = (() => { const g = new THREE.Group(); box(0.21, 0.003, 0.29, M(0xd7dfc9), 0, 0, 0, g); box(0.15, 0.001, 0.02, M(0x3a3a3a), 0, 0.003, -0.1, g); scene.add(g); return g; })();
    W.deskItems = I;
    // marker cup with three markers
    const cup = cyl(0.05, 0.045, 0.1, M(0x2a2a2a, null, { m: 0.5 }), S.cup[0], S.cup[1] + 0.05, S.cup[2], 10);
    void cup;
    W.markers = {};
    [['g', 0x2f9a3a, -0.022], ['y', 0xd9b42a, 0], ['r', 0xb3241b, 0.022]].forEach(([k, col, dz]) => {
      const g = new THREE.Group(); const body = cyl(0.011, 0.011, 0.14, M(0xe8e4d8), 0, 0, 0, 8, g); void body; cyl(0.012, 0.012, 0.04, M(col), 0, 0.075, 0, 8, g); cyl(0.005, 0.009, 0.02, M(col), 0, -0.08, 0, 6, g);
      g.userData.home = [S.cup[0] + 0.0, S.cup[1] + 0.12, S.cup[2] + dz]; g.position.set(...g.userData.home); g.rotation.z = 0.12; scene.add(g); W.markers[k] = g;
      interact.push({ id: 'marker:' + k, x: g.userData.home[0], y: 1.0, z: g.userData.home[2], r: 2.2, dot: 0.5, cond: () => EP.game.markerAvailable(k), label: () => 'Take the ' + { g: 'green (pass)', y: 'yellow (quarantine)', r: 'red (kill)' }[k] + ' marker', use: () => EP.bus.emit('marker', k) });
    });
    // filing cabinet with the drawer of fresh folders and spare notebooks
    const cab = new THREE.Group(); cab.position.set(...S.cabinet); scene.add(cab);
    box(0.8, 1.3, 0.6, M(0x4a5a4a, EP.tex.make('metal'), { m: 0.5 }), 0, 0.65, 0, cab);
    const drawer = new THREE.Group(); cab.add(drawer); drawer.position.set(0, 0.95, 0.0);
    box(0.72, 0.32, 0.56, M(0x56685a, EP.tex.make('metal'), { m: 0.5 }), 0, 0, 0.03, drawer); box(0.2, 0.03, 0.04, M(0xb0a070, null, { m: 0.8 }), 0, 0, 0.33, drawer);
    for (let k = 0; k < 5; k++) box(0.6, 0.25, 0.03, M(k % 2 ? 0x2c1a0b : 0x24150a, null, { r: 1 }), 0, 0.02, -0.2 + k * 0.08, drawer);
    box(0.72, 0.32, 0.02, M(0x56685a, null, { m: 0.5 }), 0, 0.45 - 0.95 + 0.0, 0.31, cab);
    W.drawer = drawer; drawer.userData.t = 0;
    addCol(-25.8, -25.0, -4.75, -4.15, 'furn');
    interact.push({ id: 'filing', x: S.cabinet[0], y: 0.95, z: S.cabinet[2] + 0.4, r: 1.5, label: () => EP.game.cabinetLabel(), use: () => EP.bus.emit('drawer') });
    /* the clipboard drawer (Julian): a second, lower cabinet beside the filing cabinet, fresh clipboards at 2 coins */
    { const cb = new THREE.Group(); cb.position.set(-24.55, 0, -4.45); scene.add(cb);
      box(0.66, 1.0, 0.58, M(0x4e5648, EP.tex.make('metal'), { m: 0.5 }), 0, 0.5, 0, cb);
      const dr = new THREE.Group(); cb.add(dr); dr.position.set(0, 0.74, 0);
      box(0.6, 0.3, 0.54, M(0x5a6452, EP.tex.make('metal'), { m: 0.5 }), 0, 0, 0.03, dr); box(0.18, 0.03, 0.04, M(0xb0a070, null, { m: 0.8 }), 0, 0, 0.31, dr);
      for (let k = 0; k < 4; k++) { box(0.42, 0.012, 0.3, M(0x3a2412, null, { r: 1 }), 0, -0.1 + k * 0.028, 0.02, dr); box(0.36, 0.006, 0.26, M(0xf0ece0), 0, -0.092 + k * 0.028, 0.03, dr); box(0.06, 0.02, 0.03, M(0x9a9a98, null, { m: 0.8 }), 0, -0.088 + k * 0.028, -0.12, dr); }
      box(0.6, 0.3, 0.02, M(0x5a6452, null, { m: 0.5 }), 0, 0.36, 0.3, cb);
      plane(0.44, 0.11, M(0xffffff, EP.tex.sign(['CLIPBOARDS · 2 COINS'], { bg: '#d7cfb4', border: '#203a20', size: 44 })), -24.55, 0.94, -4.13, 0);
      W.clipDrawer = dr; dr.userData.t = 0;
      addCol(-24.88, -24.22, -4.75, -4.15, 'furn');
      interact.push({ id: 'clipdrawer', x: -24.55, y: 0.75, z: -4.05, r: 1.5, label: () => (EP.game.clipLabel ? EP.game.clipLabel() : 'Clipboard drawer'), use: () => EP.bus.emit('clipdrawer') });
    }
    // the bin beside the main desk, for used-up clipboards
    { const bx = -25.0, bz = 2.95, bin = M(0x3c4038, EP.tex.make('metal'), { m: 0.55 });
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.5, 14, 1, true), bin); can.position.set(bx, 0.25, bz); scene.add(can);
      const inside = new THREE.Mesh(new THREE.CircleGeometry(0.17, 14), M(0x141412)); inside.rotation.x = -Math.PI / 2; inside.position.set(bx, 0.03, bz); scene.add(inside);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 6, 18), bin); rim.rotation.x = Math.PI / 2; rim.position.set(bx, 0.5, bz); scene.add(rim);
      W.binPos = [bx, 0.5, bz]; addCol(bx - 0.2, bx + 0.2, bz - 0.2, bz + 0.2, 'furn');
      interact.push({ id: 'clipbin', x: bx, y: 0.45, z: bz, r: 1.8, cond: () => !!(EP.game.heldEmptyClip && EP.game.heldEmptyClip()), label: () => 'Throw the used-up clipboard in the bin', use: () => EP.bus.emit('clipbin') });
    }
    // directives board on the north wall
    plane(1.4, 1.0, M(0xffffff, EP.tex.sign(['DIRECTIVES', 'READ BEFORE EVERY SHIFT'], { bg: '#d7cfb4', border: '#203a20', size: 52, size2: 26, gap: 64 })), -22.6, 1.7, B.minZ + 0.15, 0);
    interact.push({ id: 'rules', x: -22.6, y: 1.6, z: B.minZ + 0.35, r: 1.6, label: () => 'Read the directives', use: () => EP.bus.emit('rulebook') });
    const cm = M(0x3b3428);
    box(0.45, 0.05, 0.45, cm, -24.0, 0.48, 0); box(0.05, 0.5, 0.45, cm, -23.78, 0.75, 0);
    // side desk with hammer and baton
    box(2.6, 0.06, 0.8, wood, -22.5, 0.8, 4.4); [[-23.7, 4.1], [-21.3, 4.1], [-23.7, 4.7], [-21.3, 4.7]].forEach((p) => cyl(0.03, 0.03, 0.8, cm, p[0], 0.4, p[1], 6));
    addCol(-23.8, -21.2, 3.95, 4.85, 'furn');
    const hammer = new THREE.Group(); hammer.position.set(-23.1, 0.86, 4.35); scene.add(hammer);
    cyl(0.017, 0.02, 0.34, M(0x6a4424), 0, 0, 0, 8, hammer).rotation.x = Math.PI / 2;
    box(0.13, 0.04, 0.045, M(0x3a3d3a, null, { m: 0.85, r: 0.35 }), 0.02, 0, -0.18, hammer);
    const baton = new THREE.Group(); baton.position.set(-22.0, 0.86, 4.35); scene.add(baton);
    cyl(0.016, 0.02, 0.5, M(0x2a2c2e, null, { m: 0.85, r: 0.3 }), 0, 0, 0, 8, baton).rotation.x = Math.PI / 2;
    cyl(0.024, 0.024, 0.14, M(0x111111), 0, 0, 0.2, 8, baton).rotation.x = Math.PI / 2;
    W.tools = { hammer, baton };
    // the cash machine on the north wall: each right decision's pay drops into its tray and has to be taken out by hand
    { const g = new THREE.Group(); g.position.set(-24.7, 0, 4.72); g.rotation.y = Math.PI; scene.add(g);
      const body = M(0x5a6064, EP.tex.make('metal'), { m: 0.6, r: 0.4 }), dk = M(0x1c1e20, null, { m: 0.5 });
      box(0.7, 1.55, 0.45, body, 0, 0.775, 0, g); box(0.62, 0.36, 0.02, M(0x0a1a10, null, { e: 0x1a6a3a, ei: 0.7 }), 0, 1.25, 0.23, g);
      box(0.4, 0.04, 0.03, dk, 0, 0.98, 0.235, g); box(0.5, 0.14, 0.24, dk, 0, 0.62, 0.32, g); box(0.46, 0.02, 0.2, M(0x2a2c2e), 0, 0.555, 0.33, g);
      for (let k = 0; k < 9; k++) box(0.05, 0.035, 0.02, M(0x8a8e90, null, { m: 0.6 }), -0.07 + (k % 3) * 0.07, 0.86 - Math.floor(k / 3) * 0.045, 0.235, g);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M(0x111111, null, { e: 0x1a3a1a, ei: 1.2 })); lamp.position.set(0.26, 1.48, 0.23); g.add(lamp);
      /* pay coupons: printed paper talons (15 coins each) that drop into the tray, a real little 3D slip each */
      const cTex = EP.tex.sign(['ТАЛОН · 15', 'POST 9 PAY COUPON'], { bg: '#e9e0c4', fg: '#3a2a1a', border: '#8a2a1a', size: 46, size2: 20, gap: 46, w: 256, h: 128 });
      const paper = M(0xe9e0c4, null, { r: 0.85 }), cTop = M(0xffffff, cTex, { r: 0.8 });
      W.couponMats = [paper, paper, cTop, paper, paper, paper];
      const notes = []; for (let k = 0; k < 8; k++) { const nm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.005, 0.08), W.couponMats); nm.position.set(-0.12 + (k % 4) * 0.08, 0.695 + Math.floor(k / 4) * 0.007 + (k % 4) * 0.0015, 0.32 + ((k * 7) % 3 - 1) * 0.02); /* lying on the tray where you can see them */ g.add(nm); nm.rotation.y = (k * 0.7) % 0.6 - 0.3; nm.visible = false; notes.push(nm); }
      plane(0.6, 0.14, M(0xffffff, EP.tex.sign(['CASH'], { bg: '#1a1c1e', fg: '#9adf9a', size: 80, w: 256, h: 64 })), -24.7, 1.66, 4.48, Math.PI);
      addCol(-25.05, -24.35, 4.45, 4.98, 'furn'); W.atm = { notes, lamp };
      interact.push({ id: 'atm', x: -24.7, y: 0.62, z: 4.4, r: 1.8, hit: [0.3, 0.2], label: () => EP.game.cashLabel(), use: () => EP.game.takeCash() }); }
    // the gas mask desk against the south wall, under a stencilled sign
    { const dm = M(0x4a3a2a, EP.tex.make('planks')), lg = M(0x2a2c2a, null, { m: 0.6 });
      box(1.2, 0.05, 0.6, dm, -23.0, 0.8, -4.55); [[-0.55, -0.25], [0.55, -0.25], [-0.55, 0.25], [0.55, 0.25]].forEach((o) => cyl(0.025, 0.025, 0.8, lg, -23.0 + o[0], 0.4, -4.55 + o[1], 5));
      box(1.1, 0.04, 0.5, dm, -23.0, 0.25, -4.55); addCol(-23.6, -22.4, -4.85, -4.25, 'furn');
      plane(1.0, 0.32, M(0xffffff, EP.tex.sign(['GAS MASKS', 'ONE EACH · WEAR IT OUTSIDE'], { bg: '#c8bfa4', border: '#3a2a1a', size: 64, size2: 22, gap: 56, w: 512, h: 170 })), -23.0, 1.75, -4.86, 0);
      W.maskDeskPos = [-23.0, 0.825, -4.55];
      interact.push({ id: 'maskdesk', x: -23.0, y: 0.95, z: -4.55, r: 1.8, hit: [0.25, 0.2], cond: () => (EP.game.maskAvail ? EP.game.maskAvail() : !(EP.game.hasMask && EP.game.hasMask())), label: () => 'Take your gas mask (one each)', use: () => EP.bus.emit('maskdesk') }); }
    interact.push({ id: 'tool:hammer', x: -23.1, y: 0.9, z: 4.35, r: 1.5, cond: () => (EP.game.toolFree ? EP.game.toolFree('hammer') : !EP.player.inv.guns.hammer), label: () => 'Take the repair hammer', use: () => EP.bus.emit('takeTool', 'hammer') });
    interact.push({ id: 'tool:baton', x: -22.0, y: 0.9, z: 4.35, r: 1.5, cond: () => (EP.game.toolFree ? EP.game.toolFree('baton') : !EP.player.inv.guns.baton), label: () => 'Take the steel baton', use: () => EP.bus.emit('takeTool', 'baton') });
    // big equipment locker (instant purchases)
    const lk = new THREE.Group(); lk.position.set(-19.8, 0, 4.42); scene.add(lk);
    box(1.6, 2.1, 0.8, M(0x3d4a3a, EP.tex.make('metal'), { m: 0.55 }), 0, 1.05, 0, lk);
    W.lockerDoors = [-1, 1].map((sd) => { const p = new THREE.Group(); p.position.set(sd * 0.78, 0, -0.41); lk.add(p); box(0.76, 2.0, 0.03, M(0x4a5a48, EP.tex.make('metal'), { m: 0.55 }), -sd * 0.38, 1.05, 0, p); for (let k = 0; k < 4; k++) box(0.4, 0.015, 0.01, M(0x222222), -sd * 0.38, 1.7 + k * 0.05, -0.02, p); return p; });
    W.lockerDoors.t = 0;
    box(0.3, 0.4, 0.2, M(0x2a2a2a), -0.4, 1.3, 0.05, lk); box(0.5, 0.15, 0.4, M(0x4a4a3a), 0.35, 1.1, 0.0, lk);
    addCol(-20.6, -19.0, 4.0, 4.85, 'furn');
    plane(0.9, 0.4, M(0xffffff, EP.tex.sign(['LOCKER', 'GEAR · INSTANT'], { size: 60, size2: 30, gap: 60, bg: '#c8bfa4' })), -19.8, 2.3, 4.0, Math.PI);
    interact.push({ id: 'locker', x: -19.8, y: 1.2, z: 3.8, r: 1.7, label: () => 'Open the equipment locker', use: () => EP.bus.emit('locker') });
    // shift switch: an electrical box by the door with a red lamp and a big lever
    const [sx, sy, sz] = W.SHIFT_BOX, sbox = new THREE.Group(); sbox.position.set(sx, sy, sz); scene.add(sbox);
    box(0.14, 0.6, 0.46, M(0x5a6258, EP.tex.make('metal'), { m: 0.55 }), -0.03, 0, 0, sbox);
    box(0.02, 0.5, 0.38, M(0x3a3e38, null, { m: 0.5 }), -0.11, 0.0, 0, sbox);
    cyl(0.025, 0.025, 0.6, M(0x3a3e38, null, { m: 0.6 }), -0.02, 0.6, 0.18, 6, sbox);   // conduit up the wall
    const shiftLamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), M(0x220000, null, { e: 0xff2010, ei: 0 })); shiftLamp.position.set(-0.13, 0.2, -0.12); sbox.add(shiftLamp);
    cyl(0.055, 0.055, 0.02, M(0x222222, null, { m: 0.5 }), -0.115, 0.2, -0.12, 12, sbox).rotation.z = Math.PI / 2;
    const shiftPiv = new THREE.Group(); shiftPiv.position.set(-0.13, -0.05, 0.08); sbox.add(shiftPiv);
    box(0.04, 0.06, 0.06, M(0x2a2a2a, null, { m: 0.6 }), 0, 0, 0, shiftPiv);
    box(0.24, 0.035, 0.035, W.leverMats().m, -0.12, 0, 0, shiftPiv);
    const sk = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), W.leverMats().tip); sk.position.x = -0.25; shiftPiv.add(sk);
    plane(0.4, 0.14, M(0xffffff, EP.tex.sign(['SHIFT'], { size: 90, w: 384, h: 130, bg: '#d9b42a', border: '#111' })), sx - 0.121, sy + 0.38, sz, -Math.PI / 2);
    W.shift = { lamp: shiftLamp, piv: shiftPiv, on: 0, powered: 0 };
    interact.push({ id: 'shiftlever', x: sx - 0.3, y: sy, z: sz, r: 1.8, label: () => EP.game.shiftLabel(), use: () => EP.bus.emit('shiftlever') });
    // the buzzer that lets the next citizen through the barrier
    const [bx, by, bz] = W.BUZZER, bz0 = new THREE.Group(); bz0.position.set(bx, by, bz); scene.add(bz0);
    box(0.14, 0.07, 0.14, M(0xd9b42a, null, { m: 0.3 }), 0, 0.035, 0, bz0);
    const btn = cyl(0.045, 0.05, 0.035, M(0xb01a12, null, { e: 0x400000, ei: 0.4 }), 0, 0.085, 0, 14, bz0);
    W.buzzer = { btn, t: 0 };
    interact.push({ id: 'buzzer', x: bx, y: 1.0, z: bz, r: 2.2, label: () => EP.game.buzzerLabel(), use: () => EP.bus.emit('buzzer') });
    makeDoor('booth', 'booth door', B.maxX, 2.62, 1.06, 'z', 1, 1.7, M(0x3c4a3a, EP.tex.make('metal')));
  }
  function crackTex() {
    const c = EP.tex.canvas(256, 128), g = c.getContext('2d'); g.strokeStyle = 'rgba(230,240,235,.9)'; g.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) { const cx = 40 + Math.random() * 176, cy = 20 + Math.random() * 88; for (let r = 0; r < 9; r++) { g.beginPath(); let x = cx, y = cy; g.moveTo(x, y); const a = Math.random() * Math.PI * 2; for (let s = 0; s < 6; s++) { x += Math.cos(a + (Math.random() - 0.5)) * 12; y += Math.sin(a + (Math.random() - 0.5)) * 12; g.lineTo(x, y); } g.stroke(); } }
    return new THREE.CanvasTexture(c);
  }
  let condCanvas = null, condTexture = null;
  function condTex() { condCanvas = EP.tex.canvas(384, 512); condTexture = new THREE.CanvasTexture(condCanvas); paintConditions(1); return condTexture; }
  function paintConditions(rules) {
    const c = condCanvas, g = c.getContext('2d');
    g.fillStyle = '#e6dcc3'; g.fillRect(0, 0, 384, 512); g.strokeStyle = '#203a20'; g.lineWidth = 10; g.strokeRect(8, 8, 368, 496);
    g.fillStyle = '#2a1a10'; g.textAlign = 'center'; g.font = '700 40px Oswald, Impact, sans-serif'; g.fillText(rules === 2 ? 'CONDITIONS · REV. 2' : 'CONDITIONS', 192, 58);
    g.font = '20px Oswald, sans-serif'; g.fillText('Papers 1 pt a box · Body exam 2 pt a box', 192, 88); g.fillText(rules === 2 ? 'Vitals 2 pt a box · add them all up' : 'Add up the points on every sheet', 192, 112);
    const row = (y, col, sym, t1, t2) => { g.fillStyle = col; g.fillRect(30, y, 76, 76); g.fillStyle = '#fff'; g.font = '700 50px Oswald, sans-serif'; g.fillText(sym, 68, y + 56); g.fillStyle = '#2a1a10'; g.textAlign = 'left'; g.font = '700 30px Oswald, sans-serif'; g.fillText(t1, 122, y + 34); g.font = '22px Oswald, sans-serif'; g.fillText(t2, 122, y + 66); g.textAlign = 'center'; };
    row(130, '#2f8a3a', '✓', 'PASS', '1 – 3 wrong (or none)'); row(220, '#6a9a2a', '?', "OFFICER'S DECISION", '4 – 6: green or yellow'); row(310, '#c9a227', '!', 'QUARANTINE', '7 – 10 points'); row(400, '#b3241b', '✕', 'KILL', '11 – 12 points');
    g.strokeStyle = '#a8221a'; g.lineWidth = 3; g.beginPath(); g.moveTo(250, 492); g.lineTo(350, 492); g.stroke(); g.fillStyle = '#20307a'; g.font = 'italic 22px cursive'; g.fillText('Sokolov', 300, 486);
    if (condTexture) condTexture.needsUpdate = true;
  }
  W.paintConditions = (r) => paintConditions(r);
  // the folder cover is a canvas: the drawn symbol is painted onto it
  let folderCanvas = null;
  function folderTex() { folderCanvas = EP.tex.canvas(256, 340); const t = new THREE.CanvasTexture(folderCanvas); W.folderTexture = t; paintFolder(null, 0); return t; }
  function paintFolder(sym, prog) {
    const g = folderCanvas.getContext('2d');
    g.fillStyle = '#2c1a0b'; g.fillRect(0, 0, 256, 340); g.fillStyle = '#1f1207'; g.fillRect(0, 0, 256, 26);
    g.fillStyle = '#e0cfa8'; g.font = '700 22px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('CASE FILE · POST 9', 128, 64);
    g.fillStyle = '#d8c8a0'; g.fillRect(48, 110, 160, 160); g.strokeStyle = '#2a1a0c'; g.lineWidth = 2; g.strokeRect(48, 110, 160, 160); // a pale label for the symbol
    if (sym && prog > 0) {
      const col = { g: '#1e7a2a', y: '#c9a227', r: '#b3241b' }[sym]; g.strokeStyle = col; g.lineWidth = 20; g.lineCap = 'round'; g.lineJoin = 'round';
      const p = Math.min(1, prog);
      g.beginPath();
      if (sym === 'g') { g.moveTo(70, 190); const a = Math.min(1, p * 2); g.lineTo(70 + 40 * a, 190 + 45 * a); if (p > 0.5) { const b = (p - 0.5) * 2; g.lineTo(110 + 80 * b, 235 - 110 * b); } }
      else if (sym === 'y') { const pts = [[128, 125], [195, 255], [61, 255], [128, 125]]; const segs = p * 3; g.moveTo(...pts[0]); for (let i = 0; i < 3; i++) { const t = EP.clamp(segs - i, 0, 1); if (t <= 0) break; g.lineTo(pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t); } }
      else { const a = Math.min(1, p * 2); g.moveTo(68, 130); g.lineTo(68 + 120 * a, 130 + 120 * a); if (p > 0.5) { const b = (p - 0.5) * 2; g.moveTo(188, 130); g.lineTo(188 - 120 * b, 130 + 120 * b); } }
      g.stroke();
    }
    if (W.folderTexture) W.folderTexture.needsUpdate = true;
  }
  W.paintFolder = paintFolder;

  function buildBunkerRooms() {
    const brick = M(0x6c5e52, EP.tex.make('concrete')), paper = M(0xffffff, EP.tex.make('wallpaper')), wood = M(0x5a432c, EP.tex.make('planks'));
    const h = 3.0, th = 0.3, B = BUNKER;
    wallZ(B.minZ, B.minX, B.maxX, h, th, brick);
    wallZ(B.maxZ, B.minX, B.maxX, h, th, brick);
    wallX(B.minX, B.minZ, B.maxZ, h, th, brick);
    wallX(B.maxX, B.minZ, B.maxZ, h, th, brick);
    // interior partitions with doorways
    wallX(12, -20, -6, h, 0.15, paper, [DOOR(-17.6, -16.4), DOOR(-10.6, -9.4)]);
    wallZ(-14, 12, 24, h, 0.15, paper, [DOOR(14.4, 15.6), DOOR(20.4, 21.6)]);
    wallX(18, -14, -6, h, 0.15, paper, [DOOR(-12.6, -11.4), DOOR(-8.6, -7.4)]);
    wallZ(-10, 18, 24, h, 0.15, paper, [DOOR(22, 23)]);
    // floors and roof
    const fl = (tex, b) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ), M(0xffffff, EP.tex.make(tex))); m.rotation.x = -Math.PI / 2; m.position.set((b.minX + b.maxX) / 2, 0.03, (b.minZ + b.maxZ) / 2); scene.add(m); };
    fl('planks', SUB.common); fl('planks', SUB.bunks); fl('tiles', SUB.kitchen); fl('planks', SUB.store); fl('tiles', SUB.wash);
    box(22.6, 0.25, 14.6, brick, 13, h + 0.12, -13); box(22.9, 0.08, 14.9, M(0x2c2f2b, EP.tex.make('metal')), 13, h + 0.29, -13);
    // interior wallpaper on the long walls
    plane(9.6, h, paper, 7, h / 2, B.minZ + 0.16, 0); plane(9.6, h, paper, 7, h / 2, B.maxZ - 0.16, Math.PI);
    // --- common room ---
    box(3.2, 0.07, 1.1, wood, 6.5, 0.78, -13); addCol(4.9, 8.1, -13.55, -12.45, 'furn');
    [[5.2, -13], [7.8, -13]].forEach(() => {});
    [-13.85, -12.15].forEach((z) => { box(3.0, 0.06, 0.35, wood, 6.5, 0.46, z); });
    [[5.2, -13.45], [7.8, -13.45], [5.2, -12.55], [7.8, -12.55]].forEach((p) => cyl(0.04, 0.04, 0.78, wood, p[0], 0.39, p[1], 6));
    for (let k = 0; k < 4; k++) { box(0.08, 0.12, 0.08, M(k % 2 ? 0x8a8a7a : 0xc8c0a0), 5.6 + k * 0.6, 0.88, -13 + (k % 2 ? 0.2 : -0.2)); }
    const stove = cyl(0.4, 0.4, 1.0, M(0x2a2826, null, { m: 0.7 }), 3.0, 0.5, -18.8); addCol(2.55, 3.45, -19.25, -18.35, 'furn');
    box(0.14, 0.1, 0.12, M(0x000000, null, { e: 0xff5a1a, ei: 1.6 }), 0, 0.1, 0.38, stove); cyl(0.07, 0.07, 2.2, M(0x2a2826, null, { m: 0.7 }), 3.0, 2.0, -18.8);
    // sofa
    box(2.2, 0.45, 0.8, M(0x4a3a30), 3.0, 0.25, -9.5).rotation.y = Math.PI / 2; box(0.25, 0.85, 2.2, M(0x4a3a30), 2.6, 0.45, -9.5); addCol(2.2, 3.5, -10.6, -8.4, 'furn');
    // rug, bookshelf, radio, log, poster
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), M(0x5a2a22)); rug.rotation.x = -Math.PI / 2; rug.position.set(6.5, 0.035, -13); scene.add(rug);
    const shelf = box(1.8, 2.0, 0.35, wood, 9.5, 1.0, -19.6); void shelf; addCol(8.6, 10.4, -19.85, -19.4, 'furn');
    for (let k = 0; k < 12; k++) box(0.06 + Math.random() * 0.04, 0.24, 0.22, M([0x6a2a1a, 0x2a3a5a, 0x3a5a2a, 0x8a7a4a][k % 4]), 8.8 + (k % 6) * 0.25, 0.6 + Math.floor(k / 6) * 0.7, -19.55);
    box(0.4, 0.25, 0.2, M(0x5a3a28), 10.8, 0.95, -6.6); box(0.8, 0.05, 0.5, wood, 10.8, 0.8, -6.6); addCol(10.3, 11.3, -6.9, -6.2, 'furn');
    interact.push({ id: 'radio', x: 10.8, y: 1, z: -7.0, r: 1.5, label: () => 'Tune the kitchen radio', use: () => EP.bus.emit('radio') });
    plane(1.2, 0.8, M(0xffffff, EP.tex.sign(['SHIFT LOG', 'DO NOT OPEN THE GATE AT NIGHT'], { bg: '#d8d0b8', size: 48, size2: 22, gap: 56 })), 2.17, 1.7, -16.5, Math.PI / 2);
    interact.push({ id: 'log', x: 2.5, y: 1.6, z: -16.5, r: 1.6, label: () => 'Read the shift log', use: () => EP.bus.emit('log') });
    plane(0.9, 1.2, M(0xffffff, EP.tex.sign(['WORK', 'IS DUTY', 'DUTY IS LIFE'], { bg: '#b8281e', fg: '#f0e6d0', border: '#f0e6d0', size: 60, size2: 34, gap: 60, w: 384, h: 512 })), 11.8, 1.7, -8.3, -Math.PI / 2);
    // --- bunk room: 6 bunks and lockers ---
    const bm = M(0x3a3e38, null, { m: 0.6, r: 0.5 }), mat = M(0x5a5a48), blanket = M(0x3a4a34);
    [[13.4, -19.5], [16.4, -19.5], [19.4, -19.5], [22.4, -19.5]].forEach((p, idx) => {
      if (idx === 3) return;
      [0.45, 1.5].forEach((y) => { box(0.95, 0.12, 2.0, mat, p[0], y, p[1] + 1.1); box(0.9, 0.06, 1.3, blanket, p[0], y + 0.08, p[1] + 1.4); box(0.6, 0.1, 0.35, M(0xd8d0c0), p[0], y + 0.1, p[1] + 0.35); });
      [[-0.47, 0.1], [0.47, 0.1], [-0.47, 2.1], [0.47, 2.1]].forEach((o) => cyl(0.03, 0.03, 1.9, bm, p[0] + o[0], 0.95, p[1] + o[1], 6));
      addCol(p[0] - 0.52, p[0] + 0.52, p[1] + 0.05, p[1] + 2.15, 'furn');
    });
    for (let k = 0; k < 5; k++) { const lk = box(0.55, 1.9, 0.5, M(0x4a5a4a, EP.tex.make('metal'), { m: 0.5 }), 21.4 + (k % 3) * 0.58, 0.95, -19.6); void lk; if (k >= 2) break; }
    addCol(21.1, 23.1, -19.85, -19.35, 'furn');
    box(0.5, 0.5, 0.5, M(0x4c5a34, EP.tex.make('planks')), 23.4, 0.25, -15.0); addCol(23.15, 23.65, -15.25, -14.75, 'furn');
    // --- kitchen ---
    box(5.6, 0.9, 0.6, M(0x6a6a5a), 15, 0.45, -6.65); box(5.6, 0.04, 0.64, M(0x8a8a7a), 15, 0.92, -6.65); addCol(12.2, 17.8, -7.0, -6.3, 'furn');
    box(0.6, 0.9, 3.0, M(0x6a6a5a), 12.45, 0.45, -11.2); box(0.64, 0.04, 3.0, M(0x8a8a7a), 12.45, 0.92, -11.2); addCol(12.1, 12.8, -12.7, -9.7, 'furn');
    box(0.6, 0.05, 0.4, M(0xa0a8a8, null, { m: 0.8, r: 0.3 }), 14.2, 0.95, -6.65); cyl(0.02, 0.02, 0.3, M(0xa0a8a8, null, { m: 0.8 }), 14.2, 1.1, -6.85, 6);
    box(0.8, 1.8, 0.7, M(0xd8d8cc), 17.3, 0.9, -13.4); addCol(16.9, 17.75, -13.8, -13.0, 'furn');
    box(0.8, 0.9, 0.7, M(0x2a2a2a, null, { m: 0.5 }), 16.4, 0.45, -6.7);
    for (let k = 0; k < 10; k++) cyl(0.04, 0.04, 0.11, M([0x8a2a1a, 0x2a5a8a, 0x8a7a2a][k % 3]), 12.6 + (k % 5) * 0.12, 1.55 + Math.floor(k / 5) * 0.4, -12.6 + (k % 2) * 0.1, 8);
    box(0.25, 0.03, 3.0, wood, 12.25, 1.5, -11.2); box(0.25, 0.03, 3.0, wood, 12.25, 1.9, -11.2);
    box(1.2, 0.05, 0.8, wood, 15.2, 0.75, -10.5); addCol(14.6, 15.8, -10.9, -10.1, 'furn');
    // --- storage room: requisition terminal, crates, gun rack, ration crate ---
    const sm = M(0x4a3f30, EP.tex.make('planks'));
    [0.5, 1.1, 1.7].forEach((y) => box(2.6, 0.04, 0.5, sm, 21, y, -13.6)); addCol(19.7, 22.3, -13.9, -13.3, 'furn');
    for (let k = 0; k < 8; k++) box(0.25, 0.2, 0.3, M(k % 2 ? 0x3d4a2c : 0x6a5a20), 20.0 + (k % 4) * 0.6, 0.62 + Math.floor(k / 4) * 0.6, -13.6);
    const term = box(0.5, 0.4, 0.35, M(0x3a4030, null, { m: 0.3 }), 23.5, 1.05, -11);
    box(0.01, 0.22, 0.36, M(0x000000, null, { e: 0x3a7a3a, ei: 0.9 }), -0.26, 0.03, 0, term);
    box(0.5, 0.85, 0.6, sm, 23.5, 0.42, -11); addCol(23.2, 23.85, -11.35, -10.65, 'furn');
    interact.push({ id: 'shop', x: 23.2, y: 1.1, z: -11, r: 1.5, label: () => 'Requisition terminal', use: () => EP.bus.emit('shop') });
    W.crate = box(0.7, 0.5, 0.6, M(0x4c5a34, EP.tex.make('planks')), 19.0, 0.25, -11.0); addCol(18.6, 19.4, -11.35, -10.65, 'furn');
    interact.push({ id: 'ration', x: 19.0, y: 0.6, z: -11.0, r: 1.4, label: () => 'Daily ration crate', use: () => EP.bus.emit('ration') });
    // --- washroom ---
    box(0.45, 0.45, 0.6, M(0xe0e0d8), 23.4, 0.23, -8.8); box(0.45, 0.6, 0.18, M(0xe0e0d8), 23.55, 0.6, -8.8); addCol(23.1, 23.85, -9.15, -8.45, 'furn');
    box(0.55, 0.15, 0.4, M(0xe0e0d8), 18.5, 0.85, -7.0); cyl(0.04, 0.05, 0.85, M(0xe0e0d8), 18.5, 0.42, -7.0, 6);
    plane(0.5, 0.6, M(0x9aaab0, null, { m: 0.9, r: 0.1 }), 18.12, 1.5, -7.0, Math.PI / 2);
    box(1.0, 0.05, 1.0, M(0x8a8a80), 23.3, 0.05, -6.8); box(0.04, 2.0, 1.0, M(0x9aa4a0, null, { t: true, op: 0.4, dw: false }), 22.8, 1.0, -6.8); addCol(22.75, 23.85, -7.3, -6.3, 'furn');
    box(0.5, 0.6, 0.18, M(0xd8d8d0), 19.5, 1.5, -9.85);
    interact.push({ id: 'cabinet', x: 19.5, y: 1.4, z: -9.6, r: 1.4, label: () => 'First aid cabinet', use: () => EP.bus.emit('cabinet') });
    // ladder up to the round hatch in the ceiling, under the hatch house on the surface
    const steel = M(0x4a4e48, EP.tex.make('metal'), { m: 0.6, r: 0.45 });
    [-0.25, 0.25].forEach((dx) => box(0.05, h, 0.05, steel, 6.6 + dx, h / 2, -6.35));
    for (let y = 0.3; y < h; y += 0.32) box(0.5, 0.035, 0.035, steel, 6.6, y, -6.35);
    cyl(0.45, 0.45, 0.08, M(0x3a3e38, EP.tex.make('metal'), { m: 0.7 }), 6.6, h - 0.02, -6.75, 18);
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.02, 6, 18), M(0xa8221a, null, { m: 0.5 })); wheel.rotation.x = Math.PI / 2; wheel.position.set(6.6, h - 0.12, -6.75); scene.add(wheel);
    addCol(6.2, 7.0, -6.5, -6.15, 'furn');
    plane(1.2, 0.5, M(0xffffff, EP.tex.sign(['EXIT · YARD', 'HATCH ABOVE'], { bg: '#d9b42a', border: '#111', size: 54, size2: 26, gap: 56 })), 5.3, 2.0, B.maxZ - 0.16, Math.PI);
    interact.push({ id: 'bunkerExit', x: 6.6, y: 1.4, z: -6.6, r: 1.9, label: () => 'Climb the ladder up to the yard', use: () => EP.bus.emit('bunkerExit') });
    // bunks you sleep in at dawn
    W.BUNKS.slice(0, 3).forEach((p, i) => interact.push({ id: 'bunk' + i, x: p[0], y: 0.8, z: -17.6, r: 1.9, label: () => EP.game.bunkLabel(), use: () => EP.bus.emit('sleep', i) }));
    // red emergency lamps that glow when the generators are down
    W.emergency = [[7, -13], [18, -17], [15, -10], [6.6, -7.5]].map(([x, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.12), M(0x220000, null, { e: 0xff2010, ei: 0 })); m.position.set(x, h - 0.08, z); scene.add(m); return m; });
  }

  // the bunker: an earth-covered concrete mound with a hatch house in the yard, and the rooms below
  function buildBunker() {
    const B = BUNKER, conc = M(0x6e6c62, EP.tex.make('concrete')), earth = M(0x4a4a36, (() => { const t = EP.tex.make('ground').clone(); t.repeat.set(6, 4); t.needsUpdate = true; return t; })());
    box(B.maxX - B.minX, 1.0, B.maxZ - B.minZ, conc, (B.minX + B.maxX) / 2, 0.5, (B.minZ + B.maxZ) / 2);
    // a low turf cap set back from the concrete edge
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 1, 1, 4, 1), earth); mound.rotation.y = Math.PI / 4;
    mound.scale.set((B.maxX - B.minX) * 0.6, 0.55, (B.maxZ - B.minZ) * 0.6); mound.position.set((B.minX + B.maxX) / 2, 1.27, (B.minZ + B.maxZ) / 2); scene.add(mound);
    addCol(B.minX, B.maxX, B.minZ, B.maxZ, 'wall');
    // vents, a mast and sandbags on the mound
    [[10, -15], [18, -11], [20, -17]].forEach(([x, z]) => { cyl(0.16, 0.16, 1.2, M(0x4a4e48, null, { m: 0.6 }), x, 1.9, z, 10); cyl(0.26, 0.26, 0.1, M(0x3a3e38, null, { m: 0.6 }), x, 2.55, z, 10); });
    cyl(0.04, 0.04, 4.5, M(0x5a5e58, null, { m: 0.6 }), 14, 3.6, -13, 6);
    const sb = M(0x6a5f44);
    for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 5), sb); b.scale.set(1.4, 0.45, 0.8); b.position.set(3.6 + (k % 4) * 0.9, 0.18 + (k > 3 ? 0.3 : 0), -5.6); scene.add(b); }
    for (let k = 0; k < 8; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 5), sb); b.scale.set(1.4, 0.45, 0.8); b.position.set(9.4 + (k % 4) * 0.9, 0.18 + (k > 3 ? 0.3 : 0), -5.6); scene.add(b); }
    // the hatch house with a steel door
    const hx = 6.7, hz = -4.8;
    box(3.4, 2.6, 2.4, conc, hx, 1.3, hz); box(3.6, 0.16, 2.6, conc, hx, 2.68, hz);
    addCol(hx - 1.7, hx + 1.7, -6.0, hz + 1.2, 'wall');
    const door = box(1.2, 2.1, 0.08, M(0x4a4e48, EP.tex.make('metal'), { m: 0.7, r: 0.45 }), hx, 1.05, hz + 1.22);
    box(0.12, 0.05, 0.06, M(0xb0a070, null, { m: 0.8 }), 0.42, 0.05, 0.05, door);
    [-0.85, 0.85].forEach((dx) => box(0.08, 2.2, 0.12, M(0x2a2c2a, null, { m: 0.6 }), hx + dx, 1.1, hz + 1.22));
    plane(2.2, 0.55, M(0xffffff, EP.tex.sign(['BUNKER · SHELTER 9'], { bg: '#c8bfa4', size: 70 })), hx, 2.5, hz + 1.23, 0);
    const lamp = box(0.25, 0.12, 0.15, M(0x222222, null, { e: 0xffb060, ei: 0 }), hx, 2.3, hz + 1.32); W.hatchLamp = lamp;
    interact.push({ id: 'bunkerEnter', x: hx, y: 1.2, z: hz + 1.5, r: 1.9, label: () => EP.game.bunkerLabel(), use: () => EP.bus.emit('bunkerEnter') });
    // rooms below: built in a group lowered underground, colliders on the underground level
    const saved = scene, ug = new THREE.Group(); ug.position.y = UG_Y; scene.add(ug);
    const i0 = interact.length; scene = ug; DEF_LVL = 3;
    try { buildBunkerRooms(); } finally { scene = saved; DEF_LVL = 0; }
    for (let k = i0; k < interact.length; k++) interact[k].y += UG_Y;
    W.emergency.forEach((m) => { m.userData.wy = m.position.y + UG_Y; });
  }

  // ===== radio tower: two floors, lever downstairs, breakers upstairs =====
  function buildRadio() {
    const met = M(0x5c6258, EP.tex.make('metal'), { m: 0.4, r: 0.6 }), R = RADIO, h = 2.95;
    wallZ(R.minZ, R.minX, R.maxX, h, 0.15, met, [DOOR(-2.6, -1.4), WIN(-5, -3.6)]);
    wallZ(R.maxZ, R.minX, R.maxX, h, 0.15, met);
    wallX(R.minX, R.minZ, R.maxZ, h, 0.15, met);
    wallX(R.maxX, R.minZ, R.maxZ, h, 0.15, met, [WIN(15.5, 17)]);
    // upper floor slab and room
    box(8.3, 0.1, 7.3, met, -2, UPPER_Y - 0.05, 16.5);
    const fl2 = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), M(0xffffff, EP.tex.make('planks'))); fl2.rotation.x = -Math.PI / 2; fl2.position.set(-2, UPPER_Y + 0.01, 16.5); scene.add(fl2);
    wallZ(R.minZ, R.minX, R.maxX, 2.6, 0.15, met, [WIN(-1, 0.6)], 'wall', 1, UPPER_Y);
    wallZ(R.maxZ, R.minX, R.maxX, 2.6, 0.15, met, [], 'wall', 1, UPPER_Y);
    wallX(R.minX, R.minZ, R.maxZ, 2.6, 0.15, met, [DOOR(13.35, 14.55)], 'wall', 1, UPPER_Y);
    wallX(R.maxX, R.minZ, R.maxZ, 2.6, 0.15, met, [WIN(15.5, 17)], 'wall', 1, UPPER_Y);
    box(8.4, 0.12, 7.4, met, -2, UPPER_Y + 2.66, 16.5);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 7), M(0xffffff, EP.tex.make('tiles'))); fl.rotation.x = -Math.PI / 2; fl.position.set(-2, 0.03, 16.5); scene.add(fl);
    // outside staircase (ramp) and landing on the west side
    const rampLen = Math.hypot(RAMP.maxZ - 0.2 - RAMP.minZ, UPPER_Y);
    const ramp = box(1.7, 0.12, rampLen, M(0x4a4a44, EP.tex.make('metal'), { m: 0.5 }), (RAMP.minX + RAMP.maxX) / 2, UPPER_Y / 2, (RAMP.minZ + RAMP.maxZ - 0.2) / 2);
    ramp.rotation.x = Math.atan2(UPPER_Y, RAMP.maxZ - 0.2 - RAMP.minZ); // high end at the landing (north), low end at the yard
    for (let k = 0; k < 14; k++) { const t = k / 14; box(1.7, 0.03, 0.06, M(0x2a2a26), (RAMP.minX + RAMP.maxX) / 2, UPPER_Y * (1 - t) + 0.07, RAMP.minZ + (RAMP.maxZ - 0.2 - RAMP.minZ) * t); }
    box(LANDING.maxX - LANDING.minX, 0.12, LANDING.maxZ - LANDING.minZ, M(0x4a4a44, EP.tex.make('metal'), { m: 0.5 }), (LANDING.minX + LANDING.maxX) / 2, UPPER_Y - 0.06, (LANDING.minZ + LANDING.maxZ) / 2);
    const railM = M(0x6a3a2a, null, { m: 0.5 });
    box(0.05, 0.05, RAMP.maxZ - LANDING.minZ, railM, -7.95, UPPER_Y + 1.0, (LANDING.minZ + RAMP.maxZ) / 2).rotation.x = 0;
    for (let z = LANDING.minZ; z < RAMP.maxZ; z += 1.1) { const y = z < RAMP.minZ ? UPPER_Y : UPPER_Y * (RAMP.maxZ - 0.2 - z) / (RAMP.maxZ - 0.2 - RAMP.minZ); const hp = Math.max(0, y) + 1.0; cyl(0.025, 0.025, hp, railM, -7.95, hp / 2, z, 5); }
    box(2.0, 0.05, 0.05, railM, -7.0, UPPER_Y + 1.0, LANDING.minZ);
    addCol(-8.05, -7.85, LANDING.minZ, RAMP.maxZ, 'wall', null, 2);
    addCol(LANDING.minX, LANDING.maxX, LANDING.minZ - 0.1, LANDING.minZ + 0.05, 'wall', null, 1);
    // ground-level blocker under the landing so nobody walks beneath into the stair
    addCol(-8.05, -6.1, 14.6, 16.0, 'prop', null, 0);
    // radio boxes on the ground floor
    const wood = M(0x5a432c, EP.tex.make('planks'));
    box(5.0, 0.06, 0.9, wood, -2.6, 0.82, 19.35); box(5.0, 0.8, 0.06, wood, -2.6, 0.4, 18.92); addCol(-5.1, -0.1, 18.85, 19.85, 'furn');
    W.radios = [];
    [[-4.2, 'A'], [-1.6, 'B']].forEach(([x, name], i) => {
      const g = new THREE.Group(); g.position.set(x, 0.85, 19.4); scene.add(g);
      box(0.9, 0.5, 0.4, M(0x3a3d32, null, { m: 0.3 }), 0, 0.25, 0, g);
      const face = box(0.7, 0.3, 0.01, M(0x101410, null, { e: 0x204020, ei: 0 }), 0, 0.3, -0.205, g);
      const dial = cyl(0.06, 0.06, 0.04, M(0x888888, null, { m: 0.7 }), 0.32, 0.12, -0.22, 12, g); dial.rotation.x = Math.PI / 2;
      const needle = box(0.008, 0.2, 0.004, M(0xd04020, null, { e: 0xd04020, ei: 0.6 }), 0, 0.3, -0.212, g);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), M(0x111111, null, { e: 0xff2a1a, ei: 0 })); lamp.position.set(-0.36, 0.44, -0.2); g.add(lamp);
      cyl(0.008, 0.008, 0.9, M(0x666666, null, { m: 0.8 }), 0.35, 0.95, 0.1, 5, g).rotation.z = -0.25;
      W.radios.push({ g, face, dial, needle, lamp, x, z: 19.4 });
      interact.push({ id: 'radiobox' + i, x, y: 1.1, z: 19.1, r: 1.5, label: () => EP.game.radioLabel(i), use: () => EP.bus.emit('radiobox', i) });
      plane(0.5, 0.2, M(0xffffff, EP.tex.sign(['RADIO ' + name], { size: 90, w: 384, h: 140, bg: '#d0c8a8' })), x, 1.62, 19.83, Math.PI);
    });
    // generator lever on a floor pedestal in the middle of the room
    const ped = box(0.4, 1.0, 0.4, M(0x3a3d3a, null, { m: 0.6 }), 0.4, 0.5, 15.4); void ped; addCol(0.15, 0.65, 15.15, 15.65, 'furn');
    const piv = new THREE.Group(); piv.position.set(0.4, 1.02, 15.4); scene.add(piv);
    box(0.045, 0.5, 0.045, W.leverMats().m, 0, 0.25, 0, piv);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), W.leverMats().tip); knob.position.y = 0.5; piv.add(knob);
    W.lever = piv;
    interact.push({ id: 'lever', x: 0.4, y: 1.2, z: 15.4, r: 1.6, label: () => EP.game.leverLabel(), use: () => EP.bus.emit('lever') });
    plane(0.9, 0.6, M(0xffffff, EP.tex.sign(['GENERATORS', 'PULL TO START'], { bg: '#d9b42a', border: '#111', size: 54, size2: 28, gap: 60 })), R.maxX - 0.09, 1.8, 15.4, -Math.PI / 2);
    plane(0.9, 0.6, M(0xffffff, EP.tex.sign(['STARTUP', 'LEVER · BREAKERS UPSTAIRS · RADIOS'], { bg: '#e6dcc3', border: '#203a20', size: 54, size2: 20, gap: 60 })), -3.0, 1.75, R.maxZ - 0.09, Math.PI);
    // five breaker boxes upstairs, each with three switches behind a door
    W.breakers = [];
    for (let i = 0; i < 5; i++) {
      const x = -5.0 + i * 1.6, y = UPPER_Y + 1.45, z = R.maxZ - 0.16;
      const g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
      box(0.55, 0.75, 0.16, M(0x4a5048, EP.tex.make('metal'), { m: 0.5 }), 0, 0, 0, g);
      box(0.47, 0.67, 0.01, M(0x1a1c1a), 0, 0, -0.081, g);
      const sw = [0, 1, 2].map((k) => { const p = new THREE.Group(); p.position.set(-0.14 + k * 0.14, 0, -0.09); g.add(p); box(0.05, 0.18, 0.04, W.leverMats().m, 0, 0.06, 0, p); box(0.054, 0.04, 0.044, W.leverMats().tip, 0, 0.15, 0, p); return p; });
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), M(0x111111, null, { e: 0xff2a1a, ei: 1 })); lamp.position.set(0, 0.45, -0.05); g.add(lamp);
      const door = new THREE.Group(); door.position.set(-0.275, 0, -0.085); g.add(door);
      box(0.55, 0.75, 0.02, M(0x5a6258, EP.tex.make('metal'), { m: 0.5 }), 0.275, 0, -0.01, door);
      box(0.02, 0.08, 0.03, M(0xb0a070, null, { m: 0.8 }), 0.5, 0, -0.03, door);
      plane(0.18, 0.08, M(0xffffff, EP.tex.sign(['B' + (i + 1)], { size: 100, w: 256, h: 120, bg: '#d9b42a', border: '#111' })), 0, 0.3, -0.105, Math.PI);
      W.breakers.push({ g, sw, lamp, door, open: 0 });
      interact.push({ id: 'breaker' + i, x, y, z: z - 0.4, r: 1.5, label: () => EP.game.breakerLabel(i), use: () => EP.bus.emit('breaker', i) });
    }
    makeDoor('radio', 'radio hut door', -2.62, R.minZ, 1.2, 'x', 1, -1.6, M(0x4a5048, EP.tex.make('metal')));
    makeDoor('radio2', 'upper door', R.minX, 13.37, 1.16, 'z', 1, 1.6, M(0x4a5048, EP.tex.make('metal')), 2.2, UPPER_Y, 1);
    // the lattice tower above the hut
    const H = 16, cx = -2, cz = 16.5, base = 3.2, top = 0.6, Y0 = UPPER_Y + 2.72; // half the old 32 m (Julian)
    box(7.2, 0.3, 6.6, M(0x3a3e38, EP.tex.make('concrete')), cx, Y0 - 0.1, cz);
    const legPos = (sx, sz, y) => { const f = y / H, r = base + (top - base) * f; return [cx + sx * r, Y0 + y, cz + sz * r]; };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    /* a fine steel lattice (Julian: thin lines, not the wide flat beams): slim legs, crossed X braces in every
       panel, a horizontal ring and a K-strut at each joint, inner diagonals across the plan, and a ladder up one face.
       Same red and white bands as before (6 bands, 2 panels each) */
    const NS = 12, mid = (a, b) => a.map((v, i) => (v + b[i]) / 2);
    for (let k = 0; k < NS; k++) {
      const band = Math.floor(k / 2), y0 = k * H / NS, y1 = (k + 1) * H / NS, mat = band % 2 ? G.mats.white : G.mats.red, nm = band % 2 ? 'twW' : 'twR';
      corners.forEach((c, i) => {
        const n = corners[(i + 1) % 4], a0 = legPos(c[0], c[1], y0), a1 = legPos(c[0], c[1], y1), b0 = legPos(n[0], n[1], y0), b1 = legPos(n[0], n[1], y1);
        strut(a0, a1, mat, 0.045 - k * 0.0015, nm);                         // the leg
        strut(a0, b1, mat, 0.013, nm); strut(b0, a1, mat, 0.013, nm);       // the X
        strut(a1, b1, mat, 0.016, nm);                                      // the ring
        if (k % 2 === 0) { const m = mid(a1, b1); strut(mid(a0, b0), m, mat, 0.01, nm); } // a short vertical from the middle of the X
      });
      if (k % 3 === 2) { const p = corners.map((c) => legPos(c[0], c[1], y1)); strut(p[0], p[2], mat, 0.011, nm); strut(p[1], p[3], mat, 0.011, nm); } // plan bracing
    }
    // a steel ladder up the south face, inside the legs, with cage hoops every few metres
    { const lad = G.mats.white, lz = (y) => cz - (base + (top - base) * (y / H)) + 0.25, lx = cx;
      [-0.2, 0.2].forEach((dx) => strut([lx + dx, Y0, lz(0)], [lx + dx * 0.6, Y0 + H, lz(H)], lad, 0.012, 'twW'));
      for (let y = 0.3; y < H; y += 0.35) { const w = 0.2 - 0.08 * (y / H), z = lz(y); strut([lx - w, Y0 + y, z], [lx + w, Y0 + y, z], lad, 0.008, 'twW'); }
      for (let y = 2.5; y < H - 0.5; y += 1.6) { const z = lz(y), r = 0.36 - 0.1 * (y / H); for (let a = 0; a < 6; a++) { const a0 = Math.PI * (a / 6), a1 = Math.PI * ((a + 1) / 6); strut([lx + Math.cos(a0) * r, Y0 + y, z - Math.sin(a0) * r], [lx + Math.cos(a1) * r, Y0 + y, z - Math.sin(a1) * r], lad, 0.008, 'twW'); } }
    }
    // guy-cable stubs and feeder cables running down one leg
    { const c0 = legPos(1, 1, 0), c1 = legPos(1, 1, H * 0.95); [0.08, 0.13].forEach((o) => strut([c0[0] - o, c0[1], c0[2] - o], [c1[0] - o * 0.4, c1[1], c1[2] - o * 0.4], M(0x1a1a1a), 0.012, 'twC')); }
    // the original top (Julian asked to keep the original design): a thin white mast and the red light
    cyl(0.05, 0.05, 6, G.mats.white, cx, Y0 + H + 3, cz, 6);
    W.towerLight = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff2010 })); W.towerLight.position.set(cx, Y0 + H + 6.2, cz); scene.add(W.towerLight);
    W.towerLight2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), W.towerLight.material); W.towerLight2.position.set(cx, Y0 + H * 0.55, cz + 1.0); scene.add(W.towerLight2);
  }

  function buildGenerators() {
    const roofM = M(0x3a3e38, EP.tex.make('metal'), { m: 0.4 });
    box(11, 0.1, 6, roofM, 9, 3.0, 18.3).rotation.x = 0.06;
    [[3.6, 15.5], [14.4, 15.5], [3.6, 21], [14.4, 21]].forEach((p) => cyl(0.08, 0.08, 3, M(0x3a3d3a, null, { m: 0.6 }), p[0], 1.5, p[1], 6));
    box(11, 0.15, 5.5, M(0x6a6a62, EP.tex.make('concrete')), 9, 0.07, 18.3);
    W.gens = W.GENS.map(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
      /* a diesel generating set as they really stand: a steel skid, the engine block with its rocker covers, injector
         pipes and oil filter, a radiator and fan guard at one end, the alternator drum with cooling slots at the
         other, a red day tank on a frame above, the exhaust silencer and stack, and the control box on the front
         with the fuel gauge and the run lamp */
      const eng = M(0x58664a, EP.tex.make('metal'), { m: 0.5, r: 0.55 }), engD = M(0x3c4634, EP.tex.make('metal'), { m: 0.5, r: 0.6 }), steelG = M(0x4a4c4a, rustTex(), { m: 0.7, r: 0.45 }), blk = M(0x161716, null, { m: 0.3, r: 0.6 });
      const tankM = M(0x9a2a1a, rustTex(), { m: 0.4, r: 0.5 }), exh = M(0x4a3a30, rustTex(), { m: 0.6, r: 0.75 }), chrome = M(0xb0b2b0, null, { m: 0.9, r: 0.25 });
      [-0.42, 0.42].forEach((zz) => { box(1.75, 0.12, 0.1, steelG, 0, 0.1, zz, g); box(1.75, 0.03, 0.18, steelG, 0, 0.17, zz, g); });
      [-0.7, 0, 0.7].forEach((xx) => box(0.08, 0.1, 0.9, steelG, xx, 0.1, 0, g));
      // engine block, cylinder head, rocker covers, sump
      box(0.75, 0.48, 0.55, eng, -0.25, 0.48, 0, g); box(0.72, 0.18, 0.48, engD, -0.25, 0.8, 0, g);
      for (let k = 0; k < 3; k++) { box(0.2, 0.08, 0.36, eng, -0.5 + k * 0.25, 0.93, 0, g); for (let b2 = 0; b2 < 2; b2++) cyl(0.015, 0.015, 0.03, chrome, -0.57 + k * 0.25 + b2 * 0.14, 0.98, 0.12, 6, g); }
      box(0.7, 0.1, 0.5, engD, -0.25, 0.22, 0, g);
      for (let k = 0; k < 3; k++) cyl(0.008, 0.008, 0.3, chrome, -0.5 + k * 0.25, 0.9, 0.24, 5, g).rotation.x = 0.9;
      cyl(0.06, 0.06, 0.16, M(0xd8b030, null, { m: 0.3 }), -0.05, 0.5, 0.31, 12, g).rotation.x = Math.PI / 2;
      // radiator and fan guard on the left end
      box(0.12, 0.72, 0.62, blk, -0.78, 0.6, 0, g); for (let k = 0; k < 10; k++) box(0.13, 0.62, 0.012, steelG, -0.78, 0.6, -0.27 + k * 0.06, g);
      cyl(0.27, 0.27, 0.06, steelG, -0.7, 0.58, 0, 18, g).rotation.z = Math.PI / 2;
      cyl(0.06, 0.06, 0.12, engD, -0.66, 0.58, 0, 10, g).rotation.z = Math.PI / 2;
      // bell housing and the alternator drum, ribbed, with its terminal box
      cyl(0.27, 0.32, 0.18, engD, 0.2, 0.52, 0, 18, g).rotation.z = Math.PI / 2;
      cyl(0.3, 0.3, 0.52, eng, 0.55, 0.52, 0, 22, g).rotation.z = Math.PI / 2;
      for (let k = 0; k < 6; k++) cyl(0.31, 0.31, 0.02, engD, 0.35 + k * 0.08, 0.52, 0, 22, g).rotation.z = Math.PI / 2;
      box(0.2, 0.16, 0.18, engD, 0.55, 0.86, 0, g); cyl(0.022, 0.022, 0.5, blk, 0.65, 0.95, -0.2, 6, g).rotation.x = 1.2;
      // the day tank on its frame above, filler cap and fuel line
      [[-0.55, -0.3], [-0.55, 0.3], [0.15, -0.3], [0.15, 0.3]].forEach(([xx, zz]) => box(0.04, 0.6, 0.04, steelG, xx, 1.2, zz, g));
      cyl(0.27, 0.27, 0.85, tankM, -0.2, 1.62, 0, 18, g).rotation.z = Math.PI / 2;
      [-0.6, 0.2].forEach((xx) => cyl(0.275, 0.275, 0.03, M(0x6a1a10, null, { m: 0.4 }), xx, 1.62, 0, 18, g).rotation.z = Math.PI / 2);
      cyl(0.05, 0.05, 0.06, blk, -0.2, 1.91, 0, 10, g); cyl(0.012, 0.012, 0.75, blk, -0.45, 1.15, -0.25, 5, g);
      // exhaust silencer and stack with a rain cap
      cyl(0.11, 0.11, 0.55, exh, 0.45, 1.25, -0.32, 12, g).rotation.z = Math.PI / 2;
      cyl(0.045, 0.045, 1.25, exh, 0.72, 1.85, -0.32, 8, g); box(0.14, 0.02, 0.14, exh, 0.72, 2.5, -0.32, g).rotation.z = 0.35;
      // control box on the front: run lamp, fuel gauge, dials and switches
      box(0.62, 0.42, 0.14, M(0x3a4632, rustTex(), { m: 0.5 }), -0.1, 0.98, 0.44, g);
      [-0.32, -0.18].forEach((xx) => { cyl(0.045, 0.045, 0.02, M(0xe8e4d8), xx, 1.1, 0.52, 14, g).rotation.x = Math.PI / 2; box(0.004, 0.035, 0.004, blk, xx, 1.11, 0.532, g); });
      [0.05, 0.12].forEach((xx) => box(0.025, 0.05, 0.03, blk, xx, 1.1, 0.52, g));
      const lamp = box(0.08, 0.08, 0.03, M(0x000000, null, { e: 0xff2a1a, ei: 1.2 }), 0.5, 0.95, 0.51, g);
      box(0.12, 0.14, 0.06, blk, 0.5, 0.95, 0.47, g);
      box(0.5, 0.08, 0.02, M(0x111111), -0.3, 0.95, 0.51, g);
      const gauge = box(0.48, 0.06, 0.02, M(0x000000, null, { e: 0xd9b45a, ei: 1 }), -0.3, 0.95, 0.525, g);
      // oil stains on the concrete under it
      { const st = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), new THREE.MeshBasicMaterial({ color: 0x0a0806, transparent: true, opacity: 0.35, depthWrite: false })); st.rotation.x = -Math.PI / 2; st.position.set(0.1, 0.16, 0); st.scale.set(1.3, 0.8, 1); g.add(st); }
      plane(0.3, 0.12, M(0xffffff, EP.tex.sign(['GEN ' + (i + 1)], { size: 100, w: 384, h: 160 })), x - 0.1, 0.84, z + 0.515, 0);
      addCol(x - 0.85, x + 0.85, z - 0.55, z + 0.55, 'furn');
      interact.push({ id: 'gen' + i, x, y: 1.0, z: z + 0.8, r: 1.7, label: () => EP.game.genLabel(i), use: () => EP.bus.emit('genuse', i) });
      return { g, lamp, gauge, x, z };
    });
    const rack = new THREE.Group(); rack.position.set(15.4, 0, 18.4); scene.add(rack);
    box(0.9, 0.06, 1.6, M(0x4a3f30, EP.tex.make('planks')), 0, 0.5, 0, rack);
    for (let k = 0; k < 4; k++) box(0.25, 0.42, 0.36, M(0x8a2a1a, null, { m: 0.3 }), (k % 2 ? 0.2 : -0.2), 0.75, -0.5 + Math.floor(k / 2) * 0.9, rack);
    addCol(14.9, 15.9, 17.5, 19.3, 'furn');
    interact.push({ id: 'fuelrack', x: 15.4, y: 0.9, z: 18.4, r: 1.6, label: () => EP.game.rackLabel(), use: () => EP.bus.emit('fuelrack') });
  }

    function buildGuardBarracks() {
    const brick = M(0x5e5a50, EP.tex.make('concrete')), G = GBARR, h = 2.8;
    wallX(G.minX, G.minZ, G.maxZ, h, 0.25, brick, [DOOR(15.9, 17.1), WIN(13.6, 15)]);
    wallX(G.maxX, G.minZ, G.maxZ, h, 0.25, brick);
    wallZ(G.minZ, G.minX, G.maxX, h, 0.25, brick, [WIN(19.5, 21)]);
    wallZ(G.maxZ, G.minX, G.maxX, h, 0.25, brick);
    box(7.6, 0.2, 7.6, brick, 20.5, h + 0.1, 16.5);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), M(0xffffff, EP.tex.make('planks'))); fl.rotation.x = -Math.PI / 2; fl.position.set(20.5, 0.03, 16.5); scene.add(fl);
    const wood = M(0x5a432c, EP.tex.make('planks'));
    box(1.8, 0.06, 0.8, wood, 19.2, 0.8, 13.7); box(1.8, 0.8, 0.06, wood, 19.2, 0.4, 14.05); addCol(18.3, 20.1, 13.25, 14.15, 'furn');
    box(0.3, 0.04, 0.4, M(0xe6dcc3), 19.0, 0.84, 13.7);
    interact.push({ id: 'recruit', x: 19.2, y: 1.0, z: 14.2, r: 1.6, label: () => EP.game.recruitLabel(), use: () => EP.bus.emit('recruit') });
    plane(1.4, 0.7, M(0xffffff, EP.tex.sign(['HIRE GUARDS', 'MAX 4 · PAID FROM FUND'], { bg: '#c8bfa4', border: '#203a20', size: 54, size2: 26, gap: 60 })), 19.2, 1.75, G.minZ + 0.14, 0);
    const bm = M(0x3a3e38, null, { m: 0.6 }), mat = M(0x5a5a48);
    [[23.3, 14.0], [23.3, 17.2]].forEach((p) => { [0.45, 1.4].forEach((y) => box(0.9, 0.12, 2.0, mat, p[0], y, p[1] + 1.0)); [[-0.45, 0], [0.45, 0], [-0.45, 2], [0.45, 2]].forEach((o) => cyl(0.03, 0.03, 1.8, bm, p[0] + o[0], 0.9, p[1] + o[1], 6)); addCol(p[0] - 0.5, p[0] + 0.5, p[1], p[1] + 2, 'furn'); });
    box(1.4, 0.05, 0.1, M(0x2c241a), 20.5, 1.5, 19.85);
    for (let k = 0; k < 4; k++) { const r = box(0.05, 0.05, 1.0, M(0x2a2420), 20.0 + k * 0.32, 1.25, 19.8); r.rotation.x = Math.PI / 2 - 0.2; }
    makeDoor('gbarr', 'guard barracks door', G.minX, 15.92, 1.16, 'z', 1, -1.7, M(0x3c3a30, EP.tex.make('planks')));
    // the second floor (an upgrade): built hidden, shown with its colliders once bought; outside stairs on the east side
    const saved = scene, up = new THREE.Group(); scene.add(up); up.visible = false;
    const c0 = colliders.length; scene = up;
    try {
      const y0 = UPPER_Y, h2 = 2.6;
      const fl2 = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), M(0xffffff, EP.tex.make('planks'))); fl2.rotation.x = -Math.PI / 2; fl2.position.set(20.5, y0 + 0.01, 16.5); up.add(fl2);
      wallX(G.minX, G.minZ, G.maxZ, h2, 0.25, brick, [WIN(14.2, 15.6), WIN(17.6, 19)], 'wall', 1, y0);
      wallX(G.maxX, G.minZ, G.maxZ, h2, 0.25, brick, [DOOR(13.08, 14.55), WIN(17, 18.4)], 'wall', 1, y0);
      wallZ(G.minZ, G.minX, G.maxX, h2, 0.25, brick, [WIN(19.5, 21)], 'wall', 1, y0);
      wallZ(G.maxZ, G.minX, G.maxX, h2, 0.25, brick, [WIN(19.8, 21.2)], 'wall', 1, y0);
      box(7.8, 0.2, 7.8, M(0x3a3e38, EP.tex.make('metal'), { m: 0.4 }), 20.5, y0 + h2 + 0.1, 16.5);
      [[18.2, 16.2], [21.0, 18.2]].forEach((p) => { [0.45, 1.4].forEach((yy) => box(0.9, 0.12, 2.0, mat, p[0], y0 + yy, p[1])); [[-0.45, -1], [0.45, -1], [-0.45, 1], [0.45, 1]].forEach((o) => cyl(0.03, 0.03, 1.8, bm, p[0] + o[0], y0 + 0.9, p[1] + o[1], 6)); addCol(p[0] - 0.5, p[0] + 0.5, p[1] - 1, p[1] + 1, 'furn', null, 1); });
      box(0.8, 1.9, 0.5, M(0x4a5a4a, EP.tex.make('metal'), { m: 0.5 }), 17.6, y0 + 0.95, 19.4); addCol(17.2, 18.0, 19.1, 19.7, 'furn', null, 1);
      plane(1.6, 0.45, M(0xffffff, EP.tex.sign(['BARRACKS · UPPER FLOOR', '2 MORE GUARDS'], { bg: '#c8bfa4', border: '#203a20', size: 44, size2: 24, gap: 46 })), 20.5, y0 + 1.9, G.minZ + 0.14, 0);
      // outside stairs up the east wall, a landing at the door
      const R2 = W.BRAMP, L2 = W.BLAND, rl = Math.hypot(R2.maxZ - 0.1 - R2.minZ, y0);
      const rp = box(R2.maxX - R2.minX, 0.12, rl, M(0x4a4a44, EP.tex.make('metal'), { m: 0.5 }), (R2.minX + R2.maxX) / 2, y0 / 2, (R2.minZ + R2.maxZ - 0.1) / 2); rp.rotation.x = Math.atan2(y0, R2.maxZ - 0.1 - R2.minZ);
      for (let k = 0; k < 14; k++) { const t = k / 14; box(R2.maxX - R2.minX, 0.03, 0.06, M(0x2a2a26), (R2.minX + R2.maxX) / 2, y0 * (1 - t) + 0.07, R2.minZ + (R2.maxZ - 0.1 - R2.minZ) * t); }
      box(L2.maxX - L2.minX, 0.12, L2.maxZ - L2.minZ, M(0x4a4a44, EP.tex.make('metal'), { m: 0.5 }), (L2.minX + L2.maxX) / 2, y0 - 0.06, (L2.minZ + L2.maxZ) / 2);
      const railM = M(0x6a3a2a, null, { m: 0.5 });
      box(0.05, 0.05, R2.maxZ - L2.minZ, railM, R2.maxX + 0.02, y0 + 1.0, (L2.minZ + R2.maxZ) / 2);
      for (let z = L2.minZ; z < R2.maxZ; z += 1.1) { const yy = z < R2.minZ ? y0 : y0 * (R2.maxZ - 0.1 - z) / (R2.maxZ - 0.1 - R2.minZ); const hp = Math.max(0, yy) + 1.0; cyl(0.025, 0.025, hp, railM, R2.maxX + 0.02, hp / 2, z, 5); }
      box(L2.maxX - L2.minX, 0.05, 0.05, railM, (L2.minX + L2.maxX) / 2, y0 + 1.0, L2.minZ);
      addCol(R2.maxX, R2.maxX + 0.1, L2.minZ, R2.maxZ, 'wall', null, 2);
      addCol(L2.minX, L2.maxX, L2.minZ - 0.1, L2.minZ + 0.02, 'wall', null, 1);
    } finally { scene = saved; }
    const upCols = colliders.slice(c0); upCols.forEach((c) => { c.on = false; c.upFloor = true; });
    W.setBarrFloor = (on) => { on = !!on; if (W.barrFloorOn === on) return; W.barrFloorOn = on; up.visible = on; upCols.forEach((c) => { c.on = on; }); };
    W.barrFloorOn = false;
  }

  // ===== shop with a slanted roof =====
  function buildShop() {
    const S = SHOP, wallM = M(0x7a6a52, EP.tex.make('planks')), hN = 2.8, hS = 4.0, depth = S.maxZ - S.minZ, wid = S.maxX - S.minX;
    wallZ(S.minZ, S.minX, S.maxX, hN, 0.2, wallM, [DOOR(-16.2, -15.0), WIN(-19, -17.4), WIN(-13.6, -12)]);
    wallZ(S.maxZ, S.minX, S.maxX, hS, 0.2, wallM);
    // side walls are trapezoids following the roof slope
    const side = (x) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(depth, 0); sh.lineTo(depth, hS); sh.lineTo(0, hN); sh.lineTo(0, 0); const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: false }); const m = new THREE.Mesh(geo, wallM); m.rotation.y = -Math.PI / 2; m.position.set(x + 0.1, 0, S.minZ); scene.add(m); addCol(x - 0.1, x + 0.1, S.minZ, S.maxZ, 'wall'); };
    side(S.minX); side(S.maxX);
    const slope = Math.atan2(hS - hN, depth), roofLen = Math.hypot(depth, hS - hN) + 0.6;
    const roof = box(wid + 0.8, 0.12, roofLen, M(0x5a2a22, EP.tex.make('metal'), { m: 0.4, r: 0.6 }), (S.minX + S.maxX) / 2, (hN + hS) / 2 + 0.08, (S.minZ + S.maxZ) / 2);
    roof.rotation.x = -slope;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(wid, depth), M(0xffffff, EP.tex.make('planks'))); fl.rotation.x = -Math.PI / 2; fl.position.set((S.minX + S.maxX) / 2, 0.03, (S.minZ + S.maxZ) / 2); scene.add(fl);
    plane(3.2, 0.8, M(0xffffff, EP.tex.sign(['STORE', 'PETS · SUPPLIES · AMMUNITION'], { bg: '#2a3a28', fg: '#e6dcc3', border: '#c9a227', size: 74, size2: 24, gap: 64 })), -15.6, 2.4, S.minZ - 0.12, Math.PI);
    // checkout counter, register and the shopkeeper
    const wood = M(0x5a432c, EP.tex.make('planks'));
    box(4.2, 1.0, 0.7, wood, -15.6, 0.5, 15.6); box(4.3, 0.06, 0.8, M(0x3a2a1a), -15.6, 1.02, 15.6); addCol(-17.7, -13.5, 15.25, 15.95, 'furn');
    box(0.4, 0.25, 0.35, M(0x2a2a2a, null, { m: 0.5 }), -14.6, 1.18, 15.6); box(0.36, 0.06, 0.02, M(0x000000, null, { e: 0x3a7a3a, ei: 1 }), -14.6, 1.27, 15.42);
    W.shopkeeperPos = [-15.8, 0, 16.6];
    interact.push({ id: 'shopkeeper', x: -15.6, y: 1.2, z: 15.2, r: 1.8, label: () => 'Buy from the shopkeeper (pets and supplies)', use: () => EP.bus.emit('shop') });
    // ceiling lamp
    cyl(0.01, 0.01, 0.6, M(0x111111), -15.5, 3.6, 14, 4); const shade = cyl(0.08, 0.35, 0.22, M(0x2a3a28, null, { side: THREE.DoubleSide, m: 0.4 }), -15.5, 3.3, 14, 12); void shade;
    // shelves of goods, dog kennels
    const sm = M(0x4a3f30, EP.tex.make('planks'));
    [[-19.6, 12.5], [-19.6, 15.5]].forEach(([x, z]) => { [0.5, 1.1, 1.7].forEach((y) => box(0.5, 0.04, 2.4, sm, x, y, z)); for (let k = 0; k < 9; k++) box(0.25, 0.22, 0.2, M([0x8a2a1a, 0x2a5a8a, 0x8a7a2a, 0x3d4a2c][k % 4]), x, 0.63 + (k % 3) * 0.6, z - 0.9 + Math.floor(k / 3) * 0.9); addCol(x - 0.3, x + 0.3, z - 1.2, z + 1.2, 'furn'); });
    [[-12.2, 12.0], [-12.2, 13.8]].forEach(([x, z]) => { const k = box(1.2, 0.9, 1.4, M(0x6a5a3a, EP.tex.make('planks')), x, 0.45, z); void k; box(1.0, 0.7, 0.02, M(0x222222), x - 0.61, 0.5, z).rotation.y = Math.PI / 2; addCol(x - 0.6, x + 0.6, z - 0.7, z + 0.7, 'furn'); });
    W.kennels = [[-12.2, 0.9, 12.0], [-12.2, 0.9, 13.8]];
    makeDoor('shop', 'shop door', -16.18, S.minZ, 1.16, 'x', 1, 1.6, M(0x4a3a2a, EP.tex.make('planks')));
  }

  // ===== perimeter fence, west gate, east gate to the forest =====
  function buildFence() {
    for (let k = 0; k < 13; k++) { if (k === 4) { makeSegment(-10, 22, -8.6, 22); makeSegment(-7.4, 22, -6, 22); continue; } makeSegment(-26 + k * 4, 22, -22 + k * 4, 22); }
    for (let k = 0; k < 11; k++) { if (k === 5 || k === 7) continue; makeSegment(26, -22 + k * 4, 26, -18 + k * 4); }
    [[-22, -18], [-18, -14], [-14, -9.5], [-9.5, -5], [5, 9.5], [9.5, 14], [18, 22]].forEach(([a, b]) => makeSegment(-26, a, -26, b));
    segments.push({ i: segments.length, kind: 'window', x: BOOTH.minX, z: 0, x0: -26, z0: -1.4, x1: -26, z1: 1.4, len: 2.8, alongX: false, nx: -1, nz: 0, hp: 5, max: 5, shake: 0, col: { on: true } });
    const gm = () => new THREE.MeshStandardMaterial({ map: EP.tex.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0x9aa098, metalness: 0.5, roughness: 0.6 });
    makeDoor('gate', 'yard gate', -26, 14.05, 1.95, 'z', 1, -1.5, gm(), 2.5); makeDoor('gate2', 'yard gate', -26, 17.95, 1.95, 'z', -1, 1.5, gm(), 2.5);
    doors.gate.pair = 'gate2'; doors.gate2.pair = 'gate';
    segments.push({ i: segments.length, kind: 'gate', doors: ['gate', 'gate2'], x: -26, z: 16, x0: -26, z0: 14, x1: -26, z1: 18, len: 4, alongX: false, nx: -1, nz: 0, hp: 160, max: 160, shake: 0, col: { on: true } });
    makeDoor('egate', 'east gate to the forest', 26, -1.95, 1.95, 'z', 1, 1.5, gm(), 2.5); makeDoor('egate2', 'east gate to the forest', 26, 1.95, 1.95, 'z', -1, -1.5, gm(), 2.5);
    doors.egate.pair = 'egate2'; doors.egate2.pair = 'egate';
    segments.push({ i: segments.length, kind: 'gate', doors: ['egate', 'egate2'], x: 26, z: 0, x0: 26, z0: -2, x1: 26, z1: 2, len: 4, alongX: false, nx: 1, nz: 0, hp: 160, max: 160, shake: 0, col: { on: true } });
    const pts = new Set(); segments.forEach((s) => { if (s.kind !== 'window') { pts.add(s.x0 + ',' + s.z0); pts.add(s.x1 + ',' + s.z1); } });
    pts.forEach((p) => { const [x, z] = p.split(',').map(Number); inst('post', G.post, G.mats.post, x, 1.55, z); });
    plane(2.4, 0.6, M(0xffffff, EP.tex.sign(['FOREST ROAD · DANGER'], { bg: '#b8281e', fg: '#f0e6d0', border: '#f0e6d0', size: 64 })), 26.15, 2.85, 0, Math.PI / 2);
    box(0.08, 0.08, 4.1, G.mats.post, 26.08, 3.1, 0); [-0.9, 0.9].forEach((zz) => box(0.02, 0.12, 0.02, G.mats.post, 26.1, 3.1, zz));
    const sb = M(0x6a5f44);
    for (let k = 0; k < 10; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 5), sb); b.scale.set(1.4, 0.45, 0.8); b.position.set(-12 + (k % 5) * 0.9, 0.18 + (k > 4 ? 0.3 : 0), -9); scene.add(b); }
    addCol(-12.6, -7.8, -9.4, -8.6, 'furn');
    const cb = M(0x7a7c74, EP.tex.make('concrete'));
    box(1.6, 0.9, 0.8, cb, -6, 0.45, 4); addCol(-6.8, -5.2, 3.6, 4.4, 'furn');
    box(0.8, 0.9, 1.6, cb, 10, 0.45, 4); addCol(9.6, 10.4, 3.2, 4.8, 'furn');
  }
  function buildLongWall() {
    const conc = M(0x86857c, EP.tex.make('concrete')), z = -22, x0 = -52, x1 = 52, h = 3.2;
    const slab = new THREE.BoxGeometry(3.96, h, 0.5), pil = new THREE.BoxGeometry(0.35, h + 0.2, 0.7);
    const pm = M(0x707068, EP.tex.make('concrete'));
    /* two slabs at x 4..12 are real meshes: on day 10 the mega mutant smashes through them */
    W.breachSlabs = [];
    for (let x = x0; x < x1; x += 4) { if (x === 4 || x === 8) { const m = new THREE.Mesh(slab, conc); m.position.set(x + 2, h / 2, z); scene.add(m); W.breachSlabs.push(m); } else inst('slab', slab, conc, x + 2, h / 2, z); inst('pillar', pil, pm, x, (h + 0.2) / 2, z); }
    addCol(x0, 4, z - 0.3, z + 0.3, 'wall'); W.breachCol = addCol(4, 12, z - 0.3, z + 0.3, 'wall'); addCol(12, x1, z - 0.3, z + 0.3, 'wall');
    const chain = new THREE.MeshStandardMaterial({ map: EP.tex.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xa8b0a6, metalness: 0.5, roughness: 0.6 });
    chain.map.repeat.set((x1 - x0) / 1.6, 1); chain.map.needsUpdate = true;
    plane(x1 - x0, 1.4, chain, 0, h + 0.7, z, 0);
    for (let x = x0; x <= x1; x += 4) inst('wpost', new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), G.mats.post, x, h + 0.85, z);
    for (let x = x0; x < x1; x += 0.45) inst('coil', G.coil, G.mats.wire, x, h + 1.6, z, 0, Math.PI / 2, 0);
    /* both ends are closed off: concrete runs on from each end (same slabs, pillars, mesh and wire on top) and a
       chain-link gate sits at the end of each run */
    const X = EP.worldExtra, chainW = () => { const m = new THREE.MeshStandardMaterial({ map: EP.tex.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0xa8b0a6, metalness: 0.5, roughness: 0.6 }); return m; };
    const run = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az); if (len < 0.2) return; const n = Math.max(1, Math.round(len / 4)), sl = len / n, alongX = Math.abs(bz - az) < 0.01, ry = alongX ? 0 : Math.PI / 2;
      const sg = new THREE.BoxGeometry(sl - 0.04, h, 0.5);
      for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; inst('slab', sg, conc, ax + (bx - ax) * t, h / 2, az + (bz - az) * t, 0, ry, 0); }
      for (let k = 0; k <= n; k++) { const t = k / n; inst('pillar', pil, pm, ax + (bx - ax) * t, (h + 0.2) / 2, az + (bz - az) * t, 0, ry, 0); inst('wpost', new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), G.mats.post, ax + (bx - ax) * t, h + 0.85, az + (bz - az) * t); }
      const cm = chain.clone(); cm.map = chain.map.clone(); cm.map.repeat.set(len / 1.6, 1); cm.map.needsUpdate = true; plane(len, 1.4, cm, (ax + bx) / 2, h + 0.7, (az + bz) / 2, ry);
      for (let t = 0.2; t < len; t += 0.45) inst('coil', G.coil, G.mats.wire, ax + (bx - ax) * t / len, h + 1.6, az + (bz - az) * t / len, 0, alongX ? Math.PI / 2 : 0, 0);
      if (alongX) addCol(Math.min(ax, bx), Math.max(ax, bx), az - 0.3, az + 0.3, 'wall'); else addCol(ax - 0.3, ax + 0.3, Math.min(az, bz), Math.max(az, bz), 'wall');
    };
    const poly = (pts) => { for (let i = 0; i < pts.length - 1; i++) run(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]); };
    poly(X.WALL_W); poly(X.WALL_W2); poly(X.WALL_E); poly(X.WALL_E2);
    // the chain-link gates: two leaves that slide apart on a rail, open while someone (or a jeep) comes up to them
    const steelG = M(0x2a2c2a, null, { m: 0.6, r: 0.5 });
    const gateAt = (cx, cz, span, alongX) => {
      const g = { leaves: [], cx, cz, span, alongX, amt: 0, col: null };
      [-1, 1].forEach((sd) => {
        const leaf = new THREE.Group(), lw = span / 2;
        const cm = chainW(); cm.map.repeat.set(lw / 1.6, 2.4 / 1.6); const pl = new THREE.Mesh(new THREE.PlaneGeometry(lw, 2.6), cm); pl.position.y = 1.45; leaf.add(pl);
        [-lw / 2, lw / 2].forEach((o) => { const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.9, 0.08), steelG); st.position.set(o, 1.45, 0); leaf.add(st); });
        [0.12, 2.78].forEach((y) => { const bar = new THREE.Mesh(new THREE.BoxGeometry(lw, 0.07, 0.07), steelG); bar.position.set(0, y, 0); leaf.add(bar); });
        const diag = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(lw, 2.6), 0.05, 0.05), steelG); diag.position.y = 1.45; diag.rotation.z = sd * Math.atan2(2.6, lw); leaf.add(diag);
        for (let t = -lw / 2 + 0.2; t < lw / 2; t += 0.45) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.012, 4, 10), steelG); c.position.set(t, 3.05, 0); leaf.add(c); }
        leaf.rotation.y = alongX ? 0 : Math.PI / 2; scene.add(leaf); g.leaves.push({ m: leaf, sd, lw });
      });
      // the rail and the two end posts
      const rail = new THREE.Mesh(new THREE.BoxGeometry(alongX ? span * 2 : 0.12, 0.06, alongX ? 0.12 : span * 2), steelG); rail.position.set(cx - (alongX && cx < 0 && cz > 0 ? span / 2 : 0), 0.03, cz); scene.add(rail);
      [-1, 1].forEach((sd) => { const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.4, 0.2), steelG); p2.position.set(cx + (alongX ? sd * span / 2 : 0), 1.7, cz + (alongX ? 0 : sd * span / 2)); scene.add(p2); });
      g.col = alongX ? addCol(cx - span / 2, cx + span / 2, cz - 0.12, cz + 0.12, 'wall') : addCol(cx - 0.12, cx + 0.12, cz - span / 2, cz + span / 2, 'wall');
      W.chainGates.push(g); return g;
    };
    W.chainGates = [];
    // a steel post closes the gap between the road gate and the hallway fence
    box(0.42, 3.4, 0.24, steelG, -28.2, 1.7, 12); addCol(-28.45, -28.0, 11.85, 12.15, 'wall');
    { const R = X.ROADGATE, rg = gateAt((R.x0 + R.x1) / 2, R.z, R.x1 - R.x0, true); rg.kind = 'road'; rg.west = !!R.west; }
    { const A = X.APRONGATE; gateAt(A.x, (A.z0 + A.z1) / 2, A.z1 - A.z0, false).kind = 'apron'; }
    plane(1.8, 0.5, M(0xffffff, EP.tex.sign(['ROAD GATE · POST 9'], { bg: '#d9b42a', fg: '#111', border: '#111', size: 64, w: 512, h: 150 })), -29.4, 3.3, 12.32, Math.PI);
    plane(1.8, 0.5, M(0xffffff, EP.tex.sign(['VEHICLE GATE'], { bg: '#d9b42a', fg: '#111', border: '#111', size: 70, w: 512, h: 150 })), 52.32, 3.3, -6.6, Math.PI / 2);
    const r = EP.RNG(EP.hash('graffiti', 9));
    [{ face: z + 0.27, ry: 0, xs: [-24, 24] }, { face: z - 0.27, ry: Math.PI, xs: [-48, 48] }].forEach((sd, si) => {
      const n = r.int(1, 6), used = [];
      for (let k = 0; k < n; k++) {
        let x, tries = 0; do { x = r.range(sd.xs[0], sd.xs[1]); tries++; } while (tries < 30 && used.some((u) => Math.abs(u - x) < 5));
        used.push(x); const w = r.range(2.6, 3.6);
        plane(w, w / 2, new THREE.MeshStandardMaterial({ map: EP.tex.graffiti(EP.hash('g', si, k)), transparent: true, alphaTest: 0.08, roughness: 0.9 }), x, r.range(1.3, 1.65), sd.face, sd.ry);
      }
    });
  }
    function buildPen() {
    const postM = M(0x4a4e4a, null, { m: 0.6 });
    const cm = new THREE.MeshStandardMaterial({ map: EP.tex.make('chain').clone(), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, color: 0x9a9a8a, metalness: 0.5, roughness: 0.6 });
    cm.map.repeat.set(4, 1.4);
    const P = PEN;
    const side = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0); const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.8), cm);
      p.position.set((x0 + x1) / 2, 1.4, (z0 + z1) / 2); if (Math.abs(x1 - x0) < 0.01) p.rotation.y = Math.PI / 2; scene.add(p);
      cyl(0.06, 0.06, 3, postM, x0, 1.5, z0, 6); cyl(0.06, 0.06, 3, postM, x1, 1.5, z1, 6);
      if (Math.abs(x1 - x0) < 0.01) addCol(x0 - 0.1, x0 + 0.1, Math.min(z0, z1), Math.max(z0, z1), 'pen'); else addCol(Math.min(x0, x1), Math.max(x0, x1), z0 - 0.1, z0 + 0.1, 'pen');
    };
    side(P.minX, P.minZ, P.maxX, P.minZ); side(P.minX, P.maxZ, P.maxX, P.maxZ); side(P.minX, P.minZ, P.minX, P.maxZ);
    side(P.maxX, P.minZ, P.maxX, 7); side(P.maxX, 8.2, P.maxX, P.maxZ);
    makeDoor('pen', 'quarantine pen door', P.maxX, 7.02, 1.16, 'z', 1, 1.5, cm, 2.6);
    plane(2.2, 0.8, M(0xffffff, EP.tex.sign(['QUARANTINE', 'NO ENTRY'], { bg: '#d9b42a', border: '#111', size: 70, size2: 32 })), P.maxX + 0.1, 3.0, 10.5, Math.PI / 2);
  }
    function buildRoadside() {
    const bm = M(0xc8c0a8), rm = M(0xa0221a);
    W.barriers = {}; // the lane's steel doors are built with the research lab
    buildSirens();
    plane(1.8, 1.2, M(0xffffff, EP.tex.sign(['STOP', 'CONTAMINATION CONTROL AHEAD'], { bg: '#b8281e', fg: '#f0e6d0', border: '#f0e6d0', size: 96, size2: 26, gap: 80 })), -34.6, 1.8, -18, Math.PI / 2 - 0.3);
    cyl(0.05, 0.05, 1.4, M(0x3a3e3a), -34.6, 0.7, -18, 6);
    const car = (x, z, ry, col) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
      const m = M(col, EP.tex.make('metal'), { m: 0.4, r: 0.7 });
      box(1.7, 0.6, 4.0, m, 0, 0.6, 0, g); box(1.5, 0.55, 2.0, m, 0, 1.15, -0.2, g);
      [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]].forEach((p) => { cyl(0.32, 0.32, 0.2, M(0x151515), p[0], 0.32, p[1], 10, g).rotation.z = Math.PI / 2; });
      addCol(x - 1.2, x + 1.2, z - 2.1, z + 2.1, 'prop');
    };
    car(-36.8, -30, 0.25, 0x4a5a4a); car(-25, -46, -0.4, 0x5a4a3a); car(-37, 28, 1.3, 0x3a4a5a);
    for (let z = -8; z > -22; z -= 2.5) cyl(0.04, 0.04, 0.9, M(0x8a7a3a), -27.2, 0.45, z, 6);
    cyl(0.3, 0.3, 0.9, M(0x2a221a, null, { m: 0.6 }), -35, 0.45, 2, 12);
    W.fire = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 8), M(0x000000, null, { e: 0xff6a1a, ei: 2 })); W.fire.position.set(-35, 1.1, 2); scene.add(W.fire);
    addCol(-35.3, -34.7, 1.7, 2.3, 'prop');
    for (let z = -100; z < 100; z += 22) { cyl(0.12, 0.15, 8, M(0x2e271e), -35.5, 4, z, 6); box(1.6, 0.1, 0.1, M(0x2e271e), -35.5, 7.4, z); }
  }

  // ===== guard towers for atmosphere =====
  function buildTowers() {
    W.towerBeams = [];
    [[-31, 26], [31, 26], [31, -26], [-31, -26]].forEach(([x, z], i) => {
      const h = 7.5;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c) => { inst('tleg', new THREE.CylinderGeometry(0.1, 0.13, h, 6), G.mats.wood, x + c[0] * 1.1, h / 2, z + c[1] * 1.1); strut([x + c[0] * 1.1, 0.5, z + c[1] * 1.1], [x - c[0] * 1.1, h - 0.6, z + c[1] * 1.1], G.mats.wood, 0.04, 'tbrace'); });
      box(3.0, 0.15, 3.0, G.mats.wood, x, h, z); box(3.0, 0.9, 0.08, G.mats.wood, x, h + 0.5, z - 1.46); box(3.0, 0.9, 0.08, G.mats.wood, x, h + 0.5, z + 1.46); box(0.08, 0.9, 3.0, G.mats.wood, x - 1.46, h + 0.5, z); box(0.08, 0.9, 3.0, G.mats.wood, x + 1.46, h + 0.5, z);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.4, 1.3, 4), M(0x2a2d2a, EP.tex.make('metal'))); roof.position.set(x, h + 2.9, z); roof.rotation.y = Math.PI / 4; scene.add(roof);
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c) => cyl(0.05, 0.05, 2.2, G.mats.wood, x + c[0] * 1.35, h + 1.2, z + c[1] * 1.35, 5));
      const lamp = new THREE.Group(); lamp.position.set(x, h + 1.3, z); scene.add(lamp);
      box(0.4, 0.3, 0.4, M(0x2a2a2a, null, { m: 0.6 }), 0, 0, 0, lamp);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(3.4, 26, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xeaf0ff, transparent: true, opacity: 0.05, depthWrite: false, side: THREE.DoubleSide }));
      beam.geometry.translate(0, -13, 0); beam.rotation.x = Math.PI / 2 + 0.38; lamp.add(beam);
      W.towerBeams.push({ lamp, beam, a: i * 1.7, s: 0.25 + i * 0.05 });
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((c) => addCol(x + c[0] * 1.1 - 0.16, x + c[0] * 1.1 + 0.16, z + c[1] * 1.1 - 0.16, z + c[1] * 1.1 + 0.16, 'prop'));
      [-1, 1].forEach((sd) => addCol(x - 1.1, x + 1.1, z + sd * 1.1 - 0.08, z + sd * 1.1 + 0.08, 'prop'));
    });
  }

  // ===== forest path east with ruins and a supply cache at the end =====
  function buildPath() {
    const dirt = M(0x4a3e2c, (() => { const t = EP.tex.make('ground').clone(); t.repeat.set(1, 6); t.needsUpdate = true; return t; })());
    for (let i = 0; i < PATH.length - 1; i++) {
      const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1], len = Math.hypot(bx - ax, bz - az);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(4, len + 1.5), dirt); m.rotation.x = -Math.PI / 2; m.rotation.z = -Math.atan2(bx - ax, bz - az) + Math.PI;
      m.position.set((ax + bx) / 2, 0.025 + i * 0.0005, (az + bz) / 2); scene.add(m);
    }
    // broken cabin at the end
    const [cx, cz] = W.CACHE, wood = M(0x3a3226, EP.tex.make('planks'));
    box(5, 2.2, 0.2, wood, cx + 1, 1.1, cz - 3); box(0.2, 1.4, 4, wood, cx + 3.5, 0.7, cz - 1); box(2.6, 0.9, 0.2, wood, cx - 0.2, 0.45, cz + 1.2);
    addCol(cx - 1.5, cx + 3.5, cz - 3.1, cz - 2.9, 'prop'); addCol(cx + 3.4, cx + 3.6, cz - 3, cz + 1, 'prop');
    const crate = box(0.9, 0.6, 0.7, M(0x4c5a34, EP.tex.make('planks')), cx, 0.3, cz); void crate; addCol(cx - 0.45, cx + 0.45, cz - 0.35, cz + 0.35, 'furn');
    W.cacheLid = box(0.95, 0.06, 0.75, M(0x3c4a24, EP.tex.make('planks')), cx, 0.62, cz);
    interact.push({ id: 'cache', x: cx, y: 0.7, z: cz, r: 1.7, label: () => EP.game.cacheLabel(), use: () => EP.bus.emit('cache') });
    const fire = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 8), M(0x000000, null, { e: 0xff6a1a, ei: 2 })); fire.position.set(cx - 3, 0.3, cz + 2); scene.add(fire); W.fire2 = fire;
    for (let k = 0; k < 6; k++) inst('rock', G.rock, G.mats.rock, cx - 3 + Math.cos(k) * 0.6, 0.1, cz + 2 + Math.sin(k) * 0.6, k, k, 0, 0.18, 0.12, 0.18);
    // bones and torn clothes near the nests
    W.NESTS.forEach(([x, z]) => { for (let k = 0; k < 4; k++) inst('bone', new THREE.CylinderGeometry(0.03, 0.03, 0.4, 5), M(0xcfc2a2), x + Math.random() * 3 - 1.5, 0.04, z + Math.random() * 3 - 1.5, Math.PI / 2, Math.random() * 3, 0); });
  }
  function nearPath(x, z, pad) {
    for (let i = 0; i < PATH.length - 1; i++) {
      const [ax, az] = PATH[i], [bx, bz] = PATH[i + 1];
      const t = EP.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      if (EP.dist2(x, z, ax + (bx - ax) * t, az + (bz - az) * t) < pad) return true;
    }
    return false;
  }
  W.nearPath = nearPath;

  /* ===== the redwood grove: where the mega mutants live. The jeep road out of the vehicle gate (the route of the
     expedition and of the day-10 chase) runs into it. Nothing grows on the road itself. Along it the trees get thicker
     and bigger, the small pines give way to giant redwoods, and at the end of the road they stand trunk against trunk:
     a wall nobody can see past. ===== */
  let groveCache = null;
  function grovePos(x, z) {
    const R = EP.veh && EP.veh.ROUTE; if (!R) return null;
    if (!groveCache) { const cum = [0]; for (let i = 1; i < R.length; i++) cum.push(cum[i - 1] + Math.hypot(R[i][0] - R[i - 1][0], R[i][1] - R[i - 1][1])); groveCache = { cum, L: cum[cum.length - 1], S1: cum[2] }; }
    const C = groveCache; let bd = 1e9, bs = 0, beyond = 0;
    for (let i = 0; i < R.length - 1; i++) {
      const p = R[i], q = R[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz, t0 = ((x - p[0]) * dx + (z - p[1]) * dz) / l2, t = EP.clamp(t0, 0, 1);
      const d = EP.dist2(x, z, p[0] + dx * t, p[1] + dz * t); if (d < bd) { bd = d; bs = C.cum[i] + Math.sqrt(l2) * t; beyond = i === R.length - 2 && t0 > 1 ? (t0 - 1) * Math.sqrt(l2) : 0; }
    }
    return { d: bd, s: bs, g: EP.clamp((bs - C.S1) / (C.L - C.S1), 0, 1), beyond };
  }
  W.grovePos = grovePos;
  function buildGrove() {
    const R = EP.veh && EP.veh.ROUTE; if (!R) return;
    const rr = EP.RNG(9091), end = R[R.length - 1], pre = R[R.length - 2], ex = end[0] - pre[0], ez = end[1] - pre[1], el = Math.hypot(ex, ez), fx = ex / el, fz = ez / el;
    const bark = M(0x6a3622, EP.tex.make('bark')), crown = M(0x1a2a1c), crown2 = M(0x22301e);
    if (!G.rwTrunk) { G.rwTrunk = new THREE.CylinderGeometry(0.62, 1, 1, 12); G.rwTrunk.translate(0, 0.5, 0); G.rwCrown = new THREE.ConeGeometry(1, 1, 9); G.rwCrown.translate(0, 0.5, 0); G.rwRoot = new THREE.ConeGeometry(1, 1, 7); G.rwRoot.translate(0, 0.5, 0); }
    const placed = [];
    const ok = (x, z, r) => !(EP.worldExtra && EP.worldExtra.clear(x, z)) && !(EP.veh && EP.veh.clear && EP.veh.clear(x, z)) && !placed.some((q) => EP.dist2(q[0], q[1], x, z) < (q[2] + r) * 0.92);
    const tree = (x, z, r, h, col) => {
      placed.push([x, z, r]);
      inst('rwtrunk', G.rwTrunk, bark, x, 0, z, 0, rr.range(0, 6), 0, r, h, r);
      inst('rwroot', G.rwRoot, bark, x, 0, z, 0, rr.range(0, 6), 0, r * 1.7, Math.min(4, r * 1.4), r * 1.7); // the flared foot
      for (let k = 0; k < 3; k++) inst('rwcrown', G.rwCrown, k % 2 ? crown2 : crown, x + rr.range(-0.6, 0.6), h * (0.55 + k * 0.13), z + rr.range(-0.6, 0.6), 0, rr.range(0, 6), 0, r * (4.2 - k * 1.1), h * (0.32 - k * 0.06), r * (4.2 - k * 1.1));
      if (col) addCol(x - r * 0.8, x + r * 0.8, z - r * 0.8, z + r * 0.8, 'wall');
    };
    // along the road: sparse and modest at first, thick and enormous deeper in
    for (let k = 0; k < 5200; k++) {
      const i = rr.int(0, R.length - 2), p = R[i], q = R[i + 1], t = rr.next(), side = rr.next() < 0.5 ? -1 : 1, off = rr.range(7.5, 70);
      const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz), nx = -dz / l, nz = dx / l;
      const x = p[0] + dx * t + nx * off * side, z = p[1] + dz * t + nz * off * side, gq = grovePos(x, z); if (!gq || gq.d < 7.5) continue;
      const g = gq.g; if (g <= 0.02 || rr.next() > 0.08 + 0.92 * Math.pow(g, 1.4)) continue;
      const r = 0.6 + 2.6 * g * rr.range(0.7, 1.15), h = 22 + 70 * g * rr.range(0.8, 1.15);
      if (!ok(x, z, r * 1.6)) continue;
      tree(x, z, r, h, gq.d < 26);
    }
    // the end of the road: giant trunks packed shoulder to shoulder in a half-ring, rows deep: nothing gets through, nobody sees past
    for (let row = 0; row < 5; row++) {
      const rad = 14 + row * 7, n = Math.round(Math.PI * rad / 4.2);
      for (let k = 0; k <= n; k++) {
        const a = -Math.PI / 2 - 0.15 + (Math.PI + 0.3) * (k / n) + (row % 2) * 0.05, cx = end[0] + fx * 6, cz = end[1] + fz * 6;
        const x = cx + (Math.cos(a) * fx - Math.sin(a) * fz) * rad, z = cz + (Math.cos(a) * fz + Math.sin(a) * fx) * rad;
        const r = 2.4 + rr.range(0, 1.6) + row * 0.2, h = 80 + rr.range(0, 30);
        placed.push([x, z, 0]); tree(x, z, r, h, row < 2);
      }
    }
    // a solid wall of shadow behind the last trunks so the eye finds nothing past them
    { const cx = end[0] + fx * 30, cz = end[1] + fz * 30, m = new THREE.Mesh(new THREE.CylinderGeometry(34, 34, 90, 24, 1, true, 0, Math.PI), new THREE.MeshBasicMaterial({ color: 0x050806, side: THREE.DoubleSide, fog: true }));
      m.position.set(cx, 45, cz); m.rotation.y = Math.atan2(fx, fz) - Math.PI / 2; scene.add(m); }
  }

  // ===== the land: a dense forest out to a mountain ring that closes the map =====
  function buildLand() {
    const rng = EP.RNG(77);
    const blocked = (x, z, pad) => (x > -52 && x < 36 && z > -30 && z < 32) || Math.abs(x - ROAD_X) < 6 || nearPath(x, z, pad) || EP.dist2(x, z, W.CACHE[0], W.CACHE[1]) < 9 || (EP.worldExtra && EP.worldExtra.clear(x, z));
    const pine = (x, z, h) => {
      inst('trunk', G.trunk, G.mats.trunk, x, 0, z, 0, rng.range(0, 6), 0, 1, h * 0.92, 1);
      for (let L = 0; L < 2; L++) { const r = (1.7 - L * 0.6) * rng.range(0.8, 1.2); inst('cone', G.cone, G.mats.needle, x, h * (0.36 + L * 0.27), z, rng.range(-0.03, 0.03), rng.range(0, 6.28), rng.range(-0.03, 0.03), r, h * (0.56 - L * 0.18), r); }
    };
    // a full forest: thick where the work is (inside ~300 m), thinner out to the mountains
    const N_NEAR = 17000, N_FAR = 9000;
    for (let k = 0; k < N_NEAR + N_FAR; k++) {
      const R = k < N_NEAR ? 300 : MAP_R - 4, R0 = k < N_NEAR ? 0 : 300;
      let x, z, tries = 0;
      do { const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.range((R0 / R) ** 2, 1)) * R; x = Math.cos(a) * d; z = Math.sin(a) * d; tries++; }
      while (tries < 30 && blocked(x, z, 5));
      if (tries >= 30) continue;
      { const gq = grovePos(x, z); if (gq && gq.d < 75 && rng.next() < 0.15 + gq.g * 0.8) continue; } // the redwoods crowd out the small trees
      const h = rng.range(8, 17);
      if (rng.next() < 0.9) pine(x, z, h);
      else inst('dead', G.trunk, G.mats.dead, x, 0, z, rng.range(-0.15, 0.15), 0, rng.range(-0.15, 0.15), 0.8, h * 0.7, 0.8);
    }
    for (let k = 0; k < 260; k++) { const a = rng.range(0, Math.PI * 2), d = rng.range(40, MAP_R - 6); const x = Math.cos(a) * d, z = Math.sin(a) * d; if (blocked(x, z, 4)) continue; const s = rng.range(0.6, 2.4); inst('rock', G.rock, G.mats.rock, x, s * 0.35, z, rng.next() * 3, rng.next() * 3, 0, s, s * 0.7, s); }
    for (let k = 0; k < 120; k++) { const a = k / 120 * Math.PI * 2 + rng.range(-0.02, 0.02), d = MAP_R + rng.range(10, 40), s = rng.range(30, 60), hgt = rng.range(40, 90); inst('peak', G.peak, G.mats.peak, Math.cos(a) * d, hgt / 2, Math.sin(a) * d, 0, rng.next() * 3, 0, s, hgt, s); }
  }
  function buildRain() {
    // streaks, not points: a point sprite that passes close to the camera shows up as a big grey square
    const N = 1800, pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 50, y = Math.random() * 20, z = (Math.random() - 0.5) * 50; pos.set([x, y, z, x, y - 0.32, z], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    W.rain = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9aa6a0, transparent: true, opacity: 0.55, depthWrite: false })); W.rain.frustumCulled = false; scene.add(W.rain);
    W.rainOn = 0;
  }

  // ---------- queries ----------
  function inBox(x, z, b, pad) { pad = pad || 0; return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad; }
  function roomOf(x, z) {
    if (inBox(x, z, BOOTH)) return 'booth';
    if (inBox(x, z, BUNKER)) { for (const k in SUB) if (inBox(x, z, SUB[k])) return k; return 'common'; }
    if (inBox(x, z, RADIO)) return 'radio';
    if (inBox(x, z, GBARR)) return 'gbarr';
    if (inBox(x, z, SHOP)) return 'shop';
    if (EP.worldExtra) { const r = EP.worldExtra.room(x, z); if (r) return r; }
    if (inBox(x, z, F)) return 'yard';
    return 'out';
  }
  const INDOOR = ['booth', 'common', 'bunks', 'kitchen', 'store', 'wash', 'radio', 'gbarr', 'shop'];
  W.INDOOR = INDOOR;
  const RAIN_SKIP = ['booth', 'radio', 'gbarr', 'shop'];
  const PORTALS = [
    ['booth', 'yard', -18.6, 3.15, -17.2, 3.15], ['common', 'yard', 6.6, -6.7, 6.6, -5.2], ['common', 'bunks', 11.4, -17, 12.6, -17], ['common', 'kitchen', 11.4, -10, 12.6, -10],
    ['bunks', 'kitchen', 15, -14.6, 15, -13.4], ['bunks', 'store', 21, -14.6, 21, -13.4], ['kitchen', 'store', 17.4, -12, 18.6, -12], ['kitchen', 'wash', 17.4, -8, 18.6, -8],
    ['store', 'wash', 22.5, -10.6, 22.5, -9.4], ['radio', 'yard', -2, 13.6, -2, 12.2], ['gbarr', 'yard', 17.6, 16.5, 16.2, 16.5], ['shop', 'yard', -15.6, 10.7, -15.6, 9.2]
  ];
  W.PORTALS = PORTALS;
  function nextHop(a, b, x, z) {
    if (a === b) return null;
    const prev = { [a]: null }, q = [a];
    while (q.length) { const r = q.shift(); if (r === b) break; for (const p of PORTALS) { let o = null; if (p[0] === r) o = p[1]; else if (p[1] === r) o = p[0]; if (o && !(o in prev)) { prev[o] = { r, p }; q.push(o); } } }
    if (!(b in prev)) return null;
    let cur = b, step = prev[b];
    while (step && step.r !== a) { cur = step.r; step = prev[cur]; }
    if (!step) return null;
    const p = step.p, fromA = p[0] === a;
    const near = fromA ? [p[2], p[3]] : [p[4], p[5]], far = fromA ? [p[4], p[5]] : [p[2], p[3]];
    // head for the near side of the doorway, then through it; once between the two points keep going
    const dn = EP.dist2(x, z, near[0], near[1]), df = EP.dist2(x, z, far[0], far[1]), L = EP.dist2(near[0], near[1], far[0], far[1]);
    return dn > 0.75 && df > L * 0.9 ? { x: near[0], z: near[1] } : { x: far[0], z: far[1] };
  }
  // floor height under a point; y is the current height (to tell upstairs from downstairs)
  function heightAt(x, z, y) {
    if (y != null && y < -3) return UG_Y;
    if (W.barrFloorOn) {
      const R2 = W.BRAMP;
      if (inBox(x, z, R2)) return EP.clamp(UPPER_Y * (R2.maxZ - 0.1 - z) / (R2.maxZ - 0.1 - R2.minZ), 0, UPPER_Y);
      if ((inBox(x, z, W.BLAND) || inBox(x, z, GBARR, 0.4)) && y != null && y > 1.5) return UPPER_Y;
    }
    if (EP.worldExtra) { const h = EP.worldExtra.height(x, z, y); if (h != null) return h; }
    if (inBox(x, z, RAMP)) return EP.clamp(UPPER_Y * (RAMP.maxZ - 0.2 - z) / (RAMP.maxZ - 0.2 - RAMP.minZ), 0, UPPER_Y);
    if ((inBox(x, z, LANDING) || inBox(x, z, RADIO)) && y > 1.5) return UPPER_Y;
    return 0;
  }
  function collide(x, z, r, filter, lvl) {
    lvl = lvl || 0;
    for (let pass = 0; pass < 2; pass++) {
      for (const c of colliders) {
        if (!c.on || !(c.lvl === lvl || (c.lvl === 2 && lvl < 2))) continue;
        if (filter && !filter(c)) continue;
        const cx = EP.clamp(x, c.minX, c.maxX), cz = EP.clamp(z, c.minZ, c.maxZ);
        const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-8) { const d = Math.sqrt(d2), push = (r - d) / d; x += dx * push; z += dz * push; }
          else { const l = x - c.minX, rr = c.maxX - x, t = z - c.minZ, b = c.maxZ - z, mn = Math.min(l, rr, t, b); if (mn === l) x = c.minX - r; else if (mn === rr) x = c.maxX + r; else if (mn === t) z = c.minZ - r; else z = c.maxZ + r; }
        }
      }
    }
    const d = Math.hypot(x, z); if (d > MAP_R) { x *= MAP_R / d; z *= MAP_R / d; }
    return [x, z];
  }
  // the chain-link gates at the ends of the concrete wall slide open while W.chainOpen(kind) says so
  function updateChainGates(dt) {
    for (const g of W.chainGates || []) {
      const want = W.chainOpen ? (W.chainOpen(g.kind, g) ? 1 : 0) : 0;
      g.amt = EP.damp(g.amt, want, 2.2, dt);
      g.leaves.forEach((l) => { const off = g.west ? (l.sd > 0 ? l.lw / 2 - g.amt * (2 * l.lw - 0.2) : -l.lw / 2 - g.amt * (l.lw - 0.2)) : (l.lw / 2 + g.amt * (l.lw - 0.2)) * l.sd; l.m.position.set(g.cx + (g.alongX ? off : 0), 0, g.cz + (g.alongX ? (g.west && l.sd > 0 ? 0.16 : 0) : off)); });
      g.col.on = g.amt < 0.6;
    }
  }
  W.updateChainGates = updateChainGates;
  function rayWalls(ox, oz, dx, dz, maxD) {
    let best = maxD;
    for (const c of colliders) {
      if (!c.on || c.kind === 'fence' || c.kind === 'pen' || c.kind === 'bars' || c.lvl === 1 || c.lvl === 3) continue;
      let tmin = 0, tmax = best;
      if (Math.abs(dx) < 1e-9) { if (ox < c.minX || ox > c.maxX) continue; } else { let t1 = (c.minX - ox) / dx, t2 = (c.maxX - ox) / dx; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) continue; }
      if (Math.abs(dz) < 1e-9) { if (oz < c.minZ || oz > c.maxZ) continue; } else { let t1 = (c.minZ - oz) / dz, t2 = (c.maxZ - oz) / dz; if (t1 > t2) [t1, t2] = [t2, t1]; tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2); if (tmin > tmax) continue; }
      if (tmin < best) best = tmin;
    }
    return best;
  }

  // ---------- per frame ----------
  let lightningT = 8, blink = 0, poolT = 0, frameAvg = 16, prT = 0;
  const env = { night: 0, power: true, rain: 0, fog: 0.04, storm: false, floodBoost: 1 };
  const fogCol = new THREE.Color(), _fogGrey = new THREE.Color();
  W.env = env;
  // ---- siren poles: tall masts with a horn and a red rotating beacon; they wake when the siren sounds
  const sirenPoles = []; let alarmT = 0;
  W.alarm = (sec) => { alarmT = Math.max(alarmT, sec || 6); };
  function buildSirens() {
    const pm = M(0x3a3e3a, EP.tex.make('metal'), { m: 0.6 }), hornM = M(0x8a8e88, null, { m: 0.7, r: 0.35 }), yel = M(0xc8a020, null, { r: 0.6 });
    [[-23.5, -19.5], [23.5, -19.5], [23.5, 19.5], [-23.5, 19.5], [0.5, -20.6], [-12, 21], [12, 21], [24.4, -7], [-12, -20.6], [12, -20.6], [-19.5, 25.4], [-29.5, -8]].forEach(([x, z]) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
      cyl(0.09, 0.12, 6.2, pm, 0, 3.1, 0, 8, g); box(0.5, 0.06, 0.5, pm, 0, 6.2, 0, g);
      for (let k = 0; k < 4; k++) box(0.25, 0.2, 0.02, k % 2 ? yel : M(0x111111), 0, 1.2 + k * 0.2, 0.12, g);
      [0, Math.PI].forEach((a) => { const h = cyl(0.05, 0.22, 0.45, hornM, Math.sin(a) * 0.3, 5.8, Math.cos(a) * 0.3, 10, g); h.rotation.x = Math.PI / 2; h.rotation.z = a; h.rotation.order = 'YXZ'; h.rotation.y = a; });
      box(0.3, 0.25, 0.25, hornM, 0, 5.8, 0, g);
      // the beacon: a red glass dome with a mirror turning inside it
      const domeM = new THREE.MeshStandardMaterial({ color: 0x5a0a08, emissive: 0xff1a0a, emissiveIntensity: 0.15, transparent: true, opacity: 0.8, roughness: 0.15 });
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 16), domeM); dome.position.y = 6.42; g.add(dome);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), domeM); cap.position.y = 6.57; g.add(cap);
      cyl(0.23, 0.23, 0.06, pm, 0, 6.25, 0, 12, g);
      const rot = new THREE.Group(); rot.position.y = 6.42; g.add(rot);
      const mirM = new THREE.MeshStandardMaterial({ color: 0xffd0c0, emissive: 0xff2a10, emissiveIntensity: 0, metalness: 0.9, roughness: 0.1 });
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22, 0.26), mirM); mir.position.x = 0.06; rot.add(mir);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), mirM); rot.add(bulb);
      // two short beams out of the dome: the sweep you see from a distance (short enough never to fill your view)
      const beamM = new THREE.MeshBasicMaterial({ color: 0xff2010, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      [1, -1].forEach((sg) => { const bm = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.6, 12, 1, true), beamM); bm.rotation.z = sg * Math.PI / 2; bm.position.x = sg * 1.4; rot.add(bm); });
      addCol(x - 0.14, x + 0.14, z - 0.14, z + 0.14, 'prop');
      sirenPoles.push({ g, domeM, mirM, beamM, rot, ph: Math.random() * 6 });
    });
    // three real red spotlights ride the nearest poles: their pools of light sweep across the yard as the mirrors turn
    W.sirenSpots = [0, 1, 2].map(() => { const L = new THREE.SpotLight(0xff1a0a, 0, 34, 0.42, 0.55, 1.4); const tg = new THREE.Object3D(); scene.add(L); scene.add(tg); L.target = tg; return { L, tg }; });
  }
  function updateSirens(dt, camPos) {
    alarmT = Math.max(0, alarmT - dt); const on = alarmT > 0;
    const near = sirenPoles.map((p, i) => [i, camPos ? (p.g.position.x - camPos.x) ** 2 + (p.g.position.z - camPos.z) ** 2 : i]).sort((a, b) => a[1] - b[1]).slice(0, 3).map((q) => q[0]);
    sirenPoles.forEach((p, i) => {
      if (on) p.rot.rotation.y += dt * 4.2; else p.rot.rotation.y += dt * 0.0;
      const facing = camPos ? Math.max(0, Math.cos(p.rot.rotation.y + p.g.rotation.y - Math.atan2(camPos.x - p.g.position.x, camPos.z - p.g.position.z) + Math.PI / 2)) : 0;
      p.domeM.emissiveIntensity = on ? 1.2 + facing * 3 : 0.15; p.mirM.emissiveIntensity = on ? 2.5 : 0; p.beamM.opacity = on ? 0.16 : 0;
    });
    W.sirenSpots.forEach((sp, k) => {
      const p = sirenPoles[near[k]]; if (!p || !on) { sp.L.intensity = 0; return; }
      const a = p.rot.rotation.y; sp.L.position.set(p.g.position.x, 6.4, p.g.position.z);
      sp.tg.position.set(p.g.position.x + Math.cos(a) * 9, 0, p.g.position.z - Math.sin(a) * 9); sp.L.intensity = 14;
    });
  }
  function update(dt, camPos) {
    updateChainGates(dt);
    updateSirens(dt, camPos);
    if (camPos) { cullChunks(camPos.x, camPos.z); if (EP.forest) EP.forest.update(dt, camPos, camera); }
    for (const id in doors) { const d = doors[id]; d.amt = EP.damp(d.amt, d.open ? 1 : 0, 7, dt); d.pivot.rotation.y = d.amt * d.swing; d.col.on = d.amt < 0.35 && d.leaf.visible; }

    segments.forEach((s) => { if (s.group && s.shake > 0) { s.shake -= dt; s.group.position.y = Math.sin(s.shake * 80) * 0.02; s.panel.rotation.x = Math.sin(s.shake * 60) * 0.05; } });
    const under = camPos.y < -3, pw = env.power;
    const n = under ? 1 : env.night;
    const flickV = pw ? (Math.random() < (n > 0.5 ? 0.012 : 0.004) ? 0.25 : 1) : 0;
    lights.hemi.intensity = under ? (pw ? 0.22 : 0.05) : EP.lerp(0.95, 0.09, n); lights.hemi.color.setHex(n > 0.5 ? 0x5a6a80 : 0xa4b0a2);
    lights.moon.intensity = under ? 0 : EP.lerp(0.7, 0.08, n);
    const floodI = pw ? EP.lerp(0.0, 2.8 * env.floodBoost, EP.clamp(n * 1.5, 0, 1)) * flickV : 0;
    lights.floods.forEach((L) => { L.intensity = floodI; L.userData.lens.material.emissiveIntensity = floodI > 0 ? 1.4 : 0; });
    const inI = pw ? EP.lerp(0.9, 1.5, n) * flickV : 0;
    // assign the two interior lights to the nearest lamps a few times a second
    poolT -= dt;
    if (poolT <= 0) {
      poolT = 0.25;
      const order = W.LAMPS.map((p, i) => [i, (p[0] - camPos.x) ** 2 + (p[1] - camPos.y) ** 2 * 4 + (p[2] - camPos.z) ** 2]).sort((a, b) => a[1] - b[1]);
      lights.pool.forEach((L, k) => { const p = W.LAMPS[order[k][0]]; L.position.set(p[0], p[1], p[2]); L.userData.li = order[k][0]; L.userData.d = order[k][1]; L.userData.q = p[3] === 'q'; L.userData.rc = p[3] === 'rc'; L.userData.lab = p[3] === 'lab'; L.userData.rb = p[3] === 'rb' ? 1 : p[3] === 'rbw' ? 2 : 0; });
    }
    // underground without power only the red emergency lamps glow
    const inQ = env.qpower ? EP.lerp(0.9, 1.5, n) * (flickV > 0 ? flickV : 1) * (env.qflick != null ? Math.max(0.08, env.qflick) : 1) : 0;
    lights.pool.forEach((L) => { if (under && !pw) { L.color.setHex(0xff2a14); L.intensity = L.userData.d < 900 ? 0.55 : 0; } else { L.color.setHex(L.userData.lab ? 0xdcefff : L.userData.q || L.userData.rc ? 0xcfe8d2 : 0xffd59a); L.intensity = L.userData.d < 900 ? (L.userData.lab ? (env.labpower ? 1.4 : 0) : L.userData.q ? inQ : L.userData.rc ? (env.rcpower ? 1.5 : 0) : inI) : 0; } });
    updateFlicker(dt); if (!under) lights.pool.forEach((L) => { if (!L.userData.q && !L.userData.rc && !L.userData.lab && !L.userData.rb) L.intensity *= flickOf(L.userData.li); });
    // the radio base on day 3: its own dark, red emergency lamps, and a lit cone room at the end
    const zone = EP.rb && EP.rb.zoneAt ? EP.rb.zoneAt(camPos.x, camPos.z, camPos.y) : null;
    if (zone) {
      lights.hemi.intensity = zone.hemi; lights.hemi.color.setHex(zone.lit ? 0xc8d0d8 : 0x6a5a5a); lights.moon.intensity = zone.lit ? 0.25 : 0;
      fogCol.setHSL(0.0, 0.05, zone.lit ? 0.18 : 0.006); scene.fog.color.copy(fogCol); scene.background.copy(fogCol); scene.fog.density = zone.fog;
      lights.pool.forEach((L) => { if (L.userData.rb === 1) { L.color.setHex(0xff2a14); L.intensity = L.userData.d < 900 ? 0.9 : 0; } else if (L.userData.rb === 2) { L.color.setHex(0xe8eef8); L.intensity = L.userData.d < 4000 ? 2.4 : 0; } else L.intensity = 0; });
    }
    if (W.emergency) W.emergency.forEach((m) => { m.material.emissiveIntensity = pw ? 0 : 1.6; });
    if (W.hatchLamp) W.hatchLamp.material.emissiveIntensity = pw ? 1.5 : 0;
    if (W.shift) { const sh = W.shift; sh.lamp.material.emissive.setHex(sh.on ? 0x2aff3a : 0xff2010); sh.lamp.material.emissiveIntensity = sh.powered ? (sh.on ? 2.2 : 1.4 + Math.sin(blink * 6) * 0.6) : 0; sh.piv.rotation.z = EP.damp(sh.piv.rotation.z, sh.on ? -1.0 : 1.0, 14, dt); }
    if (W.buzzer) { W.buzzer.t = Math.max(0, W.buzzer.t - dt); W.buzzer.btn.position.y = 0.085 - (W.buzzer.t > 0 ? 0.022 : 0); W.buzzer.btn.material.emissiveIntensity = W.buzzer.t > 0 ? 2 : 0.4; }
    W.bulbs.forEach((b, i) => { b.material.emissiveIntensity = inI > 0 ? 2 * flickOf(i) : 0; });
    if (W.extraBulbs) W.extraBulbs.forEach((b) => { b.material.emissiveIntensity = inI > 0 ? 2 : 0; });
    if (W.gears) W.gears.forEach((g, i) => { if (pw) g.rotation.z += dt * (i % 2 ? -1.2 : 1.6); });
    if (W.tabletScreen) W.tabletScreen.material.emissiveIntensity = pw ? 1.0 + Math.sin(blink * 7) * 0.08 : 0.15;
    if (W.groundPistol && W.groundPistol.visible) { const u = W.groundPistol.userData; u.glint.scale.setScalar(0.8 + Math.abs(Math.sin(blink * 3)) * 0.8); u.shaft.material.opacity = 0.12 + Math.abs(Math.sin(blink * 1.5)) * 0.12; }
    blink += dt; const on = Math.sin(blink * 3) > 0.2;
    if (W.towerLight) { W.towerLight.visible = on; W.towerLight2.visible = !on || !pw; }
    W.towerBeams.forEach((t) => { t.a += dt * t.s; t.lamp.rotation.y = t.a; t.beam.material.opacity = n > 0.5 && pw ? 0.07 : 0.0; });
    if (!zone) {
      if (under) fogCol.setHSL(0.36, 0.07, 0.008);
      else {
        /* the fog's colour: a pale blue haze on a clear day, white-grey once the fog is in, dark blue-grey at night */
        const fm = EP.clamp((env.fog - 0.0014) / 0.02, 0, 1);
        fogCol.setRGB(0.50, 0.62, 0.76).lerp(_fogGrey.setRGB(0.46, 0.49, 0.50), fm).lerp(_fogGrey.setRGB(0.018, 0.022, 0.03), n);
      }
      scene.fog.color.copy(fogCol); scene.background.copy(fogCol); scene.fog.density = under ? 0.03 : env.fog;
    }
    /* sun and sky light: a warm low sun and a blue sky on clear days, flat grey light under the fog */
    if (!under && !zone) {
      const fm = EP.clamp(1 - Math.exp(-(env.fog - 0.0014) * 70), 0, 1), day = 1 - n;
      if (EP.sky) { const sd = EP.sky.sunDir; lights.moon.position.set(camPos.x + sd.x * 120, sd.y * 120, camPos.z + sd.z * 120); lights.moon.target.position.set(camPos.x, 0, camPos.z); }
      lights.moon.color.setRGB(1.0, 0.93, 0.8).lerp(_fogGrey.setRGB(0.66, 0.72, 0.82), n);
      lights.moon.intensity = EP.lerp(0.08, EP.lerp(1.55, 0.45, fm), day);
      lights.hemi.color.setRGB(0.66, 0.78, 0.95).lerp(_fogGrey.setRGB(0.8, 0.82, 0.82), fm); if (n > 0.5) lights.hemi.color.setHex(0x5a6a80);
      lights.hemi.groundColor.setRGB(0.3, 0.27, 0.2);
      lights.hemi.intensity = EP.lerp(0.09, EP.lerp(0.8, 1.0, fm), day);
    }
    // how far you can see decides how far the trees are drawn and where the camera stops
    { const vis = under || zone ? 140 : EP.clamp(2.6 / Math.max(0.001, scene.fog.density), 140, 600); CULL_R = Math.min(vis, 340); const far = vis > 300 ? 1000 : 420; if (camera.far !== far) { camera.far = far; camera.updateProjectionMatrix(); } }
    if (EP.sky) EP.sky.update(dt, camPos, env, under, zone);
    if (W.fire) { W.fire.scale.y = 0.8 + Math.random() * 0.5; W.fire.material.emissiveIntensity = 1.5 + Math.random(); }
    if (W.fire2) W.fire2.scale.y = 0.8 + Math.random() * 0.5;
    // shutter, drawer, locker, breaker doors animate toward their state
    W.shutter.userData.t = EP.damp(W.shutter.userData.t, W.shutterDown ? 1 : 0, 5, dt); W.shutter.position.y = EP.lerp(2.9, 1.55, W.shutter.userData.t);
    W.shutterLever.rotation.x = EP.damp(W.shutterLever.rotation.x, W.shutterDown ? 1.0 : -0.6, 10, dt);
    W.drawer.userData.t = Math.max(0, W.drawer.userData.t - dt); W.drawer.position.z = Math.sin(Math.min(1, W.drawer.userData.t / 1.2) * Math.PI) * 0.42; if (W.clipDrawer) { W.clipDrawer.userData.t = Math.max(0, W.clipDrawer.userData.t - dt); W.clipDrawer.position.z = Math.sin(Math.min(1, W.clipDrawer.userData.t / 1.2) * Math.PI) * 0.38; }
    W.lockerDoors.t = Math.max(0, W.lockerDoors.t - dt); const lo = Math.min(1, W.lockerDoors.t) * 1.6; W.lockerDoors[0].rotation.y = lo; W.lockerDoors[1].rotation.y = -lo;
    W.breakers.forEach((b) => { W.animBreaker(b, b.open, b.n || 0, dt); b.lamp.material.emissive.setHex(b.n >= 3 ? 0x3aff3a : 0xff2a1a); });
    for (let i = sparkList.length - 1; i >= 0; i--) {
      const sk = sparkList[i]; sk.t += dt; const a = sk.p.geometry.attributes.position;
      for (let k = 0; k < sk.vel.length; k++) { const v = sk.vel[k]; v[1] -= 9 * dt; a.array[k * 3] += v[0] * dt; a.array[k * 3 + 1] += v[1] * dt; a.array[k * 3 + 2] += v[2] * dt; }
      a.needsUpdate = true; sk.p.material.opacity = Math.max(0, 1 - sk.t / sk.life);
      if (sk.t > sk.life) { scene.remove(sk.p); sk.p.geometry.dispose(); sk.p.material.dispose(); sparkList.splice(i, 1); }
    }
    if (W.cacheLid) W.cacheLid.rotation.x = EP.damp(W.cacheLid.rotation.x, W.cacheOpen ? -1.2 : 0, 6, dt);
    W.rainOn = EP.damp(W.rainOn, env.rain, 0.5, dt);
    W.rain.visible = W.rainOn > 0.05; W.rain.material.opacity = 0.55 * W.rainOn;
    if (W.rain.visible) {
      const a = W.rain.geometry.attributes.position, arr = a.array;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= dt * 14;
        if (arr[i + 1] < 0) { arr[i] = camPos.x + (Math.random() - 0.5) * 50; arr[i + 1] = 14 + Math.random() * 6; arr[i + 2] = camPos.z + (Math.random() - 0.5) * 50; if (RAIN_SKIP.includes(roomOf(arr[i], arr[i + 2])) || (EP.worldExtra && EP.worldExtra.indoor(arr[i], arr[i + 2]))) arr[i + 1] = -50; }
        arr[i + 3] = arr[i]; arr[i + 4] = arr[i + 1] - 0.32; arr[i + 5] = arr[i + 2];
      }
      a.needsUpdate = true;
    }
    if (env.storm) { lightningT -= dt; if (lightningT <= 0) { lightningT = 9 + Math.random() * 18; EP.fx.lightning(); EP.audio.thunder(0.4 + Math.random() * 1.6); W.lightningKick = 0.25; } }
    if (W.lightningKick > 0) { W.lightningKick -= dt; if (!zone) lights.hemi.intensity += 2.2 * (W.lightningKick / 0.25); }
    // adaptive resolution keeps the frame rate smooth
    frameAvg = frameAvg * 0.95 + (dt * 1000) * 0.05; prT -= dt;
    if (prT <= 0) {
      prT = 2;
      if (frameAvg > 24 && W.pr > 0.6) { W.pr = Math.max(0.6, W.pr - 0.15); renderer.setPixelRatio(W.pr); }
      else if (frameAvg < 15 && W.pr < W.maxPR) { W.pr = Math.min(W.maxPR, W.pr + 0.1); renderer.setPixelRatio(W.pr); }
    }
  }
  function setFlashlight(on, aim, uv) { lights.flash.intensity = on ? (aim ? 4.6 : 3.6) * (uv ? 0.8 : 1) : 0; lights.flash.color.setHex(uv ? 0x7a4aff : 0xfff1d0); }
  function render() { renderer.render(scene, camera); }

  /* ---- guards find their way round walls (Julian): a coarse walk grid over the ground-level colliders, a straight-line check first, A* when it's blocked */
  const NAV = { x0: -78, z0: -38, cs: 0.4, nx: 320, nz: 290, g: null, t: -1e9 };
  const navCol = (c) => c.on && (c.lvl === 0 || c.lvl === 2) && c.kind !== 'door';
  function navGrid() {
    const now = performance.now(); if (NAV.g && now - NAV.t < 4000) return NAV.g;
    const g = NAV.g || new Uint8Array(NAV.nx * NAV.nz); g.fill(0); const r = 0.28, cs = NAV.cs;
    for (const c of colliders) {
      if (!navCol(c)) continue;
      const i0 = Math.max(0, Math.ceil((c.minX - r - NAV.x0) / cs - 0.5)), i1 = Math.min(NAV.nx - 1, Math.floor((c.maxX + r - NAV.x0) / cs - 0.5));
      const j0 = Math.max(0, Math.ceil((c.minZ - r - NAV.z0) / cs - 0.5)), j1 = Math.min(NAV.nz - 1, Math.floor((c.maxZ + r - NAV.z0) / cs - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * NAV.nx + i] = 1;
    }
    NAV.t = now; return (NAV.g = g);
  }
  // does a walker of radius r get from a to b in a straight line? (live colliders, doors ignored as they open for guards)
  function navClear(ax, az, bx, bz, r) {
    const dx = bx - ax, dz = bz - az;
    for (const c of colliders) {
      if (!navCol(c)) continue;
      const x0 = c.minX - r, x1 = c.maxX + r, z0 = c.minZ - r, z1 = c.maxZ + r; let t0 = 0, t1 = 1;
      if (Math.max(ax, bx) < x0 || Math.min(ax, bx) > x1 || Math.max(az, bz) < z0 || Math.min(az, bz) > z1) continue;
      if (Math.abs(dx) < 1e-9) { if (ax < x0 || ax > x1) continue; } else { let u0 = (x0 - ax) / dx, u1 = (x1 - ax) / dx; if (u0 > u1) [u0, u1] = [u1, u0]; t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); }
      if (Math.abs(dz) < 1e-9) { if (az < z0 || az > z1) continue; } else { let u0 = (z0 - az) / dz, u1 = (z1 - az) / dz; if (u0 > u1) [u0, u1] = [u1, u0]; t0 = Math.max(t0, u0); t1 = Math.min(t1, u1); }
      if (t0 <= t1) return false;
    }
    return true;
  }
  function navFree(g, i, j) { // nearest free cell to (i,j)
    for (let rr = 0; rr < 20; rr++) for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== rr) continue; const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < NAV.nx && b < NAV.nz && !g[b * NAV.nx + a]) return b * NAV.nx + a;
    }
    return -1;
  }
  function navPath(ax, az, bx, bz) {
    const g = navGrid(), nx = NAV.nx, cs = NAV.cs, cell = (x, z) => [Math.round((x - NAV.x0) / cs - 0.5), Math.round((z - NAV.z0) / cs - 0.5)];
    const [si, sj] = cell(ax, az), [ti, tj] = cell(bx, bz);
    if (si < 0 || sj < 0 || si >= nx || sj >= NAV.nz || ti < 0 || tj < 0 || ti >= nx || tj >= NAV.nz) return null;
    const s = navFree(g, si, sj), t = navFree(g, ti, tj); if (s < 0 || t < 0) return null;
    const N = g.length, gs = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), shut = new Uint8Array(N), heap = [];
    const ti2 = t % nx, tj2 = (t / nx) | 0, h = (k) => { const i = k % nx, j = (k / nx) | 0, a = Math.abs(i - ti2), b = Math.abs(j - tj2); return Math.max(a, b) + 0.414 * Math.min(a, b); };
    const push = (k, f) => { heap.push([f, k]); let n = heap.length - 1; while (n > 0) { const p = (n - 1) >> 1; if (heap[p][0] <= heap[n][0]) break; [heap[p], heap[n]] = [heap[n], heap[p]]; n = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let n = 0; for (;;) { const l = n * 2 + 1, r = l + 1; let m = n; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === n) break; [heap[m], heap[n]] = [heap[n], heap[m]]; n = m; } } return top[1]; };
    gs[s] = 0; push(s, h(s)); let found = false, it = 0;
    while (heap.length && it++ < 40000) {
      const k = pop(); if (shut[k]) continue; shut[k] = 1; if (k === t) { found = true; break; }
      const i = k % nx, j = (k / nx) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= NAV.nz) continue;
        const n = b * nx + a; if (g[n] || shut[n]) continue;
        if (di && dj && (g[j * nx + a] || g[b * nx + i])) continue; // no cutting corners
        const c = gs[k] + (di && dj ? 1.414 : 1); if (c < gs[n]) { gs[n] = c; from[n] = k; push(n, c + h(n)); }
      }
    }
    if (!found) return null;
    const pts = []; for (let k = t; k !== -1 && k !== s; k = from[k]) pts.push([NAV.x0 + (k % nx + 0.5) * cs, NAV.z0 + (((k / nx) | 0) + 0.5) * cs]);
    pts.reverse(); pts.push([bx, bz]);
    // pull the string: keep only the corners
    const out = []; let cx = ax, cz = az, k = 0;
    while (k < pts.length) { let far = k; for (let m = pts.length - 1; m > k; m--) if (navClear(cx, cz, pts[m][0], pts[m][1], 0.22)) { far = m; break; } out.push(pts[far]); cx = pts[far][0]; cz = pts[far][1]; k = far + 1; }
    return out;
  }
  /* step o toward (tx,tz) at speed sp, round any walls in the way; returns the distance left. o.nav caches the detour. */
  function navStep(o, tx, tz, sp, dt) {
    { // a target inside a wall (or too close to one) moves to the nearest spot a guard can stand on
      const g = navGrid(), i = Math.round((tx - NAV.x0) / NAV.cs - 0.5), j = Math.round((tz - NAV.z0) / NAV.cs - 0.5);
      if (i >= 0 && j >= 0 && i < NAV.nx && j < NAV.nz && g[j * NAV.nx + i]) { const k = navFree(g, i, j); if (k >= 0) { tx = NAV.x0 + (k % NAV.nx + 0.5) * NAV.cs; tz = NAV.z0 + (((k / NAV.nx) | 0) + 0.5) * NAV.cs; } }
    }
    let gx = tx, gz = tz; const now = performance.now();
    if (o.nav && (Math.abs(o.nav.tx - tx) > 0.6 || Math.abs(o.nav.tz - tz) > 0.6 || now - o.nav.t > 6000)) o.nav = null;
    if (!o.nav && !navClear(o.x, o.z, tx, tz, 0.22)) { const p = navPath(o.x, o.z, tx, tz); o.nav = { tx, tz, t: now, pts: p || [] }; }
    if (o.nav) {
      const P = o.nav.pts; while (P.length > 1 && (EP.dist2(o.x, o.z, P[0][0], P[0][1]) < 0.3 || navClear(o.x, o.z, P[1][0], P[1][1], 0.22) && EP.dist2(o.x, o.z, P[0][0], P[0][1]) < 1.2)) P.shift();
      if (P.length) { gx = P[0][0]; gz = P[0][1]; if (P.length === 1) o.nav = null; } else o.nav = null;
    }
    const dx = gx - o.x, dz = gz - o.z, d = Math.hypot(dx, dz);
    if (d > 1e-4) { const st = Math.min(d, sp * dt); let nx = o.x + dx / d * st, nz = o.z + dz / d * st; [nx, nz] = collide(nx, nz, 0.3, (c) => c.kind !== 'door'); o.x = nx; o.z = nz; o.ry = EP.angLerp(o.ry || 0, Math.atan2(dx, dz), Math.min(1, dt * 7)); }
    return Math.hypot(tx - o.x, tz - o.z);
  }
  W.navPath = navPath; W.navStep = navStep; W.navClear = navClear;
  Object.assign(W, { build, update, render, resize, collide, rayWalls, roomOf, nextHop, heightAt, inBox, setDoor, setSegHP, setFlashlight, colliders, doors, segments, interact, lights, M, box, cyl });
  EP.world = W;
})(window.EP);
