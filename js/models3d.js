/* Real 3D models (generated from Julian's reference pictures, rigged and animated) laid over the game's own figures.
   The procedural figures stay underneath as the logical bodies: positions, colliders, hit tests, networking and every
   game rule are unchanged. When a model has loaded, the figure's own meshes are hidden and the model is drawn in their
   place, scaled to the same height, and animated from the same state (walk, run, idle, attack, death fall).
   If a model fails to load the old figure simply stays. Purely visual and local: nothing here is networked. */
(function (EP) {
  'use strict';
  const FILES = { guard: 'models/guard.json', player: 'models/player.json', mutant: 'models/mutant.json', dog: 'models/dog.json' }; // glTF: a JSON file each, textures beside it as JPEGs
  const lib = {}; // kind -> { scene, clips: {name: clip}, h } once loaded
  let started = false;
  /* Julian asked to take the generated 3D models out again and go back to the original figures with all their
     features: nothing loads, so every hook below returns false and the procedural models draw and animate as before */
  const OFF = true;
  function load() {
    if (OFF || started || !THREE.GLTFLoader) return; started = true;
    const L = new THREE.GLTFLoader();
    Object.keys(FILES).forEach((k) => {
      L.load(FILES[k], (gl) => {
        const clips = {}; (gl.animations || []).forEach((c) => {
          // in place: drop any forward drift of the hips so the game moves the body, not the clip
          c.tracks.forEach((t) => { if (/Hips\.position$/.test(t.name)) { const v = t.values, x0 = v[0], z0 = v[2]; for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; } } });
          clips[c.name] = c; });
        const sc = gl.scene; sc.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; const m = o.material; if (m) { if (m.map) m.map.anisotropy = 4; m.envMapIntensity = 0.6; if (k === 'mutant') { m.roughness = 0.45; } } } });
        const bb = new THREE.Box3().setFromObject(sc); lib[k] = { scene: sc, clips, h: bb.max.y - bb.min.y, bb };
      }, undefined, (e) => { console.warn('model ' + k + ' did not load', e && e.message); });
    });
  }
  const ready = (k) => !!lib[k];
  function clone(k) { return THREE.SkeletonUtils ? THREE.SkeletonUtils.clone(lib[k].scene) : lib[k].scene.clone(true); }
  // the rendered height of a rigged model (the top of its head bone above its feet), measured in the space of 'host'
  function riggedH(m, host) {
    host.updateMatrixWorld(true); const top = bone(m, 'head_end') || bone(m, 'Head'), feet = [bone(m, 'LeftToeBase'), bone(m, 'RightToeBase')].filter(Boolean);
    if (!top) return 0; const inv = new THREE.Matrix4().copy(host.matrixWorld).invert(), v = new THREE.Vector3();
    const ty = v.setFromMatrixPosition(top.matrixWorld).applyMatrix4(inv).y; let fy = 0; feet.forEach((f) => { fy = Math.min(fy, v.setFromMatrixPosition(f.matrixWorld).applyMatrix4(inv).y); });
    return ty - Math.min(0, fy);
  }
  function bone(root, name) { let b = null; root.traverse((o) => { if (!b && o.isBone && o.name === name) b = o; }); return b; }
  // procedural figure height in its own (unscaled) space, measured once per kind
  const hCache = {};
  function procH(g, key) {
    if (hCache[key]) return hCache[key];
    const s = g.scale.x, p = g.position.clone(), r = g.rotation.y; g.scale.setScalar(1); g.position.set(0, 0, 0); g.rotation.y = 0; g.updateMatrixWorld(true);
    const bb = new THREE.Box3(); g.traverse((o) => { if (o.isMesh && !o.isSprite) { o.geometry.computeBoundingBox && !o.geometry.boundingBox && o.geometry.computeBoundingBox(); if (o.geometry.boundingBox) { const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); bb.union(b); } } });
    g.scale.setScalar(s); g.position.copy(p); g.rotation.y = r; g.updateMatrixWorld(true);
    hCache[key] = { h: Math.max(0.3, bb.max.y - Math.max(0, bb.min.y)), len: bb.max.z - bb.min.z, wid: bb.max.x - bb.min.x, minY: bb.min.y, cz: (bb.max.z + bb.min.z) / 2 };
    return hCache[key];
  }
  function mixerFor(obj, k, names) {
    const mx = new THREE.AnimationMixer(obj), acts = {};
    names.forEach((n) => { const c = lib[k].clips[n]; if (c) { const a = mx.clipAction(c); a.play(); a.setEffectiveWeight(0); acts[n] = a; } });
    return { mx, acts };
  }
  function blend(A, want, dt, rate) {
    for (const n in A.acts) { const a = A.acts[n], w = want[n] || 0; const cur = a.getEffectiveWeight(); a.setEffectiveWeight(cur + (w - cur) * Math.min(1, dt * (rate || 8))); }
  }

  // ---------------- humans (guards and the other players) ----------------
  function attachHuman(g) {
    const u = g.userData, k = u.o.glb;
    const m = clone(k), H = 1.76 / 0.93 / (g.scale.x || 1); // as tall as the player (eyes at 1.62), not the procedural bbox with its rifle and hat (Julian)
    const host = new THREE.Group(); u.pose.add(host); host.add(m); const rh = riggedH(m, host) || lib[k].h;
    const s = (H * 0.93) / rh; m.scale.setScalar(s);
    u.hips.visible = false;
    const A = mixerFor(m, k, ['walk', 'idle', 'run']);
    const B = (n) => bone(m, n);
    // a mount in the body's own space for long guns, held in front of the chest by both hands
    const wm = new THREE.Group(); u.pose.add(wm);
    const flash = new THREE.Sprite(flashMat()); flash.scale.set(0.5, 0.5, 1); flash.position.set(0, 0.02, 0.86); flash.visible = false;
    muzzleLight();
    u.glb = { m, A, s, H: H * 0.93, wm, flash, kick: 0, flashT: 0,
      R: [B('RightArm'), B('RightForeArm'), B('RightHand')], L: [B('LeftArm'), B('LeftForeArm'), B('LeftHand')] };
  }
  let _flashMat = null;
  function flashMat() {
    if (_flashMat) return _flashMat;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.25, 'rgba(255,214,120,.95)'); gr.addColorStop(0.6, 'rgba(255,130,30,.35)'); gr.addColorStop(1, 'rgba(255,90,0,0)');
    x.fillStyle = gr; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = i % 2 ? 26 : 64; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.fill();
    _flashMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); return _flashMat;
  }
  // one shared light for every muzzle flash, always in the scene (so no shader rebuilds), lit for a few frames per shot
  let mLight = null;
  function muzzleLight() { if (!mLight && EP.world && EP.world.scene) { mLight = new THREE.PointLight(0xffc070, 0, 9, 2); EP.world.scene.add(mLight); } return mLight; }
  // a guard fires: the muzzle flashes and lights up, the rifle kicks back into the shoulder and the muzzle climbs
  function fire(g) {
    const u = g && g.userData; if (!u || !u.glb) return false;
    u.glb.kick = 1; u.glb.flashT = 0.07; u.glb.flash.material.rotation = Math.random() * 6.3;
    const L = muzzleLight(); if (L) { u.glb.flash.getWorldPosition(L.position); L.intensity = 3.5; L.userData.t = 0.06; }
    return true;
  }
  // two-bone IK by cyclic coordinate descent: turn the forearm, then the upper arm, so the hand reaches the target
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _wq = new THREE.Quaternion();
  function reach(chain, target, pole) {
    const [up, fore, hand] = chain; if (!up || !fore || !hand) return;
    for (let it = 0; it < 5; it++) {
      for (const b of [fore, up]) {
        b.updateMatrixWorld(true); hand.getWorldPosition(_a); b.getWorldPosition(_b);
        _a.sub(_b).normalize(); _c.copy(target).sub(_b).normalize();
        _q.setFromUnitVectors(_a, _c); b.getWorldQuaternion(_wq); _wq.premultiply(_q);
        b.parent.getWorldQuaternion(_pq); b.quaternion.copy(_pq.invert().multiply(_wq));
      }
    }
    if (pole) { // swing the elbow out and down, away from the body
      up.updateMatrixWorld(true); hand.getWorldPosition(_a); up.getWorldPosition(_b); const axis = _a.sub(_b).normalize();
      fore.getWorldPosition(_c); _c.sub(_b); const off = _c.clone().addScaledVector(axis, -_c.dot(axis)), want = pole.clone().addScaledVector(axis, -pole.dot(axis));
      if (off.lengthSq() > 1e-6 && want.lengthSq() > 1e-6) { off.normalize(); want.normalize(); const ang = Math.atan2(_a.crossVectors(off, want).dot(axis), off.dot(want)); _q.setFromAxisAngle(axis, ang * 0.8); up.getWorldQuaternion(_wq); _wq.premultiply(_q); up.parent.getWorldQuaternion(_pq); up.quaternion.copy(_pq.invert().multiply(_wq)); }
    }
  }
  const GRIP = { rifle: [new THREE.Vector3(0, -0.07, -0.02), new THREE.Vector3(0, -0.03, 0.22)], shotgun: [new THREE.Vector3(0, -0.07, -0.06), new THREE.Vector3(0, -0.03, 0.28)] };
  const _t = new THREE.Vector3(), _p1 = new THREE.Vector3(), _p2 = new THREE.Vector3();
  // st: { moving, dead, aim, crouch, grab: world point of a held citizen's arm }
  function animHuman(g, dt, st) {
    const u = g.userData;
    if (!u.glb) { if (!ready(u.o.glb)) return false; attachHuman(g); }
    const G = u.glb, mv = st.dead ? 0 : (st.moving || 0), long = u.wkind === 'rifle' || u.wkind === 'shotgun';
    // where the weapon lives: long guns in the chest mount, anything else in the right hand
    if (u.weapon) {
      const wantP = long ? G.wm : G.R[2];
      if (wantP && u.weapon.parent !== wantP) { wantP.add(u.weapon); if (!long) { g.updateMatrixWorld(true); const hs = new THREE.Vector3(), gs = new THREE.Vector3(); wantP.getWorldScale(hs); g.getWorldScale(gs); const k2 = gs.x / hs.x; u.weapon.scale.setScalar(k2); u.weapon.position.set(0, 0.09 * k2, 0.03 * k2); } else { u.weapon.scale.setScalar(1); u.weapon.position.set(0, 0, 0); u.weapon.rotation.set(0, 0, 0); } }
      if (G.flash.parent !== u.weapon) u.weapon.add(G.flash);
      G.flash.position.z = { rifle: 0.76, shotgun: 0.62, pistol: 0.2 }[u.wkind] || 0.3;
    }
    if (st.dead) {
      u.fall = Math.min(1, (u.fall || 0) + dt * 1.3); const f = EP.smooth(EP.clamp((u.fall - 0.2) / 0.8, 0, 1));
      u.pose.rotation.x = f * 1.45; u.pose.position.y = f * 0.12; if (u.tag) u.tag.position.y = 2.25 - f * 1.55;
      G.A.mx.timeScale = Math.max(0, 1 - u.fall * 2); G.A.mx.update(dt); if (u.weapon) u.weapon.visible = f < 0.6; G.flash.visible = false; return true;
    }
    if (u.fall > 0) { u.fall = 0; u.pose.rotation.x = 0; u.pose.position.set(0, 0, 0); if (u.tag) u.tag.position.y = 2.25; if (u.weapon) u.weapon.visible = true; }
    const run = mv > 0.8 && G.A.acts.run ? EP.clamp((mv - 0.8) / 0.2, 0, 1) : 0;
    blend(G.A, { idle: mv < 0.1 ? 1 : 0, walk: mv >= 0.1 ? 1 - run : 0, run: mv >= 0.1 ? run : 0 }, dt);
    if (!G.A.acts.idle) { const w = G.A.acts.walk; if (w) w.setEffectiveWeight(1); G.A.mx.timeScale = mv < 0.1 ? 0.05 : 1; }
    else G.A.mx.timeScale = mv < 0.1 ? 1 : EP.clamp(0.75 + mv * 0.45, 0.6, 1.3);
    G.A.mx.update(dt);
    u.pose.position.y = -(st.crouch || 0) * 0.25;
    // recoil and flash
    G.kick = Math.max(0, G.kick - dt * 7); G.flashT -= dt; G.flash.visible = G.flashT > 0; if (G.flash.visible) G.flash.scale.setScalar(0.35 + Math.random() * 0.25);
    if (mLight && mLight.userData.t > 0) { mLight.userData.t -= dt; if (mLight.userData.t <= 0) mLight.intensity = 0; }
    if (u.weapon && long) {
      // low ready across the body while walking, shouldered and level when aiming; the kick drives it back and up
      const H = G.H, a = G.aim = EP.damp(G.aim || 0, st.aim ? 1 : 0, 10, dt), k = G.kick * G.kick, bob = mv > 0.1 ? Math.sin(u.phase * 2) * 0.01 : 0;
      const one = !!st.grab; // one hand on a prisoner: the rifle hangs in the right hand, muzzle down
      u.weapon.position.set(EP.lerp(-0.05, -0.13, a) + (one ? -0.08 : 0), H * EP.lerp(one ? 0.5 : 0.6, 0.745, a) + bob + k * 0.03, EP.lerp(one ? 0.12 : 0.24, 0.16, a) - k * 0.09);
      u.weapon.rotation.set(EP.lerp(one ? 0.9 : 0.4, -0.02, a) - k * 0.35, EP.lerp(one ? 0.1 : 0.55, 0.02, a), EP.lerp(0.25, 0, a));
      u.weapon.updateMatrixWorld(true);
      const gp = GRIP[u.wkind] || GRIP.rifle;
      g.getWorldQuaternion(_wq); const side = new THREE.Vector3(1, 0, 0).applyQuaternion(_wq), down = new THREE.Vector3(0, -1, 0);
      _p1.copy(gp[0]); u.weapon.localToWorld(_p1); reach(G.R, _p1, side.clone().multiplyScalar(-1).add(down));
      if (one) { _p2.copy(st.grab); reach(G.L, _p2, side.clone().add(down)); }
      else { _p2.copy(gp[1]); u.weapon.localToWorld(_p2); reach(G.L, _p2, side.clone().add(down)); }
    } else if (st.grab) { _p2.copy(st.grab); g.getWorldQuaternion(_wq); reach(G.L, _p2, new THREE.Vector3(1, -1, 0).applyQuaternion(_wq)); }
    return true;
  }

  // ---------------- mutants ----------------
  function attachMutant(g) {
    const u = g.userData, m = clone('mutant');
    const P = procH(g, 'mut' + (u.type || ''));
    const host = new THREE.Group(); host.add(m); g.add(host); const rh = riggedH(m, host) || lib.mutant.h;
    const s = (P.h * 0.95) / rh; m.scale.setScalar(s);
    g.children.forEach((c) => { if (c !== host && !c.isSprite && !c.isLight) { c.userData._hid = c.visible; c.visible = false; } });
    const A = mixerFor(m, 'mutant', ['walk', 'run', 'attack']);
    // an uncanny touch: each one walks a little out of step and holds its head at its own wrong angle
    u.glb = { m, host, A, tilt: (Math.random() - 0.5) * 0.5, head: bone(m, 'Head'), jerk: 0 };
    for (const n in A.acts) A.acts[n].time = Math.random() * 2;
  }
  // st: 0 walk, 1 attack, 2 dead
  function animMutant(g, dt, st, speedFrac) {
    const u = g.userData;
    if (!u.glb) { if (!ready('mutant')) return false; attachMutant(g); }
    const G = u.glb;
    if (st === 2) {
      u.dieT = (u.dieT || 0) + dt; const f = EP.smooth(EP.clamp(u.dieT / 0.7, 0, 1));
      G.host.rotation.x = -f * 1.5; G.host.position.y = f * 0.15; G.A.mx.timeScale = 0; G.A.mx.update(dt); return true;
    }
    if (u.dieT) { u.dieT = 0; G.host.rotation.x = 0; G.host.position.y = 0; }
    const sf = speedFrac || 0, run = sf > 0.65 ? 1 : 0;
    blend(G.A, { attack: st === 1 ? 1 : 0, walk: st === 1 ? 0 : 1 - run, run: st === 1 ? 0 : run }, dt, 10);
    G.A.mx.timeScale = st === 1 ? 1.15 : EP.clamp(0.35 + sf * 0.9, 0.3, 1.4);
    // stop-motion stutter now and then: the whole thing freezes for a few frames, then catches up
    G.jerk -= dt; let step = dt; if (G.jerk < 0) { if (Math.random() < dt * 0.35) G.jerk = 0.12 + Math.random() * 0.25; } else step = 0;
    if (G.jerk < 0 && G.jerk > -dt * 1.5) step = dt + 0.15;
    G.A.mx.update(step);
    if (G.head) { G.head.rotation.z += G.tilt; G.head.rotation.x += Math.sin(u.phase * 0.7) * 0.06; }
    return true;
  }

  // ---------------- dogs: the generated dog is a single mesh; it is skinned here onto a small skeleton whose bones
  // follow the old dog's legs, head and tail every frame, so the existing trot, gallop, sit and lunge drive it ----------------
  let dogSkin = null; // shared geometry + bind data
  function buildDogSkin() {
    let mesh = null; lib.dog.scene.traverse((o) => { if (!mesh && o.isMesh) mesh = o; });
    lib.dog.scene.updateMatrixWorld(true);
    const geo = mesh.geometry.clone(); geo.applyMatrix4(mesh.matrixWorld);
    geo.computeBoundingBox(); const bb = geo.boundingBox, len = bb.max.z - bb.min.z, hgt = bb.max.y - bb.min.y, wid = bb.max.x - bb.min.x;
    // which end is the head? the head end is higher (ears) than the tail end
    const pos = geo.attributes.position, n = pos.count; let hiF = -1e9, hiB = -1e9;
    for (let i = 0; i < n; i++) { const z = pos.getZ(i), y = pos.getY(i); if (z > bb.max.z - len * 0.15) hiF = Math.max(hiF, y); if (z < bb.min.z + len * 0.15) hiB = Math.max(hiB, y); }
    const flip = hiB > hiF; // head at -z: turn it round so it faces +z like the game's dog
    if (flip) geo.rotateY(Math.PI);
    geo.computeBoundingBox(); const b2 = geo.boundingBox;
    geo.translate(-(b2.max.x + b2.min.x) / 2, -b2.min.y, -(b2.max.z + b2.min.z) / 2);
    geo.computeBoundingBox(); const B = geo.boundingBox, L = B.max.z - B.min.z, Hh = B.max.y;
    // joints in the model's space: hips of the four legs at ~58% height, the neck, the tail root
    const legY = Hh * 0.52, fz = B.max.z - L * 0.27, bz = B.min.z + L * 0.22, lx = wid * 0.22;
    const J = { legs: [[-lx, legY, fz], [lx, legY, fz], [-lx, legY, bz], [lx, legY, bz]], head: [0, Hh * 0.66, B.max.z - L * 0.2], tail: [0, Hh * 0.62, B.min.z + L * 0.08] };
    const si = [], sw = [];
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      let bi = 0, w = 1, b2i = 0, w2 = 0; // bone 0 = body
      if (y < legY) { // a leg: nearest hip by front/back and side, fading into the body near the hip
        const front = Math.abs(z - fz) < Math.abs(z - bz), left = x < 0; bi = 1 + (front ? 0 : 2) + (left ? 0 : 1);
        const t = EP.clamp((legY - y) / (Hh * 0.16), 0, 1); w = t; b2i = 0; w2 = 1 - t;
      } else if (z > J.head[2] - L * 0.04) { const t = EP.clamp((z - (J.head[2] - L * 0.04)) / (L * 0.08), 0, 1); bi = 5; w = t; b2i = 0; w2 = 1 - t; }
      else if (z < J.tail[2] + L * 0.02 && y > Hh * 0.45) { const t = EP.clamp(((J.tail[2] + L * 0.02) - z) / (L * 0.05), 0, 1); bi = 6; w = t; b2i = 0; w2 = 1 - t; }
      si.push(bi, b2i, 0, 0); sw.push(w, w2, 0, 0);
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const mat = mesh.material.clone(); mat.skinning = true;
    dogSkin = { geo, mat, J, L, H: Hh, W: wid };
  }
  function attachDog(g) {
    const u = g.userData; if (!dogSkin) buildDogSkin();
    const D = dogSkin, P = procH(g, 'dog' + (u.mal ? 1 : 0));
    const s = (P.len * 1.0) / D.L;
    const root = new THREE.Bone(), body = new THREE.Bone(); root.add(body);
    const mk = (p) => { const b = new THREE.Bone(); b.position.set(p[0], p[1], p[2]); body.add(b); return b; };
    const legs = D.J.legs.map(mk), head = mk(D.J.head), tail = mk(D.J.tail);
    const bones = [body, ...legs, head, tail];
    const sk = new THREE.SkinnedMesh(D.geo, D.mat); sk.add(root); sk.bind(new THREE.Skeleton(bones)); sk.frustumCulled = false;
    const host = new THREE.Group(); host.add(sk); host.scale.setScalar(s); host.position.z = P.cz; g.add(host);
    u.rig.visible = false;
    u.glb = { host, body, legs, head, tail, s };
  }
  function animDog(g) {
    const u = g.userData;
    if (!u.glb) { if (!ready('dog') || !u.rig) return false; attachDog(g); }
    const G = u.glb;
    // the old rig still animates (hidden); copy its motion onto the bones
    G.body.position.set(0, u.rig.position.y / G.s, u.rig.position.z / G.s); G.body.rotation.copy(u.rig.rotation);
    u.legs.forEach((l, i) => { if (G.legs[i]) G.legs[i].rotation.set(l.rotation.x, 0, l.rotation.z); });
    G.head.rotation.set(-u.head.rotation.x * 0.8, 0, u.head.rotation.z); G.tail.rotation.set(-u.tail.rotation.x - 0.6, u.tail.rotation.y, 0);
    return true;
  }
  EP.m3d = { fire, load, ready, animHuman, animMutant, animDog, lib };
  window.addEventListener('load', load);
})(window.EP);
