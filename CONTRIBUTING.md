# Panduan Kontribusi

Makasih sudah mau ikut membangun Lampung Simulator! Bahasa Indonesia atau Inggris, dua-duanya boleh.

## Lapor bug atau usul fitur
Buka [issue](https://github.com/joeinus134131/lampung-simulator/issues) dan isi templatnya.
Untuk perubahan besar, diskusikan lewat issue dulu sebelum menulis kode.

## Alur pull request
1. Fork repo ini, lalu clone fork kamu.
2. Buat branch dari `main`: `git checkout -b fitur/nama-singkat` (atau `perbaikan/...`).
3. `npm install`, lalu `npm run dev` untuk mencoba.
4. Sebelum kirim, jalankan `npm test` dan `npm run build`.
5. Commit dengan pesan yang jelas, push, lalu buka PR ke `main`.

Satu PR untuk satu hal. Kalau ada perubahan tampilan, sertakan screenshot atau video pendek.

## Gaya kode
- JavaScript ES module, indentasi 2 spasi. Ikuti gaya berkas di sekitarnya.
- Teks di game dan komentar kode memakai Bahasa Indonesia.
- Jangan tambah dependensi tanpa dibahas dulu.
- Jaga performa: game harus tetap ringan.

## Menambah atau mengubah dialog
Setiap kalimat dialog butuh rekaman. Kalau kamu pakai macOS dan punya ffmpeg, jalankan `npm run voices`
dan ikutkan perubahan di `public/voice/`. Kalau tidak, tidak apa-apa: tulis di PR bahwa rekamannya belum ada.
Tes kelengkapan rekaman di CI hanya memberi peringatan dan tidak memblokir PR.

## Konten
- Hormati budaya, bahasa, suku, dan agama. Humor boleh, merendahkan tidak.
- Tanpa kekerasan eksplisit dan tanpa menuduh orang atau daerah nyata.
- Aset (gambar, model, audio) harus buatan sendiri atau berlisensi bebas yang jelas sumbernya.

## Lisensi
Dengan mengirim kontribusi, kamu setuju kontribusimu dirilis dengan [lisensi MIT](LICENSE).
Rekaman suara orang asli hanya boleh dikirim dengan izin dari pemilik suaranya.
