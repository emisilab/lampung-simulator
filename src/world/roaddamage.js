// Peta kerusakan jalan (murni data, bisa dites tanpa grafis).
import { rng, fbm } from '../core/math.js';
import { ROAD_SPECS } from './geo.js';

export const SMOOTH = 0, CRACKED = 1, BROKEN = 2, DIRT = 3;

const MIN_RUN = 10; // ruas dengan kondisi sama minimal sepanjang ini (±40 m), tidak ada tambalan sekilas
const RAMP = 3; // jalan memburuk bertahap: tiap tingkat kerusakan membentang minimal sepanjang ini

// Jalan aspal tidak mendadak berganti jadi tanah atau bolong-bolong. Kondisinya berubah pelan:
// mulus -> retak -> rusak -> tanah, dan tiap kondisi bertahan cukup panjang. Jalan lintas tidak pernah berupa tanah.
export function refineLevels(list, kind) {
  const out = list.map((l) => (kind === 'lintas' && l === DIRT ? BROKEN : l));
  const runs = () => {
    const r = [];
    out.forEach((l, i) => (r.length && r[r.length - 1].level === l ? (r[r.length - 1].end = i) : r.push({ level: l, start: i, end: i })));
    return r;
  };
  // 1. Ruas yang terlalu pendek melebur ke tetangga yang lebih panjang.
  for (let guard = 0; guard < 400; guard++) {
    const r = runs();
    const k = r.findIndex((x) => x.end - x.start + 1 < MIN_RUN);
    if (k < 0 || r.length < 2) break;
    const a = r[k - 1], b = r[k + 1], x = r[k];
    const into = !a ? b : !b ? a : a.end - a.start >= b.end - b.start ? a : b;
    for (let i = x.start; i <= x.end; i++) out[i] = into.level;
  }
  // 2. Loncatan lebih dari satu tingkat diberi tahap peralihan di sisi yang lebih baik.
  const r = runs();
  for (let k = 0; k + 1 < r.length; k++) {
    const a = r[k], b = r[k + 1];
    const better = a.level < b.level ? a : b, worse = better === a ? b : a;
    if (worse.level - better.level < 2) continue;
    for (let d = 0; d < RAMP * (worse.level - better.level - 1); d++) {
      const at = better === a ? a.end - d : b.start + d;
      out[at] = worse.level - 1 - Math.floor(d / RAMP);
    }
  }
  return out;
}

export function planDamage(roads, zones) {
  const rand = rng(20231);
  const holes = [], patches = [], stretches = [], levels = [];
  roads.forEach((road, ri) => {
    const spec = ROAD_SPECS[ri];
    const half = spec?.half ?? 3.6;
    const isDesa = spec?.kind === 'desa';
    const holeSpan = isDesa ? 2.4 : Math.min(7.2, (half - 0.8) * 1.6);
    const patchSpan = isDesa ? 2.0 : Math.min(6.0, (half - 0.9) * 1.35);

    const raw = road.map((p, i) => {
      // Ruas pertama keluar kota sengaja rusak supaya langsung terasa.
      if (ri === 0 && i < 34) return SMOOTH;
      if (ri === 0 && i <= 62) return BROKEN;
      const zone = zones?.[ri][i];
      if (zone === 'kota') return fbm(i * 0.07, ri * 3.1) > 0.62 ? CRACKED : SMOOTH;
      let n = fbm(i * 0.034 + ri * 13.7, ri * 3.1);
      if (ri === 5) n += 0.11; // jalan ke Teluk Kiluan: paling bikin pinggang olahraga
      if (isDesa) n += 0.04; // jalan desa lebih banyak tambalan dan ruas tanah
      const rural = zone && zone !== 'kampung' && zone !== 'bali';
      if (rural) n += 0.035;
      if (n > 0.665 && rural) return DIRT;
      return n > 0.555 ? BROKEN : n > 0.44 ? CRACKED : SMOOTH;
    });
    const list = refineLevels(raw, spec?.kind);
    levels.push(list);
    let prev = SMOOTH;
    for (let i = 3; i < road.length - 3; i++) {
      const level = list[i];
      if (level >= BROKEN && prev < BROKEN) stretches.push({ ri, i });
      prev = level;
      if (level === SMOOTH) continue;
      const a = road[i - 1], b = road[i + 1], p = road[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const place = (side, along) => ({ i, x: p.x - dz * side + dx * along, z: p.z + dx * side + dz * along, base: p.y, ri, yaw: Math.atan2(dx, dz) });
      if (level >= BROKEN) {
        const count = rand() < (isDesa ? 0.14 : 0.22) ? 2 : rand() < 0.65 ? 1 : 0;
        for (let k = 0; k < count; k++) {
          const r = (isDesa ? 0.34 : 0.4) + rand() * (isDesa ? 0.48 : 0.75);
          holes.push({ ...place((rand() - 0.5) * holeSpan, (rand() - 0.5) * 2.6), r, depth: 0.45 + rand() * 0.55, wet: rand() < (level === DIRT ? 0.55 : 0.3), spin: rand() * 6.28 });
        }
      } else {
        if (rand() < 0.08) holes.push({ ...place((rand() - 0.5) * holeSpan, 0), r: 0.28 + rand() * 0.28, depth: 0.25 + rand() * 0.2, wet: false, spin: rand() * 6.28 });
        if (rand() < 0.24) patches.push({ ...place((rand() - 0.5) * patchSpan, 0), w: 0.8 + rand() * (isDesa ? 1.2 : 1.9), d: 1.1 + rand() * 2.4, shade: rand() });
      }
    }
  });
  return { holes, patches, stretches, levels };
}
