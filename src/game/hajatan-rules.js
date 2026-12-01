// Aturan murni hajatan kampung Lampung (jadwal bergilir, lokasi aman, tema, dan redaman audio spasial).
// Tanpa ketergantungan Three.js atau DOM sehingga mudah dites di Node.
import { PLACES, VILLAGES } from '../world/geo.js';
import { clamp, rng } from '../core/math.js';

export const HAJATAN_MAX_RANGE = 135; // jarak mulai terdengar bass dari kejauhan (meter)
export const HAJATAN_FULL_RANGE = 24; // jarak penuh tepat di sekitar tenda (meter)

// 12 daerah kandidat hajatan: tersebar di kota & desa cabang.
// Menara Siger (finale Begawi), Way Kambas (satwa liar), dan Pura Bali sengaja dikecualikan.
export const HAJATAN_CANDIDATES = [
  { id: 'balam', kind: 'place', area: 'Bandar Lampung', label: 'Pinggiran Bandar Lampung', offset: [118, -76], nearStart: true, minCenterDist: 115 },
  { id: 'bagelen', kind: 'village', area: 'Desa Bagelen', label: 'Desa Bagelen (Pesawaran)', offset: [18, -16], nearStart: true },
  { id: 'pringsewu', kind: 'place', area: 'Pringsewu', label: 'Pekon Pringsewu', offset: [34, -28], nearStart: true },
  { id: 'metro', kind: 'place', area: 'Kota Metro', label: 'Kampung Kota Metro', offset: [-32, -26], nearStart: true },
  { id: 'kalianda', kind: 'place', area: 'Kalianda', label: 'Pinggiran Kalianda', offset: [30, -24], nearStart: true },
  { id: 'terbanggi', kind: 'place', area: 'Lampung Tengah', label: 'Sekitar Terbanggi Besar', offset: [-34, 24], nearStart: false },
  { id: 'menggala', kind: 'place', area: 'Menggala', label: 'Kampung Menggala', offset: [28, 22], nearStart: false },
  { id: 'kotaagung', kind: 'place', area: 'Kota Agung', label: 'Pesisir Kota Agung', offset: [-28, 20], nearStart: false },
  { id: 'liwa', kind: 'place', area: 'Liwa', label: 'Pekon Liwa', offset: [28, -22], nearStart: false },
  { id: 'tubaba', kind: 'village', area: 'Tiyuh Panaragan', label: 'Tiyuh Panaragan (Tubaba)', offset: [22, 18], nearStart: false },
  { id: 'pugung', kind: 'village', area: 'Pugung Raharjo', label: 'Desa Pugung Raharjo', offset: [-22, 18], nearStart: false },
  { id: 'canti', kind: 'village', area: 'Desa Canti', label: 'Desa Canti (Rajabasa)', offset: [20, -18], nearStart: false },
];

export const HAJATAN_THEMES = [
  {
    id: 'nikahan',
    title: 'Resepsi Pernikahan',
    banner: 'NIKAHAN · REMIX LAMPUNG',
    food: 'Gulai Taboh, Rendang, dan Es Buah',
    roof: 0xb8231a,
    trim: 0xf2b928,
    cloth: 0xf7efe0,
    lights: [0xff4da6, 0xffd23f, 0x3ee8ff, 0x7cff6b],
  },
  {
    id: 'khitanan',
    title: 'Walimatul Khitan',
    banner: 'KHITANAN · REMIX LAMPUNG',
    food: 'Nasi Uduk, Ayam Bakar, dan Seruit',
    roof: 0x1e6091,
    trim: 0xf4f1e6,
    cloth: 0x2c82c9,
    lights: [0x4cc9f0, 0xf72585, 0xffe66d, 0x72efdd],
  },
  {
    id: 'syukuran',
    title: 'Syukuran Panen Kampung',
    banner: 'SYUKURAN · REMIX LAMPUNG',
    food: 'Seruit Ikan Bakar, Tempoyak, dan Lalapan',
    roof: 0x2b7a3d,
    trim: 0xf5c024,
    cloth: 0xf4e8c1,
    lights: [0x80ed99, 0xffd166, 0xff6b6b, 0x4cc9f0],
  },
  {
    id: 'tasyakuran',
    title: 'Tasyakuran & Hiburan Warga',
    banner: 'HAJATAN · REMIX LAMPUNG',
    food: 'Pindang Patin, Sambal Terasi, dan Kemplang',
    roof: 0x7a2f6b,
    trim: 0xf2b928,
    cloth: 0xf5e5d0,
    lights: [0xff66cc, 0xffcc33, 0x66f0ff, 0xa8ff60],
  },
];

export const HAJATAN_FAMILIES = [
  'Kel. Pak Ridwan',
  'Kel. Bu Dewi',
  'Kel. Pak Hasan',
  'Kel. Pak Darman',
  'Kel. Bu Ratih',
  'Kel. Pak Slamet',
  'Kel. Pak Yanto',
  'Kel. Bu Murni',
  'Kel. Pak Hendri',
  'Kel. Pak Bakri',
  'Kel. Bu Rosmala',
  'Kel. Pak Zainal',
];

export const HAJATAN_LINES = {
  host: [
    'Tabik pun! Mampir dulu, Bang, prasmanannya masih lengkap!',
    'Ayo masuk, jangan malu-malu! Ada gulai taboh sama es buah!',
    'Musik Remix Lampung-nya mantap, kan? Silakan duduk dulu!',
    'Terima kasih sudah mampir! Nanti bawa pulang berkat, ya!',
  ],
  dancer: [
    'Asiiik! Tarik terus, DJ!',
    'Remix Lampung memang gak ada lawan!',
    'Goyang terus, jangan kasih kendor!',
    'Bass-nya sampai bikin gelas teh bergetar!',
    'Orgen tunggal Lampung juaranya hiburan kampung!',
    'Horee! Lampunya kerlap-kerlip, mantap jiwa!',
  ],
  dj: [
    'Cek sound! Spesial Remix Lampung buat yang lewat!',
    'Yang naik motor pelan-pelan, mampir joget dulu!',
    'Bass horeg siap goyang kampung!',
  ],
  joinDance: [
    'Wihh, jago joget juga kamu, Bang!',
    'Mantap! Pas banget sama ketukan Remix Lampung!',
    'Tarik mang! Warga pada ikut tepuk tangan!',
  ],
  quietNight: [
    'Sound system istirahat malam dulu, besok pagi lanjut lagi.',
    'Sudah larut malam, tendanya masih berdiri tapi musiknya dimatikan.',
  ],
};

// Jam aktif sound system & keramaian hajatan: 06.45 pagi sampai 23.00 malam.
export function isHajatanMusicActive(hour) {
  const h = ((hour % 24) + 24) % 24;
  return h >= 6.75 && h <= 23.0;
}

// Pilih daerah mana saja yang sedang ada hajatan pada hari tertentu (bergilir acak-deterministik).
// Selalu menyertakan 2 daerah di koridor selatan/tengah dan 2 di daerah lain supaya tetap "kadang-kadang"
// namun mudah ditemukan saat pemain keliling Lampung.
export function selectDailyHajatans(day = 0, seed = 412, count = 4) {
  const r = rng((Math.floor(day) + 1) * 7919 + (Math.floor(seed) || 1) * 104729);
  const shuffle = (arr) => {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  const near = shuffle(HAJATAN_CANDIDATES.filter((c) => c.nearStart));
  const outer = shuffle(HAJATAN_CANDIDATES.filter((c) => !c.nearStart));
  const nearCount = Math.min(near.length, Math.max(1, Math.floor(count / 2)));
  const picked = [...near.slice(0, nearCount), ...outer.slice(0, Math.max(0, count - nearCount))];
  return picked.map((cand, idx) => {
    const theme = HAJATAN_THEMES[(Math.floor(day) + idx + Math.floor(r() * HAJATAN_THEMES.length)) % HAJATAN_THEMES.length];
    const family = HAJATAN_FAMILIES[(Math.floor(day) * 3 + idx * 2 + Math.floor(r() * HAJATAN_FAMILIES.length)) % HAJATAN_FAMILIES.length];
    return { id: cand.id, area: cand.area, label: cand.label, theme, family };
  });
}

// Hitung keras suara (0..1) dan pan stereo (-0.75..0.75) dari posisi hajatan ke pemain.
export function hajatanAudioAt(dist, relAngle = 0, active = true, { maxRange = HAJATAN_MAX_RANGE, fullRange = HAJATAN_FULL_RANGE } = {}) {
  if (!active || !Number.isFinite(dist) || dist >= maxRange) return { level: 0, pan: 0 };
  const t = clamp(1 - (dist - fullRange) / Math.max(1, maxRange - fullRange), 0, 1);
  // Kurva lembut: dari 120 m mulai terdengar bass halus, makin dekat makin menggelegar.
  const level = Math.pow(t, 1.5);
  const pan = clamp(Math.sin(relAngle) * 0.75 * Math.min(1, dist / 14), -0.75, 0.75);
  return { level, pan };
}

// Cari titik lahan datar & aman di sekitar tiap daerah kandidat (tidak menutup jalan, tidak menabrak bangunan/landmark).
export function planHajatanSpots(terrain, blockers = [], buildings = []) {
  const baseOf = (cand) => (cand.kind === 'village'
    ? VILLAGES.find((v) => v.id === cand.id)
    : PLACES.find((p) => p.id === cand.id));

  const cellMap = new Map();
  for (const b of buildings) {
    if (b.type === 'tiang' || b.type === 'lampu') continue;
    const k = `${Math.floor(b.x / 30)},${Math.floor(b.z / 30)}`;
    if (!cellMap.has(k)) cellMap.set(k, []);
    cellMap.get(k).push(b);
  }
  const hitsBuilding = (x, z, r) => {
    const ci = Math.floor(x / 30), cj = Math.floor(z / 30);
    for (let a = ci - 1; a <= ci + 1; a++)
      for (let b = cj - 1; b <= cj + 1; b++)
        for (const it of cellMap.get(`${a},${b}`) || [])
          if (Math.hypot(it.x - x, it.z - z) < (it.r || 5) + r) return true;
    return false;
  };

  const footprintClear = (x, z, rot) => {
    const h = terrain.height(x, z);
    if (h < 1.5 || terrain.slope(x, z) > 0.28) return false;
    // Pastikan pusat dan 4 sudut tenda bebas dari badan jalan & datar.
    if (terrain.onRoad(x, z, 11.2)) return false;
    const c = Math.cos(rot), s = Math.sin(rot);
    for (const [dx, dz] of [[-4.5, -5], [4.5, -5], [-4.5, 5], [4.5, 5]]) {
      const px = x + dx * c + dz * s, pz = z - dx * s + dz * c;
      if (terrain.height(px, pz) < 1.3 || Math.abs(terrain.height(px, pz) - h) > 1.35) return false;
      if (terrain.onRoad(px, pz, 5.8)) return false;
    }
    if (blockers.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + 9)) return false;
    if (hitsBuilding(x, z, 7.6)) return false;
    return true;
  };

  // Arahkan bagian depan tenda (+Z) menghadap titik jalan terdekat supaya janur & spanduk mudah dilihat pengendara.
  const faceNearestRoad = (x, z) => {
    let best = null, bd = Infinity;
    for (const road of terrain.roads) {
      for (let i = 0; i < road.length; i += 2) {
        const p = road[i];
        const d = Math.hypot(p.x - x, p.z - z);
        if (d < bd) { bd = d; best = p; }
      }
    }
    return best ? Math.atan2(best.x - x, best.z - z) : 0;
  };

  const spots = new Map();
  for (const cand of HAJATAN_CANDIDATES) {
    const base = baseOf(cand);
    if (!base) continue;
    const tx = base.x + cand.offset[0];
    const tz = base.z + cand.offset[1];
    let found = null;
    for (let k = 0; k < 260; k++) {
      const a = k * 2.39996;
      const r = k === 0 ? 0 : 4 + Math.sqrt(k) * 5.2;
      const x = tx + Math.cos(a) * r;
      const z = tz + Math.sin(a) * r;
      if (cand.minCenterDist && Math.hypot(x - base.x, z - base.z) < cand.minCenterDist) continue;
      if (PLACES.some((p) => Math.hypot(x - p.x, z - p.z) < 22)) continue;
      const rot = faceNearestRoad(x, z);
      if (footprintClear(x, z, rot)) {
        found = { id: cand.id, area: cand.area, label: cand.label, x, z, y: terrain.height(x, z), rot };
        break;
      }
    }
    if (found) spots.set(cand.id, found);
  }
  return spots;
}
