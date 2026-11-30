# Lampung Simulator

[![CI](https://github.com/joeinus134131/lampung-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/joeinus134131/lampung-simulator/actions/workflows/ci.yml)
[![Lisensi: MIT](https://img.shields.io/badge/lisensi-MIT-blue.svg)](LICENSE)

Game petualangan 3D berlatar Lampung, dibuat dengan three.js. Bisa dimainkan di browser atau dibangun menjadi aplikasi macOS dengan Tauri.

Keluargamu akan menggelar Begawi, dan Tamong butuh sembilan bekal dari sembilan penjuru. Kamu berkeliling naik Si Jalu, motor pusaka keluarga, lalu merayakannya di Menara Siger.

![Layar judul Lampung Simulator](docs/screenshots/judul.jpg)

| Bandar Lampung | Peta |
|---|---|
| ![Karakter pemain di depan rumah Tamong](docs/screenshots/bermain.jpg) | ![Peta berisi daerah dan jalan](docs/screenshots/peta.jpg) |

## Isi game

- 12 daerah, 9 misi, 12 pantun tersembunyi, dan 5 dermaga.
- Mini-game ulek seruit, sulam tapis, petik kopi, dan selancar.
- Di jalan ada angkot, bus, truk kelebihan muatan, ayam, dan sapi. Di alam ada gajah dan lumba-lumba.
- Cuaca berubah dan waktu berjalan dari siang ke malam. Hujan membuat jalan licin.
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
| `WASD` atau panah | Jalan, gas, rem, belok |
| `Shift` | Lari, tambah gas |
| `Spasi` | Lompat, rem tangan |
| `E` | Ngobrol, jajan, naik perahu |
| `F` | Naik atau turun motor, panggil Si Jalu, turun perahu |
| Klik-geser, `Q`, `R` | Putar kamera |
| Scroll | Zoom |
| `M` | Peta |
| `J` atau `Tab` | Buku misi |
| `P` | Foto |
| `T` | Majukan waktu |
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
| `src/core/` | Input, audio, pemutar suara |
| `src/world/` | Peta, medan, jalan, bangunan, cuaca |
| `src/actors/` | Pemain, kamera, hewan, kendaraan |
| `src/game/` | Cerita, misi, dialog, aturan jalanan, simpanan |
| `src/ui/` | Tampilan antarmuka, peta, mini-game |
| `src-tauri/` | Pembungkus aplikasi desktop |
| `tools/` | Tes, perekam suara, pembuat ikon |

Untuk mengubah cerita atau misi, mulai dari [`src/game/content.js`](src/game/content.js). Lokasi dan jalan ada di [`src/world/geo.js`](src/world/geo.js).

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

Peta dalam game adalah versi mini yang disederhanakan dan tidak bisa dipakai untuk navigasi. Suasana jalannya terinspirasi dari pemberitaan tentang jalan rusak, tambal jalan swadaya, truk kelebihan muatan, dan kejahatan di jalan sepi. Lokasi kejadian dan karakter bersifat rekaan. Penanda jalan rusak di peta tidak menggambarkan kondisi jalan asli atau tingkat kerawanan daerah mana pun.

## Lisensi

Kode sumber dirilis dengan [lisensi MIT](LICENSE), hak cipta 2026 Made Agus Andi Gunawan.

Berkas audio di `public/voice/` dikecualikan dari lisensi MIT. Audio tersebut dihasilkan dari suara sistem Apple dan tunduk pada ketentuan lisensi macOS. Jangan memakai ulang, menyebarkan, atau mengomersialkannya. Ganti dengan rekaman sendiri jika kamu ingin mendistribusikan game ini.
