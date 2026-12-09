# Lampung Simulator

[![CI](https://github.com/joeinus134131/lampung-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/joeinus134131/lampung-simulator/actions/workflows/ci.yml)
[![Lisensi: MIT](https://img.shields.io/badge/lisensi-MIT-blue.svg)](LICENSE)

Game petualangan 3D berlatar Lampung, dibuat dengan three.js. Bisa dimainkan di browser atau dibangun menjadi aplikasi macOS dengan Tauri.

Keluargamu akan menggelar Begawi, dan Tamong butuh sembilan bekal dari sembilan penjuru. Kamu berkeliling naik Si Jalu, motor pusaka keluarga, lalu merayakannya di Menara Siger.

**Versi terbaru: 2.4.0.** [Unduh DMG untuk Mac Apple Silicon](https://github.com/joeinus134131/lampung-simulator/releases/download/v2.4.0/Lampung.Simulator_2.4.0_aarch64.dmg) atau lihat [catatan rilisnya](https://github.com/joeinus134131/lampung-simulator/releases/tag/v2.4.0). Aplikasinya tidak dinotarisasi Apple, jadi baca [catatan di bagian Aplikasi macOS](#aplikasi-macos) kalau diblokir.

![Layar judul Lampung Simulator](docs/screenshots/judul.jpg)

| Pilih titik mulai | Petunjuk arah di peta |
|---|---|
| ![Lima pilihan titik mulai: rumah Tamong, Bakauheni, bandara, Menggala, dan Krui](docs/screenshots/titik-mulai.jpg) | ![Peta dengan rute dari Pelabuhan Bakauheni ke Way Kambas](docs/screenshots/peta.jpg) |
| **Menara Siger dan jalan aksesnya** | **Rumah panggung** |
| ![Menara Siger dengan gerbang dan jalan akses di samping jalan lintas](docs/screenshots/menara-siger.jpg) | ![Rumah panggung dengan tangga, teras, dan pemiliknya](docs/screenshots/rumah-panggung.jpg) |

![Karakter pemain di Bandar Lampung bersama Tamong dan Si Jalu](docs/screenshots/bermain.jpg)

Tangkapan layar diambil dari versi 2.4.0.

## Jelajah 1:1 (peta penuh)

Mode kedua yang dibuka dari layar judul lewat tombol **Jelajah 1:1**. Petanya peta asli Lampung dengan skala 1:1: 1 meter di game sama dengan 1 meter di dunia nyata. Simpanannya terpisah dari mode cerita.

- Jalan dari OpenStreetMap, sekitar 45.500 km dengan kelas jalan tol, nasional, provinsi, kabupaten, desa, lingkungan, dan gang. Ketinggian tanah dari data satelit. Kreditnya ada di `public/peta/LISENSI.md`.
- Dua puluh lima titik mulai (kota, kabupaten, pesisir) atau lokasi GPS perangkatmu, lalu bebas ke mana saja.
- Isi mode cerita ikut ada: cerita Tamong dan sembilan bekal, perjalanan antarkota, perahu ke Kiluan dan Anak Krakatau, SPBU, bengkel, warung, begal yang merampas motor, lampu lalu lintas, warga, hajatan, musik, dan berteduh saat hujan.
- Order bebas (ojek, paket, obat, survei, foto) dengan upah dan pangkat. Order yang sedang jalan dan kejaran begal ikut tersimpan.
- **Menu jeda (`Esc`)**: grafis (Otomatis, Tinggi, Sedang, Hemat), tingkat kesulitan, begal, musik, suara, Pustaka (`L`), dan studio karakter (`C`).
- Grafis **Otomatis** menurunkan ketajaman gambar sendiri kalau permainan terasa berat. Petak yang jauh digambar sebagai balok ringan, bayangan hanya untuk benda yang dekat, dan petak baru dibangun bertahap supaya tidak tersendat.
- Belum ada: teman jalan, koin jalanan dan toko oleh-oleh, serta masuk ke dalam rumah.

## Isi game

- 12 daerah, 9 misi, 12 pantun tersembunyi, dan 5 dermaga.
- **Pilih titik mulai** saat permainan baru: rumah Tamong, Pelabuhan Bakauheni (dari Jawa), Bandara Radin Inten II, Menggala (dari Sumatra Selatan), atau Krui (dari Bengkulu). Pintu masuk selain rumah dibuka dengan info praktis dan rencana perjalanan.
- **Misi perjalanan antarkota (`N`)**: enam rute dengan persinggahan berurutan. Di tiap tempat ada penjelasan singkat, saran, serta jarak dan lama tempuh ke persinggahan berikutnya. Rutenya: Gerbang Sumatra (Bakauheni ke Bandar Lampung), Baru Mendarat (bandara ke Pringsewu), Ke Timur (Metro sampai Way Kambas), Turun dari Utara (Menggala ke Bandar Lampung), Ombak ke Kabut (Krui sampai Ranau), dan Teluk Selatan (menuju Kiluan).
- **Petunjuk arah di peta (`M`)**: pilih asal dan tujuan untuk melihat garis rute, perkiraan jarak dan waktu asli, serta kecamatan yang dilewati. Rutenya juga muncul di peta kecil.
- **Pustaka Lampung (`L`)**: knowledge base interaktif berisi data 15 kabupaten/kota, geografi, iklim & musim, masyarakat adat (Saibatin & Pepadun), kamus mini Dialek A & O, Aksara Had Lampung, wisata, kuliner, ekonomi, dan kuis wawasan.
- Rumah panggung bisa dinaiki lewat tangga, pintunya bisa dibuka, dan ada ruang dalam berpenghuni. Masuk tanpa diundang menurunkan nama baik.
- **Studio Kustomisasi Karakter & Si Jalu (`C`)**: ubah nama panggilan, 8 preset khas Lampung, warna kulit, postur & tinggi badan, 8 gaya rambut, kumis/jenggot, kacamata, 9 model busana & adat (Baju Adat Tapis, Batik Lampung, Kebaya Tapis, Jaket Touring, Rompi, Hoodie, dll.), kain tapis/sarung/sabuk, 10 penutup kepala (termasuk Mahkota Siger & Peci Tapis), aksesori punggung & leher (ransel, gitar, papan selancar, keranjang kopi, kamera), warna & aksesori Si Jalu serta perahu, 3 slot gaya tersimpan, ditambah **5 atribut karakter** (Kelincahan, Kemudi, Mekanik, Karisma & Adat, Insting Jelajah) dan **8 bakat khas Lampung** yang memengaruhi gameplay.
- **Ekosistem Rumah, Warung, Toko, Bengkel & SPBU yang Hidup**: hampir seribu rumah warga memiliki keluarga penghuni yang bisa diketok pintunya (pintu berayun terbuka dengan lampu hangat malam hari, ngobrol, minta minum, tanya arah, sampai numpang istirahat di teras), penghuni teras/halaman menyapu dan bersantai sesuai jam; seluruh warung dan toko hidup dengan penjaga serta pelanggan yang datang duduk mengobrol; bengkel dijaga montir yang bisa menambal ban; dan setiap SPBU dijaga petugas berseragam, kasir kios, serta motor warga yang keluar-masuk antre mengisi bensin.
- Mini-game ulek seruit, sulam tapis, petik kopi, dan selancar.
- Di jalan ada angkot, bus, truk kelebihan muatan, ayam, dan sapi. Di alam ada gajah dan lumba-lumba.
- Tiga tingkat kesulitan (Pemula, Menengah, Sulit), pilihan waktu (pagi, siang, sore, malam, atau berjalan), dan cuaca (cerah, mendung, gerimis, hujan deras, berkabut). Bisa diganti di layar judul atau menu jeda. Di tingkat Sulit tidak ada lompat cepat.
- Fisika kendaraan: aspal, jalan rusak, tanah, lumpur, sawah, pasir, dan air punya cengkeraman serta hambatan berbeda. Tabrakan memperhitungkan massa dan bahan. Ban bekas, drum, krat, kelapa, dan benda lepas lain bisa terpental atau menggelinding.
- Lingkungan lebih rinci dengan ukuran dalam meter: pagar, jemuran, toren, selokan, patok, rambu, pagar pengaman, dan jemuran hasil panen. Jarak antardaerah dipadatkan.
- Warga punya jadwal harian, berteduh saat hujan, dan bisa diajak ngobrol. Dua orang bisa diajak jadi teman jalan (tombol `G`), masing-masing dengan peran.
- Sepeda, motor, mobil, pikap, angkot, bus, dan truk bisa dinaiki: disewa, dipinjam, atau dirampas. Merampas menurunkan nama baik, membuat warga mengejar, dan teman yang jujur akan pergi. Kendaraannya bisa dikembalikan.
- Pilihan **Musim Lampung** (Hujan, Pancaroba, Kemarau) dan cuaca dinamis berbasis iklim mikro lokal (seperti kabut pagi Liwa). Hujan membuat jalan licin.
- Semua kendaraan bisa mundur: berhenti dulu, lalu tahan `S`.
- Kendaraan parkir, warga, tokoh cerita, dan gajah itu padat. Reaksinya mengikuti bobot: sepeda yang tersenggol bisa rebah, bus tidak bergeser.
- Suasana ikut cuaca: permukaan basah dan genangan, cipratan, debu di jalan tanah saat kering, asap knalpot, payung warga, dan jas hujan pengendara motor. Daun dan rumput tertiup angin.
- Warna daerah dari knowledge base: sapaan dialek A atau O, obrolan soal hasil bumi dan kuliner setempat, lapak khas di tepi jalan (tekan `E`), serta rambu hijau berisi perkiraan jarak asli. Kalimat daerah yang baru belum punya rekaman suara.
- Skala peta: benda berukuran meter, sedangkan jarak antardaerah dipadatkan kira-kira 1:53.
- Motor perlu bensin. Ban bisa bocor kalau menghantam lubang saat ngebut.
- Pada malam hari ada begal di ruas sepi. Tidak ada kekerasan atau senjata yang ditampilkan, dan fitur ini bisa dimatikan di menu jeda.
- Dialog pilihan dengan rekaman suara, bisa dimainkan tanpa internet.
- Musik dan efek suara disintesis di kode. Permainan tersimpan otomatis.

## Menjalankan

Kamu memerlukan [Node.js](https://nodejs.org/) 22.12 atau lebih baru.

```bash
git clone https://github.com/joeinus134131/lampung-simulator.git
cd lampung-simulator
npm install
npm run dev
```

Buka <http://localhost:5188>.

### Aplikasi macOS

Selain Node.js, pasang [Rust](https://rustup.rs/) dan Xcode Command Line Tools, lalu jalankan:

```bash
npm run app
```

Hasil build berada di `src-tauri/target/release/bundle/`. Aplikasi ditandatangani secara ad-hoc dan tidak dinotarisasi Apple. Jika macOS memblokirnya di komputer lain, buka System Settings, pilih Privacy & Security, lalu klik Open Anyway.

Build desktop saat ini baru dikonfigurasi untuk macOS.

## Kontrol

| Tombol | Fungsi |
|---|---|
| `WASD` atau panah | Jalan, gas, rem, mundur, belok |
| `Shift` | Lari, tambah gas |
| `Spasi` | Lompat, rem tangan |
| `E` | Ketok pintu, ngobrol, jajan, servis bengkel, isi bensin, naik perahu, buka atau tutup pintu rumah panggung |
| `F` | Naik atau turun kendaraan, panggil Si Jalu, cegat kendaraan lewat, turun perahu |
| `G` | Rombongan teman jalan dan nama baik |
| Klik-geser, `Q`, `R` | Putar kamera |
| Scroll | Zoom |
| `M` | Peta, info daerah, dan lompat cepat |
| `N` | Misi perjalanan antarkota |
| `J` atau `Tab` | Buku misi |
| `C` | Studio kustomisasi karakter, atribut, bakat, dan Si Jalu |
| `L` | Pustaka Lampung (knowledge base, kamus, dan kuis) |
| `P` | Foto |
| `T` | Ganti waktu: pagi, siang, sore, malam |
| `B` | Panggil tukang tambal ban atau minta antar bensin |
| `K` | Klakson untuk minta tolong saat dikejar |
| `H` | Bantuan |
| `Esc` | Jeda dan pengaturan |

## Pengembangan

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Server pengembangan |
| `npm test` | Tes dunia, data game, simpanan, dan kelengkapan rekaman |
| `npm run build` | Build web ke `dist/` |
| `npm run app` | Build aplikasi macOS |
| `npm run voices` | Rekam dialog baru (memerlukan macOS dan ffmpeg) |

Struktur kode:

| Lokasi | Isi |
|---|---|
| `src/main.js` | Titik masuk dan loop game |
| `src/core/` | Input, audio, pemutar suara, fisika, data kendaraan |
| `src/world/` | Peta, medan, jalan, pencari rute (`route.js`), bangunan, rumah panggung (`stilt.js`), cuaca |
| `src/actors/` | Pemain, kamera, hewan, lalu lintas, warga, kendaraan parkir |
| `src/game/` | Cerita, misi, titik mulai dan misi perjalanan (`journeys.js`), dialog, aturan jalanan, simpanan |
| `src/data/` | Knowledge base terstruktur Provinsi Lampung (`lampung-kb.js`) |
| `src/ui/` | Tampilan antarmuka, peta, mini-game, Pustaka Lampung |
| `docs/knowledge-base/` | Dokumentasi riset lengkap Provinsi Lampung (geografi, iklim, adat, ekonomi, wisata) |
| `src-tauri/` | Pembungkus aplikasi desktop |
| `tools/` | Tes, perekam suara, pembuat ikon |

Untuk mengubah cerita atau misi, mulai dari [`src/game/content.js`](src/game/content.js). Lokasi dan jalan ada di [`src/world/geo.js`](src/world/geo.js). Titik mulai, persinggahan, dan saran perjalanan ada di [`src/game/journeys.js`](src/game/journeys.js).

### Rekaman suara

Rekaman di `public/voice/` dibuat dengan suara Indonesia bawaan macOS (Damayanti), dengan nada dan tempo berbeda untuk tiap karakter. Nama setiap berkas berasal dari `voiceKey(pembicara, kalimat)`. Untuk memakai rekaman sendiri, timpa berkas `.m4a` yang sesuai.

Perhatikan sebelum menjalankan perekam:

- `npm run voices` merekam kalimat yang belum punya berkas dan menghapus rekaman yang kalimatnya sudah tidak dipakai.
- `npm run voices -- --semua` menimpa semua berkas, termasuk rekaman buatan sendiri.

## Kontribusi

Laporan bug, usulan, dan pull request diterima. Baca [panduan kontribusi](CONTRIBUTING.md) dan [kode etik](CODE_OF_CONDUCT.md) terlebih dahulu.

Bantuan yang paling dibutuhkan:

- rekaman suara asli, terutama dari penutur bahasa Lampung, untuk menggantikan suara sintetis;
- koreksi bahasa dan budaya Lampung;
- build untuk Windows dan Linux;
- dukungan gamepad dan layar sentuh.

## Tentang isi game

Peta dalam game adalah versi mini yang disederhanakan dan tidak bisa dipakai untuk navigasi. Jarak, waktu tempuh, dan saran perjalanan hanya gambaran awal: cek peta asli dan sumber resmi sebelum berangkat. Suasana jalannya terinspirasi dari pemberitaan tentang jalan rusak, tambal jalan swadaya, truk kelebihan muatan, dan kejahatan di jalan sepi. Lokasi kejadian dan karakter bersifat rekaan. Penanda jalan rusak di peta tidak menggambarkan kondisi jalan asli atau tingkat kerawanan daerah mana pun.

## Lisensi

Kode sumber dirilis dengan [lisensi MIT](LICENSE), hak cipta 2026 Made Agus Andi Gunawan.

Berkas audio di `public/voice/` dikecualikan dari lisensi MIT. Audio tersebut dihasilkan dari suara sistem Apple dan tunduk pada ketentuan lisensi macOS. Jangan memakai ulang, menyebarkan, atau mengomersialkannya. Ganti dengan rekaman sendiri jika kamu ingin mendistribusikan game ini.

## Catatan pengerjaan

Model AI yang dipakai untuk mengerjakan proyek ini:

- Claude Sonnet 5.5
- Claude Opus 5.5
- Gemini 4 Neon Extra High
