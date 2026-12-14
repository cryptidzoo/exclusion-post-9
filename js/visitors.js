/* Citizens at the window: deterministic generation, papers, instrument readings, answers, 3D bodies, ID photos */
(function (EP) {
  'use strict';
  const D = () => EP.days;
  const SKIN = ['#e8c4a8', '#d9a888', '#c08a64', '#8d5a3c', '#f0d6c0'];
  const HAIR = [['black', '#1a1612'], ['brown', '#4a2e1a'], ['blond', '#b89a5a'], ['grey', '#8a8a84'], ['red', '#8a3a1a']];
  const STYLES = ['short', 'long', 'bun', 'bald', 'cap'];
  const COATS = [0x3a3f34, 0x4a3a2c, 0x2c3440, 0x5a5040, 0x3a2c2c, 0x44443c, 0x2a3a30];
  const LIQ_COUNT = 6;

  function liquidationList(seed, day) {
    if (day < 99) return [];
    const r = EP.RNG(EP.hash(seed, 'liq', day));
    const out = [];
    for (let i = 0; i < LIQ_COUNT; i++) { const sex = r.chance(0.5) ? 'm' : 'f'; out.push(r.pick(EP.NAMES[sex]) + ' ' + r.pick(EP.NAMES.last) + (sex === 'f' ? 'a' : '')); }
    return out;
  }

  function face(r, sex) {
    return {
      skin: r.int(0, SKIN.length - 1), hair: r.int(0, HAIR.length - 1),
      style: sex === 'm' ? r.pick(['short', 'short', 'bald', 'cap']) : r.pick(['long', 'bun', 'short', 'long']),
      glasses: r.chance(0.28), beard: sex === 'm' ? r.weighted([['none', 5], ['stubble', 2], ['full', 2]]) : 'none',
      scar: r.chance(0.18), w: r.range(0.92, 1.08), eye: r.pick(['#3a2a1a', '#2a4a6a', '#3a5a3a', '#4a3a2a'])
    };
  }

  // alter exactly one visible trait for a photo mismatch
  function mismatch(r, f, sex) {
    const p = Object.assign({}, f);
    const opts = ['hair', 'glasses', 'scar'];
    if (sex === 'm') opts.push('beard');
    const k = r.pick(opts);
    if (k === 'hair') { let h; do { h = r.int(0, HAIR.length - 1); } while (h === f.hair || (Math.abs(h - f.hair) === 1 && h + f.hair === 1)); p.hair = h; if (f.style === 'bald' || f.style === 'cap') p.style = 'short'; }
    if (k === 'glasses') p.glasses = !f.glasses;
    if (k === 'scar') p.scar = !f.scar;
    if (k === 'beard') p.beard = f.beard === 'full' ? 'none' : 'full';
    return { photo: p, trait: k };
  }

  // A citizen: the passport is the true record, the entry paper is what they claim. Both carry the
  // name, passport number, expiry and date of birth; the paper adds the reason for entry.
  // errors is a bit mask of EP.days.CRIT, signs of EP.days.VIS.
  function mutatePaper(r, v, k, subtle, valid, paperName) {
    const first = v.name.split(' ')[0], last = v.name.split(' ').slice(1).join(' ');
    if (k === 'name') {
      if (paperName) v.paper.name = paperName;
      else if (subtle) { const Lt = last.split(''); const i = r.int(1, Lt.length - 2); const sw = 'aeiouvbnkrst'.replace(Lt[i], ''); Lt[i] = sw[r.int(0, sw.length - 1)]; v.paper.name = first + ' ' + Lt.join(''); }
      else { let alt; do { alt = r.pick(EP.NAMES[v.sex]); } while (alt === first); v.paper.name = alt + ' ' + last; }
    } else if (k === 'id') {
      const digits = v.idNo.split(''); const pos = subtle ? r.pick([3, 4, 5, 6]) : r.pick([0, 1, 3, 4, 5, 6]);
      let d; do { d = String(r.int(0, 9)); } while (d === digits[pos]); digits[pos] = d; v.paper.idNo = digits.join('');
    } else if (k === 'expiry') {
      if (r.chance(0.4)) { const past = EP.gameDate(v.day - 1 - r.int(1, 200)); v.expiry = past; v.paper.expiry = past; }
      else { const shift = subtle ? r.pick([-1, 1, 30, -30]) : r.pick([-365, 365, 120, -120]); const dd = new Date(v.expiry.y, v.expiry.m - 1, v.expiry.d + shift); v.paper.expiry = { y: dd.getFullYear(), m: dd.getMonth() + 1, d: dd.getDate(), n: 0 }; }
    } else if (k === 'dob') {
      const shift = subtle ? r.pick([1, -1, 10, -10]) : r.pick([365, -365, 730, 3650]); const dd = new Date(v.dob.y, v.dob.m - 1, v.dob.d + shift); v.paper.dob = { y: dd.getFullYear(), m: dd.getMonth() + 1, d: dd.getDate(), n: 0 };
    } else if (k === 'reason') v.paper.reason = r.pick(D().REASONS.filter((x) => !valid.includes(x)));
  }
  /* hand-set citizens: exact faults rather than a band. e: paper faults, s: body signs, sk/vk/ek: exactly these */
  function specTable(idx) {
    return {
      Q5: { e: 2, s: 1, vk: ['rad', 'fever'] }, B2: { e: 1, sk: [idx % 2 ? 'spikes' : 'redeyes'] }, RF: { e: 2, s: 0, vk: ['rad', 'fever'] },
      // day 3, in order: two faults on the papers (pass) · radiated, red eyes, pimples, three paper faults (quarantine) · [the glass] ·
      // fever, radiated, two paper faults · fever and one paper fault · red eyes, pimples, two paper faults ·
      // red eyes, tentacles, spikes, three paper faults, shaking and fever (kill) · two passes by a hair · [a quarantine]
      D3A: { e: 2 }, D3B: { e: 3, sk: ['redeyes', 'pimples'], vk: ['rad'] }, D3D: { e: 2, vk: ['fever', 'rad'] }, D3E: { e: 1, vk: ['fever'] },
      D3F: { e: 2, sk: ['redeyes', 'pimples'] }, D3G: { e: 3, sk: ['redeyes', 'tentacles', 'spikes'], vk: ['shake', 'fever'] }, D3H: { e: 2 }, D3I: { e: 3 }
    };
  }
  function generate(seed, day, idx) {
    const r = EP.RNG(EP.hash(seed, 'visitor', day, idx));
    const def = D().get(day), sc = EP.story && EP.story.scripted(day, idx);
    const off = (n) => EP.gameDate(day - 1 + n);
    const sex = sc ? sc.sex : r.chance(0.5) ? 'm' : 'f';
    const first = sc ? sc.name.split(' ')[0] : r.pick(EP.NAMES[sex]);
    const last = sc ? sc.name.split(' ').slice(1).join(' ') : r.pick(EP.NAMES.last) + (sex === 'f' ? 'a' : '');
    const age = sc ? sc.age : r.int(19, 72);
    const dob = EP.gameDate(-(age * 365 + r.int(0, 300)));
    const valid = D().validReasons(seed, day);
    const f = sc ? Object.assign({}, sc.look) : face(r, sex);
    const name = first + ' ' + last;
    const idNo = r.int(10, 99) + '-' + r.int(1000, 9999) + '-' + String.fromCharCode(65 + r.int(0, 25));
    const expiry = off(r.int(4, 900));
    const v = {
      idx, seed, day, sex, name, age, dob, region: r.pick(EP.REGIONS), idNo, expiry, face: f, photo: Object.assign({}, f), mismatchTrait: null,
      coat: sc && sc.look.coat ? sc.look.coat : r.pick(COATS), height: sc ? 1 : r.range(0.94, 1.06), errors: 0, signs: 0, mutant: false, scripted: !!sc,
      paper: { name, idNo, expiry, dob, reason: r.pick(valid) },
      vis: { stage: 0, sores: false, bloodshot: false, grey: false, tumor: false, eye3: false, jaw: false, twitch: false, mutant: false },
      readings: { uv: false }
    };
    const subtle = () => r.chance(def.subtle);
    let errKeys, signKeys, vitKeys = [];
    if (sc) {
      errKeys = sc.err.slice(); signKeys = sc.signs.slice(); vitKeys = day >= 3 && sc.vit ? sc.vit.map((k) => ({ fast: 'fever', slow: 'shake', irregular: 'rad', weak: 'vomit' })[k] || k) : [];
      // a hand-set fault list for this place in the day's order wins over the story character's own
      const spec = specTable(idx)[def.order && def.order[idx]];
      if (spec) { errKeys = spec.ek ? spec.ek.slice() : r.shuffle(D().CRIT.map((c) => c.key)).slice(0, spec.e || 0); signKeys = spec.sk ? spec.sk.slice() : r.shuffle(D().VIS.map((c) => c.key)).slice(0, spec.s || 0); vitKeys = (spec.vk || []).slice(); }
    }
    else {
      /* pick the band first, then a point total inside it, then split the points across the notebooks:
         a papers fault is 1 point, a body sign or a vital 2 points */
      const nV = day >= 2 ? D().VIS.length : 0, nT = day >= 3 ? 4 : 0, maxPts = 5 + 2 * nV + 2 * nT;
      const pK = day >= 2 ? Math.min(0.3, def.mutant + 0.04) : 0, pQ = day >= 2 ? Math.min(0.4, def.err * 0.5) : 0, pM = day >= 2 ? 0.2 : Math.min(0.4, def.err * 0.5);
      const roll = r.next();
      // some days run to a fixed order of verdicts; otherwise the band is rolled
      let band = (def.order && def.order[idx]) || (roll < pK ? 'K' : roll < pK + pQ ? 'Q' : roll < pK + pQ + pM ? 'M' : 'P');
      // B: passes by a hair (exactly three points); X: the one who changes at the glass
      const barely = band === 'B'; if (barely) band = 'P'; if (band === 'X') band = 'K';
      const visVit = band === 'V'; if (visVit) band = 'Q'; // quarantined for what they show and what the monitor says
      const q7 = band === 'Q7'; if (q7) band = 'Q'; // one point short of KILL
      const one = band === 'ONE'; if (one) band = 'P'; // one of everything: a paper fault, a body sign, a vital
      const p23 = band === 'P23'; if (p23) band = 'P'; // passes, but with two or three points against them
      if (band === 'K' && maxPts < 11) band = 'M'; if (band === 'Q' && maxPts < 7) band = 'M';
      const total = one ? 1 + (nV ? 2 : 0) + (nT ? 2 : 0) : p23 ? r.int(2, 3) : q7 ? 10 : barely ? 3 : band === 'P' ? r.weighted([[0, 4], [1, 3], [2, 2], [3, 1.5]]) : band === 'M' ? r.int(4, Math.min(6, maxPts)) : band === 'Q' ? r.int(7, 10) : r.int(11, Math.min(12, maxPts));
      const rv = EP.RNG(EP.hash(seed, 'vit', day, idx));
      // every way of making the total from e papers faults, s body signs and t vitals
      const ways = [];
      for (let e = 0; e <= 5; e++) for (let s2 = 0; s2 <= nV; s2++) for (let t2 = 0; t2 <= nT; t2++) {
        if (e + 2 * s2 + 2 * t2 !== total) continue;
        if (visVit && nV && nT && (!s2 || !t2)) continue;
        if (one && (e !== 1 || s2 !== (nV ? 1 : 0) || t2 !== (nT ? 1 : 0))) continue;
        // passing citizens mostly carry paper faults; the sick ones show it on the body and the monitor
        const wgt = band === 'P' ? 1 / Math.pow(1 + s2 + t2, 2) : band === 'K' ? 1 + s2 + t2 : 1;
        ways.push([[e, s2, t2], wgt]);
      }
      const pick = ways.length ? rv.weighted(ways) : [Math.min(5, total), 0, 0];
      const nVis = pick[1], nVit = pick[2];
      errKeys = r.shuffle(D().CRIT.map((c) => c.key)).slice(0, pick[0]);
      signKeys = r.shuffle(D().VIS.map((c) => c.key)).slice(0, nVis);
      vitKeys = rv.shuffle(['vomit', 'shake', 'fever', 'rad']).slice(0, nVit);
      // day 5's hand-set citizens: exact faults rather than a band
      const SPEC = specTable(idx);
      Object.assign(SPEC, {
        // day 11, in order: red eyes and two faults on the papers (4: the officer's decision) · a wrong name and a fever (3: pass) ·
        // red eyes, tentacles, pimples and two paper faults (8: quarantine) · vomiting, fever, red eyes, tentacles, pimples (10: quarantine) ·
        // a wrong name, a wrong expiry and a fever (4: passes) · [a kill] · red eyes, pimples, tentacles and three paper faults (9: quarantine) · 12 points (kill)
        D11A: { e: 2, sk: ['redeyes'] }, D11B: { ek: ['name'], vk: ['fever'] }, D11C: { e: 2, sk: ['redeyes', 'tentacles', 'pimples'] }, D11D: { e: 0, sk: ['redeyes', 'tentacles', 'pimples'], vk: ['vomit', 'fever'] },
        D11E: { ek: ['name', 'expiry'], vk: ['fever'] }, D11G: { e: 3, sk: ['redeyes', 'pimples', 'tentacles'] }, D11H: { e: 2, s: 3, vk: ['vomit', 'shake'] } });
      const spec = SPEC[def.order && def.order[idx]];
      if (spec) { errKeys = spec.ek ? spec.ek.slice() : r.shuffle(D().CRIT.map((c) => c.key)).slice(0, spec.e || 0); signKeys = spec.sk ? spec.sk.slice() : r.shuffle(D().VIS.map((c) => c.key)).slice(0, spec.s || 0); vitKeys = (spec.vk || []).slice(); }
    }
    errKeys.forEach((k) => { const c = D().CRIT.find((q) => q.key === k); if (!c) return; v.errors |= c.bit; mutatePaper(r, v, k, sc ? false : subtle(), valid, sc && sc.paperName); });
    if (sc && !errKeys.includes('reason')) v.paper.reason = valid[(idx + day) % valid.length];
    // where they say they are going, and what the paper says: a wrong reason can hide as a destination that does not match
    { const rd = EP.RNG(EP.hash(seed, 'dest', day, idx)), TOWNS = ['Belogorsk', 'Kamensk', 'Ozyorsk', 'Sosnovka', 'Zarechny', 'Dubrava', 'Krasnodol', 'Lesnoy', 'Yasnogorsk', 'Borovichi'];
      v.dest = rd.pick(TOWNS); v.paper.dest = v.dest; v.from = rd.pick(['Volkovo', 'the Pripolye farms', 'Staraya Mill', 'the Kirov flats', 'the lumber camp on the Vetka', 'Gorny village']);
      if (!sc && errKeys.includes('reason') && rd.chance(0.5)) { v.paper.reason = rd.pick(valid); v.paper.dest = rd.pick(TOWNS.filter((t) => t !== v.dest)); v.destLie = true; } }
    signKeys.forEach((k) => { const c = D().VIS.find((q) => q.key === k); if (c) v.signs |= c.bit; });
    v.vitals = 0; vitKeys.forEach((k) => { const c = D().VIT.find((q) => q.key === k); if (c) v.vitals |= c.bit; });
    // what the heart monitor reads: a rate, whether the gaps are even, how strong the beat is
    { const rh = EP.RNG(EP.hash(seed, 'heart', day, idx)), sub = !sc && rh.chance(def.subtle * 0.6);
      v.bpm = rh.int(62, 96);
      v.irr = false; v.weak = false;
      // the thermometer and the radiation reader; a few healthy readings sit close to the line
      v.temp = vitKeys.includes('fever') ? (sub ? rh.range(38.0, 38.3) : rh.range(38.4, 40.2)) : (sub ? rh.range(37.5, 37.9) : rh.range(36.3, 37.2));
      v.rad = vitKeys.includes('rad') ? (sub ? rh.range(1.0, 1.25) : rh.range(1.6, 6.5)) : (sub ? rh.range(0.7, 0.95) : rh.range(0.08, 0.35)); }
    const has = (k) => signKeys.includes(k);
    Object.assign(v.vis, { veins: has('veins'), tentacles: has('tentacles'), cuts: has('cuts'), redeyes: has('redeyes'), holes: has('holes'), spikes: has('spikes'), pimples: has('pimples') });
    v.total = D().points(errKeys.length, signKeys.length, vitKeys.length);
    v.verdict = D().verdictFor(v.total, day);
    v.mutant = v.verdict === 'K';
    if (v.mutant) Object.assign(v.vis, { grey: true, twitch: true, mutant: true });
    // who they are and how they sound
    const st = sc || EP.story.compose(EP.RNG(EP.hash(seed, 'story', day, idx)), v);
    v.greet = st.greet; v.story = st.story; v.bye = st.bye; v.voice = Object.assign({}, st.voice, { sex: v.sex });
    v.vitKeys = vitKeys.slice(); v.signKeys = signKeys.slice();
    return v;
  }
  function sameDate(a, b) { return a.y === b.y && a.m === b.m && a.d === b.d; }

  // ---------- ID photo ----------
  function drawPhoto(cv, f, sex) {
    const g = cv.getContext('2d'), w = cv.width, h = cv.height;
    g.fillStyle = '#b8b2a0'; g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h * 0.48, hw = w * 0.26 * f.w, hh = h * 0.3;
    const skin = SKIN[f.skin], hair = HAIR[f.hair][1];
    // shoulders
    g.fillStyle = '#3a3a34'; g.beginPath(); g.ellipse(cx, h * 1.02, w * 0.48, h * 0.26, 0, Math.PI, 0); g.fill();
    g.fillStyle = skin; g.fillRect(cx - hw * 0.35, cy + hh * 0.7, hw * 0.7, hh * 0.4);
    // long hair behind
    if (f.style === 'long') { g.fillStyle = hair; g.beginPath(); g.ellipse(cx, cy + hh * 0.3, hw * 1.25, hh * 1.2, 0, 0, Math.PI * 2); g.fill(); }
    // head
    g.fillStyle = skin; g.beginPath(); g.ellipse(cx, cy, hw, hh, 0, 0, Math.PI * 2); g.fill();
    // ears
    g.beginPath(); g.ellipse(cx - hw, cy, hw * 0.14, hh * 0.18, 0, 0, Math.PI * 2); g.ellipse(cx + hw, cy, hw * 0.14, hh * 0.18, 0, 0, Math.PI * 2); g.fill();
    // hair top
    g.fillStyle = hair;
    if (f.style === 'short' || f.style === 'long' || f.style === 'bun') { g.beginPath(); g.ellipse(cx, cy - hh * 0.45, hw * 1.04, hh * 0.62, 0, Math.PI, 0); g.fill(); g.fillRect(cx - hw * 1.04, cy - hh * 0.5, hw * 0.25, hh * 0.45); g.fillRect(cx + hw * 0.79, cy - hh * 0.5, hw * 0.25, hh * 0.45); }
    if (f.style === 'bun') { g.beginPath(); g.arc(cx, cy - hh * 1.05, hw * 0.35, 0, Math.PI * 2); g.fill(); }
    if (f.style === 'cap') { g.fillStyle = '#3a3a30'; g.beginPath(); g.ellipse(cx, cy - hh * 0.55, hw * 1.1, hh * 0.55, 0, Math.PI, 0); g.fill(); g.fillRect(cx - hw * 1.2, cy - hh * 0.6, hw * 2.4, hh * 0.12); g.fillStyle = hair; g.fillRect(cx - hw * 1.0, cy - hh * 0.5, hw * 0.2, hh * 0.35); g.fillRect(cx + hw * 0.8, cy - hh * 0.5, hw * 0.2, hh * 0.35); }
    // eyes
    const ey = cy - hh * 0.08;
    g.fillStyle = '#f0ece0'; g.beginPath(); g.ellipse(cx - hw * 0.38, ey, hw * 0.17, hh * 0.08, 0, 0, Math.PI * 2); g.ellipse(cx + hw * 0.38, ey, hw * 0.17, hh * 0.08, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = f.eye; g.beginPath(); g.arc(cx - hw * 0.38, ey, hh * 0.06, 0, Math.PI * 2); g.arc(cx + hw * 0.38, ey, hh * 0.06, 0, Math.PI * 2); g.fill();
    g.strokeStyle = hair; g.lineWidth = 2.2; g.beginPath(); g.moveTo(cx - hw * 0.58, ey - hh * 0.16); g.lineTo(cx - hw * 0.2, ey - hh * 0.18); g.moveTo(cx + hw * 0.2, ey - hh * 0.18); g.lineTo(cx + hw * 0.58, ey - hh * 0.16); g.stroke();
    // nose, mouth
    g.strokeStyle = 'rgba(60,30,20,.55)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx, ey + hh * 0.05); g.lineTo(cx - hw * 0.08, cy + hh * 0.28); g.lineTo(cx + hw * 0.06, cy + hh * 0.3); g.stroke();
    g.strokeStyle = '#6a2a24'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx - hw * 0.3, cy + hh * 0.5); g.quadraticCurveTo(cx, cy + hh * 0.55, cx + hw * 0.3, cy + hh * 0.5); g.stroke();
    // beard
    if (f.beard === 'full') { g.fillStyle = hair; g.beginPath(); g.ellipse(cx, cy + hh * 0.62, hw * 0.85, hh * 0.45, 0, 0, Math.PI); g.fill(); g.fillRect(cx - hw * 0.4, cy + hh * 0.36, hw * 0.8, hh * 0.1); }
    if (f.beard === 'stubble') { g.fillStyle = 'rgba(30,25,20,.35)'; g.beginPath(); g.ellipse(cx, cy + hh * 0.55, hw * 0.8, hh * 0.42, 0, 0, Math.PI); g.fill(); }
    // glasses
    if (f.glasses) { g.strokeStyle = '#1a1a1a'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx - hw * 0.38, ey, hw * 0.24, 0, Math.PI * 2); g.moveTo(cx + hw * 0.62, ey); g.arc(cx + hw * 0.38, ey, hw * 0.24, 0, Math.PI * 2); g.moveTo(cx - hw * 0.14, ey); g.lineTo(cx + hw * 0.14, ey); g.stroke(); }
    // scar
    if (f.scar) { g.strokeStyle = '#8a3a34'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + hw * 0.5, cy + hh * 0.05); g.lineTo(cx + hw * 0.7, cy + hh * 0.42); g.stroke(); }
    // aged photo grain
    const id = g.getImageData(0, 0, w, h), d = id.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 22; d[i] = d[i] * 0.85 + 30 + n; d[i + 1] = d[i + 1] * 0.82 + 24 + n; d[i + 2] = d[i + 2] * 0.72 + 14 + n; }
    g.putImageData(id, 0, 0);
  }

  // ---------- 3D body ----------
  const matCache = {};
  function mat(hex, o) {
    const k = hex + JSON.stringify(o || {});
    if (!matCache[k]) matCache[k] = new THREE.MeshStandardMaterial(Object.assign({ color: hex, roughness: 0.85 }, o || {}));
    return matCache[k];
  }
  function sph(r, m, x, y, z, p, sx, sy, sz) { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), m); s.position.set(x, y, z); if (sx) s.scale.set(sx, sy, sz); p.add(s); return s; }
  function bx(w, h, d, m, x, y, z, p) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); p.add(b); return b; }
  function cy(r1, r2, h, m, x, y, z, p) { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 10), m); c.position.set(x, y, z); p.add(c); return c; }

  function build(v) {
    const g = new THREE.Group();
    const f = v.face, vis = v.vis;
    let skinC = new THREE.Color(SKIN[f.skin]);
    if (vis.grey) skinC.lerp(new THREE.Color(0x7d8f7a), 0.55);
    if (vis.mutant) skinC.lerp(new THREE.Color(0x6a6a58), 0.35);
    if (v.mimic) skinC.lerp(new THREE.Color(0xe8e4dc), 0.25);
    const skin = new THREE.MeshStandardMaterial({ color: skinC, roughness: 0.75, map: vis.mutant ? decayTex() : null });
    const coat = mat(v.coat), pants = mat(0x26261f), shoe = mat(0x15130f);
    const hair = mat(new THREE.Color(HAIR[f.hair][1]).getHex());
    const body = new THREE.Group(); g.add(body);
    // legs
    const legL = new THREE.Group(), legR = new THREE.Group(); legL.position.set(-0.11, 0.86, 0); legR.position.set(0.11, 0.86, 0); body.add(legL, legR);
    [legL, legR].forEach((L) => { cy(0.075, 0.065, 0.82, pants, 0, -0.41, 0, L); bx(0.13, 0.08, 0.26, shoe, 0, -0.82, 0.05, L); });
    // torso (coat)
    const torso = cy(0.2, 0.24, 0.72, coat, 0, 1.22, 0, body); torso.scale.z = 0.7;
    cy(0.245, 0.27, 0.25, coat, 0, 0.88, 0, body).scale.z = 0.72;
    bx(0.02, 0.6, 0.02, mat(0x111111), 0, 1.2, 0.17, body);
    // arms
    const armL = new THREE.Group(), armR = new THREE.Group(); armL.position.set(-0.27, 1.52, 0); armR.position.set(0.27, 1.52, 0); body.add(armL, armR);
    [armL, armR].forEach((A) => {
      cy(0.065, 0.06, 0.62, coat, 0, -0.31, 0, A); sph(0.055, skin, 0, -0.66, 0, A);
      if (vis.spikes) for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.11, 5), mat(0xc8bca0)); sp.position.set(0.05, -0.3 - k * 0.1, -0.03); sp.rotation.z = -1.2; A.add(sp); }
    });
    // neck + head
    cy(0.06, 0.07, 0.12, skin, 0, 1.62, 0, body);
    const head = new THREE.Group(); head.position.set(0, 1.78, 0); body.add(head);
    sph(0.13, skin, 0, 0, 0, head, f.w, 1.18, 1.0);
    sph(0.025, skin, -0.13 * f.w, 0, 0, head); sph(0.025, skin, 0.13 * f.w, 0, 0, head);
    // eyes
    const eyeW = vis.redeyes ? mat(0xb01010, { roughness: 0.2, emissive: 0x300000 }) : vis.bloodshot ? mat(0xd09a90) : mat(0xf0ece0, { roughness: 0.3 });
    const iris = vis.redeyes ? mat(0x2a0000, { roughness: 0.05 }) : v.mimic ? mat(0x000000, { emissive: 0x220000 }) : mat(new THREE.Color(f.eye).getHex(), { roughness: 0.3 });
    [-1, 1].forEach((s) => { sph(0.022, eyeW, s * 0.048, 0.015, 0.112, head, 1.2, 0.7, 0.6); sph(0.011, iris, s * 0.048, 0.015, 0.124, head); });
    // brows
    [-1, 1].forEach((s) => { const b = bx(0.05, 0.008, 0.01, hair, s * 0.05, 0.05, 0.12, head); b.rotation.z = s * -0.1; });
    // nose / mouth
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 6), skin); nose.position.set(0, -0.02, 0.135); nose.rotation.x = Math.PI / 2; head.add(nose);
    const mouth = bx(vis.jaw ? 0.09 : 0.06, vis.jaw ? 0.05 : 0.008, 0.01, mat(vis.jaw ? 0x1a0505 : 0x6a2a24), 0, vis.jaw ? -0.09 : -0.07, 0.122, head);
    if (v.mimic) { mouth.scale.x = 1.5; }
    if (vis.jaw) { // teeth
      for (let k = -3; k <= 3; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.02, 4), mat(0xd8d0b0)); t.position.set(k * 0.012, -0.072, 0.128); t.rotation.x = Math.PI; head.add(t); }
      bx(0.1, 0.03, 0.06, skin, 0, -0.13, 0.08, head).rotation.x = 0.4;
    }
    // hair
    if (f.style === 'short' || f.style === 'long' || f.style === 'bun') {
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), hair); top.scale.set(f.w, 1.15, 1.04); top.position.y = 0.02; head.add(top);
      bx(0.03, 0.1, 0.18, hair, -0.12 * f.w, 0.0, -0.02, head); bx(0.03, 0.1, 0.18, hair, 0.12 * f.w, 0.0, -0.02, head);
      bx(0.22, 0.12, 0.05, hair, 0, 0.0, -0.11, head);
    }
    if (f.style === 'long') { bx(0.26 * f.w, 0.32, 0.06, hair, 0, -0.14, -0.1, head); bx(0.04, 0.26, 0.12, hair, -0.13 * f.w, -0.12, -0.02, head); bx(0.04, 0.26, 0.12, hair, 0.13 * f.w, -0.12, -0.02, head); }
    if (f.style === 'bun') sph(0.06, hair, 0, 0.1, -0.13, head);
    if (f.style === 'cap') {
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), mat(0x3a3a30)); c.scale.set(f.w, 0.95, 1.05); c.position.y = 0.04; head.add(c);
      bx(0.2, 0.012, 0.09, mat(0x2a2a22), 0, 0.045, 0.15, head);
      bx(0.03, 0.06, 0.14, hair, -0.125 * f.w, -0.01, -0.02, head); bx(0.03, 0.06, 0.14, hair, 0.125 * f.w, -0.01, -0.02, head);
    }
    if (f.beard === 'full') { const b = sph(0.1, hair, 0, -0.1, 0.05, head, f.w * 1.05, 0.75, 0.8); b.position.z = 0.055; bx(0.07, 0.012, 0.012, hair, 0, -0.05, 0.13, head); }
    if (f.beard === 'stubble') { const b = sph(0.1, mat(0x2a2620, { transparent: true, opacity: 0.45 }), 0, -0.09, 0.045, head, f.w * 1.02, 0.7, 0.78); b.renderOrder = 2; }
    if (f.glasses) {
      const gm = mat(0x111111, { metalness: 0.6, roughness: 0.3 });
      [-1, 1].forEach((s) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.004, 6, 16), gm); t.position.set(s * 0.048, 0.015, 0.138); head.add(t); });
      bx(0.03, 0.004, 0.004, gm, 0, 0.018, 0.14, head);
      bx(0.004, 0.004, 0.12, gm, -0.08 * f.w, 0.02, 0.08, head); bx(0.004, 0.004, 0.12, gm, 0.08 * f.w, 0.02, 0.08, head);
    }
    if (f.scar) { const s = bx(0.006, 0.05, 0.006, mat(0x7a2a24), 0.075, -0.02, 0.112, head); s.rotation.z = 0.5; }
    // visible infection
    if (vis.sores) { for (let k = 0; k < 6; k++) { const s = sph(0.012 + Math.random() * 0.01, mat(0x8a1a12, { roughness: 0.4 }), (Math.random() - 0.5) * 0.18, (Math.random() - 0.5) * 0.2, 0, head); s.position.z = Math.sqrt(Math.max(0, 0.016 - s.position.x * s.position.x * 0.6)) + 0.01; } }
    if (vis.tumor) { const tm = mat(0x9a6a62, { roughness: 0.5 }); sph(0.07, tm, 0.1, -0.05, 0.05, head); sph(0.045, tm, 0.14, 0.02, 0.0, head); sph(0.06, tm, -0.05, -0.18, 0.06, head); }
    if (vis.eye3) { sph(0.024, mat(0xe0d8c0), 0, 0.075, 0.118, head); sph(0.013, mat(0x6a0a0a, { emissive: 0x330000 }), 0, 0.075, 0.13, head); }
    if (vis.bloodshot && vis.stage >= 2) { [-1, 1].forEach((s) => bx(0.004, 0.05, 0.004, mat(0x7a0a0a), s * 0.048, -0.015, 0.124, head)); }
    // cuts: raw slashes across the face
    if (vis.cuts) { const cm = mat(0x6a0c0a, { roughness: 0.4 }); [[0.06, -0.02, 0.6], [-0.05, 0.05, -0.5], [0.02, -0.07, 0.2]].forEach((q) => { const c = bx(0.006, 0.07, 0.006, cm, q[0] * f.w, q[1], 0.126, head); c.rotation.z = q[2]; c.position.z = Math.sqrt(Math.max(0.0001, 0.0175 - q[0] * q[0] - q[1] * q[1] * 0.7)) + 0.002; }); }
    // pimples: swollen red bumps with pale heads, clustered on the cheeks and forehead
    if (vis.pimples) { const pm = mat(0xc0383a, { roughness: 0.4 }), ph = mat(0xf0e0a0, { roughness: 0.3 }); [[-0.075, -0.02], [-0.06, 0.01], [0.07, -0.01], [0.08, 0.02], [0.03, 0.085], [-0.025, 0.09], [0.0, 0.1], [0.055, -0.045], [-0.05, -0.05]].forEach((q, k) => { const z = Math.sqrt(Math.max(0.0001, 0.0175 - q[0] * q[0] - q[1] * q[1] * 0.7)) + 0.002; const b = sph(0.0075 + (k % 3) * 0.002, pm, q[0] * f.w, q[1], 0, head); b.position.z = z; b.scale.z = 0.6; const t = sph(0.003, ph, q[0] * f.w, q[1] + 0.001, 0, head); t.position.z = z + 0.004; }); }
    // holes: small dark pits in the cheeks and forehead
    if (vis.holes) { const hm = mat(0x0a0404, { roughness: 1 }); [[-0.07, -0.02], [0.075, 0.0], [0.03, 0.08], [-0.03, 0.09], [0.05, -0.05]].forEach((q) => { const hsp = sph(0.011, hm, q[0] * f.w, q[1], 0, head); hsp.position.z = Math.sqrt(Math.max(0.0001, 0.0175 - q[0] * q[0] - q[1] * q[1] * 0.7)) + 0.002; hsp.scale.z = 0.3; }); }
    if (vis.spots) { const sm = mat(0xa8140c, { roughness: 0.5 }); [[-0.06, 0.06], [0.07, -0.03], [-0.04, -0.05], [0.03, 0.08], [0.08, 0.03], [-0.08, -0.01]].forEach((q) => { const sp = sph(0.014, sm, q[0] * f.w, q[1], 0, head); sp.position.z = Math.sqrt(Math.max(0.0001, 0.0175 - q[0] * q[0] - q[1] * q[1] * 0.7)) + 0.004; sp.scale.z = 0.4; }); }
    if (vis.spikes) { const bm = mat(0xcfc2a2, { roughness: 0.5 }); [-1, 1].forEach((sd) => { for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.14 + k * 0.03, 5), bm); sp.position.set(sd * (0.2 + k * 0.03), 1.52 + k * 0.02, -0.02); sp.rotation.z = -sd * (0.6 + k * 0.2); body.add(sp); } }); }
    const tents = [];
    if (vis.tentacles) { const tm = mat(0x4a2a34, { roughness: 0.4 }); for (let k = 0; k < 4; k++) { const tg = new THREE.Group(); tg.position.set((k - 1.5) * 0.04, 1.66, 0.06); body.add(tg); let par = tg; for (let j = 0; j < 4; j++) { const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.012 - j * 0.0025, 0.014 - j * 0.0025, 0.07, 5), tm); seg.position.y = -0.035; const jg = new THREE.Group(); jg.position.y = j ? -0.07 : 0; jg.add(seg); par.add(jg); par = jg; tents.push({ g: jg, k, j }); } tg.rotation.x = 2.6; tg.rotation.z = (k - 1.5) * 0.4; } }
    // UV-only marks (black veins that glow under the lamp)
    const uvG = new THREE.Group(); head.add(uvG); uvG.visible = false;
    if (vis.veins) {
      // blue veins that glow only in the UV beam
      const vm = new THREE.MeshBasicMaterial({ color: 0x3a7aff });
      for (let k = 0; k < 10; k++) { const sv = bx(0.005, 0.05 + Math.random() * 0.06, 0.004, vm, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.18, 0.128, uvG); sv.rotation.z = Math.random() * 3; sv.position.z = 0.118 + Math.random() * 0.012; }
      for (let k = 0; k < 6; k++) { const sv = bx(0.006, 0.16, 0.004, vm, (Math.random() - 0.5) * 0.09, -0.16, 0.065, uvG); sv.rotation.z = Math.random() - 0.5; }
    }
    if (v.readings.uv) {
      const vm = new THREE.MeshBasicMaterial({ color: 0x1a0030 });
      for (let k = 0; k < 9; k++) { const s = bx(0.006, 0.06 + Math.random() * 0.06, 0.004, vm, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, 0.13); s.rotation.z = Math.random() * 3; }
      for (let k = 0; k < 6; k++) { const s = bx(0.008, 0.18, 0.004, vm, (Math.random() - 0.5) * 0.12, 0, 0.0); s.position.set((Math.random() - 0.5) * 0.08, 1.62 - 1.78, 0.07); s.rotation.z = Math.random() - 0.5; }
    }
    // a faint white sheen on everybody under UV so the lamp feels like it does something
    const sheen = sph(0.135, new THREE.MeshBasicMaterial({ color: 0x5a3aff, transparent: true, opacity: 0.12, depthWrite: false }), 0, 0, 0, head, f.w, 1.18, 1.0); sheen.visible = false;
    g.userData = { mouth, talkT: 0, body, head, legL, legR, armL, armR, uvG, sheen, tents, twitch: vis.twitch, mimic: v.mimic, phase: Math.random() * 10, fall: 0, vomit: (v.vitKeys || []).includes('vomit'), shake: (v.vitKeys || []).includes('shake'), retch: 0, retchT: 3 + Math.random() * 4 };
    g.scale.setScalar(v.height);
    return g;
  }

  let decayCache = null;
  function decayTex() {
    if (decayCache) return decayCache;
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#a49c8c'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(${40 + Math.random() * 40 | 0},${30 + Math.random() * 30 | 0},${25},${0.25 + Math.random() * 0.4})`; g.beginPath(); g.ellipse(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 9, 2 + Math.random() * 6, Math.random() * 3, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = 'rgba(30,20,40,.6)'; g.lineWidth = 1.2;
    for (let i = 0; i < 14; i++) { g.beginPath(); let x = Math.random() * 128, y = Math.random() * 128; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 22; y += (Math.random() - 0.5) * 22; g.lineTo(x, y); } g.stroke(); }
    decayCache = new THREE.CanvasTexture(c); return decayCache;
  }
  function animate(g, dt, state, t) {
    const u = g.userData; if (!u) return;
    u.phase += dt;
    if (state === 'walk') {
      const s = Math.sin(u.phase * 7);
      u.legL.rotation.x = s * 0.5; u.legR.rotation.x = -s * 0.5; u.armL.rotation.x = -s * 0.4; u.armR.rotation.x = s * 0.4;
      u.body.position.y = Math.abs(Math.cos(u.phase * 7)) * 0.03;
    } else if (state === 'dead') {
      u.fall = Math.min(1, u.fall + dt * 2.2);
      u.body.rotation.x = -EP.smooth(u.fall) * Math.PI / 2; u.body.position.y = EP.smooth(u.fall) * 0.12;
    } else {
      u.legL.rotation.x = EP.damp(u.legL.rotation.x, 0, 8, dt); u.legR.rotation.x = EP.damp(u.legR.rotation.x, 0, 8, dt);
      u.armL.rotation.x = EP.damp(u.armL.rotation.x, 0, 8, dt); u.armR.rotation.x = EP.damp(u.armR.rotation.x, 0, 8, dt);
      u.body.position.y = Math.sin(u.phase * 1.6) * 0.006; // breathing
      u.head.rotation.y = Math.sin(u.phase * 0.4) * 0.12;
    }
    // talking: the jaw moves with the syllables, the head nods, one hand gestures
    if (u.talkT > 0 && state !== 'dead') {
      u.talkT -= dt; const k = u.phase;
      u.mouth.scale.y = 1 + Math.abs(Math.sin(k * 17) * Math.sin(k * 5.3)) * 4.5;
      u.head.rotation.x = Math.sin(k * 3.1) * 0.07; u.head.rotation.y = Math.sin(k * 1.3) * 0.15;
      u.armR.rotation.x = -0.5 - Math.abs(Math.sin(k * 2.2)) * 0.5; u.armR.rotation.z = Math.sin(k * 3) * 0.15;
    } else if (u.mouth) { u.mouth.scale.y = EP.damp(u.mouth.scale.y, 1, 10, dt); u.armR.rotation.z = EP.damp(u.armR.rotation.z, 0, 6, dt); }
    if (u.twitch && state !== 'dead' && Math.random() < 0.04) { u.head.rotation.z = (Math.random() - 0.5) * 0.5; u.head.rotation.x = (Math.random() - 0.5) * 0.3; }
    else if (u.twitch) { u.head.rotation.z = EP.damp(u.head.rotation.z, 0, 6, dt); }
    if (u.tents && u.tents.length) u.tents.forEach((t) => { t.g.rotation.x = Math.sin(u.phase * 3 + t.k + t.j * 0.8) * 0.35; t.g.rotation.z = Math.cos(u.phase * 2.3 + t.k) * 0.25; });
    // sick at the glass: a constant tremble, or doubling over to throw up every few seconds
    if (u.shake && state !== 'dead') { const j = Math.sin(u.phase * 47) * 0.018 + Math.sin(u.phase * 31) * 0.012; u.body.rotation.z = j; u.armL.rotation.z = j * 3; u.armR.rotation.z = -j * 3; u.head.rotation.x += Math.sin(u.phase * 53) * 0.01; }
    if (u.vomit && state === 'idle') {
      u.retchT -= dt;
      if (u.retchT <= 0 && u.retch <= 0) { u.retch = 1.6; u.retchT = 5 + Math.random() * 4; if (EP.visitors.onRetch) EP.visitors.onRetch(g); }
      if (u.retch > 0) { u.retch -= dt; const k = Math.sin(Math.min(1, (1.6 - u.retch) / 1.6) * Math.PI); u.body.rotation.x = k * 0.55; u.head.rotation.x = k * 0.35; u.mouth.scale.y = 1 + k * 5; u.armL.rotation.x = -k * 0.9; u.armR.rotation.x = -k * 0.7; }
      else u.body.rotation.x = EP.damp(u.body.rotation.x, 0, 6, dt);
    }
    if (u.mimic && state === 'idle') { u.head.rotation.y = 0; u.head.rotation.z = Math.sin(u.phase * 0.3) * 0.15; } // stares, tilts
  }
  function talk(g, sec) { if (g && g.userData) g.userData.talkT = Math.max(g.userData.talkT || 0, sec); }
  function setUV(g, on) { if (g && g.userData && g.userData.uvG) { g.userData.uvG.visible = on; g.userData.sheen.visible = on; } }

  function correctOf(v) { return v.verdict; }

  EP.visitors = { talk, generate, build, animate, setUV, drawPhoto, liquidationList, correctOf, sameDate, decayTex, SKIN, HAIR };
})(window.EP);
