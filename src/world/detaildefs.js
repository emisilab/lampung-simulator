// Penempatan perabot halaman dan isi pinggir jalan. Murni data, bisa dites tanpa grafis.
import { rng } from '../core/math.js';
import { PLACES } from './geo.js';
import { PLACE_STALLS } from '../game/local-rules.js';

// Benda padat tiap jenis: [jari-jari m, bahan] atau soft = bisa diterobos.
export const DETAIL_SOLIDS = {
  pagarBambu: { r: 0.7, soft: 2.2 },
  pagarTembok: { r: 0.6, m: 'tembok' },
  motorParkir: { r: 0.45, m: 'besi' },
  toren: { r: 0.75, m: 'besi' },
  sumur: { r: 0.75, m: 'batu' },
  kayuBakar: { r: 0.65, m: 'kayu' },
  tbs: { r: 0.75, soft: 3 },
  karungTumpuk: { r: 0.65, soft: 2.6 },
  patok: { r: 0.18, m: 'batu' },
  rambu: { r: 0.08, m: 'besi' },
  pengaman: { r: 0.6, m: 'besi' },
  bendera: { r: 0.08, m: 'besi' },
  kandangAyam: { r: 0.65, m: 'kayu' },
  lapakNanas: { r: 1.15, m: 'kayu' },
  lapakKeripik: { r: 1.15, m: 'kayu' },
  lapakKopi: { r: 1.15, m: 'kayu' },
  lapakPisang: { r: 1.15, m: 'kayu' },
  lapakLada: { r: 1.15, m: 'kayu' },
  lapakSingkong: { r: 1.15, m: 'kayu' },
  rakIkan: { r: 1.15, m: 'kayu' },
  getahDamar: { r: 0.95, soft: 2.6 },
};

const VILLAGE = new Set(['kota', 'kampung', 'bali']);

export function planDetails(terrain, zones, buildings) {
  const rand = rng(31337);
  const out = [];
  const cells = new Map();
  const solidBuildings = buildings.filter((b) => b.type !== 'tiang' && b.type !== 'lampu');
  for (const b of solidBuildings) {
    const k = `${Math.floor(b.x / 20)},${Math.floor(b.z / 20)}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(b);
  }
  // Jangan menembus bangunan tetangga.
  const crowded = (x, z, owner) => {
    const i = Math.floor(x / 20), j = Math.floor(z / 20);
    for (let a = i - 1; a <= i + 1; a++)
      for (let c = j - 1; c <= j + 1; c++)
        for (const b of cells.get(`${a},${c}`) || []) if (b !== owner && Math.hypot(b.x - x, b.z - z) < 4.2) return true;
    return false;
  };
  const put = (type, x, z, rot, { margin = 5.1, owner = null, len = 1, tilt = false } = {}) => {
    if (terrain.onRoad(x, z, margin) || crowded(x, z, owner)) return false;
    let y = terrain.height(x, z), pitch = 0;
    if (y < 1.2) return false;
    // Benda panjang ikut miring sepanjang tanah supaya sambungannya rapat.
    if (tilt) {
      const half = 2 * len, ux = Math.sin(rot) * half, uz = Math.cos(rot) * half;
      const ahead = terrain.height(x + ux, z + uz), behind = terrain.height(x - ux, z - uz);
      pitch = -Math.atan2(ahead - behind, half * 2);
      y = (ahead + behind) / 2;
    }
    out.push({ type, x, y, z, rot, len, pitch });
    return true;
  };

  // ---------- Halaman rumah ----------
  for (const it of buildings) {
    const house = it.type.startsWith('tembok') || it.type.startsWith('panggung') || it.type === 'bali';
    if (!house && it.type !== 'warung' && it.type !== 'saung') continue;
    const c = Math.cos(it.rot), s = Math.sin(it.rot);
    const at = (type, dx, dz, turn = 0, margin) => put(type, it.x + dx * c + dz * s, it.z - dx * s + dz * c, it.rot + turn, { owner: it, margin });
    if (it.type === 'saung') {
      if (rand() < 0.5) at(rand() < 0.5 ? 'karungTumpuk' : 'kayuBakar', -2.8, -0.6);
      continue;
    }
    if (it.type === 'warung') {
      if (rand() < 0.75) at('motorParkir', 2.9 + rand() * 0.5, 4.4, 1.2 + rand() * 0.4);
      if (rand() < 0.3) at('motorParkir', -2.2, 4.7, 1.9);
      continue;
    }
    if (rand() < 0.45) {
      const wall = it.type === 'tembok1' || it.type === 'tembok3' || it.type === 'bali';
      for (const dx of [-3.9, -2.1, 2.1, 3.9]) at(wall ? 'pagarTembok' : 'pagarBambu', dx, 5.5, 0, 5);
    }
    if (rand() < 0.3) at('jemuran', 5.4, -0.4, Math.PI / 2);
    if (rand() < 0.22) at('toren', -3.2, -3.9);
    if (rand() < 0.32) at('motorParkir', 2.7, 3.9, rand() * 6.28);
    if (rand() < 0.16) at('bendera', -4.4, 4.9);
    if (rand() < 0.24) at('kayuBakar', -5.4, -1.2, Math.PI / 2);
    if (rand() < 0.2) at('parabola', 5.2, -2.6, rand() - 0.5);
    if (rand() < 0.35) at('potBunga', -1.9, 3.5);
    if (rand() < 0.08) at('sumur', -5.5, -2.6);
    if (rand() < 0.1) at('kandangAyam', 4.2, -4.2, rand() * 6.28);
  }

  // ---------- Pinggir jalan ----------
  terrain.roads.forEach((road, ri) => {
    const half = terrain.roadHalf(ri);
    const isDesa = terrain.roadKind(ri) === 'desa';
    let walked = 0, nextPost = 40 + rand() * 40, lastSign = -200;
    for (let i = 2; i < road.length - 3; i++) {
      const p = road[i], a = road[i - 1], b = road[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
      const step = Math.hypot(b.x - p.x, b.z - p.z);
      walked += step;
      const zone = zones[ri][i];
      const side = (n, off, along = 0) => ({ x: p.x - dz * off * n + dx * along, z: p.z + dx * off * n + dz * along });
      const along = Math.atan2(dx, dz);
      const drop = (type, n, off, turn, opt, shift) => {
        const q = side(n, off, shift);
        return put(type, q.x, q.z, along + turn, opt);
      };
      // Patok jarak tiap seratus meter (khusus jalan lintas dan provinsi).
      if (!isDesa && walked > nextPost) {
        nextPost += 100;
        drop('patok', 1, half + 1.9, Math.PI / 2);
      }
      // Selokan beton di ruas berpenghuni.
      if (VILLAGE.has(zone)) {
        const mx = (p.x + b.x) / 2, mz = (p.z + b.z) / 2, heading = Math.atan2(b.x - p.x, b.z - p.z);
        const gutterOff = half + 1.55;
        for (const n of [-1, 1]) {
          const x = mx - Math.cos(heading) * gutterOff * n, z = mz + Math.sin(heading) * gutterOff * n;
          put('selokan', x, z, heading, { margin: 4.7, len: (step + 0.12) / 4, tilt: true });
        }
      }
      // Tikungan tajam diberi rambu, dan pagar pengaman di sisi luarnya.
      const far = road[Math.min(road.length - 1, i + 5)], back = road[Math.max(0, i - 5)];
      let bend = Math.atan2(far.x - p.x, far.z - p.z) - Math.atan2(p.x - back.x, p.z - back.z);
      bend = Math.atan2(Math.sin(bend), Math.cos(bend));
      if (!isDesa && Math.abs(bend) > 0.09) {
        if (i - lastSign > 40) {
          lastSign = i;
          drop('rambu', 1, half + 2.2, Math.PI, {}, -12);
        }
        const outer = bend > 0 ? 1 : -1;
        const q = side(outer, half + 2.4);
        if (!VILLAGE.has(zone) && Math.abs(terrain.height(side(outer, half + 7.4).x, side(outer, half + 7.4).z) - p.y) > 1.6)
          put('pengaman', q.x, q.z, along, { margin: 5.2, tilt: true });
      }
      // Hasil kebun yang dijemur dan ditumpuk di tepi jalan, pemandangan sehari-hari.
      if (i % 5) continue;
      const n = rand() < 0.5 ? 1 : -1;
      if (zone === 'sawit' && rand() < 0.55) drop('tbs', n, half + 2.6, rand() * 6.28);
      else if (zone === 'karet' && rand() < 0.35) drop('karungTumpuk', n, half + 2.7, rand());
      else if (zone === 'kopi' && rand() < 0.6) drop('jemurKopi', n, half + 3.0, 0);
      else if (zone === 'singkong' && rand() < 0.5) drop('jemurGaplek', n, half + 3.0, 0);
      else if (zone === 'jagung' && rand() < 0.5) drop('jemurJagung', n, half + 3.0, 0);
      else if (zone === 'kampung' && rand() < 0.16) drop(rand() < 0.5 ? 'jemurKopi' : 'umbul', n, half + 2.8, 0);
    }
  });
  planStalls(terrain, put, out);
  return out;
}

// Lapak hasil bumi khas daerah: beberapa titik di tepi jalan yang menuju tiap daerah.
const STALL_REACH = 300, STALL_GAP = 55, STALLS_PER_PLACE = 4;

function planStalls(terrain, put, out) {
  for (const place of PLACES) {
    const kinds = PLACE_STALLS[place.id];
    if (!kinds) continue;
    const mine = [];
    terrain.roads.forEach((road, ri) => {
      for (let i = 4; i < road.length - 4 && mine.length < STALLS_PER_PLACE; i += 3) {
        const p = road[i], gap = Math.hypot(p.x - place.x, p.z - place.z);
        if (gap < place.pad * 0.55 || gap > STALL_REACH) continue;
        if (mine.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < STALL_GAP)) continue;
        const a = road[i - 1], b = road[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
        const off = terrain.roadHalf(ri) + 3.3;
        for (const n of [-1, 1]) {
          const x = p.x - dz * off * n, z = p.z + dx * off * n;
          // Harus rata dan tidak menumpuk dengan benda pinggir jalan lain.
          if (Math.abs(terrain.height(x, z) - p.y) > 0.9 || out.some((d) => d.type !== 'selokan' && Math.hypot(d.x - x, d.z - z) < 2.8)) continue;
          const type = kinds[mine.length % kinds.length];
          // Bagian depan lapak menghadap jalan.
          if (!put(type, x, z, Math.atan2(dx, dz) + (n * Math.PI) / 2)) continue;
          Object.assign(out[out.length - 1], { stall: place.id });
          mine.push({ x: p.x, z: p.z });
          break;
        }
      }
    });
  }
}
