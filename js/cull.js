/* When the quarantine block is full: the cull.
   Command orders the four most infected put down. You walk the cells and judge (looking at someone in a cell
   shows how many signs they showed at the window). E on a seated person: they get up and follow you, and a
   quarantine guard falls in behind you as cover. You kill them yourself; the guard will not do it for you.
   Each one rolls a d8 when they are taken out: on a 1 or an 8 they break and run, shouting. A runner cannot be
   shot down: catch them and knock them flat with the steel baton, then finish it. Someone who stays loose long
   enough gets away. Afterwards Command tallies how many of your four really were the worst four. */
(function (EP) {
  'use strict';
  const C9 = {}, NEED = 4, RUN_SP = 4.3, RUN_MAX = 28;
  const ST = { wait: 0, follow: 1, run: 2, down: 3, dead: 4 }, STN = ['wait', 'follow', 'run', 'down', 'dead'];
  const X = () => EP.worldExtra;
  const keyOf = (c) => c.day + ':' + c.i;
  const infCache = new Map();
  // how infected: the number of signs they showed when they were judged (a turned one counts extra)
  C9.inf = (seed, day, i, k) => { const key = seed + ':' + day + ':' + i; if (!infCache.has(key)) { let n = 0; try { n = EP.visitors.generate(seed, day, i).total || 0; } catch (e) { n = 0; } infCache.set(key, n); } return infCache.get(key) + (k ? 3 : 0); };

  // ---------------------------------------------------------------- build: one interact per cell seat
  C9.build = function (A) {
    const { interact } = A;
    X().SEATS.forEach((st, seat) => {
      interact.push({ id: 'qcull' + seat, x: st[0], y: 0.9, z: st[1], r: 1.7, dot: 0.45, cond: () => seatCond(seat), label: () => seatLabel(seat), use: () => { EP.player.reach('grab'); C9.act('cull', 'take', seat); } });
    });
  };
  function seatCond(seat) {
    const S = C9.S(); if (!S || !S.cull || !S.cull.on || EP.player.held) return false;
    if ((S.cull.list || []).some((e) => e.peer === 1 && (e.st === 'follow'))) return false;
    return (S.cell || []).some((c) => c.seat === seat);
  }
  function seatLabel(seat) {
    const S = C9.S(), c = (S.cell || []).find((q) => q.seat === seat); if (!c) return '';
    const v = EP.visitors.generate(S.seed, c.day, c.i), n = C9.inf(S.seed, c.day, c.i, c.k), dots = '●'.repeat(Math.min(10, n)) + '○'.repeat(Math.max(0, 10 - n));
    return v.name + ' · infection ' + dots + ' (' + n + ' signs) · E: take them out';
  }

  // ---------------------------------------------------------------- host
  let A = null; C9.bind = (api) => { A = api; };
  const fresh = () => ({ on: 0, need: NEED, done: 0, good: 0, bad: 0, gone: 0, top: [], list: [], nid: 1 });
  C9.ensure = (w) => { if (!w.cull) w.cull = fresh(); return w.cull; };
  C9.onBrief = (w) => { const c = C9.ensure(w); c.list = []; (w.sg || []).forEach((g) => { if (g.task && g.task.cull) g.task = null; }); };
  C9.active = (w) => !!(w.cull && w.cull.on);
  C9.holdDay = (w) => C9.active(w);
  C9.buzzBlocked = (w) => (C9.active(w) ? 'cull' : '');
  C9.tick = (w, dt, CAP) => {
    const c = C9.ensure(w);
    // the block is full: Command wants the four worst put down
    if (!c.on && w.ph === 'day' && w.cell.length >= CAP) {
      const infs = w.cell.map((q) => C9.inf(w.seed, q.day, q.i, q.k)).sort((a, b) => b - a), thr = infs[Math.min(NEED, infs.length) - 1];
      Object.assign(c, fresh(), { on: 1, nid: c.nid || 1, top: w.cell.filter((q) => C9.inf(w.seed, q.day, q.i, q.k) >= thr).map(keyOf) });
      A.fx('cullorder', -19.5, 30);
    }
    if (!c.list.length && !c.on) return;
    const players = A.players(), alive = players.filter((p) => p.alive);
    for (const e of c.list) {
      e.t = (e.t || 0) + dt;
      if (e.st === 'follow' || e.st === 'wait') {
        const p = alive.find((q) => q.peer === e.peer);
        if (!p) { e.st = 'wait'; e.mv = 0; }
        else {
          e.st = 'follow'; const d = EP.dist2(e.x, e.z, p.x, p.z);
          if (d > 1.5) { const sp = Math.min(d - 1.4, (d > 4 ? 3.6 : 2.6) * dt); e.x += (p.x - e.x) / d * sp; e.z += (p.z - e.z) / d * sp; e.ry = Math.atan2(p.x - e.x, p.z - e.z); e.mv = 1; } else { e.mv = 0; e.ry = Math.atan2(p.x - e.x, p.z - e.z); }
        }
        e.pt = (e.pt == null ? 6 : e.pt) - dt; if (e.pt <= 0) { e.pt = 7 + Math.random() * 5; A.fx('rx:plead:' + e.day + ':' + e.i, e.x, e.z); }
        // the d8 said run: a few seconds in, they bolt
        if (e.esc > 0 && e.t > e.esc) { e.st = 'run'; e.rt = 0; A.fx('rx:escape:' + e.day + ':' + e.i, e.x, e.z); A.fx('cullrun', e.x, e.z); }
      } else if (e.st === 'run') {
        e.rt += dt;
        let p = null, pd = 1e9; alive.forEach((q) => { const d = EP.dist2(q.x, q.z, e.x, e.z); if (d < pd) { pd = d; p = q; } });
        let dx = p ? e.x - p.x : 0, dz = p ? e.z - p.z : 1; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
        // away from whoever is closest, veering when they hit a wall
        e.veer = (e.veer || 0) + dt; const wob = Math.sin(e.veer * 1.3) * 0.5; const ca = Math.cos(wob), sa = Math.sin(wob); const rx = dx * ca - dz * sa, rz = dx * sa + dz * ca;
        let nx = e.x + rx * RUN_SP * dt, nz = e.z + rz * RUN_SP * dt; [nx, nz] = EP.world.collide(nx, nz, 0.3, (q) => q.kind !== 'door', 0);
        if (Math.hypot(nx - e.x, nz - e.z) < RUN_SP * dt * 0.3) e.veer += 1.2; e.x = nx; e.z = nz; e.ry = Math.atan2(rx, rz); e.mv = 1;
        if (e.rt > RUN_MAX) { e.st = 'gone'; c.done++; c.gone++; w.money = Math.max(0, w.money - 30); A.fx('cullgone', e.x, e.z); }
      } else if (e.st === 'down') { e.mv = 0; }
      else if (e.st === 'dead') { e.mv = 0; if (e.t > 8) e.st = 'gone'; }
    }
    c.list = c.list.filter((e) => e.st !== 'gone');
    // the quarantine guard who came with them keeps behind the player and covers them; he does not kill the condemned
    (w.sg || []).forEach((g) => {
      if (!g.task || !g.task.cull) return;
      const e = c.list.find((q) => q.id === g.task.cull && q.st !== 'dead'), p = alive.find((q) => q.peer === g.task.peer);
      if (!e || !p) { g.task = null; return; }
      const gx = g.x - p.x, gz = g.z - p.z, gl = Math.hypot(gx, gz) || 1, tx = p.x + gx / gl * 2.2, tz = p.z + gz / gl * 2.2, d = EP.dist2(g.x, g.z, tx, tz);
      if (d > 0.6) { let nx = g.x + (tx - g.x) / d * Math.min(d, 3.4 * dt), nz = g.z + (tz - g.z) / d * Math.min(d, 3.4 * dt); [nx, nz] = EP.world.collide(nx, nz, 0.3, (q) => q.kind !== 'door', 0); g.x = nx; g.z = nz; g.ry = Math.atan2(tx - g.x, tz - g.z); g.moving = 1; } else g.moving = 0;
      g.cd = Math.max(0, (g.cd || 0) - dt);
      let best = null, bd = 20;
      for (const m of w.monsters) { if (m.st === 2 || m.gone) continue; const dm = EP.dist2(g.x, g.z, m.x, m.z); if (dm < bd && EP.world.rayWalls(g.x, g.z, (m.x - g.x) / dm, (m.z - g.z) / dm, dm) >= dm - 0.5) { bd = dm; best = m; } }
      g.aim = best ? 1 : 0;
      if (best) { g.ry = Math.atan2(best.x - g.x, best.z - g.z); if (g.cd <= 0) { g.cd = 1.25; A.fx('gshot:' + Math.round(best.x * 10) + ':' + Math.round(best.z * 10), g.x, g.z); if (Math.random() < 0.8) { best.hp -= 12; if (best.hp <= 0 && best.st !== 2) { best.st = 2; best.dead = 0; w.money += Math.ceil(EP.monsters.TYPES[best.t].bounty / 2); w.st[2]++; A.fx('kill:' + best.t, best.x, best.z); } } } }
    });
    // four gone: Command adds it up
    if (c.on && c.done >= c.need && !c.list.some((e) => e.st !== 'dead')) {
      c.on = 0; w.money += c.good * 15 - c.bad * 20; if (w.money < 0) w.money = 0;
      A.fx('culldone:' + c.good + ':' + c.bad + ':' + c.gone, 0, 0);
    }
  };
  C9.action = (w, peer, a) => {
    const c = C9.ensure(w), sub = a[2];
    if (sub === 'take') {
      if (!c.on || c.done + c.list.filter((e) => e.st !== 'dead').length >= c.need) { A.grant(w, peer, 'cull_enough'); return; }
      if (c.list.some((e) => e.peer === peer && e.st === 'follow')) { A.grant(w, peer, 'cull_one'); return; }
      const seat = a[3] | 0, q = w.cell.find((r) => r.seat === seat); if (!q) return;
      const st = X().SEATS[seat % X().SEATS.length]; w.cell = w.cell.filter((r) => r !== q);
      const roll = 1 + Math.floor(Math.random() * 8), e = { id: c.nid++, i: q.i, day: q.day, k: q.k, key: keyOf(q), x: st[0], z: st[1], ry: st[2], st: 'follow', peer, t: 0, mv: 0, esc: roll === 1 || roll === 8 ? 4 + Math.random() * 6 : -1 };
      c.list.push(e);
      A.fx('rx:cull:' + q.day + ':' + q.i, e.x, e.z); A.fx('d8e:' + roll, e.x, e.z);
      // a quarantine guard falls in as cover
      const g = (w.sg || []).filter((s) => !s.task && s.hp > 0).sort((p1, p2) => (p1.station ? 1 : 0) - (p2.station ? 1 : 0) || EP.dist2(p1.x, p1.z, e.x, e.z) - EP.dist2(p2.x, p2.z, e.x, e.z))[0];
      if (g) { g.task = { cull: e.id, peer }; A.fx('cullguard', g.x, g.z); }
      return;
    }
    if (sub === 'hit') {
      const e = c.list.find((q) => q.id === (a[3] | 0)); if (!e) return; const baton = !!a[5];
      if (e.st === 'run') { if (baton) { e.st = 'down'; e.t = 0; A.fx('rx:ko:' + e.day + ':' + e.i, e.x, e.z); A.fx('cullko', e.x, e.z); } return; }
      if (e.st === 'follow' || e.st === 'wait' || e.st === 'down') {
        e.st = 'dead'; e.t = 0; c.done++; if (c.top.indexOf(e.key) >= 0) c.good++; else c.bad++;
        A.fx('culldead', e.x, e.z);
      }
    }
  };
  C9.grantMsg = (k) => ({ cull_enough: 'That is enough: four is the order.', cull_one: 'You are already walking someone out. Finish that first.' })[k] || null;
  C9.pack = (w) => { const c = C9.ensure(w); if (!c.on && !c.list.length) return 0; return [c.on, c.need, c.done, c.list.map((e) => [e.id, e.i, e.day, Math.round(e.x * 10), Math.round(e.z * 10), Math.round(e.ry * 100), ST[e.st] || 0, e.mv ? 1 : 0, e.peer])]; };
  C9.unpack = (k) => { const me = C9.me(); if (!Array.isArray(k)) return { on: 0, list: [] }; return { on: k[0], need: k[1], done: k[2], list: (k[3] || []).map((q) => ({ id: q[0], i: q[1], day: q[2], x: q[3] / 10, z: q[4] / 10, ry: q[5] / 100, st: STN[q[6]] || 'wait', mv: q[7], peer: q[8] === me ? 1 : 0 })) }; };

  // ---------------------------------------------------------------- client
  let CL = null; C9.bindClient = (c) => { CL = c; }; C9.S = () => (CL ? CL.S() : null); C9.act = (...a) => { if (CL) CL.act(...a); };
  C9.me = () => (CL ? CL.peer() : '');
  const views = new Map();
  C9.modelOf = (day, i) => { for (const [, v] of views) if (v.day === day && v.i === i) return v.m; return null; };
  C9.update = (S, dt) => {
    if (!S) return; const list = (S.cull && S.cull.list) || [], seen = new Set(), scene = EP.world.scene;
    for (const e of list) {
      seen.add(e.id); let v = views.get(e.id);
      if (!v) { const m = EP.visitors.build(EP.visitors.generate(S.seed, e.day, e.i)); scene.add(m); m.position.set(e.x, 0, e.z); v = { m, day: e.day, i: e.i }; views.set(e.id, v); }
      v.e = e; const m = v.m;
      m.position.x = EP.damp(m.position.x, e.x, 9, dt); m.position.z = EP.damp(m.position.z, e.z, 9, dt); m.position.y = 0;
      m.rotation.y = EP.angLerp(m.rotation.y, e.ry, Math.min(1, dt * 8));
      const down = e.st === 'down' || e.st === 'dead';
      if (!down && m.userData.fall) m.userData.fall = 0;
      EP.visitors.animate(m, e.st === 'run' ? dt * 1.6 : dt, down ? 'dead' : e.mv ? 'walk' : 'idle');
    }
    for (const [id, v] of views) if (!seen.has(id)) { scene.remove(v.m); views.delete(id); }
  };
  // shots: a ray against each standing or fallen condemned person (a runner is too quick to shoot down)
  C9.rayHit = (o, d) => {
    let best = null;
    for (const [, v] of views) {
      const e = v.e; if (!e || e.st === 'run' || e.st === 'dead') continue;
      const px = v.m.position.x - o.x, pz = v.m.position.z - o.z, hl = Math.hypot(d.x, d.z) || 1e-6, t = (px * d.x + pz * d.z) / (hl * hl); if (t <= 0) continue;
      const cx = o.x + d.x * t - v.m.position.x, cz = o.z + d.z * t - v.m.position.z, y = o.y + d.y * t, dist = t * Math.hypot(d.x, d.y, d.z);
      const top = e.st === 'down' ? 0.5 : 1.8, rad = e.st === 'down' ? 0.6 : 0.36;
      if (Math.hypot(cx, cz) < rad && y > 0 && y < top && (!best || dist < best.dist)) best = { id: e.id, dist };
    }
    return best;
  };
  C9.meleeHit = (px, pz, dx, dz, reach) => {
    let best = null;
    for (const [, v] of views) {
      const e = v.e; if (!e || e.st === 'dead') continue;
      const ex = v.m.position.x - px, ez = v.m.position.z - pz, along = ex * dx + ez * dz, perp = Math.abs(ex * dz - ez * dx);
      if (along > 0 && along < reach + 0.35 && perp < 0.7 && (!best || along < best.d)) best = { id: e.id, d: along, x: v.m.position.x, z: v.m.position.z };
    }
    return best;
  };
  C9.fx = (type, x, z) => {
    const Au = EP.audio;
    if (type === 'cullorder') { Au.radioBell && Au.radioBell(); EP.fx.radio('Sector Command: Post 9, your quarantine block is full. The order is four. Walk the cells, find the four most infected, and put them down yourselves. A block guard will cover you. Command will check your choices.'); EP.fx.toast('The block is full: choose the 4 most infected (look at someone in a cell to see their signs), E to take them out, then kill them.', 'warn', 8000); return true; }
    if (type.indexOf('d8e:') === 0) { const r = +type.slice(4); EP.fx.toast('Escape roll · d8 rolled ' + r + (r === 1 || r === 8 ? ': they are going to run.' : ': they come quietly.'), r === 1 || r === 8 ? 'bad' : '', 3000); return true; }
    if (type === 'cullguard') { EP.fx.toast('A quarantine guard falls in behind you.', '', 2200); return true; }
    if (type === 'cullrun') { EP.fx.toast('They are running! Bullets will not stop a runner: catch them and knock them down with the steel baton.', 'bad', 5000); return true; }
    if (type === 'cullko') { Au.thud(x, z, 0.8); EP.fx.toast('Down. Finish it.', 'warn', 2500); return true; }
    if (type === 'culldead') { Au.scream(x, z, 0.5); setTimeout(() => Au.thud(x, z, 0.6), 250); return true; }
    if (type === 'cullgone') { EP.fx.toast('One of them got away into the forest. -30 coins.', 'bad', 4000); return true; }
    if (type.indexOf('culldone:') === 0) {
      const [g, b, gone] = type.slice(9).split(':').map(Number);
      EP.fx.radio('Sector Command: Four removed. ' + (g === 4 ? 'All four were the worst in the block. Good judgement, Post 9.' : g + ' of them were among the worst. ' + (b ? b + ' were not.' : '')) + (gone ? ' And one got away from you.' : ''));
      EP.fx.toast('Cull done: ' + g + ' right (+' + g * 15 + '), ' + b + ' wrong (-' + b * 20 + ')' + (gone ? ', ' + gone + ' escaped' : '') + '.', g >= 3 ? 'good' : 'warn', 5000); return true;
    }
    return false;
  };
  C9.tasks = (S, add) => {
    if (!S || !S.cull || !S.cull.on) return;
    add(false, 'The block is full: put down the 4 most infected (' + (S.cull.done || 0) + '/4)');
  };
  EP.cull = C9;
})(window.EP);
