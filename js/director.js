/* The director: everything that happens around the paperwork.
   Host side (runs on the host only, state packed for co-op):
   - escorts: quarantined citizens wait in the lane outside the window; guards come out through the
     yard gate and the hallway, then walk them up the hallway into the quarantine zone and to a cell.
     With no free guards a player walks them.
   - five cells of five seats, transfers after a day, infected ones turning at night.
   - the block's own power: generator lever and fuel pump, two breakers and the radio; the zone and
     lane gates open by themselves for anyone walking up to them while the block has power.
   - the lieutenant's scenes: day 2 UV lamp, the blood trail, five mutants, the dropped pistol, the
     village, his question and the lore; the big one at the window; day 3 changing the conditions.
   - raids every second day, the grid substation quest from day 5, mail on even days.
   Client side: the lieutenant, escorted and seated citizens, parcels, the answer choices, speech,
   UV light on blood and veins, and the task bar. */
(function (EP) {
  'use strict';
  const $ = EP.$;
  const X = () => EP.worldExtra;
  const CAP = 25, QFUEL_RATE = 1 / 6; // block generator: 1% every 6 seconds
  const LT_VOICE = { pitch: 0.72, rate: 0.95, v: 21 };
  const D = { CAP };

  // ======================= HOST =======================
  function freshQ() { return { lv: 0, fuel: 100, br: [0, 0], bo: 0, ra: 0 }; }
  function blockOn(w) { const q = w && w.qb; return !!q && !!q.lv && q.fuel > 0 && q.br[0] >= 3 && q.br[1] >= 3 && !!q.ra; }
  function init(w) { Object.assign(w, { qb: freshQ(), cell: [], esc: [], mail: [], uv: 0, pistolTaken: 0, sc: '', scT: 0, lt: null, ans: -1, grid: { q: 0, gate: 0, v: [0, 0, 0], done: 0, spawned: 0 }, flags: {}, rules: 1, mailT: 0, escOpen: {} }); }
  function ensure(w) { if (EP.lab) EP.lab.ensure(w); if (EP.veh) EP.veh.ensure(w); if (EP.ps) EP.ps.ensure(w); if (EP.rb) EP.rb.ensure(w); if (EP.town) EP.town.ensure(w); if (EP.cull) EP.cull.ensure(w); if (EP.d10) EP.d10.ensure(w); if (!w.cell) init(w); if (!w.qb) w.qb = freshQ(); if (!w.rc) w.rc = { q: 0, sw: [0, 0, 0, 0, 0], done: 0, sp: 0 }; }
  let A = null; // the game's host helpers
  function bind(api) { A = api; if (EP.ps) EP.ps.bind(api); if (EP.rb) EP.rb.bind(api); if (EP.town) EP.town.bind(api); if (EP.cull) EP.cull.bind(api); if (EP.d10) EP.d10.bind(api); }
  const near = (w, x, z, r) => A.players().some((p) => p.alive && !p.ug && EP.dist2(p.x, p.z, x, z) < r);
  function ltSpawn(w, x, z) { w.lt = { x, z, ry: 0, mv: 0, path: [] }; }
  function ltGo(w, pts) { if (w.lt) w.lt.path = pts.map((p) => p.slice()); }
  function ltArrived(w) { return w.lt && !w.lt.path.length; }
  function moveAlong(o, dt, sp, nav) {
    const t = o.path[0]; if (!t) { o.mv = 0; return true; }
    const dx = t[0] - o.x, dz = t[1] - o.z, d = Math.hypot(dx, dz);
    if (d < 0.2) { o.path.shift(); o.nav = null; return !o.path.length; }
    if (nav && EP.world.navStep) { o.mv = 1; if (EP.world.navStep(o, t[0], t[1], sp, dt) < 0.2) { o.path.shift(); o.nav = null; return !o.path.length; } return false; } // guards walk round walls (Julian)
    const st = Math.min(d, sp * dt); o.x += dx / d * st; o.z += dz / d * st; o.ry = EP.angLerp(o.ry || 0, Math.atan2(dx, dz), Math.min(1, dt * 8)); o.mv = 1;
    return false;
  }
  function windowSeg() { return EP.world.segments.find((s) => s.kind === 'window'); }

  // ---- daily checks: three chores during every shift (different every day), each one left undone costs 10 coins
  const DUTY = [
    { k: 'posts', name: 'Check the four corner posts of the yard fence', hint: 'the four corners of the yard', pts: [[-24.4, 0, -20.4], [24.4, 0, -20.4], [24.4, 0, 20.4], [-24.4, 0, 20.4]] },
    { k: 'gens', name: 'Read the three generator gauges', hint: 'the generator shed', pts: [[6.95, 0, 18.4], [10.35, 0, 18.4], [13.75, 0, 18.4]] },
    { k: 'radio', name: 'Radio the daily report to Sector Command', hint: 'the radio tower, between the two radios', pts: [[-2.9, 0, 19.2]] },
    { k: 'gates', name: 'Check the padlocks on the yard gate and the east gate', hint: 'the yard gate (west) and the east gate', pts: [[-25.0, 0, 16.0], [25.0, 0, 3.2]] },
    { k: 'block', name: 'Sign the daily log at the quarantine block', hint: 'beside the block door', pts: [[-21.4, 0, 27.3]] },
    { k: 'kennel', name: 'Top up the dogs\' water at the kennel', hint: 'the kennel by the block', pts: [[-15.0, 0, 30.3]] },
    { k: 'lab', name: 'Check on the specimen in the research lab', hint: 'upstairs in the lab, across the road', pts: [[-40.8, 3.2, -1.9]] }
  ];
  const DPTS = []; DUTY.forEach((d, di) => d.pts.forEach((p, pi) => DPTS.push({ di, pi, x: p[0], y: p[1], z: p[2] })));
  const DUTY_PAY = 10, DUTY_BONUS = 20;
  function pickDuties(w) {
    if (w.day <= 1) return [0, 1, 2];
    const r = EP.RNG(EP.hash(w.seed, 'duty', w.day)), pool = DUTY.map((d, i) => i), out = [];
    while (out.length < 3) { const i = pool.splice(r.int(0, pool.length - 1), 1)[0]; out.push(i); }
    return out;
  }
  const dutyDone = (w, di) => DPTS.every((p, i) => p.di !== di || ((w.duty.d >> i) & 1));
  function onPhase(w, ph) {
    ensure(w);
    if (ph === 'day') w.duty = { k: pickDuties(w), d: 0, all: 0 };
    if (ph === 'dawn') {
      if (w.duty) {
        const miss = w.duty.k.filter((di) => !dutyDone(w, di)).length;
        if (miss) { w.money = Math.max(0, w.money - miss * DUTY_PAY); A.fx('dutymiss:' + miss, 0, 0); }
        w.duty = null;
      }
      // at closing time the guards lock anyone still outside into the cell
      w.esc.forEach((e) => { if (!e.kill && w.cell.length < CAP) w.cell.push({ i: e.i, day: e.day, k: e.k, seat: e.seat >= 0 ? e.seat : freeSeat(w) }); });
      w.esc = []; w.guards.forEach((g) => { if (g.task) { g.task = null; g.path = []; g.moving = 0; } });
    }
    if (ph === 'brief') {
      // citizens who were held for more than a day are transferred out; the cell keeps the rest
      w.cell = w.cell.filter((c) => c.day >= w.day - 1 && !c.gone);
      w.esc = []; w.duty = null; w.flags = {}; w.sc = ''; w.lt = null; w.mail = []; w.ans = -1; w.escOpen = {};
      // the block's breakers and radio are reset every morning; its generator keeps its fuel
      w.qb.br = [0, 0]; w.qb.bo = 0; w.qb.ra = 0; w.turnQ = [];
      if (EP.lab) EP.lab.onBrief(w);
      if (EP.veh) EP.veh.onBrief(w);
      if (EP.ps) EP.ps.onBrief(w);
      if (EP.rb) EP.rb.onBrief(w);
      if (EP.town) EP.town.onBrief(w);
      if (EP.cull) EP.cull.onBrief(w);
      if (EP.d10) EP.d10.onBrief(w);
      w.rules = EP.days.rulesFor(w.day) === 2 && w.day > 3 ? 2 : 1;
    } else if (ph === 'day') {
      if (EP.days.mailDay(w.day)) { w.mail = EP.story.mailFor(w.seed, w.day).map((p) => ({ id: p.id, st: 'g' })); w.mailT = 9; A.fx('mail', 26, 8); }
      if (EP.days.get(w.day).radioComplex && !w.rc.done) { w.rc.q = 1; A.fx('rccall', 0, 0); }
      if (w.day === 3) {
        w.sc = 'rules'; w.scT = 0; ltSpawn(w, -21.2, -13.8); ltGo(w, [[-15.5, -6], [-16.8, 3.15]]); /* out of his hut */
      }
    }
  }
  function freeSeat(w) { for (let s = 0; s < CAP; s++) if (!w.cell.some((c) => c.seat === s) && !w.esc.some((e) => e.seat === s)) return s; return -1; }
  // infected people held in the cell turn after dark and break out
  function nightBreakouts(w) { const bad = w.cell.filter((c) => c.k); w.cell = w.cell.filter((c) => !c.k); return bad.length; }

  // a citizen was judged; returns a grant reason if the handover must be refused
  function beforeDecide(w, verdict) {
    ensure(w);
    if (verdict === 'Q' && w.cell.length + w.esc.length >= CAP) return 'cellfull';
    if (verdict === 'Q' && !blockOn(w)) return 'blockoff';
    return '';
  }
  function onDecide(w, idx, verdict, v) {
    A.fx('rx:' + (verdict === 'K' ? 'kill' : verdict === 'Q' ? 'quar' : 'pass') + ':' + w.day + ':' + idx, -27.1, 0);
    if (verdict === 'K') {
      w.esc.push({ i: idx, day: w.day, k: v.mutant ? 1 : 0, x: w.vx, z: w.vz + 1.6, ry: 0, mv: 0, st: 'player', seat: -1, kill: 1, y: 0, path: [], g: [] });
      A.fx('esckill', -27, 0); return;
    }
    if (verdict !== 'Q') return;
    const seat = freeSeat(w);
    const e = { i: idx, day: w.day, k: v.mutant ? 1 : 0, x: w.vx, z: w.vz + 1.6, ry: 0, mv: 0, st: 'wait', seat, path: [], g: [] };
    // up to two free guards come for them; with none the guards on duty have to do it
    const free = w.guards.filter((g) => !g.task && g.hp > 0).sort((a, b) => EP.dist2(a.x, a.z, -24, 16) - EP.dist2(b.x, b.z, -24, 16)).slice(0, 1); // one guard walks each quarantined citizen
    if (free.length) free.forEach((g, n) => { g.task = { esc: idx, ph: 'go', n, seat }; g.path = X().TO_GATE.map((p) => [p[0] + n * 0.55, p[1] + n * 0.4]); e.g.push(g.id); });
    else e.st = 'player';
    w.esc.push(e);
    A.fx(free.length ? 'escguards' : 'escplayer', -27, 0);
  }

  function tick(w, dt) {
    ensure(w);
    const f = w.flags;
    w.scT += dt;
    if (EP.lab) EP.lab.tick(w, dt, A);
    if (EP.veh) EP.veh.tick(w, dt, A, A.players());
    if (EP.ps) EP.ps.tick(w, dt, { ltSpawn, ltGo, ltArrived, setDoor: A.setDoor });
    if (EP.rb) EP.rb.tick(w, dt, { ltSpawn, ltGo, ltArrived, setDoor: A.setDoor });
    if (EP.town) EP.town.tick(w, dt, { ltSpawn, ltGo, ltArrived, setDoor: A.setDoor });
    if (EP.cull) EP.cull.tick(w, dt, CAP);
    if (EP.d10) EP.d10.tick(w, dt);
    // ---- day 9: after the fifth citizen, eight small ones and a large one come through the fence into the base
    { const def9 = EP.days.get(w.day);
      if (def9.breach9 && w.ph === 'day' && !f.b9 && w.vi >= 5 && w.vs === 'none' && !w.sc) {
        f.b9 = 1; w.sc = 'b9'; w.scT = 0; const big = EP.monsters.spawn(w, 'hulk', 12, 56); const ids = [big.id];
        for (let k = 0; k < 8; k++) { const a = k * 0.785; const m = EP.monsters.spawn(w, 'brood', 12 + Math.cos(a) * 2.6, 56 + Math.sin(a) * 2.6, { lead: big.id, slot: k }); ids.push(m.id); }
        f.b9ids = ids; A.fx('breach:9', 12, 40);
      }
      if (w.sc === 'b9' && w.scT > 3 && !w.monsters.some((m) => (f.b9ids || []).indexOf(m.id) >= 0 && m.st !== 2 && !m.gone)) { w.sc = ''; A.fx('b9clear', 0, 0); } }
    // ---- day 11: after the fourth citizen fifteen small ones and two large ones attack the base from three sides;
    //      once they are dead every body is bagged and dumped before the window opens again
    { const d11 = EP.days.get(w.day);
      if (d11.wave11 && w.ph === 'day' && !f.w11 && w.vi >= 4 && w.vs === 'none' && !w.esc.length && !w.sc) {
        f.w11 = 1; w.sc = 'w11'; w.scT = 0; const ids = [], sides = [[46, 4], [4, -34], [20, 44]];
        for (let k = 0; k < 15; k++) { const sd = sides[k % 3], a = k * 0.9; const m = EP.monsters.spawn(w, k % 3 === 1 ? 'brood' : 'mutant', sd[0] + Math.cos(a) * 3, sd[1] + Math.sin(a) * 3, { rc: 0 }); ids.push(m.id); }
        [[46, -6], [12, 46]].forEach((q) => { const m = EP.monsters.spawn(w, 'hulk', q[0], q[1], { rc: 0 }); ids.push(m.id); });
        f.w11ids = ids; A.fx('wave11', 30, 0);
      }
      if (w.sc === 'w11') { const left = w.monsters.filter((m) => (f.w11ids || []).indexOf(m.id) >= 0 && m.st !== 2 && !m.gone).length; f.w11n = left; if (!left && w.scT > 3) { w.sc = 'w11c'; w.scT = 0; A.fx('wave11dead', 0, 0); } }
      else if (w.sc === 'w11c') { const W2 = EP.world, n = (w.bodies || []).filter((b) => b.k === 0 && !b.pu && Math.hypot(b.x, b.z) < 75).length; void W2; f.w11n = n; if (!n || w.scT > 900) { w.sc = ''; A.fx('wave11clean', 0, 0); } } }
    // ---- the block's generator burns its fuel
    const q = w.qb;
    if (q.lv) {
      const before = q.fuel; q.fuel = Math.max(0, q.fuel - QFUEL_RATE * dt);
      if (before > 20 && q.fuel <= 20) A.fx('qlowfuel', X().QGEN[0], X().QGEN[1]);
      if (q.fuel <= 0) { q.lv = 0; A.fx('qnofuel', X().QGEN[0], X().QGEN[1]); }
    }
    // ---- lieutenant walking
    if (w.lt) moveAlong(w.lt, dt, 2.2);
    // ---- mail gate stays open a few seconds after the drop
    if (w.mailT > 0) { w.mailT -= dt; A.setDoor(w, 'mailgate', w.mailT > 0); }
    // ---- escorts
    const guardById = (id) => w.guards.find((g) => g.id === id);
    for (const g of w.guards) {
      if (!g.task) continue;
      const e = w.esc.find((q) => q.i === g.task.esc);
      /* walk home the way they came: back out of the block, up the lane to the passage, through it and across the yard (no detour down to the gate) */
      const back = () => {
        const n = g.task.n || 0, seat = g.task.seat;
        /* retrace their own steps: the breadcrumbs they dropped on the way out, loops cut */
        if (g.trail && g.trail.length > 2) { const r = EP.monsters.retrace(g.trail.concat([[g.x, g.z]])); g.trail = null; if (r.length > 1) return r; }
        let p;
        if (g.task.ph === 'go') {
          const gate = X().TO_GATE; let bi = 0, bd = 1e9;
          gate.forEach((q, k) => { const d = EP.dist2(g.x, g.z, q[0], q[1]); if (d < bd) { bd = d; bi = k; } });
          p = gate.slice(0, bi + 1).reverse();
        } else p = X().TO_CELL(seat >= 0 ? seat : 0).slice().reverse().filter((q) => !(q[0] < -26.5 && q[1] < 14)).concat([[-27, 16], [-24.8, 16], [-23, 16], [-22, 8], [-16, 6]]);
        return p.map((q) => [q[0] + n * 0.5, q[1] + n * 0.4]);
      };
      if (!e && g.task.ph !== 'back') { g.path = back(); g.task = { ph: 'back', n: g.task.n }; }
      const done = moveAlong(g, dt, g.task.ph === 'go' ? 3.2 : 1.6, true); g.moving = g.mv; // double the patrol pace to fetch them, then the normal pace (Julian)
      if (g.task.ph === 'go' && done && e) {
        if (g.task.n === 0 && (e.st === 'wait' || e.st === 'player')) { e.st = 'walk'; e.lead = g.id; }
        if (e.st === 'walk') { g.task.ph = 'lead'; g.path = X().TO_CELL(e.seat).map((p, k, arr) => (g.task.n && k < arr.length - 1 ? [p[0] + (p[0] < -26 ? 0.55 : 0.6), p[1] - 0.6] : p.slice())); }
      } else if (g.task.ph === 'lead' && done) {
        if (e && g.task.n === 0 && e.st === 'walk') { e.st = 'enter'; e.path = X().ENTER(e.seat); }
        g.task.ph = 'wait'; g.task.t = 2.5;
      } else if (g.task.ph === 'wait') {
        g.task.t -= dt; g.moving = 0;
        if (g.task.t <= 0 && (!e || e.st !== 'enter')) { g.path = back(); g.task = { ph: 'back', n: g.task.n }; }
      } else if (g.task.ph === 'back' && done) { g.task = null; g.moving = 0; g.trail = null; }
    }
    for (const e of w.esc) {
      if (e.st === 'walk') {
        const g = guardById(e.lead); if (!g) { e.st = 'player'; continue; }
        /* the guard has them by the arm (Julian): they walk at his left shoulder, a little ahead, facing the same way */
        const ry = g.ry || 0, bx = g.x + Math.cos(ry) * 0.5 + Math.sin(ry) * 0.3, bz = g.z - Math.sin(ry) * 0.5 + Math.cos(ry) * 0.3, d = EP.dist2(e.x, e.z, bx, bz);
        if (d > 0.04) { const sp = Math.min(d, (d > 3 ? 3.6 : 2.8) * dt); e.x += (bx - e.x) / d * sp; e.z += (bz - e.z) / d * sp; e.mv = 1; } else e.mv = g.mv ? 1 : 0;
        e.ry = d > 1.5 ? Math.atan2(bx - e.x, bz - e.z) : EP.angLerp(e.ry || 0, ry, Math.min(1, dt * 8));
      } else if (e.st === 'follow') {
        const p = A.players().find((q) => q.peer === e.peer && q.alive);
        if (!p) { e.st = 'player'; e.mv = 0; continue; }
        const d = EP.dist2(e.x, e.z, p.x, p.z);
        if (d > 1.4) { const sp = Math.min(d - 1.3, (d > 4 ? 3.8 : 2.8) * dt); e.x += (p.x - e.x) / d * sp; e.z += (p.z - e.z) / d * sp; e.ry = Math.atan2(p.x - e.x, p.z - e.z); e.mv = 1; } else e.mv = 0;
        if (e.kill) {
          e.pt = (e.pt == null ? 5 : e.pt) - dt; if (e.pt <= 0) { e.pt = 8 + Math.random() * 6; A.fx('rx:plead:' + e.day + ':' + e.i, e.x, e.z); }
          e.y = EP.world.heightAt(e.x, e.z, e.y || 0);
          const CD = EP.lab.CELLDOOR;
          if (e.y > 1.5 && (EP.dist2(e.x, e.z, CD[0], CD[1]) < 2.4 || EP.dist2(p.x, p.z, CD[0], CD[1]) < 1.7)) { e.st = 'enter'; e.path = [[CD[0], CD[1] + 0.4], [CD[0], CD[1] - 0.5], [-44.6, -4.0]]; A.fx('labin', CD[0], CD[1]); }
          continue;
        }
        const cd = X().cellOf(e.seat).door;
        if (EP.dist2(e.x, e.z, cd[0], cd[1]) < 2.2) { e.st = 'enter'; e.path = X().ENTER(e.seat); }
      } else if (e.st === 'enter') {
        if (e.kill) { if (moveAlong(e, dt, 1.4)) { e.st = 'doom'; e.t = 0; e.mv = 0; A.fx('labkill', e.x, e.z); } continue; }
        if (moveAlong(e, dt, 1.6)) {
          w.cell.push({ i: e.i, day: e.day, k: e.k, seat: e.seat }); e.gone = 1; const cl = X().cellOf(e.seat); A.fx('incell:' + cl.c, cl.front, cl.cz); A.fx('rx:cellin:' + e.day + ':' + e.i, e.x, e.z);
          // quarantined citizens stay quarantined: nobody turns in the cells
        }
      } else if (e.st === 'doom') { e.t = (e.t || 0) + dt; e.mv = 0; if (e.t > 3.2) { e.gone = 1; if (e.task6) { w.lab6 = 3; w.lab6body = 10000 + e.day * 100 + e.i; } } }
      else e.mv = 0;
    }
    w.esc = w.esc.filter((e) => !e.gone);
    // doors along the escort route open for whoever is walking it, and shut behind them
    const actors = w.guards.filter((g) => g.task).map((g) => [g.x, g.z]).concat(w.esc.filter((e) => e.st !== 'wait' && e.st !== 'player').map((e) => [e.x, e.z]));
    // with block power the lane and zone gates open by themselves for anyone who walks up to them
    const on = blockOn(w), walkers = on ? A.players().filter((p) => p.alive && !p.ug && (p.y == null || p.y < 1.5)).map((p) => [p.x, p.z]).concat(w.pets.map((d) => [d.x, d.z])) : [];
    const autoIds = X().AUTO_GATES.map((q) => q[0]);
    X().ROUTE_DOORS.forEach(([id, x, z]) => {
      const want = actors.some((a) => EP.dist2(a[0], a[1], x, z) < 3.4) || (autoIds.includes(id) && walkers.some((a) => EP.dist2(a[0], a[1], x, z) < 2.6));
      if (want && !A.doorOpen(w, id)) { A.setDoor(w, id, true); w.escOpen[id] = 1; }
      else if (!want && w.escOpen[id]) { A.setDoor(w, id, false); delete w.escOpen[id]; }
    });
    if (w.ph !== 'day') return;

    // ---- days with an X in their order: that citizen changes at the glass instead of walking up
    const dd = EP.days.get(w.day);
    if (dd.order && dd.order[w.vi] === 'X' && w.vs === 'none' && !w.sc && !f.winX) {
      f.winX = 1; const seg = windowSeg(); w.vi++; f.win = 1;
      const m = EP.monsters.spawn(w, 'tank', -27.5, 0.2, { win: 1, seg: seg ? seg.i : -1 }); m.wcd = 1.6; m.ry = Math.PI / 2; f.winId = m.id; w.sc = 'winatk'; w.scT = 0; A.fx('winatk', -27, 0);
    }
    if (dd.order && w.sc === 'winatk' && w.day !== 2 && !w.monsters.some((m) => m.id === f.winId && m.st !== 2 && !m.gone && !m.flee)) { w.sc = ''; A.fx('winover', -27, 0); }
    // ---- day 6: every two hours on the clock a single changed comes at the wire, breaks in and hunts inside
    if (dd.hourly) {
      const hr = Math.floor((w.clock - 480) / 120);
      if (hr >= 1 && hr > (f.hrDone || 0)) {
        f.hrDone = hr; const side = [[0, -40], [42, 0], [0, 40], [42, -14]][hr % 4];
        const m = EP.monsters.spawn(w, 'mutant', side[0], side[1]); if (m) m.hourly = 1; A.fx('hourly', side[0], side[1]);
      }
    }
    // ---- day 6: Command wants one of the quarantined for study: walk them to the lab cell, then dissect the body
    if (dd.labOrder) {
      if (!w.lab6 && w.vi >= 4 && w.vs === 'none') { w.lab6 = 1; A.fx('lab6order', -19.5, 28); }
      if (w.lab6 === 3 && EP.lab && w.lab.st === 0 && w.lab6body && !w.lab.cr.__pending) { w.lab.st = 1; w.lab.t = 0; w.lab.ct = w.lab6body; w.lab6body = 0; A.fx('lab6table', -42.4, 1.2); }
    }
    // ---- day 2: the UV lamp, the trail and the village
    if (w.day === 2) {
      if (!f.uv0 && w.vi >= 3 && w.vs === 'none') { f.uv0 = 1; w.sc = 'uvcall'; w.scT = 0; ltSpawn(w, -21.2, -13.8); ltGo(w, [[-15.5, -6], [-16.8, 3.15]]); /* out of his hut */ }
      if (w.sc === 'uvcall' && ltArrived(w)) {
        if (!f.uvSaid) { f.uvSaid = 1; A.fx('lt:uvCall', w.lt.x, w.lt.z); }
        if (near(w, w.lt.x, w.lt.z, 5) && w.scT > 3) { w.sc = 'lead'; w.scT = 0; ltGo(w, [[-10, 8], [-10, 20], [-8, 20.4]]); }
      } else if (w.sc === 'lead' && ltArrived(w) && near(w, w.lt.x, w.lt.z, 4.5)) {
        w.sc = 'trail'; w.scT = 0; w.uv = 1; A.setDoor(w, 'sdoor', true); A.fx('lt:uvGive', w.lt.x, w.lt.z);
      } else if (w.sc === 'trail') {
        const C = X().CLEARING, V = X().HAMLET; /* day 2 follows the right fork to the empty hamlet */
        if (!f.pack && near(w, C[0], C[1], 10)) {
          f.pack = 1;
          // an ambush of five; the middle one carries a red cut down its chest: that one goes back to the lab
          for (let k = 0; k < 5; k++) { const a = -1.2 + k * 0.5, r = 9 + (k % 2) * 2; EP.monsters.spawn(w, 'mutant', C[0] + Math.cos(a) * r, C[1] + Math.sin(a) * r, k === 2 ? { rc: 1 } : null); }
          A.fx('pack', C[0], C[1]);
        }
        /* the large village: as the players walk in, two large mutants come out of the houses at the top of the
           street, and the way home is shut until both are dead */
        if (!f.village && near(w, V.x, V.z, 24)) {
          f.village = 1; w.sc = 'ozfight'; w.scT = 0;
          f.ozIds = [[-14, 21], [7, 23]].map((q) => { const m = EP.monsters.spawn(w, 'hulk', V.x + q[0], V.z + q[1], { hp: 500, rc: 0, aggro: 1 }); m.ry = Math.PI; return m.id; });
          A.fx('ozfight', V.x, V.z + 20);
        }
        if (w.sc === 'trail' && w.scT > 900) { w.sc = 'return'; w.scT = 0; }
      } else if (w.sc === 'ozfight') {
        const left = w.monsters.filter((m) => (f.ozIds || []).indexOf(m.id) >= 0 && m.st !== 2 && !m.gone).length; f.ozLeft = left;
        if (!left || w.scT > 900) { const V = X().HAMLET; w.sc = 'return'; w.scT = 0; A.fx('village', V.x, V.z); }
      } else if (w.sc === 'return' && near(w, w.lt.x, w.lt.z, 4)) { w.sc = 'ask'; w.scT = 0; A.fx('lt:ask', w.lt.x, w.lt.z); }
      else if (w.sc === 'lore') {
        if (!f.lore && w.scT > 5) { f.lore = 1; A.fx('lt:lore', w.lt.x, w.lt.z); }
        if (w.scT > 26) { A.setDoor(w, 'sdoor', false); w.sc = 'leave'; ltGo(w, [[-10, 20], [-10, 8], [-15.5, -6], [-21.2, -13.8]]); /* home to his hut */ }
      } else if (w.sc === 'leave' && ltArrived(w)) { w.lt = null; w.sc = ''; f.uvDone = 1; }
      // the big one goes for the window before the last citizen
      if (f.uvDone && !f.win && w.vi >= 6 && w.vs === 'none' && !w.sc) {
        // the seventh citizen walks up like anyone else, then changes at the glass: one or two seconds to drop the shutter
        f.win = 1; const seg = windowSeg(); w.vi = 7;
        const m = EP.monsters.spawn(w, 'tank', -27.5, 0.2, { win: 1, seg: seg ? seg.i : -1 }); m.wcd = 1.6; m.ry = Math.PI / 2; f.winId = m.id; w.sc = 'winatk'; w.scT = 0; A.fx('winatk', -27, 0);
      }
      if (w.sc === 'winatk' && !w.monsters.some((m) => m.id === f.winId && m.st !== 2 && !m.gone && !m.flee)) { w.sc = ''; A.fx('winover', -27, 0); }
      // once the ambush is down: carry the red-cut one back; in the lab the lieutenant shows how it is opened
      if (f.pack && !f.carry && !w.monsters.some((m) => !m.home && m.st !== 2 && m.t === 'mutant') && (w.bodies || []).some((b) => b.k === 0 && b.pu)) { f.carry = 1; A.fx('lt:carry', 0, 0); }
      if (f.carry && EP.lab && w.lab) {
        const st = w.lab.st, k = st === 1 ? 'dis1' : st === 3 && !w.lab.n ? 'dis2' : st === 5 ? 'dis3' : '';
        if (k && !f[k]) { f[k] = 1; A.fx('lt:' + k, -42.4, 1.2); }
        if (f.dis3 && !f.dis4 && st === 0) { f.dis4 = 1; A.fx('lt:dis4', -42.4, 1.2); }
      }
    }
    // ---- day 3: the lieutenant walks into the booth and changes the conditions
    if (w.day === 3 && w.sc && w.sc.indexOf('rules') === 0) {
      if (w.sc === 'rules' && ltArrived(w)) { A.setDoor(w, 'booth', true); w.escOpen.booth = 1; w.sc = 'rules2'; ltGo(w, [[-19.6, 3.15], [-24.7, 3.2]]); }
      else if (w.sc === 'rules2' && ltArrived(w)) { w.sc = 'rules3'; w.scT = 0; w.lt.ry = -Math.PI / 2; }
      else if (w.sc === 'rules3') {
        w.lt.ry = -Math.PI / 2;
        if (w.rules !== 2 && w.scT > 2.5) { w.rules = 2; A.fx('lt:rules', w.lt.x, w.lt.z); }
        if (w.scT > 10) { w.sc = 'rules4'; ltGo(w, [[-19.6, 3.15], [-16.6, 3.15]]); }
      } else if (w.sc === 'rules4' && ltArrived(w)) { A.setDoor(w, 'booth', false); delete w.escOpen.booth; w.sc = 'leave3'; ltGo(w, [[-15.5, -6], [-21.2, -13.8]]); }
    }
    if (w.sc === 'leave3' && ltArrived(w)) { w.lt = null; w.sc = ''; }
    // ---- a pack of six every second day, half way through the shift
    if (EP.days.raidDay(w.day) && !f.raid && w.vi >= Math.floor(w.vcount / 2) && w.vs === 'none') {
      f.raid = 1;
      for (let k = 0; k < 6; k++) { const a = -0.8 + k * 0.35, d = 40; EP.monsters.spawn(w, w.day >= 7 && k === 0 ? 'tank' : 'mutant', Math.cos(a) * d, Math.sin(a) * d * 0.6 + 4); }
      A.fx('raid', 0, 0);
    }
    // ---- day 6: the changed are waiting in the radio complex for whoever comes first
    if (w.rc.q && !w.rc.sp && near(w, X().RC_C[0], X().RC_C[1], 34)) {
      w.rc.sp = 1;
      [[101.5, 40.5], [114.5, 42.5], [130, 33], [119, 54], [104, 59]].forEach(([x, z], k) => EP.monsters.spawn(w, k === 3 ? 'tank' : 'mutant', x, z, { home: [x, z] }));
      A.fx('rcspawn', X().RC_C[0], X().RC_C[1]);
    }
    // ---- day 5: once the pack is dead, Command sends you to the grid substation
    if (w.day >= 5 && !w.grid.q && f.raid && !w.monsters.some((m) => !m.home && m.st !== 2)) { w.grid.q = 1; A.fx('gridcall', 0, 0); }
  }
  function buzzBlocked(w) {
    ensure(w);
    if (w.sc === 'rules' || w.sc === 'rules2' || w.sc === 'rules3') return 'rules';
    if (w.sc === 'uvcall' || w.sc === 'lead' || w.sc === 'trail' || w.sc === 'ozfight' || w.sc === 'return' || w.sc === 'ask' || w.sc === 'lore') return 'scene';
    if (w.sc === 'w11' || w.sc === 'w11c') return 'w11';
    if (w.sc === 'winatk') return 'winatk';
    if (w.rc && w.rc.q && !w.rc.done) return 'relay';
    { const b3 = EP.ps && EP.ps.buzzBlocked(w); if (b3) return b3; }
    { const b4 = EP.rb && EP.rb.buzzBlocked(w); if (b4) return b4; }
    { const b8 = EP.town && EP.town.buzzBlocked(w); if (b8) return b8; }
    { const b9 = EP.cull && EP.cull.buzzBlocked(w); if (b9) return b9; }
    { const t10 = EP.d10 && EP.d10.buzzBlocked(w); if (t10) return t10; }
    if (w.sc === 'b9') return 'breach';
    return '';
  }
  // ---- player actions handled here; returns true when the action was ours
  function action(w, peer, a) {
    ensure(w);
    const type = a[1], P = A.players().find((p) => p.peer === peer);
    if (type === 'lab') { EP.lab.action(w, peer, a, A); return true; }
    if (type === 'veh') { EP.veh.action(w, peer, a, A); return true; }
    if (type === 'ps') { EP.ps.action(w, peer, a); return true; }
    if (type === 'rb') { if (EP.rb) EP.rb.action(w, peer, a); return true; }
    if (type === 'tw') { EP.town.action(w, peer, a); return true; }
    if (type === 'cull') { EP.cull.action(w, peer, a); return true; }
    if (type === 'd10') { if (EP.d10) EP.d10.action(w, peer, a); return true; }
    if (type === 'duty') {
      const i = a[2] | 0, p = DPTS[i]; if (!w.duty || !p || w.duty.k.indexOf(p.di) < 0 || ((w.duty.d >> i) & 1)) return true;
      w.duty.d |= 1 << i; A.fx('dutyp:' + i, p.x, p.z);
      if (dutyDone(w, p.di)) A.fx('dutydone:' + p.di, p.x, p.z); /* the checks are unpaid: missing one costs */
      if (!w.duty.all && w.duty.k.every((di) => dutyDone(w, di))) { w.duty.all = 1; w.money += DUTY_BONUS; A.fx('dutyall', 0, 0); } // a 20-coin bonus for finishing them all (Julian)
      return true;
    }
    if (type === 'qtake') {
      if (w.lab6 !== 1 || !w.cell.length) return true;
      const c = w.cell.find((q) => !q.k) || w.cell[0]; w.cell = w.cell.filter((q) => q !== c);
      const cd = X().cellOf(c.seat).door;
      w.esc.push({ i: c.i, day: c.day, k: c.k, x: cd[0], z: cd[1], ry: 0, mv: 0, st: 'follow', peer, seat: -1, kill: 1, task6: 1, y: 0, path: [], g: [] });
      w.lab6 = 2; A.fx('lab6take', cd[0], cd[1]); return true;
    }
    if (type === 'escort') {
      const e = w.esc.find((q) => q.i === a[2] && (q.st === 'player' || q.st === 'wait'));
      if (!e || !P || EP.dist2(P.x, P.z, e.x, e.z) > 4) return true;
      e.st = 'follow'; e.peer = peer; A.fx('escfollow', e.x, e.z); return true;
    }
    if (type === 'qlever') {
      const q = w.qb;
      if (!q.lv && q.fuel <= 0) { A.grant(w, peer, 'qnofuel'); return true; }
      q.lv = q.lv ? 0 : 1; A.fx(q.lv ? 'qgenon' : 'qgenoff', X().QGEN[0], X().QGEN[1]); return true;
    }
    if (type === 'qpump') { const q = w.qb; if (q.fuel >= 100) { A.grant(w, peer, 'qfull'); return true; } q.fuel = Math.min(100, q.fuel + 8); A.fx('qpump', X().QPUMP[0], X().QPUMP[1]); return true; }
    if (type === 'qbreaker') {
      const q = w.qb, i = a[2] === 1 ? 1 : 0, bit = 1 << i, xb = i ? -11.2 : -12.3;
      if (!(q.bo & bit)) { q.bo |= bit; A.fx('qbopen', xb, 41.6); }
      else if (q.br[i] < 3) {
        if (!q.lv || q.fuel <= 0) { A.grant(w, peer, 'qnogen'); return true; }
        q.br[i]++; A.fx(q.br[i] >= 3 ? 'qbon' : 'qbflip', xb, 41.6); if (q.br[0] >= 3 && q.br[1] >= 3) A.fx('qbreakers', xb, 41.6);
      } else { q.bo &= ~bit; A.fx('qbclose', xb, 41.6); }
      return true;
    }
    if (type === 'qradio') {
      const q = w.qb;
      if (!q.lv || q.fuel <= 0) { A.grant(w, peer, 'qnogen'); return true; }
      if (q.br[0] < 3 || q.br[1] < 3) { A.grant(w, peer, 'qnobreakers'); return true; }
      q.ra = q.ra ? 0 : 1; A.fx(q.ra ? (blockOn(w) ? 'qonline' : 'qradioon') : 'qradiooff', -11.0, 39.6); return true;
    }
    if (type === 'answer') { if (w.sc !== 'ask') return true; w.ans = EP.clamp(+a[2] || 0, 0, 2); w.sc = 'lore'; w.scT = 0; A.fx('lt:reply:' + w.ans, w.lt ? w.lt.x : 0, w.lt ? w.lt.z : 0); return true; }
    if (type === 'gpistol') { const bit = a[2] === 2 ? 2 : 1; if (w.pistolTaken & bit) return true; w.pistolTaken |= bit; A.grant(w, peer, 'gpistol'); return true; }
    if (type === 'mpick') {
      const p = w.mail.find((q) => q.id === a[2]); if (!p || p.st !== 'g' || w.mail.some((q) => q.st === peer) || A.holding(w, peer)) return true;
      p.st = peer; return true;
    }
    if (type === 'mdrop') {
      const p = w.mail.find((q) => q.st === peer); if (!p) return true;
      p.st = 'g'; p.x = EP.clamp(+a[2] || 0, -300, 300); p.z = EP.clamp(+a[3] || 0, -300, 300); p.y = EP.clamp(+a[4] || 0, -12, 8); return true;
    }
    if (type === 'qfuel') { const q = w.qb; q.fuel = Math.min(100, q.fuel + 25); A.fx('qpump', X().QPUMP[0], X().QPUMP[1]); return true; }
    if (type === 'mlock' || type === 'mcontra') {
      const p = w.mail.find((q) => q.st === peer); if (!p) return true;
      const info = EP.story.mailFor(w.seed, w.day).find((q) => q.id === p.id), mul = EP.days.costMul(w.day);
      let ok;
      if (type === 'mcontra') { ok = info.cb; p.st = 'c'; }
      else { ok = !info.cb && EP.story.LOCKERS[a[2]] === info.to; p.st = 'l'; }
      if (ok) w.money += 5; else w.money -= Math.round(8 * mul);
      A.fx(ok ? 'mailok' : 'mailbad', 0, 0); return true;
    }
    if (type === 'rcsw') {
      const R = w.rc, i = EP.clamp(+a[2] || 0, 0, 4);
      if (EP.ps && EP.ps.rcsw(w, i)) return true;
      if (!R.q && !R.done) { A.grant(w, peer, 'rcnot'); return true; }
      if (R.sw[i]) return true;
      R.sw[i] = 1; const sp = [[98.3, 37], [117.7, 40.6], [108.6, 42.9], [135.7, 33], [124, 54.8]][i]; A.fx('rcsw' + i, sp[0], sp[1]);
      if (R.sw.every(Boolean)) { R.done = 1; R.q = 0; w.money += 120; A.fx('rcon', 108, 37); }
      return true;
    }
    if (type === 'grid') {
      const G = w.grid;
      if (!G.q) { A.grant(w, peer, 'gridnot'); return true; }
      if (a[2] === 'gate') { if (G.gate) return true; G.gate = 1; A.setDoor(w, 'griddoor', true); A.fx('gridgate', 84, -52);
        if (!G.spawned) { G.spawned = 1; [[74, -58], [94, -58], [80, -66], [90, -66]].forEach(([x, z]) => EP.monsters.spawn(w, 'mutant', x, z)); } return true; }
      if (a[2] === 'valve') { if (!G.gate) { A.grant(w, peer, 'gridgatefirst'); return true; } const i = EP.clamp(+a[3] || 0, 0, 2); if (G.v[i]) return true; G.v[i] = 1; A.fx('valve' + i, 84, -62); return true; }
      if (a[2] === 'master') { if (!G.v.every(Boolean)) { A.grant(w, peer, 'valvesfirst'); return true; } if (G.done) return true; G.done = 1; w.money += 20; A.fx('gridon', 84, -76); return true; }
      return true;
    }
    return false;
  }
  function pack(w) {
    ensure(w);
    return {
      qb: [w.qb.lv, Math.round(w.qb.fuel * 10) / 10, w.qb.br[0], w.qb.br[1], w.qb.bo, w.qb.ra],
      ce: w.cell.map((c) => [c.i, c.day, c.seat, c.k ? 1 : 0]),
      es: w.esc.map((e) => { const r = [e.i, e.day, Math.round(e.x * 10), Math.round(e.z * 10), Math.round((e.ry || 0) * 100), e.mv ? 1 : 0, e.st === 'player' ? 1 : e.st === 'follow' ? 2 : e.st === 'enter' ? 3 : e.st === 'doom' ? 4 : 0, e.seat, e.k ? 1 : 0, e.peer || '']; if (e.kill) r.push(1, Math.round((e.y || 0) * 10)); return r; }),
      lb: EP.lab ? EP.lab.pack(w) : 0,
      vq: EP.veh ? EP.veh.pack(w) : 0,
      p3: EP.ps ? EP.ps.pack(w) : 0,
      rb: EP.rb ? EP.rb.pack(w) : 0,
      t8: EP.town ? EP.town.pack(w) : 0,
      cu: EP.cull ? EP.cull.pack(w) : 0,
      tn: EP.d10 ? EP.d10.pack(w) : 0,
      l6: w.lab6 || 0,
      du: w.duty ? w.duty.k.concat([w.duty.d, w.duty.all ? 1 : 0]) : 0,
      ml: w.mail.map((p) => (p.x != null && p.st === 'g' ? [p.id, p.st, Math.round(p.x * 10), Math.round(p.z * 10), Math.round((p.y || 0) * 10)] : [p.id, p.st])), uv: w.uv, gp: w.pistolTaken, sc: w.sc, an: w.ans, ru: w.rules, wn: w.sc === 'w11' || w.sc === 'w11c' ? (w.flags.w11n || 0) : undefined, ol: w.sc === 'ozfight' ? (w.flags.ozLeft != null ? w.flags.ozLeft : 2) : undefined,
      lt: w.lt ? [Math.round(w.lt.x * 10), Math.round(w.lt.z * 10), Math.round((w.lt.ry || 0) * 100), w.lt.mv ? 1 : 0] : 0,
      gr: [w.grid.q, w.grid.gate, w.grid.v[0], w.grid.v[1], w.grid.v[2], w.grid.done, w.grid.spawned], rc: [w.rc.q, w.rc.sw.reduce((a, b, i) => a | (b << i), 0), w.rc.done, w.rc.sp], fl: Object.keys(w.flags).filter((k) => w.flags[k] === 1).join(',')
    };
  }
  function unpack(k, o) {
    const qb = k.qb || [0, 100, 0, 0, 0, 0]; o.qb = { lv: qb[0], fuel: qb[1], br: [qb[2], qb[3]], bo: qb[4], ra: qb[5] };
    o.cell = (k.ce || []).map((c) => ({ i: c[0], day: c[1], seat: c[2], k: c[3] }));
    o.esc = (k.es || []).map((e) => ({ i: e[0], day: e[1], x: e[2] / 10, z: e[3] / 10, ry: e[4] / 100, mv: e[5], st: e[6] === 1 ? 'player' : e[6] === 2 ? 'follow' : e[6] === 3 ? 'enter' : e[6] === 4 ? 'doom' : 'walk', seat: e[7] == null ? -1 : e[7], k: e[8] || 0, peer: e[9] || '', kill: e[10] || 0, y: (e[11] || 0) / 10, path: [], g: [] }))
    if (EP.lab) o.lab = EP.lab.unpack(k.lb)
    if (EP.veh) o.veh = EP.veh.unpack(k.vq)
    if (EP.rb) o.rb = EP.rb.unpack(k.rb);
    if (EP.ps) o.ps = EP.ps.unpack(k.p3)
    if (EP.town) o.tw = EP.town.unpack(k.t8)
    if (EP.d10) o.d10 = EP.d10.unpack(k.tn);
    if (EP.cull) o.cull = EP.cull.unpack(k.cu)
    o.lab6 = k.l6 || 0
    o.duty = Array.isArray(k.du) && k.du.length >= 5 ? { k: k.du.slice(0, 3), d: k.du[3], all: k.du[4] } : null;
    o.mail = (k.ml || []).map((p) => (p.length > 2 ? { id: p[0], st: p[1], x: p[2] / 10, z: p[3] / 10, y: p[4] / 10 } : { id: p[0], st: p[1] })); o.uv = k.uv || 0; o.pistolTaken = k.gp || 0; o.sc = k.sc || ''; o.ozl = k.ol; o.w11n = k.wn; o.ans = k.an == null ? -1 : k.an; o.rules = k.ru || 1;
    o.lt = k.lt ? { x: k.lt[0] / 10, z: k.lt[1] / 10, ry: k.lt[2] / 100, mv: k.lt[3], path: [] } : null;
    const g = k.gr || [0, 0, 0, 0, 0, 0, 0]; o.grid = { q: g[0], gate: g[1], v: [g[2], g[3], g[4]], done: g[5], spawned: g[6] };
    const rc = k.rc || [0, 0, 0, 0]; o.rc = { q: rc[0], sw: [0, 1, 2, 3, 4].map((i) => (rc[1] >> i) & 1), done: rc[2], sp: rc[3] };
    o.flags = {}; (k.fl || '').split(',').filter(Boolean).forEach((f) => { o.flags[f] = 1; });
    o.escOpen = {}; o.scT = 0; o.mailT = 0;
  }

  // ======================= CLIENT =======================
  let lt = null, ltTalkT = 0, lastRules = 0;
  const escViews = new Map(), cellViews = new Map();
  let C = null; // client helpers from the game
  function bindClient(api) { C = api; }
  function visModel(S, day, i, scene) { const v = EP.visitors.generate(S.seed, day, i); const m = EP.visitors.build(v); scene.add(m); return m; }
  // things in the quarantine block that should not be there: a figure at the far end of the corridor that is
  // gone when you come close or put a light on it, knocking from empty cells, the loudspeaker talking at night
  const U = { wt: 40, wOn: 0, wLook: 0, knock: 30, spk: 60 };
  function uncanny(S, dt, P, W) {
    const X = EP.worldExtra, Q = X.QB, night = S.ph === 'night' || (W.env && W.env.night > 0.6);
    const inBlock = P.x > Q.minX && P.x < Q.maxX && P.z > Q.minZ && P.z < Q.maxZ && P.y < 1.5 && P.y > -3;
    const wt = W.qWatcher;
    if (wt) {
      const d = Math.hypot(P.x - wt.position.x, P.z - wt.position.z);
      if (wt.visible) {
        U.wOn -= dt;
        const dir = new THREE.Vector3(); W.camera.getWorldDirection(dir);
        const toX = (wt.position.x - P.x) / d, toZ = (wt.position.z - P.z) / d, look = dir.x * toX + dir.z * toZ;
        if (look > 0.97 && P.flash) U.wLook += dt;
        if (d < 9.5 || U.wOn <= 0 || U.wLook > 0.6 || !inBlock) { wt.visible = false; U.wt = 70 + Math.random() * 90; if (look > 0.8 && d < 20) { EP.audio.whisper(wt.position.x, wt.position.z); P.stress = Math.min(100, (P.stress || 0) + 6); } }
      } else {
        U.wt -= dt;
        if (U.wt <= 0 && night && inBlock && d > 11 && P.z < 40 && Math.abs(P.x + 19.5) < 4.5) { wt.visible = true; U.wOn = 6 + Math.random() * 6; U.wLook = 0; }
        else if (U.wt <= 0) U.wt = 8;
      }
    }
    if (night && inBlock) {
      U.knock -= dt;
      if (U.knock <= 0) {
        U.knock = 25 + Math.random() * 30;
        const empty = X.CELLS.filter((cl) => !S.cell.some((c) => X.cellOf(c.seat).c === cl.c));
        if (empty.length) { const cl = empty[(Math.random() * empty.length) | 0]; EP.audio.knock((cl.x0 + cl.x1) / 2, cl.cz); }
      }
    }
    const inZone = P.x > X.ZONE.minX && P.x < X.ZONE.maxX && P.z > X.ZONE.minZ && P.z < X.ZONE.maxZ && !inBlock;
    if (night && inZone && W.qSpeaker && W.env.qpower) {
      U.spk -= dt;
      if (U.spk <= 0) {
        U.spk = 80 + Math.random() * 70;
        const lines = ['Block Nine: remain in your cells. Remain calm. You are being helped.', 'Block Nine: count the people beside you. Report any extra.', 'Block Nine: do not answer the voice at the window.', 'Block Nine: lights out is not permitted. Lights out is not permitted.'];
        EP.audio.radio(1.2); EP.fx.subtitle('Loudspeaker: ' + lines[(Math.random() * lines.length) | 0], 4.5);
      }
    }
  }
  D.showWatcher = () => { if (EP.world.qWatcher) { EP.world.qWatcher.visible = true; U.wOn = 8; U.wLook = 0; } };
  let dutyViews = null;
  function dutyMarkers(S, W) {
    if (!dutyViews) {
      dutyViews = DPTS.map((p, i) => {
        const g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.visible = false; W.scene.add(g);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.15, 6), new THREE.MeshStandardMaterial({ color: 0x2a2c2a, metalness: 0.5 })); pole.position.y = 0.58; g.add(pole);
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.02), new THREE.MeshStandardMaterial({ color: 0x8a6a3a })); board.position.set(0, 1.0, 0.04); board.rotation.x = -0.35; g.add(board);
        const paper = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.26, 0.004), new THREE.MeshStandardMaterial({ color: 0xf0ece0, emissive: 0x222018 })); paper.position.set(0, 1.0, 0.055); paper.rotation.x = -0.35; g.add(paper);
        const lampM = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 1.6 }); const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), lampM); lamp.position.y = 1.22; g.add(lamp);
        const it = { id: 'duty:' + i, x: p.x, y: p.y + 1.0, z: p.z, r: 2.0, hit: [0.28, 0.4], cond: () => { const s = EP.game.state; return !!(s && s.ph === 'day' && s.duty && s.duty.k.indexOf(p.di) >= 0 && !((s.duty.d >> i) & 1)); },
          label: () => DUTY[p.di].k === 'radio' ? 'Radio in the daily report' : DUTY[p.di].k === 'gens' ? 'Read the gauge and sign the sheet' : DUTY[p.di].k === 'posts' ? 'Check the post and sign the sheet' : DUTY[p.di].k === 'gates' ? 'Check the padlock and sign the sheet' : DUTY[p.di].k === 'kennel' ? 'Fill the water trough and sign' : DUTY[p.di].k === 'lab' ? 'Check on the specimen and sign' : 'Sign the daily log',
          use: () => { EP.player.reach('push'); EP.audio.paper(); if (C) C.act('duty', i); } };
        W.interact.push(it);
        return { g, lampM, it };
      });
    }
    const on = S.ph === 'day' && S.duty;
    dutyViews.forEach((v, i) => { const p = DPTS[i], act = !!(on && S.duty.k.indexOf(p.di) >= 0), done = act && ((S.duty.d >> i) & 1); v.g.visible = act; if (act) { v.lampM.emissive.setHex(done ? 0x3aff3a : 0xff2a1a); v.lampM.emissiveIntensity = done ? 1.2 : 1.2 + Math.sin(performance.now() / 220) * 0.6; } });
  }
  D.dutyText = (S) => {
    if (!S || !S.duty) return 'Daily checks.';
    const left = S.duty.k.filter((di) => DPTS.some((p, i) => p.di === di && !((S.duty.d >> i) & 1)));
    if (!left.length) return 'Night duties done. Dawn is coming: get to the bunker.';
    const d = DUTY[left[0]]; return 'Daily checks ' + (3 - left.length) + '/3 · next: ' + d.name.charAt(0).toLowerCase() + d.name.slice(1) + ' (' + d.hint + ').';
  };
  let qtakeIt = null, qtakeMark = null;
  function qtakeUpdate(S, W) {
    if (!qtakeIt) {
      qtakeMark = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.3, 4), new THREE.MeshBasicMaterial({ color: 0xffd040 })); qtakeMark.rotation.x = Math.PI; W.scene.add(qtakeMark);
      qtakeIt = { id: 'qtake', x: 0, y: 1.2, z: 0, r: 2.4, hit: [0.5, 0.8], cond: () => { const s = EP.game.state; return !!(s && s.lab6 === 1 && s.cell && s.cell.length); }, label: () => 'Take a quarantined citizen out for the lab', use: () => { EP.player.reach('pull'); if (C) C.act('qtake'); } };
      W.interact.push(qtakeIt);
    }
    const on = S.lab6 === 1 && S.cell && S.cell.length; qtakeMark.visible = !!on;
    if (on) { const c = S.cell.find((q) => !q.k) || S.cell[0], cd = X().cellOf(c.seat).door; qtakeIt.x = cd[0]; qtakeIt.z = cd[1]; qtakeMark.position.set(cd[0], 2.4 + Math.sin(performance.now() / 300) * 0.08, cd[1]); qtakeMark.rotation.y += 0.03; }
  }
  function apply(S, dt) {
    if (!S || !S.cell) return;
    const W = EP.world, P = EP.player, scene = W.scene;
    dutyMarkers(S, W); qtakeUpdate(S, W);
    if (EP.lab) EP.lab.update(S, dt);
    if (EP.veh) EP.veh.update(S, dt);
    if (EP.ps) EP.ps.update(S, dt, !!(EP.player.flash && EP.player.uvMode));
    if (EP.rb) EP.rb.update(S, dt);
    if (EP.town) { EP.town.update(S, dt); EP.town.tickRunners(dt); }
    if (EP.cull) EP.cull.update(S, dt);
    if (EP.d10) EP.d10.update(S, dt);
    cellChatter(S, dt);
    // lieutenant
    if (S.lt && !EP.tutorial.active) {
      if (!lt) { lt = EP.human.build({ officer: true, hat: 'cap', coat: 0x5a6250, pants: 0x3a3e36, trim: 0xa8221a, buttons: 0xd4af37, mustache: true, hair: 0x4a3420, eye: 0x2a4a6a, skin: 0xdcae90, name: 'Lt. Sokolov', tagColor: '#ecd18c', scale: 0.93 }); scene.add(lt); lt.position.set(S.lt.x, 0, S.lt.z); }
      lt.visible = true;
      lt.position.x = EP.damp(lt.position.x, S.lt.x, 10, dt); lt.position.z = EP.damp(lt.position.z, S.lt.z, 10, dt);
      const face = S.lt.mv ? S.lt.ry : (ltTalkT > 0 || S.sc === 'ask' || S.sc === 'return' || S.sc === 'uvcall' ? Math.atan2(P.x - lt.position.x, P.z - lt.position.z) : S.lt.ry);
      lt.rotation.y = EP.angLerp(lt.rotation.y, face, Math.min(1, dt * 6));
      EP.human.animate(lt, dt, { moving: S.lt.mv ? 0.75 : 0 });
      if (ltTalkT > 0) { ltTalkT -= dt; const u = lt.userData, k = u.phase; u.head.rotation.x = Math.sin(k * 3.3) * 0.08; u.arms[1].sh.rotation.x = -0.9 - Math.abs(Math.sin(k * 1.7)) * 0.5; u.arms[1].el.rotation.x = -0.6; }
      if (S.sc === 'rules3') { const u = lt.userData; u.arms[1].sh.rotation.x = -1.3; u.arms[1].el.rotation.x = -0.2; }
      if (lt.userData.home) { lt.userData.home = 0; lt.rotation.x = 0; lt.position.y = 0; lt.userData.torso.scale.set(1, 1, 1); if (lt.userData.tag) lt.userData.tag.visible = true; }
    } else if (W.LTH && !EP.tutorial.active && EP.tutorial && S.ph) {
      /* between his scenes the lieutenant is at home in his hut (Julian): writing at the desk by day, asleep on the cot
         at night. The same figure; only a picture on each screen, nothing networked. */
      if (!lt) { lt = EP.human.build({ officer: true, hat: 'cap', coat: 0x5a6250, pants: 0x3a3e36, trim: 0xa8221a, buttons: 0xd4af37, mustache: true, hair: 0x4a3420, eye: 0x2a4a6a, skin: 0xdcae90, name: 'Lt. Sokolov', tagColor: '#ecd18c', scale: 0.93 }); scene.add(lt); }
      const u = lt.userData, near = EP.dist2(P.x, P.z, -21, -17) < 900; lt.visible = near; u.home = 1;
      if (near) {
        const asleep = (W.env && W.env.night > 0.5) || S.ph === 'night';
        if (asleep) {
          lt.rotation.set(-Math.PI / 2, 0, 0); lt.position.set(-22.95, 0.74, -17.05); if (u.tag) u.tag.visible = false;
          EP.human.animate(lt, dt, { moving: 0 }); u.torso.scale.set(1, 1, 1 + Math.sin(performance.now() / 900) * 0.03); u.head.rotation.x = 0.15;
        } else {
          lt.rotation.set(0, Math.PI / 2, 0); lt.position.set(-19.9, 0.12, -17.0); if (u.tag) u.tag.visible = true; u.torso.scale.set(1, 1, 1);
          EP.human.animate(lt, dt, { moving: 0, crouch: 0.9, work: 1, pitch: -0.35 });
        }
      }
    } else if (lt) lt.visible = false;
    // conditions sheet follows the rules in force
    if (S.rules !== lastRules) { lastRules = S.rules; if (W.paintConditions) W.paintConditions(S.rules); }
    // citizens being walked to the cell
    const uvOn = P.flash && P.uvMode;
    const seen = new Set();
    for (const e of S.esc) {
      const key = S.seed + ':' + e.day + ':' + e.i; seen.add(key);
      let v = escViews.get(key);
      if (!v) { v = { m: visModel(S, e.day, e.i, scene) }; v.m.position.set(e.x, 0, e.z); escViews.set(key, v); }
      v.m.position.x = EP.damp(v.m.position.x, e.x, 8, dt); v.m.position.z = EP.damp(v.m.position.z, e.z, 8, dt); v.m.position.y = EP.damp(v.m.position.y, e.kill ? e.y || 0 : 0, 10, dt);
      v.m.rotation.y = EP.angLerp(v.m.rotation.y, e.st === 'player' ? Math.atan2(P.x - e.x, P.z - e.z) : e.ry, Math.min(1, dt * 6));
      EP.visitors.animate(v.m, dt, e.st === 'doom' && e.t !== undefined ? 'dead' : e.st === 'doom' ? 'dead' : e.mv ? 'walk' : 'idle');
      EP.visitors.setUV(v.m, uvOn && EP.dist2(P.x, P.z, e.x, e.z) < 8);
    }
    for (const [k, v] of escViews) if (!seen.has(k)) { scene.remove(v.m); escViews.delete(k); }
    // the cell: seated on the chairs
    const cseen = new Set();
    for (const c of S.cell) {
      const key = S.seed + ':' + c.day + ':' + c.i; cseen.add(key);
      let m = cellViews.get(key);
      const seat = X().SEATS[Math.max(0, c.seat) % X().SEATS.length];
      if (!m) { m = visModel(S, c.day, c.i, scene); m.position.set(seat[0] + Math.sin(seat[2]) * 0.05, -0.38, seat[1] + Math.cos(seat[2]) * 0.05); m.rotation.y = seat[2]; m.userData.legL.rotation.x = -1.45; m.userData.legR.rotation.x = -1.4; cellViews.set(key, m); }
      EP.visitors.animate(m, dt, 'idle'); m.userData.legL.rotation.x = -1.45; m.userData.legR.rotation.x = -1.4; m.userData.armL.rotation.x = -0.6; m.userData.armR.rotation.x = -0.55;
      EP.visitors.setUV(m, uvOn && EP.dist2(P.x, P.z, m.position.x, m.position.z) < 8);
    }
    for (const [k, m] of cellViews) if (!cseen.has(k)) { scene.remove(m); cellViews.delete(k); }
    // parcels on the ground inside the mail gate
    const drop = X().MAIL_DROP;
    W.parcels.forEach((g, i) => {
      const p = S.mail.find((q) => q.id === i);
      g.visible = !!p && p.st === 'g';
      if (g.visible && p.x != null) { g.position.set(p.x, p.y || 0, p.z); g.userData.placed = 1; }
      else if (g.visible && !g.userData.placed) { g.userData.placed = 1; g.position.set(drop[0] - 1.5 + (i % 5) * 0.7 + (i % 2) * 0.08, 0, drop[1] - 1.0 + Math.floor(i / 5) * 0.72); g.rotation.y = i * 0.7; }
      if (!g.visible) g.userData.placed = 0;
    });
    // whoever the mega mutant has grabbed hangs kicking from its claw
    const mviews = EP.monsters.viewsList();
    for (const m of S.monsters || []) {
      if (m.t !== 'mega') continue;
      const v = mviews.get(m.id), slot = v && v.g.userData.carrySlot; if (!slot) continue;
      const ci = m.carry ? m.carry.i : m.ci == null ? -1 : m.ci, cday = m.carry ? m.carry.day : m.cday;
      const key = ci >= 0 && m.st !== 2 ? S.seed + ':' + cday + ':' + ci : '';
      if (slot.children[0] && slot.children[0].userData.ckey !== key) slot.remove(slot.children[0]);
      if (key && !slot.children.length) { const vm = EP.visitors.build(EP.visitors.generate(S.seed, cday, ci)); vm.userData.ckey = key; vm.position.set(0, -1.15, 0.05); slot.add(vm); }
      if (slot.children[0]) { const vm = slot.children[0]; EP.visitors.animate(vm, dt * 2.2, 'walk'); vm.userData.armL.rotation.x = -2.6 + Math.sin(performance.now() / 1000 * 9) * 0.4; vm.userData.armR.rotation.x = -2.5 + Math.cos(performance.now() / 1000 * 8) * 0.4; vm.rotation.y = Math.sin(performance.now() / 1000 * 1.7) * 0.5; }
    }
    // blood shows in the UV beam; the dropped pistol until someone takes it
    if (W.uvTrail) W.uvTrail.visible = uvOn;
    if (W.groundPistol) W.groundPistol.visible = !(S.pistolTaken & 1) && S.day >= 2;
    if (W.groundPistol2) W.groundPistol2.visible = !(S.pistolTaken & 2) && S.day >= 2;
    // the block's power: generator lever, gauge and lamp, breakers, radio, lights, the gate lamp
    const q = S.qb || { lv: 0, fuel: 0, br: [0, 0], bo: 0, ra: 0 }, on = blockOn(S), run = q.lv && q.fuel > 0;
    if (W.qLever) W.qLever.rotation.z = EP.damp(W.qLever.rotation.z, q.lv ? -0.9 : 0.9, 10, dt);
    if (W.qGauge) { W.qGauge.scale.z = Math.max(0.01, q.fuel / 100); W.qGauge.position.z = -0.2 - 0.24 * (1 - q.fuel / 100); }
    if (W.qGenLamp) W.qGenLamp.material.emissive.setHex(run ? 0x3aff3a : q.fuel > 0 ? 0xd9b42a : 0xff2a1a);
    if (W.qGen) W.qGen.position.y = run ? Math.sin(performance.now() / 30) * 0.004 : 0;
    if (W.qBreakers) W.qBreakers.forEach((b, i) => { W.animBreaker(b, q.bo & (1 << i), q.br[i], dt); b.lamp.material.emissive.setHex(q.br[i] >= 3 ? 0x3aff3a : 0xff2a1a); b.lamp.material.emissiveIntensity = run ? 1 : 0.15; });
    if (W.qRadio) { W.qRadio.face.material.emissiveIntensity = q.ra && run ? 1.4 : 0; W.qRadio.lamp.material.emissive.setHex(on ? 0x3aff3a : 0xff2a1a); W.qRadio.lamp.material.emissiveIntensity = run ? 1.4 : 0; }
    // the block's tubes: the failing ones stutter, the rest only now and then; the light near you follows them
    let qfl = 1, qd = 49;
    const camP = W.camera.position;
    if (W.qBulbs) W.qBulbs.forEach((b) => {
      const u = b.userData;
      if (u && u.x != null) {
        u.t -= dt;
        if (u.burst > 0) { u.burst -= dt; if (u.t <= 0) { u.t = 0.03 + Math.random() * 0.12; const nf = Math.random() < 0.5 ? 0.04 : 1; if (nf < u.fl && on && (camP.x - u.x) ** 2 + (camP.z - u.z) ** 2 < 64) EP.audio.click(70 + Math.random() * 40, 0.05, 0.03); u.fl = nf; } }
        else { u.fl = 1; if (u.t <= 0) { u.t = u.bad ? 2 + Math.random() * 6 : 25 + Math.random() * 60; u.burst = u.bad ? 0.4 + Math.random() * 1.4 : 0.2 + Math.random() * 0.3; } }
        const d = (camP.x - u.x) ** 2 + (camP.y - u.y) ** 2 * 4 + (camP.z - u.z) ** 2; if (d < qd) { qd = d; qfl = u.fl; }
      }
      b.material.emissiveIntensity = on ? 1.8 * (u && u.fl != null ? u.fl : 1) : 0;
    });
    W.env.qflick = qfl;
    if (W.qDoorLamp) W.qDoorLamp.material.emissiveIntensity = on ? 1.1 + Math.sin(performance.now() / 900) * 0.5 : 0;
    // the station clock runs backwards
    if (W.qClock) { W.qClock.s.rotation.z += dt * Math.PI / 30; W.qClock.m.rotation.z += dt * Math.PI / 1800; }
    uncanny(S, dt, P, W);
    if (W.zGateLamp) W.zGateLamp.material.emissiveIntensity = on ? 1.2 + Math.sin(performance.now() / 200) * 0.4 : 0;
    W.env.qpower = on;
    if (W.qPumpHandle) { D.pumpT = Math.max(0, (D.pumpT || 0) - dt); W.qPumpHandle.rotation.z = Math.sin((1 - D.pumpT / 0.45) * Math.PI) * -0.6 * (D.pumpT > 0 ? 1 : 0); }
    if (W.dumpLid) { D.lidT = Math.max(0, (D.lidT || 0) - dt); W.dumpLid.rotation.x = EP.damp(W.dumpLid.rotation.x, D.lidT > 0 ? -1.3 : 0, 9, dt); }
    if (W.gridLever) W.gridLever.rotation.x = EP.damp(W.gridLever.rotation.x, S.grid.gate ? 1.0 : -0.6, 8, dt);
    if (W.valves) W.valves.forEach((v, i) => { if (S.grid.v[i]) v.rotation.z += dt * 0.5; v.material.color.setHex(S.grid.v[i] ? 0x2a8a2a : 0xa8221a); });
    if (W.masterSwitch) W.masterSwitch.rotation.x = EP.damp(W.masterSwitch.rotation.x, S.grid.done ? -1.2 : 0.4, 8, dt);
    // the radio complex: switch levers and lamps, and once all five are thrown its lights, screens and mast
    if (W.rcSwitches && S.rc) {
      W.rcSwitches.forEach((sw, i) => { if (!sw) return; sw.lever.rotation.x = EP.damp(sw.lever.rotation.x, S.rc.sw[i] ? 0.35 : 2.3, 8, dt); sw.lamp.material.emissive.setHex(S.rc.sw[i] ? 0x3aff3a : 0xff2a1a); });
      const on = !!S.rc.done, tnow = performance.now(); W.env.rcpower = on;
      W.rcBulbs.forEach((b) => { b.material.emissiveIntensity = on ? 1.6 : 0; });
      W.rcScreens.forEach((sc, i) => { sc.material.emissiveIntensity = on ? 0.9 + Math.sin(tnow / 300 + i) * 0.25 : 0; });
      const blink = on && Math.floor(tnow / 700) % 2 === 0; W.rcMastLights.forEach((l) => { l.material.emissiveIntensity = blink ? 2.4 : on ? 0.15 : 0; });
      if (on && W.rcReels) W.rcReels.forEach((r) => { r.rotation.y += dt * 2.2; });
    }
    // the answer box
    const box = $('choiceBox');
    const showChoices = S.sc === 'ask' && S.lt && EP.dist2(P.x, P.z, S.lt.x, S.lt.z) < 7;
    box.classList.toggle('hidden', !showChoices);
    if (showChoices && !box.dataset.on) { box.dataset.on = '1'; const ul = $('choiceList'); ul.textContent = ''; EP.story.LT.answers.forEach((a, i) => { const li = document.createElement('li'); li.textContent = (i + 1) + '. ' + a.text; ul.appendChild(li); }); }
    if (!showChoices) box.dataset.on = '';
    // parcel in hand
    const pv = $('parcelView'), held = S.mail.find((q) => q.st === C.me());
    if (held) {
      const info = EP.story.mailFor(S.seed, S.day).find((q) => q.id === held.id);
      pv.classList.remove('hidden');
      const key = S.day + ':' + held.id;
      if (pv.dataset.k !== key) { pv.dataset.k = key; $('pvTo').textContent = 'To: ' + info.to; const ul = $('pvItems'); ul.textContent = ''; info.items.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); }); }
    } else { pv.classList.add('hidden'); pv.dataset.k = ''; }
  }
  function key(code, S) {
    if (!S) return false;
    const m = /^Digit([1-3])$/.exec(code);
    if (m && S.sc === 'ask' && S.lt && EP.dist2(EP.player.x, EP.player.z, S.lt.x, S.lt.z) < 7) { C.act('answer', +m[1] - 1); return true; }
    return false;
  }
  function ltSay(text) { ltTalkT = Math.min(9, 0.7 + text.length * 0.058); EP.fx.subtitle('Lt. Sokolov: ' + text, Math.max(4, ltTalkT + 1)); EP.story.say(text, LT_VOICE, lt ? lt.position.x : null, lt ? lt.position.z : null); }
  function speaker(text, warn) { EP.fx.radio(text); EP.audio.radio(0.4); if (warn) EP.audio.siren(2); }
  // returns true if the effect was handled here
  function fx(type, x, z, S) {
    const L = EP.story.LT, SP = EP.story.SPEAKER;
    if (EP.lab && EP.lab.fx(type, x, z)) return true;
    if (EP.veh && EP.veh.fx(type, x, z)) return true;
    if (EP.ps && EP.ps.fx(type, x, z)) return true;
    if (EP.rb && EP.rb.fx(type, x, z)) return true;
    if (EP.town && EP.town.fx(type, x, z)) return true;
    if (EP.cull && EP.cull.fx(type, x, z)) return true;
    if (EP.d10 && EP.d10.fx(type, x, z)) return true;
    // a person reacts: their own voice, the feeling of the moment
    if (type.indexOf('rx:') === 0) { const q = type.split(':'); if (EP.react) EP.react.speak(EP.game.state, +q[2], +q[3], q[1], x, z); return true; }
    if (type === 'b9clear') { EP.fx.toast('The last of them is down. Back to the window.', 'good', 3500); return true; }
    if (type === 'winatk' || type === 'qzbreach' || type === 'raid' || type.indexOf('breach:') === 0) D.cellFear(EP.game.state);
    if (type === 'hourly') { EP.audio.growl(x, z, 1, 1.1, 1.6); EP.fx.toast('Something is coming at the wire alone.', 'bad', 2600); return true; }
    if (type === 'lab6order' && EP.game.state && EP.game.state.day === 5) { EP.audio.radioBell && EP.audio.radioBell(); EP.fx.radio('Lieutenant Sokolov: The block is full, Post 9. Pick the worst-looking one in there, walk them across to the lab holding cell, and the lab will put them down. Then the table: we learn from every one.'); EP.fx.toast('Take the worst-looking quarantined citizen to the lab holding cell.', 'warn', 6000); return true; }
    if (type === 'lab6order') { EP.audio.radioBell && EP.audio.radioBell(); EP.fx.radio('Sector Command: Post 9, the institute wants one of your quarantined for study. Take one from the block, walk them to the lab holding cell, then dissect what is left. Forty coins.'); return true; }
    if (type === 'lab6take') { EP.audio.door(x, z, true); EP.fx.toast('The citizen comes out of the cell and follows you. Lead them to the research lab, upstairs.', 'warn', 3500); return true; }
    if (type === 'lab6table') { EP.audio.thud(x, z, 0.7); EP.fx.toast('The body is on the dissection table. Power the lab and start the saw.', 'warn', 3200); return true; }
    if (type === 'lab6done') { EP.audio.chime(); EP.fx.toast('The institute has its samples: +40 coins.', 'good', 3000); return true; }
    if (type.indexOf('dutyp:') === 0) { EP.audio.click(1300, 0.08, 0.01); return true; }
    if (type.indexOf('dutydone:') === 0) { const d = DUTY[+type.slice(9)]; EP.audio.chime(); EP.fx.toast('Duty done: ' + (d ? d.name.toLowerCase() : ''), 'good', 2400); return true; }
    if (type === 'dutyall') { EP.audio.radioBell && EP.audio.radioBell(); EP.fx.radio('Sector Command: all daily checks logged. Good work, Post 9. A bonus of ' + DUTY_BONUS + ' coins is paid in.'); EP.fx.toast('+' + DUTY_BONUS + ' coins: all daily checks done', 'good', 3000); EP.audio.buy && EP.audio.buy(); return true; }
    if (type.indexOf('dutymiss:') === 0) { const n = +type.slice(9); EP.fx.toast('Shift over. ' + n + ' daily check' + (n === 1 ? '' : 's') + ' left undone: −' + (n * DUTY_PAY) + ' coins.', 'bad', 4000); return true; }
    if (type === 'esckill') { EP.fx.toast('Marked for KILL: walk the citizen out of the lane gate (west), across the road to the research lab and up to the holding cell.', 'warn', 5200); return true; }
    if (type.indexOf('d8:') === 0) { const r = +type.slice(3); if (r === 1 || r === 8) { EP.audio.siren && EP.audio.siren(2); EP.fx.toast('⚠ WARNING ⚠ A quarantined citizen is turning. Get to the block.', 'bad', 4200); } return true; } // no dice shown, only the warning
    if (type === 'turned') { EP.audio.scream(x, z, 0.9); EP.fx.toast('A quarantined citizen has turned and broken out into the quarantine yard. Go out and put it down.', 'bad', 5200); return true; }
    if (type.indexOf('lt:reply:') === 0) { const a = L.answers[+type.slice(9)]; if (a) ltSay(a.reply); return true; }
    if (type.indexOf('lt:') === 0) { const t = L[type.slice(3)]; if (t) ltSay(t); if (type === 'lt:uvGive') { EP.fx.toast('UV lamp fitted to your flashlight: F for the light, U to switch to UV.', 'good', 5000); EP.audio.click(600, 0.1); } if (type === 'lt:rules') EP.fx.toast('Conditions sheet, rev. 2: vitals now count, 2 points a box. 1–3 pass · 4–6 officer\'s decision · 7–10 quarantine · 11–12 kill.', 'warn', 6000); return true; }
    if (type === 'pack') { EP.audio.growl(x, z, 70, 1.0, 1.6); EP.fx.toast('Five of them, around the blood. Fight!', 'bad', 3500); return true; }
    if (type === 'wave11') { EP.audio.siren(10); EP.audio.sting(); EP.fx.radio('Sector Command: Post 9! A large group is on you from three sides, two big ones with them!'); EP.fx.toast('Fifteen small mutants and two large ones are attacking the base!', 'bad', 5000); return true; }
    if (type === 'wave11dead') { EP.audio.chime(); EP.fx.toast('The attack is over. Bag every body and throw the bags in the dumpster, then back to the window.', 'warn', 5500); return true; }
    if (type === 'wave11clean') { EP.audio.bell(); EP.fx.toast('The yard is clean. Back to work: call the next citizen.', 'good', 3500); return true; }
    if (type === 'ozfight') { EP.audio.sting(); EP.audio.growl(x, z, 38, 1.4, 2.4); setTimeout(() => EP.audio.growl(x - 8, z, 34, 1.4, 2.2), 700); EP.fx.subtitle('Ozerki. Something big is moving in the houses at the top of the street.', 5); EP.fx.toast('Two large mutants! Kill both before you go back.', 'bad', 5000); return true; }
    if (type === 'village') { EP.fx.subtitle('Ozerki is quiet again. Every door hangs open, from the inside.', 6); EP.audio.sting(); EP.fx.toast('Both large ones are down. Return to the lieutenant at the side door.', 'warn', 5000); return true; }
    if (type === 'raid') { speaker(SP.raid, true); EP.fx.toast('A pack of six is coming for the wire!', 'bad', 4000); return true; }
    if (type === 'gridcall') { speaker(SP.grid); EP.fx.toast('New task: restore the grid substation (north-east fork from the east gate).', 'warn', 7000); return true; }
    if (type === 'gridgate') { EP.audio.clunk(); EP.audio.door(x, z, true); EP.fx.toast('The substation gate grinds open. Open the three turbine valves.', 'warn', 3500); return true; }
    if (/^valve\d$/.test(type)) { EP.audio.metal(x, z, 0.5); EP.audio.pour(); EP.fx.toast('Valve ' + (+type.slice(5) + 1) + ' open.', 'good', 1800); return true; }
    if (type === 'rccall') { EP.audio.radio(1.2); EP.fx.radio('Sector Command: Post 9, the Lesnoy-3 relay is dark and the road stays closed until it is back. Throw its five power switches. Take the forest road east from the east gate and turn south at the sign. Mask on.'); EP.fx.toast('New task: power the Lesnoy-3 radio complex (5 switches). The road stays closed until then.', 'warn', 8000); return true; }
    if (type.indexOf('rcsw') === 0) { EP.audio.bigSwitch(true); EP.audio.clunk(); EP.fx.toast('Power switch ' + (+type.slice(4) + 1) + ' thrown.', 'good', 2200); return true; }
    if (type === 'rcspawn') { EP.audio.growl(x, z, 70, 1.2, 1.4); EP.fx.toast('Something is moving between the buildings.', 'bad', 3500); return true; }
    if (type === 'rcon') {
      EP.audio.bigSwitch(true); EP.audio.engine(true); EP.audio.radio(1.5);
      EP.fx.toast('The Lesnoy-3 relay is back on the air. The road is open. +120 coins.', 'good', 6000);
      setTimeout(() => { EP.fx.subtitle('Relay speaker: …Post 9… Post 9… we can see your lights…', 5); EP.audio.whisper(x, z); }, 3500);
      return true;
    }
    if (type === 'gridon') { EP.audio.bigSwitch(true); EP.audio.engine(true); speaker(SP.gridDone); EP.fx.toast('Grid restored: the base now runs without burning fuel. +20 coins' + (EP.game.isCoop && EP.game.isCoop() ? ' to the shared account.' : '.'), 'good', 6000); return true; }
    if (type === 'mail') { speaker(SP.mail); EP.audio.engine(true); setTimeout(() => EP.audio.thud(x, z, 0.8), 900); return true; }
    if (type === 'mailok') { EP.audio.buy(); EP.fx.toast('Sorted correctly. +5 coins.', 'good', 1500); return true; }
    if (type === 'mailbad') { EP.fx.toast('Wrong: that parcel went to the wrong place. Fine deducted.', 'bad', 2500); return true; }
    if (type === 'winatk') { speaker(SP.window, true); EP.audio.scream(x, z, 1); EP.fx.toast('The last citizen is changing at the glass! Pull the shutter lever NOW!', 'bad', 5000); return true; }
    if (type === 'winover') { EP.fx.toast('The big one is gone. Back to the window.', 'good', 2500); return true; }
    if (type === 'escguards') { EP.fx.toast('Two guards come out to walk the citizen to the quarantine block.', '', 3000); return true; }
    if (type === 'escplayer') { EP.fx.toast('No free guards: fetch the citizen yourself. Yard gate, then the lane gate down to the window. E on them.', 'warn', 6000); return true; }
    if (type === 'escfollow') { EP.fx.toast('They follow you. Up the hallway, through the zone gate, into the block and to their cell.', '', 4000); return true; }
    if (type.indexOf('incell') === 0) { EP.audio.door(x, z, false); EP.audio.clang(x, z); if (EP.dist2(EP.player.x, EP.player.z, x, z) < 8) EP.fx.toast('Locked in cell ' + (+type.slice(7) + 1) + '.', 'good', 1800); return true; }
    if (type === 'qgenon') { EP.audio.clunk(); EP.audio.engine(true); EP.fx.toast('Block generator running. Now the two breakers in the power room.', 'good', 3000); return true; }
    if (type === 'qgenoff') { EP.audio.clunk(); EP.audio.engine(false); EP.fx.toast('Block generator off.', 'warn'); return true; }
    if (type === 'qnofuel') { EP.audio.sting(); EP.fx.toast('The block generator ran dry: the block is dark. Pump fuel and pull its lever.', 'bad', 4500); return true; }
    if (type === 'qlowfuel') { EP.fx.toast('Block generator below 20%. Use the fuel pump beside it.', 'warn', 3000); return true; }
    if (type === 'qpump') { EP.audio.pour(); EP.audio.metal(x, z, 0.15); D.pumpT = 0.45; return true; }
    if (type === 'qbopen' || type === 'qbclose') { EP.audio.cabinet(x, z, type === 'qbopen'); return true; }
    if (type === 'qbflip') { EP.audio.lever(x, z, false); return true; }
    if (type === 'qbon') { EP.audio.lever(x, z, true); return true; }
    if (type === 'qbreakers') { EP.audio.bell(); EP.fx.toast('Both block breakers on. Turn on the block radio.', 'good', 2500); return true; }
    if (type === 'qradioon') { EP.audio.radio(0.5); return true; }
    if (type === 'qradiooff') { EP.audio.click(300, 0.1); EP.fx.toast('Block radio off: the block has no power.', 'warn', 2500); return true; }
    if (type === 'qonline') { EP.audio.radio(0.5); EP.audio.bell(); EP.fx.radio('Quarantine block 9 online. Cell locks armed, gates on automatic.'); EP.fx.toast('Quarantine block online: lights, cell locks and automatic gates.', 'good', 4000); return true; }
    if (type === 'slam') { EP.audio.thud(x, z, 1.2); EP.audio.growl(x, z, 34, 1.2, 0.8); return true; }
    if (type === 'roarb') { EP.audio.growl(x, z, 28, 1.5, 1.4); return true; }
    return false;
  }

  // ---- task bar
  function tasks(S, P, ctx) {
    const t = [];
    const add = (done, text) => t.push([done, text]);
    if (!S) return t;
    const lt = ctx.lit, nb = S.br.filter((n) => n >= 3).length;
    if (P.y < -3 && S.ph !== 'dawn' && S.ph !== 'brief') add(false, 'Climb the ladder out of the bunker');
    const rbDark = !!(EP.rb && EP.rb.blackout(S)); // day 3: the line is dead, the post's own power jobs wait
    if (S.ph === 'day' || S.ph === 'brief') {
      if (!rbDark) {
      add(lt, S.grid.done ? 'Base power from the grid' : 'Start the generators (radio tower lever)');
      add(nb === 5, 'Flip the 5 breakers upstairs (' + nb + '/5)');
      add(S.lock[0] && S.lock[1], 'Tune both radios (' + (S.lock[0] + S.lock[1]) + '/2)');
      add(!!S.shift, 'Throw the shift lever by the booth door');
      }
      if (S.ph === 'day') {
        if (S.sc === 'rules' || S.sc === 'rules2' || S.sc === 'rules3') add(false, 'Wait: the lieutenant is changing the conditions');
        if (S.sc === 'uvcall') add(false, 'The lieutenant wants you at the booth door');
        if (S.sc === 'lead') add(false, 'Follow the lieutenant to the south fence door');
        if (S.sc === 'trail') { add(!!S.flags.pack, 'Follow the blood trail (F light, U for UV)'); add((S.pistolTaken & 3) === 3, 'Take the pistols from the two dead guards'); add(false, 'Find where the trail leads (it takes the right fork)'); }
        if (S.sc === 'w11') add(false, 'Kill the mutants attacking the base (' + (S.w11n != null ? S.w11n : (S.flags && S.flags.w11n) || 0) + ' left)');
        if (S.sc === 'w11c') add(false, 'Bag the bodies and throw the bags in the dumpster (' + (S.w11n != null ? S.w11n : (S.flags && S.flags.w11n) || 0) + ' left) · a bag holds three');
        if (S.sc === 'ozfight') add(false, 'Ozerki: kill the two large mutants (' + (2 - (S.ozl != null ? S.ozl : S.flags && S.flags.ozLeft != null ? S.flags.ozLeft : 2)) + '/2)');
        if (S.sc === 'return') add(false, 'Go back to the lieutenant at the side door');
        if (S.sc === 'ask') add(false, 'Answer the lieutenant (keys 1–3)');
        if (S.sc === 'winatk') add(!!S.shutter, 'Drop the shutter over the window!');
        add(S.vi >= S.vcount, 'Check the citizens (' + S.vi + '/' + S.vcount + ')');
        const q = S.qb || { lv: 0, fuel: 0, br: [0, 0], ra: 0 };
        if (!blockOn(S) && !rbDark) {
          add(!!q.lv && q.fuel > 0, 'Block generator: lever' + (q.fuel < 25 ? ' and fuel pump (' + Math.round(q.fuel) + '%)' : '') + ' (west of the block)');
          add(q.br[0] >= 3 && q.br[1] >= 3, 'Block power room: 2 breakers (' + ((q.br[0] >= 3) + (q.br[1] >= 3)) + '/2)');
          add(!!q.ra, 'Block power room: turn on the radio');
        }
        const mine = S.esc.filter((e) => e.st === 'player' || e.st === 'follow');
        if (mine.length) add(false, 'Walk the quarantined citizen to cell ' + (X().cellOf(mine[0].seat >= 0 ? mine[0].seat : 0).c + 1) + (mine.length > 1 ? ' (+' + (mine.length - 1) + ')' : ''));
        if (S.mail.length) { const left = S.mail.filter((p) => p.st !== 'l' && p.st !== 'c').length; add(left === 0, 'Sort the mail: lockers or contraband (' + (S.mail.length - left) + '/' + S.mail.length + ')'); }
        if (EP.days.raidDay(S.day)) add(!!S.flags.raid && !S.monsters.some((m) => !m.home && m.st !== 2), 'Hold off the pack of six');
      }
    }
    if (S.rc && S.rc.q && !S.rc.done) add(false, 'Radio complex: throw the power switches (' + S.rc.sw.filter(Boolean).length + '/5)');
    if (S.grid.q && !S.grid.done) { add(!!S.grid.gate, 'Substation: pull the gate lever'); add(S.grid.v.every(Boolean), 'Substation: open 3 turbine valves (' + S.grid.v.filter(Boolean).length + '/3)'); add(false, 'Substation: throw the master switch'); }
    { const et = EP.veh && EP.veh.expText(S); if (et && S.ph === 'day') add(S.veh.ex >= 7, et); }
    if (EP.ps && S.ph === 'day') EP.ps.tasks(S, add);
    if (EP.rb && S.ph === 'day') EP.rb.tasks(S, add);
    if (EP.town && S.ph === 'day') EP.town.tasks(S, add);
    if (EP.cull) EP.cull.tasks(S, add);
    if (EP.d10) EP.d10.tasks(S, add);
    if (S.sc === 'b9') add(false, 'Kill the eight small mutants and the large one inside the base');
    if (S.lab6 && S.ph === 'day') { add(S.lab6 >= 2, 'Take one quarantined citizen out of the block (yellow marker at the cells)'); add(S.lab6 >= 3, 'Walk them to the holding cell upstairs in the research lab'); add(S.lab6 >= 4, 'Dissect the body and send the samples through the hatch (+40)'); }
    // the three daily checks in one line: how many are done and the next one (red lamps mark them)
    if (S.ph === 'day' && S.duty) { const left = S.duty.k.filter((di) => !DPTS.every((p, i) => p.di !== di || ((S.duty.d >> i) & 1))); const nx = left.length ? DUTY[left[0]] : null;
      add(!left.length, 'Daily checks ' + (3 - left.length) + '/3' + (nx ? ' · next: ' + nx.name.charAt(0).toLowerCase() + nx.name.slice(1) + ' (red lamp)' : ' · all logged')); }
    if (S.ph === 'day' && S.vi >= S.vcount && S.duty && S.duty.k.some((di) => !DPTS.every((p, i) => p.di !== di || ((S.duty.d >> i) & 1)))) add(false, 'Finish the daily checks to end the shift');
    if (S.ph === 'dawn') add(false, 'Sleep through the night in the bunker');
    if (S.cell.length) t.push([null, 'Quarantine block: ' + S.cell.length + ' / ' + CAP + ' held']);
    if (S.qb && S.qb.lv && S.qb.fuel < 20) t.push([null, 'Block generator fuel ' + Math.round(S.qb.fuel) + '%']);
    if (ctx.bodies) t.push([null, ctx.bodies + ' bod' + (ctx.bodies === 1 ? 'y' : 'ies') + (ctx.cubes ? ' and ' + ctx.cubes + ' black cube' + (ctx.cubes === 1 ? '' : 's') : '') + ' to bag (bags in the booth, dumpster by the yard gate)']);
    return t;
  }
  let taskKey = '';
  function renderTasks(S, P, ctx) {
    const list = tasks(S, P, ctx), k = JSON.stringify(list);
    if (k === taskKey) return; taskKey = k;
    const ul = $('taskList'); ul.textContent = '';
    list.forEach(([done, text]) => { const li = document.createElement('li'); li.className = done === null ? 'info' : done ? 'done' : ''; li.textContent = (done === null ? '· ' : done ? '✓ ' : '☐ ') + text; ul.appendChild(li); });
  }
  function clear(scene) { for (const [, v] of escViews) scene.remove(v.m); escViews.clear(); for (const [, m] of cellViews) scene.remove(m); cellViews.clear(); if (lt) lt.visible = false; lastRules = 0; taskKey = ''; }

  D.lid = () => { D.lidT = 1.6; };
  D.modelOf = (day, i) => { const S = EP.game.state; if (!S) return null; const key = S.seed + ':' + day + ':' + i; const ev = escViews.get(key); return (ev && ev.m) || cellViews.get(key) || (EP.cull && EP.cull.modelOf(day, i)) || null; };
  let chatT = 12;
  function cellChatter(S, dt) {
    if (!S || !S.cell || !S.cell.length || !EP.react) return; chatT -= dt; if (chatT > 0) return; chatT = 18 + Math.random() * 22;
    const P = EP.player; let best = null, bd = 5;
    S.cell.forEach((c) => { const st = X().SEATS[Math.max(0, c.seat) % X().SEATS.length], d = EP.dist2(P.x, P.z, st[0], st[1]); if (d < bd) { bd = d; best = [c, st]; } });
    if (best) EP.react.speak(S, best[0].day, best[0].i, 'cellidle', best[1][0], best[1][1]);
  }
  D.cellFear = (S) => {
    if (!S || !S.cell || !S.cell.length || !EP.react) return; const P = EP.player; let best = null, bd = 30;
    S.cell.forEach((c) => { const st = X().SEATS[Math.max(0, c.seat) % X().SEATS.length], d = EP.dist2(P.x, P.z, st[0], st[1]); if (d < bd) { bd = d; best = [c, st]; } });
    if (best) setTimeout(() => EP.react.speak(S, best[0].day, best[0].i, 'fear', best[1][0], best[1][1]), 900);
  };
  D.checksLeft = (w) => (w && w.duty ? w.duty.k.filter((di) => !dutyDone(w, di)).length : 0);
  Object.assign(D, { blockOn, init, bind, onPhase, nightBreakouts, beforeDecide, onDecide, tick, buzzBlocked, action, pack, unpack, bindClient, apply, key, fx, renderTasks, clear, freeSeat });
  EP.director = D;
})(window.EP);
