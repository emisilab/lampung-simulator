// Benda lepas di pinggir jalan beserta sifat fisiknya, dan penempatannya. Murni data.
import { rng } from '../core/math.js';

// r = jari-jari (m), h = tinggi (m), mass = berat (kg), e = pantulan, drag = gesekan seret (m/s²),
// roll = bisa menggelinding, lean = bisa terguling rebah.
export const PROPS = {
  banBekas: { name: 'ban bekas', r: 0.36, h: 0.2, mass: 7, e: 0.55, drag: 2.2, roll: true, sound: 'karet' },
  drum: { name: 'drum', r: 0.31, h: 0.9, mass: 18, e: 0.3, drag: 4, lean: true, sound: 'besi' },
  krat: { name: 'krat botol', r: 0.27, h: 0.34, mass: 11, e: 0.18, drag: 6, lean: true, sound: 'botol' },
  kursi: { name: 'kursi plastik', r: 0.28, h: 0.82, mass: 2.2, e: 0.35, drag: 6.5, lean: true, sound: 'plastik' },
  ember: { name: 'ember', r: 0.2, h: 0.34, mass: 1.2, e: 0.4, drag: 3.4, lean: true, sound: 'plastik' },
  kelapa: { name: 'kelapa', r: 0.15, h: 0.3, mass: 1.6, e: 0.42, drag: 0.7, roll: true, sound: 'kayu' },
  kerucut: { name: 'kerucut jalan', r: 0.22, h: 0.7, mass: 2.5, e: 0.3, drag: 6.5, lean: true, sound: 'plastik' },
  karung: { name: 'karung singkong', r: 0.38, h: 0.42, mass: 48, e: 0.05, drag: 7.5, sound: 'karung' },
  galon: { name: 'galon', r: 0.17, h: 0.48, mass: 19, e: 0.22, drag: 3, lean: true, sound: 'plastik' },
  gerobak: { name: 'gerobak', r: 0.8, h: 1.1, mass: 120, e: 0.1, drag: 3.2, sound: 'kayu' },
};

// Kelompok benda di sekitar jenis bangunan: [jenis, geser kanan, geser depan].
const SETS = {
  warung: [['krat', -3.9, 3.1], ['krat', -3.35, 3.35], ['kursi', -1.5, 3.9], ['kursi', 1.6, 4.1], ['galon', 2.6, 2.9], ['galon', 3.0, 3.1]],
  bengkel: [['banBekas', -1.4, 3.9], ['banBekas', -0.5, 4.2], ['banBekas', 1.7, 3.8], ['drum', 3.1, 4.1], ['ember', 0.7, 3.4]],
  ruko: [['kursi', -3, 3.9], ['galon', 3.2, 3.5], ['gerobak', 0.4, 4.6]],
  pabrik: [['karung', -6, 9], ['karung', -4.9, 9.5], ['karung', -5.4, 8.2], ['karung', -3.4, 9], ['drum', 5, 8.6], ['drum', 6, 9]],
  spbu: [['kerucut', -7.2, 4.5], ['kerucut', 7.2, 4.5], ['drum', 6.4, -3]],
  poskamling: [['kursi', 2.3, 1.8], ['ember', -2.2, 1.7]],
  saung: [['karung', 2.1, 0.8], ['kelapa', -1.9, 1.2], ['kelapa', -2.2, 0.9]],
};

export function planProps(items) {
  const rand = rng(40917);
  const out = [];
  const place = (type, it, dx, dz) => {
    const c = Math.cos(it.rot), s = Math.sin(it.rot);
    out.push({ type, x: it.x + dx * c + dz * s, z: it.z - dx * s + dz * c, yaw: rand() * 6.28 });
  };
  for (const it of items) {
    for (const [type, dx, dz] of SETS[it.type] || []) if (rand() < 0.8) place(type, it, dx + (rand() - 0.5) * 0.3, dz + (rand() - 0.5) * 0.3);
    if (it.type.startsWith('tembok') || it.type.startsWith('panggung')) {
      if (rand() < 0.28) place('ember', it, -3.6 + rand(), 4.6);
      if (rand() < 0.2) for (let k = 0; k < 3; k++) place('kelapa', it, 3.3 + rand() * 1.2, 4.4 + rand() * 0.9);
      if (rand() < 0.14) place('kursi', it, 1.8, 4.6);
    }
  }
  return out;
}
