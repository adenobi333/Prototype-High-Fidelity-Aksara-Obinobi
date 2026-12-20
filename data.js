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
     "Ôbinôbi" ditulis DUA BARIS (Ôbi / nôbi): \n hanya pemecah baris tampilan, tidak ikut ke teks Latin.
     Variasi nama sengaja dibatasi (6 nama, boleh berulang). */
  STANDBY_SEQ: ['Ooobi\nnooobi', 'Rani', 'Dini', 'Bayu', 'Ooobi\nnooobi', 'Sari', 'Rafi', 'Nadia'],

  /* ---------- BERANDA ----------
     Satu elemen teks (dua baris) dipakai di Standby dan Beranda; ia bergeser mengikuti gulir. */
  DISCOVER: {
    eyebrow: 'Beranda',
    lines: ['Tulis namamu dalam', 'aksara baru Indonesia'],
    /* BUTUH KONFIRMASI ADE: teks contoh yang "diketik" mengikuti gulir; bisa diedit bebas. */
    text: 'Obinobi adalah aksara alternatif untuk menulis bahasa Indonesia. Setiap huruf disusun mengikuti cara kita melafalkannya, bukan mengikuti ejaan. Konsonan menjadi tubuh, vokal menjadi mahkota, lalu keduanya menyatu menjadi satu suku kata. Kamu tidak perlu menghafal apa pun dulu: ketik namamu di papan ketik dan lihat bagaimana bunyinya berubah menjadi bentuk. Dari situ, aksara ini bisa kamu pelajari, kamu pakai pada karya dan produk, atau kamu kembangkan bersama kami.',
    main: { title: 'Coba tulis namamu →', go: 'create' },
    cta: [
      { title: 'Pelajari',         desc: 'Lihat huruf dan bunyinya',        go: 'huruf' },
      { title: 'Kreasikan',        desc: 'Tulis namamu dengan papan ketik', go: 'create' },
      { title: 'Berkarya bersama', desc: 'Lihat karya dan ikut workshop',   go: 'gabung' }
    ]
  },

  /* ---------- MENU (urutan Revisi 1) ----------
     Rute hash tetap memakai nama lama (discover, learn, create, shop, ...); hanya label yang berbahasa Indonesia.
     sep = keterangan kecil (bukan tombol) sebelum item di bawahnya. */
  MENU: [
    { id: 'discover',    label: 'Beranda',   icon: 'eye',       go: 'discover' },
    { id: 'learn',       label: 'Pelajari',  icon: 'book',      children: [
        { id: 'sistem-tulis', label: 'Sistem tulis', go: 'sistem-tulis' },
        { id: 'huruf',        label: 'Huruf',        go: 'huruf' },
        { id: 'suku-kata',    label: 'Suku kata',    go: 'suku-kata' } ] },
    { id: 'create',      label: 'Kreasikan', icon: 'pen',       go: 'create' },
    { id: 'shop',        label: 'Toko',      icon: 'bag',       go: 'shop' },
    { id: 'komunitas',   label: 'Komunitas', icon: 'people',    children: [
        { id: 'galeri',       label: 'Galeri karya',      go: 'galeri' },
        { id: 'gabung',       label: 'Gabung komunitas',  go: 'gabung' } ] },
    { sep: 'Untuk brand' },
    { id: 'license',     label: 'Lisensi',    icon: 'doc',       go: 'license' },
    { id: 'collaborate', label: 'Kolaborasi', icon: 'handshake', go: 'collaborate' }
  ],

  /* Ikon garis sederhana buatan sendiri (viewBox 24, stroke currentColor) */
  ICONS: {
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    book: '<path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z"/><path d="M12 6.5v13"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/><circle cx="12" cy="15.5" r="1"/>',
    pen: '<path d="M4 20l1-4L17 4l3 3L8 19l-4 1z"/><path d="M14.5 6.5l3 3"/>',
    bag: '<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
    people: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.7.2 4.5 2.4 4.5 5.8"/>',
    handshake: '<path d="M2 8h3v8H2z"/><path d="M19 8h3v8h-3z"/><path d="M5 9l4-2 3 1.2L15 7l4 2v6l-4 2.5-3-1-2.5 1.5L5 15z"/><path d="M9 12l2.5 2M12 10.5l2.5 2.5"/>',
    doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    heart: '<path d="M12 20.5S3.5 15 3.5 8.9A4.4 4.4 0 0 1 12 7.2a4.4 4.4 0 0 1 8.5 1.7C20.5 15 12 20.5 12 20.5z"/>',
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
      text: 'Konsonan + vokal menyatu jadi satu suku kata. Vokal ditulis di atas konsonan.',
      parts: [{ t: 'p' }, { t: 'a' }], word: 'pa' },
    { n: 2, title: 'Konsonan tanpa vokal',
      text: 'Konsonan yang tidak diikuti vokal memakai glyph konsonan tunggal.',
      parts: [{ t: 'ma' }, { t: 'ka' }, { t: 'n', hl: true }], word: 'makan' },
    { n: 3, title: 'Vokal berdiri sendiri',
      text: 'Vokal yang tidak didahului konsonan memakai glyph vokal.',
      parts: [{ t: 'i', hl: true }, { t: 'bu' }], word: 'ibu' },
    { n: 4, title: 'Vokal bertemu vokal',
      text: 'Vokal yang didahului vokal tampil sebagai vokal mandiri dan tidak menyatu dengan konsonan.',
      letters: ['p', 'a', 'n', 't', 'a', 'i'],
      groups: [{ t: 'pa', hl: true }, { t: 'n' }, { t: 'ta', hl: true }, { t: 'i', solo: true }],
      legend: [{ cls: 'hl', txt: 'menyatu' }, { cls: 'solo', txt: 'vokal mandiri' }],
      word: 'pantai' },
    { n: 5, title: 'Huruf kapital',
      text: 'Kapital dipakai di awal kalimat dan untuk nama orang atau tempat.',
      examples: [{ word: 'Rani', note: 'nama orang' }, { word: 'Surabaya', note: 'nama tempat' }, { word: 'BNI', note: 'singkatan' }],
      note: 'Untuk singkatan, kunci mode Kapital (ketuk dua kali). Setiap vokal kapital tampil mandiri dan tidak melebur.' },
    { n: 6, title: 'Spasi',
      text: 'Kata dipisahkan dengan spasi.',
      word: 'bunga angin',
      compare: [
        { word: 'makan apel',  label: 'Benar',  note: 'dengan spasi: n tetap mati, a mandiri', ok: true },
        { word: 'makanapel',   label: 'Keliru', note: 'tanpa spasi: n melebur dengan a menjadi "na"' } ],
      note: 'Konsonan mati di akhir kata akan melebur dengan vokal awal kata berikutnya bila tidak diberi spasi. Beri spasi agar kata terpisah.' }
  ],

  /* ---------- NAMA FILE GAMBAR (folder images/) ----------
     Diagram artikulasi: images/mulut-1.svg .. mulut-6.svg dan images/aksara-1.svg .. aksara-6.svg (viewBox -230 0 1196 915).
     Motif: tiga file .jpg di bawah. Bila file belum ada, tampil bingkai kosong (tanpa teks). */
  IMAGES: {
    diagramDir: 'images/',
    diagramAspect: '1196 / 915',
    /* Ekstensi dicoba berurutan (GitHub Pages membedakan huruf besar/kecil). */
    ext: ['.jpg', '.jpeg', '.JPG', '.JPEG', '.png', '.PNG', '.webp'],
    motif: [
      { base: 'images/motif-songket-limar-palembang', cap: 'Motif songket selendang limar, Palembang' },
      { base: 'images/motif-ukiran-upuleru-maluku',   cap: 'Motif ukiran kayu arca leluhur Upuleru, Maluku' },
      { base: 'images/motif-wayang-kulit-jawa',       cap: 'Motif wayang kulit, Jawa' }
    ]
  },

  /* ---------- CERITA OBINOBI (dua panel) ----------
     BUTUH KONFIRMASI ADE: teks contoh di bawah bisa diedit di sini. */
  CERITA: {
    eyebrow: 'Beranda',
    title: 'Cerita Obinobi',
    p1: {
      tag: 'Bunyi',
      lead: 'Obinobi adalah aksara alternatif untuk menulis bahasa Indonesia, disusun mengikuti cara kita melafalkannya.',
      body: [
        'Alfabet Latin tidak selalu menuliskan apa yang kita ucapkan. Huruf e, misalnya, bisa dibaca tiga cara. Obinobi bertanya: bagaimana kalau bentuk huruf mengikuti bagian mulut yang bekerja saat bunyi itu lahir?',
        'Prinsip ini sejalan dengan Hangul, yang bentuknya terinspirasi organ bicara. Obinobi hanya mengambil gagasan itu sebagai inspirasi. Bentuknya bukan gambar benda (piktogram).'
      ],
      stats: [{ n: '23', l: 'konsonan' }, { n: '8', l: 'vokal' }],
      statNote: 'berbasis pelafalan',
      diagramNote: 'Diagram disederhanakan. Huruf y dan w ada di depan mulut karena gerakannya melibatkan rahang dan bibir. Huruf s, sy, z ada di lidah bagian depan: lidah tidak menutup rongga mulut saat bunyinya keluar.'
    },
    p2: {
      tag: 'Rupa',
      title: 'Tubuh dan mahkota',
      text: 'Setiap konsonan adalah tubuh, setiap vokal adalah mahkota. Keduanya menyatu menjadi satu suku kata. Ornamennya berakar pada motif nusantara.',
      close: 'Obinobi bukan pengganti alfabet Latin, melainkan ruang bermain untuk melihat bahasa kita dengan cara baru.',
      cta: 'Pelajari huruf →'
    }
  },

  /* Enam pose diagram artikulasi (urutan tetap). Berkas: mulut-N.svg + aksara-N.svg */
  POSES: [
    { nama: 'Bibir tertutup',                   huruf: 'm, p, b' },
    { nama: 'Lidah ke gigi atas',               huruf: 'n, t, d' },
    { nama: 'Lidah ke langit-langit depan',     huruf: 'r, l' },
    { nama: 'Lidah ke langit-langit tengah',    huruf: 'c, j, ny' },
    { nama: 'Lidah ke langit-langit belakang',  huruf: 'g, k, kh, ng' },
    { nama: 'Rongga terbuka',                   huruf: 's, sy, z, f, w, y, h, glotal' }
  ],

  /* ---------- AKSEN HIAS (aksenSudut) ----------
     Daftar suku kata (harus ada di BG_INK) yang dipakai sebagai hiasan besar di tepi halaman. Posisi, ukuran (20–40% tinggi layar),
     rotasi, dan warna dihitung otomatis per halaman dengan seed tetap; hanya glyph yang diatur di sini. */
  AKSEN: {
    cerita:     ['ka', 'ng' + 'a', 'su', 'ma', 'ba', 'nya', 'ti', 'ra', 'ja', 'we'],
    sistem:     ['pa', 'ta', 'ni', 'ko', 'la', 'sya', 'bu', 'ge'],
    huruf:      ['ha', 'ci', 'ru', 'mo', 'da', 'zu', 'fa', 'ye'],
    suku:       ['ga', 'ki', 'tu', 'na', 'ya', 'lo', 'se', 'ca'],
    komunitas:  ['ma', 'ki', 'sa', 'ba', 'ju', 'ra', 'ta', 'we'],
    lisensi:    ['bi', 'sya', 'ko', 'na', 'pe', 'ha', 'ti', 'lu'],
    kolaborasi: ['sa', 'kha', 'ma', 'ja', 'bu', 'ri', 'ga', 'po'],
    toko:       ['ba', 'ju', 'ka', 'si', 'mo', 'ta', 'ne', 'ya']
  },

  /* ---------- SUARA ----------
     playSound(key) mencari audio/{key}.mp3 lebih dulu. key = ketikan huruf kecil:
     konsonan tunggal "k", vokal "a", "keee", suku kata "nga", glotal "qa".
     Versi kapital memakai file yang sama. Bila file tidak ada → suara sintetis. */
  AUDIO: { dir: 'audio/', ext: '.mp3' },

  /* ---------- Delapan vokal ----------
     KATA CONTOH: pelafalannya perlu kuhitung ulang (validasi linguistik). */
  VOWELS: [
    { typed: 'a',   ipa: 'a', name: 'A',            words: ['ayam', 'sama'], eja: ['ayam', 'sama'] },
    { typed: 'i',   ipa: 'i', name: 'I',            words: ['ikan', 'kita'], eja: ['ikan', 'kita'] },
    { typed: 'u',   ipa: 'u', name: 'U',            words: ['ular', 'buku'], eja: ['ular', 'buku'] },
    { typed: 'o',   ipa: 'o', name: 'O',            words: ['komodo', 'toko'], eja: ['komodo', 'toko'] },
    { typed: 'e',   ipa: 'e', name: 'E',            words: ['lele', 'sate'], eja: ['lele', 'sate'] },
    { typed: 'eee', ipa: 'ɛ', name: 'È', sub: 'e taling',  words: ['kaleeeng', 'beeebeeeq'], eja: ['kaleng', 'bebek'] },
    { typed: 'euu', ipa: 'ə', name: 'Ê', sub: 'e pepet',   words: ['seuumut', 'euumpat'], eja: ['semut', 'empat'] },
    { typed: 'ooo', ipa: 'ɔ', name: 'Ô', sub: 'o terbuka', words: ['kooodoooq', 'ooobat'], eja: ['kodok', 'obat'] }
  ],

  /* ---------- 23 konsonan ----------
     label = keterangan pada kartu/tombol. KATA CONTOH: pelafalan perlu kuhitung ulang.
     Glotal (q) = bunyi /ʔ/ di akhir kata seperti "bapak", "tidak". */
  CONSONANTS: [
    { typed: 'p',  label: 'p',          name: 'P',  ipa: 'p',  words: ['pagi', 'sapu'], eja: ['pagi', 'sapu'] },
    { typed: 'b',  label: 'b',          name: 'B',  ipa: 'b',  words: ['buku', 'baju'], eja: ['buku', 'baju'] },
    { typed: 'm',  label: 'm',          name: 'M',  ipa: 'm',  words: ['mata', 'muka'], eja: ['mata', 'muka'] },
    { typed: 'k',  label: 'k',          name: 'K',  ipa: 'k',  words: ['kopi', 'kaca'], eja: ['kopi', 'kaca'] },
    { typed: 'kh', label: 'kh / x / q', name: 'KH', ipa: 'x',  words: ['khas', 'akhir'], eja: ['khas', 'akhir'] },
    { typed: 'g',  label: 'g',          name: 'G',  ipa: 'g',  words: ['gigi', 'gula'], eja: ['gigi', 'gula'] },
    { typed: 'ng', label: 'ng',         name: 'NG', ipa: 'ŋ',  words: ['bunga', 'angin'], eja: ['bunga', 'angin'] },
    { typed: 't',  label: 't',          name: 'T',  ipa: 't',  words: ['tiga', 'batu'], eja: ['tiga', 'batu'] },
    { typed: 'd',  label: 'd',          name: 'D',  ipa: 'd',  words: ['dua', 'dada'], eja: ['dua', 'dada'] },
    { typed: 'n',  label: 'n',          name: 'N',  ipa: 'n',  words: ['nasi', 'mana'], eja: ['nasi', 'mana'] },
    { typed: 'c',  label: 'c',          name: 'C',  ipa: 'tʃ', words: ['cinta', 'cuci'], eja: ['cinta', 'cuci'] },
    { typed: 'j',  label: 'j',          name: 'J',  ipa: 'dʒ', words: ['jari', 'jalan'], eja: ['jari', 'jalan'] },
    { typed: 'ny', label: 'ny',         name: 'NY', ipa: 'ɲ',  words: ['nyala', 'bunyi'], eja: ['nyala', 'bunyi'] },
    { typed: 's',  label: 's',          name: 'S',  ipa: 's',  words: ['susu', 'sapi'], eja: ['susu', 'sapi'] },
    { typed: 'sy', label: 'sy',         name: 'SY', ipa: 'ʃ',  words: ['syukur', 'masyarakat'], eja: ['syukur', 'masyarakat'] },
    { typed: 'z',  label: 'z',          name: 'Z',  ipa: 'z',  words: ['zaman', 'azan'], eja: ['zaman', 'azan'] },
    { typed: 'h',  label: 'h',          name: 'H',  ipa: 'h',  words: ['hari', 'rumah'], eja: ['hari', 'rumah'] },
    { typed: 'l',  label: 'l',          name: 'L',  ipa: 'l',  words: ['lagu', 'malam'], eja: ['lagu', 'malam'] },
    { typed: 'w',  label: 'w',          name: 'W',  ipa: 'w',  words: ['waktu', 'sawah'], eja: ['waktu', 'sawah'] },
    { typed: 'r',  label: 'r',          name: 'R',  ipa: 'r',  words: ['roti', 'rasa'], eja: ['roti', 'rasa'] },
    { typed: 'y',  label: 'y',          name: 'Y',  ipa: 'j',  words: ['payung', 'yoyo'], eja: ['payung', 'yoyo'] },
    { typed: 'f',  label: 'f / v',      name: 'F',  ipa: 'f',  words: ['foto', 'fajar'], eja: ['foto', 'fajar'] },
    { typed: 'q',  label: 'glotal',     name: 'Glotal', ipa: 'ʔ', words: ['bapaq', 'tidaq'], eja: ['bapak', 'tidak'] }
  ],

  /* ==========================================================================
     CREATE — papan ketik (layar 8). Tata letak mengikuti low-fi (halaman 14).
     typed = string Latin yang DIKETIK (pemetaan v19 + README):
       è = eee, ê = euu, ô = ooo, glotal = q, kh / x / q = kh (x dan v otomatis sama dengan kh / f).
     lat = keterangan Latin kecil pada tombol.
     ========================================================================== */
  /* crown = pusat vertikal MAHKOTA aksara vokal (em, dihitung dari tepi atas kotak line-height 1), diukur dari bentuk tinta font.
     Dipakai tombol vokal (hanya mahkota) dan gelembung pratinjau. */
  KEYS: [
    [ { t: 'i', ch: 0.15, crown: -0.08, lat: 'i' }, { t: 'euu', ch: 0.17, crown: -0.09, lat: 'ê e pepet' }, { t: 'e', ch: 0.155, crown: -0.082, lat: 'e' }, { t: 'eee', ch: 0.15, crown: -0.08, lat: 'è e taling' },
      { t: 'a', ch: 0.15, crown: -0.08, lat: 'a' }, { t: 'ooo', ch: 0.18, crown: -0.085, lat: 'ô o terbuka' }, { t: 'o', ch: 0.18, crown: -0.085, lat: 'o' }, { t: 'u', ch: 0.18, crown: -0.085, lat: 'u' } ],
    [ { t: 'd', lat: 'd' }, { t: 't', lat: 't' }, { t: 'n', lat: 'n' }, { t: 'ng', lat: 'ng' },
      { t: 'k', lat: 'k' }, { t: 'kh', lat: 'kh / x / q' }, { t: 'g', lat: 'g' }, { t: 'q', lat: 'glotal' } ],
    [ { t: 'f', lat: 'f / v' }, { t: 's', lat: 's' }, { t: 'sy', lat: 'sy' }, { t: 'z', lat: 'z' },
      { t: 'j', lat: 'j' }, { t: 'c', lat: 'c' }, { t: 'ny', lat: 'ny' }, { t: 'h', lat: 'h' } ],
    [ { t: 'w', lat: 'w' }, { t: 'y', lat: 'y' }, { t: 'b', lat: 'b' }, { t: 'p', lat: 'p' },
      { t: 'm', lat: 'm' }, { t: 'l', lat: 'l' }, { t: 'r', lat: 'r' } ]
  ],
  /* Papan angka dan tanda baca (tombol "123").
     BUTUH KONFIRMASI ADE: README menyebut angka 0–9 dan tanda baca . , : ; ? ! ( ) / \ ' " tersedia di font,
     jadi tombol ini memakai glyph font. "-" yang diminta di brief TIDAK ada di font (glyph kosong) sehingga tidak dipakai. */
  KEYS_NUM: [
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
    ['.', ',', '?', '!', ':', ';', '(', ')', '/', "'", '"']
  ],
  MAXLEN: 150,

  /* Saran kata. Ejaan = ejaan Latin Obinobi: ê = e pepet, è = e taling, ô = o terbuka; kata berakhiran k ditulis dengan k biasa
     (pengguna memilih k atau glotal sendiri); hanya kôdôʔ dan bèbèʔ yang memakai glotal. WORDS_EJA = ejaan biasa, hanya untuk uji ?uji=1.
     BUTUH KONFIRMASI ADE: pilihan ê / è / ô pada kata baru (daftar kata yang ragu ada di laporan). */
  SUGGEST_DEFAULT: ['kopi', 'pagi', 'rumah', 'nama'],
  POPULER: ['kopi', 'pagi', 'rumah', 'nama', 'makan', 'cinta', 'bunga', 'sahabat', 'bahagia', 'sêlamat',
            'hujan', 'laut', 'malam', 'buku', 'mimpi', 'sênyum', 'ibu', 'bapak', 'sayang', 'aksara'],
  WORDS: ['kopi', 'pagi', 'rumah', 'nama', 'sahabat', 'sêlamat', 'malam', 'siang', 'sore', 'makan', 'minum', 'bunga',
          'angin', 'hujan', 'cinta', 'bahagia', 'sênyum', 'rindu', 'harapan', 'mimpi', 'laut', 'gunung', 'langit',
          'bintang', 'bulan', 'matahari', 'kota', 'desa', 'jalan', 'buku', 'karya', 'aksara', 'bahasa', 'têman',
          'kêluarga', 'ibu', 'hati', 'warna', 'tulis', 'baca', 'bêlajar', 'damai', 'sayang', 'nusantara', 'sêmangat',
          'indonesia', 'bapak', 'anak', 'tidak', 'banyak', 'ênak', 'kakak', 'kotak', 'cantik', 'baik', 'naik', 'kaki',
          'tangan', 'sêkolah', 'dêngan', 'bêsar', 'kêcil', 'pêrgi', 'mênari', 'nêgara', 'pêmuda', 'tênang', 'sêdih',
          'sênang', 'sêmua', 'kêmbali', 'mêmbaca', 'hêbat', 'lêbih', 'bêlum', 'têrima', 'dêkat', 'jêlas', 'pêrahu',
          'kêtupat', 'sêmut', 'êmpat', 'êmas', 'bêbas', 'bêrani', 'têrbang', 'sêlalu', 'têtangga', 'pêlangi', 'mêrah',
          'kêmarin', 'sêperti', 'têlur', 'pêsan', 'mêrêka', 'sêtiap', 'sêbuah', 'bêrsama', 'kêrja', 'têrang', 'mêlati',
          'pêlan', 'bênar', 'sêgera', 'pêduli', 'mèja', 'tèh', 'kalèng', 'bèbèk', 'bèli', 'nènèk', 'ôbat', 'môtôr',
          'bôtôl', 'ôrang', 'tômat', 'dôktêr', 'bôm', 'pôs', 'sôp', 'kôdôk', 'roti', 'toko', 'bola', 'topi', 'sate',
          'lele', 'sambal', 'mata', 'muka', 'tiga', 'dua', 'nasi', 'sapi', 'susu', 'tari', 'lagu', 'rasa', 'cuci',
          'jari', 'malas', 'gula', 'gigi', 'baju', 'batu', 'dada', 'foto', 'fajar', 'zaman', 'azan', 'payung', 'yoyo',
          'sawah', 'waktu', 'hari', 'syukur', 'masyarakat', 'khas', 'akhir', 'bunyi', 'nyala', 'Rani', 'Dini', 'Bayu',
          'Sari', 'Rafi', 'Nadia', 'Èko', 'Tika', 'Wira', 'Ade', 'Budi', 'Siti', 'Agus', 'Dêwi', 'Putri', 'Dimas',
          'Rina', 'Doni', 'Nina', 'Lina', 'Joko', 'Wati', 'Fajar', 'Citra', 'Dian', 'Hana', 'Indra', 'Kirana', 'Laras',
          'Maya', 'Putra', 'Raka', 'Sinta', 'Tari', 'Umar', 'Vina', 'Yusuf', 'Surabaya', 'Jakarta', 'Bali', 'Bandung',
          'Yogyakarta', 'Medan', 'Makassar', 'Malang', 'Sêmarang', 'Palêmbang', 'Lombok', 'Papua', 'Jawa', 'Sumatra',
          'Kalimantan', 'Sulawesi', 'Maluku', 'Aceh', 'Bogor', 'Solo', 'Indonesia', 'Nusantara', 'Bromo', 'Ambon',
          'Manado', 'Padang', 'Pontianak', 'Madura', 'Lampung', 'Riau', 'Batam', 'Banyuwangi', 'kôdôʔ', 'bèbèʔ'],
  WORDS_EJA: ['kopi', 'pagi', 'rumah', 'nama', 'sahabat', 'selamat', 'malam', 'siang', 'sore', 'makan', 'minum', 'bunga',
          'angin', 'hujan', 'cinta', 'bahagia', 'senyum', 'rindu', 'harapan', 'mimpi', 'laut', 'gunung', 'langit',
          'bintang', 'bulan', 'matahari', 'kota', 'desa', 'jalan', 'buku', 'karya', 'aksara', 'bahasa', 'teman',
          'keluarga', 'ibu', 'hati', 'warna', 'tulis', 'baca', 'belajar', 'damai', 'sayang', 'nusantara', 'semangat',
          'indonesia', 'bapak', 'anak', 'tidak', 'banyak', 'enak', 'kakak', 'kotak', 'cantik', 'baik', 'naik', 'kaki',
          'tangan', 'sekolah', 'dengan', 'besar', 'kecil', 'pergi', 'menari', 'negara', 'pemuda', 'tenang', 'sedih',
          'senang', 'semua', 'kembali', 'membaca', 'hebat', 'lebih', 'belum', 'terima', 'dekat', 'jelas', 'perahu',
          'ketupat', 'semut', 'empat', 'emas', 'bebas', 'berani', 'terbang', 'selalu', 'tetangga', 'pelangi', 'merah',
          'kemarin', 'seperti', 'telur', 'pesan', 'mereka', 'setiap', 'sebuah', 'bersama', 'kerja', 'terang', 'melati',
          'pelan', 'benar', 'segera', 'peduli', 'meja', 'teh', 'kaleng', 'bebek', 'beli', 'nenek', 'obat', 'motor',
          'botol', 'orang', 'tomat', 'dokter', 'bom', 'pos', 'sop', 'kodok', 'roti', 'toko', 'bola', 'topi', 'sate',
          'lele', 'sambal', 'mata', 'muka', 'tiga', 'dua', 'nasi', 'sapi', 'susu', 'tari', 'lagu', 'rasa', 'cuci',
          'jari', 'malas', 'gula', 'gigi', 'baju', 'batu', 'dada', 'foto', 'fajar', 'zaman', 'azan', 'payung', 'yoyo',
          'sawah', 'waktu', 'hari', 'syukur', 'masyarakat', 'khas', 'akhir', 'bunyi', 'nyala', 'Rani', 'Dini', 'Bayu',
          'Sari', 'Rafi', 'Nadia', 'Eko', 'Tika', 'Wira', 'Ade', 'Budi', 'Siti', 'Agus', 'Dewi', 'Putri', 'Dimas',
          'Rina', 'Doni', 'Nina', 'Lina', 'Joko', 'Wati', 'Fajar', 'Citra', 'Dian', 'Hana', 'Indra', 'Kirana', 'Laras',
          'Maya', 'Putra', 'Raka', 'Sinta', 'Tari', 'Umar', 'Vina', 'Yusuf', 'Surabaya', 'Jakarta', 'Bali', 'Bandung',
          'Yogyakarta', 'Medan', 'Makassar', 'Malang', 'Semarang', 'Palembang', 'Lombok', 'Papua', 'Jawa', 'Sumatra',
          'Kalimantan', 'Sulawesi', 'Maluku', 'Aceh', 'Bogor', 'Solo', 'Indonesia', 'Nusantara', 'Bromo', 'Ambon',
          'Manado', 'Padang', 'Pontianak', 'Madura', 'Lampung', 'Riau', 'Batam', 'Banyuwangi', 'kodok', 'bebek'],

  /* Latihan "kopi" di panel Panduan */
  PRACTICE: ['k', 'o', 'p', 'i'],

  /* Gaya hasil (layar 9) */
  STYLE_DEFAULT: { tataLetak: 'horizontal', ukuran: 1, skala: 1, bingkai: { aktif: false, gaya: 'satu', warna: '#C4295D' }, warnaAksara: '#C4295D',
                   latar: { tipe: 'polos', warna: '#FEF9D0', transparan: false }, rasio: '1:1' },
  TATA_LETAK: [ { id: 'horizontal', label: 'Horizontal' }, { id: 'vertikal', label: 'Vertikal' }, { id: 'kotak', label: 'Persegi' }, { id: 'melingkar', label: 'Melingkar' } ],
  BINGKAI: [ { id: 'satu', label: 'Satu garis' }, { id: 'dua', label: 'Dua garis' }, { id: 'organik', label: 'Garis organik' } ],
  POLA: [ { id: 'polos', label: 'Polos' }, { id: 'garis', label: 'Garis' }, { id: 'titik', label: 'Titik' } ],
  RASIO: [ { id: '1:1', label: '1:1', sub: 'Persegi' }, { id: '4:5', label: '4:5', sub: 'Potret' }, { id: '9:16', label: 'Cerita 9:16', sub: 'Layar penuh' } ],
  SWATCHES: [ { c: '#C4295D', n: 'Magenta' }, { c: '#FFD43B', n: 'Kuning' }, { c: '#FEF9D0', n: 'Krem' },
              { c: '#251A1F', n: 'Hitam' }, { c: '#FFFFFF', n: 'Putih' }, { c: '#5B0F3A', n: 'Ungu tua' } ],
  WATERMARK: 'dibuat dengan Aksara Obinobi · @aksara.obinobi',

  /* ---------- SHOP (layar 11–14) ----------
     Semua harga dan stok adalah CONTOH REKAAN. Area = kotak tulisan pada ilustrasi (kanvas 600 × 600).
     BUTUH KONFIRMASI ADE: ukuran tetap produk selain kaos (dikira-kira sesuai produk biasa) dan posisi area tulisan. */
  PRODUCTS: [
    /* batas: { jenis: 'karakter' | 'suku', n } — karakter dihitung seperti papan ketik (Latin, termasuk spasi); suku = jumlah sel tata letak.
       rasioArea = lebar : tinggi area cetak. area = kotak tulisan pada ilustrasi (kanvas 600 × 600), sudah sesuai rasio. base = warna dasar tetap. */
    { id: 'kaos',      name: 'Kaos custom',            chip: 'Kaos',      price: 195000, sizes: ['S', 'M', 'L', 'XL'], where: 'pada dada',
      batas: { jenis: 'karakter', n: 150 }, rasioArea: [4, 5],     area: { x: 200, y: 175, w: 200, h: 250 } },
    { id: 'print',     name: 'Art print A3',           chip: 'Art print', price: 95000,  fixed: 'A3',        where: 'di tengah poster', base: '#fffdf6',
      batas: { jenis: 'karakter', n: 150 }, rasioArea: [1, 1.414], area: { x: 155, y: 96, w: 290, h: 410 } },
    { id: 'postcard',  name: 'Postcard A6',            chip: 'Postcard',  price: 18000,  fixed: 'A6',        where: 'di tengah kartu', base: '#fffdf6',
      batas: { jenis: 'karakter', n: 150 }, rasioArea: [3, 2],     area: { x: 90, y: 160, w: 420, h: 280 } },
    { id: 'pin',       name: 'Button pin 44 mm',       chip: 'Pin',       price: 20000,  fixed: '44 mm',     where: 'di tengah pin', base: '#ffffff', bulat: true,
      batas: { jenis: 'suku', n: 5 },        rasioArea: [1, 1],     area: { x: 120, y: 120, w: 360, h: 360 } },
    { id: 'gantungan', name: 'Gantungan kunci 5 × 6 cm', chip: 'Gantungan', price: 50000, fixed: '5 × 6 cm', where: 'di tengah gantungan', base: '#ffffff',
      batas: { jenis: 'suku', n: 5 },        rasioArea: [5, 6],     area: { x: 185, y: 240, w: 230, h: 276 } }
  ],
  /* Warna dasar kaos. Produk lain berwarna dasar tetap (base pada produk). */
  COLORS: [
    { id: 'putih',   label: 'Putih',    base: '#ffffff' },
    { id: 'abu',     label: 'Abu-abu',  base: '#bdb6ba' },
    { id: 'hitam',   label: 'Hitam',    base: '#251a1f' },
    { id: 'magenta', label: 'Magenta',  base: '#B5385F' }
  ],

  /* ---------- KOMUNITAS (layar 15, 16) — semua data = contoh rekaan ---------- */
  /* teks = ejaan Latin Obinobi (diparse dengan parseLatin). gaya = skema lengkap S.create.style. */
  GALLERY: [
    { id: 'sahabat', teks: 'sahabat', by: 'Dini', likes: 12,
      gaya: { tataLetak: 'horizontal', rasio: '1:1', warnaAksara: '#C4295D', latar: { tipe: 'polos', warna: '#FEF9D0', transparan: false }, bingkai: { aktif: false, gaya: 'satu', warna: '#C4295D' } } },
    { id: 'kopi', teks: 'kopi', by: 'Bayu', likes: 9,
      gaya: { tataLetak: 'vertikal', rasio: '4:5', warnaAksara: '#FEF9D0', latar: { tipe: 'polos', warna: '#5B0F3A', transparan: false }, bingkai: { aktif: true, gaya: 'satu', warna: '#FEF9D0' } } },
    { id: 'hujan', teks: 'hujan', by: 'Sari', likes: 21,
      gaya: { tataLetak: 'kotak', rasio: '1:1', warnaAksara: '#251A1F', latar: { tipe: 'garis', warna: '#FFD43B', transparan: false }, bingkai: { aktif: true, gaya: 'dua', warna: '#251A1F' } } },
    { id: 'pagi', teks: 'pagi', by: 'Rafi', likes: 7,
      gaya: { tataLetak: 'melingkar', rasio: '1:1', warnaAksara: '#FFD43B', latar: { tipe: 'polos', warna: '#C4295D', transparan: false }, bingkai: { aktif: false, gaya: 'satu', warna: '#FFD43B' } } },
    { id: 'bumi', teks: 'bumi', by: 'Nadia', likes: 15,
      gaya: { tataLetak: 'horizontal', rasio: '4:5', warnaAksara: '#5B0F3A', latar: { tipe: 'titik', warna: '#FEF9D0', transparan: false }, bingkai: { aktif: true, gaya: 'organik', warna: '#5B0F3A' } } },
    { id: 'laut', teks: 'laut', by: 'Eko', likes: 4,
      gaya: { tataLetak: 'melingkar', rasio: '4:5', warnaAksara: '#FFFFFF', latar: { tipe: 'polos', warna: '#251A1F', transparan: false }, bingkai: { aktif: false, gaya: 'satu', warna: '#FFFFFF' } } },
    { id: 'rumah-kita', teks: 'rumah kita', by: 'Tika', likes: 18,
      gaya: { tataLetak: 'kotak', rasio: '4:5', warnaAksara: '#C4295D', latar: { tipe: 'polos', warna: '#FFFFFF', transparan: false }, bingkai: { aktif: true, gaya: 'satu', warna: '#C4295D' } } },
    { id: 'selamat-pagi', teks: 'selamat pagi', by: 'Wira', likes: 11,
      gaya: { tataLetak: 'vertikal', rasio: '1:1', warnaAksara: '#251A1F', latar: { tipe: 'polos', warna: '#FFD43B', transparan: false }, bingkai: { aktif: true, gaya: 'organik', warna: '#251A1F' } } },
    { id: 'salam-surabaya', teks: 'salam dari surabaya', by: 'Alya', likes: 24,
      gaya: { tataLetak: 'melingkar', rasio: '1:1', warnaAksara: '#C4295D', latar: { tipe: 'garis', warna: '#FEF9D0', transparan: false }, bingkai: { aktif: true, gaya: 'dua', warna: '#C4295D' } } },
    { id: 'kodok', teks: 'kôdôʔ', by: 'Rio', likes: 6,
      gaya: { tataLetak: 'horizontal', rasio: '1:1', warnaAksara: '#FEF9D0', latar: { tipe: 'polos', warna: '#5B0F3A', transparan: false }, bingkai: { aktif: false, gaya: 'satu', warna: '#FEF9D0' } } }
  ],
  /* Tanggal sengaja mendatang (9 dan 16 Jan 2027 = Sabtu, 10 Jan = Minggu). */
  WORKSHOPS: [
    { id: 'w1', date: 'Sab 9 Jan 2027',  title: 'Menulis namamu',        place: 'Booth utama',    price: 50000 },
    { id: 'w2', date: 'Min 10 Jan 2027', title: 'Aksara untuk desainer', place: 'Ruang workshop', price: 150000 },
    { id: 'w3', date: 'Sab 16 Jan 2027', title: 'Kelas keluarga',        place: 'Booth utama',    price: 75000 }
  ],
  INSTAGRAM: 'https://www.instagram.com/aksara.obinobi/',
  HASHTAG: '#aksaraobinobi',
  MINAT: [ { id: 'belajar', label: 'Belajar' }, { id: 'workshop', label: 'Workshop' }, { id: 'kolaborasi', label: 'Kolaborasi' } ],

  /* ---------- COLLABORATE (layar 17) ---------- */
  SERVICES: [
    { id: 'identitas', title: 'Identitas brand',      desc: 'Aksara dan ornamen khas untuk logo dan materi, dalam jangka waktu tertentu.' },
    { id: 'kemasan',   title: 'Kemasan dan konten',   desc: 'Kemasan produk dan video konten dalam aksara Obinobi.' },
    { id: 'edisi',     title: 'Edisi kolaborasi',     desc: 'Produk edisi terbatas bersama brand dan kampanye di event maupun media digital.' }
  ],
  NEED_LICENSE: { id: 'lisensi', title: 'Lisensi komersial terbatas' },
  INQUIRY_FLOW: ['Brief', 'Quotation', 'Kontrak', 'Invoice'],

  /* ---------- LICENSE (layar 18) ----------
     BUTUH KONFIRMASI ADE: seluruh isi ketentuan di bawah adalah DRAF umum industri IP (bukan dokumen hukum),
     disusun dari bahan deck (pengunjung mengetik lewat keyboard, render oleh sistem Obinobi, hasil gambar untuk
     penggunaan personal, font master tidak diunduh publik, penggunaan di luar layanan lewat lisensi, kontrak dan HKI untuk brand). */
  LICENSES: [
    { id: 'personal', title: 'Personal', badge: 'Gratis', badgeOn: true, desc: 'Hasil unduhan dari papan ketik untuk penggunaan pribadi.',
      terms: [
        'Hasil gambar (PNG) dari papan ketik boleh dipakai untuk keperluan pribadi dan nonkomersial, misalnya kartu ucapan, wallpaper, atau unggahan di akun pribadi.',
        'Tulisan "dibuat dengan Aksara Obinobi" pada gambar tidak dihapus.',
        'Tidak boleh dijual, dicetak massal, atau dipakai sebagai identitas usaha.',
        'File font master tidak tersedia. Hasil dibuat oleh sistem Obinobi.',
        'Penggunaan di luar ketentuan ini memerlukan lisensi lain.' ],
      aksi: { label: 'Kreasikan', go: 'create' } },
    { id: 'komersial', title: 'Komersial terbatas', badge: 'Izin & invoice', desc: 'Memakai tulisan yang sudah jadi pada produk atau proyek tertentu. Tidak eksklusif.',
      terms: [
        'Non-eksklusif: penggunaan pada produk atau proyek tertentu dengan izin tertulis. Obinobi tetap boleh memberi lisensi yang sama kepada pihak lain.',
        'Ditentukan per proyek: produk, wilayah, periode (contoh: Indonesia, 1 tahun), dan jumlah produksi (contoh: sampai 1.000 unit).',
        'Aksara dirender oleh sistem Obinobi dari tulisan yang disetujui. File font master tidak diserahkan.',
        'Biaya ditagih per proyek lewat invoice.',
        'Wajib mencantumkan kredit Obinobi.' ],
      aksi: { label: 'Ajukan izin →', need: 'lisensi' } },
    { id: 'brand', title: 'Brand eksklusif', badge: 'Kontrak', desc: 'Dibuat khusus untuk satu brand, eksklusif di kategori tertentu.',
      terms: [
        'Kustomisasi identitas (aksara dan ornamen khas) untuk logo dan materi.',
        'Eksklusif hanya pada kategori produk dan masa yang disepakati (contoh: kategori kopi, 2 tahun). Berlaku lintas produk dan kanal.',
        'Desain disetujui oleh Obinobi sebelum dipakai.',
        'Biaya naik seiring lama eksklusivitas.',
        'Alur: brief, quotation, kontrak, invoice. Hak atas sistem aksara tetap pada penciptanya.' ],
      aksi: { label: 'Kirim inquiry →', need: 'identitas' } }
  ],
  LICENSE_DIFF: 'Komersial terbatas: memakai tulisan yang sudah jadi, tidak eksklusif. Brand eksklusif: dibuat khusus, eksklusif di kategori tertentu.',
  LICENSE_NOTE: 'Contoh ketentuan untuk prototipe, bukan dokumen hukum.',
  USE_RULES: [
    'Pengunjung mengetik lewat keyboard di website.',
    'Proses render dilakukan oleh sistem Obinobi.',
    'Hasil gambar untuk penggunaan personal.',
    'File font master tidak tersedia untuk unduhan publik.',
    'Penggunaan di luar layanan melalui lisensi.'
  ],
  CONTACT: 'customerservice@obinobi.id',

  ORDER_NO: 'OBI-0142',                    /* tetap, sesuai slide */
  ORDER_ETA: '20 menit',
  QTY_MAX: 10,
  LIB: {
    /* Salinan lokal di folder lib/ dipakai lebih dulu (booth tanpa internet); CDN hanya cadangan. */
    opentype: ['lib/opentype.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/opentype.js/1.3.4/opentype.min.js'],
    qr: ['lib/qrcode.js', 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js']
  },

  /* ---------- Ukuran tinta aksara latar standby (hasil ukur dari font) ----------
     Untuk penempatan tanpa tabrakan. Kunci = ketikan suku kata (kecil dan kapital awal).
     Nilai = [lebar maju, geser tinta x, geser tinta y (+ ke bawah), jari-jari lingkaran pembatas],
     semua dalam satuan em, relatif terhadap pusat kotak (lebar maju × 1em, garis dasar 0.75em dari atas).
     Dihitung dengan HarfBuzz dari obinobi.otf; ketiga-tiganya satu glyph untuk setiap kunci. */
  BG_INK: {"pa":[0.59,0.0,-0.204,0.528],"Pa":[0.539,0.0,-0.204,0.516],"pi":[0.59,0.0,-0.204,0.528],"Pi":[0.539,0.0,-0.204,0.516],"pu":[0.59,0.0,-0.213,0.536],"Pu":[0.539,0.0,-0.213,0.524],"po":[0.59,0.0,-0.213,0.536],"Po":[0.539,0.0,-0.213,0.524],"pe":[0.59,0.0,-0.206,0.53],"Pe":[0.539,0.0,-0.206,0.517],"peee":[0.59,0.0,-0.204,0.528],"Peee":[0.539,0.0,-0.204,0.516],"peuu":[0.59,0.0,-0.214,0.536],"Peuu":[0.539,0.0,-0.214,0.524],"pooo":[0.59,0.0,-0.213,0.536],"Pooo":[0.539,0.0,-0.213,0.524],"ba":[0.644,0.0,-0.2,0.546],"Ba":[0.537,0.0,-0.204,0.515],"bi":[0.644,0.0,-0.2,0.546],"Bi":[0.537,0.0,-0.204,0.515],"bu":[0.644,0.0,-0.209,0.554],"Bu":[0.537,0.0,-0.213,0.523],"bo":[0.644,0.0,-0.209,0.554],"Bo":[0.537,0.0,-0.213,0.523],"be":[0.644,0.0,-0.201,0.548],"Be":[0.537,0.0,-0.206,0.517],"beee":[0.644,0.0,-0.2,0.546],"Beee":[0.537,0.0,-0.204,0.515],"beuu":[0.644,0.0,-0.209,0.554],"Beuu":[0.537,0.0,-0.214,0.524],"booo":[0.644,0.0,-0.209,0.554],"Booo":[0.537,0.0,-0.213,0.523],"ma":[0.588,0.0,-0.205,0.527],"Ma":[0.565,0.0,-0.204,0.522],"mi":[0.588,0.0,-0.205,0.527],"Mi":[0.565,0.0,-0.204,0.522],"mu":[0.588,0.0,-0.214,0.535],"Mu":[0.565,0.0,-0.213,0.53],"mo":[0.588,0.0,-0.214,0.535],"Mo":[0.565,0.0,-0.213,0.53],"me":[0.588,0.0,-0.206,0.529],"Me":[0.565,0.0,-0.206,0.523],"meee":[0.588,0.0,-0.205,0.527],"Meee":[0.565,0.0,-0.204,0.522],"meuu":[0.588,0.0,-0.214,0.535],"Meuu":[0.565,0.0,-0.214,0.53],"mooo":[0.588,0.0,-0.214,0.535],"Mooo":[0.565,0.0,-0.213,0.53],"ka":[0.522,0.003,-0.205,0.515],"Ka":[0.496,0.005,-0.204,0.508],"ki":[0.522,0.003,-0.205,0.515],"Ki":[0.496,0.005,-0.204,0.508],"ku":[0.522,0.003,-0.214,0.523],"Ku":[0.496,0.005,-0.213,0.516],"ko":[0.522,0.003,-0.214,0.523],"Ko":[0.496,0.005,-0.213,0.516],"ke":[0.522,0.003,-0.206,0.516],"Ke":[0.496,0.005,-0.206,0.509],"keee":[0.522,0.003,-0.205,0.515],"Keee":[0.496,0.005,-0.204,0.508],"keuu":[0.522,0.003,-0.214,0.523],"Keuu":[0.496,0.005,-0.214,0.517],"kooo":[0.522,0.003,-0.214,0.523],"Kooo":[0.496,0.005,-0.213,0.516],"kha":[0.537,-0.003,-0.205,0.515],"Kha":[0.548,0.0,-0.204,0.518],"khi":[0.537,-0.003,-0.205,0.515],"Khi":[0.548,0.0,-0.204,0.518],"khu":[0.537,-0.003,-0.214,0.523],"Khu":[0.548,0.0,-0.213,0.526],"kho":[0.532,0.0,-0.214,0.523],"Kho":[0.548,0.0,-0.213,0.526],"khe":[0.537,-0.003,-0.207,0.517],"Khe":[0.548,0.0,-0.206,0.519],"kheee":[0.537,-0.003,-0.205,0.515],"Kheee":[0.548,0.0,-0.204,0.518],"kheuu":[0.537,-0.003,-0.215,0.524],"Kheuu":[0.548,0.0,-0.214,0.526],"khooo":[0.54,-0.003,-0.214,0.524],"Khooo":[0.548,0.0,-0.213,0.526],"ga":[0.5,0.005,-0.204,0.511],"Ga":[0.437,0.0,-0.204,0.494],"gi":[0.505,0.002,-0.204,0.511],"Gi":[0.437,0.0,-0.204,0.494],"gu":[0.505,0.002,-0.213,0.519],"Gu":[0.437,0.0,-0.213,0.502],"go":[0.505,0.002,-0.213,0.519],"Go":[0.437,0.0,-0.213,0.502],"ge":[0.505,0.002,-0.206,0.512],"Ge":[0.437,0.0,-0.206,0.495],"geee":[0.505,0.002,-0.204,0.511],"Geee":[0.437,0.0,-0.204,0.494],"geuu":[0.505,0.002,-0.214,0.519],"Geuu":[0.437,0.0,-0.214,0.502],"gooo":[0.505,0.002,-0.213,0.519],"Gooo":[0.437,0.0,-0.213,0.502],"nga":[0.521,-0.003,-0.205,0.512],"Nga":[0.438,0.001,-0.204,0.494],"ngi":[0.521,-0.003,-0.205,0.512],"Ngi":[0.438,0.001,-0.204,0.494],"ngu":[0.521,-0.003,-0.214,0.52],"Ngu":[0.438,0.001,-0.213,0.502],"ngo":[0.521,-0.003,-0.214,0.52],"Ngo":[0.438,0.001,-0.213,0.502],"nge":[0.521,-0.003,-0.206,0.513],"Nge":[0.438,0.001,-0.206,0.495],"ngeee":[0.521,-0.003,-0.205,0.512],"Ngeee":[0.438,0.001,-0.204,0.494],"ngeuu":[0.521,-0.003,-0.214,0.521],"Ngeuu":[0.438,0.001,-0.214,0.503],"ngooo":[0.521,-0.003,-0.214,0.52],"Ngooo":[0.438,0.001,-0.213,0.502],"ta":[0.523,-0.006,-0.204,0.517],"Ta":[0.496,-0.005,-0.204,0.508],"ti":[0.523,-0.006,-0.204,0.517],"Ti":[0.496,-0.005,-0.204,0.508],"tu":[0.523,-0.006,-0.213,0.525],"Tu":[0.496,-0.005,-0.213,0.516],"to":[0.523,-0.006,-0.213,0.525],"To":[0.496,-0.005,-0.213,0.516],"te":[0.523,-0.006,-0.206,0.518],"Te":[0.496,-0.005,-0.206,0.509],"teee":[0.523,-0.006,-0.204,0.517],"Teee":[0.496,-0.005,-0.204,0.508],"teuu":[0.523,-0.006,-0.214,0.525],"Teuu":[0.496,-0.005,-0.214,0.517],"tooo":[0.505,0.003,-0.213,0.525],"Tooo":[0.496,-0.005,-0.213,0.516],"da":[0.506,-0.001,-0.204,0.511],"Da":[0.437,0.0,-0.204,0.494],"di":[0.506,-0.001,-0.204,0.511],"Di":[0.437,0.0,-0.204,0.494],"du":[0.506,-0.001,-0.213,0.519],"Du":[0.437,0.0,-0.213,0.502],"do":[0.506,-0.001,-0.213,0.519],"Do":[0.437,0.0,-0.213,0.502],"de":[0.506,-0.001,-0.206,0.512],"De":[0.437,0.0,-0.206,0.495],"deee":[0.506,-0.001,-0.204,0.511],"Deee":[0.437,0.0,-0.204,0.494],"deuu":[0.506,-0.001,-0.214,0.519],"Deuu":[0.437,0.0,-0.214,0.502],"dooo":[0.506,-0.001,-0.213,0.519],"Dooo":[0.437,0.0,-0.213,0.502],"na":[0.521,0.003,-0.205,0.512],"Na":[0.438,-0.001,-0.204,0.494],"ni":[0.521,0.003,-0.205,0.512],"Ni":[0.438,-0.001,-0.204,0.494],"nu":[0.521,0.003,-0.214,0.52],"Nu":[0.438,-0.001,-0.213,0.502],"no":[0.521,0.003,-0.214,0.52],"No":[0.438,-0.001,-0.213,0.502],"ne":[0.521,0.003,-0.206,0.513],"Ne":[0.438,-0.001,-0.206,0.495],"neee":[0.521,0.003,-0.205,0.512],"Neee":[0.438,-0.001,-0.204,0.494],"neuu":[0.521,0.003,-0.214,0.521],"Neuu":[0.438,-0.001,-0.214,0.503],"nooo":[0.521,0.003,-0.214,0.52],"Nooo":[0.438,-0.001,-0.213,0.502],"ca":[0.587,0.0,-0.204,0.527],"Ca":[0.53,0.0,-0.204,0.514],"ci":[0.587,0.0,-0.204,0.527],"Ci":[0.53,0.0,-0.204,0.514],"cu":[0.587,0.0,-0.213,0.535],"Cu":[0.53,0.0,-0.213,0.522],"co":[0.587,0.0,-0.213,0.535],"Co":[0.53,0.0,-0.213,0.522],"ce":[0.587,0.0,-0.206,0.529],"Ce":[0.53,0.0,-0.206,0.515],"ceee":[0.587,0.0,-0.204,0.527],"Ceee":[0.53,0.0,-0.204,0.514],"ceuu":[0.587,0.0,-0.214,0.536],"Ceuu":[0.53,0.0,-0.214,0.522],"cooo":[0.587,0.0,-0.213,0.535],"Cooo":[0.53,0.0,-0.213,0.522],"ja":[0.614,0.0,-0.204,0.537],"Ja":[0.566,0.0,-0.204,0.522],"ji":[0.614,0.0,-0.204,0.537],"Ji":[0.566,0.0,-0.204,0.522],"ju":[0.614,0.0,-0.213,0.545],"Ju":[0.566,0.0,-0.213,0.53],"jo":[0.614,0.0,-0.213,0.545],"Jo":[0.566,0.0,-0.213,0.53],"je":[0.614,0.0,-0.206,0.538],"Je":[0.566,0.0,-0.206,0.523],"jeee":[0.614,0.0,-0.204,0.537],"Jeee":[0.566,0.0,-0.204,0.522],"jeuu":[0.614,0.0,-0.214,0.545],"Jeuu":[0.566,0.0,-0.214,0.53],"jooo":[0.614,0.0,-0.213,0.545],"Jooo":[0.566,0.0,-0.213,0.53],"nya":[0.474,0.0,-0.204,0.503],"Nya":[0.53,0.0,-0.204,0.514],"nyi":[0.474,0.0,-0.204,0.503],"Nyi":[0.53,0.0,-0.204,0.514],"nyu":[0.474,0.0,-0.213,0.511],"Nyu":[0.53,0.0,-0.213,0.522],"nyo":[0.474,0.0,-0.213,0.511],"Nyo":[0.53,0.0,-0.213,0.522],"nye":[0.474,0.0,-0.206,0.505],"Nye":[0.53,0.0,-0.206,0.515],"nyeee":[0.474,0.0,-0.204,0.503],"Nyeee":[0.53,0.0,-0.204,0.514],"nyeuu":[0.474,0.0,-0.214,0.512],"Nyeuu":[0.53,0.0,-0.214,0.522],"nyooo":[0.474,0.0,-0.213,0.511],"Nyooo":[0.53,0.0,-0.213,0.522],"sa":[0.524,0.0,-0.204,0.513],"Sa":[0.494,0.0,-0.205,0.505],"si":[0.524,0.0,-0.204,0.513],"Si":[0.494,0.0,-0.205,0.505],"su":[0.524,0.0,-0.213,0.521],"Su":[0.494,0.0,-0.214,0.513],"so":[0.524,0.0,-0.213,0.521],"So":[0.494,0.0,-0.214,0.513],"se":[0.524,0.0,-0.205,0.514],"Se":[0.494,0.0,-0.206,0.506],"seee":[0.524,0.0,-0.204,0.513],"Seee":[0.494,0.0,-0.205,0.505],"seuu":[0.524,0.0,-0.213,0.521],"Seuu":[0.494,0.0,-0.214,0.513],"sooo":[0.524,0.0,-0.213,0.521],"Sooo":[0.494,0.0,-0.214,0.513],"sya":[0.582,0.005,-0.204,0.529],"Sya":[0.499,0.0,-0.204,0.507],"syi":[0.582,0.005,-0.204,0.529],"Syi":[0.499,0.0,-0.204,0.507],"syu":[0.582,0.005,-0.213,0.536],"Syu":[0.499,0.0,-0.213,0.515],"syo":[0.582,0.005,-0.213,0.536],"Syo":[0.499,0.0,-0.213,0.515],"sye":[0.582,0.005,-0.206,0.53],"Sye":[0.499,0.0,-0.205,0.508],"syeee":[0.582,0.005,-0.204,0.529],"Syeee":[0.499,0.0,-0.204,0.507],"syeuu":[0.582,0.005,-0.214,0.537],"Syeuu":[0.499,0.0,-0.213,0.515],"syooo":[0.582,0.005,-0.213,0.536],"Syooo":[0.499,0.0,-0.213,0.515],"za":[0.565,0.0,-0.204,0.522],"Za":[0.516,0.0,-0.204,0.51],"zi":[0.565,0.0,-0.204,0.522],"Zi":[0.516,0.0,-0.204,0.51],"zu":[0.565,0.0,-0.213,0.53],"Zu":[0.516,0.0,-0.213,0.518],"zo":[0.565,0.0,-0.213,0.53],"Zo":[0.516,0.0,-0.213,0.518],"ze":[0.565,0.0,-0.205,0.524],"Ze":[0.516,0.0,-0.206,0.512],"zeee":[0.565,0.0,-0.204,0.522],"Zeee":[0.516,0.0,-0.204,0.51],"zeuu":[0.565,0.0,-0.213,0.531],"Zeuu":[0.516,0.0,-0.214,0.519],"zooo":[0.565,0.0,-0.213,0.53],"Zooo":[0.516,0.0,-0.213,0.518],"ha":[0.493,0.0,-0.204,0.507],"Ha":[0.386,0.0,-0.204,0.484],"hi":[0.493,0.0,-0.204,0.507],"Hi":[0.38,0.0,-0.204,0.483],"hu":[0.493,0.0,-0.213,0.515],"Hu":[0.383,0.0,-0.213,0.492],"ho":[0.493,0.0,-0.213,0.515],"Ho":[0.38,0.0,-0.213,0.492],"he":[0.493,0.0,-0.206,0.509],"He":[0.38,0.0,-0.206,0.484],"heee":[0.493,0.0,-0.204,0.507],"Heee":[0.38,0.0,-0.204,0.483],"heuu":[0.493,0.0,-0.214,0.516],"Heuu":[0.38,0.0,-0.214,0.492],"hooo":[0.493,0.0,-0.213,0.515],"Hooo":[0.422,0.0,-0.213,0.499],"la":[0.65,0.0,-0.204,0.544],"La":[0.533,0.0,-0.204,0.515],"li":[0.65,0.0,-0.204,0.544],"Li":[0.533,0.0,-0.204,0.515],"lu":[0.65,0.0,-0.213,0.552],"Lu":[0.533,0.0,-0.213,0.523],"lo":[0.65,0.0,-0.213,0.552],"Lo":[0.533,0.0,-0.213,0.523],"le":[0.65,0.0,-0.206,0.545],"Le":[0.533,0.0,-0.205,0.516],"leee":[0.65,0.0,-0.204,0.544],"Leee":[0.533,0.0,-0.204,0.515],"leuu":[0.65,0.0,-0.214,0.552],"Leuu":[0.533,0.0,-0.213,0.523],"looo":[0.65,0.0,-0.213,0.552],"Looo":[0.533,0.0,-0.213,0.523],"wa":[0.629,0.0,-0.205,0.538],"Wa":[0.565,0.0,-0.204,0.522],"wi":[0.629,0.0,-0.205,0.538],"Wi":[0.565,0.0,-0.204,0.522],"wu":[0.629,0.0,-0.214,0.546],"Wu":[0.565,0.0,-0.213,0.53],"wo":[0.629,0.0,-0.214,0.546],"Wo":[0.565,0.0,-0.213,0.53],"we":[0.629,0.0,-0.206,0.539],"We":[0.565,0.0,-0.206,0.523],"weee":[0.629,0.0,-0.205,0.538],"Weee":[0.565,0.0,-0.204,0.522],"weuu":[0.629,0.0,-0.214,0.546],"Weuu":[0.565,0.0,-0.214,0.53],"wooo":[0.629,0.0,-0.214,0.546],"Wooo":[0.565,0.0,-0.213,0.53],"ra":[0.582,0.0,-0.204,0.526],"Ra":[0.516,0.0,-0.209,0.506],"ri":[0.582,0.0,-0.204,0.526],"Ri":[0.516,0.0,-0.209,0.506],"ru":[0.582,0.0,-0.213,0.534],"Ru":[0.516,0.0,-0.218,0.514],"ro":[0.582,0.0,-0.213,0.534],"Ro":[0.516,0.0,-0.218,0.514],"re":[0.582,0.0,-0.206,0.527],"Re":[0.516,0.0,-0.21,0.508],"reee":[0.582,0.0,-0.204,0.526],"Reee":[0.516,0.0,-0.209,0.506],"reuu":[0.582,0.0,-0.214,0.534],"Reuu":[0.516,0.0,-0.218,0.515],"rooo":[0.582,0.0,-0.213,0.534],"Rooo":[0.516,0.0,-0.218,0.514],"ya":[0.63,-0.001,-0.205,0.538],"Ya":[0.565,0.0,-0.204,0.522],"yi":[0.629,0.0,-0.205,0.538],"Yi":[0.565,0.0,-0.204,0.522],"yu":[0.629,0.0,-0.214,0.546],"Yu":[0.565,0.0,-0.213,0.53],"yo":[0.629,0.0,-0.214,0.546],"Yo":[0.565,0.0,-0.213,0.53],"ye":[0.629,0.0,-0.206,0.539],"Ye":[0.565,0.0,-0.206,0.523],"yeee":[0.629,0.0,-0.205,0.538],"Yeee":[0.565,0.0,-0.204,0.522],"yeuu":[0.629,0.0,-0.214,0.546],"Yeuu":[0.565,0.0,-0.214,0.53],"yooo":[0.629,0.0,-0.214,0.546],"Yooo":[0.565,0.0,-0.213,0.53],"fa":[0.538,0.0,-0.204,0.52],"Fa":[0.556,0.0,-0.204,0.52],"fi":[0.538,0.0,-0.204,0.52],"Fi":[0.556,0.0,-0.204,0.52],"fu":[0.538,0.0,-0.213,0.528],"Fu":[0.556,0.0,-0.213,0.528],"fo":[0.538,0.0,-0.213,0.528],"Fo":[0.556,0.0,-0.213,0.528],"fe":[0.538,0.0,-0.206,0.522],"Fe":[0.556,0.0,-0.206,0.521],"feee":[0.538,0.0,-0.204,0.52],"Feee":[0.556,0.0,-0.204,0.52],"feuu":[0.538,0.0,-0.214,0.529],"Feuu":[0.556,0.0,-0.214,0.528],"fooo":[0.538,0.0,-0.213,0.528],"Fooo":[0.556,0.0,-0.213,0.528]}
};
