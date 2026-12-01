// Aturan perilaku warga: profesi, jadwal harian, kepribadian, dan keputusan ikut berpetualang.
// Murni logika tanpa grafis, jadi bisa dites.
import { AMBIENT, EXCHANGES } from './talk-npc.js';

const SHIRTS = [0x2a9d8f, 0xe76f51, 0x457b9d, 0x8d5aa8, 0xe9c46a, 0x4f7f3a, 0xb5542f, 0x3b6fd4, 0xd9412f, 0x7a8f3a, 0x5a6b7a, 0xc9a24a, 0xa0334a, 0x2e7d6a];
const PANTS = [0x2f3b52, 0x3a2a1e, 0x27344f, 0x4a4f5a, 0x5a3a2a, 0x20242c, 0x3e4a3a, 0x6a5a45];
const SKINS = [0xc98e62, 0xb87d52, 0xd9a273, 0xa86f47, 0x8f5d3d, 0xe0b080];
const HAIRS = [0x1c1512, 0x2a1d16, 0x3a2a1e, 0x15110f, 0x4a3a2a];
const GRAY = [0xcfcbc4, 0xa9a59e, 0xe6e2da];
const SARONGS = [0x7a2f2f, 0x5a3a7a, 0x2f4a3a, 0x6f1420, 0x35506b];

// schedule: [jam mulai, kegiatan]. Kegiatan: work wander rest social errand eat school play guard sleep.
export const ARCHETYPES = {
  petani: {
    title: 'Petani', voice: 'Warga', role: 'pemungut', prefix: ['Pak', 'Wak'], hats: ['caping', 'caping', 'peci', null],
    names: ['Sutrisno', 'Mulyadi', 'Darmin', 'Karno', 'Sugeng', 'Paimin', 'Tohir', 'Anwar', 'Hasan', 'Rusdi', 'Zainal', 'Amir', 'Subur', 'Kasim'],
    scale: [0.97, 1.06], work: 'ladang', sarong: 0.12,
    schedule: [[4.8, 'work'], [11, 'rest'], [13.5, 'work'], [17, 'social'], [19, 'wander'], [21, 'sleep']],
  },
  pedagang: {
    title: 'Pedagang', voice: 'Warga Ibu', role: 'dagang', prefix: ['Bu', 'Mpok'], hats: ['kerudung', 'kerudung', null], female: true,
    names: ['Ning', 'Yati', 'Ina', 'Leni', 'Dewi', 'Nur', 'Lastri', 'Mirna', 'Tini', 'Eni', 'Wati', 'Rosna', 'Hanum'],
    scale: [0.93, 1], work: 'warung', sarong: 0.5,
    schedule: [[5.5, 'work'], [12, 'eat'], [13, 'work'], [20, 'social'], [21.5, 'sleep']],
  },
  ibu: {
    title: 'Ibu Rumah Tangga', voice: 'Warga Ibu', role: 'bekal', prefix: ['Bu', 'Mak'], hats: ['kerudung', 'kerudung', null], female: true,
    names: ['Sri', 'Rina', 'Aminah', 'Murni', 'Lilis', 'Sulastri', 'Marni', 'Nuraini', 'Titik', 'Fatimah', 'Halimah', 'Ida'],
    scale: [0.92, 1], work: 'rumah', sarong: 0.55,
    schedule: [[4.8, 'errand'], [7, 'work'], [10, 'errand'], [12, 'eat'], [14, 'social'], [17, 'wander'], [20, 'eat'], [21.5, 'sleep']],
  },
  anak: {
    title: 'Anak Kampung', voice: 'Warga Anak', role: 'penunjuk', prefix: ['Dek'], hats: [null, null, 'peci'], kid: true,
    names: ['Dimas', 'Rani', 'Bagas', 'Putri', 'Fajar', 'Intan', 'Rizky', 'Nia', 'Aldo', 'Salsa', 'Kevin', 'Citra'],
    scale: [0.6, 0.76], work: 'sekolah', sarong: 0,
    schedule: [[6.2, 'errand'], [7, 'school'], [12.5, 'play'], [17.5, 'wander'], [19, 'eat'], [20.5, 'sleep']],
  },
  pelajar: {
    title: 'Pelajar', voice: 'Warga Anak', role: 'pemandu', prefix: ['Kak'], hats: [null, 'kerudung', null], kid: true,
    names: ['Anisa', 'Reza', 'Dini', 'Gilang', 'Ayu', 'Rafi', 'Mawar', 'Bima', 'Tika', 'Yoga', 'Nabila', 'Hafiz'],
    scale: [0.86, 0.94], work: 'sekolah', sarong: 0,
    schedule: [[6.3, 'errand'], [7, 'school'], [13, 'social'], [16, 'wander'], [18.5, 'eat'], [21.5, 'sleep']],
  },
  pemuda: {
    title: 'Pemuda', voice: 'Warga', role: 'pengawal', prefix: ['Bang', 'Mas'], hats: [null, 'helm', null, 'peci'],
    names: ['Rizal', 'Dedi', 'Andre', 'Yoga', 'Eko', 'Bayu', 'Hendra', 'Ilham', 'Rangga', 'Fikri', 'Doni', 'Arif'],
    scale: [0.98, 1.08], work: 'warung', sarong: 0.03,
    schedule: [[8, 'work'], [12, 'eat'], [13, 'social'], [17, 'wander'], [19, 'social'], [0.5, 'sleep'], [7.5, 'errand']],
  },
  sesepuh: {
    title: 'Sesepuh', voice: 'Warga Sepuh', role: 'penasihat', prefix: ['Wak', 'Mbah', 'Pak Haji'], hats: ['peci', 'peci', 'caping'], elder: true,
    names: ['Ismail', 'Karto', 'Soleh', 'Dullah', 'Parman', 'Rahim', 'Marzuki', 'Hamid'],
    scale: [0.93, 0.99], work: 'masjid', sarong: 0.6,
    schedule: [[4.8, 'wander'], [7, 'rest'], [11, 'eat'], [13, 'rest'], [16, 'social'], [18, 'wander'], [20.5, 'sleep']],
  },
  nelayan: {
    title: 'Nelayan', voice: 'Warga', role: 'penunjuk', prefix: ['Bang', 'Pak'], hats: ['caping', null, 'caping'],
    names: ['Darus', 'Samad', 'Jali', 'Rohim', 'Ujang', 'Basri', 'Sabar', 'Udi'],
    scale: [0.98, 1.06], work: 'dermaga', sarong: 0.05,
    schedule: [[4, 'work'], [11, 'rest'], [15, 'work'], [18, 'social'], [21, 'sleep']],
  },
  montir: {
    title: 'Montir', voice: 'Warga', role: 'montir', prefix: ['Bang', 'Mas'], hats: [null, 'helm', null],
    names: ['Heri', 'Tarno', 'Jono', 'Slamet', 'Wahyu', 'Agus', 'Dani'],
    scale: [0.98, 1.06], work: 'bengkel', sarong: 0,
    schedule: [[8, 'work'], [12, 'eat'], [13, 'work'], [17.5, 'social'], [20, 'sleep']],
  },
  guru: {
    title: 'Guru', voice: 'Warga Ibu', role: 'pemandu', prefix: ['Bu Guru'], hats: ['kerudung', null], female: true,
    names: ['Fitri', 'Endang', 'Ratih', 'Susi', 'Hesti', 'Maya'],
    scale: [0.93, 0.99], work: 'sekolah', sarong: 0,
    schedule: [[6.5, 'school'], [13, 'errand'], [15, 'rest'], [17, 'wander'], [20, 'sleep']],
  },
  ronda: {
    title: 'Petugas Ronda', voice: 'Warga', role: 'pengawal', prefix: ['Pak'], hats: ['peci', 'peci', null],
    names: ['Min', 'Karim', 'Dul', 'Yanto', 'Ahmad', 'Sobri', 'Udin'],
    scale: [0.98, 1.06], work: 'pos', sarong: 0.4,
    schedule: [[4.8, 'sleep'], [17, 'rest'], [18.4, 'guard']],
  },
};

export const ARCH_IDS = Object.keys(ARCHETYPES);

// Kegiatan di luar ruangan yang berhenti kalau hujan deras.
export const OUTDOOR = new Set(['work', 'wander', 'social', 'play', 'errand', 'rest', 'school']);
// Kegiatan yang tetap jalan walau hujan karena tempatnya sudah beratap.
const COVERED = new Set(['pedagang', 'montir', 'ronda', 'guru']);

// Isi tiap daerah. Angka = bobot peluang muncul.
const MIX = {
  kota: { pedagang: 3, ibu: 3, pemuda: 3, pelajar: 2, anak: 2, guru: 1, montir: 1.2, sesepuh: 1, petani: 0.3 },
  desa: { petani: 4, ibu: 2.4, pedagang: 1.4, anak: 2, sesepuh: 2, pemuda: 1.5, pelajar: 1, guru: 0.6, montir: 0.5 },
  pesisir: { nelayan: 4, pedagang: 2, ibu: 2, anak: 2, pemuda: 2, sesepuh: 1.4, petani: 0.4, montir: 0.8, pelajar: 1, guru: 0.4 },
};
const KIND = {
  balam: 'kota', metro: 'kota', pringsewu: 'kota', menggala: 'kota', kalianda: 'kota',
  terbanggi: 'desa', kambas: 'desa', liwa: 'desa', kotaagung: 'pesisir', krui: 'pesisir', kiluan: 'pesisir', siger: 'pesisir',
};
export const COUNT = { balam: 18, metro: 10, pringsewu: 9, menggala: 8, kalianda: 9, siger: 5 };
export const placeCount = (id) => COUNT[id] ?? 8;

export function weighted(rand, weights) {
  const entries = Object.entries(weights).filter(([, w]) => w > 0);
  let roll = rand() * entries.reduce((s, [, w]) => s + w, 0);
  for (const [k, w] of entries) if ((roll -= w) <= 0) return k;
  return entries[entries.length - 1][0];
}
const pick = (rand, list) => list[Math.floor(rand() * list.length)];
const between = (rand, [a, b]) => a + (b - a) * rand();

// Susunan profesi sebuah daerah: tiap profesi muncul dulu sekali, sisanya mengikuti bobot.
export function crowdPlan(rand, placeId, count = placeCount(placeId)) {
  const mix = MIX[KIND[placeId] || 'kota'];
  const out = Object.entries(mix).filter(([, w]) => w >= 1).sort((a, b) => b[1] - a[1]).map(([k]) => k).slice(0, count);
  while (out.length < count) out.push(weighted(rand, mix));
  return out;
}

// Langkah kaki mengikuti usia dan kebiasaan: sesepuh pelan, anak-anak lincah.
const PACE = { sesepuh: 0.7, anak: 1.18, pelajar: 1.08, pemuda: 1.12, petani: 1.02, nelayan: 1.02, ibu: 0.95, pedagang: 0.95, guru: 0.95 };
const HOBBIES = ['memancing', 'main catur', 'memelihara burung', 'membaca koran bekas', 'nonton bola', 'menanam bunga', 'bersepeda pagi', 'main layangan', 'memasak', 'bermain gitar'];
const WORRIES = ['harga cabai', 'jalan berlubang', 'listrik padam', 'sinyal ponsel', 'hujan yang tak turun', 'anak-anak sekolah', 'harga pupuk', 'banjir kecil'];

export function makeProfile(rand, archId, placeId, n, taken = new Set()) {
  const a = ARCHETYPES[archId];
  let name = '', tries = 0;
  do name = `${pick(rand, a.prefix)} ${pick(rand, a.names)}`; while (taken.has(name) && ++tries < 12);
  taken.add(name);
  const hat = pick(rand, a.hats);
  const look = {
    shirt: pick(rand, SHIRTS), pants: pick(rand, PANTS), skin: pick(rand, SKINS),
    hair: a.elder ? pick(rand, GRAY) : pick(rand, HAIRS), hat, scale: between(rand, a.scale),
    sarong: rand() < a.sarong ? pick(rand, SARONGS) : null,
  };
  if (a.kid) look.pants = pick(rand, [0x2f3b52, 0x20242c, 0x6a5a45]); // seragam biasa
  return {
    id: `${placeId}-${n}`, arch: archId, name, title: a.title, voice: a.voice, role: a.role, place: placeId, look,
    traits: { sociable: 0.25 + rand() * 0.75, brave: rand(), honest: 0.35 + rand() * 0.65, chatty: rand() },
    pace: PACE[archId] || 1, mass: Math.round(62 * look.scale ** 3),
    hobby: pick(rand, HOBBIES), worry: pick(rand, WORRIES), age: a.kid ? 8 + Math.floor(rand() * 9) : a.elder ? 62 + Math.floor(rand() * 20) : 22 + Math.floor(rand() * 38),
  };
}

// ---------- Jadwal ----------
export function activityFor(archId, hour) {
  const list = ARCHETYPES[archId].schedule.slice().sort((a, b) => a[0] - b[0]);
  let kind = list[list.length - 1][1];
  for (const [from, k] of list) if (hour >= from) kind = k;
  return kind;
}

// Kegiatan sebenarnya setelah memperhitungkan hujan (gerimis maupun deras) dan peran jaga.
export function effectiveActivity(archId, hour, rain = 0) {
  const kind = activityFor(archId, hour);
  if (rain >= 0.28 && OUTDOOR.has(kind) && !COVERED.has(archId)) return 'shelter';
  return kind;
}

// ---------- Hubungan ----------
export const rapportTier = (n = 0) => (n >= 10 ? 'sahabat' : n >= 5 ? 'akrab' : n >= 2 ? 'kenal' : 'asing');

// Nama yang ditampilkan di atas kepala: orang asing hanya terlihat profesinya.
export const tagName = (profile, rapport = 0) => (rapport >= 1 ? profile.name : profile.title);

export const MAX_CREW = 2;

// Apakah warga mau diajak jalan? why dipakai untuk memilih kalimat penolakan.
export function joinVerdict(profile, { rep = 50, rapport = 0, crew = 0, hour = 12, activity = 'wander', night = false } = {}) {
  if (crew >= MAX_CREW) return { ok: false, why: 'penuh' };
  if (rep < 30) return { ok: false, why: 'curiga' };
  if (rapport < 2) return { ok: false, why: 'asing' };
  if (profile.arch !== 'ronda' && (night || hour >= 21 || hour < 4.8)) return { ok: false, why: 'malam' };
  if (profile.traits.sociable < 0.35 || (['work', 'school'].includes(activity) && profile.traits.sociable < 0.55 && rapport < 5)) return { ok: false, why: 'sibuk' };
  return { ok: true, why: 'ok' };
}

// Teman jalan pergi kalau pemain berbuat yang tidak disukai. honest tinggi = lebih mudah marah.
export const leavesOnTheft = (profile) => profile.traits.honest > 0.4;

// ---------- Kalimat ----------
export function ambientLine(rand, archId, activity) {
  const own = AMBIENT[archId]?.[activity];
  const pool = own && rand() < 0.65 ? own : AMBIENT.umum[activity] || AMBIENT.umum.wander;
  return pick(rand, pool);
}

// Obrolan dua warga: pilih yang cocok pasangannya, kalau tidak ada pakai yang bebas.
export function pickExchange(rand, a, b, { rain = 0, rough = false } = {}) {
  const exact = EXCHANGES.filter((e) => e.pair && ((e.pair[0] === a && e.pair[1] === b) || (e.pair[0] === b && e.pair[1] === a)));
  const free = EXCHANGES.filter((e) => !e.pair && (e.tone !== 'cuaca' || rain > 0.2) && (e.tone !== 'jalan' || rough || rand() < 0.4));
  const pool = exact.length && rand() < 0.75 ? exact : free;
  const e = pick(rand, pool);
  // Kalau pasangannya terbalik, urutan pembicara ikut dibalik.
  const flip = e.pair && e.pair[0] !== a && e.pair[0] === b;
  return e.lines.map(([who, text]) => [flip ? 1 - who : who, text]);
}

const COMPASS = ['utara', 'timur laut', 'timur', 'tenggara', 'selatan', 'barat daya', 'barat', 'barat laut'];
// Utara = -Z (lihat geo.js). Hasil: nama arah mata angin.
export function compass(dx, dz) {
  const a = Math.atan2(dx, -dz);
  return COMPASS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];
}

export const distanceWords = (m) => (m > 1000 ? `${(m / 1000).toFixed(1).replace('.', ',')} kilometer` : `${Math.max(10, Math.round(m / 10) * 10)} meter`);
