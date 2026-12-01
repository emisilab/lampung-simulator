// Aturan murni untuk obrolan di Jelajah 1:1, bisa dites tanpa browser.

// Tempat di Jelajah ke daerah yang punya catatan di Pustaka Lampung (bahan obrolan warga).
const DAERAH = {
  adipura: 'balam', rajabasa: 'balam', teluk: 'balam', panjang: 'balam', kemiling: 'balam', sukarame: 'balam',
  pringsewu: 'pringsewu', kotaagung: 'kotaagung', metro: 'metro', bandarjaya: 'terbanggi', menggala: 'menggala',
  liwa: 'liwa', krui: 'krui', kalianda: 'kalianda', siger: 'siger',
};
const RADIUS_DAERAH = 12000; // meter

export function idDaerah(tempat, titik) {
  let terbaik = null, jauh = RADIUS_DAERAH;
  for (const t of tempat) {
    const d = Math.hypot(t.x - titik.x, t.z - titik.z);
    if (d < jauh) (jauh = d), (terbaik = t);
  }
  return DAERAH[terbaik?.id] || 'kampung';
}

// Profesi pejalan kaki mengikuti penampilannya di jalan.
export function archWarga(jenis, acak) {
  if (jenis === 'remaja' || jenis === 'karyawan') return 'pemuda';
  if (jenis === 'bapak') return acak < 0.5 ? 'petani' : 'montir';
  return ['ibu', 'anak', 'pelajar', 'petani', 'ronda'].includes(jenis) ? jenis : 'pemuda';
}

// Kerumunan yang bisa diajak ngobrol (tempat parkir tidak berpenghuni).
export const ARCH_ROMBONGAN = {
  nongkrong: 'pemuda', ronda: 'ronda', gerobak: 'pedagang', pangkalan: 'pemuda', pelajar: 'pelajar',
  lapak: 'pedagang', tenda: 'pedagang', teras: 'ibu', main: 'anak', jamaah: 'sesepuh',
};

// Nomor tetap tiap rumah dari letaknya: penghuninya sama setiap kali dimainkan.
export const benihRumah = ({ x, z }) => (((Math.round(x) * 73856093) ^ (Math.round(z) * 19349663)) >>> 0) % 1000000;
