/* Lieutenant Sokolov walks new guards through the post on day 1: each step points somewhere,
   he walks there, and the step completes when the guards have actually done it. */
(function (EP) {
  'use strict';
  const $ = EP.$;
  const T = { active: false, step: 0, model: null, beacon: null, t: 0, flags: {} };
  const top = (P) => P.y > -3;
  const STEPS = [
    { at: [6.7, -1.6], target: [6.7, 2.6, -3.5], say: 'Comrade! Up here. Lieutenant Sokolov. Climb out of the bunker and follow me, I will show you how Post 9 runs.', done: (S, P) => T.t > 6 && top(P) },
    { at: [-21.5, 3.2], target: [-22.5, 1.0, 4.35], say: 'Your tools first. Take the hammer and the steel baton from the side desk. The hammer mends wire and glass, the baton keeps the changed off you.', done: (S, P) => P.inv.guns.hammer && P.inv.guns.baton },
    { at: [-1.5, 14.2], target: [0.4, 1.6, 15.4], say: 'The radio tower. Nothing at this post works without the generators: no lights, no shift switch, no buzzer, no radios. Pull the generator lever.', done: (S) => S.lever },
    { at: [-7.0, 13.6], target: [-2, 4.8, 19.6], say: 'Upstairs, by the outside stairs. Open each of the five breaker boxes and flip every switch inside.', done: (S) => S.br.every((n) => n >= 3) },
    { at: [-2.8, 17.6], target: [-2.9, 1.6, 19.4], say: 'Now the two radios. Turn each one on and tune it until the static clears. Hold the signal until it locks.', done: (S) => S.lock[0] && S.lock[1] },
    { at: [-25.7, 28.5], via: [[-9, 9], [-22, 8.8], [-23.6, 16], [-27, 16], [-27, 24.6], [-26.6, 26.4]], target: [-26.5, 1.7, 29.9], say: 'The quarantine block, north of the yard: out through the yard gate and up the fenced hallway, the zone gate at the end. The block has its own generator. Pull its lever; if the gauge is low, work the fuel pump beside it.', done: (S) => !!(S.qb && S.qb.lv) },
    { at: [-11.7, 36.6], via: [[-26.4, 26.2], [-12.2, 26.2], [-12.0, 33.0]], target: [-11.75, 2.0, 41.6], say: 'Its power room is on the east side. Open both breaker boxes and flip every switch, then turn on the radio. With block power the cells lock and the gates open by themselves. Inside the block: the station with free food and the kennel, five cells, the upgrade room at the back. The store is upstairs.', done: (S) => EP.director.blockOn(S) },
    { at: [-19.4, 1.4], via: [[-12.0, 33.0], [-12.2, 26.2], [-27, 25.2], [-27, 16], [-23.6, 16], [-21.5, 8.5], [-17.2, 3.15]], target: [-18.3, 1.9, 1.55], say: 'Back in the booth. The box by the door is the shift switch. Throw the lever: when the lamp turns from red to green, your shift has begun.', done: (S) => !!S.shift },
    { at: [-23.0, -2.8], target: [-25.4, 1.4, -4.4], say: 'Take a fresh folder from the filing cabinet. A folder is used once.', done: (S) => S.desk.f !== 'n' },
    { at: [-23.6, 1.6], target: [-24.78, 1.2, 2.32], say: 'The red button on the desk is the buzzer. Press it and the barrier lets the next citizen walk up to your window.', done: (S) => S.vs !== 'none' || S.vi > 0 },
    { at: [-23.5, -0.8], target: [-25.6, 1.2, 0], say: 'Take the passport and the entry paper from the counter and put both in the folder.', done: (S) => S.desk.i === 'f' && S.desk.p === 'f' },
    { at: [-23.5, -0.8], target: [-24.9, 1.2, -1.25], say: 'Pick the folder up and click to open it. The entry paper repeats every line of the passport: wherever it says something different, it is wrong. Red underlines mark what does not hold up. Click again to close it.', done: () => T.flags.folderLooked },
    { at: [-23.5, 0.6], target: [-24.95, 1.2, 1.0], say: 'Take the notebook. Move the pen with the mouse and click every fault, sign at the bottom, then rip the sheet out with R and put it in the folder.', done: (S) => S.desk.s1 === 'f' },
    { at: [-23.5, 1.6], target: [-25.86, 1.6, 3.25], say: 'Read the conditions on the wall and add up the points: a papers box is 1 point, a body or vitals box 2. Take the matching marker from the cup and draw the symbol on the folder.', done: (S) => !!S.desk.sym },
    { at: [-23.5, 0], target: [-25.6, 1.4, 0], say: 'Hand the folder to the citizen at the counter. Every right decision pays fifteen coins. Then a new folder, and the buzzer for the next one.', done: (S) => S.vi >= 1 },
    { at: [-24, -2.5], target: [-25.8, 1.6, -3.3], say: 'Last things. If the changed break the glass, pull the shutter lever. The locker sells armour and gas masks, the kennel in the block sells armoured dogs, the barracks hires guards. Bag the bodies and the black cubes: bags in the booth, the dumpster by the yard gate. Keep the generators fuelled. Do the three daily checks at the red lamps before the shift ends; when it ends you go down to the bunker and sleep through the night. Good luck, comrade.', done: () => T.t > 14 },
    // the daily checks: he walks the guards round today's red lamps and names the other places checks turn up
    { at: [23.0, 19.4], via: [[-17.2, 3.15], [-10, 8], [-4.6, 16.4], [10.35, 15.4], [20, 14], [23.0, 19.4]],
      notes: [null, null, 'Daily check: the radio report to Sector Command. Its red lamp is here, between the two radios.', 'Daily check: the three generator gauges in this shed. A red lamp marks each one.', null, 'Daily check: the four corner posts of the yard fence, this one and the other three corners. Every day Command posts three checks: some days it is the gate padlocks, the block log, the kennel water or the specimen in the lab.'],
      marks: [null, null, [-2.9, 1.6, 19.2], [10.35, 1.6, 18.4], [24.4, 1.6, 20.4], [24.4, 1.6, 20.4]],
      target: [-2.9, 1.6, 19.2], say: 'One more thing before you start: the daily checks. Follow me, I will show you where the red lamps are. Each check you leave undone costs ten coins.', done: () => (T.vi || 0) >= 6 && T.t > 3 },
    { at: [16.2, 16.5], via: [[20, 14]], target: [16.2, 2.2, 16.5], say: 'That is the whole post. I have not slept in two days: I will be in the barracks. Five citizens today and three daily checks at the red lamps, then sleep in the bunker. Nothing comes out of the forest the first days.', done: () => EP.dist2(T.model.position.x, T.model.position.z, 16.2, 16.5) < 1.0 && T.t > 4 }
  ];

  function officer() {
    return EP.human.build({ officer: true, hat: 'cap', coat: 0x5a6250, pants: 0x3a3e36, trim: 0xa8221a, buttons: 0xd4af37, mustache: true, hair: 0x4a3420, eye: 0x2a4a6a, skin: 0xdcae90, name: 'Lt. Sokolov', tagColor: '#ecd18c', scale: 0.93 });
  }
  function start() {
    if (T.active) return;
    const W = EP.world;
    T.active = true; T.step = 0; T.t = 0; T.flags = {};
    if (!T.model) { T.model = officer(); W.scene.add(T.model); }
    if (!T.beacon) {
      T.beacon = new THREE.Group();
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), new THREE.MeshBasicMaterial({ color: 0xecd18c, transparent: true, opacity: 0.85, depthTest: false }));
      cone.rotation.x = Math.PI; T.beacon.add(cone); T.beacon.renderOrder = 999; W.scene.add(T.beacon);
    }
    T.model.visible = true; T.beacon.visible = true;
    T.model.position.set(6.7, 0, -1.6);
    $('tutBox').classList.remove('hidden');
    say();
  }
  function stop() {
    T.active = false; if (T.model) T.model.visible = false; if (T.beacon) T.beacon.visible = false;
    $('tutBox').classList.add('hidden'); EP.store.set('tutDone', true);
  }
  function say() { const s = STEPS[T.step]; $('tutText').textContent = s.say; $('tutStep').textContent = 'Step ' + (T.step + 1) + ' of ' + STEPS.length; EP.fx.subtitle('Lt. Sokolov: ' + s.say, 7); EP.audio.radio(0.25); }
  function update(dt, S, P) {
    if (!T.active || !S) return;
    T.t += dt;
    const s = STEPS[T.step];
    if (s.done(S, P)) { T.step++; T.t = 0; T.vi = 0; EP.audio.bell(); if (T.step >= STEPS.length) { stop(); EP.fx.toast('Tutorial complete. Post 9 is yours.', 'good', 3000); return; } say(); return; }
    const m = T.model, u = m.userData;
    // some routes go round a building first
    const cur = STEPS[T.step]; let tgt = cur.at;
    if (cur.via && (T.vi || 0) < cur.via.length) { tgt = cur.via[T.vi || 0]; if (EP.dist2(m.position.x, m.position.z, tgt[0], tgt[1]) < 0.5) { const n = cur.notes && cur.notes[T.vi || 0]; T.vi = (T.vi || 0) + 1; if (n) { T.t = 0; $('tutText').textContent = n; EP.fx.subtitle('Lt. Sokolov: ' + n, 7); EP.audio.radio(0.25); } } }
    // on the walk round the checks he waits for a guard to catch up before going on to the next lamp
    if (cur.notes && cur.via && (T.vi || 0) > 0 && (T.vi || 0) < cur.via.length && cur.notes[(T.vi || 0) - 1] && (T.t < 5 || EP.dist2(P.x, P.z, m.position.x, m.position.z) > 6)) { tgt = [m.position.x, m.position.z]; T.wait = true; } else T.wait = false;
    const tx = tgt[0], tz = tgt[1];
    const dx = tx - m.position.x, dz = tz - m.position.z, d = Math.max(Math.hypot(dx, dz), cur.via && (T.vi || 0) < cur.via.length ? 1 : 0);
    let moving = false;
    if (d > 0.3 && !T.wait) {
      // walk through doorways by hopping between rooms the same way monsters do
      const W = EP.world, from = W.roomOf(m.position.x, m.position.z), to = W.roomOf(tx, tz);
      let wx = tx, wz = tz;
      if (from !== to) { const hop = W.nextHop(from, to, m.position.x, m.position.z); if (hop) { wx = hop.x; wz = hop.z; } }
      const ex = wx - m.position.x, ez = wz - m.position.z, ed = Math.hypot(ex, ez) || 1, sp = d > 8 ? 3.4 : 2.2;
      m.position.x += ex / ed * Math.min(ed, sp * dt); m.position.z += ez / ed * Math.min(ed, sp * dt);
      m.rotation.y = EP.angLerp(m.rotation.y, Math.atan2(ex, ez), Math.min(1, dt * 6)); moving = true;
    } else m.rotation.y = EP.angLerp(m.rotation.y, Math.atan2(P.x - m.position.x, P.z - m.position.z), Math.min(1, dt * 4));
    m.position.y = EP.world.heightAt(m.position.x, m.position.z, m.position.y);
    EP.human.animate(m, dt, { moving: moving ? 1 : 0, reach: moving ? 0 : 0 });
    // points at what he is talking about
    if (!moving) { const A = u.arms[1]; A.sh.rotation.x = -1.2 + Math.sin(T.t * 2) * 0.05; A.el.rotation.x = -0.1; }
    const tg = (cur.marks && cur.marks[Math.min(T.vi || 0, cur.marks.length - 1)]) || STEPS[T.step].target;
    T.beacon.position.set(tg[0], tg[1] + 0.35 + Math.sin(T.t * 4) * 0.06, tg[2]); T.beacon.rotation.y += dt * 2;
  }
  function init() { $('tutSkip').addEventListener('click', () => { stop(); EP.fx.toast('Tutorial skipped.', '', 1500); }); }
  Object.assign(T, { init, start, stop, update, STEPS });
  EP.tutorial = T;
})(window.EP);
