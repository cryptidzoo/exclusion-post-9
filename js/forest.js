/* The forest beyond the side door, and what makes it wrong.
   - A long dirt trail between two planted rows of tall pines runs from the side door down to a fork in a ring of
     pale dead trees. The right branch (west) is the old patrol route to the empty hamlet of Ozerki (day 2); the left
     branch (east) runs up to Kamenka (day 8). Both branches have their own dirt and tree rows.
   - Uncanny touches, all on the client only: tall pale figures that stand among the trees facing you and are gone
     when you get close or stare; deer that stand still and turn their heads to follow you; stick effigies hung with
     rags beside the trail; a far-off whistle and slow wood knocks with nobody there; the fog thickens as you go in. */
(function (EP) {
  'use strict';
  const F = {};
  const watchers = [], deer = [];
  let built = false, soundT = 14, paleM = null;
  const rnd = (a, b) => a + Math.random() * (b - a);

  function paths() { const X = EP.worldExtra; return X ? [X.TRUNK, X.RIGHT, X.LEFT] : []; }
  function segInfo(x, z, pts) {
    let best = 1e9;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = (bx - ax) ** 2 + (bz - az) ** 2;
      const t = EP.clamp(((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (L || 1), 0, 1), d = Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t);
      if (d < best) best = d;
    }
    return best;
  }
  const pathDist = (x, z) => Math.min(...paths().map((p) => segInfo(x, z, p)));
  const inBase = (x, z) => (x > -30 && x < 28 && z > -24 && z < 23.5) || (x > -29 && x < -9 && z > 23 && z < 63);
  F.inForest = (x, z) => !inBase(x, z) && Math.hypot(x, z) > 30;

  // ---------------------------------------------------------------- build
  F.build = (A) => {
    const X = EP.worldExtra; if (!X || !X.TRUNK || built) return; built = true;
    const W = EP.world, scene = W.scene, G = A.geos(), rng = EP.RNG(913);
    const dirtTex = EP.tex.make('ground').clone(); dirtTex.repeat.set(1, 5); dirtTex.wrapS = dirtTex.wrapT = THREE.RepeatWrapping; dirtTex.needsUpdate = true;
    const dirt = new THREE.MeshStandardMaterial({ color: 0x4f402c, map: dirtTex, roughness: 1 });
    const edge = new THREE.MeshStandardMaterial({ color: 0x3e3a2a, map: dirtTex, roughness: 1 });
    paleM = new THREE.MeshStandardMaterial({ color: 0xcdc7b8, roughness: 0.95 });
    const pine = (x, z, h) => {
      A.inst('trunk', G.trunk, G.mats.trunk, x, 0, z, 0, rng.range(0, 6), 0, 1.15, h * 0.92, 1.15);
      for (let L = 0; L < 2; L++) { const r = (1.6 - L * 0.55) * rng.range(0.92, 1.05); A.inst('cone', G.cone, G.mats.needle, x, h * (0.36 + L * 0.27), z, 0, rng.range(0, 6.28), 0, r, h * (0.56 - L * 0.18), r); }
    };
    const fork = X.FORK, far = (x, z) => EP.dist2(x, z, fork[0], fork[1]) > 8.5 && z > 27 && EP.dist2(x, z, X.HAMLET.x, X.HAMLET.z) > 40 && EP.dist2(x, z, X.VILLAGE.x, X.VILLAGE.z) > 24;
    // the dirt: a worn centre on a wider, darker verge; then the two planted rows each side
    [X.TRUNK, X.RIGHT, X.LEFT].forEach((pts, pi) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
        [[5.2, edge, 0.024], [3.2, dirt, 0.028]].forEach(([wd, mat, y]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(wd, len + (wd > 4 ? 2.4 : 1.6)), mat); m.rotation.x = -Math.PI / 2; m.rotation.z = -ang + Math.PI; m.position.set((ax + bx) / 2, y + pi * 0.0005, (az + bz) / 2); scene.add(m); });
        const nx = Math.cos(ang), nz = -Math.sin(ang);
        for (let t = 0; t < len; t += 4.3) {
          const px = ax + (bx - ax) * t / len, pz = az + (bz - az) * t / len;
          [-1, 1].forEach((sd) => {
            const o1 = 3.6 + rng.range(-0.15, 0.15), o2 = 6.4 + rng.range(-0.2, 0.2), t2 = Math.min(len, t + 2.15) / len;
            const x1 = px + nx * o1 * sd, z1 = pz + nz * o1 * sd;
            const x2 = ax + (bx - ax) * t2 + nx * o2 * sd, z2 = az + (bz - az) * t2 + nz * o2 * sd;
            /* never inside a fenced area (the quarantine zone runs right beside the trail) */
            if (far(x1, z1) && pathDist(x1, z1) > 3.2 && !X.clear(x1, z1)) pine(x1, z1, 15.5 + rng.range(-0.6, 0.6));
            if (far(x2, z2) && pathDist(x2, z2) > 5.5 && !X.clear(x2, z2)) pine(x2, z2, 15.5 + rng.range(-0.6, 0.6));
          });
        }
      }
    });
    // the fork: a round of trodden dirt inside a ring of pale dead trees
    { const m = new THREE.Mesh(new THREE.CircleGeometry(6.5, 20), dirt); m.rotation.x = -Math.PI / 2; m.position.set(fork[0], 0.029, fork[1]); scene.add(m);
      for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2, x = fork[0] + Math.cos(a) * 10.5, z = fork[1] + Math.sin(a) * 10.5; if (pathDist(x, z) < 3.4 || inBase(x, z)) continue; A.inst('pale', G.trunk, paleM, x, 0, z, rng.range(-0.12, 0.12), rng.next() * 6, rng.range(-0.12, 0.12), 0.7, rng.range(7, 11), 0.7); } }
    // pale dead trees scattered off the trail
    for (let k = 0; k < 420; k++) {
      const pts = paths()[k % 3], i = Math.floor(rng.next() * (pts.length - 1)), t = rng.next(), [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const ang = Math.atan2(bx - ax, bz - az), sd = rng.next() < 0.5 ? -1 : 1, off = rng.range(8, 45);
      const x = ax + (bx - ax) * t + Math.cos(ang) * off * sd, z = az + (bz - az) * t - Math.sin(ang) * off * sd;
      if (!far(x, z) || pathDist(x, z) < 7 || EP.worldExtra.clear(x, z)) continue;
      A.inst('pale', G.trunk, paleM, x, 0, z, rng.range(-0.18, 0.18), rng.next() * 6, rng.range(-0.18, 0.18), rng.range(0.4, 0.7), rng.range(6, 12), rng.range(0.4, 0.7));
    }
    // stick effigies with rags, a few steps off the trail
    const stick = new THREE.MeshStandardMaterial({ color: 0x3a2e22, roughness: 1 }), rag = new THREE.MeshStandardMaterial({ color: 0x8a8272, roughness: 1, side: THREE.DoubleSide });
    const effigy = (x, z, ry) => {
      if (X.clear(x, z) && pathDist(x, z) > 3.2) return;
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
      const c = (r, h, px, py, pz, rx, rz) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, h, 5), stick); m.position.set(px, py, pz); m.rotation.set(rx || 0, 0, rz || 0); g.add(m); return m; };
      c(0.045, 2.6, 0, 1.3, 0); c(0.03, 1.5, 0, 1.85, 0, 0, Math.PI / 2 + 0.15); c(0.025, 0.9, -0.25, 0.55, 0, 0, 0.35); c(0.025, 0.9, 0.25, 0.55, 0, 0, -0.35);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 4, 9), stick); ring.position.set(0, 2.45, 0); g.add(ring);
      for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.55 + k * 0.1), rag); p.position.set(-0.55 + k * 0.5, 1.5 - k * 0.05, 0.02); p.rotation.z = (k - 1) * 0.15; g.add(p); }
      A.addCol(x - 0.25, x + 0.25, z - 0.25, z + 0.25, 'prop');
    };
    [[X.TRUNK, 3, 6.0, 1], [X.TRUNK, 6, 6.2, -1], [X.RIGHT, 2, 6.0, 1], [X.RIGHT, 4, 6.1, -1], [X.RIGHT, 6, 6.0, 1], [X.LEFT, 2, 6.2, -1], [X.LEFT, 4, 6.0, 1], [X.LEFT, 5, 6.1, -1]].forEach(([pts, i, off, sd]) => {
      const [ax, az] = pts[i], [bx, bz] = pts[Math.min(i + 1, pts.length - 1)], ang = Math.atan2(bx - ax, bz - az);
      effigy(ax + Math.cos(ang) * off * sd * 0.8, az - Math.sin(ang) * off * sd * 0.8, ang + (sd > 0 ? -Math.PI / 2 : Math.PI / 2));
    });
    buildHamlet(A, X.HAMLET, stick);
    // the watchers and the deer (shown and hidden by update)
    const skin = new THREE.MeshStandardMaterial({ color: 0xd8d3c6, roughness: 1 }), black = new THREE.MeshBasicMaterial({ color: 0x050505 });
    for (let k = 0; k < 3; k++) {
      const g = new THREE.Group(); g.visible = false; scene.add(g);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.9, 7), skin); body.position.y = 1.35; g.add(body);
      const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.9, 5), skin); [-0.07, 0.07].forEach((x) => { const l = hips.clone(); l.position.set(x, 0.42, 0); g.add(l); });
      [-0.17, 0.17].forEach((x) => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 1.45, 5), skin); a.position.set(x, 1.45, 0.02); a.rotation.z = x > 0 ? 0.05 : -0.05; g.add(a); });
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 9, 7), skin); head.scale.set(0.85, 1.25, 0.9); head.position.y = 2.45; g.add(head);
      [-0.05, 0.05].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), black); e.position.set(x, 2.48, 0.12); g.add(e); });
      watchers.push({ g, on: false, cd: 25 + k * 30, life: 0, stare: 0 });
    }
    const brown = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 }), antler = new THREE.MeshStandardMaterial({ color: 0xb8ad94, roughness: 0.9 });
    const spots = [[X.TRUNK[5], 13, 1], [X.RIGHT[3], 15, -1], [X.LEFT[3], 14, 1], [X.RIGHT[6], 16, 1]];
    spots.forEach(([p, off, sd]) => {
      const g = new THREE.Group(); g.position.set(p[0] + off * sd, 0, p[1] + 3); g.rotation.y = rnd(0, 6); scene.add(g);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 1.15), brown); b.position.y = 1.05; g.add(b);
      [[-0.14, 0.45], [0.14, 0.45], [-0.14, -0.45], [0.14, -0.45]].forEach(([x, z]) => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.85, 5), brown); l.position.set(x, 0.42, z); g.add(l); });
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.6, 6), brown); neck.position.set(0, 1.42, 0.5); neck.rotation.x = 0.5; g.add(neck);
      const hd = new THREE.Group(); hd.position.set(0, 1.72, 0.66); g.add(hd);
      const skull = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.36), brown); skull.position.z = 0.1; hd.add(skull);
      [-0.06, 0.06].forEach((x) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 4), black); e.position.set(x, 0.05, 0.2); hd.add(e); });
      [-1, 1].forEach((s2) => { const a1 = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.45, 4), antler); a1.position.set(s2 * 0.08, 0.28, 0.02); a1.rotation.z = -s2 * 0.4; hd.add(a1); const a2 = a1.clone(); a2.scale.set(0.8, 0.6, 0.8); a2.position.set(s2 * 0.2, 0.4, 0.06); a2.rotation.z = -s2 * 1.0; hd.add(a2); });
      deer.push({ g, hd, home: [g.position.x, g.position.z], on: true });
    });
  };

  // the empty hamlet at the end of the right fork: four log houses, every door open
  function buildHamlet(A, H, stick) {
    const scene = EP.world.scene, log = new THREE.MeshStandardMaterial({ color: 0x4a3a2a, map: EP.tex.make('planks'), roughness: 1 }), roof = new THREE.MeshStandardMaterial({ color: 0x3a3028, map: EP.tex.make('planks'), roughness: 1 });
    const b = (w, h, d, m, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); scene.add(q); return q; };
    // houses face the square; doors (gaps) toward the centre
    [[-9, -2, 'e'], [9, 3, 'w'], [-7, 11, 'e'], [7, 13, 'w']].forEach(([dx, dz, face]) => {
      const cx = H.x + dx, cz = H.z + dz, w = 5, d = 4.2, hh = 2.4, sx = face === 'e' ? 1 : -1;
      b(0.2, hh, d, log, cx - sx * w / 2, hh / 2, cz); A.addCol(cx - sx * w / 2 - 0.12, cx - sx * w / 2 + 0.12, cz - d / 2, cz + d / 2, 'wall');
      b(w, hh, 0.2, log, cx, hh / 2, cz - d / 2); A.addCol(cx - w / 2, cx + w / 2, cz - d / 2 - 0.12, cz - d / 2 + 0.12, 'wall');
      b(w, hh, 0.2, log, cx, hh / 2, cz + d / 2); A.addCol(cx - w / 2, cx + w / 2, cz + d / 2 - 0.12, cz + d / 2 + 0.12, 'wall');
      // the door side: two short wall pieces either side of an open doorway
      [-1, 1].forEach((s) => { b(0.2, hh, 1.4, log, cx + sx * w / 2, hh / 2, cz + s * 1.4); A.addCol(cx + sx * w / 2 - 0.12, cx + sx * w / 2 + 0.12, cz + s * 1.4 - 0.7, cz + s * 1.4 + 0.7, 'wall'); });
      const door = b(0.06, 1.9, 1.05, new THREE.MeshStandardMaterial({ color: 0x3a2a1a, map: EP.tex.make('planks') }), cx + sx * (w / 2 + 0.5), 0.95, cz - 0.5); door.rotation.y = 1.25;
      [-1, 1].forEach((s) => { const r = b(w + 0.5, 0.1, d * 0.62, roof, cx, hh + 0.55, cz + s * d * 0.25); r.rotation.x = s * 0.55; });
    });
    // a well with a broken bucket rope, and a child's swing still moving a little
    const stone = new THREE.MeshStandardMaterial({ color: 0x5a5a54, map: EP.tex.make('concrete'), roughness: 1 });
    const well = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.85, 0.8, 12, 1, true), stone); well.material.side = THREE.DoubleSide; well.position.set(H.x, 0.4, H.z + 4); scene.add(well); A.addCol(H.x - 0.85, H.x + 0.85, H.z + 3.15, H.z + 4.85, 'prop');
    [-0.8, 0.8].forEach((s) => b(0.08, 1.6, 0.08, stick, H.x + s, 1.2, H.z + 4));
    b(1.7, 0.08, 0.08, stick, H.x, 2.0, H.z + 4);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.45), new THREE.MeshStandardMaterial({ map: EP.tex.sign(['ОЗЕРКИ · OZERKI'], { bg: '#6a5a2a', fg: '#f0f0e8', size: 56 }) }));
    sign.position.set(H.x + 2.4, 1.6, H.z - 10); scene.add(sign);
    b(0.06, 1.4, 0.06, stick, H.x + 2.4, 0.7, H.z - 10.05);
    /* Ozerki is a large village: around the old square, two streets of shut log houses, barns, fences and a wooden
       church with a dome at the top of the village */
    const paint = [0x4a5a3a, 0x5a3a2a, 0x3a4a5a, 0x6a5a3a], win = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.3 }), trim = new THREE.MeshStandardMaterial({ color: 0xd8d0b8, roughness: 0.9 });
    const house = (dx, dz, w, d, face, k) => {
      const cx = H.x + dx, cz = H.z + dz, hh = 2.6;
      b(w, hh, d, log, cx, hh / 2, cz); A.addCol(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, 'wall');
      const ridgeAlongX = face === 'n' || face === 's';
      [-1, 1].forEach((s) => { const r = b(ridgeAlongX ? w + 0.6 : (w * 0.62), 0.12, ridgeAlongX ? d * 0.62 : d + 0.6, roof, cx + (ridgeAlongX ? 0 : s * d * 0.0) + (ridgeAlongX ? 0 : s * w * 0.25), hh + 0.62, cz + (ridgeAlongX ? s * d * 0.25 : 0)); if (ridgeAlongX) r.rotation.x = s * 0.62; else r.rotation.z = -s * 0.62; });
      // the front: a door, two shuttered windows with painted frames
      const fx = face === 'e' ? 1 : face === 'w' ? -1 : 0, fz = face === 'n' ? 1 : face === 's' ? -1 : 0, ox = cx + fx * (w / 2 + 0.03), oz = cz + fz * (d / 2 + 0.03), ry = fx ? fx * Math.PI / 2 : fz > 0 ? 0 : Math.PI;
      const pm = new THREE.MeshStandardMaterial({ color: paint[k % paint.length], roughness: 0.9 });
      const pl = (pw, ph, m, ax, ay) => { const q = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), m); q.position.set(ox + (fz ? ax : 0), ay, oz + (fx ? -fx * ax : 0)); q.rotation.y = ry; scene.add(q); return q; };
      pl(1.0, 1.9, pm, 0, 0.95); [-1, 1].forEach((s) => { pl(0.95, 0.95, trim, s * 1.6, 1.5); pl(0.75, 0.75, win, s * 1.6, 1.5).position.addScaledVector(new THREE.Vector3(fx, 0, fz), 0.005); });
    };
    [[-14, 24, 6, 4.8, 's'], [-4, 27, 5.5, 4.6, 's'], [7, 26, 6, 4.8, 's'], [17, 22, 5.5, 4.8, 's'], [-25, 4, 4.8, 6, 'e'], [-23, -10, 4.8, 5.5, 'e'], [-26, 15, 4.8, 6, 'e'],
      [23, -4, 4.8, 6, 'w'], [25, 9, 4.8, 5.5, 'w'], [15, -15, 5.5, 4.6, 'n'], [-14, -17, 5.5, 4.6, 'n'], [27, 20, 4.8, 5, 'w']].forEach((q, k) => house(q[0], q[1], q[2], q[3], q[4], k));
    // two barns with their doors hanging
    [[-31, 25], [31, -14]].forEach(([dx, dz]) => { const cx = H.x + dx, cz = H.z + dz; b(7, 3.6, 5, log, cx, 1.8, cz); A.addCol(cx - 3.5, cx + 3.5, cz - 2.5, cz + 2.5, 'wall'); const r = b(7.6, 0.14, 5.8, roof, cx, 4.0, cz); r.rotation.x = 0.05; });
    // the church: a log nave, a bell tower and an onion dome with a leaning cross
    { const cx = H.x - 2, cz = H.z + 34; b(6, 4.2, 9, log, cx, 2.1, cz); A.addCol(cx - 3, cx + 3, cz - 4.5, cz + 4.5, 'wall');
      [-1, 1].forEach((s) => { const r = b(3.8, 0.14, 9.6, roof, cx + s * 1.6, 4.9, cz); r.rotation.z = -s * 0.6; });
      b(2.6, 4.0, 2.6, log, cx, 6.0, cz - 3.2); const dome = new THREE.Mesh(new THREE.SphereGeometry(1.2, 12, 10), new THREE.MeshStandardMaterial({ color: 0x3a5a4a, metalness: 0.4, roughness: 0.5 })); dome.scale.set(1, 1.35, 1); dome.position.set(cx, 8.6, cz - 3.2); scene.add(dome);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.0, 8), dome.material); cone.position.set(cx, 10.4, cz - 3.2); scene.add(cone);
      const cr = b(0.08, 1.4, 0.08, stick, cx, 11.5, cz - 3.2); cr.rotation.z = 0.25; const cb = b(0.7, 0.08, 0.08, stick, cx + 0.1, 11.7, cz - 3.2); cb.rotation.z = 0.25;
      b(1.4, 2.2, 0.06, new THREE.MeshStandardMaterial({ color: 0x1a1210 }), cx, 1.1, cz - 4.53); }
    // broken picket fences along the streets
    for (let k = 0; k < 26; k++) { const a = k / 26 * Math.PI * 2, r = 31 + (k % 3); if (Math.abs(Math.sin(a)) < 0.25 && Math.cos(a) < 0) continue; if (k % 4 === 3) continue; const px = H.x + Math.cos(a) * r, pz = H.z + Math.sin(a) * r; if (pz < H.z - 26 && Math.abs(px - H.x) < 8) continue; const f2 = b(3.2, 0.9, 0.06, stick, px, 0.5, pz); f2.rotation.y = -a + Math.PI / 2; f2.rotation.z = (k % 5) * 0.06; }
  }

  // ---------------------------------------------------------------- update (client only)
  const _d = new THREE.Vector3();
  F.update = (dt, cam, camera) => {
    if (!built || !cam) return;
    const P = EP.player, out = F.inForest(cam.x, cam.z);
    if (camera) camera.getWorldDirection(_d); else _d.set(0, 0, 1);
    const hl = Math.hypot(_d.x, _d.z) || 1, fx = _d.x / hl, fz = _d.z / hl;
    // the watchers
    let shown = 0; watchers.forEach((wt) => { if (wt.on) shown++; });
    for (const wt of watchers) {
      if (!wt.on) {
        wt.cd -= dt;
        if (wt.cd <= 0 && out && shown < 1 && P && !P.dead) {
          // somewhere off to the side or behind you, among the trees, never on the trail
          for (let tries = 0; tries < 12; tries++) {
            const a = Math.atan2(fx, fz) + (Math.random() < 0.5 ? 1 : -1) * rnd(1.4, 2.8), r = rnd(30, 48);
            const x = cam.x + Math.sin(a) * r, z = cam.z + Math.cos(a) * r;
            if (inBase(x, z) || pathDist(x, z) < 7 || Math.hypot(x, z) > EP.world.MAP_R - 10) continue;
            wt.g.position.set(x, 0, z); wt.g.visible = true; wt.on = true; wt.life = rnd(25, 55); wt.stare = 0; shown++; break;
          }
          if (!wt.on) wt.cd = 5;
        }
        continue;
      }
      const dx = cam.x - wt.g.position.x, dz = cam.z - wt.g.position.z, dist = Math.hypot(dx, dz);
      wt.g.rotation.y = Math.atan2(dx, dz);
      const seen = (-dx * fx - dz * fz) / (dist || 1) > 0.97;
      wt.stare = seen ? wt.stare + dt : Math.max(0, wt.stare - dt * 0.5); wt.life -= dt;
      if (dist < 19 || wt.stare > 1.3 || wt.life <= 0 || !out) { wt.on = false; wt.g.visible = false; wt.cd = rnd(35, 80); if (seen && dist < 60 && EP.audio.whisper) EP.audio.whisper(); }
    }
    // the deer: still as a photo, head turning to follow you; gone once you are close and look away
    for (const d of deer) {
      const dx = cam.x - d.g.position.x, dz = cam.z - d.g.position.z, dist = Math.hypot(dx, dz);
      if (!d.on) { if (dist > 70) { d.on = true; d.g.visible = true; } continue; }
      if (dist < 45) { const want = Math.atan2(dx, dz) - d.g.rotation.y; let a = Math.atan2(Math.sin(want), Math.cos(want)); a = EP.clamp(a, -1.5, 1.5); d.hd.rotation.y = EP.damp(d.hd.rotation.y, a, 3, dt); }
      const inView = (-dx * fx - dz * fz) / (dist || 1) > 0.3;
      if (dist < 13 && !inView) { d.on = false; d.g.visible = false; }
    }
    // sounds with nobody there
    if (out && EP.audio && EP.audio.ready) {
      soundT -= dt;
      if (soundT <= 0) {
        soundT = rnd(16, 38);
        const a = rnd(0, Math.PI * 2), r = rnd(35, 70), x = cam.x + Math.sin(a) * r, z = cam.z + Math.cos(a) * r;
        if (Math.random() < 0.5) EP.audio.whistle && EP.audio.whistle(x, z); else EP.audio.woodKnock && EP.audio.woodKnock(x, z, 2 + Math.floor(Math.random() * 3));
      }
    }
  };
  // thicker fog the deeper in you go
  F.fogExtra = (x, z) => (F.inForest(x, z) ? 0.014 * EP.clamp((Math.hypot(x, z) - 30) / 60, 0, 1) : 0);

  EP.forest = F;
})(window.EP);
