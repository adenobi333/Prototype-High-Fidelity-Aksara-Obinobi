/* ==========================================================================
   script.js — Obinobi simulasi booth (Tahap 1: kerangka + layar 1–7)
   Tanpa build step. Bergantung pada data.js (konstanta OBI).
   ========================================================================== */
(() => {
  'use strict';
  const D = OBI;

  /* ---------- Util ---------- */
  // Teks Latin untuk tampilan: eee→è, euu→ê, ooo→ô; q (alat ketik glotal)→ʔ.
  const LATIN_MAP = { eee: 'è', Eee: 'È', euu: 'ê', Euu: 'Ê', ooo: 'ô', Ooo: 'Ô', q: 'ʔ', Q: 'ʔ' };
  const latin = s => s.replace(/eee|Eee|euu|Euu|ooo|Ooo|q|Q/g, m => LATIN_MAP[m]);
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);   // kapital hanya huruf pertama
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  function el(tag, props = {}, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v === true ? '' : v);
    }
    kids.flat().forEach(c => { if (c != null) e.append(c.nodeType ? c : document.createTextNode(c)); });
    return e;
  }
  // Elemen aksara: isi = ketikan Latin; aria-label = bacaan Latin
  const aks = (typed, cls = '') => el('span', { class: ('aks ' + cls).trim(), role: 'img', 'aria-label': latin(typed) }, typed);

  /* ---------- Data turunan ---------- */
  const ALL = [
    ...D.VOWELS.map(v => ({ ...v, kind: 'vokal', label: latin(v.typed) })),
    ...D.CONSONANTS.map(c => ({ ...c, kind: 'konsonan' }))
  ];
  const findLetter = id => ALL.find(l => l.typed === id);
  const soundText = l => {
    const [w1, w2] = l.words.map(w => `"${latin(w)}"`);
    return l.typed === 'q'
      ? `Bunyi /ʔ/ seperti pada akhir kata ${w1} dan ${w2}.`
      : `Bunyi /${l.ipa}/ seperti pada ${w1} dan ${w2}.`;
  };

  /* ---------- Status sesi (hanya di memori; hilang saat mulai ulang) ---------- */
  const fresh = () => ({
    text: 'Rani',            // dipakai layar 8–14 (Tahap 2–3)
    practice: null,          // latihan "kopi" dari tutorial
    focus: null,             // huruf dari "Tulis dengan huruf ini"
    exploreTab: 'konsonan',
    sel: { vokal: 'a', konsonan: 'k' },
    tableCase: 'kecil',
    tableSel: null
  });
  let S = fresh();
  window.OBI_STATE = () => S;   // untuk tahap berikutnya / debugging

  /* ---------- Router (hash) ---------- */
  const R = {
    standby:  { screen: 'awal',     nav: null },
    cerita:   { screen: 'awal',     nav: 'discover', scroll: '#cerita' },
    beranda:  { screen: 'beranda',  nav: 'discover' },
    huruf:    { screen: 'huruf',    nav: 'learn', sub: 'huruf',    render: () => renderExplorer() },
    tutorial: { screen: 'tutorial', nav: 'learn', sub: 'tutorial' },
    tabel:    { screen: 'tabel',    nav: 'learn', sub: 'tabel',    render: () => renderTabel() }
  };
  let cur = { name: 'standby', screen: 'awal' };

  const parse = () => {
    const p = (location.hash || '#/standby').replace(/^#\/?/, '').split('/');
    return { name: p[0] || 'standby', arg: p[1] ? decodeURIComponent(p[1]) : null };
  };
  function go(path) {
    if (location.hash === '#/' + path) route(); else location.hash = '#/' + path;
  }
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function route() {
    const { name, arg } = parse();
    let screen, nav = null, sub = null, scroll = null, render = null, title = 'Obinobi';

    if (name === 'huruf' && arg) {
      if (!findLetter(arg)) { go('huruf'); return; }
      screen = 'detail'; nav = 'learn'; sub = 'huruf'; render = () => renderDetail(arg);
    } else if (R[name]) {
      ({ screen, nav, sub, scroll, render } = { nav: null, sub: null, scroll: null, render: null, ...R[name] });
    } else if (D.SOON[name]) {
      screen = 'soon'; nav = D.SOON[name].nav; render = () => renderSoon(name);
    } else { location.replace('#/standby'); return; }

    cur = { name, arg, screen };
    $$('.screen').forEach(s => { s.hidden = s.dataset.screen !== screen; });
    document.body.dataset.route = name;
    if (render) render();
    setNav(screen === 'awal' && !scroll ? (spyInCerita ? 'discover' : null) : nav);
    renderSubnav(sub, nav);
    document.title = 'Obinobi · ' + name;
    syncHeaderHeight();

    if (scroll) {
      requestAnimationFrame(() => $(scroll).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }));
    } else {
      window.scrollTo(0, 0);
    }
    bump();
  }

  /* ---------- Header: nav + subnav ---------- */
  function buildNav() {
    const nav = $('#nav');
    D.NAV.forEach(n => nav.append(el('button', {
      class: 'pill' + (n.b2b ? ' b2b' : ''), type: 'button', 'data-nav': n.id, onclick: () => go(n.go)
    }, n.label)));
  }
  function setNav(id) {
    $$('#nav .pill').forEach(b => {
      if (b.dataset.nav === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
  }
  function renderSubnav(active, navId) {
    const box = $('#subnav');
    const items = D.SUBNAV[navId];
    if (!items || !active) { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    box.replaceChildren(...items.map(i => el('button', {
      class: 'pill small', type: 'button', onclick: () => go(i.go),
      ...(i.id === active ? { 'aria-current': 'page' } : {})
    }, i.label)));
  }
  function syncHeaderHeight() {
    document.documentElement.style.setProperty('--hh', $('#top').offsetHeight + 'px');
  }

  // Scroll spy: saat bagian Cerita terlihat di halaman awal, tab Discover menyala.
  let spyInCerita = false;
  function setupSpy() {
    const io = new IntersectionObserver(([e]) => {
      spyInCerita = e.isIntersecting;
      if (cur.screen === 'awal') setNav(spyInCerita ? 'discover' : null);
    }, { threshold: 0.45 });
    io.observe($('#cerita'));
  }

  /* ---------- Layar 4: Character explorer ---------- */
  function renderExplorer() {
    const tab = S.exploreTab;
    const list = ALL.filter(l => l.kind === tab);
    $$('#s-huruf .seg .pill').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));

    const sel = findLetter(S.sel[tab]) || list[0];
    $('#lgrid').replaceChildren(...list.map(l => el('button', {
      class: 'lcard', type: 'button', 'aria-pressed': String(l.typed === sel.typed),
      onclick: () => { S.sel[tab] = l.typed; renderExplorer(); }
    },
      aks(l.typed),
      el('b', {}, l.label),
      l.sub ? el('small', {}, l.sub) : null
    )));

    const w = sel.words[0];
    const title = sel.kind === 'vokal'
      ? `Huruf terpilih: ${sel.label}${sel.sub ? ' (' + sel.sub + ')' : ''}`
      : `Huruf terpilih: ${sel.label}`;
    $('#linfo').replaceChildren(
      aks(sel.typed, 'big-glyph'),
      el('div', {}, el('h3', {}, title), el('p', {}, soundText(sel))),
      el('div', { class: 'ex' }, aks(w), el('b', {}, latin(w))),
      el('button', { class: 'btn yellow', type: 'button', onclick: () => go('huruf/' + sel.typed) }, 'Lihat detail →')
    );
  }

  /* ---------- Layar 5: Detail huruf ---------- */
  const COMBO_CONS = ['p', 'b', 'm', 'k', 't', 'd', 'n', 's'];
  function renderDetail(id) {
    const l = findLetter(id);
    const group = ALL.filter(x => x.kind === l.kind);
    const i = group.findIndex(x => x.typed === id);
    const prev = group[(i - 1 + group.length) % group.length];
    const next = group[(i + 1) % group.length];
    S.sel[l.kind] = id; S.exploreTab = l.kind;

    const name = l.kind === 'vokal' ? l.name + (l.sub ? ` (${l.sub})` : '') : l.name;
    const syls = l.kind === 'konsonan'
      ? D.VOWELS.map(v => l.typed + v.typed)
      : COMBO_CONS.map(c => c + l.typed);

    $('#detail').replaceChildren(
      el('div', { class: 'bigcard' }, aks(l.typed), el('small', {}, `huruf ${l.label} · bunyi /${l.ipa}/`)),
      el('div', { class: 'right' },
        el('div', {}, el('h1', {}, `Huruf ${name}`), el('p', { class: 'sub' }, soundText(l))),
        el('h4', {}, 'Contoh kata'),
        el('div', { class: 'wordrow' }, l.words.map(w =>
          el('div', { class: 'wordcard' }, aks(w), el('b', {}, latin(w))))),
        el('h4', {}, l.kind === 'konsonan' ? 'Bentuk suku kata' : 'Bentuk bersama konsonan'),
        el('div', { class: 'syls' }, syls.map(t => el('div', { class: 'syl' }, aks(t), el('small', {}, latin(t))))),
        el('div', { class: 'row' },
          el('button', { class: 'btn', type: 'button', onclick: () => go('huruf') }, '← Kembali'),
          el('button', { class: 'btn yellow', type: 'button', onclick: () => { S.focus = l.typed; go('ketik'); } }, 'Tulis dengan huruf ini →')),
        el('div', { class: 'hint-row' }, 'Pindah ke huruf lain:',
          el('button', { class: 'pill small', type: 'button', 'aria-label': 'Huruf sebelumnya', onclick: () => go('huruf/' + prev.typed) }, `‹ ${prev.label.split(' ')[0]}`),
          el('button', { class: 'pill small', type: 'button', 'aria-label': 'Huruf berikutnya', onclick: () => go('huruf/' + next.typed) }, `${next.label.split(' ')[0]} ›`))
      )
    );
  }

  /* ---------- Layar 7: Tabel suku kata (dibangun dari kode, bukan manual) ---------- */
  function renderTabel() {
    const kapital = S.tableCase === 'kapital';
    const f = t => kapital ? cap(t) : t;
    $$('#s-tabel .seg .pill').forEach(b => b.setAttribute('aria-selected', String(b.dataset.case === S.tableCase)));

    const thead = el('thead', {}, el('tr', {},
      el('th', { scope: 'col' }, el('small', {}, 'konsonan + vokal')),
      D.VOWELS.map(v => el('th', { scope: 'col' }, aks(f(v.typed)), el('small', {}, latin(f(v.typed)))))));
    const tbody = el('tbody', {}, D.CONSONANTS.map(c => el('tr', {},
      el('th', { scope: 'row' }, aks(f(c.typed)), el('small', {}, c.label)),
      D.VOWELS.map(v => {
        const t = f(c.typed + v.typed);
        return el('td', {}, el('button', {
          class: 'cell', type: 'button', 'data-t': t, 'aria-selected': String(S.tableSel === t),
          'aria-label': latin(t), onclick: () => { S.tableSel = t; renderTabel(); }
        }, aks(t), el('small', {}, latin(t))));
      }))));
    const wrap = $('#twrap');
    const top = wrap.scrollTop, left = wrap.scrollLeft;
    wrap.replaceChildren(el('table', {}, thead, tbody));
    wrap.scrollTop = top; wrap.scrollLeft = left;

    $('#tstrip').replaceChildren(...(S.tableSel
      ? [aks(S.tableSel), el('b', {}, latin(S.tableSel)), el('span', { class: 'muted' }, `Diketik: ${S.tableSel}${/q/i.test(S.tableSel) ? ' (tombol glotal)' : ''}`)]
      : [el('span', { class: 'muted' }, 'Ketuk sebuah sel untuk melihat bunyi dan cara mengetiknya.')]));
  }

  /* ---------- Placeholder layar 8–18 ---------- */
  function renderSoon(name) {
    const m = D.SOON[name];
    $('#soonNo').textContent = `Layar ${String(m.n).padStart(2, '0')}`;
    $('#soonTitle').textContent = m.title;
    $('#soonStage').textContent = `Layar ini dibangun di Tahap ${m.stage}.`;
  }

  /* ---------- Mulai ulang & timer 60 detik ---------- */
  const idleParam = Number(new URLSearchParams(location.search).get('idle'));
  const IDLE_MS = (idleParam > 0 ? idleParam : 60) * 1000;
  let idleTimer;
  function bump() { clearTimeout(idleTimer); idleTimer = setTimeout(onIdle, IDLE_MS); }
  function onIdle() {
    const atStandbyTop = cur.name === 'standby' && window.scrollY < 10;
    if (!atStandbyTop) resetAll();
    bump();
  }
  function resetAll() {
    S = fresh();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    document.dispatchEvent(new CustomEvent('obi:reset'));
    go('standby');
    window.scrollTo(0, 0);
  }

  /* ---------- Event global ---------- */
  function wire() {
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-go]');
      if (b) {
        if (b.dataset.practice) S.practice = b.dataset.practice;
        go(b.dataset.go);
        return;
      }
      const tab = e.target.closest('[data-tab]');
      if (tab) { S.exploreTab = tab.dataset.tab; renderExplorer(); return; }
      const cs = e.target.closest('[data-case]');
      if (cs) { S.tableCase = cs.dataset.case; S.tableSel = null; renderTabel(); }
    });
    $('#btnReset').addEventListener('click', resetAll);
    ['pointerdown', 'touchstart', 'keydown', 'scroll', 'wheel'].forEach(ev =>
      addEventListener(ev, bump, { passive: true, capture: true }));
    addEventListener('hashchange', route);
    addEventListener('resize', syncHeaderHeight);
    addEventListener('orientationchange', () => setTimeout(syncHeaderHeight, 250));
  }

  /* ---------- Mulai ---------- */
  buildNav();
  wire();
  setupSpy();
  syncHeaderHeight();
  // Tunggu font siap supaya ligatur tidak berkedip; tetap lanjut kalau gagal.
  (document.fonts && document.fonts.load ? document.fonts.load('48px Obinobi', 'ooobi') : Promise.resolve())
    .catch(() => {}).finally(() => { route(); syncHeaderHeight(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(syncHeaderHeight);
})();
