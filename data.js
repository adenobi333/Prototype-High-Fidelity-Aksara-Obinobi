/* ==========================================================================
   data.js — data contoh untuk prototipe booth Obinobi (Revisi 2)
   String "typed" = huruf Latin yang DIKETIK; font Obinobi mengubahnya jadi aksara
   lewat ligatur liga + dlig (lihat README):
   - suku kata = konsonan + vokal tanpa spasi (ba, kha, nga, Sya)
   - eee = è (e taling), euu = ê (e pepet), ooo = ô (o terbuka)
   - q = alat mengetik GLOTAL (di tampilan Latin ditulis ʔ)
   - v = f, x = kh; kata kamus berhuruf q ditulis dengan kh/x
   ========================================================================== */

const OBI = {

  /* ---------- STANDBY: urutan aksara kuning yang berganti-ganti ----------
     "obinobi" → 3 nama → "obinobi" → 3 nama berikutnya → ulang.
     Ketikan berkapital awal; tampilan Latinnya otomatis: Ooobinooobi → Ôbinôbi.
     Variasi nama sengaja dibatasi (6 nama, boleh berulang). */
  STANDBY_SEQ: ['Ooobinooobi', 'Rani', 'Dini', 'Bayu', 'Ooobinooobi', 'Sari', 'Rafi', 'Nadia'],

  /* ---------- DISCOVER ---------- */
  DISCOVER: {
    title: 'Tulis namamu dalam aksara baru Indonesia',
    captions: [
      'Obinobi menulis bahasa Indonesia sesuai pelafalannya.',
      'Pelajari 23 konsonan dan 8 vokalnya, lalu tulis namamu.',
      'Pasang tulisanmu pada produk, pamerkan, dan ikut workshop.'
    ],
    cta: [
      { title: 'Pelajari',         desc: 'Lihat huruf dan bunyinya',        go: 'huruf' },
      { title: 'Kreasikan',        desc: 'Tulis namamu dengan papan ketik', go: 'ketik' },
      { title: 'Berkarya bersama', desc: 'Lihat karya dan ikut workshop',   go: 'komunitas' }
    ]
  },

  /* ---------- MENU (7 tahap) ---------- */
  MENU: [
    { id: 'discover',    label: 'Discover',    icon: 'eye',       go: 'discover' },
    { id: 'learn',       label: 'Learn',       icon: 'book',      children: [
        { id: 'sistem-tulis', label: 'Sistem tulis', go: 'sistem-tulis' },
        { id: 'huruf',        label: 'Huruf',        go: 'huruf' },
        { id: 'suku-kata',    label: 'Suku kata',    go: 'suku-kata' } ] },
    { id: 'create',      label: 'Create',      icon: 'pen',       go: 'ketik' },
    { id: 'shop',        label: 'Shop',        icon: 'bag',       go: 'katalog' },
    { id: 'komunitas',   label: 'Komunitas',   icon: 'people',    go: 'galeri' },
    { id: 'collaborate', label: 'Collaborate', icon: 'handshake', go: 'brand' },
    { id: 'license',     label: 'License',     icon: 'doc',       go: 'lisensi' }
  ],

  /* Ikon garis sederhana buatan sendiri (viewBox 24, stroke currentColor) */
  ICONS: {
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/>',
    pen: '<path d="M4 20l1-4L17 4l3 3L8 19l-4 1z"/><path d="M14.5 6.5l3 3"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.7.2 4.5 2.4 4.5 5.8"/>',
    handshake: '<path d="M2 8h3v8H2z"/><path d="M19 8h3v8h-3z"/><path d="M5 9l4-2 3 1.2L15 7l4 2v6l-4 2.5-3-1-2.5 1.5L5 15z"/><path d="M9 12l2.5 2M12 10.5l2.5 2.5"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    arrow: '<path d="M12 5v13M6 13l6 6 6-6"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>',
    soundOn: '<path d="M4 9.5v5h4l5 4v-13l-5 4z" /><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    soundOff: '<path d="M4 9.5v5h4l5 4v-13l-5 4z" /><path d="M17 9.5l5 5M22 9.5l-5 5"/>'
  },

  /* ---------- SISTEM TULIS (layar Learn bagian 1) ----------
     SUMBER: README.md + tiga PNG panduan.
     - Poin 1–3: README ("suku kata = konsonan + vokal", konsonan dapat berdiri sendiri)
       dan PNG panduan-1 (vokal berdiri sendiri, konsonan tunggal).
     - Poin 4 (vokal bertemu vokal): TIDAK ada di README/PNG. Penjelasan dari Ade
       (18 Des 2026): tidak ada aturan khusus; vokal yang bertemu vokal sebelumnya
       ditulis seperti vokal berdiri sendiri, bentuknya tidak berubah.
     - Poin 5 (kapital) dan 6 (spasi): dari brief Ade, bukan README. README hanya
       menyebut bahwa kapital memakai glyph berbeda.
     parts: pecahan ketikan; hl: bagian yang disorot. */
  RULES: [
    { n: 1, title: 'Konsonan dan vokal menyatu',
      text: 'Satu konsonan dan satu vokal menyatu menjadi satu suku kata. Vokal ditulis di atas konsonan.',
      parts: [{ t: 'bu' }, { t: 'nga' }], word: 'bunga' },
    { n: 2, title: 'Konsonan tanpa vokal',
      text: 'Konsonan yang tidak diikuti vokal memakai glyph konsonan tunggal.',
      parts: [{ t: 'a' }, { t: 'ngi' }, { t: 'n', hl: true }], word: 'angin' },
    { n: 3, title: 'Vokal berdiri sendiri',
      text: 'Vokal yang tidak didahului konsonan memakai glyph vokal.',
      parts: [{ t: 'a', hl: true }, { t: 'ngi' }, { t: 'n' }], word: 'angin' },
    { n: 4, title: 'Vokal bertemu vokal',
      text: 'Vokal yang bertemu vokal sebelumnya ditulis seperti vokal berdiri sendiri. Bentuknya tidak berubah.',
      parts: [{ t: 'pa' }, { t: 'n' }, { t: 'ta' }, { t: 'i', hl: true }], word: 'pantai' },
    { n: 5, title: 'Huruf kapital',
      text: 'Kapital dipakai di awal kalimat dan untuk nama orang atau tempat.',
      examples: [{ word: 'Rani', note: 'nama orang' }, { word: 'Surabaya', note: 'nama tempat' }] },
    { n: 6, title: 'Spasi',
      text: 'Kata dipisahkan dengan spasi.',
      word: 'bunga angin' }
  ],

  /* ---------- SUARA ----------
     playSound(key) mencari audio/{key}.mp3 lebih dulu. key = ketikan huruf kecil:
     konsonan tunggal "k", vokal "a", "keee", suku kata "nga", glotal "qa".
     Versi kapital memakai file yang sama. Bila file tidak ada → suara sintetis. */
  AUDIO: { dir: 'audio/', ext: '.mp3' },

  /* Layar yang dibangun di tahap berikutnya (placeholder) */
  SOON: {
    ketik:        { n: 8,  title: 'Papan ketik dan hasil', stage: 'create',      stageLabel: 'Create' },
    gaya:         { n: 9,  title: 'Pilih gaya',            stage: 'create',      stageLabel: 'Create' },
    hasil:        { n: 10, title: 'Hasil akhir',           stage: 'create',      stageLabel: 'Create' },
    katalog:      { n: 11, title: 'Katalog produk',        stage: 'shop',        stageLabel: 'Shop' },
    personalisasi:{ n: 12, title: 'Personalisasi produk',  stage: 'shop',        stageLabel: 'Shop' },
    pesanan:      { n: 13, title: 'Ringkasan pesanan',     stage: 'shop',        stageLabel: 'Shop' },
    konfirmasi:   { n: 14, title: 'Konfirmasi pesanan',    stage: 'shop',        stageLabel: 'Shop' },
    galeri:       { n: 15, title: 'Galeri karya',          stage: 'komunitas',   stageLabel: 'Komunitas' },
    komunitas:    { n: 16, title: 'Gabung komunitas',      stage: 'komunitas',   stageLabel: 'Komunitas' },
    brand:        { n: 17, title: 'Untuk brand',           stage: 'collaborate', stageLabel: 'Collaborate' },
    lisensi:      { n: 18, title: 'Lisensi',               stage: 'license',     stageLabel: 'License' }
  },

  /* ---------- Delapan vokal ----------
     KATA CONTOH: pelafalannya perlu kuhitung ulang (validasi linguistik). */
  VOWELS: [
    { typed: 'a',   ipa: 'a', name: 'A',            words: ['ayam', 'sama'] },
    { typed: 'i',   ipa: 'i', name: 'I',            words: ['ikan', 'kita'] },
    { typed: 'u',   ipa: 'u', name: 'U',            words: ['ular', 'buku'] },
    { typed: 'o',   ipa: 'o', name: 'O',            words: ['komodo', 'toko'] },
    { typed: 'e',   ipa: 'e', name: 'E',            words: ['lele', 'sate'] },
    { typed: 'eee', ipa: 'ɛ', name: 'È', sub: 'e taling',  words: ['kaleeeng', 'beeebeeeq'] },
    { typed: 'euu', ipa: 'ə', name: 'Ê', sub: 'e pepet',   words: ['seuumut', 'euumpat'] },
    { typed: 'ooo', ipa: 'ɔ', name: 'Ô', sub: 'o terbuka', words: ['kooodooooq', 'ooobat'] }
  ],

  /* ---------- 23 konsonan ----------
     label = keterangan pada kartu/tombol. KATA CONTOH: pelafalan perlu kuhitung ulang.
     Glotal (q) = bunyi /ʔ/ di akhir kata seperti "bapak", "tidak". */
  CONSONANTS: [
    { typed: 'p',  label: 'p',          name: 'P',  ipa: 'p',  words: ['pagi', 'sapu'] },
    { typed: 'b',  label: 'b',          name: 'B',  ipa: 'b',  words: ['buku', 'baju'] },
    { typed: 'm',  label: 'm',          name: 'M',  ipa: 'm',  words: ['mata', 'muka'] },
    { typed: 'k',  label: 'k',          name: 'K',  ipa: 'k',  words: ['kopi', 'kaca'] },
    { typed: 'kh', label: 'kh / x / q', name: 'KH', ipa: 'x',  words: ['khas', 'akhir'] },
    { typed: 'g',  label: 'g',          name: 'G',  ipa: 'g',  words: ['gigi', 'gula'] },
    { typed: 'ng', label: 'ng',         name: 'NG', ipa: 'ŋ',  words: ['bunga', 'angin'] },
    { typed: 't',  label: 't',          name: 'T',  ipa: 't',  words: ['tiga', 'batu'] },
    { typed: 'd',  label: 'd',          name: 'D',  ipa: 'd',  words: ['dua', 'dada'] },
    { typed: 'n',  label: 'n',          name: 'N',  ipa: 'n',  words: ['nasi', 'mana'] },
    { typed: 'c',  label: 'c',          name: 'C',  ipa: 'tʃ', words: ['cinta', 'cuci'] },
    { typed: 'j',  label: 'j',          name: 'J',  ipa: 'dʒ', words: ['jari', 'jalan'] },
    { typed: 'ny', label: 'ny',         name: 'NY', ipa: 'ɲ',  words: ['nyala', 'bunyi'] },
    { typed: 's',  label: 's',          name: 'S',  ipa: 's',  words: ['susu', 'sapi'] },
    { typed: 'sy', label: 'sy',         name: 'SY', ipa: 'ʃ',  words: ['syukur', 'masyarakat'] },
    { typed: 'z',  label: 'z',          name: 'Z',  ipa: 'z',  words: ['zaman', 'azan'] },
    { typed: 'h',  label: 'h',          name: 'H',  ipa: 'h',  words: ['hari', 'rumah'] },
    { typed: 'l',  label: 'l',          name: 'L',  ipa: 'l',  words: ['lagu', 'malam'] },
    { typed: 'w',  label: 'w',          name: 'W',  ipa: 'w',  words: ['waktu', 'sawah'] },
    { typed: 'r',  label: 'r',          name: 'R',  ipa: 'r',  words: ['roti', 'rasa'] },
    { typed: 'y',  label: 'y',          name: 'Y',  ipa: 'j',  words: ['payung', 'yoyo'] },
    { typed: 'f',  label: 'f / v',      name: 'F',  ipa: 'f',  words: ['foto', 'fajar'] },
    { typed: 'q',  label: 'glotal',     name: 'Glotal', ipa: 'ʔ', words: ['bapaq', 'tidaq'] }
  ]
};
