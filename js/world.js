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
  W.PATROL = [[-16, 4], [-14, -10], [0, -3], [14, 0], [12, 10], [-4, 9]];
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
  const CHUNK = 40, CULL_R = 140; W.chunks = [];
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
    G.trunk = new THREE.CylinderGeometry(0.12, 0.22, 1, 6); G.trunk.translate(0, 0.5, 0);
    G.cone = new THREE.ConeGeometry(1, 1, 7); G.cone.translate(0, 0.5, 0);
    G.mats = { wire: M(0x6b6b62, null, { m: 0.8, r: 0.4 }), post: M(0x4a4e4a, null, { m: 0.6, r: 0.5 }), rock: M(0x4a4c46, EP.tex.make('concrete')), peak: M(0x2a2e2a), trunk: M(0x2a221a, EP.tex.make('bark')), needle: M(0x1d2a1c), dead: M(0x2e2a24), red: M(0x8a3a2a, null, { m: 0.6, r: 0.5 }), white: M(0xd0d0c8, null, { m: 0.6, r: 0.5 }), wood: M(0x3a342a, EP.tex.make('planks')) };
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
    W.maxPR = Math.min(window.devicePixelRatio || 1, 1.5); W.pr = W.maxPR;
    renderer.setPixelRatio(W.pr); renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(renderer.domElement);
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d110f); scene.fog = new THREE.FogExp2(0x1a201c, 0.04);
    camera = new THREE.PerspectiveCamera(EP.store.get('fov', 75), window.innerWidth / window.innerHeight, 0.04, 420);
    scene.add(camera);
    W.scene = scene; W.camera = camera; W.renderer = renderer;
    geos();
    lights.hemi = new THREE.HemisphereLight(0x9aa8a0, 0x1a1712, 0.55); scene.add(lights.hemi);
    lights.moon = new THREE.DirectionalLight(0xaab8d0, 0.35); lights.moon.position.set(-30, 50, 20); scene.add(lights.moon);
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
    W.LAMPS = [[-22, 2.6, 0], [7, 2.6 + UG_Y, -13], [18, 2.6 + UG_Y, -17], [15, 2.6 + UG_Y, -10], [21, 2.6 + UG_Y, -10], [-2, 2.4, 16.5], [-2, 5.3, 16.5], [20.5, 2.5, 16.5], [-15.5, 3.2, 14], [5, 2.6 + UG_Y, -8]];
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

    buildBooth(); buildBunker(); buildRadio(); buildGenerators(); buildGuardBarracks(); buildShop();
    buildFence(); buildLongWall(); buildRoadside(); buildTowers(); buildPath();
    if (EP.worldExtra) EP.worldExtra.build(W.api);
    if (EP.forest) EP.forest.build(W.api);
    buildLand(); buildRain();
    flushInst();
    window.addEventListener('resize', resize);
  }
  function resize() { if (!renderer) return; renderer.setSize(window.innerWidth, window.innerHeight); camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); }

  // ===== check room =====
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
      const g = new THREE.Group(), tan = M(0xb09050);
      box(0.36, 0.006, 0.48, M(0x9a7a40), 0, -0.008, 0, g); const stack = box(0.3, 0.006, 0.42, M(0xe6dcc3), 0.0, -0.003, 0.0, g);
      const piv = new THREE.Group(); piv.position.set(-0.18, 0, 0); g.add(piv);
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.008, 0.48), [tan, tan, new THREE.MeshStandardMaterial({ map: folderTex(), roughness: 0.9 }), tan, tan, tan]); cover.position.set(0.18, 0.004, 0); piv.add(cover);
      g.userData.cover = cover; g.userData.coverPiv = piv; g.userData.stack = stack; scene.add(g); return g;
    })();
    // the spare folder (a second, empty one can wait on the desk)
    I.folder2 = (() => { const g = new THREE.Group(); box(0.36, 0.014, 0.48, M(0xa88850), 0, 0, 0, g); box(0.2, 0.002, 0.05, M(0x5a4020), 0, 0.008, -0.17, g); scene.add(g); g.visible = false; return g; })();
    const nb = (col) => { const g = new THREE.Group(); box(0.26, 0.012, 0.36, M(0x6a4a2a), 0, 0, 0, g); const pages = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.012, 0.3), new THREE.MeshStandardMaterial({ map: null, color: 0xf0ece0, roughness: 0.9 })); pages.position.set(0, 0.012, 0.015); g.add(pages); g.userData.pages = pages; box(0.1, 0.022, 0.04, M(col, null, { m: 0.7 }), 0, 0.02, -0.16, g); scene.add(g); return g; };
    I.nb1 = nb(0x8a8a8a); I.nb2 = nb(0x8a2a1a); I.nb3 = nb(0x2a5a9a);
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
    for (let k = 0; k < 5; k++) box(0.6, 0.25, 0.012, M(k % 2 ? 0xc0a46a : 0xb09050), 0, 0.02, -0.2 + k * 0.08, drawer);
    box(0.72, 0.32, 0.02, M(0x56685a, null, { m: 0.5 }), 0, 0.45 - 0.95 + 0.0, 0.31, cab);
    W.drawer = drawer; drawer.userData.t = 0;
    addCol(-25.8, -25.0, -4.75, -4.15, 'furn');
    interact.push({ id: 'filing', x: S.cabinet[0], y: 0.95, z: S.cabinet[2] + 0.4, r: 1.5, label: () => EP.game.cabinetLabel(), use: () => EP.bus.emit('drawer') });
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
      interact.push({ id: 'maskdesk', x: -23.0, y: 0.95, z: -4.55, r: 1.8, hit: [0.25, 0.2], cond: () => !(EP.game.hasMask && EP.game.hasMask()), label: () => 'Take the gas mask', use: () => EP.bus.emit('maskdesk') }); }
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
    if (rules === 2) {
      g.fillStyle = '#e6dcc3'; g.fillRect(0, 0, 384, 512); g.strokeStyle = '#203a20'; g.lineWidth = 10; g.strokeRect(8, 8, 368, 496);
      g.fillStyle = '#2a1a10'; g.textAlign = 'center'; g.font = '700 40px Oswald, Impact, sans-serif'; g.fillText('CONDITIONS · REV. 2', 192, 62);
      g.font = '22px Oswald, sans-serif'; g.fillText('Count the faults on every sheet', 192, 98);
      const row = (y, col, sym, t1, t2) => { g.fillStyle = col; g.fillRect(30, y, 76, 76); g.fillStyle = '#fff'; g.font = '700 50px Oswald, sans-serif'; g.fillText(sym, 68, y + 56); g.fillStyle = '#2a1a10'; g.textAlign = 'left'; g.font = '700 30px Oswald, sans-serif'; g.fillText(t1, 122, y + 34); g.font = '23px Oswald, sans-serif'; g.fillText(t2, 122, y + 66); g.textAlign = 'center'; };
      row(118, '#2f8a3a', '✓', 'PASS', '0 – 3 wrong'); row(214, '#6a9a2a', '?', 'MAYBE PASS', '4 – 5 wrong: green or yellow'); row(310, '#c9a227', '!', 'QUARANTINE', '6 – 7 wrong'); row(406, '#b3241b', '✕', 'KILL', '8 or more wrong');
      g.strokeStyle = '#a8221a'; g.lineWidth = 3; g.beginPath(); g.moveTo(250, 470); g.lineTo(350, 470); g.stroke(); g.fillStyle = '#20307a'; g.font = 'italic 22px cursive'; g.fillText('Sokolov', 300, 462);
      if (condTexture) condTexture.needsUpdate = true; return;
    }
    g.fillStyle = '#e6dcc3'; g.fillRect(0, 0, 384, 512); g.strokeStyle = '#203a20'; g.lineWidth = 10; g.strokeRect(8, 8, 368, 496);
    g.fillStyle = '#2a1a10'; g.textAlign = 'center'; g.font = '700 46px Oswald, Impact, sans-serif'; g.fillText('CONDITIONS', 192, 70);
    g.font = '24px Oswald, sans-serif'; g.fillText('Count every box checked', 192, 112); g.fillText('on both notebook sheets', 192, 142);
    const row = (y, col, sym, t1, t2) => { g.fillStyle = col; g.fillRect(36, y, 90, 90); g.fillStyle = '#fff'; g.font = '700 60px Oswald, sans-serif'; g.fillText(sym, 81, y + 68); g.fillStyle = '#2a1a10'; g.textAlign = 'left'; g.font = '700 34px Oswald, sans-serif'; g.fillText(t1, 146, y + 40); g.font = '26px Oswald, sans-serif'; g.fillText(t2, 146, y + 76); g.textAlign = 'center'; };
    row(170, '#2f8a3a', '✓', 'PASS', '0 – 3 checked'); row(282, '#c9a227', '!', 'QUARANTINE', '4 – 6 checked'); row(394, '#b3241b', '✕', 'KILL', '7 or more checked');
    if (condTexture) condTexture.needsUpdate = true;
  }
  W.paintConditions = (r) => paintConditions(r);
  // the folder cover is a canvas: the drawn symbol is painted onto it
  let folderCanvas = null;
  function folderTex() { folderCanvas = EP.tex.canvas(256, 340); const t = new THREE.CanvasTexture(folderCanvas); W.folderTexture = t; paintFolder(null, 0); return t; }
  function paintFolder(sym, prog) {
    const g = folderCanvas.getContext('2d');
    g.fillStyle = '#c0a46a'; g.fillRect(0, 0, 256, 340); g.fillStyle = '#a88a50'; g.fillRect(0, 0, 256, 26);
    g.fillStyle = '#5a4020'; g.font = '700 22px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText('CASE FILE · POST 9', 128, 64);
    g.strokeStyle = '#5a4020'; g.lineWidth = 2; g.strokeRect(48, 110, 160, 160);
    if (sym && prog > 0) {
      const col = { g: '#1e7a2a', y: '#c9a227', r: '#b3241b' }[sym]; g.strokeStyle = col; g.lineWidth = 16; g.lineCap = 'round'; g.lineJoin = 'round';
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
    const H = 32, cx = -2, cz = 16.5, base = 3.2, top = 0.6, Y0 = UPPER_Y + 2.72;
    box(7.2, 0.3, 6.6, M(0x3a3e38, EP.tex.make('concrete')), cx, Y0 - 0.1, cz);
    const legPos = (sx, sz, y) => { const f = y / H, r = base + (top - base) * f; return [cx + sx * r, Y0 + y, cz + sz * r]; };
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 11; k++) {
      const y0 = k * H / 11, y1 = (k + 1) * H / 11, mat = k % 2 ? G.mats.white : G.mats.red, nm = k % 2 ? 'twW' : 'twR';
      corners.forEach((c, i) => { const n = corners[(i + 1) % 4]; strut(legPos(c[0], c[1], y0), legPos(c[0], c[1], y1), mat, 0.09 - k * 0.005, nm); strut(legPos(c[0], c[1], y0), legPos(n[0], n[1], y1), mat, 0.03, nm); strut(legPos(c[0], c[1], y1), legPos(n[0], n[1], y1), mat, 0.035, nm); });
    }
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
      box(1.6, 1.0, 1.0, M(0x5a6a3a, null, { m: 0.5 }), 0, 0.65, 0, g);
      cyl(0.32, 0.32, 0.9, M(0x8a2a1a, null, { m: 0.4 }), 0, 1.45, 0, 12, g).rotation.z = Math.PI / 2;
      cyl(0.06, 0.06, 1.6, M(0x2a2a2a), 0.65, 1.8, 0.25, 6, g);
      const lamp = box(0.1, 0.1, 0.02, M(0x000000, null, { e: 0xff2a1a, ei: 1 }), 0.5, 0.95, 0.51, g);
      box(0.5, 0.08, 0.02, M(0x111111), -0.3, 0.95, 0.51, g);
      const gauge = box(0.48, 0.06, 0.02, M(0x000000, null, { e: 0xd9b45a, ei: 1 }), -0.3, 0.95, 0.525, g);
      plane(0.4, 0.2, M(0xffffff, EP.tex.sign(['GEN ' + (i + 1)], { size: 100, w: 384, h: 160 })), x, 1.32, z + 0.52, 0);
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

  // ===== the land: a dense forest out to a mountain ring that closes the map =====
  function buildLand() {
    const rng = EP.RNG(77);
    const blocked = (x, z, pad) => (x > -52 && x < 36 && z > -30 && z < 32) || Math.abs(x - ROAD_X) < 6 || nearPath(x, z, pad) || EP.dist2(x, z, W.CACHE[0], W.CACHE[1]) < 9 || (EP.worldExtra && EP.worldExtra.clear(x, z));
    const pine = (x, z, h) => {
      inst('trunk', G.trunk, G.mats.trunk, x, 0, z, 0, rng.range(0, 6), 0, 1, h * 0.45, 1);
      for (let L = 0; L < 2; L++) { const r = (2.2 - L * 0.7) * rng.range(0.8, 1.2); inst('cone', G.cone, G.mats.needle, x, h * (0.25 + L * 0.32), z, 0, 0, 0, r, h * (0.55 - L * 0.1), r); }
    };
    // a full forest: thick where the work is (inside ~300 m), thinner out to the mountains
    const N_NEAR = 17000, N_FAR = 9000;
    for (let k = 0; k < N_NEAR + N_FAR; k++) {
      const R = k < N_NEAR ? 300 : MAP_R - 4, R0 = k < N_NEAR ? 0 : 300;
      let x, z, tries = 0;
      do { const a = rng.range(0, Math.PI * 2), d = Math.sqrt(rng.range((R0 / R) ** 2, 1)) * R; x = Math.cos(a) * d; z = Math.sin(a) * d; tries++; }
      while (tries < 30 && blocked(x, z, 5));
      if (tries >= 30) continue;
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
  const fogCol = new THREE.Color();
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
      lights.pool.forEach((L, k) => { const p = W.LAMPS[order[k][0]]; L.position.set(p[0], p[1], p[2]); L.userData.d = order[k][1]; L.userData.q = p[3] === 'q'; L.userData.rc = p[3] === 'rc'; L.userData.lab = p[3] === 'lab'; });
    }
    // underground without power only the red emergency lamps glow
    const inQ = env.qpower ? EP.lerp(0.9, 1.5, n) * (flickV > 0 ? flickV : 1) * (env.qflick != null ? Math.max(0.08, env.qflick) : 1) : 0;
    lights.pool.forEach((L) => { if (under && !pw) { L.color.setHex(0xff2a14); L.intensity = L.userData.d < 900 ? 0.55 : 0; } else { L.color.setHex(L.userData.lab ? 0xdcefff : L.userData.q || L.userData.rc ? 0xcfe8d2 : 0xffd59a); L.intensity = L.userData.d < 900 ? (L.userData.lab ? (env.labpower ? 1.4 : 0) : L.userData.q ? inQ : L.userData.rc ? (env.rcpower ? 1.5 : 0) : inI) : 0; } });
    if (W.emergency) W.emergency.forEach((m) => { m.material.emissiveIntensity = pw ? 0 : 1.6; });
    if (W.hatchLamp) W.hatchLamp.material.emissiveIntensity = pw ? 1.5 : 0;
    if (W.shift) { const sh = W.shift; sh.lamp.material.emissive.setHex(sh.on ? 0x2aff3a : 0xff2010); sh.lamp.material.emissiveIntensity = sh.powered ? (sh.on ? 2.2 : 1.4 + Math.sin(blink * 6) * 0.6) : 0; sh.piv.rotation.z = EP.damp(sh.piv.rotation.z, sh.on ? -1.0 : 1.0, 14, dt); }
    if (W.buzzer) { W.buzzer.t = Math.max(0, W.buzzer.t - dt); W.buzzer.btn.position.y = 0.085 - (W.buzzer.t > 0 ? 0.022 : 0); W.buzzer.btn.material.emissiveIntensity = W.buzzer.t > 0 ? 2 : 0.4; }
    W.bulbs.forEach((b) => { b.material.emissiveIntensity = inI > 0 ? 2 : 0; });
    if (W.extraBulbs) W.extraBulbs.forEach((b) => { b.material.emissiveIntensity = inI > 0 ? 2 : 0; });
    if (W.gears) W.gears.forEach((g, i) => { if (pw) g.rotation.z += dt * (i % 2 ? -1.2 : 1.6); });
    if (W.tabletScreen) W.tabletScreen.material.emissiveIntensity = pw ? 1.0 + Math.sin(blink * 7) * 0.08 : 0.15;
    if (W.groundPistol && W.groundPistol.visible) { const u = W.groundPistol.userData; u.glint.scale.setScalar(0.8 + Math.abs(Math.sin(blink * 3)) * 0.8); u.shaft.material.opacity = 0.12 + Math.abs(Math.sin(blink * 1.5)) * 0.12; }
    blink += dt; const on = Math.sin(blink * 3) > 0.2;
    if (W.towerLight) { W.towerLight.visible = on; W.towerLight2.visible = !on || !pw; }
    W.towerBeams.forEach((t) => { t.a += dt * t.s; t.lamp.rotation.y = t.a; t.beam.material.opacity = n > 0.5 && pw ? 0.07 : 0.0; });
    fogCol.setHSL(0.36, 0.07, under ? 0.008 : EP.lerp(0.3, 0.025, n)); scene.fog.color.copy(fogCol); scene.background.copy(fogCol); scene.fog.density = under ? 0.03 : env.fog;
    if (W.fire) { W.fire.scale.y = 0.8 + Math.random() * 0.5; W.fire.material.emissiveIntensity = 1.5 + Math.random(); }
    if (W.fire2) W.fire2.scale.y = 0.8 + Math.random() * 0.5;
    // shutter, drawer, locker, breaker doors animate toward their state
    W.shutter.userData.t = EP.damp(W.shutter.userData.t, W.shutterDown ? 1 : 0, 5, dt); W.shutter.position.y = EP.lerp(2.9, 1.55, W.shutter.userData.t);
    W.shutterLever.rotation.x = EP.damp(W.shutterLever.rotation.x, W.shutterDown ? 1.0 : -0.6, 10, dt);
    W.drawer.userData.t = Math.max(0, W.drawer.userData.t - dt); W.drawer.position.z = Math.sin(Math.min(1, W.drawer.userData.t / 1.2) * Math.PI) * 0.42;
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
    if (W.lightningKick > 0) { W.lightningKick -= dt; lights.hemi.intensity += 2.2 * (W.lightningKick / 0.25); }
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

  Object.assign(W, { build, update, render, resize, collide, rayWalls, roomOf, nextHop, heightAt, inBox, setDoor, setSegHP, setFlashlight, colliders, doors, segments, interact, lights, M, box, cyl });
  EP.world = W;
})(window.EP);
