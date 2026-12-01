// Lampu lalu lintas mode Jelajah: simpang mana yang berlampu, siklus hijau-kuning-merah, dan aturan berhenti.
// Murni angka dan data peta (tanpa grafis), jadi bisa dites di Node.
import { KELAS, SEDANG, PADAT, hash } from './aturan.js';

const PETAK = 500;
const JARAK_ANTAR_LAMPU = 120; // m, dua lampu tidak berdekatan
const JARI_LENGAN = 10; // m, arah lengan diukur ke titik sejauh ini dari simpul

// Lama tiap tahap (detik): hijau sumbu utama, hijau sumbu silang, kuning, dan merah semua.
export const SIKLUS = { hijau: [30, 22], kuning: 3, merah: 2 };
export const PANJANG_SIKLUS = SIKLUS.hijau[0] + SIKLUS.hijau[1] + 2 * (SIKLUS.kuning + SIKLUS.merah);

// Warna lampu untuk kedua sumbu pada waktu tertentu. `benih` 0..1 menggeser siklus tiap simpang.
export function fase(waktu, benih = 0) {
  const [g0, g1] = SIKLUS.hijau, { kuning: ky, merah: mr } = SIKLUS;
  const u = (((waktu + benih * PANJANG_SIKLUS) % PANJANG_SIKLUS) + PANJANG_SIKLUS) % PANJANG_SIKLUS;
  const tahap = [
    [g0, ['hijau', 'merah']], [ky, ['kuning', 'merah']], [mr, ['merah', 'merah']],
    [g1, ['merah', 'hijau']], [ky, ['merah', 'kuning']], [mr, ['merah', 'merah']],
  ];
  let awal = 0;
  for (const [lama, warna] of tahap) {
    if (u < awal + lama) return { warna, sisa: awal + lama - u };
    awal += lama;
  }
  return { warna: ['merah', 'merah'], sisa: 0 };
}

// Sumbu 0 = searah jalan utama simpang, sumbu 1 = jalan yang memotongnya.
export const sumbuArah = (yaw, yaw0) => (Math.abs(Math.sin(yaw - yaw0)) < Math.SQRT1_2 ? 0 : 1);

// Laju yang boleh dipakai kendaraan sejauh `jarak` (m) dari garis henti. Yang sudah melewati garis terus jalan.
export function lajuLampu(laju, jarak, warna) {
  if (warna === 'hijau' || jarak < -1) return laju;
  if (warna === 'kuning' && jarak < (laju * laju) / (2 * 3.2) + 1) return laju; // tidak sempat berhenti
  return jarak <= 0.3 ? 0 : Math.min(laju, Math.sqrt(2 * 3.2 * jarak));
}

// Simpang J di depan kendaraan yang berada di (x, z) menghadap yaw h? Mengembalikan sumbu dan jarak ke garis henti.
export function hadang(J, x, z, h) {
  const dx = J.x - x, dz = J.z - z;
  const maju = dx * Math.sin(h) + dz * Math.cos(h), samping = Math.abs(dx * Math.cos(h) - dz * Math.sin(h));
  if (maju < 0 || maju > 45 || samping > 6) return null;
  return { sumbu: sumbuArah(h, J.yaw0), jarak: maju - J.garis };
}

// Arah lengan dari simpul: ke titik sekitar JARI_LENGAN m di sepanjang jalan.
function arahLengan(p, a, langkah) {
  const n = p.length / 2, x = p[a * 2], z = p[a * 2 + 1];
  let j = a + langkah;
  while (j + langkah >= 0 && j + langkah < n && Math.hypot(p[j * 2] - x, p[j * 2 + 1] - z) < JARI_LENGAN) j += langkah;
  return Math.atan2(p[j * 2] - x, p[j * 2 + 1] - z);
}

const sudutSelisih = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const simpanan = new WeakMap();
const ambil = (peta, nama, kunci, buat) => {
  let semua = simpanan.get(peta);
  if (!semua) simpanan.set(peta, (semua = {}));
  const m = (semua[nama] ||= new Map());
  if (!m.has(kunci)) m.set(kunci, buat());
  return m.get(kunci);
};

// Simpul di petak (i, j) yang layak dipasangi lampu: tiga lengan atau lebih, minimal dua jalan kabupaten ke atas,
// satu di antaranya jalan provinsi ke atas, dan berada di kawasan padat. Perempatan di permukiman biasa
// juga berlampu kalau dua jalannya sama-sama besar.
function calon(peta, i, j) {
  return ambil(peta, 'calon', i * 100003 + j, () => {
    const x0 = i * PETAK, z0 = j * PETAK, simpul = new Map();
    for (const [id, k] of peta.segments(i, j)) {
      const road = peta.roads[id];
      if (road.cls < 1 || road.cls > 6) continue;
      const p = road.pts, a = k / 2;
      // Segmen ini adalah satu lengan di tiap ujungnya, menuju ujung yang lain.
      for (const [titik, langkah] of [[a, 1], [a + 1, -1]]) {
        const x = p[titik * 2], z = p[titik * 2 + 1];
        if (x < x0 || x >= x0 + PETAK || z < z0 || z >= z0 + PETAK) continue;
        const kunci = x * 4194304 + z;
        if (!simpul.has(kunci)) simpul.set(kunci, { x, z, mentah: [] });
        simpul.get(kunci).mentah.push({ cls: road.cls, yaw: arahLengan(p, titik, langkah) });
      }
    }
    const hasil = [];
    for (const s of simpul.values()) {
      if (s.mentah.length < 3) continue;
      // Jalan yang bertumpuk (dua garis di jalur yang sama) dihitung satu lengan.
      const arms = [];
      for (const m of s.mentah.sort((a, b) => a.cls - b.cls)) if (!arms.some((o) => sudutSelisih(o.yaw, m.yaw) < 0.2)) arms.push(m);
      if (arms.length < 3) continue;
      const kuat = arms.filter((a) => a.cls <= 3).length, utama = arms.filter((a) => a.cls <= 2).length;
      // Mulut gang atau jalan lingkungan di tepi jalan raya tidak dipasangi lampu.
      if (kuat < 2 || !utama || arms.filter((a) => a.cls <= 4).length < 3) continue;
      const padat = peta.densityAt(s.x, s.z);
      if (padat < PADAT && !(padat >= SEDANG && arms.length >= 4 && utama >= 2)) continue;
      hasil.push({ x: s.x, z: s.z, arms, rank: arms[0].cls * 100 - arms.length * 10 + hash(Math.round(s.x), Math.round(s.z)) });
    }
    return hasil;
  });
}

// Simpang berlampu di petak (i, j). Hasilnya sama untuk petak mana pun yang memintanya.
export function simpangBerlampu(peta, i, j) {
  return ambil(peta, 'simpang', i * 100003 + j, () => {
    const tetangga = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) tetangga.push(...calon(peta, i + a, j + b));
    const hasil = [];
    for (const c of calon(peta, i, j)) {
      if (tetangga.some((o) => o !== c && o.rank <= c.rank && (o.rank < c.rank || o.x < c.x || (o.x === c.x && o.z < c.z)) && Math.hypot(o.x - c.x, o.z - c.z) < JARAK_ANTAR_LAMPU)) continue;
      const yaw0 = c.arms[0].yaw;
      // Garis henti sedikit di luar badan simpang, dan zebra cross tepat di depannya.
      const garis = Math.max(...c.arms.filter((a) => a.cls <= 4).map((a) => KELAS[a.cls].half)) + 5.5;
      hasil.push({ key: `${c.x},${c.z}`, x: c.x, z: c.z, arms: c.arms, yaw0, garis, benih: hash(Math.round(c.x), Math.round(c.z)) });
    }
    return hasil;
  });
}
