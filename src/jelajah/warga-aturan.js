// Aturan kehidupan mode Jelajah: seberapa ramai, siapa yang keluar, dan apa katanya. Murni angka.
import { SEPI, DESA, SEDANG, PADAT, NIAGA, INDUSTRI } from './aturan.js';

// Seberapa ramai jalanan pada jam tertentu (0..1).
export function keramaian(jam) {
  if (jam < 4.5) return 0.08;
  if (jam < 6) return 0.45;
  if (jam < 9) return 1;
  if (jam < 15.5) return 0.75;
  if (jam < 19) return 1;
  if (jam < 21.5) return 0.6;
  return 0.22;
}

// Urutan mengikuti SEPI, DESA, SEDANG, PADAT, NIAGA, INDUSTRI.
const PEJALAN = [3, 22, 52, 80, 90, 30];
const KENDARAAN = [6, 14, 28, 40, 46, 24];
export const MAKS_KENDARAAN = Math.max(...KENDARAAN);
export const MAKS_ROMBONGAN = 48;

// Jalan besar yang melewati permukiman lebih ramai daripada lingkungan di sekitarnya.
export const ramaiJalan = (padat, cls) => (cls >= 1 && cls <= 3 && (padat === DESA || padat === SEDANG) ? padat + 1 : padat);

export const jumlahPejalan = (padat, jam) => Math.round(PEJALAN[padat] * keramaian(jam));
export const jumlahKendaraan = (padat, jam) => Math.max(2, Math.round(KENDARAAN[padat] * (0.25 + 0.75 * keramaian(jam))));

const jamSekolah = (jam) => (jam >= 6 && jam < 7.5) || (jam >= 12 && jam < 14);
const gelap = (jam) => jam >= 21.5 || jam < 4.5;
const WAKTU_SALAT = [[4.6, 5.3], [11.9, 12.7], [15.2, 15.9], [17.9, 18.6], [19.1, 19.8]];
export const jamSalat = (jam) => WAKTU_SALAT.some(([a, b]) => jam >= a && jam < b);

// Siapa yang sedang berjalan kaki. r = angka acak 0..1.
export function jenisWarga(jam, padat, r) {
  if (gelap(jam)) return r < 0.6 ? 'ronda' : 'bapak';
  if (jamSekolah(jam) && padat !== INDUSTRI && r < 0.4) return 'pelajar';
  if ((padat === SEPI || padat === DESA) && jam >= 5.5 && jam < 17.5 && r < 0.65) return 'petani';
  const s = (r * 7.3) % 1;
  if (padat === NIAGA || padat === INDUSTRI) return s < 0.35 ? 'karyawan' : s < 0.65 ? 'ibu' : s < 0.85 ? 'remaja' : 'bapak';
  return s < 0.3 ? 'bapak' : s < 0.62 ? 'ibu' : s < 0.82 ? 'remaja' : 'anak';
}

// Kerumunan di depan sebuah tempat (warung, ruko, bengkel, sekolah, masjid). null = sedang sepi.
export function jenisKerumunan(tipe, jam, r) {
  // Teras rumah: keluarga bersantai pagi dan sore, anak-anak bermain saat tidak jam sekolah.
  if (tipe === 'teras') {
    if (gelap(jam) || r > 0.7 * keramaian(jam)) return null;
    return (r * 13.7) % 1 < 0.35 && jam >= 15 && jam < 18 ? 'main' : 'teras';
  }
  // Lapak pinggir jalan: sayur pagi-siang, warung tenda sore sampai malam.
  if (tipe === 'lapak') {
    if (jam >= 5 && jam < 14) return r < 0.9 ? 'lapak' : null;
    return jam >= 16.5 && jam < 23 && r < 0.75 ? 'tenda' : null;
  }
  if (tipe === 'masjid') return jamSalat(jam) ? 'jamaah' : r < 0.15 && !gelap(jam) ? 'nongkrong' : null;
  if (tipe === 'sekolah') return jamSekolah(jam) ? 'pelajar' : jam >= 7.5 && jam < 12 && r < 0.4 ? 'gerobak' : null;
  if (gelap(jam)) return tipe === 'warung' && r < 0.3 ? 'ronda' : null;
  if (r > 0.5 + 0.48 * keramaian(jam)) return null;
  const s = (r * 13.7) % 1;
  if (tipe === 'bengkel') return s < 0.5 ? 'parkir' : 'nongkrong';
  if (tipe === 'ruko') return s < 0.4 ? 'parkir' : s < 0.7 ? 'gerobak' : s < 0.85 ? 'pangkalan' : 'nongkrong';
  return s < 0.5 ? 'nongkrong' : s < 0.7 ? 'parkir' : s < 0.85 ? 'gerobak' : 'pangkalan';
}

export const SAPAAN = {
  bapak: ['Tabik pun! Api kabar?', 'Mau ke mana, Dek?', 'Mampir, ngopi dulu!', 'Pelan-pelan, banyak anak kecil.'],
  ibu: ['Hati-hati di jalan ya, Nak.', 'Tabik pun! Dari mana?', 'Mau ke pasar dulu, Dek.'],
  remaja: ['Yo, Bang! Motornya keren.', 'Mau ke mana, Bang?', 'Santai, Bang!'],
  anak: ['Om, om! Klakson dong!', 'Daaah!', 'Motornya merah!'],
  pelajar: ['Permisi, Kak!', 'Sudah mau bel, nih!', 'Hati-hati, Kak!'],
  petani: ['Tabik pun! Dari kota, ya?', 'Awas, di depan jalannya jelek.', 'Mau ke kebun dulu.'],
  karyawan: ['Permisi, ya.', 'Macet terus jam segini.', 'Buru-buru, Bang.'],
  ronda: ['Malam-malam begini mau ke mana?', 'Jangan lewat ruas sepi sendirian, Dek.', 'Hati-hati begal. Cari jalan yang ramai.'],
};
export const SERUAN = {
  gerobak: ['Bakso, bakso!', 'Es dawet, segar!', 'Siomay, Kak!'],
  pangkalan: ['Ojek, Bang?', 'Antre dulu, giliran saya.'],
  nongkrong: ['Mampir, Bang!', 'Duduk sini dulu!'],
  ronda: ['Siapa itu? Oh, silakan lewat.', 'Hati-hati di jalan sepi.'],
  lapak: ['Sayurnya, Bu! Masih segar.', 'Dipilih, dipilih!', 'Pisangnya manis, Kak.'],
  tenda: ['Pecel lele, Bang!', 'Nasi goreng hangat!', 'Mampir makan dulu!'],
  teras: ['Mampir, Dek!', 'Sore-sore begini enaknya ngopi.'],
  main: ['Gol!', 'Oper sini!'],
};
export const KAGET = ['Eh, awas!', 'Pelan-pelan, Bang!', 'Astaga, kaget!'];
export const MARAH = ['Hati-hati kalau naik motor!', 'Aduh! Lihat jalan dong, Bang!'];

// Menyenggol pejalan kaki: ganti biaya berobat dan XP berkurang. Di bawah ±13 km/jam hanya ditegur.
export function rugiSenggol(laju) {
  if (laju < 3.5) return null;
  return { uang: Math.min(50000, Math.round((laju * 2500) / 500) * 500), xp: Math.min(40, Math.round(laju * 2)) };
}
