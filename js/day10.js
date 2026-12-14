/* Day 10: the mega comes through the wall.
   - Ten citizens. The first is quarantined, the second barely passes, the third is quarantined: while the guards are
     taking that one to the block the sirens go and the mega mutant smashes through the back concrete wall.
   - In the base it cannot die: every hit counts, and at 600 it breaks off and runs for the forest east of the motor
     pool. The lieutenant orders the chase: take a jeep. Three AI jeeps ride with you: two guard jeeps whose .50s
     clear the small ones (a big swarm overwhelms one of them on the way), and one that keeps right beside you.
   - On the chase the mega has 2500 health and can be killed. Then two quarantine-block guards drive out in two more
     jeeps: one opens his door, steps out, ties a rope round the carcass and they drag it back. The jeep that rode
     beside you leads you home.
   - Home: every guard in the main base is dead, five fences are breached, a burnt-out jeep sits in the middle of the
     yard (hold E, then three small jobs to clear it), mutant corpses everywhere, and a dead dog for every dog you had.
     The mail truck brings twenty parcels, thirteen of them contraband. With the wreck cleared and the mail sorted the
     window opens again for the last seven. */
(function (EP) {
  'use strict';
  const D = {};
  let A = null, C = null, R = null;
  const FLEE = [[8, -18.5], [8, -28], [30, -30], [50, -27], [60, -17]];
  const BREACH = [8, -22], WRECK = [-2, 2], MEGA_IN = 600, MEGA_HP = 2500, AJ_HP = 300, PARK = [70, -15];
  const ROUTE = () => EP.veh.ROUTE;
  const fresh = () => ({ s: 0, t: 0, st: 0, br: 0, wk: 0, mid: 0, dmg: 0, mc: null, aj: [], tg: null, dg: [], dd: [], wp: 0, wave: 0, sw: 0, ap: 0, mail: 0 });
  D.ensure = (w) => { if (!w.d10) w.d10 = fresh(); return w.d10; };
  D.bind = (api) => { A = api; };
  D.on = (w) => w.day === 10;
  D.onMission = (w) => !!(w.d10 && w.day === 10 && w.d10.s >= 3 && w.d10.s <= 7);
  D.onBrief = (w) => { w.d10 = fresh(); };
  D.holdDay = (w) => !!(w.day === 10 && w.d10 && w.d10.s > 0 && w.d10.s < 9);
  D.buzzBlocked = (w) => (w.day === 10 && w.d10 && w.d10.s > 0 && w.d10.s < 9 ? 'd10' : null);
  const near = (x, z, a, b, r) => EP.dist2(x, z, a, b) < r;
  const inYard = (x, z) => x > -28.5 && x < 26 && z > -22 && z < 22;
  const inPool = (x, z) => x > 26 && x < 47.4 && z > -21.6 && z < -3;

  // ---------------------------------------------------------------- host
  function aj(d, k) { return d.aj[k]; }
  function mkAj(x, z, ry, role) { return { x, z, ry, hp: AJ_HP, dead: 0, gy: 0, f: 0, cd: 0, spd: 0, role, stall: 0 }; }
  function driveTo(j, tx, tz, maxSpd, dt) {
    const dx = tx - j.x, dz = tz - j.z, d = Math.hypot(dx, dz);
    j.spd = EP.damp(j.spd, d > 2.5 ? Math.min(maxSpd, d * 1.2) : 0, 1.6, dt);
    if (d > 0.6) j.ry = EP.angLerp(j.ry, Math.atan2(dx, dz), Math.min(1, dt * 2.2));
    j.x += Math.sin(j.ry) * j.spd * dt; j.z += Math.cos(j.ry) * j.spd * dt;
    return d;
  }
  function routeAt(i) { const r = ROUTE(); return r[EP.clamp(i, 0, r.length - 1)]; }
  function followRoute(j, back, maxSpd, dt, stopAt) {
    const r = ROUTE();
    if (j.wp == null) { let bi = 0, bd = 1e9; r.forEach((p, i) => { const q = EP.dist2(j.x, j.z, p[0], p[1]); if (q < bd) { bd = q; bi = i; } }); j.wp = bi; }
    const tgt = stopAt && (back ? j.wp <= stopAt.i : j.wp >= stopAt.i) ? stopAt.p : r[j.wp];
    const d = driveTo(j, tgt[0], tgt[1], maxSpd, dt);
    if (tgt === r[j.wp] && d < 4) j.wp = EP.clamp(j.wp + (back ? -1 : 1), 0, r.length - 1);
    return d;
  }
  function gun(w, j, dt) {
    j.cd -= dt; j.f = 0; if (j.dead) return;
    let tg = null, td = 44;
    for (const m of w.monsters) { if (m.st === 2 || m.gone || m.t === 'mega') continue; const q = EP.dist2(m.x, m.z, j.x, j.z); if (q < td) { td = q; tg = m; } }
    if (!tg) { j.gy = EP.angLerp(j.gy, 0, Math.min(1, dt * 2)); return; }
    const want = Math.atan2(tg.x - j.x, tg.z - j.z) - j.ry, diff = Math.atan2(Math.sin(want - j.gy), Math.cos(want - j.gy));
    j.gy += EP.clamp(diff, -2.8 * dt, 2.8 * dt);
    if (Math.abs(diff) > 0.3) return;
    j.f = 1; if (j.cd > 0) return; j.cd = 0.16;
    if (Math.random() < 0.7) { tg.hp -= 9; if (tg.hp <= 0 && tg.st !== 2) { tg.st = 2; tg.dead = 0; w.money += Math.ceil(EP.monsters.TYPES[tg.t].bounty / 2); w.st[2]++; A.fx('kill:' + tg.t, tg.x, tg.z); } }
  }
  function playerJeeps(w) { const vs = EP.veh.ensure(w); return vs.j.filter((j) => j.hp > 0 && (j.dr || j.gn)); }
  function nearestPlayer(w, x, z) {
    let best = null, bd = 1e9;
    playerJeeps(w).forEach((j) => { const q = EP.dist2(j.x, j.z, x, z); if (q < bd) { bd = q; best = j; } });
    A.players().forEach((p) => { if (!p.alive || p.vh) return; const q = EP.dist2(p.x, p.z, x, z); if (q < bd) { bd = q; best = p; } });
    return best ? { x: best.x, z: best.z, d: bd } : null;
  }
  const igCost = (w, k, id) => 5 + (EP.hash(w.seed, 'ig', k, id) % 8);
  // the base as you find it when you get back (done while nobody is there to watch)
  function wreckBase(w, d) {
    if (d.ap) return; d.ap = 1;
    d.dg = w.guards.slice(0, 8).map((g, k) => [g.x || (-10 + k * 4), g.z || (k * 3 - 8), (g.id * 1.7) % 6.28]);
    w.guards = [];
    const kx = EP.worldExtra.KENNEL;
    d.dd = w.pets.map((p, k) => [kx[0] - 2.5 + k * 1.3, kx[1] - 1.2 - (k % 2) * 0.8, p.col]);
    w.pets = [];
    // five fence panels torn open (the cheapest ones for the integrity count, so the post is not lost on the spot)
    const segs = EP.world.segments.filter((sg) => sg.kind !== 'window' && sg.kind !== 'gate' && inYard(sg.x * 0.98, sg.z * 0.98)).map((sg) => sg.i);
    segs.sort((a, b) => igCost(w, 'w', a) - igCost(w, 'w', b));
    segs.slice(0, 5).forEach((i) => { if (w.fence) w.fence[i] = 0; });
    // dead mutants across the yard
    w.bodies = w.bodies || []; w.bid = w.bid || 1;
    [[-6, 8], [3, 12], [12, 4], [-14, -4], [16, -10], [-2, -14]].forEach(([x, z], k) => {
      while (igCost(w, 'b', w.bid) > 7) w.bid++;
      w.bodies.push({ id: w.bid++, k: 0, t: EP.monsters.TYPES.mutant.i, x, z, ry: k * 1.3, pu: 0 });
    });
    while (w.bodies.length > 48) w.bodies.shift();
    d.wk = 1;
  }
  /* only the second guard jeep can be swarmed and destroyed: the lead guard jeep and the one beside you always make it */
  D.targets = (w, list) => { const d = w.d10; if (!d || w.day !== 10) return; d.aj.forEach((j, k) => { if (j && !j.dead && j.role === 'a2') list.push({ peer: 'aj' + k, x: j.x, z: j.z, alive: true }); }); };
  D.hitJeep = (w, id, dmg) => { const d = w.d10, j = d && d.aj[+id.slice(2)]; if (!j || j.dead || j.role !== 'a2') return; j.hp -= dmg; };

  D.tick = (w, dt) => {
    if (w.day !== 10 || !A) return;
    const d = D.ensure(w), vs = EP.veh.ensure(w);
    d.st += dt;
    const mega = d.mid && w.monsters.find((m) => m.id === d.mid);
    // 0: the window works as normal until the third citizen is on the way to the block
    if (d.s === 0) {
      if (w.ph !== 'day' || w.vi < 3 || w.vs !== 'none') return;
      const e = (w.esc || []).find((q) => q.day === 10 && q.i === 2);
      d.t += dt;
      if (d.t > (e ? 6 : 3)) {
        d.s = 1; d.st = 0; d.br = 1;
        const m = EP.monsters.spawn(w, 'mega', BREACH[0], BREACH[1] - 5, { rc: 0 }); m.expd = 1; m.ry = 0; d.mid = m.id; d.dmg = 0;
        A.fx('d10breach', BREACH[0], BREACH[1]);
      }
      return;
    }
    // 1: through the wall
    if (d.s === 1) {
      if (mega) { const dz = BREACH[1] + 4 - mega.z; mega.z += Math.sign(dz) * Math.min(Math.abs(dz), 4 * dt); mega.moving = 1; mega.ry = 0; }
      if (d.st > 3.2) { d.s = 2; d.st = 0; if (mega) { mega.expd = 0; mega.moving = 0; } A.fx('d10fight', 0, 0); }
      return;
    }
    // 2: it cannot die in the base: count every hit, top it back up
    if (d.s === 2) {
      if (!mega) { d.s = 3; return; }
      const MHP = EP.monsters.TYPES.mega.hp; if (mega.hp < MHP) { d.dmg += MHP - Math.max(-500, mega.hp); mega.hp = MHP; }
      if (d.dmg >= MEGA_IN) {
        d.s = 3; d.st = 0; mega.expd = 1; mega.fi = 0; mega.flee = 0; mega.hp = MHP;
        d.aj = [mkAj(56, -12.6, Math.PI / 2, 'a1'), mkAj(52, -9.6, Math.PI / 2, 'a2'), mkAj(40, -11.2, Math.PI / 2, 'a3')];
        vs.g = 1; A.fx('mpgateopen', EP.veh.GATE.x, -12.5); A.fx('d10flee', mega.x, mega.z);
      }
      return;
    }
    // 3: it runs out through the hole and round to the forest road; waits there for the jeeps
    if (d.s === 3) {
      if (mega) {
        mega.fi = mega.fi || 0; const p = FLEE[Math.min(mega.fi, FLEE.length - 1)], dx = p[0] - mega.x, dz = p[1] - mega.z, dd = Math.hypot(dx, dz);
        if (dd > 1) { const sp = Math.min(dd, 8.5 * dt); mega.x += dx / dd * sp; mega.z += dz / dd * sp; mega.ry = Math.atan2(dx, dz); mega.moving = 1; mega.gallop = 1; } else if (mega.fi < FLEE.length - 1) mega.fi++; else { mega.moving = 0; mega.gallop = 0; }
        const out = playerJeeps(w).some((j) => j.x > EP.veh.GATE.x + 1) || A.players().some((p) => p.alive && p.x > EP.veh.GATE.x + 3);
        if (out && mega.fi >= FLEE.length - 1) { d.s = 4; d.st = 0; mega.hp = MEGA_HP; mega.wp = 1; A.fx('d10chase', mega.x, mega.z); }
      } else d.s = 4;
      return;
    }
    // 4-5: the chase
    if (d.s === 4 || d.s === 5) {
      if (!mega || mega.hp <= 0 || mega.st === 2) {
        const mx = mega ? mega.x : routeAt(ROUTE().length - 1)[0], mz = mega ? mega.z : routeAt(ROUTE().length - 1)[1];
        if (mega) w.monsters = w.monsters.filter((m) => m !== mega);
        d.mc = [mx, mz, mega ? mega.ry || 0 : 0]; d.mid = 0; d.s = 6; d.st = 0; d.tg = null;
        d.aj[3] = mkAj(EP.veh.GATE.x + 4, -12.6, Math.PI / 2, 'tow'); d.aj[4] = mkAj(EP.veh.GATE.x + 4, -9.4, Math.PI / 2, 'tow');
        A.fx('d10dead', mx, mz); return;
      }
      const a1 = aj(d, 0);
      if (d.s === 4 && d.pn === 1) {
        /* it turns round on the lead Humvee, closes in, rears up and punches it flat */
        d.pt = (d.pt || 0) + dt; mega.gallop = 0;
        if (!a1 || a1.dead) { d.pn = 2; }
        else {
          const dx = a1.x - mega.x, dz = a1.z - mega.z, dd = Math.hypot(dx, dz); mega.ry = Math.atan2(dx, dz);
          if (!d.pw && dd > 4.2) { const sp = Math.min(dd - 4.0, 9 * dt); mega.x += dx / dd * sp; mega.z += dz / dd * sp; mega.moving = 1; }
          else { mega.moving = 0; if (!d.pw) { d.pw = d.pt; A.fx('d10wind', mega.id, 0); } if (d.pt - d.pw > 1.25) { a1.hp = 0; a1.punched = 1; d.pn = 2; } }
          if (d.pt > 12) { a1.hp = 0; a1.punched = 1; d.pn = 2; }
        }
      } else if (d.s === 4) {
        if (!d.pn && mega.wp >= 6 && a1 && !a1.dead) { d.pn = 1; d.pt = 0; d.pw = 0; A.fx('d10turn', mega.x, mega.z); }
        const r = ROUTE(), np = nearestPlayer(w, mega.x, mega.z), dj = np ? Math.sqrt(np.d) : 99;
        const p = r[Math.min(mega.wp, r.length - 1)], dx = p[0] - mega.x, dz = p[1] - mega.z, dd = Math.hypot(dx, dz);
        const sp = dj > 42 ? 2.5 : dj < 20 ? 11 : 8.5;
        if (dd > 1.5) { mega.x += dx / dd * sp * dt; mega.z += dz / dd * sp * dt; mega.ry = Math.atan2(dx, dz); mega.moving = 1; mega.gallop = sp > 6 ? 1 : 0; }
        else if (mega.wp < r.length - 1) {
          mega.wp++;
          // the small ones come out of the trees as it passes; the big swarm falls on the second guard jeep
          if ([2, 3, 5, 6, 7].indexOf(mega.wp) >= 0 && !(d.wave & (1 << mega.wp))) { d.wave |= 1 << mega.wp; const q = r[mega.wp - 1]; for (let k = 0; k < 4; k++) { const a = k * 1.6 + mega.wp; EP.monsters.spawn(w, k % 2 ? 'brood' : 'mutant', q[0] + Math.cos(a) * 14, q[1] + Math.sin(a) * 14, { rc: 0 }); } /* deep in the redwoods the large ones step out from between the trunks too */ if (mega.wp >= 5) { const sd = mega.wp % 2 ? 1 : -1; EP.monsters.spawn(w, 'hulk', q[0] + sd * 15, q[1] - 6, { rc: 0 }); } }
        } else { d.s = 5; d.st = 0; mega.expd = 0; mega.moving = 0; A.fx('d10stand', mega.x, mega.z); }
        const a2 = aj(d, 1);
        if (a2 && !a2.dead && !d.sw && mega.wp >= 4) { d.sw = 1; a2.stall = 1; for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; EP.monsters.spawn(w, 'brood', a2.x + Math.cos(a) * 9, a2.z + Math.sin(a) * 9, { rc: 0 }); } A.fx('d10swarm', a2.x, a2.z); }
      }
    }
    // the AI jeeps
    const mx = mega ? mega.x : d.mc ? d.mc[0] : 60, mz = mega ? mega.z : d.mc ? d.mc[1] : -17;
    d.aj.forEach((j, k) => {
      if (!j) return;
      if (j.dead) { j.spd = 0; j.f = 0; return; }
      if (j.hp <= 0) { j.dead = 1; j.spd = 0; A.fx((j.punched ? 'd10punchboom:' : 'd10ajboom:') + k, j.x, j.z); return; }
      if (j.role === 'a1' || j.role === 'a2') {
        if (j.role === 'a1' && d.pn === 1 && mega) { driveTo(j, mega.x - Math.sin(mega.ry) * -5, mega.z - Math.cos(mega.ry) * -5, 7, dt); }
        else if (d.s >= 4 && d.s <= 5 && !j.stall) { const off = j.role === 'a1' ? 3.5 : -3.5, back = 14 + (j.role === 'a2' ? 6 : 0); const tx = mx - Math.sin(mega ? mega.ry : 0) * back + Math.cos(mega ? mega.ry : 0) * off, tz = mz - Math.cos(mega ? mega.ry : 0) * back - Math.sin(mega ? mega.ry : 0) * off; driveTo(j, tx, tz, 12, dt); }
        else if (d.s >= 6) { j.wp = j.wp == null ? null : j.wp; followRoute(j, true, 9, dt, { i: 0, p: [PARK[0] + 4 + (j.role === 'a1' ? 0 : 4), PARK[1] - 6] }); }
        else j.spd = EP.damp(j.spd, 0, 2, dt);
        gun(w, j, dt);
        // the stalled one: the swarm tears it apart
        if (j.stall) { j.stT = (j.stT || 0) + dt; const n = w.monsters.filter((m) => m.st !== 2 && near(m.x, m.z, j.x, j.z, 3.2)).length; if (n >= 3 || j.stT > 12) j.doom = 1; if (j.doom) j.hp -= 32 * dt; }
      } else if (j.role === 'a3') {
        if (d.s >= 4 && d.s <= 5) {
          // right beside the player's jeep
          const pj = playerJeeps(w)[0];
          if (pj) { const ry = pj.ry || 0, tx = pj.x + Math.cos(ry) * 4.5, tz = pj.z - Math.sin(ry) * 4.5; driveTo(j, tx + Math.sin(ry) * 1.5, tz + Math.cos(ry) * 1.5, 15, dt); }
        } else if (d.s >= 6 && d.s <= 7) {
          // heads home on its own; the flare trail is what shows you the way
          if (j.x < EP.veh.GATE.x + 3) driveTo(j, 34, -12.4, 7, dt);
          else followRoute(j, true, 9, dt, { i: 0, p: [EP.veh.GATE.x - 4, -12.6] });
        } else j.spd = EP.damp(j.spd, 0, 2, dt);
        gun(w, j, dt);
      } else if (j.role === 'tow') {
        const lead = k === 3;
        if (d.s === 6 && d.mc) {
          // out to the carcass: stop a little short of it
          const r = ROUTE(); let ci = 0, cd = 1e9; r.forEach((p, i) => { const q = EP.dist2(p[0], p[1], d.mc[0], d.mc[1]); if (q < cd) { cd = q; ci = i; } });
          const stop = [d.mc[0] - 9 + (lead ? 0 : -1), d.mc[1] + (lead ? 2.2 : -2.2)];
          const dist = followRoute(j, false, 13, dt, { i: Math.max(0, ci - 1), p: stop });
          if (lead && dist < 3 && EP.dist2(j.x, j.z, stop[0], stop[1]) < 3.5 && !d.tg) { d.tg = { x: j.x - Math.cos(j.ry) * 1.1, z: j.z + Math.sin(j.ry) * 1.1, ph: 1, t: 0 }; A.fx('d10door', j.x, j.z); }
        } else if (d.s === 7) {
          followRoute(j, true, 6, dt, { i: 0, p: [PARK[0] + (lead ? 0 : 0.5), PARK[1] + (lead ? 2.4 : -2.4)] });
        } else j.spd = EP.damp(j.spd, 0, 2, dt);
      }
    });
    // the rope: the lead tow guard steps out, walks to the carcass, ties on, walks back
    if (d.s === 6 && d.tg && d.mc) {
      const g = d.tg, t1 = aj(d, 3); g.t += dt;
      if (g.ph === 1) { const tx = d.mc[0] - 2.4, tz = d.mc[1], dd = Math.hypot(tx - g.x, tz - g.z); if (dd > 0.3) { g.x += (tx - g.x) / dd * Math.min(dd, 1.6 * dt); g.z += (tz - g.z) / dd * Math.min(dd, 1.6 * dt); } else { g.ph = 2; g.t = 0; A.fx('d10tie', g.x, g.z); } }
      else if (g.ph === 2) { if (g.t > 2.2) { g.ph = 3; g.t = 0; } }
      else if (g.ph === 3 && t1) { const tx = t1.x - Math.cos(t1.ry) * 1.1, tz = t1.z + Math.sin(t1.ry) * 1.1, dd = Math.hypot(tx - g.x, tz - g.z); if (dd > 0.3) { g.x += (tx - g.x) / dd * Math.min(dd, 1.6 * dt); g.z += (tz - g.z) / dd * Math.min(dd, 1.6 * dt); } else { d.tg = null; d.s = 7; d.st = 0; d.aj.forEach((j) => { if (j) j.wp = null; }); A.fx('d10rope', g.x, g.z); } }
    }
    // the carcass drags along behind the two tow jeeps
    if (d.s === 7 && d.mc) {
      const t1 = aj(d, 3), t2 = aj(d, 4);
      if (t1 && t2) {
        /* it slides along the tracks the jeeps made, about nine metres behind them */
        const cx = (t1.x + t2.x) / 2, cz = (t1.z + t2.z) / 2; d.trail = d.trail || [[d.mc[0], d.mc[1]]];
        const last = d.trail[d.trail.length - 1]; if (EP.dist2(cx, cz, last[0], last[1]) > 1) { d.trail.push([cx, cz]); if (d.trail.length > 40) d.trail.shift(); }
        let acc = 0, tgt = d.trail[0];
        for (let i = d.trail.length - 1; i > 0; i--) { acc += EP.dist2(d.trail[i][0], d.trail[i][1], d.trail[i - 1][0], d.trail[i - 1][1]); if (acc >= 9) { tgt = d.trail[i - 1]; break; } }
        const mvx = tgt[0] - d.mc[0], mvz = tgt[1] - d.mc[1];
        if (Math.hypot(mvx, mvz) > 0.05) { d.mc[0] = EP.damp(d.mc[0], tgt[0], 3, dt); d.mc[1] = EP.damp(d.mc[1], tgt[1], 3, dt); d.mc[2] = EP.angLerp(d.mc[2], Math.atan2(-mvx, -mvz), Math.min(1, dt)); }
      }
    }
    // the base is wrecked while you are all away
    if (d.s >= 6 && !d.ap && !A.players().some((p) => p.alive && (inYard(p.x, p.z) || p.ug))) wreckBase(w, d);
    // home
    if (d.s === 7 && A.players().some((p) => p.alive && (inPool(p.x, p.z) || inYard(p.x, p.z)))) {
      wreckBase(w, d); d.s = 8; d.st = 0;
      w.mail = EP.story.mailFor(w.seed, 10).map((p) => ({ id: p.id, st: 'g' })); w.mailT = 9; A.fx('mail', 26, 8);
      A.fx('d10home', 0, 0);
    }
    if (d.s === 8) {
      const sorted = w.mail.length && w.mail.every((p) => p.st === 'l' || p.st === 'c');
      if (!d.wk && sorted) { d.s = 9; d.st = 0; d.aj = []; A.fx('d10open', 0, 0); }
    }
  };
  D.action = (w, peer, a) => {
    const d = D.ensure(w);
    if (a[2] === 'wreck' && d.wk && d.s >= 8) { d.wk = 0; A.fx('d10wreckgone', WRECK[0], WRECK[1]); }
  };
  // ---------------------------------------------------------------- sync
  const r1 = (v) => Math.round(v * 10);
  D.pack = (w) => {
    const d = w.d10; if (!d || w.day !== 10 || !d.s) return 0;
    return [d.s, d.br, d.wk, d.mc ? [r1(d.mc[0]), r1(d.mc[1]), Math.round(d.mc[2] * 100)] : 0,
      d.s <= 8 ? d.aj.map((j) => (j ? [r1(j.x), r1(j.z), Math.round(j.ry * 100), (j.dead ? 1 : 0) + (j.f ? 2 : 0), Math.round(j.gy * 100)] : 0)) : 0,
      d.tg ? [r1(d.tg.x), r1(d.tg.z), d.tg.ph] : 0,
      d.dg.flatMap((q) => [r1(q[0]), r1(q[1]), Math.round(q[2] * 10)]), d.dd.flatMap((q) => [r1(q[0]), r1(q[1]), q[2]])];
  };
  D.unpack = (k) => {
    if (!Array.isArray(k)) return null;
    const o = { s: k[0], br: k[1], wk: k[2], mc: Array.isArray(k[3]) ? [k[3][0] / 10, k[3][1] / 10, k[3][2] / 100] : null, aj: [], tg: Array.isArray(k[5]) ? { x: k[5][0] / 10, z: k[5][1] / 10, ph: k[5][2] } : null, dg: [], dd: [] };
    (Array.isArray(k[4]) ? k[4] : []).forEach((q, i) => { o.aj[i] = Array.isArray(q) ? { x: q[0] / 10, z: q[1] / 10, ry: q[2] / 100, dead: q[3] & 1, f: q[3] & 2, gy: q[4] / 100 } : null; });
    const g = k[6] || []; for (let i = 0; i + 2 < g.length; i += 3) o.dg.push([g[i] / 10, g[i + 1] / 10, g[i + 2] / 10]);
    const dd = k[7] || []; for (let i = 0; i + 2 < dd.length; i += 3) o.dd.push([dd[i] / 10, dd[i + 1] / 10, dd[i + 2]]);
    return o;
  };

  // ---------------------------------------------------------------- client
  D.bindClient = (c) => { C = c; };
  const S = () => (C ? C.S() : null); const St0 = S;
  D.follow = (St, v) => {
    const d = St && St.d10; if (!d || St.day !== 10) return null;
    if (d.s === 4 || d.s === 5) { const m = (St.monsters || []).find((q) => q.t === 'mega' && q.st !== 2); if (m) { const dx = m.x - v.x, dz = m.z - v.z, dd = Math.hypot(dx, dz) || 1; return [m.x - dx / dd * 16, m.z - dz / dd * 16]; } }
    if (d.s === 6 || d.s === 7) { const r = ROUTE(); let bi = 0, bd = 1e9; r.forEach((q, i) => { const dd = EP.dist2(q[0], q[1], v.x, v.z); if (dd < bd) { bd = dd; bi = i; } }); if (v.x < EP.veh.GATE.x + 2) return [36, -12.6]; return bi > 0 ? r[bi - 1] : [EP.veh.GATE.x - 4, -12.6]; }
    return null;
  };
  D.build = (Aw) => {
    const W = EP.world, scene = W.scene; R = { aj: [], dg: [], dd: [], seen: 0 };
    // rubble where the wall was
    const conc = new THREE.MeshStandardMaterial({ color: 0x86857c, map: EP.tex.make('concrete'), roughness: 1 }), rebar = new THREE.MeshStandardMaterial({ color: 0x5a3a2a, metalness: 0.5, roughness: 0.6 });
    const rub = new THREE.Group(); rub.visible = false; scene.add(rub); R.rubble = rub;
    const rng = EP.RNG(1010);
    [[4.6, 1.1, 0.25, 0, 0.0], [11.4, 1.4, -0.3, 0, 0.0]].forEach(([x, h, rz]) => { const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, h, 0.5), conc); st.position.set(x, h / 2, -22); st.rotation.z = rz; rub.add(st); });
    for (let k = 0; k < 3; k++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.6 + k * 0.4), conc); sl.position.set(6 + k * 2.1, 0.3 + k * 0.1, -19.5 + k * 0.8); sl.rotation.set(0.15 * k, k * 0.7, 0.35 - k * 0.2); rub.add(sl); }
    for (let k = 0; k < 26; k++) { const s = rng.range(0.15, 0.55), c = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), conc); c.position.set(rng.range(3.5, 12.5), s * 0.5, rng.range(-23.5, -15)); c.rotation.set(rng.next() * 3, rng.next() * 3, 0); rub.add(c); }
    for (let k = 0; k < 6; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, rng.range(0.8, 1.6), 4), rebar); b.position.set(4.7 + (k % 2) * 6.6, 1.2, -22); b.rotation.z = rng.range(-0.8, 0.8); rub.add(b); }
    // the burnt-out jeep in the middle of the yard
    R.wreck = EP.veh.jeepModel(false); R.wreck.position.set(WRECK[0], 0, WRECK[1]); R.wreck.rotation.y = 0.6; R.wreck.visible = false; scene.add(R.wreck); R.wreckCol = Aw.addCol(WRECK[0] - 1.6, WRECK[0] + 1.6, WRECK[1] - 1.9, WRECK[1] + 1.9, 'furn'); R.wreckCol.on = false;
    { const u = R.wreck.userData; u.fire.visible = true; u.body.rotation.z = 0.12; u.body.position.y = -0.12; u.tur.rotation.y = 1.2;
      const firePart = new Set(); u.fire.traverse((o) => firePart.add(o)); const burnt = new THREE.MeshStandardMaterial({ color: 0x2a231c, roughness: 1, metalness: 0.1 }), ash = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 1 });
      R.wreck.traverse((o) => { if (o.isMesh && !firePart.has(o) && o !== u.flash) o.material = o.geometry.type === 'CylinderGeometry' ? ash : burnt; }); }
    Aw.interact.push({ id: 'd10wreck', x: WRECK[0], y: 1.0, z: WRECK[1], r: 3.4, hit: [1.2, 0.8], hold: true, cond: () => { const s = S(); return !!(s && s.d10 && s.d10.wk && s.d10.s >= 8); }, label: () => 'Clear the burnt-out jeep (hold E, then three jobs)', use: () => openPuzzle() });
    R.rope = [0, 1].map(() => { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]); const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xc8b88a })); l.frustumCulled = false; l.visible = false; scene.add(l); return l; });
  };
  function guardModel() { return EP.human.build({ coat: 0x4a5a3a, pants: 0x3a4030, trim: 0x4a5a3a, buttons: 0x8a8a6a, hat: 'ushanka', stubble: true, skin: 0xd8a888, hair: 0x2a2018, name: '' }); }
  function ajView(k, tow) {
    if (R.aj[k]) return R.aj[k];
    const m = EP.veh.jeepModel(true), u = m.userData, scene = EP.world.scene; scene.add(m);
    const dr = guardModel(); dr.scale.setScalar(0.95); EP.veh.seatPose(dr); dr.position.set(-0.45, 0.2, -0.05); u.body.add(dr);
    let gn = null; if (!tow) { gn = guardModel(); gn.scale.setScalar(0.95); gn.position.set(0, -1.0, -0.42); u.tur.add(gn); } else u.tur.visible = false;
    let door = null; if (tow) { door = new THREE.Group(); door.position.set(-1.08, 1.56, 0.62); u.body.add(door); const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 0.6), m.userData.body.children[1].material); p.position.z = -0.3; door.add(p); }
    const v = { m, u, dr, gn, door, fT: 0, boom: 0 }; R.aj[k] = v; return v;
  }
  /* the flare trail home: road flares every few metres from the kill site, back down the forest road to the vehicle
     gate and into the motor pool, with painted arrows pointing home; they light up one after another from the kill */
  function buildTrail(from) {
    const scene = EP.world.scene, r = ROUTE(), G = EP.veh.GATE; let bi = 0, bd = 1e9;
    r.forEach((q, i) => { const dd = EP.dist2(q[0], q[1], from[0], from[1]); if (dd < bd) { bd = dd; bi = i; } });
    const pts = [from].concat(r.slice(0, bi + 1).reverse()).concat([[G.x + 1.5, -12.6], [G.x - 3, -12.6], [36, -12.6]]);
    const g = new THREE.Group(); scene.add(g);
    const stick = new THREE.MeshStandardMaterial({ color: 0x5a1a10, emissive: 0xff3010, emissiveIntensity: 1.6 }), glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,120,60,1)'); gr.addColorStop(0.35, 'rgba(255,60,20,0.55)'); gr.addColorStop(1, 'rgba(255,40,10,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return t; })();
    const smokeM = new THREE.MeshBasicMaterial({ color: 0xff5030, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
    const arrowM = new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false });
    const arrowG = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, 0.9), new THREE.Vector2(0.6, 0.1), new THREE.Vector2(0.25, 0.1), new THREE.Vector2(0.25, -0.8), new THREE.Vector2(-0.25, -0.8), new THREE.Vector2(-0.25, 0.1), new THREE.Vector2(-0.6, 0.1)]));
    const flares = []; let acc = 0, n = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
      for (let t = acc; t < len; t += 5) {
        const x = ax + (bx - ax) * t / len, z = az + (bz - az) * t / len, sd = n % 2 ? 1.8 : -1.8, fx = x + Math.cos(ang) * sd, fz = z - Math.sin(ang) * sd;
        const f = new THREE.Group(); f.position.set(fx, 0, fz); f.visible = false; g.add(f);
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.28, 6), stick); st.position.y = 0.14; st.rotation.z = 0.25; f.add(st);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.y = 0.32; sp.scale.setScalar(1.9); f.add(sp);
        if (n % 2 === 0) { const sm = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 2.6, 8, 1, true), smokeM); sm.position.y = 1.5; f.add(sm); } /* a lit plume of red smoke that shows through the fog */
        if (n % 3 === 1) { const ar = new THREE.Mesh(arrowG, arrowM); ar.rotation.x = -Math.PI / 2; ar.rotation.z = Math.PI - ang; ar.position.set(x, 0.04, z); ar.visible = false; g.add(ar); flares.push({ g: ar, sp: null, k: n }); }
        flares.push({ g: f, sp, k: n }); n++;
      }
      acc = (acc + 5 - (len % 5)) % 5;
    }
    const lights = [0, 1, 2].map(() => { const L = new THREE.PointLight(0xff4a20, 0, 14, 2); scene.add(L); return L; });
    return { g, flares, lights, t: 0, n };
  }
  let tgModel = null;
  D.update = (St, dt) => {
    if (!R) return;
    const d = St && St.day === 10 ? St.d10 : null, W = EP.world;
    if (d && d.mc && (d.s === 6 || d.s === 7)) {
      if (!R.trail) R.trail = buildTrail([d.mc[0], d.mc[1]]);
      const T = R.trail; T.t += dt; const now = performance.now() / 1000, P = EP.player;
      T.flares.forEach((f) => { const on = T.t > 0.6 + f.k * 0.06; f.g.visible = on; if (on && f.sp) f.sp.material.opacity = 0.75 + Math.sin(now * 13 + f.k * 1.7) * 0.15 + Math.sin(now * 31 + f.k) * 0.08; });
      const near = T.flares.filter((f) => f.sp && f.g.visible).map((f) => [f, (f.g.position.x - P.x) ** 2 + (f.g.position.z - P.z) ** 2]).sort((a, b) => a[1] - b[1]).slice(0, 3);
      T.lights.forEach((L, i) => { const q = near[i]; if (!q) { L.intensity = 0; return; } L.position.set(q[0].g.position.x, 0.6, q[0].g.position.z); L.intensity = 1.6 + Math.sin(now * 17 + i) * 0.3; });
    } else if (R.trail) { R.trail.lights.forEach((L) => { L.intensity = 0; EP.world.scene.remove(L); }); EP.world.scene.remove(R.trail.g); R.trail = null; }
    // the wall
    const br = !!(d && d.br);
    W.breachSlabs && W.breachSlabs.forEach((m) => { m.visible = !br; }); if (W.breachCol) W.breachCol.on = !br; R.rubble.visible = br;
    R.wreck.visible = !!(d && d.wk); if (R.wreckCol) R.wreckCol.on = R.wreck.visible;
    if (R.wreck.visible) R.wreck.userData.fire.children.forEach((f, k) => { f.scale.y = 0.8 + Math.sin(performance.now() / 120 + k) * 0.25; });
    // AI jeeps
    for (let k = 0; k < 5; k++) {
      const q = d && d.aj[k], v = q ? ajView(k, k >= 3) : R.aj[k];
      if (!v) continue;
      v.m.visible = !!q; if (!q) continue;
      v.m.position.x = EP.damp(v.m.position.x, q.x, 8, dt); v.m.position.z = EP.damp(v.m.position.z, q.z, 8, dt); v.m.rotation.y = EP.angLerp(v.m.rotation.y, q.ry, Math.min(1, dt * 8));
      if (Math.abs(v.m.position.x - q.x) > 12 || Math.abs(v.m.position.z - q.z) > 12) { v.m.position.x = q.x; v.m.position.z = q.z; }
      const u = v.u;
      if (q.dead) { u.wreck = Math.min(1, (u.wreck || 0) + dt * 2.5); u.body.scale.y = 1 - u.wreck * 0.45; u.body.rotation.z = u.wreck * 0.5; u.fire.visible = true; v.dr.visible = false; if (v.gn) v.gn.visible = false; u.fire.children.forEach((f, i) => { f.scale.y = 0.8 + Math.sin(performance.now() / 120 + i) * 0.25; }); continue; }
      u.fire.visible = false; v.dr.visible = !(k === 3 && d.tg);
      u.tur.rotation.y = EP.angLerp(u.tur.rotation.y, q.gy || 0, Math.min(1, dt * 10));
      if (v.door) v.door.rotation.y = EP.damp(v.door.rotation.y, k === 3 && d.tg ? -1.2 : 0, 6, dt);
      v.fT -= dt; u.flash.material.opacity = Math.max(0, u.flash.material.opacity - dt * 20);
      if (q.f && v.fT <= 0) { v.fT = 0.16; u.flash.material.opacity = 1; const mz = new THREE.Vector3(0, 0.02, 1.6); u.pitchG.localToWorld(mz); EP.audio.rifleShot(mz.x, mz.z); }
    }
    // the tow guard on foot
    if (d && d.tg) { if (!tgModel) { tgModel = guardModel(); EP.world.scene.add(tgModel); } tgModel.visible = true; const px = tgModel.position.x, pz = tgModel.position.z; tgModel.position.set(EP.damp(px || d.tg.x, d.tg.x, 10, dt), 0, EP.damp(pz || d.tg.z, d.tg.z, 10, dt)); const mv = Math.hypot(d.tg.x - px, d.tg.z - pz) > 0.02; if (mv) tgModel.rotation.y = Math.atan2(d.tg.x - px, d.tg.z - pz); EP.human.animate && EP.human.animate(tgModel, dt, { moving: mv && d.tg.ph !== 2 ? 1 : 0, reach: d.tg.ph === 2 ? 1 : 0 }); }
    else if (tgModel) tgModel.visible = false;
    // the carcass and the ropes
    if (d && d.mc) {
      if (!R.carcass) { R.carcass = EP.monsters.corpse('mega', 77); EP.world.scene.add(R.carcass); }
      R.carcass.visible = true; R.carcass.position.set(d.mc[0], 0, d.mc[1]); R.carcass.rotation.y = d.mc[2];
      [3, 4].forEach((k, i) => { const v = R.aj[k], ln = R.rope[i], on = d.s >= 7 && v && v.m.visible; ln.visible = !!on; if (!on) return; const a = new THREE.Vector3(0, 0.75, -2.45); v.m.localToWorld(a); const pos = ln.geometry.attributes.position; pos.setXYZ(0, a.x, a.y, a.z); pos.setXYZ(1, d.mc[0], 0.9, d.mc[1]); pos.needsUpdate = true; });
    } else { if (R.carcass) R.carcass.visible = false; R.rope.forEach((l) => { l.visible = false; }); }
    // the dead: guards where they fell, a dog for every dog
    const dg = d ? d.dg : [], dd = d ? d.dd : [];
    while (R.dg.length < dg.length) { const h = guardModel(); EP.world.scene.add(h); R.dg.push(h); }
    R.dg.forEach((h, i) => { const q = dg[i]; h.visible = !!q; if (q) { h.position.set(q[0], 0.17, q[1]); h.rotation.set(-Math.PI / 2, q[2], 0.2, 'YXZ'); } });
    while (R.dd.length < dd.length) { const q = dd[R.dd.length], g = EP.monsters.dogModel(q[2] || 0x5a4630); EP.world.scene.add(g); R.dd.push(g); }
    R.dd.forEach((g, i) => { const q = dd[i]; g.visible = !!q; if (q) { g.position.set(q[0], 0.18, q[1]); g.rotation.set(0, i * 1.3, Math.PI / 2); } });
  };
  D.tasks = (St, add) => {
    const d = St.d10; if (!d || St.day !== 10 || !d.s) return;
    if (d.s === 1 || d.s === 2) add(false, 'The mega mutant is in the base: hurt it until it breaks off');
    else if (d.s === 3) add(false, 'Motor pool: take a jeep and chase it into the forest');
    else if (d.s === 4 || d.s === 5) add(false, 'Chase down and kill the mega mutant');
    else if (d.s === 6 || d.s === 7) add(false, 'Follow the flare trail back to base');
    else if (d.s === 8) { add(!d.wk, 'Clear the burnt-out jeep in the yard (hold E)'); }
  };
  D.fx = (type, x, z) => {
    const Au = EP.audio, W = EP.world;
    if (type === 'd10breach') { W.alarm && W.alarm(40); Au.siren(10); Au.explosion(x, z); setTimeout(() => Au.explosion(x, z + 2), 300); (Au.shout ? Au.shout(x, z, 1.7, 75, 1.4) : 0); EP.player.shake = 0.6; if (EP.veh.burst) EP.veh.burst(x, z + 1); EP.fx.subtitle('The back wall bursts inward. Concrete and razor wire everywhere.', 5); EP.fx.toast('THE MEGA MUTANT IS THROUGH THE WALL', 'bad', 5000); return true; }
    if (type === 'd10fight') { EP.fx.radio('Lieutenant Sokolov: It is inside the wire! Everything you have, all of you! You will not kill it, but you can drive it off!'); return true; }
    if (type === 'd10flee') { (Au.shout ? Au.shout(x, z, 1.7, 75, 1.4) : 0); W.alarm && W.alarm(12); EP.fx.radio('Lieutenant Sokolov: It is running! Motor pool, now. Take a jeep and chase it down. Three of our jeeps ride with you. It does not come back here again.'); EP.fx.toast('Get to the motor pool and take a jeep', 'warn', 6000); return true; }
    if (type === 'd10chase') { Au.sting(); EP.fx.subtitle('It breaks for the forest road.', 4); return true; }
    if (type === 'd10swarm') { Au.sting(); EP.fx.radio('Jeep two: They are all over us! The engine is dead, they are coming from every side!'); return true; }
    if (type === 'd10turn') { (Au.shout ? Au.shout(x, z, 1.7, 75, 1.4) : 0); EP.fx.subtitle('It stops dead, and turns round on the lead Humvee.', 4); EP.fx.radio('Jeep one: It is coming back at us! Back up, back up!'); return true; }
    if (type === 'd10wind') { EP.monsters.script(x, 'slam'); const m = (St0() && St0().monsters || []).find((q) => q.id === x); (Au.shout ? Au.shout(m ? m.x : 0, m ? m.z : 0, 1.7, 75, 1.4) : 0); EP.fx.subtitle('It rears up over the lead Humvee and brings its fist down.', 4); return true; }
    if (type.indexOf('d10punchboom:') === 0) { if (EP.veh.burst) { EP.veh.burst(x, z); EP.veh.fireball(x, z); } Au.explosion(x, z); setTimeout(() => Au.explosion(x, z), 380); Au.thud(x, z, 1); EP.player.shake = Math.max(EP.player.shake || 0, 0.5); EP.fx.radio('Jeep three: It punched jeep one flat. They are gone. Keep shooting!'); return true; }
    if (type.indexOf('d10ajboom:') === 0) { if (EP.veh.burst) { EP.veh.burst(x, z); EP.veh.fireball(x, z); } Au.explosion(x, z); setTimeout(() => Au.explosion(x, z), 380); EP.fx.radio('Jeep one: We lost jeep two. Both of them. Keep going!'); return true; }
    if (type === 'd10stand') { (Au.shout ? Au.shout(x, z, 1.7, 75, 1.4) : 0); EP.fx.subtitle('It turns at the end of the road. It is not running any more.', 5); return true; }
    if (type === 'd10dead') { Au.bell && Au.bell(); EP.fx.subtitle('It goes down and does not get up.', 5); setTimeout(() => EP.fx.radio('Lieutenant Sokolov: Dead? Truly dead. Two of the block guards are coming out with tow jeeps for it. We are lighting flares down the road for you: follow them home.'), 1600); return true; }
    if (type === 'd10door') { Au.door(x, z, true); return true; }
    if (type === 'd10tie') { Au.clank && Au.clank(x, z); EP.fx.subtitle('The guard loops a tow rope round its leg and pulls it tight.', 4); return true; }
    if (type === 'd10rope') { Au.door(x, z, false); EP.fx.radio('Block guard: Rope is on. We take it back. Go home, Post 9.'); return true; }
    if (type === 'd10home') { Au.sting(); EP.fx.subtitle('The yard is full of dead. The guards are all dead. The dogs too.', 7); setTimeout(() => EP.fx.radio('Lieutenant Sokolov: They came in behind you. All of them... Clear the burnt jeep out of the yard, sort the mail the truck just left, fix what you can. Then the window: seven are still waiting.'), 2500); return true; }
    if (type === 'd10wreckgone') { Au.thud(x, z, 1); Au.clang && Au.clang(x, z); EP.fx.toast('The wreck is cleared out of the yard.', 'good', 3000); return true; }
    if (type === 'd10open') { Au.bell && Au.bell(); EP.fx.toast('Back to the window: seven citizens are still waiting.', 'good', 4500); return true; }
    return false;
  };

  // ---------------------------------------------------------------- the wreck: three small jobs
  let ui = null, step = 0;
  D.uiOpen = () => !!(ui && ui.style.display !== 'none');
  function openPuzzle() {
    if (D.uiOpen()) return;
    if (!ui) {
      ui = document.createElement('div'); ui.id = 'd10ui';
      ui.style.cssText = 'position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);z-index:60;font:15px/1.4 system-ui,sans-serif;color:#eee';
      document.body.appendChild(ui);
    }
    step = 0; ui.style.display = 'flex'; if (document.exitPointerLock) document.exitPointerLock(); if (EP.player.clearKeys) EP.player.clearKeys();
    show();
  }
  function close(done) { if (ui) ui.style.display = 'none'; if (done) { const c = C; if (c) c.act('d10', 'wreck'); } }
  function panel(title, body) {
    ui.innerHTML = '<div style="background:#1d201c;border:1px solid #555;border-radius:8px;padding:18px 22px;min-width:380px;max-width:460px;box-shadow:0 10px 40px #000">'
      + '<div style="font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:#d9c48a;margin-bottom:4px">Burnt-out jeep · job ' + (step + 1) + ' of 3</div>'
      + '<div style="font-size:18px;font-weight:700;margin-bottom:10px">' + title + '</div>' + body
      + '<div style="margin-top:14px;text-align:right"><button id="d10x" style="background:#333;color:#ddd;border:1px solid #666;border-radius:4px;padding:5px 12px;cursor:pointer">Leave it (Esc)</button></div></div>';
    ui.querySelector('#d10x').onclick = () => close(false);
  }
  function next() { step++; if (step >= 3) { close(true); return; } EP.audio.click(700, 0.08); show(); }
  function show() {
    if (step === 0) {
      // the fuel valve: turn it until the needle sits in the green
      const target = 30 + Math.floor(Math.random() * 120); let ang = 0;
      panel('Shut the fuel valve', '<div>Turn the valve until the needle sits in the green, then lock it.</div><svg viewBox="-60 -60 120 120" width="180" height="180" style="display:block;margin:10px auto"><circle r="52" fill="#2a2d29" stroke="#777"/><path id="d10g" fill="#3f8a3a"/><line id="d10n" x1="0" y1="0" x2="0" y2="-46" stroke="#e8d27a" stroke-width="4" stroke-linecap="round"/><circle r="6" fill="#bbb"/></svg>'
        + '<div style="display:flex;gap:8px;justify-content:center"><button id="d10l">⟲ Turn</button><button id="d10r">Turn ⟳</button><button id="d10ok">Lock it</button></div>');
      const arc = (a0, a1) => { const p = (a) => [Math.sin(a * Math.PI / 180) * 50, -Math.cos(a * Math.PI / 180) * 50]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return 'M0 0 L' + x0 + ' ' + y0 + ' A50 50 0 0 1 ' + x1 + ' ' + y1 + ' Z'; };
      ui.querySelector('#d10g').setAttribute('d', arc(target - 12, target + 12));
      const draw = () => ui.querySelector('#d10n').setAttribute('transform', 'rotate(' + ang + ')');
      ui.querySelector('#d10l').onclick = () => { ang = (ang + 345) % 360; draw(); EP.audio.click(400, 0.04); };
      ui.querySelector('#d10r').onclick = () => { ang = (ang + 15) % 360; draw(); EP.audio.click(420, 0.04); };
      ui.querySelector('#d10ok').onclick = () => { const diff = Math.abs(((ang - target + 540) % 360) - 180); if (diff <= 12) next(); else { EP.audio.click(150, 0.1); ui.querySelector('#d10ok').textContent = 'Not yet: into the green'; } };
      draw();
    } else if (step === 1) {
      // the battery: cut the three leads in the right order
      const cols = [['red', '#c8382c'], ['black', '#222'], ['yellow', '#d8b82a']], order = [1, 0, 2]; let at = 0;
      panel('Disconnect the battery', '<div>Earth first, then live, then the starter lead: cut the <b>black</b>, the <b>red</b>, then the <b>yellow</b>.</div><div id="d10w" style="display:flex;gap:12px;justify-content:center;margin-top:12px"></div><div id="d10m" style="margin-top:8px;color:#d9a"></div>');
      const box = ui.querySelector('#d10w');
      cols.forEach(([n, c], i) => { const b = document.createElement('button'); b.textContent = '✂ ' + n; b.style.cssText = 'background:' + c + ';color:#fff;border:2px solid #888;border-radius:6px;padding:16px 14px;cursor:pointer;min-width:84px'; b.onclick = () => { if (i === order[at]) { b.disabled = true; b.style.opacity = 0.35; at++; EP.audio.click(900, 0.05); if (at === 3) next(); } else { at = 0; box.querySelectorAll('button').forEach((q) => { q.disabled = false; q.style.opacity = 1; }); ui.querySelector('#d10m').textContent = 'A spark. Start again: black, red, yellow.'; EP.audio.click(140, 0.12); } }; box.appendChild(b); });
    } else {
      // the tow hook: catch the swinging hook in the green three times
      let hits = 0, t0 = performance.now(), raf = 0;
      panel('Hook the tow chain', '<div>Click when the swinging hook is over the green: three times.</div><div style="position:relative;height:34px;margin:14px 0;background:#2a2d29;border:1px solid #666;border-radius:4px"><div style="position:absolute;left:44%;width:12%;top:0;bottom:0;background:#3f8a3a"></div><div id="d10h" style="position:absolute;top:3px;width:12px;height:26px;background:#e8d27a;border-radius:3px"></div></div><div style="text-align:center"><button id="d10c">Hook it</button> <span id="d10k">0 / 3</span></div>');
      const hk = ui.querySelector('#d10h'); let pos = 0;
      const tick = () => { if (!D.uiOpen() || step !== 2) return; const t = (performance.now() - t0) / 1000; pos = 0.5 + Math.sin(t * (2.2 + hits * 0.5)) * 0.48; hk.style.left = 'calc(' + (pos * 100) + '% - 6px)'; raf = requestAnimationFrame(tick); };
      tick();
      ui.querySelector('#d10c').onclick = () => { if (pos > 0.44 && pos < 0.56) { hits++; EP.audio.click(880, 0.06); ui.querySelector('#d10k').textContent = hits + ' / 3'; if (hits >= 3) { cancelAnimationFrame(raf); next(); } } else { EP.audio.click(150, 0.1); } };
    }
  }
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && D.uiOpen()) close(false); });

  EP.d10 = D;
})(window.EP);
