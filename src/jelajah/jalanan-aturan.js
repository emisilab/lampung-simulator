// Aturan murni kejadian jalanan di peta 1:1. Isi tiap petak tetap sama setiap kali dimainkan.
import { rng } from '../core/math.js';
import { DESA, SEDANG, SEPI, RUSAK } from './aturan.js';

export const PETAK_KEJADIAN = 1200; // meter

const PELUANG = { ronda: 0.6, posko: 0.45, sapi: 0.3, truk: 0.25 };
export const COCOK = {
  // Pos ronda di mulut kampung, di jalan yang dilewati motor.
  ronda: (jalan, padat) => jalan.cls >= 2 && jalan.cls <= 4 && (padat === DESA || padat === SEDANG),
  // Posko tambal jalan swadaya di permukiman yang jalannya rusak.
  posko: (jalan, padat, keadaan) => jalan.cls >= 2 && jalan.cls <= 5 && padat >= DESA && keadaan >= RUSAK,
  sapi: (jalan, padat) => jalan.cls >= 3 && jalan.cls <= 5 && padat <= DESA,
  truk: (jalan, padat) => jalan.cls >= 3 && jalan.cls <= 5 && padat === SEPI && !!jalan.unpaved,
};

// Calon titik tiap jenis di petak (i, j). Pemanggil menempelkannya ke jalan yang cocok.
export function calon(i, j) {
  const acak = rng((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 0x5eed) >>> 0);
  const out = [];
  for (const [jenis, peluang] of Object.entries(PELUANG)) {
    const ada = acak() < peluang;
    const titik = Array.from({ length: 14 }, () => ({ x: (i + acak()) * PETAK_KEJADIAN, z: (j + acak()) * PETAK_KEJADIAN }));
    if (ada) out.push({ jenis, titik });
  }
  return out;
}
