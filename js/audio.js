/* Procedural audio: every sound is synthesized with WebAudio, no files */
(function (EP) {
  'use strict';
  let ctx = null, master = null, sfxBus = null, ambBus = null, noiseBuf = null;
  let listener = { x: 0, z: 0, yaw: 0 };
  let volume = EP.store.get('vol', 0.7);
  const amb = {};
  let geigerTimer = 0, geigerRate = 0, heartTimer = 0, heartRate = 0;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; return; }
    master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
    setTimeout(() => { if (ctx && !shotBufs) shotBufs = makeShotBufs(); }, 800);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    comp.connect(master);
    sfxBus = ctx.createGain(); sfxBus.connect(comp);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.8; ambBus.connect(comp);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    buildAmbience();
  }
  function setVolume(v) { volume = v; EP.store.set('vol', v); if (master) master.gain.value = v; }

  function noise(dur, loop) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = !!loop;
    s.loopStart = Math.random(); s.loopEnd = s.loopStart + 0.9;
    return s;
  }
  function env(g, t, a, peak, dcy, sus, rel) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(sus, 0.0001), t + a + dcy);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy + rel);
  }
  // spatial helper: returns a node chain endpoint to connect sources into
  function spatial(x, z, base, maxD) {
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const g = ctx.createGain();
    let vol = base, pan = 0;
    if (x != null) {
      const dx = x - listener.x, dz = z - listener.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      vol = base * EP.clamp(1 - d / (maxD || 45), 0, 1) ** 1.6;
      const ang = Math.atan2(dx, -dz) - (-listener.yaw);
      pan = EP.clamp(Math.sin(ang), -1, 1) * 0.85;
    }
    g.gain.value = vol;
    if (p) { p.pan.value = pan; g.connect(p); p.connect(sfxBus); } else g.connect(sfxBus);
    return { node: g, vol };
  }

  // ---------- recorded voice clips (the citizens' lines): fetched once, decoded, played where the person stands ----------
  const clipCache = new Map();
  function clip(url, x, z, vol) {
    if (!ctx) return Promise.reject(new Error('no audio'));
    const play = (buf) => { const sp = spatial(x, z, vol || 1, 28); if (sp.vol <= 0.01) return buf.duration; const src = ctx.createBufferSource(); src.buffer = buf; src.connect(sp.node); src.start(); return buf.duration; };
    const c = clipCache.get(url);
    if (c && c.buf) return Promise.resolve(play(c.buf));
    if (c && c.fail) return Promise.reject(new Error('missing'));
    if (c && c.p) return c.p.then(play);
    const p = fetch(url).then((r) => { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
      .then((ab) => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)))
      .then((buf) => { clipCache.set(url, { buf }); return buf; }, (e) => { clipCache.set(url, { fail: 1 }); throw e; });
    clipCache.set(url, { p });
    return p.then(play);
  }
  function preloadClip(url) { if (!ctx || clipCache.has(url)) return; clip(url, 0, 0, 0).catch(() => {}); }

  // ---------- ambience ----------
  function buildAmbience() {
    // wind: band-passed noise with slow wobble
    const w = noise(0, true), wf = ctx.createBiquadFilter(), wg = ctx.createGain();
    wf.type = 'bandpass'; wf.frequency.value = 400; wf.Q.value = 0.6; wg.gain.value = 0.0;
    w.connect(wf); wf.connect(wg); wg.connect(ambBus); w.start();
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 220;
    lfo.connect(lg); lg.connect(wf.frequency); lfo.start();
    amb.wind = wg;
    // rain: high passed noise
    const r = noise(0, true), rf = ctx.createBiquadFilter(), rg = ctx.createGain();
    rf.type = 'highpass'; rf.frequency.value = 2500; rg.gain.value = 0;
    r.connect(rf); rf.connect(rg); rg.connect(ambBus); r.start();
    amb.rain = rg;
    // drone: two detuned low saws through lowpass
    const dg = ctx.createGain(); dg.gain.value = 0; const df = ctx.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 180;
    [43.6, 44.1, 65.4].forEach((f) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(df); o.start(); });
    df.connect(dg); dg.connect(ambBus); amb.drone = dg; amb.droneF = df;
    // generator hum
    const go = ctx.createOscillator(), gg = ctx.createGain(), gf = ctx.createBiquadFilter();
    go.type = 'square'; go.frequency.value = 50; gf.type = 'lowpass'; gf.frequency.value = 140; gg.gain.value = 0;
    go.connect(gf); gf.connect(gg); gg.connect(sfxBus); go.start(); amb.gen = gg;
    // electrical buzz of floodlights
    const bo = ctx.createOscillator(), bg = ctx.createGain(); bo.type = 'sawtooth'; bo.frequency.value = 120; bg.gain.value = 0;
    const bf = ctx.createBiquadFilter(); bf.type = 'bandpass'; bf.frequency.value = 2400; bf.Q.value = 8;
    bo.connect(bf); bf.connect(bg); bg.connect(ambBus); bo.start(); amb.buzz = bg;
    // radio static for tuning, plus a carrier tone that rises out of the noise near the signal
    const sn = noise(0, true), sf = ctx.createBiquadFilter(), sg = ctx.createGain(); sf.type = 'bandpass'; sf.frequency.value = 2200; sf.Q.value = 0.5; sg.gain.value = 0;
    sn.connect(sf); sf.connect(sg); sg.connect(sfxBus); sn.start(); amb.stat = sg;
    const co = ctx.createOscillator(), cg = ctx.createGain(); co.type = 'sine'; co.frequency.value = 880; cg.gain.value = 0;
    const cl = ctx.createOscillator(), clg = ctx.createGain(); cl.frequency.value = 3; clg.gain.value = 60; cl.connect(clg); clg.connect(co.frequency); cl.start();
    co.connect(cg); cg.connect(sfxBus); co.start(); amb.carrier = cg;
  }
  function setStatic(noiseV, toneV) { if (!ctx) return; const t = ctx.currentTime; amb.stat.gain.setTargetAtTime(noiseV * 0.18, t, 0.05); amb.carrier.gain.setTargetAtTime(toneV * 0.06, t, 0.05); }
  function setAmbience(o) {
    if (!ctx) return;
    const t = ctx.currentTime + 0.05;
    if (o.wind != null) amb.wind.gain.setTargetAtTime(o.wind * 0.35, t, 1.2);
    if (o.rain != null) amb.rain.gain.setTargetAtTime(o.rain * 0.12, t, 1.2);
    if (o.drone != null) amb.drone.gain.setTargetAtTime(o.drone * 0.09, t, 2);
    if (o.droneCut != null) amb.droneF.frequency.setTargetAtTime(o.droneCut, t, 1);
    if (o.gen != null) amb.gen.gain.setTargetAtTime(o.gen * 0.05, t, 0.3);
    if (o.buzz != null) amb.buzz.gain.setTargetAtTime(o.buzz * 0.012, t, 0.3);
  }

  // ---------- one-shots ----------
  // gunshot: a sharp supersonic crack, the muzzle blast, a low boom, a rolling echo off the forest,
  // and for your own gun the slide, pump or bolt working afterwards
  // a rifle shot as a microphone hears it outdoors: a supersonic crack, a clipped, saturated muzzle blast,
  // a chest-deep thump, then the report slapping back off the buildings and rolling away into the trees
  let shaper = null;
  // a rifle report rendered once into sample buffers (three takes), then played back per shot: a hard
  // clipped muzzle blast, a deep body, and the crack rolling back off the buildings and the forest
  let shotBufs = null;
  function makeShotBufs() {
    const sr = ctx.sampleRate, out = [];
    for (let v = 0; v < 3; v++) {
      const len = Math.floor(sr * 1.8), b = ctx.createBuffer(2, len, sr);
      const dry = new Float32Array(len); let lp1 = 0, lp2 = 0, seedN = 12345 + v * 777;
      const rnd = () => { seedN = (seedN * 1103515245 + 12345) & 0x7fffffff; return seedN / 0x3fffffff - 1; };
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        // blast: white noise, opened bright and closing fast, hard-clipped like an overloaded mic
        const cut = 0.15 + 0.85 * Math.exp(-t / 0.012); lp1 += (rnd() - lp1) * cut; lp2 += (lp1 - lp2) * cut;
        const atk = Math.min(1, t / 0.0004), blast = lp2 * atk * (Math.exp(-t / 0.016) * 1.0 + Math.exp(-t / 0.09) * 0.22);
        // body: the low thump of the expanding gas
        const f = 45 + 95 * Math.exp(-t / 0.03), body = Math.sin(2 * Math.PI * (45 * t + 95 * 0.03 * (1 - Math.exp(-t / 0.03)))) * Math.exp(-t / 0.07) * atk * 0.9;
        void f;
        dry[i] = Math.tanh((blast * 3.2 + body) * 2.2) * 0.85;
      }
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch); let lpE = 0, lpT = 0;
        for (let i = 0; i < len; i++) {
          const t = i / sr; let x = dry[i];
          // echoes: the booth and barracks, then the tree line, each duller and later per channel
          [[0.085 + ch * 0.011, 0.38], [0.21 + ch * 0.017, 0.24], [0.43 + ch * 0.02, 0.14], [0.78 + ch * 0.03, 0.08]].forEach(([dl, g]) => { const j = i - Math.floor(dl * sr); if (j >= 0) x += dry[j] * g; });
          lpE += (x - lpE) * (t < 0.06 ? 1 : 0.35);
          // the long rumble rolling through the forest
          lpT += (rnd() - lpT) * 0.02; const tail = lpT * Math.exp(-t / 0.45) * (t > 0.02 ? 1 : t / 0.02) * 0.9;
          d[i] = EP.clamp(lpE + tail, -1, 1);
        }
      }
      out.push(b);
    }
    return out;
  }
  function rifleShot(x, z) {
    if (!ctx) return; if (!shotBufs) shotBufs = makeShotBufs();
    const t = ctx.currentTime, sp = spatial(x, z, 1.15, 260);
    const far = x != null ? EP.clamp(Math.hypot(x - listener.x, z - listener.z) / 80, 0, 1) : 0;
    const src = ctx.createBufferSource(); src.buffer = shotBufs[Math.floor(Math.random() * 3)]; src.playbackRate.value = 0.93 + Math.random() * 0.12;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 16000 - far * 12500; // distance dulls the crack
    const g = ctx.createGain(); g.gain.value = 1.1 - far * 0.35;
    src.connect(f); f.connect(g); g.connect(sp.node); src.start(t);
    if (far > 0.3) { const wet = ctx.createGain(); wet.gain.value = sp.vol * far * 0.6; g.connect(wet); wet.connect(verb()); }
  }
  function shot(kind, x, z, mech) {
    if (!ctx) return; const t = ctx.currentTime;
    const big = kind === 'rifle' ? 1.0 : kind === 'shotgun' ? 1.15 : 0.8;
    const sp = spatial(x, z, big, 160);
    const far = x != null ? EP.clamp(Math.hypot(x - listener.x, z - listener.z) / 60, 0, 1) : 0;
    // crack
    const c = noise(), cf = ctx.createBiquadFilter(), cg = ctx.createGain(); cf.type = 'highpass'; cf.frequency.value = 1800;
    c.connect(cf); cf.connect(cg); cg.connect(sp.node); env(cg, t, 0.0005, 1.4 * (1 - far * 0.8), 0.008, 0.05, 0.03); c.start(t); c.stop(t + 0.1);
    // blast
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass';
    f.frequency.setValueAtTime((kind === 'shotgun' ? 3200 : 5200) * (1 - far * 0.6), t); f.frequency.exponentialRampToValueAtTime(220, t + 0.3);
    n.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.001, 1.3, 0.05, 0.3, kind === 'pistol' ? 0.35 : 0.6); n.start(t); n.stop(t + 1.2);
    // boom
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(kind === 'shotgun' ? 85 : kind === 'rifle' ? 110 : 150, t); o.frequency.exponentialRampToValueAtTime(32, t + 0.25);
    o.connect(og); og.connect(sp.node); env(og, t, 0.001, 1.1, 0.09, 0.12, 0.25); o.start(t); o.stop(t + 0.6);
    // echo tail
    [0.16, 0.34, 0.6].forEach((d, i) => {
      const e = noise(), ef = ctx.createBiquadFilter(), eg = ctx.createGain(); ef.type = 'lowpass'; ef.frequency.value = 900 - i * 220;
      e.connect(ef); ef.connect(eg); eg.connect(sp.node); env(eg, t + d, 0.01, 0.35 / (i + 1.4), 0.08, 0.06, 0.5); e.start(t + d); e.stop(t + d + 1);
    });
    if (mech) {
      if (kind === 'pistol') setTimeout(() => click(2600, 0.06, 0.008), 60);
      else if (kind === 'shotgun') { setTimeout(() => { click(700, 0.16, 0.03); thud(null, null, 0.15); }, 380); setTimeout(() => click(1100, 0.18, 0.02), 560); }
      else if (kind === 'rifle') { setTimeout(() => click(900, 0.14, 0.02), 520); setTimeout(() => click(1300, 0.16, 0.02), 720); setTimeout(() => click(600, 0.1, 0.02), 980); }
    }
  }
  // steel on bone: the melee hit is a hard metallic clank with a dull thud under it
  function clank(x, z, vol) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, vol || 0.9, 45);
    [412, 1083, 1771, 2590, 3320].forEach((fq, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = fq * (0.96 + Math.random() * 0.08);
      o.connect(g); g.connect(sp.node); env(g, t, 0.0008, 0.45 / (i + 1), 0.02, 0.04, 0.18 + 0.25 / (i + 1)); o.start(t); o.stop(t + 0.7);
    });
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 3800; f.Q.value = 1.2;
    n.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.0005, 0.9, 0.015, 0.02, 0.06); n.start(t); n.stop(t + 0.2);
    thud(x, z, (vol || 0.9) * 0.7);
  }
  // the door buzzer: a harsh mains buzz for a second
  function buzz(x, z) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.5, 40);
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 100; o2.type = 'square'; o2.frequency.value = 150.5; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.5;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(sp.node);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.02); g.gain.setValueAtTime(0.5, t + 0.95); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
    o.start(t); o2.start(t); o.stop(t + 1.1); o2.stop(t + 1.1);
  }
  // a big knife switch thrown home: spring, clack, relay, then the hum of the panel
  function bigSwitch(on) {
    if (!ctx) return; const t = ctx.currentTime;
    click(on ? 520 : 380, 0.25, 0.015); setTimeout(() => { thud(null, null, 0.55); click(2200, 0.2, 0.006); }, 70);
    if (on) setTimeout(() => { click(1500, 0.12, 0.004); click(3000, 0.06, 0.003); }, 190);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = 50; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400;
    o.connect(f); f.connect(g); g.connect(sfxBus); env(g, t + 0.2, 0.05, on ? 0.08 : 0.03, 0.3, 0.02, 0.6); o.start(t + 0.2); o.stop(t + 1.4);
  }
  // the bunker hatch: a wheel spun, a heavy lid
  function hatch() { if (!ctx) return; [0, 140, 280].forEach((d) => setTimeout(() => click(300 + Math.random() * 200, 0.12, 0.02), d)); setTimeout(() => { metal(null, null, 0.5); thud(null, null, 0.9); }, 480); }
  function click(freq, vol, dur) {
    if (!ctx) return; const t = ctx.currentTime;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = Math.min(freq || 900, 950);
    o.connect(g); g.connect(sfxBus); env(g, t, 0.001, vol || 0.15, dur || 0.02, 0.001, 0.02); o.start(t); o.stop(t + 0.1);
  }
  function reload() { click(900, 0.15); setTimeout(() => click(600, 0.18, 0.03), 350); setTimeout(() => click(1300, 0.2), 900); }
  function empty() { click(2400, 0.1, 0.01); }
  function metal(x, z, vol) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, vol || 0.6, 50);
    [523, 811, 1307, 1789].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f * (0.97 + Math.random() * 0.06);
      o.connect(g); g.connect(sp.node); env(g, t, 0.002, 0.25 / (i + 1), 0.05, 0.05, 0.5 + Math.random() * 0.3); o.start(t); o.stop(t + 1.2);
    });
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 3000;
    n.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.001, 0.3, 0.05, 0.01, 0.15); n.start(t); n.stop(t + 0.4);
  }
  // a shared hall reverb: the long, flat, empty-room tail that makes a door sound like it is in a big quiet building
  let verbNode = null;
  function verb() {
    if (verbNode) return verbNode;
    const len = Math.floor(ctx.sampleRate * 1.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const t = i / len; lp += ((Math.random() * 2 - 1) - lp) * 0.22; d[i] = lp * Math.pow(1 - t, 3.2) * (i < 300 ? i / 300 : 1); } }
    verbNode = ctx.createConvolver(); verbNode.buffer = ir; const g = ctx.createGain(); g.gain.value = 0.9; verbNode.connect(g); g.connect(sfxBus);
    return verbNode;
  }
  // a short filtered noise burst: the building block of latches, clicks and handles
  function nz(t, dest, freq, q, vol, dur, type) {
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    n.connect(f); f.connect(g); g.connect(dest); env(g, t, 0.0006, vol, dur, 0.0001, dur * 0.8); n.start(t); n.stop(t + dur * 2 + 0.05);
  }
  function tone(t, dest, f0, f1, vol, a, dur, type) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    o.connect(g); g.connect(dest); env(g, t, a, vol, dur * 0.4, vol * 0.2, dur * 0.6); o.start(t); o.stop(t + dur + 0.1);
  }
  // doors: a heavy, deep, slightly hollow door in a big empty building. The handle turns with a springy
  // click, the latch lets go, the leaf swings with a soft air push and settles; closing lands with a deep
  // padded thump, a crisp double latch and a long quiet tail.
  function door(x, z, open) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.75, 32);
    const wet = ctx.createGain(); wet.gain.value = sp.vol * 0.55; wet.connect(verb());
    const out = ctx.createGain(); out.gain.value = 1; out.connect(sp.node); out.connect(wet);
    if (open) {
      nz(t, out, 2600, 3, 0.35, 0.018); nz(t + 0.03, out, 1700, 4, 0.25, 0.02);              // the handle goes down
      tone(t + 0.09, out, 340, 210, 0.22, 0.002, 0.07, 'triangle'); nz(t + 0.09, out, 4200, 2, 0.4, 0.012); // latch springs back
      const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(260, t + 0.12); f.frequency.linearRampToValueAtTime(700, t + 0.5);
      n.connect(f); f.connect(g); g.connect(out); g.gain.setValueAtTime(0.0001, t + 0.12); g.gain.exponentialRampToValueAtTime(0.32, t + 0.32); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85); n.start(t + 0.12); n.stop(t + 0.9);
      tone(t + 0.15, out, 118, 92, 0.12, 0.08, 0.45, 'sine');                                      // a soft low groan from the hinge
      tone(t + 0.7, out, 70, 48, 0.3, 0.004, 0.18, 'sine'); nz(t + 0.7, out, 500, 1.2, 0.18, 0.04, 'lowpass'); // settles against the stop
    } else {
      const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.setValueAtTime(500, t); f.frequency.linearRampToValueAtTime(220, t + 0.35);
      n.connect(f); f.connect(g); g.connect(out); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.28, t + 0.22); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4); n.start(t); n.stop(t + 0.45);
      const T = t + 0.36;
      tone(T, out, 96, 38, 1.0, 0.002, 0.32, 'sine'); tone(T, out, 190, 120, 0.35, 0.002, 0.12, 'triangle'); // the deep padded thump
      nz(T, out, 900, 1, 0.6, 0.05, 'lowpass'); nz(T + 0.004, out, 3200, 2.5, 0.45, 0.015);
      nz(T + 0.07, out, 2400, 5, 0.32, 0.012); tone(T + 0.07, out, 620, 400, 0.12, 0.001, 0.04, 'triangle'); // click-clack of the latch
      nz(T + 0.12, out, 3400, 5, 0.22, 0.01);
    }
  }
  // a steel cabinet door (breaker boxes): a sprung latch, a short steel squeal, the thin panel wobbling
  function cabinet(x, z, open) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.7, 26);
    const wet = ctx.createGain(); wet.gain.value = sp.vol * 0.35; wet.connect(verb()); const out = ctx.createGain(); out.connect(sp.node); out.connect(wet);
    nz(t, out, 3800, 4, 0.45, 0.01); tone(t, out, 1650, 1250, 0.12, 0.001, 0.05, 'triangle');
    if (open) {
      const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(820, t + 0.05); o.frequency.linearRampToValueAtTime(1180, t + 0.38);
      lfo.frequency.value = 31; lg.gain.value = 40; lfo.connect(lg); lg.connect(o.frequency); const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = 6;
      o.connect(f); f.connect(g); g.connect(out); g.gain.setValueAtTime(0.0001, t + 0.05); g.gain.exponentialRampToValueAtTime(0.07, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42); o.start(t + 0.05); lfo.start(t + 0.05); o.stop(t + 0.5); lfo.stop(t + 0.5);
      [0.34, 0.52].forEach((d, k) => { tone(t + d, out, 142 - k * 20, 120 - k * 20, 0.16 / (k + 1), 0.002, 0.3, 'triangle'); });
    } else {
      tone(t + 0.02, out, 210, 140, 0.4, 0.001, 0.22, 'triangle'); nz(t + 0.02, out, 1200, 1, 0.5, 0.04, 'lowpass');
      [523, 811, 1307].forEach((fq, i) => tone(t + 0.02, out, fq, fq * 0.98, 0.09 / (i + 1), 0.001, 0.5, 'triangle'));
      nz(t + 0.09, out, 3000, 5, 0.3, 0.01);
    }
  }
  // a chunky lever: spring tension creaking up, a hard over-centre snap, a relay clack and an electrical hum
  function lever(x, z, on) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.8, 26); const out = ctx.createGain(); out.connect(sp.node);
    const wet = ctx.createGain(); wet.gain.value = sp.vol * 0.3; wet.connect(verb()); out.connect(wet);
    for (let k = 0; k < 4; k++) nz(t + k * 0.035, out, 1800 + k * 300, 8, 0.06 + k * 0.03, 0.012);
    const T = t + 0.16;
    tone(T, out, on ? 150 : 120, 60, 0.7, 0.001, 0.16, 'sine'); nz(T, out, 2600, 2, 0.6, 0.014); tone(T, out, 900, 700, 0.18, 0.001, 0.05, 'square');
    nz(T + 0.05, out, 4800, 6, 0.22, 0.008); tone(T + 0.06, out, 260, 180, 0.15, 0.001, 0.12, 'triangle');
    if (on) { const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = 50; f.type = 'lowpass'; f.frequency.value = 320; o.connect(f); f.connect(g); g.connect(out); env(g, T + 0.08, 0.06, 0.07, 0.3, 0.03, 0.7); o.start(T + 0.08); o.stop(T + 1.3); nz(T + 0.1, out, 6000, 1, 0.12, 0.05, 'highpass'); }
  }
  // the lab machines
  function saw(x, z, dur) { // a bone saw spinning up, biting and spinning down
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.55, 30); dur = dur || 3;
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth'; o2.type = 'square';
    o.frequency.setValueAtTime(60, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.6); o.frequency.setValueAtTime(420, t + dur - 0.6); o.frequency.exponentialRampToValueAtTime(70, t + dur);
    o2.frequency.setValueAtTime(61, t); o2.frequency.exponentialRampToValueAtTime(427, t + 0.6); o2.frequency.setValueAtTime(427, t + dur - 0.6); o2.frequency.exponentialRampToValueAtTime(71, t + dur);
    f.type = 'bandpass'; f.frequency.value = 1400; f.Q.value = 1.2; o.connect(f); o2.connect(f); f.connect(g); g.connect(sp.node);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.5); g.gain.setValueAtTime(0.22, t + dur - 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.start(t); o2.start(t); o.stop(t + dur + 0.1); o2.stop(t + dur + 0.1);
    const n = noise(true), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); nf.type = 'bandpass'; nf.frequency.value = 2600; nf.Q.value = 2; n.connect(nf); nf.connect(ng); ng.connect(sp.node);
    ng.gain.setValueAtTime(0.0001, t); ng.gain.setValueAtTime(0.0001, t + 0.8); ng.gain.exponentialRampToValueAtTime(0.16, t + 1.0); ng.gain.setValueAtTime(0.16, t + dur - 0.8); ng.gain.exponentialRampToValueAtTime(0.0001, t + dur - 0.5); n.start(t); n.stop(t + dur);
  }
  function squelch(x, z) { // wet tissue lifted out
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.6, 22);
    for (let k = 0; k < 3; k++) { const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 7; f.frequency.setValueAtTime(300 + k * 120, t + k * 0.07); f.frequency.exponentialRampToValueAtTime(1200 + k * 300, t + k * 0.07 + 0.12); n.connect(f); f.connect(g); g.connect(sp.node); env(g, t + k * 0.07, 0.005, 0.5, 0.06, 0.02, 0.08); n.start(t + k * 0.07); n.stop(t + k * 0.07 + 0.3); }
  }
  function glassClink(x, z, pitch) { // a tube dropping into a rack or a box
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.5, 22); const p = pitch || 1;
    [2400, 3870, 5320].forEach((fq, i) => tone(t, sp.node, fq * p, fq * p * 0.995, 0.14 / (i + 1), 0.0005, 0.35 + 0.2 / (i + 1), 'sine')); nz(t, sp.node, 6000, 2, 0.15, 0.006);
  }
  function pump(x, z) { // a peristaltic pump filling a tube: a quick rhythmic chug with a rising bubble
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.5, 22);
    for (let k = 0; k < 6; k++) { tone(t + k * 0.11, sp.node, 180, 120, 0.18, 0.003, 0.06, 'triangle'); nz(t + k * 0.11, sp.node, 900, 3, 0.08, 0.02); }
    tone(t + 0.1, sp.node, 300, 900, 0.05, 0.05, 0.6, 'sine');
  }
  function conveyor(x, z, dur) { // motor whine, rollers rattling
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.5, 26); dur = dur || 2;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(80, t); o.frequency.linearRampToValueAtTime(140, t + 0.4); o.frequency.setValueAtTime(140, t + dur - 0.3); o.frequency.linearRampToValueAtTime(60, t + dur);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; o.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.2, 0.12, 0.2, 0.1, dur - 0.3); o.start(t); o.stop(t + dur + 0.2);
    for (let k = 0; k < dur * 14; k++) nz(t + k / 14, sp.node, 1400 + (k % 3) * 300, 6, 0.05, 0.01);
  }
  function hiss(x, z) { // pneumatic seal
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.5, 22); const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 3500;
    n.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.01, 0.35, 0.15, 0.08, 0.35); n.start(t); n.stop(t + 0.7);
  }
  function chime() { // a two-note "accepted" tone
    if (!ctx) return; const t = ctx.currentTime; [[880, 0], [1318, 0.14]].forEach(([fq, d]) => tone(t + d, sfxBus, fq, fq, 0.12, 0.004, 0.6, 'sine'));
  }
  function thud(x, z, vol) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, vol || 0.6, 40);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.15);
    o.connect(g); g.connect(sp.node); env(g, t, 0.002, 0.9, 0.05, 0.1, 0.18); o.start(t); o.stop(t + 0.4);
    const n = noise(), f = ctx.createBiquadFilter(), ng = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 700;
    n.connect(f); f.connect(ng); ng.connect(sp.node); env(ng, t, 0.001, 0.4, 0.03, 0.02, 0.1); n.start(t); n.stop(t + 0.3);
  }
  // the mega mutant's footfall: a deep boom with a rumble under it, heard a long way off
  function footfall(x, z, vol) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, vol || 0.8, 80);
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(72, t); o.frequency.exponentialRampToValueAtTime(26, t + 0.35);
    o.connect(g); g.connect(sp.node); env(g, t, 0.003, 1.0, 0.08, 0.25, 0.4); o.start(t); o.stop(t + 0.8);
    const n = noise(), f = ctx.createBiquadFilter(), ng = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 240;
    n.connect(f); f.connect(ng); ng.connect(sp.node); env(ng, t, 0.002, 0.8, 0.1, 0.2, 0.35); n.start(t); n.stop(t + 0.7);
  }
  // a caught breath before a frightened line, and the shaky in-breaths of someone crying
  function gasp(x, z, f, soft) {
    if (!ctx) return; const t = ctx.currentTime, sp = spatial(x, z, soft ? 0.25 : 0.45, 20);
    const n = noise(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(f ? 1100 : 750, t); bp.frequency.linearRampToValueAtTime(f ? 2000 : 1400, t + 0.3);
    n.connect(bp); bp.connect(g); g.connect(sp.node); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(soft ? 0.3 : 0.6, t + 0.12); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
    n.start(t); n.stop(t + 0.4);
  }
  function sob(x, z, f) {
    if (!ctx) return; const t0 = ctx.currentTime, sp = spatial(x, z, 0.4, 18);
    [0, 0.17, 0.31, 0.62].forEach((dt, k) => {
      const t = t0 + dt, n = noise(), bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = 'bandpass'; bp.Q.value = 2; bp.frequency.value = (f ? 1300 : 850) + k * 60;
      n.connect(bp); bp.connect(g); g.connect(sp.node); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(k === 3 ? 0.25 : 0.45, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + (k === 3 ? 0.4 : 0.12));
      n.start(t); n.stop(t + 0.45);
      const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f ? 330 : 190, t); o.frequency.exponentialRampToValueAtTime(f ? 260 : 150, t + 0.12);
      o.connect(og); og.connect(sp.node); og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.06, t + 0.03); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.14); o.start(t); o.stop(t + 0.16);
    });
  }
  function stamp() { thud(null, null, 0.9); setTimeout(() => click(300, 0.1, 0.03), 60); }
  // the forest: a far-off two-note whistle with nobody there, and slow wood-on-wood knocks deep in the trees
  function whistle(x, z) {
    if (!ctx) return; const t = ctx.currentTime, sp = spatial(x, z, 0.3, 95);
    const wet = ctx.createGain(); wet.gain.value = sp.vol * 1.2; wet.connect(verb()); const o = ctx.createGain(); o.gain.value = 1; o.connect(sp.node); o.connect(wet);
    tone(t, o, 1520, 1490, 0.16, 0.06, 0.5, 'sine'); tone(t + 0.62, o, 1210, 1020, 0.15, 0.06, 0.85, 'sine');
  }
  function woodKnock(x, z, n) {
    if (!ctx) return; const t = ctx.currentTime, sp = spatial(x, z, 0.55, 90);
    const wet = ctx.createGain(); wet.gain.value = sp.vol * 1.1; wet.connect(verb()); const o = ctx.createGain(); o.gain.value = 1; o.connect(sp.node); o.connect(wet);
    for (let k = 0; k < (n || 3); k++) { const tk = t + k * (0.55 + Math.random() * 0.25); tone(tk, o, 210, 120, 0.5, 0.001, 0.09, 'triangle'); nz(tk, o, 900, 3, 0.35, 0.03); }
  }
  function knock(x, z) { [0, 260, 520].forEach((d) => setTimeout(() => thud(x, z, 0.9), d)); }
  function step(run, surface) {
    if (!ctx) return; const t = ctx.currentTime;
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = surface === 'wood' ? 'bandpass' : 'lowpass'; f.frequency.value = surface === 'wood' ? 500 : 900 + Math.random() * 300; f.Q.value = 1.2;
    n.connect(f); f.connect(g); g.connect(sfxBus); env(g, t, 0.003, run ? 0.16 : 0.09, 0.04, 0.01, 0.07); n.start(t); n.stop(t + 0.2);
  }
  // the changed: a wet, rattling throat. Noise through moving vocal formants, a ragged low voice
  // with jitter, a gurgle on top, and a choked click at the end
  function growl(x, z, pitch, vol, len) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, vol || 0.7, 55); if (sp.vol < 0.01) return;
    const p = pitch || 70; len = (len || 1.1) * (0.8 + Math.random() * 0.5);
    const out = ctx.createGain(); out.connect(sp.node); env(out, t, 0.06, 0.9, len * 0.45, 0.35, len * 0.55);
    // voice: a sawtooth that wanders and breaks
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(p * 1.1, t); o.frequency.linearRampToValueAtTime(p * 0.75, t + len * 0.6); o.frequency.linearRampToValueAtTime(p * 0.95, t + len);
    const jit = ctx.createOscillator(), jg = ctx.createGain(); jit.type = 'square'; jit.frequency.value = 7 + Math.random() * 6; jg.gain.value = p * 0.25; jit.connect(jg); jg.connect(o.frequency);
    // vocal fry: amplitude chopped at a ragged rate
    const fry = ctx.createGain(), fl = ctx.createOscillator(), flg = ctx.createGain(); fl.type = 'square'; fl.frequency.value = 24 + Math.random() * 16; flg.gain.value = 0.5; fry.gain.value = 0.5; fl.connect(flg); flg.connect(fry.gain);
    // two formants that slide like a jaw opening and closing
    const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f2.type = 'bandpass'; f1.Q.value = 6; f2.Q.value = 8;
    f1.frequency.setValueAtTime(420, t); f1.frequency.linearRampToValueAtTime(700, t + len * 0.4); f1.frequency.linearRampToValueAtTime(320, t + len);
    f2.frequency.setValueAtTime(1100, t); f2.frequency.linearRampToValueAtTime(1500, t + len * 0.5); f2.frequency.linearRampToValueAtTime(900, t + len);
    const n = noise(), ng = ctx.createGain(); ng.gain.value = 0.6;
    o.connect(fry); n.connect(ng); ng.connect(fry); fry.connect(f1); fry.connect(f2);
    const g1 = ctx.createGain(), g2 = ctx.createGain(); g1.gain.value = 1.4; g2.gain.value = 0.7; f1.connect(g1); f2.connect(g2); g1.connect(out); g2.connect(out);
    // a low chest rumble under it
    const lo = ctx.createOscillator(), lof = ctx.createBiquadFilter(), log = ctx.createGain(); lo.type = 'sawtooth'; lo.frequency.value = p * 0.5; lof.type = 'lowpass'; lof.frequency.value = 160; log.gain.value = 0.7; lo.connect(lof); lof.connect(log); log.connect(out);
    [o, jit, fl, lo].forEach((q) => { q.start(t); q.stop(t + len + 0.3); }); n.start(t); n.stop(t + len + 0.3);
    // gurgle and a choked click at the end
    setTimeout(() => { if (!ctx) return; const t2 = ctx.currentTime, gn = noise(), gf = ctx.createBiquadFilter(), gg = ctx.createGain(); gf.type = 'bandpass'; gf.frequency.value = 260; gf.Q.value = 3; gn.connect(gf); gf.connect(gg); gg.connect(sp.node); env(gg, t2, 0.01, 0.5, 0.08, 0.2, 0.2); gn.start(t2); gn.stop(t2 + 0.5); }, len * 700);
  }
  // a murmur in someone's voice when speech synthesis is not available
  function murmur(dur, pitch, x, z) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.35, 22); if (sp.vol < 0.01) return;
    const base = 110 * (pitch || 1), n = Math.max(2, Math.floor(dur * 4.5));
    for (let i = 0; i < n; i++) {
      const st = t + i * dur / n, l = dur / n * 0.8, o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.3), st); o.frequency.linearRampToValueAtTime(base * (0.85 + Math.random() * 0.3), st + l);
      f.type = 'bandpass'; f.frequency.value = 500 + Math.random() * 900; f.Q.value = 3;
      o.connect(f); f.connect(g); g.connect(sp.node); env(g, st, 0.02, 0.5, l * 0.5, 0.2, l * 0.4); o.start(st); o.stop(st + l + 0.1);
    }
  }
  function scream(x, z, vol, pm) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, vol || 0.8, 90);
    for (let i = 0; i < 3; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth';
      const b = (700 + i * 413 + Math.random() * 80) * (pm || 1);
      o.frequency.setValueAtTime(b, t); o.frequency.linearRampToValueAtTime(b * 1.6, t + 0.4); o.frequency.linearRampToValueAtTime(b * 0.8, t + 1.6);
      const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 7 + i; vg.gain.value = 40; v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + 2);
      f.type = 'bandpass'; f.frequency.value = b * 1.2; f.Q.value = 3;
      o.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.05, 0.28, 0.5, 0.12, 1.0); o.start(t); o.stop(t + 2);
    }
  }
  /* a shout: one huge ragged barked vowel, "HAAH!", out of a chest the size of a truck. Big ones (the mega) drop
     deep with a boom under it; the spider's is higher, rasping and chattering */
  let _curve = null;
  function shout(x, z, vol, pitch, len) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, vol || 1.2, 110); if (sp.vol < 0.01) return;
    const p = (pitch || 110) * (0.92 + Math.random() * 0.16); len = (len || 0.9) * (0.85 + Math.random() * 0.3);
    if (!_curve) { _curve = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const v = i / 512 - 1; _curve[i] = Math.tanh(v * 4); } }
    const out = ctx.createGain(); out.connect(sp.node); env(out, t, 0.02, 1.0, len * 0.35, 0.5, len * 0.65);
    const sh = ctx.createWaveShaper(); sh.curve = _curve;
    const voices = [0, 1].map((k) => { const o = ctx.createOscillator(); o.type = 'sawtooth'; const f0 = p * (k ? 1.012 : 1); o.frequency.setValueAtTime(f0 * 1.25, t); o.frequency.exponentialRampToValueAtTime(f0, t + 0.12); o.frequency.exponentialRampToValueAtTime(f0 * 0.62, t + len); o.connect(sh); return o; });
    const n = noise(), ng = ctx.createGain(); ng.gain.value = 0.35; n.connect(ng); ng.connect(sh);
    // the vowel: open "a", then closing as it dies
    const fs = [[760, 5, 1.3], [1250, 7, 0.8], [2600, 9, 0.35]].map(([fr, q, gv]) => { const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(fr, t); f.frequency.linearRampToValueAtTime(fr * 0.7, t + len); f.Q.value = q; const g = ctx.createGain(); g.gain.value = gv; sh.connect(f); f.connect(g); g.connect(out); return f; });
    void fs;
    // a chattering tremolo for the spider (high pitch), a deep boom for the big ones
    if (p > 150) { const tr = ctx.createOscillator(), tg = ctx.createGain(); tr.type = 'square'; tr.frequency.value = 32; tg.gain.value = 0.45; tr.connect(tg); tg.connect(out.gain); tr.start(t); tr.stop(t + len + 0.3); }
    else { const lo = ctx.createOscillator(), lg = ctx.createGain(), lf = ctx.createBiquadFilter(); lo.type = 'sawtooth'; lo.frequency.setValueAtTime(p * 0.5, t); lo.frequency.exponentialRampToValueAtTime(p * 0.3, t + len); lf.type = 'lowpass'; lf.frequency.value = 180; lg.gain.value = 1.1; lo.connect(lf); lf.connect(lg); lg.connect(out); lo.start(t); lo.stop(t + len + 0.3); }
    voices.forEach((o) => { o.start(t); o.stop(t + len + 0.3); }); n.start(t); n.stop(t + len + 0.3);
  }
  /* a groan: a long, low, wavering moan through a half-open throat, "uuhhhoooh", like something in pain that has
     forgotten how to speak. Pitch sags, catches and wobbles; breath hisses under it */
  function groan(x, z, pitch, vol, len) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, vol || 0.7, 60); if (sp.vol < 0.01) return;
    const p = (pitch || 95) * (0.85 + Math.random() * 0.3); len = (len || 1.8) * (0.8 + Math.random() * 0.5);
    const out = ctx.createGain(); out.connect(sp.node); env(out, t, len * 0.18, 0.9, len * 0.4, 0.55, len * 0.42);
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(p, t); o.frequency.linearRampToValueAtTime(p * 1.18, t + len * 0.3); o.frequency.linearRampToValueAtTime(p * 0.9, t + len * 0.55);
    o.frequency.linearRampToValueAtTime(p * 1.05, t + len * 0.7); o.frequency.linearRampToValueAtTime(p * 0.68, t + len);
    const wb = ctx.createOscillator(), wg = ctx.createGain(); wb.frequency.value = 4 + Math.random() * 2.5; wg.gain.value = p * 0.05; wb.connect(wg); wg.connect(o.frequency);
    const n = noise(), ng = ctx.createGain(); ng.gain.value = 0.25;
    // a catch in the throat partway through
    const cut = t + len * (0.35 + Math.random() * 0.25), src = ctx.createGain(); src.gain.setValueAtTime(1, t); src.gain.setValueAtTime(0.15, cut); src.gain.setValueAtTime(1, cut + 0.07);
    o.connect(src); n.connect(ng); ng.connect(src);
    // "oo" sliding to "oh" and back: the formants move slowly
    [[300, 520, 7, 1.6], [870, 1000, 9, 0.6], [2300, 2400, 10, 0.18]].forEach(([a, b, q, gv]) => {
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + len * 0.5); f.frequency.linearRampToValueAtTime(a * 0.9, t + len);
      const g = ctx.createGain(); g.gain.value = gv; src.connect(f); f.connect(g); g.connect(out);
    });
    const lo = ctx.createOscillator(), lf = ctx.createBiquadFilter(), lg = ctx.createGain(); lo.type = 'triangle'; lo.frequency.value = p * 0.5; lf.type = 'lowpass'; lf.frequency.value = 140; lg.gain.value = 0.5; lo.connect(lf); lf.connect(lg); lg.connect(out);
    [o, wb, lo].forEach((q) => { q.start(t); q.stop(t + len + 0.4); }); n.start(t); n.stop(t + len + 0.4);
  }
  /* what each kind of monster sounds like: the small ones growl or scream, the large ones scream, the mega and
     the spider shout */
  const SMALL_V = ['mutant', 'brood', 'crawler', 'husk', 'screamer', 'mimic', 'stalker'];
  function voice(type, x, z, pitch) {
    if (type === 'mega') return shout(x, z, 1.7, 78, 1.3);
    if (type === 'spider') return shout(x, z, 1.4, 190, 0.8);
    const r = Math.random();
    if (SMALL_V.indexOf(type) >= 0) { // groans most of the time while they wander (Julian), growls and screams between
      if (r < 0.45) return groan(x, z, (pitch || 80) * 1.1, 0.6, type === 'crawler' ? 1.1 : 1.8);
      return r < 0.75 ? growl(x, z, (pitch || 80) * (0.85 + Math.random() * 0.3), 0.6, type === 'crawler' ? 0.5 : 1.0) : scream(x, z, 0.45, 0.85 + Math.random() * 0.35);
    }
    if (r < 0.4) return groan(x, z, 62, 0.9, 2.4); // the large ones: deep groans, barked shouts, screams
    if (r < 0.7) return shout(x, z, 1.2, 95, 1.0);
    return scream(x, z, 0.85, 0.55 + Math.random() * 0.12);
  }
  // the shout when one of them goes for someone
  function attackShout(type, x, z) {
    if (type === 'mega') return shout(x, z, 1.8, 72, 1.2);
    if (type === 'spider') return shout(x, z, 1.5, 200, 0.7);
    if (SMALL_V.indexOf(type) >= 0) return shout(x, z, 0.85, 135 + Math.random() * 40, 0.6);
    return shout(x, z, 1.2, 100, 0.9);
  }
  function explosion(x, z) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 1.2, 90);
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass';
    f.frequency.setValueAtTime(1800, t); f.frequency.exponentialRampToValueAtTime(120, t + 1.2);
    n.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.005, 1.0, 0.2, 0.3, 1.2); n.start(t); n.stop(t + 2);
    thud(x, z, 1.0);
  }
  function hurt() {
    if (!ctx) return; const t = ctx.currentTime; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(90, t + 0.25);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 800;
    o.connect(f); f.connect(g); g.connect(sfxBus); env(g, t, 0.01, 0.3, 0.1, 0.05, 0.15); o.start(t); o.stop(t + 0.4);
  }
  function thunder(delay) {
    if (!ctx) return; const t = ctx.currentTime + (delay || 0);
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 260;
    n.connect(f); f.connect(g); g.connect(ambBus);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.15); g.gain.exponentialRampToValueAtTime(0.25, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    n.start(t); n.stop(t + 4.2);
  }
  function radio(len) {
    if (!ctx) return; const t = ctx.currentTime; len = len || 0.6;
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 1800; f.Q.value = 0.8;
    n.connect(f); f.connect(g); g.connect(sfxBus); env(g, t, 0.01, 0.12, len * 0.5, 0.06, len * 0.5); n.start(t); n.stop(t + len + 0.1);
  }
  function whisper(x, z) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.45, 20);
    const n = noise(), g = ctx.createGain();
    const f1 = ctx.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 9;
    const f2 = ctx.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 9;
    n.connect(f1); n.connect(f2); f1.connect(g); f2.connect(g); g.connect(sp.node);
    for (let i = 0; i < 6; i++) {
      const tt = t + i * 0.22;
      f1.frequency.setValueAtTime(500 + Math.random() * 700, tt);
      f2.frequency.setValueAtTime(1300 + Math.random() * 1200, tt);
    }
    env(g, t, 0.2, 0.5, 0.6, 0.3, 0.6); n.start(t); n.stop(t + 1.6);
  }
  function sting() {
    if (!ctx) return; const t = ctx.currentTime;
    [55, 58.3, 82.4, 116.5].forEach((f) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f;
      const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(200, t); fl.frequency.linearRampToValueAtTime(1600, t + 1.5);
      o.connect(fl); fl.connect(g); g.connect(sfxBus); env(g, t, 0.4, 0.12, 1.2, 0.05, 1.5); o.start(t); o.stop(t + 3.2);
    });
  }
  // a dull, soft tone for ordinary confirmations
  function bell() {
    if (!ctx) return; const t = ctx.currentTime;
    [180, 270].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter(); o.type = 'triangle'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.value = 600;
      o.connect(fl); fl.connect(g); g.connect(sfxBus); env(g, t, 0.01, 0.22 / (i + 1), 0.12, 0.03, 0.35); o.start(t); o.stop(t + 0.7); });
  }
  // the bright chime: only when a radio locks onto its signal
  function radioBell() {
    if (!ctx) return; const t = ctx.currentTime;
    [660, 990, 1320].forEach((f, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f;
      o.connect(g); g.connect(sfxBus); env(g, t, 0.005, 0.25 / (i + 1), 0.2, 0.05, 1.4); o.start(t); o.stop(t + 2); });
  }
  function siren(len) {
    if (EP.world && EP.world.alarm) EP.world.alarm((len || 4) + 2);
    if (!ctx) return; const t = ctx.currentTime; len = len || 4;
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sawtooth';
    for (let i = 0; i < len; i += 2) { o.frequency.setValueAtTime(380, t + i); o.frequency.linearRampToValueAtTime(760, t + i + 1); o.frequency.linearRampToValueAtTime(380, t + i + 2); }
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400;
    o.connect(f); f.connect(g); g.connect(ambBus); env(g, t, 0.5, 0.18, len - 1, 0.15, 1); o.start(t); o.stop(t + len + 0.6);
  }
  function drink() { [0, 180, 360].forEach((d) => setTimeout(() => click(320 + Math.random() * 80, 0.08, 0.06), d)); }
  function lighter() { click(3200, 0.08, 0.01); setTimeout(() => { if (!ctx) return; const t = ctx.currentTime; const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 900; n.connect(f); f.connect(g); g.connect(sfxBus); env(g, t, 0.02, 0.08, 0.3, 0.03, 0.3); n.start(t); n.stop(t + 0.8); }, 120); }
  function swing() {
    if (!ctx) return; const t = ctx.currentTime; const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = 'bandpass'; f.Q.value = 2; f.frequency.setValueAtTime(400, t); f.frequency.exponentialRampToValueAtTime(1800, t + 0.15);
    n.connect(f); f.connect(g); g.connect(sfxBus); env(g, t, 0.02, 0.25, 0.08, 0.02, 0.08); n.start(t); n.stop(t + 0.3);
  }
  function nail(x, z) { metal(x, z, 0.5); thud(x, z, 0.5); }
  function clunk() { thud(null, null, 0.8); click(220, 0.2, 0.05); setTimeout(() => metal(null, null, 0.25), 80); }
  function pour() { for (let i = 0; i < 8; i++) setTimeout(() => click(180 + Math.random() * 120, 0.07, 0.05), i * 110); }
  function paper() {
    if (!ctx) return; const t = ctx.currentTime; const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 3000;
    n.connect(f); f.connect(g); g.connect(sfxBus); env(g, t, 0.01, 0.12, 0.08, 0.03, 0.1); n.start(t); n.stop(t + 0.3);
  }
  function engine(on) { if (!ctx) return; if (on) { thud(null, null, 0.5); setTimeout(() => thud(null, null, 0.4), 200); setTimeout(() => thud(null, null, 0.3), 380); } else click(120, 0.2, 0.3); }
  function glass(x, z) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 1.0, 50);
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'highpass'; f.frequency.value = 2500;
    n.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.002, 0.8, 0.1, 0.2, 0.9); n.start(t); n.stop(t + 1.3);
    for (let i = 0; i < 9; i++) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine'; o.frequency.value = 2500 + Math.random() * 5000; o.connect(og); og.connect(sp.node); const tt = t + Math.random() * 0.5; env(og, tt, 0.001, 0.12, 0.05, 0.01, 0.2); o.start(tt); o.stop(tt + 0.4); }
  }
  function glassHit(x, z) { if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.6, 40); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 1800 + Math.random() * 600; o.connect(g); g.connect(sp.node); env(g, t, 0.001, 0.3, 0.03, 0.02, 0.25); o.start(t); o.stop(t + 0.4); thud(x, z, 0.4); }
  // a long satisfying tear: filtered noise sweeping up with crackle
  function rip() {
    if (!ctx) return; const t = ctx.currentTime;
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 1.4;
    f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(4200, t + 0.42);
    n.connect(f); f.connect(g); g.connect(sfxBus);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.04);
    for (let i = 1; i < 14; i++) g.gain.setValueAtTime(0.18 + Math.random() * 0.35, t + i * 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5); n.start(t); n.stop(t + 0.55);
    setTimeout(() => paper(), 480);
  }
  function scribble(len) {
    if (!ctx) return; const t = ctx.currentTime; len = len || 0.8;
    const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.Q.value = 3; f.frequency.value = 2600;
    n.connect(f); f.connect(g); g.connect(sfxBus);
    g.gain.setValueAtTime(0.0001, t); for (let i = 0; i < len * 12; i++) { g.gain.setValueAtTime(0.06 + Math.random() * 0.1, t + i / 12); g.gain.setValueAtTime(0.01, t + i / 12 + 0.04); }
    g.gain.exponentialRampToValueAtTime(0.0001, t + len); n.start(t); n.stop(t + len + 0.05);
  }
  function bark(x, z) {
    if (!ctx) return; const t = ctx.currentTime; const sp = spatial(x, z, 0.7, 40);
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(480, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.12); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 2;
    o.connect(f); f.connect(g); g.connect(sp.node); env(g, t, 0.005, 0.5, 0.05, 0.1, 0.08); o.start(t); o.stop(t + 0.25);
  }
  function slide() { if (!ctx) return; const t = ctx.currentTime; const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 900; n.connect(f); f.connect(g); g.connect(sfxBus); env(g, t, 0.05, 0.2, 0.25, 0.08, 0.2); n.start(t); n.stop(t + 0.7); setTimeout(() => thud(null, null, 0.3), 380); }
  function clang(x, z) { metal(x, z, 1.0); thud(x, z, 0.8); }
  function buy() { thud(null, null, 0.25); setTimeout(() => click(500, 0.08), 90); }

  // continuous geiger / heartbeat driven from game loop
  function tick(dt, l) {
    if (!ctx) return;
    if (l) listener = l;
    if (geigerRate > 0) {
      geigerTimer -= dt;
      while (geigerTimer <= 0) { geigerTimer += -Math.log(Math.random()) / geigerRate; click(3000 + Math.random() * 3000, 0.12, 0.004); }
    }
    if (heartRate > 0) {
      heartTimer -= dt;
      if (heartTimer <= 0) { heartTimer = 60 / heartRate; thud(null, null, 0.35); setTimeout(() => thud(null, null, 0.22), 160); }
    }
  }
  function setGeiger(r) { geigerRate = r; }
  function setHeart(r) { heartRate = r; }

  // a plastic bag being shaken out / stuffed
  function bagRustle(x, z) {
    if (!ctx) return; const t = ctx.currentTime, sp = spatial(x, z, 0.5, 25);
    for (let k = 0; k < 5; k++) {
      const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'bandpass'; f.frequency.value = 2500 + Math.random() * 3000; f.Q.value = 0.8;
      n.connect(f); f.connect(g); g.connect(sp.node); const t0 = t + k * 0.07 + Math.random() * 0.04; env(g, t0, 0.005, 0.35, 0.04, 0.05, 0.08); n.start(t0); n.stop(t0 + 0.25);
    }
  }
  // chewing: a few dull crunches
  function eat() {
    if (!ctx) return; const t = ctx.currentTime, sp = spatial(null, null, 0.45, 10);
    for (let k = 0; k < 4; k++) {
      const n = noise(), f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.frequency.value = 900 + Math.random() * 600;
      n.connect(f); f.connect(g); g.connect(sp.node); const t0 = t + 0.15 + k * 0.22; env(g, t0, 0.004, 0.5, 0.05, 0.02, 0.06); n.start(t0); n.stop(t0 + 0.2);
    }
  }
  EP.audio = { clip, preloadClip, whistle, woodKnock, gasp, sob, footfall, rifleShot, cabinet, lever, saw, squelch, glassClink, pump, conveyor, hiss, chime, bagRustle, eat, murmur, radioBell, clank, buzz, bigSwitch, hatch, glass, glassHit, rip, scribble, bark, slide, clang, setStatic, swing, nail, clunk, pour, paper, engine, init, setVolume, setAmbience, shot, click, reload, empty, metal, door, thud, stamp, knock, step, growl, groan, scream, shout, voice, attackShout, explosion, hurt, thunder, radio, whisper, sting, bell, siren, drink, lighter, buy, tick, setGeiger, setHeart, get ready() { return !!ctx; } };
})(window.EP);
