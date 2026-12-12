/* What the people say when things happen to them: relief, fear, grief, begging, running.
   Each situation has a dozen or so lines; the person says one in their own voice, with the feeling in it
   (sad lines slower and lower, frightened ones quicker and higher), with a sob, a gasp or a sharp breath first.
   Browser speech is what there is to speak with: the voices are the most natural the browser offers, and the
   same person always gets the same one. */
(function (EP) {
  'use strict';
  const R = {};
  const L = {
    // let through
    pass: ['Oh, thank God. Thank you.', 'That\'s it? I can go? Thank you, thank you.', 'I knew it. I knew I was fine.', 'Bless you. You don\'t know what this means.', 'Finally. My feet are killing me.',
      'Thank you, comrade. I won\'t forget it.', 'I can breathe again. Thank you.', 'So I\'m clean. I told them I was clean.', 'Right. Right. I\'m going before you change your mind.',
      'Thank you. Look after yourself in there.', 'My daughter is waiting on the other side. Thank you.', 'I thought, for a moment, I thought... never mind. Thank you.'],
    // sent to the quarantine block
    quar: ['No. No, please, I\'m not sick.', 'Quarantine? For how long? Nobody comes out of there.', 'Please, check again, I\'m begging you.', 'My children are waiting for me. Please.',
      'I\'ve done nothing wrong. Nothing!', 'It\'s the cold, that\'s all, it\'s just the cold.', 'Oh God. Oh God, no.', 'Will somebody tell my wife where I am? Please?', 'I don\'t want to go in there. Please don\'t make me.',
      'You\'re making a mistake. You\'re making a mistake!', 'Fine. Fine. But I\'m not one of them.', 'How long? Just tell me how long.'],
    // marked for death at the window
    kill: ['No! No, wait, wait, please!', 'What does that mean? What does the red mean?', 'I\'m human! Look at me, I\'m human!', 'Please, I have a family. Please.',
      'You can\'t do this. You can\'t just do this!', 'Mama... I want my mama.', 'Don\'t touch me! Get your hands off me!', 'I\'ll go back. I\'ll turn around and go back, I swear.',
      'Please. I\'m begging you. Please.', 'I didn\'t do anything! I didn\'t do anything!', 'God forgive you. God forgive all of you.', 'Not like this. Please, not like this.'],
    // sat down in a cell
    cellin: ['It\'s cold in here.', 'How long do they keep you?', 'I can hear somebody crying in the next cell.', 'Somebody tell me what happens now.', 'I just want to go home.',
      'They\'ll let me out. They have to let me out.', 'Don\'t leave me here. Please.', 'Is anybody else in here? Hello?', 'I\'m fine. I\'m fine. I\'m fine.', 'This isn\'t right. This isn\'t right at all.',
      'Can I have some water? Please?', 'My hands won\'t stop shaking.'],
    // taken out of the cell, to be killed
    cull: ['Where are you taking me?', 'Am I going home? Tell me I\'m going home.', 'Why me? Why only me?', 'Is it the lab? Please, not the lab.', 'I\'m getting better, I swear I\'m getting better.',
      'You\'ve got that look. I know that look.', 'Please, just tell me the truth.', 'Wait, wait, I need to say goodbye to someone.', 'No. No, I\'m not going.', 'I can walk. You don\'t have to hold the gun like that.',
      'What did I do?', 'I\'ll be quiet. I\'ll be good. Just put me back.'],
    // walking to their death
    plead: ['Please. Please, I\'ll do anything.', 'I can feel it, you know. I know what\'s happening to me. But I\'m still me.', 'My name is still my name. Remember it.', 'Is it going to hurt?',
      'I don\'t want to die. I don\'t want to die.', 'Somebody, please!', 'I used to teach children to read. Did you know that?', 'You could let me go. Nobody would know.',
      'Just let me sit down for a second. Just one second.', 'Tell my brother I wasn\'t scared. Even if I was.', 'Please don\'t do this.', 'Oh God, oh God, oh God.'],
    // making a run for it
    escape: ['Screw this!', 'Screw this, I\'m not dying here!', 'No! Not today!', 'Get away from me!', 'I\'m out of here!', 'You\'ll have to catch me first!', 'Run! Just run!', 'Forget it! Forget all of you!'],
    // knocked down by the baton
    ko: ['Ugh...', 'Ah... no...', 'Please... don\'t...', 'Mm... my head...', 'Why...', 'Stop... please...'],
    // something has broken in, or something is at the glass
    fear: ['What was that? What was that noise?', 'They\'re inside! They\'re inside the wire!', 'Help! Somebody help us!', 'Oh God, it\'s one of them!', 'Don\'t let it in here, please!',
      'Lock the doors! Lock the doors!', 'I can hear it breathing.', 'It\'s coming this way!', 'Please, please, please.', 'We\'re going to die in here.', 'Shoot it! Why aren\'t you shooting it?', 'Get us out! Get us out of here!'],
    // a quiet word from a cell when someone walks past
    cellidle: ['Hey. Hey, you. Is it night yet?', 'I keep dreaming about my kitchen.', 'Do you know what they do with us?', 'I counted the tiles. Four hundred and twelve.', 'You look tired, guard.',
      'Will it rain tomorrow, do you think?', 'I\'m not one of them. You know I\'m not one of them.', 'Can you tell my mother I\'m alive?', 'I heard the woman next door stop talking last night.',
      'Please. A blanket. Anything.', 'How many days has it been?', 'I used to have a dog. He would hate it here.'],
    // a mutant comes for them, or they turn
    turn: ['Something\'s wrong. Something\'s wrong with me.', 'My eyes... what\'s happening to my eyes?', 'Get away from me. I don\'t know what I\'ll do.', 'It hurts. Everything hurts.']
  };
  // how the feeling sits in the voice: a pitch shift and a pace change, and what comes first
  const EMO = {
    pass: { dp: 0.04, dr: 0.02, pre: 'sigh' }, quar: { dp: -0.03, dr: -0.08, pre: 'sob' }, kill: { dp: 0.1, dr: 0.12, pre: 'gasp' }, cellin: { dp: -0.05, dr: -0.12, pre: 'sigh' },
    cull: { dp: 0.03, dr: -0.04, pre: 'gasp' }, plead: { dp: -0.04, dr: -0.1, pre: 'sob' }, escape: { dp: 0.05, dr: 0.16, pre: 'breath' }, ko: { dp: -0.12, dr: -0.2, pre: '' },
    fear: { dp: 0.12, dr: 0.14, pre: 'gasp' }, cellidle: { dp: -0.05, dr: -0.1, pre: '' }, turn: { dp: -0.08, dr: -0.06, pre: 'breath' }
  };
  const used = {};
  R.lineIdx = -1;
  R.line = (kind) => { const a = L[kind] || L.fear; const u = used[kind] = used[kind] || []; let i, n = 0; do { i = Math.floor(Math.random() * a.length); n++; } while (u.indexOf(i) >= 0 && n < 8); u.push(i); if (u.length > Math.min(6, a.length - 1)) u.shift(); R.lineIdx = i; return a[i]; };
  // one person speaks: their own voice, the feeling of the moment
  R.speak = (S, day, i, kind, x, z) => {
    if (!S) return 0;
    const v = EP.visitors.generate(S.seed, day, i), e = EMO[kind] || {}, text = R.line(kind);
    const voice = Object.assign({}, v.voice, { emo: e });
    const pre = e.pre, A = EP.audio;
    if (pre === 'sob' && A.sob) A.sob(x, z, voice.sex === 'f'); else if (pre === 'gasp' && A.gasp) A.gasp(x, z, voice.sex === 'f'); else if (pre === 'breath' && A.gasp) A.gasp(x, z, voice.sex === 'f', 1);
    /* recorded human voices (four speakers, two men and two women); the browser's speech only if a clip will not load */
    const k = L[kind] ? kind : 'fear', li = R.lineIdx, sp = (voice.sex === 'f' ? 'f' : 'm') + (1 + ((voice.v || 0) + day + i) % 2);
    let dur = Math.min(6, 0.8 + text.length * 0.065);
    if (EP.audio.clip && li >= 0 && EP.store.get('voices', true)) {
      EP.audio.clip('voices/' + sp + '_' + k + '_' + li + '.mp3', x, z, 1).then((d) => { const m = EP.director.modelOf && EP.director.modelOf(day, i); if (m && m.userData) m.userData.talkT = d; }).catch(() => EP.story.say(text, voice, x, z));
    } else dur = EP.story.say(text, voice, x, z);
    const m = EP.director.modelOf && EP.director.modelOf(day, i); if (m && m.userData) m.userData.talkT = dur;
    return dur;
  };
  R.LINES = L;
  EP.react = R;
})(window.EP);
