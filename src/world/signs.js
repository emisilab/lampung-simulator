// Letak rambu jarak di jalan utama. Jaraknya dihitung menyusuri jalan di game lalu
// dikembalikan ke skala asli, jadi angkanya mengikuti koordinat peta. Data murni.
import { PLACES, gate } from './geo.js';
import { realKm } from '../game/local-rules.js';

const SHORT = { pelabuhan: 'Pelabuhan', terbanggi: 'Terbanggi', krui: 'Krui', siger: 'Menara Siger', balam: 'Bandar Lampung', metro: 'Metro', kambas: 'Way Kambas' };

export function planSigns(terrain) {
  const out = [];
  terrain.roads.forEach((road, ri) => {
    if (terrain.roadKind(ri) === 'desa') return;
    // Panjang jalan dari ujung awal sampai tiap titik.
    const run = [0];
    for (let i = 1; i < road.length; i++) run.push(run[i - 1] + Math.hypot(road[i].x - road[i - 1].x, road[i].z - road[i - 1].z));
    // Daerah yang dilewati ruas ini, urut dari awal.
    const stops = [];
    for (const place of [...PLACES, gate('pelabuhan')]) {
      let best = -1, bd = 25;
      road.forEach((v, i) => {
        const d = Math.hypot(v.x - place.x, v.z - place.z);
        if (d < bd) { bd = d; best = i; }
      });
      if (best >= 0) stops.push({ place, i: best });
    }
    stops.sort((a, b) => a.i - b.i);
    stops.forEach((stop, k) => {
      for (const dir of [1, -1]) {
        const ahead = dir > 0 ? stops.slice(k + 1, k + 3) : stops.slice(Math.max(0, k - 2), k).reverse();
        if (!ahead.length) continue;
        // Sekitar seratus satuan setelah keluar daerah.
        const want = run[stop.i] + dir * (stop.place.pad + 70);
        let i = Math.min(road.length - 2, Math.max(1, stop.i));
        while (i + dir > 1 && i + dir < road.length - 2 && (want - run[i]) * dir > 0) i += dir;
        if (Math.abs(run[ahead[0].i] - run[i]) < 90 || (ahead[0].i - i) * dir <= 0) continue;
        const a = road[i - 1], b = road[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const dx = ((b.x - a.x) / len) * dir, dz = ((b.z - a.z) / len) * dir; // arah laju
        const off = terrain.roadHalf(ri) + 2.9;
        // Sebelah kiri arah laju, seperti lalu lintas Indonesia.
        const x = road[i].x + dz * off, z = road[i].z - dx * off;
        if (terrain.height(x, z) < 1.2 || terrain.onRoad(x, z, 5.1) || out.some((s) => Math.hypot(s.x - x, s.z - z) < 20)) continue;
        out.push({
          x, z, y: terrain.height(x, z), road: ri, at: i, dir,
          rot: Math.atan2(-dx, -dz), // muka papan menghadap pengendara yang datang
          rows: ahead.map((s) => ({ id: s.place.id, name: SHORT[s.place.id] || s.place.name, km: realKm(Math.abs(run[s.i] - run[i])) })),
        });
      }
    });
  });
  return out;
}
