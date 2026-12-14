/* Paperwork in the hands: the two notebooks as live canvas sheets on a 3D clipboard (check off rows
   with the pen, sign, rip the sheet out), the folder overlay that compares passport and entry paper,
   the reference sheet, and the radio tuning dial. */
(function (EP) {
  'use strict';
  const $ = EP.$;
  const D = { tuning: -1, tuneF: 98.0, tuneHold: 0, refOpen: false, shownKey: '', ripT: 0, ripNb: -1 };
  const NB = [0, 1, 2].map((i) => ({ marks: 0, signed: false, canvas: null, tex: null, sheetCanvas: null, sheetTex: null, sheetMarks: 0, pages: 5 }));
  const W = 420, H = 580, ROW0 = 140, ROWH = 50;
  function crit(i) { return i === 0 ? EP.days.CRIT : i === 1 ? EP.days.VIS : EP.days.VIT; }

  // ---------- notebook sheet canvases ----------
  function drawSheet(g, i, marks, signed, pages, torn) {
    // a pad with no sheets left is just the bare brown board of the clipboard
    if (!torn && pages <= 0) {
      g.fillStyle = '#2e1c0c'; g.fillRect(0, 0, W, H);
      for (let k = 0; k < 26; k++) { g.strokeStyle = 'rgba(' + (k % 2 ? '40,26,12' : '120,88,52') + ',.35)'; g.lineWidth = 1 + (k % 3); g.beginPath(); let y = k * 23 + (k * 7) % 11; g.moveTo(0, y); for (let x = 0; x <= W; x += 30) g.lineTo(x, y + Math.sin(x * 0.02 + k) * 4); g.stroke(); }
      return;
    }
    g.fillStyle = '#f2eee2'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(80,110,160,.25)'; g.lineWidth = 1; for (let y = 120; y < H; y += 31) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.strokeStyle = 'rgba(180,40,30,.35)'; g.beginPath(); g.moveTo(52, 0); g.lineTo(52, H); g.stroke();
    if (!torn) { g.fillStyle = '#d8d2c0'; for (let x = 20; x < W; x += 34) { g.beginPath(); g.arc(x, 10, 5, 0, Math.PI * 2); g.fill(); } }
    else { g.fillStyle = '#f2eee2'; g.beginPath(); g.moveTo(0, 0); for (let x = 0; x <= W; x += 12) g.lineTo(x, 6 + Math.random() * 10); g.lineTo(W, 0); g.fill(); }
    g.fillStyle = '#1d1a14'; g.font = '700 30px Oswald, Impact, sans-serif'; g.textAlign = 'left';
    g.fillText(i === 0 ? 'PAPERS CHECK' : i === 1 ? 'BODY EXAM' : 'VITALS', 64, 62);
    g.font = '18px "Special Elite", monospace'; g.fillStyle = '#5a4a30';
    g.fillText(i === 0 ? 'Mark what the entry paper gets wrong' : i === 1 ? 'Mark every sign on the citizen (UV for veins)' : 'Mark what the heart monitor shows', 64, 92);
    if (!torn) { g.textAlign = 'right'; g.fillText(pages + ' sheets left', i === 0 ? W - 16 : W - 104, H - 14); g.textAlign = 'left'; }
    crit(i).forEach((c, k) => {
      const y = ROW0 + k * ROWH;
      g.strokeStyle = '#1d1a14'; g.lineWidth = 3; g.strokeRect(64, y - 26, 34, 34);
      if (marks & c.bit) { g.strokeStyle = '#b3241b'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(68, y - 10); g.lineTo(80, y + 4); g.lineTo(100, y - 30); g.stroke(); }
      g.fillStyle = '#1d1a14'; g.font = '24px "Special Elite", monospace'; g.fillText((k + 1) + '. ' + c.label, 112, y);
    });
    const yS = ROW0 + crit(i).length * ROWH + 30;
    const n = crit(i).filter((c) => marks & c.bit).length;
    const per = i === 0 ? 1 : 2;
    g.fillStyle = '#3a2a14'; g.font = '20px "Special Elite", monospace'; g.fillText('Checked: ' + n + '  =  ' + n * per + (n * per === 1 ? ' point' : ' points'), 64, yS - 6);
    // body exam and vitals boxes are worth two points each: a little red +2 stamped at the bottom of the sheet
    if (per === 2) {
      g.save(); g.translate(W - 62, H - 66); g.rotate(-0.12);
      g.strokeStyle = 'rgba(179,36,27,.85)'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 30, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(179,36,27,.9)'; g.textAlign = 'center'; g.font = '700 28px Oswald, Impact, sans-serif'; g.fillText('+2', 0, 6);
      g.font = '11px Oswald, sans-serif'; g.fillText('PER BOX', 0, 22); g.restore(); g.textAlign = 'left';
    }
    g.strokeStyle = '#1d1a14'; g.lineWidth = 2; g.beginPath(); g.moveTo(64, yS + 52); g.lineTo(W - 40, yS + 52); g.stroke();
    g.fillText('Signature', 64, yS + 76);
    if (signed) { g.strokeStyle = '#20307a'; g.lineWidth = 3; g.beginPath(); let x = 80; g.moveTo(x, yS + 40); for (let k = 0; k < 14; k++) { x += 16; g.lineTo(x, yS + 26 + Math.sin(k * 1.7) * 14 + (k % 3) * 3); } g.stroke(); }
    else if (!torn) { g.fillStyle = 'rgba(179,36,27,.8)'; g.font = '18px Oswald, sans-serif'; g.fillText('Click here or press Enter to sign · then R to rip out', 64, yS + 98); }
    if (signed && !torn) { g.fillStyle = 'rgba(32,48,122,.85)'; g.font = '18px Oswald, sans-serif'; g.fillText('Signed. Press R to rip the sheet out.', 64, yS + 98); }
  }
  function nbTexture(i) { const nb = NB[i]; if (!nb.tex) { nb.canvas = EP.tex.canvas(W, H); nb.tex = new THREE.CanvasTexture(nb.canvas); redraw(i); } return nb.tex; }
  function sheetTexture(i) { const nb = NB[i]; if (!nb.sheetTex) { nb.sheetCanvas = EP.tex.canvas(W, H); nb.sheetTex = new THREE.CanvasTexture(nb.sheetCanvas); } return nb.sheetTex; }
  function redraw(i) { const nb = NB[i]; if (!nb.canvas) return; drawSheet(nb.canvas.getContext('2d'), i, nb.marks, nb.signed, nb.pages, false); nb.tex.needsUpdate = true; }
  function setPages(i, n) { if (NB[i].pages !== n) { NB[i].pages = n; redraw(i); } }
  function toggle(i, k) {
    const nb = NB[i], c = crit(i)[k]; if (!c || D.ripT > 0) return;
    if (nb.signed) { EP.fx.toast('Already signed. Rip this sheet out (R).', 'warn', 1500); return; }
    nb.marks ^= c.bit; EP.audio.scribble(0.25); redraw(i);
  }
  function sign(i) {
    const nb = NB[i]; if (nb.signed) return;
    if (!EP.game.visitorAtWindow()) { EP.fx.toast('Nobody is at the window to sign for.', 'warn'); return; }
    nb.signed = true; EP.audio.scribble(0.7); redraw(i);
  }
  function rip(i) {
    const nb = NB[i];
    if (!nb.signed) { EP.fx.toast('Sign the sheet first (Enter or click the signature line).', 'warn', 2000); return; }
    if (D.ripT > 0) return;
    D.ripT = 0.55; D.ripNb = i;
    EP.audio.rip(); EP.player.shake = 0.18;
    burst();
  }
  // the tear: the sheet peels off the clipboard, scraps fly, then the sheet is in your hand
  function finishRip(i) {
    const nb = NB[i];
    drawSheet(nb.sheetCanvas.getContext('2d'), i, nb.marks, true, 0, true); nb.sheetTex.needsUpdate = true;
    const marks = nb.marks;
    nb.marks = 0; nb.signed = false; redraw(i);
    EP.game.ripSheet(i, marks);
  }
  function burst() {
    const box = $('scraps'); if (!box) return;
    for (let k = 0; k < 14; k++) {
      const s = document.createElement('i');
      s.style.setProperty('--dx', ((Math.random() - 0.5) * 360) + 'px'); s.style.setProperty('--dy', (-80 - Math.random() * 220) + 'px'); s.style.setProperty('--r', ((Math.random() - 0.5) * 720) + 'deg');
      s.style.left = (46 + Math.random() * 8) + '%'; s.style.animationDelay = (Math.random() * 0.08) + 's';
      box.appendChild(s); setTimeout(() => s.remove(), 1100);
    }
  }
  function clickSheet(held, uv) {
    const i = held === 'nb1' ? 0 : held === 'nb2' ? 1 : 2, x = uv.x * W, y = (1 - uv.y) * H;
    const list = crit(i);
    for (let k = 0; k < list.length; k++) { const ry = ROW0 + k * ROWH; if (y > ry - 30 && y < ry + 14 && x > 50) { toggle(i, k); return; } }
    const yS = ROW0 + list.length * ROWH + 30;
    if (y > yS && y < yS + 90) { if (NB[i].signed) rip(i); else sign(i); }
  }
  function handAnim() {
    if (D.ripT > 0) { const t = 1 - D.ripT / 0.55; return { y: Math.sin(t * Math.PI) * 0.03, rz: Math.sin(t * 30) * 0.03 * (1 - t), x: 0 }; }
    if (D.drawT > 0) { const t = 1 - D.drawT / D.drawLen; return { x: Math.sin(t * 18) * 0.02, y: -0.05 - Math.cos(t * 13) * 0.015, rz: 0 }; }
    return null;
  }
  function update(dt) {
    if (D.ripT > 0) {
      D.ripT -= dt;
      const m = EP.player.held === 'nb' + (D.ripNb + 1) ? null : null; void m;
      const t = EP.clamp(1 - D.ripT / 0.55, 0, 1);
      const sheet = D.ripSheetMesh();
      if (sheet) { sheet.rotation.x = -t * 1.2; sheet.position.y = -0.01 + t * 0.06; sheet.position.z = 0.0052 + t * 0.05; sheet.rotation.z = t * 0.25; }
      if (D.ripT <= 0) { if (sheet) { sheet.rotation.set(0, 0, 0); sheet.position.set(0, -0.01, 0.0052); } finishRip(D.ripNb); }
    }
    if (D.drawT > 0) { D.drawT -= dt; EP.world.paintFolder(D.drawSym, 1 - Math.max(0, D.drawT) / D.drawLen); if (D.drawT <= 0) EP.world.paintFolder(D.drawSym, 1); }
    updateTune(dt);
  }
  D.ripSheetMesh = () => { const m = EP.player.model && EP.player.model('h_nb' + (D.ripNb + 1)); return m && m.userData.sheet; };
  function drawSymbol(sym, animate) {
    if (animate) { D.drawSym = sym; D.drawLen = 0.9; D.drawT = 0.9; EP.audio.scribble(0.9); }
    else EP.world.paintFolder(sym, sym ? 1 : 0);
  }

  // ---------- folder / single documents overlay ----------
  function field(parent, k, v, cls) {
    const r = document.createElement('div'); r.className = 'r';
    const a = document.createElement('span'); a.textContent = k; const b = document.createElement('b'); b.textContent = v; b.style.fontWeight = '400';
    if (cls) b.className = cls;
    r.appendChild(a); r.appendChild(b); parent.appendChild(r);
  }
  const today = (v) => EP.gameDate(v.day - 1);
  const dnum = (d) => d.y * 10000 + d.m * 100 + d.d;
  const expired = (d, v) => dnum(d) < dnum(today(v));
  // only the first day shows what does not hold up; after that the guard has to spot it alone
  const hl = (v, bad) => (bad && EP.game.deskHelp && EP.game.deskHelp() ? 'alt' : '');
  // both documents carry the same lines in the same order, so a wrong entry sits right beside the
  // true one; anything that does not hold up is underlined in red on the entry paper
  function passport(v) {
    const d = document.createElement('div'); d.className = 'doc id static';
    const h = document.createElement('h5'); h.textContent = 'Internal passport · true record'; d.appendChild(h);
    const parts = v.name.split(' ');
    field(d, 'Surname', parts.slice(1).join(' ')); field(d, 'Name', parts[0]); field(d, 'ID number', v.idNo);
    field(d, 'Valid until', EP.dateStr(v.expiry), hl(v, expired(v.expiry, v))); field(d, 'Date of birth', EP.dateStr(v.dob));
    field(d, 'Reason for entry', '—'); field(d, 'Destination', '—');
    const s2 = document.createElement('div'); s2.className = 'seal'; s2.style.borderColor = s2.style.color = '#a8221a'; s2.textContent = '★ SAN. COMM.'; d.appendChild(s2);
    return d;
  }
  function entryPaper(v) {
    const d = document.createElement('div'); d.className = 'doc permit static';
    const h = document.createElement('h5'); h.textContent = 'Entry paper · Form 7-B · as presented'; d.appendChild(h);
    const P = v.paper, parts = P.name.split(' '), tp = v.name.split(' ');
    const valid = EP.days.validReasons(v.seed, v.day);
    field(d, 'Surname', parts.slice(1).join(' '), hl(v, parts.slice(1).join(' ') !== tp.slice(1).join(' ')));
    field(d, 'Name', parts[0], hl(v, parts[0] !== tp[0]));
    field(d, 'ID number', P.idNo, hl(v, P.idNo !== v.idNo));
    field(d, 'Valid until', EP.dateStr(P.expiry), hl(v, !EP.visitors.sameDate(P.expiry, v.expiry) || expired(P.expiry, v)));
    field(d, 'Date of birth', EP.dateStr(P.dob || v.dob), hl(v, P.dob && !EP.visitors.sameDate(P.dob, v.dob)));
    field(d, 'Reason for entry', P.reason, hl(v, !valid.includes(P.reason)));
    field(d, 'Destination', P.dest || '—', hl(v, !!v.destLie));
    const sig = document.createElement('div'); sig.className = 'sig'; sig.textContent = parts[1] || P.name; d.appendChild(sig);
    return d;
  }
  function dayStrip(v) {
    const d = document.createElement('div'); d.className = 'dayStrip';
    d.textContent = 'Today ' + EP.dateStr(today(v)) + '  ·  valid reasons: ' + EP.days.validReasons(v.seed, v.day).join(', ') + '  ·  red underline = does not hold up';
    return d;
  }
  // the folder (or a single document) stays shut in your hand until you open it with a click;
  // open, it fills the view with the commands beside it, and you close it yourself
  D.open = false;
  function canOpen(held) { return held === 'folder' || held === 'id' || held === 'paper'; }
  function openFolder() { if (!canOpen(EP.player.held)) return; D.open = true; D.shownKey = ''; EP.player.busy = true; EP.audio.paper(); $('folderOpen').classList.remove('hidden'); }
  function closeFolder() { if (!D.open) return; D.open = false; EP.player.busy = false; EP.audio.paper(); $('folderOpen').classList.add('hidden'); }
  function showHands(held, v, f) {
    if (D.open && !canOpen(held)) closeFolder();
    const hint = $('folderHint');
    if (canOpen(held) && !D.open) { hint.classList.remove('hidden'); hint.textContent = (held === 'folder' ? 'Folder in hand' : held === 'id' ? 'Passport in hand' : 'Entry paper in hand') + ' — click to open it · E: put it down'; }
    else hint.classList.add('hidden');
    if (!D.open) return;
    const key = held + ':' + (v ? v.day + '.' + v.idx : '-') + ':' + JSON.stringify(f || {});
    if (key === D.shownKey) return;
    D.shownKey = key;
    const box = $('foDocs'); box.textContent = '';
    $('foTitle').textContent = held === 'folder' ? 'CASE FILE · POST 9' : held === 'id' ? 'PASSPORT' : 'ENTRY PAPER';
    const left = document.createElement('div'), right = document.createElement('div'); left.className = 'foPage'; right.className = 'foPage';
    if (v) {
      $('foDay').textContent = 'Today ' + EP.dateStr(today(v)) + (hl(v, true) ? ' · valid reasons: ' + EP.days.validReasons(v.seed, v.day).join(', ') + ' · red underline = does not hold up' : '');
      if ((held === 'folder' && f.id) || held === 'id') left.appendChild(passport(v)); else { const e = document.createElement('div'); e.className = 'foEmpty'; e.textContent = held === 'folder' ? 'No passport in the folder yet' : ''; left.appendChild(e); }
      if ((held === 'folder' && f.paper) || held === 'paper') right.appendChild(entryPaper(v)); else { const e = document.createElement('div'); e.className = 'foEmpty'; e.textContent = held === 'folder' ? 'No entry paper in the folder yet' : ''; right.appendChild(e); }
    } else { $('foDay').textContent = 'Nobody is at the window.'; }
    box.appendChild(left); box.appendChild(right);
    // the signed sheets you put in the folder lie inside it, each as it was checked off
    const sh = $('foSheets'); if (sh) { sh.textContent = '';
      if (held === 'folder') [[f.s1, 0, f.m1], [f.s2, 1, f.m2], [f.s3, 2, f.m3]].forEach(([inside, i, marks]) => {
        if (!inside) return; const c = document.createElement('canvas'); c.width = W; c.height = H; c.className = 'foSheet';
        drawSheet(c.getContext('2d'), i, marks || 0, true, 0, true); sh.appendChild(c); }); }
    const st = $('foStatus'); st.textContent = '';
    if (held === 'folder') {
      const lines = [
        [f.id, 'Passport inside'], [f.paper, 'Entry paper inside'], [f.s1, 'Papers sheet inside' + (f.s1 ? ' (' + f.c1 + ' checked · ' + f.c1 + ' pt)' : '')]
      ];
      if (f.needVis) lines.push([f.s2, 'Body exam sheet inside' + (f.s2 ? ' (' + f.c2 + ' checked · ' + f.c2 * 2 + ' pt)' : '')]);
      if (f.needVit) lines.push([f.s3, 'Vitals sheet inside' + (f.s3 ? ' (' + f.c3 + ' checked · ' + f.c3 * 2 + ' pt)' : '')]);
      if (f.s1 || f.s2 || f.s3) lines.push([true, 'Points so far: ' + EP.days.points(f.s1 ? f.c1 : 0, f.s2 ? f.c2 : 0, f.s3 ? f.c3 : 0)]);
      lines.push([!!f.sym, f.sym ? 'Symbol: ' + { g: 'GREEN — pass', y: 'YELLOW — quarantine', r: 'RED — kill' }[f.sym] : 'No symbol drawn yet (1–3 green · 4–6 officer\'s decision: green or yellow · 7–10 yellow · 11–12 red)']);
      lines.forEach(([ok, t]) => { const li = document.createElement('li'); li.className = ok ? 'ok' : ''; li.textContent = (ok ? '✓ ' : '○ ') + t; st.appendChild(li); });
    }
  }

  // ---------- reference sheet ----------
  function openRef(day, seed) {
    D.refOpen = true;
    const b = $('refBody'); b.textContent = '';
    const h = document.createElement('h4'); h.textContent = 'Today: ' + EP.dateStr(EP.gameDate(day - 1)); b.appendChild(h);
    const h2 = document.createElement('h4'); h2.textContent = 'Valid reasons for entry'; b.appendChild(h2);
    const ul = document.createElement('ul'); EP.days.validReasons(seed, day).forEach((r) => { const li = document.createElement('li'); li.textContent = r; ul.appendChild(li); }); b.appendChild(ul);
    const h3 = document.createElement('h4'); h3.textContent = 'Papers notebook'; b.appendChild(h3);
    const ol = document.createElement('ol'); EP.days.CRIT.forEach((c) => { const li = document.createElement('li'); li.textContent = c.label + ' — ' + c.help; ol.appendChild(li); }); b.appendChild(ol);
    if (day >= 2) { const h4 = document.createElement('h4'); h4.textContent = 'Body exam notebook · +2 points a box'; b.appendChild(h4); const ol2 = document.createElement('ol'); EP.days.VIS.forEach((c) => { const li = document.createElement('li'); li.textContent = c.label + ' — ' + c.help; ol2.appendChild(li); }); b.appendChild(ol2); }
    if (day >= 3) { const h5 = document.createElement('h4'); h5.textContent = 'Vitals notebook (scanner and what you see) · +2 points a box'; b.appendChild(h5); const ol3 = document.createElement('ol'); EP.days.VIT.forEach((c) => { const li = document.createElement('li'); li.textContent = c.label + ' — ' + c.help; ol3.appendChild(li); }); b.appendChild(ol3); }
    const p = document.createElement('p'); p.textContent = EP.days.bandsText(); b.appendChild(p);
    $('refView').classList.remove('hidden');
  }
  function closeRef() { D.refOpen = false; $('refView').classList.add('hidden'); }

  // ---------- radio tuning ----------
  function openTune(i, target) { D.tuning = i; D.target = target; D.tuneHold = 0; D.tuneF = +(88 + Math.random() * 20).toFixed(1); EP.player.busy = true; $('tuneName').textContent = 'Radio ' + (i === 0 ? 'A' : 'B'); $('tuneView').classList.remove('hidden'); }
  function closeTune() { if (D.tuning < 0) return; D.tuning = -1; EP.player.busy = false; EP.audio.setStatic(0, 0); $('tuneView').classList.add('hidden'); }
  function updateTune(dt) {
    if (D.tuning < 0) return;
    const k = EP.player.keys, rate = (k.ShiftLeft || k.ShiftRight) ? 0.6 : 3.5;
    if (k.KeyA || k.ArrowLeft) D.tuneF -= rate * dt;
    if (k.KeyD || k.ArrowRight) D.tuneF += rate * dt;
    D.tuneF = EP.clamp(D.tuneF, 88, 108);
    const q = EP.clamp(1 - Math.abs(D.tuneF - D.target) / 2.2, 0, 1) ** 2;
    EP.audio.setStatic(1 - q * 0.9, q);
    $('tuneFreq').textContent = D.tuneF.toFixed(2) + ' MHz'; $('tuneNeedle').style.left = ((D.tuneF - 88) / 20 * 100) + '%'; $('tuneSig').style.width = Math.round(q * 100) + '%';
    if (q > 0.93) { D.tuneHold += dt; $('tuneState').textContent = 'Signal clean… hold it'; if (D.tuneHold > 1.2) { EP.game.radioLock(D.tuning, D.tuneF); EP.audio.radioBell(); closeTune(); } }
    else { D.tuneHold = 0; $('tuneState').textContent = q > 0.5 ? 'Voices under the static…' : 'Static'; }
  }
  function wheel(e) { if (D.tuning < 0) return; D.tuneF = EP.clamp(D.tuneF + (e.deltaY > 0 ? -0.05 : 0.05), 88, 108); }

  function key(code) {
    if (D.open && (code === 'Escape' || code === 'KeyQ' || code === 'KeyE' || code === 'Space')) { closeFolder(); return code !== 'KeyE' || true; }
    if (D.tuning >= 0) { if (code === 'KeyE' || code === 'Escape') { closeTune(); return true; } return code !== 'KeyF'; }
    if (D.refOpen && (code === 'KeyE' || code === 'Escape')) { closeRef(); return true; }
    const held = EP.player.held;
    if (held === 'nb1' || held === 'nb2' || held === 'nb3') {
      const i = held === 'nb1' ? 0 : held === 'nb2' ? 1 : 2, m = /^Digit([1-9])$/.exec(code);
      if (m && +m[1] <= crit(i).length) { toggle(i, +m[1] - 1); return true; }
      if (code === 'Enter') { sign(i); return true; }
      if (code === 'KeyR') { rip(i); return true; }
    }
    return false;
  }
  function resetNotebooks() { NB.forEach((nb, i) => { nb.marks = 0; nb.signed = false; redraw(i); }); }
  function init() { $('refClose').addEventListener('click', closeRef); window.addEventListener('wheel', wheel, { passive: true }); }

  Object.assign(D, { openFolder, closeFolder, canOpen, init, nbTexture, sheetTexture, setPages, clickSheet, handAnim, update, drawSymbol, showHands, openRef, closeRef, openTune, closeTune, key, resetNotebooks, NB });
  EP.desk = D;
})(window.EP);
