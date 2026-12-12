/* Exclusion Post 9 — utilities shared by every module */
window.EP = window.EP || {};
(function (EP) {
  'use strict';

  // ---------- deterministic random ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(...parts) {
    let h = 2166136261 >>> 0;
    const s = parts.join('|');
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function RNG(seed) {
    const r = mulberry32(seed >>> 0);
    const api = {
      next: r,
      range: (a, b) => a + (b - a) * r(),
      int: (a, b) => Math.floor(a + (b - a + 1) * r()),
      pick: (arr) => arr[Math.floor(r() * arr.length)],
      chance: (p) => r() < p,
      shuffle: (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; },
      weighted: (pairs) => { let tot = 0; for (const p of pairs) tot += p[1]; let x = r() * tot; for (const p of pairs) { x -= p[1]; if (x <= 0) return p[0]; } return pairs[pairs.length - 1][0]; }
    };
    return api;
  }

  // ---------- math ----------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const dist2 = (ax, az, bx, bz) => { const dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); };
  const angLerp = (a, b, t) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return a + d * t; };
  const damp = (cur, target, rate, dt) => lerp(cur, target, 1 - Math.exp(-rate * dt));

  // ---------- strings ----------
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const pad2 = (n) => (n < 10 ? '0' : '') + n;
  function clockStr(mins) { mins = Math.floor(mins); const h = Math.floor(mins / 60) % 24, m = mins % 60; return pad2(h) + ':' + pad2(m); }

  // in-game calendar: day 1 = 3 Nov 1987
  const BASE = { y: 1987, m: 11, d: 3 };
  function gameDate(offsetDays) {
    const dt = new Date(BASE.y, BASE.m - 1, BASE.d + offsetDays);
    return { y: dt.getFullYear(), m: dt.getMonth() + 1, d: dt.getDate(), n: dt.getFullYear() * 10000 + (dt.getMonth() + 1) * 100 + dt.getDate() };
  }
  function dateStr(g) { return pad2(g.d) + '.' + pad2(g.m) + '.' + g.y; }
  function dateNum(day, offset) { return gameDate(day - 1 + offset); }

  // ---------- name pools (fictional) ----------
  const NAMES = {
    m: ['Aleksei', 'Boris', 'Dmitri', 'Fyodor', 'Grigori', 'Ivan', 'Kirill', 'Lev', 'Maksim', 'Nikolai', 'Oleg', 'Pavel', 'Roman', 'Semyon', 'Timur', 'Vadim', 'Yuri', 'Anatoly', 'Gennady', 'Mikhail', 'Stepan', 'Viktor', 'Arkady', 'Ruslan', 'Zakhar'],
    f: ['Anna', 'Darya', 'Elena', 'Galina', 'Irina', 'Ksenia', 'Larisa', 'Marina', 'Nadia', 'Olga', 'Polina', 'Raisa', 'Svetlana', 'Tamara', 'Valentina', 'Vera', 'Yulia', 'Zoya', 'Lyudmila', 'Nina', 'Alla', 'Inna', 'Klavdia', 'Lidia', 'Sofia'],
    last: ['Abramov', 'Belov', 'Chernov', 'Danilov', 'Egorov', 'Frolov', 'Gusev', 'Isaev', 'Kozlov', 'Lebedev', 'Morozov', 'Novikov', 'Orlov', 'Petrov', 'Rybakov', 'Sokolov', 'Tarasov', 'Ulyanov', 'Volkov', 'Zaitsev', 'Baranov', 'Gromov', 'Kuznetsov', 'Medvedev', 'Popov', 'Savin', 'Titov', 'Yakovlev', 'Zhukov', 'Krylov', 'Mironov', 'Osipov']
  };
  const REGIONS = ['Zaretsk', 'Belogorsk', 'Krasnodol', 'Volkovo', 'Lesnoy', 'Morozovsk', 'Gorsk-9', 'Ozyorsk', 'Tikhvin', 'Ust-Kama'];
  const PURPOSES = ['Visiting family', 'Returning to work', 'Medical treatment', 'Evacuation order', 'Delivering supplies', 'Transfer to a new posting', 'Funeral', 'Collecting a pension'];
  const DOCTORS = ['Dr. Orlov', 'Dr. Saveliev', 'Dr. Petrenko', 'Dr. Yashina'];
  const BLOOD = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+'];

  // ---------- tiny event bus ----------
  const listeners = {};
  const bus = {
    on(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); },
    emit(ev, ...a) { (listeners[ev] || []).forEach((f) => { try { f(...a); } catch (e) { console.error(e); } }); }
  };

  // ---------- local save ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ep9.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ep9.' + k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };

  const $ = (id) => document.getElementById(id);

  Object.assign(EP, { RNG, hash, clamp, lerp, smooth, dist2, angLerp, damp, esc, pad2, clockStr, gameDate, dateStr, dateNum, NAMES, REGIONS, PURPOSES, DOCTORS, BLOOD, bus, store, $ });
})(window.EP);
