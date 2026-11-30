// Peta kerusakan jalan (murni data, bisa dites tanpa grafis).
import { rng, fbm } from '../core/math.js';

export const SMOOTH = 0, CRACKED = 1, BROKEN = 2, DIRT = 3;

export function planDamage(roads, zones) {
  const rand = rng(20231);
  const holes = [], patches = [], stretches = [], levels = [];
  roads.forEach((road, ri) => {
    const list = road.map((p, i) => {
      // Ruas pertama keluar kota sengaja rusak supaya langsung terasa.
      if (ri === 0 && i < 34) return SMOOTH;
      if (ri === 0 && i <= 62) return BROKEN;
      const zone = zones?.[ri][i];
      if (zone === 'kota') return fbm(i * 0.07, ri * 3.1) > 0.62 ? CRACKED : SMOOTH;
      let n = fbm(i * 0.034 + ri * 13.7, ri * 3.1);
      if (ri === 5) n += 0.11; // jalan ke Teluk Kiluan: paling bikin pinggang olahraga
      const rural = zone && zone !== 'kampung' && zone !== 'bali';
      if (rural) n += 0.035;
      if (n > 0.665 && rural) return DIRT;
      return n > 0.555 ? BROKEN : n > 0.44 ? CRACKED : SMOOTH;
    });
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
        const count = rand() < 0.22 ? 2 : rand() < 0.68 ? 1 : 0;
        for (let k = 0; k < count; k++) {
          const r = 0.75 + rand() * 1.15;
          holes.push({ ...place((rand() - 0.5) * 7.2, (rand() - 0.5) * 3), r, depth: 0.45 + rand() * 0.55, wet: rand() < (level === DIRT ? 0.55 : 0.3), spin: rand() * 6.28 });
        }
      } else {
        if (rand() < 0.08) holes.push({ ...place((rand() - 0.5) * 6.4, 0), r: 0.55 + rand() * 0.4, depth: 0.25 + rand() * 0.2, wet: false, spin: rand() * 6.28 });
        if (rand() < 0.24) patches.push({ ...place((rand() - 0.5) * 5.4, 0), w: 1.2 + rand() * 2.6, d: 1.4 + rand() * 3.4, shade: rand() });
      }
    }
  });
  return { holes, patches, stretches, levels };
}
