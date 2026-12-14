/* First-person guard: movement, collision, mouse look, weapons, items, interaction, health and stress */
(function (EP) {
  let P_CLIP = null;
  'use strict';
  const $ = EP.$;
  const P = {
    x: -6, y: 0, z: 2, yaw: Math.PI / 2, pitch: 0, vx: 0, vz: 0, crouch: 0, stamina: 1,
    hp: 100, stress: 0, dead: false, seated: -1, flash: false, battery: 100, aim: 0,
    slot: 0, reloadT: 0, fireT: 0, recoil: 0, bob: 0, stepAcc: 0, holdT: 0, holdId: null, locked: false, sens: EP.store.get('sens', 1), lookDX: 0, lookDY: 0, mx: 0.5, my: 0.5, zoomFov: 0,
    inv: null
  };
  // everything that can sit in one of the three hotbar slots
  const DEFS = {
    baton: { name: 'Steel baton', kind: 'melee' }, hammer: { name: 'Repair hammer', kind: 'melee' },
    pistol: { name: 'Makarov', kind: 'gun' }, shotgun: { name: 'Shotgun', kind: 'gun' }, rifle: { name: 'Mosin rifle', kind: 'gun' },
    medkit: { name: 'Medkit', kind: 'item' }, cig: { name: 'Cigarettes', kind: 'item' }, vodka: { name: 'Vodka', kind: 'item' }, battery: { name: 'Battery', kind: 'item' },
    mask: { name: 'Gas mask', kind: 'gear' }
  };
  const KINDS = Object.keys(DEFS), BAR = 3, EMPTY = { id: '', name: 'Empty hands', kind: 'none' };
  function cur() { const k = P.inv && P.inv.bar && P.inv.bar[P.slot]; return k && DEFS[k] ? Object.assign({ id: k }, DEFS[k]) : EMPTY; }
  const GUNS = {
    pistol: { mag: 8, ammo: 'pistol', dmg: 34, small: 14.5, rate: 0.26, reload: 1.3, spread: 0.012, pellets: 1, range: 60, snd: 'pistol', kick: 0.04 },
    shotgun: { mag: 6, ammo: 'shells', dmg: 15, small: 8, rate: 0.85, reload: 2.4, spread: 0.07, pellets: 8, range: 26, snd: 'shotgun', kick: 0.12 },
    rifle: { mag: 5, ammo: 'rifle', dmg: 95, rate: 1.1, reload: 2.8, spread: 0.002, pellets: 1, range: 120, snd: 'rifle', kick: 0.14 }
  };
  // baton: hard hits that knock the changed back; hammer: light hits, mends wire
  const SMALL_T = ['mutant', 'brood', 'crawler', 'husk', 'screamer', 'mimic', 'stalker'];
  const MELEE = { baton: { dmg: 34, rate: 0.55, reach: 2.3, kb: 1 }, hammer: { dmg: 16, rate: 0.6, reach: 2.1, kb: 0.35, repair: 14 } };
  const keys = {};
  let W, cam, gunGroup, gunModels = {}, muzzle, tracerPool = [], sparks = [];
  let fpArm = null, fpHand = null, fpHand2 = null, body = null, vestHeld = null, maskHeld = null;
  const icons = {};
  // where the gloved right hand grips each thing you hold (in the gun group's space)
  const CLIPGRIP = [-0.145, -0.09, 0.02, 1.1, 0.0, -0.6]; P_CLIP = CLIPGRIP; // left hand on the clipboard's left edge
  const GRIP = { mask: [0, -0.07, 0.0, 0.1], pistol: [0.0, -0.05, 0.03, 0.25], shotgun: [0.0, -0.06, 0.1, 0.15], rifle: [0.0, -0.04, -0.02, 0.1], baton: [0.05, -0.01, -0.03, -0.3], hammer: [0.06, -0.09, 0.07, 0.4], medkit: [0, -0.06, -0.02, 0], cig: [0, -0.06, -0.02, 0], battery: [0, -0.06, -0.02, 0], vodka: [0, -0.07, -0.03, 0], h_id: [-0.02, -0.09, 0.08, 0.6], h_paper: [-0.02, -0.1, 0.1, 0.6], h_folder: [0.03, -0.12, 0.12, 0.6], h_marker_g: [0, -0.05, 0, 0.6], h_marker_y: [0, -0.05, 0, 0.6], h_marker_r: [0, -0.05, 0, 0.6], h_jerry: [0, 0.07, -0.05, 0], h_bag: [0.0, 0.06, -0.06, 0], h_parcel: [0.11, -0.12, 0.05, 0], h_sheet1: [0.09, -0.13, 0.01, 0.2], h_sheet2: [0.09, -0.13, 0.01, 0.2], h_nb1: [0.11, -0.12, 0.02, 0.2], h_nb2: [0.11, -0.12, 0.02, 0.2], h_nb3: [0.11, -0.12, 0.02, 0.2], h_sheet3: [0.09, -0.13, 0.01, 0.2], h_corpse: [0, 0.08, -0.08, 0], h_labbox: [0.11, -0.12, 0.05, 0] };

  function freshInv() {
    return { bar: [null, null, null], guns: { baton: false, hammer: false, pistol: false, shotgun: false, rifle: false }, mag: { pistol: 0, shotgun: 0, rifle: 0 }, ammo: { pistol: 0, shells: 0, rifle: 0 }, items: { medkit: 0, cig: 0, vodka: 0, battery: 0, brick: 0 }, gear: { mask: false, armor: false }, maskOff: false };
  }
  // an older save (nine fixed slots): keep the first three things owned, the rest is lost
  function fixInv(inv) {
    if (Array.isArray(inv.bar) && inv.bar.length === BAR) return inv;
    const bar = []; KINDS.forEach((k) => { if (bar.length >= BAR) return; const d = DEFS[k]; if ((d.kind === 'item' ? inv.items[k] > 0 : d.kind === 'gear' ? inv.gear && inv.gear.mask && inv.maskOff : inv.guns[k])) bar.push(k); });
    KINDS.forEach((k) => { if (bar.indexOf(k) >= 0) return; const d = DEFS[k]; if (d.kind === 'item') inv.items[k] = 0; else if (d.kind !== 'gear') inv.guns[k] = false; });
    while (bar.length < BAR) bar.push(null); inv.bar = bar; return inv;
  }
  // ---- the three slots: give, check, take
  function canGive(k) { const d = DEFS[k]; if (!d) return false; const i = P.inv.bar.indexOf(k); if (i >= 0) return d.kind === 'item'; if (d.kind === 'gear' && P.inv.gear && P.inv.gear.mask) return false; return P.inv.bar.indexOf(null) >= 0; }
  function give(k, n, o) {
    const inv = P.inv, d = DEFS[k]; if (!d || !canGive(k)) return false; n = n || 1;
    let i = inv.bar.indexOf(k);
    if (i >= 0) { inv.items[k] = (inv.items[k] || 0) + n; renderHotbar(); return true; }
    i = inv.bar.indexOf(null); inv.bar[i] = k;
    if (d.kind === 'item') inv.items[k] = n;
    else if (d.kind === 'gear') { inv.gear = inv.gear || {}; inv.gear.mask = true; inv.maskOff = true; }
    else { inv.guns[k] = true; if (d.kind === 'gun') inv.mag[k] = o && o.mag != null ? o.mag : GUNS[k].mag; }
    renderHotbar(); showSlot(); return true;
  }
  function takeSlot(i) {
    const inv = P.inv, k = inv.bar[i]; if (!k) return null; const d = DEFS[k]; let n = 1;
    inv.bar[i] = null;
    if (d.kind === 'item') { n = inv.items[k] || 0; inv.items[k] = 0; }
    else if (d.kind === 'gear') { inv.gear.mask = false; inv.maskOff = false; }
    else { inv.guns[k] = false; if (d.kind === 'gun') { n = inv.mag[k] || 0; inv.mag[k] = 0; } }
    P.reloadT = 0; renderHotbar(); showSlot(); return { k, n };
  }
  P.inv = freshInv();

  // ---- real-size models of the small items (in the hand, on the floor, on a desk, in the hotbar icons)
  function makeItem(k) {
    const g = new THREE.Group(), S = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6 }, o || {}));
    const bx = (w, h, d, m, x, y, z, p) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); (p || g).add(b); return b; };
    const cy = (rt, rb, h, m, x, y, z, seg, p) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), m); c.position.set(x, y, z); (p || g).add(c); return c; };
    if (k === 'medkit') { bx(0.24, 0.15, 0.08, S(0xb02a20, { roughness: 0.45 }), 0, 0.075, 0); bx(0.07, 0.022, 0.082, S(0xf0ece0), 0, 0.075, 0); bx(0.022, 0.07, 0.082, S(0xf0ece0), 0, 0.075, 0); bx(0.08, 0.02, 0.02, S(0x2a2a2a), 0, 0.16, 0); }
    else if (k === 'cig') { bx(0.055, 0.085, 0.022, S(0xd8cfa8), 0, 0.043, 0); bx(0.057, 0.022, 0.024, S(0xb02a20), 0, 0.06, 0); bx(0.057, 0.012, 0.024, S(0xe8e4d8), 0, 0.085, 0); const c1 = cy(0.0045, 0.0045, 0.05, S(0xf4f0e6), 0.012, 0.095, 0, 6); c1.rotation.z = 0.1; cy(0.0047, 0.0047, 0.016, S(0xc88a3a), 0.0095, 0.08, 0, 6).rotation.z = 0.1; }
    else if (k === 'battery') { cy(0.017, 0.017, 0.06, S(0x2a5a8a, { metalness: 0.3 }), 0, 0.03, 0); cy(0.0175, 0.0175, 0.018, S(0xc8a020, { metalness: 0.5 }), 0, 0.053, 0); cy(0.006, 0.006, 0.006, S(0xb8b8b8, { metalness: 0.8 }), 0, 0.064, 0, 8); }
    else if (k === 'vodka') { const gl = S(0xd8e8e4, { transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.1 }); cy(0.035, 0.035, 0.2, gl, 0, 0.1, 0); cy(0.012, 0.03, 0.06, gl, 0, 0.23, 0); cy(0.012, 0.012, 0.02, S(0xc8a020, { metalness: 0.6 }), 0, 0.27, 0, 8); cy(0.0355, 0.0355, 0.08, S(0xe8e0c8), 0, 0.1, 0); cy(0.0357, 0.0357, 0.02, S(0xb02a20), 0, 0.12, 0); }
    else if (k === 'mask') {
      // a Soviet-style rubber gas mask: grey-green face, two round glass eyepieces in steel rings, a speaking valve and a ribbed filter can at the front, black head straps
      const rub = S(0x434b3e, { roughness: 0.95 }), blk = S(0x161616, { roughness: 0.8 }), stl = S(0x7a7e78, { metalness: 0.7, roughness: 0.35 }), glas = S(0x2c3c40, { metalness: 0.6, roughness: 0.08, emissive: 0x0a1416 });
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 12), rub); face.scale.set(1.0, 1.3, 0.95); face.position.set(0, 0.13, 0); g.add(face);
      const chin = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), rub); chin.scale.set(1, 0.8, 1.05); chin.position.set(0, 0.05, 0.035); g.add(chin);
      [-1, 1].forEach((sx) => { const ring = cy(0.034, 0.034, 0.022, stl, sx * 0.042, 0.16, 0.088, 16); ring.rotation.x = Math.PI / 2; const gl = cy(0.028, 0.028, 0.024, glas, sx * 0.042, 0.16, 0.09, 16); gl.rotation.x = Math.PI / 2; });
      const valve = cy(0.026, 0.03, 0.03, stl, 0, 0.065, 0.1, 12); valve.rotation.x = Math.PI / 2;
      const can = cy(0.045, 0.045, 0.085, S(0x4a5236, { roughness: 0.5, metalness: 0.3 }), 0, 0.03, 0.15, 16); can.rotation.x = Math.PI / 2 + 0.35;
      [0.12, 0.17].forEach((zz) => { const r = cy(0.047, 0.047, 0.008, S(0x3a4028, { metalness: 0.3 }), 0, 0.03 + (zz - 0.15) * -0.35, zz, 16); r.rotation.x = Math.PI / 2 + 0.35; });
      [[0.2, 0.09], [0.13, 0.12], [0.06, 0.08]].forEach(([yy, r]) => { const st = new THREE.Mesh(new THREE.TorusGeometry(r, 0.008, 4, 14, Math.PI), blk); st.position.set(0, yy, -0.02); st.rotation.y = Math.PI / 2; st.rotation.z = Math.PI / 2; st.rotation.x = Math.PI; g.add(st); });
    }
    else if (gunModels[k]) { const c = gunModels[k].clone(); c.visible = true; g.add(c); }
    return g;
  }
  // little pictures of each item for the hotbar, rendered once with the game's own renderer
  function buildIcons() {
    try {
      const R = W.renderer, sz = 96, rt = new THREE.WebGLRenderTarget(sz, sz), sc = new THREE.Scene(), cm = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
      sc.add(new THREE.HemisphereLight(0xffffff, 0x404040, 1.1)); const dl = new THREE.DirectionalLight(0xffffff, 0.9); dl.position.set(1, 2, 2); sc.add(dl);
      const buf = new Uint8Array(sz * sz * 4), cv = document.createElement('canvas'); cv.width = cv.height = sz; const cx = cv.getContext('2d'), img = cx.createImageData(sz, sz);
      const prev = R.getRenderTarget(), cc = new THREE.Color(); R.getClearColor(cc); const ca = R.getClearAlpha();
      KINDS.forEach((k) => {
        const m = makeItem(k); m.traverse((o) => { o.visible = true; }); sc.add(m);
        if (k === 'pistol' || k === 'shotgun' || k === 'rifle') m.rotation.y = Math.PI / 2; else if (k === 'baton') m.rotation.z = 0.9; else if (k === 'hammer') m.rotation.y = 0.8; else if (k === 'mask') m.rotation.y = 0.5; else m.rotation.y = 0.6;
        const bb = new THREE.Box3().setFromObject(m), c = bb.getCenter(new THREE.Vector3()), r = bb.getSize(new THREE.Vector3()).length() * 0.5 || 0.1;
        cm.position.set(c.x + r * 1.2, c.y + r * 1.4, c.z + r * 3.0); cm.lookAt(c); cm.near = r * 0.1; cm.far = r * 20; cm.updateProjectionMatrix();
        R.setRenderTarget(rt); R.setClearColor(0x000000, 0); R.clear(); R.render(sc, cm); R.readRenderTargetPixels(rt, 0, 0, sz, sz, buf);
        for (let y = 0; y < sz; y++) for (let x = 0; x < sz; x++) { const si = ((sz - 1 - y) * sz + x) * 4, di = (y * sz + x) * 4; img.data[di] = buf[si]; img.data[di + 1] = buf[si + 1]; img.data[di + 2] = buf[si + 2]; img.data[di + 3] = buf[si + 3]; }
        cx.putImageData(img, 0, 0); icons[k] = cv.toDataURL(); sc.remove(m);
      });
      R.setRenderTarget(prev); R.setClearColor(cc, ca); rt.dispose();
    } catch (e) { /* no icons: the names still show */ }
  }
  function init() {
    W = EP.world; cam = W.camera;
    buildGuns();
    const canvas = W.renderer.domElement;
    canvas.addEventListener('click', () => { if (EP.game.canLock() && !P.locked) lock(); });
    document.addEventListener('pointerlockchange', () => {
      if (P.pseudo && document.pointerLockElement === canvas) { P.pseudo = false; canvas.style.cursor = ''; }
      if (P.pseudo) return;
      P.locked = document.pointerLockElement === canvas;
      EP.bus.emit('lockchange', P.locked);
    });
    document.addEventListener('mousemove', (e) => {
      if (!P.locked || P.dead) return;
      if (/^nb[123]$/.test(P.held)) { // the mouse moves a pen over the sheet instead of turning your head
        P.cursor.x = EP.clamp(P.cursor.x + e.movementX * 0.0022 * P.sens, -0.6, 0.6); P.cursor.y = EP.clamp(P.cursor.y - e.movementY * 0.0022 * P.sens, -0.9, 0.7);
        return;
      }
      /* the look is smoothed: mouse movement is banked and fed into the view over a few frames (no jitter, no lost
         movement), and turning has no limit: all the way round as many times as you like */
      const s = 0.0022 * P.sens * (P.aim > 0.5 ? 0.6 : 1);
      // ignore the odd huge jump some browsers report when the pointer lock starts or the window regains focus
      const mx = Math.abs(e.movementX) > 400 ? 0 : e.movementX, my = Math.abs(e.movementY) > 400 ? 0 : e.movementY;
      P.lookDX += -mx * s; P.lookDY += -my * s;
      if (P.pseudo) { P.mx = e.clientX / Math.max(1, window.innerWidth); P.my = e.clientY / Math.max(1, window.innerHeight); }
    });
    // without a real pointer lock (some embedded frames refuse it) the pointer stops at the edge of the window:
    // holding it near the left or right edge keeps turning, so you can still look all the way round
    document.addEventListener('mouseleave', () => { P.mx = 0.5; P.my = 0.5; });
    document.addEventListener('mousedown', (e) => {
      if (!P.locked) return;
      if (e.button === 0) { keys.fireQ = true; keys.mouse0 = true; }
      if (e.button === 2) keys.mouse2 = true;
    });
    document.addEventListener('mouseup', (e) => { if (e.button === 2) keys.mouse2 = false; if (e.button === 0) keys.mouse0 = false; });
    document.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.target && e.target.tagName === 'INPUT') return;
      keys[e.code] = true;
      if (e.code === 'Escape' && P.pseudo && P.locked) { unlock(); return; }
      if (P.keyHook && P.keyHook(e.code, e)) { e.preventDefault(); return; }
      if (!P.locked) return;
      if (e.code === 'KeyF') {
        // F: onto a jeep's machine gun (or down off it); anywhere else, the flashlight
        if (P.veh && P.veh.role === 1) { EP.veh.exit(); return; }
        if (!P.veh && focus && /^jeep\d$/.test(focus.id)) { EP.veh.enter(+focus.id.slice(4), 1); return; }
        toggleFlash();
      }
      if (e.code === 'KeyG') toggleMask();
      if (e.code === 'KeyR') reload();
      if (e.code === 'KeyQ') useItem();
      if (/^Digit[1-3]$/.test(e.code)) select(parseInt(e.code.slice(5), 10) - 1);
      if (e.code === 'KeyX') EP.bus.emit('dropslot');
      if (e.code === 'KeyV' && P.veh && P.veh.role === 0 && EP.veh) { EP.veh.thirdP = !EP.veh.thirdP; EP.fx.toast(EP.veh.thirdP ? 'Third-person driving (V for first person)' : 'First-person driving (V for third person)', '', 1400); }
      if (e.code === 'KeyE') { if (P.veh) { if (P.veh.role === 0) EP.veh.exit(); } else interactPress(); }
      if (e.code === 'Tab') { e.preventDefault(); EP.bus.emit('tab', true); }
    });
    window.addEventListener('keyup', (e) => { keys[e.code] = false; if (e.code === 'Tab') EP.bus.emit('tab', false); if (e.code === 'KeyE') { P.holdT = 0; P.holdId = null; $('progress').style.display = 'none'; } });
    window.addEventListener('wheel', (e) => { if (!P.locked || P.busy) return; select((P.slot + (e.deltaY > 0 ? 1 : -1) + BAR) % BAR); });
    window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
    renderHotbar();
  }
  // Pointer lock can be refused inside a sandboxed frame: fall back to plain mouse movement
  function lock() {
    const c = W.renderer.domElement;
    if (document.pointerLockElement === c || P.pseudo) return;
    let refused = false;
    try { const r = c.requestPointerLock(); if (r && r.catch) r.catch(() => { refused = true; }); } catch (e) { refused = true; }
    setTimeout(() => {
      if (document.pointerLockElement === c) return;
      if (refused || !document.pointerLockElement) { P.pseudo = true; P.locked = true; c.style.cursor = 'none'; EP.bus.emit('lockchange', true); }
    }, 450);
  }
  function unlock() {
    if (P.pseudo) { P.pseudo = false; P.locked = false; W.renderer.domElement.style.cursor = ''; EP.bus.emit('lockchange', false); return; }
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ---------- first-person guns ----------
  function buildGuns() {
    gunGroup = new THREE.Group(); cam.add(gunGroup); gunGroup.position.set(0.22, -0.2, -0.42);
    const metal = new THREE.MeshStandardMaterial({ color: 0x2a2c2a, metalness: 0.7, roughness: 0.4 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.7 });
    const B = (w, h, d, m, x, y, z, p) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; };
    const blued = new THREE.MeshStandardMaterial({ color: 0x1e2124, metalness: 0.85, roughness: 0.32 }), worn = new THREE.MeshStandardMaterial({ color: 0x3a3d40, metalness: 0.8, roughness: 0.45 });
    const bake = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.55 }), walnut = new THREE.MeshStandardMaterial({ color: 0x6a4224, roughness: 0.6 }), dkwood = new THREE.MeshStandardMaterial({ color: 0x3e2614, roughness: 0.7 });
    const hole = new THREE.MeshBasicMaterial({ color: 0x050505 }), rub = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.95 });
    const C = (rt, rb, h, m, x, y, z, p, seg) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 12), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, z); p.add(c); return c; };
    const ring = (r, t, m, x, y, z, p, arc) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 14, arc || Math.PI * 2), m); o.position.set(x, y, z); o.rotation.y = Math.PI / 2; p.add(o); return o; };
    // side profiles cut from real outlines (u forward, v up), extruded to thickness and bevelled so edges catch the light
    const prof = (pts, depth, m, p, bev) => {
      const sh = new THREE.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]); sh.closePath();
      const b = bev == null ? 0.0018 : bev, geo = new THREE.ExtrudeGeometry(sh, { depth: depth - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 6 });
      geo.translate(0, 0, -(depth - b * 2) / 2); geo.rotateY(Math.PI / 2);
      const mesh = new THREE.Mesh(geo, m); p.add(mesh); return mesh;
    };
    // the shape's u runs along -z (forward), so flip it: rotateY(+90°) maps u to -z
    const gripTex = new THREE.MeshStandardMaterial({ color: 0x4a2a18, roughness: 0.75 });
    // Makarov PM: tapered slide with rounded nose, cocking serrations and port, frame and dust cover, angled grip with star panels,
    // exposed spur hammer, round trigger guard, notch and blade sights
    let g = new THREE.Group();
    prof([[-0.022, 0.024], [0.143, 0.024], [0.149, 0.03], [0.149, 0.047], [0.141, 0.056], [0.02, 0.058], [-0.016, 0.057], [-0.022, 0.05]], 0.027, blued, g, 0.0025);
    prof([[-0.012, 0.004], [0.128, 0.004], [0.134, 0.012], [0.134, 0.024], [-0.012, 0.024]], 0.025, worn, g, 0.0015);
    prof([[-0.032, 0.022], [0.026, 0.022], [0.022, 0.006], [0.008, -0.086], [-0.028, -0.092], [-0.04, -0.082], [-0.036, 0.0]], 0.024, worn, g, 0.002);
    [-1, 1].forEach((sd) => { const gp = prof([[-0.03, 0.012], [0.016, 0.012], [0.004, -0.08], [-0.027, -0.084], [-0.034, -0.074], [-0.031, 0.0]], 0.003, gripTex, g, 0.0008); gp.position.x = sd * 0.0125;
      const star = new THREE.Mesh(new THREE.CircleGeometry(0.008, 5), new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.6 })); star.position.set(sd * 0.0142, -0.012, 0.009); star.rotation.y = sd * Math.PI / 2; g.add(star); });
    for (let k = 0; k < 8; k++) B(0.0285, 0.024, 0.0018, worn, 0, 0.04, 0.012 - k * 0.0042, g);
    B(0.002, 0.012, 0.03, hole, 0.0138, 0.046, -0.07, g);
    C(0.0052, 0.0052, 0.004, hole, 0, 0.038, -0.1495, g, 10);
    B(0.003, 0.007, 0.009, blued, 0, 0.061, -0.136, g); B(0.013, 0.007, 0.006, blued, 0, 0.061, 0.016, g); B(0.003, 0.004, 0.0062, hole, 0, 0.063, 0.016, g);
    const ham = prof([[-0.002, 0.0], [0.006, 0.0], [0.004, 0.022], [-0.008, 0.026], [-0.01, 0.018]], 0.008, blued, g, 0.0008); ham.position.set(0, 0.038, 0.022);
    ring(0.019, 0.0032, worn, 0, -0.004, -0.036, g, Math.PI); B(0.0045, 0.018, 0.004, blued, 0, 0.002, -0.04, g).rotation.x = 0.3;
    B(0.003, 0.006, 0.01, worn, 0.013, 0.018, -0.004, g);
    gunModels.pistol = g;
    // pump shotgun: bevelled steel receiver with a loading port, barrel with a ventilated rib and brass bead, magazine tube,
    // grooved walnut forend, four red shells in a side saddle, walnut stock with pistol grip and a black rubber pad
    g = new THREE.Group();
    const steelS = new THREE.MeshStandardMaterial({ color: 0x24272a, metalness: 0.85, roughness: 0.3 }), stockW = new THREE.MeshStandardMaterial({ color: 0x3e2212, roughness: 0.55 });
    prof([[-0.035, 0.0], [0.16, 0.0], [0.165, 0.008], [0.165, 0.062], [0.15, 0.072], [-0.02, 0.072], [-0.035, 0.06]], 0.038, steelS, g, 0.003);
    B(0.003, 0.02, 0.06, hole, 0.0195, 0.044, -0.06, g); B(0.003, 0.01, 0.07, hole, 0, -0.0005, -0.07, g);
    C(0.0125, 0.0125, 0.58, blued, 0, 0.052, -0.45, g, 16); C(0.009, 0.009, 0.014, hole, 0, 0.052, -0.737, g, 12);
    B(0.008, 0.004, 0.57, worn, 0, 0.067, -0.45, g); for (let k = 0; k < 14; k++) B(0.006, 0.004, 0.006, steelS, 0, 0.0625, -0.18 - k * 0.04, g);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.003, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8b860, metalness: 0.8, roughness: 0.25 })); bead.position.set(0, 0.072, -0.73); g.add(bead);
    C(0.0105, 0.0105, 0.5, worn, 0, 0.024, -0.41, g, 14); C(0.0125, 0.0125, 0.016, steelS, 0, 0.024, -0.655, g, 14);
    B(0.016, 0.03, 0.012, steelS, 0, 0.038, -0.66, g);
    const pump = new THREE.Group(); pump.position.set(0, 0.024, -0.32); g.add(pump);
    prof([[-0.085, -0.016], [0.085, -0.016], [0.092, -0.004], [0.092, 0.016], [-0.092, 0.016], [-0.092, -0.004]], 0.044, stockW, pump, 0.004);
    for (let k = 0; k < 9; k++) { const rr = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.0018, 4, 16), dkwood); rr.position.set(0, -0.001, -0.072 + k * 0.018); pump.add(rr); }
    const saddle = new THREE.Group(); saddle.position.set(-0.021, 0.035, -0.06); g.add(saddle); B(0.004, 0.03, 0.1, rub, 0, 0, 0, saddle);
    const shellM = new THREE.MeshStandardMaterial({ color: 0xa01a14, roughness: 0.55 }), brass = new THREE.MeshStandardMaterial({ color: 0xc89a40, metalness: 0.8, roughness: 0.3 });
    for (let k = 0; k < 4; k++) { const sh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.05, 10), shellM); sh2.position.set(-0.008, 0.008, -0.036 + k * 0.024); saddle.add(sh2); const bs = new THREE.Mesh(new THREE.CylinderGeometry(0.0098, 0.0098, 0.012, 10), brass); bs.position.set(-0.008, -0.02, -0.036 + k * 0.024); saddle.add(bs); }
    ring(0.021, 0.0035, worn, 0, -0.01, 0.005, g, Math.PI); B(0.005, 0.02, 0.004, blued, 0, -0.004, 0.003, g).rotation.x = 0.35;
    B(0.006, 0.006, 0.012, worn, 0.0, 0.074, 0.12, g);
    prof([[0.035, 0.064], [0.035, -0.008], [0.012, -0.03], [-0.005, -0.075], [-0.03, -0.08], [-0.04, -0.06], [-0.05, -0.04], [-0.22, -0.085], [-0.235, -0.085], [-0.235, 0.048], [-0.12, 0.045], [-0.03, 0.06]], 0.036, stockW, g, 0.004);
    prof([[-0.235, -0.088], [-0.252, -0.088], [-0.252, 0.052], [-0.235, 0.052]], 0.04, rub, g, 0.003);
    const swv = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0015, 4, 10), worn); swv.position.set(0, -0.082, 0.2); swv.rotation.y = Math.PI / 2; g.add(swv);
    g.userData.pump = pump;
    gunModels.shotgun = g;
    // Mosin-Nagant: long walnut stock to the muzzle with two steel bands, hooded front sight, bolt with a straight handle and ball knob, box magazine
    g = new THREE.Group();
    C(0.009, 0.011, 0.9, blued, 0, 0.05, -0.5, g, 12); C(0.006, 0.006, 0.01, hole, 0, 0.05, -0.952, g, 8);
    B(0.004, 0.012, 0.012, blued, 0, 0.064, -0.93, g); ring(0.011, 0.002, blued, 0, 0.064, -0.93, g, Math.PI);
    B(0.038, 0.034, 0.72, walnut, 0, 0.028, -0.38, g); B(0.03, 0.012, 0.5, dkwood, 0, 0.05, -0.45, g);
    [-0.32, -0.62].forEach((z) => { const bd = ring(0.024, 0.003, worn, 0, 0.034, z, g); bd.scale.set(1, 0.8, 1); });
    B(0.03, 0.03, 0.05, worn, 0, 0.068, -0.16, g); B(0.024, 0.01, 0.05, blued, 0, 0.083, -0.16, g);
    C(0.011, 0.011, 0.14, worn, 0, 0.06, -0.03, g, 12); const bolt = new THREE.Group(); bolt.position.set(0.012, 0.06, 0.02); bolt.rotation.z = -1.1; g.add(bolt);
    { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.06, 8), worn); h.position.y = -0.03; bolt.add(h); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.009, 10, 8), worn); kn.position.y = -0.062; bolt.add(kn); }
    B(0.026, 0.035, 0.07, blued, 0, -0.005, -0.04, g); ring(0.018, 0.003, worn, 0, -0.01, 0.025, g, Math.PI); B(0.004, 0.018, 0.004, blued, 0, -0.004, 0.022, g).rotation.x = 0.3;
    const st = new THREE.Group(); st.position.set(0, 0.02, 0.06); st.rotation.x = 0.1; g.add(st);
    B(0.03, 0.04, 0.09, walnut, 0, -0.01, 0.02, st); B(0.036, 0.075, 0.22, walnut, 0, -0.03, 0.17, st); B(0.038, 0.08, 0.012, worn, 0, -0.03, 0.285, st);
    gunModels.rifle = g;
    // items
    // the small things: a smaller copy of each real model sits in your hand, so you can tell them apart
    const box = (c) => { const gg = new THREE.Group(); B(0.12, 0.08, 0.1, new THREE.MeshStandardMaterial({ color: c }), 0, 0, -0.05, gg); return gg; };
    gunModels.repair = box(0x6a5a2a);
    const inHand = (k, sc, x, y, z, rx, ry, rz) => { const gg = new THREE.Group(), m = makeItem(k); m.scale.setScalar(sc); m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); gg.add(m); return gg; };
    gunModels.medkit = inHand('medkit', 0.4, 0, -0.01, -0.07, 0.25, 0.3, 0);
    gunModels.cig = inHand('cig', 0.65, 0, -0.01, -0.06, 0.3, 0.4, 0);
    gunModels.battery = inHand('battery', 0.75, 0, -0.01, -0.05, 0.2, 0, 0.3);
    gunModels.vodka = inHand('vodka', 0.5, 0, -0.05, -0.06, 0.15, 0, -0.1);
    gunModels.mask = inHand('mask', 0.42, -0.005, -0.075, -0.06, 0.25, 0.5, 0.05);
    maskHeld = makeItem('mask'); maskHeld.visible = false; maskHeld.rotation.y = Math.PI; cam.add(maskHeld);
    g = new THREE.Group(); const bt = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x3a3c3e, metalness: 0.85, roughness: 0.3 })); bt.rotation.x = -0.35; bt.rotation.z = 0.25; bt.position.set(0.04, 0.02, -0.08); g.add(bt); gunModels.baton = g;
    // claw hammer held upright in the fist: wooden handle, steel head across the top, claw at the back
    g = new THREE.Group(); const hp = new THREE.Group(); g.add(hp); hp.rotation.set(-0.2, 0.5, 0.45); hp.position.set(0.06, -0.1, 0.06); hp.scale.setScalar(0.62);
    const steel = new THREE.MeshStandardMaterial({ color: 0x5a5e62, metalness: 0.85, roughness: 0.3 });
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.3, 10), new THREE.MeshStandardMaterial({ color: 0x8a5a2a, roughness: 0.6 })); handle.position.y = 0.11; hp.add(handle);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.9 })); grip.position.y = 0.0; hp.add(grip);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.035, 0.075), steel); head.position.set(0, 0.27, -0.03); hp.add(head);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), steel); face.rotation.x = Math.PI / 2; face.position.set(0, 0.27, -0.08); hp.add(face);
    [-1, 1].forEach((sd) => { const claw = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.07), steel); claw.position.set(sd * 0.008, 0.262, 0.035); claw.rotation.x = -0.45; hp.add(claw); });
    gunModels.hammer = g;
    // things carried in the hand
    const paperM = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 });
    const held = (w, d, c) => { const gg = new THREE.Group(); const m = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.006, d * 0.5), paperM(c)); m.rotation.x = 0.7; m.position.set(-0.05, -0.06, 0.05); gg.add(m); return gg; };
    gunModels.h_id = held(0.11, 0.15, 0x7a2a1a); gunModels.h_paper = held(0.2, 0.28, 0xd7dfc9); gunModels.h_folder = held(0.34, 0.46, 0x2c1a0b); gunModels.h_folder.children[0].scale.y = 5; // a dark, thick, padded case file
    // the notebook is a real clipboard held up in front of you; its sheet is a live canvas you check off
    const clip = (tex) => { const gg = new THREE.Group(); const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.33, 0.008), new THREE.MeshStandardMaterial({ color: 0x2e1c0c, roughness: 0.8 })); gg.add(board);
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), new THREE.MeshBasicMaterial({ map: tex })); sheet.position.set(0, -0.01, 0.0052); gg.add(sheet);
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.02), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, metalness: 0.8, roughness: 0.3 })); cl.position.set(0, 0.16, 0.01); gg.add(cl);
      gg.userData.sheet = sheet; return gg; };
    gunModels.h_nb1 = clip(EP.desk.nbTexture(0)); gunModels.h_nb2 = clip(EP.desk.nbTexture(1)); gunModels.h_nb3 = clip(EP.desk.nbTexture(2));
    const sheetM = (tex) => { const gg = new THREE.Group(); const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.21, 0.29), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })); gg.add(sh); gg.userData.sheet = sh; return gg; };
    gunModels.h_sheet1 = sheetM(EP.desk.sheetTexture(0)); gunModels.h_sheet2 = sheetM(EP.desk.sheetTexture(1)); gunModels.h_sheet3 = sheetM(EP.desk.sheetTexture(2));
    ['g', 'y', 'r'].forEach((k) => { const col = { g: 0x2f9a3a, y: 0xd9b42a, r: 0xb3241b }[k]; const gg = new THREE.Group(); const b = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.14, 8), new THREE.MeshStandardMaterial({ color: 0xe8e4d8 })); gg.add(b); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 8), new THREE.MeshStandardMaterial({ color: col })); c.position.y = 0.075; gg.add(c); const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.009, 0.02, 6), new THREE.MeshStandardMaterial({ color: col })); tip.position.y = -0.08; gg.add(tip); gg.rotation.set(0.6, 0, 0.3); gunModels['h_marker_' + k] = gg; });
    g = new THREE.Group(); const pc = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.22, 0.25), new THREE.MeshStandardMaterial({ color: 0x9a7a4a, roughness: 0.9 })); pc.position.set(-0.04, -0.1, -0.06); g.add(pc); const pt = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.02, 0.05), new THREE.MeshStandardMaterial({ color: 0x2a2a22 })); pt.position.set(-0.04, 0.01, -0.06); g.add(pt); gunModels.h_parcel = g;
    g = new THREE.Group(); const jc = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.12), new THREE.MeshStandardMaterial({ color: 0x8a2a1a, metalness: 0.3, roughness: 0.5 })); jc.position.set(0, -0.08, -0.05); g.add(jc); gunModels.h_jerry = g;
    // a black trash bag held by its tied neck; it swells as it fills
    g = new THREE.Group(); const sackM = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.25, metalness: 0.2 });
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), sackM); sack.scale.set(1, 1.25, 0.9); sack.position.set(0, -0.2, -0.06); g.add(sack);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.05, 0.08, 8), sackM); neck.position.set(0, -0.02, -0.06); g.add(neck);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.008, 5, 10), new THREE.MeshStandardMaterial({ color: 0xc9a227 })); tie.rotation.x = Math.PI / 2; tie.position.set(0, 0.01, -0.06); g.add(tie);
    g.userData.sack = sack; gunModels.h_bag = g;
    // a purple-marked body in a grey shroud, slung in both arms
    g = new THREE.Group(); const shroud = new THREE.MeshStandardMaterial({ color: 0x3a3640, roughness: 0.7 });
    const bod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.0, 10), shroud); bod.rotation.z = Math.PI / 2 - 0.15; bod.position.set(-0.12, -0.2, -0.12); g.add(bod);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.06), new THREE.MeshStandardMaterial({ color: 0xc01818, emissive: 0xb01010, emissiveIntensity: 1.2 })); stripe.position.set(-0.12, -0.2, -0.12); stripe.rotation.z = -0.15; g.add(stripe);
    gunModels.h_corpse = g;
    // the steel sample box (open and empty, or sealed with the biohazard tag)
    g = new THREE.Group(); const steelB = new THREE.MeshStandardMaterial({ color: 0x9aa0a4, metalness: 0.7, roughness: 0.35 });
    const bx = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.22), steelB); bx.position.set(-0.04, -0.12, -0.06); g.add(bx);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.31, 0.02, 0.23), steelB); lid.position.set(-0.04, -0.03, -0.06); g.add(lid);
    const tag = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.004, 0.08), new THREE.MeshStandardMaterial({ color: 0xd9b42a })); tag.position.set(-0.04, -0.018, -0.06); g.add(tag);
    g.userData.lid = lid; g.userData.tag = tag; gunModels.h_labbox = g;
    // day 8: the pole bag over your shoulder, the poles' tops showing at its mouth
    g = new THREE.Group(); { const cv = new THREE.MeshStandardMaterial({ color: 0x4e5536, roughness: 0.95 }), poleM = new THREE.MeshStandardMaterial({ color: 0x8a9094, metalness: 0.75, roughness: 0.35 });
      const bagB = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 1.0, 10), cv); bagB.position.y = 0.3; g.add(bagB);
      for (let k = 0; k < 3; k++) { const st = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.01, 4, 12), new THREE.MeshStandardMaterial({ color: 0x2a2418 })); st.rotation.x = Math.PI / 2; st.position.y = 0.0 + k * 0.3; g.add(st); }
      const tops = []; for (let k = 0; k < 6; k++) { const tp = new THREE.Group(); tp.position.set(Math.sin(k) * 0.04, 0.82, Math.cos(k) * 0.04); g.add(tp); const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.18, 6), poleM); tp.add(sh); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), new THREE.MeshStandardMaterial({ color: 0x2a2a26 })); kn.position.y = 0.1; tp.add(kn); tops.push(tp); }
      g.userData.tops = tops; g.rotation.set(-0.3, 0, 0.55); g.position.set(-0.02, -0.36, 0.06); }
    gunModels.h_polebag = g;
    // the breaker bag held low; when a mini breaker is out it sits in your hand above it, face to you
    g = new THREE.Group(); { const lea = new THREE.MeshStandardMaterial({ color: 0x4a3220, roughness: 0.7 });
      const sat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.1), lea); sat.position.set(-0.05, -0.2, 0.02); g.add(sat);
      const fl = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.015, 0.11), new THREE.MeshStandardMaterial({ color: 0x3a2818 })); fl.position.set(-0.05, -0.11, 0.02); g.add(fl);
      const mb = new THREE.Group(); mb.position.set(-0.08, -0.02, -0.06); mb.rotation.x = 0.45; g.add(mb);
      const bm = new THREE.MeshStandardMaterial({ color: 0x8a8a74, metalness: 0.4, roughness: 0.5 }); mb.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.05), bm));
      const fc = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.11), new THREE.MeshStandardMaterial({ color: 0x2a2a26 })); fc.position.z = 0.026; mb.add(fc);
      const lvs = []; for (let l = 0; l < 4; l++) { const lv = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.006), new THREE.MeshStandardMaterial({ color: 0xb0b0a8 })); lv.position.set(-0.03 + l * 0.02, 0, 0.034); mb.add(lv); lvs.push(lv); }
      const lampM = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, emissive: 0xff2a1a, emissiveIntensity: 1.2 }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 6), lampM); lamp.position.set(0.035, -0.045, 0.03); mb.add(lamp);
      g.userData.mb = mb; g.userData.lvs = lvs; g.userData.lampM = lampM; }
    gunModels.h_brkbag = g;
    for (const k in gunModels) { gunModels[k].visible = false; gunGroup.add(gunModels[k]); }
    // a gloved right hand and greatcoat sleeve under whatever you hold
    const sleeveM = EP.human.M(0x4e5048, { roughness: 0.95 }), gloveM = EP.human.M(0x1e1b16, { roughness: 0.75 }), cuffM = EP.human.M(0xa8221a, { roughness: 0.8 });
    const mkArm = () => {
      const a = new THREE.Group();
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.05, 0.09), gloveM); a.add(palm);
      for (let k = 0; k < 4; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.022, 0.05), gloveM); f.position.set(-0.027 + k * 0.018, 0.012, -0.055); f.rotation.x = 0.9; a.add(f); }
      const th = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.05), gloveM); th.position.set(-0.045, 0.01, -0.01); th.rotation.y = 0.6; a.add(th);
      const sl = new THREE.Group(); sl.position.set(0.02, -0.02, 0.05); a.add(sl); sl.rotation.set(0.75, 0.45, 0);
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.035, 10), cuffM); cuff.rotation.x = Math.PI / 2; cuff.position.z = 0.02; sl.add(cuff);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.36, 10), sleeveM); arm.rotation.x = Math.PI / 2; arm.position.z = 0.2; sl.add(arm);
      return a;
    };
    fpHand = mkArm(); gunGroup.add(fpHand);
    /* the left hand: a mirrored glove that cups the shotgun's pump (and rides it back and forth) */
    fpHand2 = mkArm(); fpHand2.scale.x = -1; fpHand2.visible = false; gunGroup.add(fpHand2);
    { const ext = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.5, 10), sleeveM); ext.rotation.x = Math.PI / 2; ext.position.z = 0.62; fpHand2.children[6].add(ext); }
    fpArm = mkArm(); fpArm.visible = false; cam.add(fpArm);
    // a vest that you pull on when you buy armour
    vestHeld = new THREE.Group(); const vm = EP.human.M(0x3c4430, { roughness: 0.95 });
    const vb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.06), vm); vestHeld.add(vb);
    [-0.1, 0, 0.1].forEach((x) => { const pc = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x4a5238 })); pc.position.set(x, -0.12, 0.05); vestHeld.add(pc); });
    vestHeld.visible = false; cam.add(vestHeld);
    // your own body, seen when you look down; it shows the armour you wear
    body = EP.human.build({ coat: 0x565850, hat: 'ushanka', gloves: true }); EP.human.hideHead(body, true); W.scene.add(body);
    muzzle = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true, opacity: 0, depthWrite: false }));
    gunGroup.add(muzzle);
    // tracers
    for (let i = 0; i < 10; i++) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3));
      const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0 })); l.frustumCulled = false; W.scene.add(l); tracerPool.push({ l, t: 0 });
    }
    // blood / spark particles
    for (let i = 0; i < 40; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.03, 4, 3), new THREE.MeshBasicMaterial({ color: 0x5a0a08 })); s.visible = false; W.scene.add(s); sparks.push({ s, t: 0, vx: 0, vy: 0, vz: 0 }); }
    buildIcons(); renderHotbar();
    showSlot();
  }
  EP.clipGrip = () => P_CLIP;
  function showSlot() {
    for (const k in gunModels) gunModels[k].visible = false;
    P.raiseT = 0.22;
    if (/^nb[123]$/.test(P.held)) { P.cursor.x = 0; P.cursor.y = -0.1; }
    let gk = null;
    if (P.held) { if (gunModels['h_' + P.held]) { gunModels['h_' + P.held].visible = true; gk = 'h_' + P.held; } }
    // the day-8 bags show what is left in them, and the mini breaker in your hand
    if (P.held === 'polebag' && EP.town) { const S0 = EP.town.S(), n = S0 && S0.tw ? S0.tw.pn : 6; gunModels.h_polebag.userData.tops.forEach((tp, i) => { tp.visible = i < n; }); }
    if (P.held === 'brkbag' && EP.town) { const u = gunModels.h_brkbag.userData, S0 = EP.town.S(), bl = S0 && S0.tw ? S0.tw.bl : 0; u.mb.visible = EP.town.boxOut() && !EP.town.panelOpen(); u.lvs.forEach((lv, l) => { lv.rotation.x = bl & (1 << l) ? 0.7 : -0.7; }); u.lampM.emissive.setHex(EP.town.armed() ? 0x3aff5a : 0xff2a1a); }
    else {
      const s0 = cur();
      if (s0.id && gunModels[s0.id] && P.seated < 0 && !(P.equipT > 0 && P.equipKind === 'mask')) { gunModels[s0.id].visible = true; gk = s0.id; }
    }
    if (fpHand) { const gp = GRIP[gk]; fpHand.visible = !!gp; if (gp) { fpHand.position.set(gp[0], gp[1], gp[2]); fpHand.rotation.set(gp[3], 0, 0); } }
    if (fpHand2) {
      const sg = gunModels.shotgun, two = gk === 'shotgun' && sg && sg.userData.pump;
      /* a clipboard is held by its left edge in the left hand, clear of the sheet, so every line on it can be read */
      const clipHeld = /^h_nb[123]$/.test(gk || '');
      fpHand2.visible = !!two || clipHeld;
      if (two) placeLeft();
      else if (clipHeld) { fpHand.visible = false; fpHand2.position.set(CLIPGRIP[0], CLIPGRIP[1], CLIPGRIP[2]); fpHand2.rotation.set(CLIPGRIP[3], CLIPGRIP[4], CLIPGRIP[5]); }
    }
    if (P.held) return;
    const s = cur();
    const mz = s.id === 'rifle' ? -0.97 : s.id === 'shotgun' ? -0.66 : -0.16;
    muzzle.position.set(0, 0.03, mz);
  }
  function placeLeft() {
    const sg = gunModels.shotgun; sg.updateMatrix();
    const v = sg.userData.pump.position.clone().applyMatrix4(sg.matrix);
    fpHand2.position.set(v.x - 0.012, v.y - 0.045, v.z + 0.02); fpHand2.rotation.set(-0.45, 0.2, 0.3);
  }
  function select(i) {
    if (i < 0 || i >= BAR) return;
    P.slot = i; P.reloadT = 0; showSlot(); renderHotbar(); EP.audio.click(700, 0.06);
  }
  function renderHotbar() {
    const hb = $('hotbar'); if (!hb) return;
    hb.textContent = '';
    for (let i = 0; i < BAR; i++) {
      const id = P.inv.bar[i], s = id ? DEFS[id] : null, d = document.createElement('div');
      d.className = 'slot big' + (i === P.slot ? ' sel' : '') + (s ? '' : ' empty');
      const k = document.createElement('span'); k.className = 'k'; k.textContent = String(i + 1); d.appendChild(k);
      if (s && icons[id]) { const im = document.createElement('img'); im.className = 'ico'; im.src = icons[id]; im.alt = ''; d.appendChild(im); }
      if (s && s.kind === 'item') { const q = document.createElement('span'); q.className = 'q'; q.textContent = '×' + (P.inv.items[id] || 0); d.appendChild(q); }
      if (s && s.kind === 'gun') { const q = document.createElement('span'); q.className = 'q'; q.textContent = (P.inv.mag[id] || 0) + '/' + (P.inv.ammo[GUNS[id].ammo] || 0); d.appendChild(q); }
      const n = document.createElement('span'); n.className = 'nm'; n.textContent = s ? s.name : 'empty'; d.appendChild(n);
      hb.appendChild(d);
    }
    const s = cur();
    if (P.held) { $('hWeapon').textContent = 'Carrying: ' + ({ id: 'passport', paper: 'entry paper', folder: 'folder', nb1: 'papers notebook', nb2: 'visual notebook', nb3: 'vitals notebook', sheet1: 'torn sheet', sheet2: 'torn sheet', sheet3: 'torn sheet', parcel: 'parcel', marker_g: 'green marker', marker_y: 'yellow marker', marker_r: 'red marker', jerry: 'jerry can', bag: 'trash bag', polebag: 'pole bag', brkbag: 'breaker bag', corpse: 'body', labbox: 'sample box' }[P.held] || P.held); $('hAmmo').textContent = P.held === 'brkbag' ? '[E] breaker' : '[E] place'; return; }
    if (s.kind === 'none') { $('hWeapon').textContent = 'Empty hands'; $('hAmmo').textContent = P.inv.bar.indexOf(null) >= 0 ? 'E: pick up · X: set it on a desk' : ''; }
    else if (s.kind === 'gear') { $('hWeapon').textContent = 'Gas mask'; $('hAmmo').textContent = 'Click to put it on · G takes it off'; }
    else if (s.kind === 'melee') { $('hWeapon').textContent = s.name; $('hAmmo').textContent = s.id === 'hammer' ? 'Mend wire · five blows rebuild concrete' : 'Click to strike'; }
    else if (s.kind === 'gun') {
      const G = GUNS[s.id];
      $('hWeapon').textContent = P.inv.guns[s.id] ? s.name : s.name + ' (not issued)';
      $('hAmmo').textContent = P.inv.guns[s.id] ? P.inv.mag[s.id] + ' / ' + P.inv.ammo[G.ammo] : '—';
    } else { $('hWeapon').textContent = s.name; $('hAmmo').textContent = '× ' + (P.inv.items[s.id] || 0) + '   click or Q to use'; }
  }

  function toggleFlash() {
    if (P.battery <= 0) { EP.fx.toast('Flashlight battery is dead. Use a battery from your hotbar.', 'warn'); EP.audio.click(400, 0.05); return; }
    P.flash = !P.flash; EP.audio.click(P.flash ? 1500 : 1100, 0.07);
  }
  function reload() {
    const s = cur(); if (s.kind !== 'gun' || !P.inv.guns[s.id] || P.reloadT > 0) return;
    const G = GUNS[s.id];
    if (P.inv.mag[s.id] >= G.mag || P.inv.ammo[G.ammo] <= 0) return;
    P.reloadT = G.reload; EP.audio.reload();
  }
  function finishReload() {
    const s = cur(); const G = GUNS[s.id];
    const need = G.mag - P.inv.mag[s.id], take = Math.min(need, P.inv.ammo[G.ammo]);
    P.inv.mag[s.id] += take; P.inv.ammo[G.ammo] -= take; renderHotbar();
  }
  function melee(s) {
    const Mx = MELEE[s.id];
    if (!P.inv.guns[s.id] || P.fireT > 0) return;
    P.fireT = Mx.rate; P.swingT = 0.32; EP.audio.swing();
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const hl = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / hl, dz = dir.z / hl;
    const hit = EP.monsters.meleeHit(P.x, P.z, dx, dz, Mx.reach);
    // the condemned: the baton knocks a runner flat, and finishes anyone already down
    const ch = !hit && EP.cull && EP.cull.meleeHit(P.x, P.z, dx, dz, Mx.reach);
    if (ch) { EP.bus.emit('hitCull', ch.id, Mx.dmg, s.id === 'baton'); EP.audio.clank(ch.x, ch.z, 0.8); splat(ch.x, 1.0, ch.z, 0x5a0a08); P.shake = Math.max(P.shake || 0, 0.12); return; }
    if (hit) {
      EP.bus.emit('hitMonster', +hit.id, Mx.dmg, [dx * Mx.kb, dz * Mx.kb]);
      EP.audio.clank(hit.x, hit.z, 1.0); splat(hit.x, 1.3, hit.z, 0x3a0a08); P.shake = Math.max(P.shake || 0, 0.12);
      return;
    }
    // the radio base: the steel doors you can beat open
    if (EP.rb && EP.rb.meleeDoor(P.x, P.z, dx, dz, Mx.reach)) { EP.audio.clank(P.x + dx, P.z + dz, 1.0); P.shake = Math.max(P.shake || 0, 0.1); return; }
    if (s.id === 'hammer') {
      // mend the closest damaged fence panel in front of you
      let best = null;
      for (const sg of W.segments) {
        if (sg.hp >= sg.max) continue;
        const t = EP.clamp(((P.x - sg.x0) * (sg.x1 - sg.x0) + (P.z - sg.z0) * (sg.z1 - sg.z0)) / ((sg.x1 - sg.x0) ** 2 + (sg.z1 - sg.z0) ** 2), 0, 1);
        const px = sg.x0 + (sg.x1 - sg.x0) * t, pz = sg.z0 + (sg.z1 - sg.z0) * t, d = EP.dist2(P.x, P.z, px, pz);
        if (d > 2.0) continue;
        if (((px - P.x) * dx + (pz - P.z) * dz) / (d || 1) < 0.2 && d > 0.6) continue;
        if (!best || d < best.d) best = { sg, d, px, pz };
      }
      // a hammer on a damaged jeep beats the panels back into shape
      const S0 = EP.game.state; if (EP.veh && S0 && S0.veh) { const ji = S0.veh.j.findIndex((j) => j.hp > 0 && j.hp < 500 && EP.dist2(P.x, P.z, j.x, j.z) < 3); if (ji >= 0 && (!best || best.d > 1.2)) { EP.veh.act('veh', 'fix', ji); EP.audio.nail(P.x, P.z); return; } }
      if (best && best.sg.kind === 'concrete') {
        // concrete needs no bricks: five heavy blows with the hammer put a smashed wall back up
        EP.bus.emit('repair', best.sg.i, 28); EP.audio.thud(best.px, best.pz, 0.5); EP.audio.nail(best.px, best.pz); splat(best.px, 1.2, best.pz, 0x8a8a80);
      } else if (best) { EP.bus.emit('repair', best.sg.i, Mx.repair); EP.audio.nail(best.px, best.pz); splat(best.px, 1.2, best.pz, 0x9a9a8a); }
    }
  }
  // clicking while holding a notebook checks off the row under the crosshair
  const ray = new THREE.Raycaster(), ctr = new THREE.Vector2(0, 0);
  function clickHeld() {
    const m = gunModels['h_' + P.held]; if (!m || !m.userData.sheet) return;
    ctr.set(P.cursor.x, P.cursor.y); ray.setFromCamera(ctr, cam);
    const hit = ray.intersectObject(m.userData.sheet, false)[0];
    if (hit && hit.uv) EP.desk.clickSheet(P.held, hit.uv);
  }
  function fire() {
    if (P.held) {
      if (EP.desk.open) { EP.desk.closeFolder(); return; }
      if (EP.desk.canOpen(P.held)) { EP.desk.openFolder(); if (EP.tutorial.active) EP.tutorial.flags.folderLooked = true; return; }
      if (/^nb[123]$/.test(P.held)) clickHeld(); return;
    }
    const s = cur();
    if (s.kind === 'none') return;
    if (s.kind === 'gear') { wearMask(); return; }
    if (s.kind === 'melee') { melee(s); return; }
    if (s.kind !== 'gun') { useItem(); return; }
    if (!P.inv.guns[s.id] || P.fireT > 0 || P.reloadT > 0) return;
    const G = GUNS[s.id];
    if (P.inv.mag[s.id] <= 0) { EP.audio.empty(); P.fireT = 0.3; if (P.inv.ammo[G.ammo] > 0) reload(); return; }
    P.inv.mag[s.id]--; P.fireT = G.rate; P.recoil = Math.min(0.3, P.recoil + G.kick);
    EP.audio.shot(G.snd, null, null, true);
    EP.bus.emit('shotFired', G.snd);
    muzzle.material.opacity = 1; muzzle.rotation.z = Math.random() * 3;
    W.lights.flash.intensity = 8; P.muzzleT = 0.05;
    const dir = new THREE.Vector3(); cam.getWorldDirection(dir);
    const o = new THREE.Vector3(); cam.getWorldPosition(o);
    const spread = G.spread * (P.aim > 0.5 ? 0.4 : 1) * (Math.hypot(P.vx, P.vz) > 1 ? 1.6 : 1);
    const dmgBy = {};
    // the radio base: a locked steel door in the line of fire takes the shot (once per trigger pull)
    const door = EP.rb && EP.rb.rayDoor ? EP.rb.rayDoor(o, dir, G.range) : null;
    if (door) { const mh = EP.monsters.rayHit(o.x, o.y, o.z, dir.x, dir.y, dir.z, G.range); if (!mh || mh.dist > door.dist) EP.rb.shootDoor(door.id, s.id); }
    for (let k = 0; k < G.pellets; k++) {
      const d = dir.clone(); d.x += (Math.random() - 0.5) * spread * 2; d.y += (Math.random() - 0.5) * spread * 2; d.z += (Math.random() - 0.5) * spread * 2; d.normalize();
      const wall = W.rayWalls(o.x, o.z, d.x, d.z, G.range);
      const hit = EP.monsters.rayHit(o.x, o.y, o.z, d.x, d.y, d.z, G.range);
      const vh = EP.game.visitorRayHit(o, d);
      const ch = EP.cull && EP.cull.rayHit(o, d);
      let end = Math.min(G.range, wall, o.y / Math.max(0.0001, -d.y) > 0 && d.y < 0 ? o.y / -d.y : 999);
      if (hit && hit.dist < end) {
        end = hit.dist;
        // against the small mutants: eight pistol rounds or two shotgun shells to the body
        const dmg = (G.small && SMALL_T.indexOf(hit.type) >= 0 ? G.small : G.dmg) * (hit.head ? 1.8 : 1);
        dmgBy[hit.id] = (dmgBy[hit.id] || 0) + dmg;
        splat(o.x + d.x * end, o.y + d.y * end, o.z + d.z * end, 0x5a0a08);
      } else if (ch && ch.dist < end) { end = ch.dist; EP.bus.emit('hitCull', ch.id, G.dmg, false); splat(o.x + d.x * end, o.y + d.y * end, o.z + d.z * end, 0x7a0a08); }
      else if (vh && vh < end) { end = vh; EP.bus.emit('shootVisitor'); splat(o.x + d.x * end, o.y + d.y * end, o.z + d.z * end, 0x7a0a08); }
      else splat(o.x + d.x * end, o.y + d.y * end, o.z + d.z * end, 0x9a9a8a);
      tracer(o.x + d.x * 0.6, o.y - 0.08 + d.y * 0.6, o.z + d.z * 0.6, o.x + d.x * end, o.y + d.y * end, o.z + d.z * end);
    }
    let any = false;
    for (const id in dmgBy) { EP.bus.emit('hitMonster', +id, Math.round(dmgBy[id])); any = true; }
    if (any) { const c = $('cross'); c.style.background = '#ff5a40'; c.style.width = c.style.height = '8px'; c.style.margin = '-4px 0 0 -4px'; setTimeout(() => { c.style.background = ''; c.style.width = c.style.height = ''; c.style.margin = ''; }, 90); }
    renderHotbar();
  }
  function tracer(ax, ay, az, bx, by, bz) {
    const t = tracerPool.find((q) => q.t <= 0) || tracerPool[0];
    const a = t.l.geometry.attributes.position.array; a[0] = ax; a[1] = ay; a[2] = az; a[3] = bx; a[4] = by; a[5] = bz;
    t.l.geometry.attributes.position.needsUpdate = true; t.t = 0.06; t.l.material.opacity = 0.7;
  }
  function splat(x, y, z, col) {
    for (let i = 0; i < 6; i++) {
      const s = sparks.find((q) => q.t <= 0); if (!s) return;
      s.s.material.color.setHex(col); s.s.position.set(x, y, z); s.s.visible = true; s.t = 0.5 + Math.random() * 0.3;
      s.vx = (Math.random() - 0.5) * 3; s.vy = Math.random() * 3; s.vz = (Math.random() - 0.5) * 3;
    }
  }

  function useItem() {
    const s = cur(); if (s.kind !== 'item' || P.dead) return;
    const n = P.inv.items[s.id] || 0;
    if (n <= 0) { const i = P.inv.bar.indexOf(s.id); if (i >= 0) P.inv.bar[i] = null; renderHotbar(); showSlot(); return; }
    if (s.id === 'medkit') { if (P.hp >= 100) return EP.fx.toast('Already healthy.', ''); P.hp = Math.min(100, P.hp + 55); EP.fx.toast('+55 health', 'good'); EP.audio.click(500, 0.1, 0.1); }
    else if (s.id === 'cig') { P.stress = Math.max(0, P.stress - 25); P.smokeT = 6; EP.audio.lighter(); EP.fx.toast('You light a cigarette. Hands steady a little.', 'good'); }
    else if (s.id === 'vodka') { P.stress = Math.max(0, P.stress - 40); P.hp = Math.min(100, P.hp + 5); EP.audio.drink(); EP.fx.drunk(28); EP.fx.toast('Vodka. The fear goes quiet. So does your aim.', 'good'); P.drunkT = 28; }
    else if (s.id === 'battery') { if (P.battery > 90) return EP.fx.toast('Flashlight is already charged.', ''); P.battery = 100; EP.audio.click(900, 0.1); EP.fx.toast('Fresh battery in the flashlight.', 'good'); }
    P.inv.items[s.id] = n - 1; if (n - 1 <= 0) { const i = P.inv.bar.indexOf(s.id); if (i >= 0) P.inv.bar[i] = null; }
    renderHotbar(); showSlot();
  }

  // ---------- interaction ----------
  let focus = null;
  // interaction follows the centre dot: an object is in focus only when the line from the eye through
  // the dot passes through it (a small box around its handle), within reach, and nothing solid is
  // in between
  function hitOf(it) {
    if (it.hit) return it.hit;
    const id = it.id;
    if (id.indexOf('door:') === 0) return [0.62, 1.0];
    if (id.indexOf('desk:') === 0) return id === 'desk:counter' ? [0.45, 0.15] : [0.17, 0.1];
    if (id.indexOf('marker:') === 0) return [0.06, 0.1];
    if (/^gen\d$/.test(id)) return [0.85, 0.6];
    if (/^breaker\d$/.test(id)) return [0.32, 0.42];
    if (/^radiobox\d$/.test(id)) return [0.48, 0.3];
    if (/^bunk\d$/.test(id)) return [0.7, 0.55];
    if (id.indexOf('parcel:') === 0) return [0.26, 0.2];
    if (id.indexOf('locker:') === 0) return [0.42, 0.9];
    if (/^valve\d$/.test(id)) return [0.38, 0.38];
    if (id === 'escort') return [0.4, 0.9];
    if (id === 'lever' || id === 'shiftlever' || id === 'shutterlever' || id === 'gridgate') return [0.28, 0.38];
    if (id === 'buzzer') return [0.12, 0.1];
    if (id === 'filing') return [0.42, 0.5];
    if (id === 'bunkerExit') return [0.45, 1.3];
    if (id === 'bunkerEnter') return [0.65, 1.0];
    if (id === 'locker' || id === 'recruit' || id === 'recruit2' || id === 'shopkeeper' || id === 'shop') return [0.6, 0.6];
    if (id === 'fuelrack') return [0.5, 0.45];
    if (id.indexOf('tool:') === 0) return [0.2, 0.1];
    if (id === 'conditions' || id === 'refsheet' || id === 'rules' || id === 'log') return [0.42, 0.45];
    return [0.35, 0.35];
  }
  const _o = new THREE.Vector3(), _dv = new THREE.Vector3();
  function blockedBy(ox, oz, dx, dz, hd, tx, tz, lvl) {
    // walls and closed doors between the eye and the point (furniture never blocks)
    for (const c of W.colliders) {
      if (!c.on || (c.kind !== 'wall' && c.kind !== 'door')) continue;
      if (!(c.lvl === lvl || (c.lvl === 2 && lvl < 2))) continue;
      if (tx > c.minX - 0.2 && tx < c.maxX + 0.2 && tz > c.minZ - 0.2 && tz < c.maxZ + 0.2) continue;
      let t0 = 0, t1 = hd;
      if (Math.abs(dx) < 1e-9) { if (ox < c.minX || ox > c.maxX) continue; } else { let a = (c.minX - ox) / dx, b = (c.maxX - ox) / dx; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) continue; }
      if (Math.abs(dz) < 1e-9) { if (oz < c.minZ || oz > c.maxZ) continue; } else { let a = (c.minZ - oz) / dz, b = (c.maxZ - oz) / dz; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) continue; }
      if (t0 < hd - 0.15) return true;
    }
    return false;
  }
  function findFocus() {
    if (P.dead || P.seated >= 0) return null;
    cam.getWorldDirection(_dv); cam.getWorldPosition(_o);
    const lvl = P.y < -3 ? 3 : P.y > 1.5 ? 1 : 0, hl = Math.hypot(_dv.x, _dv.z) || 1e-6;
    let best = null, bt = 1e9, bp = 1e9;
    for (const it of W.interact) {
      if (it.cond && !it.cond()) continue;
      const ix = it.dyn ? it.dyn.position.x : it.x, iz = it.dyn ? it.dyn.position.z : it.z, iy = it.y;
      const ex = ix - _o.x, ey = iy - _o.y, ez = iz - _o.z;
      if (ex * ex + ey * ey + ez * ez > (it.r + 0.6) * (it.r + 0.6)) continue;
      const [hr, hh] = hitOf(it), k = hr / hh;
      // scale the vertical axis so the handle box becomes a sphere of radius hr
      const ry = _dv.y * k, ey2 = ey * k, dl = Math.sqrt(_dv.x * _dv.x + ry * ry + _dv.z * _dv.z);
      const ux = _dv.x / dl, uy = ry / dl, uz = _dv.z / dl, t = ex * ux + ey2 * uy + ez * uz;
      if (t <= 0) continue;
      const px = ex - ux * t, py = ey2 - uy * t, pz = ez - uz * t, perp = Math.sqrt(px * px + py * py + pz * pz);
      if (perp > hr) continue;
      const dist = t / dl; // distance along the real ray
      if (dist > it.r + 0.3) continue;
      if (dist > bt + 0.25 || (Math.abs(dist - bt) <= 0.25 && perp / hr >= bp)) continue;
      const hd = dist * hl;
      if (blockedBy(_o.x, _o.z, _dv.x / hl, _dv.z / hl, hd, ix, iz, lvl)) continue;
      best = it; bt = dist; bp = perp / hr;
    }
    return best;
  }
  function nearSegment() {
    let best = null;
    for (const s of W.segments) {
      if (s.hp >= s.max) continue;
      const ax = s.x0, az = s.z0, bx = s.x1, bz = s.z1;
      const t = EP.clamp(((P.x - ax) * (bx - ax) + (P.z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1);
      const d = EP.dist2(P.x, P.z, ax + (bx - ax) * t, az + (bz - az) * t);
      if (d < 1.7 && (!best || d < best.d)) best = { s, d };
    }
    return best;
  }
  function interactPress() {
    if (EP.game.handleE && EP.game.handleE(focus)) return;
    if (!focus) return;
    if (focus.hold) { P.holdId = focus.id; P.holdT = 0; return; }
    focus.use();
  }

  // ---------- hands on levers, buttons and switches ----------
  const REACH_LEN = { pull: 0.8, push: 0.55, flip: 0.5, grab: 0.6 };
  function reach(kind) { P.reachKind = kind || 'pull'; P.reachLen = REACH_LEN[P.reachKind] || 0.7; P.reachT = P.reachLen; P.reachSeq = (P.reachSeq || 0) + 1; }
  function animReach(dt) {
    if (!fpArm) return;
    if (!(P.reachT > 0)) { fpArm.visible = false; return; }
    P.reachT = Math.max(0, P.reachT - dt);
    const t = 1 - P.reachT / P.reachLen, k = P.reachKind;
    const out = EP.smooth(EP.clamp(t / 0.35, 0, 1)), back = EP.smooth(EP.clamp((t - 0.75) / 0.25, 0, 1)), act = EP.smooth(EP.clamp((t - 0.35) / 0.4, 0, 1));
    let x = EP.lerp(0.42, 0.04, out), y = EP.lerp(-0.6, -0.06, out), z = EP.lerp(-0.25, -0.5, out), rx = 0;
    if (k === 'pull') { y -= act * 0.3; z += act * 0.08; rx = act * 0.7; }
    else if (k === 'push') { z -= Math.sin(act * Math.PI) * 0.1; rx = -0.4; }
    else if (k === 'flip') { y += Math.sin(act * Math.PI) * 0.06 - act * 0.12; rx = act * 0.6; }
    else if (k === 'grab') { z += act * 0.1; y -= act * 0.05; }
    x = EP.lerp(x, 0.42, back); y = EP.lerp(y, -0.6, back); z = EP.lerp(z, -0.25, back);
    fpArm.visible = P.reachT > 0; fpArm.position.set(x, y, z); fpArm.rotation.set(rx - 0.2, 0.2, 0);
  }
  // pulling on armour: the vest rises into view and is shrugged on; the mask fogs the edges of your view
  function equip(kind) { P.equipKind = kind; P.equipT = 1.0; if (kind === 'mask') { EP.audio.click(400, 0.1, 0.05); setTimeout(() => EP.audio.thud(null, null, 0.2), 500); } else EP.audio.thud(null, null, 0.4); }
  function animEquip(dt) {
    if (!vestHeld) return;
    if (!(P.equipT > 0)) { vestHeld.visible = false; return; }
    P.equipT = Math.max(0, P.equipT - dt);
    const t = 1 - P.equipT;
    if (P.equipKind === 'armor') {
      vestHeld.visible = P.equipT > 0;
      const up = EP.smooth(EP.clamp(t / 0.4, 0, 1)), on = EP.smooth(EP.clamp((t - 0.55) / 0.45, 0, 1));
      vestHeld.position.set(0, EP.lerp(-0.7, -0.12, up) - on * 0.5, -0.45 + on * 0.35); vestHeld.rotation.set(-0.2 + on * 0.9, 0, 0);
      if (P.equipT <= 0) { P.shake = 0.15; EP.audio.thud(null, null, 0.5); }
    }
    if (P.equipKind === 'mask') {
      const up = EP.smooth(EP.clamp(t / 0.55, 0, 1)), m = $('maskView');
      if (maskHeld) { maskHeld.visible = t < 0.62; maskHeld.position.set(EP.lerp(0.18, 0, up), EP.lerp(-0.32, -0.1, up), EP.lerp(-0.5, -0.12, up)); maskHeld.rotation.set(EP.lerp(0.6, 0, up), Math.PI, EP.lerp(-0.4, 0, up)); maskHeld.scale.setScalar(EP.lerp(0.8, 1.3, up)); }
      if (m) m.style.opacity = String(EP.smooth(EP.clamp((t - 0.5) / 0.3, 0, 1)));
      if (P.equipT <= 0) { if (maskHeld) maskHeld.visible = false; showSlot(); }
    }
  }
  function wearMask() {
    const i = P.inv.bar.indexOf('mask'); if (i < 0 || P.dead) return;
    P.inv.bar[i] = null; P.inv.gear.mask = true; P.inv.maskOff = false; equip('mask'); renderHotbar(); showSlot();
    EP.fx.toast('You pull the gas mask on. G takes it off.', 'good', 1800);
  }
  function unmask() {
    if (!maskOn()) return;
    P.inv.maskOff = true; EP.audio.click(300, 0.1, 0.05);
    const j = P.inv.bar.indexOf(null);
    if (j >= 0) { P.inv.bar[j] = 'mask'; EP.fx.toast('Gas mask off, back in slot ' + (j + 1) + '.', '', 1500); }
    else { P.inv.gear.mask = false; P.inv.maskOff = false; EP.bus.emit('dropkind', 'mask', 1); EP.fx.toast('Gas mask off. Your hotbar is full, so you set it down.', 'warn', 2200); }
    renderHotbar(); showSlot();
  }
  function toggleMask() { if (maskOn()) unmask(); else if (P.inv.bar.indexOf('mask') >= 0) wearMask(); }
  function maskOn() { return !!(P.inv.gear && P.inv.gear.mask && !P.inv.maskOff); }
  function animBody(dt) {
    const m = $('maskView'); if (m && !(P.equipT > 0 && P.equipKind === 'mask')) m.style.opacity = maskOn() && !P.dead ? '1' : '0';
    if (!body) return;
    const show = !P.dead && P.pitch < -0.35 && P.seated < 0;
    body.visible = show; if (!show) return;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    body.position.set(P.x - fx * 0.17, P.y - 0.16, P.z - fz * 0.17); body.rotation.y = P.yaw + Math.PI;
    EP.human.setGear(body, { armor: !!(P.inv.gear && P.inv.gear.armor), mask: false });
    EP.human.animate(body, dt, { moving: Math.min(1, Math.hypot(P.vx, P.vz) / 3), crouch: P.crouch });
  }
  function weaponKind() {
    if (P.held) return 'paper';
    const s = cur(); if (s.kind === 'item' || s.kind === 'gear' || s.kind === 'none') return '';
    return P.inv.guns[s.id] ? s.id : '';
  }

  // ---------- damage / stress ----------
  function damage(n, src) {
    if (P.dead || EP.game.godMode) return;
    if (P.inv.gear && P.inv.gear.armor) n *= 0.6;
    if (P.inv.gear && P.inv.gear.mask && !P.inv.maskOff && src === 'bloater') n *= 0.4;
    P.hp -= n; EP.fx.damage(n / 30); EP.audio.hurt(); P.stress = Math.min(100, P.stress + n * 0.4);
    P.shake = 0.3;
    if (P.hp <= 0) { P.hp = 0; P.dead = true; P.flash = false; EP.bus.emit('died', src); }
  }
  function respawn(x, z) {
    P.dead = false; P.hp = 100; P.stress = 20; P.x = x; P.z = z; P.pitch = 0; P.seated = -1;
    renderHotbar(); showSlot();
  }

  // ---------- per-frame ----------
  const fwd = new THREE.Vector3();
  function look(dt) {
    if (!P.locked || P.dead) { P.lookDX = 0; P.lookDY = 0; edgeShow(0); return; }
    // bank the mouse and feed it in smoothly: ~90% within 0.08 s
    const k = 1 - Math.exp(-dt * 30), dx = P.lookDX * k, dy = P.lookDY * k;
    P.lookDX -= dx; P.lookDY -= dy; P.yaw += dx; P.pitch += dy;
    // edge turning when the pointer is not really locked
    let ex = 0;
    if (P.pseudo && !P.busy && !/^nb[123]$/.test(P.held)) {
      const E = 0.09; ex = P.mx < E ? -(E - P.mx) / E : P.mx > 1 - E ? (P.mx - (1 - E)) / E : 0;
      const ey = P.my < 0.06 ? -(0.06 - P.my) / 0.06 : P.my > 0.94 ? (P.my - 0.94) / 0.06 : 0;
      P.yaw -= ex * 2.8 * P.sens * dt; P.pitch -= ey * 1.4 * P.sens * dt;
    }
    edgeShow(ex);
    P.pitch = EP.clamp(P.pitch, -1.45, 1.45);
    if (Math.abs(P.yaw) > 1e4) P.yaw = P.yaw % (Math.PI * 2);
  }
  let edgeEl = null, edgeOn = 0;
  function edgeShow(ex) {
    const v = ex < -0.05 ? -1 : ex > 0.05 ? 1 : 0; if (v === edgeOn) return; edgeOn = v;
    if (!edgeEl) { edgeEl = document.getElementById('edgeTurn'); if (!edgeEl) return; }
    edgeEl.className = v < 0 ? 'l' : v > 0 ? 'r' : '';
  }
  function update(dt) {
    const seated = P.seated >= 0;
    look(dt);
    // look/fov
    const baseFov = EP.store.get('fov', 75);
    P.aim = EP.damp(P.aim, keys.mouse2 && P.locked && !P.held && cur().kind === 'gun' ? 1 : 0, 12, dt);
    if (P.veh && EP.veh) { EP.veh.ride(dt, cam, keys); gunGroup && (gunGroup.visible = false); }
    else if (!seated) {
      const sprint = keys.ShiftLeft || keys.ShiftRight;
      const crouchK = keys.KeyC || keys.ControlLeft;
      P.crouch = EP.damp(P.crouch, crouchK ? 1 : 0, 10, dt);
      let mx = 0, mz = 0;
      if (P.locked && !P.dead && !P.busy) { if (keys.KeyW) mz -= 1; if (keys.KeyS) mz += 1; if (keys.KeyA) mx -= 1; if (keys.KeyD) mx += 1; }
      const len = Math.hypot(mx, mz) || 1; mx /= len; mz /= len;
      const running = sprint && mz < 0 && P.stamina > 0.05 && !crouchK;
      let speed = running ? 5.6 : 3.1; if (crouchK) speed = 1.6; if (P.aim > 0.5) speed *= 0.6;
      if (P.hp < 30) speed *= 0.85;
      P.stamina = 1; // players can run for as long as they like (Julian)
      const sy = Math.sin(P.yaw), cyw = Math.cos(P.yaw);
      const tvx = (mx * cyw + mz * sy) * speed, tvz = (-mx * sy + mz * cyw) * speed;
      P.vx = EP.damp(P.vx, tvx, 12, dt); P.vz = EP.damp(P.vz, tvz, 12, dt);
      let nx = P.x + P.vx * dt, nz = P.z + P.vz * dt;
      // thrown back by a heavy blow (the radio base spider)
      if (P.kbT > 0) { P.kbT -= dt; nx += (P.kbx || 0) * dt; nz += (P.kbz || 0) * dt; }
      const lvl = P.y < -3 ? 3 : P.y > 1.5 ? 1 : 0;
      [nx, nz] = W.collide(nx, nz, 0.33, null, lvl);
      const moved = Math.hypot(nx - P.x, nz - P.z);
      P.x = nx; P.z = nz;
      if (moved > 0.001 && !P.dead) {
        P.bob += moved * (running ? 2.2 : 2.6);
        P.stepAcc += moved;
        if (P.stepAcc > (running ? 0.85 : 0.7)) { P.stepAcc = 0; const r = W.roomOf(P.x, P.z); EP.audio.step(running, lvl === 3 || W.INDOOR.includes(r) ? 'wood' : 'gravel'); EP.bus.emit('step', running); }
      }
      const floor = W.heightAt(P.x, P.z, P.y);
      P.y = Math.abs(floor - P.y) > 1.2 ? floor : EP.damp(P.y, floor, 18, dt);
      const eye = P.y + (P.dead ? 0.3 : 1.62 - P.crouch * 0.6) + Math.sin(P.bob * 2) * 0.035 * (P.dead ? 0 : 1);
      cam.position.set(P.x, eye, P.z);
      const drunkSway = P.drunkT > 0 ? Math.sin(performance.now() / 700) * 0.04 : 0;
      if (P.drunkT > 0) P.drunkT -= dt;
      const shake = P.shake > 0 ? (P.shake -= dt, (Math.random() - 0.5) * P.shake * 0.1) : 0;
      cam.rotation.set(0, 0, 0, 'YXZ');
      cam.rotation.order = 'YXZ';
      cam.rotation.y = P.yaw + drunkSway + shake;
      cam.rotation.x = P.pitch + P.recoil * 0.5 + shake;
      cam.rotation.z = P.dead ? 0.6 : Math.sin(P.bob) * 0.006 + drunkSway * 0.4;
      const fovT = P.zoomFov || (baseFov - P.aim * 18 + (running && moved > 0.01 ? 6 : 0));
      if (Math.abs(cam.fov - fovT) > 0.05) { cam.fov = EP.damp(cam.fov, fovT, 10, dt); cam.updateProjectionMatrix(); }
    }
    P.recoil = EP.damp(P.recoil, 0, 10, dt);
    // gun sway
    if (gunGroup) {
      gunGroup.visible = !P.veh && !seated && !P.dead && !P.busy && !(P.reachT > 0) && !(P.equipT > 0) && !(EP.game.drawing && EP.game.drawing());
      const ax = EP.lerp(0.22, 0.0, P.aim), ay = EP.lerp(-0.2, -0.13, P.aim);
      if (P.raiseT > 0) P.raiseT = Math.max(0, P.raiseT - dt);
      if (P.swingT > 0) P.swingT = Math.max(0, P.swingT - dt);
      const sw = P.swingT > 0 ? Math.sin((1 - P.swingT / 0.32) * Math.PI) : 0;
      const nb = /^nb[123]$/.test(P.held), sh = /^sheet[123]$/.test(P.held);
      const hx = nb ? 0 : sh ? -0.08 : ax, hy = nb ? -0.03 : sh ? -0.12 : ay, hz = nb ? -0.4 : sh ? -0.42 : -0.42;
      gunGroup.position.set(hx + Math.sin(P.bob) * 0.012 * (nb ? 0.3 : 1) - sw * 0.1, hy + Math.abs(Math.cos(P.bob)) * 0.01 - (P.reloadT > 0 ? 0.12 : 0) - P.raiseT * 0.9 + sw * 0.05, hz + P.recoil * 0.4 - sw * 0.12);
      gunGroup.rotation.x = P.recoil * 1.5 + (P.reloadT > 0 ? -0.5 : 0) - sw * 1.3 + (nb ? -0.3 : sh ? -0.5 : 0);
      gunGroup.rotation.z = sw * 0.5;
      /* pump action: after each shell the left hand racks the fore-end back and forward */
      if (gunModels.shotgun && gunModels.shotgun.visible && gunModels.shotgun.userData.pump) {
        const pr = P.fireT > 0 && cur().id === 'shotgun' ? 1 - P.fireT / GUNS.shotgun.rate : 1;
        const k = pr < 0.15 ? 0 : pr < 0.4 ? (pr - 0.15) / 0.25 : pr < 0.65 ? 1 - (pr - 0.4) / 0.25 : 0;
        if (k > 0 && !P.pumpSnd) { P.pumpSnd = 1; EP.audio.click(260, 0.08); } else if (k === 0) P.pumpSnd = 0;
        gunModels.shotgun.userData.pump.position.z = -0.32 + 0.08 * k;
        if (fpHand2 && fpHand2.visible && gunModels.shotgun && gunModels.shotgun.visible) placeLeft();
      }
      const anim = EP.desk.handAnim ? EP.desk.handAnim() : null;
      if (anim) { gunGroup.position.y += anim.y || 0; gunGroup.rotation.z += anim.rz || 0; gunGroup.position.x += anim.x || 0; }
    }
    animReach(dt); animEquip(dt); animBody(dt);
    if (P.muzzleT > 0) { P.muzzleT -= dt; if (P.muzzleT <= 0) muzzle.material.opacity = 0; }
    tracerPool.forEach((t) => { if (t.t > 0) { t.t -= dt; t.l.material.opacity = Math.max(0, t.t / 0.06) * 0.7; } });
    sparks.forEach((s) => { if (s.t > 0) { s.t -= dt; s.vy -= 9 * dt; s.s.position.x += s.vx * dt; s.s.position.y = Math.max(0.02, s.s.position.y + s.vy * dt); s.s.position.z += s.vz * dt; if (s.t <= 0) s.s.visible = false; } });
    // flashlight & battery
    if (P.flash) { P.battery = Math.max(0, P.battery - dt * 0.55); if (P.battery <= 0) { P.flash = false; EP.fx.toast('The flashlight dies.', 'bad'); } }
    const flick = P.flash && P.battery < 15 && Math.random() < 0.08;
    if (!(P.muzzleT > 0)) W.setFlashlight(P.flash && !flick && !P.dead, P.aim > 0.5, P.uvMode);
    // timers
    if (P.fireT > 0) P.fireT -= dt;
    if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) finishReload(); }
    if (keys.fireQ) {
      keys.fireQ = false;
      if (P.locked && !seated && !P.dead && !P.veh) fire();
    }
    // interaction focus
    focus = P.locked && !P.busy ? findFocus() : null;
    const pr = $('prompt');
    const hint = EP.game.heldHint ? EP.game.heldHint(focus) : null;
    if (hint) { pr.style.display = 'block'; pr.textContent = hint; }
    else if (focus) { pr.style.display = 'block'; pr.textContent = '[E] ' + focus.label(); } else pr.style.display = 'none';
    if (P.holdId && focus && focus.id === P.holdId && keys.KeyE) {
      P.holdT += dt;
      const need = focus.id === 'gen' ? 2.2 : 2.0;
      $('progress').style.display = 'block'; $('progress').firstChild.style.width = Math.min(100, P.holdT / need * 100) + '%';
      if (P.holdT >= need) {
        P.holdT = 0; $('progress').style.display = 'none';
        if (focus.seg) { if (P.inv.items.repair > 0) { P.inv.items.repair--; renderHotbar(); EP.bus.emit('repair', focus.seg.i); } else EP.fx.toast('You need a repair kit.', 'warn'); }
        else focus.use();
      }
    } else if (P.holdId && (!focus || focus.id !== P.holdId)) { P.holdT = 0; P.holdId = null; $('progress').style.display = 'none'; }
    // smoke
    if (P.smokeT > 0) { P.smokeT -= dt; P.stress = Math.max(0, P.stress - dt * 2); }
    // crosshair becomes the pen when a notebook is up
    const cr = $('cross');
    if (/^nb[123]$/.test(P.held)) { cr.className = 'pen'; cr.style.left = (50 + P.cursor.x * 50) + '%'; cr.style.top = (50 - P.cursor.y * 50) + '%'; }
    else { const want = focus ? 'on' : ''; if (cr.className !== want) { cr.className = want; cr.style.left = ''; cr.style.top = ''; } }
    if (gunModels.h_bag && gunModels.h_bag.visible) { const f = P.bagFill || 0, sk = gunModels.h_bag.userData.sack; const sc = 0.45 + f * 0.75; sk.scale.set(sc, sc * 1.25, sc * 0.9); sk.position.y = -0.08 - sc * 0.2; }
    // HUD bars
    $('hHp').style.width = P.hp + '%';
    $('hStress').style.width = P.stress + '%';
    EP.fx.setStress(P.stress);
    EP.audio.setHeart(P.dead ? 0 : P.hp < 35 ? 70 + (35 - P.hp) * 2.5 : P.stress > 75 ? 80 : 0);
    cam.getWorldDirection(fwd);
  }
  function camDir() { return fwd; }

  Object.assign(P, { clearKeys: () => { for (const k in keys) keys[k] = false; }, uvMode: false, uvOwned: false, reach, equip, maskOn, weaponKind, model: (k) => gunModels[k], itemModel: makeItem, DEFS, KINDS, BAR, give, canGive, takeSlot, fixInv, wearMask, unmask, cur, cursor: { x: 0, y: 0 }, init, update, damage, respawn, lock, unlock, select, renderHotbar, showSlot, camDir, freshInv, keys, GUNS, MELEE, held: null, busy: false, _melee: (id) => { P.fireT = 0; melee(Object.assign({ id }, DEFS[id])); } });
  EP.player = P;
})(window.EP);
