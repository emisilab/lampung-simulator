// Warna daerah yang diambil dari knowledge base: sapaan menurut dialek, bahan obrolan warga
// menurut profesi dan daerahnya, lapak hasil bumi, serta jarak asli. Data murni, bisa dites.
import { PLACE_KB, regionById } from '../data/lampung-kb.js';
import { SCALE } from '../world/geo.js';

// Dialek yang paling lazim terdengar di tiap daerah: A (api) atau O (nyo).
const DIALECT_O = new Set(['menggala', 'metro', 'terbanggi', 'kambas', 'tubaba']);
// Desa cabang tidak punya profil sendiri, jadi meminjam daerah induknya.
const VILLAGE_REGION = {
  bagelen: 'pesawaran', talangindah: 'pringsewu', seputihraman: 'lampung_tengah', pugung: 'lampung_timur', tubaba: 'tulang_bawang_barat',
  waykanan: 'way_kanan', sekalabrak: 'lampung_barat', tanjungsetia: 'pesisir_barat', gigihiu: 'tanggamus', canti: 'lampung_selatan',
};

export const regionOf = (placeId) => regionById(PLACE_KB[placeId]?.regionId || VILLAGE_REGION[placeId]) || null;
export const dialectOf = (placeId) => (DIALECT_O.has(placeId) ? 'O' : 'A');

export const localGreeting = (placeId) => (dialectOf(placeId) === 'O' ? 'Tabik pun! Nyo kabar?' : 'Tabik pun! Api kabar?');

const lower = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const clean = (s) => s.replace(/\s*\([^)]*\)/g, '').trim();

// Kalimat-kalimat soal daerah sendiri. Tiap profesi membahas hal yang memang dekat dengannya.
export function localTopics(placeId, arch) {
  const r = regionOf(placeId);
  if (!r) return [];
  const [crop, second] = r.commodities.map(clean);
  const [food, food2] = r.culinary.map(clean);
  const [sight, sight2] = r.landmarks.map(clean);
  const tip = PLACE_KB[placeId]?.roadTip;
  const by = {
    petani: [`Di daerah sini yang paling banyak diurus orang itu ${lower(crop)}.`, `Selain ${lower(crop)}, ${lower(second)} juga jadi sandaran dapur kami.`],
    pedagang: [`Kalau cari oleh-oleh, tanyakan ${food}. Itu khasnya sini.`, `Pembeli paling sering nanya ${food2}. Cobalah kalau sempat.`],
    ibu: [`Di rumah kami sering bikin ${food}. Resepnya turun dari orang tua.`, `Kalau ada tamu, enaknya disuguhi ${food2}.`],
    anak: [`Kak, sudah pernah ke ${sight}? Aku mau diajak ke sana!`, `Kata Ibu, nanti sore dibuatkan ${food}.`],
    pelajar: [`Di sekolah kami pernah bahas ${sight}. Itu kebanggaan daerah sini.`, r.fact],
    guru: [r.fact, `Anak-anak saya ajak mengenal ${sight2}, supaya tahu daerahnya sendiri.`],
    sesepuh: [`Adat di sini: ${lower(r.adat)}. Jaga sopan santunnya, ya.`, 'Pegang piil pesenggiri, Nak. Harga diri itu dijaga lewat kelakuan, bukan lewat omongan.', 'Nemui nyimah itu artinya ramah pada tamu. Makanya mampir dulu, jangan buru-buru.'],
    nelayan: [`Hasil laut dan air di sini ikut menghidupi warga ${clean(r.capital)}.`, `Habis melaut, paling nikmat makan ${food}.`],
    montir: [tip, 'Pelek penyok sama ban bocor itu langganan. Lubangnya jangan dihajar.'],
    pemuda: [`Kalau mau jalan-jalan, mampir ke ${sight}. Bagus buat foto.`, tip],
    ronda: [tip, `Tamu yang lewat sini biasanya menuju ${sight}. Hati-hati kalau sudah gelap.`],
  };
  return (by[arch] || [r.fact]).filter(Boolean);
}

// Satu satuan dunia setara berapa meter di peta asli (1 derajat kurang lebih 111 km).
export const METERS_PER_UNIT = 111000 / SCALE;
export const realKm = (units) => (units * METERS_PER_UNIT) / 1000;

// Lapak hasil bumi di tepi jalan. price 0 = hanya bisa dilihat.
export const STALLS = {
  lapakNanas: { action: 'Beli nanas madu', price: 6000, boost: 35, text: 'Nanas Lampung Tengah dikupas di tempat. Manisnya bikin segar lagi.' },
  lapakKeripik: { action: 'Beli keripik pisang', price: 8000, boost: 30, text: 'Keripik pisang khas Bandar Lampung, renyah sampai gigitan terakhir.' },
  lapakKopi: { action: 'Beli kopi robusta', price: 5000, boost: 45, text: 'Kopi robusta dataran tinggi. Mata langsung terang.' },
  lapakPisang: { action: 'Beli pisang setandan', price: 7000, boost: 30, text: 'Pisang dari kebun Lampung Selatan, sebagian diseberangkan lewat Bakauheni.' },
  lapakLada: { action: 'Beli lada hitam', price: 9000, boost: 15, text: 'Lada hitam Lampung sudah lama dikenal pedagang dari jauh.' },
  rakIkan: { action: 'Beli ikan asin', price: 10000, boost: 25, text: 'Ikan asin dijemur di rak bambu. Aromanya tidak bisa disembunyikan.' },
  lapakSingkong: { action: 'Beli singkong rebus', price: 4000, boost: 25, text: 'Singkong rebus hangat. Lampung salah satu penghasil singkong terbesar.' },
  jemurGabah: { action: 'Lihat jemuran gabah', price: 0, boost: 0, text: 'Gabah dijemur dan dibalik pakai garu. Kalau mendung, buru-buru digulung.' },
  getahDamar: { action: 'Lihat getah damar', price: 0, boost: 0, text: 'Getah damar mata kucing dari Repong Damar, hutan yang ditanam dan dijaga turun-temurun di Krui.' },
};

// Lapak apa yang muncul di sekitar tiap daerah.
export const PLACE_STALLS = {
  balam: ['lapakKeripik'], pringsewu: ['jemurGabah'], metro: ['jemurGabah'], terbanggi: ['lapakNanas', 'lapakSingkong'],
  kambas: ['lapakLada', 'lapakSingkong'], menggala: ['lapakSingkong'], liwa: ['lapakKopi'], krui: ['getahDamar', 'rakIkan'],
  kotaagung: ['rakIkan', 'lapakKopi'], kiluan: ['rakIkan'], kalianda: ['lapakPisang', 'rakIkan'], siger: ['lapakPisang'],
};
