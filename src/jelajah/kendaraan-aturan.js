// Aturan murni kendaraan di mode Jelajah, bisa dites tanpa browser.

// Isi pekarangan sama dengan campuran kendaraan warga di mode cerita.
const CAMPURAN = {
  kota: ['sepeda', 'sepeda', 'motor', 'motor', 'mobil', 'angkot', 'pickup', 'motor'],
  desa: ['sepeda', 'motor', 'motor', 'pickup', 'sepeda', 'mobil'],
  pesisir: ['sepeda', 'motor', 'pickup', 'motor'],
};

// Kira-kira satu dari 29 rumah punya kendaraan yang kelihatan di pekarangan.
export const punyaKendaraan = (nomor) => nomor % 29 === 0;

export function campuran(nomor, { pesisir = false, kota = false } = {}) {
  const isi = CAMPURAN[pesisir ? 'pesisir' : kota ? 'kota' : 'desa'];
  return isi[Math.floor(nomor / 29) % isi.length];
}

// Jenis kendaraan lalu lintas ke-i: motor, atau salah satu kendaraan besar sesuai urutan modelnya.
export const BESAR = ['angkot', 'truk', 'angkot', 'bus', 'angkot', 'truk', 'angkot', 'angkot'];
export const jenisLalu = (nomorModel) => (nomorModel < 0 ? 'motor' : BESAR[nomorModel % BESAR.length]);

// Akhir kejaran warga, sama dengan mode cerita: 'warga' atau 'kejar' (tertangkap), 'lolos', atau null.
export function ketemuPengejar({ jarak, waktu, ramai }) {
  // Di permukiman warga ikut mengepung kalau teriakan pengejar masih terdengar.
  if (ramai && waktu > 8 && jarak < 30) return 'warga';
  if (jarak > 75 || waktu > 30) return 'lolos';
  return jarak < 2.4 ? 'kejar' : null;
}
