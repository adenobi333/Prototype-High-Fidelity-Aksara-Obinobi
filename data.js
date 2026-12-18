/* ==========================================================================
   data.js — data contoh untuk prototipe booth Obinobi (Tahap 1)
   Semua string "typed" adalah huruf Latin yang DIKETIK; font Obinobi mengubahnya
   menjadi aksara lewat ligatur liga + dlig. Aturan ketik (README):
   - suku kata = konsonan + vokal tanpa spasi (ba, kha, nga, Sya)
   - eee = è (e taling), euu = ê (e pepet), ooo = ô (o terbuka)
   - q = alat mengetik GLOTAL (di tampilan Latin ditulis ʔ)
   - kata kamus berhuruf q/x ditulis dengan kh; v = f; x = kh
   ========================================================================== */

const OBI = {

  /* Bilah navigasi atas */
  NAV: [
    { id: 'discover',    label: 'Discover',    go: 'beranda' },
    { id: 'learn',       label: 'Learn',       go: 'huruf' },
    { id: 'create',      label: 'Create',      go: 'ketik' },
    { id: 'shop',        label: 'Shop',        go: 'katalog' },
    { id: 'komunitas',   label: 'Komunitas',   go: 'galeri' },
    { id: 'collaborate', label: 'Collaborate', go: 'brand',  b2b: true },
    { id: 'license',     label: 'License',     go: 'lisensi', b2b: true }
  ],

  /* Sub-navigasi Learn (jalan masuk ke layar 4, 6, 7) */
  SUBNAV: {
    learn: [
      { id: 'huruf',    label: 'Huruf',          go: 'huruf' },
      { id: 'tutorial', label: 'Tutorial',       go: 'tutorial' },
      { id: 'tabel',    label: 'Tabel suku kata', go: 'tabel' }
    ]
  },

  /* Layar yang dibangun di tahap berikutnya (placeholder di Tahap 1) */
  SOON: {
    ketik:        { n: 8,  title: 'Papan ketik dan hasil', stage: 2, nav: 'create' },
    gaya:         { n: 9,  title: 'Pilih gaya',            stage: 2, nav: 'create' },
    hasil:        { n: 10, title: 'Hasil akhir',           stage: 2, nav: 'create' },
    katalog:      { n: 11, title: 'Katalog produk',        stage: 3, nav: 'shop' },
    personalisasi:{ n: 12, title: 'Personalisasi produk',  stage: 3, nav: 'shop' },
    pesanan:      { n: 13, title: 'Ringkasan pesanan',     stage: 3, nav: 'shop' },
    konfirmasi:   { n: 14, title: 'Konfirmasi pesanan',    stage: 3, nav: 'shop' },
    galeri:       { n: 15, title: 'Galeri karya',          stage: 3, nav: 'komunitas' },
    komunitas:    { n: 16, title: 'Gabung komunitas',      stage: 3, nav: 'komunitas' },
    brand:        { n: 17, title: 'Untuk brand',           stage: 3, nav: 'collaborate' },
    lisensi:      { n: 18, title: 'Lisensi',               stage: 3, nav: 'license' }
  },

  /* Delapan vokal. typed = ketikan; sub = keterangan tambahan di Latin.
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

  /* 23 konsonan. label = keterangan pada tombol/kartu.
     KATA CONTOH: pelafalannya perlu kuhitung ulang (validasi linguistik).
     Glotal (q) dipakai untuk bunyi /ʔ/ di akhir kata seperti "bapak", "tidak". */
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
