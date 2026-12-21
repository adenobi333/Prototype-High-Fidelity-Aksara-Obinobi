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
  create: { tokens: [], caret: null, cap: 0, num: false, practice: false, tool: 'ketik', ucapLast: null, style: JSON.parse(JSON.stringify(D.STYLE_DEFAULT)), gallery: [], savedKey: '' },
  flow: '',
  shop: { product: 'kaos', size: 'M', color: 'putih', qty: 1, cart: [], seq: 0, pay: 'kasir', name: '', nameEdited: false, order: null },
  comm: { sort: 'baru', liked: {}, reg: {}, wsName: '', wsErr: '', join: { name: '', email: '', minat: ['belajar'], done: null, err: {} } },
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
const snapWanted = sc => sc === 'awal' || sc === 'learn' || (sc === 'komunitas' && cur.arg === 'gabung');
function snapSet(on) { root.dataset.snap = on ? 'on' : 'off'; }
function cancelTween() { if (tween) { cancelAnimationFrame(tween.raf); tween = null; snapSet(snapWanted(screen)); } }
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
const AKSEN_KERAS_KOTAK = '.bersama,.pfgrid,.flowrow,.lcdiff,.ycard,.foto,.wsc,.gtogal,.fotohost,button,.btn,.pill,.seg,.chip,input,textarea,select,.twrap,.lgrid,.info,.kbd,.keyboard,.pcard,.st,.tagflat,.linkbtn';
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
  if (name === 'komunitas' && !['galeri', 'gabung'].includes(arg || '')) { arg = 'galeri'; arg2 = ''; }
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
  snapSet(snapWanted(sc));
  const top = $('#top');
  if (sc !== 'awal') { top.style.opacity = ''; top.classList.remove('show'); }
  if (changed) { G.key = ''; measure(true); }
  return changed;
}
function route() {
  const r = parse(), prev = cur; cur = r;
  paintMenu(r);
  closeMenu();
  if (!(r.name === 'komunitas' && r.arg2) && !(r.name === 'license' && r.arg)) closeInfo(true);
  const sc = AWAL[r.name] ? 'awal' : LEARN[r.name] ? 'learn' : SCREENS[r.name] || 'awal';
  if (sc !== 'create' && sc !== 'shop') S.flow = '';
  const changed = showScreen(sc);
  if (sc !== 'create') stopUcap(true);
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
    if (SCREENS[prev.name] !== 'create') { S.create.tool = 'ketik'; S.create.ucapLast = null; stopUcap(true); clearGores(); }   // masuk baru: selalu mulai di Ketik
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
let otFont = null, fontP = null;
function crownSVG(t, ch) {
  const ids = shapeOT(otFont, t), P = otFont.glyphs.get(ids[0]).getPath(0, 0, 1000), bb = P.getBoundingBox();
  const x0 = bb.x1 - 20, w = bb.x2 - bb.x1 + 40, y0 = bb.y1 - 25, h = ch * 1000 + 50;
  return `<svg viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}" style="width:${(w / 1000).toFixed(4)}em;height:${(h / 1000).toFixed(4)}em" aria-hidden="true" focusable="false"><path fill="currentColor" d="${P.toPathData(2)}"/></svg>`;
}
function fillCrowns() {
  if (!otFont) return;
  $$('.cb[data-t]').forEach(n => { if (!n.firstChild) n.innerHTML = crownSVG(n.dataset.t, +n.dataset.ch); });
}
ensureFont().catch(() => {});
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
/* kursor: C.caret = null (ikut ujung tulisan) atau bilangan bulat = posisi di antara token */
const curPos = C => { const n = C.tokens.length; return C.caret == null ? n : clamp(C.caret, 0, n); };
const setCaret = (C, p) => { C.caret = p >= C.tokens.length ? null : Math.max(0, p); };
function addToken(t, up) {
  const C = S.create;
  if (lenOf(C.tokens) >= D.MAXLEN) return false;
  const isLetter = /^[a-z]+$/.test(t), pos = curPos(C);
  const tok = { t, c: isLetter && (C.cap > 0 || !!up) };
  C.tokens.splice(pos, 0, tok);
  if (lenOf(C.tokens) > D.MAXLEN) { C.tokens.splice(pos, 1); return false; }
  setCaret(C, pos + 1);
  if (isLetter && C.cap === 1) C.cap = 0;                                   // kapital sekali: hanya huruf berikutnya
  const prev = C.tokens[pos - 1];
  if (VOWS.has(t) && prev && CONS.has(prev.t)) playSound(soundKey((prev.t + t).toLowerCase()));      // suku kata selesai
  refreshKb(true);
  return true;
}
function delToken() { const C = S.create, pos = curPos(C); if (pos > 0) { C.tokens.splice(pos - 1, 1); setCaret(C, pos - 1); refreshKb(false); } }
function moveCaret(d, to) {
  const C = S.create, pos = curPos(C), p = to != null ? to : clamp(pos + d, 0, C.tokens.length);
  setCaret(C, p); refreshKb(false);
}
function clearAll() { const C = S.create; C.tokens = []; C.caret = null; C.cap = 0; C.ucapLast = null; clearGores(); refreshKb(false); }
function keyAction(k) {
  const C = S.create;
  switch (k.dataset.k) {
    case 'tok': return addToken(k.dataset.t);
    case 'space': { const pos = curPos(C), pv = C.tokens[pos - 1], nx = C.tokens[pos]; if (pv && pv.t !== ' ' && !(nx && nx.t === ' ')) addToken(' '); return; }
    case 'cap': C.cap = (C.cap + 1) % 3; return paintKeys();                // 0 mati → 1 sekali → 2 terkunci → 0
    case 'num': C.num = true; return paintKeys();
    case 'abc': C.num = false; return paintKeys();
    case 'del': return delToken();
  }
}

/* ---------- monitor ---------- */
/* kelompok suku kata beserta rentang token (sel yang sama dengan mesin komposisi tanpa pemisahan konsonan mati) */
function groupTokens(tokens) {
  const out = []; let pend = null;
  const flush = () => { if (pend != null) { if (out.length) { out[out.length - 1].s += pend.s; out[out.length - 1].to = pend.to; } else out.push({ s: pend.s, from: pend.from, to: pend.to }); pend = null; } };
  tokens.forEach((k, i) => {
    const s = tokStr(k);
    if (VOWS.has(k.t)) { out.push({ s: (pend ? pend.s : '') + s, from: pend ? pend.from : i, to: i + 1 }); pend = null; }
    else if (CONS.has(k.t)) { flush(); pend = { s, from: i, to: i + 1 }; }
    else { flush(); out.push({ s, from: i, to: i + 1 }); }
  });
  flush();
  return out;
}
const MON_MINF = 26;
function fitMonitor() {
  const box = $('#monAks'), a = box.firstChild;
  box.classList.remove('long');
  if (!a || !box.clientWidth) return;
  const W = box.clientWidth, H = box.clientHeight;
  let lo = MON_MINF, hi = Math.max(MON_MINF + 1, Math.min(190, H / 1.25));
  for (let i = 0; i < 11; i++) {
    const mid = (lo + hi) / 2; a.style.fontSize = mid + 'px';
    if (a.scrollWidth <= W + 1 && a.offsetHeight <= H + 2) lo = mid; else hi = mid;
  }
  a.style.fontSize = lo + 'px';
  if (a.offsetHeight > H + 2) box.classList.add('long');                  // teks sangat panjang: kotak aksara bisa digulir
}
function keepVisible(box, node) {
  if (!box || !node || box.scrollHeight <= box.clientHeight + 1) return;
  const b = box.getBoundingClientRect(), n = node.getBoundingClientRect(), pad = 6;
  if (n.top < b.top + pad) box.scrollTop += n.top - b.top - pad;
  else if (n.bottom > b.bottom - pad) box.scrollTop += n.bottom - b.bottom + pad;
}
function renderMonitor(pulse) {
  const C = S.create, ak = $('#monAks'), la = $('#monLatin'), pos = curPos(C), mid = C.caret != null && pos < C.tokens.length;
  ak.innerHTML = '';
  if (C.tokens.length) {
    const wrap = aks('');
    groupTokens(C.tokens).forEach(g => wrap.append(el('span', { class: 'sy' + (mid && g.from < pos && pos <= g.to ? ' at' : ''), 'data-f': g.from, 'data-t': g.to }, g.s)));
    ak.append(wrap);
  }
  la.innerHTML = '';
  const cur = el('span', { class: 'cur', 'aria-hidden': 'true' });
  if (!C.tokens.length) la.append(el('span', { class: 'phold' }, 'Ketik di sini…'), cur);
  else {
    const n = C.tokens.length, L = [''];
    for (let i = 1; i <= n; i++) L.push(latinOf(C.tokens.slice(0, i)));
    const mono = L.every((x, i) => !i || x.startsWith(L[i - 1]));
    if (!mono) { la.append(L[n]); la.append(cur); }
    else {
      for (let i = 0; i < n; i++) {
        if (i === pos) la.append(cur);
        const piece = L[i + 1].slice(L[i].length);
        if (piece) la.append(el('span', { class: 't' + (i === pos - 1 ? ' nw' : ''), 'data-i': i }, piece));
      }
      if (pos >= n) la.append(cur);
    }
  }
  const nL = lenOf(C.tokens), note = $('#monNote');
  note.hidden = nL < D.MAXLEN * .75;                                       // penghitung muncul mendekati batas
  note.textContent = nL >= D.MAXLEN ? `Batas ${D.MAXLEN} karakter tercapai. Hapus untuk menambah.` : `${nL} / ${D.MAXLEN} karakter`;
  $('#monL').disabled = pos <= 0; $('#monR').disabled = pos >= C.tokens.length;
  fitMonitor();
  keepVisible(la, cur);
  keepVisible(ak, ak.querySelector('.at') || (ak.firstChild && ak.firstChild.lastElementChild));
  if (pulse) { ak.classList.remove('pulse'); void ak.offsetWidth; ak.classList.add('pulse'); }
}

/* ---------- saran kata (kata di sekitar kursor) ---------- */
function currentWord() {
  const ts = S.create.tokens, pos = curPos(S.create); let start = pos, end = pos;
  while (start > 0 && ts[start - 1].t !== ' ') start--;
  if (pos > start) while (end < ts.length && ts[end].t !== ' ') end++;       // kursor di dalam/ujung kata: seluruh kata; di awal kata: menyisip
  return { start, end, toks: ts.slice(start, end) };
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
  const sp = C.tokens[cw.end] && C.tokens[cw.end].t === ' ' ? [] : [{ t: ' ', c: false }];
  list.slice(0, 4).forEach(x => {
    const toks = x.toks.map((k, i) => ({ t: k.t, c: i === 0 && cw.toks.length ? cw.toks[0].c : k.c }));
    const typed = typedOf(toks), after = [...C.tokens.slice(0, cw.start), ...toks, ...sp, ...C.tokens.slice(cw.end)];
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
  const sp = C.tokens[cw.end] && C.tokens[cw.end].t === ' ' ? [] : [{ t: ' ', c: false }];
  const next = [...C.tokens.slice(0, cw.start), ...toks, ...sp, ...C.tokens.slice(cw.end)];
  if (lenOf(next) > D.MAXLEN) return;
  C.tokens = next; setCaret(C, cw.start + toks.length + 1);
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
  paintKeys(); renderMonitor(pulse); renderSugs(); renderPractice(); renderToolState();
  $('#toStyle').disabled = !hasText();
}
function renderKbView() { if (!kbBuilt) buildKb(); refreshKb(false); applyTool(); }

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
  $('#monL').addEventListener('click', () => moveCaret(-1));
  $('#monR').addEventListener('click', () => moveCaret(1));
  const tapCaret = (e, sel, fromKey, toKey) => {                      // ketuk teks: kursor di sisi kiri/kanan suku kata atau huruf yang diketuk
    const n = e.target.closest(sel);
    if (!n) return moveCaret(0, S.create.tokens.length);
    const r = n.getBoundingClientRect(), left = e.clientX < r.left + r.width / 2;
    moveCaret(0, +(left ? n.dataset[fromKey] : n.dataset[toKey]));
  };
  $('#monAks').addEventListener('click', e => tapCaret(e, '.sy', 'f', 't'));
  $('#monLatin').addEventListener('click', e => { const n = e.target.closest('.t'); if (!n) return moveCaret(0, S.create.tokens.length); const r = n.getBoundingClientRect(); moveCaret(0, +n.dataset.i + (e.clientX < r.left + r.width / 2 ? 0 : 1)); });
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
    else if (e.key === 'ArrowLeft') moveCaret(-1);
    else if (e.key === 'ArrowRight') moveCaret(1);
    else if (e.key === 'Home') moveCaret(0, 0);
    else if (e.key === 'End') moveCaret(0, S.create.tokens.length);
    else if (e.key === ' ') { keyAction($('.key[data-k="space"]')); flash('.key[data-k="space"]'); }
    else if (/^[a-zA-Z]$/.test(e.key)) { const t = e.key.toLowerCase(); addToken(t, e.key !== t); flash(`.key[data-t="${t}"]`); }
    else if (PUNCT.has(e.key)) { addToken(e.key); }
    else handled = false;
    if (handled) { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }
  });
})();
/* ==========================================================================
   REVISI 10 — Alat Gores dan Ucap. Mengisi S.create.tokens yang sama dengan papan ketik.
   Tidak ada goresan atau rekaman suara yang disimpan; semuanya hilang saat reset.
   ========================================================================== */
function applyTool() {
  const C = S.create, sheet = kbSheetOpen(), t = sheet ? 'ketik' : (C.tool || 'ketik');
  $('#kbtool').dataset.tool = t; $('.kbmain').dataset.tool = t;
  $('#goresPad').hidden = t !== 'gores'; $('#ucapPad').hidden = t !== 'ucap';
  $$('#toolTabs .tool').forEach(b => { const on = b.dataset.tool === C.tool; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
  $$('.gblock').forEach(g => { g.hidden = g.dataset.guide !== C.tool; });
  if (t !== 'ucap') stopUcap(true);
  if (t !== 'gores') clearGores();
  else requestAnimationFrame(sizeGores);
  renderToolState();
}
function setTool(t) {
  const C = S.create; if (C.tool === t) return;
  C.tool = t; C.ucapLast = null; applyTool();
}
$('#toolTabs').addEventListener('click', e => { const b = e.target.closest('[data-tool]'); if (b) setTool(b.dataset.tool); });
function renderToolState() { renderCands(); renderFix(); }

/* ---------- GORES ---------- */
const GS = { strokes: [], cur: null, W: 0, H: 0, dpr: 1, ctx: null, timer: 0, list: [], off: 0 };
const inkCol = () => getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#c4295d';
function sizeGores() {
  const wrap = $('#goresWrap'), cv = $('#goresCv'); if (!wrap.clientWidth || !wrap.clientHeight) return;
  const dpr = Math.min(3, window.devicePixelRatio || 1), w = wrap.clientWidth, h = wrap.clientHeight;
  if (cv.width && GS.W === w && GS.H === h && GS.dpr === dpr) return;
  GS.W = w; GS.H = h; GS.dpr = dpr; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  GS.ctx = cv.getContext('2d'); redrawGores();
}
const strokeW = p => GS.W * .016 * (p > 0 ? .75 + .5 * p : 1);             // ±: tebal mengikuti tekanan Apple Pencil bila ada
function drawSeg(a, b) {
  const c = GS.ctx; c.lineWidth = strokeW(b.p);
  c.beginPath(); c.moveTo(a.x * GS.W, a.y * GS.H); c.lineTo(b.x * GS.W, b.y * GS.H); c.stroke();
}
function drawDot(a) { const c = GS.ctx; c.beginPath(); c.arc(a.x * GS.W, a.y * GS.H, strokeW(a.p) / 2, 0, Math.PI * 2); c.fill(); }
function redrawGores() {
  const c = GS.ctx; if (!c) return;
  c.setTransform(GS.dpr, 0, 0, GS.dpr, 0, 0); c.clearRect(0, 0, GS.W, GS.H);
  c.strokeStyle = c.fillStyle = inkCol(); c.lineCap = c.lineJoin = 'round';
  GS.strokes.forEach(s => { if (s.pts.length === 1) drawDot(s.pts[0]); else for (let i = 1; i < s.pts.length; i++) drawSeg(s.pts[i - 1], s.pts[i]); });
}
function clearGores() {
  clearTimeout(GS.timer); GS.strokes = []; GS.cur = null; GS.list = []; GS.off = 0;
  redrawGores(); $('#goresHint').hidden = false; renderCands();
}
(function goresEvents() {
  const cv = $('#goresCv');
  const pt = (e, r) => ({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, p: e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0 });
  cv.addEventListener('pointerdown', e => {
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); sizeGores();
    try { cv.setPointerCapture(e.pointerId); } catch (x) { /* abaikan */ }
    clearTimeout(GS.timer); GS.list = []; renderCands();                      // goresan baru: kandidat menunggu goresan selesai
    const c = GS.ctx; c.strokeStyle = c.fillStyle = inkCol(); c.lineCap = c.lineJoin = 'round';
    const a = pt(e, cv.getBoundingClientRect());
    GS.cur = { id: e.pointerId, pts: [a] }; GS.strokes.push(GS.cur); $('#goresHint').hidden = true; drawDot(a);
  });
  cv.addEventListener('pointermove', e => {
    if (!GS.cur || e.pointerId !== GS.cur.id) return;
    e.preventDefault();
    const r = cv.getBoundingClientRect(), evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    (evs.length ? evs : [e]).forEach(ev => { const a = GS.cur.pts[GS.cur.pts.length - 1], b = pt(ev, r); if (Math.hypot((b.x - a.x) * r.width, (b.y - a.y) * r.height) < .8) return; GS.cur.pts.push(b); drawSeg(a, b); });
  });
  const end = e => {
    if (!GS.cur || (e.pointerId !== undefined && e.pointerId !== GS.cur.id)) return;
    GS.cur = null; clearTimeout(GS.timer); GS.timer = setTimeout(showCands, 800);   // 0,8 dtk setelah jari diangkat
  };
  ['pointerup', 'pointercancel'].forEach(ev => cv.addEventListener(ev, end));
  cv.addEventListener('contextmenu', e => e.preventDefault());
  if (window.ResizeObserver) new ResizeObserver(sizeGores).observe($('#goresWrap')); else addEventListener('resize', sizeGores);

  const stopRep = () => { clearTimeout(GS.rt); clearInterval(GS.ri); };
  const del = $('#gDel');
  del.addEventListener('pointerdown', e => { if (!e.isPrimary) return; del._pd = true; delToken(); stopRep(); GS.rt = setTimeout(() => { GS.ri = setInterval(delToken, 85); }, 430); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => del.addEventListener(ev, stopRep));
  del.addEventListener('click', () => { if (del._pd) { del._pd = false; return; } delToken(); });      // klik dari keyboard
  addEventListener('blur', stopRep);
  $('#gClear').addEventListener('click', clearGores);
  $('#gSpace').addEventListener('click', () => keyAction({ dataset: { k: 'space' } }));
  $('#gChips').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.gmore !== undefined) { GS.off = (GS.off + 3) % GS.list.length; renderCands(); }
    else pickCand(+b.dataset.gi);
  });
})();

/* CONTOH REKAAN: belum mengenali bentuk aksara sungguhan.
   Ciri goresan → kunci → benih acak → urutan kandidat. Goresan yang mirip memberi kandidat yang sama. */
function hash32(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function gorFeatures() {
  const W = GS.W, H = GS.H, ss = GS.strokes.filter(s => s.pts.length), P = ss.flatMap(s => s.pts.map(p => ({ x: p.x * W, y: p.y * H })));
  const box = pts => { const xs = pts.map(p => p.x), ys = pts.map(p => p.y); return { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) }; };
  const bb = box(P), bw = Math.max(1, bb.x2 - bb.x1), bh = Math.max(1, bb.y2 - bb.y1), diag = Math.hypot(bw, bh);
  let len = 0; ss.forEach(s => { for (let i = 1; i < s.pts.length; i++) len += Math.hypot((s.pts[i].x - s.pts[i - 1].x) * W, (s.pts[i].y - s.pts[i - 1].y) * H); });
  const ratio = bw / bh, rC = ratio < .6 ? 0 : ratio < 1 ? 1 : ratio < 1.6 ? 2 : 3;
  const lr = len / diag, lC = lr < 1.5 ? 0 : lr < 2.5 ? 1 : lr < 4 ? 2 : 3;
  const f0 = ss[0].pts[0], cx = (bb.x1 + bb.x2) / 2, cy = (bb.y1 + bb.y2) / 2;
  const quad = (f0.x * W < cx ? 0 : 1) + (f0.y * H < cy ? 0 : 2);
  const crown = ss.length > 1 && ss.some(s => { const b = box(s.pts.map(p => ({ x: p.x * W, y: p.y * H }))); return b.y2 < bb.y1 + bh / 3 && (b.x2 - b.x1) < bw * .6 && (b.y2 - b.y1) < bh / 3; });
  return { key: [Math.min(ss.length, 4), rC, lC, quad, crown ? 1 : 0].join('|'), crown };
}
let GB = null;
function gorBase() {
  if (GB) return GB;
  const vw = ['a', 'i', 'u', 'o', 'e', 'euu', 'eee', 'ooo'], cs = D.CONSONANTS.map(c => c.typed);
  const mk = ts => ({ toks: ts.map(t => ({ t, c: false })), typed: ts.join(''), lat: latin(ts.join('')) });
  GB = { cv: cs.flatMap(c => vw.map(v => mk([c, v]))), v: vw.map(v => mk([v])), km: cs.map(c => mk([c])) };
  return GB;
}
function gorList(f) {
  const B = gorBase(), rnd = mulberry32(hash32(f.key));
  const sh = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cv = sh(B.cv), other = sh([...B.v, ...B.km]);
  return f.crown ? [...cv, ...other] : [...other, ...cv];               // mahkota → konsonan+vokal dulu; tanpa mahkota → vokal tunggal dan konsonan mati dulu
}
function showCands() { if (!GS.strokes.length || GS.cur) return; GS.list = gorList(gorFeatures()); GS.off = 0; renderCands(); }
const candFits = c => { const C = S.create, pos = curPos(C); return lenOf([...C.tokens.slice(0, pos), ...c.toks, ...C.tokens.slice(pos)]) <= D.MAXLEN; };
function renderCands() {
  const box = $('#gChips'), wrap = $('#gCands'), n = GS.list.length; box.innerHTML = '';
  wrap.classList.toggle('on', n > 0); if (!n) return;
  for (let i = 0; i < 3; i++) {
    const gi = (GS.off + i) % n, c = GS.list[gi];
    box.append(el('button', { class: 'cand', type: 'button', 'data-gi': gi, disabled: !candFits(c), 'aria-label': 'Kandidat ' + c.lat }, aks(c.typed), el('b', {}, c.lat)));
  }
  box.append(el('button', { class: 'cand more', type: 'button', 'data-gmore': '', disabled: lenOf(S.create.tokens) >= D.MAXLEN }, 'Lainnya'));
}
function pickCand(gi) {
  const c = GS.list[gi]; if (!c || !candFits(c)) return;
  c.toks.forEach(k => addToken(k.t));                                   // jalur yang sama dengan mengetik: kapital, batas karakter, denyut
  clearGores();
}

/* ---------- UCAP ---------- */
const U = { rec: null, state: 'siap', got: false, err: false, aborted: false, interim: '', samples: false };
const SRC = () => window.SpeechRecognition || window.webkitSpeechRecognition;
const UMSG = {
  'not-allowed': 'Mikrofon belum diizinkan. Izinkan di pengaturan Safari, lalu coba lagi.',
  'service-not-allowed': 'Mikrofon belum diizinkan. Izinkan di pengaturan Safari, lalu coba lagi.',
  'network': 'Pengenalan suara butuh internet.',
  'no-speech': 'Suaramu belum terdengar. Coba lagi lebih dekat.',
  'audio-capture': 'Mikrofon tidak ditemukan. Periksa mikrofon perangkatmu.',
  'api': 'Pengenalan suara belum tersedia di peramban ini.',
  'default': 'Suaramu belum bisa diproses. Coba lagi.'
};
const USAMPLES = ['kopi', 'bebek', 'nama', 'obinobi'];
function setUcap(state, msg, isErr) {
  U.state = state;
  const mic = $('#micBtn'), on = state === 'dengar';
  mic.classList.toggle('on', on); mic.setAttribute('aria-pressed', on ? 'true' : 'false');
  mic.setAttribute('aria-label', on || state === 'proses' ? 'Berhenti mendengarkan' : 'Mulai mendengarkan');
  const st = $('#ucapStatus');
  st.textContent = msg || ({ siap: 'Ketuk lalu ucapkan satu kata', dengar: 'Mendengarkan…', proses: 'Sebentar…' })[state];
  st.classList.toggle('err', !!isErr);
  if (state !== 'dengar' && state !== 'proses') $('#ucapInterim').textContent = '';
}
function stopUcap(full) {
  if (U.rec) { U.aborted = true; const r = U.rec; U.rec = null; try { r.abort(); } catch (e) { /* abaikan */ } }
  setUcap('siap');
  if (full) {
    U.samples = false; U.interim = ''; $('#ucapSamp').hidden = true; $('#uSampBtn').setAttribute('aria-expanded', 'false');
    $('#ucapFix').innerHTML = ''; if (S && S.create) S.create.ucapLast = null;
  }
}
function showSamples(on) {
  U.samples = on; $('#ucapSamp').hidden = !on; $('#uSampBtn').setAttribute('aria-expanded', on ? 'true' : 'false');
  if (on && !$('#ucapSampChips').children.length) USAMPLES.forEach(w => $('#ucapSampChips').append(el('button', { class: 'samp', type: 'button', 'data-sw': w }, aks(w), w)));
}
function ucapFail(code) {
  if (code === 'aborted') return setUcap('siap');
  U.rec = null; setUcap('siap', UMSG[code] || UMSG.default, true); showSamples(true);
}
function toggleUcap() {
  if (U.rec) { stopUcap(false); return; }                                   // ketuk lagi saat mendengar: berhenti
  const Ctor = SRC(); if (!Ctor) return ucapFail('api');
  let rec; try { rec = new Ctor(); } catch (e) { return ucapFail('api'); }
  rec.lang = 'id-ID'; rec.interimResults = true; rec.continuous = false; rec.maxAlternatives = 1;
  Object.assign(U, { rec, got: false, err: false, aborted: false, interim: '' });
  rec.onspeechend = () => { if (U.rec === rec && !U.got) setUcap('proses'); };
  rec.onresult = e => {
    if (U.rec !== rec || U.got) return;
    const r = e.results[e.results.length - 1], tr = r[0].transcript;
    U.interim = tr; $('#ucapInterim').textContent = tr;
    if (r.isFinal) { U.got = true; setUcap('proses'); const w = tr; U.rec = null; ucapWord(w); }
  };
  rec.onerror = e => { if (U.rec !== rec) return; U.err = true; ucapFail(e.error); };
  rec.onend = () => {
    if (U.rec !== rec) return;
    U.rec = null;
    if (!U.got && !U.err && !U.aborted) { if (U.interim) { U.got = true; ucapWord(U.interim); } else ucapFail('no-speech'); }
  };
  try { rec.start(); setUcap('dengar'); } catch (e) { U.rec = null; ucapFail('start'); }
}
/* transkrip → satu kata → token → monitor */
function ucapWord(raw) {
  const C = S.create;
  const t = (raw || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ');
  const words = t.split(/\s+/).filter(Boolean);
  if (!words.length) return ucapFail('no-speech');
  const w = words[0].replace(/x/g, 'ks').replace(/q/g, 'k');               // x → ks, q → k (q = glotal di Obinobi)
  const toks = parseLatin(w).map(k => ({ t: k.t, c: false }));            // e tetap e (bukan ê/è), k akhir tetap k: dikoreksi lewat chip
  const last = C.tokens[C.tokens.length - 1], pre = last && last.t !== ' ' ? [{ t: ' ', c: false }] : [];
  const next = [...C.tokens, ...pre, ...toks];
  if (lenOf(next) > D.MAXLEN) { setUcap('siap', `Kata terlalu panjang untuk batas ${D.MAXLEN} karakter.`, true); return; }
  const start = C.tokens.length + pre.length;
  C.tokens = next; C.caret = null;
  C.ucapLast = { start, end: next.length, sig: tokSig(toks), kEnd: toks.length > 0 && toks[toks.length - 1].t === 'k' };
  refreshKb(true);
  setUcap('siap', words.length > 1 ? 'Hanya kata pertama yang dipakai. Ucapkan satu kata saja.' : '');
}
const tokSig = ts => ts.map(k => k.t).join('|');
function ucapValid() { const C = S.create, u = C.ucapLast; return !!u && u.end === C.tokens.length && u.start < u.end && tokSig(C.tokens.slice(u.start, u.end)) === u.sig; }
const EV = [['e', 'e'], ['euu', 'ê'], ['eee', 'è']];
function renderFix() {
  const box = $('#ucapFix'); box.innerHTML = '';
  const C = S.create, u = C.ucapLast; if (!u) return;
  if (!ucapValid()) { C.ucapLast = null; return; }
  const word = C.tokens.slice(u.start, u.end), grp = groupTokens(word);
  word.forEach((k, i) => {
    if (!['e', 'euu', 'eee'].includes(k.t)) return;
    const ctx = el('span', { class: 'ctx' });
    grp.forEach((g, gi) => { if (gi) ctx.append('·'); const s = latin(g.s); ctx.append(i >= g.from && i < g.to ? el('b', {}, s) : s); });
    box.append(el('div', { class: 'fixg', role: 'group', 'aria-label': 'Koreksi huruf e' }, ctx,
      EV.map(([t, lab]) => el('button', { type: 'button', class: k.t === t ? 'on' : '', 'data-fe': u.start + i, 'data-v': t, 'aria-pressed': k.t === t ? 'true' : 'false', 'aria-label': 'Ganti ke ' + lab }, lab))));
  });
  if (u.kEnd) { const on = word[word.length - 1].t === 'q'; box.append(el('button', { class: 'fixk' + (on ? ' on' : ''), type: 'button', 'data-fk': '', 'aria-pressed': on ? 'true' : 'false' }, 'k → glotal')); }
}
function ucapFix(e) {
  const b = e.target.closest('button'); if (!b || !ucapValid()) return;
  const C = S.create, u = C.ucapLast;
  if (b.dataset.fe !== undefined) { const i = +b.dataset.fe; C.tokens[i] = { ...C.tokens[i], t: b.dataset.v }; }
  else if (b.dataset.fk !== undefined) { const i = u.end - 1; C.tokens[i] = { ...C.tokens[i], t: C.tokens[i].t === 'q' ? 'k' : 'q' }; }
  else return;
  u.sig = tokSig(C.tokens.slice(u.start, u.end)); refreshKb(false);
}
function delLastWord() {
  const C = S.create, ts = C.tokens; let i = ts.length; while (i > 0 && ts[i - 1].t === ' ') i--;
  if (!ts.length) return;
  let j = i; while (j > 0 && ts[j - 1].t !== ' ') j--;
  ts.splice(i === 0 ? 0 : (j > 0 ? j - 1 : 0));                           // kata terakhir beserta spasi sebelumnya
  C.caret = null; C.ucapLast = null; refreshKb(false);
}
(function ucapEvents() {
  $('#micBtn').addEventListener('click', toggleUcap);
  $('#ucapFix').addEventListener('click', ucapFix);
  $('#uDelWord').addEventListener('click', delLastWord);
  $('#uSpace').addEventListener('click', () => { const C = S.create; setCaret(C, C.tokens.length); keyAction({ dataset: { k: 'space' } }); });
  $('#uSampBtn').addEventListener('click', () => showSamples(!U.samples));
  $('#ucapSampChips').addEventListener('click', e => { const b = e.target.closest('[data-sw]'); if (!b) return; if (U.rec) stopUcap(false); ucapWord(b.dataset.sw); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopUcap(false); });
})();

const createView = () => ({ gaya: 'style', hasil: 'result' }[cur.arg] || 'kb');

/* ==========================================================================
   KOMPOSISI — SATU mesin untuk pratinjau (layar 9, 10), ekspor PNG, thumbnail galeri (dan nanti Toko/Kolaborasi).
   renderKomposisi(tokens, gaya, opsi) → string SVG. Hanya <rect>, <path>, <text>, <circle> (tanpa foreignObject).
   Aksara digambar dari kontur font (opentype.js), sehingga hasil unduhan identik dengan pratinjau di perangkat apa pun.
   Satuan tata letak: em (1 em = ukuran huruf F). Semua penempatan memakai KOTAK TINTA, bukan kotak font.
   ========================================================================== */
const INK = '#c4295d', CREAM = '#fef9d0', SOFT = '#5b4650';
const SYS = 'system-ui, -apple-system, "SF Pro Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function adv100(text) { const m = $('#mz'); m.textContent = text; return m.getBoundingClientRect().width; }

/* Suku kata: vokal menutup suku kata, konsonan tanpa vokal melekat ke suku sebelumnya (angka dan tanda baca = satu sel sendiri).
   BUTUH KONFIRMASI ADE: aturan pemecahan suku kata ini. */
function syllabify(tokens, pisahKoda) {
  const out = []; let pend = null;
  const flush = () => { if (pend != null) { if (out.length && !pisahKoda) out[out.length - 1] += pend; else out.push(pend); pend = null; } };
  tokens.forEach(k => {
    const s = tokStr(k);
    if (VOWS.has(k.t)) { out.push((pend || '') + s); pend = null; }
    else if (CONS.has(k.t)) { flush(); pend = s; }
    else { flush(); out.push(s); }
  });
  flush();
  return out;
}

const cloneStyle = st => JSON.parse(JSON.stringify(st));
const HEX = /^#[0-9a-fA-F]{6}$/;
const colorOf = (c, d) => (HEX.test(c || '') ? c : d);
/* gaya lengkap dengan nilai bawaan (aman bila ada bidang yang hilang) */
function gayaLengkap(g) {
  const d = D.STYLE_DEFAULT, x = g || {};
  return { tataLetak: x.tataLetak || d.tataLetak, ukuran: clamp(+x.ukuran || d.ukuran, .2, 1), skala: clamp(+x.skala || d.skala, .3, 1),
    bingkai: { ...d.bingkai, ...(x.bingkai || {}) }, warnaAksara: colorOf(x.warnaAksara, d.warnaAksara),
    latar: { ...d.latar, ...(x.latar || {}) }, rasio: ({ '1:1': 1, '4:5': 1, '9:16': 1 })[x.rasio] ? x.rasio : d.rasio };
}
/* ukuran kanvas logis (lebar 2400) dan ukuran ekspor PNG */
const ukuranKanvas = r => ({ w: 2400, h: { '1:1': 2400, '4:5': 3000, '9:16': 4267 }[r] || 2400 });
const ukuranEkspor = r => ({ w: 1080, h: { '1:1': 1080, '4:5': 1350, '9:16': 1920 }[r] || 1080 });

/* Membentuk ligatur: fitur liga dan dlig diterapkan sendiri dari tabel GSUB font (opentype.js tidak melakukannya). */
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

/* ---------- font untuk mesin (dimuat sekali, di-cache) ---------- */
function ensureFont() {
  if (!fontP) fontP = loadLib(D.LIB.opentype, () => !!window.opentype).then(() => fetch('obinobi.otf')).then(r => r.arrayBuffer())
    .then(b => { otFont = window.opentype.parse(b); fillCrowns(); onFontReady(); });
  return fontP;
}
function onFontReady() { if (cur.name === 'create' && createView() !== 'kb') renderCreate(); }

/* metrik satu suku kata: kontur (satuan 1000 per em, titik asal = awal baris dasar), kotak tinta dan lebar, dalam em; y positif ke bawah */
const MET = new Map();
function metrikSuku(teks) {
  let m = MET.get(teks); if (m) return m;
  const path = new window.opentype.Path(); let x = 0;
  shapeOT(otFont, teks).forEach(id => {
    const g = otFont.glyphs.get(id), p = g.getPath(x, 0, 1000);
    path.commands.push(...p.commands); x += g.advanceWidth * 1000 / otFont.unitsPerEm;
  });
  let bb = path.commands.length ? path.getBoundingBox() : null;
  if (!bb || ![bb.x1, bb.x2, bb.y1, bb.y2].every(isFinite)) bb = { x1: 0, x2: x || 300, y1: -300, y2: 0 };
  m = { d: path.toPathData(1), x1: bb.x1 / 1000, x2: bb.x2 / 1000, y1: bb.y1 / 1000, y2: bb.y2 / 1000, w: (bb.x2 - bb.x1) / 1000, h: (bb.y2 - bb.y1) / 1000 };
  m.cx = (m.x1 + m.x2) / 2;
  MET.set(teks, m); return m;
}

/* token → kata → sel (satu suku kata = satu sel) */
function sel(tokens, pisahKoda) {
  const words = []; let cur = [];
  const push = () => { if (cur.length) { words.push(cur); cur = []; } };
  tokens.forEach(k => { if (k.t === ' ') push(); else cur.push(k); });
  push();
  return words.map(w => {
    const cells = syllabify(w, pisahKoda).map(s => metrikSuku(s));
    return { cells, w: cells.reduce((a, c) => a + c.w, 0) + GX * (cells.length - 1), y1: Math.min(...cells.map(c => c.y1)), y2: Math.max(...cells.map(c => c.y2)) };
  });
}
const GX = .05, GY = .03, SPW = .45;      // celah antar sel (em): mendatar, tegak, spasi antar kata

/* ---------- empat tata letak. Masing-masing mengembalikan { items } (em, pusat komposisi = 0,0) atau null bila tidak muat ----------
   item = { m, ax, ay, rot }: titik jangkar (tengah tinta, garis dasar) dan putaran dalam derajat */
function layHorizontal(words, bw, bh) {
  const lines = [];
  for (const wd of words) {
    if (wd.w > bw) return null;
    const l = lines[lines.length - 1];
    if (l && l.w + SPW + wd.w <= bw) { l.words.push(wd); l.w += SPW + wd.w; }
    else lines.push({ words: [wd], w: wd.w });
  }
  let H = GY * (lines.length - 1);
  lines.forEach(l => { l.y1 = Math.min(...l.words.map(w => w.y1)); l.y2 = Math.max(...l.words.map(w => w.y2)); H += l.y2 - l.y1; });
  if (H > bh) return null;
  const items = []; let y = -H / 2;
  lines.forEach(l => {
    const base = y - l.y1; let x = -l.w / 2;
    l.words.forEach((wd, wi) => {
      wd.cells.forEach((c, ci) => { items.push({ m: c, ax: x + c.w / 2, ay: base, rot: 0 }); x += c.w + (ci < wd.cells.length - 1 ? GX : 0); });
      if (wi < l.words.length - 1) x += SPW;
    });
    y += l.y2 - l.y1 + GY;
  });
  return { items };
}
function layVertikal(words, bw, bh) {
  const CG = .08, cols = [];
  const hOf = wd => wd.cells.reduce((a, c) => a + c.h, 0) + GY * (wd.cells.length - 1);
  for (const wd of words) {
    const hw = hOf(wd); if (hw > bh) return null;
    const c = cols[cols.length - 1];
    if (c && c.h + SPW + hw <= bh) { c.words.push(wd); c.h += SPW + hw; }
    else cols.push({ words: [wd], h: hw });
  }
  cols.forEach(c => { c.w = Math.max(...c.words.map(wd => Math.max(...wd.cells.map(k => k.w)))); });
  const W = cols.reduce((a, c) => a + c.w, 0) + CG * (cols.length - 1);
  if (W > bw) return null;
  const items = []; let x = -W / 2;                                   // kolom pertama di kiri, berikutnya ke kanan
  cols.forEach(c => {
    const cx = x + c.w / 2; let y = -c.h / 2;
    c.words.forEach((wd, wi) => {
      wd.cells.forEach((k, ki) => { items.push({ m: k, ax: cx, ay: y - k.y1, rot: 0 }); y += k.h + (ki < wd.cells.length - 1 ? GY : 0); });
      if (wi < c.words.length - 1) y += SPW;
    });
    x += c.w + CG;
  });
  return { items };
}
/* Persegi: jalur persegi sempurna di tengah kanvas. Mulai pojok kiri atas, searah jarum jam; dasar aksara menghadap pusat, mahkota ke luar
   (putaran 0° atas, 90° kanan, 180° bawah, 270° kiri). S = panjang sisi luar (em). Sel tidak melintasi sudut: tidak ada cadangan sudut ganda (kincir).
   Kata utuh (tidak dipecah per suku kata) pindah ke sisi berikutnya, lalu ke persegi dalam bila tidak muat. Susunan kincir: tiap sisi = panjang penuh − 1 tinggi sel. */
function laySegiempat(words, S) {
  const all = words.flatMap(w => w.cells), Y1 = Math.min(...all.map(c => c.y1)), Y2 = Math.max(...all.map(c => c.y2)), HM = Y2 - Y1;
  let half = S / 2, wi = 0;
  const squares = [];
  while (wi < words.length) {
    if (half - HM < .45) return null;
    const U = 2 * half - HM - .02;                                  // susunan kincir (pinwheel): tiap sisi memakai panjang penuh dikurangi satu tinggi sel
    if (U <= 0) return null;
    const sq = { half, rb: half + Y1, U, sides: [0, 1, 2, 3].map(() => ({ cells: [], used: 0 })) };
    let k = 0, placed = 0;
    while (wi < words.length) {
      const wd = words[wi]; if (wd.w > U) return null;             // kata tidak pernah dipecah: terlalu panjang untuk satu sisi → ukuran huruf mengecil
      let kk = k; for (; kk < 4; kk++) { const sd = sq.sides[kk]; if (sd.used + (sd.cells.length ? SPW : 0) + wd.w <= U + 1e-9) break; }
      if (kk >= 4) break;                                           // persegi penuh: kata utuh pindah ke persegi dalam
      k = kk; const sd = sq.sides[k];
      wd.cells.forEach((c, j) => { const gap = sd.cells.length ? (j === 0 ? SPW : GX) : 0; sd.cells.push({ m: c, gap }); sd.used += gap + c.w; });
      wi++; placed++;
    }
    if (!placed) return null;
    squares.push(sq); half -= HM + 2 * GY;
  }
  const items = [];
  squares.forEach((sq, qi) => {
    const last = qi === squares.length - 1;
    sq.sides.forEach((sd, k) => {
      if (!sd.cells.length) return;
      let extra = 0, t = -sq.half;
      if (!last) {                                                    // persegi yang disusul persegi lain: sisa ruang tiap sisi dibagi rata
        const slack = sq.U - sd.used;
        if (sd.cells.length > 1) extra = slack / (sd.cells.length - 1); else t += slack / 2;
      }
      sd.cells.forEach((cl, i) => {
        if (i) t += cl.gap + extra;
        const tc = t + cl.m.w / 2; t += cl.m.w;
        const p = [[tc, -sq.rb, 0], [sq.rb, tc, 90], [-tc, sq.rb, 180], [-sq.rb, -tc, 270]][k];
        items.push({ m: cl.m, ax: p[0], ay: p[1], rot: p[2] });
      });
    });
  });
  return { items };
}
/* Melingkar: mulai jam 12 searah jarum jam, dasar aksara ke pusat, mahkota ke luar. Kata terlalu panjang → lingkaran penuh,
   sisanya masuk lingkaran dalam (jari-jari berkurang tinggi sel + celah). Kata pendek membentuk busur. */
function layMelingkar(words, R) {
  const all = words.flatMap(w => w.cells), Y1 = Math.min(...all.map(c => c.y1)), Y2 = Math.max(...all.map(c => c.y2)), HM = Y2 - Y1;
  const wmax = Math.max(...all.map(c => c.w));
  if (R <= wmax / 2) return null;
  let Ro = Math.sqrt(R * R - (wmax / 2) ** 2);                    // sudut luar sel tidak melewati R
  const rings = []; let wi = 0, ci = 0;                           // posisi di kata ke-wi, sel ke-ci
  const TAU = Math.PI * 2;
  while (wi < words.length) {
    const ri = Ro - HM; if (ri < .45) return null;
    const rm = ri + .4 * HM, dth = c => (c.w + GX) / rm, dsp = SPW / rm;
    const ring = { Ro, rb: Ro + Y1, cells: [], used: 0 };          // cells: { m, a (lebar sudut), gap (celah sebelum) }
    while (wi < words.length) {
      const wd = words[wi], rest = wd.cells.slice(ci), gap = ring.cells.length ? dsp : 0;
      const need = gap + rest.reduce((s, c) => s + dth(c), 0);
      if (ring.used + need <= TAU + 1e-9) {
        rest.forEach((c, k) => ring.cells.push({ m: c, a: dth(c), gap: k === 0 ? gap : 0 }));
        ring.used += need; wi++; ci = 0; continue;
      }
      if (ring.cells.length) break;                                 // tidak muat: kata pindah ke lingkaran dalam
      for (; ci < wd.cells.length; ci++) {                          // satu kata lebih panjang dari lingkaran penuh: dipotong per sel
        const c = wd.cells[ci]; if (ring.used + dth(c) > TAU + 1e-9) break;
        ring.cells.push({ m: c, a: dth(c), gap: 0 }); ring.used += dth(c);
      }
      if (ci >= wd.cells.length) { wi++; ci = 0; continue; }
      break;
    }
    rings.push(ring);
    const inner = Ro - HM - GY * 1.2;                                 // tepi dalam lingkaran ini; sudut luar sel lingkaran berikutnya (radius √(Ro'² + (w/2)²)) harus tetap di dalamnya
    if (inner * inner <= (wmax / 2) ** 2) return null;
    Ro = Math.sqrt(inner * inner - (wmax / 2) ** 2);
  }
  const items = [];
  rings.forEach((ring, k) => {
    const last = k === rings.length - 1, slack = (last && ring.used / TAU < .62) ? 1 : TAU / ring.used;   // lingkaran penuh dirapikan agar rata
    let th = 0;
    ring.cells.forEach(c => {
      th += c.gap * slack;
      const mid = th + c.a * slack / 2; th += c.a * slack;
      const a = mid - Math.PI / 2;                                    // mulai jam 9, searah jarum jam
      items.push({ m: c.m, ax: ring.rb * Math.sin(a), ay: -ring.rb * Math.cos(a), rot: a * 180 / Math.PI });
    });
  });
  return { items, HM };
}

/* cari ukuran huruf F (px) terbesar yang muat; ukuran = pecahan dari maksimum; tata letak disusun ulang pada setiap ukuran */
function susun(words, tata, iw, ih, ukuran) {
  const run = F => {
    if (tata === 'horizontal') return layHorizontal(words, iw / F, ih / F);
    if (tata === 'vertikal') return layVertikal(words, iw / F, ih / F);
    if (tata === 'kotak') return laySegiempat(words, Math.min(iw, ih) / F);
    return layMelingkar(words, Math.min(iw, ih) / 2 / F);
  };
  let lo = 2, hi = Math.max(iw, ih) * 1.2;
  if (tata === 'melingkar' || tata === 'kotak') {                   // batas ukuran glyph agar tulisan pendek tidak membesar aneh dan busur tetap terlihat melengkung
    const all = words.flatMap(w => w.cells), HM = Math.max(...all.map(c => c.y2)) - Math.min(...all.map(c => c.y1));
    hi = Math.min(hi, (tata === 'kotak' ? KOTAK_CAP : MELING_CAP) * Math.min(iw, ih) / 2 / HM);
  }
  if (run(lo) === null) return { F: lo, lay: { items: [] } };
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (run(mid)) lo = mid; else hi = mid; }
  let F = lo * clamp(ukuran, .2, 1), lay = run(F);
  for (let i = 0; !lay && i < 40; i++) { F *= .97; lay = run(F); }
  return { F, lay: lay || { items: [] } };
}
/* BUTUH KONFIRMASI ADE: batas ukuran glyph Melingkar = tinggi glyph maksimum 70% dari jari-jari (dinaikkan dari 42%). Lingkaran terakhir yang terisi ≥ 62% dirapikan penuh. Ade yang menguji. */
const MELING_CAP = .70;
/* BUTUH KONFIRMASI ADE: dicoba saat uji di iPad (batas ukuran glyph Persegi = 70% dari setengah sisi). */
const KOTAK_CAP = .70;

/* ---------- bingkai ---------- */
function bingkaiSVG(W, H, b) {
  const fi = W * .04, col = colorOf(b.warna, INK), sw = W * .006;
  if (b.gaya === 'dua') {
    const g = W * .017;
    return `<rect x="${fi}" y="${fi}" width="${W - 2 * fi}" height="${H - 2 * fi}" fill="none" stroke="${col}" stroke-width="${sw}"/>` +
      `<rect x="${fi + g}" y="${fi + g}" width="${W - 2 * (fi + g)}" height="${H - 2 * (fi + g)}" fill="none" stroke="${col}" stroke-width="${sw * .5}"/>`;
  }
  if (b.gaya === 'organik') {                                       // garis seperti pensil: titik-titik bergetar (acak bertumpu benih tetap), ujung bulat
    const pass = (seed, wd, op) => {
      const rnd = mulberry32(seed), J = W * .0032, step = W * .022, pts = [];
      const edge = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / step));
        for (let i = 0; i < n; i++) { const t = i / n; pts.push([x0 + (x1 - x0) * t + (rnd() - .5) * 2 * J, y0 + (y1 - y0) * t + (rnd() - .5) * 2 * J]); } };
      edge(fi, fi, W - fi, fi); edge(W - fi, fi, W - fi, H - fi); edge(W - fi, H - fi, fi, H - fi); edge(fi, H - fi, fi, fi);
      pts.push([pts[0][0] + (rnd() - .5) * J * 2, pts[0][1] + (rnd() - .5) * J * 2 - W * .004]);
      return `<path d="M${pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L')}" fill="none" stroke="${col}" stroke-width="${wd.toFixed(1)}" stroke-opacity="${op}" stroke-linecap="round" stroke-linejoin="round"/>`;
    };
    return pass(11, sw * .9, 1) + pass(29, sw * .45, .65);
  }
  return `<rect x="${fi}" y="${fi}" width="${W - 2 * fi}" height="${H - 2 * fi}" fill="none" stroke="${col}" stroke-width="${sw}"/>`;
}
/* luminans relatif (0–1) dari warna #rrggbb */
function luminans(hex) {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4));
  return .2126 * c[0] + .7152 * c[1] + .0722 * c[2];
}
function polaSVG(W, H, tipe, col) {
  let s = '';
  if (tipe === 'garis') for (let y = W * .05; y < H; y += W * .046) s += `<rect x="0" y="${y.toFixed(1)}" width="${W}" height="${(W * .0017).toFixed(1)}" fill="${col}" fill-opacity=".17"/>`;
  if (tipe === 'titik') for (let y = W * .042; y < H; y += W * .054) for (let x = W * .042; x < W; x += W * .054) s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(W * .0033).toFixed(1)}" fill="${col}" fill-opacity=".3"/>`;
  return s;
}

/* ---------- SATU fungsi untuk semua keluaran ----------
   opsi: { w, h (ukuran piksel keluaran), caption = true, watermark = true, transparan (menimpa gaya), tanpaBingkai = false, pos: {x, y} untuk <svg> bersarang } */
function renderKomposisi(tokens, gaya, opsi = {}) {
  const st = gayaLengkap(gaya), { w: W, h: H } = opsi.rasioHW ? { w: 2400, h: Math.round(2400 * opsi.rasioHW) } : ukuranKanvas(st.rasio);   // rasioHW = tinggi/lebar (area cetak produk)
  const caption = opsi.caption !== false, wm = opsi.watermark !== false;
  const transp = opsi.transparan !== undefined ? opsi.transparan : st.latar.transparan;
  const ink = st.warnaAksara, bing = st.bingkai.aktif && !opsi.tanpaBingkai;
  const ow = opsi.w ? opsi.w : '100%', oh = opsi.h ? opsi.h : '100%';
  const pos = opsi.pos ? ` x="${opsi.pos.x}" y="${opsi.pos.y}"` : '';
  let s = `<svg xmlns="http://www.w3.org/2000/svg"${pos} viewBox="0 0 ${W} ${H}" width="${ow}" height="${oh}" preserveAspectRatio="xMidYMid meet">`;
  if (!transp) {
    s += `<rect width="${W}" height="${H}" fill="${colorOf(st.latar.warna, CREAM)}"/>`;
    s += polaSVG(W, H, st.latar.tipe, ink);
  }
  const ts = cleanToks(tokens || []);
  if (!otFont) {                                                     // font belum siap: tampilkan "memuat…", lalu digambar ulang
    ensureFont().catch(() => {});
    return s + `<text x="${W / 2}" y="${H / 2}" text-anchor="middle" font-family='${SYS}' font-weight="700" font-size="${W * .05}" fill="${ink}" fill-opacity=".6">memuat…</text></svg>`;
  }
  const pad = bing ? W * .09 : W * .07, cp = caption ? W * .07 : 0, wz = wm ? W * .045 : 0;
  const ix = pad, iy = pad, iw = W - 2 * pad, ih = H - 2 * pad - cp - wz;
  if (ts.length) {
    const { F, lay } = susun(sel(ts, st.tataLetak === 'vertikal'), st.tataLetak, iw * st.skala, ih * st.skala, st.ukuran);   // skala = ukuran seluruh objek
    const cx = ix + iw / 2, cy = iy + ih / 2, k = F / 1000;
    s += `<g fill="${ink}">`;
    lay.items.forEach(it => {
      s += `<path transform="translate(${(cx + it.ax * F).toFixed(1)} ${(cy + it.ay * F).toFixed(1)})${it.rot ? ` rotate(${it.rot.toFixed(2)})` : ''} scale(${k.toFixed(5)}) translate(${(-it.m.cx * 1000).toFixed(1)} 0)" d="${it.m.d}"/>`;
    });
    s += '</g>';
  }
  if (bing) s += bingkaiSVG(W, H, st.bingkai);
  const tc = transp ? ink : (luminans(colorOf(st.latar.warna, CREAM)) < .45 ? CREAM : SOFT);   // caption dan watermark terbaca di latar gelap
  if (caption && ts.length) {
    const t = latin(typedOf(ts)), chars = Array.from(t);
    let fs = Math.min(W * .036, iw / (chars.length * .6)), lines = [t];
    if (fs < W * .026) {                                              // teks panjang: dua baris (dipotong dengan … bila lebih)
      fs = W * .024; const per = Math.floor(iw / (fs * .58)), ws = t.split(' '); lines = ['']; let cut = false;
      for (const w of ws) {
        const l = lines[lines.length - 1];
        if (!l) lines[lines.length - 1] = w;
        else if (Array.from(l + ' ' + w).length <= per) lines[lines.length - 1] = l + ' ' + w;
        else if (lines.length < 2) lines.push(w); else { cut = true; break; }
      }
      lines = lines.map(l => (Array.from(l).length > per ? Array.from(l).slice(0, per - 1).join('') + '…' : l));
      if (cut) lines[1] = (Array.from(lines[1]).length >= per ? Array.from(lines[1]).slice(0, per - 1).join('') : lines[1]) + '…';
    }
    const by = H - pad - wz - cp * .28;
    lines.forEach((l, i) => {
      s += `<text x="${W / 2}" y="${(by - (lines.length - 1 - i) * fs * 1.22).toFixed(1)}" text-anchor="middle" font-family='${SYS}' font-weight="700" font-size="${fs.toFixed(1)}" fill="${tc}">${esc(l)}</text>`;
    });
  }
  if (wm) s += `<text x="${W / 2}" y="${(H - pad - wz * .3).toFixed(1)}" text-anchor="middle" font-family='${SYS}' font-weight="600" font-size="${(W * .018).toFixed(1)}" fill="${tc}" fill-opacity=".75">${esc(D.WATERMARK)}</text>`;
  return s + '</svg>';
}

/* kotak pratinjau mengikuti rasio kanvas dan muat di panggungnya */
function fitFrame(node) {
  const st = gayaLengkap(S.create.style), r = ukuranKanvas(st.rasio), box = node.parentElement;
  const narrow = innerWidth < 700, aw = box.clientWidth, ah = narrow ? Math.max(260, innerHeight * .52) : box.clientHeight;
  if (!aw || !ah) return;
  const k = Math.min(aw / r.w, ah / r.h);
  node.style.width = Math.floor(r.w * k) + 'px'; node.style.height = Math.floor(r.h * k) + 'px';
  node.classList.toggle('checker', gayaLengkap(S.create.style).latar.transparan);
}
function paintPreview(node) {
  node.innerHTML = renderKomposisi(S.create.tokens, S.create.style);
  fitFrame(node);
}
addEventListener('resize', () => { if (cur.name === 'create') { const n = createView() === 'style' ? $('#stPreview') : createView() === 'result' ? $('#rsPreview') : null; if (n) fitFrame(n); } });

/* ---------- layar 9: pilih gaya (empat tab) ---------- */
const sigOf = () => JSON.stringify([S.create.tokens, S.create.style]);
let stTab = 'tata', stRaf = 0;
const sw = (c, on, act, name, dis) => `<button class="sw" type="button" data-act="${act}" data-v="${c}" aria-pressed="${on}" aria-label="${name}"${dis ? ' disabled' : ''} style="--c:${c}"></button>`;
const swRow = (act, cur_, dis) => `<div class="swrow" role="group">${D.SWATCHES.map(x => sw(x.c, cur_.toLowerCase() === x.c.toLowerCase(), act, x.n, dis)).join('')}</div>`;
const thumbOf = (over, o = {}) => {                                  // thumbnail memakai mesin yang sama
  const base = cloneStyle(D.STYLE_DEFAULT), st = { ...base, ...over, bingkai: { ...base.bingkai, ...(over.bingkai || {}) }, latar: { ...base.latar, ...(over.latar || {}) } };
  return renderKomposisi(S.create.tokens, st, { caption: false, watermark: false, ...o });
};
const optBtn = (act, id, label, thumb, on, dis) => `<button class="opt" type="button" data-act="${act}" data-v="${id}" aria-pressed="${on}"${dis ? ' disabled' : ''}><span class="th sq">${thumb}</span>${label}</button>`;
const toggleBtn = (act, label, on) => `<button class="switch" type="button" data-act="${act}" aria-pressed="${on}"><span class="knob"></span>${label}</button>`;
function stPanelHTML() {
  const st = gayaLengkap(S.create.style), L = st.latar;
  if (stTab === 'tata') return `<p class="eyebrow">Ukuran aksara</p><div class="sizebar" data-sl="ukuran"><small>Kecil</small><input type="range" id="sizeRange" min="20" max="100" step="1" value="${Math.round(st.ukuran * 100)}" style="--fill:${(st.ukuran * 100 - 20) / 80 * 100}%" aria-label="Ukuran aksara"><small>Besar</small><output id="sizeOut">${Math.round(st.ukuran * 100)}%</output></div>` +
    `<p class="eyebrow">Ukuran keseluruhan</p><div class="sizebar" data-sl="skala"><small>Kecil</small><input type="range" id="scaleRange" min="30" max="100" step="1" value="${Math.round(st.skala * 100)}" style="--fill:${(st.skala * 100 - 30) / 70 * 100}%" aria-label="Ukuran keseluruhan aksara dan tata letak"><small>Besar</small><output id="scaleOut">${Math.round(st.skala * 100)}%</output></div>` +
    `<div class="opts4">${D.TATA_LETAK.map(o => optBtn('tata', o.id, o.label, thumbOf({ tataLetak: o.id, warnaAksara: st.warnaAksara, latar: { warna: st.latar.warna } }), st.tataLetak === o.id)).join('')}</div>`;
  if (stTab === 'bingkai') return toggleBtn('bingOn', 'Pakai bingkai', st.bingkai.aktif) +
    `<div class="opts3">${D.BINGKAI.map(o => optBtn('bingGaya', o.id, o.label, thumbOf({ tataLetak: st.tataLetak, warnaAksara: st.warnaAksara, bingkai: { aktif: true, gaya: o.id, warna: st.bingkai.warna } }), st.bingkai.gaya === o.id, !st.bingkai.aktif)).join('')}</div>` +
    `<p class="eyebrow">Warna bingkai</p>${swRow('bingWarna', st.bingkai.warna, !st.bingkai.aktif)}`;
  if (stTab === 'warna') return `<p class="eyebrow">Warna aksara</p>${swRow('ink', st.warnaAksara)}` +
    `<p class="eyebrow">Warna latar</p>${swRow('bg', L.warna, L.transparan)}` +
    toggleBtn('trans', 'Latar transparan', L.transparan) +
    `<p class="eyebrow">Pola latar</p><div class="seg3">${D.POLA.map(o => `<button class="pill" type="button" data-act="pola" data-v="${o.id}" aria-pressed="${L.tipe === o.id}"${L.transparan ? ' disabled' : ''}>${o.label}</button>`).join('')}</div>` +
    (L.transparan ? '<p class="fine">Pola dimatikan saat latar transparan.</p>' : '');
  return `<div class="opts3">${D.RASIO.map(o => { const r = ukuranKanvas(o.id), k = 44 / Math.max(r.w, r.h);
    return `<button class="opt ratio" type="button" data-act="rasio" data-v="${o.id}" aria-pressed="${st.rasio === o.id}"><span class="rbox"><i style="width:${Math.round(r.w * k)}px;height:${Math.round(r.h * k)}px"></i></span>${o.label}<small>${o.sub}</small></button>`; }).join('')}</div>` +
    `<p class="fine">Unduhan: ${(() => { const e = ukuranEkspor(st.rasio); return e.w + ' × ' + e.h + ' px'; })()}.</p>`;
}
function renderStyleView() {
  $$('#stTabs .pill').forEach(b => { const on = b.dataset.sttab === stTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
  $('#stPanel').innerHTML = stPanelHTML();
  paintPreview($('#stPreview'));
}
function stChange(fn) { fn(S.create.style); S.create.style = gayaLengkap(S.create.style); renderStyleView(); }
$('#stTabs').addEventListener('click', e => { const b = e.target.closest('[data-sttab]'); if (!b) return; stTab = b.dataset.sttab; renderStyleView(); });
$('#stPanel').addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  const v = b.dataset.v;
  switch (b.dataset.act) {
    case 'tata': return stChange(s => { s.tataLetak = v; });
    case 'bingOn': return stChange(s => { s.bingkai.aktif = !s.bingkai.aktif; });
    case 'bingGaya': return stChange(s => { s.bingkai.gaya = v; });
    case 'bingWarna': return stChange(s => { s.bingkai.warna = v; });
    case 'ink': return stChange(s => { s.warnaAksara = v; });
    case 'bg': return stChange(s => { s.latar.warna = v; });
    case 'trans': return stChange(s => { s.latar.transparan = !s.latar.transparan; });
    case 'pola': return stChange(s => { s.latar.tipe = v; });
    case 'rasio': return stChange(s => { s.rasio = v; });
  }
});
$('#stPanel').addEventListener('input', e => {
  const id = e.target.id; if (id !== 'sizeRange' && id !== 'scaleRange') return;
  const v = +e.target.value, sc = id === 'scaleRange';
  if (sc) { S.create.style.skala = v / 100; $('#scaleOut').textContent = v + '%'; e.target.style.setProperty('--fill', ((v - 30) / 70 * 100) + '%'); }
  else { S.create.style.ukuran = v / 100; $('#sizeOut').textContent = v + '%'; e.target.style.setProperty('--fill', ((v - 20) / 80 * 100) + '%'); }
  if (!stRaf) stRaf = requestAnimationFrame(() => { stRaf = 0; paintPreview($('#stPreview')); });   // batasi gambar ulang agar geseran halus
});
$('#backEdit').addEventListener('click', () => go('create'));
$('#toResult').addEventListener('click', () => { const f = S.flow; if (f === 'shop' || f === 'shopcat') { S.flow = ''; go('shop', f === 'shop' ? 'personalisasi' : ''); } else go('create', 'hasil'); });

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
  paintPreview($('#rsPreview'));
  renderQR();
  pngCache = null; if (otFont) pngPromise();                         // siapkan PNG lebih dulu agar tombol Bagikan tetap dalam gerakan pengguna
}
function toast(msg, link = true) {
  const t = $('#toast'); $('#toastTxt').textContent = msg; $('#toastLink').hidden = !link; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 4200);
}
function saveToGallery() {
  const C = S.create; if (!hasText() || C.savedKey === sigOf()) return false;
  const toks = cleanToks(C.tokens), style = cloneStyle(C.style);
  C.gallery.push({ id: 'k' + (C.gallery.length + 1), text: latin(typedOf(toks)), tokens: toks, style,
    thumb: otFont ? renderKomposisi(toks, style, { w: 600, h: 600, caption: false, watermark: false }) : '' });
  C.savedKey = sigOf();
  return true;
}

/* ---------- ekspor PNG: berasal dari renderKomposisi yang sama dengan pratinjau ---------- */
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img')); i.src = src; });
const toBlob = c => new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('blob'))), 'image/png'));
async function rasterSVG(svg, w, h) {
  const img = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);                  // kanvas awalnya transparan → PNG menyimpan alfa
  return c;
}
async function makePNG() {
  await ensureFont();
  const st = S.create.style, { w, h } = ukuranEkspor(gayaLengkap(st).rasio);
  const svg = renderKomposisi(S.create.tokens, st, { w, h });
  const blob = await toBlob(await rasterSVG(svg, w, h));
  console.info(`[png] ${w} × ${h}, ${Math.round(blob.size / 1024)} KB`);
  return { blob, w, h };
}
window.__obiExport = makePNG;          // untuk uji
let pngCache = null;
function pngPromise() {
  const key = sigOf();
  if (!pngCache || pngCache.key !== key) { const p = makePNG(); pngCache = { key, p }; p.catch(() => { if (pngCache && pngCache.p === p) pngCache = null; }); }
  return pngCache.p;
}
const pngName = () => 'obinobi-' + (latin(typedOf(S.create.tokens).trim()).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tulisan') + '.png';
function openPng(blob) {
  const url = URL.createObjectURL(blob), img = $('#pngImg');
  if (img._u) URL.revokeObjectURL(img._u);
  img._u = url; img.src = url;
  const a = $('#pngSave'); a.href = url; a.download = pngName();
  $('#pngModal').classList.add('open'); $('#pngScrim').classList.add('open'); $('#pngModal').setAttribute('aria-hidden', 'false'); root.classList.add('lock');
}
$('#btnPng').addEventListener('click', async () => {
  const b = $('#btnPng'); b.disabled = true; b.textContent = 'Membuat PNG…';
  try { openPng((await pngPromise()).blob); }
  catch (err) { console.warn('[png] gagal', err); toast('PNG gagal dibuat di perangkat ini. Ambil tangkapan layar pratinjau.', false); }
  b.disabled = false; b.textContent = 'Unduh PNG';
});
$('#btnShare').addEventListener('click', async () => {
  try {
    const { blob } = await pngPromise(), f = new File([blob], pngName(), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: 'Tulisan Aksara Obinobi' }); return; }
    openPng(blob);                                                   // tanpa Web Share: tampilkan PNG agar bisa disimpan lalu dibagikan manual
  } catch (err) { if (err && err.name === 'AbortError') return; console.warn('[share]', err); toast('Tidak bisa membagikan di perangkat ini.', false); }
});
function closePng() { $('#pngModal').classList.remove('open'); $('#pngScrim').classList.remove('open'); $('#pngModal').setAttribute('aria-hidden', 'true'); root.classList.remove('lock'); }
$('#pngClose').addEventListener('click', closePng); $('#pngScrim').addEventListener('click', closePng);

/* ---------- kirim ke email: SIMULASI (alamat tidak disimpan dan tidak dikirim ke mana pun) ---------- */
function openMail() {
  $('#mailInput').value = ''; $('#mailErr').hidden = true; $('#mailOk').hidden = true; $('#mailSend').disabled = false; $('#mailInput').disabled = false;
  $('#mailSheet').classList.add('open'); $('#mailScrim').classList.add('open'); $('#mailSheet').setAttribute('aria-hidden', 'false'); root.classList.add('lock');
}
function closeMail() {
  $('#mailSheet').classList.remove('open'); $('#mailScrim').classList.remove('open'); $('#mailSheet').setAttribute('aria-hidden', 'true');
  $('#mailInput').value = ''; if (!$('#pngModal').classList.contains('open')) root.classList.remove('lock');
}
$('#btnEmail').addEventListener('click', openMail);
$('#btnRestyle').addEventListener('click', () => go('create', 'gaya'));       // tulisan, gaya, dan tab terakhir tetap
$('#mailClose').addEventListener('click', closeMail); $('#mailScrim').addEventListener('click', closeMail);
$('#mailForm').addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#mailInput').value.trim(), err = $('#mailErr');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { err.textContent = 'Alamat email belum benar. Contoh: nama@contoh.com'; err.hidden = false; $('#mailOk').hidden = true; return; }
  err.hidden = true; $('#mailOk').hidden = false; $('#mailInput').value = ''; $('#mailInput').disabled = true; $('#mailSend').disabled = true;   // tidak disimpan
});

/* ---------- tiga cabang di layar Hasil ---------- */
$('#v-result').addEventListener('click', e => {
  const b = e.target.closest('[data-rs]'); if (!b) return;
  if (b.dataset.rs === 'galeri') { if (saveToGallery()) toast('Karyamu ditambahkan ke galeri', false); S.comm.sort = 'baru'; go('komunitas', 'galeri'); }
  else if (b.dataset.rs === 'shop') { S.flow = ''; go('shop'); }
  else go('license');
});

function renderCreate() {
  const v = createView();
  $('#v-kb').hidden = v !== 'kb'; $('#v-style').hidden = v !== 'style'; $('#v-result').hidden = v !== 'result';
  if (v === 'kb') renderKbView(); else { stopUcap(true); clearGores(); S.create.ucapLast = null; if (v === 'style') renderStyleView(); else renderResultView(); }
}

/* ==========================================================================
   SHOP — layar 11 (katalog), 12 (personalisasi), 13 (pesanan), 14 (konfirmasi)
   Semua harga dan stok = contoh rekaan. Tidak ada pembayaran atau data pribadi yang disimpan.
   ========================================================================== */
const rp = n => 'Rp' + new Intl.NumberFormat('id-ID').format(n);
const PROD = Object.fromEntries(D.PRODUCTS.map(p => [p.id, p]));
const COL = Object.fromEntries(D.COLORS.map(c => [c.id, c]));
const shopArg = () => (cur.name === 'shop' ? cur.arg : '');
const cleanToks = ts => {
  const out = []; ts.forEach(k => { if (k.t === ' ' && (!out.length || out[out.length - 1].t === ' ')) return; out.push({ ...k }); });
  while (out.length && out[out.length - 1].t === ' ') out.pop();
  return out;
};
const shopToks = () => cleanToks(S.create.tokens);
const quote = ts => '"' + latinOf(ts) + '"';

/* ---------- batas tulisan per produk ---------- */
function sukuCount(toks, tata) {                                       // jumlah sel tata letak (suku kata; konsonan mati sel sendiri di Vertikal), tanpa spasi
  let n = 0, cur = []; const flush = () => { if (cur.length) { n += syllabify(cur, tata === 'vertikal').length; cur = []; } };
  toks.forEach(k => { if (k.t === ' ') flush(); else cur.push(k); }); flush();
  return n;
}
function batasInfo(pid, toks) {
  const b = PROD[pid].batas, now = b.jenis === 'suku' ? sukuCount(toks, gayaLengkap(S.create.style).tataLetak) : lenOf(toks);
  return { over: now > b.n, now, max: b.n, unit: b.jenis === 'suku' ? 'suku kata' : 'karakter' };
}
const WHY_LONG = 'Tulisan terlalu panjang untuk produk ini. Coba kaos atau art print.';

/* ---------- warna aksara terbaca (kontras WCAG ≥ 3:1 terhadap warna dasar) ---------- */
const kontras = (a, b) => { const l1 = luminans(a), l2 = luminans(b); return (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05); };
function warnaTerbaca(fg, base) {
  if (kontras(fg, base) >= 3) return fg;
  return [CREAM, '#251A1F'].sort((x, y) => kontras(y, base) - kontras(x, base))[0];
}
function gayaProduk(pid, colId, gaya) {
  const P = PROD[pid], base = P.base || COL[colId].base, g = cloneStyle(gayaLengkap(gaya || S.create.style)); let note = false;
  const ink = warnaTerbaca(g.warnaAksara, base); if (ink !== g.warnaAksara) { g.warnaAksara = ink; note = true; }
  if (g.bingkai.aktif) { const b = warnaTerbaca(g.bingkai.warna, base); if (b !== g.bingkai.warna) { g.bingkai.warna = b; note = true; } }
  return { g, note, base };
}

/* ---------- ilustrasi produk (SVG buatan sendiri, kanvas 600 × 600); tulisan = renderKomposisi bersarang ---------- */
const OUT = 'stroke="rgba(88,46,66,.38)" stroke-width="5" stroke-linejoin="round"';
let pvSeq = 0;
function productSVG(pid, colId, toks, o = {}) {
  const P = PROD[pid], { g, base: f } = gayaProduk(pid, colId, o.gaya);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(P.name)}">`;
  const clipId = 'pvc' + (++pvSeq);
  if (pid === 'kaos') {
    s += `<path d="M215 70 L120 105 L40 215 L105 258 L150 215 L150 520 L450 520 L450 215 L495 258 L560 215 L480 105 L385 70 Q300 125 215 70 Z" fill="${f}" ${OUT}/>` +
      `<path d="M215 70 Q300 125 385 70" fill="none" stroke="rgba(88,46,66,.3)" stroke-width="9" stroke-linecap="round"/>`;
  } else if (pid === 'print') {
    s += `<rect x="118" y="45" width="364" height="510" rx="6" fill="#4a2f3a"/><rect x="132" y="59" width="336" height="482" fill="${f}" stroke="rgba(0,0,0,.28)" stroke-width="3"/>`;
  } else if (pid === 'postcard') {
    s += `<rect x="58" y="142" width="500" height="340" rx="10" fill="rgba(88,46,66,.18)"/><rect x="50" y="130" width="500" height="340" rx="10" fill="${f}" ${OUT}/>` +
      `<rect x="64" y="144" width="472" height="312" rx="4" fill="none" stroke="rgba(88,46,66,.18)" stroke-width="3" stroke-dasharray="10 8"/>`;
  } else if (pid === 'pin') {
    s += `<circle cx="318" cy="318" r="216" fill="#8c8187"/><circle cx="478" cy="480" r="46" fill="none" stroke="#8c8187" stroke-width="14"/>` +
      `<circle cx="300" cy="300" r="216" fill="${f}" ${OUT}/><circle cx="300" cy="300" r="198" fill="none" stroke="rgba(88,46,66,.22)" stroke-width="4"/>`;
  } else {
    s += `<ellipse cx="300" cy="118" rx="64" ry="86" fill="none" stroke="#4a2f3a" stroke-width="12"/>` +
      `<rect x="150" y="196" width="300" height="340" rx="56" fill="${f}" ${OUT}/><circle cx="300" cy="250" r="22" fill="#f4eef0" stroke="rgba(88,46,66,.38)" stroke-width="5"/>`;
  }
  if (toks && toks.length) {
    const A = P.area, svg = renderKomposisi(toks, g, { w: A.w, h: A.h, pos: { x: A.x, y: A.y }, transparan: true, caption: false, watermark: false, tanpaBingkai: !!P.bulat, rasioHW: P.rasioArea[1] / P.rasioArea[0] });
    s += P.bulat ? `<clipPath id="${clipId}"><circle cx="300" cy="300" r="190"/></clipPath><g clip-path="url(#${clipId})">${svg}</g>` : svg;
  }
  if (pid === 'pin') s += `<path d="M150 190 Q190 110 290 92" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="14" stroke-linecap="round"/>`;
  return s + '</svg>';
}
const fontRedraw = fn => { if (!otFont) ensureFont().then(() => fn()).catch(() => {}); };

/* ---------- layar 11: katalog ---------- */
function cartCount() { return S.shop.cart.reduce((n, i) => n + i.qty, 0); }
function paintChip() {
  const c = $('#cartChip'), n = cartCount();
  c.hidden = !(screen === 'shop' && shopArg() === '' && n > 0);
  c.textContent = `Pesananmu (${n}) →`;
}
function renderCatalog() {
  const has = hasText(), toks = shopToks(), grid = $('#pgrid'); grid.innerHTML = '';
  D.PRODUCTS.forEach(p => {
    const b = has ? batasInfo(p.id, toks) : null;
    grid.append(el('article', { class: 'pcard' },
      el('div', { class: 'pthumb', html: productSVG(p.id, 'putih', has ? toks : []) }),
      el('b', { class: 'pn' }, p.name),
      el('span', { class: 'pp' }, rp(p.price)),
      el('small', {}, has ? `Batas ${p.batas.n} ${p.batas.jenis === 'suku' ? 'suku kata' : 'karakter'}` : 'Tulis dulu untuk melihat hasilnya'),
      has ? el('button', { class: 'btn small yellow', type: 'button', 'data-sh': 'pick', 'data-v': p.id, disabled: b.over }, 'Pasang tulisanku')
          : el('button', { class: 'btn small yellow', type: 'button', 'data-sh': 'write0' }, 'Tulis dulu →'),
      b && b.over ? el('small', { class: 'why', role: 'alert' }, WHY_LONG) : null,
      el('small', { class: 'stk' }, 'contoh rekaan')));
  });
  paintChip(); fontRedraw(renderShop);
}

/* ---------- layar 12: personalisasi ---------- */
const unitLabel = () => { const p = PROD[S.shop.product]; return p.fixed || S.shop.size; };
function renderCust() {
  const H = S.shop, p = PROD[H.product], toks = shopToks(), has = hasText(), kaos = H.product === 'kaos';
  const b = has ? batasInfo(H.product, toks) : { over: false }, gp = gayaProduk(H.product, H.color);
  $('#cuPreview').innerHTML = productSVG(H.product, H.color, toks);
  $('#cuCap').textContent = has ? `Pratinjau · tulisan ${quote(toks)} ${p.where}` : 'Belum ada tulisan. Tulis dulu agar muncul di produk.';
  $('#cuNote').hidden = !(has && gp.note);
  const chips = $('#cuChips'); chips.innerHTML = '';
  D.PRODUCTS.forEach(x => chips.append(el('button', { class: 'chip', type: 'button', 'data-sh': 'prod', 'data-v': x.id, 'aria-pressed': x.id === H.product ? 'true' : 'false' }, x.chip)));
  const tc = $('#cuText'); tc.innerHTML = '';
  if (has) { const lg = lenOf(toks) > 22;                              // tulisan panjang (pantun): hanya Latin, maksimal 3 baris
    tc.append(...(lg ? [] : [aks(typedOf(toks))]), el('span', { class: 'lat' + (lg ? ' clamp' : '') }, latinOf(toks)),
      el('button', { class: 'btn small', type: 'button', 'data-sh': 'change' }, 'Ganti'),
      el('button', { class: 'btn small', type: 'button', 'data-sh': 'restyle' }, 'Ubah gaya')); }
  else tc.append(el('span', { class: 'lat phold' }, 'Belum ada tulisan.'), el('button', { class: 'btn small yellow', type: 'button', 'data-sh': 'write' }, 'Tulis dulu →'));
  const sz = $('#cuSizes'); sz.innerHTML = '';
  if (p.sizes) p.sizes.forEach(z => sz.append(el('button', { class: 'chip', type: 'button', 'data-sh': 'size', 'data-v': z, 'aria-pressed': z === H.size ? 'true' : 'false' }, z)));
  else sz.append(el('span', { class: 'chip flat' }, 'Ukuran tetap: ' + p.fixed));
  const cl = $('#cuColors'); cl.innerHTML = '';
  $('#cuColLbl').hidden = !kaos; cl.hidden = !kaos;
  if (kaos) D.COLORS.forEach(c => cl.append(el('button', { class: 'sw', type: 'button', 'data-sh': 'col', 'data-v': c.id, style: `--c:${c.base}`, 'aria-label': c.label, 'aria-pressed': c.id === H.color ? 'true' : 'false' })));
  $('#cuColLbl').textContent = 'Warna dasar · ' + COL[H.color].label;
  $('#cuQty').textContent = H.qty; $('#cuPrice').textContent = rp(p.price * H.qty);
  $('#cuWhy').hidden = !b.over; $('#cuWhy').textContent = WHY_LONG;
  $('#cuAdd').disabled = !has || b.over;
  fontRedraw(renderShop);
}
const newItem = (pid, toks, size, color, qty) => ({ product: pid, toks, size, color, qty, gaya: cloneStyle(gayaLengkap(S.create.style)) });
function pushItem(it) {                                                // gabung baris yang sama; kembalikan true bila dibatasi D.QTY_MAX
  const H = S.shop, sig = [it.product, typedOf(it.toks), it.size, it.color, JSON.stringify(it.gaya)].join('|'), hit = H.cart.find(i => i.sig === sig);
  if (hit) { const n = hit.qty + it.qty; hit.qty = Math.min(D.QTY_MAX, n); return n > D.QTY_MAX; }
  H.cart.push({ ...it, id: ++H.seq, sig }); return false;
}
function addToCart() {
  const H = S.shop, p = PROD[H.product]; if (!hasText() || batasInfo(H.product, cleanToks(S.create.tokens)).over) return;
  const capped = pushItem(newItem(H.product, cleanToks(S.create.tokens), p.sizes ? H.size : p.fixed, p.sizes ? H.color : 'putih', H.qty));
  H.qty = 1;
  toast(capped ? `Jumlah dibatasi ${D.QTY_MAX} per baris` : 'Ditambahkan ke pesanan', false);
  go('shop', 'pesanan');
}
function quickAdd(pid) {
  const p = PROD[pid], toks = cleanToks(S.create.tokens); if (!hasText() || batasInfo(pid, toks).over) return;
  pushItem(newItem(pid, toks, p.sizes ? 'M' : p.fixed, 'putih', 1));
  toast(p.name + ' ditambahkan', false); renderCart();
}

/* ---------- layar 13: pesanan ---------- */
const subtotal = () => S.shop.cart.reduce((n, i) => n + PROD[i.product].price * i.qty, 0);
function defaultName() {
  const ts = cleanToks(S.create.tokens), i = ts.findIndex(k => k.t === ' '), w = latinOf(i < 0 ? ts : ts.slice(0, i));
  return /^\p{L}/u.test(w) ? cap(w) : '';
}
function detailOf(i) { const p = PROD[i.product]; return `tulisan ${quote(i.toks)} · ` + (p.sizes ? i.size + ' · ' + COL[i.color].label.toLowerCase() : p.fixed); }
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
        el('div', { class: 'cthumb', html: productSVG(i.product, i.color, i.toks, { gaya: i.gaya }) }),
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
  renderSugg();
  paintOrderBtn(); fontRedraw(renderShop);
}
function renderSugg() {                                                // "Mungkin kamu suka": produk yang belum ada di keranjang
  const box = $('#cartSugg'), H = S.shop; box.innerHTML = '';
  const list = D.PRODUCTS.filter(p => !H.cart.some(i => i.product === p.id));
  box.hidden = !hasText() || !H.cart.length || !list.length; if (box.hidden) return;
  const toks = cleanToks(S.create.tokens);
  box.append(el('p', { class: 'eyebrow' }, 'Mungkin kamu suka'),
    el('div', { class: 'sgrow' }, list.map(p => { const over = batasInfo(p.id, toks).over;
      return el('div', { class: 'sgcard' }, el('div', { class: 'sgth', html: productSVG(p.id, 'putih', toks) }),
        el('div', { class: 'sgtx' }, el('b', {}, p.chip), el('small', {}, rp(p.price)), over ? el('small', { class: 'why' }, 'Tulisan terlalu panjang') : null),
        el('button', { class: 'btn small yellow', type: 'button', 'data-sh': 'quick', 'data-v': p.id, disabled: over }, 'Tambah')); })));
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
  applyTool();                                                             // sheet Toko: selalu Ketik
  $('#cartChip').hidden = true;
  requestAnimationFrame(fitMonitor); setTimeout(fitMonitor, 360);
}
function closeKbSheet(refresh) {
  const sh = $('#kbSheet'); if (!kbSheetOpen()) return;
  $('#v-kb').append($('.kbmain'));
  $('#toStyle').hidden = false; $('#kbDone').hidden = true;
  sh.classList.remove('open'); $('#kbScrim').classList.remove('open'); sh.setAttribute('aria-hidden', 'true');
  applyTool();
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
    case 'pick': H.product = v; H.qty = 1; if (v !== 'kaos') H.color = 'putih'; return go('shop', 'personalisasi');
    case 'prod': H.product = v; return renderCust();
    case 'size': H.size = v; return renderCust();
    case 'col': H.color = v; return renderCust();
    case 'qty+': H.qty = Math.min(D.QTY_MAX, H.qty + 1); return renderCust();
    case 'qty-': H.qty = Math.max(1, H.qty - 1); return renderCust();
    case 'change': return openKbSheet();
    case 'write': S.flow = 'shop'; return go('create');
    case 'write0': S.flow = 'shopcat'; return go('create');
    case 'restyle': S.flow = 'shop'; return go('create', 'gaya');
    case 'quick': return quickAdd(v);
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
  else location.replace(cur.name === 'license' ? '#/license' : cur.arg === 'gabung' ? '#/komunitas/gabung' : '#/komunitas/galeri');
}
$('#infoScrim').addEventListener('click', infoClose);
$('#infoClose').addEventListener('click', infoClose);
['wheel', 'touchmove'].forEach(ev => $('#infoScrim').addEventListener(ev, e => e.preventDefault(), { passive: false }));
function openInfoFromRoute() {
  if (cur.name === 'komunitas' && cur.arg === 'gabung' && cur.arg2) {
    const w = D.WORKSHOPS.find(x => x.id === cur.arg2);
    if (!w) { location.replace('#/komunitas/gabung'); return; }
    renderInfoWorkshop(w);
  } else if (cur.name === 'komunitas' && cur.arg === 'galeri' && cur.arg2) {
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
  const mine = S.create.gallery.map(g => ({ id: g.id, lat: g.text, by: 'Kamu', likes: 0, mine: true, tokens: g.tokens, gaya: g.style })).reverse();
  return [...mine, ...D.GALLERY.map(g => { const tokens = parseLatin(g.teks); return { id: g.id, lat: latinOf(tokens), by: g.by, likes: g.likes, mine: false, tokens, gaya: g.gaya }; })];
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
const GAL_SVG = new Map();                                              // cache thumbnail (kunci = karya + tulisan + gaya)
function galSVG(it) {
  const k = it.id + '|' + typedOf(it.tokens) + '|' + JSON.stringify(it.gaya);
  if (!otFont) return renderKomposisi(it.tokens, it.gaya, { caption: false, watermark: false });
  if (!GAL_SVG.has(k)) GAL_SVG.set(k, renderKomposisi(it.tokens, it.gaya, { caption: false, watermark: false }));
  return GAL_SVG.get(k);
}
function makeCard(it) {
  return el('article', { class: 'gcard', 'data-id': it.id },
    el('button', { class: 'gmain', type: 'button', 'data-cm': 'gopen', 'data-v': it.id },
      el('span', { class: 'gthumb', html: galSVG(it) }),
      el('b', { class: 'glat' }, it.lat), el('small', { class: 'gby' }, 'oleh ' + it.by)),
    heartBtn(it), it.mine ? el('span', { class: 'gbadge' }, 'Karyamu') : null);
}
function renderGallery(flip) {
  fontRedraw(() => { if (cur.name === 'komunitas' && cur.arg === 'galeri') { $('#ggrid').innerHTML = ''; renderGallery(false); } });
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
    el('div', { class: 'ibig', html: galSVG(it) }),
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
  C.tokens = it.tokens.map(k => ({ ...k })); C.caret = null; C.style = cloneStyle(gayaLengkap(it.gaya)); C.savedKey = '';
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
      el('span', { class: 'wprice' }, rp(w.price)),
      el('button', { class: 'btn small' + (on ? ' yellow' : ''), type: 'button', 'data-cm': 'reg', 'data-v': w.id, 'aria-pressed': on ? 'true' : 'false' }, on ? 'Terdaftar ✓' : 'Daftar')));
  });
}
function renderInfoWorkshop(w) {
  const on = !!S.comm.reg[w.id], C = S.comm;
  const head = [el('h3', {}, w.title), el('p', { class: 'muted' }, `${w.date} · ${w.place} · ${rp(w.price)} (contoh rekaan)`)];
  if (on) {
    showInfo('Daftar workshop', [el('div', { class: 'iterms' }, ...head,
      el('div', { class: 'thanks' }, el('b', {}, 'Terdaftar (contoh rekaan)'), el('p', {}, 'Tidak ada data yang disimpan atau dikirim.')),
      el('div', { class: 'row2' }, el('button', { class: 'btn', type: 'button', 'data-cm': 'wscancel', 'data-v': w.id }, 'Batalkan pendaftaran'),
        el('button', { class: 'btn yellow', type: 'button', 'data-cm': 'infoclose' }, 'Selesai')))]);
    return;
  }
  const inp = el('input', { class: 'txt', id: 'wName', type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', 'data-st': 'comm.wsName', value: C.wsName });
  showInfo('Daftar workshop', [el('div', { class: 'iterms' }, ...head,
    el('label', { class: 'fld', for: 'wName' }, 'Nama panggilan'), inp,
    C.wsErr ? el('p', { class: 'ferr', role: 'alert' }, C.wsErr) : document.createDocumentFragment(),
    el('p', { class: 'fine note' }, 'Simulasi. Tidak ada data yang disimpan atau dikirim.'),
    el('button', { class: 'btn yellow big', type: 'button', 'data-cm': 'wsreg', 'data-v': w.id }, 'Daftar'))]);
  inp.value = C.wsName;
}
const ferr = (j, k) => (j.err[k] ? el('p', { class: 'ferr', role: 'alert' }, j.err[k]) : document.createDocumentFragment());
function renderJoin() {
  const col = $('#joinCol'), j = S.comm.join; col.innerHTML = '';
  if (j.done) {
    col.append(el('h2', { id: 'gp4t' }, 'Terima kasih!'),
      el('div', { class: 'thanks' }, el('b', {}, `Selamat bergabung, ${j.done.name}!`),
        el('p', {}, 'Minatmu tercatat (simulasi, data tidak disimpan atau dikirim).'),
        el('div', { class: 'row2' }, el('button', { class: 'btn yellow', type: 'button', 'data-go': 'galeri' }, 'Lihat galeri karya'),
          el('button', { class: 'btn', type: 'button', 'data-go': 'discover' }, 'Kembali ke Beranda'))));
    return;
  }
  col.append(el('h2', { id: 'gp4t' }, 'Saya berminat'), el('p', { class: 'fine' }, 'Gabung gratis. Dapat kabar workshop dan karya baru.'),
    el('label', { class: 'fld', for: 'jName' }, 'Nama panggilan'),
    el('input', { class: 'txt', id: 'jName', type: 'text', maxlength: 24, autocomplete: 'off', spellcheck: 'false', 'data-st': 'comm.join.name', value: j.name }),
    ferr(j, 'name'),
    el('label', { class: 'fld', for: 'jMail' }, 'Alamat e-mail (contoh rekaan)'),
    el('input', { class: 'txt', id: 'jMail', type: 'text', inputmode: 'email', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'data-st': 'comm.join.email', value: j.email }),
    ferr(j, 'email'),
    el('p', { class: 'fld' }, 'Minatku'),
    el('div', { class: 'chips' }, D.MINAT.map(m => el('button', { class: 'chip', type: 'button', 'data-cm': 'minat', 'data-v': m.id, 'aria-pressed': j.minat.includes(m.id) ? 'true' : 'false' }, m.label))),
    ferr(j, 'minat'),
    el('button', { class: 'btn yellow big', type: 'button', 'data-cm': 'joinsend' }, 'Gabung gratis'));
  col.querySelectorAll('input').forEach(i => { i.value = stGet(i.dataset.st); });
}
function sendJoin() {
  const j = S.comm.join; j.err = {};
  if (!j.name.trim()) j.err.name = 'Isi nama panggilan dulu.';
  if (!EMAIL_RE.test(j.email.trim())) j.err.email = 'Format e-mail belum benar, contoh: nama@contoh.id';
  if (!j.minat.length) j.err.minat = 'Pilih minimal satu minat.';
  if (Object.keys(j.err).length) { renderJoin(); const f = j.err.name ? $('#jName') : j.err.email ? $('#jMail') : null; if (f) f.focus(); return; }
  j.done = { name: j.name.trim() }; j.email = ''; renderJoin(); keepPanel('#gp4');
  toast('Terkirim (simulasi). Tidak ada data yang disimpan.', false);
}
async function shareLink() {
  const url = location.href.split('#')[0];
  try { if (navigator.share) { await navigator.share({ title: 'Aksara Obinobi', text: 'Tulis namamu dalam aksara Obinobi', url }); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(url); toast('Tautan prototipe disalin', false); }
  catch (_) { toast('Tautan prototipe: ' + url, false); }
}
/* foto dari images/ (ekstensi toleran); bila tidak ada tampil bingkai placeholder berlabel */
function fotoBox(base, label, cls = '') {
  const box = el('div', { class: 'foto ' + cls }, el('span', { class: 'ph' }, label));
  const exts = D.IMAGES.ext || ['.jpg'], img = new Image(); img.alt = ''; img.decoding = 'async';
  let i = 0, cu = '';
  const next = () => { if (MOTIF_EXT[base] !== undefined) cu = MOTIF_EXT[base]; else if (i < exts.length) cu = exts[i++]; else return; img.src = base + cu; };
  img.onload = () => { MOTIF_EXT[base] = cu; box.classList.add('ada'); box.append(img); };
  img.onerror = () => { delete MOTIF_EXT[base]; next(); };
  next();
  return box;
}
let gbKey = '';
function buildGbBg() {                                                // aksara berserakan tone-on-tone: jarang, besar, tanpa zona kosong
  const vw = innerWidth, vh = innerHeight, key = vw + 'x' + vh; if (key === gbKey) return; gbKey = key;
  typedBg($('#gbBg'), { vw, vh, seed: 20270109, base: Math.max(86, vw / 9), tight: 1.45, zones: [] });
}
function keepPanel(sel) { const n = $(sel); if (n) requestAnimationFrame(() => n.scrollIntoView({ block: 'start' })); }
function renderCommunity() {
  const gab = cur.arg === 'gabung';
  $('#cm-galeri').hidden = gab; $('#cm-gabung').hidden = !gab;
  if (!gab) { renderGallery(false); return; }
  $('#btnIg').href = D.INSTAGRAM;
  buildGbBg();
  const ph = $('#gbPhoto'); if (!ph.firstChild) ph.append(fotoBox('images/komunitas-kegiatan', 'Foto kegiatan komunitas menyusul', 'wide'));
  renderWorkshops(); renderJoin(); renderQR($('#cmQr'), location.href.split('#')[0]);
}

/* ---------- ornamen tepi: parang (pita diagonal berbentuk S) atau tumpal (deret segitiga); nada rendah ---------- */
let ornSeq = 0;
function ornamen(kind) {
  const id = 'orn' + (++ornSeq), n = el('div', { class: 'orn orn-' + kind, 'aria-hidden': 'true' });
  n.innerHTML = kind === 'tumpal'
    ? `<svg width="100%" height="100%"><defs><pattern id="${id}" width="48" height="28" patternUnits="userSpaceOnUse"><path d="M0 28 L24 2 L48 28 Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M12 28 L24 12 L36 28 Z" fill="currentColor" opacity=".55"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/></svg>`
    : `<svg width="100%" height="100%"><defs><pattern id="${id}" width="72" height="72" patternUnits="userSpaceOnUse" patternTransform="rotate(-8)"><path d="M-6 54 C14 54 22 40 22 28 C22 14 34 6 50 6 C62 6 72 -4 78 -14" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M-6 90 C14 90 22 76 22 64 C22 50 34 42 50 42 C62 42 72 32 78 22" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="52" cy="58" r="4" fill="currentColor"/></pattern></defs><rect width="100%" height="100%" fill="url(#${id})"/></svg>`;
  return n;
}
function addOrnamen() {
  $('#s-license').append(ornamen('parang'));
  $('#s-collab').append(ornamen('parang'));
}

/* ---------- layar 17: collaborate ---------- */
const NEEDS = [...D.SERVICES.map(s => ({ id: s.id, title: s.title })), D.NEED_LICENSE];
function paintSvc() { $$('#svcList .svc').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.collab.need ? 'true' : 'false')); }
/* tiga contoh hasil: foto dari images/ bila ada (kolab-kemasan, kolab-merchandise, kolab-kartu-nama); bila tidak, mockup SVG buatan sendiri dari renderKomposisi */
function mockSVG(kind) {
  const g = (tata, warna) => ({ tataLetak: tata, ukuran: 1, bingkai: { aktif: false }, warnaAksara: warna, latar: { transparan: true }, rasio: '1:1' });
  const T = t => parseLatin(t), put = (t, tata, warna, x, y, w, h) => renderKomposisi(T(t), g(tata, warna), { w, h, pos: { x, y }, transparan: true, caption: false, watermark: false, rasioHW: h / w });
  let s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" role="img">';
  if (kind === 'kemasan') {
    s += '<rect width="400" height="400" fill="#f3e9ec"/><path d="M110 60 L120 52 L130 60 L140 52 L150 60 L160 52 L170 60 L180 52 L190 60 L200 52 L210 60 L220 52 L230 60 L240 52 L250 60 L260 52 L270 60 L280 52 L290 60 L290 340 Q290 356 274 356 L126 356 Q110 356 110 340 Z" fill="#5B0F3A" stroke="rgba(0,0,0,.25)" stroke-width="3"/>' +
      '<rect x="128" y="130" width="144" height="150" rx="10" fill="#c4295d"/>' + put('kopi', 'horizontal', '#FEF9D0', 134, 138, 132, 134) +
      '<rect x="128" y="296" width="144" height="8" rx="4" fill="#FEF9D0" opacity=".6"/><rect x="150" y="312" width="100" height="6" rx="3" fill="#FEF9D0" opacity=".35"/>';
  } else if (kind === 'merch') {
    s += '<rect width="400" height="400" fill="#f3e9ec"/><path d="M140 150 C140 40 260 40 260 150" fill="none" stroke="#c9b48e" stroke-width="14" stroke-linecap="round"/>' +
      '<path d="M96 130 L304 130 L318 360 L82 360 Z" fill="#e9dcc3" stroke="rgba(0,0,0,.25)" stroke-width="3" stroke-linejoin="round"/>' + put('bersama', 'horizontal', '#c4295d', 120, 190, 160, 120);
  } else {
    s += '<rect width="400" height="400" fill="#f3e9ec"/><rect x="62" y="108" width="276" height="170" rx="10" fill="rgba(0,0,0,.14)" transform="translate(8 10)"/>' +
      '<rect x="62" y="108" width="276" height="170" rx="10" fill="#fff" stroke="rgba(0,0,0,.2)" stroke-width="2"/><rect x="62" y="108" width="14" height="170" rx="4" fill="#c4295d"/>' +
      put('nama', 'horizontal', '#c4295d', 96, 126, 130, 90) + '<rect x="96" y="232" width="130" height="7" rx="3" fill="#251a1f" opacity=".5"/><rect x="96" y="248" width="90" height="6" rx="3" fill="#251a1f" opacity=".3"/>';
  }
  return s + '</svg>';
}
function mockTile(kind, base, cap) {
  const t = el('figure', { class: 'pf' }, el('div', { class: 'pfimg', html: mockSVG(kind) }), el('figcaption', {}, cap, el('span', { class: 'tagflat' }, 'contoh rekaan')));
  const exts = D.IMAGES.ext || ['.jpg'], img = new Image(); img.alt = cap; img.decoding = 'async'; let i = 0;
  const next = () => { if (i < exts.length) img.src = base + exts[i++]; };
  img.onload = () => { const box = $('.pfimg', t); box.innerHTML = ''; box.append(img); };
  img.onerror = next; next();
  return t;
}
function renderCollab() {
  const C = S.collab, list = $('#svcList'); list.innerHTML = '';
  D.SERVICES.forEach((s, i) => list.append(el('button', { class: 'svc', type: 'button', 'data-cm': 'svc', 'data-v': s.id, 'aria-pressed': C.need === s.id ? 'true' : 'false' },
    el('span', { class: 'num' }, i + 1), el('span', { class: 'sbody' }, el('b', {}, s.title), el('small', {}, s.desc)))));
  const fl = $('#cbFlow'); fl.innerHTML = ''; D.INQUIRY_FLOW.forEach((x, i) => fl.append(el('li', {}, el('span', { class: 'n' }, i + 1), x)));
  const bs = $('#cbBersama'); if (!bs.firstChild) bs.append(aks('bersama'));
  const pf = $('#pfGrid'); if (!pf.firstChild || !otFont) { pf.innerHTML = ''; pf.append(mockTile('kemasan', 'images/kolab-kemasan', 'Kemasan'), mockTile('merch', 'images/kolab-merchandise', 'Merchandise'), mockTile('kartu', 'images/kolab-kartu-nama', 'Kartu nama')); }
  fontRedraw(() => { if (cur.name === 'collaborate') { $('#pfGrid').innerHTML = ''; renderCollab(); } });
  const f = $('#cbForm'); f.innerHTML = '';
  if (C.done) {
    f.append(el('h2', {}, 'Kirim inquiry'),
      el('div', { class: 'thanks' }, el('b', {}, 'Inquiry terkirim (contoh rekaan)'),
        el('p', {}, 'Tidak ada data yang disimpan atau dikirim. Alur contoh berikutnya:'),
        el('ol', { class: 'flow' }, D.INQUIRY_FLOW.map(x => el('li', {}, x))),
        el('p', { class: 'fine' }, '(contoh alur)'),
        el('button', { class: 'btn', type: 'button', 'data-cm': 'cbagain' }, 'Isi inquiry baru')));
    return;
  }
  f.append(el('h2', {}, 'Kirim inquiry'),
    el('div', { class: 'fg2' },
      el('div', {}, el('label', { class: 'fld', for: 'cbBrand' }, 'Nama brand'),
        el('input', { class: 'txt', id: 'cbBrand', type: 'text', maxlength: 40, autocomplete: 'off', 'data-st': 'collab.brand' }), ferr(C, 'brand')),
      el('div', {}, el('label', { class: 'fld', for: 'cbContact' }, 'Nama kontak'),
        el('input', { class: 'txt', id: 'cbContact', type: 'text', maxlength: 40, autocomplete: 'off', 'data-st': 'collab.contact' }), ferr(C, 'contact'))),
    el('label', { class: 'fld', for: 'cbMail' }, 'Email (contoh rekaan)'),
    el('input', { class: 'txt', id: 'cbMail', type: 'text', inputmode: 'email', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false', 'data-st': 'collab.email' }), ferr(C, 'email'),
    el('label', { class: 'fld', for: 'cbNeed' }, 'Jenis kebutuhan'),
    el('select', { class: 'txt sel', id: 'cbNeed', 'data-st': 'collab.need' }, el('option', { value: '' }, 'Pilih jenis kebutuhan'), NEEDS.map(n => el('option', { value: n.id }, n.title))), ferr(C, 'need'),
    el('label', { class: 'fld', for: 'cbMsg' }, 'Pesan'),
    el('textarea', { class: 'txt area', id: 'cbMsg', rows: 3, maxlength: 400, 'data-st': 'collab.msg' }),
    el('button', { class: 'btn yellow big', id: 'cbSend', type: 'button', 'data-cm': 'cbsend' }, 'Kirim inquiry'));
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
    el('div', { class: 'lca' }, el('button', { class: 'linkbtn', type: 'button', 'data-cm': 'lterms', 'data-v': l.id }, 'Lihat ketentuan →')))));
  $('#lcDiff').textContent = D.LICENSE_DIFF;
  const ul = $('#rulesList'); ul.innerHTML = ''; D.USE_RULES.forEach(r => ul.append(el('li', {}, r)));
  $('#contactMail').textContent = D.CONTACT;
}
function renderInfoLicense(l) {
  showInfo('Ketentuan ' + l.title, [el('div', { class: 'iterms' },
    el('div', { class: 'lch' }, el('h3', {}, l.title), el('span', { class: 'badge' + (l.badgeOn ? ' on' : '') }, l.badge)),
    el('p', { class: 'muted' }, l.desc),
    el('ul', { class: 'urules dark' }, l.terms.map(t => el('li', {}, t))),
    el('p', { class: 'fine note' }, D.LICENSE_NOTE),
    el('button', { class: 'btn yellow', type: 'button', 'data-cm': 'laksi', 'data-v': l.id }, l.aksi.label))]);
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
    case 'reg': C.wsErr = ''; infoPushed = true; return go('komunitas', 'gabung', v);
    case 'wsreg': {
      if (!C.wsName.trim()) { C.wsErr = 'Isi nama panggilan dulu.'; return renderInfoWorkshop(D.WORKSHOPS.find(x => x.id === v)); }
      C.reg[v] = true; C.wsErr = ''; renderWorkshops(); return renderInfoWorkshop(D.WORKSHOPS.find(x => x.id === v));
    }
    case 'wscancel': C.reg[v] = false; renderWorkshops(); return renderInfoWorkshop(D.WORKSHOPS.find(x => x.id === v));
    case 'infoclose': return infoClose();
    case 'gnext': { const p = t.closest('.gp'), n = p && p.nextElementSibling; if (n && n.classList.contains('gp')) n.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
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
    case 'laksi': {
      const l = D.LICENSES.find(x => x.id === v); if (!l) return;
      if (l.aksi.go) return go(l.aksi.go);
      S.collab.need = l.aksi.need; S.collab.done = false; return go('collaborate');
    }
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
  stopUcap(true); clearGores();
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
  addOrnamen();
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

