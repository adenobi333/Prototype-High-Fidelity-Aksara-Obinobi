/* ==========================================================================
   script.js — Obinobi simulasi booth (Revisi 2)
   Tanpa backend, tanpa data pribadi. State hanya di memori (kecuali status mute).
   Bagian: util · data turunan · state · umpan balik tekan · suara · header/menu ·
           standby→discover→cerita · Learn · router · reset idle · init
   ========================================================================== */
(() => {
'use strict';
const D = OBI;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function el(tag, props, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? '' : v);
  }
  kids.flat().forEach(c => { if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(c)); });
  return n;
}
const aks = (t, cls = '') => el('span', { class: 'aks ' + cls, 'aria-hidden': 'true' }, t);

/* Tampilan Latin dari ketikan: eee→è, euu→ê, ooo→ô, q→ʔ (glotal) */
function latin(s) {
  return s.replace(/eee/g, 'è').replace(/Eee/g, 'È').replace(/euu/g, 'ê').replace(/Euu/g, 'Ê')
          .replace(/ooo/g, 'ô').replace(/Ooo/g, 'Ô').replace(/[qQ]/g, 'ʔ');
}
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- data turunan ---------- */
const ALL = [
  ...D.VOWELS.map(v => ({ ...v, kind: 'vokal' })),
  ...D.CONSONANTS.map(c => ({ ...c, kind: 'konsonan' }))
];
const findLetter = id => ALL.find(l => l.typed === id);

/* ---------- state (memori saja) ---------- */
const fresh = () => ({ tab: 'vokal', cs: 'kecil', letter: 'a', cell: null });
let S = fresh();
const cased = t => (S.cs === 'kapital' ? cap(t) : t);

/* Teks tampilan huruf */
function disp(L) {
  if (L.kind === 'vokal') return latin(cased(L.typed));
  if (L.typed === 'q') return 'ʔ';
  return cased(L.label);                       // "kh / x / q" tetap; kapital → "Kh / x / q", "F / v"
}
const subOf = L => (L.typed === 'q' ? 'glotal' : (L.sub || ''));

/* ==========================================================================
   UMPAN BALIK TEKAN
   pointerdown → .is-pressed segera. Klik asli ditahan, lalu klik tiruan
   dikirim ≥150 ms setelah sentuhan, supaya efek tekan terlihat saat layar direkam/dibagikan.
   Opt-out: data-nodelay / data-nopress.
   ========================================================================== */
const PRESSABLE = 'button, [role="button"], .lcard, .cell';
const HOLD_SHOW = 170, HOLD_ACT = 150;
const pressedSet = new Set();

function pressEl(t) {
  clearTimeout(t._rt);
  t._pt = performance.now();
  t.classList.add('is-pressed');
  pressedSet.add(t);
}
function releaseEl(t, minShow = HOLD_SHOW) {
  const wait = Math.max(0, minShow - (performance.now() - (t._pt || 0)));
  clearTimeout(t._rt);
  t._rt = setTimeout(() => { t.classList.remove('is-pressed'); pressedSet.delete(t); }, wait);
}
const canPress = t => t && !t.disabled && t.getAttribute('aria-disabled') !== 'true' && !t.hasAttribute('data-nopress');

document.addEventListener('pointerdown', e => {
  const t = e.target.closest && e.target.closest(PRESSABLE);
  if (canPress(t)) pressEl(t);
}, true);
['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, () => {
  pressedSet.forEach(t => releaseEl(t));
}, true));

document.addEventListener('click', e => {
  if (e.__replay) return;
  unlockAudio(e);                                 // klik asli = gestur tepercaya (Safari)
  const t = e.target.closest && e.target.closest(PRESSABLE);
  if (!canPress(t) || t.hasAttribute('data-nodelay')) return;
  e.stopImmediatePropagation(); e.preventDefault();
  if (t._busy) return;
  t._busy = true;
  if (!t.classList.contains('is-pressed')) pressEl(t);   // aktivasi lewat keyboard
  const wait = Math.max(0, HOLD_ACT - (performance.now() - t._pt));
  setTimeout(() => {
    t._busy = false;
    const ev = new MouseEvent('click', { bubbles: true, cancelable: true, view: window });
    ev.__replay = true;
    t.dispatchEvent(ev);
    releaseEl(t);
  }, wait);
}, true);
document.addEventListener('touchend', e => unlockAudio(e), { capture: true, passive: true });

/* ==========================================================================
   SUARA
   playSound(key): audio/{key}.mp3 bila ada, kalau tidak → speechSynthesis id-ID.
   ========================================================================== */
const A = { muted: false, el: null, unlocked: false, probe: {}, voice: null };
try { A.muted = localStorage.getItem('obi-mute') === '1'; } catch (_) {}
const SILENT = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

function unlockAudio(e) {
  if (A.unlocked || (e && e.isTrusted === false)) return;
  A.unlocked = true;
  try {
    A.el = A.el || new Audio();
    A.el.src = SILENT; const p = A.el.play(); if (p && p.catch) p.catch(() => {});
  } catch (_) {}
  try {
    if ('speechSynthesis' in window) { const u = new SpeechSynthesisUtterance('a'); u.volume = 0; u.lang = 'id-ID'; speechSynthesis.speak(u); }
  } catch (_) {}
}
function pickVoice() {
  if (!('speechSynthesis' in window)) return null;
  const vs = speechSynthesis.getVoices();
  if (!vs.length) return null;
  return vs.find(v => /^id[-_]ID$/i.test(v.lang)) || vs.find(v => /^id/i.test(v.lang)) || null;
}
if ('speechSynthesis' in window) {
  speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', () => { A.voice = pickVoice(); });
  A.voice = pickVoice();
}
/* eee/euu→e, ooo→o, q depan dibuang, q sendiri = senyap; konsonan sendiri + "a" */
function spokenText(key) {
  let k = key.toLowerCase().replace(/eee|euu/g, 'e').replace(/ooo/g, 'o');
  if (k === 'q') return null;
  if (k[0] === 'q') k = k.slice(1);
  if (!/[aiueo]$/.test(k)) k += 'a';
  return k;
}
function speak(key) {
  const txt = spokenText(key);
  if (!txt || !('speechSynthesis' in window)) return;
  try {
    const u = new SpeechSynthesisUtterance(txt);
    u.lang = 'id-ID'; u.rate = .8;
    const v = A.voice || pickVoice(); if (v) u.voice = v;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (_) {}
}
function hasFile(key) {
  if (key in A.probe) return A.probe[key];
  const url = D.AUDIO.dir + key + D.AUDIO.ext;
  A.probe[key] = fetch(url, { method: 'HEAD' }).then(r => (A.probe[key] = r.ok), () => (A.probe[key] = false));
  return A.probe[key];
}
function playFile(key) {
  try {
    A.el = A.el || new Audio();
    A.el.src = D.AUDIO.dir + key + D.AUDIO.ext;
    const p = A.el.play();
    if (p && p.catch) p.catch(() => speak(key));
  } catch (_) { speak(key); }
}
function playSound(key) {
  if (A.muted || !key) return;
  try { speechSynthesis.cancel(); if (A.el) A.el.pause(); } catch (_) {}
  const h = hasFile(key);
  if (h === true) return playFile(key);
  if (h === false) return speak(key);
  h.then(ok => (ok ? playFile(key) : speak(key)));
}
function setMute(m) {
  A.muted = m;
  try { localStorage.setItem('obi-mute', m ? '1' : '0'); } catch (_) {}
  if (m) { try { speechSynthesis.cancel(); if (A.el) A.el.pause(); } catch (_) {} }
  paintMute();
}
function paintMute() {
  const b = $('#btnMute');
  b.setAttribute('aria-pressed', A.muted ? 'true' : 'false');
  $('#muteTxt').textContent = A.muted ? 'Suara: mati' : 'Suara: nyala';
  $('#muteIco').innerHTML = `<svg viewBox="0 0 24 24">${A.muted ? D.ICONS.soundOff : D.ICONS.soundOn}</svg>`;
}

/* ==========================================================================
   HEADER & MENU
   ========================================================================== */
function fillIcons(scope = document) {
  $$('.ico[data-icon]', scope).forEach(n => { n.innerHTML = `<svg viewBox="0 0 24 24">${D.ICONS[n.dataset.icon] || ''}</svg>`; });
}
function buildMenu() {
  const ul = $('#menuList'); ul.innerHTML = '';
  D.MENU.forEach(m => {
    const li = el('li');
    if (m.children) {
      li.append(
        el('button', { class: 'mi', type: 'button', 'data-stage': m.id, 'data-toggle': m.id, 'aria-expanded': 'false' },
          el('span', { class: 'ico', 'data-icon': m.icon }), el('span', { class: 'lbl' }, m.label),
          el('span', { class: 'ico chev', 'data-icon': 'chevron' })),
        el('ul', { class: 'sub', id: 'sub-' + m.id }, m.children.map(c =>
          el('li', {}, el('button', { class: 'mi', type: 'button', 'data-go': c.go, 'data-sub': c.id }, el('span', { class: 'lbl' }, c.label)))))
      );
    } else {
      li.append(el('button', { class: 'mi', type: 'button', 'data-stage': m.id, 'data-go': m.go },
        el('span', { class: 'ico', 'data-icon': m.icon }), el('span', { class: 'lbl' }, m.label)));
    }
    ul.append(li);
  });
  fillIcons(ul);
}
function setAccordion(open) {
  const b = $('[data-toggle="learn"]'), s = $('#sub-learn');
  b.setAttribute('aria-expanded', open ? 'true' : 'false');
  s.classList.toggle('open', open);
}
function openMenu() {
  $('#drawer').classList.add('open'); $('#menuScrim').classList.add('open');
  $('#drawer').setAttribute('aria-hidden', 'false'); $('#burger').setAttribute('aria-expanded', 'true');
}
function closeMenu() {
  $('#drawer').classList.remove('open'); $('#menuScrim').classList.remove('open');
  $('#drawer').setAttribute('aria-hidden', 'true'); $('#burger').setAttribute('aria-expanded', 'false');
}
function stageOf(r) {
  if (AWAL[r.name]) return 'discover';
  if (LEARN[r.name]) return 'learn';
  return (D.SOON[r.name] || {}).stage || 'discover';
}
function paintMenu(r) {
  const st = stageOf(r);
  $$('#menuList .mi[data-stage]').forEach(b => {
    const on = b.dataset.stage === st;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  $$('#menuList [data-sub]').forEach(b => {
    const on = st === 'learn' && b.dataset.sub === r.name;
    b.classList.toggle('active', on);
  });
  if (st === 'learn') setAccordion(true);
}

/* ==========================================================================
   STANDBY → DISCOVER → CERITA
   ========================================================================== */
const G = { vw: 0, vh: 0, hh: 64, T: .9, P: .7, S: 0, key: '', land: true, F: 100, W: 0, H: 0, sD: 1, m100: 0 };
let screen = 'awal';
let heroReady = false;

function readVH() {
  const probe = $('#probe');
  const h = probe && probe.offsetHeight;
  G.vh = Math.round(h > 200 ? h : innerHeight);     // svh: tidak berubah saat bar Safari menyusut
}
function measureHero() {
  const m = $('#measure');
  let max = 0;
  G.wmap = {};
  [...new Set(D.STANDBY_SEQ)].forEach(s => { m.textContent = s; const w = m.getBoundingClientRect().width; G.wmap[s] = w; max = Math.max(max, w); });
  G.m100 = max || 400;
}
function layoutAwal() {
  const awal = $('#awal');
  G.S = G.vh * (G.T + 3 * G.P);
  awal.style.height = (G.vh + G.S) + 'px';
  // penanda snap lembut
  $$('.snap', awal).forEach(n => n.remove());
  [0, G.T, G.T + G.P, G.T + 2 * G.P].forEach(k => awal.append(el('i', { class: 'snap', style: `top:${Math.round(k * G.vh)}px` })));
  if (!heroReady) return;
  // ukuran hero kuning
  G.land = G.vw > G.vh * 1.05;
  const F = Math.max(60, Math.min(.74 * G.vw / G.m100 * 100, .27 * G.vh, 300));
  G.F = F;
  const hero = $('#hero');
  G.W = Math.ceil(G.m100 * F / 100) + 6;
  hero.style.width = G.W + 'px';
  $('#heroAks').style.fontSize = F + 'px';
  $('#heroLatin').style.fontSize = Math.max(20, F * .2) + 'px';
  G.H = hero.offsetHeight;
  const tw = G.land ? .40 * G.vw : .80 * G.vw;
  G.sD = Math.min(1, tw / G.W);
  // judul Discover
  const dt = $('#dtitle');
  dt.style.top = (G.land ? Math.max(G.hh + 16, G.vh * .2) : G.hh + 18) + 'px';
  dt.style.width = (G.land ? Math.min(G.vw * .46, 760) : G.vw - 2 * Math.max(16, G.vw * .03)) + 'px';
}
function measure(force) {
  readVH();
  const key = [innerWidth, G.vh, screen].join('x');
  if (!force && key === G.key) return;
  G.key = key; G.vw = innerWidth;
  G.hh = $('#top').offsetHeight || 64;
  root.style.setProperty('--vh', G.vh + 'px');
  if (screen === 'awal') { layoutAwal(); frame(); }
}

/* Latar acak: dibangun SEKALI, selalu sama (PRNG ber-seed) */
function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
function buildBg() {
  const rnd = mulberry32(20261218), f = $('#bgfield'); f.innerHTML = '';
  const cons = D.CONSONANTS.map(c => c.typed).filter(t => t !== 'q');
  const vows = ['a', 'i', 'u', 'e', 'o', 'a', 'i', 'u', 'eee', 'euu', 'ooo'];
  const pick = a => a[Math.floor(rnd() * a.length)];
  const R = (a, b) => a + rnd() * (b - a);
  for (let i = 0; i < 44; i++) {
    let t = pick(cons) + pick(vows); if (rnd() < .25) t = cap(t);
    const d = R(80, 160);
    const n = aks(t, 'bgg');
    n.style.cssText = `--x:${R(-4, 104).toFixed(1)}%;--y:${R(-4, 104).toFixed(1)}%;--s:${R(14, 44).toFixed(1)};--r:${R(-40, 40).toFixed(1)}deg;` +
      `--a:${R(.1, .24).toFixed(2)};--d:${d.toFixed(0)}s;--dl:-${R(0, d).toFixed(0)}s;` +
      `--dx:${R(-60, 60).toFixed(0)}px;--dy:${R(-50, 50).toFixed(0)}px;--dr:${R(-10, 10).toFixed(1)}deg`;
    f.append(n);
  }
}

/* Aksara kuning berganti: ketikan per tombol */
let seqI = 0;
const UNIT = /Eee|Euu|Ooo|eee|euu|ooo|kh|ng|ny|sy|Kh|Ng|Ny|Sy|[\s\S]/g;
async function heroLoop() {
  const hA = $('#heroAks'), hL = $('#heroLatin');
  while (true) {
    if (screen !== 'awal' || document.hidden) { await sleep(400); continue; }
    const s = D.STANDBY_SEQ[seqI++ % D.STANDBY_SEQ.length];
    const u = s.match(UNIT);
    hA.style.width = Math.ceil((G.wmap[s] || G.m100) * G.F / 100 + 4) + 'px';
    hA.textContent = ''; hL.textContent = '';
    await sleep(260);
    for (let k = 1; k <= u.length; k++) {
      const pre = u.slice(0, k).join('');
      hA.textContent = pre; hL.textContent = cap(latin(pre));
      await sleep(190);
    }
    await sleep(1150);
  }
}

/* Koreografi gulir — hanya transform/opacity, digerakkan rAF */
let dirty = false, capIdx = -1, capTimer = 0;
function setCaption(i) {
  if (i === capIdx) return;
  const c = $('#caption');
  const first = capIdx < 0;
  capIdx = i;
  clearTimeout(capTimer);
  if (first) { c.textContent = D.DISCOVER.captions[i]; return; }
  c.classList.add('swap');
  capTimer = setTimeout(() => { c.textContent = D.DISCOVER.captions[i]; c.classList.remove('swap'); }, 170);
}
function frame() {
  dirty = false;
  if (screen !== 'awal' || !heroReady) return;
  const y = window.scrollY, { vw, vh } = G;
  const Tpx = G.T * vh, S = G.S;
  const p = clamp(y / Tpx), e = ease(p);
  const exit = clamp((y - (S - .3 * vh)) / (.6 * vh));

  // header muncul saat mulai digulir
  const ho = clamp((y - 6) / 90), top = $('#top');
  top.style.opacity = ho; top.classList.toggle('show', ho > .4);

  // latar acak keluar bersama halaman
  const bg = $('#bgfield');
  if (p >= 1) bg.style.visibility = 'hidden';
  else { bg.style.visibility = ''; bg.style.opacity = 1 - clamp(p * 1.15); bg.style.transform = `translate3d(0,${(-y * .9).toFixed(1)}px,0)`; }

  // hero kuning
  const cx = lerp(vw / 2, G.land ? vw * .73 : vw / 2, e);
  const cy = lerp(vh * .4, G.land ? vh * .5 : vh * .64, e);
  const sc = lerp(1, G.sD, e);
  $('#hero').style.transform = `translate3d(${(cx - G.W / 2).toFixed(1)}px,${(cy - G.H / 2).toFixed(1)}px,0) scale(${sc.toFixed(4)})`;

  // instruksi standby → bergeser ke kiri dan membesar, lalu berganti judul
  const ia = $('#instrA');
  if (y < 4) { if (!ia.classList.contains('pulse')) { ia.classList.add('pulse'); ia.style.transform = ''; ia.style.opacity = ''; } }
  else {
    ia.classList.remove('pulse');
    ia.style.opacity = clamp(1 - p * 2.2);
    ia.style.transform = `translate3d(${(-e * vw * .18).toFixed(1)}px,${(-e * vh * .22).toFixed(1)}px,0) scale(${(1 + e * .45).toFixed(3)})`;
  }
  const ar = $('#arrow'), ao = clamp(1 - p * 4);
  ar.style.opacity = ao; ar.style.pointerEvents = ao < .15 ? 'none' : '';

  // judul Discover
  const bp = clamp((p - .3) / .7);
  const dt = $('#dtitle');
  dt.style.opacity = (ease(bp) * (1 - exit)).toFixed(3);
  dt.style.transform = `translate3d(${((1 - ease(bp)) * vw * .1).toFixed(1)}px,${((1 - ease(bp)) * vh * .18).toFixed(1)}px,0) scale(${(.6 + .4 * ease(bp)).toFixed(3)})`;
  setCaption(clamp(Math.floor((y - Tpx + 2) / (G.P * vh)), 0, 2));

  // tiga tombol
  const co = clamp((p - .8) / .2) * (1 - exit), c3 = $('#cta3');
  c3.style.opacity = co.toFixed(3);
  c3.style.transform = `translate3d(0,${((1 - co) * 22).toFixed(1)}px,0)`;
  c3.classList.toggle('live', co > .6);
}
function onScroll() { if (!dirty) { dirty = true; requestAnimationFrame(frame); } }

/* Gulir halus buatan sendiri (rAF) */
let tween = null;
function snapSet(on) { root.dataset.snap = on ? 'on' : 'off'; }
function cancelTween() { if (tween) { cancelAnimationFrame(tween.raf); tween = null; snapSet(screen === 'awal' || screen === 'learn'); } }
function scrollToY(y, instant) {
  y = Math.max(0, Math.round(y));
  cancelTween();
  const y0 = window.scrollY, d = y - y0;
  if (instant || reduced || Math.abs(d) < 3) { window.scrollTo(0, y); return; }
  const dur = clamp(Math.abs(d) / G.vh * 420 + 420, 520, 1200), t0 = performance.now();
  snapSet(false);
  tween = { raf: 0 };
  const step = now => {
    const k = clamp((now - t0) / dur);
    window.scrollTo(0, y0 + d * easeIO(k));
    if (k < 1) tween.raf = requestAnimationFrame(step); else { tween = null; snapSet(true); }
  };
  tween.raf = requestAnimationFrame(step);
}
['wheel', 'touchstart', 'keydown'].forEach(ev => addEventListener(ev, cancelTween, { passive: true }));

/* ==========================================================================
   LEARN
   ========================================================================== */
function buildRules() {
  const box = $('#rules'); box.innerHTML = '';
  const wordb = (w, note) => el('div', { class: 'wordb' }, aks(w), el('small', {}, latin(w)), note && el('small', { class: 'muted' }, note));
  D.RULES.forEach(r => {
    let demo;
    if (r.parts) {
      const kids = [];
      r.parts.forEach((p, i) => {
        if (i) kids.push(el('span', { class: 'op' }, '+'));
        kids.push(el('div', { class: 'piece' + (p.hl ? ' hl' : '') }, aks(p.t), el('small', {}, latin(p.t))));
      });
      kids.push(el('span', { class: 'op' }, '='), wordb(r.word));
      demo = el('div', { class: 'demo' }, kids);
    } else if (r.examples) {
      demo = el('div', { class: 'demo' }, el('div', { class: 'exs' }, r.examples.map(x => wordb(x.word, x.note))));
    } else demo = el('div', { class: 'demo' }, wordb(r.word));
    box.append(el('article', { class: 'rule' },
      el('h3', {}, el('span', { class: 'num' }, r.n), r.title), el('p', {}, r.text), demo));
  });
}

/* --- Huruf --- */
function renderGrid() {
  const g = $('#lgrid'); g.innerHTML = '';
  ALL.filter(l => l.kind === S.tab).forEach(L => {
    g.append(el('button', { class: 'lcard', type: 'button', 'data-id': L.typed, 'aria-pressed': L.typed === S.letter ? 'true' : 'false' },
      aks(cased(L.typed)), el('b', {}, disp(L)), subOf(L) ? el('small', {}, subOf(L)) : null));
  });
}
function renderInfo() {
  const L = findLetter(S.letter), box = $('#linfo'); box.innerHTML = '';
  box.append(
    aks(cased(L.typed), 'big-glyph'),
    el('div', {}, el('h3', {}, (L.kind === 'vokal' ? 'Vokal ' : 'Konsonan ') + disp(L)),
      el('p', {}, `Bunyi /${L.ipa}/` + (subOf(L) ? ' · ' + subOf(L) : ''))),
    el('div', { class: 'exs' }, L.words.map(w => el('div', { class: 'ex' }, aks(cased(w)), el('b', {}, latin(cased(w)))))),
    el('div', { class: 'acts' },
      el('button', { class: 'play', type: 'button', 'data-act': 'play-letter', 'aria-label': 'Dengarkan' }, el('span', { class: 'ico', 'data-icon': 'play' }), 'Bunyi'),
      el('button', { class: 'btn yellow small', type: 'button', 'data-act': 'detail' }, 'Lihat detail'))
  );
  fillIcons(box);
}
function selectLetter(id, play) {
  S.letter = id;
  $$('#lgrid .lcard').forEach(c => c.setAttribute('aria-pressed', c.dataset.id === id ? 'true' : 'false'));
  renderInfo();
  if (play) playSound(id.toLowerCase());
}
function renderHuruf() { renderGrid(); renderInfo(); }

/* --- Lembar detail --- */
let sheetId = null;
function syllablesOf(L) {
  return L.kind === 'konsonan' ? D.VOWELS.map(v => L.typed + v.typed) : D.CONSONANTS.map(c => c.typed + L.typed);
}
function renderSheet(id) {
  const L = findLetter(id); if (!L) return;
  const i = ALL.indexOf(L), body = $('#sheetBody');
  $('#sheetTtl').textContent = (L.kind === 'vokal' ? 'Vokal ' : 'Konsonan ') + disp(L);
  $('#sheetPrev').disabled = i <= 0; $('#sheetNext').disabled = i >= ALL.length - 1;
  body.innerHTML = '';
  body.append(el('div', { class: 'sd' },
    el('div', { class: 'bigcard' }, aks(cased(L.typed)), el('small', {}, subOf(L) || `/${L.ipa}/`)),
    el('div', { class: 'right' },
      el('h3', {}, disp(L)),
      el('p', { class: 'muted' }, `Bunyi /${L.ipa}/` + (subOf(L) ? ' · ' + subOf(L) : '')),
      el('div', { class: 'acts' },
        el('button', { class: 'play', type: 'button', 'data-act': 'play-letter' }, el('span', { class: 'ico', 'data-icon': 'play' }), 'Dengarkan bunyi')),
      el('h4', {}, 'Contoh kata'),
      el('div', { class: 'wordrow' }, L.words.map(w => el('div', { class: 'wordcard' }, aks(cased(w)), el('b', {}, latin(cased(w)))))),
      el('h4', {}, 'Bentuk suku kata'),
      el('div', { class: 'syls' }, syllablesOf(L).map(t => el('div', { class: 'syl' }, aks(cased(t)), el('small', {}, latin(cased(t)))))),
      el('div', { class: 'acts' }, el('button', { class: 'btn yellow', type: 'button', 'data-act': 'write' }, 'Tulis dengan huruf ini →'))
    )));
  fillIcons(body);
}
function openSheet(id) {
  sheetId = id; renderSheet(id);
  $('#sheet').classList.add('open'); $('#sheetScrim').classList.add('open');
  $('#sheet').setAttribute('aria-hidden', 'false'); root.classList.add('lock');
  $('#sheetBody').scrollTop = 0;
}
function closeSheet() {
  if (!sheetId && !$('#sheet').classList.contains('open')) return;
  sheetId = null;
  const s = $('#sheet'); s.style.transform = ''; s.classList.remove('drag', 'open');
  $('#sheetScrim').classList.remove('open'); s.setAttribute('aria-hidden', 'true'); root.classList.remove('lock');
}
function sheetUIClose() { location.replace('#/huruf'); }
function sheetStep(d) {
  const i = ALL.findIndex(l => l.typed === sheetId), n = ALL[i + d];
  if (n) location.replace('#/huruf/' + n.typed);
}
/* geser ke bawah pada kepala lembar untuk menutup */
(function dragSheet() {
  const head = $('#sheetHead'), sh = $('#sheet');
  let y0 = 0, t0 = 0, dy = 0, on = false;
  head.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    on = true; y0 = e.clientY; t0 = e.timeStamp; dy = 0; head.setPointerCapture(e.pointerId); sh.classList.add('drag');
  });
  head.addEventListener('pointermove', e => {
    if (!on) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`;
  });
  const end = e => {
    if (!on) return; on = false;
    const v = dy / Math.max(1, e.timeStamp - t0);
    sh.classList.remove('drag');
    if (dy > 110 || (v > .6 && dy > 30)) sheetUIClose(); else sh.style.transform = '';
  };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
})();
$('#sheetScrim').addEventListener('click', sheetUIClose);
['wheel', 'touchmove'].forEach(ev => $('#sheetScrim').addEventListener(ev, e => e.preventDefault(), { passive: false }));

/* --- Suku kata --- */
function updatePV() {
  const pv = $('#pv'); if (!pv) return;
  pv.innerHTML = '';
  if (!S.cell) { pv.append(el('span', { class: 'hint' }, 'Ketuk sel')); return; }
  const t = cased(S.cell.c + S.cell.v);
  pv.append(aks(t), el('span', { class: 'lat' }, latin(t)),
    el('button', { class: 'play', type: 'button', 'data-act': 'pv-play', 'aria-label': 'Dengarkan ' + latin(t) }, el('span', { class: 'ico', 'data-icon': 'play' })));
  fillIcons(pv);
}
function renderSuku() {
  const w = $('#twrap'); w.innerHTML = '';
  const head = el('tr', {}, el('th', { class: 'corner', scope: 'col' }, el('div', { class: 'pv', id: 'pv' })));
  D.VOWELS.forEach(v => head.append(el('th', { scope: 'col' }, aks(cased(v.typed)), el('small', {}, latin(cased(v.typed))))));
  const tb = el('tbody');
  D.CONSONANTS.forEach(c => {
    const tr = el('tr', {}, el('th', { scope: 'row' }, aks(cased(c.typed)), el('small', {}, c.typed === 'q' ? 'ʔ' : cased(c.label))));
    D.VOWELS.forEach(v => {
      const t = cased(c.typed + v.typed), sel = S.cell && S.cell.c === c.typed && S.cell.v === v.typed;
      tr.append(el('td', {}, el('button', { class: 'cell', type: 'button', 'data-c': c.typed, 'data-v': v.typed,
        'aria-selected': sel ? 'true' : 'false', 'aria-label': latin(t) }, aks(t), el('small', {}, latin(t)))));
    });
    tb.append(tr);
  });
  w.append(el('table', {}, el('thead', {}, head), tb));
  updatePV();
}
function selectCell(c, v, play) {
  S.cell = { c, v };
  $$('#twrap .cell').forEach(b => b.setAttribute('aria-selected', b.dataset.c === c && b.dataset.v === v ? 'true' : 'false'));
  updatePV();
  if (play) playSound((c + v).toLowerCase());
}

/* kontrol: tab (vokal/konsonan) dan bentuk (kecil/kapital) */
function paintSegs() {
  $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab ? 'true' : 'false'));
  $$('[data-case]').forEach(b => b.setAttribute('aria-selected', b.dataset.case === S.cs ? 'true' : 'false'));
}
function setTab(t) {
  S.tab = t;
  if (findLetter(S.letter).kind !== t) S.letter = ALL.find(l => l.kind === t).typed;
  paintSegs(); renderHuruf();
}
function setCase(c) {
  S.cs = c; paintSegs(); renderHuruf(); renderSuku();
  if (sheetId) renderSheet(sheetId);
}
function renderLearn() { buildRules(); paintSegs(); renderHuruf(); renderSuku(); }

/* ==========================================================================
   ROUTER
   ========================================================================== */
const AWAL = { standby: 1, discover: 1, cerita: 1 };
const LEARN = { 'sistem-tulis': 'l-sistem', huruf: 'l-huruf', 'suku-kata': 'l-suku' };
const ALIAS = { beranda: 'discover', tutorial: 'sistem-tulis', tabel: 'suku-kata', learn: 'sistem-tulis', create: 'ketik', shop: 'katalog' };
let cur = { name: '', arg: '' };

function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  let [name, arg] = h.split('/');
  name = ALIAS[name] || name || 'standby';
  if (!AWAL[name] && !LEARN[name] && !D.SOON[name]) name = 'standby';
  return { name, arg: arg ? decodeURIComponent(arg) : '' };
}
function go(name, arg) {
  const h = '#/' + name + (arg ? '/' + encodeURIComponent(arg) : '');
  if (location.hash === h) route(); else location.hash = h;
}
function showScreen(sc) {
  const changed = sc !== screen;
  screen = sc;
  document.body.dataset.screen = sc;
  $('#s-awal').hidden = sc !== 'awal';
  $('#s-learn').hidden = sc !== 'learn';
  $('#s-soon').hidden = sc !== 'soon';
  snapSet(sc === 'awal' || sc === 'learn');
  const top = $('#top');
  if (sc !== 'awal') { top.style.opacity = ''; top.classList.remove('show'); }
  if (changed) { G.key = ''; measure(true); }
  return changed;
}
function route() {
  const r = parse(), prev = cur; cur = r;
  paintMenu(r);
  closeMenu();
  const sc = AWAL[r.name] ? 'awal' : LEARN[r.name] ? 'learn' : 'soon';
  const changed = showScreen(sc);
  if (changed) window.scrollTo(0, 0);

  if (sc === 'awal') {
    closeSheet();
    layoutAwal();
    let y = 0;
    if (r.name === 'discover') y = G.T * G.vh;
    if (r.name === 'cerita') y = $('#cerita').getBoundingClientRect().top + window.scrollY - G.hh;
    scrollToY(y, changed && r.name === 'standby');
    frame();
  } else if (sc === 'learn') {
    if (r.name === 'huruf' && r.arg && findLetter(r.arg)) {
      const L = findLetter(r.arg);
      if (L.kind !== S.tab) { S.tab = L.kind; paintSegs(); renderGrid(); }
      selectLetter(L.typed, false);
      openSheet(L.typed);
    } else closeSheet();
    const sameSpot = prev.name === 'huruf' && r.name === 'huruf' && !changed;
    if (!sameSpot) {
      const target = $('#' + LEARN[r.name]);
      const y = target.getBoundingClientRect().top + window.scrollY - G.hh;
      scrollToY(y, changed);
    }
  } else {
    closeSheet();
    const s = D.SOON[r.name];
    $('#soonNo').textContent = `Layar ${s.n} · ${s.stageLabel}`;
    $('#soonText').textContent = `${s.title} dibangun di tahap berikutnya.`;
    window.scrollTo(0, 0);
  }
}

/* ==========================================================================
   RESET IDLE (60 detik; ?idle=N untuk uji)
   Mute TIDAK ikut direset.
   ========================================================================== */
const IDLE_MS = (Number(new URLSearchParams(location.search).get('idle')) || 60) * 1000;
let idleT = 0;
function bumpIdle() { clearTimeout(idleT); idleT = setTimeout(resetAll, IDLE_MS); }
function resetAll() {
  cancelTween();
  closeMenu(); closeSheet();
  S = fresh(); seqI = 0;
  renderLearn(); setAccordion(false);
  history.replaceState(null, '', location.pathname + location.search);
  cur = { name: '', arg: '' };
  route();
  window.scrollTo(0, 0);
  frame();
  bumpIdle();
}
['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(ev => addEventListener(ev, bumpIdle, { passive: true, capture: true }));

/* ==========================================================================
   EVENT UMUM
   ========================================================================== */
document.addEventListener('click', e => {
  const t = e.target.closest('button, [data-go]'); if (!t) return;
  if (t.id === 'burger') return openMenu();
  if (t.id === 'menuClose') return closeMenu();
  if (t.id === 'logo') { closeMenu(); return go('standby'); }
  if (t.id === 'btnMute') return setMute(!A.muted);
  if (t.id === 'sheetClose') return sheetUIClose();
  if (t.id === 'sheetPrev') return sheetStep(-1);
  if (t.id === 'sheetNext') return sheetStep(1);
  if (t.dataset.toggle) return setAccordion(t.getAttribute('aria-expanded') !== 'true');
  if (t.dataset.tab) return setTab(t.dataset.tab);
  if (t.dataset.case) return setCase(t.dataset.case);
  if (t.classList.contains('lcard')) return selectLetter(t.dataset.id, true);
  if (t.classList.contains('cell')) return selectCell(t.dataset.c, t.dataset.v, true);
  switch (t.dataset.act) {
    case 'play-letter': return playSound(S.letter.toLowerCase());
    case 'detail': return go('huruf', S.letter);
    case 'write': return go('ketik');
    case 'pv-play': return S.cell && playSound((S.cell.c + S.cell.v).toLowerCase());
  }
  if (t.dataset.go) return go(t.dataset.go);
});
$('#menuScrim').addEventListener('click', closeMenu);
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if ($('#sheet').classList.contains('open')) sheetUIClose(); else closeMenu();
});
addEventListener('hashchange', route);
addEventListener('scroll', onScroll, { passive: true });
let rzT = 0;
const onResize = () => { clearTimeout(rzT); rzT = setTimeout(() => measure(false), 120); };
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(() => measure(false), 250));

/* ==========================================================================
   INIT
   ========================================================================== */
async function init() {
  fillIcons();
  buildMenu(); paintMute();
  buildBg();
  $('#cta3').append(...D.DISCOVER.cta.map(c => el('button', { class: 'cta', type: 'button', 'data-go': c.go }, el('b', {}, c.title), el('span', {}, c.desc))));
  $('#dTitle').textContent = D.DISCOVER.title;
  renderLearn();
  const probe = el('div', { class: 'probe', id: 'probe', 'aria-hidden': 'true' });
  document.body.append(probe);
  try { await Promise.race([document.fonts.load('48px Obinobi', 'ooobi'), sleep(2500)]); } catch (_) {}
  measureHero(); heroReady = true;
  G.key = ''; measure(true);
  route();
  heroLoop();
  bumpIdle();
}
init();

})();
