
# Acuan teknis Aksara Obinobi untuk prompt

Sumber: file font `Obinobi-Regular.otf` (v1.000), nama keluarga font `Obinobi`, dan keterangan dari perancang aksara. Bagian "Fakta dari font" sudah diperiksa langsung pada file font. Bagian "Keputusan perancang" berasal dari penjelasan perancang.

## Fakta dari font
- Aksara terbentuk dari **huruf Latin yang diketik berurutan**. Font mengubahnya lewat ligatur OpenType fitur `liga` dan `dlig`.
- CSS wajib mengaktifkan keduanya:
  `font-family: 'Obinobi'; font-feature-settings: 'liga' 1, 'dlig' 1;`
- Tidak ada karakter Private Use Area. Yang diketik tetap huruf Latin biasa.
- Huruf kecil dan huruf kapital menghasilkan bentuk glyph yang **berbeda**.
- Suku kata = konsonan + vokal, diketik tanpa spasi: `ba`, `kha`, `nga`, `Sya`.
- Konsonan dua huruf: `kh`, `ng`, `ny`, `sy` (dapat berdiri sendiri atau diikuti vokal).
- Delapan vokal: `a i u o e` dan tiga vokal yang diketik `eee` (e taling, è), `euu` (e pepet, ê), `ooo` (o terbuka, ô). Bentuk kapital: `A I U O E`, `Eee` (È), `Euu` (Ê), `Ooo` (Ô).
- Konsonan yang menghasilkan glyph sendiri: `p b m k kh g ng t d n c j ny s sy z h l w r y f q`.
- `v` menghasilkan glyph yang identik dengan `f`, dan `x` identik dengan `kh` (berlaku untuk semua suku kata dan huruf kapital).
- Setiap konsonan punya kombinasi dengan kedelapan vokal. Tidak ada kombinasi yang kosong.
- Angka 0–9 dan tanda baca `. , : ; ? ! ( ) / \ ' "` tersedia.

## Keputusan perancang
- **`eee`, `euu`, `ooo`** hanyalah **alat bantu mengetik** di keyboard Latin untuk **e taling (è), e pepet (ê), dan o terbuka (ô)**, seperti pada prototipe. Hasilnya satu glyph vokal, bukan tiga huruf. Keyboard Latin tidak punya tombol untuk ketiga vokal ini. Simbol è, ê, ô dipakai sebagai penulisan Latinnya.
- **`q`**: tombol `q` pada keyboard Latin dipakai sebagai **alat** untuk menuliskan bunyi glotal (yang biasanya ditulis dengan tanda `'`).
- **Kata bahasa Indonesia yang di kamus berhuruf `q` harus ditulis dalam Obinobi dengan tombol `x` atau `kh`**, bukan `q`. Tombol `q` khusus untuk bunyi glotal.
- **`v`** digabung dengan `f`, dan **`x`** digabung dengan `kh`, karena bunyinya mirip dalam bahasa Indonesia. Jadi mengetik salah satunya memunculkan glyph yang sama.
- Aksara Obinobi punya **huruf kapital**, jadi papan ketik perlu **tombol untuk beralih ke huruf kapital**.

## Yang bukan bagian font
- Tombol papan ketik, panduan, kondisi pembanding, dan pencatat kejadian adalah rancangan prototipe, bukan bagian font.

## Gambar rujukan
- `panduan-1-dasar.png`: vokal, konsonan tunggal, ketikan alternatif, angka, tanda baca
- `panduan-2-kecil.png`: tabel suku kata huruf kecil
- `panduan-3-kapital.png`: tabel suku kata huruf kapital

Pengguna sasaran: Penutur bahasa Indonesia, penyuka seni dan desain grafis khususnya tipografi, generasi z usia 18-28 tahun, penyuka produk art market dan budaya pop
