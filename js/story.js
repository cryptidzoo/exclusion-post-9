/* The people at the window and the lieutenant's words.
   Days 1–3 bring seventeen written citizens, each with a face, the faults in their papers, the signs
   on their body, a backstory, lines of dialogue and a voice of their own. From day 4 citizens are
   composed from a seed: job, home town, family, what happened to them and how they talk.
   Voices use the browser's speech synthesis with a pitch, rate and voice per person; where speech is
   not available a murmur with that person's pitch plays instead. */
(function (EP) {
  'use strict';
  // look: skin 0-4, hair 0-4, style, glasses, beard, scar, coat colour, face width, eye colour
  const L = (skin, hair, style, o) => Object.assign({ skin, hair, style, glasses: false, beard: 'none', scar: false, w: 1, eye: '#3a2a1a' }, o || {});
  const SCRIPT = {
    1: [
      { name: 'Anatoly Rybakov', sex: 'm', age: 63, look: L(1, 3, 'cap', { beard: 'full', w: 1.06, coat: 0x3a3f34 }), err: ['id'], signs: [], reason: true, voice: { pitch: 0.55, rate: 0.82, v: 1 },
        greet: 'Good morning, son. Rybakov, Anatoly. Forty years I worked the signals on the Belogorsk line.',
        story: ['My daughter lives in Belogorsk. She wrote that the trains stopped, so I walk.', 'I have a jar of my wife\'s jam for the grandchildren. My wife is gone two years now.', 'I saw the glow over Volkovo that night. Like a second sunset. Nobody told us anything.'],
        bye: 'Thank you, son. Keep warm.' },
      { name: 'Larisa Chernova', sex: 'f', age: 34, look: L(4, 1, 'bun', { glasses: true, coat: 0x2c3440, eye: '#2a4a6a' }), err: ['name', 'id', 'dob', 'reason'], paperName: 'Larisa Chernysheva', signs: [], reason: false, voice: { pitch: 1.25, rate: 1.12, v: 2 },
        greet: 'Please, quickly. I am a nurse from the Volkovo hospital. I have been walking all night.',
        story: ['The clerk who wrote my paper was crying. She wrote it so fast. I did not check it.', 'On the last night the patients in ward six stopped sleeping. They just stood at the windows.', 'I washed my hands a hundred times. A hundred times. Please let me through.'],
        bye: 'Where are you taking me? Please, I am not sick!' },
      { name: 'Pavel Isaev', sex: 'm', age: 22, look: L(0, 2, 'short', { coat: 0x4a5236, w: 0.96 }), err: ['expiry'], signs: [], reason: true, voice: { pitch: 1.05, rate: 1.15, v: 3 },
        greet: 'Private Isaev, on leave. Ten days, comrade, and they already took two of them walking.',
        story: ['My unit was sent to dig a ditch around the reactor. They gave us vodka and said it cleans the radiation.', 'My mother does not know I am coming. I want to see her face.', 'The date on that paper? Some clerk. Everything is broken now, even the stamps.'],
        bye: 'Good man. If you see my sergeant, you never saw me.' },
      { name: 'Klavdia Abramova', sex: 'f', age: 71, look: L(1, 3, 'bun', { coat: 0x5a5040, w: 1.08, scar: true }), err: ['dob', 'name'], paperName: 'Klava Abramova', signs: [], reason: true, voice: { pitch: 1.4, rate: 0.78, v: 4 },
        greet: 'Eh, young man, my eyes are bad. Is this the place for papers? I have papers.',
        story: ['My sister Masha died in Lesnoy. I am going to bury her. Nobody else will.', 'They wrote my birthday wrong on the paper. They always write it wrong. I was born in the snow, that is all I know.', 'I brought pickled mushrooms. You look thin. Take some.'],
        bye: 'God keep you, little one.' },
      { name: 'Semyon Gusev', sex: 'm', age: 45, look: L(2, 0, 'bald', { glasses: true, beard: 'stubble', coat: 0x44443c }), err: ['name', 'id', 'expiry', 'dob', 'reason'], paperName: 'Semen Gusyev', signs: [], reason: false, voice: { pitch: 0.75, rate: 0.9, v: 5 },
        greet: 'Gusev. Reactor technician, block three. Or what is left of block three.',
        story: ['I was on the night shift. The needles went to the end of the dial and stayed there.', 'They will want me for the commission. I want to be far away before they find me.', 'You are checking papers while the forest is waking up. Do you understand that?'],
        bye: 'Watch the trees, comrade. Not the papers.' }
    ],
    2: [
      { name: 'Marina Volkova', sex: 'f', age: 41, look: L(0, 0, 'short', { coat: 0x4a5236, eye: '#3a5a3a' }), err: ['expiry'], signs: [], reason: true, voice: { pitch: 0.95, rate: 1.0, v: 6 },
        greet: 'Sergeant Volkova, radio operator, Post 4. What is left of it.',
        story: ['Post 4 went quiet because I switched the radio off. There was nobody left to talk for.', 'The generators died at two in the morning. They came through the wire at three.', 'I hid in the fuel shed for two days listening to them knock. They knock like neighbours.'],
        bye: 'Keep your generators fed. That is all the advice I have.' },
      { name: 'Fyodor Lebedev', sex: 'm', age: 38, look: L(2, 1, 'cap', { beard: 'full', coat: 0x4a3a2c, w: 1.05 }), err: ['name', 'reason'], paperName: 'Fedor Lebedev', signs: [], reason: false, voice: { pitch: 0.85, rate: 1.18, v: 7 },
        greet: 'Fedya! Everybody calls me Fedya. I drive the bread truck, you have seen my truck, no?',
        story: ['The cuts? A branch. I drove into the ditch at night. Something ran across the road on all fours.', 'My paper says Fedor and my passport says Fyodor, what is the difference, eh? It is a pen mistake.', 'I bring bread, I bring news, sometimes I bring a little something for the guards. You want cigarettes?'],
        bye: 'Next time I bring you bread, brother.' },
      { name: 'Yulia Morozova', sex: 'f', age: 27, look: L(4, 2, 'long', { coat: 0x3a2c2c, eye: '#2a4a6a' }), err: ['dob', 'id', 'expiry'], signs: ['redeyes', 'spikes'], reason: true, voice: { pitch: 1.3, rate: 0.95, v: 8 },
        greet: 'Good day. I teach the second class in Zaretsk. Taught. The school is closed.',
        story: ['My eyes? I have not slept. The children kept asking when they can go home.', 'Sometimes my hands feel cold inside, like the blood is slower. It is only the cold, yes?', 'I dream about the forest every night. Someone is singing in it.'],
        bye: 'Is it bad? You can tell me if it is bad.' },
      { name: 'Grigori Danilov', sex: 'm', age: 55, look: L(1, 3, 'short', { beard: 'full', glasses: true, coat: 0x5a5040 }), err: ['name', 'reason'], paperName: 'Grigori Danilev', signs: ['pimples', 'tentacles'], reason: true, voice: { pitch: 0.7, rate: 0.85, v: 9 },
        greet: 'Danilov. I keep bees, near Kamenka. Kept.',
        story: ['The bees left the hives three days before the explosion. All of them. Bees know things.', 'Kamenka is empty now. I was the last one. The doors were open but nobody was home.', 'They spelled my name with an e. Danilev. I am not a Danilev.'],
        bye: 'If you find honey near Kamenka, it is mine. Eat it anyway.' },
      { name: 'Oleg Frolov', sex: 'm', age: 31, look: L(3, 0, 'short', { scar: true, coat: 0x2a3a30, w: 1.07 }), err: ['expiry', 'reason'], signs: ['pimples', 'tentacles', 'spikes'], reason: false, voice: { pitch: 0.6, rate: 0.95, v: 10 },
        greet: 'Frolov. Miner. Lesnoy pit.',
        story: ['We went down on the morning shift. When we came up the town was quiet. Very quiet.', 'Something grows on my neck. The doctor in Lesnoy said it is a cyst. Then the doctor was gone.', 'My arm hurts all the time, like something wants to come out of it.'],
        bye: 'Lock me in, then. Lock me in tight.' },
      { name: 'Nina Tarasova', sex: 'f', age: 19, look: L(0, 4, 'long', { coat: 0x2c3440 }), err: ['expiry', 'dob'], signs: ['redeyes', 'pimples'], reason: true, voice: { pitch: 1.55, rate: 1.1, v: 11 },
        greet: 'Hello! Sorry, sorry. Nina Tarasova, first year, chemistry, Moscow State.',
        story: ['I fell through a fence getting here, that is why my face is like this. It is only scratches.', 'My dormitory is in Moscow. They say there is no change in Moscow.', 'I want to finish my exams. Is that stupid? Everything is ending and I want my exams.'],
        bye: 'Thank you, thank you!' },
      { name: 'Viktor Belov', sex: 'm', age: 48, look: L(1, 1, 'short', { glasses: true, coat: 0x26261f, w: 1.1 }), err: ['id', 'dob'], signs: ['redeyes', 'pimples'], reason: true, voice: { pitch: 0.8, rate: 1.05, v: 12 },
        greet: 'Belov. District Committee. I do not stand in lines, comrade. Open the barrier.',
        story: ['Do you know who signs your rations? I sign your rations.', 'My eyes are red from reading reports. Hundreds of reports. Nobody reads them but me.', 'If you detain me, your name goes in a report too. Think carefully.'],
        bye: 'You will regret this, guard. I remember faces.' }
    ],
    3: [
      // the day-3 story citizens sit at their places in the day's order (days.js); the empty places are drawn
      null,
      { name: 'Lev Egorov', sex: 'm', age: 66, look: L(4, 3, 'bald', { glasses: true, beard: 'full', coat: 0x44443c, w: 0.95 }), err: ['name', 'expiry'], signs: ['pimples'], vit: ['irregular'], reason: true, voice: { pitch: 0.65, rate: 0.8, v: 14 },
        greet: 'Professor Egorov. Biology, Zaretsk institute. You may have read my work. No, of course not.',
        story: ['The change is not radiation, young man. It is something the reactor woke up in the groundwater.', 'It moves through blood, slowly at first. The veins go blue under ultraviolet. Look, if you like.', 'I am old. I would like to die as myself. That is the whole of my reason.'],
        bye: 'Interesting. Your decision is very interesting.' },
      null,
      null,
      null,
      { name: 'Raisa Kuznetsova', sex: 'f', age: 40, look: L(2, 0, 'bun', { coat: 0x5a5040, w: 1.08 }), err: ['reason'], signs: ['redeyes'], vit: ['fast'], reason: false, voice: { pitch: 1.1, rate: 1.05, v: 13 },
        greet: 'Kuznetsova. I cooked for the reactor canteen. Six hundred plates a day.',
        story: ['My eyes are red from onions, not your sickness. Thirty kilos of onions a day.', 'The men from block three stopped eating the week before. They just sat and smiled.', 'I go to my brother. Write whatever reason you want.'],
        bye: 'Eat something hot today, guard.' },
      { name: 'Kirill Novikov', sex: 'm', age: 35, look: L(3, 0, 'cap', { scar: true, beard: 'stubble', coat: 0x4a5236, w: 1.04 }), err: ['name', 'id', 'expiry', 'dob', 'reason'], signs: ['spikes', 'pimples', 'redeyes'], vit: ['slow', 'irregular', 'weak'], reason: false, voice: { pitch: 0.5, rate: 0.75, v: 16 },
        greet: 'Open… the barrier. I am… Novikov. I am Novikov.',
        story: ['I was a soldier. Then I was in the trees. The trees are warm inside.', 'My papers are good papers. I made them myself. With my hands. My new hands.', 'They are waiting for you, behind the wire. They are so patient.'],
        bye: '…' },
      { name: 'Tamara Orlova', sex: 'f', age: 52, look: L(0, 3, 'short', { glasses: true, coat: 0x2c3440 }), err: [], signs: [], reason: true, voice: { pitch: 1.0, rate: 1.0, v: 17 },
        greet: 'Orlova, from the district post office. I am the one who sends you your mail, dear.',
        story: ['Half the parcels coming here are vodka and dirty magazines. You know that, yes?', 'Somebody keeps posting letters addressed to the forest. No street, no house. Just "the forest".', 'I am going to my daughter in Krasnodol. She has a cat I have never met.'],
        bye: 'Check your parcels carefully, dear.' },
      null,
      { name: 'Zoya Petrova', sex: 'f', age: 29, look: L(1, 1, 'long', { coat: 0x3a3f34, eye: '#3a5a3a' }), err: ['id', 'dob', 'reason'], signs: ['pimples', 'tentacles'], vit: ['weak'], reason: false, voice: { pitch: 1.2, rate: 0.9, v: 15 },
        greet: 'Please. My baby is asleep, please speak quietly. Petrova, Zoya.',
        story: ['She has not cried for two days. Babies cry, yes? She is just tired.', 'There is something on my neck. I keep my scarf on so she does not see it.', 'My husband went into the forest to find wood. He came back different and I ran.'],
        bye: 'Not her. Whatever you do to me, not her.' }
    ]
  };

  // ---------- citizens from day 4: composed from a seed ----------
  const JOBS = ['tractor driver', 'seamstress', 'accountant', 'fisherman', 'tram conductor', 'welder', 'milkmaid', 'radio repairman', 'hairdresser', 'border clerk', 'shepherd', 'chemist', 'baker', 'printer', 'lumberjack', 'librarian', 'electrician', 'forester', 'violin teacher', 'truck mechanic'];
  const FROM = ['the collective farm outside Lesnoy', 'a flat above the bakery in Zaretsk', 'the workers\' barracks at Gorsk-9', 'a dacha by the lake at Ozyorsk', 'the last house in Kamenka', 'the hostel by the Morozovsk station', 'a village nobody has heard of near Tikhvin'];
  const HAPPEN = ['the water in the well turned grey', 'the dogs all ran into the forest on the same night', 'my neighbour stood in his garden for two days without moving', 'the church bell rang by itself at midnight', 'soldiers painted crosses on the doors of sick houses', 'the radio played only a man counting numbers', 'the river froze in one night, in September', 'my husband started speaking in his sleep in a voice I did not know', 'the birds fell out of the sky over the fields'];
  const WANT = ['to find my son, he was sent to Krasnodol with his school', 'to reach the hospital in Belogorsk before my medicine runs out', 'to sit somewhere warm and not hear knocking', 'to bring my mother\'s ashes home', 'to tell my brother our father is dead', 'to collect my pension before the office closes forever', 'to sleep in a bed with a lock on the door'];
  const QUIRK = ['I count everything now. Seventeen steps from the trees to your window.', 'Forgive my hands, they shake since that night.', 'I have not spoken to anyone for four days. It is strange to hear my own voice.', 'I kept my good coat for this. You only cross a border once.', 'Do not look at my boots, I walked through something.', 'I will answer anything. Just do not send me back into the forest.'];
  const HELLO = ['Good day, comrade.', 'Hello. Is this where I show my papers?', 'Comrade guard. Please.', 'At last, a light. Good evening… or morning?', 'I have everything, all my papers, look.'];
  const BYE = ['Thank you.', 'So be it.', 'Bless you.', 'I understand.', 'Is that all?', 'Goodbye, then.'];
  function compose(r, v) {
    const job = r.pick(JOBS), from = r.pick(FROM), hap = r.pick(HAPPEN), want = r.pick(WANT), q = r.pick(QUIRK);
    return {
      greet: r.pick(HELLO) + ' ' + v.name.split(' ')[1] + '. I was a ' + job + '.',
      story: ['I come from ' + from + '. Before all this, ' + hap + '.', 'I want ' + want + '.', q],
      bye: r.pick(BYE),
      voice: { pitch: v.sex === 'f' ? r.range(1.05, 1.6) : r.range(0.5, 1.0), rate: r.range(0.8, 1.15), v: r.int(0, 40) }
    };
  }

  // ---------- the lieutenant ----------
  const LT = {
    uvCall: 'Comrade! Leave the window to the guards a moment. Come with me, to the small door in the south fence.',
    uvGive: 'Take this. A UV lamp for your flashlight: press U to switch the beam. Blood glows under it, and so do their veins. Something was dragged out through here last night. Follow the trail, see where it goes, then come back and tell me.',
    ask: 'You are back. Good. So, what did you see out there?',
    answers: [
      { text: 'Blood. Two of our patrol dead far down the right fork, five of them waiting, then an empty hamlet.', reply: 'Dead. Both of them. Their pistols are yours now: they will not need them.' },
      { text: 'Nothing. Trees and fog.', reply: 'Nothing. Good, keep saying that to the Commissar. I know your boots are red to the ankle.' },
      { text: 'Ozerki… every door was open from the inside.', reply: 'From the inside. Yes. That is how it is in every village they emptied.' }
    ],
    lore: 'That was Kamenka. Two hundred people. After the reactor at Volkovo-2 the water changed, and the people who drank it walked into the forest one night, all together, singing. Some come back. They knock. They want to be let in. Be careful, comrade. The next ones at your window may already be one of them.',
    rules: 'New orders from the Commission. The vitals count now, two points a box, the same as the body exam: read the new sheet by the window. These are yours now: a thermometer and a radiation reader on the side desk, and the vitals notebook. Scan every citizen. Watch them as well: if they shake, or throw up at your glass, that goes in the notebook too.',
    town1: 'Listen. Kamenka, out of the side door and left at the fork: it is going bad. Black stains in the ground, purple ones, and they spread a little more every hour. Whatever is in those holes is what turns people. Three of the big ones are standing guard over it.',
    town2: 'I had a crate dropped at the edge of the village. A long bag of steel poles, six of them, and a satchel of mini breakers. A pole into every spot, pressed right down. The black ones need only the pole. The purple ones need the pole, then a mini breaker: flick its four levers on and clamp it to the pole. When the tip goes green, it is sealed. Go. The window waits.',
    rb1: 'Listen to me. That was not the fuse. Command says the whole line is dead from the radio base "Luch": the big concrete block out in the forest, past the villages. Five large breakers feed this post. Somebody switched them off, or something did.',
    rb2: 'Out of the side door, up the forest trail, and at the fork go straight on, down the middle path. Forget today\'s checks, this is the only job now. Every mini breaker first, then the large ones. Gas mask on outside the wire, take your torch and every round you have. Go.',
    kill1: 'Stand aside, let me show you this one. Count with me. Papers: everything wrong. Body: look at the eyes, the arms. Vitals: read the scanner. Eleven. Eight or more is red. KILL.',
    kill2: 'Draw the red mark on the folder, hand it through, and step back from the glass. The guards do the rest. You do not look away, and you do not hesitate. Hesitating is how posts go quiet.',
    kill3: 'Like that. It is not a person any more. Remember the count, not the face.',
    carry: 'Sokolov on the radio: the one with the red cut down its chest, I want that one. Lift it and carry it to the research lab across the road. I will meet you at the table.',
    dis1: 'Good, strap it down. Now watch. The red cut is where they start to open by themselves: we finish the job. Power on, then the saw.',
    dis2: 'See the black inside? That is not blood. Now the arm: three samples, one at a time, into the tubes.',
    dis3: 'Three. Pack the tubes into a box from the cabinet, seal it, and push it through the hatch. Command pays for every box.',
    dis4: 'That is all there is to it. From now on, every body with a red cut comes here, not to the dumpster. Every one.',
    tut: 'Lt. Sokolov'
  };
  const SPEAKER = {
    grid: 'Sector Command to Post 9. Your grid is dying with the generators. The Volkovo grid substation lies in the forest north-east of your east gate, follow the marked fork. Restore it: open the main gate, open the three turbine valves, throw the master switch. Command out.',
    gridDone: 'Sector Command: we read power on the Post 9 line. Good work. Your generators can rest.',
    raid: 'Post 9, movement at the tree line. A pack of six, coming for the wire!',
    boss: 'All posts: something very large is moving toward Post 9. Do not let it reach the guards.',
    mail: 'Post 9: the mail truck has dropped today\'s parcels inside the east mail gate. Sort them: lockers or contraband.',
    window: 'Post 9! A big one is going for your window. Drop the shutter, now!'
  };
  const CONTRABAND = ['Foreign currency', 'Western magazines', 'Firearms or ammunition', 'Radio transmitter', 'Unlabelled pills', 'Raw meat', 'Live animals', 'Maps of the exclusion zone', 'Cassette tapes', 'Photo cameras'];
  const CLEAN = ['Letters from home', 'Wool socks', 'Black tea', 'Rye bread', 'Family photographs', 'Soap', 'A knitted scarf', 'Chocolate', 'Approved newspaper', 'Sewing kit', 'Dried mushrooms', 'Boot polish'];
  const LOCKERS = ['Petrov', 'Ivanova', 'Smirnov', 'Kozlova', 'Popov', 'Vasilieva', 'Sokolov', 'Fedorov', 'Morozov', 'Volkova', 'Lebedev', 'Novikova', 'Pavlov', 'Orlova', 'Zaitsev'];
  // ten parcels on day 2 (six with contraband), seven to nine on later mail days
  function mailFor(seed, day) {
    const r = EP.RNG(EP.hash(seed, 'mail', day)), n = day === 2 ? 10 : day === 5 ? 12 : day === 10 ? 20 : r.int(7, 9), bad = day === 2 ? 6 : day === 5 ? 7 : day === 10 ? 13 : Math.round(n * r.range(0.35, 0.55));
    const flags = r.shuffle(Array.from({ length: n }, (_, i) => i < bad));
    return flags.map((cb, i) => {
      const items = r.shuffle(CLEAN).slice(0, r.int(1, 2));
      if (cb) items.splice(r.int(0, items.length), 0, r.pick(CONTRABAND));
      return { id: i, to: r.pick(LOCKERS), items, cb };
    });
  }

  // ---------- voices ----------
  let voices = [];
  let vMale = [], vFem = [];
  const FEM = /female|woman|zira|susan|samantha|karen|moira|tessa|victoria|fiona|hazel|libby|sonia|natasha|svetlana|milena|aria|jenny|emma|ava|michelle|catherine|serena|kate|joanna|salli|kimberly|amy|olivia|ana|elena|irina|daria|ekaterina|google uk english female|google us english/i;
  const MAL = /male|man\b|david|mark|daniel|alex|fred|george|ryan|pavel|guy|thomas|james|brian|eric|christopher|roger|steffan|dmitry|yuri|maxim|oliver|arthur|google uk english male|rishi|aaron|tom/i;
  function loadVoices() {
    try {
      const all = ((window.speechSynthesis && speechSynthesis.getVoices()) || []).filter((v) => /^en/i.test(v.lang));
      const score = (v) => (/natural|neural|online|premium|enhanced/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/en-GB|en-IE/i.test(v.lang) ? 1 : 0);
      voices = all.sort((a, b) => score(b) - score(a));
      vFem = voices.filter((v) => FEM.test(v.name) && !/\bmale\b/i.test(v.name.replace(/female/i, ''))); vMale = voices.filter((v) => !FEM.test(v.name) || /google uk english male/i.test(v.name));
      if (!voices.length) voices = (speechSynthesis.getVoices() || []);
    } catch (e) { voices = []; }
  }
  if (window.speechSynthesis) { loadVoices(); try { speechSynthesis.onvoiceschanged = loadVoices; } catch (e) { /* older browsers */ } }
  let speaking = null;
  // returns roughly how long the line takes, for the talking animation
  function say(text, voice, x, z) {
    const dur = Math.min(9, 0.7 + text.length * 0.058 / ((voice && voice.rate) || 1));
    const vol = x == null ? 1 : EP.clamp(1 - EP.dist2(x, z, EP.player.x, EP.player.z) / 22, 0, 1);
    if (vol <= 0.02) return dur;
    let spoke = false;
    try {
      if (window.speechSynthesis && voices.length && EP.audio.ready && EP.store.get('voices', true)) {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text);
        const pool = voice.sex === 'f' ? (vFem.length ? vFem : voices) : voice.sex === 'm' ? (vMale.length ? vMale : voices) : voices;
        // the best-sounding voices first; a little pitch and pace of their own, never cartoonish
        u.voice = pool[(voice.v || 0) % Math.min(pool.length, 3)]; u.pitch = EP.clamp(1 + ((voice.pitch || 1) - (voice.sex === 'f' ? 1.3 : 0.75)) * 0.3, 0.82, 1.18); u.rate = EP.clamp(0.93 + ((voice.rate || 1) - 1) * 0.35, 0.82, 1.05); if (voice.emo) { u.pitch = EP.clamp(u.pitch + (voice.emo.dp || 0), 0.7, 1.35); u.rate = EP.clamp(u.rate * (1 + (voice.emo.dr || 0)), 0.72, 1.25); } u.volume = vol * EP.store.get('vol', 0.7);
        speechSynthesis.speak(u); speaking = u; spoke = true;
      }
    } catch (e) { spoke = false; }
    if (!spoke && EP.audio.murmur) EP.audio.murmur(dur, (voice && voice.pitch) || 1, x, z);
    return dur;
  }
  function hush() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) { /* ignore */ } }

  function scripted(day, idx) { const d = SCRIPT[day]; return d && d[idx] ? d[idx] : null; }
  EP.story = { SCRIPT, scripted, compose, LT, SPEAKER, CONTRABAND, CLEAN, LOCKERS, mailFor, say, hush };
})(window.EP);
