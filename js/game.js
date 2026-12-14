/* Game core: phases, host simulation, co-op sync, the hands-on desk workflow (folders, notebooks,
   torn sheets, markers, handing over), power with breakers, radios, shutter, guards, dogs, forest
   roamers, economy, shop and locker, HUD, menus and the main loop. */
(function (EP) {
  'use strict';
  const $ = EP.$;
  const G = { godMode: false };
  // the walk from the queue (behind the concrete screen) to the steel door and up the lane to the window
  /* a mutant's blow takes a set share of a guard's 100 health: small 10%, large 15%, mega 30%
     (body armour still softens it; a bloater's blast still depends on how close it went off) */
  const PLAYER_DMG = { spbite: 20, spsmash: 20, sppierce: 20, splunge: 5, spike: 1, husk: 10, crawler: 10, screamer: 10, mimic: 10, mutant: 10, brood: 10, stalker: 15, brute: 15, tank: 15, hulk: 15, mega: 30, behemoth: 30, shepherd: 30 };
  const QPATH = [[-30.4, -12.5], [-28.6, -11.3], [-28.4, -3], [-27.1, 0]];
  const DOOR_IDS = ['booth', 'bunker', 'radio', 'gbarr', 'gate', 'gate2', 'pen', 'shop', 'egate', 'egate2', 'radio2', 'lgate', 'zgate', 'qdoor', 'qcell0', 'mailgate', 'mailgate2', 'sdoor', 'griddoor', 'griddoor2', 'qcell1', 'qcell2', 'qcell3', 'qcell4', 'pdoor', 'qupg', 'labgate', 'labdoor', 'labcell', 'ltdoor'];
  const BAG_ONE = 1 / 3; // a trash bag holds three things
  const MAX_BODIES = 48, DOG_HP = 150, GUARD_HP = 180, ZONE_GUARD_HP = 215, MAX_QGUARDS = 3, MAX_ITEMS = 16, STOLEN_FINE = 20, NB_SHEETS = 5, CLIP_COST = 2;
  // dropped things lie on one of these floors: ground, an upper storey, the bunker, the substation platform
  const FLOORS = [0, 3, -12, 1.4];
  const INVITE_URL = location.origin + location.pathname; let autoJoined = false;
  const floorCode = (y) => FLOORS.reduce((b, f, i) => (Math.abs(y - f) < Math.abs(y - FLOORS[b]) ? i : b), 0);
  /* items keep their exact height: the floor below them plus up to 1.26 m in 2 cm steps (a desk top) */
  const floorBase = (y) => FLOORS.reduce((b, f, i) => (f <= y + 0.02 && f > FLOORS[b] ? i : b), 2);
  const itemY = (y) => { const b = floorBase(y); return FLOORS[b] + EP.clamp(Math.round((y - FLOORS[b]) / 0.02), 0, 63) * 0.02; };
  const PH = ['menu', 'brief', 'day', 'evening', 'night', 'dawn', 'over', 'win'];
  const GUARD_COST = 60, MAX_GUARDS = 4, FUEL_PER_CAN = 40, PAY = 15, PET_COST = 75, MAX_PETS = 2, ROAMERS = 14;
  const FUEL_RATE = 0.2; // 1% every 5 seconds
  const SHOP = [
    { id: 'adog', name: 'Armoured dog', desc: 'A steel-plated vest, 150 health. Bites as hard as a guard\'s rifle round (12). Heels at your side wherever you go, inside the wire or out in the forest, and goes for the changed. H: stay / heel. Up to 2 each.', price: 40, pet: true, cat: 'kennel' },
    { id: 'pistol', name: 'Makarov pistol', desc: 'Comes with 8 rounds. Shooting a citizen at the window liquidates them.', price: 60, give: { gun: 'pistol' }, cat: 'shop' },
    { id: 'ammo_p', name: 'Pistol rounds ×16', desc: '9×18 mm', price: 15, give: { ammo: 'pistol', n: 16 }, cat: 'shop' },
    { id: 'rifle', name: 'Mosin rifle', desc: 'Long range, heavy damage. Comes with 5 rounds.', price: 160, give: { gun: 'rifle' }, cat: 'shop' },
    { id: 'ammo_r', name: 'Rifle rounds ×10', desc: '7.62 mm', price: 30, give: { ammo: 'rifle', n: 10 }, cat: 'shop' },
    { id: 'medkit', name: 'Medkit', desc: 'Restores 55 health', price: 30, give: { item: 'medkit' }, cat: 'shop' },
    { id: 'battery', name: 'Flashlight battery', desc: 'A full charge', price: 10, give: { item: 'battery' }, cat: 'shop' },
    { id: 'cig', name: 'Cigarettes ×3', desc: 'Lowers stress', price: 8, give: { item: 'cig', n: 3 }, cat: 'shop' },
    { id: 'vodka', name: 'Vodka', desc: 'Lowers stress a lot. Ruins your aim.', price: 12, give: { item: 'vodka' }, cat: 'shop' },
    { id: 'upg_flood', name: 'Floodlight upgrade', desc: 'Brighter lights around the fence', price: 90, upg: 'flood', cat: 'upgrade' },
    { id: 'upg_fence', name: 'Reinforce the fence', desc: 'Planks on every panel: wire holds 50% more', price: 120, upg: 'fence', cat: 'upgrade' },
    { id: 'upg_barr2', name: 'Build Barracks B', desc: 'A second guard barracks north of the booth: barracks level two, room for 6 hired guards in all.', price: 300, upg: 'barr2', cat: 'upgrade' },
    { id: 'upg_glass', name: 'Armoured window glass', desc: 'The booth window takes much more before it breaks.', price: 140, upg: 'glass', cat: 'upgrade' },
    { id: 'upg_fuel', name: 'Generator overhaul', desc: 'The generators burn 40% less fuel.', price: 160, upg: 'fuel', cat: 'upgrade' },
    { id: 'upg_bfloor', name: 'Barracks second floor', desc: 'Builds an upper floor on the guard barracks, with outside stairs on its east side: barracks level two, room for 6 hired guards in all.', price: 180, upg: 'bfloor', cat: 'upgrade' },
    { id: 's2_medkit', name: 'Medkit', desc: 'Restores 55 health', price: 28, give: { item: 'medkit' }, cat: 'shop2' },
    { id: 's2_battery', name: 'Flashlight battery', desc: 'Also powers the UV lamp', price: 9, give: { item: 'battery' }, cat: 'shop2' },
    { id: 's2_ammo_p', name: 'Pistol rounds ×16', desc: '9×18 mm', price: 14, give: { ammo: 'pistol', n: 16 }, cat: 'shop2' },
    { id: 's2_ammo_s', name: 'Shotgun shells ×8', desc: 'Buckshot', price: 16, give: { ammo: 'shells', n: 8 }, cat: 'shop2' },
    { id: 's2_ammo_r', name: 'Rifle rounds ×10', desc: '7.62 mm', price: 28, give: { ammo: 'rifle', n: 10 }, cat: 'shop2' },
    { id: 's2_cig', name: 'Cigarettes ×3', desc: 'Lowers stress', price: 7, give: { item: 'cig', n: 3 }, cat: 'shop2' },
    { id: 'pardon', name: 'Bottle for the Commissar', desc: 'Removes one official warning', price: 150, upg: 'pardon', cat: 'shop' },
    { id: 'mask', name: 'Gas mask', desc: 'Bloater gas hurts far less, and fear builds more slowly.', price: 45, gear: 'mask', cat: 'locker' },
    { id: 'armor', name: 'Body armour', desc: 'Takes 40% off every hit.', price: 80, gear: 'armor', cat: 'locker' },
    { id: 'shotgun', name: 'Shotgun', desc: 'Close range, 8 pellets. Comes with 6 shells.', price: 100, give: { gun: 'shotgun' }, cat: 'locker' },
    { id: 'ammo_s', name: 'Shotgun shells ×8', desc: 'Buckshot', price: 18, give: { ammo: 'shells', n: 8 }, cat: 'locker' }
  ];
  const HELD = { i: 'id', p: 'paper', f: 'folder', f2: 'folder', k1: 'nb1', k2: 'nb2', k3: 'nb3', s1: 'sheet1', s2: 'sheet2', s3: 'sheet3', mg: 'marker_g', my: 'marker_y', mr: 'marker_r' };
  const NAME = { id: 'passport', paper: 'entry paper', folder: 'folder', nb1: 'papers notebook', nb2: 'visual notebook', nb3: 'vitals notebook', sheet1: 'torn papers sheet', sheet2: 'torn visual sheet', sheet3: 'torn vitals sheet', marker_g: 'green marker', marker_y: 'yellow marker', marker_r: 'red marker', jerry: 'jerry can' };

  let W, P, scene;
  let S = null, world = null, mode = 'menu', myPeer = 'solo';
  let actSeq = 0, myActs = [];
  const lastSeen = {};
  let adoptIgnore = false;
  let lastHit = 0, lastFx = 0, lastGrant = 0, lastRetry = -1, wasHost = false;
  let readyToken = '', invSnapshot = null, deadTimer = 0, shopCat = 'shop';
  let lastRationDay = 0, lastCabinetDay = 0, radioCD = 0, hallucT = 10, whisperT = 15, shotCount = 0, joinTime = 0;
  let jerry = false, lastSym = '', myDrew = false, bag = null, bagPending = 0, eatCD = 0, itemPending = 0;
  const remote = new Map();

  // ====================== WORLD (host) ======================
  // the desk travels as a plain list in this order (saves room in the presence packet)
  const DESK_KEYS = ['i', 'p', 'f', 'k1', 'k2', 'k3', 'n1', 'n2', 'n3', 's1', 's2', 's3', 'c1', 'c2', 'c3', 'm1', 'm2', 'm3', 'sym', 'mg', 'my', 'mr', 'f2'];
  function freshDesk(w) { return { i: 'x', p: 'x', f: 'n', k1: w && w.desk.n1 < 0 ? 'x' : 'd', k2: w && w.day >= 2 ? (w.desk.n2 < 0 ? 'x' : 'd') : 'x', k3: w && w.day >= 3 ? (w.desk.n3 < 0 ? 'x' : 'd') : 'x', /* a binned clipboard (n < 0) stays gone until a new one is bought */ n1: w ? w.desk.n1 : NB_SHEETS, n2: w ? w.desk.n2 : NB_SHEETS, n3: w && w.desk.n3 != null ? w.desk.n3 : NB_SHEETS, s1: 'x', s2: 'x', s3: 'x', c1: 0, c2: 0, c3: 0, m1: 0, m2: 0, m3: 0, sym: '', mg: 'd', my: 'd', mr: 'd', f2: 'n' }; }
  function newWorld(seed) {
    const w = {
      seed: seed >>> 0, day: 1, ph: 'brief', t: 0, clock: 480, vi: 0, vs: 'none', vx: -33.8, vz: -13.5, vo: '', vt: 0, vpath: [], vcount: 6, lv: null,
      dec: '', cor: '', mk: [], money: 60, warn: 0, st: [0, 0, 0, 0, 0, 0, 0], fence: null, doors: 0,
      fuel: [100, 100, 100], lever: 0, shift: 0, br: [0, 0, 0, 0, 0], bo: 0, radio: [0, 0], lock: [0, 0], freq: [98, 98], shutter: 0, guards: [], gid: 1, pets: [], pid: 1, checks: 0,
      monsters: [], hits: [], fx: [], grants: [], nid: 1, upg: [0, 0], pen: [], spawnQ: [], nightLen: 120, retry: 0, snap: null, cacheDay: 0, roamT: 0,
      desk: null, todayEarn: 0, todayMist: 0, nightKills: 0, e: 0
    };
    w.desk = freshDesk(null); w.desk.n1 = NB_SHEETS; w.desk.n2 = NB_SHEETS; w.desk.n3 = NB_SHEETS; w.upg = [0, 0, 0, 0, 0];
    w.bodies = []; w.bid = 1; w.sg = []; w.sgid = 1;
    EP.director.init(w);
    staffStation(w);
    // the post starts with two guards of its own: they stand in front of the bunker and do not count against the barracks cap
    baseGuards(w, 2);
    return w;
  }
  function fenceMax(w, s) { return s.kind === 'concrete' ? 140 : s.kind === 'gate' ? 160 * (w.upg[1] ? 1.5 : 1) : s.kind === 'window' ? (w.upg[3] ? 8 : 5) : 100 * (w.upg[1] ? 1.5 : 1); }
  function lit(w) { if (EP.rb && EP.rb.blackout(w)) return false; return !!(w.grid && w.grid.done) || (!!w.lever && w.fuel.some((f) => f > 0)); }
  function maxGuards(w) { const u = w.upg || []; return (u[2] || u[5]) ? 6 : 4; } // barracks level one: 4 hired, level two: 6 (the post's own two are extra)
  const price = (w, it) => (it.upg || it.pet || it.fixed ? it.price : Math.round(it.price * EP.days.costMul(w ? w.day : 1)));
  function breakersOn(w) { return w.br.every((n) => n >= 3); }
  function powered(w) { return lit(w) && breakersOn(w); }
  function online(w) { return powered(w) && w.radio[0] && w.radio[1] && w.lock[0] && w.lock[1]; }
  function snapshotDay(w) { w.snap = JSON.stringify({ money: w.money, warn: w.warn, st: w.st, fence: w.fence, fuel: w.fuel, upg: w.upg, day: w.day, guards: w.guards.filter((g) => !g.base).length, gb: w.guards.filter((g) => g.base).length, n1: w.desk.n1, n2: w.desk.n2, n3: w.desk.n3 }); }
  function restoreDay(w) {
    if (!w.snap) return;
    const s = JSON.parse(w.snap);
    Object.assign(w, { money: s.money, warn: s.warn, st: s.st, fence: s.fence, fuel: s.fuel, upg: s.upg, day: s.day });
    w.desk.n1 = s.n1; w.desk.n2 = s.n2; w.desk.n3 = s.n3 != null ? s.n3 : NB_SHEETS;
    w.guards = []; baseGuards(w, s.gb != null ? s.gb : Math.min(2, s.guards)); for (let i = 0; i < (s.gb != null ? s.guards : Math.max(0, s.guards - 2)); i++) hireGuard(w, true);
    w.monsters = []; w.retry++; startPhase(w, 'brief');
  }
  function nid(w) { return w.nid++; }
  function pushFx(w, type, x, z) { w.fx.push([nid(w), type, Math.round((x || 0) * 10), Math.round((z || 0) * 10)]); if (w.fx.length > 14) w.fx.shift(); }
  function pushHit(w, peer, dmg, src) { w.hits.push([nid(w), peer, dmg, src || '']); if (w.hits.length > 10) w.hits.shift(); }
  function pushGrant(w, peer, item) { w.grants.push([nid(w), peer, item]); if (w.grants.length > 8) w.grants.shift(); }

  function startPhase(w, ph) {
    if (ph === 'evening' || ph === 'night') ph = 'dawn'; // old saves and old peers: there is no night shift
    w.ph = ph; w.t = 0;
    if (ph === 'brief') {
      snapshotDay(w);
      w.clock = 450; w.dec = ''; w.cor = ''; w.mk = []; w.vi = 0; w.vs = 'none'; w.lv = null; w.todayEarn = 0; w.todayMist = 0; w.checks = 0; w.nightKills = 0; w.megaD = 0;
      w.vcount = EP.days.visitorCount(w.seed, w.day);
      w.lever = 0; /* the generator lever is back off every morning: flip it again */ w.lock = [0, 0]; w.radio = [0, 0]; w.freq = EP.days.freqs(w.seed, w.day); w.br = [0, 0, 0, 0, 0]; w.bo = 0; w.shutter = 0; w.shift = 0;
      w.desk = freshDesk(w);
      staffStation(w);
      if (mode === 'solo') { saveSolo(); if (w.day > 1) EP.fx.toast('Autosaved: start of day ' + w.day + '.', '', 2200); }
    } else if (ph === 'day') { w.clock = 480; w.vs = 'none'; w.endT = 0; w.megaT = 0; }
    /* no night shift any more: when the day ends everyone goes down to the bunker and sleeps through to the next morning
       ('dawn' is that night's sleep); the day's wage is paid as they go down */
    else if (ph === 'dawn') { w.clock = 1320; w.vs = 'none'; w.lv = null; w.desk = freshDesk(w); noteDead(w); w.monsters = w.monsters.filter((m) => m.home && m.st !== 2); dropBodies(w); w.spawnQ = []; const wage = 20 + w.day * 2; w.money += wage; w.wage = wage; }
    EP.director.onPhase(w, ph);
  }
  function megaNight(day) { return EP.days.megaNight(day); }
  function spawnPoint(where, near) {
    if (where === 'qb') return EP.worldExtra.MEGA_SPAWN(Math.random() < 0.5);
    if (where === 'qz0' || where === 'qz1') { const p = EP.worldExtra.MEGA_SPAWN(where === 'qz1'); return [p[0] + Math.random() * 4 - 2, p[1] + Math.random() * 6 - 3]; }
    if (where === 'pen') { const b = EP.worldExtra.BREAKOUT; return [b[0] + Math.random() * 2, b[1] + Math.random() * 6 - 3]; }
    if (where === 'east' || where === 'swarm') return [60, 0];
    const a = Math.random() * Math.PI * 1.6 - Math.PI * 0.3, d = (near ? 32 : 42) + Math.random() * 10;
    let x = Math.cos(a) * d, z = Math.sin(a) * d; if (z < -18) z = 24 + Math.random() * 10;
    return [x, z];
  }

  // ---------- citizens ----------
  const vcache = new Map();
  function visitor(w, i) {
    const key = w.seed + ':' + w.day + ':' + i;
    if (!vcache.has(key)) { vcache.set(key, EP.visitors.generate(w.seed, w.day, i)); if (vcache.size > 60) vcache.delete(vcache.keys().next().value); }
    return vcache.get(key);
  }
  function callNext(w) { if (w.vi >= w.vcount) { endDay(w); return; } pushFx(w, 'buzz', -24.8, 2.3); w.vs = 'walk'; w.vo = ''; w.vt = 0; w.vx = -33.8; w.vz = -13.5; w.vpath = QPATH.map((p) => p.slice()); }
  function endDay(w) { if (w.ph !== 'day') return; const left = w.vcount - w.vi; if (left > 0) w.money -= left * 5; startPhase(w, 'dawn'); }
  /* the scheduled mega mutant attacks (day 7, then every third day after day 10): it comes for the quarantine block
     as soon as the last citizen is through, and the shift does not end until it is dead or gone */
  function megaDay(w) { const def = EP.days.get(w.day); return !!(def.megaEvening || megaNight(w.day)); }
  function megaHold(w, dt) {
    if (!megaDay(w)) return false;
    if (!w.megaD) { if (w.vi < w.vcount || w.vs !== 'none' || w.lv || (w.megas || 0) >= 5 + Math.floor(Math.max(0, w.day - 10) / 3)) return false; const [x, z] = spawnPoint('qb'); const m = EP.monsters.spawn(w, 'mega', x, z, { rc: 0 }); w.megas = (w.megas || 0) + 1; w.megaD = m ? m.id : -1; pushFx(w, 'megacome', x, z); return true; }
    const m = w.monsters.find((q) => q.id === w.megaD && q.st !== 2 && !q.gone);
    if (m) { w.megaT = (w.megaT || 0) + dt; if (w.megaT > 240 && !m.flee) { m.flee = true; m.route = null; pushFx(w, 'megaretreat', m.x, m.z); } }
    return !!m;
  }
  /* the daily checks: once the last citizen is through the shift stays open for them, two minutes at most
     whatever is left undone then costs 10 coins each */
  const CHECK_GRACE = 120;
  function checksHold(w, dt) { if (!(EP.director.checksLeft && EP.director.checksLeft(w) > 0)) { w.endT = 0; return false; } w.endT = (w.endT || 0) + dt; return w.endT < CHECK_GRACE; }
  // the folder is handed over: the symbol on it is the verdict
  function decide(w, sym, peer, viaShot) {
    if (w.ph !== 'day' || w.vs !== 'window') return;
    const v = visitor(w, w.vi), verdict = { g: 'P', y: 'Q', r: 'K' }[sym] || 'K';
    const def = EP.days.get(w.day), commissar = (def.events || []).includes('commissar');
    const ok = EP.days.accepts(v.verdict, verdict);
    let msg = '';
    if (ok) { w.cash = (w.cash || 0) + PAY; w.todayEarn += PAY; w.st[0]++; pushFx(w, 'cashout', -24.7, 4.4); } // the pay drops into the cash machine's tray
    else {
      const fine = Math.round((commissar ? 20 : 10) * EP.days.costMul(w.day)); w.money -= fine; w.todayEarn -= fine; w.st[1]++; w.todayMist++;
      if (verdict === 'K' && v.verdict === 'P') { w.warn++; w.st[5]++; msg = 'Citation: you killed a citizen who should have passed.'; }
      else if (verdict === 'P' && v.verdict === 'K') { w.warn++; w.infToday = (w.infToday || 0) + 1; w.st[3]++; msg = 'Citation: you passed someone who was already turning.'; }
      else if (commissar) { w.warn++; msg = 'The Commissar writes your mistake down.'; }
      if (verdict === 'Q' && v.verdict === 'K') w.st[4]++;
    }
    w.dec += verdict; w.cor += ok ? '1' : '0'; w.mk.push([viaShot ? -1 : EP.days.points(w.desk.c1, w.desk.c2, w.desk.c3 || 0), v.total]);
    pushFx(w, ok ? 'ok' : 'bad', 0, 0);
    if (msg) pushFx(w, 'cite:' + msg, 0, 0);
    // the folder leaves with the citizen; a fresh one must come from the cabinet
    Object.assign(w.desk, { i: 'x', p: 'x', s1: 'x', s2: 'x', s3: 'x', c1: 0, c2: 0, c3: 0, m1: 0, m2: 0, m3: 0, sym: '' }); w.vscan = -1;
    if (w.desk.f !== 'n') w.desk.f = 'n';
    if (w.desk.f2 === 'd') { w.desk.f = 'd'; w.desk.f2 = 'n'; pushFx(w, 'promote', 0, 0); }
    pushFx(w, 'bye:' + w.vi, w.vx, w.vz);
    if (verdict === 'Q' || verdict === 'K') { EP.director.onDecide(w, w.vi, verdict, v); w.lv = null; }
    else w.lv = { i: w.vi, vo: verdict, x: w.vx, z: w.vz, path: [[-28.6, 3], [-29.5, 9], [-30.5, 34]], t: 0 };
    w.vo = verdict; w.vs = 'none'; w.vt = 0; w.vi++;
    w.checks++;
    if (w.warn >= 3) { w.overReason = 'commission'; startPhase(w, 'over'); }
  }
  function moveVisitor(w, dt) {
    const step = (o, sp) => { const tgt = o.path[0]; if (!tgt) return true; const dx = tgt[0] - o.x, dz = tgt[1] - o.z, d = Math.hypot(dx, dz); if (d < 0.15) o.path.shift(); else { o.x += dx / d * Math.min(d, sp * dt); o.z += dz / d * Math.min(d, sp * dt); } return false; };
    if (w.vs === 'walk') {
      const o = { x: w.vx, z: w.vz, path: w.vpath }; const done = step(o, 1.9); // a little quicker up to the window (Julian) w.vx = o.x; w.vz = o.z;
      if (done) { w.vs = 'window'; w.vt = 0; w.desk.i = 'c'; w.desk.p = 'c'; pushFx(w, 'arrive', -27.1, 0); }
    } else if (w.vs === 'window') w.vt += dt;
    else if (w.vs === 'none') w.vt += dt;
    const lv = w.lv;
    if (lv) {
      if (lv.vo === 'K') { lv.t += dt; if (lv.t > 3.2) w.lv = null; } else if (step(lv, 2.1)) w.lv = null;
    }
  }
  /* the post's own two guards: they spawn in front of the barracks door, hold that spot as their post and are not
     counted against the guard cap (4, or 6 with the second barracks level) */
  const BASE_SPOTS = [[14.4, 15.4], [14.4, 17.6]]; // in front of the barracks door
  function baseGuards(w, n) {
    for (let k = 0; k < n; k++) {
      const used = new Set(w.guards.filter((g) => g.base).map((g) => g.slot)); let slot = 100; while (used.has(slot)) slot++;
      const p = BASE_SPOTS[(slot - 100) % BASE_SPOTS.length];
      w.guards.push({ id: w.gid++, slot, base: 1, x: p[0], z: p[1], hp: GUARD_HP, cd: 1, ry: -Math.PI / 2, moving: 0 }); // they walk the patrol inside the wire like the rest
    }
  }
  const hiredCount = (w) => w.guards.filter((g) => !g.base).length;
  function hireGuard(w, free) {
    if (hiredCount(w) >= maxGuards(w)) return false;
    if (!free) { if (w.money < GUARD_COST) return false; w.money -= GUARD_COST; }
    const used = new Set(w.guards.filter((g) => !g.base).map((g) => g.slot)); let slot = 0; while (used.has(slot)) slot++;
    w.guards.push({ id: w.gid++, slot, x: 13.4 - (slot % 3) * 0.9, z: 15.6 + Math.floor(slot / 3) * 1.0, /* every guard starts in front of the barracks */ hp: GUARD_HP, cd: 1, post: W.GUARD_POSTS[slot % W.GUARD_POSTS.length], ry: 0, moving: 0 });
    // the first guard you hire stands watch over the jeeps in the motor pool, all day and all night
    return true;
  }
  // the two guards that come with the quarantine block's station
  function staffStation(w) {
    if (!w.sg) { w.sg = []; w.sgid = 1; }
    const posts = EP.worldExtra.SGUARD_POSTS;
    posts.forEach((post, slot) => { if (!w.sg.some((g) => g.slot === slot)) w.sg.push({ id: w.sgid++, slot, x: post[0], z: post[1], hp: ZONE_GUARD_HP, armor: 1, cd: 1, post, ry: Math.PI, face: Math.PI, station: 1, moving: 0 }); });
  }
  // guards hired in the block's living quarters: armoured, and they patrol the quarantine zone like the yard guards
  function hireZoneGuard(w, free) {
    if (!w.sg) { w.sg = []; w.sgid = 1; }
    const have = w.sg.filter((g) => g.slot >= 2);
    if (have.length >= MAX_QGUARDS) return 'maxqguards';
    if (!free) { if (w.money < GUARD_COST) return 'nofunds'; w.money -= GUARD_COST; }
    let slot = 2; while (w.sg.some((g) => g.slot === slot)) slot++;
    w.sg.push({ id: w.sgid++, slot, x: -19.5 + (slot - 3) * 0.8, z: 26.6, hp: ZONE_GUARD_HP, armor: 1, qz: 1, cd: 1, ry: Math.PI, moving: 0 });
    return '';
  }
  // the changed leave a body and a black cube where they fell; both stay until bagged
  const deadSeen = new Map();
  function noteDead(w) { for (const m of w.monsters) if (m.st === 2) deadSeen.set(m.id, { x: m.x, z: m.z, ry: m.ry || 0, t: m.t, rc: m.rc || 0, nb: m.nb || 0 }); }
  function dropBodies(w) {
    if (!deadSeen.size) return;
    const alive = new Set(w.monsters.map((m) => m.id));
    for (const [id, d] of deadSeen) {
      if (alive.has(id)) continue;
      deadSeen.delete(id);
      if (d.nb || d.t === 'spider') continue; // the radio base: far from the post, nobody bags these
      if (!w.bodies) { w.bodies = []; w.bid = 1; }
      const ti = EP.monsters.TYPES[d.t] ? EP.monsters.TYPES[d.t].i : 8;
      // a body with the red cut on its chest goes to the research lab
      if (d.t !== 'bloater') w.bodies.push({ id: w.bid++, k: 0, t: ti, x: d.x, z: d.z, ry: d.ry, pu: d.rc ? 1 : 0, pv: id & 3 }); /* only the ones that carried the mark alive (1 in 20, set at spawn) */
      // a black cube where it fell; the mega mutant leaves four
      const nc = d.t === 'mega' ? 4 : 1;
      for (let c = 0; c < nc; c++) { const a = d.ry + 1.4 + c * 1.57, rr = nc > 1 ? 1.6 : 0.75; w.bodies.push({ id: w.bid++, k: 1, t: ti, x: d.x + Math.sin(a) * rr, z: d.z + Math.cos(a) * rr, ry: c * 0.7 }); }
      while (w.bodies.length > MAX_BODIES) w.bodies.shift();
    }
  }
  function spawnRoamer(w) {
    const n = W.NESTS[Math.floor(Math.random() * W.NESTS.length)];
    EP.monsters.spawn(w, Math.random() < 0.15 ? 'tank' : 'mutant', n[0] + Math.random() * 4 - 2, n[1] + Math.random() * 4 - 2, { home: [n[0], n[1]], amb: 1 });
  }

  // ---------- host tick ----------
  /* ---- base integrity: every piece of trash on the base (a body, a black cube, a filled bag lying about) and every
     broken wall or fence panel takes 5-12% off it, the amount fixed per thing. At 0% the players have 20 seconds to bag
     something or patch a wall before the post is written off. */
  const IG_GRACE = 20;
  function onBase(x, z) { const X = EP.worldExtra; return W.roomOf(x, z) !== 'out' || W.inBox(x, z, W.F, 1.5) || (X && X.ZONE && W.inBox(x, z, X.ZONE, 0)); }
  const igCost = (seed, k, id) => 5 + (EP.hash(seed, 'ig', k, id) % 8);
  function integrity(w) {
    let pct = 100, trash = 0, walls = 0;
    for (const b of w.bodies || []) if (onBase(b.x, b.z)) { trash++; pct -= igCost(w.seed, 'b', b.id); }
    for (const q of w.items || []) if (q.t === 1 && q.f > 0 && onBase(q.x, q.z)) { trash++; pct -= igCost(w.seed, 'i', q.id); }
    if (w.fence) W.segments.forEach((sg, i) => { if (w.fence[i] != null && w.fence[i] <= 0) { walls++; pct -= igCost(w.seed, 'w', i); } });
    return { pct: Math.max(0, pct), trash, walls };
  }
  function hostTick(w, dt) {
    if (!w || w.ph === 'menu') return;
    w.t += dt; w.e = (w.e || 0) + 1;
    const ps = allPlayers();
    if (w.lever && !(w.grid && w.grid.done)) {
      const i = w.fuel.findIndex((f) => f > 0);
      if (i < 0) { w.lever = 0; pushFx(w, 'nofuel', 9, 18); }
      else { const before = w.fuel[i]; w.fuel[i] = Math.max(0, w.fuel[i] - FUEL_RATE * (w.upg[4] ? 0.6 : 1) * dt); if (before > 20 && w.fuel[i] <= 20) pushFx(w, 'lowfuel:' + (i + 1), 0, 0); }
    }
    const live = new Set(ps.filter((p) => p.alive).map((p) => p.peer));
    for (const k of Object.keys(HELD)) { const v = w.desk[k]; if (v && v.length > 2 && !live.has(v)) w.desk[k] = k === 'i' || k === 'p' ? (w.vs === 'window' ? 'c' : 'x') : k === 's1' || k === 's2' || k === 's3' ? 'x' : k === 'f' ? 'n' : 'd'; }
    if (w.ph === 'brief' || w.ph === 'dawn') {
      if (allReady(w.day + w.ph) || (mode === 'coop' && w.t > (w.ph === 'dawn' ? 300 : 120))) {
        if (w.ph === 'brief') startPhase(w, 'day'); else if (w.day >= EP.days.LAST && !w.endless) startPhase(w, 'win'); else { w.day++; startPhase(w, 'brief'); }
      }
    } else if (w.ph === 'win') { if (allReady(w.day + 'win')) { w.endless = true; w.day++; startPhase(w, 'brief'); } }
    else if (w.ph === 'day') {
      /* no clock: the day moves as the work gets done. Each citizen dealt with and each daily check logged moves the
         light on; it stays where it is while a scheduled event (a scene, an attack, a mission) is going on */
      { const checksDone = w.duty ? 3 - EP.director.checksLeft(w) : 0, units = (w.vcount || 1) + 1;
        const prog = EP.clamp((w.vi + checksDone / 3) / units, 0, 0.98); w.prog = prog;
        w.clock = EP.damp(w.clock || 480, 480 + prog * 600, 0.8, dt); }
      moveVisitor(w, dt);
      const scripted = (EP.veh && EP.veh.blocksDayEnd(w)) || (EP.ps && EP.ps.holdDay(w)) || (EP.rb && EP.rb.holdDay(w)) || (EP.town && EP.town.holdDay(w)) || (EP.cull && EP.cull.holdDay(w)) || (EP.d10 && EP.d10.holdDay(w)) || w.sc === 'b9' || (w.sc && /^(uvcall|lead|trail|return|ask|lore|ozfight|w11|w11c)$/.test(w.sc));
      const mh = megaHold(w, dt);
      if (w.vi >= w.vcount && w.vs === 'none' && !w.lv && !(w.esc && w.esc.length) && !scripted && !mh && !checksHold(w, dt)) endDay(w);
    } else if (w.ph === 'over') { if (allReady(w.day + 'over')) restoreDay(w); }
    // the forest path is never empty, from day 3 on. Days 1 and 2 are quiet: no ambient monster can exist, only the scheduled events bring any
    if (w.day <= 2 && w.monsters.some((m) => m.amb)) w.monsters = w.monsters.filter((m) => !m.amb);
    if (w.ph !== 'over' && w.day > 2) {
      w.roamT -= dt;
      const roam = w.monsters.filter((m) => m.home && m.st !== 2).length;
      if (roam < ROAMERS && (w.roamT <= 0 || roam < 6)) { spawnRoamer(w); w.roamT = 18; }
    }
    noteDead(w);
    if (w.monsters.length || w.guards.length || w.pets.length || (w.sg && w.sg.length)) {
      const out = { hits: [], fx: [], segDmg: [], doors: [], spawn: [], stress: [], kills: [], stolen: [] };
      // nobody can reach a guard down in the bunker
      const targets = ps.filter((p) => p.alive && !p.ug).map((p) => ({ peer: p.peer, x: p.x, z: p.z, alive: true }));
      w.guards.forEach((g) => targets.push({ peer: 'g' + g.id, x: g.x, z: g.z, alive: true }));
      w.pets.forEach((d) => targets.push({ peer: 'd' + d.id, x: d.x, z: d.z, alive: true }));
      (w.sg || []).forEach((g) => targets.push({ peer: 's' + g.id, x: g.x, z: g.z, alive: true }));
      if (EP.d10) EP.d10.targets(w, targets);
      W.shutterDown = !!w.shutter;
      EP.monsters.hostTick(w, dt, targets, W, out);
      const mission = !!(EP.veh && EP.veh.onMission && EP.veh.onMission(w));
      EP.monsters.hostGuards(w, dt, W, out, mission);
      const st = { guards: w.sg || [], monsters: w.monsters, esc: w.esc }; EP.monsters.hostGuards(st, dt, W, out, mission); w.sg = st.guards;
      EP.monsters.hostPets(w, dt, W, out, ps.map((p) => (p.ug ? Object.assign({}, p, { x: W.BUNKER_TOP.x, z: W.BUNKER_TOP.z + 1 }) : p)));
      out.hits.forEach((h) => {
        const id = String(h[0]);
        if (id.length < 8 && id.charAt(0) === 'g') { const g = w.guards.find((q) => 'g' + q.id === id); if (g) g.hp -= h[1]; }
        else if (id.length < 8 && id.charAt(0) === 'd') { const d = w.pets.find((q) => 'd' + q.id === id); if (d) d.hp -= h[1]; }
        else if (id.length < 8 && id.charAt(0) === 's') { const g = (w.sg || []).find((q) => 's' + q.id === id); if (g) g.hp -= h[1] * (g.armor ? 0.7 : 1); }
        else if (id.length < 8 && id.charAt(0) === 'a' && id.charAt(1) === 'j') { if (EP.d10) EP.d10.hitJeep(w, id, h[1]); }
        else pushHit(w, h[0], h[2] && PLAYER_DMG[h[2]] ? PLAYER_DMG[h[2]] : h[1], h[2]);
      });
      out.fx.forEach((f) => { if (f[0] === 'gshot') pushFx(w, 'gshot:' + Math.round(f[3] * 10) + ':' + Math.round(f[4] * 10), f[1], f[2]); else pushFx(w, f[0], f[1], f[2]); });
      out.kills.forEach((m) => { w.money += Math.ceil(EP.monsters.TYPES[m.t].bounty / 2); w.st[2]++; w.nightKills++; });
      out.stress.forEach((s) => pushFx(w, 'stress', s[0], s[1]));
      out.segDmg.forEach(([i, d]) => { w.fence[i] = Math.max(0, w.fence[i] - d); });
      out.doors.forEach((id) => { const bit = 1 << DOOR_IDS.indexOf(id); if (bit > 0 && !(w.doors & bit)) { w.doors |= bit; pushFx(w, 'burst', W.doors[id].x, W.doors[id].z); } });
      out.spawn.forEach((s) => { if (w.monsters.length < 44) EP.monsters.spawn(w, s[0], s[1], s[2]); });
      // each quarantined citizen the mega mutant carries off costs the post
      out.stolen.forEach((c) => { w.money -= STOLEN_FINE; w.stolen = (w.stolen || 0) + 1; pushFx(w, 'stolen', 0, 0); void c; });
      // killed while carrying someone: they crawl back into their cell
      w.monsters.forEach((m) => { if (m.st === 2 && m.carry) { const c = m.carry; m.carry = null; const busy = (seat) => w.cell.some((q) => q.seat === seat); const seat = c.seat >= 0 && !busy(c.seat) ? c.seat : EP.director.freeSeat(w); if (seat >= 0) { w.cell.push({ i: c.i, day: c.day, k: c.k, seat }); pushFx(w, 'rescued', m.x, m.z); } } });
    }
    dropBodies(w);
    if (w.ph === 'day' && ps.length && ps.every((p) => !p.alive) && w.t > 2) { w.overReason = 'dead'; startPhase(w, 'over'); }
    if (w.ph === 'day') {
      if (integrity(w).pct <= 0) { if (!w.igT) pushFx(w, 'igzero', 0, 0); w.igT = (w.igT || 0) + dt; if (w.igT >= IG_GRACE) { w.igT = 0; w.overReason = 'integrity'; startPhase(w, 'over'); } } else w.igT = 0;
    } else w.igT = 0;
    if (!w.fence || w.fence.length !== W.segments.length) w.fence = W.segments.map((s) => fenceMax(w, s));
    if (w.ph !== 'over' && w.ph !== 'menu') EP.director.tick(w, dt);
  }
  function allPlayers() {
    const me = { peer: myPeer, x: P.x, z: P.z, y: P.y, ug: P.y < -3, alive: !P.dead, rdy: readyToken, vh: EP.veh ? EP.veh.presence() : 0 };
    if (mode !== 'coop') return [me];
    const list = [me];
    for (const p of EP.net.players()) { if (p.sameTab) continue; const pr = p.presence, pos = pr.p || [0, 0, 0, 0, 0]; const py = +pos[1] || 0; list.push({ peer: p.peer, vh: pr.vh || 0, x: +pos[0] || 0, z: +pos[2] || 0, y: py, ug: py < -3, alive: !pr.dead, rdy: pr.rdy || '' }); }
    return list;
  }
  function allReady(tok) { const ps = allPlayers(); return ps.length > 0 && ps.every((p) => p.rdy === tok); }

  // ---------- actions ----------
  function act(type, ...args) {
    const a = [++actSeq, type, ...args];
    if (isHost()) applyAction(myPeer, a);
    else { myActs.push(a); if (myActs.length > 20) myActs.shift(); EP.net.set({ a: myActs }); }
  }
  function holding(w, peer) { const lh = EP.lab && EP.lab.holding(w, peer); if (lh) return lh; const th = EP.town && EP.town.holding(w, peer); if (th) return th; for (const k of Object.keys(HELD)) if (w.desk[k] === peer) return k; if (w.mail && w.mail.some((p) => p.st === peer)) return 'parcel'; return null; }
  function applyAction(peer, a) {
    const w = world; if (!w) return;
    const type = a[1], D = w.desk;
    if (EP.director.action(w, peer, a)) return;
    if (type === 'door') {
      const id = a[2], idx = DOOR_IDS.indexOf(id); if (idx < 0) return;
      const bit = 1 << idx, open = !(w.doors & bit);
      if (open) w.doors |= bit; else w.doors &= ~bit;
      const pair = W.doors[id] && W.doors[id].pair; if (pair) { const pb = 1 << DOOR_IDS.indexOf(pair); if (open) w.doors |= pb; else w.doors &= ~pb; }
    } else if (type === 'pick') {
      const k = a[2]; if (!HELD[k] || holding(w, peer)) return;
      const cur = D[k];
      if ((k === 'i' || k === 'p') && cur === 'c') D[k] = peer;
      else if (cur === 'd' && ['f', 'f2', 'k1', 'k2', 'k3', 'mg', 'my', 'mr'].includes(k)) D[k] = peer;
    } else if (type === 'place') {
      const k = a[2], where = a[3]; if (D[k] !== peer) return;
      if ((k === 'i' || k === 'p') && where === 'f' && D.f === 'd') { D[k] = 'f'; pushFx(w, 'file:' + peer + ':' + k, 0, 0); }
      else if ((k === 'i' || k === 'p') && where === 'c') D[k] = 'c';
      else if ((k === 's1' || k === 's2' || k === 's3') && where === 'f' && D.f === 'd') { D[k] = 'f'; pushFx(w, 'file:' + peer + ':' + k, 0, 0); }
      else if (['f', 'f2', 'k1', 'k2', 'k3', 'mg', 'my', 'mr'].includes(k) && where === 'd') { D[k] = 'd'; if (k === 'f2' && D.f === 'n') { D.f = 'd'; D.f2 = 'n'; } }
    } else if (type === 'drawer') {
      if (holding(w, peer)) return;
      if (D.f === 'n') { D.f = peer; pushFx(w, 'drawer', 0, 0); }
      else if (D.f2 === 'n' || D.f2 == null) { D.f2 = peer; pushFx(w, 'drawer', 0, 0); }
    } else if (type === 'buyclip') {
      /* the clipboard drawer (Julian): a fresh clipboard with a full pad for 2 coins, for whichever one was binned */
      if (holding(w, peer)) return;
      const nb = ['1', '2', '3'].find((q) => (q === '1' || w.day >= +q) && D['k' + q] === 'x'); if (!nb) return;
      if (w.money < CLIP_COST) { pushGrant(w, peer, 'nofunds'); return; }
      w.money -= CLIP_COST; D['k' + nb] = peer; D['n' + nb] = NB_SHEETS; pushFx(w, 'clipbuy', 0, 0);
    } else if (type === 'binclip') {
      // an empty clipboard goes in the bin by the desk; it is gone until a new one is bought
      const nb = a[2] === 3 ? 3 : a[2] === 2 ? 2 : 1; if (D['k' + nb] !== peer || D['n' + nb] > 0) return;
      D['k' + nb] = 'x'; D['n' + nb] = -1; pushFx(w, 'clipbin', 0, 0);
    } else if (type === 'vscan') {
      if (w.vs === 'window' && w.day >= 3) { w.vscan = w.vi; pushFx(w, 'vscan', -25.55, -2.2); }
    } else if (type === 'rip') {
      const nb = a[2] === 3 ? 3 : a[2] === 2 ? 2 : 1, kk = 'k' + nb, n = 'n' + nb;
      if (D[kk] !== peer || D[n] <= 0) return;
      D[n]--; D[kk] = 'd'; D['s' + nb] = peer; D['m' + nb] = (+a[3] || 0) & 63;
      let c = 0, m = D['m' + nb]; while (m) { c += m & 1; m >>= 1; } D['c' + nb] = c;
    } else if (type === 'draw') {
      const k = 'm' + a[2]; if (!['g', 'y', 'r'].includes(a[2]) || D[k] !== peer || D.f !== 'd' || D.sym) return;
      D.sym = a[2]; D[k] = 'd'; pushFx(w, 'drew:' + peer + ':' + a[2], 0, 0);
    } else if (type === 'hand') {
      if (D.f !== peer) return;
      if (w.shutter) { pushGrant(w, peer, 'shutterdown'); return; }
      if (w.vs !== 'window') { pushGrant(w, peer, 'nobody'); return; }
      const needVis = w.day >= 2, needVit = w.day >= 3;
      if (D.i !== 'f' || D.p !== 'f' || D.s1 !== 'f' || (needVis && D.s2 !== 'f') || (needVit && D.s3 !== 'f') || !D.sym) { pushGrant(w, peer, 'incomplete'); return; }
      const why = EP.director.beforeDecide(w, { g: 'P', y: 'Q', r: 'K' }[D.sym]); if (why) { pushGrant(w, peer, why); return; }
      decide(w, D.sym, peer);
    } else if (type === 'dmg') {
      const m = w.monsters.find((q) => q.id === a[2]); if (!m || m.st === 2) return;
      m.dmgTaken = (m.dmgTaken || 0) + EP.clamp(+a[3] || 0, 0, 400); m.hp -= EP.clamp(+a[3] || 0, 0, 400); if (m.t === 'mega' && w.day < 10) m.hp = Math.max(1, m.hp); // before day 10 it cannot die
      if (m.t === 'spider' && EP.rb) EP.rb.spiderHurt(w, m, peer, EP.clamp(+a[3] || 0, 0, 400));
      if (Array.isArray(a[4]) && m.t !== 'shepherd' && m.t !== 'brute' && m.t !== 'mega' && m.t !== 'spider') { const kb = m.t === 'tank' ? 0.5 : 1; m.kb = [EP.clamp(+a[4][0] || 0, -1.5, 1.5) * kb, EP.clamp(+a[4][1] || 0, -1.5, 1.5) * kb]; m.kbT = 0.18; }
      if (m.home) m.aggro = true;
      if (m.t === 'mimic' && m.st !== 3) m.st = 3;
      if (m.hp <= 0) {
        m.st = 2; m.dead = 0; const T = EP.monsters.TYPES[m.t]; w.money += T.bounty; w.st[2]++; w.nightKills++;
        pushFx(w, 'kill:' + m.t, m.x, m.z);
        if (m.t === 'bloater') {
          allPlayers().forEach((p) => { const d = EP.dist2(p.x, p.z, m.x, m.z); if (p.alive && d < 4) pushHit(w, p.peer, Math.round(30 * (1 - d / 4.5)), 'bloater'); });
          W.segments.forEach((sg) => { const d = EP.dist2(sg.x, sg.z, m.x, m.z); if (d < 3.4) w.fence[sg.i] = Math.max(0, w.fence[sg.i] - 50 * (1 - d / 4)); });
          pushFx(w, 'boom', m.x, m.z);
        }
      }
    } else if (type === 'repair') { const i = a[2]; if (!w.fence || w.fence[i] == null) return; const s = W.segments[i]; w.fence[i] = Math.min(fenceMax(w, s), w.fence[i] + EP.clamp(+a[3] || 14, 0, 30)); }
    else if (type === 'fuel') { const i = a[2]; if (w.fuel[i] == null) return; w.fuel[i] = Math.min(100, w.fuel[i] + FUEL_PER_CAN); pushFx(w, 'pour', W.GENS[i][0], W.GENS[i][1]); }
    else if (type === 'lever') { if (EP.rb && EP.rb.blackout(w)) { pushGrant(w, peer, 'scene_rbpower'); pushFx(w, 'rbleverdead', 0.4, 15.4); return; } if (!w.lever && !w.fuel.some((f) => f > 0)) { pushFx(w, 'nofuel', 9, 18); return; } w.lever = w.lever ? 0 : 1; pushFx(w, w.lever ? 'genon' : 'genoff', 0.4, 15.4); }
    else if (type === 'breaker') {
      const i = a[2]; if (w.br[i] == null) return; const bit = 1 << i;
      if (!(w.bo & bit)) { w.bo |= bit; pushFx(w, 'bopen', -5 + i * 1.6, 19.5); }
      else if (w.br[i] < 3) { w.br[i]++; pushFx(w, w.br[i] >= 3 ? 'bon' + i : 'bflip', -5 + i * 1.6, 19.5); if (breakersOn(w)) pushFx(w, 'allbreakers', 0, 0); }
      else { w.bo &= ~bit; pushFx(w, 'bclose', -5 + i * 1.6, 19.5); }
    } else if (type === 'radio') {
      const i = a[2]; if (i !== 0 && i !== 1) return;
      if (a[3] === 'power') { if (!powered(w)) return; w.radio[i] = w.radio[i] ? 0 : 1; if (!w.radio[i]) w.lock[i] = 0; }
      else if (a[3] === 'lock') { if (powered(w) && w.radio[i] && Math.abs((+a[4] || 0) - w.freq[i]) < 0.6) { w.lock[i] = 1; pushFx(w, online(w) ? 'online' : 'lock' + i, -2, 16.5); } }
    } else if (type === 'cash') { if (!(w.cash > 0)) return; const c = w.cash; w.money += c; w.cash = 0; pushFx(w, 'cashin:' + c, -24.7, 4.4);
    } else if (type === 'dogcmd') { const r = EP.monsters.petCommand(w, peer, allPlayers()); if (r) pushFx(w, r + ':' + peer, 0, 0);
    } else if (type === 'shutter') { w.shutter = w.shutter ? 0 : 1; pushFx(w, w.shutter ? 'shutdown' : 'shutup', -26.2, 0); }
    else if (type === 'hire') {
      if (hiredCount(w) >= maxGuards(w)) { pushGrant(w, peer, 'maxguards'); return; }
      if (!hireGuard(w)) { pushGrant(w, peer, 'nofunds'); return; }
      pushFx(w, 'hired', 16.2, 16.5);
    } else if (type === 'qhire') {
      const why = hireZoneGuard(w); if (why) { pushGrant(w, peer, why); return; }
      pushFx(w, 'qhired', -19.5, 26.6);
    } else if (type === 'cache') {
      if (w.cacheDay === w.day) { pushGrant(w, peer, 'cacheempty'); return; }
      w.cacheDay = w.day; w.money += 60; pushFx(w, 'cache', W.CACHE[0], W.CACHE[1]);
    } else if (type === 'buy') {
      const it = SHOP.find((s) => s.id === a[2]); if (!it) return;
      const cost = price(w, it);
      if (w.money < cost) { pushGrant(w, peer, 'nofunds'); return; }
      const UI = { flood: 0, fence: 1, barr2: 2, glass: 3, fuel: 4, bfloor: 5 };
      if (it.upg in UI && w.upg[UI[it.upg]]) return; if (it.upg === 'pardon' && w.warn <= 0) return;
      if (it.pet && w.pets.filter((d) => d.owner === peer).length >= MAX_PETS) { pushGrant(w, peer, 'maxpets'); return; }
      w.money -= cost;
      if (it.upg === 'barr2') { w.upg[2] = 1; pushFx(w, 'barr2', -12.5, -17); }
      else if (it.upg === 'glass') { w.upg[3] = 1; W.segments.forEach((sg) => { if (sg.kind === 'window') w.fence[sg.i] = fenceMax(w, sg); }); }
      else if (it.upg === 'fuel') w.upg[4] = 1;
      else if (it.upg === 'bfloor') { w.upg[5] = 1; pushFx(w, 'bfloor', 20.5, 16.5); }
      if (it.upg === 'flood') w.upg[0] = 1;
      else if (it.upg === 'fence') { w.upg[1] = 1; W.segments.forEach((s) => { w.fence[s.i] = Math.min(fenceMax(w, s), w.fence[s.i] * 1.5); }); }
      else if (it.upg === 'pardon') w.warn = Math.max(0, w.warn - 1);
      if (it.pet) { const kx = EP.worldExtra.KENNEL; w.pets.push({ id: w.pid++, owner: peer, x: kx[0] - 2.2, z: kx[1] - 0.4, hp: DOG_HP, cd: 0, ry: 0, moving: 0, col: [0x5a4630, 0x2a2420, 0x8a7a5a][w.pid % 3] }); pushFx(w, 'newdog', kx[0] - 2.2, kx[1]); }
      pushGrant(w, peer, it.id);
    } else if (type === 'shift') {
      if (!lit(w)) { pushGrant(w, peer, 'nopower'); return; }
      w.shift = w.shift ? 0 : 1; pushFx(w, w.shift ? 'shifton' : 'shiftoff', W.SHIFT_BOX[0], W.SHIFT_BOX[2]);
    } else if (type === 'buzz') {
      if (!lit(w)) { pushGrant(w, peer, 'nopower'); return; }
      pushFx(w, 'buzzpress', -24.8, 2.3);
      const blocked = EP.director.buzzBlocked(w); if (blocked && w.ph === 'day') { pushGrant(w, peer, 'scene_' + blocked); return; }
      if (w.ph !== 'day') { pushGrant(w, peer, 'notday'); return; }
      if (!w.shift) { pushGrant(w, peer, 'noshift'); return; }
      if (!online(w)) { pushGrant(w, peer, 'offline'); return; }
      if (w.vs !== 'none') { pushGrant(w, peer, 'busy'); return; }
      if (w.vi >= w.vcount) { pushGrant(w, peer, 'nomore'); return; }
      callNext(w);
    } else if (type === 'bag') {
      const b = (w.bodies || []).find((q) => q.id === a[2]); if (!b) return;
      if (b.pu) { pushGrant(w, peer, 'purplebag'); return; }
      const fill = +a[3] || 0, need = BAG_ONE; // a bag holds three of anything: bodies or cubes
      if (fill + need > 1.001) { pushGrant(w, peer, 'bagfull'); return; }
      w.bodies = w.bodies.filter((q) => q !== b); pushGrant(w, peer, 'bagged:' + b.k); pushFx(w, 'bagged', b.x, b.z);
    } else if (type === 'carry') {
      // lift a red-cut body to carry it to the lab
      const b = (w.bodies || []).find((q) => q.id === a[2] && q.pu && q.k === 0); if (!b || holding(w, peer)) return;
      w.bodies = w.bodies.filter((q) => q !== b); EP.lab.ensure(w).cr[peer] = b.t; pushFx(w, 'carry', b.x, b.z);
    } else if (type === 'dropc') {
      const lb = EP.lab.ensure(w); if (lb.cr[peer] == null) return;
      w.bodies = w.bodies || []; w.bid = w.bid || 1; w.bodies.push({ id: w.bid++, k: 0, t: lb.cr[peer], x: +a[2] || 0, z: +a[3] || 0, ry: +a[4] || 0, pu: 1 }); delete lb.cr[peer]; pushFx(w, 'dropc', +a[2] || 0, +a[3] || 0);
    } else if (type === 'dropbox') {
      const lb = EP.lab.ensure(w); if (lb.hb !== peer) return; if (lb.hs === 1) { lb.bx = lb.bx || 2; } lb.hb = ''; lb.hs = 0; pushFx(w, 'dropbox', 0, 0);
    } else if (type === 'drop') {
      // something put down with E: a jerry can or a trash bag (with whatever is in it)
      const t = a[2] === 'jerry' ? 0 : a[2] === 'bag' ? 1 : a[2] === 'inv' && EP.player.KINDS.indexOf(a[3]) >= 0 ? 2 + EP.player.KINDS.indexOf(a[3]) : -1; if (t < 0) return;
      w.items = w.items || []; if (w.items.length >= MAX_ITEMS) w.items.shift();
      w.iid = w.iid || 1;
      const id = w.iid++;
      w.items.push({ id, t, n: t >= 2 ? EP.clamp(+a[8] | 0, 0, 99) : 0, f: t === 1 ? Math.round(EP.clamp(+a[3] || 0, 0, 1) * 2) / 2 : 0, x: EP.clamp(+a[4] || 0, -300, 300), z: EP.clamp(+a[5] || 0, -300, 300), y: itemY(+a[6] || 0), ry: id * 2.39 });
      pushFx(w, 'putdown:' + t, +a[4] || 0, +a[5] || 0);
    } else if (type === 'pickitem') {
      const it = (w.items || []).find((q) => q.id === a[2]); if (!it) return;
      w.items = w.items.filter((q) => q !== it); pushGrant(w, peer, 'item:' + it.t + ':' + Math.round(it.f * 2) + ':' + (it.n || 0));
    } else if (type === 'dump') {
      const fill = EP.clamp(+a[2] || 0, 0, 1), pay = 0; /* trash runs are unpaid */ void fill;
      w.money += pay; const d = EP.worldExtra.DUMPSTER; pushFx(w, 'dump:' + pay, d[0], d[1]);
    } else if (type === 'glass') {
      const sg = W.segments.find((q) => q.kind === 'window'); if (!sg || w.fence[sg.i] >= fenceMax(w, sg)) return;
      if (w.money < 15) { pushGrant(w, peer, 'nofunds'); return; }
      w.money -= 10; w.fence[sg.i] = fenceMax(w, sg); pushFx(w, 'glassfix', -26, 0);
    } else if (type === 'shootVisitor') {
      if (a[2] === w.vi && (w.vs === 'window' || w.vs === 'walk')) { w.vs = 'window'; decide(w, 'r', peer, true); }
    }
  }
  function processRemoteActions() {
    if (mode !== 'coop' || !isHost()) return;
    for (const p of EP.net.players()) {
      if (p.sameTab) continue;
      const acts = Array.isArray(p.presence.a) ? p.presence.a : [];
      if (lastSeen[p.peer] == null) lastSeen[p.peer] = adoptIgnore ? acts.reduce((m, a) => Math.max(m, +a[0] || 0), 0) : 0;
      for (const a of acts) { if (!Array.isArray(a) || !(+a[0] > lastSeen[p.peer])) continue; lastSeen[p.peer] = +a[0]; try { applyAction(p.peer, a); } catch (e) { console.error(e); } }
    }
  }

  // ---------- packing for co-op ----------
  function pack(w) {
    const ps = allPlayers();
    const near = (m) => ps.reduce((a, p) => Math.min(a, EP.dist2(p.x, p.z, m.x, m.z)), 1e9);
    const mons = w.monsters.slice().sort((a, b) => near(a) - near(b)).slice(0, 28);
    return {
      s: w.seed, d: w.day, p: PH.indexOf(w.ph), t: Math.round(w.t * 10) / 10, c: Math.round(w.clock), vi: w.vi, vs: w.vs, vx: Math.round(w.vx * 10), vz: Math.round(w.vz * 10), vo: w.vo, vc: w.vcount,
      dec: w.dec, cor: w.cor, mk: w.mk, m: w.money, w: w.warn, st: w.st, f: (w.fence || []).map((x) => Math.round(x)), dr: w.doors,
      fu: w.fuel.map((x) => Math.round(x * 10) / 10), lv: w.lever, sf: w.shift, br: w.br, bo: w.bo, ra: w.radio, lk: w.lock, fq: w.freq, sh: w.shutter, ca: w.cash || 0, dk: DESK_KEYS.map((k) => w.desk[k]), vsc: w.vscan == null ? -1 : w.vscan, cd: w.cacheDay,
      gu: w.guards.map((g) => [g.id, Math.round(g.x * 10), Math.round(g.z * 10), Math.round((g.ry || 0) * 100), Math.max(0, Math.round(g.hp)), g.moving ? 1 : 0, (g.aim ? 1 : 0) + (g.base ? 2 : 0)]),
      pt: w.pets.map((d) => [d.id, d.owner, Math.round(d.x * 10), Math.round(d.z * 10), Math.round((d.ry || 0) * 100), Math.max(0, Math.round(d.hp)), d.moving || 0, (d.mode ? 1 : 0) | ((d.bt || 0) << 1) | (d.stay ? 16 : 0), d.col]),
      mo: EP.monsters.pack(mons), h: w.hits, fx: w.fx, gr: w.grants, n: w.nid, u: w.upg, pen: w.pen.map((q) => q.i), nl: w.nightLen, r: w.retry, te: w.todayEarn, tm: w.todayMist, nk: w.nightKills, wg: w.wage || 0, ig: w.igT > 0 ? Math.ceil(IG_GRACE - w.igT) : undefined, et: w.endT > 0 ? Math.ceil(CHECK_GRACE - w.endT) : undefined, or: w.overReason || '', en: w.endless ? 1 : 0, e: w.e || 0, ck: w.checks,
      lw: w.lv ? [w.lv.i, w.lv.vo, Math.round(w.lv.x * 10), Math.round(w.lv.z * 10)] : 0,
      dr2: EP.director.pack(w),
      sg: (w.sg || []).map((g) => [g.id, Math.round(g.x * 10), Math.round(g.z * 10), Math.round((g.ry || 0) * 100), Math.max(0, Math.round(g.hp)), g.moving ? 1 : 0, g.aim ? 1 : 0, g.slot]),
      /* bodies: id as a step from the previous id (mostly 1), facing to a quarter radian: keeps the presence small */
      bd: (w.bodies || []).reduce((arr, b, i, all) => { arr.push(i ? b.id - all[i - 1].id : b.id, ((b.pv || 0) << 6) + (b.pu ? 32 : 0) + b.k * 16 + b.t, Math.round(b.x * 4), Math.round(b.z * 4), Math.round(b.ry * 4) % 25); return arr; }, []),
      it: (w.items || []).reduce((arr, q) => { const b = floorBase(q.y); arr.push(q.id, Math.round(q.f * 2) + 4 * b + 16 * q.t + 512 * (q.n || 0) + 51200 * EP.clamp(Math.round((q.y - FLOORS[b]) / 0.02), 0, 63), Math.round(q.x * 10), Math.round(q.z * 10)); return arr; }, []),
      sl: w.stolen || 0
    };
  }
  function unpack(k) {
    const o = {
      seed: k.s, day: k.d, ph: PH[k.p] || 'brief', t: k.t, clock: k.c, vi: k.vi, vs: k.vs, vx: k.vx / 10, vz: k.vz / 10, vo: k.vo, vcount: k.vc,
      dec: k.dec || '', cor: k.cor || '', mk: k.mk || [], money: k.m, warn: k.w, st: k.st || [0, 0, 0, 0, 0, 0, 0], fence: k.f || [], doors: k.dr || 0,
      fuel: k.fu || [0, 0, 0], lever: k.lv || 0, shift: k.sf || 0, br: k.br || [0, 0, 0, 0, 0], bo: k.bo || 0, radio: k.ra || [0, 0], lock: k.lk || [0, 0], freq: k.fq || [98, 98], cash: k.ca || 0, shutter: k.sh || 0, desk: Array.isArray(k.dk) ? DESK_KEYS.reduce((o, key, i) => { o[key] = k.dk[i]; return o; }, {}) : (k.dk || freshDesk(null)), vscan: k.vsc == null ? -1 : k.vsc, cacheDay: k.cd || 0,
      guards: (k.gu || []).map((g) => ({ id: g[0], x: g[1] / 10, z: g[2] / 10, ry: g[3] / 100, hp: g[4], moving: g[5], aim: g[6] & 1, base: (g[6] & 2) ? 1 : 0 })),
      pets: (k.pt || []).map((d) => ({ id: d[0], owner: d[1], x: d[2] / 10, z: d[3] / 10, ry: d[4] / 100, hp: d[5], moving: d[6], mode: d[7] & 1, bt: (d[7] >> 1) & 7, stay: (d[7] & 16) ? 1 : 0, col: d[8] })),
      monsters: EP.monsters.unpack(k.mo), hits: k.h || [], fx: k.fx || [], grants: k.gr || [], nid: k.n || 1, upg: k.u || [0, 0], pen: (k.pen || []).map((i) => ({ i })), nightLen: k.nl || 120, retry: k.r || 0,
      e: k.e || 0, todayEarn: k.te || 0, todayMist: k.tm || 0, nightKills: k.nk || 0, wage: k.wg || 0, overReason: k.or || '', igLeft: k.ig || 0, endLeft: k.et || 0, endless: !!k.en, checks: k.ck || 0,
      lv: k.lw ? { i: k.lw[0], vo: k.lw[1], x: k.lw[2] / 10, z: k.lw[3] / 10, path: [], t: 0 } : null, vpath: [], spawnQ: []
    };
    EP.director.unpack(k.dr2 || {}, o);
    o.sg = (k.sg || []).map((g) => { const slot = g[7] || 0, P2 = EP.worldExtra.SGUARD_POSTS; return Object.assign({ id: g[0], x: g[1] / 10, z: g[2] / 10, ry: g[3] / 100, hp: g[4], moving: g[5], aim: g[6], slot, armor: 1, cd: 1 }, slot < 2 ? { station: 1, post: P2[slot], face: Math.PI } : { qz: 1 }); });
    o.items = []; const itp = k.it || []; for (let i = 0; i + 3 < itp.length; i += 4) { const v = itp[i + 1], r = v % 51200; o.items.push({ id: itp[i], t: (r >> 4) & 31, n: r >> 9, f: (r & 3) / 2, x: itp[i + 2] / 10, z: itp[i + 3] / 10, y: (FLOORS[(r >> 2) & 3] || 0) + Math.floor(v / 51200) * 0.02, ry: itp[i] * 2.39 }); }
    o.iid = o.items.reduce((a, q) => Math.max(a, q.id + 1), 1); o.stolen = k.sl || 0;
    o.bodies = []; const bd = k.bd || []; let bid = 0; for (let i = 0; i + 4 < bd.length; i += 5) { bid = i ? bid + bd[i] : bd[i]; o.bodies.push({ id: bid, k: (bd[i + 1] >> 4) & 1, pu: (bd[i + 1] >> 5) & 1, pv: (bd[i + 1] >> 6) & 3, t: bd[i + 1] & 15, x: bd[i + 2] / 4, z: bd[i + 3] / 4, ry: bd[i + 4] / 4 }); }
    if (!o.upg || o.upg.length < 6) o.upg = (o.upg || []).concat([0, 0, 0, 0, 0, 0]).slice(0, 6);
    return o;
  }
  function adopt(snap) {
    world = Object.assign(newWorld(snap.seed), snap);
    world.monsters = snap.monsters.map((m) => Object.assign({ cd: 0, seg: -1, life: 30, stuck: 0, side: Math.random() * 2 - 1, scream: 8, summon: 10, dead: m.st === 2 ? 0 : undefined, carry: m.ci >= 0 ? { i: m.ci, day: m.cday, k: 0, seat: -1 } : null }, m));
    world.guards = snap.guards.map((g, i) => Object.assign({ cd: 1, slot: i, post: W.GUARD_POSTS[i % 4] }, g));
    world.pets = snap.pets.map((d) => Object.assign({ cd: 0 }, d));
    world.sg = (snap.sg || []).map((g) => Object.assign({ cd: 1 }, g)); world.sgid = world.sg.reduce((a, g) => Math.max(a, g.id + 1), 1); staffStation(world);
    world.bodies = (snap.bodies || []).slice(); world.bid = world.bodies.reduce((a, b) => Math.max(a, b.id + 1), 1);
    world.gid = world.guards.reduce((a, g) => Math.max(a, g.id + 1), 1); world.pid = world.pets.reduce((a, d) => Math.max(a, d.id + 1), 1);
    EP.monsters.setNextId(world.monsters.reduce((a, m) => Math.max(a, m.id + 1), 1) + 1000);
    world.nid = snap.nid + 500;
    if (world.vs === 'walk') world.vpath = QPATH.filter((p) => p[1] > world.vz + 0.05).map((p) => p.slice());
    if (world.lv) world.lv.path = world.lv.vo === 'P' ? [[-30.5, 34]] : [];
    // guards lose their orders when the host changes: whoever was being escorted waits for a player
    world.esc.forEach((e) => { if (e.st !== 'follow') e.st = 'player'; });
    if (world.ph === 'evening' || world.ph === 'night') world.ph = 'dawn';
    adoptIgnore = true; for (const k in lastSeen) delete lastSeen[k];
  }
  function isHost() { return mode !== 'coop' || EP.net.isHost(); }

  // ====================== CLIENT APPLY ======================
  let lastFenceKey = '', lastDoors = -1, lastPh = '';
  let visModel = null, leaverModel = null, queueModels = [], penModels = new Map(), guardViews = new Map(), dogViews = new Map(), sguardViews = new Map(), bodyViews = new Map(), itemViews = new Map();
  const corpses = [], dogCorpses = [];
  const escortSpot = { on: false, i: -1, position: { x: 0, z: 0 } };
  const tracers = [];
  const tmpV = new THREE.Vector3();
  function vis(i) { return visitor({ seed: S.seed, day: S.day }, i); }
  function myHeld() { if (jerry) return 'jerry'; if (bag != null) return 'bag'; if (!S) return null; const k = holding(S, myPeer); return k === 'parcel' || k === 'corpse' || k === 'labbox' || k === 'polebag' || k === 'brkbag' ? k : k ? HELD[k] : null; }
  // ---- desk animations everyone at the post sees: the folder opening to take a document, the marker drawing
  const deskFx = { file: null, draw: null };
  const _hv = new THREE.Vector3();
  function peerHand(peer) {
    if (peer === myPeer || mode !== 'coop') { W.camera.getWorldPosition(_hv); const yaw = P.yaw; _hv.x += -Math.sin(yaw) * 0.35; _hv.z += -Math.cos(yaw) * 0.35; _hv.y -= 0.28; return _hv.clone(); }
    const a = remote.get(peer); if (!a) return new THREE.Vector3(-24.2, 1.1, 0);
    const u = a.g.userData; u.arms[1].hand.getWorldPosition(_hv); return _hv.clone();
  }
  function docMesh(k) {
    const g = new THREE.Group();
    if (k === 'i') { const b = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.008, 0.15), new THREE.MeshStandardMaterial({ color: 0x7a2a1a })); g.add(b); }
    else { const col = k === 'p' ? 0xd7dfc9 : k === 's2' ? 0xe8d8d0 : k === 's3' ? 0xd8e2ee : 0xf0ece0; const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.003, 0.28), new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 })); g.add(b);
      for (let r = 0; r < 6; r++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.001, 0.008), new THREE.MeshBasicMaterial({ color: 0x555555 })); l.position.set(-0.02, 0.002, -0.1 + r * 0.035); g.add(l); } }
    return g;
  }
  function startFileAnim(peer, k) {
    if (!S || S.desk.f !== 'd' && peer === myPeer && false) return;
    if (deskFx.file) scene.remove(deskFx.file.m);
    const m = docMesh(k); const from = peerHand(peer); m.position.copy(from); scene.add(m);
    deskFx.file = { t: 0, len: 1.05, m, from, snd: 0 }; EP.audio.paper();
  }
  // points on the symbol stroke (in the folder canvas, 256 x 340) for the marker tip to follow
  function symPoint(sym, p) {
    p = EP.clamp(p, 0, 1); const L = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    if (sym === 'g') return p < 0.5 ? L([70, 190], [110, 235], p * 2) : L([110, 235], [190, 125], (p - 0.5) * 2);
    if (sym === 'y') { const pts = [[128, 125], [195, 255], [61, 255], [128, 125]]; const sg = Math.min(2, Math.floor(p * 3)); return L(pts[sg], pts[sg + 1], p * 3 - sg); }
    return p < 0.5 ? L([68, 130], [188, 250], p * 2) : L([188, 130], [68, 250], (p - 0.5) * 2);
  }
  function startDrawAnim(peer, sym) {
    if (!W.markers[sym]) return;
    if (deskFx.draw) endDrawAnim(deskFx.draw);
    /* the marker comes out of the cup in a gloved hand, the cap comes off, the tip goes down on the cover and draws the
       symbol stroke by stroke (the ink follows the tip), then lifts away. Your view leans in and zooms on the cover
       while you draw, so it is plain what is being written. */
    const m = new THREE.Group(), mk = W.markers[sym].clone(); mk.visible = true; mk.position.set(0, 0, 0); mk.rotation.set(0, 0, 0); m.add(mk); m.scale.setScalar(1.35);
    const glove = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.85 }); // a full black hand (Julian)
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.08), glove); palm.position.set(0.035, 0.05, 0); m.add(palm);
    for (let k = 0; k < 3; k++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.018, 0.05), glove); f.position.set(0.012, 0.035 + k * 0.016, 0.03); m.add(f); }
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.04, 0.018), glove); thumb.position.set(-0.01, 0.05, -0.02); m.add(thumb);
    const cuffM = new THREE.MeshStandardMaterial({ color: 0xa8221a, roughness: 0.8 });
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.05, 8), cuffM); cuff.rotation.z = Math.PI / 2 - 0.5; cuff.position.set(0.085, 0.085, 0); m.add(cuff);
    const from = peerHand(peer); m.position.copy(from); scene.add(m);
    /* the drawing is done by that guard's own arm: an upper arm and a forearm run from their shoulder to the glove on the
       marker (the remote guard's own right arm is hidden meanwhile), so everyone at the post sees who draws what */
    const coat = new THREE.MeshStandardMaterial({ color: 0x3b3c3e, roughness: 0.95 }); // a dark grey sleeve, red at the cuff (Julian)
    const seg = (r0, r1) => { const geo = new THREE.CylinderGeometry(r1, r0, 1, 8); geo.translate(0, 0.5, 0); const s = new THREE.Mesh(geo, coat); s.frustumCulled = false; scene.add(s); return s; };
    const arm = { up: seg(0.058, 0.05), fore: seg(0.05, 0.042), elbow: new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), coat) }; scene.add(arm.elbow);
    const ra = peer !== myPeer && mode === 'coop' ? remote.get(peer) : null; if (ra) ra.g.userData.arms[1].sh.visible = false;
    deskFx.draw = { t: 0, len: 2.75, m, from, sym, peer, lift: 0, arm, ra };
    EP.world.paintFolder(null, 0); setTimeout(() => EP.audio.scribble(1.8), 420); EP.audio.click(900, 0.05, 0.01); // the cap pops off
    if (peer === myPeer) EP.fx.subtitle({ g: 'Drawing a GREEN tick on the case file: PASS', y: 'Drawing a YELLOW triangle on the case file: QUARANTINE', r: 'Drawing a RED cross on the case file: KILL' }[sym] || '', 2.6);
  }
  function endDrawAnim(da) {
    scene.remove(da.m); if (da.arm) { scene.remove(da.arm.up); scene.remove(da.arm.fore); scene.remove(da.arm.elbow); }
    if (da.ra) da.ra.g.userData.arms[1].sh.visible = true;
    if (deskFx.draw === da) deskFx.draw = null;
  }
  const _sh = new THREE.Vector3(), _wr = new THREE.Vector3(), _el = new THREE.Vector3(), _ax = new THREE.Vector3(), _bd = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
  function placeSeg(mesh, a, b) { _ax.subVectors(b, a); const len = _ax.length() || 0.001; mesh.position.copy(a); mesh.scale.set(1, len, 1); mesh.quaternion.setFromUnitVectors(_up, _ax.multiplyScalar(1 / len)); }
  // two-bone arm from the shoulder to the wrist, the elbow bending down and out
  function poseDrawArm(da) {
    if (!da.arm) return;
    if (da.peer === myPeer || mode !== 'coop') { W.camera.getWorldPosition(_sh); const yaw = P.yaw; _sh.x += Math.cos(yaw) * 0.24 - Math.sin(yaw) * 0.02; _sh.z += -Math.sin(yaw) * 0.24 - Math.cos(yaw) * 0.02; _sh.y -= 0.3; }
    else if (da.ra) da.ra.g.userData.arms[1].sh.getWorldPosition(_sh); else return;
    da.m.updateMatrixWorld(); _wr.set(0.11, 0.1, 0); da.m.localToWorld(_wr);
    const d = _sh.distanceTo(_wr), L = Math.max(0.3, d / 2 + 0.01), a = d / 2, h = Math.sqrt(Math.max(0, L * L - a * a));
    _ax.subVectors(_wr, _sh).normalize(); _bd.set(0, -1, 0).addScaledVector(_ax, _ax.y); if (_bd.lengthSq() < 1e-4) _bd.set(1, 0, 0); _bd.normalize();
    _el.copy(_sh).addScaledVector(_ax, a).addScaledVector(_bd, h);
    placeSeg(da.arm.up, _sh, _el); placeSeg(da.arm.fore, _el, _wr); da.arm.elbow.position.copy(_el);
  }
  const _fp = new THREE.Vector3();
  function folderPoint(u, v, lift) { // a point on the case-file cover, from canvas coordinates
    const F = W.deskItems.folder, sx = (u / 256 - 0.5) * 0.36, sz = (v / 340 - 0.5) * 0.48;
    _fp.set(sx, F.userData.coverPiv.position.y + 0.01 + (lift || 0), sz); return F.localToWorld(_fp.clone());
  }
  function tickDeskFx(dt) {
    const I = W.deskItems, F = I.folder, cv = F.userData.coverPiv;
    let open = 0;
    const fa = deskFx.file;
    if (fa) {
      fa.t += dt; const t = fa.t / fa.len;
      // the cover swings open, the document glides in on a little arc, the cover drops shut on it
      open = t < 0.3 ? EP.smooth(t / 0.3) : t < 0.7 ? 1 : 1 - EP.smooth((t - 0.7) / 0.3);
      const k = EP.smooth(EP.clamp((t - 0.12) / 0.5, 0, 1)), to = F.position.clone(); to.y += 0.012;
      fa.m.position.lerpVectors(fa.from, to, k); fa.m.position.y += Math.sin(k * Math.PI) * 0.12; fa.m.rotation.y = F.rotation.y * k; fa.m.rotation.x = (1 - k) * -0.6;
      fa.m.visible = t < 0.72;
      if (t > 0.72 && !fa.snd) { fa.snd = 1; EP.audio.thud(F.position.x, F.position.z, 0.25); EP.audio.click(700, 0.06, 0.01); }
      if (t >= 1) { scene.remove(fa.m); deskFx.file = null; }
    }
    if (cv) { cv.rotation.z = EP.damp(cv.rotation.z, open * 2.75, 18, dt); }
    const da = deskFx.draw;
    if (da) {
      da.t += dt; const t = da.t;
      let pos, tilt = 0.35;
      const T0 = 0.42, T1 = 2.22; // reach, then 1.8 s of strokes, then lift away
      if (t < T0) { const [u, v] = symPoint(da.sym, 0); pos = folderPoint(u, v, 0.1).lerp(da.from, 1 - EP.smooth(t / T0)); tilt = 0.35 + (1 - t / T0) * 0.4; }
      else if (t < T1) { const p = (t - T0) / (T1 - T0), [u, v] = symPoint(da.sym, p); EP.world.paintFolder(da.sym, p); pos = folderPoint(u, v, 0.083 + Math.abs(Math.sin(p * 46)) * 0.003); tilt = 0.35 + Math.sin(p * 30) * 0.07; }
      else { const [u, v] = symPoint(da.sym, 1); pos = folderPoint(u, v, 0.09 + (t - T1) * 0.55); tilt = 0.35 - (t - T1) * 0.6; }
      da.m.position.copy(pos); da.m.rotation.set(0, F.rotation.y, tilt);
      // my own drawing: step up to the desk so the marker is within arm's reach
      if (da.peer === myPeer && t < T0 + 0.2) { const hx = P.x - pos.x, hz = P.z - pos.z, hd = Math.hypot(hx, hz); if (hd > 0.85 && hd < 2.6) { const k = Math.min(1, dt * 6); P.x += (pos.x + hx / hd * 0.8 - P.x) * k; P.z += (pos.z + hz / hd * 0.8 - P.z) * k; } }
      poseDrawArm(da);
      // my own drawing: the view turns to the tip, leans down to it and zooms in
      if (da.peer === myPeer) {
        W.camera.getWorldPosition(_hv); const dx = pos.x - _hv.x, dz = pos.z - _hv.z, want = -Math.atan2(_hv.y - pos.y, Math.hypot(dx, dz));
        if (t < T1 + 0.2) { P.pitch = EP.damp(P.pitch, Math.max(want, -1.3), 5, dt); P.yaw = EP.angLerp(P.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 5)); P.zoomFov = 40; }
        else P.zoomFov = 0;
      }
      if (t >= T1 && !da.done) { da.done = 1; EP.world.paintFolder(da.sym, 1); EP.audio.click(1800, 0.05, 0.006); setTimeout(() => EP.audio.click(1100, 0.05, 0.01), 160); } // the cap clicks back on
      if (t >= da.len) { endDrawAnim(da); if (da.peer === myPeer) P.zoomFov = 0; }
    }
  }
  function deskPlace(mesh, target, ry, dt) {
    if (!mesh.visible) { mesh.visible = true; W.camera.getWorldPosition(tmpV); mesh.position.set(tmpV.x, tmpV.y - 0.3, tmpV.z); }
    mesh.position.x = EP.damp(mesh.position.x, target[0], 14, dt); mesh.position.y = EP.damp(mesh.position.y, target[1], 14, dt); mesh.position.z = EP.damp(mesh.position.z, target[2], 14, dt);
    mesh.rotation.y = EP.angLerp(mesh.rotation.y, ry || 0, Math.min(1, dt * 10));
  }

  function applyState(dt) {
    if (!S) return;
    if (S.fence && S.fence.length) { const key = S.fence.join(',') + '|' + S.upg[1]; if (key !== lastFenceKey) { lastFenceKey = key; W.segments.forEach((s, i) => W.setSegHP(i, S.fence[i] != null ? S.fence[i] : s.hp, fenceMax(S, s))); } }
    if (S.doors !== lastDoors) { DOOR_IDS.forEach((id, i) => W.setDoor(id, !!(S.doors & (1 << i)), lastDoors === -1)); lastDoors = S.doors; }
    const def = EP.days.get(S.day) || EP.days.get(1), env = W.env;
    let night = 0;
    if (S.ph === 'dawn') night = 1; else if (S.ph === 'over') night = 0.9; else if (S.ph === 'brief') night = 0.15;
    env.night = EP.damp(env.night, night, 1.2, dt); env.power = lit(S);
    /* days 1 and 2 are clear and still: no rain, no fog, you can see to the mountains. From day 3 the fog comes in
       every morning and is a little thicker every day, until on day 11 you can barely see across the base. On the
       Humvee expeditions the air is clear */
    const expd = !!(EP.veh && EP.veh.onMission && EP.veh.onMission(S));
    env.rain = S.day <= 2 || expd ? 0 : def.weather.rain || 0; env.storm = !!def.weather.storm && S.ph === 'dawn' && !expd; env.clock = S.ph === 'day' ? S.clock || 480 : S.ph === 'brief' ? 470 : 1140;
    env.floodBoost = S.upg[0] ? 1.7 : 1;
    if (EP.sky) {
      const full = EP.sky.dayFog(S.day), k = EP.fogRoll ? EP.fogRoll.ramp(S) : 1, morning = Math.max(EP.sky.CLEAR, S.day > 3 ? EP.sky.dayFog(S.day - 1) * 0.55 : 0.004);
      env.fog = expd ? EP.sky.CLEAR : S.day <= 2 ? EP.sky.CLEAR : EP.lerp(morning, full, k);
      if (EP.fogRoll) EP.fogRoll.update(S, dt, expd);
      if (EP.forest && S.day >= 3 && !expd) env.fog += EP.forest.fogExtra(P.x, P.z) * EP.clamp((S.day - 2) / 6, 0.2, 1);
    } else {
      env.fog = (def.weather.fog || 0.045) + (S.ph === 'night' ? 0.012 : 0);
      if (EP.fogRoll) { env.fog += EP.fogRoll.extra(S); EP.fogRoll.update(S, dt); }
      if (EP.forest) env.fog += EP.forest.fogExtra(P.x, P.z);
    }
    W.shutterDown = !!S.shutter;
    // a fence or gate torn open: the sirens wail and the poles light up across the base
    if (S.fence) { if (prevFence && S.ph === 'night' || prevFence && S.ph === 'day') { const hit = W.segments.some((sg) => sg.kind !== 'window' && S.fence[sg.i] <= 0 && prevFence[sg.i] > 0); if (hit) { if ((S.monsters || []).filter((m) => m.st !== 2 && Math.hypot(m.x, m.z) < 70).length > 5) EP.audio.siren(12); D_fear(); EP.fx.toast('BREACH! The fence is down: the changed are inside the wire!', 'bad', 4000); } } prevFence = S.fence.slice(); }
    const genD = EP.dist2(P.x, P.z, 9, 18);
    EP.audio.setAmbience({ wind: 0.6 + env.night * 0.4, rain: env.rain, drone: S.ph === 'dawn' ? 0.5 : 0.25, droneCut: 160, gen: env.power ? EP.clamp(1 - genD / 24, 0, 1) : 0, buzz: env.power && env.night > 0.5 ? 1 : 0 });
    const run = S.fuel.findIndex((q) => q > 0);
    W.gens.forEach((g, i) => { const f = S.fuel[i] || 0; g.gauge.scale.x = Math.max(0.01, f / 100); g.gauge.position.x = -0.3 - 0.24 * (1 - f / 100); g.lamp.material.emissive.setHex(env.power && run === i ? 0x3aff3a : f > 0 ? 0xd9b42a : 0xff2a1a); g.g.position.y = env.power && run === i ? Math.sin(performance.now() / 30) * 0.004 : 0; });
    W.lever.rotation.z = EP.damp(W.lever.rotation.z, S.lever ? 0.9 : -0.9, 10, dt);
    W.shift.on = !!S.shift; W.shift.powered = env.power;
    W.breakers.forEach((b, i) => { b.open = !!(S.bo & (1 << i)); b.n = S.br[i]; });
    const pw = powered(S);
    W.radios.forEach((r, i) => {
      const on = pw && S.radio[i];
      r.face.material.emissiveIntensity = on ? (S.lock[i] ? 1.6 : 0.7) : 0;
      r.lamp.material.emissive.setHex(S.lock[i] ? 0x3aff3a : 0xff2a1a); r.lamp.material.emissiveIntensity = on ? 1.5 : 0;
      r.needle.position.x = S.lock[i] ? ((S.freq[i] - 98) / 20) * 0.6 : Math.sin(performance.now() / 900 + i) * 0.25;
    });
    W.cacheOpen = S.cacheDay === S.day;
    W.barriers.north.target = (S.vs === 'walk' && S.vz > -12.5 && S.vz < -6) ? 1 : 0;
    W.barriers.south.target = (S.lv && S.lv.vo === 'P' && S.lv.z > -1 && S.lv.z < 9) ? 1 : 0;
    // desk items
    const held = myHeld();
    if (P.held !== held) { P.held = held; P.showSlot(); P.renderHotbar(); }
    const D = S.desk, SL = W.SLOTS, I = W.deskItems;
    if (D.f === 'd') deskPlace(I.folder, SL.folder, 0.05, dt); else I.folder.visible = false;
    if (D.f2 === 'd') deskPlace(I.folder2, SL.folder2, -0.12, dt); else I.folder2.visible = false;
    tickDeskFx(dt); talkTick(dt);
    if (D.k1 === 'd') deskPlace(I.nb1, SL.nb1, -0.1, dt); else I.nb1.visible = false;
    if (D.k2 === 'd') deskPlace(I.nb2, SL.nb2, -0.05, dt); else I.nb2.visible = false;
    if (I.nb3) { if (D.k3 === 'd') deskPlace(I.nb3, SL.nb3, 0.08, dt); else I.nb3.visible = false; I.nb3.userData.pages.scale.y = Math.max(0.05, (D.n3 || 0) / NB_SHEETS); }
    I.nb1.userData.pages.scale.y = Math.max(0.05, D.n1 / NB_SHEETS); I.nb2.userData.pages.scale.y = Math.max(0.05, D.n2 / NB_SHEETS);
    /* an empty pad is just the brown board */ I.nb1.userData.pages.visible = D.n1 > 0; I.nb2.userData.pages.visible = D.n2 > 0; if (I.nb3) I.nb3.userData.pages.visible = (D.n3 || 0) > 0;
    EP.desk.setPages(0, D.n1); EP.desk.setPages(1, D.n2); EP.desk.setPages(2, D.n3 || 0);
    vitalsMonitor(dt);
    // documents inside the folder are hidden in it; only the cover (with the drawn symbol) shows
    if (D.i === 'c') deskPlace(I.id, SL.counterId, 0.2, dt); else I.id.visible = false;
    if (D.p === 'c') deskPlace(I.paper, SL.counterPaper, -0.15, dt); else I.paper.visible = false;
    const fill = (D.i === 'f') + (D.p === 'f') + (D.s1 === 'f') + (D.s2 === 'f') + (D.s3 === 'f'); I.folder.userData.stack.scale.y = 1 + fill * 0.8; I.folder.userData.stack.position.y = -0.003 + fill * 0.0024; I.folder.userData.coverPiv.position.y = fill * 0.0048;
    ['g', 'y', 'r'].forEach((k) => { const m = W.markers[k]; if (D['m' + k] === 'd') deskPlace(m, m.userData.home, 0, dt); else m.visible = false; });
    if (D.sym !== lastSym) { if (!(D.sym && (myDrew || deskFx.draw))) EP.desk.drawSymbol(D.sym || null, false); lastSym = D.sym; myDrew = false; }
    if (W.atm) { const n = Math.min(8, Math.ceil((S.cash || 0) / PAY)); W.atm.notes.forEach((m, i) => { m.visible = i < n; }); W.atm.lamp.material.emissive.setHex(S.cash > 0 ? 0x3aff3a : 0x1a3a1a); }
    W.tools.hammer.visible = toolFree('hammer'); W.tools.baton.visible = toolFree('baton'); if (W.deskMask) W.deskMask.visible = maskAvail();
    if (holding(S, myPeer) === 'f2') EP.desk.showHands(held, null, { id: false, paper: false, s1: false, s2: false, s3: false, c1: 0, c2: 0, c3: 0, sym: '', needVis: S.day >= 2, needVit: S.day >= 3 }); else
    EP.desk.showHands(held, S.vs === 'window' ? vis(S.vi) : null, { id: D.i === 'f', paper: D.p === 'f', s1: D.s1 === 'f', s2: D.s2 === 'f', s3: D.s3 === 'f', m1: D.m1, m2: D.m2, m3: D.m3, c1: D.c1, c2: D.c2, c3: D.c3 || 0, sym: D.sym, needVis: S.day >= 2, needVit: S.day >= 3 });
    // citizens
    const showVis = S.ph === 'day' && (S.vs === 'walk' || S.vs === 'window');
    visModel = syncCitizen(visModel, showVis ? S.vi : -1, S.vx, S.vz, S.vs === 'window', false, dt);
    leaverModel = syncCitizen(leaverModel, S.lv ? S.lv.i : -1, S.lv ? S.lv.x : 0, S.lv ? S.lv.z : 0, false, S.lv && S.lv.vo === 'K', dt);
    const nextIdx = S.vs === 'walk' || S.vs === 'window' ? S.vi + 1 : S.vi;
    const wantQ = S.ph === 'day' ? Math.max(0, Math.min(2, S.vcount - nextIdx)) : 0;
    const qKey = S.day + ':' + nextIdx + ':' + wantQ + ':' + S.seed;
    if (G._qKey !== qKey) { G._qKey = qKey; queueModels.forEach((m) => scene.remove(m)); queueModels = []; for (let k = 0; k < wantQ; k++) { const m = EP.visitors.build(vis(nextIdx + k)); m.position.set(-33.9 + (k % 2) * 0.3, 0, -13.5 - k * 1.7); scene.add(m); queueModels.push(m); } }
    queueModels.forEach((m) => EP.visitors.animate(m, dt, 'idle'));
    EP.director.apply(S, dt);
    [G.shopkeeper, G.shopkeeper2, G.kennelKeeper].forEach((k) => { if (k && EP.dist2(P.x, P.z, k.position.x, k.position.z) < 25) EP.human.animate(k, dt, { moving: 0 }); });
    if (W.setBarracks2) W.setBarracks2(!!S.upg[2]);
    if (W.setBarrFloor) W.setBarrFloor(!!S.upg[5]);
    // UV: blood on the ground and blue veins in the beam
    P.uvOwned = !!S.uv;
    const uvOn = P.flash && P.uvMode;
    if (visModel) EP.visitors.setUV(visModel, uvOn && EP.dist2(P.x, P.z, visModel.position.x, visModel.position.z) < 9);
    // who is waiting outside to be walked to the cell
    const waiting = (S.esc || []).filter((e) => e.st === 'player').sort((a2, b2) => EP.dist2(P.x, P.z, a2.x, a2.z) - EP.dist2(P.x, P.z, b2.x, b2.z))[0];
    escortSpot.on = !!waiting; if (waiting) { escortSpot.position.x = waiting.x; escortSpot.position.z = waiting.z; escortSpot.i = waiting.i; escortSpot.kill = !!waiting.kill; escortSpot.y = waiting.y || 0; }
    // guards
    const gseen = new Set();
    (S.guards || []).forEach((g) => {
      gseen.add(g.id);
      let v = guardViews.get(g.id);
      if (!v) { v = { m: guardModel(), x: g.x, z: g.z, ry: g.ry }; scene.add(v.m); guardViews.set(g.id, v); }
      v.x = EP.damp(v.x, g.x, 10, dt); v.z = EP.damp(v.z, g.z, 10, dt); v.ry = EP.angLerp(v.ry, g.ry, Math.min(1, dt * 10));
      v.m.position.set(v.x, 0, v.z); v.m.rotation.y = v.ry; v.m.userData.beam.visible = env.night > 0.5;
      EP.human.animate(v.m, dt, { moving: g.moving ? 0.6 : 0, aim: !!g.aim, grab: g.moving ? grabFor(S, v) : null });
    });
    // the block station's two guards
    const sseen = new Set();
    (S.sg || []).forEach((g) => {
      sseen.add(g.id);
      let v = sguardViews.get(g.id);
      if (!v) { v = { m: guardModel(), x: g.x, z: g.z, ry: g.ry }; EP.human.setGear(v.m, { mask: true, armor: false }); /* as in the picture: tunic, straps and bag, no vest */ scene.add(v.m); sguardViews.set(g.id, v); }
      v.x = EP.damp(v.x, g.x, 10, dt); v.z = EP.damp(v.z, g.z, 10, dt); v.ry = EP.angLerp(v.ry, g.ry, Math.min(1, dt * 10));
      v.m.position.set(v.x, 0, v.z); v.m.rotation.y = v.ry; v.m.userData.beam.visible = false;
      if (EP.dist2(P.x, P.z, v.x, v.z) < 40) EP.human.animate(v.m, dt, { moving: g.moving ? 0.6 : 0, aim: !!g.aim });
    });
    // a guard who is gone fell: play the death, leave the body a while, then it sinks away
    for (const map of [guardViews, sguardViews]) for (const [id, v] of map) if (!(map === guardViews ? gseen : sseen).has(id)) { map.delete(id); v.m.userData.beam.visible = false; if (v.m.userData.tag) v.m.userData.tag.visible = false; corpses.push({ m: v.m, t: 0 }); }
    for (let i = corpses.length - 1; i >= 0; i--) {
      const c = corpses[i]; c.t += dt; EP.human.animate(c.m, dt, { dead: true });
      if (c.t > 8) c.m.position.y -= dt * 0.3;
      if (c.t > 10) { scene.remove(c.m); corpses.splice(i, 1); }
    }
    // dogs
    const dseen = new Set();
    (S.pets || []).forEach((d) => {
      dseen.add(d.id);
      let v = dogViews.get(d.id);
      if (!v) { v = { m: EP.monsters.dogModel(d.col, true), x: d.x, z: d.z, ry: d.ry }; scene.add(v.m); dogViews.set(d.id, v); }
      v.x = EP.damp(v.x, d.x, 10, dt); v.z = EP.damp(v.z, d.z, 10, dt); v.ry = EP.angLerp(v.ry, d.ry, Math.min(1, dt * 10));
      v.m.position.set(v.x, 0, v.z); v.m.rotation.y = v.ry;
      if (v.bt == null) v.bt = d.bt || 0; if ((d.bt || 0) !== v.bt) { v.bt = d.bt || 0; v.m.userData.lunge = 1; } // a new bite: lunge
      EP.monsters.animateDog(v.m, dt, d.moving === 1 || d.moving === 2 ? d.moving : 0, d.mode === 1, d.moving === 3);
    });
    // a dog that dies flips onto its back in one motion and lies there a while
    for (const [id, v] of dogViews) if (!dseen.has(id)) { dogViews.delete(id); dogCorpses.push({ m: v.m, t: 0 }); }
    for (let i = dogCorpses.length - 1; i >= 0; i--) {
      const c = dogCorpses[i]; c.t += dt; EP.monsters.dogDeath(c.m, dt);
      if (c.t > 12) c.m.position.y -= dt * 0.3;
      if (c.t > 14) { scene.remove(c.m); dogCorpses.splice(i, 1); }
    }
    syncBodies(); syncItems();
    tracers.forEach((t) => { if (t.t > 0) { t.t -= dt; t.l.material.opacity = Math.max(0, t.t / 0.08) * 0.8; } });
    EP.monsters.syncViews(S.monsters || [], scene, dt, W.camera.position, P.flash, P.camDir(), W.lightningKick || 0);
    for (const h of S.hits || []) { if (h[0] > lastHit) { lastHit = h[0]; if (h[1] === myPeer) { P.damage(h[2], h[3]); if (EP.rb && (h[3] === 'spsmash' || h[3] === 'splunge')) EP.rb.knock(P); } } }
    for (const g of S.grants || []) { if (g[0] > lastGrant) { lastGrant = g[0]; if (g[1] === myPeer) grant(g[2]); } }
    for (const f of S.fx || []) { if (f[0] > lastFx) { lastFx = f[0]; playFx(f[1], f[2] / 10, f[3] / 10); } }
    if (S.retry !== lastRetry) { if (lastRetry >= 0) onRetry(); lastRetry = S.retry; }
    if (S.ph + S.day !== lastPh) { onPhase(S.ph); lastPh = S.ph + S.day; }
  }
  /* your dogs, above the health bar: name, health, what each is doing, and the H command */
  let dogHudKey = '';
  function renderDogHud() {
    const el = $('dogHud'); if (!el || !S) return;
    const mine = (S.pets || []).filter((d) => d.owner === myPeer);
    const away = !!(P.veh || (EP.veh && EP.veh.onMission && EP.veh.onMission(S)));
    const rows = mine.map((d, i) => { const st = away ? ['away', 'Waiting at the kennel'] : d.mode === 1 ? ['atk', 'Attacking'] : d.stay ? ['stay', 'Staying'] : d.moving === 3 ? ['', 'Sitting at heel'] : EP.dist2(d.x, d.z, P.x, P.z) > 6 ? ['', 'Catching up'] : ['', 'At heel'];
      return [i, st[0], st[1], Math.max(0, Math.min(100, Math.round(d.hp / DOG_HP * 100)))]; });
    const key = JSON.stringify(rows); if (key === dogHudKey) return; dogHudKey = key;
    el.textContent = '';
    rows.forEach(([i, cls, txt, pct]) => {
      const r = document.createElement('div'); r.className = 'dg ' + cls;
      const n = document.createElement('div'); n.className = 'dn'; n.textContent = 'DOG ' + (i + 1);
      const t = document.createElement('div'); t.className = 'ds'; t.textContent = txt;
      const b = document.createElement('div'); b.className = 'dt'; const f = document.createElement('i'); f.style.width = pct + '%'; f.style.background = pct > 50 ? '#9bbf5a' : pct > 25 ? '#d9b23a' : '#d9473a'; b.appendChild(f);
      r.appendChild(n); r.appendChild(t); r.appendChild(b); el.appendChild(r);
    });
    if (rows.length) { const h = document.createElement('div'); h.className = 'dh'; h.textContent = 'H: ' + (mine.some((d) => d.stay) ? 'call your dogs to heel' : 'tell your dogs to stay'); el.appendChild(h); }
  }
  // bodies and black cubes on the ground, each with its own E prompt
  function syncBodies() {
    const seen = new Set();
    for (const b of S.bodies || []) {
      seen.add(b.id);
      if (bodyViews.has(b.id)) continue;
      const type = EP.monsters.BY_I[b.t] || 'mutant';
      /* a red-cut body keeps the cut, red eyes and tentacles it had alive: they are part of the corpse model */
      const m = b.k === 0 ? EP.monsters.corpse(type, b.id * 7, !!b.pu, b.pv || 0) : EP.monsters.cube();
      m.position.set(b.x, 0, b.z); m.rotation.y = b.k === 0 ? b.ry : b.id * 0.7; scene.add(m);
      const it = { id: 'body:' + b.id, x: b.x, y: b.k === 0 ? 0.35 : 0.15, z: b.z, r: 2.6, hit: b.k === 0 ? [0.8, 0.45] : [0.28, 0.25], body: b,
        label: () => (b.pu && b.k === 0 ? (myHeld() ? 'A red-cut body: free your hands to lift it' : 'Lift the red-cut body (it goes to the research lab)') : bag == null ? (b.k === 0 ? 'A body. Get a trash bag from the bin in the booth.' : 'A black cube. Get a trash bag from the bin in the booth.') : bag + BAG_ONE > 1.001 ? 'The bag is full: take it to the dumpster' : (b.k === 0 ? 'Put the body in the bag' : 'Put the black cube in the bag') + ' (' + Math.round(bag * 3) + ' of 3 in it)'),
        use: () => { if (b.pu && b.k === 0) { if (!myHeld()) { P.reach('grab'); act('carry', b.id); } return; } if (bag == null) EP.fx.toast('You need a trash bag: there is a bin of them in the booth.', 'warn', 2400); } };
      W.interact.push(it);
      bodyViews.set(b.id, { m, it });
    }
    for (const [id, v] of bodyViews) if (!seen.has(id)) { scene.remove(v.m); const i = W.interact.indexOf(v.it); if (i >= 0) W.interact.splice(i, 1); bodyViews.delete(id); }
  }
  function clearBodies() { for (const [, v] of bodyViews) { scene.remove(v.m); const i = W.interact.indexOf(v.it); if (i >= 0) W.interact.splice(i, 1); } bodyViews.clear(); }
  function syncCitizen(model, idx, x, z, atWindow, dead, dt) {
    const key = idx >= 0 ? S.seed + ':' + S.day + ':' + idx : '';
    if (model && model.userData.key !== key) { scene.remove(model); model = null; }
    if (!key) return null;
    if (!model) { model = EP.visitors.build(vis(idx)); model.userData.key = key; model.position.set(x, 0, z); scene.add(model); }
    const px = model.position.x, pz = model.position.z;
    model.position.x = EP.damp(px, x, 8, dt); model.position.z = EP.damp(pz, z, 8, dt);
    const mdx = model.position.x - px, mdz = model.position.z - pz, moving = Math.hypot(mdx, mdz) > 0.002;
    if (atWindow) model.rotation.y = EP.angLerp(model.rotation.y, Math.PI / 2, Math.min(1, dt * 5));
    else if (moving) model.rotation.y = EP.angLerp(model.rotation.y, Math.atan2(mdx, mdz), Math.min(1, dt * 6));
    EP.visitors.animate(model, dt, dead ? 'dead' : moving ? 'walk' : 'idle');
    return model;
  }
  function tracer(ax, az, bx, bz) {
    let t = tracers.find((q) => q.t <= 0);
    if (!t) { if (tracers.length > 12) return; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)); const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0xffe0a0, transparent: true, opacity: 0 })); l.frustumCulled = false; scene.add(l); t = { l, t: 0 }; tracers.push(t); }
    const a = t.l.geometry.attributes.position.array; a[0] = ax; a[1] = 1.4; a[2] = az; a[3] = bx; a[4] = 1.2; a[5] = bz; t.l.geometry.attributes.position.needsUpdate = true; t.t = 0.08;
  }
  function playFx(type, x, z) {
    if (EP.director.fx(type, x, z, S)) return;
    if (type.indexOf('bye:') === 0) { const v = vis(+type.slice(4)); const m = leaverModel || visModel; sayCitizen(v, v.bye, m, x, z); return; }
    if (type.indexOf('dogstay:') === 0 || type.indexOf('dogheel:') === 0) { if (type.slice(8) === String(myPeer)) { EP.audio.click(1700, 0.12, 0.02); setTimeout(() => EP.audio.click(2200, 0.1, 0.02), 140); EP.fx.toast(type.indexOf('dogstay') === 0 ? 'Stay! Your dogs hold where they are (H to call them back).' : 'Heel! Your dogs come back to your side.', 'good', 2200); } return; }
    if (type === 'ok') { EP.audio.bell(); EP.fx.toast('Correct — +' + PAY + ' coins', 'good', 1600); }
    else if (type === 'bad') { EP.audio.click(150, 0.2, 0.2); EP.fx.toast('Wrong symbol — fine deducted', 'bad'); }
    else if (type.indexOf('cite:') === 0) { EP.audio.siren(2); EP.fx.toast(type.slice(5), 'bad', 4200); }
    else if (type === 'exec') { setTimeout(() => EP.audio.shot('rifle', -26.5, -3), 400); EP.fx.subtitle('A shot from the tower. The body is dragged away.', 3); }
    else if (type === 'arrive') { EP.audio.knock(-25.8, 0); EP.audio.paper(); talkIdx = 0; const v = vis(S.vi); setTimeout(() => sayCitizen(v, v.greet, visModel, -27.1, 0), 700); if (EP.dist2(P.x, P.z, -22, 0) > 8) EP.fx.toast('A citizen is waiting at the booth window.', 'warn', 2500); }
    else if (type === 'glassfix') { EP.audio.nail(x, z); EP.audio.thud(x, z, 0.4); EP.fx.toast('New glass in the window. −10 coins.', 'good', 2000); }
    else if (type === 'bfloor') { EP.audio.thud(x, z, 0.9); EP.fx.toast('The barracks has a second floor: outside stairs on its east side, two more guard bunks.', 'good', 4000); }
    else if (type === 'swarmcome') { EP.audio.sting(); EP.audio.growl(x, z, 40, 1.4, 1.8); EP.fx.toast('Something big is coming out of the trees, and it is not alone.', 'bad', 5000); }
    else if (type === 'megacome') { EP.audio.sting(); EP.audio.siren(7); EP.audio.shout(x, z, 1.8, 72, 1.6); EP.fx.radio('Post 9, Post 9: something enormous on the move toward your quarantine block. Defend the cells.'); EP.fx.toast('The mega mutant is coming for the quarantine block! Every citizen it carries off costs ' + STOLEN_FINE + ' coins. Bring your dogs.', 'bad', 6500); }
    else if (type === 'megafence') { EP.audio.clang(x, z); if (EP.dist2(P.x, P.z, x, z) < 20) P.shake = Math.max(P.shake || 0, 0.12); }
    else if (type === 'megawall') { EP.audio.thud(x, z, 1.2); EP.audio.explosion(x, z); if (EP.dist2(P.x, P.z, x, z) < 26) P.shake = Math.max(P.shake || 0, 0.35); }
    else if (type === 'linger') EP.fx.toast('It is not leaving. It paces outside the shutter: go out through the lane gate and kill it.', 'bad', 5000);
    else if (type === 'megaretreat') { EP.audio.shout(x, z, 1.7, 70, 1.8); EP.fx.toast('The mega mutant has taken enough. It turns and crashes back into the forest. It will be back.', 'warn', 4200); }
    else if (type === 'megaslam') { EP.audio.thud(x, z, 1.2); if (EP.dist2(P.x, P.z, x, z) < 12) P.shake = Math.max(P.shake || 0, 0.3); }
    else if (type === 'megagrab') { EP.audio.shout(x, z, 1.8, 80, 1.2); EP.fx.toast('It has torn a citizen out of their cell! Kill it before it reaches the trees.', 'bad', 4500); }
    else if (type === 'megaleave') EP.fx.toast('The mega mutant has nothing left to take. It lumbers back into the forest.', 'warn', 3500);
    else if (type === 'stolen') { EP.audio.sting(); EP.fx.toast('A quarantined citizen was carried into the forest: −' + STOLEN_FINE + ' coins.', 'bad', 4000); }
    else if (type === 'rescued') { EP.audio.bell(); EP.fx.toast('The mega mutant dropped its captive. They crawl back into their cell.', 'good', 3500); }
    else if (type === 'kill:mega') { EP.audio.explosion(x, z); EP.audio.shout(x, z, 1.8, 60, 2.0); P.shake = Math.max(P.shake || 0, 0.4); EP.fx.toast('The mega mutant is down!', 'good', 3500); }
    else if (type.indexOf('putdown:') === 0) { if (+type.slice(8) >= 2) EP.audio.metal(x, z, 0.12); else EP.audio.thud(x, z, 0.25); }
    else if (type === 'barr2') { EP.audio.thud(x, z, 0.9); EP.fx.toast('Barracks B is built north of the booth: room for six hired guards.', 'good', 4000); }
    else if (type === 'behemoth') { EP.audio.sting(); EP.audio.siren(6); EP.fx.radio(EP.story.SPEAKER.boss); EP.fx.toast('The Behemoth is coming. It kills a guard with one blow and lunges: keep moving!', 'bad', 6000); }
    else if (type.indexOf('breach:') === 0) { if (+type.slice(7) > 5) EP.audio.siren(8); EP.audio.sting(); EP.fx.toast(type.slice(7) + ' mutants are coming for the fence!', 'bad', 4000); EP.fx.radio('Post 9: movement at the wire. ' + type.slice(7) + ' contacts.'); }
    else if (type.indexOf('gshot:') === 0) { const p = type.split(':'); EP.audio.rifleShot(x, z); tracer(x, z, +p[1] / 10, +p[2] / 10); if (!guardFire(x, z)) muzzleAt(x, z, +p[1] / 10, +p[2] / 10); }
    else if (type === 'gdead') { EP.fx.toast('A guard is down.', 'bad'); EP.audio.scream(x, z, 0.5); EP.audio.thud(x, z, 0.7); }
    else if (type === 'hired') { EP.fx.toast('A guard reports for duty.', 'good'); EP.audio.door(x, z, true); }
    else if (type === 'carry') { EP.audio.thud(x, z, 0.5); EP.audio.bagRustle && EP.audio.bagRustle(x, z); }
    else if (type === 'dropc' || type === 'dropbox') { /* sounds played locally */ }
    else if (type === 'qhired') { EP.fx.toast('A block guard in body armour reports for duty at the block door.', 'good', 3000); EP.audio.door(x, z, true); }
    else if (type === 'newdog') { EP.fx.toast('Your armoured dog is ready at the kennel. It follows you and attacks the changed.', 'good', 3000); EP.audio.bark(x, z); }
    else if (type === 'bagged') { EP.audio.bagRustle(x, z); }
    else if (type.indexOf('dump:') === 0) { EP.audio.thud(x, z, 0.9); EP.audio.clang(x, z); EP.director.lid(); if (EP.dist2(P.x, P.z, x, z) < 6) EP.fx.toast('Into the dumpster.' + (+type.slice(5) ? ' +' + type.slice(5) + ' coins from the sanitation fund.' : ''), 'good', 2000); }
    else if (type === 'bark') EP.audio.bark(x, z);
    else if (type === 'dogdead') { EP.fx.toast('A dog was killed.', 'bad'); EP.audio.bark(x, z); EP.audio.thud(x, z, 0.6); }
    else if (type === 'giveup') { if (EP.dist2(P.x, P.z, x, z) < 30) EP.fx.toast('It gives up on the steel and limps back to the forest.', 'good', 2500); }
    else if (type === 'shutterhit') EP.audio.clang(x, z);
    else if (type === 'cashout') { EP.audio.conveyor(x, z, 1.0); setTimeout(() => EP.audio.paper(), 900); }
    else if (type === 'igzero') { EP.audio.sting && EP.audio.sting(); EP.fx.toast('Base integrity 0%. ' + IG_GRACE + ' seconds to bag some trash or patch a wall, or the post is lost.', 'bad', 6000); }
    else if (type.indexOf('cashin:') === 0) { EP.audio.buy(); EP.audio.paper && EP.audio.paper(); EP.fx.toast('+' + type.slice(7) + ' coins ' + (mode === 'coop' ? 'into the shared account' : 'from the cash machine') + '.', 'good', 1800); }
    else if (type === 'glasshit') EP.audio.glassHit(x, z);
    else if (type === 'shutdown') { EP.audio.slide(); EP.audio.clang(x, z); }
    else if (type === 'shutup') EP.audio.slide();
    else if (type === 'drawer') { W.drawer.userData.t = 1.2; EP.audio.slide(); }
    else if (type === 'clipbuy') { if (W.clipDrawer) W.clipDrawer.userData.t = 1.2; EP.audio.slide(); EP.audio.buy && EP.audio.buy(); }
    else if (type === 'clipbin') { EP.audio.metal && EP.audio.metal(W.binPos ? W.binPos[0] : null, W.binPos ? W.binPos[2] : null, 0.5); }
    else if (type === 'buzz') { EP.audio.buzz(x, z); W.buzzer.t = 0.4; W.barriers.north.target = 1; }
    else if (type === 'buzzpress') { W.buzzer.t = 0.3; EP.audio.click(1200, 0.12, 0.02); }
    else if (type === 'shifton') { EP.audio.bigSwitch(true); EP.fx.toast('Shift started. The lamp is green: press the buzzer to call a citizen.', 'good', 3500); }
    else if (type === 'shiftoff') { EP.audio.bigSwitch(false); EP.fx.toast('Shift paused. No citizens will be called.', 'warn', 2500); }
    else if (type === 'newnb') { W.drawer.userData.t = 1.2; EP.audio.slide(); EP.fx.toast('Fresh notebook: ' + NB_SHEETS + ' sheets.', 'good'); }
    else if (type === 'vscan') { vmon.t = 0; vmon.key = ''; EP.audio.click(880, 0.08, 0.06); }
    else if (type === 'drew') { /* the drawing itself animates locally */ }
    else if (type.indexOf('drew:') === 0) { const pp = type.split(':'); if (pp[1] !== myPeer) startDrawAnim(pp[1], pp[2]); }
    else if (type.indexOf('file:') === 0) { const pp = type.split(':'); if (pp[1] !== myPeer) startFileAnim(pp[1], pp[2]); }
    else if (type === 'promote') { EP.audio.paper(); EP.fx.toast('The spare folder slides over: it is the case file now.', '', 1800); }
    else if (type === 'bopen' || type === 'bclose') EP.audio.cabinet(x, z, type === 'bopen');
    else if (type === 'bflip') EP.audio.lever(x, z, false);
    else if (/^bon\d$/.test(type)) EP.audio.lever(x, z, true);
    else if (type === 'allbreakers') { EP.fx.toast('All five breakers on. The radios have power.', 'good'); EP.audio.bell(); }
    else if (type === 'cache') { EP.audio.buy(); EP.fx.toast('The cache holds 60 coins.', 'good'); }
    else if (type === 'scream') EP.audio.scream(x, z, 0.9);
    else if (type === 'roar') { EP.audio.growl(x, z, 26, 1.4, 2.4); EP.fx.subtitle('Something enormous bellows in the forest.', 3); }
    else if (type === 'knock') EP.audio.knock(x, z);
    else if (type === 'plea') { if (EP.dist2(P.x, P.z, x, z) < 30) EP.fx.subtitle(['"Please… open the gate. It is so cold."', '"Comrade, I have children. Let me in."', '"I can hear them in the trees. Open up!"', '"Why won\'t you look at me?"'][Math.floor(Math.random() * 4)], 4); }
    else if (type === 'bite') EP.audio.growl(x, z, 90, 0.5, 0.4);
    else if (type === 'fence') EP.audio.metal(x, z, 0.5);
    else if (type === 'boom') { EP.audio.explosion(x, z); if (EP.dist2(P.x, P.z, x, z) < 12) { P.shake = 0.6; EP.fx.lightning(); } }
    else if (type === 'burst') { EP.audio.thud(x, z, 1); EP.audio.door(x, z, true); }
    else if (type === 'pour') EP.audio.pour();
    else if (type === 'genon') { EP.audio.clunk(); EP.audio.engine(true); EP.fx.toast('Generators running. Now the breakers upstairs.', 'good'); }
    else if (type === 'genoff') { EP.audio.clunk(); EP.audio.engine(false); EP.fx.toast('Generators off.', 'warn'); }
    else if (type === 'nofuel') { EP.fx.toast('The generators are out of fuel. Power is down.', 'bad', 4000); EP.audio.sting(); }
    else if (type.indexOf('lowfuel:') === 0) EP.fx.toast('Generator ' + type.slice(8) + ' is running low. Bring fuel.', 'warn', 3000);
    else if (type === 'lock0' || type === 'lock1') EP.fx.toast('Radio ' + (type === 'lock0' ? 'A' : 'B') + ' locked on the signal.', 'good');
    else if (type === 'online') { EP.audio.bell(); EP.fx.toast('Checkpoint online. Citizens are coming to the window.', 'good', 3500); EP.fx.radio('Sector Command: Post 9, we hear you. Open the window.'); }
    else if (type === 'stress') { if (EP.dist2(P.x, P.z, x, z) < 35) { P.stress = Math.min(100, P.stress + 14 * (P.inv.gear && P.inv.gear.mask ? 0.5 : 1)); EP.fx.damage(0.2); } }
    else if (type === 'boss') { EP.audio.sting(); EP.fx.toast('The Shepherd has come out of the forest.', 'bad', 5000); EP.audio.siren(6); }
    else if (type === 'breakout') { EP.fx.toast('Something in the quarantine block has turned and is breaking out!', 'bad', 4000); EP.audio.scream(x, z, 1); }
    else if (type === 'timeup') EP.fx.toast('18:00 — the shift is over. Waiting citizens are turned away.', 'warn', 4000);
    else if (type === 'dawnbreak') EP.audio.bell();
    else if (type.indexOf('kill:') === 0) EP.audio.growl(x, z, 60, 0.4, 0.6);
  }
  function grant(item) {
    const msg = { scene_w11: 'Not now: the base is under attack, or the bodies still need bagging.', scene_d10: 'Not now: the mega mutant and the damage come first.', nofunds: 'Not enough coins in the fund.', maxguards: 'Every guard bunk is taken (' + (S ? maxGuards(S) : 4) + '). The upgrade tablet in the block builds more barracks.', maxqguards: 'The block living quarters sleep three guards. All three are on duty.', maxpets: 'Two dogs per guard is enough.', incomplete: 'The folder needs the passport, entry paper, ' + (S && S.day >= 3 ? 'all three signed sheets' : S && S.day >= 2 ? 'both signed sheets' : 'the signed sheet') + ' and a symbol before it goes to the citizen.', nobody: 'Nobody is at the window.', shutterdown: 'Raise the shutter before handing anything through.', cacheempty: 'The cache is empty until tomorrow.', nopower: 'No power. Start the generators in the radio tower first.', cellfull: 'All five cells are full (25). Choose another verdict.', blockoff: 'The quarantine block has no power, so no cell will lock. Start its generator, flip its two breakers and turn on its radio.', qnofuel: 'The block generator has no fuel. Work the fuel pump beside it.', qfull: 'The block generator is full.', qnogen: 'The block generator is not running. Pull its lever first (west side of the block).', qnobreakers: 'Flip both breakers in the power room first.', bagfull: 'That will not fit: the bag is full. Take it to the dumpster.', scene_rules: 'Wait: the lieutenant is changing the conditions sheet.', scene_scene: 'The lieutenant needs you first. Check the task list.', scene_winatk: 'Not now: something is attacking the window!', scene_cull: 'Not now: the block is full. The four most infected first.', scene_breach: 'Not now: they are inside the base! Kill them first.', scene_town: 'Not now: Kamenka first. Kill the large ones and seal all six spots.', scene_chase: 'Not now: get everyone back inside the wire first!', scene_power: 'No power, no window: follow the blood to Lesnoy-3 and bring the light back first.', scene_turned: 'Not now: the quarantined have turned. Deal with the block first.', scene_rbpower: 'The line is dead: nothing in the post will hold power. Go to the radio base and throw all five large breakers.', gridnot: 'The substation is locked. Command has not sent you there yet.', rcnot: 'The switches are dead. Command has not sent you here yet.', scene_relay: 'The road stays closed until the Lesnoy-3 radio complex has power: throw its five switches.', gridgatefirst: 'Open the substation gate first (lever outside).', valvesfirst: 'Open all three turbine valves first.', maxguards8: 'Eight guards is all both barracks can feed.', noshift: 'Your shift has not started. Throw the shift lever by the booth door.', offline: 'The checkpoint is offline: flip the breakers and tune both radios first.', busy: 'A citizen is already on the way or at the window.', nomore: 'Nobody else is waiting today.', notday: 'No citizens outside the day shift.' }[item];
    if (msg) { EP.fx.toast(msg, 'warn', item === 'blockoff' ? 5000 : 3200); return; }
    if (item === 'purplebag') { bagPending = 0; EP.fx.toast('The red cut on its chest means this body goes to the research lab, not the dumpster.', 'warn', 2800); return; }
    const lm = EP.lab && EP.lab.grantMsg(item); if (lm) { EP.fx.toast(lm, 'warn', 2800); return; }
    const tm = EP.town && EP.town.grantMsg(item); if (tm) { EP.fx.toast(tm, 'warn', 2800); return; }
    const cm = EP.cull && EP.cull.grantMsg(item); if (cm) { EP.fx.toast(cm, 'warn', 2800); return; }
    if (item.indexOf('bagged:') === 0) { bagPending = 0; if (bag != null) { bag = Math.min(1, bag + BAG_ONE); if (bag > 0.99) bag = 1; P.bagFill = bag; P.showSlot(); P.renderHotbar(); { const n = Math.round(bag * 3); EP.fx.toast(n >= 3 ? 'The bag is full (3 of 3). Tie it off and take it to the dumpster.' : n + ' of 3 in the bag. Room for ' + (3 - n) + ' more.', '', 1800); } } return; }
    if (item === 'bagfull') bagPending = 0;
    if (item.indexOf('item:') === 0) {
      itemPending = 0;
      const [, t, f, nn] = item.split(':');
      if (+t >= 2) { const k = P.KINDS[+t - 2]; if (k) { const n = +nn || 0, gun = P.DEFS[k].kind === 'gun'; giveOrDrop(k, gun ? 1 : Math.max(1, n), gun ? { mag: n } : null); EP.audio.metal(null, null, 0.2); } return; }
      if (myHeld()) putDown(); // hands already full: put the other thing down first
      if (t === '0') { jerry = true; P.held = 'jerry'; EP.audio.metal(null, null, 0.2); }
      else { bag = (+f || 0) / 2; P.held = 'bag'; P.bagFill = bag; EP.audio.bagRustle && EP.audio.bagRustle(); }
      P.showSlot(); P.renderHotbar(); return;
    }
    if (item === 'gpistol') { P.inv.ammo.pistol += 32; giveOrDrop('pistol', 1, { mag: 8 }); EP.audio.metal(null, null, 0.3); EP.fx.toast('A Makarov, loaded, and four spare clips: forty rounds. Somebody dropped it running.', 'good', 3500); P.renderHotbar(); P.showSlot(); return; }
    const it = SHOP.find((s) => s.id === item); if (!it) return;
    const g = it.give, inv = P.inv;
    if (g) {
      if (g.ammo) inv.ammo[g.ammo] += g.n;
      if (g.gun) giveOrDrop(g.gun, 1, { mag: P.GUNS[g.gun].mag });
      if (g.item) { if (P.DEFS[g.item]) giveOrDrop(g.item, g.n || 1); else inv.items[g.item] = (inv.items[g.item] || 0) + (g.n || 1); } // bricks and repair kits go in the pouch
    }
    if (it.gear === 'mask') giveOrDrop('mask', 1);
    else if (it.gear) { inv.gear = inv.gear || {}; inv.gear[it.gear] = true; setTimeout(() => P.equip(it.gear), 350); EP.fx.toast('You pull the body armour on. Look down to see it.', 'good', 3000); }
    EP.audio.buy(); EP.fx.toast('Bought: ' + it.name, 'good', 1800);
    P.renderHotbar(); P.showSlot(); renderShop();
  }
  // ---- the three hotbar slots
  const KIND_T = (k) => 2 + P.KINDS.indexOf(k);
  function dropSpot() {
    const dir = new THREE.Vector3(); W.camera.getWorldDirection(dir);
    const hl = Math.hypot(dir.x, dir.z) || 1, lvl = P.y < -3 ? 3 : P.y > 1.5 ? 1 : 0;
    let [x, z] = W.collide(P.x + dir.x / hl * 0.45, P.z + dir.z / hl * 0.45, 0.16, (c) => c.kind !== 'pen', lvl);
    if (EP.dist2(x, z, P.x, P.z) > 0.8) { x = P.x; z = P.z; }
    return [x, z, W.heightAt(x, z, P.y), Math.atan2(dir.x, dir.z)];
  }
  /* ---- desk and table tops: flat boards 0.55-1.2 m above the floor under them. Slot items only go down on these. */
  let tops = null, topsAt = -1e9, placeAnim = null;
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _bb = new THREE.Box3();
  function scanTops() {
    const out = []; scene.updateMatrixWorld(true);
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || o.geometry.type !== 'BoxGeometry') return;
      for (let q = o; q; q = q.parent) if (!q.visible || (q.userData && q.userData.noTop)) return;
      const g = o.geometry.parameters; o.getWorldScale(_v1);
      const d = [Math.abs(g.width * _v1.x), Math.abs(g.height * _v1.y), Math.abs(g.depth * _v1.z)].sort((a, b) => a - b);
      if (d[0] > 0.14 || d[1] < 0.34) return;
      _bb.setFromObject(o);
      const sx = _bb.max.x - _bb.min.x, sz = _bb.max.z - _bb.min.z;
      if (_bb.max.y - _bb.min.y > 0.16 || Math.min(sx, sz) < 0.34 || sx * sz > 30) return;
      const cx = (_bb.min.x + _bb.max.x) / 2, cz = (_bb.min.z + _bb.max.z) / 2, top = _bb.max.y, h = top - W.heightAt(cx, cz, top - 0.45);
      if (h < 0.7 || h > 1.2) return;
      out.push({ minX: _bb.min.x, maxX: _bb.max.x, minZ: _bb.min.z, maxZ: _bb.max.z, y: top });
    });
    return out;
  }
  function getTops() { const now = performance.now(); if (!tops || now - topsAt > 4000) { tops = scanTops(); topsAt = now; } return tops; }
  const lvlOf = (y) => (y < -3 ? 3 : y > 1.5 ? 1 : 0);
  function wallBetween(ox, oz, px, pz, y) {
    const hd = Math.hypot(px - ox, pz - oz); if (hd < 0.05) return false;
    const dx = (px - ox) / hd, dz = (pz - oz) / hd, lvl = lvlOf(y);
    for (const c of W.colliders) {
      if (!c.on || c.kind === 'fence' || c.kind === 'pen' || c.kind === 'bars' || !(c.lvl === lvl || (c.lvl === 2 && lvl < 2))) continue;
      if (px >= c.minX - 0.05 && px <= c.maxX + 0.05 && pz >= c.minZ - 0.05 && pz <= c.maxZ + 0.05) continue; /* the furniture under the spot */
      let t0 = 0, t1 = hd;
      if (Math.abs(dx) < 1e-9) { if (ox < c.minX || ox > c.maxX) continue; } else { let a = (c.minX - ox) / dx, b = (c.maxX - ox) / dx; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) continue; }
      if (Math.abs(dz) < 1e-9) { if (oz < c.minZ || oz > c.maxZ) continue; } else { let a = (c.minZ - oz) / dz, b = (c.maxZ - oz) / dz; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) continue; }
      return true;
    }
    return false;
  }
  const onTop = (T, x, z) => { const mx = Math.min(0.1, (T.maxX - T.minX) / 2), mz = Math.min(0.1, (T.maxZ - T.minZ) / 2); return [EP.clamp(x, T.minX + mx, T.maxX - mx), EP.clamp(z, T.minZ + mz, T.maxZ - mz)]; };
  /* the spot on a desk or table the crosshair is on, within arm's reach */
  function tableSpot() {
    const o = W.camera.getWorldPosition(_v1), dir = W.camera.getWorldDirection(_v2);
    if (dir.y > -0.05) return null;
    let best = null;
    for (const T of getTops()) {
      if (T.y > o.y - 0.15) continue;
      const t = (T.y - o.y) / dir.y; if (t > 2.7 || (best && t >= best.t)) continue;
      const px = o.x + dir.x * t, pz = o.z + dir.z * t, pad = 0.14;
      if (px < T.minX - pad || px > T.maxX + pad || pz < T.minZ - pad || pz > T.maxZ + pad) continue;
      const [x, z] = onTop(T, px, pz);
      if (wallBetween(o.x, o.z, x, z, P.y)) continue;
      best = { t, x, z, y: T.y + 0.005 };
    }
    return best;
  }
  /* the nearest desk or table top within a few steps (where things go when your slots are full) */
  function nearTable(r) {
    let best = null, bd = r;
    for (const T of getTops()) {
      if (Math.abs(T.y - (P.y + 0.85)) > 0.7) continue;
      const [x, z] = onTop(T, P.x, P.z), d = EP.dist2(x, z, P.x, P.z);
      if (d < bd && !wallBetween(P.x, P.z, x, z, P.y)) { bd = d; best = { x, z, y: T.y + 0.005 }; }
    }
    return best;
  }
  function handPos() { const c = W.camera; return c.localToWorld(new THREE.Vector3(0.22, -0.2, -0.45)); }
  function placeOn(k, n, sp) {
    placeAnim = { x: sp.x, z: sp.z, from: handPos(), at: performance.now() };
    act('drop', 'inv', k, sp.x, sp.z, sp.y, 0, n | 0);
  }
  function dropKind(k, n) {
    const sp = nearTable(3.2);
    if (sp) { placeOn(k, n, sp); return true; }
    const [x, z, y, ry] = dropSpot(); act('drop', 'inv', k, x, z, y, ry, n | 0); return false;
  }
  function giveOrDrop(k, n, o) {
    if (P.give(k, n, o)) return true;
    const onT = dropKind(k, k === 'pistol' || k === 'shotgun' || k === 'rifle' ? (o && o.mag != null ? o.mag : P.GUNS[k].mag) : n || 1);
    EP.fx.toast('Your three slots are full: the ' + P.DEFS[k].name.toLowerCase() + (onT ? ' is on the table beside you.' : ' is at your feet.'), 'warn', 3000); return false;
  }
  /* the side desk only shows (and hands out) a hammer or baton when you have none and none is lying loose anywhere:
     a put-down one is the one to pick back up, so the desk never shows a second copy */
  function toolFree(k) { return !P.inv.guns[k] && !(S && (S.items || []).some((q) => q.t === KIND_T(k))); }
  function dropSelected() {
    if (myHeld()) { putDown(); return; }
    const k = P.inv.bar[P.slot]; if (!k) { EP.fx.toast('Nothing in this slot.', '', 1000); return; }
    const sp = tableSpot();
    if (!sp) { EP.fx.toast('You can only put things down on a desk or a table: look at one within reach and press X.', 'warn', 2400); return; }
    const t = P.takeSlot(P.slot); if (!t) return;
    placeOn(t.k, t.n, sp); P.reach('push');
  }
  function onRetry() { if (invSnapshot) P.inv = JSON.parse(invSnapshot); jerry = false; P.respawn(W.SPAWN.x, W.SPAWN.z); P.y = 0; P.renderHotbar(); EP.monsters.clearViews(scene); EP.director.clear(scene); }
  // ---- the scanner (from day 3): after a scan it shows the citizen's temperature and dose rate
  const vmon = { t: 99, key: '', acc: 0, beat: 0, lastBeat: 0, trace: [], tt: 0 };
  function heartAt(v, t) {
    // a beat every 60/bpm seconds; an irregular heart jitters the gaps and drops some beats
    const per = 60 / v.bpm; let k = Math.floor(t / per), ph = t - k * per;
    if (v.irr) { const j = ((Math.sin(k * 12.9898) * 43758.5453) % 1 + 1) % 1; ph = t - k * per - (j - 0.5) * per * 0.55; if (j > 0.82) return 0; }
    const a = v.weak ? 0.32 : 1, x = ph / per;
    const g = (c, w) => Math.exp(-((x - c) ** 2) / (2 * w * w));
    return a * (0.12 * g(0.12, 0.03) - 0.12 * g(0.2, 0.01) + 1.0 * g(0.23, 0.012) - 0.25 * g(0.26, 0.012) + 0.25 * g(0.45, 0.05));
  }
  function vitalsMonitor(dt) {
    const mon = W.vitalsMon; if (!mon) return;
    mon.visible = !!S && S.day >= 3; if (!mon.visible) return;
    const cv = mon.userData.canvas, g = cv.getContext('2d'), w = cv.width, h = cv.height;
    const v = S.vs === 'window' && S.vscan === S.vi ? vis(S.vi) : null;
    vmon.t += dt; vmon.tt += dt; vmon.acc += dt;
    if (vmon.acc < 1 / 15) return; vmon.acc = 0;
    g.fillStyle = '#041008'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(40,120,60,.25)'; g.lineWidth = 1; for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y < h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#4aff7a'; g.font = '700 14px monospace'; g.fillText('THERMO · RAD · POST 9', 8, 16);
    if (!v) { g.fillStyle = '#2a8a4a'; g.fillText(S.vs === 'window' ? 'PRESS SCAN' : 'NO SUBJECT', 8, h - 10); mon.userData.tex.needsUpdate = true; EP.audio.setGeiger && vmon.gg && (vmon.gg = 0, EP.audio.setGeiger(0)); return; }
    if (vmon.t < 2.4) { g.fillText('SCANNING', 8, h - 10); g.fillStyle = '#4aff7a'; g.fillRect(90, h - 20, (w - 100) * vmon.t / 2.4, 10); mon.userData.tex.needsUpdate = true; return; }
    // two readouts: body temperature and the dose rate, with the needle of the reader as a bar
    const temp = (v.temp || 36.6) + Math.sin(vmon.tt * 0.7) * 0.03, rad = (v.rad || 0.15) * (1 + Math.sin(vmon.tt * 2.3) * 0.06);
    g.font = '700 12px monospace'; g.fillStyle = '#5adf7a'; g.fillText('TEMPERATURE', 8, 40); g.fillText('RADIATION', 8, 104);
    g.font = '700 34px monospace'; g.fillStyle = temp >= 38 ? '#ffb05a' : '#7aff9a'; g.fillText(temp.toFixed(1) + ' °C', 8, 76);
    g.fillStyle = rad >= 1 ? '#ffb05a' : '#7aff9a'; g.fillText(rad.toFixed(2), 8, 140); g.font = '700 12px monospace'; g.fillText('µSv/h', 112, 140);
    g.strokeStyle = '#2a8a4a'; g.strokeRect(170, 116, 78, 16); g.fillStyle = rad >= 1 ? '#ffb05a' : '#5adf7a'; g.fillRect(171, 117, Math.min(76, rad / 6 * 76), 14);
    // the reader clicks: faster the hotter they are, only when you stand at the desk
    const near = EP.dist2(P.x, P.z, -25.5, -2.2) < 3; vmon.cl = (vmon.cl || 0) - 1 / 15;
    if (near && vmon.cl <= 0) { vmon.cl = Math.max(0.05, 0.9 / (rad * 3 + 0.3)) * (0.5 + Math.random()); EP.audio.click(1800 + Math.random() * 600, 0.02, 0.05); }
    mon.userData.tex.needsUpdate = true;
  }
  // a citizen with the vomiting sign doubles over: a wet splash at their feet
  EP.visitors.onRetch = (g) => { if (!S || S.vs !== 'window') return; EP.audio.squelch(-27.1, 0); const p = new THREE.Vector3(); g.getWorldPosition(p); const sp = new THREE.Mesh(new THREE.CircleGeometry(0.15 + Math.random() * 0.12, 10), new THREE.MeshStandardMaterial({ color: 0x7a8a3a, roughness: 0.2, transparent: true, opacity: 0.85 })); sp.rotation.x = -Math.PI / 2; sp.position.set(p.x + 0.35 + Math.random() * 0.2, 0.02, p.z + (Math.random() - 0.5) * 0.4); scene.add(sp); setTimeout(() => { scene.remove(sp); sp.geometry.dispose(); }, 30000); };
  // ---- the air beyond the wire: poison without a gas mask on
  function outsideAir(x, z, y) {
    if (y < -3) return false;
    const F = W.F, X = EP.worldExtra, inB = (b, p) => x > b.minX - p && x < b.maxX + p && z > b.minZ - p && z < b.maxZ + p;
    if (inB(F, 0.4) || inB(X.HALL, 0.4) || inB(X.ZONE, 0.4)) return false;
    if (x > -30.4 && x < -25.6 && z > -10.7 && z < 6.8) return false; // the fenced check lane in front of the window
    if (EP.lab && EP.lab.indoor(x, z)) return false; // the research lab is sealed
    if (EP.rb && EP.rb.inside(x, z)) return false; // so is the radio base
    return true;
  }
  const air = { acc: 0, warnT: 0, out: false };
  function airTick(dt) {
    if (!S || P.dead || S.ph === 'over') { if (air.out) { air.out = false; EP.audio.setGeiger(0); } return; }
    const out = outsideAir(P.x, P.z, P.y), masked = P.maskOn();
    if (out !== air.out) { air.out = out; if (!out) { EP.audio.setGeiger(0); EP.fx.toast('Back inside the wire.', '', 1200); } }
    if (!out) return;
    EP.audio.setGeiger(masked ? 1.5 : 9);
    if (masked) return;
    air.warnT -= dt;
    if (air.warnT <= 0) { air.warnT = 6; EP.fx.toast(hasMask() ? 'The air outside the wire is burning your lungs. Select the gas mask and click to put it on!' : 'The air outside the wire is burning your lungs. You have no gas mask: get back inside (mask desk in the booth)!', 'bad', 3000); }
    air.acc += dt;
    if (air.acc >= 0.5) { air.acc -= 0.5; P.damage(3.5, 'air'); }
  }
  // the gas mask waits on its own desk in the booth: E puts it in a slot, a click with it selected puts it on
  function ensureMask() {
    if (!S || S.day !== 1) return;
    setTimeout(() => EP.fx.radio('Sector Command: the air beyond the wire is poison. Take a gas mask from the mask desk in the booth before you step outside.'), 9000);
  }
  function hasMask() { return !!(P.inv.gear && P.inv.gear.mask); }
  /* each player gets one gas mask, from the desk, on day 1, and that is all (Julian). Remembered per game on this machine */
  function maskTaken() { return !!(S && EP.store.get('mask1.' + S.seed, 0)); }
  function maskAvail() { return !!(S && S.day === 1 && !maskTaken() && !hasMask() && P.inv.bar.indexOf('mask') < 0); }
  function D_fear() { if (EP.director.cellFear) EP.director.cellFear(S); }
  function presenceEq() {
    const wk = bag != null ? 'bag' : P.weaponKind();
    let code = { baton: 'b', hammer: 'h', pistol: 'p', shotgun: 's', rifle: 'r', paper: 'd', bag: 'g' }[wk] || '';
    // what is in their hands, so the others can watch them work
    const hk = myHeld(); const HC = { folder: 'f', id: 'i', paper: 'd', nb1: 'n', nb2: 'n', nb3: 'n', sheet1: 't', sheet2: 't', sheet3: 't', marker_g: 'G', marker_y: 'Y', marker_r: 'R', jerry: 'j', parcel: 'c', corpse: 'x', labbox: 'B', bag: 'g', polebag: 'O', brkbag: 'K' };
    if (hk && HC[hk]) code = HC[hk];
    const work = (EP.game.drawing && EP.game.drawing()) || (EP.desk.drawT > 0) ? 1 : EP.desk.ripT > 0 ? 2 : EP.desk.open ? 3 : 0;
    const g = P.inv.gear || {};
    return [code, g.armor ? 1 : 0, P.maskOn() ? 1 : 0, P.crouch > 0.5 ? 1 : 0, P.reachSeq || 0, P.aim > 0.5 ? 1 : 0, work];
  }
  // a plain card at the start of each day: the number types itself out, sits a beat too long, slips, and goes
  const DAY_LINES = ['', 'everything is normal', 'they look just like us', 'the lights will come back', 'count them again', 'something is following the trucks', 'it remembers your face', 'nobody is coming', 'you were here yesterday', 'the forest knows your name', 'last day'];
  let dayCardT = [];
  function showDayCard(day) {
    const el = $('dayCard'), t = $('dayCardT'), sub = $('dayCardS'); if (!el) return;
    dayCardT.forEach(clearTimeout); dayCardT = [];
    el.classList.remove('hidden', 'fade'); t.innerHTML = ''; sub.textContent = '';
    const word = 'DAY ' + day, line = DAY_LINES[day] || 'day ' + day;
    [...word].forEach((ch, i) => dayCardT.push(setTimeout(() => { const sp = document.createElement('span'); sp.textContent = ch === ' ' ? '\u00a0' : ch; t.appendChild(sp); if (ch !== ' ') EP.audio.click(220 + Math.random() * 40, 0.08, 0.02); }, 400 + i * 260)));
    const T0 = 400 + word.length * 260;
    dayCardT.push(setTimeout(() => { [...line].forEach((ch, i) => dayCardT.push(setTimeout(() => { sub.textContent += ch; }, i * 55))); }, T0 + 700));
    // one letter drifts out of line, the whole word blinks out twice
    dayCardT.push(setTimeout(() => { const sp = t.children[t.children.length - 1]; if (sp) sp.style.transform = 'translateY(3px) rotate(-2deg)'; }, T0 + 1700));
    [T0 + 2300, T0 + 2420, T0 + 2650, T0 + 2720].forEach((ms, k) => dayCardT.push(setTimeout(() => { t.style.visibility = k % 2 ? 'visible' : 'hidden'; }, ms)));
    dayCardT.push(setTimeout(() => el.classList.add('fade'), T0 + 3300));
    dayCardT.push(setTimeout(() => { el.classList.add('hidden'); el.classList.remove('fade'); t.style.visibility = 'visible'; }, T0 + 4600));
  }
  let prevFence = null;
  function onPhase(ph) {
    readyToken = ''; EP.net.set({ rdy: '' });
    const def = EP.days.get(S.day);
    hideModals(); EP.desk.closeRef(); EP.desk.closeTune();
    if (ph === 'brief') { if ($('menu').classList.contains('hidden')) showDayCard(S.day); invSnapshot = JSON.stringify(P.inv); if (P.dead) P.respawn(W.SPAWN.x, W.SPAWN.z); wakeInBunk(); EP.desk.resetNotebooks(); showBrief(); }
    else if (ph === 'day') {
      ensureMask();
      EP.audio.bell(); EP.fx.toast('Day ' + S.day + ' — power, breakers and radios open the checkpoint', 'warn', 4000);
      if (S.day === 1 && !G.skipTutorial) EP.tutorial.start();
      if ((def.events || []).includes('commissar')) EP.fx.radio('Commissar Gromov is watching. Every mistake earns a citation.');
      if (S.day === 2) EP.fx.radio('Sector Command: from today, also fill the visual notebook for every citizen.');
      if (S.day === 3) EP.fx.radio('Sector Command: a heart monitor and a vitals notebook are on your desk. Scan every citizen and fill all three notebooks.');
      relock();
    } else if (ph === 'dawn') { if (EP.tutorial.active) EP.tutorial.stop(); if (P.dead) P.respawn(W.SPAWN.x, W.SPAWN.z); if (EP.veh && EP.veh.forceOut) EP.veh.forceOut(); P.clearKeys && P.clearKeys(); showSummary('dawn'); }
    else if (ph === 'over') showOver();
    else if (ph === 'win') showSummary('win');
  }

  // ====================== OVERLAYS ======================
  function hideModals() { ['brief', 'summary', 'over', 'shop', 'rulebook'].forEach((id) => $(id).classList.add('hidden')); }
  function showBrief() {
    P.unlock();
    const def = EP.days.get(S.day);
    $('nDate').textContent = EP.dateStr(EP.gameDate(S.day - 1)) + ' · Sector Volkov · ' + (S.day <= EP.days.LAST ? 'Day ' + S.day + ' of ' + EP.days.LAST : 'Day ' + S.day);
    $('nHead').textContent = def.title; $('nBody').textContent = def.body;
    const nr = $('nRules'); nr.textContent = '';
    const h = document.createElement('h4'); h.textContent = 'Today at Post 9'; nr.appendChild(h);
    const ul = document.createElement('ul');
    ['Citizens expected: ' + S.vcount + '.', 'Valid reasons for entry: ' + EP.days.validReasons(S.seed, S.day).join(', ') + '.', S.day >= 3 ? 'Fill all three notebooks: papers, body exam and vitals (scan with the heart monitor).' : S.day >= 2 ? 'Fill both notebooks: papers and body exam (UV lamp for veins once you have it).' : 'Fill the papers notebook for every citizen.', EP.days.bandsText() + '.', EP.days.raidDay(S.day) ? 'A pack of six will attack during the shift.' : EP.days.mailDay(S.day) ? 'Mail arrives this morning: sort the parcels.' : 'Quarantined citizens are walked to the quarantine block.', 'Three daily checks are posted at the red lamps: do them before the shift ends (each one missed costs 10 coins).', endHint()]
      .forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    nr.appendChild(ul);
    $('tutRow').classList.toggle('hidden', S.day !== 1); $('bBriefSkip').classList.toggle('hidden', S.day !== 1);
    $('bBriefGo').disabled = false; $('briefReady').textContent = '';
    $('brief').classList.remove('hidden');
  }
  function endHint() {
    if (megaDay(S)) return 'When the last citizen is through, the mega mutant comes for the quarantine block: defend the cells until it is dead or gone.';
    return 'When the shift is over everyone goes down to the bunker and sleeps through the night.';
  }
  function showSummary(kind) {
    P.unlock();
    const b = $('sBody'); b.textContent = '';
    const tbl = document.createElement('table');
    const row = (k, v, cls) => { const tr = document.createElement('tr'); const a = document.createElement('td'); a.textContent = k; const c = document.createElement('td'); c.textContent = v; if (cls) c.className = cls; tr.appendChild(a); tr.appendChild(c); tbl.appendChild(tr); };
    if (kind === 'dawn') {
      $('sTitle').textContent = 'End of shift · Day ' + S.day;
      { const last0 = S.day >= EP.days.LAST && !S.endless; if (!last0) { const st = document.createElement('div'); st.className = 'reportStamp'; st.textContent = 'REPORT TO BUNKER'; b.appendChild(st); } }
      for (let i = 0; i < S.dec.length; i++) {
        const v = vis(i), ok = S.cor[i] === '1', mk = S.mk[i] || [0, v.total];
        const verb = { P: 'Passed (green)', Q: 'Quarantined (yellow)', K: 'Killed (red)' }[S.dec[i]];
        row(v.name + ' — ' + verb + (mk[0] >= 0 ? ' · you counted ' + mk[0] + ' pt' : ''), ok ? 'correct' : 'wrong: truly ' + v.total + ' points', ok ? 'ok' : 'bad');
      }
      if (S.vcount - S.dec.length > 0) row('Turned away at closing', (S.vcount - S.dec.length) + ' × −5', 'bad');
      row('Earned today', (S.todayEarn >= 0 ? '+' : '') + S.todayEarn + ' coins', S.todayEarn >= 0 ? 'ok' : 'bad');
      row('Changed killed today', String(S.nightKills || 0));
      const fence = W.segments.reduce((a, s, i) => a + EP.clamp((S.fence[i] != null ? S.fence[i] : s.hp) / fenceMax(S, s), 0, 1), 0) / W.segments.length;
      row('Fence integrity', Math.round(fence * 100) + '%', fence < 0.5 ? 'bad' : ''); row('Guards alive', S.guards.length + ' (' + S.guards.filter((g) => g.base).length + ' of the post\'s own, ' + S.guards.filter((g) => !g.base).length + ' / ' + maxGuards(S) + ' hired)'); row('Dogs alive', String(S.pets.length));
      row('Wage from the Commission', '+' + S.wage + ' coins', 'ok'); row('Post fund', S.money + ' coins'); row('Official warnings', S.warn + ' / 3', S.warn ? 'bad' : '');
      b.appendChild(tbl);
      const last = S.day >= EP.days.LAST && !S.endless;
      const note = document.createElement('p'); note.textContent = last ? 'The convoy is due at first light.' : 'The shift is over. Report to the bunker and sleep through the night; day ' + (S.day + 1) + ' starts ' + (mode === 'coop' ? 'when every guard is asleep.' : 'when you wake.'); b.appendChild(note);
      $('bSumGo').textContent = last ? 'See what the convoy brings' : 'Report to the bunker'; $('sumReady').textContent = '';
    } else if (kind === 'win') {
      $('sTitle').textContent = 'The convoy made it through';
      const p = document.createElement('p'); p.textContent = 'Post 9 held for ten days and ten nights. The last trucks roll south past your barrier at dawn. Nobody comes to relieve you.'; b.appendChild(p);
      row('Citizens judged correctly', String(S.st[0])); row('Mistakes', String(S.st[1])); row('Changed killed', String(S.st[2])); row('Turning citizens let through', String(S.st[3]));
      b.appendChild(tbl); $('bSumGo').textContent = 'Keep the post open (endless shifts)';
    }
    $('bSumGo').disabled = false; $('summary').classList.remove('hidden');
  }
  function showOver() {
    P.unlock();
    $('oTitle').textContent = S.overReason === 'commission' ? 'Relieved of duty' : S.overReason === 'integrity' ? 'Post 9 has come apart' : 'Post 9 has fallen';
    $('oBody').textContent = S.overReason === 'integrity' ? 'Trash rotting in the yard, the wire hanging open, nobody left to patch it. The Commission writes Post 9 off and pulls the guards out by truck. Retry the day to try again.' : S.overReason === 'commission' ? 'Three citations. A black car arrives at dawn. Another guard takes your chair; you take the seat in the back of the car.' : 'The wire is open and the booth is dark. By morning the road is empty except for footprints leading into the forest.';
    $('bRetry').disabled = false; $('over').classList.remove('hidden');
  }
  function setReady(tok, el) { readyToken = tok; EP.net.set({ rdy: tok }); if (mode === 'coop' && el) { const ps = allPlayers(); el.textContent = 'Waiting for the other guards (' + ps.filter((p) => p.rdy === tok).length + '/' + ps.length + ')'; } }
  function renderShop() {
    if ($('shop').classList.contains('hidden')) return;
    $('shopTitle').textContent = { locker: 'Equipment locker', upgrade: 'Building upgrades', shop2: 'Quarantine block store', kennel: 'Kennel · armoured dogs' }[shopCat] || 'Store';
    $('shopSub').textContent = { locker: 'Gear is issued at once. Paid from the post fund.', upgrade: 'Works orders are carried out at once. Paid from the post fund.', shop2: 'Prices rise a little every day.', kennel: 'The kennel master hands the dog over at the desk. It follows the guard who bought it.' }[shopCat] || 'The shopkeeper takes coins from the post fund. Prices rise a little every day.';
    $('shopMoney').textContent = String(S ? S.money : 0);
    const list = $('shopList'); list.textContent = '';
    SHOP.filter((it) => it.cat === shopCat && it.id !== 'mask').forEach((it) => {
      const row = document.createElement('div'); row.className = 'item';
      const a = document.createElement('div'); const b = document.createElement('b'); b.textContent = it.name; const sm = document.createElement('small'); sm.textContent = it.desc; a.appendChild(b); a.appendChild(sm);
      const cost = price(S, it), UI = { flood: 0, fence: 1, barr2: 2, glass: 3, fuel: 4, bfloor: 5 };
      const pr = document.createElement('span'); pr.className = 'price'; pr.textContent = cost + ' coins';
      const btn = document.createElement('button'); btn.className = 'btn'; btn.textContent = 'Buy';
      let owned = false;
      if (it.give && it.give.gun && P.inv.guns[it.give.gun]) owned = true;
      if (it.gear === 'armor' && P.inv.gear && P.inv.gear.armor) owned = true;
      if (it.gear === 'mask' && P.inv.gear && P.inv.gear.mask) owned = true;
      const needs = it.give && (it.give.gun || (P.DEFS[it.give.item] ? it.give.item : null)) || (it.gear === 'mask' ? 'mask' : null);
      if (needs && !owned && !P.canGive(needs)) { btn.disabled = true; btn.textContent = 'Slots full'; }
      if (it.upg in UI && S.upg[UI[it.upg]]) owned = true;
      if (it.upg === 'pardon' && S.warn <= 0) { btn.disabled = true; btn.textContent = 'No warnings'; }
      if (it.pet && S.pets.filter((d) => d.owner === myPeer).length >= MAX_PETS) { btn.disabled = true; btn.textContent = 'Max 2'; }
      if (owned) { btn.disabled = true; btn.textContent = 'Owned'; }
      if (S.money < cost && !owned) btn.disabled = true;
      if (btn.textContent === 'Slots full') btn.disabled = true;
      btn.addEventListener('click', () => { act('buy', it.id); btn.disabled = true; setTimeout(renderShop, 400); });
      row.appendChild(a); row.appendChild(pr); row.appendChild(btn); list.appendChild(row);
    });
  }
  function openShop(cat) { shopCat = cat || 'shop'; $('shop').classList.remove('hidden'); $('pause').classList.add('hidden'); P.unlock(); P.clearKeys && P.clearKeys(); renderShop(); if (cat === 'locker') W.lockerDoors.t = 1.4; }
  function showRulebook() {
    const b = $('bookBody'); b.textContent = '';
    const h = document.createElement('h4'); h.textContent = 'Conditions'; b.appendChild(h);
    const p = document.createElement('p'); p.textContent = EP.days.bandsText() + '.'; b.appendChild(p);
    const h1 = document.createElement('h4'); h1.textContent = 'Procedure'; b.appendChild(h1);
    const ol = document.createElement('ol'); EP.days.RULES.forEach((r) => { const li = document.createElement('li'); li.textContent = r; ol.appendChild(li); }); b.appendChild(ol);
    const h2 = document.createElement('h4'); h2.textContent = 'Papers notebook'; b.appendChild(h2);
    const ul = document.createElement('ul'); EP.days.CRIT.forEach((c, i) => { const li = document.createElement('li'); li.textContent = (i + 1) + '. ' + c.label + ' — ' + c.help; ul.appendChild(li); }); b.appendChild(ul);
    const h3 = document.createElement('h4'); h3.textContent = 'Body exam notebook (from day 2) · +2 points a box'; b.appendChild(h3);
    const ul2 = document.createElement('ul'); EP.days.VIS.forEach((c, i) => { const li = document.createElement('li'); li.textContent = (i + 1) + '. ' + c.label + ' (+2) — ' + c.help; ul2.appendChild(li); }); b.appendChild(ul2);
    const h4 = document.createElement('h4'); h4.textContent = 'Vitals notebook (from day 3) · +2 points a box'; b.appendChild(h4);
    const ul3 = document.createElement('ul'); EP.days.VIT.forEach((c, i) => { const li = document.createElement('li'); li.textContent = (i + 1) + '. ' + c.label + ' (+2) — ' + c.help; ul3.appendChild(li); }); b.appendChild(ul3);
    $('rulebook').classList.remove('hidden'); $('pause').classList.add('hidden'); P.unlock(); P.clearKeys && P.clearKeys();
  }
  function renderTab() {
    const b = $('tabBody'); b.textContent = '';
    const tbl = document.createElement('table'); tbl.style.width = '100%';
    const add = (n, hp, st) => { const tr = document.createElement('tr'); [n, hp, st].forEach((t) => { const td = document.createElement('td'); td.textContent = t; tr.appendChild(td); }); tbl.appendChild(tr); };
    add(nick() + ' (you)', Math.round(P.hp) + ' hp', P.dead ? 'down' : P.y < -3 ? 'bunker' : W.roomOf(P.x, P.z));
    for (const [, a] of remote) add(a.name, a.hp + ' hp', a.dead ? 'down' : a.room);
    if (S) { S.guards.forEach((g) => add('Hired guard', g.hp + ' hp', W.roomOf(g.x, g.z))); S.pets.forEach((d) => add('Dog', d.hp + ' hp', W.roomOf(d.x, d.z))); }
    b.appendChild(tbl);
    if (S) { const p = document.createElement('p'); p.textContent = `Correct ${S.st[0]} · Mistakes ${S.st[1]} · Changed killed ${S.st[2]} · Turning citizens let through ${S.st[3]}`; b.appendChild(p); }
  }

  // ====================== OTHER GUARDS ======================
  // hired guards: grey greatcoats with red trim and brass buttons, ushankas, GP-5 gas masks, rifles
  function guardModel() {
    return EP.human.build({ coat: 0x5f6340, pants: 0x50543a, trim: 0xc42a1c, buttons: 0xc8a030, hat: 'ssh68', hatColor: 0x55603a, mask: true, maskStyle: 'gp5', kit: 'soviet', gloves: false, skin: 0xd6a486, weapon: 'rifle', name: 'Guard', tagColor: '#9be08f', glb: 'guard' });
  }
  // other players: the same uniform without the mask unless they bought one; armour shows when worn
  function playerModel(name) {
    return EP.human.build({ coat: 0x565850, pants: 0x3c3e36, trim: 0xa8221a, buttons: 0xd4af37, hat: 'ushanka', gloves: true, stubble: true, maskStyle: 'hood', name: name || 'Guard', tagColor: '#e6dfc4', glb: 'player' });
  }
  // the guard who fired: flash at the muzzle and the rifle's kick on the 3D model (Julian)
  function guardFire(x, z) {
    if (!EP.m3d) return false; let best = null, bd = 2.5;
    [guardViews, sguardViews].forEach((M2) => { for (const [, v] of M2) { const d = EP.dist2(v.x, v.z, x, z); if (d < bd) { bd = d; best = v; } } });
    return best ? EP.m3d.fire(best.m) : false;
  }
  // a held prisoner's right arm, for the guard walking them in (Julian: they grab them and walk them through)
  function grabFor(S, v) {
    let e = null, bd = 1.3; (S.esc || []).forEach((q) => { if (q.st !== 'walk') return; const d = EP.dist2(q.x, q.z, v.x, v.z); if (d < bd) { bd = d; e = q; } });
    if (!e) return null; const m = EP.director.modelOf && EP.director.modelOf(e.day, e.i), px = m ? m.position.x : e.x, pz = m ? m.position.z : e.z, ry = m ? m.rotation.y : e.ry;
    return new THREE.Vector3(px - Math.cos(ry) * 0.2, 1.22, pz + Math.sin(ry) * 0.2);
  }
  // a short flash at a guard's muzzle
  const flashes = [];
  function muzzleAt(x, z, tx, tz) {
    let f = flashes.find((q) => q.t <= 0);
    if (!f) { if (flashes.length > 6) return; const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffd080, transparent: true })); scene.add(m); f = { m, t: 0 }; flashes.push(f); }
    const d = Math.hypot(tx - x, tz - z) || 1; f.m.position.set(x + (tx - x) / d * 0.75, 1.42, z + (tz - z) / d * 0.75); f.t = 0.06; f.m.visible = true;
  }
  const WK = { b: 'baton', h: 'hammer', p: 'pistol', s: 'shotgun', r: 'rifle', d: 'paper', g: 'bag', f: 'folder', i: 'passport', n: 'notebook', t: 'sheet', G: 'marker_g', Y: 'marker_y', R: 'marker_r', j: 'jerry', c: 'parcel', x: 'corpse', B: 'labbox', O: 'polebag', K: 'brkbag' };
  function updateRemote(dt) {
    flashes.forEach((f) => { if (f.t > 0) { f.t -= dt; if (f.t <= 0) f.m.visible = false; } });
    if (mode !== 'coop') { for (const [, a] of remote) scene.remove(a.g); remote.clear(); return; }
    const seen = new Set();
    for (const p of EP.net.players()) {
      if (p.sameTab) continue;
      seen.add(p.peer);
      const pr = p.presence, pos = Array.isArray(pr.p) ? pr.p : [0, 0, 0, 0, 0], eq = Array.isArray(pr.eq) ? pr.eq : [];
      let a = remote.get(p.peer);
      if (!a) { a = { g: playerModel(String(pr.n || 'Guard').slice(0, 16)), x: +pos[0] || 0, y: +pos[1] || 0, z: +pos[2] || 0, yaw: 0, shot: pr.sh ? pr.sh[0] : 0, name: '', reachSeq: eq[4] || 0, reachT: 0 }; scene.add(a.g); remote.set(p.peer, a); EP.fx.toast(String(pr.n || 'A guard').slice(0, 16) + ' reports for duty', 'good'); }
      const name = String(pr.n || 'Guard').slice(0, 16);
      if (name !== a.name) { a.name = name; const tag = a.g.userData.tag; if (tag) { tag.material.map = EP.tex.nameTag(name, '#e6dfc4'); tag.material.needsUpdate = true; } }
      const px = a.x, pz = a.z;
      a.x = EP.damp(a.x, +pos[0] || 0, 12, dt); a.z = EP.damp(a.z, +pos[2] || 0, 12, dt);
      const ty = +pos[1] || 0; a.y = Math.abs(ty - a.y) > 2 ? ty : EP.damp(a.y, ty, 12, dt);
      a.yaw = EP.angLerp(a.yaw, (+pos[3] || 0) + Math.PI, Math.min(1, dt * 12));
      const spd = dt > 0 ? Math.hypot(a.x - px, a.z - pz) / dt : 0;
      a.spd = EP.damp(a.spd || 0, spd, 8, dt);
      a.g.position.set(a.x, a.y, a.z); a.g.rotation.y = a.yaw;
      EP.human.setWeapon(a.g, WK[eq[0]] || '');
      EP.human.setGear(a.g, { armor: !!eq[1], mask: !!eq[2] });
      if ((eq[4] || 0) !== a.reachSeq) { a.reachSeq = eq[4] || 0; a.reachT = 0.01; }
      if (a.reachT > 0) { a.reachT += dt; if (a.reachT > 0.8) a.reachT = 0; }
      EP.human.animate(a.g, dt, { dead: !!pr.dead, moving: Math.min(1, a.spd / 3), crouch: eq[3] ? 1 : 0, aim: !!eq[5], pitch: +pos[4] || 0, reach: a.reachT > 0 ? a.reachT / 0.8 : 0, work: +eq[6] || 0 });
      a.g.userData.beam.visible = !!pr.fl && !pr.dead;
      a.hp = Math.round(+pr.hp || 0); a.dead = !!pr.dead; a.room = a.y < -3 ? 'bunker' : W.roomOf(a.x, a.z);
      if (pr.sh && pr.sh[0] !== a.shot) { a.shot = pr.sh[0]; EP.audio.shot(String(pr.sh[1] || 'pistol'), a.x, a.z); if (EP.m3d) EP.m3d.fire(a.g); }
    }
    for (const [peer, a] of remote) if (!seen.has(peer)) { scene.remove(a.g); remote.delete(peer); EP.fx.toast(a.name + ' left the post', 'warn'); }
  }

  // ====================== VOICES ======================
  let talkIdx = 0;
  function sayCitizen(v, text, model, x, z) {
    if (!v || !text) return;
    const dur = EP.story.say(text, v.voice || { pitch: 1, rate: 1 }, x, z);
    if (EP.dist2(P.x, P.z, x, z) < 20) EP.fx.subtitle(v.name.split(' ')[0] + ': ' + text, Math.max(3.5, dur + 0.8));
    if (model) EP.visitors.talk(model, dur);
  }
  // ---- talking to the citizen through the glass: they tell you who they are, then you ask your questions
  let talkV = null, talkTimers = [];
  const TQ = [
    ['where', 'Where are you going?'], ['from', 'Where are you coming from?'], ['why', 'Why are you crossing?'],
    ['feel', 'How are you feeling?'], ['self', 'Tell me about yourself.'], ['wait', 'Is anyone waiting for you?'], ['done', 'That will be all. Wait there.']
  ];
  function talkAnswer(v, k) {
    const r = EP.RNG(EP.hash(v.seed, 'talk', v.day, v.idx, k));
    if (k === 'where') return 'To ' + v.dest + '. ' + r.pick(['My sister has a room for me there.', 'There is work there, they say. Real work.', 'It is the only place left with a train.', 'I have an aunt there. If she is still alive.', 'I was told they are taking people in.']);
    if (k === 'from') return 'From ' + v.from + '. ' + r.pick(['There is nobody left there now.', 'Three days walking. My feet are finished.', 'The soldiers told us all to go.', 'The dogs stopped barking there a week ago. Then the birds.']);
    if (k === 'why') return v.paper.reason + '. ' + r.pick(['It is written on the paper, comrade.', 'That is the truth.', 'What other reason does anyone have now?', 'Please, it is important.']);
    if (k === 'feel') {
      const vk = v.vitKeys || [], sk = v.signKeys || [], out = [];
      if (vk.includes('fast')) out.push('My heart will not slow down. It has been racing since the road.');
      if (vk.includes('slow')) out.push('Slow. Everything feels slow. My hands are cold.');
      if (vk.includes('irregular')) out.push('Something flutters in my chest, like a bird stuck in there.');
      if (vk.includes('weak')) out.push('Weak. I can barely stand up.');
      if (sk.includes('redeyes')) out.push('My eyes? It is the smoke. Only the smoke.');
      if (sk.includes('pimples')) out.push('The spots came out two days ago. Nerves, I think.');
      if (sk.includes('tentacles') || sk.includes('spikes')) out.push('Do not look at my neck. Please. It does not hurt.');
      return out.length ? out.join(' ') : r.pick(['Tired. Just tired. Nothing else.', 'Hungry, cold, fine. Like everyone.', 'I am well, comrade. Healthy as a horse.']);
    }
    if (k === 'self') return (v.story && v.story.length ? v.story[v.story.length - 1] + ' ' : '') + r.pick(['I am not a troublemaker.', 'I just want to get through.', 'I kept my head down my whole life.']);
    if (k === 'wait') return r.pick(['My children. Two boys.', 'Nobody. Not any more.', 'My husband, I hope.', 'My mother. She is ninety.', 'A friend from the factory.', 'I do not know. I hope so.']);
    return v.bye || 'Thank you.';
  }
  function talkSay(v, text, who, then) {
    const el = $('talkText'); if (who === 'you') { el.innerHTML = ''; const s = document.createElement('span'); s.className = 'you'; s.textContent = 'You: ' + text; el.appendChild(s); EP.fx.subtitle('You: ' + text, 1.6); talkTimers.push(setTimeout(then, 1100)); return; }
    el.textContent = text; const dur = EP.story.say(text, v.voice || { pitch: 1, rate: 1 }, -27.1, 0); if (visModel) EP.visitors.talk(visModel, dur);
    talkTimers.push(setTimeout(then, Math.max(1500, dur * 1000 + 450)));
  }
  function talkMenu() {
    if (!talkV) return; const q = $('talkQs'); q.innerHTML = '';
    TQ.forEach(([k, label]) => { const b = document.createElement('button'); b.textContent = label; if (talkV.asked[k]) b.className = 'asked';
      b.addEventListener('click', () => { if (!talkV || talkV.busy) return; talkV.busy = true; q.innerHTML = ''; talkV.asked[k] = 1;
        talkSay(talkV.v, label, 'you', () => talkSay(talkV.v, talkAnswer(talkV.v, k), 'them', () => { if (!talkV) return; talkV.busy = false; if (k === 'done') closeTalk(); else talkMenu(); })); });
      q.appendChild(b); });
  }
  function openTalk() {
    const v = S && S.vs === 'window' ? vis(S.vi) : null; if (!v || talkV) return;
    talkV = { v, i: S.vi, asked: {}, busy: true };
    $('talkName').textContent = v.name; $('talkQs').innerHTML = ''; $('talkUI').classList.remove('hidden');
    P.unlock(); P.clearKeys && P.clearKeys(); P.busy = true;
    // the cutscene: they lean to the glass and tell you who they are before you get to ask anything
    const intro = [v.greet].concat((v.story || []).slice(0, 2));
    const next = (i) => { if (!talkV) return; if (i >= intro.length) { talkV.busy = false; talkMenu(); return; } talkSay(v, intro[i], 'them', () => next(i + 1)); };
    const sk = document.createElement('button'); sk.textContent = 'Skip ▸'; sk.addEventListener('click', () => { if (!talkV) return; talkTimers.forEach(clearTimeout); talkTimers = []; try { speechSynthesis.cancel(); } catch (e) { /* none */ } talkV.busy = false; talkMenu(); }); $('talkQs').appendChild(sk);
    next(0);
  }
  function closeTalk() {
    talkTimers.forEach(clearTimeout); talkTimers = []; try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) { /* none */ }
    talkV = null; $('talkUI').classList.add('hidden'); P.busy = false; if (!P.locked && canLock()) P.lock();
  }
  function talkTick(dt) {
    if (!talkV) return;
    if (!S || S.vs !== 'window' || S.vi !== talkV.i) { closeTalk(); return; }
    // keep the camera on their face
    W.camera.getWorldPosition(_hv); const dx = -27.1 - _hv.x, dz = 0 - _hv.z, dy = 1.62 - _hv.y;
    P.yaw = EP.angLerp(P.yaw, Math.atan2(-dx, -dz), Math.min(1, dt * 4)); P.pitch = EP.damp(P.pitch, Math.atan2(dy, Math.hypot(dx, dz)), 4, dt);
  }
  function talkNext() {
    const v = vis(S.vi); if (!v || !v.story) return;
    const line = v.story[talkIdx % v.story.length]; talkIdx++;
    EP.fx.subtitle('You: ' + ['Why are you here?', 'Where are you from? What happened?', 'Anything else I should know?'][(talkIdx - 1) % 3], 2.2);
    setTimeout(() => sayCitizen(v, line, visModel, -27.1, 0), 900);
  }

  // ====================== BUNKER ======================
  let fadeT = 0, sleeping = false;
  function fade(text, dur, mid) {
    const f = $('fade'); f.textContent = text || ''; f.classList.add('on'); fadeT = dur || 1.1;
    setTimeout(() => { if (mid) mid(); }, 470);
    setTimeout(() => { if (!sleeping) f.classList.remove('on'); }, (dur || 1.1) * 1000);
  }
  function teleport(spot, yOff) { P.x = spot.x; P.z = spot.z; P.y = yOff; P.yaw = spot.yaw; P.pitch = 0; P.vx = P.vz = 0; }
  function enterBunker() {
    if (!S) return;
    if (myHeld()) { EP.fx.toast('Put down what you are carrying first.', 'warn', 1800); return; }
    P.reach('grab'); EP.audio.hatch();
    fade('', 1.1, () => teleport(W.BUNKER_BOTTOM, W.UG_Y));
  }
  function leaveBunker() { if (sleeping) return; P.reach('grab'); EP.audio.hatch(); fade('', 1.1, () => teleport(W.BUNKER_TOP, 0)); }
  let bunkPick = -1;
  function myBunk() {
    if (bunkPick >= 0) return bunkPick;
    const ids = [...new Set([myPeer].concat(mode === 'coop' ? EP.net.players().map((p) => p.peer) : []))].sort();
    const pref = mode === 'coop' && ids.length < 2 ? (EP.hash(String(myPeer)) >>> 0) % 3 : Math.max(0, ids.indexOf(myPeer)) % W.BUNKS.length;
    if (mode !== 'coop') return pref;
    // never wake up in a bunk somebody else is already lying in
    const others = EP.net.players().filter((p) => !p.sameTab && p.peer !== myPeer).map((p) => p.presence && p.presence.p).filter(Boolean);
    for (let k = 0; k < W.BUNKS.length; k++) { const i = (pref + k) % W.BUNKS.length, b = W.BUNKS[i]; if (!others.some((q) => EP.dist2(+q[0] || 0, +q[2] || 0, b[0], b[1]) < 1.0)) return i; }
    return pref;
  }
  function wakeInBunk() {
    sleeping = false; P.busy = false;
    const b = W.BUNKS[myBunk()];
    teleport({ x: b[0], z: b[1], yaw: Math.PI }, W.UG_Y);
    const f = $('fade'); f.textContent = ''; f.classList.add('on'); setTimeout(() => f.classList.remove('on'), 900);
  }
  function sleep(i) {
    if (!S) return;
    if (i != null) bunkPick = i;
    if (S.ph !== 'dawn') { EP.fx.toast('You sleep when the shift is over.', 'warn', 2200); return; }
    if (S.day >= EP.days.LAST && !S.endless) { EP.fx.toast('The convoy is coming. Read the dawn report.', 'warn', 2200); return; }
    sleeping = true; P.busy = true; setReady(S.day + 'dawn');
    const f = $('fade'); f.classList.add('on'); f.textContent = mode === 'coop' ? 'Asleep… waiting for the other guards. E to get up.' : 'Asleep…';
    EP.audio.thud(null, null, 0.2);
  }
  /* the shift is over: everyone goes straight down to the bunker and lies down in a bunk */
  function goSleep() {
    if (EP.veh && EP.veh.forceOut) EP.veh.forceOut();
    P.clearKeys && P.clearKeys();
    const b = W.BUNKS[myBunk()];
    teleport({ x: b[0], z: b[1], yaw: Math.PI }, W.UG_Y);
    sleeping = true; P.busy = true;
    const f = $('fade'); f.classList.add('on'); f.textContent = 'Night · the shift is over. You are in your bunk, down in the bunker.';
    EP.audio.hatch && EP.audio.hatch();
  }
  function wakeUp() { if (!sleeping) return; sleeping = false; P.busy = false; readyToken = ''; EP.net.set({ rdy: '' }); $('fade').classList.remove('on'); }

  // ====================== HANDS ======================
  function nearDesk() { return EP.dist2(P.x, P.z, -24.6, 0) < 3.4 && W.roomOf(P.x, P.z) === 'booth'; }
  function handleE(focus) {
    if (!focus && !myHeld() && S && P.inv.bar[P.slot] && P.pitch < -0.55 && tableSpot()) { dropSelected(); return true; }
    if (!S) return false;
    const held = myHeld();
    if (!held) return false;
    if (focus && focus.id.indexOf('door:') === 0) return false;
    if (held === 'parcel') {
      if (focus && focus.id.indexOf('locker:') === 0) { act('mlock', +focus.id.slice(7)); EP.audio.door(focus.x, focus.z, false); return true; }
      if (focus && focus.id === 'contra') { act('mcontra'); EP.audio.thud(null, null, 0.4); return true; }
      if (!focus) { putDown(); return true; }
      EP.fx.toast('Take the parcel to the lockers (named) or throw it in the contraband cage.', 'warn', 2400); return true;
    }
    if (held === 'polebag') {
      if (focus && /^twspot\d$/.test(focus.id)) { focus.use(); return true; }
      if (!focus) { putDown(); return true; }
      EP.fx.toast('Take the pole bag to a black or purple spot in Kamenka.', 'warn', 2200); return true;
    }
    // the breaker bag: at a waiting purple pole E fits the breaker; anywhere else E takes one out to flick on
    if (held === 'brkbag') { if (focus && /^twspot\d$/.test(focus.id)) { focus.use(); return true; } EP.town.openPanel(); return true; }
    if (held === 'corpse' || held === 'labbox') {
      if (focus && focus.use && /^lab/.test(focus.id)) { focus.use(); return true; }
      if (!focus) { putDown(); return true; }
      EP.fx.toast(held === 'corpse' ? 'Lay it on the dissection table in the research lab.' : 'Use the box at the tube rack or the delivery hatch.', 'warn', 2000); return true;
    }
    if (held === 'bag') {
      if (focus && focus.body && focus.body.pu && focus.body.k === 0) { EP.fx.toast('Not this one: the red cut on its chest means it goes to the research lab. Put the bag down and carry it.', 'warn', 2600); return true; }
      if (focus && focus.body) {
        const b = focus.body, need = BAG_ONE;
        if (bag + need > 1.001) { EP.fx.toast('The bag is full: take it to the dumpster by the yard gate.', 'warn', 2200); return true; }
        if (bagPending > 0) return true;
        bagPending = 1.5; P.reach('grab'); act('bag', b.id, bag); return true;
      }
      if (focus && (focus.id === 'dumpster' || focus.id === 'labbin')) { const f = bag; bag = null; P.bagFill = 0; P.held = null; P.showSlot(); P.renderHotbar(); P.reach('push'); if (f > 0) act('dump', f); else EP.fx.toast('You throw the empty bag away.', '', 1400); EP.director.lid(); return true; }
      if (focus && focus.id === 'bagbin') { if (bag > 0) { EP.fx.toast('That bag has something in it. The dumpster is by the yard gate.', 'warn', 2000); return true; } bag = null; P.held = null; P.showSlot(); P.renderHotbar(); return true; }
      if (!focus) { putDown(); return true; }
      return false;
    }
    if (held === 'jerry') {
      if (focus && /^gen\d$/.test(focus.id)) { const i = +focus.id.slice(3); jerry = false; act('fuel', i); P.held = null; P.showSlot(); EP.fx.toast('+' + FUEL_PER_CAN + '% fuel in generator ' + (i + 1), 'good', 1500); return true; }
      if (focus && (focus.id === 'qgen' || focus.id === 'qpump')) { jerry = false; act('qfuel'); P.held = null; P.showSlot(); P.reach('push'); return true; }
      if (focus && focus.id === 'fuelrack') { jerry = false; P.held = null; P.showSlot(); return true; }
      if (!focus) { putDown(); return true; }
      EP.fx.toast('Carry the jerry can to a generator and press E, or look at the floor and press E to put it down.', 'warn', 2200); return true;
    }
    const k = holding(S, myPeer) || Object.keys(HELD).find((q) => HELD[q] === held);
    if ((k === 'k1' || k === 'k2' || k === 'k3') && focus && focus.id === 'clipbin') { EP.bus.emit('clipbin'); return true; } // the used-up clipboard into the bin
    if (!nearDesk()) { EP.fx.toast('Bring the ' + NAME[held] + ' back to the desk in the booth.', 'warn', 1800); return true; }
    if (k === 'i' || k === 'p') {
      EP.audio.paper();
      if (focus && focus.id === 'desk:counter') act('place', k, 'c');
      else if (S.desk.f === 'd') { act('place', k, 'f'); startFileAnim(myPeer, k); }
      else EP.fx.toast('No folder on the desk. Take one from the filing cabinet first.', 'warn', 2200);
    } else if (k === 'f') {
      if (focus && focus.id === 'desk:counter') { act('hand'); EP.audio.paper(); }
      else { act('place', 'f', 'd'); EP.audio.paper(); }
    } else if (k === 'f2') {
      if (focus && focus.id === 'desk:counter') EP.fx.toast('This spare folder is empty. Put it on the desk: it takes over when the case file is handed over.', 'warn', 2600);
      else { act('place', 'f2', 'd'); EP.audio.paper(); }
    } else if (k === 'k1' || k === 'k2' || k === 'k3') { act('place', k, 'd'); EP.audio.paper(); }
    else if (k === 's1' || k === 's2' || k === 's3') {
      if (S.desk.f === 'd') { act('place', k, 'f'); startFileAnim(myPeer, k); P.shake = 0.08; EP.fx.toast('Sheet filed in the folder.', 'good', 1200); }
      else EP.fx.toast('Put the folder on the desk first.', 'warn', 2000);
    } else if (k === 'mg' || k === 'my' || k === 'mr') {
      const sym = k.slice(1);
      if (focus && focus.id === 'desk:cup') act('place', k, 'd');
      else if (S.desk.f === 'd' && !S.desk.sym) { myDrew = true; act('draw', sym); startDrawAnim(myPeer, sym); EP.fx.toast('Drawing the ' + { g: 'green check', y: 'yellow triangle', r: 'red cross' }[sym] + '…', '', 1200); }
      else act('place', k, 'd');
    }
    return true;
  }
  // E with the dot on nothing: put the carried thing down just in front of you
  function putDown() {
    const held = myHeld(); if (!held) return;
    const dir = new THREE.Vector3(); W.camera.getWorldDirection(dir);
    const hl = Math.hypot(dir.x, dir.z) || 1, lvl = P.y < -3 ? 3 : P.y > 1.5 ? 1 : 0;
    let [x, z] = W.collide(P.x + dir.x / hl * 0.32, P.z + dir.z / hl * 0.32, 0.16, (c) => c.kind !== 'pen', lvl);
    if (EP.dist2(x, z, P.x, P.z) > 0.6) { x = P.x; z = P.z; }
    const y = W.heightAt(x, z, P.y), ry = Math.atan2(dir.x, dir.z);
    if (held === 'jerry') { jerry = false; act('drop', 'jerry', 0, x, z, y, ry); }
    else if (held === 'bag') { const f = bag || 0; bag = null; P.bagFill = 0; act('drop', 'bag', f, x, z, y, ry); EP.audio.bagRustle && EP.audio.bagRustle(); }
    else if (held === 'corpse') { act('dropc', x, z, ry); EP.audio.thud(x, z, 0.6); }
    else if (held === 'labbox') { act('dropbox'); EP.audio.metal(null, null, 0.2); }
    else if (held === 'polebag' || held === 'brkbag') { if (EP.town.panelOpen()) EP.town.closePanel(); act('tw', 'drop', x, z); EP.audio.bagRustle && EP.audio.bagRustle(); }
    else if (held === 'parcel') { act('mdrop', x, z, y); EP.audio.thud(x, z, 0.3); }
    else return;
    P.held = null; P.reach('push'); P.showSlot(); P.renderHotbar();
  }
  /* taking the pay: the coupons lift out of the tray and fly into your hand; you hold them up a moment, then pocket them */
  let couponFly = null, couponHand = null, handT = 0;
  function startCouponGrab() {
    if (!W.atm) return;
    const list = [], p = new THREE.Vector3(), q = new THREE.Quaternion();
    W.atm.notes.forEach((m, i) => { if (!m.visible) return; const c = m.clone(); m.getWorldPosition(p); m.getWorldQuaternion(q); c.position.copy(p); c.quaternion.copy(q); scene.add(c); list.push({ m: c, from: p.clone(), d: i * 0.03 }); });
    if (!list.length) return;
    couponFly = { t: 0, list };
  }
  function couponTick(dt) {
    if (couponFly) {
      couponFly.t += dt; const to = W.camera.localToWorld(new THREE.Vector3(0.12, -0.17, -0.4)); let done = true;
      couponFly.list.forEach((c) => { const k = EP.clamp((couponFly.t - c.d) / 0.42, 0, 1), e = k * k * (3 - 2 * k); if (k < 1) done = false; c.m.position.lerpVectors(c.from, to, e); c.m.position.y += Math.sin(k * Math.PI) * 0.12; c.m.rotation.x += dt * 4 * (1 - k); c.m.scale.setScalar(1 - 0.35 * e); });
      if (done) { couponFly.list.forEach((c) => scene.remove(c.m)); couponFly = null; handT = 1.1; }
    }
    if (!couponHand && W.couponMats) {
      couponHand = new THREE.Group(); couponHand.visible = false; W.camera.add(couponHand);
      for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.004, 0.08), W.couponMats); m.position.set(k * 0.012, k * 0.003, -k * 0.006); m.rotation.y = (k - 1) * 0.18; couponHand.add(m); }
      couponHand.rotation.set(1.15, 0.25, -0.2);
    }
    if (couponHand) {
      if (handT > 0) { handT -= dt; const t = 1.1 - handT, up = EP.clamp(t / 0.25, 0, 1), down = EP.clamp((t - 0.75) / 0.35, 0, 1); couponHand.visible = true; couponHand.position.set(0.14, -0.3 + up * 0.13 - down * 0.2, -0.36); }
      else couponHand.visible = false;
    }
  }
  let itemsSynced = false;
  function syncItems() {
    const seen = new Set();
    for (const q of S.items || []) {
      seen.add(q.id);
      let v = itemViews.get(q.id);
      if (v && (v.f !== q.f || v.t !== q.t || Math.abs(v.y - q.y) > 0.01)) { scene.remove(v.m); const i = W.interact.indexOf(v.it); if (i >= 0) W.interact.splice(i, 1); itemViews.delete(q.id); v = null; }
      if (v) continue;
      const m = new THREE.Group(); m.position.set(q.x, q.y, q.z); m.rotation.y = q.ry; scene.add(m);
      if (q.t >= 2) {
        const k = P.KINDS[q.t - 2], im = P.itemModel(k); m.rotation.y = q.ry;
        if (P.DEFS[k].kind === 'gun' || P.DEFS[k].kind === 'melee') { im.rotation.z = Math.PI / 2; im.scale.setScalar(1.15); }
        if (k === 'mask') im.rotation.x = -0.5;
        /* measure the model on its own (not yet parented) so it sits exactly on the floor or the desk top */
        im.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(im); im.position.y = -bb.min.y + 0.004; m.add(im);
      } else if (q.t === 0) {
        const red = new THREE.MeshStandardMaterial({ color: 0x8a2a1a, metalness: 0.3, roughness: 0.5 });
        const body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.15), red); body.position.y = 0.21; m.add(body);
        const hd = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), new THREE.MeshStandardMaterial({ color: 0x222222 })); hd.position.y = 0.45; m.add(hd);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.06, 8), new THREE.MeshStandardMaterial({ color: 0x222222 })); cap.position.set(0.09, 0.45, 0); cap.rotation.z = -0.5; m.add(cap);
      } else {
        const sc = 0.2 + q.f * 0.17, blk = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.35, metalness: 0.1 });
        const b = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), blk); b.scale.set(sc * 1.1, sc * 0.85, sc); b.position.y = sc * 0.8; m.add(b);
        const knot = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.12, 6), blk); knot.position.y = sc * 1.65 + 0.04; m.add(knot);
      }
      const kk = q.t >= 2 ? P.KINDS[q.t - 2] : null;
      const it = { id: 'item:' + q.id, x: q.x, y: q.y + (q.t === 0 ? 0.25 : q.t >= 2 ? 0.1 : 0.2), z: q.z, r: 2.2, hit: [0.3, 0.28], cond: () => !myHeld(),
        label: () => (kk ? (P.canGive(kk) ? 'Pick up the ' + P.DEFS[kk].name.toLowerCase() + (P.DEFS[kk].kind === 'item' && q.n > 1 ? ' (×' + q.n + ')' : '') : P.DEFS[kk].name + ': your three slots are full (X puts the selected item down on a desk)') : q.t === 0 ? 'Pick up the jerry can' : 'Pick up the trash bag (' + (q.f >= 0.99 ? 'full' : q.f > 0 ? Math.round(q.f * 3) + ' of 3' : 'empty') + ')'),
        use: () => { if (itemPending > 0) return; if (kk && !P.canGive(kk)) { EP.fx.toast('Your three slots are full. Put something down first.', 'warn', 2000); return; } itemPending = 1.5; P.reach('grab'); act('pickitem', q.id); } };
      W.interact.push(it);
      const vw = { m, it, f: q.f, t: q.t, y: q.y };
      /* put down: mine glides from my hand to the spot, anyone else's settles from just above it */
      if (itemsSynced) {
        const mine = placeAnim && performance.now() - placeAnim.at < 2500 && EP.dist2(placeAnim.x, placeAnim.z, q.x, q.z) < 0.3;
        vw.anim = { t: 0, from: mine ? placeAnim.from.clone() : new THREE.Vector3(q.x, q.y + 0.3, q.z), to: new THREE.Vector3(q.x, q.y, q.z), spin: mine ? 0.9 : 0, ry: q.ry };
        if (mine) placeAnim = null;
        m.position.copy(vw.anim.from);
      }
      itemViews.set(q.id, vw);
    }
    itemsSynced = true;
    const dtA = Math.min(0.05, (performance.now() - (syncItems.last || performance.now())) / 1000); syncItems.last = performance.now();
    for (const v of itemViews.values()) if (v.anim) {
      const a = v.anim; a.t = Math.min(1, a.t + dtA / 0.38); const e = 1 - Math.pow(1 - a.t, 3);
      v.m.position.lerpVectors(a.from, a.to, e); v.m.position.y += Math.sin(a.t * Math.PI) * 0.06;
      if (a.spin) v.m.rotation.y = a.ry + (1 - e) * a.spin;
      if (a.t >= 1) { v.m.position.copy(a.to); v.anim = null; }
    }
    for (const [id, v] of itemViews) if (!seen.has(id)) { scene.remove(v.m); const i = W.interact.indexOf(v.it); if (i >= 0) W.interact.splice(i, 1); itemViews.delete(id); }
  }
  function heldHint(focus) {
    const held = myHeld(); if (!held) return null;
    if (held === 'corpse') return focus && focus.id === 'labtable' ? '[E] ' + focus.label() : 'Carry it to the research lab across the road (west of the lane) · E on the floor: put it down';
    if (held === 'labbox') return focus && /^lab(rack|hatch|cab\d)$/.test(focus.id) ? '[E] ' + focus.label() : (S && S.lab && S.lab.hs ? 'Sealed sample box: send it through the delivery hatch' : 'Empty sample box: pack the tubes at the rack') + ' · E on the floor: put it back';
    if (held === 'bag') return focus && focus.body ? '[E] ' + focus.label() : focus && (focus.id === 'dumpster' || focus.id === 'labbin') ? '[E] ' + EP.game.dumpLabel() : (bag >= 1 ? 'Full trash bag — to the dumpster by the yard gate' : 'Trash bag (' + (bag > 0 ? Math.round(bag * 3) + ' of 3' : 'empty') + ') — [E] on a body or a black cube') + (focus ? '' : ' · [E] put it down');
    if (held === 'jerry') return focus && /^gen\d$/.test(focus.id) ? '[E] pour fuel into generator ' + (+focus.id.slice(3) + 1) + ' (' + Math.round(S.fuel[+focus.id.slice(3)]) + '%)' : focus && (focus.id === 'qgen' || focus.id === 'qpump') ? '[E] pour the can into the block generator (' + Math.round(S.qb ? S.qb.fuel : 0) + '%)' : 'Carrying a jerry can — [E] at a generator' + (focus ? '' : ' · [E] put it down');
    if ((held === 'nb1' || held === 'nb2' || held === 'nb3') && S && !(S.desk['n' + held[2]] > 0)) return 'Used-up clipboard · E on the bin beside the desk to throw it away · new ones are 2 coins in the clipboard drawer';
    if (held === 'nb1' || held === 'nb2' || held === 'nb3') return 'Mouse: move the pen · click / 1–' + ({ nb1: 5, nb2: 6, nb3: 4 }[held]) + ': check · Enter: sign · R: rip out · E: put down';
    if (held === 'parcel') return focus && (focus.id.indexOf('locker:') === 0 || focus.id === 'contra') ? '[E] ' + focus.label() : 'Carrying a parcel — named locker, or the contraband cage' + (focus ? '' : ' · [E] put it down');
    if (held === 'polebag') return focus && /^twspot\d$/.test(focus.id) ? '[E] ' + focus.label() : 'Pole bag (' + (S.tw ? S.tw.pn : 0) + ' poles): E on a black or purple spot · E on the ground: put it down';
    if (held === 'brkbag') return EP.town.panelOpen() ? 'Click the four levers to flick them on · E or Esc: back to your hand' : focus && /^twspot\d$/.test(focus.id) ? '[E] ' + focus.label() : EP.town.armed() ? 'Mini breaker on: E on the pole in a purple spot to fit it · X: put the bag down' : '[E] take out a mini breaker (' + (S.tw ? S.tw.bn : 0) + ' left) and flick it on · X: put the bag down';
    if (held === 'folder') return null;
    if (!nearDesk()) return 'Carrying the ' + NAME[held] + ' — take it to the desk';
    if (held === 'sheet1' || held === 'sheet2' || held === 'sheet3') return S.desk.f === 'd' ? '[E] put the sheet into the folder' : 'Put the folder on the desk to file this sheet';
    if (held.indexOf('marker') === 0) return focus && focus.id === 'desk:cup' ? '[E] put the marker back' : S.desk.f === 'd' && !S.desk.sym ? '[E] draw on the folder' : '[E] put the marker back';
    return S.desk.f === 'd' && !(focus && focus.id === 'desk:counter') ? '[E] put the ' + NAME[held] + ' in the folder' : '[E] hand it back on the counter';
  }
  function placeShopkeeper() {
    const k = EP.human.build({ coat: 0x5a4632, pants: 0x3a3228, trim: 0x5a4632, buttons: 0x8a7a5a, hat: 'flatcap', apron: true, stubble: true, mustache: true, hair: 0x6a6a64, skin: 0xd09a7a, name: 'Shopkeeper', tagColor: '#ecd18c' });
    k.position.set(W.shopkeeperPos[0], 0, W.shopkeeperPos[2]); k.rotation.y = Math.PI; scene.add(k);
    G.shopkeeper = k;
    const X = EP.worldExtra, k2 = EP.human.build({ coat: 0x3a4a5a, pants: 0x2a2e36, trim: 0x3a4a5a, buttons: 0x9a9a9a, hat: 'flatcap', hatColor: 0x2a2a2a, glasses: true, stubble: false, skin: 0xe0b498, hair: 0x2a1a10, name: 'Storekeeper', tagColor: '#ecd18c' });
    k2.position.set(X.shopkeeper2[0], X.shopkeeper2[1], X.shopkeeper2[2]); scene.add(k2); G.shopkeeper2 = k2;
    const k3 = EP.human.build({ coat: 0x4a4436, pants: 0x2e2a22, trim: 0x6a5a3a, buttons: 0x8a7a5a, hat: 'ushanka', hatColor: 0x3a342a, furColor: 0x4a4036, stubble: true, mustache: false, gloves: true, skin: 0xc89a7a, hair: 0x3a2a1a, name: 'Kennel master', tagColor: '#ecd18c' });
    k3.position.set(X.kennelKeeper[0], 0, X.kennelKeeper[2]); k3.rotation.y = -Math.PI / 2; scene.add(k3); G.kennelKeeper = k3;
  }
  function registerDeskInteractables() {
    const SL = W.SLOTS, empty = () => !myHeld();
    W.interact.push(
      { id: 'desk:id', x: SL.counterId[0], y: 0.9, z: SL.counterId[2], r: 2.4, dot: 0.45, cond: () => S && S.desk.i === 'c' && empty(), label: () => 'Pick up the passport', use: () => { act('pick', 'i'); EP.audio.paper(); } },
      { id: 'desk:paper', x: SL.counterPaper[0], y: 0.9, z: SL.counterPaper[2], r: 2.4, dot: 0.45, cond: () => S && S.desk.p === 'c' && empty(), label: () => 'Pick up the entry paper', use: () => { act('pick', 'p'); EP.audio.paper(); } },
      { id: 'citizen', x: -27.1, y: 1.5, z: 0, r: 3.4, hit: [0.4, 0.55], cond: () => !!(S && S.vs === 'window' && !talkV), label: () => 'Talk to the citizen through the glass', use: () => openTalk() },
      { id: 'desk:folder2', x: SL.folder2[0], y: 0.9, z: SL.folder2[2], r: 2.4, dot: 0.45, cond: () => S && S.desk.f2 === 'd' && empty(), label: () => 'Pick up the spare folder', use: () => { act('pick', 'f2'); P.reach('grab'); EP.audio.paper(); } },
      { id: 'desk:folder', x: SL.folder[0], y: 0.9, z: SL.folder[2], r: 2.4, dot: 0.45, cond: () => S && S.desk.f === 'd' && empty(), label: () => 'Pick up the folder', use: () => { act('pick', 'f'); EP.audio.paper(); } },
      { id: 'desk:nb1', x: SL.nb1[0], y: 0.9, z: SL.nb1[2], r: 2.4, dot: 0.45, cond: () => S && S.desk.k1 === 'd' && empty(), label: () => S.desk.n1 > 0 ? 'PAPERS CHECK clipboard (grey clip) · pick it up · ' + S.desk.n1 + ' sheets' : 'PAPERS CHECK clipboard: used up (brown) · pick it up and throw it in the bin by the desk', use: () => { act('pick', 'k1'); EP.audio.paper(); } },
      { id: 'desk:nb2', x: SL.nb2[0], y: 0.9, z: SL.nb2[2], r: 2.4, dot: 0.45, cond: () => S && S.desk.k2 === 'd' && empty(), label: () => S.desk.n2 > 0 ? 'BODY EXAM clipboard (red clip) · pick it up · ' + S.desk.n2 + ' sheets' : 'BODY EXAM clipboard: used up (brown) · pick it up and throw it in the bin by the desk', use: () => { act('pick', 'k2'); EP.audio.paper(); } },
      { id: 'desk:nb3', x: SL.nb3[0], y: 0.9, z: SL.nb3[2], r: 2.4, dot: 0.45, cond: () => S && S.desk.k3 === 'd' && empty(), label: () => S.desk.n3 > 0 ? 'VITALS clipboard (blue clip) · pick it up · ' + S.desk.n3 + ' sheets' : 'VITALS clipboard: used up (brown) · pick it up and throw it in the bin by the desk', use: () => { act('pick', 'k3'); EP.audio.paper(); } },
      { id: 'vitals', x: -25.5, y: 1.05, z: -2.2, r: 2.4, dot: 0.45, hit: [0.2, 0.16], cond: () => S && S.day >= 3 && empty(), label: () => (S.vs === 'window' ? (S.vscan === S.vi ? 'Scan the citizen again' : 'Scan the citizen (thermometer and radiation reader)') : 'Scanner — nobody at the window'), use: () => { if (S.vs === 'window') { P.reach('push'); act('vscan'); } } },
      { id: 'desk:counter', x: -25.6, y: 0.95, z: 0, r: 2.4, dot: 0.45, cond: () => { const h = myHeld(); return h === 'id' || h === 'paper' || h === 'folder'; }, label: () => myHeld() === 'folder' ? 'Hand the folder to the citizen' : 'Hand it back on the counter', use: () => {} },
      { id: 'glass', x: -25.4, y: 1.55, z: 0, r: 2.4, dot: 0.5, cond: () => { if (!S || myHeld()) return false; const sg = W.segments.find((q) => q.kind === 'window'); return sg && S.fence[sg.i] < fenceMax(S, sg); }, label: () => 'Repair the window glass for 10 coins', use: () => { P.reach('push'); act('glass'); } },
      { id: 'escort', x: 0, y: 1.2, z: 0, r: 2.6, dot: 0.4, dyn: escortSpot, cond: () => escortSpot.on && !myHeld(), label: () => (escortSpot.kill ? 'Lead the condemned citizen to the research lab (holding cell upstairs)' : 'Take the citizen to the quarantine block'), use: () => act('escort', escortSpot.i) },
      { id: 'desk:cup', x: SL.cup[0], y: 0.95, z: SL.cup[2], r: 2.2, dot: 0.5, cond: () => { const h = myHeld(); return !!h && h.indexOf('marker') === 0; }, label: () => 'Put the marker back', use: () => {} }
    );
  }

  // ====================== EVENTS ======================
  // closing a shop: hide it, make sure no pause screen slipped in behind it, release any held keys, take the mouse back
  // close and take the mouse back straight away, inside the same click: a delayed second lock request could be refused and leave the pause screen up under a hidden cursor
  function closeShop() { $('shop').classList.add('hidden'); $('pause').classList.add('hidden'); P.clearKeys && P.clearKeys(); if (!P.locked && canLock()) P.lock(); }
  function relock() { if (canLock()) setTimeout(() => { if (canLock()) P.lock(); }, 50); }
  function canLock() { if (mode === 'menu' || talkV || (EP.d10 && EP.d10.uiOpen()) || (EP.rb && EP.rb.uiOpen()) || (EP.town && EP.town.panelOpen())) return false; return ['brief', 'summary', 'over', 'shop', 'rulebook', 'pause', 'menu'].every((id) => $(id).classList.contains('hidden')); }
  function wire() {
    registerDeskInteractables(); placeShopkeeper();
    EP.director.bind({ hit: (peer, dmg, src) => pushHit(world, peer, src && PLAYER_DMG[src] ? PLAYER_DMG[src] : dmg, src), holding: (w, peer) => holding(w, peer), players: allPlayers, fx: (t, x, z) => pushFx(world, t, x, z), grant: (w, peer, item) => pushGrant(w, peer, item), holding: (w, peer) => holding(w, peer),
      doorOpen: (w, id) => !!(w.doors & (1 << DOOR_IDS.indexOf(id))),
      setDoor: (w, id, open) => { [id, W.doors[id] && W.doors[id].pair].forEach((d) => { if (!d) return; const bit = 1 << DOOR_IDS.indexOf(d); if (bit <= 0) return; if (open) w.doors |= bit; else w.doors &= ~bit; }); } });
    EP.director.bindClient({ act, me: () => myPeer });
    /* the chain-link gates at the ends of the concrete wall: the road gate opens for anyone walking up to it, the
       vehicle gate whenever the motor pool gate is open, a jeep comes near or a jeep mission is out */
    W.chainOpen = (kind, g) => {
      if (!S) return false;
      const near = (r) => allPlayers().some((p) => p.alive !== false && !p.ug && EP.dist2(p.x, p.z, g.cx, g.cz) < r);
      if (kind === 'road') return near(5.5);
      if (S.veh && S.veh.g) return true;
      if (EP.veh && EP.veh.onMission && EP.veh.onMission(S)) return true;
      if (S.veh && (S.veh.j || []).some((j) => j && j.hp > 0 && EP.dist2(j.x, j.z, g.cx, g.cz) < 16)) return true;
      return near(5);
    };
    $('bBriefSkip').addEventListener('click', () => { $('tutOff').checked = true; $('bBriefGo').click(); });
    P.keyHook = (code) => {
      if (sleeping && (code === 'KeyE' || code === 'Escape')) { wakeUp(); return true; }
      if (EP.desk.key(code)) return true;
      if (EP.director.key(code, S)) return true;
      if (code === 'KeyT' && P.locked && S && S.vs === 'window' && nearDesk() && !myHeld()) { openTalk(); return true; }
      if (code === 'KeyH' && P.locked && S && (S.pets || []).some((d) => d.owner === myPeer)) { act('dogcmd'); return true; }
      if (code === 'KeyU' && P.locked && P.uvOwned) { if (!P.flash) P.flash = true; P.uvMode = !P.uvMode; EP.audio.click(P.uvMode ? 500 : 700, 0.08); EP.fx.toast(P.uvMode ? 'UV beam: blood and veins glow' : 'White beam', '', 1200); return true; }
      return false;
    };
    EP.bus.on('door', (id) => act('door', id));
    EP.bus.on('shop', () => openShop('shop'));
    EP.bus.on('locker', () => { openShop('locker'); EP.audio.door(-19.8, 4, true); });
    EP.bus.on('rulebook', showRulebook);
    EP.bus.on('refsheet', () => { if (S) EP.desk.openRef(S.day, S.seed); });
    EP.bus.on('hitMonster', (id, dmg, kb) => act('dmg', id, dmg, kb || null));
    EP.bus.on('repair', (i, amt) => act('repair', i, amt));
    EP.bus.on('shootVisitor', () => { if (S && S.ph === 'day') act('shootVisitor', S.vs === 'window' || S.vs === 'walk' ? S.vi : -1); });
    EP.bus.on('shotFired', (kind) => { shotCount++; EP.net.set({ sh: [shotCount, kind] }); });
    EP.bus.on('takeTool', (t) => { if (!toolFree(t)) return; if (!P.canGive(t)) { EP.fx.toast('Your three slots are full. Put something down on a desk or table first (look at it, X).', 'warn', 2800); return; } P.give(t); P.select(P.inv.bar.indexOf(t)); P.renderHotbar(); P.showSlot(); EP.audio.metal(null, null, 0.3); EP.fx.toast(t === 'baton' ? 'Steel baton: strike the changed to knock them back.' : 'Repair hammer: hit damaged wire or cracked glass to mend it.', 'good', 2500); });
    EP.bus.on('lever', () => { P.reach('pull'); setTimeout(() => act('lever'), 320); });
    EP.bus.on('shutter', () => { P.reach('pull'); setTimeout(() => act('shutter'), 300); });
    EP.bus.on('breaker', (i) => { if (!S) return; P.reach((S.bo & (1 << i)) && S.br[i] < 3 ? 'flip' : 'grab'); act('breaker', i); });
    EP.bus.on('shiftlever', () => { if (!S) return; P.reach('pull'); setTimeout(() => act('shift'), 300); });
    EP.bus.on('buzzer', () => { if (!S) return; P.reach('push'); setTimeout(() => act('buzz'), 220); });
    EP.bus.on('bunkerEnter', enterBunker);
    EP.bus.on('shop2', () => openShop('shop2'));
    EP.bus.on('kennel', () => openShop('kennel'));
    EP.bus.on('takebag', () => { if (myHeld()) { EP.fx.toast('Your hands are full.', 'warn', 1400); return; } bag = 0; P.bagFill = 0; P.held = 'bag'; P.reach('grab'); P.showSlot(); P.renderHotbar(); EP.audio.bagRustle(null, null); EP.fx.toast('A trash bag. A body fills it; a black cube takes half.', '', 2600); });
    EP.bus.on('dump', () => { if (bag == null) return; });
    EP.bus.on('eat', () => {
      if (eatCD > 0) return;
      if (P.hp >= 100) { EP.fx.toast('You are not hungry: health is full.', '', 1400); return; }
      eatCD = 1.2; P.reach('grab'); EP.audio.eat(); P.hp = Math.min(100, P.hp + 10); EP.fx.toast('+10 health', 'good', 1000);
    });
    EP.bus.on('qlever', () => { P.reach('pull'); setTimeout(() => act('qlever'), 300); });
    EP.bus.on('qpump', () => { P.reach('push'); act('qpump'); });
    EP.bus.on('qbreaker', (i) => { if (!S) return; const q = S.qb || { bo: 0, br: [0, 0] }; P.reach((q.bo & (1 << i)) && q.br[i] < 3 ? 'flip' : 'grab'); act('qbreaker', i); });
    EP.bus.on('qradio', () => { P.reach('push'); act('qradio'); });
    EP.bus.on('qgenuse', () => { if (S && S.qb) EP.fx.toast('Block generator: ' + Math.round(S.qb.fuel) + '% fuel' + (S.qb.lv ? ', running.' : ', off. Pull the lever beside it.'), '', 2500); });
    EP.bus.on('upgrades', () => { P.reach('push'); openShop('upgrade'); });
    EP.bus.on('mailPick', (i) => { if (myHeld()) { EP.fx.toast('Your hands are full.', 'warn', 1400); return; } act('mpick', i); EP.audio.paper(); });
    EP.bus.on('mailLocker', (i) => { act('mlock', i); });
    EP.bus.on('mailContra', () => { act('mcontra'); });
    EP.bus.on('contralist', () => { EP.fx.subtitle('Contraband: ' + EP.story.CONTRABAND.join(', ') + '.', 9); });
    EP.bus.on('groundPistol', (k) => { P.reach('grab'); act('gpistol', k || 1); });
    EP.bus.on('rcsw', (i) => { P.reach('pull'); setTimeout(() => act('rcsw', i), 250); });
    EP.bus.on('rclog', () => { EP.audio.paper(); ['Night log, Lesnoy-3. 01:50 Carrier on 4.625 again. Nobody sends on 4.625.', '02:40 A voice on the carrier, reading names. Slowly. Our names.', '03:15 Petrov went out to the mast to check the cable.', '03:20 Petrov is still standing at the mast.', '03:20 Petrov is still standing at the mast.'].forEach((t, k) => setTimeout(() => EP.fx.subtitle(t, 4), k * 4200)); });
    EP.bus.on('grid', (what, i) => { P.reach(what === 'valve' ? 'grab' : 'pull'); setTimeout(() => act('grid', what, i), 250); });
    EP.bus.on('bunkerExit', leaveBunker);
    EP.bus.on('sleep', sleep);
    EP.bus.on('drawer', () => { if (!S || myHeld()) { if (myHeld()) EP.fx.toast('Your hands are full.', 'warn', 1400); return; } if (S.desk.f !== 'n' && S.desk.f2 !== 'n') { EP.fx.toast('Two folders are out already: the case file and the spare. Hand the case file over first.', 'warn', 2400); return; } act('drawer'); });
    EP.bus.on('marker', (k) => { act('pick', 'm' + k); EP.audio.click(900, 0.05); });
    EP.bus.on('cache', () => act('cache'));
    EP.bus.on('radiobox', (i) => {
      if (!S) return;
      if (!lit(S)) { EP.fx.toast('No power. Pull the generator lever first.', 'warn'); return; }
      if (!breakersOn(S)) { EP.fx.toast('The radios are dead. Flip the five breakers upstairs.', 'warn', 2500); return; }
      if (!S.radio[i]) { P.reach('push'); act('radio', i, 'power'); EP.audio.radio(0.6); return; }
      if (S.lock[i]) { EP.fx.toast('Radio ' + (i ? 'B' : 'A') + ' is already locked on the signal.', ''); return; }
      EP.desk.openTune(i, S.freq[i]);
    });
    EP.bus.on('genuse', (i) => { if (S) EP.fx.toast('Generator ' + (i + 1) + ': ' + Math.round(S.fuel[i]) + '% fuel. Bring a jerry can from the rack.', '', 2500); });
    EP.bus.on('fuelrack', () => { if (myHeld()) return; jerry = true; P.held = 'jerry'; P.showSlot(); EP.audio.metal(null, null, 0.2); });
    EP.bus.on('recruit', () => act('hire'));
    EP.bus.on('qrecruit', () => { EP.audio.paper(); act('qhire'); });
    EP.bus.on('dropslot', () => { if (!S || P.dead) return; const h = myHeld(); if (h === 'brkbag' || h === 'polebag') { putDown(); return; } dropSelected(); });
    // the mask lying on its desk (for whoever has not taken one)
    { const dmk = P.itemModel('mask'); const mp = W.maskDeskPos; dmk.position.set(mp[0], mp[1], mp[2]); dmk.rotation.set(-1.25, 0.4, 0); dmk.position.y += 0.06; scene.add(dmk); W.deskMask = dmk; }
    EP.bus.on('dropkind', (k, n) => dropKind(k, n));
    EP.bus.on('clipdrawer', () => {
      if (!S) return; if (myHeld()) { EP.fx.toast('Your hands are full.', 'warn', 1400); return; }
      const nb = ['1', '2', '3'].find((q) => (q === '1' || S.day >= +q) && S.desk['k' + q] === 'x');
      if (!nb) { EP.fx.toast('Every clipboard is still on the desk. Use them up and bin them first.', 'warn', 2400); return; }
      if (S.money < CLIP_COST) { EP.fx.toast('A new clipboard costs ' + CLIP_COST + ' coins.', 'warn', 2000); return; }
      act('buyclip'); P.reach('grab'); EP.fx.toast('New ' + { 1: 'PAPERS CHECK', 2: 'BODY EXAM', 3: 'VITALS' }[nb] + ' clipboard, full pad: ' + CLIP_COST + ' coins. Put it on the desk (E).', 'good', 2600);
    });
    EP.bus.on('clipbin', () => {
      const h = myHeld(); if (!S || !(h === 'nb1' || h === 'nb2' || h === 'nb3')) return;
      if (S.desk['n' + h[2]] > 0) { EP.fx.toast('That clipboard still has sheets on it.', 'warn', 1800); return; }
      act('binclip', +h[2]); P.reach('push'); EP.fx.toast('Clipboard in the bin. A new one is 2 coins from the clipboard drawer.', '', 2200);
    });
    EP.bus.on('maskdesk', () => {
      if (hasMask() || P.inv.bar.indexOf('mask') >= 0 || maskTaken()) { EP.fx.toast('You already took your gas mask. There is one each, and that is all you get.', 'warn', 2600); return; }
      if (!S || S.day !== 1) { EP.fx.toast('The masks were handed out on day 1. There are no more.', 'warn', 2400); return; }
      if (!P.canGive('mask')) { EP.fx.toast('Your three slots are full. Put something down on a desk or table first (look at it, X).', 'warn', 2800); return; }
      P.give('mask'); EP.store.set('mask1.' + S.seed, 1); P.select(P.inv.bar.indexOf('mask')); P.reach('grab'); EP.audio.bagRustle && EP.audio.bagRustle(); EP.fx.toast('Gas mask in slot ' + (P.inv.bar.indexOf('mask') + 1) + '. Click to put it on.', 'good', 2600);
    });
    EP.lab.bindClient({ S: () => S, act: (...args) => act(...args), held: () => myHeld() });
    EP.veh.bindClient({ S: () => S, act: (...args) => act(...args) });
    EP.ps.bindClient({ S: () => S, act: (...args) => act(...args) });
    EP.town.bindClient({ S: () => S, act: (...args) => act(...args), peer: () => myPeer, canLock: () => canLock() });
    EP.cull.bindClient({ S: () => S, act: (...args) => act(...args), peer: () => myPeer });
    if (EP.d10) EP.d10.bindClient({ S: () => S, act: (...args) => act(...args) });
    if (EP.rb) EP.rb.bindClient({ S: () => S, act: (...args) => act(...args) });
    EP.bus.on('hitCull', (id, dmg, baton) => act('cull', 'hit', id, dmg, baton ? 1 : 0));
    EP.bus.on('ration', () => {
      if (!S) return;
      if (lastRationDay === S.day) { EP.fx.toast('You already took today\'s ration.', ''); return; }
      lastRationDay = S.day; const got = [];
      if (P.give('cig', 1)) got.push('cigarettes'); if (P.inv.guns.pistol) { P.inv.ammo.pistol += 8; got.push('8 pistol rounds'); } if (S.day % 2 === 0 && P.give('battery', 1)) got.push('a battery');
      P.renderHotbar(); EP.audio.buy(); EP.fx.toast(got.length ? 'Ration: ' + got.join(', ') : 'Ration: nothing fits in your slots. Put something down and come back tomorrow.', got.length ? 'good' : 'warn', 2600);
    });
    EP.bus.on('cabinet', () => { if (!S) return; if (lastCabinetDay === S.day) { EP.fx.toast('The cabinet is empty until tomorrow.', ''); return; } lastCabinetDay = S.day; P.hp = 100; EP.fx.toast('Bandaged and patched up: health restored.', 'good'); });
    EP.bus.on('radio', () => { if (radioCD > 0) { EP.fx.toast('Only static right now.', ''); return; } radioCD = 45; EP.fx.radio(EP.days.RADIO[Math.floor(Math.random() * EP.days.RADIO.length)]); P.stress = Math.max(0, P.stress - 10); });
    EP.bus.on('log', () => { EP.days.LOG.forEach((l, i) => setTimeout(() => EP.fx.subtitle(l, 4), i * 4200)); });
    EP.bus.on('died', () => { deadTimer = mode === 'coop' ? 20 : 0; jerry = false; EP.desk.closeTune(); EP.fx.toast(mode === 'coop' ? 'You are down. A replacement guard arrives in 20 seconds.' : 'You are down.', 'bad', 4000); });
    EP.bus.on('tab', (on) => { $('tabBoard').classList.toggle('hidden', !on); if (on) renderTab(); });
    EP.bus.on('lockchange', (locked) => { if (locked) { $('pause').classList.add('hidden'); return; } if (!locked && EP.desk.open) { EP.desk.closeFolder(); relock(); return; } if (!locked && mode !== 'menu' && canLock() && !EP.desk.refOpen) showPause(true); });
    EP.bus.on('netstatus', renderNet);
    EP.bus.on('lobby', renderLobby);
    window.addEventListener('keydown', (e) => {
      if (e.code !== 'Escape') return;
      if (talkV) { closeTalk(); return; }
      if (!$('shop').classList.contains('hidden')) { closeShop(); return; }
      if (!$('rulebook').classList.contains('hidden')) { $('rulebook').classList.add('hidden'); relock(); return; }
      if (!$('pause').classList.contains('hidden')) showPause(false);
    });
    $('bBriefGo').addEventListener('click', () => { EP.audio.init(); G.skipTutorial = $('tutOff').checked; setReady(S.day + 'brief', $('briefReady')); $('bBriefGo').disabled = true; if (mode === 'solo') $('brief').classList.add('hidden'); });
    $('bSumGo').addEventListener('click', () => {
      const tok = S.day + (S.ph === 'win' ? 'win' : S.ph);
      if (S.ph === 'dawn' && !(S.day >= EP.days.LAST && !S.endless)) { $('summary').classList.add('hidden'); goSleep(); sleep(); return; }
      setReady(tok, $('sumReady'));
      $('bSumGo').disabled = true; if (mode === 'solo') $('summary').classList.add('hidden');
    });
    $('bRetry').addEventListener('click', () => { setReady(S.day + 'over'); $('bRetry').disabled = true; });
    $('bOverMenu').addEventListener('click', quitToMenu);
    $('shopClose').addEventListener('click', () => { closeShop(); });
    $('bookClose').addEventListener('click', () => { $('rulebook').classList.add('hidden'); relock(); });
    $('bResume').addEventListener('click', () => showPause(false));
    $('bQuit').addEventListener('click', quitToMenu);
    $('sens').value = P.sens; $('sens').addEventListener('input', (e) => { P.sens = +e.target.value; EP.store.set('sens', P.sens); });
    $('vol').value = EP.store.get('vol', 0.7); $('vol').addEventListener('input', (e) => EP.audio.setVolume(+e.target.value));
    $('fov').value = EP.store.get('fov', 75); $('fov').addEventListener('input', (e) => { EP.store.set('fov', +e.target.value); W.camera.fov = +e.target.value; W.camera.updateProjectionMatrix(); });
    $('grainOn').checked = EP.fx.grainOn; $('grainOn').addEventListener('change', (e) => EP.fx.setGrain(e.target.checked)); $('oldOn').checked = EP.fx.oldOn; $('oldOn').addEventListener('change', (e) => EP.fx.setOld(e.target.checked));
    $('nick').value = EP.store.get('nick', 'Guard');
    $('nick').addEventListener('input', () => EP.store.set('nick', $('nick').value.slice(0, 16)));
    $('bSolo').addEventListener('click', () => startSolo(false));
    $('bContinue').addEventListener('click', () => startSolo(true));
    $('bBest').addEventListener('click', () => { const b = EP.store.get('best5', null); if (b) { EP.store.set('save5', b); startSolo(true); } });
    $('bContinueCoop').addEventListener('click', () => { const cs = EP.store.get('coop5', null); startCoop(cs && cs.code ? cs.code : String(1000 + Math.floor(Math.random() * 9000)), true); });
    $('bHost').addEventListener('click', () => startCoop(String(1000 + Math.floor(Math.random() * 9000))));
    /* full screen (the browser only allows it from a click) */
    const goFull = () => { const el = document.documentElement; try { if (document.fullscreenElement) document.exitFullscreen(); else (el.requestFullscreen || el.webkitRequestFullscreen).call(el).catch(() => EP.fx.toast('Full screen was blocked here. Open the game on its own page and try again.', 'warn', 3500)); } catch (e) { EP.fx.toast('Full screen is not available in this view.', 'warn', 3000); } };
    $('bFull').addEventListener('click', goFull); $('bFull2').addEventListener('click', goFull);
    document.addEventListener('fullscreenchange', () => { const t = document.fullscreenElement ? 'Exit full screen' : 'Full screen'; $('bFull').textContent = t; $('bFull2').textContent = t; setTimeout(() => { if (W.resize) W.resize(); }, 60); });
    /* invite link: the page's own link with #join-CODE, so a friend who opens it lands straight in your checkpoint */
    const copyInvite = () => {
      const code = EP.net.code || (mode === 'coop' && EP.net.game ? EP.net.code : '');
      const url = INVITE_URL + (code ? '#join-' + code : '');
      const done = () => EP.fx.toast(code ? 'Invite link copied (checkpoint ' + code + '). Send it to your friend.' : 'Link copied. Host a checkpoint first so the link drops them straight into it.', 'good', 3500);
      try { navigator.clipboard.writeText(url).then(done, () => { prompt0(url); }); } catch (e) { prompt0(url); }
    };
    const prompt0 = (url) => { $('inviteTxt').textContent = 'Copy this link and send it: ' + url; };
    $('bInvite').addEventListener('click', copyInvite); $('bInvite2').addEventListener('click', copyInvite);
    $('bJoin').addEventListener('click', () => { const c = $('joinCode').value.trim().replace(/[^0-9a-zA-Z]/g, ''); if (c) startCoop(c); });
    const save = EP.store.get('save5', null);
    if (save && save.day > 1) $('contDay').textContent = String(save.day); else $('bContinue').classList.add('hidden');
    showBest();
    showCoopContinue();
  }
  function showPause(on) {
    $('pause').classList.toggle('hidden', !on);
    $('pauseNote').textContent = mode === 'coop' ? 'The world keeps moving in co-op. Checkpoint code: ' + EP.net.code : 'Solo play is paused.';
    G.paused = on && mode === 'solo';
    if (!on) relock();
  }
  function nick() { return ($('nick').value || 'Guard').slice(0, 16); }

  // ====================== MENU / MODES ======================
  function renderNet() {
    const n = EP.net;
    $('netState').textContent = n.status === 'online' ? 'Co-op ready. Share your checkpoint code with friends who can open this page.' : n.status === 'offline' ? 'Co-op is unavailable in this view (open the published page while signed in). Solo works.' : 'Co-op: checking connection…';
    $('bHost').disabled = n.status !== 'online'; $('bJoin').disabled = n.status !== 'online'; $('bContinueCoop').disabled = n.status !== 'online';
    /* opened from an invite link (#join-CODE): straight into that checkpoint */
    const hm = /^#join-([0-9a-zA-Z]{1,8})$/.exec(location.hash || '');
    if (hm && n.status === 'online' && !autoJoined && mode === 'menu') { autoJoined = true; $('joinCode').value = hm[1]; $('netState').textContent = 'Invite link: joining checkpoint ' + hm[1] + '…'; setTimeout(() => { if (mode === 'menu') startCoop(hm[1]); }, 400); }
  }
  function renderLobby() {
    const l = $('lobbyList'); l.textContent = '';
    if (!EP.net.lobbyGames.length) { const d = document.createElement('div'); d.className = 'dim'; d.textContent = 'No open checkpoints right now.'; l.appendChild(d); return; }
    EP.net.lobbyGames.forEach((g) => {
      const row = document.createElement('div'); row.className = 'lob';
      const t = document.createElement('span'); t.textContent = g.n + ' · Day ' + g.day + ' · code ' + g.code;
      const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Join'; b.addEventListener('click', () => startCoop(g.code));
      row.appendChild(t); row.appendChild(b); l.appendChild(row);
    });
  }
  function resetLocal() {
    P.inv = P.freshInv(); P.hp = 100; P.stress = 0; P.dead = false; P.y = 0; P.x = W.SPAWN.x; P.z = W.SPAWN.z; P.yaw = Math.PI / 2; P.battery = 100; jerry = false; P.held = null; P.renderHotbar(); P.showSlot();
    lastHit = lastFx = lastGrant = 0; lastRetry = -1; lastPh = ''; lastFenceKey = ''; lastDoors = -1; lastRationDay = lastCabinetDay = 0;
    EP.monsters.clearViews(scene); EP.fx.clearRadio();
    for (const [, v] of guardViews) scene.remove(v.m); guardViews.clear(); for (const [, v] of dogViews) scene.remove(v.m); dogViews.clear();
    for (const [, v] of sguardViews) scene.remove(v.m); sguardViews.clear(); clearBodies(); bag = null; P.bagFill = 0;
  }
  function enterGame() { $('menu').classList.add('hidden'); $('hud').classList.remove('hidden'); EP.audio.init(); setTimeout(() => { if (S && S.ph === 'brief') showDayCard(S.day); }, 300); }
  function startSolo(cont) {
    mode = 'solo'; myPeer = 'solo'; resetLocal();
    world = newWorld((Math.random() * 1e9) >>> 0); world.fence = W.segments.map((s) => fenceMax(world, s));
    if (cont) { const s = EP.store.get('save5', null); if (s) { applyEss(world, s); if (s.inv) P.inv = P.fixInv(Object.assign(P.freshInv(), s.inv)); } }
    startPhase(world, 'brief'); S = world; enterGame(); wakeInBunk();
  }
  // the parts of the world that carry over from one day to the next (used by the solo and co-op autosaves)
  function worldEss(w) { return { n1: w.desk.n1, n2: w.desk.n2, n3: w.desk.n3, seed: w.seed, day: w.day, money: w.money, warn: w.warn, st: w.st, upg: w.upg, fuel: w.fuel, guards: w.guards.filter((g) => !g.base).length + (w.veh && w.veh.crew ? w.veh.crew : 0), gb: w.guards.filter((g) => g.base).length, qg: (w.sg || []).filter((g) => g.slot >= 2).length, endless: !!w.endless, cell: w.cell, grid: w.grid, uv: w.uv, gp: w.pistolTaken, megas: w.megas || 0, qb: w.qb ? { lv: w.qb.lv, fuel: w.qb.fuel } : null, vj: w.veh ? w.veh.j.map((j) => Math.round(j.hp)) : null, pets: (w.pets || []).map((d) => [d.col, Math.round(d.hp)]), cash: w.cash || 0, savedAt: Date.now() }; }
  function applyEss(w, s) {
    Object.assign(w, { seed: s.seed, day: s.day, money: s.money, warn: s.warn, st: s.st, fuel: s.fuel || [100, 100, 100], endless: s.endless });
    w.upg = (s.upg || []).concat([0, 0, 0, 0, 0, 0]).slice(0, 6); w.fence = W.segments.map((sg) => fenceMax(w, sg));
    w.guards = []; baseGuards(w, s.gb != null ? s.gb : Math.min(2, s.guards || 0)); for (let i = 0; i < (s.gb != null ? (s.guards || 0) : Math.max(0, (s.guards || 0) - 2)); i++) hireGuard(w, true);
    w.sg = []; w.sgid = 1; for (let i = 0; i < (s.qg || 0); i++) hireZoneGuard(w, true);
    w.desk.n1 = s.n1 != null ? s.n1 : NB_SHEETS; w.desk.n2 = s.n2 != null ? s.n2 : NB_SHEETS; w.desk.n3 = s.n3 != null ? s.n3 : NB_SHEETS;
    if (s.cell) w.cell = s.cell.filter((c) => c.seat >= 0 && c.seat < 25); if (s.grid) w.grid = s.grid;
    if (s.qb && w.qb) { w.qb.lv = s.qb.lv; w.qb.fuel = s.qb.fuel; }
    w.uv = s.uv || 0; w.pistolTaken = s.gp || 0; w.megas = s.megas || 0;
    if (s.vj && EP.veh) { EP.veh.ensure(w); s.vj.forEach((h, i) => { if (w.veh.j[i]) w.veh.j[i].hp = h; }); }
    // the dogs come back too, waiting by the kennel, and the coins left in the cash machine
    if (Array.isArray(s.pets)) { const kx = EP.worldExtra.KENNEL; w.pets = s.pets.map((q, k) => ({ id: w.pid++, owner: myPeer, x: kx[0] - 2.2 + (k % 2) * 0.8, z: kx[1] - 0.4, hp: q[1] || DOG_HP, cd: 0, ry: 0, moving: 0, col: q[0] })); }
    w.cash = s.cash || 0;
  }
  /* the furthest game ever reached is kept apart from the latest one: a new game never overwrites it until it gets further */
  function saveBest(ess) { const b = EP.store.get('best5', null); if (!b || ess.day >= b.day) EP.store.set('best5', ess); }
  function saveSolo() { if (mode !== 'solo' || !world) return; const e = Object.assign(worldEss(world), { inv: P.inv }); EP.store.set('save5', e); saveBest(e); }
  // co-op autosave: the host keeps the world, every guard keeps their own pockets
  let coopSavedKey = '', coopResume = null, invRestored = false;
  function coopAutosave() {
    if (mode !== 'coop' || !S || S.ph !== 'brief') return;
    const key = S.seed + ':' + S.day; if (key === coopSavedKey) return; coopSavedKey = key;
    EP.store.set('coopInv', { seed: S.seed, day: S.day, inv: P.inv });
    if (EP.net.isHost() && world) { const e = Object.assign(worldEss(world), { code: EP.net.code || '' }); EP.store.set('coop5', e); saveBest(Object.assign({}, e, { inv: P.inv })); }
    if (performance.now() - joinTime > 4000) EP.fx.toast('Autosaved: start of day ' + S.day + '.', '', 2200);
  }
  async function startCoop(code, resume) {
    coopResume = resume ? EP.store.get('coop5', null) : null; coopSavedKey = ''; invRestored = false;
    try { $('netState').textContent = 'Opening the radio channel ' + code + '…'; await EP.net.join(code); }
    catch (e) { $('netState').textContent = 'Could not join: ' + (e && e.code ? e.code : 'offline'); return; }
    mode = 'coop'; resetLocal(); joinTime = performance.now();
    try { if (location.hash !== '#join-' + code) location.hash = 'join-' + code; } catch (e) { /* the frame may not allow it */ }
    myPeer = EP.net.me || 'pending'; world = null; S = null; wasHost = false; adoptIgnore = false;
    EP.net.set({ v: EP.net.VER, n: nick(), p: [P.x, 0, P.z, P.yaw, 0], hp: 100, a: [], rdy: '' });
    enterGame();
    EP.fx.toast('Checkpoint code ' + code + ' — share it with your fellow guards', 'warn', 6000);
  }
  function quitToMenu() {
    if (mode === 'solo') saveSolo();
    if (mode === 'coop') { EP.net.leave(); EP.net.advertise(null); }
    if (deskFx.draw) endDrawAnim(deskFx.draw); if (deskFx.file) { scene.remove(deskFx.file.m); deskFx.file = null; }
    mode = 'menu'; S = null; world = null; jerry = false; P.held = null; sleeping = false; P.busy = false; $('fade').classList.remove('on');
    hideModals(); showPause(false); EP.desk.closeRef(); EP.desk.closeTune(); EP.desk.showHands(null, null, {}); EP.tutorial.stop();
    $('hud').classList.add('hidden'); $('menu').classList.remove('hidden');
    if (visModel) { scene.remove(visModel); visModel = null; }
    if (leaverModel) { scene.remove(leaverModel); leaverModel = null; }
    queueModels.forEach((m) => scene.remove(m)); queueModels = []; G._qKey = '';
    EP.director.clear(scene); EP.story.hush();
    for (const [, v] of sguardViews) scene.remove(v.m); sguardViews.clear(); clearBodies(); bag = null; P.bagFill = 0;
    for (const [, v] of guardViews) scene.remove(v.m); guardViews.clear(); for (const [, v] of dogViews) scene.remove(v.m); dogViews.clear();
    EP.monsters.clearViews(scene); P.unlock();
    const save = EP.store.get('save5', null);
    if (save && save.day > 1) { $('contDay').textContent = String(save.day); $('bContinue').classList.remove('hidden'); }
    showCoopContinue(); showBest();
  }
  function showBest() { const b = EP.store.get('best5', null), s = EP.store.get('save5', null), show = !!(b && b.day > 1 && (!s || b.seed !== s.seed || b.day > s.day)); $('bBest').classList.toggle('hidden', !show); if (show) $('bestDay').textContent = String(b.day); }
  function showCoopContinue() { const cs = EP.store.get('coop5', null); if (cs && cs.day > 1) { $('contCoopDay').textContent = String(cs.day); $('bContinueCoop').classList.remove('hidden'); } else $('bContinueCoop').classList.add('hidden'); }


  // ====================== CO-OP SYNC ======================
  function coopTick() {
    if (mode !== 'coop') return;
    if (EP.net.me) myPeer = EP.net.me;
    // pockets come back with the day they were saved on
    if (S && !invRestored) { invRestored = true; const ci = EP.store.get('coopInv', null); if (ci && ci.inv && ci.seed === S.seed && ci.day === S.day) P.inv = P.fixInv(Object.assign(P.freshInv(), ci.inv)); P.renderHotbar(); P.showSlot(); }
    coopAutosave();
    const host = EP.net.isHost();
    const others = EP.net.players().filter((p) => !p.sameTab);
    const hostWorlds = others.filter((p) => p.presence.h && typeof p.presence.h === 'object');
    if (host) {
      if (!world) {
        const best = hostWorlds.sort((a, b) => (+b.presence.h.e || 0) - (+a.presence.h.e || 0))[0];
        if (best && (!S || (+best.presence.h.e || 0) >= (S.e || 0))) adopt(unpack(best.presence.h));
        else if (S && S.ph) adopt(Object.assign({}, S));
        else if (performance.now() - joinTime > 1800) {
          world = newWorld((Math.random() * 1e9) >>> 0); world.fence = W.segments.map((s) => fenceMax(world, s));
          if (coopResume) { applyEss(world, coopResume); coopResume = null; EP.fx.toast('Resuming the checkpoint on day ' + world.day + '.', 'good', 3500); }
          startPhase(world, 'brief');
        }
      }
      wasHost = !!world; S = world;
      if (world) EP.net.set({ h: pack(world) });
    } else {
      if (wasHost) { EP.net.set({ h: null }); wasHost = false; }
      world = null;
      const hp = others.find((p) => p.peer === EP.net.hostPeer());
      if (hp && hp.presence.h) S = unpack(hp.presence.h);
    }
    EP.net.set({ vh: EP.veh ? EP.veh.presence() : 0, p: [+P.x.toFixed(2), +P.y.toFixed(2), +P.z.toFixed(2), +P.yaw.toFixed(2), +P.pitch.toFixed(2)], eq: presenceEq(), hp: Math.round(P.hp), dead: P.dead ? 1 : 0, fl: P.flash ? 1 : 0, n: nick(), v: EP.net.VER, vis: document.visibilityState === 'hidden' ? 0 : 1 });
    const nowT = performance.now();
    if (host && world && nowT - (G._adT || 0) > 3000) { G._adT = nowT; EP.net.advertise({ code: EP.net.code, n: nick(), players: others.length + 1, day: world.day }); }
    else if (!host && G._adT) { G._adT = 0; EP.net.advertise(null); }
  }


  // ====================== HUD (10 times a second, only what changed) ======================
  const hudCache = {};
  function setText(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; $(id).textContent = v; } }
  function setColor(id, c) { const k = id + ':c'; if (hudCache[k] !== c) { hudCache[k] = c; $(id).style.color = c; } }
  let hudT = 0;
  function hud(dt) {
    $('clickToPlay').classList.toggle('hidden', P.locked || !canLock() || !$('pause').classList.contains('hidden'));
    hudT -= dt; if (hudT > 0) return; hudT = 0.1;
    if (!S) { setText('hDay', mode === 'coop' ? 'Connecting…' : ''); return; }
    setText('hDay', 'Day ' + S.day + (S.day > EP.days.LAST ? ' (endless)' : ''));
    { const ck = S.duty ? 3 - EP.director.checksLeft(S) : 0, pr = S.ph === 'day' ? EP.clamp((S.vi + ck / 3) / ((S.vcount || 1) + 1), 0, 1) : S.ph === 'dawn' ? 1 : 0;
      setText('hClock', S.ph === 'day' ? 'Shift ' + Math.round(pr * 100) + '% · citizens ' + S.vi + '/' + S.vcount + ' · checks ' + ck + '/3' : S.ph === 'dawn' ? 'Night' : S.ph === 'brief' ? 'Morning' : '');
      const pf = $('hProgFill'); if (pf) pf.style.width = Math.round(pr * 100) + '%'; }
    setText('hPhase', { brief: 'Morning briefing', day: 'Day shift', evening: 'Evening', night: 'Night', dawn: 'Night · asleep', over: 'Post lost', win: 'Campaign complete' }[S.ph] || '');
    setText('hMoney', S.money + ''); setText('hMoneyLbl', mode === 'coop' ? 'Shared account' : 'Coins');
    { const ig = integrity(S); setText('hIgPct', ig.pct + '%'); setText('hIgTrash', ig.trash + ''); setText('hIgWall', ig.walls + '');
      { const b = Math.max(0, Math.round(P.battery)); setText('hBattPct', b + '%'); const bf = $('hBattFill'); if (bf && bf.dataset.v !== String(b)) { bf.dataset.v = String(b); bf.style.width = b + '%'; $('hBatt').classList.toggle('low', b < 15); } }
      const fl = $('hIgFill'); if (fl) { fl.style.width = ig.pct + '%'; fl.style.background = ig.pct > 30 ? '#a3a69e' : '#c0574c'; }
      setText('hIgWarn', ig.pct <= 0 ? 'COLLAPSE IN ' + (S.igLeft || IG_GRACE) + ' s: bag trash or fix a wall!' : ''); }
    /* the radio feed sits just under the top-left block, however tall the objective text makes it */
    if (!document.body.classList.contains('seated') && (hud.rt = (hud.rt || 0) + 1) % 15 === 0) { const tl = $('hudTL'), rb = $('radioBox'); if (tl && rb) rb.style.top = Math.round(tl.getBoundingClientRect().bottom + 10) + 'px'; } else if (document.body.classList.contains('seated')) { const rb = $('radioBox'); if (rb && rb.style.top) rb.style.top = ''; }
    const fence = W.segments.reduce((a, s, i) => a + EP.clamp((S.fence[i] != null ? S.fence[i] : s.hp) / fenceMax(S, s), 0, 1), 0) / W.segments.length;
    setText('hFence', Math.round(fence * 100) + '%'); setColor('hFence', fence < 0.5 ? '#ff6a5c' : '');
    const lt = lit(S);
    setText('hGen', (lt ? 'ON ' : 'OFF ') + S.fuel.map((f) => Math.round(f)).join(' · ')); setColor('hGen', !lt || S.fuel.every((f) => f < 20) ? '#ff6a5c' : '');
    const nb = S.br.filter((n) => n >= 3).length;
    setText('hBreak', nb + '/5'); setColor('hBreak', nb === 5 ? '#9be08f' : '#ff6a5c');
    setText('hRadio', (S.lock[0] + S.lock[1]) + '/2' + (online(S) ? ' online' : '')); setColor('hRadio', online(S) ? '#9be08f' : '#ff6a5c');
    { const nb2 = S.guards.filter((g) => g.base).length; setText('hGuards', (S.guards.length - nb2) + '/' + maxGuards(S) + (nb2 ? ' +' + nb2 + ' post' : '') + ' · dogs ' + S.pets.length); }
    EP.director.renderTasks(S, P, { lit: lit(S), bodies: (S.bodies || []).filter((b) => b.k === 0).length, cubes: (S.bodies || []).filter((b) => b.k === 1).length });
    setText('hWarn', S.warn + '/3');
    renderDogHud();
    let obj = '';
    if (S.ph === 'day') {
      if (P.y < -3) obj = 'You are in the bunker. Climb the ladder to the yard.';
      else if (EP.rb && EP.rb.blackout(S)) obj = EP.rb.inside(P.x, P.z) ? 'The radio base: every mini breaker, then the large breakers. Use your flashlight.' : S.rb.s === 1 ? 'Blackout. Wait for the lieutenant.' : 'Blackout. Go to the radio base: out of the side door, up the forest trail, straight on at the fork. Wear your gas mask outside the wire.';
      else if (!lt) obj = 'The base has no power. Pull the generator lever in the radio tower (south).';
      else if (nb < 5) obj = 'Flip all five breakers upstairs in the radio tower (outside stairs, west side).';
      else if (!(S.lock[0] && S.lock[1])) obj = 'Turn on and tune both radio boxes in the radio tower.';
      else if (!S.shift) obj = 'Throw the shift lever on the box by the booth door.';
      else if (S.desk.f === 'n') obj = 'Take a fresh folder from the filing cabinet in the booth.';
      else if (S.vs === 'none' && S.vi < S.vcount) obj = 'Press the buzzer on the desk to call the next citizen. Checked ' + S.vi + ' / ' + S.vcount + '.';
      else obj = (S.vs === 'window' ? 'A citizen is at the window. ' : S.vs === 'walk' ? 'A citizen is walking up. ' : '') + 'Checked ' + S.vi + ' / ' + S.vcount + '.' + (EP.days.raidDay(S.day) && !S.flags.raid ? ' A pack attacks after ' + Math.floor(S.vcount / 2) + '.' : '');
      if (S.vi >= S.vcount && S.vs === 'none' && EP.director.checksLeft(S) > 0) obj = 'All citizens done. Finish the daily checks: the shift ends in ' + (S.endLeft || CHECK_GRACE) + ' s. ' + EP.director.dutyText(S);
    } else if (S.ph === 'dawn') obj = sleeping ? 'Asleep in the bunker.' : P.y < -3 ? 'Night. Sleep in one of the bunks (bunk room, east side).' : 'Night. Go down the bunker hatch and sleep in a bunk.';
    const atk = S.monsters.filter((m) => m.st !== 2 && !m.home).length; if (atk && S.ph === 'day') obj += ' ' + atk + (atk === 1 ? ' mutant is' : ' mutants are') + ' attacking!';
    if (S.shutter) obj = 'SHUTTER DOWN. ' + obj;
    if (P.dead && mode === 'coop') obj = 'You are down. Replacement in ' + Math.ceil(deadTimer) + ' s.';
    setText('hObj', obj);
    if (mode === 'coop') {
      const txt = [nick() + ' (you) ' + Math.round(P.hp)].concat([...remote.values()].map((a) => a.name + ' ' + (a.dead ? 'down' : a.hp))).concat(['Code ' + EP.net.code + (isHost() ? ' · host' : '')]).join('\n');
      setText('hPlayers', txt);
    } else setText('hPlayers', '');
  }
  // ====================== FEAR ======================
  let ghost = null, ghostT = 0;
  function fear(dt) {
    if (!S || P.dead) return;
    const nightish = S.ph === 'night' ? 1 : S.ph === 'evening' ? 0.3 : 0;
    let near = 0; const n = EP.monsters.nearestTo(P.x, P.z); if (n && n.d < 12) near = (12 - n.d) / 12;
    const dark = !W.env.power && S.ph === 'night' ? 1 : 0;
    const inside = W.INDOOR.includes(W.roomOf(P.x, P.z));
    P.stress = EP.clamp(P.stress + dt * (nightish * 0.35 + near * 2.5 + dark * 0.6 - (inside && S.ph !== 'night' ? 0.4 : 0) - (S.ph === 'day' || S.ph === 'brief' ? 0.25 : 0)), 0, 100);
    if (P.stress > 62 && nightish) {
      hallucT -= dt;
      if (hallucT <= 0 && !ghost) {
        hallucT = 10 + Math.random() * 14;
        const a = P.yaw + (Math.random() < 0.5 ? 1 : -1) * (0.5 + Math.random() * 0.4), d = 9 + Math.random() * 8;
        ghost = new THREE.Group();
        const m = new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.85 });
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.25, 2.2, 8), m); b.position.y = 1.1; ghost.add(b);
        const h = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), m); h.position.y = 2.35; ghost.add(h);
        ghost.position.set(P.x - Math.sin(a) * d, 0, P.z - Math.cos(a) * d); ghost.lookAt(P.x, 0, P.z);
        scene.add(ghost); ghostT = 2.4; EP.audio.whisper(ghost.position.x, ghost.position.z);
      }
    }
    if (ghost) {
      ghostT -= dt;
      const dir = P.camDir(), dx = ghost.position.x - P.x, dz = ghost.position.z - P.z, d = Math.hypot(dx, dz);
      const looking = (dx * dir.x + dz * dir.z) / d > 0.93;
      if (ghostT <= 0 || looking) { scene.remove(ghost); ghost = null; if (looking) EP.audio.sting(); }
    }
    if (P.stress > 75) { whisperT -= dt; if (whisperT <= 0) { whisperT = 8 + Math.random() * 10; EP.audio.whisper(P.x + (Math.random() - 0.5) * 6, P.z + (Math.random() - 0.5) * 6); } }
    if (S.ph === 'day' && Math.random() < dt / 80) EP.fx.radio(EP.days.RADIO[Math.floor(Math.random() * EP.days.RADIO.length)]);
  }


  // ====================== PUBLIC HELPERS ======================
  function visitorAtWindow() { if (!S || S.ph !== 'day' || S.vs !== 'window') return null; return vis(S.vi); }
  function visitorRayHit(o, d) {
    if (!visModel || !S || S.ph !== 'day') return null;
    const cx = visModel.position.x, cz = visModel.position.z, hl = d.x * d.x + d.z * d.z; if (hl < 1e-6) return null;
    const t = ((cx - o.x) * d.x + (cz - o.z) * d.z) / hl; if (t < 0) return null;
    const px = o.x + d.x * t, pz = o.z + d.z * t, py = o.y + d.y * t;
    if ((px - cx) ** 2 + (pz - cz) ** 2 > 0.1 || py < 0 || py > 1.95) return null;
    return t;
  }
  function radioLabel(i) {
    const n = i ? 'B' : 'A'; if (!S) return 'Radio ' + n;
    if (!lit(S)) return 'Radio ' + n + ' (no power — pull the generator lever)';
    if (!breakersOn(S)) return 'Radio ' + n + ' (dead — flip the breakers upstairs)';
    if (!S.radio[i]) return 'Turn on radio ' + n; if (!S.lock[i]) return 'Tune radio ' + n; return 'Radio ' + n + ': signal locked';
  }
  function breakerLabel(i) {
    if (!S) return 'Breaker ' + (i + 1);
    const open = S.bo & (1 << i), n = S.br[i];
    if (!open) return 'Open breaker box ' + (i + 1) + (n >= 3 ? ' (on)' : '');
    if (n < 3) return 'Flip switch ' + (n + 1) + ' of 3 in breaker ' + (i + 1);
    return 'Breaker ' + (i + 1) + ' is on — close the box';
  }

  // ====================== MAIN LOOP ======================
  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.min(0.05, (now - last) / 1000) * (G.timeScale || 1); last = now;
    if (G.paused) dt = 0;
    try {
      if (mode === 'coop') { coopTick(); processRemoteActions(); }
      if (world && isHost()) hostTick(world, dt);
      if (mode !== 'menu') {
        P.update(dt);
        applyState(dt);
        EP.desk.update(dt);
        EP.tutorial.update(dt, S, P);
        updateRemote(dt);
        fear(dt);
        airTick(dt);
        if (EP.map) EP.map.update(dt);
        if (P.dead && mode === 'coop') { deadTimer -= dt; if (deadTimer <= 0 && S && S.ph !== 'over') { P.respawn(W.SPAWN.x, W.SPAWN.z); P.y = 0; EP.fx.toast('Replacement guard on duty.', 'good'); } }
        if (radioCD > 0) radioCD -= dt;
        if (eatCD > 0) eatCD -= dt; if (bagPending > 0) bagPending -= dt; if (itemPending > 0) itemPending -= dt;
        hud(dt);
        if (!$('shop').classList.contains('hidden') && Math.random() < 0.1) renderShop();
        if (S && (S.ph === 'brief' || S.ph === 'dawn' || S.ph === 'win') && readyToken && mode === 'coop') { const el = S.ph === 'brief' ? $('briefReady') : $('sumReady'), ps = allPlayers(); el.textContent = 'Waiting for the other guards (' + ps.filter((p) => p.rdy === readyToken).length + '/' + ps.length + ')'; }
      } else {
        const t = now / 1000 * 0.05;
        W.camera.position.set(Math.cos(t) * 50, 12, Math.sin(t) * 50); W.camera.lookAt(-4, 2, 0);
        W.env.night = 0.9; W.env.rain = 0.8; W.env.storm = true; W.env.power = true; W.env.fog = 0.03;
      }
      if (G.camHook) G.camHook(W.camera); // tests: look from somewhere else
      W.update(dt, W.camera.position); couponTick(dt);
      EP.audio.tick(dt, { x: P.x, z: P.z, yaw: P.yaw });
      EP.fx.update(dt);
      if (mode === 'coop') EP.net.flush(now);
      W.render();
    } catch (e) { console.error(e); }
  }
  document.addEventListener('visibilitychange', () => {
    if (mode !== 'coop') return;
    const hidden = document.visibilityState === 'hidden';
    EP.net.set({ vis: hidden ? 0 : 1 }); EP.net.flush(Infinity);
    if (!hidden) { world = null; wasHost = false; EP.net.set({ h: null }); }
  });
  function boot() {
    const msg = $('bootMsg');
    if (!window.THREE) { msg.textContent = 'Could not load the 3D engine. Check your connection and reload.'; return; }
    try {
      EP.fx.init();
      W = EP.world; W.build($('view')); scene = W.scene;
      P = EP.player; P.init();
      EP.desk.init(); EP.tutorial.init();
      wire(); renderNet(); EP.net.init();
      $('boot').classList.add('hidden');
      requestAnimationFrame(loop);
    } catch (e) { console.error(e); msg.textContent = 'Something broke while building the checkpoint: ' + e.message; }
  }

  Object.assign(G, {
    canLock, visitorAtWindow, visitorRayHit, showRulebook, handleE, heldHint, radioLabel, breakerLabel,
    holdingParcel: () => myHeld() === 'parcel',
    parcelOnGround: (i) => !!S && !myHeld() && S.mail.some((p) => p.id === i && p.st === 'g'),
    parcelLabel: (i) => { const info = S && EP.story.mailFor(S.seed, S.day).find((q) => q.id === i); return 'Pick up the parcel' + (info ? ' for ' + info.to : ''); },
    rcLabel: (i) => (S && S.rc && S.rc.sw[i] ? 'Power switch ' + (i + 1) + ' is on' : 'Throw power switch ' + (i + 1)),
    gridLabel: (what, i) => {
      if (!S || !S.grid.q) return 'The substation is dead. Nothing to do here yet.';
      if (what === 'gate') return S.grid.gate ? 'Gate lever (open)' : 'Pull the substation gate lever';
      if (what === 'valve') return S.grid.v[i] ? 'Turbine ' + (i + 1) + ' valve (open)' : 'Open turbine ' + (i + 1) + ' valve';
      return S.grid.done ? 'Master switch (on)' : S.grid.v.every(Boolean) ? 'Throw the master switch: power to Post 9' : 'Master switch (open the three valves first)';
    },
    shiftLabel: () => (!S ? 'Shift switch' : !lit(S) ? 'Shift switch (dead: no power)' : S.shift ? 'Pull the shift lever down — pause the shift' : 'Throw the shift lever — start your shift'),
    buzzerLabel: () => (!S ? 'Buzzer' : !lit(S) ? 'Buzzer (no power)' : 'Press the buzzer — let the next citizen in'),
    bunkerLabel: () => 'Go down into the bunker',
    bunkLabel: () => (S && S.ph === 'dawn' ? 'Sleep in this bunk' : 'Bunk (you sleep when the shift is over)'),
    leverLabel: () => (S && S.lever ? 'Pull the lever down — generators off' : 'Pull the lever — start the generators'),
    genLabel: (i) => 'Generator ' + (i + 1) + ': ' + (S ? Math.round(S.fuel[i]) : 0) + '% fuel',
    bagFill: () => bag,
    dumpLabel: () => (bag > 0 ? 'Throw the bag in the dumpster (+' + Math.round(bag * 4) + ' coins)' : 'Throw the empty bag away'),
    foodLabel: () => (P.hp >= 100 ? 'Food (you are not hungry)' : 'Eat (+10% health)'),
    qLeverLabel: () => { const q = S && S.qb; if (!q) return 'Block generator lever'; return q.lv ? 'Pull the lever down — block generator off' : q.fuel <= 0 ? 'Block generator: no fuel — use the pump' : 'Pull the lever — start the block generator'; },
    qPumpLabel: () => { const q = S && S.qb; return 'Pump fuel into the block generator (' + (q ? Math.round(q.fuel) : 0) + '%)'; },
    qGenLabel: () => { const q = S && S.qb; return 'Block generator: ' + (q ? Math.round(q.fuel) : 0) + '% fuel' + (q && q.lv ? ' · running' : ' · off'); },
    qBreakerLabel: (i) => { const q = S && S.qb; if (!q) return 'Block breaker'; const open = q.bo & (1 << i), n = q.br[i]; if (!open) return 'Open block breaker ' + (i + 1) + (n >= 3 ? ' (on)' : ''); if (n < 3) return 'Flip switch ' + (n + 1) + ' of 3 in block breaker ' + (i + 1); return 'Block breaker ' + (i + 1) + ' is on — close the box'; },
    qRadioLabel: () => { const q = S && S.qb; if (!q) return 'Block radio'; return q.ra ? 'Turn off the block radio' : 'Turn on the block radio'; },
    rackLabel: () => (myHeld() === 'jerry' ? 'Put the jerry can back' : 'Take a jerry can (+' + FUEL_PER_CAN + '% fuel)'),
    recruitLabel: () => 'Hire a guard for ' + GUARD_COST + ' coins (' + (S ? S.guards.length : 0) + '/' + (S ? maxGuards(S) : 4) + ' on duty)',
    drawing: () => !!(deskFx.draw && deskFx.draw.peer === myPeer && deskFx.draw.t < 2.4),
    hasMask: () => hasMask(), clipLabel: () => { if (!S) return 'Clipboard drawer'; const nb = ['1', '2', '3'].find((q) => (q === '1' || S.day >= +q) && S.desk['k' + q] === 'x'); return nb ? 'Take a new ' + { 1: 'PAPERS CHECK', 2: 'BODY EXAM', 3: 'VITALS' }[nb] + ' clipboard (' + CLIP_COST + ' coins)' : 'Clipboard drawer (new clipboards, ' + CLIP_COST + ' coins each)'; }, heldEmptyClip: () => { const h = myHeld(); return !!(S && (h === 'nb1' || h === 'nb2' || h === 'nb3') && !(S.desk['n' + h[2]] > 0)); }, maskAvail: () => maskAvail(),
    toolFree: (k) => toolFree(k),
    cashLabel: () => (S && S.cash > 0 ? 'Take the money from the tray (' + S.cash + ' coins)' : 'Cash machine (pay for each right decision drops in here)'),
    takeCash: () => { if (S && S.cash > 0) { P.reach('grab'); startCouponGrab(); act('cash'); } },
    isCoop: () => mode === 'coop',
    qRecruitLabel: () => 'Hire a block guard for ' + GUARD_COST + ' coins (' + (S && S.sg ? S.sg.filter((g) => g.slot >= 2).length : 0) + '/' + MAX_QGUARDS + ' on duty)',
    shutterLabel: () => (S && S.shutter ? 'Raise the steel shutter' : 'Drop the steel shutter over the glass'),
    cabinetLabel: () => (!S ? 'Filing cabinet' : S.desk.f === 'n' ? 'Pull out a fresh folder' : 'Filing cabinet (folder already in use)'),
    cacheLabel: () => (S && S.cacheDay === S.day ? 'Supply cache (empty until tomorrow)' : 'Open the supply cache'),
    markerAvailable: (k) => !!S && S.desk['m' + k] === 'd' && !myHeld(),
    ripSheet: (i, marks) => act('rip', i + 1, marks),
    deskHelp: () => !!(S && S.day === 1),
    radioLock: (i, f) => act('radio', i, 'lock', +f.toFixed(2)),
    day: () => (S ? S.day : 1), phase: () => (S ? S.ph : 'menu'),
    setCamHook: (f) => { G.camHook = f; },
    mapInfo: () => ({ S, mode }),
    _test: { tops: () => getTops(), tableSpot: () => tableSpot(), syncItems: () => syncItems(), step: (n, dt) => { for (let i = 0; i < n; i++) hostTick(world, dt || 0.05); }, handleE: (f) => handleE(f), enterBunker, leaveBunker, sleep, startSolo, startPhase: (p) => world && startPhase(world, p), act, packLen: () => (world ? JSON.stringify(pack(world)).length : 0) }
  });
  Object.defineProperty(G, 'state', { get: () => S });
  Object.defineProperty(G, 'world', { get: () => world });
  EP.game = G;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window.EP);
