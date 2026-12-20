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
    else if (k === 'html') n.innerHTML = v;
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
const fresh = () => ({ tab: 'vokal', cs: 'kecil', letter: 'a', cell: null,
  create: { tokens: [], cap: 0, num: false, practice: false, style: { ...D.STYLE_DEFAULT }, gallery: [], savedKey: '' },
  shop: { product: 'kaos', size: 'M', color: 'putih', qty: 1, cart: [], seq: 0, pay: 'kasir', name: '', nameEdited: false, order: null },
  comm: { sort: 'baru', liked: {}, reg: {}, join: { name: '', email: '', minat: ['belajar'], done: null, err: {} } },
  collab: { need: '', brand: '', contact: '', email: '', msg: '', done: false, err: {} } });
let S = fresh();
const cased = t => (S.cs === 'kapital' ? cap(t) : t);

/* Teks tampilan huruf */
function disp(L) {
  if (L.kind === 'vokal') return latin(cased(L.typed));
  if (L.typed === 'q') return 'ʔ';
  // "kh / x / q" → "Kh / X / Q", "f / v" → "F / V" pada mode Kapital
  return S.cs === 'kapital' ? L.label.split(' / ').map(cap).join(' / ') : L.label;
}
const navLab = L => (L.kind === 'vokal' ? latin(cased(L.typed)) : L.typed === 'q' ? 'ʔ' : cased(L.typed));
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
    if (m.sep) { ul.append(el('li', { class: 'msep', role: 'presentation' }, m.sep)); return; }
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
function setAccordion(open, id = 'learn') {
  const b = $(`[data-toggle="${id}"]`), s = $('#sub-' + id);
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
  if (r.name === 'create') return 'create';
  if (r.name === 'shop') return 'shop';
  if (r.name === 'komunitas') return 'komunitas';
  if (r.name === 'collaborate') return 'collaborate';
  if (r.name === 'license') return 'license';
  return 'discover';
}
function paintMenu(r) {
  const st = stageOf(r);
  $$('#menuList .mi[data-stage]').forEach(b => {
    const on = b.dataset.stage === st;
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
  });
  const subOf2 = st === 'learn' ? r.name : st === 'komunitas' ? (r.arg || 'galeri') : '';
  $$('#menuList [data-sub]').forEach(b => {
    const grp = b.closest('ul.sub').id.replace('sub-', '');
    b.classList.toggle('active', grp === st && b.dataset.sub === subOf2);
  });
  if (st === 'learn' || st === 'komunitas') setAccordion(true, st);
}

/* ==========================================================================
   STANDBY → DISCOVER → CERITA
   ========================================================================== */
const G = { vw: 0, vh: 0, hh: 64, T: .9, B: 1.7, S: 0, key: '', land: true, W: 0, H: 0, e: 0 };
let screen = 'awal';
let heroReady = false;

function readVH() {
  const probe = $('#probe');
  const h = probe && probe.offsetHeight;
  G.vh = Math.round(h > 200 ? h : innerHeight);     // svh: tidak berubah saat bar Safari menyusut
}
function measureHero() {
  const m = $('#measure');
  G.hm = {};
  [...new Set(D.STANDBY_SEQ)].forEach(t => {
    const ls = t.split('\n'); let w = 0;
    ls.forEach(l => { m.textContent = l; w = Math.max(w, m.getBoundingClientRect().width); });
    G.hm[t] = { n: ls.length, w100: w || 400 };
  });
}
function offsetIn(n, top) { let x = 0, y = 0; while (n && n !== top) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x, y }; }
function layoutAwal() {
  const awal = $('#awal');
  G.S = G.vh * (G.T + G.B);
  awal.style.height = (G.vh + G.S) + 'px';
  $$('.snap', awal).forEach(n => n.remove());
  [0, G.T].forEach(k => awal.append(el('i', { class: 'snap', style: `top:${Math.round(k * G.vh)}px` })));
  if (!heroReady) return;
  const { vw, vh } = G;
  G.land = vw >= 760 && vw > vh * 1.05;
  const pin = $('#pin'), bl = $('#bleft'), h1 = $('#dTitle'), sl = $('#bslot'), sp = $('#bspacer'), bt = $('#btext');
  pin.dataset.layout = G.land ? 'land' : 'port';

  // ---- kolom kiri Beranda ----
  bl.style.top = (G.hh + (G.land ? 16 : 12)) + 'px';
  const padL = bl.offsetLeft;
  const leftW = Math.round(G.land ? vw * .5 - padL - 24 : vw - 2 * padL);
  bl.style.width = leftW + 'px';
  sp.style.height = G.land ? '0px' : Math.round(clamp(vh * .25, 170, 330)) + 'px';

  // judul: dua salinan (400 dan 700). Ukuran Standby kecil, ukuran Beranda mengikuti lebar kolom.
  const im = [$('#instrM4'), $('#instrM7')];
  G.m4 = [...im[0].children].map(n => n.getBoundingClientRect().width);
  G.m7 = [...im[1].children].map(n => n.getBoundingClientRect().width);
  G.fs0 = clamp(vw * .022, 20, 30);
  G.fs1 = Math.min(clamp(vw * .04, 28, 54), leftW / (Math.max(...G.m7) / 100) * .98);
  G.lh = 1.12;
  h1.style.fontSize = G.fs1.toFixed(2) + 'px';

  // paragraf: ukuran disesuaikan sampai seluruh kolom muat satu layar
  let fsP = G.land ? clamp(vw * .0155, 15, 19) : clamp(vw * .036, 14, 18);
  bt.style.fontSize = fsP + 'px';
  const availH = vh - bl.offsetTop - 18;
  let guard = 0;
  while (bl.offsetHeight > availH && fsP > 12 && guard++ < 14) { fsP -= .5; bt.style.fontSize = fsP + 'px'; }
  G.titleX = bl.offsetLeft + h1.offsetLeft; G.titleY = bl.offsetTop + h1.offsetTop;

  // ---- kolom kanan (atau ruang di bawah judul pada layar sempit) ----
  if (G.land) {
    G.slot = { x: vw * .5, y: G.hh + 10, w: vw - padL - vw * .5, h: vh - G.hh - 28 };
  } else {
    const o = offsetIn(sp, pin);
    G.slot = { x: o.x, y: o.y, w: sp.offsetWidth, h: sp.offsetHeight };
  }
  sl.style.cssText = `left:${G.slot.x}px;top:${G.slot.y}px;width:${G.slot.w}px;height:${G.slot.h}px`;

  // ---- aksara kuning: ukuran TETAP (sama di Standby dan Beranda) ----
  G.L0 = clamp(vw * .062, 48, 88); G.L1 = clamp(vw * .04, 32, 56);
  const PAD = .22, LH = 1.2, INK_BOT = .118;
  const capW = (G.land ? G.slot.w : Math.min(G.slot.w, vw * .8)) - 8;
  const capH = G.land ? Math.min(.52 * vh, .4 * vw) : Math.max(120, G.slot.h - G.L1 * 1.7);
  G.items = {}; let Wb = 0, Hb = 0;
  Object.keys(G.hm).forEach(t => {
    const m = G.hm[t], n = m.n;
    const inkEm = PAD + (n - 1) * LH + (LH - 1) / 2 + .75 + INK_BOT;
    const F = Math.max(48, Math.min(n > 1 ? .30 * vh : .38 * vh, capW / m.w100 * 100, capH / inkEm, 340));
    const w = Math.ceil(m.w100 * F / 100) + 6, h = (PAD + n * LH) * F;
    const gap = h - inkEm * F;
    G.items[t] = { F, lh: LH, w, h, gap, n };
    Wb = Math.max(Wb, w, 200); Hb = Math.max(Hb, h - gap + G.L0 * 1.6);
  });
  G.W = Wb; G.H = Math.ceil(Hb);
  const hero = $('#hero');
  hero.style.width = G.W + 'px'; hero.style.height = G.H + 'px';
  G.cx1 = G.slot.x + G.slot.w / 2; G.cy1 = G.slot.y + G.slot.h / 2;
  applyHeroItem(heroCur);
  buildBg();
}
function measure(force) {
  readVH();
  const key = [innerWidth, G.vh, screen].join('x');
  if (!force && key === G.key) return;
  G.key = key; G.vw = innerWidth;
  G.hh = $('#top').offsetHeight || 64;
  root.style.setProperty('--vh', G.vh + 'px');
  if (screen === 'awal') { layoutAwal(); frame(); }
  aksenAll();
}

/* PRNG ber-seed: latar selalu sama */
function mulberry32(a) {
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
/* Latar aksara seperti TEKS YANG DIKETIK: baris-baris suku kata acak (diubah font), jarak baris ±1,05 dan jarak huruf ±0,05em.
   Lapisan 140% layar. Tiga tingkat ukuran (0,9× / 1× / 1,15×). Warna solid --bgtone (tanpa alpha). Dipakai ulang oleh halaman lain.
   o = { vw, vh, seed, base } */
/* Simpul aksara berpusat pada PUSAT TINTA (cx, cy), diputar di sekitar pusat tinta itu. */
function inkNode(form, s, cx, cy, deg, cls) {
  const ink = D.BG_INK[form], w = ink[0] * s, n = aks(form, cls);
  n.style.cssText = `font-size:${s.toFixed(1)}px;width:${w.toFixed(1)}px;height:${s.toFixed(1)}px;` +
    `left:${(cx - w / 2 - ink[1] * s).toFixed(1)}px;top:${(cy - s / 2 - ink[2] * s).toFixed(1)}px;` +
    `transform-origin:calc(50% + ${(ink[1] * s).toFixed(1)}px) calc(50% + ${(ink[2] * s).toFixed(1)}px);transform:rotate(${deg.toFixed(1)}deg)`;
  return n;
}
/* Latar aksara tersebar acak dan miring, besar dan rapat (lingkaran tinta D.BG_INK, tanpa tabrakan). Dipakai ulang di halaman lain.
   o = { vw, vh, seed, base, tight?, zones? }.  zones = [{ x, y, w, h, pad }] dalam koordinat lapisan: kotak kosong (dibulatkan oleh pad). */
function typedBg(f, o) {
  f.innerHTML = '';
  const { vw, vh, base } = o, rnd = mulberry32(o.seed), pick = a => a[Math.floor(rnd() * a.length)];
  const LW = vw * 1.4, LHt = vh * 1.4, zones = o.zones || [];
  const cons = D.CONSONANTS.map(c => c.typed).filter(t => t !== 'q');
  const vows = ['a', 'i', 'u', 'e', 'o', 'a', 'i', 'u', 'eee', 'euu', 'ooo'];
  const layer = el('div', { class: 'bgtext', 'aria-hidden': 'true' });
  const cell = base, grid = new Map(), key = (i, j) => i + ',' + j;
  // BUTUH KONFIRMASI ADE: r_eff = TIGHT × radius lingkaran tinta (0,82–0,92); celah = 0.
  const TIGHT = o.tight || .88;
  const inZone = (cx, cy, r) => zones.some(z => {
    const dx = Math.max(Math.abs(cx - (z.x + z.w / 2)) - z.w / 2, 0), dy = Math.max(Math.abs(cy - (z.y + z.h / 2)) - z.h / 2, 0);
    return Math.hypot(dx, dy) - z.pad < r;                       // jarak ke persegi panjang bulat < r_eff
  });
  // celah terkecil ke tetangga (≥ 0 bila bebas), −1 bila bertabrakan atau menyentuh zona kosong
  const free = (cx, cy, r) => {
    if (inZone(cx, cy, r)) return -1;
    const reach = Math.ceil((r + base * .7) / cell), ci = Math.floor(cx / cell), cj = Math.floor(cy / cell);
    let best = 1e9;
    for (let i = ci - reach; i <= ci + reach; i++) for (let j = cj - reach; j <= cj + reach; j++) {
      const g = grid.get(key(i, j)); if (!g) continue;
      for (const q of g) { const gap = Math.hypot(cx - q.cx, cy - q.cy) - r - q.r; if (gap < 0) return -1; if (gap < best) best = gap; }
    }
    return best;
  };
  let total = 0;
  for (const mult of [1.15, 1, .9, .75]) {                       // besar dulu, kecil terakhir untuk mengisi sela
    const s = base * mult; let fail = 0;
    while (fail < 600 && total < 900) {
      let form = pick(cons) + pick(vows); if (rnd() < .22) form = cap(form);
      const ink = D.BG_INK[form]; if (!ink) continue;
      const r = ink[3] * s * TIGHT; let cx = 0, cy = 0, bg = Infinity, ok = false;
      for (let t = 0; t < 24; t++) {                             // calon terbaik: yang paling rapat ke tetangga
        const x = -r * .6 + rnd() * (LW + r * 1.2), y = -r * .6 + rnd() * (LHt + r * 1.2), g = free(x, y, r);
        if (g >= 0 && (!ok || g < bg)) { bg = g; cx = x; cy = y; ok = true; }
      }
      if (!ok) { fail++; continue; }
      fail = 0; total++;
      const k = key(Math.floor(cx / cell), Math.floor(cy / cell));
      (grid.get(k) || grid.set(k, []).get(k)).push({ cx, cy, r });
      // rotasi: 80% −40°…+40°, 20% 40°…120° (positif atau negatif)
      const deg = rnd() < .8 ? (rnd() * 80 - 40) : (40 + rnd() * 80) * (rnd() < .5 ? -1 : 1);
      layer.append(inkNode(form, s, cx, cy, deg, 'bgt'));
    }
  }
  f.append(layer);
}
function buildBg() {
  const m = G.items[D.STANDBY_SEQ[0]] || { F: 160 };
  // Zona kosong di belakang aksara kuning: kotak blok aksara (tanpa nama Latin) di Standby dan di kolom kanan Beranda.
  // Beranda dihitung pada skala latar akhir 1,35, jadi dipetakan balik ke skala 1 (lapisan membesar dari tengah layar).
  const items = Object.values(G.items), bw = Math.max(...items.map(i => i.w)), bh = Math.max(...items.map(i => i.h - i.gap));
  const K = 1.35, vw = G.vw, vh = G.vh, ox = .2 * vw, oy = .2 * vh;
  const zone = (cx, top, k) => {
    const w = bw / k, h = bh / k;
    const lx = vw / 2 + (cx - vw / 2) / k + ox, ly = vh / 2 + (top - vh / 2) / k + oy;
    return { x: lx - w / 2, y: ly, w, h, pad: .22 * bh / k };
  };
  const zones = [zone(vw / 2, vh * .42 - G.H / 2, 1), zone(G.cx1, G.cy1 - G.H / 2, K)];
  typedBg($('#bgfield'), { vw, vh, seed: 20261221, base: 1.2 * m.F, zones });
}

/* Aksara kuning berganti: ketikan per tombol */
let seqI = 0, heroCur = D.STANDBY_SEQ[0];
const UNIT = /\n?(?:Eee|Euu|Ooo|eee|euu|ooo|kh|ng|ny|sy|Kh|Ng|Ny|Sy|[\s\S])/g;
function applyHeroItem(t) {
  const it = G.items && G.items[t]; if (!it) return;
  const a = $('#heroAks');
  a.style.fontSize = it.F + 'px'; a.style.lineHeight = it.lh; a.style.width = it.w + 'px';
  applyLatin();
}
/* nama latin: besar dan tebal di Standby, lebih kecil di Beranda; jarak ke aksara ±0,3em */
function applyLatin() {
  const it = G.items && G.items[heroCur]; if (!it) return;
  const px = lerp(G.L0, G.L1, G.e), l = $('#heroLatin');
  l.style.fontSize = px.toFixed(1) + 'px'; l.style.marginTop = (px * .3 - it.gap).toFixed(1) + 'px';
}
async function heroLoop() {
  const hA = $('#heroAks'), hL = $('#heroLatin');
  while (true) {
    if (screen !== 'awal' || document.hidden) { await sleep(400); continue; }
    const s = D.STANDBY_SEQ[seqI++ % D.STANDBY_SEQ.length];
    heroCur = s; applyHeroItem(s);
    const u = s.match(UNIT);
    hA.textContent = ''; hL.textContent = '';
    await sleep(260);
    for (let k = 1; k <= u.length; k++) {
      const pre = u.slice(0, k).join('');
      hA.textContent = pre; hL.textContent = cap(latin(pre.replace(/\n/g, '')));
      await sleep(190);
    }
    await sleep(2000);
  }
}

/* Koreografi gulir: hanya transform/opacity, digerakkan rAF */
let dirty = false;
const TXT = { n: -1, hidden: false, last: 0, timer: 0 };
function setTyped(n) {
  const full = D.DISCOVER.text;
  if (n === TXT.n) return;
  TXT.n = n;
  $('#btOn').textContent = full.slice(0, n); $('#btOff').textContent = full.slice(n);
  $('#btCur').style.visibility = (n > 0 && n < full.length) ? 'visible' : 'hidden';
}
/* kartu keterangan huruf: tak terlihat di Sistem tulis, memudar masuk saat bagian Huruf tiba */
function learnFrame() {
  const r = $('#l-huruf').getBoundingClientRect(), vh = G.vh;
  const t0 = vh * .9, t1 = G.hh + vh * .1;
  const op = clamp((t0 - r.top) / (t0 - t1)), info = $('#linfo');
  info.style.opacity = op.toFixed(3);
  info.style.pointerEvents = op < .5 ? 'none' : '';
}
function frame() {
  dirty = false;
  if (screen === 'learn') learnFrame();
  if (screen !== 'awal' || !heroReady) return;
  const y = window.scrollY, { vw, vh } = G;
  const Tpx = G.T * vh, Bpx = G.B * vh, S = G.S;
  const p1 = clamp(y / Tpx), e = ease(p1); G.e = e;
  const q = clamp((y - Tpx) / Bpx);                       // progres bagian Beranda (menahan posisi)
  const exit = clamp((y - (S - .3 * vh)) / (.6 * vh));

  const ho = clamp((y - 6) / 90), top = $('#top');
  top.style.opacity = ho; top.classList.toggle('show', ho > .4);

  // latar aksara: MEMBESAR 1 → 1,35 mengikuti gulir, tidak pernah mengecil
  $('#bgfield').style.transform = `scale(${(1 + .35 * p1).toFixed(4)})`;

  // aksara kuning: pindah dari tengah (Standby) ke kolom kanan (Beranda), ukuran tetap
  const cx = lerp(vw / 2, G.cx1, e), cy = lerp(vh * .42, G.cy1, e);
  $('#hero').style.transform = `translate3d(${(cx - G.W / 2).toFixed(1)}px,${(cy - G.H / 2).toFixed(1)}px,0)`;
  applyLatin();

  // judul dua baris: SATU elemen. Rata tengah, kecil, bobot 400 di Standby → rata kiri, besar, bobot 700 di Beranda
  const ia = $('#instrA');
  if (y < 4) { if (!ia.classList.contains('pulse')) { ia.classList.add('pulse'); ia.style.opacity = ''; } }
  else { ia.classList.remove('pulse'); ia.style.opacity = (1 - exit).toFixed(3); }
  const fs = lerp(G.fs0, G.fs1, e);
  const w4 = G.m4.map(w => w * fs / 100), w7 = G.m7.map(w => w * fs / 100);
  const Wc = Math.max(...w4) * (1 - e) + Math.max(...w7) * e, H = 2 * G.lh * fs;
  const L = lerp(vw / 2 - Wc / 2, G.titleX, e), T = lerp(vh - 112 - H, G.titleY, e);
  ia.style.fontSize = fs.toFixed(2) + 'px';
  ia.style.transform = `translate3d(${L.toFixed(1)}px,${T.toFixed(1)}px,0)`;
  const l4 = $('#instrW4'), l7 = $('#instrW7');
  l4.style.opacity = (1 - e).toFixed(3); l7.style.opacity = e.toFixed(3);
  [...l4.children].forEach((n, i) => { n.style.marginLeft = ((1 - e) * (Wc - w4[i]) / 2).toFixed(1) + 'px'; });
  [...l7.children].forEach((n, i) => { n.style.marginLeft = ((1 - e) * (Wc - w7[i]) / 2).toFixed(1) + 'px'; });

  const ar = $('#arrow'), ao = clamp(1 - p1 * 4);
  ar.style.opacity = ao; ar.style.pointerEvents = ao < .15 ? 'none' : '';

  // label BERANDA
  $('#dEyebrow').style.opacity = (ease(clamp((p1 - .55) / .45)) * (1 - exit)).toFixed(3);

  // keterangan yang diketik mengikuti gulir; digulir balik: seluruh blok memudar sekaligus lalu direset
  const bt = $('#btext'), dy = y - TXT.last; TXT.last = y;
  if (dy < -1 && !TXT.hidden && TXT.n > 0) {
    TXT.hidden = true; clearTimeout(TXT.timer);
    TXT.timer = setTimeout(() => { if (TXT.hidden) setTyped(0); }, 320);
  } else if (dy > 1 && TXT.hidden) TXT.hidden = false;
  const len = D.DISCOVER.text.length;
  if (!TXT.hidden) setTyped(Math.floor(clamp(q / .75) * len));
  bt.style.opacity = (TXT.hidden ? 0 : ease(clamp((p1 - .75) / .25)) * (1 - exit)).toFixed(3);

  // tombol + tiga kartu: tempat sudah dicadangkan; fade-in saat q ±0,6
  const co = clamp((q - .6) / .1) * (1 - exit), c3 = $('#cta3');
  c3.style.opacity = co.toFixed(3);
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
   CERITA OBINOBI (dua panel) + ORNAMEN
   ========================================================================== */
/* Aksen hias: aksara Obinobi besar dan jelas di tepi halaman, di BELAKANG konten (z-index −1).
   aksenSudut(kontainer, namaSet, opsi): glyph dari D.AKSEN[namaSet]; penempatan menghitung kotak konten saat itu:
   - kotak TEKS/tombol/tabel: tidak boleh berpotongan sama sekali;
   - kotak FOTO/kartu: boleh tertutup sebagian, bagian yang terlihat ≥ 60%;
   - boleh menyembul ke luar tepi kontainer sampai 35% diameter; antaraksen tidak berpotongan.
   opsi = { seed, n (6–9), zona: 'judul' (hanya pita judul + tepi atas), keras, lunak (selektor tambahan) }. */
const AKSEN_REG = [];
const AKSEN_KERAS_TEKS = 'h1,h2,h3,h4,p,li,label,.eyebrow,.lead,figcaption,small,.stn';
const AKSEN_KERAS_KOTAK = 'button,.btn,.pill,.seg,.chip,input,textarea,select,.twrap,.lgrid,.info,.kbd,.keyboard,.pcard,.st,.tagflat,.linkbtn';
const AKSEN_LUNAK = '.photo,.rule,.card,.paycard,.bigcard,.diagram-artikulasi,.demo';
function aksenSudut(host, set, opsi = {}) {
  host.classList.add('has-aksen');
  let box = $(':scope > .aksen', host); if (!box) { box = el('div', { class: 'aksen', 'aria-hidden': 'true' }); host.prepend(box); }
  const rec = { host, set, opsi, box, key: '' };
  AKSEN_REG.push(rec); aksenBangun(rec, true);
}
function aksenHash(t) { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function aksenBangun(rec, paksa) {
  const { host, box, opsi } = rec; if (!host.offsetWidth || !G.vh) return;
  const hr = host.getBoundingClientRect(), W = hr.width, H = hr.height;
  const key = [Math.round(W), Math.round(H), G.vh].join('x');
  if (!paksa && key === rec.key) return;
  rec.key = key; box.innerHTML = '';
  const rel = r => ({ l: r.left - hr.left, t: r.top - hr.top, r: r.right - hr.left, b: r.bottom - hr.top });
  const ada = r => r.width > 1 && r.height > 1;
  const keras = [], lunak = [];
  $$(AKSEN_KERAS_TEKS + (opsi.keras ? ',' + opsi.keras : ''), host).forEach(n => {
    if (n.closest('.aksen')) return;
    const rg = document.createRange(); rg.selectNodeContents(n); const r = rg.getBoundingClientRect();
    if (ada(r) && n.getClientRects().length) keras.push(rel(r));
  });
  $$(AKSEN_KERAS_KOTAK, host).forEach(n => { const r = n.getBoundingClientRect(); if (ada(r)) keras.push(rel(r)); });
  $$(AKSEN_LUNAK + (opsi.lunak ? ',' + opsi.lunak : ''), host).forEach(n => { const r = n.getBoundingClientRect(); if (ada(r)) lunak.push(rel(r)); });
  const rnd = mulberry32(aksenHash(opsi.seed || rec.set)), pick = a => a[Math.floor(rnd() * a.length)];
  const forms = (D.AKSEN[rec.set] || []).filter(f => D.BG_INK[f]);
  if (!forms.length) return;
  const nTarget = opsi.n || (6 + Math.floor(rnd() * 4)), pita = Math.min(H, .35 * G.vh);
  const placed = [], PAD = 10;
  const kenaKotak = (cx, cy, r, R) => R.some(q => {
    const dx = Math.max(q.l - cx, 0, cx - q.r), dy = Math.max(q.t - cy, 0, cy - q.b); return Math.hypot(dx, dy) < r + PAD;
  });
  const tertutup = (cx, cy, r) => {                              // porsi lingkaran yang terlihat: di dalam kontainer dan tidak tertutup foto/kartu
    let n = 0, ok = 0;
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
      const x = cx + i / 4 * r, y = cy + j / 4 * r; if (Math.hypot(x - cx, y - cy) > r) continue; n++;
      if (x < 0 || x > W || y < 0 || y > H) continue;
      if (!lunak.some(q => x > q.l && x < q.r && y > q.t && y < q.b)) ok++;
    }
    return ok / n;
  };
  for (let k = 0; k < nTarget; k++) {
    let hasil = null;
    for (let langkah = 0; langkah < 4 && !hasil; langkah++) {      // bila tidak muat, perkecil bertahap
      const s = G.vh * (.2 + rnd() * .2) * Math.pow(.84, langkah), r = s * .5 * .9;
      let terbaik = -1;
      for (let t = 0; t < 160; t++) {
        const sisi = pick(opsi.zona === 'judul' ? ['kiri', 'kanan', 'atas'] : ['kiri', 'kanan', 'atas', 'bawah']);
        const dIn = r * (.3 + rnd() * .6), sepanjang = rnd();
        let cx, cy;
        if (sisi === 'kiri') { cx = dIn; cy = sepanjang * (opsi.zona === 'judul' ? pita : H); }
        else if (sisi === 'kanan') { cx = W - dIn; cy = sepanjang * (opsi.zona === 'judul' ? pita : H); }
        else if (sisi === 'atas') { cx = sepanjang * W; cy = dIn; }
        else { cx = sepanjang * W; cy = H - dIn; }
        if (kenaKotak(cx, cy, r, keras)) continue;
        if (placed.some(p => Math.hypot(cx - p.cx, cy - p.cy) < r + p.r + 6)) continue;
        const v = tertutup(cx, cy, r); if (v < .6) continue;
        const skor = v + rnd() * .15; if (skor > terbaik) { terbaik = skor; hasil = { cx, cy, r, s }; }
      }
    }
    if (!hasil) continue;
    placed.push(hasil);
    const deg = (rnd() * 120 - 60), kuning = placed.length % 2 === 1;
    const n = inkNode(pick(forms), hasil.s, hasil.cx, hasil.cy, deg, 'ak ' + (kuning ? 'ak-y' : 'ak-m'));
    box.append(n);
  }
}
function aksenAll(paksa) { AKSEN_REG.forEach(r => aksenBangun(r, paksa)); }
const MOTIF_EXT = {};                                                 // ekstensi yang berhasil diingat per berkas
function motifFig(m) {
  const box = el('div', { class: 'pimg' });
  const exts = D.IMAGES.ext || ['.jpg'];
  const img = new Image(); img.alt = m.cap; img.decoding = 'async';
  let i = 0, cur = '';
  const tryNext = () => {
    if (MOTIF_EXT[m.base] !== undefined) cur = MOTIF_EXT[m.base];
    else if (i < exts.length) cur = exts[i++];
    else return;                                                 // semua gagal: bingkai tetap kosong
    img.src = m.base + cur;
  };
  img.onload = () => { MOTIF_EXT[m.base] = cur; box.classList.add('ada'); box.append(img); aksenAll(true); };
  img.onerror = () => { delete MOTIF_EXT[m.base]; tryNext(); };
  tryNext();
  return el('figure', { class: 'photo' }, box, el('figcaption', {}, m.cap));
}
/* Diagram artikulasi: enam pose berganti-ganti (mulut-N.svg + aksara-N.svg bertumpuk) */
const POSE = { i: 0, timers: [], rt: 0, visible: false, started: false };
function poseSrc(kind, i) { return D.IMAGES.diagramDir + kind + '-' + (i + 1) + '.svg'; }
function poseClear() { POSE.timers.forEach(clearTimeout); POSE.timers = []; }
function poseClearReveal() { clearTimeout(POSE.rt); }
function poseLater(fn, ms) { POSE.timers.push(setTimeout(fn, ms)); }
function poseShow(i, first) {
  POSE.i = i;
  const A = $('#mulutA'), B = $('#mulutB'), K = $('#aksaraImg'), dg = $('#diagram');
  const cur = A.classList.contains('on') ? A : B, nxt = cur === A ? B : A;
  K.classList.remove('on');                                       // aksara fade-out 300 ms
  nxt.src = poseSrc('mulut', i); nxt.classList.add('on'); if (!first) cur.classList.remove('on'); else cur.classList.remove('on');
  $$('.penanda button').forEach((b, k) => { b.classList.toggle('act', k === i); b.setAttribute('aria-selected', k === i ? 'true' : 'false'); });
  const P = D.POSES[i]; $('#poseCap').textContent = P.nama + ' · ' + P.huruf;
  dg.classList.remove('kosong');
  poseClearReveal();
  POSE.rt = setTimeout(() => { K.src = poseSrc('aksara', i); K.classList.add('on'); }, 1200);   // aksara menyusul ±1,2 detik
}
function poseAuto(delay) {
  poseClear();
  const next = () => {
    // sebelum berganti: aksara fade-out 300 ms
    poseLater(() => $('#aksaraImg').classList.remove('on'), 0);
    poseLater(() => { poseShow((POSE.i + 1) % D.POSES.length); poseAuto(6500); }, 300);
  };
  poseLater(next, Math.max(0, delay - 300));
}
function poseStart() {
  if (POSE.visible) return;
  POSE.visible = true;
  if (!POSE.started) { POSE.started = true; poseShow(0, true); }
  poseAuto(6500 - 0);
}
function poseStop() { POSE.visible = false; poseClear(); }
function buildDiagram() {
  const pn = $('#penanda'); pn.innerHTML = '';
  D.POSES.forEach((P, i) => pn.append(el('button', { type: 'button', class: 'dot', 'data-pose': i, role: 'tab', 'aria-label': `Pose ${i + 1}: ${P.nama}` }, el('i'))));
  // muat awal semua 12 berkas; bila ada yang belum ada, bingkai tetap menjaga tata letak
  let gagal = 0;
  for (let i = 0; i < D.POSES.length; i++) ['mulut', 'aksara'].forEach(k => {
    const im = new Image(); im.onerror = () => { if (++gagal === 1) $('#diagram').classList.add('kosong'); }; im.src = poseSrc(k, i);
  });
  [$('#mulutA'), $('#mulutB'), $('#aksaraImg')].forEach(n => { n.onerror = () => { n.removeAttribute('src'); n.classList.remove('on'); }; });
  const rm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)');
  const setRM = () => $('#diagram').classList.toggle('rm', !!(rm && rm.matches));
  setRM(); if (rm && rm.addEventListener) rm.addEventListener('change', setRM);
  if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(en => (en.isIntersecting && screen === 'awal' ? poseStart() : poseStop())), { threshold: .35 }).observe($('#cp1'));
  else poseStart();
}
function poseTap(i) {
  poseShow(i); poseAuto(15000);                                  // jeda otomatis 15 detik
}
function buildCerita() {
  const C = D.CERITA;
  $('#cEyebrow').textContent = C.eyebrow; $('#cp1t').textContent = C.title;
  $('#cLead').textContent = C.p1.lead;
  $('#cBody').append(...C.p1.body.map(t => el('p', {}, t)));
  $('#cStats').append(...C.p1.stats.map(x => el('div', { class: 'st' }, el('b', {}, x.n), el('span', {}, x.l))), el('span', { class: 'stn' }, C.p1.statNote));
  $('#cDiagNote').textContent = C.p1.diagramNote;
  buildDiagram();
  $('#cTag2').textContent = C.p2.tag; $('#cp2t').textContent = C.p2.title; $('#cText2').textContent = C.p2.text;
  $('#cStrip').append(...D.IMAGES.motif.map(motifFig));

  $('#cClose').textContent = C.p2.close; $('#cCta').textContent = C.p2.cta;
}

/* ==========================================================================
   LEARN
   ========================================================================== */
function buildRules() {
  const box = $('#rules'); box.innerHTML = '';
  const wordb = (w, note, cls) => el('div', { class: 'wordb' + (cls ? ' ' + cls : '') }, aks(w), el('small', {}, latin(w)), note && el('small', { class: 'muted' }, note));
  const piece = (p, plain) => (p.hl || p.solo || plain)
    ? el('div', { class: 'piece boxed' }, el('span', { class: 'hlbox ' + (p.hl ? 'hl' : p.solo ? 'solo' : 'plain') }, aks(p.t)), el('small', {}, latin(p.t)))
    : el('div', { class: 'piece' }, aks(p.t), el('small', {}, latin(p.t)));
  D.RULES.forEach(r => {
    let demo;
    if (r.letters) {                                     // aturan 4: pecah per huruf → kelompok → hasil
      demo = el('div', { class: 'demo col' },
        el('div', { class: 'prow' }, r.letters.map(t => piece({ t }))),
        el('span', { class: 'op' }, '↓'),
        el('div', { class: 'prow' }, r.groups.map(g => piece(g, true))),
        el('div', { class: 'legend' }, r.legend.map(l => el('span', { class: 'lg ' + l.cls }, l.txt))),
        el('span', { class: 'op' }, '='), wordb(r.word));
    } else if (r.parts) {
      const kids = [];
      r.parts.forEach((p, i) => { if (i) kids.push(el('span', { class: 'op' }, '+')); kids.push(piece(p, r.parts.some(x => x.hl || x.solo))); });
      kids.push(el('span', { class: 'op' }, '='), wordb(r.word));
      demo = el('div', { class: 'demo' }, kids);
    } else if (r.examples) {
      demo = el('div', { class: 'demo col' }, el('div', { class: 'exs' }, r.examples.map(x => wordb(x.word, x.note))), r.note && el('p', { class: 'dnote' }, r.note));
    } else if (r.compare) {
      demo = el('div', { class: 'demo col' }, wordb(r.word),
        el('div', { class: 'cmp2' }, r.compare.map(c => el('div', { class: 'cmp ' + (c.ok ? 'ok' : 'bad') },
          el('b', { class: 'cl' }, c.label), el('div', { class: 'cw' }, aks(c.word, 'nowrap'), el('small', {}, latin(c.word))), el('small', { class: 'muted' }, c.note)))),
        r.note && el('p', { class: 'dnote' }, r.note));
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
  const pv = ALL[i - 1], nx = ALL[i + 1];
  $('#sheetPrev').disabled = !pv; $('#sheetNext').disabled = !nx;
  $('#sheetPrev').textContent = pv ? '‹ ' + navLab(pv) : '‹';
  $('#sheetNext').textContent = nx ? navLab(nx) + ' ›' : '›';
  $('#sheetPrev').setAttribute('aria-label', pv ? 'Huruf sebelumnya: ' + navLab(pv) : 'Huruf sebelumnya');
  $('#sheetNext').setAttribute('aria-label', nx ? 'Huruf berikutnya: ' + navLab(nx) : 'Huruf berikutnya');
  body.innerHTML = '';
  body.append(el('div', { class: 'sd' },
    el('div', { class: 'bigcard' }, aks(cased(L.typed)), el('small', {}, subOf(L) || `/${L.ipa}/`)),
    el('div', { class: 'right' },
      el('div', { class: 'sdhead' },
        el('div', {}, el('h3', {}, disp(L)), el('p', { class: 'muted' }, `Bunyi /${L.ipa}/` + (subOf(L) ? ' · ' + subOf(L) : ''))),
        el('button', { class: 'play', type: 'button', 'data-act': 'play-letter' }, el('span', { class: 'ico', 'data-icon': 'play' }), 'Dengarkan')),
      el('h4', {}, 'Contoh kata'),
      el('div', { class: 'wordrow' }, L.words.slice(0, 2).map(w => el('div', { class: 'wordcard' }, aks(cased(w)), el('b', {}, latin(cased(w)))))),
      el('h4', {}, 'Bentuk suku kata'),
      el('div', { class: 'syls' }, syllablesOf(L).slice(0, 8).map(t => el('div', { class: 'syl' }, aks(cased(t)), el('small', {}, latin(cased(t)))))),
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
  if (!S.cell) { pv.append(el('span', { class: 'hint' }, 'konsonan + vokal = suku kata')); return; }
  const { c, v } = S.cell, t = cased(c + v);
  const cl = c === 'q' ? 'ʔ' : latin(cased(c)), vl = latin(cased(v));
  const part = (a, l) => el('span', { class: 'pp' }, aks(a), el('small', {}, l));
  pv.append(el('div', { class: 'eq' }, part(cased(c), cl), el('i', {}, '+'), part(cased(v), vl), el('i', {}, '='), part(t, latin(t))));
}
function renderSuku() {
  const w = $('#twrap'); w.innerHTML = '';
  const grid = el('div', { class: 'sgrid', role: 'grid' });
  const head = el('div', { class: 'srow shead', role: 'row' }, el('div', { class: 'corner', role: 'columnheader' }, el('div', { class: 'pv', id: 'pv', 'aria-live': 'polite' })));
  D.VOWELS.forEach(v => head.append(el('div', { class: 'hcell', role: 'columnheader', 'data-cv': v.typed }, aks(cased(v.typed)), el('small', {}, latin(cased(v.typed))))));
  grid.append(head);
  D.CONSONANTS.forEach(c => {
    const tr = el('div', { class: 'srow', role: 'row' }, el('div', { class: 'rcell', role: 'rowheader', 'data-rc': c.typed }, aks(cased(c.typed)), el('small', {}, disp(findLetter(c.typed)))));
    D.VOWELS.forEach(v => {
      const t = cased(c.typed + v.typed), sel = S.cell && S.cell.c === c.typed && S.cell.v === v.typed;
      tr.append(el('div', { class: 'td', role: 'gridcell' }, el('button', { class: 'cell', type: 'button', 'data-c': c.typed, 'data-v': v.typed,
        'aria-selected': sel ? 'true' : 'false', 'aria-label': latin(t) }, aks(t), el('small', {}, latin(t)))));
    });
    grid.append(tr);
  });
  w.append(grid);
  updatePV(); markCell();
}
function markCell() {
  $$('#twrap .rowhl, #twrap .colhl').forEach(n => n.classList.remove('rowhl', 'colhl'));
  if (!S.cell) return;
  const { c, v } = S.cell;
  $$('#twrap [data-rc]').forEach(n => n.classList.toggle('rowhl', n.dataset.rc === c));
  $$('#twrap [data-cv]').forEach(n => n.classList.toggle('colhl', n.dataset.cv === v));
  $$('#twrap .cell').forEach(b => {
    const td = b.parentElement; td.classList.toggle('rowhl', b.dataset.c === c); td.classList.toggle('colhl', b.dataset.v === v);
  });
}
function selectCell(c, v, play) {
  S.cell = { c, v };
  $$('#twrap .cell').forEach(b => b.setAttribute('aria-selected', b.dataset.c === c && b.dataset.v === v ? 'true' : 'false'));
  updatePV(); markCell();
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
function renderLearn() { buildRules(); paintSegs(); renderHuruf(); renderSuku(); if (G.vh) learnFrame(); }

/* ==========================================================================
   ROUTER
   ========================================================================== */
const AWAL = { standby: 1, discover: 1, cerita: 1 };
const LEARN = { 'sistem-tulis': 'l-sistem', huruf: 'l-huruf', 'suku-kata': 'l-suku' };
const ALIAS = { beranda: 'discover', tutorial: 'sistem-tulis', tabel: 'suku-kata', learn: 'sistem-tulis', ketik: 'create' };
const SHOPV = { katalog: '', personalisasi: 'personalisasi', pesanan: 'pesanan', konfirmasi: 'konfirmasi' };
const COMV = { galeri: 'galeri', gabung: 'gabung' };
const SCREENS = { create: 'create', shop: 'shop', komunitas: 'komunitas', collaborate: 'collab', license: 'license' };
let cur = { name: '', arg: '' };

function parse() {
  const h = location.hash.replace(/^#\/?/, '');
  let [name, arg, arg2] = h.split('/');
  name = ALIAS[name] || name || 'standby';
  if (name === 'gaya' || name === 'hasil') { arg = name; name = 'create'; }
  if (name in SHOPV) { arg = SHOPV[name]; name = 'shop'; }
  if (name in COMV) { arg = COMV[name]; name = 'komunitas'; }
  if (name === 'brand') name = 'collaborate';
  if (name === 'lisensi') name = 'license';
  if (name === 'shop' && !['', 'personalisasi', 'pesanan', 'konfirmasi'].includes(arg || '')) arg = '';
  if (name === 'komunitas') { if (!['galeri', 'gabung'].includes(arg || '')) arg = 'galeri'; if (arg !== 'galeri') arg2 = ''; }
  if (name === 'license' && !D.LICENSES.some(l => l.id === arg)) arg = '';
  if (name === 'collaborate') arg = '';
  if (!AWAL[name] && !LEARN[name] && !SCREENS[name]) name = 'standby';
  return { name, arg: arg ? decodeURIComponent(arg) : '', arg2: arg2 ? decodeURIComponent(arg2) : '' };
}
function go(name, arg, arg2) {
  const h = '#/' + name + (arg ? '/' + encodeURIComponent(arg) : '') + (arg2 ? '/' + encodeURIComponent(arg2) : '');
  if (location.hash === h) route(); else location.hash = h;
}
function showScreen(sc) {
  const changed = sc !== screen;
  screen = sc;
  document.body.dataset.screen = sc;
  $('#s-awal').hidden = sc !== 'awal';
  $('#s-learn').hidden = sc !== 'learn';
  $('#s-create').hidden = sc !== 'create';
  $('#s-shop').hidden = sc !== 'shop';
  $('#s-komunitas').hidden = sc !== 'komunitas';
  $('#s-collab').hidden = sc !== 'collab';
  $('#s-license').hidden = sc !== 'license';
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
  if (!(r.name === 'komunitas' && r.arg === 'galeri' && r.arg2) && !(r.name === 'license' && r.arg)) closeInfo(true);
  const sc = AWAL[r.name] ? 'awal' : LEARN[r.name] ? 'learn' : SCREENS[r.name] || 'awal';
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
  } else if (sc === 'create') {
    closeSheet(); closePng(); closeKbSheet();
    if (createView() !== 'kb' && !hasText()) { location.replace('#/create'); return; }
    renderCreate();
    window.scrollTo(0, 0);
  } else if (sc === 'shop') {
    closeSheet(); closePng(); closeKbSheet();
    if (r.arg === 'konfirmasi' && !S.shop.order) { location.replace('#/shop'); return; }
    renderShop();
    window.scrollTo(0, 0);
  } else if (sc === 'komunitas') {
    closeSheet(); closePng(); closeKbSheet();
    renderCommunity();
    openInfoFromRoute();
    if (changed || !prev || prev.arg !== r.arg) window.scrollTo(0, 0);
  } else if (sc === 'collab') {
    closeSheet(); closePng(); closeKbSheet(); closeInfo(true);
    renderCollab();
    window.scrollTo(0, 0);
  } else if (sc === 'license') {
    closeSheet(); closePng(); closeKbSheet();
    renderLicense();
    openInfoFromRoute();
    if (changed || prev.name !== 'license') window.scrollTo(0, 0);
  }
  requestAnimationFrame(() => requestAnimationFrame(() => aksenAll(true)));
}

/* ==========================================================================
   CREATE — layar 8 (papan ketik), 9 (pilih gaya), 10 (hasil + ekspor PNG)
   ========================================================================== */
const VOWS = new Set(['a', 'i', 'u', 'o', 'e', 'eee', 'euu', 'ooo']);
const CONS = new Set([...D.CONSONANTS.map(c => c.typed), 'x', 'v']);
const tokStr = k => (k.c ? cap(k.t) : k.t);
const typedOf = ts => ts.map(tokStr).join('');
const latinOf = ts => latin(typedOf(ts));
const lenOf = ts => Array.from(latinOf(ts)).length;
const hasText = () => S.create.tokens.some(k => k.t !== ' ');
const soundKey = k => k.replace(/^x/, 'kh').replace(/^v/, 'f');

/* Mengubah kata Latin (è ê ô ʔ, ng ny kh sy) menjadi token. Satu tekanan tombol = satu token. */
function parseLatin(w) {
  const out = [], s = w.normalize('NFC'); let i = 0;
  while (i < s.length) {
    const ch = s[i], lo = ch.toLowerCase(), r = s.slice(i).toLowerCase();
    const up = ch !== lo && ch === ch.toUpperCase();
    let t = lo, len = 1;
    if (r.startsWith('eee') || r.startsWith('euu') || r.startsWith('ooo')) { t = r.slice(0, 3); len = 3; }
    else if (lo === 'è') t = 'eee'; else if (lo === 'ê') t = 'euu'; else if (lo === 'ô') t = 'ooo';
    else if (lo === 'ʔ') t = 'q';
    else if (/^(kh|ng|ny|sy)/.test(r)) { t = r.slice(0, 2); len = 2; }
    out.push({ t, c: up });
    i += len;
  }
  return out;
}
const WORD_TOKS = D.WORDS.map(w => ({ w, toks: parseLatin(w) }));

/* ---------- papan ketik ---------- */
let kbBuilt = false, bubT = 0, bubAt = 0, repT = 0, repI = 0;
const lblOf = d => (d.t === 'q' ? 'ʔ' : d.lat);
/* Mahkota vokal digambar sebagai SVG dari kontur font (opentype.js): tidak bergantung pada metrik baris tiap browser
   (di Safari iPad pemotongan berbasis line-height meleset). Kontur dipotong dari puncak tinta sampai ujung mahkota (+ sedikit napas). */
let crownFont = null;
function crownSVG(t, ch) {
  const ids = shapeOT(crownFont, t), P = crownFont.glyphs.get(ids[0]).getPath(0, 0, 1000), bb = P.getBoundingBox();
  const x0 = bb.x1 - 20, w = bb.x2 - bb.x1 + 40, y0 = bb.y1 - 25, h = ch * 1000 + 50;
  return `<svg viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" style="width:${(w / 1000).toFixed(4)}em;height:${(h / 1000).toFixed(4)}em" aria-hidden="true" focusable="false"><path fill="currentColor" d="${P.toPathData(2)}"/></svg>`;
}
function fillCrowns() {
  if (!crownFont) return;
  $$('.cb[data-t]').forEach(n => { if (!n.firstChild) n.innerHTML = crownSVG(n.dataset.t, +n.dataset.ch); });
}
loadLib(D.LIB.opentype, () => !!window.opentype)
  .then(() => fetch('obinobi.otf')).then(r => r.arrayBuffer())
  .then(b => { crownFont = window.opentype.parse(b); fillCrowns(); }).catch(() => {});
function mkKey(o) {
  // tombol vokal: hanya MAHKOTA aksara (tanpa cincin/dasar). Wadah ber-overflow hidden, glyph digeser per vokal (D.KEYS[].crown).
  const kids = [o.crown !== undefined
    ? el('span', { class: 'cb', 'data-t': o.t, 'data-ch': o.ch, style: `--cy:${o.crown}` })
    : aks(o.aks || '', 'ka')];
  if (o.lat) kids.push(el('small', {}, o.short ? [el('span', { class: 'lf' }, o.lat), el('span', { class: 'ls' }, o.short)] : o.lat));
  if (o.big) { kids.length = 0; kids.push(el('b', {}, o.big), o.lat && el('small', {}, o.lat)); }
  return el('button', { class: 'key ' + (o.cls || ''), type: 'button', 'data-nodelay': '', 'data-k': o.k, 'data-t': o.t || '', 'data-bl': o.bl || '', 'aria-label': o.label || o.lat || o.aks }, kids);
}
function buildKb() {
  const rows = $('#kbRows'); rows.innerHTML = '';
  const abc = el('div', { class: 'rows-abc' }), num = el('div', { class: 'rows-num', hidden: true });
  D.KEYS.forEach((r, ri) => {
    abc.append(el('div', { class: 'krow' + (ri === 3 ? ' pad8' : '') }, r.map(d => {
      const vow = VOWS.has(d.t), lat = lblOf(d), sh = d.t === 'q' ? 'ʔ' : (d.lat.split(' ')[0]);
      const sh2 = d.t === 'euu' ? 'ê' : d.t === 'eee' ? 'è' : d.t === 'ooo' ? 'ô' : sh;
      return mkKey({ k: 'tok', t: d.t, aks: d.t, bl: latin(d.t), lat: d.t === 'q' ? 'ʔ glotal' : d.lat, short: sh2, cls: vow ? 'vow' : '', label: d.lat, crown: vow ? d.crown : undefined, ch: vow ? d.ch : undefined });
    })));
  });
  abc.append(el('div', { class: 'krow last' },
    mkKey({ k: 'cap', aks: 'Kapital', bl: 'Kapital', lat: 'Kapital', cls: 'ctl wide cap', label: 'Kapital: mati' }),
    mkKey({ k: 'num', big: '123', bl: 'Angka & tanda', lat: '123 · angka & tanda', cls: 'ctl mid', label: 'Angka dan tanda baca' }),
    mkKey({ k: 'space', aks: 'Spasi', bl: 'Spasi', lat: 'Spasi', cls: 'ctl' }),
    mkKey({ k: 'del', aks: 'Hapus', bl: 'Hapus', lat: 'Hapus', cls: 'ctl wide' })));
  D.KEYS_NUM.forEach(r => num.append(el('div', { class: 'krow' }, r.map(ch =>
    mkKey({ k: 'tok', t: ch, aks: ch, bl: ch, lat: ch, cls: 'num', label: ch })))));
  num.append(el('div', { class: 'krow last' },
    mkKey({ k: 'abc', big: 'ABC', bl: 'Huruf', lat: 'kembali ke huruf', cls: 'ctl mid', label: 'Kembali ke huruf' }),
    mkKey({ k: 'space', aks: 'Spasi', bl: 'Spasi', lat: 'Spasi', cls: 'ctl' }),
    mkKey({ k: 'del', aks: 'Hapus', bl: 'Hapus', lat: 'Hapus', cls: 'ctl wide' })));
  const capK = $('.key.cap', abc); if (capK) { capK.append(el('span', { class: 'ico lockico', 'data-icon': 'lock', 'aria-hidden': 'true' })); fillIcons(capK); }
  rows.append(abc, num);
  kbBuilt = true; fillCrowns();
}
/* Label gabungan pada mode Kapital: "kh / x / q" → "Kh / X / Q", "f / v" → "F / V", "ng" → "Ng", "ê e pepet" → "Ê e pepet". */
function capLabel(t) {
  if (t.includes(' / ')) return t.split(' / ').map(cap).join(' / ');
  return /^[a-zêèô]/.test(t) ? cap(t) : t;
}
function paintKeys() {
  const C = S.create, full = lenOf(C.tokens) >= D.MAXLEN, kap = C.cap > 0;
  $('.rows-abc').hidden = C.num; $('.rows-num').hidden = !C.num;
  $$('#kbRows .key').forEach(k => {
    const t = k.dataset.t, kind = k.dataset.k;
    const ak = k.querySelector('.aks');
    if (kind === 'tok' && ak && /^[a-z]+$/.test(t)) {
      ak.textContent = kap ? cap(t) : t; k.dataset.bl = latin(kap ? cap(t) : t);
      $$('small span', k).forEach(sp => { if (sp.dataset.l0 === undefined) sp.dataset.l0 = sp.textContent; sp.textContent = kap ? capLabel(sp.dataset.l0) : sp.dataset.l0; });
      const lab = $('small .lf', k); if (lab) k.setAttribute('aria-label', lab.textContent);
    } else if (kind === 'tok' && ak) ak.textContent = t;
    if (kind === 'cap') {
      k.classList.toggle('on', C.cap === 1); k.classList.toggle('lock', C.cap === 2);
      k.setAttribute('aria-pressed', C.cap > 0 ? 'true' : 'false');
      k.setAttribute('aria-label', ['Kapital: mati', 'Kapital: satu huruf', 'Kapital: terkunci'][C.cap]);
    }
    k.classList.toggle('dim', full && (kind === 'tok' || kind === 'space'));
    k.classList.toggle('hint', false);
  });
}
function showBubble(k) {
  const bub = $('#kbub'), a0 = k.querySelector('.aks'), b0 = k.querySelector('b'), f = { isAks: !!a0, aks: a0 ? a0.textContent : (b0 ? b0.textContent : ''), lat: k.dataset.bl || '' }, kd = $('#kbd').getBoundingClientRect(), r = k.getBoundingClientRect();
  bub.innerHTML = '';
  const cb = k.querySelector('.cb');
  bub.append(cb ? cb.cloneNode(true) : f.isAks ? aks(f.aks) : el('b', { style: 'font-size:1.8em;line-height:1.6' }, f.aks), el('b', {}, f.lat));
  const bw = bub.offsetWidth || 90;
  let x = r.left - kd.left + r.width / 2;
  x = clamp(x, bw / 2 + 2, kd.width - bw / 2 - 2);
  bub.style.left = x + 'px'; bub.style.top = (r.top - kd.top - 6) + 'px';
  clearTimeout(bubT); bub.classList.add('on'); bubAt = performance.now();
}
function hideBubble() {
  clearTimeout(bubT);
  bubT = setTimeout(() => $('#kbub').classList.remove('on'), Math.max(0, 140 - (performance.now() - bubAt)));
}

/* ---------- aksi ---------- */
function addToken(t, up) {
  const C = S.create;
  if (lenOf(C.tokens) >= D.MAXLEN) return false;
  const isLetter = /^[a-z]+$/.test(t);
  const tok = { t, c: isLetter && (C.cap > 0 || !!up) };
  C.tokens.push(tok);
  if (lenOf(C.tokens) > D.MAXLEN) { C.tokens.pop(); return false; }
  if (isLetter && C.cap === 1) C.cap = 0;                                   // kapital sekali: hanya huruf berikutnya
  const prev = C.tokens[C.tokens.length - 2];
  if (VOWS.has(t) && prev && CONS.has(prev.t)) playSound(soundKey((prev.t + t).toLowerCase()));      // suku kata selesai
  refreshKb(true);
  return true;
}
function delToken() { const C = S.create; if (C.tokens.length) { C.tokens.pop(); refreshKb(false); } }
function clearAll() { const C = S.create; C.tokens = []; C.cap = 0; refreshKb(false); }
function keyAction(k) {
  const C = S.create;
  switch (k.dataset.k) {
    case 'tok': return addToken(k.dataset.t);
    case 'space': { if (lenOf(C.tokens) < D.MAXLEN && C.tokens.length && C.tokens[C.tokens.length - 1].t !== ' ') addToken(' '); return; }
    case 'cap': C.cap = (C.cap + 1) % 3; return paintKeys();                // 0 mati → 1 sekali → 2 terkunci → 0
    case 'num': C.num = true; return paintKeys();
    case 'abc': C.num = false; return paintKeys();
    case 'del': return delToken();
  }
}

/* ---------- monitor ---------- */
function fitMonitor() {
  const box = $('#monAks'), a = box.firstChild;
  if (!a || !box.clientWidth) return;
  const W = box.clientWidth, H = box.clientHeight;
  let lo = 14, hi = Math.min(190, H / 1.25);
  for (let i = 0; i < 11; i++) {
    const mid = (lo + hi) / 2; a.style.fontSize = mid + 'px';
    if (a.scrollWidth <= W + 1 && a.offsetHeight <= H + 2) lo = mid; else hi = mid;
  }
  a.style.fontSize = lo + 'px';
}
function renderMonitor(pulse) {
  const C = S.create, ak = $('#monAks'), la = $('#monLatin');
  ak.innerHTML = '';
  const typed = typedOf(C.tokens);
  if (typed) ak.append(aks(typed));
  la.innerHTML = '';
  if (!C.tokens.length) la.append(el('span', { class: 'phold' }, 'Ketik di sini…'));
  else {
    const full = latinOf(C.tokens), pre = latinOf(C.tokens.slice(0, -1));
    if (full.startsWith(pre) && pre.length < full.length) la.append(pre, el('span', { class: 'nw' }, full.slice(pre.length)));
    else la.append(full);
  }
  la.append(el('span', { class: 'cur' }));
  $('#monNote').hidden = lenOf(C.tokens) < D.MAXLEN;
  fitMonitor();
  if (pulse) { ak.classList.remove('pulse'); void ak.offsetWidth; ak.classList.add('pulse'); }
}

/* ---------- saran kata ---------- */
function currentWord() {
  const ts = S.create.tokens; let i = ts.length;
  while (i > 0 && ts[i - 1].t !== ' ') i--;
  return { start: i, toks: ts.slice(i) };
}
function renderSugs() {
  const C = S.create, cw = currentWord(), box = $('#sugs'); box.innerHTML = '';
  const pre = cw.toks.map(k => k.t).join('');                      // awalan (huruf kecil), termasuk konsonan yang menunggu vokal
  const byW = w => WORD_TOKS.find(x => x.w === w) || { w, toks: parseLatin(w) };
  const tokStrOf = x => x.toks.map(k => k.t).join('');
  let list = [];
  if (!pre) list = D.SUGGEST_DEFAULT.map(byW);
  else list = WORD_TOKS.filter(x => { const wt = tokStrOf(x); return wt.startsWith(pre) && wt !== pre; });
  // kurang dari 3: lengkapi dengan kata populer yang belum tampil (dan bukan kata yang sama persis dengan ketikan)
  const have = new Set(list.map(x => x.w));
  for (const w of D.POPULER) {
    if (list.length >= 4) break;
    const x = byW(w); if (have.has(w) || (pre && tokStrOf(x) === pre)) continue;
    if (list.length >= 3) break;
    list.push(x); have.add(w);
  }
  list.slice(0, 4).forEach(x => {
    const toks = x.toks.map((k, i) => ({ t: k.t, c: i === 0 && cw.toks.length ? cw.toks[0].c : k.c }));
    const typed = typedOf(toks), after = [...C.tokens.slice(0, cw.start), ...toks, { t: ' ', c: false }];
    const bad = lenOf(after) > D.MAXLEN;
    box.append(el('button', { class: 'sug' + (bad ? ' bad' : ''), type: 'button', 'data-sug': x.w, disabled: bad, 'aria-label': 'Saran: ' + latin(typed) },
      aks(typed), el('b', {}, latin(typed)), bad ? el('small', {}, 'terlalu panjang') : null));
  });
  // maksimal 4 bila muat: buang chip terakhir selama meluap, tetapi sisakan 3
  while (box.children.length > 3 && box.scrollWidth > box.clientWidth + 1) box.lastElementChild.remove();
}
function applySug(w) {
  const C = S.create, cw = currentWord(), x = WORD_TOKS.find(i => i.w === w); if (!x) return;
  const toks = x.toks.map((k, i) => ({ t: k.t, c: i === 0 && cw.toks.length ? cw.toks[0].c : k.c }));
  C.tokens = [...C.tokens.slice(0, cw.start), ...toks, { t: ' ', c: false }];
  if (lenOf(C.tokens) > D.MAXLEN) C.tokens = C.tokens.slice(0, cw.start + toks.length);
  refreshKb(true);
}

/* ---------- latihan "kopi" ---------- */
function renderPractice() {
  const C = S.create, tk = C.tokens.map(k => k.t), P = D.PRACTICE; let best = 0;
  for (let n = 1; n <= P.length; n++) if (tk.length >= n && P.slice(0, n).every((p, i) => tk[tk.length - n + i] === p)) best = n;
  if (best === P.length) C.practice = true;
  const ol = $('#prac'); ol.innerHTML = '';
  P.forEach((p, i) => ol.append(el('li', { class: (C.practice || i < best) ? 'done' : '' }, el('span', { class: 'dot' }, (C.practice || i < best) ? '✓' : ''), p)));
  if (C.practice) ol.append(el('li', { class: 'all' }, el('span', { class: 'dot' }, '✓'), 'Selesai!'));
}

function refreshKb(pulse) {
  paintKeys(); renderMonitor(pulse); renderSugs(); renderPractice();
  $('#toStyle').disabled = !hasText();
}
function renderKbView() { if (!kbBuilt) buildKb(); refreshKb(false); }

/* ---------- event papan ketik ---------- */
(function kbEvents() {
  const kbd = $('#kbd');
  const startRep = k => { delToken(); k._pd = true; clearTimeout(repT); clearInterval(repI); repT = setTimeout(() => { repI = setInterval(delToken, 85); }, 430); };
  const stopRep = () => { clearTimeout(repT); clearInterval(repI); };
  kbd.addEventListener('pointerdown', e => {
    const k = e.target.closest('.key'); if (!k) return;
    showBubble(k);
    if (k.dataset.k === 'del' && e.isPrimary) startRep(k);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => kbd.addEventListener(ev, e => { if (ev === 'pointerleave' && e.target !== kbd) return; stopRep(); hideBubble(); }, true));
  addEventListener('blur', stopRep);
  $('#monClear').addEventListener('click', clearAll);
  $('#helpToggle').addEventListener('click', () => {
    const b = $('#helpToggle'), on = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', on ? 'true' : 'false'); $('#guide').classList.toggle('open', on);
  });
  $('#sugs').addEventListener('click', e => { const b = e.target.closest('[data-sug]'); if (b) applySug(b.dataset.sug); });
  $('#toStyle').addEventListener('click', () => go('create', 'gaya'));

  // keyboard fisik (desktop): huruf Latin, Shift = kapital, Backspace, Spasi. Parser yang sama dengan tombol layar.
  const PUNCT = new Set(D.KEYS_NUM.flat());
  addEventListener('keydown', e => {
    if (!kbSheetOpen() && (screen !== 'create' || createView() !== 'kb')) return;
    if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const flash = sel => { const k = $(sel); if (k && !k.closest('[hidden]')) { showBubble(k); pressEl(k); releaseEl(k); hideBubble(); } };
    let handled = true;
    if (e.key === 'Backspace') { delToken(); flash('.key[data-k="del"]'); }
    else if (e.key === ' ') { keyAction($('.key[data-k="space"]')); flash('.key[data-k="space"]'); }
    else if (/^[a-zA-Z]$/.test(e.key)) { const t = e.key.toLowerCase(); addToken(t, e.key !== t); flash(`.key[data-t="${t}"]`); }
    else if (PUNCT.has(e.key)) { addToken(e.key); }
    else handled = false;
    if (handled) { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
  });
})();
const createView = () => ({ gaya: 'style', hasil: 'result' }[cur.arg] || 'kb');

/* ==========================================================================
   KOMPOSISI — SATU fungsi untuk pratinjau (layar 9, 10) dan ekspor PNG
   ========================================================================== */
const CW = 2400, CH = 1600, INK = '#c4295d', CREAM = '#fef9d0', SOFT = '#5b4650';
const SYS = 'system-ui, -apple-system, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function adv100(text) { const m = $('#mz'); m.textContent = text; return m.getBoundingClientRect().width; }

/* Suku kata untuk tata letak Bertumpuk (satu kata): vokal menutup suku kata, konsonan tanpa vokal melekat ke suku sebelumnya.
   BUTUH KONFIRMASI ADE: aturan pemecahan suku kata ini. */
function syllabify(tokens) {
  const out = []; let pend = null;
  const flush = () => { if (pend != null) { if (out.length) out[out.length - 1] += pend; else out.push(pend); pend = null; } };
  tokens.forEach(k => {
    const s = tokStr(k);
    if (VOWS.has(k.t)) { out.push((pend || '') + s); pend = null; }
    else if (CONS.has(k.t)) { flush(); pend = s; }
    else { flush(); out.push(s); }
  });
  flush();
  return out;
}
function komposisi(tokens, st) {
  const typed = typedOf(tokens).replace(/ +/g, ' ').trim();
  const words = typed.split(' ');
  let lines = [typed];
  if (st.layout === 'tumpuk') {
    if (words.length > 1) lines = words;
    else { const t = tokens.filter((k, i, a) => !(k.t === ' ')); lines = syllabify(t); if (!lines.length) lines = [typed]; }
  }
  const bing = st.layout === 'bingkai';
  const frame = bing ? { x: 200, y: 150, w: 2000, h: 1060, r: 70 } : null;
  const box = bing ? { w: 2000 * .8, h: 1060 * .68, cx: 1200, cy: 680 } : { w: CW * .84, h: CH * .58, cx: 1200, cy: 700 };
  const LS = 1.3, TOP = .927, BOT = .118;
  const w100 = lines.map(adv100), maxw = Math.max(1, ...w100), n = lines.length;
  const fit = Math.min(box.w / maxw * 100, box.h / ((n - 1) * LS + TOP + BOT));
  const F = Math.max(8, Math.min(fit * st.size / 100, 1100));
  const H = (n - 1) * LS * F + (TOP + BOT) * F, b0 = box.cy - H / 2 + TOP * F;
  return {
    bg: st.bg, frame, caption: latin(typed), capY: 1400,
    lines: lines.map((t, i) => { const w = w100[i] * F / 100; return { text: t, F, w, x: (CW - w) / 2, base: b0 + i * LS * F }; })
  };
}
function bgSvg(bg) {
  let s = '';
  if (bg === 'garis') for (let y = 120; y < CH; y += 110) s += `<rect x="0" y="${y}" width="${CW}" height="4" fill="${INK}" fill-opacity=".17"/>`;
  if (bg === 'titik') for (let y = 100; y < CH; y += 130) for (let x = 100; x < CW; x += 130) s += `<circle cx="${x}" cy="${y}" r="8" fill="${INK}" fill-opacity=".3"/>`;
  return s;
}
const lstyle = color => "font-family:Obinobi;font-feature-settings:'liga' 1,'dlig' 1;font-variant-ligatures:common-ligatures discretionary-ligatures;letter-spacing:0;line-height:1;white-space:pre;text-align:center;color:" + color + ';margin:0;';
/* satu baris aksara di dalam SVG (dipakai Create dan Shop) */
function foLine(l, color) {
  const pad = Math.round(l.F * .3), top = l.base - 1.1 * l.F;
  return `<foreignObject x="${Math.round(l.x - pad)}" y="${Math.round(top)}" width="${Math.ceil(l.w + 2 * pad)}" height="${Math.ceil(1.5 * l.F)}">` +
    `<div xmlns="http://www.w3.org/1999/xhtml" style="${lstyle(color)}font-size:${l.F.toFixed(2)}px;padding-top:${(.35 * l.F).toFixed(2)}px;">${esc(l.text)}</div></foreignObject>`;
}
function komposisiSVG(g, o = {}) {
  const full = !o.thumb;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CW} ${CH}" width="${o.px ? CW : '100%'}" height="${o.px ? CH : '100%'}" preserveAspectRatio="xMidYMid meet">`;
  if (o.fontB64) s += `<defs><style>@font-face{font-family:'Obinobi';src:url(data:font/otf;base64,${o.fontB64}) format('opentype');}</style></defs>`;
  s += `<rect width="${CW}" height="${CH}" fill="${CREAM}"/>` + bgSvg(g.bg);
  if (g.frame) s += `<rect x="${g.frame.x}" y="${g.frame.y}" width="${g.frame.w}" height="${g.frame.h}" rx="${g.frame.r}" fill="none" stroke="${INK}" stroke-width="16"/>`;
  g.lines.forEach(l => { s += foLine(l, INK); });
  if (full) {
    s += `<text x="${CW / 2}" y="${g.capY}" text-anchor="middle" font-family='${SYS}' font-weight="700" font-size="76" fill="${SOFT}">${esc(g.caption)}</text>`;
    s += `<text x="${CW / 2}" y="1530" text-anchor="middle" font-family='${SYS}' font-weight="600" font-size="44" fill="${SOFT}" fill-opacity=".75">${esc(D.WATERMARK)}</text>`;
  }
  return s + '</svg>';
}
const geoNow = () => komposisi(S.create.tokens, S.create.style);

/* ---------- layar 9: pilih gaya ---------- */
function renderStyleView() {
  const C = S.create, st = C.style;
  $('#stPreview').innerHTML = komposisiSVG(geoNow());
  const mk = (box, list, key, thumb) => {
    box.innerHTML = '';
    list.forEach(o => box.append(el('button', { class: 'opt', type: 'button', 'data-opt': key, 'data-v': o.id, 'aria-pressed': st[key] === o.id ? 'true' : 'false' },
      el('span', { class: 'th', html: thumb(o) }), o.label)));
  };
  const keep = typed => ({ ...st, ...typed });
  mk($('#optLayout'), D.LAYOUTS, 'layout', o => komposisiSVG(komposisi(C.tokens, keep({ layout: o.id, bg: 'polos', size: 70 })), { thumb: true }));
  mk($('#optBg'), D.BGS, 'bg', o => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CW} ${CH}"><rect width="${CW}" height="${CH}" fill="${CREAM}"/>${bgSvg(o.id)}</svg>`);
  const r = $('#sizeRange'); r.value = st.size; r.style.setProperty('--fill', ((st.size - 30) / 70 * 100) + '%'); $('#sizeOut').textContent = st.size + '%';
}
function paintOpts() {
  const st = S.create.style;
  $$('.opt').forEach(b => b.setAttribute('aria-pressed', st[b.dataset.opt] === b.dataset.v ? 'true' : 'false'));
  $('#stPreview').innerHTML = komposisiSVG(geoNow());
}
$('#sizeRange').addEventListener('input', e => {
  const v = +e.target.value; S.create.style.size = v; e.target.style.setProperty('--fill', ((v - 30) / 70 * 100) + '%'); $('#sizeOut').textContent = v + '%';
  $('#stPreview').innerHTML = komposisiSVG(geoNow());
});
$('#backEdit').addEventListener('click', () => go('create'));
$('#toResult').addEventListener('click', () => go('create', 'hasil'));

/* ---------- layar 10: hasil ---------- */
const sigOf = () => JSON.stringify([S.create.tokens, S.create.style]);
function paintSave() {
  const b = $('#btnSave'), done = S.create.savedKey === sigOf();
  b.disabled = done; b.textContent = done ? 'Tersimpan ✓' : 'Simpan ke galeri karya';
}
function loadLib(urls, test) {
  if (test()) return Promise.resolve();
  const list = [].concat(urls);                      // lib/ lokal dulu, CDN sebagai cadangan
  const one = url => new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = url; s.async = true;
    s.onload = () => (test() ? res() : rej(new Error('lib'))); s.onerror = () => rej(new Error('net'));
    document.head.append(s);
  });
  return list.reduce((p, u) => p.catch(() => (test() ? undefined : one(u))), Promise.reject()).then(() => { if (!test()) throw new Error('lib'); });
}
async function renderQR(box = $('#qr'), data = location.href.split('#')[0]) {
  box.textContent = 'memuat…';
  try {
    await loadLib(D.LIB.qr, () => typeof window.qrcode === 'function');
    const q = window.qrcode(0, 'M'); q.addData(data); q.make();
    box.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  } catch (_) { box.textContent = 'QR perlu internet'; }
}
function renderResultView() {
  $('#rsPreview').innerHTML = komposisiSVG(geoNow());
  $('#pngMsg').hidden = true;
  paintSave(); renderQR();
}
function toast(msg, link = true) {
  const t = $('#toast'); $('#toastTxt').textContent = msg; $('#toastLink').hidden = !link; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 4200);
}
function saveToGallery() {
  const C = S.create; if (!hasText() || C.savedKey === sigOf()) return false;
  C.gallery.push({ id: 'k' + (C.gallery.length + 1), text: latin(typedOf(cleanToks(C.tokens))), tokens: cleanToks(C.tokens), style: { ...C.style },
    thumb: komposisiSVG(geoNow(), { thumb: true }) });
  C.savedKey = sigOf(); paintSave();
  return true;
}
$('#btnSave').addEventListener('click', () => { if (saveToGallery()) toast('Tersimpan ke galeri karya'); });

/* ---------- ekspor PNG ---------- */
let fontB64 = null;
async function getFontB64() {
  if (fontB64) return fontB64;
  const buf = await (await fetch('obinobi.otf')).arrayBuffer();
  let bin = ''; const u = new Uint8Array(buf);
  for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  return (fontB64 = btoa(bin));
}
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img')); i.src = src; });
const toBlob = c => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
async function rasterSVG(svg, w = CW, h = CH) {
  const img = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  return c;                                              // toBlob melempar bila kanvas "tainted" → lanjut ke cadangan
}
/* Uji: apakah ligatur dlig muncul pada jalur SVG? Bandingkan lebar tinta "ngi" dengan lebar maju terukur di halaman. */
async function ligatureOK(b64) {
  const F = 400, A = adv100('ngi') * F / 100, B = (adv100('n') + adv100('g') + adv100('i')) * F / 100;
  if (B - A < .18 * A) return true;                      // tidak bisa dibedakan: percaya
  const g = { bg: 'polos', frame: null, caption: '', capY: 0, lines: [{ text: 'ngi', F, w: A, x: 300, base: 900 }] };
  const c = await rasterSVG(komposisiSVG(g, { thumb: true, fontB64: b64 }));
  const d = c.getContext('2d').getImageData(0, 0, CW, CH).data; let x0 = 1e9, x1 = -1;
  for (let y = 300; y < 1100; y += 2) for (let x = 0; x < CW; x += 1) {
    const i = (y * CW + x) * 4; if (d[i + 2] < 150 && d[i] > 150) { if (x < x0) x0 = x; if (x > x1) x1 = x; }
  }
  if (x1 < 0) return false;
  return (x1 - x0) < (A + B) / 2 - 20;
}
/* Cadangan: render dengan opentype.js (fitur liga dan dlig diterapkan sendiri dari tabel GSUB font). */
function shapeOT(font, text) {
  let ids = [...text].map(ch => font.charToGlyphIndex(ch));
  const gsub = font.tables.gsub; if (!gsub) return ids;
  const want = new Set();
  gsub.features.forEach(f => { if (f.tag === 'liga' || f.tag === 'dlig') f.feature.lookupListIndexes.forEach(i => want.add(i)); });
  [...want].sort((a, b) => a - b).forEach(li => {
    const lk = gsub.lookups[li]; if (lk.lookupType !== 4) return;
    lk.subtables.forEach(st => {
      const cov = st.coverage;
      const idx = gid => { if (cov.format === 1) return cov.glyphs.indexOf(gid); for (const r of cov.ranges) if (gid >= r.start && gid <= r.end) return r.index + gid - r.start; return -1; };
      const out = []; let i = 0;
      while (i < ids.length) {
        const ci = idx(ids[i]); let done = false;
        if (ci >= 0 && st.ligatureSets[ci]) {
          for (const lg of st.ligatureSets[ci]) {
            const n = lg.components.length;
            if (i + 1 + n <= ids.length && lg.components.every((c, k) => ids[i + 1 + k] === c)) { out.push(lg.ligGlyph); i += 1 + n; done = true; break; }
          }
        }
        if (!done) { out.push(ids[i]); i++; }
      }
      ids = out;
    });
  });
  return ids;
}
async function renderOpenType(g) {
  await loadLib(D.LIB.opentype, () => !!window.opentype);
  const font = window.opentype.parse(await (await fetch('obinobi.otf')).arrayBuffer());
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d');
  x.fillStyle = CREAM; x.fillRect(0, 0, CW, CH);
  if (g.bg === 'garis') { x.fillStyle = INK; x.globalAlpha = .17; for (let y = 120; y < CH; y += 110) x.fillRect(0, y, CW, 4); x.globalAlpha = 1; }
  if (g.bg === 'titik') { x.fillStyle = INK; x.globalAlpha = .3; for (let y = 100; y < CH; y += 130) for (let xx = 100; xx < CW; xx += 130) { x.beginPath(); x.arc(xx, y, 8, 0, 7); x.fill(); } x.globalAlpha = 1; }
  if (g.frame) { const f = g.frame; x.strokeStyle = INK; x.lineWidth = 16; x.beginPath(); x.moveTo(f.x + f.r, f.y); x.arcTo(f.x + f.w, f.y, f.x + f.w, f.y + f.h, f.r); x.arcTo(f.x + f.w, f.y + f.h, f.x, f.y + f.h, f.r); x.arcTo(f.x, f.y + f.h, f.x, f.y, f.r); x.arcTo(f.x, f.y, f.x + f.w, f.y, f.r); x.closePath(); x.stroke(); }
  g.lines.forEach(l => {
    let px = l.x; const k = l.F / font.unitsPerEm;
    shapeOT(font, l.text).forEach(id => { const gl = font.glyphs.get(id); const p = gl.getPath(px, l.base, l.F); p.fill = INK; p.draw(x); px += gl.advanceWidth * k; });
  });
  x.textAlign = 'center'; x.fillStyle = SOFT; x.font = `700 76px ${SYS}`; x.fillText(g.caption, CW / 2, g.capY);
  x.globalAlpha = .75; x.font = `600 44px ${SYS}`; x.fillText(D.WATERMARK, CW / 2, 1530); x.globalAlpha = 1;
  return x.canvas;
}
async function makePNG() {
  try { await document.fonts.load('100px Obinobi', 'ooobi'); } catch (_) {}
  const g = geoNow(), b64 = await getFontB64();
  try {
    if (await ligatureOK(b64)) {
      const blob = await toBlob(await rasterSVG(komposisiSVG(g, { fontB64: b64, px: true })));
      return { blob, how: 'SVG dengan font tertanam' };
    }
  } catch (_) { /* lanjut ke cadangan */ }
  const blob = await toBlob(await renderOpenType(g));
  return { blob, how: 'opentype.js (ligatur dihitung dari font)' };
}
window.__obiExport = makePNG;          // untuk uji
window.__obiExportOT = async () => ({ blob: await toBlob(await renderOpenType(geoNow())), how: 'ot' });
$('#btnPng').addEventListener('click', async () => {
  const b = $('#btnPng'), msg = $('#pngMsg'); b.disabled = true; b.textContent = 'Membuat PNG…';
  try {
    const { blob, how } = await makePNG();
    const url = URL.createObjectURL(blob), img = $('#pngImg');
    if (img._u) URL.revokeObjectURL(img._u);
    img._u = url; img.src = url;
    const slug = latin(typedOf(S.create.tokens).trim()).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tulisan';
    const a = $('#pngSave'); a.href = url; a.download = 'obinobi-' + slug + '.png';
    $('#pngModal').classList.add('open'); $('#pngScrim').classList.add('open'); $('#pngModal').setAttribute('aria-hidden', 'false'); root.classList.add('lock');
    msg.textContent = `PNG 2400 × 1600 siap. Metode render: ${how}.`; msg.className = 'msg'; msg.hidden = false;
  } catch (err) {
    msg.textContent = 'PNG gagal dibuat di perangkat ini. Ambil tangkapan layar pratinjau sebagai cadangan.'; msg.className = 'msg err'; msg.hidden = false;
  }
  b.disabled = false; b.textContent = 'Unduh PNG';
});
function closePng() { $('#pngModal').classList.remove('open'); $('#pngScrim').classList.remove('open'); $('#pngModal').setAttribute('aria-hidden', 'true'); root.classList.remove('lock'); }
$('#pngClose').addEventListener('click', closePng); $('#pngScrim').addEventListener('click', closePng);

/* ---------- opsi gaya (delegasi) ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('.opt'); if (!b) return;
  S.create.style[b.dataset.opt] = b.dataset.v; paintOpts();
});

function renderCreate() {
  const v = createView();
  $('#v-kb').hidden = v !== 'kb'; $('#v-style').hidden = v !== 'style'; $('#v-result').hidden = v !== 'result';
  if (v === 'kb') renderKbView(); else if (v === 'style') renderStyleView(); else renderResultView();
}

/* ==========================================================================
   SHOP — layar 11 (katalog), 12 (personalisasi), 13 (pesanan), 14 (konfirmasi)
   Semua harga dan stok = contoh rekaan. Tidak ada pembayaran atau data pribadi yang disimpan.
   ========================================================================== */
const rp = n => 'Rp' + new Intl.NumberFormat('id-ID').format(n);
const PROD = Object.fromEntries(D.PRODUCTS.map(p => [p.id, p]));
const COL = Object.fromEntries(D.COLORS.map(c => [c.id, c]));
const shopArg = () => (cur.name === 'shop' ? cur.arg : '');
const SAMPLE_TOKS = () => parseLatin(D.SHOP_SAMPLE);
const cleanToks = ts => {
  const out = []; ts.forEach(k => { if (k.t === ' ' && (!out.length || out[out.length - 1].t === ' ')) return; out.push({ ...k }); });
  while (out.length && out[out.length - 1].t === ' ') out.pop();
  return out;
};
const shopToks = () => (hasText() ? cleanToks(S.create.tokens) : SAMPLE_TOKS());
const quote = ts => '"' + latinOf(ts) + '"';

/* ---------- tata letak tulisan pada produk ----------
   Dipecah per kata menjadi paling banyak 3 baris, memilih yang menghasilkan huruf terbesar; selalu muat di area. */
const P_LS = 1.3, P_TOP = .927, P_BOT = .118;
function layoutText(toks, area) {
  const words = typedOf(toks).replace(/ +/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) return [];
  const ww = words.map(adv100), sp = Math.max(0, adv100('n n') - 2 * adv100('n'));
  const lineW = (a, b) => ww.slice(a, b).reduce((x, y) => x + y, 0) + sp * (b - a - 1);
  const wrap = lim => { const r = []; let a = 0; for (let i = 1; i <= words.length; i++) if (i === words.length || lineW(a, i + 1) > lim) { r.push([a, i]); a = i; } return r; };
  let best = null;
  for (let k = 1; k <= Math.min(3, words.length); k++) {
    let lo = Math.max(...ww), hi = lineW(0, words.length);
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (wrap(m).length <= k) hi = m; else lo = m; }
    const ls = wrap(hi), n = ls.length, maxw = Math.max(...ls.map(([a, b]) => lineW(a, b)));
    const F = Math.min(area.w / maxw * 100, area.h / ((n - 1) * P_LS + P_TOP + P_BOT)) * .92;
    if (!best || F > best.F * 1.04) best = { F, ls, n };
  }
  const { F, ls, n } = best, H = (n - 1) * P_LS * F + (P_TOP + P_BOT) * F;
  const cx = area.x + area.w / 2, b0 = area.y + area.h / 2 - H / 2 + P_TOP * F;
  return ls.map(([a, b], i) => { const w = lineW(a, b) * F / 100; return { text: words.slice(a, b).join(' '), F, w, x: cx - w / 2, base: b0 + i * P_LS * F }; });
}

/* ---------- ilustrasi produk (SVG buatan sendiri, kanvas 600 × 600) ---------- */
const OUT = 'stroke="rgba(88,46,66,.38)" stroke-width="5" stroke-linejoin="round"';
function productSVG(pid, colId, toks, o = {}) {
  const P = PROD[pid], C = COL[colId], f = C.base;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(P.name)}">`;
  if (pid === 'kaos') {
    s += `<path d="M215 70 L120 105 L40 215 L105 258 L150 215 L150 520 L450 520 L450 215 L495 258 L560 215 L480 105 L385 70 Q300 125 215 70 Z" fill="${f}" ${OUT}/>` +
      `<path d="M215 70 Q300 125 385 70" fill="none" stroke="rgba(88,46,66,.3)" stroke-width="9" stroke-linecap="round"/>`;
  } else if (pid === 'print') {
    s += `<rect x="100" y="50" width="400" height="500" rx="10" fill="#4a2f3a"/><rect x="128" y="78" width="344" height="444" fill="${f}" stroke="rgba(0,0,0,.28)" stroke-width="4"/>`;
  } else if (pid === 'badge') {
    s += `<ellipse cx="300" cy="300" rx="262" ry="200" fill="${f}" ${OUT}/><ellipse cx="300" cy="300" rx="238" ry="178" fill="none" stroke="rgba(88,46,66,.25)" stroke-width="4"/>`;
  } else if (pid === 'stiker') {
    s += `<path d="M110 80 H490 Q520 80 520 110 V390 L390 520 H110 Q80 520 80 490 V110 Q80 80 110 80 Z" fill="${f}" ${OUT}/>` +
      `<path d="M520 390 L390 520 L390 424 Q390 390 424 390 Z" fill="${C.fold}" ${OUT}/>`;
  } else {
    s += `<ellipse cx="300" cy="118" rx="64" ry="86" fill="none" stroke="#4a2f3a" stroke-width="12"/>` +
      `<rect x="150" y="196" width="300" height="340" rx="56" fill="${f}" ${OUT}/><circle cx="300" cy="250" r="22" fill="#f4eef0" stroke="rgba(88,46,66,.38)" stroke-width="5"/>`;
  }
  layoutText(toks, P.area).forEach(l => { s += foLine(l, C.ink); });
  return s + '</svg>';
}

/* ---------- layar 11: katalog ---------- */
function cartCount() { return S.shop.cart.reduce((n, i) => n + i.qty, 0); }
function paintChip() {
  const c = $('#cartChip'), n = cartCount();
  c.hidden = !(screen === 'shop' && shopArg() === '' && n > 0);
  c.textContent = `Pesananmu (${n}) →`;
}
function renderCatalog() {
  const toks = shopToks(), grid = $('#pgrid'); grid.innerHTML = '';
  $('#catNote').hidden = hasText();
  D.PRODUCTS.forEach(p => {
    grid.append(el('article', { class: 'pcard' },
      el('div', { class: 'pthumb', html: productSVG(p.id, 'putih', toks) }),
      el('b', { class: 'pn' }, p.name),
      el('span', { class: 'pp' }, rp(p.price)),
      el('small', {}, 'tulisan sesuai pilihanmu'),
      el('button', { class: 'btn small yellow', type: 'button', 'data-sh': 'pick', 'data-v': p.id }, 'Pasang tulisanku'),
      el('small', { class: 'stk' }, 'stok contoh')));
  });
  paintChip();
}

/* ---------- layar 12: personalisasi ---------- */
const unitLabel = () => { const p = PROD[S.shop.product]; return p.fixed || S.shop.size; };
function renderCust() {
  const H = S.shop, p = PROD[H.product], toks = shopToks(), has = hasText();
  $('#cuPreview').innerHTML = productSVG(H.product, H.color, toks);
  $('#cuCap').textContent = has ? `Pratinjau · tulisan ${quote(toks)} ${p.where}` : `Pratinjau · tulisan contoh ${quote(toks)} ${p.where}`;
  const chips = $('#cuChips'); chips.innerHTML = '';
  D.PRODUCTS.forEach(x => chips.append(el('button', { class: 'chip', type: 'button', 'data-sh': 'prod', 'data-v': x.id, 'aria-pressed': x.id === H.product ? 'true' : 'false' }, x.chip)));
  const tc = $('#cuText'); tc.innerHTML = '';
  if (has) tc.append(aks(typedOf(toks)), el('span', { class: 'lat' }, latinOf(toks)));
  else tc.append(el('span', { class: 'lat phold' }, 'Belum ada tulisan. Tulis dulu.'));
  tc.append(el('button', { class: 'btn small' + (has ? '' : ' yellow'), type: 'button', 'data-sh': 'change' }, has ? 'Ganti' : 'Tulis'));
  const sz = $('#cuSizes'); sz.innerHTML = '';
  if (p.sizes) p.sizes.forEach(z => sz.append(el('button', { class: 'chip', type: 'button', 'data-sh': 'size', 'data-v': z, 'aria-pressed': z === H.size ? 'true' : 'false' }, z)));
  else sz.append(el('span', { class: 'chip flat' }, 'Ukuran tetap: ' + p.fixed));
  const cl = $('#cuColors'); cl.innerHTML = '';
  D.COLORS.forEach(c => cl.append(el('button', { class: 'sw', type: 'button', 'data-sh': 'col', 'data-v': c.id, style: `--c:${c.base}`, 'aria-label': c.label, 'aria-pressed': c.id === H.color ? 'true' : 'false' })));
  $('#cuColLbl').textContent = 'Warna dasar · ' + COL[H.color].label;
  $('#cuQty').textContent = H.qty; $('#cuPrice').textContent = rp(p.price * H.qty);
  $('#cuAdd').disabled = !has;
}
function addToCart() {
  const H = S.shop, p = PROD[H.product]; if (!hasText()) return;
  const toks = cleanToks(S.create.tokens), size = p.sizes ? H.size : p.fixed, sig = [H.product, typedOf(toks), size, H.color].join('|');
  const hit = H.cart.find(i => i.sig === sig);
  let capped = false;
  if (hit) { const n = hit.qty + H.qty; capped = n > D.QTY_MAX; hit.qty = Math.min(D.QTY_MAX, n); }
  else H.cart.push({ id: ++H.seq, sig, product: H.product, toks, size, color: H.color, qty: H.qty });
  H.qty = 1;
  toast(capped ? `Jumlah dibatasi ${D.QTY_MAX} per baris` : 'Ditambahkan ke pesanan', false);
  go('shop', 'pesanan');
}

/* ---------- layar 13: pesanan ---------- */
const subtotal = () => S.shop.cart.reduce((n, i) => n + PROD[i.product].price * i.qty, 0);
function defaultName() {
  const ts = cleanToks(S.create.tokens), i = ts.findIndex(k => k.t === ' '), w = latinOf(i < 0 ? ts : ts.slice(0, i));
  return /^\p{L}/u.test(w) ? cap(w) : '';
}
function detailOf(i) { const p = PROD[i.product]; return `tulisan ${quote(i.toks)} · ` + (p.sizes ? i.size + ' · ' : '') + COL[i.color].label.toLowerCase(); }
function paintOrderBtn() { $('#btnOrder').disabled = !S.shop.cart.length || !S.shop.name.trim(); }
function renderCart() {
  const H = S.shop, box = $('#cartCard'); box.innerHTML = '';
  if (!H.nameEdited) H.name = defaultName();
  const inp = $('#payName'); if (inp.value !== H.name) inp.value = H.name;
  $$('.radio').forEach(r => r.setAttribute('aria-checked', r.dataset.v === H.pay ? 'true' : 'false'));
  if (!H.cart.length) {
    box.append(el('div', { class: 'cartempty' }, el('b', {}, 'Belum ada produk'), el('button', { class: 'btn yellow', type: 'button', 'data-sh': 'tocat' }, 'Lihat produk →')));
  } else {
    box.append(el('div', { class: 'crow chead' }, el('span', {}, 'Produk'), el('span', { class: 'c-q' }, 'Jml'), el('span', { class: 'c-p' }, 'Harga')));
    H.cart.forEach(i => {
      const p = PROD[i.product];
      box.append(el('div', { class: 'crow' },
        el('div', { class: 'cthumb', html: productSVG(i.product, i.color, i.toks) }),
        el('div', { class: 'cname' }, el('b', {}, p.name), el('small', {}, detailOf(i))),
        el('div', { class: 'c-q' },
          el('div', { class: 'stepper sm' }, el('button', { type: 'button', 'data-sh': 'row-', 'data-v': i.id, 'data-nodelay': '', 'aria-label': 'Kurangi jumlah' }, '−'), el('output', {}, i.qty), el('button', { type: 'button', 'data-sh': 'row+', 'data-v': i.id, 'data-nodelay': '', 'aria-label': 'Tambah jumlah' }, '+')),
          el('button', { class: 'trash', type: 'button', 'data-sh': 'del', 'data-v': i.id, 'aria-label': 'Hapus baris' }, el('span', { class: 'ico', 'data-icon': 'close' }))),
        el('b', { class: 'c-p' }, rp(p.price * i.qty))));
    });
    const t = subtotal();
    box.append(el('div', { class: 'ctot' }, el('div', {}, el('span', {}, 'Subtotal'), el('span', {}, rp(t))), el('div', { class: 'grand' }, el('b', {}, 'Total'), el('b', {}, rp(t)))));
    fillIcons(box);
  }
  paintOrderBtn();
}
function makeOrder() {
  const H = S.shop; if (!H.cart.length || !H.name.trim()) return;
  H.order = { no: D.ORDER_NO, name: H.name.trim(), pay: H.pay, total: subtotal(), items: H.cart.map(i => ({ ...i })) };
  H.cart = []; H.nameEdited = false; $('#toast').hidden = true;
  go('shop', 'konfirmasi');
}

/* ---------- layar 14: konfirmasi ---------- */
function renderDone() {
  const o = S.shop.order; if (!o) return;
  $('#orderNo').textContent = o.no; $('#orderName').textContent = 'Nama: ' + o.name; $('#orderEta').textContent = D.ORDER_ETA;
  $('#orderPay').hidden = o.pay !== 'qris';
  renderQR($('#orderQr'), o.no);
  const ok = $('.okmark'); ok.classList.remove('go'); void ok.getBoundingClientRect(); ok.classList.add('go');
}

/* ---------- lembar papan ketik (Ganti tulisan) ---------- */
const kbSheetOpen = () => $('#kbSheet').classList.contains('open');
function openKbSheet() {
  const sh = $('#kbSheet'); if (kbSheetOpen()) return;
  $('#kbSheetBody').append($('.kbmain'));
  $('#toStyle').hidden = true; $('#kbDone').hidden = false;
  if (!kbBuilt) buildKb();
  refreshKb(false);
  sh.classList.add('open'); $('#kbScrim').classList.add('open'); sh.setAttribute('aria-hidden', 'false'); root.classList.add('lock');
  $('#cartChip').hidden = true;
  requestAnimationFrame(fitMonitor); setTimeout(fitMonitor, 360);
}
function closeKbSheet(refresh) {
  const sh = $('#kbSheet'); if (!kbSheetOpen()) return;
  $('#v-kb').append($('.kbmain'));
  $('#toStyle').hidden = false; $('#kbDone').hidden = true;
  sh.classList.remove('open'); $('#kbScrim').classList.remove('open'); sh.setAttribute('aria-hidden', 'true');
  if (!$('#sheet').classList.contains('open')) root.classList.remove('lock');
  if (refresh && screen === 'shop') renderShop();
}
$('#kbScrim').addEventListener('click', () => closeKbSheet(true));
$('#kbClose').addEventListener('click', () => closeKbSheet(true));
$('#kbDone').addEventListener('click', () => closeKbSheet(true));
['wheel', 'touchmove'].forEach(ev => $('#kbScrim').addEventListener(ev, e => e.preventDefault(), { passive: false }));
$('#payName').addEventListener('input', e => { S.shop.name = e.target.value; S.shop.nameEdited = true; paintOrderBtn(); });

/* ---------- aksi ---------- */
function shopAct(t) {
  const H = S.shop, v = t.dataset.v, row = () => H.cart.find(i => i.id === +v);
  switch (t.dataset.sh) {
    case 'pick': H.product = v; H.qty = 1; return go('shop', 'personalisasi');
    case 'prod': H.product = v; return renderCust();
    case 'size': H.size = v; return renderCust();
    case 'col': H.color = v; return renderCust();
    case 'qty+': H.qty = Math.min(D.QTY_MAX, H.qty + 1); return renderCust();
    case 'qty-': H.qty = Math.max(1, H.qty - 1); return renderCust();
    case 'change': return openKbSheet();
    case 'add': return addToCart();
    case 'tocart': return go('shop', 'pesanan');
    case 'tocat': return go('shop');
    case 'row+': { const r = row(); if (r) r.qty = Math.min(D.QTY_MAX, r.qty + 1); return renderCart(); }
    case 'row-': { const r = row(); if (r) r.qty = Math.max(1, r.qty - 1); return renderCart(); }
    case 'del': H.cart = H.cart.filter(i => i.id !== +v); return renderCart();
    case 'pay': H.pay = v; return renderCart();
    case 'order': return makeOrder();
    case 'restart': return resetAll();
  }
}
function renderShop() {
  const a = shopArg();
  $('#sv-cat').hidden = a !== ''; $('#sv-cust').hidden = a !== 'personalisasi'; $('#sv-cart').hidden = a !== 'pesanan'; $('#sv-done').hidden = a !== 'konfirmasi';
  if (a === '') renderCatalog(); else if (a === 'personalisasi') renderCust(); else if (a === 'pesanan') renderCart(); else renderDone();
  paintChip();
}

/* ==========================================================================
   KOMUNITAS (layar 15, 16), COLLABORATE (17), LICENSE (18)
   Semua formulir hanya simulasi: validasi ringan, konfirmasi, TIDAK ada data yang disimpan atau dikirim.
   Semua data = contoh rekaan.
   ========================================================================== */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const stGet = path => path.split('.').reduce((o, k) => o[k], S);
const stSet = (path, v) => { const p = path.split('.'), last = p.pop(); p.reduce((o, k) => o[k], S)[last] = v; };
document.addEventListener('input', e => { const f = e.target.dataset && e.target.dataset.st; if (f) stSet(f, e.target.value); });

/* ---------- lembar info (detail karya, ketentuan lisensi); rute hash supaya Back menutupnya ---------- */
let infoPushed = false;
const infoOpen = () => $('#infoSheet').classList.contains('open');
function showInfo(title, nodes) {
  $('#infoTtl').textContent = title;
  const b = $('#infoBody'); b.innerHTML = ''; b.append(...nodes); fillIcons(b);
  if (!infoOpen()) {
    $('#infoSheet').classList.add('open'); $('#infoScrim').classList.add('open'); $('#infoSheet').setAttribute('aria-hidden', 'false'); root.classList.add('lock');
    b.scrollTop = 0;
  }
  requestAnimationFrame(fitInfo);
}
function closeInfo(silent) {
  if (silent) infoPushed = false;
  if (!infoOpen()) return;
  $('#infoSheet').classList.remove('open'); $('#infoScrim').classList.remove('open'); $('#infoSheet').setAttribute('aria-hidden', 'true');
  if (!$('#sheet').classList.contains('open') && !kbSheetOpen()) root.classList.remove('lock');
}
function infoClose() {
  if (infoPushed) { infoPushed = false; history.back(); }
  else location.replace(cur.name === 'license' ? '#/license' : '#/komunitas/galeri');
}
$('#infoScrim').addEventListener('click', infoClose);
$('#infoClose').addEventListener('click', infoClose);
['wheel', 'touchmove'].forEach(ev => $('#infoScrim').addEventListener(ev, e => e.preventDefault(), { passive: false }));
function openInfoFromRoute() {
  if (cur.name === 'komunitas' && cur.arg === 'galeri' && cur.arg2) {
    const it = galItems().find(i => i.id === cur.arg2);
    if (!it) { location.replace('#/komunitas/galeri'); return; }
    renderInfoGallery(it);
  } else if (cur.name === 'license' && cur.arg) renderInfoLicense(D.LICENSES.find(l => l.id === cur.arg));
  else closeInfo(true);
}
/* mengecilkan aksara agar muat di kotaknya (mahkota vokal tidak terpotong: tinggi baris 1.6, overflow visible) */
function fitAks(box, maxF) {
  const a = box.querySelector('.aks'); if (!a) return;
  const w = box.clientWidth * .88, f = Math.min(maxF, w / Math.max(1, adv100(box.dataset.t)) * 100);
  a.style.fontSize = f.toFixed(1) + 'px';
}
function fitCards() { $$('.gfit').forEach(b => fitAks(b, 78)); }
function fitInfo() { $$('#infoBody .bigfit').forEach(b => fitAks(b, 150)); }

/* ---------- layar 15: galeri ---------- */
function galItems() {
  const mine = S.create.gallery.map(g => ({ id: g.id, typed: typedOf(g.tokens), lat: g.text, by: 'Kamu', likes: 0, mine: true, tokens: g.tokens })).reverse();
  return [...mine, ...D.GALLERY.map(g => ({ id: g.id, typed: g.w, lat: g.w, by: g.by, likes: g.likes, mine: false }))];
}
const likesOf = it => it.likes + (S.comm.liked[it.id] ? 1 : 0);
function galSorted() {
  const items = galItems();
  if (S.comm.sort !== 'pop') return items;
  return items.map((it, i) => [it, i]).sort((a, b) => likesOf(b[0]) - likesOf(a[0]) || a[1] - b[1]).map(x => x[0]);
}
function heartBtn(it) {
  const on = !!S.comm.liked[it.id];
  return el('button', { class: 'heart', type: 'button', 'data-cm': 'like', 'data-v': it.id, 'aria-pressed': on ? 'true' : 'false', 'aria-label': (on ? 'Batal suka ' : 'Suka ') + it.lat },
    el('span', { class: 'ico', 'data-icon': 'heart' }), el('span', { class: 'n' }, likesOf(it)));
}
function makeCard(it) {
  return el('article', { class: 'gcard', 'data-id': it.id },
    el('button', { class: 'gmain', type: 'button', 'data-cm': 'gopen', 'data-v': it.id },
      el('span', { class: 'gfit', 'data-t': it.typed }, aks(it.typed)),
      el('b', { class: 'glat' }, it.lat), el('small', { class: 'gby' }, 'oleh ' + it.by)),
    heartBtn(it), it.mine ? el('span', { class: 'gbadge' }, 'Karyamu') : null);
}
function renderGallery(flip) {
  const grid = $('#ggrid'), items = galSorted(), nodes = new Map([...grid.children].map(c => [c.dataset.id, c]));
  const first = new Map([...nodes].map(([id, n]) => [id, n.getBoundingClientRect()]));
  nodes.forEach((n, id) => { if (!items.some(i => i.id === id)) { n.remove(); nodes.delete(id); } });
  items.forEach(it => {
    let n = nodes.get(it.id);
    if (!n) { n = makeCard(it); fillIcons(n); } else { const h = $('.heart', n), nh = heartBtn(it); h.replaceWith(nh); fillIcons(nh); }
    grid.append(n);
  });
  fitCards();
  if (flip && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    [...grid.children].forEach(n => {
      const f = first.get(n.dataset.id); if (!f) return;
      const l = n.getBoundingClientRect(), dx = f.left - l.left, dy = f.top - l.top;
      if (!dx && !dy) return;
      n.style.transition = 'none'; n.style.transform = `translate(${dx}px,${dy}px)`;
      void n.offsetWidth;
      n.style.transition = 'transform .38s cubic-bezier(.2,.8,.2,1)'; n.style.transform = '';
      setTimeout(() => { n.style.transition = ''; }, 420);
    });
  }
  $$('[data-cm="sort"]').forEach(b => { const on = b.dataset.v === S.comm.sort; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
}
function renderInfoGallery(it) {
  const on = !!S.comm.liked[it.id];
  showInfo('Karya pengunjung', [el('div', { class: 'idetail' },
    el('div', { class: 'ibig' }, el('span', { class: 'bigfit', 'data-t': it.typed }, aks(it.typed))),
    el('div', { class: 'iright' },
      el('h3', {}, it.lat),
      el('p', { class: 'muted' }, 'oleh ' + it.by + (it.mine ? ' · Karyamu' : ' · contoh rekaan')),
      el('div', { class: 'acts' }, heartBtn(it)),
      el('button', { class: 'btn yellow', type: 'button', 'data-cm': 'try', 'data-v': it.id }, 'Coba tulis kata ini →')))]);
}
function galleryAdd() {
  if (!hasText()) { toast('Tulis dulu, lalu simpan ke galeri.', false); return go('create'); }
  if (!saveToGallery()) return toast('Karyamu sudah ada di galeri', false);
  S.comm.sort = 'baru'; renderGallery(true); toast('Karyamu ditambahkan ke galeri', false);
}
function tryWord(id) {
  const it = galItems().find(i => i.id === id); if (!it) return;
  const had = hasText(), C = S.create;
  C.tokens = it.mine ? it.tokens.map(k => ({ ...k })) : parseLatin(it.typed);
  C.cap = 0; C.num = false;
  if (had) toast(`Tulisan di Create diganti dengan "${it.lat}".`, false);
  go('create');
}

/* ---------- layar 16: gabung komunitas ---------- */
function renderWorkshops() {
  const box = $('#wsList'); box.innerHTML = '';
  D.WORKSHOPS.forEach(w => {
    const on = !!S.comm.reg[w.id];
    box.append(el('div', { class: 'wsc' },
      el('small', {}, w.date), el('b', {}, w.title), el('small', { class: 'mut' }, `${w.place} · contoh rekaan`),
      el('button', { class: 'btn small' + (on ? ' yellow' : ''), type: 'button', 'data-cm': 'reg', 'data-v': w.id, 'aria-pressed': on ? 'true' : 'false' }, on ? 'Terdaftar ✓' : 'Daftar')));
  });
}
const ferr = (j, k) => (j.err[k] ? el('p', { class: 'ferr', role: 'alert' }, j.err[k]) : document.createDocumentFragment());
function renderJoin() {
  const col = $('#joinCol'), j = S.comm.join; col.innerHTML = '';
  if (j.done) {
    col.append(el('h2', {}, 'Saya berminat'),
      el('div', { class: 'thanks' }, el('b', {}, `Terima kasih, ${j.done.name}!`),
        el('p', {}, 'Minatmu tercatat (simulasi, data tidak disimpan atau dikirim).'),
        el('button', { class: 'btn yellow', type: 'button', 'data-go': 'galeri' }, 'Lihat galeri karya')));
    return;
  }
  col.append(el('h2', {}, 'Saya berminat'), el('p', { class: 'fine' }, 'Dapat kabar workshop dan karya baru.'),
    el('label', { class: 'fld', for: 'jName' }, 'Nama panggilan'),
    el('input', { class: 'txt', id: 'jName', type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', 'data-st': 'comm.join.name', value: j.name }),
    ferr(j, 'name'),
    el('label', { class: 'fld', for: 'jMail' }, 'Alamat e-mail (contoh rekaan)'),
    el('input', { class: 'txt', id: 'jMail', type: 'text', inputmode: 'email', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'data-st': 'comm.join.email', value: j.email }),
    ferr(j, 'email'),
    el('p', { class: 'fld' }, 'Minatku'),
    el('div', { class: 'chips' }, D.MINAT.map(m => el('button', { class: 'chip', type: 'button', 'data-cm': 'minat', 'data-v': m.id, 'aria-pressed': j.minat.includes(m.id) ? 'true' : 'false' }, m.label))),
    ferr(j, 'minat'),
    el('button', { class: 'btn yellow big', type: 'button', 'data-cm': 'joinsend' }, 'Kirim minatku'));
  col.querySelectorAll('input').forEach(i => { i.value = stGet(i.dataset.st); });
}
function sendJoin() {
  const j = S.comm.join; j.err = {};
  if (!j.name.trim()) j.err.name = 'Isi nama panggilan dulu.';
  if (!EMAIL_RE.test(j.email.trim())) j.err.email = 'Format e-mail belum benar, contoh: nama@contoh.id';
  if (!j.minat.length) j.err.minat = 'Pilih minimal satu minat.';
  if (Object.keys(j.err).length) { renderJoin(); const f = j.err.name ? $('#jName') : j.err.email ? $('#jMail') : null; if (f) f.focus(); return; }
  j.done = { name: j.name.trim() }; j.email = ''; renderJoin();
  toast('Terkirim (simulasi). Tidak ada data yang disimpan.', false);
}
async function shareLink() {
  const url = location.href.split('#')[0];
  try { if (navigator.share) { await navigator.share({ title: 'Aksara Obinobi', text: 'Tulis namamu dalam aksara Obinobi', url }); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Tautan prototipe disalin', false); }
  catch (_) { toast('Tautan prototipe: ' + url, false); }
}
function renderCommunity() {
  const gab = cur.arg === 'gabung';
  $('#cm-galeri').hidden = gab; $('#cm-gabung').hidden = !gab;
  if (!gab) { renderGallery(false); return; }
  $('#btnIg').href = D.INSTAGRAM;
  renderWorkshops(); renderJoin(); renderQR($('#cmQr'), location.href.split('#')[0]);
}

/* ---------- layar 17: collaborate ---------- */
const NEEDS = [...D.SERVICES.map(s => ({ id: s.id, title: s.title })), D.NEED_LICENSE];
function paintSvc() { $$('#svcList .svc').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.collab.need ? 'true' : 'false')); }
function renderCollab() {
  const C = S.collab, list = $('#svcList'); list.innerHTML = '';
  D.SERVICES.forEach((s, i) => list.append(el('button', { class: 'svc', type: 'button', 'data-cm': 'svc', 'data-v': s.id, 'aria-pressed': C.need === s.id ? 'true' : 'false' },
    el('span', { class: 'num' }, i + 1), el('span', { class: 'sbody' }, el('b', {}, s.title), el('small', {}, s.desc)))));
  const f = $('#cbForm'); f.innerHTML = '';
  if (C.done) {
    f.append(el('h2', {}, 'Kirim inquiry'),
      el('div', { class: 'thanks' }, el('b', {}, 'Inquiry terkirim (simulasi)'),
        el('p', {}, 'Tidak ada data yang disimpan atau dikirim. Alur contoh berikutnya:'),
        el('ol', { class: 'flow' }, D.INQUIRY_FLOW.map(x => el('li', {}, x))),
        el('p', { class: 'fine' }, '(contoh alur)'),
        el('button', { class: 'btn', type: 'button', 'data-cm': 'cbagain' }, 'Isi inquiry baru')));
    return;
  }
  f.append(el('h2', {}, 'Kirim inquiry'),
    el('label', { class: 'fld', for: 'cbBrand' }, 'Nama brand'),
    el('input', { class: 'txt', id: 'cbBrand', type: 'text', maxlength: 40, autocomplete: 'off', 'data-st': 'collab.brand' }), ferr(C, 'brand'),
    el('label', { class: 'fld', for: 'cbContact' }, 'Nama kontak'),
    el('input', { class: 'txt', id: 'cbContact', type: 'text', maxlength: 40, autocomplete: 'off', 'data-st': 'collab.contact' }), ferr(C, 'contact'),
    el('label', { class: 'fld', for: 'cbMail' }, 'Email (contoh rekaan)'),
    el('input', { class: 'txt', id: 'cbMail', type: 'text', inputmode: 'email', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'data-st': 'collab.email' }), ferr(C, 'email'),
    el('label', { class: 'fld', for: 'cbNeed' }, 'Jenis kebutuhan'),
    el('select', { class: 'txt sel', id: 'cbNeed', 'data-st': 'collab.need' }, el('option', { value: '' }, 'Pilih jenis kebutuhan'), NEEDS.map(n => el('option', { value: n.id }, n.title))), ferr(C, 'need'),
    el('label', { class: 'fld', for: 'cbMsg' }, 'Pesan'),
    el('textarea', { class: 'txt area', id: 'cbMsg', rows: 4, maxlength: 400, 'data-st': 'collab.msg' }),
    el('button', { class: 'btn yellow big', type: 'button', 'data-cm': 'cbsend' }, 'Kirim inquiry'));
  f.querySelectorAll('[data-st]').forEach(i => { i.value = stGet(i.dataset.st); });
  $('#cbNeed').addEventListener('change', paintSvc);
}
function sendInquiry() {
  const C = S.collab; C.err = {};
  if (!C.brand.trim()) C.err.brand = 'Isi nama brand.';
  if (!C.contact.trim()) C.err.contact = 'Isi nama kontak.';
  if (!EMAIL_RE.test(C.email.trim())) C.err.email = 'Format e-mail belum benar, contoh: nama@contoh.id';
  if (!C.need) C.err.need = 'Pilih jenis kebutuhan.';
  if (Object.keys(C.err).length) {
    renderCollab(); const k = C.err.brand ? '#cbBrand' : C.err.contact ? '#cbContact' : C.err.email ? '#cbMail' : '#cbNeed'; $(k).focus(); return;
  }
  C.done = true; C.brand = C.contact = C.email = C.msg = ''; renderCollab();
  toast('Inquiry terkirim (simulasi).', false);
}

/* ---------- layar 18: license ---------- */
function renderLicense() {
  const box = $('#lcList'); box.innerHTML = '';
  D.LICENSES.forEach(l => box.append(el('div', { class: 'lc' },
    el('div', { class: 'lch' }, el('h2', {}, l.title), el('span', { class: 'badge' + (l.badgeOn ? ' on' : '') }, l.badge)),
    el('p', {}, l.desc),
    el('div', { class: 'lca' },
      el('button', { class: 'linkbtn', type: 'button', 'data-cm': 'lterms', 'data-v': l.id }, 'Lihat ketentuan →'),
      l.inquiry ? el('button', { class: 'linkbtn', type: 'button', 'data-cm': 'linq' }, 'Kirim Inquiry →') : null))));
  const ul = $('#rulesList'); ul.innerHTML = ''; D.USE_RULES.forEach(r => ul.append(el('li', {}, r)));
  $('#contactMail').textContent = D.CONTACT;
}
function renderInfoLicense(l) {
  showInfo('Ketentuan ' + l.title, [el('div', { class: 'iterms' },
    el('div', { class: 'lch' }, el('h3', {}, l.title), el('span', { class: 'badge' + (l.badgeOn ? ' on' : '') }, l.badge)),
    el('p', { class: 'muted' }, l.desc),
    el('ul', { class: 'urules dark' }, l.terms.map(t => el('li', {}, t))),
    el('p', { class: 'fine note' }, D.LICENSE_NOTE),
    l.inquiry ? el('button', { class: 'btn yellow', type: 'button', 'data-cm': 'linq' }, 'Kirim Inquiry →') : null)]);
}

/* ---------- aksi ---------- */
function cmAct(t) {
  const v = t.dataset.v, C = S.comm;
  switch (t.dataset.cm) {
    case 'sort': C.sort = v; return renderGallery(true);
    case 'gadd': return galleryAdd();
    case 'like': {
      C.liked[v] = !C.liked[v]; renderGallery(C.sort === 'pop');
      const it = galItems().find(i => i.id === v); if (it && infoOpen() && cur.arg2 === v) renderInfoGallery(it);
      return;
    }
    case 'gopen': infoPushed = true; return go('komunitas', 'galeri', v);
    case 'try': return tryWord(v);
    case 'reg': {
      C.reg[v] = !C.reg[v]; renderWorkshops();
      return toast(C.reg[v] ? 'Pendaftaran simulasi, tidak ada data yang disimpan.' : 'Pendaftaran dibatalkan (simulasi).', false);
    }
    case 'tiktok': return toast('Akun TikTok segera hadir', false);
    case 'share': return shareLink();
    case 'minat': {
      const j = C.join, i = j.minat.indexOf(v); if (i < 0) j.minat.push(v); else j.minat.splice(i, 1);
      t.setAttribute('aria-pressed', i < 0 ? 'true' : 'false'); return;
    }
    case 'joinsend': return sendJoin();
    case 'svc': S.collab.need = S.collab.need === v ? '' : v; paintSvc(); { const s = $('#cbNeed'); if (s) s.value = S.collab.need; } return;
    case 'cbsend': return sendInquiry();
    case 'cbagain': S.collab = { need: '', brand: '', contact: '', email: '', msg: '', done: false, err: {} }; return renderCollab();
    case 'lterms': infoPushed = true; return go('license', v);
    case 'linq': S.collab.need = 'identitas'; S.collab.done = false; return go('collaborate');
    case 'ajukan': S.collab.need = 'lisensi'; S.collab.done = false; return go('collaborate');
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
  closeMenu(); closeSheet(); closePng(); closeKbSheet(); closeInfo(true); $('#toast').hidden = true;
  S = fresh(); seqI = 0;
  renderLearn(); setAccordion(false); setAccordion(false, 'komunitas');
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
  if (t.dataset.toggle) return setAccordion(t.getAttribute('aria-expanded') !== 'true', t.dataset.toggle);
  if (t.dataset.tab) return setTab(t.dataset.tab);
  if (t.dataset.case) return setCase(t.dataset.case);
  if (t.classList.contains('key')) {
    if (t.dataset.k === 'del' && t._pd) { t._pd = false; return; }
    return keyAction(t);
  }
  if (t.dataset.pose) return poseTap(+t.dataset.pose);
  if (t.dataset.sh) return shopAct(t);
  if (t.dataset.cm) return cmAct(t);
  if (t.classList.contains('lcard')) return selectLetter(t.dataset.id, true);
  if (t.classList.contains('cell')) return selectCell(t.dataset.c, t.dataset.v, true);
  switch (t.dataset.act) {
    case 'play-letter': return playSound(S.letter.toLowerCase());
    case 'detail': return go('huruf', S.letter);
    case 'write': return go('create');
  }
  if (t.dataset.go) return go(t.dataset.go);
});
$('#menuScrim').addEventListener('click', closeMenu);
addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (infoOpen()) infoClose();
  else if (kbSheetOpen()) closeKbSheet(true);
  else if ($('#pngModal').classList.contains('open')) closePng();
  else if ($('#sheet').classList.contains('open')) sheetUIClose(); else closeMenu();
});
addEventListener('hashchange', route);
addEventListener('scroll', onScroll, { passive: true });
let rzT = 0;
const onResize = () => { clearTimeout(rzT); rzT = setTimeout(() => { measure(false); if (screen === 'create' || kbSheetOpen()) fitMonitor(); if (screen === 'komunitas') fitCards(); fitInfo(); aksenAll(); }, 120); };
addEventListener('resize', onResize);
addEventListener('orientationchange', () => setTimeout(() => measure(false), 250));

/* ==========================================================================
   INIT
   ========================================================================== */
async function init() {
  fillIcons();
  document.body.append(el('span', { class: 'aks measure', id: 'mz', 'aria-hidden': 'true' }));
  buildMenu(); paintMute();
  $('#cta3grid').append(...D.DISCOVER.cta.map(c => el('button', { class: 'cta', type: 'button', 'data-go': c.go }, el('b', {}, c.title), el('span', {}, c.desc))));
  $('#ctaMain').textContent = D.DISCOVER.main.title; $('#ctaMain').dataset.go = D.DISCOVER.main.go;
  $('#dEyebrow').textContent = D.DISCOVER.eyebrow;
  $('#dTitle').append(D.DISCOVER.lines[0], el('br'), D.DISCOVER.lines[1]);
  ['#instrW4', '#instrW7', '#instrM4', '#instrM7'].forEach(q => [...$(q).children].forEach((n, i) => { n.textContent = D.DISCOVER.lines[i]; }));
  $('#instrA').setAttribute('aria-label', D.DISCOVER.lines.join(' '));
  setTyped(0);
  buildCerita();
  renderLearn();
  // Aksen hias per halaman (seed berbeda). Tidak dipasang di Kreasikan, Standby, maupun Beranda.
  aksenSudut($('#cp1'), 'cerita', { seed: 'cerita-1', n: 5 });
  aksenSudut($('#cp2'), 'cerita', { seed: 'cerita-2', n: 5 });
  aksenSudut($('#l-sistem'), 'sistem', { seed: 'sistem-tulis', n: 7 });
  aksenSudut($('#l-huruf'), 'huruf', { seed: 'huruf', n: 7 });
  aksenSudut($('#l-suku'), 'suku', { seed: 'suku-kata', n: 6 });
  aksenSudut($('#s-komunitas'), 'komunitas', { seed: 'komunitas', n: 7 });
  aksenSudut($('#s-license'), 'lisensi', { seed: 'lisensi', n: 7 });
  aksenSudut($('#s-collab'), 'kolaborasi', { seed: 'kolaborasi', n: 7 });
  aksenSudut($('#s-shop'), 'toko', { seed: 'toko', n: 6, zona: 'judul' });
  const probe = el('div', { class: 'probe', id: 'probe', 'aria-hidden': 'true' });
  document.body.append(probe);
  try { await Promise.race([document.fonts.load('48px Obinobi', 'ooobi'), sleep(2500)]); } catch (_) {}
  measureHero(); heroReady = true;
  G.key = ''; measure(true);
  route();
  aksenAll(true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => aksenAll(true));
  heroLoop();
  bumpIdle();
}
window.__obi = { get S() { return S; }, go, parseLatin };   // hanya untuk pengujian otomatis
init();

/* Uji pengembang: tambahkan ?uji=1 pada URL. Membandingkan ejaan hasil Latin kata contoh dengan ejaan biasa (larik eja). */
if (/[?&]uji=1/.test(location.search)) {
  const norm = t => latin(t).toLowerCase().replace(/ô/g, 'o').replace(/è/g, 'e').replace(/ê/g, 'e').replace(/ʔ/g, 'k');
  const salah = [];
  [...D.VOWELS, ...D.CONSONANTS].forEach(L => (L.words || []).forEach((w, i) => {
    const e = (L.eja || [])[i];
    if (e === undefined) salah.push(`${L.typed}: "${w}" tidak punya ejaan pembanding (eja)`);
    else if (norm(w) !== e) salah.push(`${L.typed}: "${w}" → "${latin(w)}" (setelah normalisasi "${norm(w)}") ≠ "${e}"`);
  }));
  (D.WORDS || []).forEach((w, i) => {                              // daftar saran kata: Latin Obinobi → token → ketikan → Latin → normalisasi = ejaan biasa (WORDS_EJA)
    const e = (D.WORDS_EJA || [])[i], tok = parseLatin(w), back = norm(latinOf(tok.map(k => ({ t: k.t, c: false }))));
    if (e === undefined) salah.push(`WORDS: "${w}" tanpa ejaan pembanding`);
    else if (back !== e.toLowerCase()) salah.push(`WORDS: "${w}" → "${back}" ≠ "${e}"`);
  });
  console.info('[uji=1] kata contoh dan saran kata diperiksa; ketidakcocokan: ' + salah.length);
  salah.forEach(x => console.warn('[uji=1] ' + x));
}
})();

