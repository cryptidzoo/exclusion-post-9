/* Campaign: ten scripted days, then endless. Each day rolls 3d4 citizens, a list of valid reasons
   for entry and how often and how subtly the entry papers lie. There is no night shift: the guards sleep. */
(function (EP) {
  'use strict';

  // the papers notebook: both documents carry only name, passport number, expiry and date of birth;
  // the entry paper adds the reason for entry
  const CRIT = [
    { bit: 1, key: 'name', label: 'Wrong name', help: 'The name on the entry paper differs from the passport.' },
    { bit: 2, key: 'id', label: 'Wrong ID number', help: 'The passport number on the paper differs from the passport.' },
    { bit: 4, key: 'expiry', label: 'Wrong expiry date', help: 'The paper\'s expiry date differs from the passport, or the date has already passed.' },
    { bit: 8, key: 'dob', label: 'Wrong date of birth', help: 'The date of birth on the paper differs from the passport.' },
    { bit: 16, key: 'reason', label: 'Invalid reason for entry', help: 'The reason for entry is not on today\'s reference sheet.' }
  ];
  // the body exam notebook (from day 2): what the change does to a face and body
  const VIS = [
    { bit: 1, key: 'redeyes', label: 'Red eyes', help: 'The whites of the eyes have turned blood red.' },
    { bit: 2, key: 'tentacles', label: 'Tentacles', help: 'Thin tendrils growing from the neck or jaw.' },
    { bit: 4, key: 'spikes', label: 'Spikes', help: 'Bone spikes through the shoulders and sleeves.' },
    { bit: 8, key: 'pimples', label: 'Pimples', help: 'Swollen red pimples clustered on the cheeks and forehead.' }
  ];
  // the vitals notebook (from day 3): what you see at the glass, and what the thermometer and the radiation reader show
  const VIT = [
    { bit: 1, key: 'vomit', label: 'Vomiting', help: 'Doubles over and throws up at the glass, again and again.' },
    { bit: 2, key: 'shake', label: 'Shaking', help: 'Hands and shoulders tremble the whole time they stand there.' },
    { bit: 4, key: 'fever', label: 'High temperature', help: 'The thermometer reads 38.0 °C or more.' },
    { bit: 8, key: 'rad', label: 'Radiation', help: 'The radiation reader shows 1.00 µSv/h or more (it clicks fast).' }
  ];
  /* points decide the symbol: every papers box is 1 point, every body exam box and every vitals box is 2 points.
     1-3 wrong is a pass, 4-6 is the officer\'s decision (green or yellow are both accepted), 7-10 quarantine,
     11-12 (or more) kill. */
  const PTS = { papers: 1, body: 2, vitals: 2 };
  function rulesFor(day) { return day >= 3 ? 2 : 1; }
  const points = (c1, c2, c3) => (c1 || 0) * PTS.papers + (c2 || 0) * PTS.body + (c3 || 0) * PTS.vitals;
  function verdictFor(pts) { return pts >= 11 ? 'K' : pts >= 7 ? 'Q' : pts >= 4 ? 'M' : 'P'; }
  function accepts(verdict, drawn) { return verdict === drawn || (verdict === 'M' && (drawn === 'P' || drawn === 'Q')); }
  function bandsText() {
    return 'Points: papers 1 per box, body exam 2 per box, vitals 2 per box · Pass (green): 1–3 (or none) · Officer\'s decision (green or yellow): 4–6 · Quarantine (yellow): 7–10 · Kill (red): 11–12 or more';
  }
  const BANDS = bandsText(1);
  const REASONS = ['Visiting family', 'Returning to work', 'Medical treatment', 'Evacuation order', 'Delivering supplies', 'Transfer to a new posting', 'Funeral', 'Collecting a pension', 'Tourism', 'Selling goods', 'Searching for relatives', 'Military service', 'University studies', 'Scientific work'];

  const RULES = [
    'Morning: pull the generator lever in the radio hut, flip all five breakers upstairs, then turn on and tune both radios.',
    'Take a fresh folder from the filing cabinet. A folder is used once: it goes to the citizen with your verdict.',
    'Put the passport and the entry paper from the counter into the folder. Pick the folder up to compare them.',
    'Pick up the papers notebook. Check off every fault, sign it (Enter), rip the sheet out (R) and put it in the folder.',
    'From day 2 the body exam notebook checks the citizen: blue veins (only in UV light), tentacles, cuts, red eyes, holes in the face, spiky arms.',
    'From day 3 the thermometer and radiation reader on the side desk scan the citizen at the window (E on it). Watch them too: vomiting and shaking count. Fill the vitals notebook.',
    'Add up the points: every papers box is 1 point, every body exam and vitals box is 2 points. 1–3 pass, 4–6 the officer\'s decision (green or yellow), 7–10 quarantine, 11–12 kill. The conditions sheet hangs beside the window.',
    'Each clipboard holds five sheets. When one is used up it turns brown: pick it up, throw it in the bin beside the desk, and buy a new one for 2 coins from the clipboard drawer next to the filing cabinet.',
    'The air outside the wire is poison. Take a gas mask from the mask desk in the booth, select it and click to put it on: never leave the base without it.',
    'You carry three things at once. Put something down (X) to make room for something new.',
    'Every day Sector Command posts three daily checks (red lamps). Do them before the shift ends: each one left undone costs 10 coins.',
    'Quarantined citizens are walked to the quarantine block north of the yard (yard gate, fenced hallway, zone gate): five cells of five. The block has its own generator, two breakers and a radio; without them no cell locks. With no free guards, you fetch the citizen from the lane yourself.',
    'The changed leave a body and a black cube where they fall. Bag them (bags in the booth: each bag holds three, bodies or cubes) and throw the bags in the dumpster.',
    'Nothing else ever attacks the quarantine block: only the scheduled mega mutant (day 7 when the last citizen is through, day 10, then every third day). It tears through the zone fence and a cell wall and carries someone off. Each citizen it takes costs 20 coins. Rebuild smashed concrete with the hammer and bricks.',
    'Draw the symbol on the folder with the right marker, then hand the folder through the window. Each correct citizen pays 15 coins.',
    'If the changed attack the glass, pull the shutter lever left of the window. Steel covers the glass and they give up.',
    'Generators burn 1% fuel every 5 seconds. Carry jerry cans from the rack.'
  ];

  const NC = 0; // placeholder, set per day below
  const DAYS = [
    null,
    { title: 'Meltdown at Volkovo-2: the sector is sealed', body: 'Following the incident at the Volkovo-2 reactor, the Sanitary Commission has opened inspection posts on every road out of the sector. Guards will compare passports against entry papers and turn back liars. Reports of "changed" people are rumours spread by provocateurs.',
      err: 0.45, double: 0.0, subtle: 0.0, mutant: 0.08, valid: 7, night: { dur: 100, count: NC, types: { mutant: 1 } }, weather: { rain: 0.3, fog: 0.032 }, tips: true },
    { title: 'Forged entry papers flood the roads', body: 'Black-market papers are being sold in Zaretsk. Check every name and number against the passport. Last night two posts reported "people" climbing the wire with black eyes. The Commission reminds guards that a hammer mends a fence.',
      err: 0.5, double: 0.1, subtle: 0.1, mutant: 0.1, valid: 6, night: { dur: 115, count: NC, types: { mutant: 3, crawler: 1 } }, weather: { rain: 0.6, fog: 0.036 } },
    { title: 'The changed knock on gates after dark', body: 'Several citizens have been seen knocking on gates after dark. Do not open the gate at night, whatever you hear. Guard barracks may now hire extra men, paid from the post fund.',
      err: 0.55, double: 0.15, subtle: 0.2, mutant: 0.12, valid: 6, night: { dur: 125, count: NC, types: { mutant: 3, crawler: 1, mimic: 1 } }, weather: { rain: 0.8, fog: 0.04, storm: true } },
    { title: 'Radio silence from Post 4', body: 'Post 4 stopped answering. When the generators died, the radios died, and then the post. Keep fuel in the tanks. A swollen creature was seen bursting against the wire near Lesnoy.',
      err: 0.55, double: 0.2, subtle: 0.35, mutant: 0.14, valid: 5, night: { dur: 135, count: NC, types: { mutant: 3, crawler: 2, bloater: 1, mimic: 1 } }, weather: { rain: 0.4, fog: 0.045 } },
    { title: 'Liars change one letter at a time', body: 'Commission clerks warn that the new forgeries differ from the passport by a single letter or digit. Read slowly. A tall figure has been seen at the tree line, visible only in torchlight.',
      err: 0.6, double: 0.25, subtle: 0.55, mutant: 0.15, valid: 5, night: { dur: 145, count: NC, types: { mutant: 4, crawler: 2, bloater: 1, stalker: 1 }, swarm: true }, weather: { rain: 0.9, fog: 0.05, storm: true } },
    { title: 'Power lines fail across the sector', body: 'The Lesnoy radio complex has gone dark and the road cannot open until its five power switches are thrown again. Posts that cannot keep the radios on cannot open. The changed have learned to tear the wire in packs.',
      err: 0.6, double: 0.3, subtle: 0.6, mutant: 0.16, valid: 5, order: ['Q', 'Q', 'X', 'B', 'B', 'B', 'K'], hourly: true, labOrder: true, night: { dur: 155, count: NC, types: { mutant: 4, crawler: 2, bloater: 2, stalker: 1, screamer: 1 } }, weather: { rain: 0.5, fog: 0.05 } },
    { title: 'Enemies of the people hide among refugees', body: 'Some travellers are already turning when they reach the window. Their eyes go first. Do not let the black-eyed through.',
      err: 0.6, double: 0.35, subtle: 0.7, mutant: 0.2, valid: 4, order: ['P', 'P', 'V', 'V', 'K', 'Q'], megaEvening: true, night: { dur: 165, count: NC, types: { mutant: 5, crawler: 3, bloater: 2, stalker: 1, screamer: 1, brute: 1 } }, weather: { rain: 0.7, fog: 0.055, storm: true } },
    { title: 'Fog: Commission orders posts to hold', body: 'Heavy fog has settled over the forest. Two posts have stopped answering the radio. Expect a large movement of the changed tonight.',
      err: 0.65, double: 0.4, subtle: 0.75, mutant: 0.2, valid: 4, night: { dur: 175, count: NC, types: { mutant: 6, crawler: 3, bloater: 2, stalker: 2, screamer: 1, brute: 1 } }, weather: { rain: 0.3, fog: 0.08 }, events: ['horde'] },
    { title: 'Commissar to inspect Post 9 in person', body: 'Comrade Commissar Gromov will review the work of Post 9 today. Every mistake will be recorded twice. Supply trucks are delayed.',
      err: 0.65, double: 0.45, subtle: 0.8, mutant: 0.22, valid: 4, night: { dur: 185, count: NC, types: { mutant: 6, crawler: 3, bloater: 2, stalker: 2, screamer: 2, brute: 2 } }, weather: { rain: 1, fog: 0.06, storm: true }, events: ['commissar'] },
    { title: 'Final evacuation. Hold until the convoy arrives.', body: 'The last convoy leaves the sector at dawn. Post 9 must hold the road one more night. Radio intercepts speak of something enormous walking in the forest, and the changed following it like a flock.',
      err: 0.7, double: 0.5, subtle: 0.85, mutant: 0.25, valid: 4, night: { dur: 200, count: NC, types: { mutant: 1 }, boss: true }, weather: { rain: 1, fog: 0.06, storm: true } }
  ];
  function endless(d) {
    const k = d - 10;
    return { title: 'Day ' + d + ': the convoy never came', body: 'There is no more news from the Commission. The radio plays only static and, sometimes, a voice reading names. Post 9 stays open because nobody told it to close.',
      err: 0.7, double: 0.55, subtle: 0.9, mutant: 0.25, valid: 4, night: { dur: Math.min(260, 200 + k * 10), count: 6, types: { mutant: 8, crawler: 3, bloater: 3, stalker: 3, screamer: 2, brute: 3 }, boss: k % 3 === 0 }, weather: { rain: 0.8, fog: 0.06 + Math.min(0.03, k * 0.005), storm: true }, events: ['horde'] };
  }
  // nights: nothing comes until night 4 (seven of them hit the back and side fences); after that only five or six
  for (let d = 1; d <= 10; d++) { const n = DAYS[d].night; n.count = d < 4 ? 0 : d === 4 ? 7 : d === 10 ? 0 : 5 + (d % 2); delete n.swarm; if (d >= 6 && d < 10) n.types.tank = 1; }
  DAYS[4].night.backside = true;
  DAYS[3].order = ['D3A', 'D3B', 'X', 'D3D', 'D3E', 'D3F', 'D3G', 'D3H', 'D3I', 'Q']; // the third goes for the glass, then the radio base; see visitors.js
  DAYS[4].order = ['P', 'P', 'Q', 'Q', 'P', 'X', 'K', 'Q']; // the sixth goes for the glass
  DAYS[5].order = ['Q5', 'Q', 'B2', 'B2', 'RF', 'P', 'K']; // see visitors.js for the day-5 bands
  // day 8: two quarantined, then the lieutenant sends you to Kamenka with the poles; then four more
  DAYS[8].order = ['Q', 'Q', '', 'B', 'P', 'P', 'Q']; DAYS[8].town = true;
  DAYS[8].night.count = 0; DAYS[8].night.qz = 8; // eight of them go for the quarantine block
  // day 9: three pass with two or three faults, a quarantine, one barely through, a mutant at the glass, a quarantine;
  // after the fifth, eight small ones and a large one break into the base
  DAYS[9].order = ['P23', 'P23', 'P23', 'Q', 'B', 'X', 'Q']; DAYS[9].breach9 = true;
  // day 10: a quarantine, one barely through, a quarantine (the mega comes through the wall while the guards take them
  // to the block); after the chase and the damage the last seven (see day10.js)
  DAYS[10].order = ['Q', 'B', 'Q', 'P', 'Q', 'P', 'B', 'P', 'Q', 'P']; DAYS[10].mega10 = true;
  DAYS[5].expedition = true;
  DAYS[5].labOrder = true; // the block is full: the worst-looking one goes to the lab // the jeep patrol into the forest after the inspection
  /* day 11: the morning routine and eight citizens, each with set faults (see visitors.js); after the fourth a wave of
     fifteen small ones and two large ones hits the base; the bodies are bagged and dumped, then back to work */
  const DAY11 = { title: 'Day 11: the convoy is gone. Post 9 stays open.', body: 'The last trucks left the sector yesterday. Nobody has told Post 9 to close, so it opens. Eight citizens are on the road this morning. Command warns of a large group of the changed moving through the forest toward the posts.',
    err: 0.7, double: 0.55, subtle: 0.85, mutant: 0.25, valid: 4, order: ['D11A', 'D11B', 'D11C', 'D11D', 'D11E', 'K', 'D11G', 'D11H'], wave11: true, night: { dur: 200, count: 0, types: { mutant: 1 } }, weather: { rain: 0.6, fog: 0.05 } };
  function get(d) { if (d === 11) return DAY11; const def = d <= 10 ? DAYS[d] : endless(d); if (d > 10) def.night.types.tank = 4; if (d === 10) delete def.night.types.tank; return def; }
  // day 1: five, day 2: seven, day 3: five; then one more every second day
  function visitorCount(seed, d) { const o = d === 11 ? DAY11.order : d <= 10 && DAYS[d] && DAYS[d].order; return o ? o.length : d === 1 ? 5 : d === 2 ? 7 : d === 3 ? 5 : Math.min(12, 5 + Math.floor(d / 2)); }
  // the mega mutant: first on night 7, then every third night
  const megaNight = (d) => d > 10 && (d - 10) % 3 === 0; /* day 10's mega is killed on the chase: the next one comes on night 13 */ // day 7 has its own: the mega comes right after the inspection
  // every second day from day 3 a pack of six attacks during the shift; mail comes on even days
  const raidDay = (d) => d >= 7 && d % 2 === 1 && d !== 9 && d !== 10 && d !== 11; // day 11 has its own wave // day 9 has its own breach
  const mailDay = (d) => d === 5 || (d >= 8 && d % 2 === 0 && d !== 10); // day 10's truck comes after the chase
  // prices and fines rise a little every day
  const costMul = (d) => 1 + Math.max(0, d - 2) * 0.08;
  function validReasons(seed, d) { const r = EP.RNG(EP.hash(seed, 'reasons', d)); return r.shuffle(REASONS).slice(0, get(d).valid); }
  // two radio target frequencies per day
  function freqs(seed, d) { const r = EP.RNG(EP.hash(seed, 'freq', d)); return [+(r.range(88.5, 107.5)).toFixed(1), +(r.range(88.5, 107.5)).toFixed(1)]; }

  const TIPS = [
    'Radio: Post 9, this is Sector Command. The radios are dead until your generators run. Pull the lever in the radio hut.',
    'Radio: Turn on both radio boxes and tune them until the signal is clean. The first citizen will not come until both are locked.',
    'Radio: Take the hammer and baton from the side desk in the booth. The hammer mends wire, the baton keeps the changed off you.',
    'Radio: Passport and entry paper go in the folder. Read them together. Then the clipboard: mark what the paper gets wrong and sign.',
    'Radio: Every few citizens the changed hit the wire. Hire guards at the barracks by the generators if you can afford them.'
  ];
  const LOG = [
    'Old shift: The forest is too quiet. Even the crows left.',
    'Old shift: Kozlov opened the gate for a woman crying outside. We found his boots in the morning.',
    'Old shift: Their eyes go black first. Then the arms split and something sharp comes through.',
    'Old shift: The generators drink fuel like the Commissar drinks vodka. When they die, the radio dies, and then they come.',
    'Old shift: The radio keeps reading names. One of them was mine.'
  ];
  const RADIO = [
    'Sector Command: all posts, report status. Post 12, respond. Post 12…',
    '…repeat, the convoy route through Lesnoy is closed…',
    '…citizens are reminded that the changed may still speak…',
    '…static… they sing at night, under the trees… static…',
    'Sector Command: fuel shipments delayed. Conserve what you have.',
    '…if you hear knocking, do not answer. Do not answer…',
    'Commissar Gromov: Post 9, your numbers are being watched.'
  ];

  EP.days = { rulesFor, accepts, points, PTS, bandsText, raidDay, mailDay, megaNight, costMul, CRIT, VIS, VIT, verdictFor, BANDS, REASONS, RULES, get, visitorCount, validReasons, freqs, TIPS, LOG, RADIO, LAST: 10 };
})(window.EP);
