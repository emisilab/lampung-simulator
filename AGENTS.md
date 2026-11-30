# Panduan untuk agent AI

Berlaku untuk semua agent yang mengerjakan repo ini. Gaya kode, dialog, dan aturan konten ada di [CONTRIBUTING.md](CONTRIBUTING.md), ikuti juga.

## `main` selalu yang terbaru

`main` adalah versi final dan satu-satunya sumber build.

1. **Sebelum mulai:** jalankan `git fetch --all --prune`, lalu mulai dari `origin/main` terbaru di branch sendiri.
2. **Selesai satu pekerjaan:** gabungkan `origin/main` ke branch, jalankan `npm test` dan `npm run build`, push, lalu buka PR ke `main`.
3. **Segera gabungkan:** setelah cek `test` lulus, gabungkan PR itu (hanya kalau kamu punya akses tulis; kontributor luar menunggu maintainer). Pakai merge commit supaya terlihat branch mana yang sudah masuk. Pekerjaan setengah jadi dibiarkan sebagai PR draft.
4. **Jangan** push langsung ke `main`, jangan force push, dan jangan melewati perlindungan branch walaupun akunnya admin.

## Sebelum build aplikasi atau DMG

1. Periksa semua yang mungkin belum masuk: branch lokal dan remote (`git branch -a -vv`), `git worktree list`, `git stash list`, `git status`, dan `gh pr list`.
2. Pekerjaan selesai yang tertinggal digabungkan dulu lewat PR. Kalau belum jelas sudah selesai atau belum, tanyakan ke pemilik repo.
3. Branch yang digabung dengan squash tetap terlihat "belum masuk" menurut hash. Bandingkan isinya, misalnya `git diff <commit-branch> <commit-squash>`.
4. Build hanya dari `main` yang bersih dan sama dengan `origin/main`:

```bash
git switch main
git pull --ff-only
npm test
npm run app
```

## Lebih dari satu agent

- Pakai worktree terpisah (`git worktree add`) untuk tiap agent. Jangan mengedit folder yang sama secara bersamaan.
- Kalau menemukan perubahan yang bukan buatanmu, jangan ditimpa, dihapus, atau ikut di-commit tanpa bertanya.

## Rilis

Push tag `v*` memicu rilis publik. Lakukan hanya kalau pemilik repo memintanya. Nomor versi harus sama di `package.json`, `src-tauri/tauri.conf.json`, dan `src-tauri/Cargo.toml`.

Memasang aplikasi ke `/Applications` juga perlu persetujuan pemilik.
