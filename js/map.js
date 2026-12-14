/* The map (M): the whole sector seen from straight above, drawn from the real world the first time it is opened,
   with everything you have not been near yet still black. What you have seen is kept for this game between
   sessions. You are the white arrow; the other guards are small coloured arrows. Wheel or + / - zooms, M or Esc
   closes it. Each player keeps their own map: nothing about it goes over the network. */
(function (EP) {
  'use strict';
  const M = {};
  const HALF = 560, CELL = 4, GN = Math.ceil((HALF * 2) / CELL), SIZE = 2048;
  let seen = new Uint8Array(GN * GN), key = null, dirty = false, saveT = 0, revT = 0;
  let base = null, fogC = null, fogX = null, fogImg = null, fogDirty = true;
  let open = false, zoom = 2.2, ov = null, cv = null, ctx = null, info = null, building = false;
  const PEER_COLS = ['#6fd0ff', '#ffb04a', '#9cff7a', '#ff7ad8', '#ffe45a', '#b49cff'];

  // ---------------------------------------------------------------- what you have seen
  function cellIdx(x, z) { const i = Math.floor((x + HALF) / CELL), j = Math.floor((z + HALF) / CELL); return i < 0 || j < 0 || i >= GN || j >= GN ? -1 : j * GN + i; }
  function enc() { const b = new Uint8Array(Math.ceil(seen.length / 8)); for (let k = 0; k < seen.length; k++) if (seen[k]) b[k >> 3] |= 1 << (k & 7); let s = ''; for (let k = 0; k < b.length; k += 4096) s += String.fromCharCode.apply(null, b.subarray(k, k + 4096)); return btoa(s); }
  function dec(str) { seen = new Uint8Array(GN * GN); try { const s = atob(str); for (let k = 0; k < seen.length; k++) seen[k] = (s.charCodeAt(k >> 3) >> (k & 7)) & 1; } catch (e) { /* a broken save: start blank */ } fogDirty = true; }
  function load(k) { key = k; const v = EP.store.get(k, null); if (v) dec(v); else { seen = new Uint8Array(GN * GN); fogDirty = true; } }
  function save() { if (key && dirty) { EP.store.set(key, enc()); dirty = false; } }
  function reveal(x, z, r) {
    const i0 = Math.max(0, Math.floor((x - r + HALF) / CELL)), i1 = Math.min(GN - 1, Math.floor((x + r + HALF) / CELL));
    const j0 = Math.max(0, Math.floor((z - r + HALF) / CELL)), j1 = Math.min(GN - 1, Math.floor((z + r + HALF) / CELL)), r2 = r * r;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = j * GN + i; if (seen[k]) continue;
      const cx = -HALF + (i + 0.5) * CELL - x, cz = -HALF + (j + 0.5) * CELL - z;
      if (cx * cx + cz * cz < r2) { seen[k] = 1; dirty = true; fogDirty = true; }
    }
  }
  M.isSeen = (x, z) => { const k = cellIdx(x, z); return k >= 0 && !!seen[k]; };
  M.reset = () => { seen = new Uint8Array(GN * GN); dirty = true; fogDirty = true; };

  // ---------------------------------------------------------------- the picture of the world, from straight above
  function renderBase() {
    const W = EP.world, R = W.renderer, scene = W.scene, L = W.lights;
    const rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { encoding: THREE.sRGBEncoding });
    rt.texture.encoding = THREE.sRGBEncoding;
    const cam = new THREE.OrthographicCamera(-HALF, HALF, HALF, -HALF, 1, 900); cam.position.set(0, 450, 0); cam.up.set(0, 0, -1); cam.lookAt(0, 0, 0);
    // a clear midday with no fog, no sky and no weather; every patch of forest drawn
    const keep = { fog: scene.fog, bg: scene.background, hemi: L.hemi.intensity, hc: L.hemi.color.getHex(), moon: L.moon.intensity, mc: L.moon.color.getHex(), mp: L.moon.position.clone(), mt: L.moon.target.position.clone() };
    const hidden = [];
    scene.traverse((o) => { if (o.visible && (o.isSprite || o.renderOrder <= -990 || o.isPoints || o.isLineSegments)) { hidden.push(o); } });
    if (W.rain) hidden.push(W.rain);
    hidden.forEach((o) => { o.visible = false; });
    const chunks = (W.chunks || []).map((c) => { const v = c.im.visible; c.im.visible = true; return v; });
    const lightsOff = []; scene.traverse((o) => { if ((o.isPointLight || o.isSpotLight) && o.intensity > 0) { lightsOff.push([o, o.intensity]); o.intensity = 0; } });
    scene.fog = null; scene.background = new THREE.Color(0x2a3326);
    L.hemi.intensity = 1.0; L.hemi.color.setRGB(0.8, 0.85, 0.9); L.moon.intensity = 1.25; L.moon.color.setRGB(1, 0.96, 0.88); L.moon.position.set(-60, 200, -90); L.moon.target.position.set(0, 0, 0);
    const prevT = R.getRenderTarget(); R.setRenderTarget(rt); R.render(scene, cam);
    const px = new Uint8Array(SIZE * SIZE * 4); R.readRenderTargetPixels(rt, 0, 0, SIZE, SIZE, px); R.setRenderTarget(prevT);
    // put it all back
    scene.fog = keep.fog; scene.background = keep.bg; L.hemi.intensity = keep.hemi; L.hemi.color.setHex(keep.hc); L.moon.intensity = keep.moon; L.moon.color.setHex(keep.mc); L.moon.position.copy(keep.mp); L.moon.target.position.copy(keep.mt);
    lightsOff.forEach(([o, i]) => { o.intensity = i; }); hidden.forEach((o) => { o.visible = true; });
    (W.chunks || []).forEach((c, k) => { c.im.visible = chunks[k]; });
    rt.dispose();
    // rows come back bottom first: flip them so the top of the picture is north (-z)
    base = document.createElement('canvas'); base.width = base.height = SIZE; const g = base.getContext('2d'), img = g.createImageData(SIZE, SIZE), row = SIZE * 4;
    for (let y = 0; y < SIZE; y++) img.data.set(px.subarray((SIZE - 1 - y) * row, (SIZE - y) * row), y * row);
    g.putImageData(img, 0, 0);
    // a faint survey grid every 50 m, and the routes drawn over it
    g.save(); g.scale(SIZE / (HALF * 2), SIZE / (HALF * 2)); g.translate(HALF, HALF);
    g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 0.6;
    for (let v = -HALF + (HALF % 50); v <= HALF; v += 50) { g.beginPath(); g.moveTo(v, -HALF); g.lineTo(v, HALF); g.stroke(); g.beginPath(); g.moveTo(-HALF, v); g.lineTo(HALF, v); g.stroke(); }
    const X = EP.worldExtra || {}, line = (pts, col, w, dash) => { if (!pts || pts.length < 2) return; g.setLineDash(dash || []); g.strokeStyle = col; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); g.setLineDash([]); };
    [X.TRUNK, X.RIGHT, X.LEFT, X.PS_TRAIL, X.GRID_PATH].forEach((p) => line(p, 'rgba(196,160,104,0.4)', 1.1, [3, 2.2]));
    if (EP.rb && EP.rb.ROAD) line(EP.rb.ROAD, 'rgba(196,160,104,0.4)', 1.2, [3, 2.2]);
    if (EP.veh && EP.veh.ROUTE) line(EP.veh.ROUTE, 'rgba(214,190,120,0.4)', 1.4, [4, 2.5]);
    g.restore();
  }

  // ---------------------------------------------------------------- places worth a name
  function places() {
    const X = EP.worldExtra || {}, out = [['POST 9', 4, -28, 1], ['Quarantine block', -19.5, 46], ['Research lab', -42, 1], ['Motor pool', 36, -19]];
    if (X.RC_C) out.push(['Radio complex', X.RC_C[0], X.RC_C[1]]);
    if (X.HAMLET) out.push(['Ozerki', X.HAMLET.x, X.HAMLET.z, 1]);
    if (X.VILLAGE) out.push(['Kamenka', X.VILLAGE.x, X.VILLAGE.z, 1]);
    if (X.FORK) out.push(['The fork', X.FORK[0], X.FORK[1]]);
    if (X.GRID_PATH) { const e = X.GRID_PATH[X.GRID_PATH.length - 1]; out.push(['Grid substation', e[0], e[1] - 12]); }
    if (EP.rb && EP.rb.ROAD) { const e = EP.rb.ROAD[EP.rb.ROAD.length - 1]; out.push(['Radio base', e[0], e[1] + 30, 1]); }
    if (EP.veh && EP.veh.ROUTE) { const e = EP.veh.ROUTE[EP.veh.ROUTE.length - 1]; out.push(['Redwoods', e[0] + 30, e[1], 1]); }
    return out;
  }

  // ---------------------------------------------------------------- the overlay
  function ensureUI() {
    if (ov) return;
    ov = document.createElement('div'); ov.id = 'mapOv'; ov.className = 'hidden';
    ov.innerHTML = '<canvas id="mapCv"></canvas><div id="mapHead">MAP · SECTOR 9</div><div id="mapHint">M or Esc: close · wheel or + / −: zoom</div><div id="mapNote"></div>';
    document.body.appendChild(ov); cv = ov.querySelector('#mapCv'); ctx = cv.getContext('2d'); info = ov.querySelector('#mapNote');
    fogC = document.createElement('canvas'); fogC.width = fogC.height = GN; fogX = fogC.getContext('2d'); fogImg = fogX.createImageData(GN, GN);
  }
  function paintFog() {
    const d = fogImg.data;
    for (let k = 0; k < seen.length; k++) { const o = k * 4; d[o] = 7; d[o + 1] = 9; d[o + 2] = 8; d[o + 3] = seen[k] ? 0 : 255; }
    fogX.putImageData(fogImg, 0, 0); fogDirty = false;
  }
  function arrow(x, y, ang, sz, fill, stroke) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.beginPath(); ctx.moveTo(sz, 0); ctx.lineTo(-sz * 0.7, sz * 0.62); ctx.lineTo(-sz * 0.35, 0); ctx.lineTo(-sz * 0.7, -sz * 0.62); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = stroke; ctx.stroke(); ctx.restore();
  }
  function draw() {
    const w = window.innerWidth, h = window.innerHeight;
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    if (fogDirty) paintFog();
    const P = EP.player, fit = Math.min(w, h) / (HALF * 2) * 0.96, s = fit * zoom;
    // keep the player in view, but never scroll past the edge of the world
    const hw = w / 2 / s, hh = h / 2 / s;
    const cx = hw >= HALF ? 0 : EP.clamp(P.x, -HALF + hw, HALF - hw), cz = hh >= HALF ? 0 : EP.clamp(P.z, -HALF + hh, HALF - hh);
    const sx = (x) => w / 2 + (x - cx) * s, sy = (z) => h / 2 + (z - cz) * s;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#070908'; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.setTransform(s, 0, 0, s, w / 2 - cx * s, h / 2 - cz * s);
    ctx.drawImage(base, -HALF, -HALF, HALF * 2, HALF * 2);
    ctx.filter = 'blur(' + Math.max(1.5, Math.min(14, s * CELL * 0.7)).toFixed(1) + 'px)'; ctx.drawImage(fogC, -HALF, -HALF, HALF * 2, HALF * 2); ctx.filter = 'none';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    // names of the places you have found
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    places().forEach(([name, x, z, big]) => {
      if (!M.isSeen(x, z) || (!big && s < 1.1)) return; const X = sx(x), Y = sy(z); if (X < -100 || Y < -40 || X > w + 100 || Y > h + 40) return;
      ctx.font = (big ? '600 15px' : '500 12px') + ' Georgia, serif'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.strokeText(name, X, Y); ctx.fillStyle = big ? '#f1e6c4' : '#d8d0b8'; ctx.fillText(name, X, Y);
    });
    // the other guards
    const others = EP.net && EP.net.players ? EP.net.players().filter((p) => !p.sameTab && p.presence && p.presence.p) : [];
    others.forEach((p, k) => { const q = p.presence.p, X = sx(+q[0] || 0), Y = sy(+q[2] || 0), yaw = +q[3] || 0, col = PEER_COLS[k % PEER_COLS.length]; arrow(X, Y, Math.atan2(-Math.cos(yaw), -Math.sin(yaw)), 9, col, 'rgba(0,0,0,0.8)'); if (p.presence.n) { ctx.font = '11px sans-serif'; ctx.fillStyle = col; ctx.fillText(String(p.presence.n).slice(0, 16), X, Y - 16); } });
    // you: a white arrow pointing the way you face
    const ang = Math.atan2(-Math.cos(P.yaw), -Math.sin(P.yaw));
    ctx.beginPath(); ctx.arc(sx(P.x), sy(P.z), 16, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
    arrow(sx(P.x), sy(P.z), ang, 12, '#ffffff', 'rgba(0,0,0,0.9)');
    // north, and a scale bar
    ctx.font = '600 14px Georgia, serif'; ctx.fillStyle = '#f1e6c4'; ctx.fillText('N', w - 40, 70); ctx.beginPath(); ctx.moveTo(w - 40, 80); ctx.lineTo(w - 46, 96); ctx.lineTo(w - 34, 96); ctx.closePath(); ctx.fill();
    const steps = [10, 25, 50, 100, 200]; let m = steps[0]; for (const v of steps) if (v * s < 160) m = v;
    ctx.fillRect(30, h - 40, m * s, 3); ctx.fillRect(30, h - 46, 2, 15); ctx.fillRect(30 + m * s - 2, h - 46, 2, 15); ctx.textAlign = 'left'; ctx.font = '12px Georgia, serif'; ctx.fillText(m + ' m', 36 + m * s, h - 38);
    const pct = Math.round(seen.reduce((a, v) => a + v, 0) / seen.length * 100);
    info.textContent = 'Explored: ' + pct + '% of the sector';
  }

  M.toggle = (on) => {
    const gi = EP.game && EP.game.mapInfo ? EP.game.mapInfo() : null;
    if (on == null) on = !open;
    if (on && (!gi || gi.mode === 'menu' || !gi.S)) return;
    ensureUI();
    if (on && !base) {
      if (building) return; building = true; ov.classList.remove('hidden'); info.textContent = 'Drawing the map…'; ctx.fillStyle = '#070908'; ctx.fillRect(0, 0, cv.width, cv.height);
      setTimeout(() => { try { renderBase(); } catch (e) { console.error('map', e); } building = false; if (open) draw(); }, 30);
    }
    open = on; ov.classList.toggle('hidden', !on);
    if (on && base) draw();
  };
  M.isOpen = () => open;

  window.addEventListener('keydown', (e) => {
    const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (e.code === 'KeyM' && !e.repeat) { M.toggle(); e.preventDefault(); return; }
    if (!open) return;
    if (e.code === 'Escape') M.toggle(false);
    if (e.code === 'Equal' || e.code === 'NumpadAdd') zoom = Math.min(14, zoom * 1.25);
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') zoom = Math.max(1, zoom / 1.25);
  }, true);
  window.addEventListener('wheel', (e) => { if (!open) return; e.stopImmediatePropagation(); zoom = EP.clamp(zoom * (e.deltaY > 0 ? 1 / 1.15 : 1.15), 1, 14); }, { capture: true, passive: true });

  // every frame from the game loop
  M.update = (dt) => {
    const gi = EP.game && EP.game.mapInfo ? EP.game.mapInfo() : null;
    if (!gi || !gi.S || gi.mode === 'menu') { if (open) M.toggle(false); return; }
    const S = gi.S, k = 'map.' + S.seed; if (k !== key) { save(); load(k); }
    revT -= dt;
    if (revT <= 0) {
      revT = 0.25; const P = EP.player;
      const reg = EP.rb && EP.rb.region ? EP.rb.region(P.x, P.z) : null;
      // under the ground or deep in the radio base you see nothing of the sector
      if (P.y > -3 && reg !== 'f2' && reg !== 'bk' && reg !== 'gr') {
        const dens = EP.world.scene.fog ? EP.world.scene.fog.density : 0.03;
        reveal(P.x, P.z, EP.clamp(1.7 / Math.max(0.004, dens), 26, 120));
      }
    }
    saveT -= dt; if (saveT <= 0) { saveT = 5; save(); }
    if (open && base) draw();
  };
  window.addEventListener('beforeunload', save);
  EP.map = M;
})(window.EP);
