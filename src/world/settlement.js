// Denah seluruh bangunan, tiang listrik, dan peta "suasana" tiap petak. Murni data.
import { PLACES } from './geo.js';
import { REMOTE } from './zones.js';
import { rng } from '../core/math.js';

const AREA = 20; // ukuran petak peta suasana
const REACH = 115; // sejauh ini ladang membentang dari jalan

export function planArea(roads, zones) {
  const grid = new Map();
  const n = Math.ceil(REACH / AREA);
  roads.forEach((road, ri) => road.forEach((p, i) => {
    if (i % 3) return;
    const ci = Math.floor(p.x / AREA), cj = Math.floor(p.z / AREA);
    for (let a = -n; a <= n; a++)
      for (let b = -n; b <= n; b++) {
        const d = Math.hypot((ci + a + 0.5) * AREA - p.x, (cj + b + 0.5) * AREA - p.z);
        if (d > REACH) continue;
        const key = (ci + a) * 100000 + cj + b;
        const cur = grid.get(key);
        if (!cur || d < cur.d) grid.set(key, { d, zone: zones[ri][i] });
      }
  }));
  return (x, z) => grid.get(Math.floor(x / AREA) * 100000 + Math.floor(z / AREA)) || null;
}

export function planSettlement(terrain, zones, blockers = []) {
  const rand = rng(77001);
  const items = [], wires = [], factories = [], posts = [];
  const taken = new Map();
  const near = (x, z, r) => {
    const i = Math.floor(x / 30), j = Math.floor(z / 30);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const t of taken.get(a * 100000 + b) || []) if (Math.hypot(t.x - x, t.z - z) < r + t.r) return true;
    return false;
  };
  const claim = (x, z, r) => {
    const key = Math.floor(x / 30) * 100000 + Math.floor(z / 30);
    if (!taken.has(key)) taken.set(key, []);
    taken.get(key).push({ x, z, r });
  };
  const fits = (x, z, r, roadGap) => {
    if (near(x, z, r) || terrain.onRoad(x, z, roadGap)) return false;
    if (blockers.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + r)) return false;
    // Pusat daerah dikosongkan untuk karakter cerita.
    if (PLACES.some((p) => Math.hypot(x - p.x, z - p.z) < 21)) return false;
    const h = terrain.height(x, z);
    return h > 1.5 && terrain.slope(x, z) < 0.34;
  };
  const put = (type, x, z, rot, r, roadGap = 9) => {
    if (!fits(x, z, r, roadGap)) return false;
    claim(x, z, r);
    items.push({ type, x, z, rot, y: terrain.height(x, z), r });
    return true;
  };

  terrain.roads.forEach((road, ri) => {
    let lastPole = null;
    const frame = (i, side, off) => {
      const a = road[Math.max(0, i - 1)], b = road[Math.min(road.length - 1, i + 1)], p = road[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const nx = (-(b.z - a.z) / len) * side, nz = ((b.x - a.x) / len) * side;
      return { x: p.x + nx * off, z: p.z + nz * off, rot: Math.atan2(-nx, -nz) };
    };
    const special = new Set();
    let previous = null;
    for (let i = 2; i < road.length - 2; i++) {
      const zone = zones[ri][i];
      if (zone !== previous) {
        special.clear();
        // Pos ronda berdiri di mulut ruas sepi.
        if (REMOTE.has(zone) && previous && !REMOTE.has(previous)) {
          const f = frame(i, -1, 13);
          if (put('poskamling', f.x, f.z, f.rot, 3.4)) posts.push({ x: f.x + Math.sin(f.rot) * 4, z: f.z + Math.cos(f.rot) * 4 });
        }
        previous = zone;
      }
      if (zone === 'kota' || zone === 'kampung' || zone === 'bali') {
        for (const side of [-1, 1]) {
          if ((i + (side > 0 ? 2 : 0)) % 4) continue;
          const wide = ['masjid', 'sekolah', 'spbu'].find((t) => !special.has(t) && rand() < (t === 'spbu' ? 0.05 : 0.07));
          if (wide && zone !== 'bali') {
            const r = wide === 'sekolah' ? 11 : wide === 'spbu' ? 11 : 9;
            const f = frame(i, side, wide === 'masjid' ? 21 : 20);
            if (put(wide, f.x, f.z, f.rot, r)) { special.add(wide); continue; }
          }
          const roll = rand();
          let type;
          if (zone === 'bali') type = roll < 0.85 ? 'bali' : 'warung';
          else if (zone === 'kota') type = roll < 0.44 ? 'ruko' : roll < 0.56 ? 'warung' : `tembok${1 + Math.floor(rand() * 3)}`;
          else type = roll < 0.08 ? 'warung' : roll < 0.12 ? 'bengkel' : roll < 0.36 ? `panggung${1 + Math.floor(rand() * 2)}` : `tembok${1 + Math.floor(rand() * 3)}`;
          const f = frame(i, side, 16.5 + rand() * 4.5);
          put(type, f.x, f.z, f.rot, 5.6);
        }
      } else if (i % 11 === 0 && rand() < 0.16) {
        const f = frame(i, rand() < 0.5 ? 1 : -1, 17 + rand() * 12);
        const type = zone === 'sawah' || rand() < 0.6 ? 'saung' : rand() < 0.5 ? 'bengkel' : 'warung';
        put(type, f.x, f.z, f.rot, 5);
      } else if (zone === 'singkong' && !special.has('pabrik') && i % 7 === 0) {
        const f = frame(i, 1, 34);
        if (put('pabrik', f.x, f.z, f.rot, 15, 16)) { special.add('pabrik'); factories.push({ x: f.x, z: f.z, y: terrain.height(f.x, f.z), rot: f.rot }); }
      }
      // Tiang listrik dan kabel yang menjuntai di sepanjang jalan.
      if (i % 8 === 0) {
        const lit = (zone === 'kota' || zone === 'kampung' || zone === 'bali') && i % 16 === 0;
        const f = frame(i, 1, 8.4);
        if (terrain.height(f.x, f.z) < 1.2 || terrain.onRoad(f.x, f.z, 6.8) || zone === 'hutan') { lastPole = null; continue; }
        const y = terrain.height(f.x, f.z);
        items.push({ type: lit ? 'lampu' : 'tiang', x: f.x, z: f.z, rot: f.rot, y, r: 0.4 });
        if (lastPole && Math.hypot(f.x - lastPole.x, f.z - lastPole.z) < 48) wires.push({ a: lastPole, b: { x: f.x, y, z: f.z } });
        lastPole = { x: f.x, y, z: f.z };
      }
    }
  });

  // Rumah-rumah di gang belakang supaya pusat daerah terasa padat.
  for (const p of PLACES) {
    if (p.id === 'siger') continue;
    const target = p.id === 'balam' ? 60 : 22;
    let made = 0;
    for (let k = 0; k < target * 14 && made < target; k++) {
      const a = rand() * Math.PI * 2, d = 26 + Math.sqrt(rand()) * p.pad;
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      const type = rand() < 0.18 ? `panggung${1 + Math.floor(rand() * 2)}` : p.id === 'balam' && rand() < 0.2 ? 'ruko' : `tembok${1 + Math.floor(rand() * 3)}`;
      const rot = Math.round(Math.atan2(p.x - x, p.z - z) / (Math.PI / 2)) * (Math.PI / 2);
      if (put(type, x, z, rot, 6.4, 13)) made++;
    }
  }
  return { items, wires, factories, posts };
}
