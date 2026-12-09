// Aturan mode Jelajah 1:1: kelas jalan, kerusakan, kepadatan, begal, misi, dan pangkat.
// Murni data dan logika supaya bisa dites.
import { DIFFICULTY } from '../game/modes.js';

// half = setengah lebar perkerasan (m). Lebar dibuat mengikuti kisaran standar jalan Indonesia,
// bukan hasil ukur tiap ruas. limit = batas laju yang dianjurkan (km/jam).
// mantap = peluang satu potongan jalan masih layak (kira-kira mengikuti angka kemantapan yang diberitakan;
// jalan desa dan di bawahnya adalah perkiraan game). Titik rusaknya acak, bukan kondisi ruas asli.
export const KELAS = [
  { id: 'tol', nama: 'Jalan Tol', half: 7, limit: 100, mantap: 0.99, warna: '#3d7dd8' },
  { id: 'nasional', nama: 'Jalan Nasional (Lintas)', half: 4.5, limit: 60, mantap: 0.92, warna: '#e2553b' },
  { id: 'provinsi', nama: 'Jalan Provinsi', half: 3.5, limit: 60, mantap: 0.79, warna: '#e9a62f' },
  { id: 'kabupaten', nama: 'Jalan Kabupaten/Kota', half: 3, limit: 50, mantap: 0.48, warna: '#e8d44d' },
  { id: 'desa', nama: 'Jalan Desa/Kecamatan', half: 2.25, limit: 40, mantap: 0.45, warna: '#ffffff' },
  { id: 'lingkungan', nama: 'Jalan Lingkungan', half: 2, limit: 30, mantap: 0.7, warna: '#cfd3d6' },
  { id: 'gang', nama: 'Gang', half: 1.1, limit: 20, mantap: 0.65, warna: '#9aa0a6' },
  { id: 'tanah', nama: 'Jalan Tanah/Kebun', half: 1.5, limit: 20, mantap: 0, warna: '#a8653c' },
];

export const MULUS = 0, RETAK = 1, RUSAK = 2, TANAH = 3;
export const NAMA_KONDISI = ['mulus', 'retak', 'rusak berlubang', 'tanah'];

export function hash(a, b = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const POTONG = 300; // panjang satu potongan kondisi jalan (m)

export function kondisi(road, jarak, cls, unpaved) {
  if (unpaved) return TANAH;
  const r = hash(road, Math.floor(jarak / POTONG));
  const mantap = KELAS[cls].mantap;
  if (r < mantap) return r < mantap * 0.75 ? MULUS : RETAK;
  // Sisanya tidak mantap; sebagian kecil jalan desa dan kabupaten masih berupa tanah.
  return cls >= 3 && cls <= 4 && r > 1 - (1 - mantap) * 0.2 ? TANAH : RUSAK;
}

// Kepadatan sebuah petak 250 m dari panjang jalan lingkungan/gang (m) dan jenis lahannya.
export const SEPI = 0, DESA = 1, SEDANG = 2, PADAT = 3, NIAGA = 4, INDUSTRI = 5;
export const NAMA_KEPADATAN = ['Kebun / ruas sepi', 'Permukiman jarang', 'Permukiman', 'Permukiman padat', 'Kawasan niaga', 'Kawasan industri'];

export function kepadatan({ lokal = 0, utama = 0, lahan = null }) {
  if (lahan === 2) return INDUSTRI;
  if (lahan === 1) return NIAGA;
  if (lokal > 1400) return PADAT;
  if (lokal > 500 || (lahan === 0 && lokal > 200)) return SEDANG;
  if (lahan === 0 || lokal > 80 || utama > 600) return DESA;
  return SEPI;
}

// jarak antar bangunan di sepanjang jalan (m) dan peluang terisi.
export const ISI = [
  { jeda: 90, peluang: 0.1, jenis: [['saung', 0.6], ['warung', 0.4]] },
  { jeda: 24, peluang: 0.55, jenis: [['panggung1', 0.18], ['panggung2', 0.12], ['tembok1', 0.25], ['tembok2', 0.2], ['tembok3', 0.15], ['warung', 0.1]] },
  { jeda: 14, peluang: 0.8, jenis: [['tembok1', 0.3], ['tembok2', 0.28], ['tembok3', 0.24], ['warung', 0.1], ['ruko', 0.05], ['bengkel', 0.03]] },
  { jeda: 11, peluang: 0.97, jenis: [['tembok1', 0.31], ['tembok2', 0.3], ['tembok3', 0.27], ['warung', 0.08], ['ruko', 0.04]] },
  { jeda: 12, peluang: 0.92, jenis: [['ruko', 0.75], ['warung', 0.12], ['bengkel', 0.06], ['tembok1', 0.07]] },
  { jeda: 55, peluang: 0.6, jenis: [['pabrik', 0.7], ['bengkel', 0.2], ['warung', 0.1]] },
];

export function pilih(daftar, r) {
  let sisa = r;
  for (const [nilai, bobot] of daftar) if ((sisa -= bobot) <= 0) return nilai;
  return daftar[daftar.length - 1][0];
}

export const malam = (jam) => jam >= 18.5 || jam < 4.8;

// Peluang begal per detik. Hanya malam hari, di tempat sepi, dan tidak di jalan tol.
export function peluangBegal({ jam, padat, cls, laju, jedaSisa }) {
  if (jedaSisa > 0 || !malam(jam) || padat > SEPI || cls === 0 || laju < 2) return 0;
  const larut = jam >= 23 || jam < 4 ? 1.8 : 1;
  return 0.006 * larut * (cls >= 3 ? 1.5 : 1);
}

export const BATAS_CARI = 20 * 60; // detik waktu main untuk menemukan motor
export const radiusCari = (infoDidapat) => [900, 450, 180, 60][Math.min(3, infoDidapat)];

export const PANGKAT = [
  [0, 'Pendatang Baru'], [150, 'Anak Rantau'], [400, 'Tukang Ojek Andal'], [900, 'Penjelajah Lintas'],
  [1800, 'Jawara Jalanan'], [3500, 'Legenda Sang Bumi Ruwa Jurai'],
];
export const pangkat = (xp) => [...PANGKAT].reverse().find(([min]) => xp >= min)[1];

// Titik penting dengan koordinat perkiraan; di game ditempelkan ke jalan terdekat.
export const TEMPAT = [
  { id: 'adipura', nama: 'Tugu Adipura, Bandar Lampung', lon: 105.2610, lat: -5.4292 },
  { id: 'rajabasa', nama: 'Terminal Rajabasa', lon: 105.2365, lat: -5.3665 },
  { id: 'teluk', nama: 'Teluk Betung', lon: 105.2680, lat: -5.4470 },
  { id: 'panjang', nama: 'Pelabuhan Panjang', lon: 105.3180, lat: -5.4720 },
  { id: 'kemiling', nama: 'Kemiling', lon: 105.2120, lat: -5.4000 },
  { id: 'sukarame', nama: 'Sukarame', lon: 105.3050, lat: -5.3830 },
  { id: 'bandara', nama: 'Bandara Radin Inten II', lon: 105.1760, lat: -5.2420 },
  { id: 'pringsewu', nama: 'Pringsewu', lon: 104.9744, lat: -5.3580 },
  { id: 'kotaagung', nama: 'Kota Agung', lon: 104.6230, lat: -5.4930 },
  { id: 'metro', nama: 'Kota Metro', lon: 105.3067, lat: -5.1131 },
  { id: 'bandarjaya', nama: 'Bandar Jaya', lon: 105.2090, lat: -4.9400 },
  { id: 'kotabumi', nama: 'Kotabumi', lon: 104.8830, lat: -4.8270 },
  { id: 'menggala', nama: 'Menggala', lon: 105.2480, lat: -4.4800 },
  { id: 'liwa', nama: 'Liwa', lon: 104.0780, lat: -5.0350 },
  { id: 'krui', nama: 'Krui', lon: 103.9340, lat: -5.1900 },
  { id: 'kalianda', nama: 'Kalianda', lon: 105.5920, lat: -5.7340 },
  { id: 'siger', nama: 'Menara Siger, Bakauheni', lon: 105.7480, lat: -5.8660 },
];

// Titik mulai tambahan selain TEMPAT (kota kecil dan wisata), dikelompokkan untuk pilihan "Mulai dari mana?".
export const MULAI_TAMBAHAN = [
  { id: 'terbanggi', nama: 'Terbanggi Besar', lon: 105.23, lat: -4.82 },
  { id: 'tubaba', nama: 'Tulang Bawang Barat', lon: 105.08, lat: -4.55 },
  { id: 'pugung', nama: 'Pugung Raharjo', lon: 105.56, lat: -5.12 },
  { id: 'bagelen', nama: 'Bagelen, Pesawaran', lon: 105.13, lat: -5.4 },
  { id: 'kiluan', nama: 'Teluk Kiluan', lon: 105.0888, lat: -5.7573 },
  { id: 'sekalabrak', nama: 'Sekala Brak, Lampung Barat', lon: 104.06, lat: -4.93 },
  { id: 'tanjungsetia', nama: 'Tanjung Setia, Pesisir Barat', lon: 104.06, lat: -5.31 },
];
export const GRUP_MULAI = [
  { grup: 'Bandar Lampung', ids: ['adipura', 'rajabasa', 'teluk', 'panjang', 'kemiling', 'sukarame', 'bandara', 'bagelen'] },
  { grup: 'Kota dan kabupaten', ids: ['pringsewu', 'kotaagung', 'metro', 'bandarjaya', 'terbanggi', 'kotabumi', 'menggala', 'tubaba', 'kalianda'] },
  { grup: 'Pegunungan dan pesisir', ids: ['liwa', 'sekalabrak', 'krui', 'tanjungsetia', 'kiluan', 'pugung', 'siger'] },
];
// Titik mulai berkelompok: [{ grup, titik: [{ id, nama, lon, lat }] }].
export const daftarMulai = () => GRUP_MULAI.map(({ grup, ids }) => ({ grup, titik: ids.map((id) => TEMPAT.find((t) => t.id === id) || MULAI_TAMBAHAN.find((t) => t.id === id)) }));

export const JENIS_MISI = {
  paket: { nama: 'Antar Paket', cerita: 'Paket warga harus sampai sebelum waktunya habis.', perKm: 3200, dasar: 8000, xp: 12 },
  ojek: { nama: 'Ojek Penumpang', cerita: 'Antar dengan halus. Tabrakan dan lubang mengurangi tip.', perKm: 4000, dasar: 6000, xp: 14 },
  obat: { nama: 'Obat Darurat', cerita: 'Obat ditunggu keluarga pasien. Cepat, tapi tetap selamat.', perKm: 5500, dasar: 15000, xp: 22 },
  survei: { nama: 'Survei Jalan Rusak', cerita: 'Catat potongan jalan rusak di sekitar sini untuk dilaporkan.', perKm: 0, dasar: 45000, xp: 40, target: 4 },
  foto: { nama: 'Foto Perjalanan', cerita: 'Datangi tempatnya dan potret (tombol P).', perKm: 2500, dasar: 20000, xp: 25 },
};

// Waktu antar: jarak jalan dibagi laju santai, ditambah kelonggaran.
export const batasWaktu = (meter, jenis) => Math.round(meter / (jenis === 'obat' ? 11 : 9) + 60);

export function upah(jenis, meter, { benturan = 0, sisaWaktu = 1 } = {}) {
  const m = JENIS_MISI[jenis];
  const kotor = m.dasar + (meter / 1000) * m.perKm;
  const potong = jenis === 'ojek' ? Math.min(0.5, benturan * 0.08) : 0;
  const bonus = sisaWaktu > 0 && (jenis === 'paket' || jenis === 'obat') ? Math.min(0.2, sisaWaktu * 0.3) : 0;
  return {
    uang: Math.round((kotor * (1 - potong + bonus)) / 500) * 500,
    xp: Math.round(m.xp * (1 + Math.min(4, meter / 4000))),
  };
}

// Pilihan grafis: ketajaman gambar, bayangan, dan jarak model penuh (m). 'otomatis' menyesuaikan ketajaman sendiri.
export const KUALITAS = {
  otomatis: { nama: 'Otomatis', ratio: 1.5, bayangan: true, lod: 420 },
  tinggi: { nama: 'Tinggi', ratio: 1.5, bayangan: true, lod: 420 },
  sedang: { nama: 'Sedang', ratio: 1.1, bayangan: true, lod: 330 },
  hemat: { nama: 'Hemat', ratio: 0.85, bayangan: false, lod: 250 },
};

export const tingkat = (settings) => DIFFICULTY[settings?.level] || DIFFICULTY.menengah;
