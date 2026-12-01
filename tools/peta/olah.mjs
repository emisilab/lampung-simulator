// Mengolah data mentah jadi peta game 1:1 di public/peta/.
// Pakai: node tools/peta/olah.mjs <folder berisi osm/*.json dan dem/x_y.png>
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { join } from 'node:path';
import { project, unproject } from '../../src/jelajah/proyeksi.js';

const raw = process.argv[2];
if (!raw) throw new Error('Sebutkan folder data mentah.');
const out = new URL('../../public/peta/', import.meta.url);
mkdirSync(out, { recursive: true });

// ---------- PNG Terrarium ----------
function decodePng(buf) {
  let at = 8, width = 0, height = 0, channels = 3;
  const idat = [];
  while (at < buf.length) {
    const len = buf.readUInt32BE(at), type = buf.toString('ascii', at + 4, at + 8), data = buf.subarray(at + 8, at + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      if (data[8] !== 8 || (data[9] !== 2 && data[9] !== 6) || data[12]) throw new Error('Format PNG tidak didukung');
      channels = data[9] === 6 ? 4 : 3;
    } else if (type === 'IDAT') idat.push(data);
    at += len + 12;
  }
  const src = inflateSync(Buffer.concat(idat)), stride = width * channels, px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const filter = src[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = src[y * (stride + 1) + 1 + x];
      const a = x >= channels ? px[y * stride + x - channels] : 0;
      const b = y ? px[(y - 1) * stride + x] : 0;
      const c = y && x >= channels ? px[(y - 1) * stride + x - channels] : 0;
      let p = 0;
      if (filter === 1) p = a;
      else if (filter === 2) p = b;
      else if (filter === 3) p = (a + b) >> 1;
      else if (filter === 4) {
        const q = a + b - c, pa = Math.abs(q - a), pb = Math.abs(q - b), pc = Math.abs(q - c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[y * stride + x] = (v + p) & 255;
    }
  }
  return { width, channels, px };
}

const tiles = new Map();
for (const f of readdirSync(join(raw, 'dem'))) tiles.set(f.replace('.png', ''), decodePng(readFileSync(join(raw, 'dem', f))));
const Z = 10;
function pixelHeight(gx, gy) {
  const t = tiles.get(`${Math.floor(gx / 256)}_${Math.floor(gy / 256)}`);
  if (!t) return -20;
  const i = ((gy % 256) * t.width + (gx % 256)) * t.channels;
  return t.px[i] * 256 + t.px[i + 1] + t.px[i + 2] / 256 - 32768;
}
function demAt(lon, lat) {
  const n = 2 ** Z * 256;
  const x = ((lon + 180) / 360) * n - 0.5;
  const y = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n - 0.5;
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  return (pixelHeight(i, j) * (1 - u) + pixelHeight(i + 1, j) * u) * (1 - v)
    + (pixelHeight(i, j + 1) * (1 - u) + pixelHeight(i + 1, j + 1) * u) * v;
}

const CELL = 250;
const nw = project(103.55, -3.68), se = project(106.05, -6.22);
const grid = { x0: Math.floor(nw.x), z0: Math.floor(nw.z), cell: CELL };
grid.w = Math.ceil((se.x - grid.x0) / CELL) + 1;
grid.h = Math.ceil((se.z - grid.z0) / CELL) + 1;
const heights = new Int16Array(grid.w * grid.h);
for (let j = 0; j < grid.h; j++)
  for (let i = 0; i < grid.w; i++) {
    const g = unproject(grid.x0 + i * CELL, grid.z0 + j * CELL);
    heights[j * grid.w + i] = Math.round(Math.max(-60, demAt(g.lon, g.lat)));
  }
writeFileSync(new URL('tinggi.bin', out), Buffer.from(heights.buffer));

// ---------- Jalan ----------
const load = (name) => JSON.parse(readFileSync(join(raw, 'osm', name + '.json'), 'utf8')).elements;
const CLASS = {
  motorway: 0, motorway_link: 0, trunk: 1, trunk_link: 1, primary: 1, primary_link: 1, secondary: 2, secondary_link: 2,
  tertiary: 3, tertiary_link: 3, unclassified: 4, residential: 5, living_street: 6, service: 6, pedestrian: 6, footway: 6, path: 6, track: 7,
};
const UNPAVED = /unpaved|ground|dirt|gravel|earth|sand|mud|compacted/;

// Berkas desa_*.json (jalan desa dan jalan kecil seprovinsi) boleh tumpang tindih dengan balam.json.
const extra = readdirSync(join(raw, 'osm')).filter((f) => /^desa_.*\.json$/.test(f)).map((f) => f.replace('.json', ''));
const seenWays = new Set();
const ways = ['utama', 'balam', ...extra].flatMap(load).filter((w) => {
  if (!w.geometry || CLASS[w.tags?.highway] === undefined || seenWays.has(w.id)) return false;
  seenWays.add(w.id);
  return true;
});
const key = (p) => `${p.lon.toFixed(7)},${p.lat.toFixed(7)}`;
const uses = new Map();
for (const w of ways) for (const p of w.geometry) uses.set(key(p), (uses.get(key(p)) || 0) + 1);

// Douglas-Peucker pada potongan antar simpang, supaya sambungan antarjalan tidak putus.
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1], dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
  let far = 0, at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const t = Math.max(0, Math.min(1, ((pts[i].x - a.x) * dx + (pts[i].z - a.z) * dz) / l2));
    const d = Math.hypot(pts[i].x - a.x - dx * t, pts[i].z - a.z - dz * t);
    if (d > far) (far = d), (at = i);
  }
  if (far <= tol) return [a, b];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}

const names = [''];
const nameIndex = new Map([['', 0]]);
const roads = [];
const km = new Array(8).fill(0);
for (const w of ways) {
  const cls = CLASS[w.tags.highway];
  const pts = w.geometry.map((p) => ({ ...project(p.lon, p.lat), junction: uses.get(key(p)) > 1 }));
  const kept = [];
  let from = 0;
  for (let i = 1; i < pts.length; i++) {
    if (!pts[i].junction && i < pts.length - 1) continue;
    kept.push(...simplify(pts.slice(from, i + 1), cls <= 3 ? 3 : 2).slice(kept.length ? 1 : 0));
    from = i;
  }
  if (kept.length < 2) continue;
  const name = w.tags.name || '';
  if (!nameIndex.has(name)) nameIndex.set(name, names.push(name) - 1);
  const flat = [];
  let px = 0, pz = 0;
  for (const p of kept) {
    const x = Math.round(p.x), z = Math.round(p.z);
    flat.push(x - px, z - pz);
    px = x;
    pz = z;
  }
  for (let i = 1; i < kept.length; i++) km[cls] += Math.hypot(kept[i].x - kept[i - 1].x, kept[i].z - kept[i - 1].z) / 1000;
  roads.push([cls, nameIndex.get(name), UNPAVED.test(w.tags.surface || '') || cls === 7 ? 1 : 0, ...flat]);
}

// ---------- Area permukiman, niaga, industri ----------
const KIND = { residential: 0, commercial: 1, retail: 1, industrial: 2 };
const lands = load('lahan').filter((w) => w.geometry?.length > 3).map((w) => {
  const pts = simplify(w.geometry.map((p) => project(p.lon, p.lat)), 8);
  return [KIND[w.tags.landuse], ...pts.flatMap((p) => [Math.round(p.x), Math.round(p.z)])];
}).filter((l) => l.length >= 7);

writeFileSync(new URL('jalan.json', out), JSON.stringify({ names, roads, lands }));
writeFileSync(new URL('meta.json', out), JSON.stringify({
  grid, km: km.map(Math.round), roads: roads.length, lands: lands.length,
  kredit: 'Jalan dan lahan © kontributor OpenStreetMap (ODbL). Ketinggian: Terrain Tiles (AWS Open Data, Mapzen; sumber SRTM dan lainnya).',
}, null, 2));
console.log({ grid, km: km.map(Math.round), roads: roads.length, lands: lands.length });
