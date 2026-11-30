// Aturan meminjam dan merampas kendaraan, nama baik, dan denda. Murni logika, bisa dites.
import { spec } from '../core/vehicles.js';

export const REP_START = 50;
export const REP_MIN = 0;
export const REP_MAX = 100;
export const clampRep = (n) => Math.max(REP_MIN, Math.min(REP_MAX, n));

// Perubahan nama baik per kejadian.
export const REP_EVENT = { rampas: -22, kabur: -8, denda: 4, sewa: 1, tolong: 4, ngobrol: 0.3, kembalikan: 6, ajak: 1, teman: 2 };

export const repTier = (rep) => (rep < 25 ? 'buruk' : rep < 60 ? 'biasa' : rep < 85 ? 'baik' : 'teladan');

// Seberapa ramai pengejar kalau kendaraan dirampas. 0 = tidak ada yang tahu.
// saksi = jumlah warga dalam jarak teriak, sepi = ruas jalan tanpa permukiman.
export function seizeHeat(kind, { witnesses = 0, night = false, lonely = false, owner = true } = {}) {
  const base = 18 + spec(kind).value * 4 + witnesses * 18 + (owner ? 12 : 0);
  const quiet = (night ? 14 : 0) + (lonely ? 24 : 0);
  return Math.max(0, Math.min(100, Math.round(base - quiet)));
}

// Panas turun pelan kalau pemain tidak terlihat. Terlihat saksi: tidak turun.
export const coolHeat = (heat, dt, watched) => (watched ? heat : Math.max(0, heat - dt * 1.4));

// Panas jadi kejaran bila di atas ambang; selebihnya hanya gunjingan.
export const HEAT_PURSUIT = 30;
export const pursuit = (heat) => heat >= HEAT_PURSUIT;

// Denda kalau tertangkap: sebagian uang, tidak melebihi batas tingkat kesulitan.
export function fine(money, { max = 50000, share = 0.3, kind = 'motor' } = {}) {
  const want = Math.round((money * share + spec(kind).value * 500) / 500) * 500;
  return Math.max(0, Math.min(money, max, want));
}

// Sewa dikembalikan otomatis kalau ditinggal jauh. Jarak dalam meter.
export const RETURN_DISTANCE = 140;

// Pemilik menolak meminjamkan ke orang yang namanya sudah buruk.
export const willLend = (rep, kind) => rep >= (spec(kind).value >= 8 ? 40 : 20);
