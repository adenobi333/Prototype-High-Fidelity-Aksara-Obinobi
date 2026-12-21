# Simulasi booth Aksara Obinobi (prototipe high-fidelity)

Prototipe web untuk simulasi booth **Aksara Obinobi** (tugas S2 Desain Layanan). Dirancang untuk iPad (landscape), tetap nyaman di portrait dan ponsel. HTML, CSS, dan JavaScript murni, tanpa build dan tanpa backend.

> **Semua data, harga, stok, tanggal, formulir, pembayaran, dan nomor pesanan di prototipe ini adalah SIMULASI ("contoh rekaan").**
> Tidak ada pembayaran sungguhan. Tidak ada data pribadi yang disimpan atau dikirim. Semua isian hanya hidup di memori halaman dan hilang saat reset.

## Cara menjalankan
- **Lokal:** buka folder ini lewat server statis apa pun, misalnya `python3 -m http.server 8000`, lalu buka `http://localhost:8000/`. (Membuka `index.html` langsung dari file kadang menahan pemuatan font dan library.)
- **GitHub Pages:** unggah semua file di bawah ini ke akar repo dalam **satu commit**, lalu aktifkan Pages. Jalur file memakai huruf besar-kecil yang tepat (relatif, tanpa awalan `/`).
- **Tanpa internet di booth:** library sudah disalin ke `lib/`, jadi prototipe jalan offline. CDN hanya cadangan bila file lokal tidak ada.
- Setelah mengganti file, muat ulang Safari tanpa cache. Tag `<script>` dan `<link>` di `index.html` memakai penanda versi (`?v=`). Naikkan nilainya setiap kali ada pembaruan.
- Parameter uji: `?idle=5` memendekkan reset idle menjadi 5 detik.

## Struktur file
| File | Isi |
| --- | --- |
| `index.html` | Kerangka semua layar, lembar (sheet), modal PNG, toast |
| `style.css` | Seluruh gaya (raspberry, tombol timbul, kuning = aktif) |
| `script.js` | Router, state, standby, Learn, Create, Shop, Komunitas, Collaborate, License, reset idle |
| `data.js` | Semua data contoh (huruf, kata, produk, galeri, workshop, lisensi, teks) |
| `obinobi.otf` | Font Obinobi (ligatur `liga` dan `dlig`) |
| `lib/opentype.min.js` | opentype.js 1.3.4 (cadangan ekspor PNG, jalur 2) |
| `lib/qrcode.js` | qrcode-generator 1.4.4 (kode QR simulasi) |
| `audio/*.mp3` | Opsional. Bila tidak ada, suara memakai sintesis suara browser |

## Layar dan rute
Navigasi memakai hash pada satu halaman. Membuka rute mana pun langsung, atau memakai tombol Back browser, aman. Rute yang tidak dikenal kembali ke standby.

| No | Layar | Rute |
| --- | --- | --- |
| 1 | Standby | `#/standby` |
| 2 | Beranda (dulu Discover) | `#/discover` |
| 3 | Cerita Obinobi | `#/cerita` |
| 4 | Pelajari: Sistem tulis | `#/sistem-tulis` |
| 5 | Pelajari: Huruf (lembar detail huruf) | `#/huruf`, `#/huruf/<huruf>` |
| 6 | Pelajari: Suku kata | `#/suku-kata` |
| 8 | Kreasikan: papan ketik | `#/create` |
| 9 | Kreasikan: pilih gaya | `#/create/gaya` |
| 10 | Kreasikan: hasil dan unduh PNG | `#/create/hasil` |
| 11 | Toko: katalog | `#/shop` |
| 12 | Toko: personalisasi | `#/shop/personalisasi` |
| 13 | Toko: pesananmu | `#/shop/pesanan` |
| 14 | Toko: konfirmasi | `#/shop/konfirmasi` (butuh pesanan; bila tidak ada, kembali ke katalog) |
| 15 | Komunitas: galeri karya | `#/komunitas/galeri`, detail `#/komunitas/galeri/<id>` |
| 16 | Komunitas: gabung | `#/komunitas/gabung` |
| 17 | Kolaborasi: untuk brand | `#/collaborate` |
| 18 | Lisensi: aturan lisensi | `#/license`, ketentuan `#/license/<personal|komersial|brand>` |

Create layar 9 dan 10 butuh teks. Bila teks kosong, rute itu dialihkan ke papan ketik.

## Perilaku penting
- **State sesi bersama** (teks dan gaya Create, galeri karya sesi, keranjang, pesanan, suka, pendaftaran workshop, isian formulir) hanya ada di memori.
- **Reset 60 detik** tanpa sentuhan mengosongkan semuanya dan kembali ke standby. Status mute suara tidak ikut direset.
- **Umpan balik tombol:** setiap tombol memberi efek tekan (`.is-pressed`). Aksi dijalankan sekitar 150 ms kemudian supaya efek terlihat saat layar direkam. Pengecualian: `data-nodelay` (misalnya tombol papan ketik) dan `data-nopress`.
- **PNG:** pratinjau dan hasil ekspor memakai satu fungsi komposisi. Jalur 1 memakai SVG dengan font tertanam. Jalur 2 (opentype.js) otomatis dipakai bila ligatur tidak muncul di Safari.
- **Formulir** (minat komunitas, inquiry brand): validasi ringan (nama wajib, format e-mail sederhana) lalu konfirmasi. Tidak ada pengiriman.
- **Instagram** pada layar 16 membuka tab baru ke `instagram.com/aksara.obinobi` (butuh internet). TikTok belum terhubung dan hanya menampilkan toast.
- Teks ketentuan lisensi adalah **contoh draf untuk prototipe, bukan dokumen hukum**.

## Catatan pengembangan
- Aksara hanya lewat class `.aks`. Jangan beri `letter-spacing`, `text-transform`, atau `word-break` pada aksara (memutus ligatur).
- Hal yang belum dikonfirmasi ditandai `BUTUH KONFIRMASI ADE` di komentar kode.
- Sebelum acara: unggah file, buka di iPad, lalu uji alur penuh dari standby sampai "Mulai ulang".

## Revisi 1 dan 4 (menu, Standby, Beranda, Cerita, Pelajari)
- Label menu berbahasa Indonesia; rute hash tetap (`#/discover`, `#/create`, `#/shop`, ...). "Untuk brand" hanya keterangan kecil di menu.
- **Standby:** latar = aksara acak dan miring, besar dan rapat, disebar tanpa tabrakan memakai lingkaran tinta `D.BG_INK` (`typedBg()`, dipakai ulang di halaman lain; PRNG ber-seed sehingga selalu sama; `r_eff` = 0,88 × radius tinta, tingkat ukuran 1,15× / 1× / 0,9× / 0,75×). Ada zona kosong di belakang aksara kuning (posisi Standby dan kolom kanan Beranda) lewat opsi `zones`; halaman lain tanpa aksara kuning tidak memakai zona, lapisan 140% layar, warna solid `--bgtone`, melayang maksimal ±4 px dan membesar 1 ke 1,35 saat gulir. Ukuran dasar latar = 1,2× ukuran aksara kuning satu baris (BUTUH KONFIRMASI ADE).
- **Beranda:** kontainer tinggi dengan elemen sticky. Dua kolom: kiri (label, judul, keterangan yang diketik mengikuti gulir, tombol "Coba tulis namamu", tiga kartu), kanan aksara kuning dengan ukuran tetap. Digulir balik, seluruh blok keterangan memudar lalu hitungan huruf direset. Teks keterangan ada di `D.DISCOVER.text` (contoh). Layar potret dan ponsel: satu kolom.
- **Cerita, panel 1:** diagram enam pose (`D.POSES`). Setiap pose = `mulut-N.svg` + `aksara-N.svg` bertumpuk; aksara menyusul ±1,2 detik; ganti otomatis ±6,5 detik; titik penanda 44 px, ketukan menjeda otomatis 15 detik; berhenti saat tidak terlihat; mengikuti `prefers-reduced-motion`.
- **Cerita, panel 2:** tiga bingkai motif (4:5). 
- **Folder `images/`** (unggah persis dengan nama ini; huruf kecil semua; bila belum ada, bingkai kosong tetap menjaga tata letak):
  - `images/mulut-1.svg` sampai `images/mulut-6.svg`
  - `images/aksara-1.svg` sampai `images/aksara-6.svg`
  - `images/motif-songket-limar-palembang.(jpg|jpeg|png|webp)`
  - `images/motif-ukiran-upuleru-maluku.(jpg|jpeg|png|webp)`
  - `images/motif-wayang-kulit-jawa.(jpg|jpeg|png|webp)`
  - Berkas motif boleh berekstensi `.jpg`, `.jpeg`, `.png`, atau `.webp`, huruf besar atau kecil (daftar di `D.IMAGES.ext`; `motifFig()` mencoba berurutan). Konsol dapat menampilkan 404 untuk ekstensi yang dicoba lebih dulu; itu normal.
- **Pelajari:** kotak sorot aturan 2, 3, 4 lega dengan label di luar kotak; aturan 6 dua baris Benar/Keliru; glotal selalu "ʔ" (tidak pernah "?" atau "Q"); suku kata memakai grid dengan lebar kolom `--lebar-kolom-konsonan`, sel pojok menampilkan persamaan aksara.

---

---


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

- **Uji kata contoh:** buka `index.html?uji=1`; konsol mencantumkan kata contoh (`words`) yang ejaan Latin-nya tidak cocok dengan `eja` (ejaan biasa) di `data.js`.
- **Aksen hias:** `aksenSudut(kontainer, namaSet, opsi)` memasang 6 sampai 9 aksara besar (20 sampai 40% tinggi layar, kuning `#FFD43B` dan magenta muda `#D9668A`) di belakang konten. Glyph per halaman ada di `D.AKSEN`; posisi dihitung otomatis dengan seed tetap: tidak boleh menyentuh teks, tombol, atau tabel; boleh tertutup foto/kartu asal terlihat minimal 60%; boleh menyembul sampai 35% diameter dari tepi. Dihitung ulang saat layar berubah dan setelah foto termuat. Terpasang di Cerita, Sistem tulis, Huruf, Suku kata, Komunitas, Lisensi, Kolaborasi, dan Toko (hanya area judul). Tidak dipasang di Kreasikan, Standby, dan Beranda. Pada halaman padat jumlahnya bisa kurang dari 6.

## Prompt 6, Bagian 1 — Papan ketik

- Layar papan ketik muat satu layar di bawah header (tinggi tombol `--kh` dihitung dari `--vh`/`--hh`), tanpa gulir.
- Tombol magenta timbul seperti v19; saat ditekan turun 2 px + kilau kuning.
- Tombol vokal hanya menampilkan mahkota: `.cb` (overflow hidden) + offset per vokal `D.KEYS[].crown` (em, hasil ukur font).
- Kapital 3 status: `S.create.cap` = 0 mati / 1 satu huruf / 2 terkunci (kunci kuning + ikon gembok `D.ICONS.lock`). Token menyimpan `c`.
- Saran kata selalu ≥ 3 chip: awalan → `D.WORDS`, lalu `D.POPULER`; kosong → `D.SUGGEST_DEFAULT`. `D.WORDS` ≥ 150 kata, `D.WORDS_EJA` ejaan biasa untuk uji `?uji=1`.

## Prompt 6, Bagian 2 — Pilih gaya, Hasil, mesin komposisi

**State gaya** (`S.create.style`, disalin dalam saat disimpan ke galeri; `S.flow` = `'shop'` atau `''`):
`{ tataLetak: 'horizontal'|'vertikal'|'kotak'|'melingkar', ukuran: 0.2–1, bingkai: { aktif, gaya: 'satu'|'dua'|'organik', warna },
warnaAksara, latar: { tipe: 'polos'|'garis'|'titik', warna, transparan }, rasio: '1:1'|'4:5'|'9:16' }`

**`renderKomposisi(tokens, gaya, opsi)`** → string SVG (hanya `<rect> <path> <circle> <text>`, tanpa `foreignObject`).
`opsi`: `{ w, h, caption = true, watermark = true, transparan, tanpaBingkai, pos: {x, y} }`. Dipakai untuk pratinjau, PNG, thumbnail galeri
(`{ w: 600, h: 600, caption: false, watermark: false }`) dan nanti Toko/Kolaborasi.
- Kanvas logis lebar 2400 (`ukuranKanvas`: 2400 / 3000 / 4267 tinggi); ekspor 1080×1080, 1080×1350, 1080×1920 (`ukuranEkspor`).
- Aksara digambar dari kontur font (opentype.js): `ensureFont()` memuat `lib/opentype.min.js` + `obinobi.otf` sekali; `metrikSuku()` menyimpan kontur dan kotak tinta per suku kata.
- Satu suku kata = satu sel. Penempatan memakai kotak tinta (celah 0,05 em mendatar, 0,03 em tegak, spasi 0,45 em).
- `susun()` mencari ukuran huruf terbesar yang muat, `ukuran` = pecahan dari maksimum; tata letak disusun ulang di tiap ukuran.
- Melingkar: batas ukuran glyph `MELING_CAP` (BUTUH KONFIRMASI ADE: diuji Ade di iPad).
- `foLine`, `layoutText`, `productSVG` (Toko) dibiarkan sampai Prompt 7.

## Revisi Prompt 8 — Perbaikan Kreasikan

1. **Panduan:** `.guide` = bingkai timbul (`var(--bg)`, `var(--raise)`), `.guide-in` = kartu isi (`var(--panel)`, bayangan dalam); hanya `.guide-in` yang bergulir. Isi tidak berubah, tautan "Lihat tabel suku kata" terlihat penuh.
2. **Monitor:** garis samar di atas `.mon-latin`, tepi dalam lembut pada `.monitor`.
3. **Tab Tata letak:** bar "Ukuran aksara" (Kecil … Besar, `#sizeRange`) di atas kartu; kartu dikecilkan; geser bar memakai `requestAnimationFrame`.
4. **Vertikal:** kolom pertama di kiri, berikutnya ke kanan.
5. **Persegi** (id tetap `'kotak'`): `laySegiempat(words, S)`. Jalur persegi di tengah kanvas, mulai pojok kiri atas searah jarum jam, putaran 0/90/180/270°, cadangan sudut `HM/2`, persegi dalam menyusut `2*(HM+2*GY)`, kata utuh pindah ke persegi dalam. Persegi yang disusul persegi lain dirapikan merata per sisi; tulisan pendek tidak diregangkan. Batas `KOTAK_CAP = .42` (BUTUH KONFIRMASI ADE).
6. **Melingkar:** mulai jam 9. Radius lingkaran dalam dihitung eksak: `Ro' = √((Ro − HM − 2·GY)² − (wmax/2)²)`, jadi sudut luar sel tidak menyentuh lingkaran luar.
7. **Hasil:** tombol `#btnRestyle` ("← Ubah gaya") → `go('create','gaya')`; tulisan, gaya, dan tab terakhir tetap; karya lama di galeri tidak ditimpa.
8. **Caption/watermark:** `luminans()` pada warna latar; latar gelap (< .45) memakai `CREAM`, selain itu `SOFT`; latar transparan memakai warna aksara.

## Revisi Prompt 9 — Kursor, ukuran keseluruhan, Vertikal, Persegi, Melingkar (`?v=20261225a`)
- **Kursor bergeser.** `S.create.caret` = `null` (ikut ujung) atau indeks token. Ketikan, spasi, kapital, Hapus, dan saran kata bekerja di posisi kursor.
  Digeser dengan tombol ◀ ▶ di sisi kanan baris Latin, dengan mengetuk teks Latin (kiri/kanan huruf) atau suku kata aksara (kiri/kanan suku kata), dan dengan panah, Home, End di keyboard fisik.
  Baris aksara dibuat per suku kata (`.sy`; suku kata dekat kursor disorot), baris Latin per token (`.t`). Teks sangat panjang: kotak aksara dan Latin bisa digulir otomatis mengikuti kursor.
- **Batas karakter** `D.MAXLEN` = 150 (dihitung seperti sebelumnya: karakter Latin termasuk spasi dan tanda baca). Penghitung tampil mulai 75% batas. Caption di bawah komposisi menjadi maksimal dua baris (dipotong dengan …).
  BUTUH KONFIRMASI ADE: angka 150.
- **Ukuran keseluruhan.** `style.skala` (30–100%, bawaan 100%) mengecilkan seluruh objek (aksara + jalur tata letak) secara seragam di tengah kanvas. `style.ukuran` tetap untuk ukuran aksara saja. Caption dan watermark tidak ikut diskalakan.
- **Vertikal.** Konsonan mati menjadi sel sendiri di bawah suku katanya (`sel(tokens, true)` → `syllabify(..., pisahKoda)`). Tata letak lain tidak berubah.
- **Persegi.** Kata tidak pernah dipecah per suku kata: satu kata selalu di satu sisi; bila tidak muat, seluruh kata pindah ke sisi berikutnya, lalu ke persegi dalam. Kata lebih panjang dari satu sisi membuat huruf mengecil.
  Susunan kincir: tiap sisi = panjang penuh − 1 tinggi sel (tanpa cadangan sudut di kedua ujung). `KOTAK_CAP` 0,42 → 0,70.
- **Melingkar.** Jarak sudut antarsel lebih rapat (`rm = ri + .4·HM`), celah antarlingkaran `1,2·GY`, lingkaran terakhir yang terisi ≥ 62% dirapikan menjadi lingkaran penuh. `MELING_CAP` 0,42 → 0,70.
- **Toko.** Kartu "Tulisan" memakai Latin saja (maksimal 3 baris) untuk tulisan lebih dari 22 karakter.
- Papan ketik: monitor diberi tinggi minimal ±205 px (tombol sedikit lebih pendek) agar bait pantun terbaca 2–3 baris.

## Prompt 7 — Toko, Galeri, Komunitas, Lisensi, Kolaborasi (`?v=20261226a`)
**Struktur data (`data.js`)**
- `D.PRODUCTS` (5 produk): `id, name, chip, price, sizes|fixed, where, base?, bulat?, batas:{jenis:'karakter'|'suku', n}, rasioArea:[lebar,tinggi], area:{x,y,w,h}` (area pada kanvas ilustrasi 600 × 600, sudah sesuai rasio). Kaos, Art print A3, dan Postcard A6 dibatasi 150 karakter (sama dengan papan ketik); Pin dan Gantungan 5 suku kata (jumlah sel tata letak yang sedang dipakai, jadi di Vertikal konsonan mati dihitung sebagai sel). `D.COLORS` = putih, abu-abu, hitam, magenta (`#B5385F`), hanya untuk kaos.
- `D.GALLERY` (10 karya): `{ id, teks (ejaan Latin Obinobi), by, likes, gaya (skema lengkap) }`. Mencakup keempat tata letak, tiga gaya bingkai, latar garis dan titik, rasio 1:1 dan 4:5, kata tunggal dan frasa.
- `D.WORKSHOPS` (`date, title, place, price`), `D.SERVICES` (3 layanan), `D.NEED_LICENSE`, `D.INQUIRY_FLOW`, `D.LICENSES` (`terms`, `aksi:{label, go|need}`), `D.LICENSE_DIFF`, `D.LICENSE_NOTE`. `D.SHOP_SAMPLE` dihapus.
- State: `S.create.style` (gaya, termasuk `skala`), `S.shop.cart[]` dengan salinan `gaya` per baris, `S.comm.reg`, `S.comm.wsName`, `S.collab.need`, `S.flow` (`'shop'` → kembali ke Sesuaikan produk, `'shopcat'` → kembali ke katalog).

**Perilaku**
- Katalog: tanpa tulisan, kartu menampilkan mockup polos dan tombol "Tulis dulu →" (Selesai di Kreasikan kembali ke katalog). Melebihi batas: tombol "Pasang tulisanku" nonaktif dengan alasan di bawahnya.
- Sesuaikan produk: judul `<h1>`, pratinjau memakai `renderKomposisi` bersarang (tata letak, ukuran, bingkai, warna aksara dari Pilih gaya; latar transparan; `opsi.rasioHW` untuk rasio area produk). Kontras < 3:1 terhadap warna dasar → warna aksara (dan bingkai) otomatis krem atau hitam, dengan catatan "Warna aksara disesuaikan agar terbaca". Pin tidak memakai bingkai (dipotong lingkaran). Tombol "Ubah gaya" dan "Tulis dulu →" memakai `S.flow`.
- Pesananmu: total dihitung dari baris; baris "Mungkin kamu suka" memakai tulisan dan gaya yang sama (kaos M putih, jumlah 1).
- Galeri: kartu dan detail memakai `renderKomposisi` (thumbnail tanpa caption dan watermark), tombol "Gabung komunitas Obinobi →" tepat di bawah "+ Tambahkan karyaku". Karya pengguna memakai `gaya` yang disimpan saat ditambahkan.
- Gabung komunitas: satu halaman, empat panel (Ajakan, Workshop, Ikuti, Minat) dengan scroll-snap lembut, latar aksara `typedBg` jarang dan besar, tombol "Lihat galeri" tetap di kanan atas. "Daftar" membuka lembar kecil (rute `#/komunitas/gabung/<id>` sehingga Back menutupnya).
- Lisensi: satu tombol per kartu; popup memuat ketentuan, catatan, dan satu tombol aksi (`D.LICENSES[].aksi`). `ornamen('parang' | 'tumpal')` = pola tepi nada rendah.
- Kolaborasi: satu layar tanpa scroll. Tiga contoh hasil memakai foto dari `images/` bila ada, jika tidak mockup SVG dari `renderKomposisi`.

**Gambar di `images/` (ekstensi toleran: .jpg .jpeg .JPG .JPEG .png .PNG .webp; nama huruf kecil, GitHub Pages membedakan huruf besar kecil)**
| Berkas | Dipakai di |
| --- | --- |
| `kolab-kemasan` | Kolaborasi, contoh hasil "Kemasan" |
| `kolab-merchandise` | Kolaborasi, contoh hasil "Merchandise" |
| `kolab-kartu-nama` | Kolaborasi, contoh hasil "Kartu nama" (belum ada: memakai mockup SVG) |
| `komunitas-kegiatan` | Gabung komunitas, panel Ajakan (belum ada: bingkai placeholder berlabel) |
| `aksara-1…6.svg`, `mulut-1…6.svg` | Diagram artikulasi (Pelajari) |
Foto kemasan dan merchandise (`.jpg`) sudah disertakan; ganti dengan berkas yang sama bila perlu.

## Revisi 10: Gores dan Ucap (layar Kreasikan, papan ketik)

Layar papan ketik (`#v-kb`) punya tiga cara mengisi tulisan. Ketiganya mengisi `S.create.tokens` yang sama, lewat `addToken`, `delToken`, `refreshKb`, batas `D.MAXLEN` (150) dan aturan kapital yang sudah ada.
Pilih gaya, Hasil, galeri, dan Toko tidak berubah. Sheet papan ketik di Toko (`openKbSheet`) tetap hanya Ketik.

**Tab alat.** `#toolTabs` (Ketik | Gores | Ucap) ada di atas kartu Panduan, di kolom kiri, supaya tinggi monitor tidak berkurang.
- State: `S.create.tool` (`'ketik' | 'gores' | 'ucap'`).
- Masuk Kreasikan dari layar lain selalu mulai di Ketik. Kembali dari Pilih gaya mengingat tab terakhir. `resetAll()` (idle 60 detik) mengembalikan ke Ketik, menghentikan mikrofon, dan membersihkan bidang gores.
- Pindah tab tidak menghapus tulisan. Mendengarkan Ucap dihentikan saat pindah tab, keluar dari layar, atau tab browser tersembunyi.
- Panel Gores dan Ucap menempati area yang sama dengan `#kbd` (`#kbtool`, papan ketik disembunyikan dengan `visibility:hidden`), jadi tata letak tidak melompat.
- Panduan (`.gblock[data-guide]`) berganti isi per alat. Tombol "Bantuan" di layar sempit tetap berlaku.

**Gores** (`#goresPad`)
- Canvas dengan Pointer Events (`touch-action:none`): jari, Apple Pencil, dan mouse. Garis `var(--bg)`, tebal sekitar 1,6% lebar, mengikuti tekanan Pencil bila ada. Titik disimpan ternormalisasi, canvas digambar ulang saat ukuran atau rotasi berubah, dan tajam di layar retina.
- 0,8 detik setelah jari diangkat muncul 3 kandidat. Goresan baru sebelum itu membatalkan timer. Chip "Lainnya" memutar 3 kandidat berikutnya.
- **Kandidat adalah contoh rekaan** (`CONTOH REKAAN: belum mengenali bentuk aksara sungguhan`): ciri goresan (jumlah, rasio kotak, panjang jalur, kuadran awal, goresan kecil di sepertiga atas) dijadikan kunci, lalu benih `mulberry32` untuk mengurutkan semua suku kata. Goresan yang sama memberi kandidat yang sama.
- Tombol: Hapus goresan (hanya bidang), Hapus (menghapus aksara terakhir, tahan untuk mengulang), Spasi.

**Ucap** (`#ucapPad`)
- Memakai pengenal suara peramban (`SpeechRecognition` / `webkitSpeechRecognition`, `id-ID`, sekali dengar per ketukan). **Butuh internet, izin mikrofon, dan (di iPad) Dikte aktif.** Tidak ada pustaka baru dan tidak ada rekaman yang disimpan.
- Transkrip → huruf kecil tanpa tanda baca → kata pertama saja → `x`→`ks`, `q`→`k` → `parseLatin` (`e` tetap `e`, `k` akhir tetap `k`). Kata ditambahkan di ujung tulisan, spasi disisipkan otomatis sebelum kata berikutnya.
- Chip koreksi untuk kata terakhir: `e | ê | è` per huruf e (dengan suku kata sebagai konteks) dan "k → glotal". Chip hilang saat kata berikutnya, pindah tab, atau kata dihapus.
- Hapus kata terakhir menghapus kata utuh beserta spasi sebelumnya (kata apa pun di ujung tulisan).
- Tombol mikrofon memakai `data-nodelay` supaya `start()` berjalan di klik asli (syarat Safari).
- Mikrofon tidak ada, ditolak, tanpa internet, atau tanpa suara: pesan ramah dan baris "Coba contoh kata" (contoh rekaan). Tautan "Coba contoh kata" juga selalu tersedia.

**Uji tanpa suara sungguhan:** di konsol, ganti `window.SpeechRecognition` dengan tiruan yang memanggil `onresult` lalu `onend` (seperti pada skrip uji).
BUTUH KONFIRMASI ADE: perilaku Ucap dan Dikte di Safari iPad sungguhan perlu diuji langsung.
