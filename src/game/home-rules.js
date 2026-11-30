// Aturan rumah, warung, toko, dan SPBU yang berpenghuni: siapa tinggal di mana, siapa yang
// sedang di rumah, apa jadinya kalau pintu diketok, dan jam buka warung. Murni logika, bisa dites.
import { ARCHETYPES, makeProfile, activityFor } from './npc-rules.js';
import { rng } from '../core/math.js';
import { STILT, STILT_SPOTS } from '../world/stilt.js';

export const HOUSE_TYPES = new Set(['tembok1', 'tembok2', 'tembok3', 'panggung1', 'panggung2', 'bali']);

export function siteKind(type) {
  if (HOUSE_TYPES.has(type)) return 'rumah';
  if (type === 'warung') return 'warung';
  if (type === 'ruko') return 'toko';
  if (type === 'spbu') return 'spbu';
  if (type === 'bengkel') return 'bengkel';
  return null;
}

// Bentuk bangunan (lihat prefabs.js). Koordinat lokal dalam meter, depan bangunan = +Z.
// knock = tempat pemain berdiri mengetok, door = ambang pintu tempat penghuni muncul (x, z, tinggi lantai),
// leaf = daun pintu (z muka, tinggi tengah, lebar, tinggi, warna), porch/yard = tempat bersantai/menyapu.
const SHAPES = {
  tembok: {
    knock: [0, 4.3], knockR: 2.4, door: [0, 2.95, 0.38], leaf: { z: 2.54, y: 1.48, w: 1.35, h: 2.16, color: 0x6b4126 },
    porch: [-2.9, 3.5, 0.38], yard: [-5.2, 2.6, 0],
  },
  // Rumah panggung bisa dinaiki: ruang dalam, serambi, dan tangga (denah di world/stilt.js).
  panggung: {
    walk: true, knock: [0, 5.2], knockR: 2.6, door: [0, 1.5, STILT.floor],
    leaf: { z: STILT.front, y: STILT.floor + STILT.doorHeight / 2, w: STILT.doorHalf * 2, h: STILT.doorHeight, color: 0x7a4f2c },
    porch: [2.3, 2.7, STILT.floor], yard: [-5.4, 3.0, 0],
  },
  bali: {
    knock: [0, 2.6], knockR: 2.8, door: [0, 1.0, 0.16], leaf: { z: 0.47, y: 1.2, w: 1.17, h: 1.92, color: 0xd9a520 },
    porch: [2.6, 1.4, 0.16], yard: [-3.2, 2.0, 0],
  },
};
export const shapeOf = (type) => SHAPES[type.replace(/\d+$/, '')] || null;

export const WARUNG = { seller: [3.1, 1.75], bench: [[-5.0, 2.38], [-3.9, 2.38]], counter: [0.6, 2.95], seatY: 0.1, enter: [1.5, 7.5] };
export const TOKO = { keeper: [1.6, 3.25], enter: [0, 8] };
export const SPBU = { pumps: [-3, 1, 5], post: 0.9, lane: 2.05, cashier: [1.5, -3.75], wing: 11 };
export const BENGKEL = { mechanic: [-0.8, 2.35], price: 5000 };
export const STORY_SHOP = { keeper: [0, 2.55], patron: [-2.15, 3.15] };

// Ubah titik lokal bangunan jadi koordinat dunia (sama seperti props dan scenery).
export function toWorld(it, lx, lz) {
  const c = Math.cos(it.rot), s = Math.sin(it.rot);
  return { x: it.x + lx * c + lz * s, z: it.z - lx * s + lz * c };
}

// ---------- Penghuni ----------
// Rumah tangga ditentukan dari nomor bangunan: selalu sama setiap kali dimainkan.
const HOUSEHOLDS = [
  ['petani', 'ibu', 'anak'], ['petani', 'ibu'], ['pedagang', 'pemuda'], ['sesepuh', 'ibu', 'pelajar'],
  ['montir', 'ibu', 'anak'], ['guru', 'petani', 'pelajar'], ['nelayan', 'ibu', 'anak'], ['sesepuh'], ['ibu', 'anak', 'anak'],
];

// Kampung transmigran Bali di Lampung memakai nama Bali.
const BALI_NAMES = ['Wayan', 'Made', 'Nyoman', 'Ketut', 'Putu', 'Komang', 'Kadek', 'Gede'];
const baliName = (p, rand) => {
  const a = ARCHETYPES[p.arch];
  const prefix = a.kid ? 'Dek' : a.female ? (a.elder ? 'Dadong' : 'Mbok') : a.elder ? 'Pekak' : 'Bli';
  return `${prefix} ${BALI_NAMES[Math.floor(rand() * BALI_NAMES.length)]}`;
};

export function household(seed, placeId = 'kampung', { coast = false, bali = false } = {}) {
  const rand = rng(911 + seed * 7);
  let plan = HOUSEHOLDS[Math.floor(rand() * HOUSEHOLDS.length)].slice();
  if (!coast) plan = plan.map((a) => (a === 'nelayan' ? 'petani' : a));
  const taken = new Set();
  return plan.map((arch, n) => {
    const p = { ...makeProfile(rand, arch, `rumah${seed}`, n, taken), place: placeId };
    if (bali) p.name = baliName(p, rand);
    return p;
  });
}

// Penghuni yang menjaga rumah: ibu rumah tangga bekerja di rumah, yang lain pulang saat istirahat/makan/tidur.
const AT_HOME = new Set(['rest', 'eat', 'sleep']);
export function isHome(profile, hour, rain = 0) {
  const act = activityFor(profile.arch, hour);
  if (AT_HOME.has(act)) return true;
  if (ARCHETYPES[profile.arch].work === 'rumah' && act === 'work') return true;
  // Hujan deras: sebagian besar orang memilih pulang dan berteduh di rumah sendiri.
  if (rain > 0.45 && act !== 'school' && act !== 'guard') return true;
  return false;
}

export const isAsleep = (profile, hour) => activityFor(profile.arch, hour) === 'sleep';

// Ke mana penghuni pergi kalau rumahnya kosong (dipakai tetangga untuk memberi kabar).
export function whereabouts(profile, hour) {
  const act = activityFor(profile.arch, hour);
  const work = ARCHETYPES[profile.arch].work;
  if (act === 'school') return work === 'sekolah' && profile.arch === 'guru' ? 'mengajar di sekolah' : 'masih di sekolah';
  if (act === 'work') return { ladang: 'ke ladang', warung: 'jaga warung', bengkel: 'di bengkel', dermaga: 'melaut', masjid: 'ke masjid', pos: 'jaga pos ronda' }[work] || 'kerja';
  if (act === 'errand') return 'ke pasar';
  if (act === 'social' || act === 'wander') return 'main ke rumah tetangga';
  if (act === 'guard') return 'jaga pos ronda';
  return 'keluar sebentar';
}

// Hasil mengetok pintu.
// kind: buka (dibuka), sahut (menjawab dari dalam tanpa membuka), kosong (tak ada jawaban), kesal (dibuka sambil kesal).
export function knockOutcome(members, { hour = 12, rain = 0, knocks = 1, rep = 50, roll = 0.5 } = {}) {
  const home = members.filter((m) => isHome(m, hour, rain));
  if (!home.length) return { kind: 'kosong', who: null, away: members[0] || null };
  const awake = home.filter((m) => !isAsleep(m, hour));
  // Yang membuka pintu: utamakan orang dewasa yang terjaga.
  const pickOne = (list) => list.find((m) => !ARCHETYPES[m.arch].kid) || list[0];
  if (!awake.length) {
    // Semua tidur. Ketokan pertama dijawab dari dalam, yang ketiga baru dibukakan sambil menggerutu.
    if (knocks >= 3) return { kind: 'kesal', who: pickOne(home), sleepy: true };
    if (knocks === 1 && roll < 0.35) return { kind: 'kosong', who: null, away: null, sleeping: true };
    return { kind: 'sahut', who: pickOne(home), sleepy: true };
  }
  const who = pickOne(awake);
  if (knocks >= 5) return { kind: 'kesal', who };
  // Nama baik buruk: tuan rumah ragu membukakan pintu untuk orang yang sering merampas.
  if (rep < 25 && knocks < 3) return { kind: 'sahut', who, wary: true };
  // Kadang orang di belakang rumah tidak dengar ketokan pertama.
  if (knocks === 1 && roll < 0.18) return { kind: 'kosong', who: null, away: null, deaf: true };
  return { kind: 'buka', who };
}

// Siapa yang ada di dalam rumah panggung (bukan di teras): tidur, memasak, atau duduk di tikar.
export function insideMember(members, seed, hour, rain = 0, outWho = null) {
  const home = members.filter((m) => m !== outWho && isHome(m, hour, rain));
  if (!home.length) return null;
  const sleeper = home.find((m) => isAsleep(m, hour));
  if (sleeper) return { who: sleeper, pose: 'tidur', spot: STILT_SPOTS.sleep };
  const rand = rng(seed * 53 + Math.floor(hour * 2));
  const who = home[Math.floor(rand() * home.length)];
  const cooking = ARCHETYPES[who.arch].female && !ARCHETYPES[who.arch].kid && ((hour > 5 && hour < 9) || (hour > 15 && hour < 18.5));
  return { who, pose: cooking ? 'masak' : 'duduk', spot: cooking ? STILT_SPOTS.cook : STILT_SPOTS.sit };
}

// Siapa yang terlihat bersantai di teras / menyapu halaman pada jam ini (atau null).
export function outdoorMember(members, seed, hour, rain = 0) {
  if (rain > 0.3 || hour < 5.5 || hour > 21) return null;
  const slot = Math.floor(hour * 2);
  const rand = rng(seed * 131 + slot * 17);
  const chance = hour < 9 ? 0.55 : hour < 15 ? 0.3 : hour < 19 ? 0.6 : 0.35;
  if (rand() > chance) return null;
  const awake = members.filter((m) => isHome(m, hour, rain) && !isAsleep(m, hour));
  if (!awake.length) return null;
  const who = awake[Math.floor(rand() * awake.length)];
  // Pagi dan sore: menyapu halaman. Siang dan malam: duduk di teras.
  const pose = (hour < 9 || (hour > 15.5 && hour < 18)) && !ARCHETYPES[who.arch].kid ? 'sapu' : 'duduk';
  return { who, pose };
}

// ---------- Warung, toko, dan bengkel ----------
export const warungOpen = (hour) => hour >= 5.5 && hour < 22;
export const tokoOpen = (hour) => hour >= 7 && hour < 21;
export const bengkelOpen = (hour) => hour >= 7 && hour < 19;

// Seberapa ramai warung: pagi (sarapan), siang, dan sore sampai malam paling ramai.
export function warungBusy(hour) {
  if (!warungOpen(hour)) return 0;
  if (hour < 8.5) return 0.8;
  if (hour >= 11.5 && hour < 13.5) return 0.75;
  if (hour >= 16 && hour < 20.5) return 0.9;
  return 0.4;
}

// Jajanan: harga (rupiah), tambahan tenaga (detik).
export const WARUNG_MENU = [
  { id: 'kopi', label: 'Kopi hitam Lampung', price: 4000, boost: 45, text: 'Kopi robusta Lampung, pahitnya jujur.' },
  { id: 'esteh', label: 'Es teh manis', price: 3000, boost: 25, text: 'Es teh manis. Dinginnya sampai ke hati.' },
  { id: 'gorengan', label: 'Gorengan (3 biji)', price: 3000, boost: 20, text: 'Bakwan, tahu isi, pisang goreng. Masih anget.' },
  { id: 'mie', label: 'Mi rebus telur', price: 9000, boost: 80, text: 'Mi rebus pakai telur dan cabai rawit. Kenyang lama.' },
];
export const TOKO_MENU = [
  { id: 'air', label: 'Air mineral', price: 4000, boost: 25, text: 'Air mineral dingin. Segar.' },
  { id: 'roti', label: 'Roti dan susu kotak', price: 8000, boost: 55, text: 'Roti cokelat dan susu kotak. Bekal jalan.' },
  { id: 'keripik', label: 'Keripik pisang Lampung', price: 12000, boost: 40, text: 'Keripik pisang cokelat, oleh-oleh khas Lampung.' },
];
export const KIOS_MENU = [
  { id: 'air', label: 'Air mineral', price: 5000, boost: 25, text: 'Air mineral dari kios SPBU. Dingin.' },
  { id: 'kopi', label: 'Kopi sachet seduh', price: 6000, boost: 45, text: 'Kopi sachet panas. Melek lagi.' },
];

// Pelanggan warung: berapa orang yang sedang nongkrong (0..2) pada potongan waktu tertentu.
export function patrons(seed, hour) {
  const busy = warungBusy(hour);
  if (!busy) return 0;
  const rand = rng(seed * 53 + Math.floor(hour * 3) * 29);
  return (rand() < busy ? 1 : 0) + (rand() < busy * 0.55 ? 1 : 0);
}

// SPBU: jumlah petugas yang berjaga (malam hari tinggal sedikit) dan seberapa sering motor datang.
export const spbuCrew = (hour) => (hour >= 22 || hour < 5 ? 1 : 3);
export const spbuGap = (hour) => (hour >= 22 || hour < 5 ? 40 : hour >= 6 && hour < 9 ? 6 : hour >= 16 && hour < 19 ? 6 : 12);

// ---------- Hubungan dengan tuan rumah ----------
export const homeRapport = (state, id) => state.homes?.[id]?.r || 0;
export function bumpHome(state, id, n = 1) {
  state.homes ||= {};
  const cur = state.homes[id] || { r: 0 };
  state.homes[id] = { ...cur, r: Math.max(0, Math.min(20, cur.r + n)) };
  return state.homes[id].r;
}

// Minta minum hanya sekali per 10 menit bermain per rumah supaya tidak jadi "keran gratis".
export const WATER_GAP = 600;
export const canAskWater = (state, id, now) => now - (state.homes?.[id]?.water ?? -1e9) >= WATER_GAP;

// Apakah tuan rumah mau mempersilakan mampir duduk.
export const welcomesIn = (profile, rapport, rep = 50) => rep >= 30 && (rapport >= 2 || profile.traits.sociable > 0.55);
