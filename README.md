<div align="center">

# 🏍️ Lampung Simulator

**Game petualangan 3D keliling Lampung — _Tabik pun!_**

Keliling Sang Bumi Ruwa Jurai bersama Si Jalu, motor pusaka keluarga.
Kumpulkan sembilan bekal untuk Begawi, lalu rayakan di Menara Siger.

[![CI](https://github.com/joeinus134131/lampung-simulator/actions/workflows/ci.yml/badge.svg)](https://github.com/joeinus134131/lampung-simulator/actions/workflows/ci.yml)
[![Lisensi: MIT](https://img.shields.io/badge/Lisensi-MIT-yellow.svg)](LICENSE)
[![PRs Welcome](https://img.shields.io/badge/PR-diterima-brightgreen.svg)](CONTRIBUTING.md)
![three.js](https://img.shields.io/badge/three.js-0.187-black?logo=three.js)
![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)

<img src="docs/screenshots/judul.jpg" alt="Layar judul Lampung Simulator" width="800">

</div>

| Jelajah kampung | Peta Lampung |
|---|---|
| ![Bermain di Bandar Lampung](docs/screenshots/bermain.jpg) | ![Peta versi mini](docs/screenshots/peta.jpg) |

## ✨ Fitur

- **12 daerah**, 9 misi, 12 pantun tersembunyi, uang receh, warung, dan 5 dermaga.
- **4 mini-game:** ulek seruit, sulam tapis, petik kopi, dan selancar.
- **Dunia hidup:** gajah, lumba-lumba, angkot, bus, truk singkong dan tebu kelebihan muatan, ayam, sapi, tukang parkir.
- **Suasana jalan:** cuaca dinamis, siang-malam, jalan rusak, ban bocor, bensin eceran, pos ronda, dan begal malam (tanpa kekerasan, bisa dimatikan).
- **Ngobrol bersuara:** dialog pilihan dengan karakter dan warga, jalan tanpa internet.
- **Ringan:** hanya wilayah di sekitar pemain yang dimuat. Musik dan efek suara disintesis langsung di kode.
- **Simpan otomatis.**

## 🚀 Mulai cepat

Butuh [Node.js](https://nodejs.org/) 22.12 atau lebih baru.

```bash
git clone https://github.com/joeinus134131/lampung-simulator.git
cd lampung-simulator
npm install
npm run dev
```

Buka <http://localhost:5188>.

### Aplikasi macOS

Butuh [Rust](https://rustup.rs/) dan Xcode Command Line Tools.

```bash
npm run app
```

File `.app` dan `.dmg` ada di `src-tauri/target/release/bundle/`. Aplikasi ditandatangani lokal (ad-hoc),
tidak dinotarisasi Apple. Kalau diblokir di Mac lain: **System Settings → Privacy & Security → Open Anyway**.
Build desktop baru dikonfigurasi untuk macOS.

## 🎮 Kontrol

| Tombol | Fungsi |
|---|---|
| `WASD` / panah | Jalan, gas, rem, belok |
| `Shift` | Lari / gas lebih |
| `Spasi` | Lompat / rem tangan |
| `E` | Ngobrol, jajan, naik perahu |
| `F` | Naik/turun motor, panggil Si Jalu, turun perahu |
| Klik-geser, atau `Q` / `R` | Putar kamera |
| Scroll | Zoom |
| `M` · `J` · `P` · `T` | Peta · Buku misi · Foto · Majukan waktu |
| `B` | Panggil tukang tambal ban / minta antar bensin |
| `K` | Klakson (minta tolong saat dikejar) |
| `H` · `Esc` | Bantuan · Jeda dan pengaturan grafis |

## 🗂️ Struktur proyek

```
src/
├── main.js       # titik masuk dan loop game
├── core/         # input, audio sintesis, pemutar suara
├── world/        # peta, medan, jalan, bangunan, cuaca, langit
├── actors/       # pemain, kamera, makhluk dan kendaraan
├── game/         # misi, cerita, dialog, aturan jalanan, simpanan
└── ui/           # HUD, peta, mini-game
src-tauri/        # pembungkus aplikasi desktop (Tauri)
public/voice/     # rekaman dialog
tools/            # tes, perekam suara, pembuat ikon
```

Cerita, misi, dan jokes ada di [`src/game/content.js`](src/game/content.js).
Lokasi dan jalan ada di [`src/world/geo.js`](src/world/geo.js).

## 🛠️ Perintah

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Main di browser dengan hot reload |
| `npm test` | Cek rute, jalan rusak, permukiman, aturan jalanan, dan kelengkapan rekaman |
| `npm run build` | Build web ke `dist/` |
| `npm run app` | Build aplikasi macOS |
| `npm run voices` | Rekam dialog baru (macOS + ffmpeg) |

### Rekaman suara

Rekaman di `public/voice/` dibuat dengan suara Indonesia bawaan macOS (Damayanti), dengan nada dan tempo
berbeda tiap karakter. **Rekaman ini tidak tercakup lisensi MIT** — lihat [Lisensi](#-lisensi).

Mau mengganti dengan rekaman sendiri? Timpa berkas `.m4a` terkait (nama berkas = `voiceKey(pembicara, kalimat)`).
`npm run voices` hanya merekam kalimat yang belum punya berkas, dan menghapus rekaman yang kalimatnya sudah tidak dipakai.
`npm run voices -- --semua` menimpa **semua** berkas, termasuk rekaman sendiri.

## 🤝 Kontribusi

Semua boleh ikut: lapor bug, usul fitur, tambah pantun, perbaiki cerita, atau kirim pull request.
Baca dulu [CONTRIBUTING.md](CONTRIBUTING.md) dan [Kode Etik](CODE_OF_CONDUCT.md).

Sangat diharapkan:
- 🎙️ Rekaman suara asli (terutama penutur Lampung) untuk menggantikan suara sintetis.
- 🗣️ Koreksi bahasa dan budaya Lampung.
- 🪟 Dukungan build Windows dan Linux.
- 🎮 Dukungan gamepad dan layar sentuh.

## ⚠️ Catatan

Peta adalah versi mini yang disederhanakan, bukan peta navigasi. Suasana jalan terinspirasi pemberitaan
tentang jalan rusak, tambal swadaya warga, truk kelebihan muatan, dan kejahatan di jalan sepi.
Semua lokasi kejadian dan karakter di game adalah rekaan; penanda jalan rusak bukan data kondisi jalan asli,
dan bukan data kerawanan daerah mana pun.

## 📄 Lisensi

Kode sumber dirilis dengan [lisensi MIT](LICENSE) © 2026 Made Agus Andi Gunawan.

**Pengecualian:** berkas audio di `public/voice/` dihasilkan dari suara sistem Apple dan **tidak** diberikan
dengan lisensi MIT. Penggunaannya tunduk pada ketentuan lisensi macOS dari Apple. Jangan dipakai ulang,
disebarkan, atau dipakai komersial dari repo ini; ganti dulu dengan rekaman sendiri.
