// Aturan murni berteduh saat hujan untuk warga dan pemain:
// zona atap tiap jenis bangunan, titik neduh warga di bawah kanopi/teras,
// deteksi apakah posisi sedang terlindung dari hujan, serta kenyamanan/kebasahan.
import { clamp } from '../core/math.js';

export const RAIN_SHELTER_THRESHOLD = 0.22; // mulai gerimis/hujan yang membuat orang mencari teduhan

export const isRaining = (rain = 0) => rain >= RAIN_SHELTER_THRESHOLD;
export const isHeavyRain = (rain = 0) => rain >= 0.55;

// Zona beratap dalam koordinat lokal bangunan (depan = +Z).
// box: [minX, maxX, minZ, maxZ], spots: titik berdiri warga di bawah atap supaya tidak kehujanan.
export const SHELTER_ZONES = {
  spbu: {
    name: 'Kanopi SPBU',
    box: [-7.5, 7.5, -4.4, 4.6],
    spots: [[-6.0, 2.3], [-4.2, 2.5], [3.2, -2.3], [-1.2, -2.3], [6.2, 2.2]],
  },
  warung: {
    name: 'Teras Warung',
    box: [-5.6, 3.8, 1.5, 4.4],
    spots: [[-4.2, 3.1], [-2.0, 3.35], [0.4, 3.35], [2.3, 3.3]],
  },
  bengkel: {
    name: 'Atap Bengkel',
    box: [-3.4, 3.4, 1.2, 3.7],
    spots: [[-1.8, 2.6], [0.1, 2.75], [1.8, 2.6]],
  },
  poskamling: {
    name: 'Pos Ronda',
    box: [-2.9, 2.9, -2.9, 2.9],
    spots: [[-1.5, 2.15], [0, 2.2], [1.5, 2.15], [2.1, 0]],
  },
  saung: {
    name: 'Saung Pinggir Jalan',
    box: [-2.7, 2.7, -2.5, 2.5],
    spots: [[-1.3, 1.9], [0.2, 1.95], [1.4, 1.85]],
  },
  tembok1: {
    name: 'Teras Rumah',
    box: [-4.4, 4.4, 2.2, 5.0],
    spots: [[-2.8, 3.8], [-1.0, 4.0], [1.2, 4.0], [2.8, 3.8]],
  },
  tembok2: {
    name: 'Teras Rumah',
    box: [-4.4, 4.4, 2.2, 5.0],
    spots: [[-2.8, 3.8], [-1.0, 4.0], [1.2, 4.0], [2.8, 3.8]],
  },
  tembok3: {
    name: 'Teras Rumah',
    box: [-4.4, 4.4, 2.2, 5.0],
    spots: [[-2.8, 3.8], [-1.0, 4.0], [1.2, 4.0], [2.8, 3.8]],
  },
  panggung1: {
    name: 'Rumah Panggung',
    box: [-3.6, 3.6, -2.5, 3.6],
    spots: [[-1.6, 2.5], [1.6, 2.5], [0, 2.9]],
  },
  panggung2: {
    name: 'Rumah Panggung',
    box: [-3.6, 3.6, -2.5, 3.6],
    spots: [[-1.6, 2.5], [1.6, 2.5], [0, 2.9]],
  },
  bali: {
    name: 'Teras Rumah Bali',
    box: [-3.6, 3.6, 0.2, 3.5],
    spots: [[-1.8, 2.2], [1.8, 2.2]],
  },
  ruko: {
    name: 'Teras Ruko',
    box: [-4.5, 4.5, 2.3, 4.8],
    spots: [[-2.6, 3.55], [0, 3.65], [2.6, 3.55]],
  },
  masjid: {
    name: 'Serambi Masjid',
    box: [-6.0, 6.0, 4.2, 7.2],
    spots: [[-3.2, 5.8], [0, 6.0], [3.2, 5.8]],
  },
  sekolah: {
    name: 'Teras Sekolah',
    box: [-8.2, 8.2, 1.9, 4.7],
    spots: [[-4.5, 3.6], [-1.5, 3.6], [1.5, 3.6], [4.5, 3.6]],
  },
  story: {
    name: 'Teras Warung',
    box: [-3.3, 3.3, 1.4, 4.4],
    spots: [[-1.9, 2.6], [1.8, 2.6], [0, 3.1]],
  },
  hajatan: {
    name: 'Tenda Hajatan',
    box: [-4.5, 4.5, -4.7, 4.9],
    spots: [[-2.4, 3.0], [1.7, 3.3], [-0.4, 3.5], [2.0, 2.2]],
  },
};

export const SHELTER_BUILDING_TYPES = Object.keys(SHELTER_ZONES).filter((k) => k !== 'story' && k !== 'hajatan');

// Ubah titik dunia ke koordinat lokal bangunan (kebalikan dari rotasi Y di Three.js).
export function toLocalShelter(b, x, z) {
  const dx = x - b.x, dz = z - b.z;
  const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0);
  const k = b.skala || 1; // bangunan yang diperkecil (rumah gang di peta 1:1)
  return { x: (dx * c - dz * s) / k, z: (dx * s + dz * c) / k };
}

export function toWorldShelter(b, x, z) {
  const c = Math.cos(b.rot || 0), s = Math.sin(b.rot || 0);
  const lx = x * (b.skala || 1), lz = z * (b.skala || 1);
  return { x: b.x + lx * c + lz * s, z: b.z - lx * s + lz * c };
}

// Titik berdiri warga di bawah atap bangunan (slot membagi beberapa warga agar tidak bertumpuk).
export function shelterSpotFor(building, slot = 0) {
  const def = SHELTER_ZONES[building.type];
  if (!def || !def.spots.length) return { x: building.x, z: building.z };
  const idx = Math.abs(Math.floor(slot)) % def.spots.length;
  const [lx, lz] = def.spots[idx];
  return toWorldShelter(building, lx, lz);
}

// Cek apakah suatu posisi sedang berada di bawah atap/tempat berteduh.
export function findShelterAt(pos, { buildings = [], shops = [], hajatans = [], indoors = false, closedVehicleName = null } = {}) {
  if (closedVehicleName) {
    return { kind: 'kendaraan', name: `Di dalam ${closedVehicleName}`, x: pos.x, z: pos.z, rot: 0 };
  }
  if (indoors) {
    return { kind: 'rumah', name: 'Di dalam Rumah Panggung', x: pos.x, z: pos.z, rot: 0 };
  }
  // 1) Cek tenda hajatan aktif (luas & ramai!)
  for (const hj of hajatans) {
    if (Math.abs(pos.x - hj.x) > 10 || Math.abs(pos.z - hj.z) > 10) continue;
    const l = toLocalShelter(hj, pos.x, pos.z);
    const [x0, x1, z0, z1] = SHELTER_ZONES.hajatan.box;
    if (l.x >= x0 && l.x <= x1 && l.z >= z0 && l.z <= z1) {
      return { kind: 'hajatan', name: `Tenda Hajatan (${hj.label || 'Kampung'})`, x: hj.x, z: hj.z, rot: hj.rot || 0 };
    }
  }
  // 2) Cek warung cerita pusat kota
  for (const s of shops) {
    if (s.bx == null || s.bz == null) continue;
    if (Math.abs(pos.x - s.bx) > 9 || Math.abs(pos.z - s.bz) > 9) continue;
    const l = toLocalShelter({ x: s.bx, z: s.bz, rot: s.rot || 0 }, pos.x, pos.z);
    const [x0, x1, z0, z1] = SHELTER_ZONES.story.box;
    if (l.x >= x0 && l.x <= x1 && l.z >= z0 && l.z <= z1) {
      return { kind: 'warung', name: s.name || 'Teras Warung', x: s.bx, z: s.bz, rot: s.rot || 0 };
    }
  }
  // 3) Cek bangunan permukiman (SPBU, warung, bengkel, saung, pos ronda, rumah, masjid, sekolah, ruko)
  for (const b of buildings) {
    const def = SHELTER_ZONES[b.type];
    if (!def) continue;
    if (Math.abs(pos.x - b.x) > 12 || Math.abs(pos.z - b.z) > 12) continue;
    const l = toLocalShelter(b, pos.x, pos.z);
    const [x0, x1, z0, z1] = def.box;
    if (l.x >= x0 && l.x <= x1 && l.z >= z0 && l.z <= z1) {
      return { kind: b.type, name: def.name, x: b.x, z: b.z, rot: b.rot || 0 };
    }
  }
  return null;
}

// Cari tempat berteduh terdekat untuk panduan pemain saat kehujanan.
export function nearestShelterInfo(pos, { buildings = [], shops = [], hajatans = [] } = {}, maxDist = 260) {
  let best = null;
  let bd = maxDist;
  const check = (type, name, x, z, rot) => {
    const d = Math.hypot(x - pos.x, z - pos.z);
    if (d < bd) {
      bd = d;
      best = { type, name, x, z, rot: rot || 0, dist: d };
    }
  };
  for (const hj of hajatans) check('hajatan', `Tenda Hajatan (${hj.label || 'Kampung'})`, hj.x, hj.z, hj.rot);
  for (const s of shops) if (s.bx != null && s.bz != null) check('story', s.name || 'Teras Warung', s.bx, s.bz, s.rot);
  for (const b of buildings) {
    const def = SHELTER_ZONES[b.type];
    if (def) check(b.type, def.name, b.x, b.z, b.rot);
  }
  return best;
}

// Perbarui tingkat kebasahan pemain (0..1): naik saat kehujanan di luar, kering perlahan saat berteduh.
export function stepPlayerWetness(current, dt, { rain = 0, sheltered = false, hasPoncho = false } = {}) {
  if (sheltered || rain < RAIN_SHELTER_THRESHOLD) {
    return clamp(current - dt * (sheltered ? 0.16 : 0.08), 0, 1);
  }
  const rate = (hasPoncho ? 0.025 : 0.09) * rain;
  return clamp(current + dt * rate, 0, 1);
}

export const SHELTER_CHAT = {
  rush: [
    'Waduh, hujan! Neduh dulu!',
    'Aduh gerimis, lari ke bawah atap!',
    'Deras banget, neduh sini dulu!',
    'Cepat neduh, nanti masuk angin!',
  ],
  huddle: [
    'Hujan gini paling enak nunggu reda sambil ngopi.',
    'Berteduh bareng sini, Bang, masih muat atapnya.',
    'Kalau maksa jalan, aspalnya licin banget.',
    'Tunggu reda sebentar, ya. Biar gak kuyup.',
    'Untung sempat neduh sebelum tambah deras.',
  ],
};
