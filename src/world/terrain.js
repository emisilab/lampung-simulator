import * as THREE from 'three';
import { MAINLAND, ISLANDS, LAKES, MOUNTAINS, PLACES, VILLAGES, GATES, ROADS, ROAD_SPECS, WORLD_HALF } from './geo.js';
import { fbm, smooth, clamp, lerp, rng } from '../core/math.js';

export const CELL = 8;
export const CHUNK = 32; // sel per potongan mesh
const DIRT = 3;
export const N = Math.floor((WORLD_HALF * 2) / CELL) + 1;
export const SEA = 0;
const ROAD_CELL = 40;
const SEG_CELL = 16;
const hashKey = (x, z) => Math.floor(x / ROAD_CELL) * 100000 + Math.floor(z / ROAD_CELL);
const segKey = (x, z) => Math.floor(x / SEG_CELL) * 100000 + Math.floor(z / SEG_CELL);

// Tinggi bidang segitiga (a, b, c) di titik (x, z), atau -Infinity bila di luar.
function triY(x, z, a, b, c) {
  const v0x = b[0] - a[0], v0z = b[2] - a[2];
  const v1x = c[0] - a[0], v1z = c[2] - a[2];
  const den = v0x * v1z - v1x * v0z;
  if (Math.abs(den) < 1e-8) return -Infinity;
  const dx = x - a[0], dz = z - a[2];
  const u = (dx * v1z - v1x * dz) / den;
  if (u < -1e-5 || u > 1 + 1e-5) return -Infinity;
  const v = (v0x * dz - dx * v0z) / den;
  if (v < -1e-5 || u + v > 1 + 1e-5) return -Infinity;
  return a[1] + (b[1] - a[1]) * u + (c[1] - a[1]) * v;
}

// Triangulasi quad sama persis dengan roadmesh.js (a, b, c dan b, d, c).
function quadY(x, z, a, b, c, d) {
  return Math.max(triY(x, z, a, b, c), triY(x, z, b, d, c));
}

function segDist(px, pz, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return { d: Math.hypot(px - a.x - dx * t, pz - a.z - dz * t), t };
}

// Positif di daratan utama, negatif di laut.
export function coastDistance(x, z) {
  let min = 1e9, inside = false;
  for (let i = 0, j = MAINLAND.length - 1; i < MAINLAND.length; j = i++) {
    const a = MAINLAND[i], b = MAINLAND[j];
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
    min = Math.min(min, segDist(x, z, a, b).d);
  }
  return inside ? min : -min;
}

function rawHeight(x, z) {
  // Garis pantai dibuat sedikit bergerigi supaya terasa alami.
  const sd = coastDistance(x, z) + (fbm(x * 0.03, z * 0.03) - 0.5) * 9;
  let h = sd > 0 ? smooth(0, 44, sd) * 4.6 + 0.25 : Math.max(-14, sd * 0.2 - 0.4);

  if (sd > 0) {
    const inland = smooth(10, 130, sd);
    h += (fbm(x * 0.006 + 7, z * 0.006 + 3) - 0.42) * 11 * inland;
    for (const m of MOUNTAINS) {
      const d = Math.hypot(x - m.x, z - m.z);
      if (d < m.r) {
        const k = 1 - d / m.r;
        const ridge = 0.74 + fbm(x * 0.018, z * 0.018) * 0.52;
        h += Math.pow(k, 1.7) * m.h * ridge * smooth(0, 120, sd);
      }
    }
    h = Math.max(h, 0.25);
  }

  for (const i of ISLANDS) {
    const d = Math.hypot(x - i.x, z - i.z) + (fbm(x * 0.06, z * 0.06) - 0.5) * 12;
    if (d < i.r) {
      let ih = Math.pow(1 - d / i.r, i.volcano ? 1.35 : 0.8) * i.h + 0.5;
      if (i.volcano && d < i.r * 0.14) ih -= (1 - d / (i.r * 0.14)) * 18;
      h = Math.max(h, ih);
    } else if (d < i.r + 30) {
      h = Math.max(h, -(d - i.r) * 0.45);
    }
  }

  for (const l of LAKES) {
    const d = Math.hypot(x - l.x, (z - l.z) * 1.5);
    if (d < l.r + 24) h = lerp(-3.5, h, smooth(l.r - 8, l.r + 24, d));
  }
  return h;
}

// Jalan dihaluskan jadi deretan titik rapat.
export function sampleRoads() {
  return ROADS.map((pts) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(p.x, 0, p.z)), false, 'centripetal');
    return curve.getSpacedPoints(Math.ceil(curve.getLength() / 4));
  });
}

export class Terrain {
  constructor() {
    const g = (this.grid = new Float32Array(N * N));
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) g[j * N + i] = rawHeight(i * CELL - WORLD_HALF, j * CELL - WORLD_HALF);

    // Ratakan area kota utama dan desa cabang.
    this.padHeight = {};
    for (const p of [...PLACES, ...VILLAGES, ...GATES.filter((g) => g.flat)]) {
      const target = clamp(this.height(p.x, p.z), 2.2, 22);
      this.padHeight[p.id] = target;
      const outer = p.pad + (p.zone ? 18 : 30);
      this.stamp(p.x, p.z, outer, (d, k) => {
        g[k] = lerp(target, g[k], smooth(p.pad * 0.75, outer, d));
      });
    }

    // Ratakan koridor jalan: tinggi dihaluskan sepanjang jalur sesuai kelas jalan.
    this.roadSpecs = ROAD_SPECS;
    this.roads = sampleRoads();
    this.roadHash = new Map();
    // Jalan lintas diratakan lebih lebar daripada jalan desa kecil.
    const order = this.roads.map((_, ri) => ri).sort((a, b) => this.roadHalf(a) - this.roadHalf(b));
    for (const ri of order) {
      const pts = this.roads[ri];
      const half = this.roadHalf(ri);
      const flatR = half > 4.5 ? 15 : half > 3 ? 12 : 7;
      const outerR = half > 4.5 ? 36 : half > 3 ? 32 : 20;
      let hs = pts.map((p) => Math.max(1.8, this.height(p.x, p.z)));
      for (let pass = 0; pass < 24; pass++)
        hs = hs.map((h, i) => (hs[Math.max(0, i - 1)] + h * 2 + hs[Math.min(hs.length - 1, i + 1)]) / 4);
      const best = new Map();
      pts.forEach((p, i) => {
        p.y = hs[i];
        const key = hashKey(p.x, p.z);
        if (!this.roadHash.has(key)) this.roadHash.set(key, []);
        this.roadHash.get(key).push({ x: p.x, z: p.z, ri, i });
        this.stamp(p.x, p.z, outerR, (d, k) => {
          const cur = best.get(k);
          if (!cur || d < cur.d) best.set(k, { d, h: p.y });
        });
      });
      for (const [k, { d, h }] of best) g[k] = lerp(h, g[k], smooth(flatR, outerR, d));
    }
    this.buildRoadSurface();
  }

  // Hitung penampang pita & bahu jalan sekali di awal agar mesh jalan dan tinggi pijakan roda selalu sama persis.
  buildRoadSurface() {
    const rand = rng(4);
    this.roadSections = [];
    this.roadSegHash = new Map();
    this.roads.forEach((road, ri) => {
      const half = this.roadHalf(ri);
      const kind = this.roadKind(ri);
      const isLintas = kind === 'lintas';
      const isDesa = kind === 'desa';
      const shoulder = isLintas ? 1.55 : isDesa ? 0.85 : 1.15;
      const ragScale = isDesa ? 0.55 : 0.85;
      const sections = new Array(road.length);

      for (let i = 0; i < road.length; i++) {
        const ragL = rand() * 1.2, ragR = rand() * 1.2;
        const p = road[i], q = road[Math.min(road.length - 1, i + 1)], o = road[Math.max(0, i - 1)];
        const dx = q.x - o.x, dz = q.z - o.z, len = Math.hypot(dx, dz) || 1;
        const nx = -dz / len, nz = dx / len;
        const at = (off) => {
          const x = p.x + nx * off, z = p.z + nz * off;
          return [x, this.surfaceY(x, z, p.y, ri), z];
        };
        const left = at(-half), mid = at(0), right = at(half);
        // Pastikan di punggung bukit curam tanah di tengah lajur tidak menyembul menembus aspal.
        for (const [a, b] of [[left, mid], [mid, right]]) {
          const mx = (a[0] + b[0]) * 0.5, mz = (a[2] + b[2]) * 0.5;
          const need = this.height(mx, mz) + 0.08 - (a[1] + b[1]) * 0.5;
          if (need > 0) { a[1] += need; b[1] += need; }
        }
        const outL = half + shoulder + ragL * ragScale;
        const outR = half + shoulder + ragR * ragScale;
        const lx = p.x - nx * outL, lz = p.z - nz * outL;
        const rx = p.x + nx * outR, rz = p.z + nz * outR;
        sections[i] = {
          half,
          lOut: [lx, this.height(lx, lz) - 0.02, lz],
          lIn: [left[0], left[1] - 0.015, left[2]],
          left,
          mid,
          right,
          rIn: [right[0], right[1] - 0.015, right[2]],
          rOut: [rx, this.height(rx, rz) - 0.02, rz],
        };
      }
      this.roadSections[ri] = sections;

      for (let i = 0; i < road.length - 1; i++) {
        const a = sections[i], b = sections[i + 1];
        const minX = Math.min(a.lOut[0], a.rOut[0], b.lOut[0], b.rOut[0], a.left[0], a.right[0], b.left[0], b.right[0]) - 1e-4;
        const maxX = Math.max(a.lOut[0], a.rOut[0], b.lOut[0], b.rOut[0], a.left[0], a.right[0], b.left[0], b.right[0]) + 1e-4;
        const minZ = Math.min(a.lOut[2], a.rOut[2], b.lOut[2], b.rOut[2], a.left[2], a.right[2], b.left[2], b.right[2]) - 1e-4;
        const maxZ = Math.max(a.lOut[2], a.rOut[2], b.lOut[2], b.rOut[2], a.left[2], a.right[2], b.left[2], b.right[2]) + 1e-4;
        const seg = { ri, i, minX, maxX, minZ, maxZ, a, b };
        const cx0 = Math.floor(minX / SEG_CELL), cx1 = Math.floor(maxX / SEG_CELL);
        const cz0 = Math.floor(minZ / SEG_CELL), cz1 = Math.floor(maxZ / SEG_CELL);
        for (let cx = cx0; cx <= cx1; cx++)
          for (let cz = cz0; cz <= cz1; cz++) {
            const key = cx * 100000 + cz;
            if (!this.roadSegHash.has(key)) this.roadSegHash.set(key, []);
            this.roadSegHash.get(key).push(seg);
          }
      }
    });
  }

  // Tinggi permukaan jalan tepat di (x, z) mengikuti segitiga mesh jalan, atau -Infinity di luar jalan.
  roadHeight(x, z, onlyRi = -1, includeShoulder = true) {
    const list = this.roadSegHash.get(segKey(x, z));
    if (!list) return -Infinity;
    let best = -Infinity;
    for (let k = 0; k < list.length; k++) {
      const seg = list[k];
      if (onlyRi >= 0 && seg.ri !== onlyRi) continue;
      if (x < seg.minX || x > seg.maxX || z < seg.minZ || z > seg.maxZ) continue;
      const { a, b } = seg;
      let y = Math.max(
        quadY(x, z, a.left, a.mid, b.left, b.mid),
        quadY(x, z, a.mid, a.right, b.mid, b.right),
      );
      if (includeShoulder) {
        y = Math.max(
          y,
          quadY(x, z, a.lOut, a.lIn, b.lOut, b.lIn),
          quadY(x, z, a.rIn, a.rOut, b.rIn, b.rOut),
        );
      }
      if (y > best) best = y;
    }
    return best;
  }

  // Tinggi pijakan: permukaan jalan bila berada di badan/bahu jalan, atau tanah dasar.
  groundHeight(x, z) {
    const h = this.height(x, z);
    const r = this.roadHeight(x, z);
    return r > h ? r : h;
  }

  roadHalf(ri) {
    return this.roadSpecs[ri]?.half ?? 3.6;
  }

  roadKind(ri) {
    return this.roadSpecs[ri]?.kind ?? 'provinsi';
  }

  // Titik jalan terdekat dalam radius (maks ±ROAD_CELL).
  nearRoad(x, z, radius = ROAD_CELL) {
    const i = Math.floor(x / ROAD_CELL), j = Math.floor(z / ROAD_CELL);
    let best = null, bd = radius;
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const s of this.roadHash.get(a * 100000 + b) || []) {
          const d = Math.hypot(s.x - x, s.z - z);
          if (d < bd) { bd = d; best = s; }
        }
    if (!best) return null;
    const half = this.roadHalf(best.ri);
    return { ...best, d: bd, half, edge: bd - half };
  }

  stamp(x, z, r, fn) {
    const i0 = Math.max(0, Math.floor((x - r + WORLD_HALF) / CELL));
    const i1 = Math.min(N - 1, Math.ceil((x + r + WORLD_HALF) / CELL));
    const j0 = Math.max(0, Math.floor((z - r + WORLD_HALF) / CELL));
    const j1 = Math.min(N - 1, Math.ceil((z + r + WORLD_HALF) / CELL));
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const d = Math.hypot(i * CELL - WORLD_HALF - x, j * CELL - WORLD_HALF - z);
        if (d <= r) fn(d, j * N + i);
      }
  }

  // Interpolasi segitiga yang sama persis dengan mesh, jadi kaki tidak tenggelam.
  height(x, z) {
    const fx = clamp((x + WORLD_HALF) / CELL, 0, N - 1.001);
    const fz = clamp((z + WORLD_HALF) / CELL, 0, N - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
    const g = this.grid;
    const a = g[j * N + i], b = g[j * N + i + 1], c = g[(j + 1) * N + i], d = g[(j + 1) * N + i + 1];
    return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
  }

  slope(x, z) {
    return Math.hypot(this.height(x + 3, z) - this.height(x - 3, z), this.height(x, z + 3) - this.height(x, z - 3)) / 6;
  }

  // Mengecek apakah titik masuk badan/clearance salah satu jalan di sekitar.
  // margin diukur relatif terhadap standar lama 3,6 m sehingga otomatis menyesuaikan lintas (5,4 m) & desa (2,3 m).
  onRoad(x, z, margin = 4.8) {
    const i = Math.floor(x / ROAD_CELL), j = Math.floor(z / ROAD_CELL);
    const extra = margin - 3.6;
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const s of this.roadHash.get(a * 100000 + b) || []) {
          const half = this.roadHalf(s.ri);
          const limit = extra >= 0 ? half + extra : half * (margin / 3.6);
          if (Math.hypot(s.x - x, s.z - z) < limit) return true;
        }
    return false;
  }

  colorAt(x, z, h, steep, out) {
    const n = fbm(x * 0.05, z * 0.05);
    const volcano = ISLANDS[0];
    if (Math.hypot(x - volcano.x, z - volcano.z) < volcano.r + 4 && h > 0.2)
      return out.setHex(h > 30 ? 0x6b4a3a : n > 0.55 ? 0x453d39 : 0x35302e);
    if (h < -1) return out.setHex(0x8f9a78);
    if (h < 1.3) return out.setHex(n > 0.5 ? 0xe8d49a : 0xdfc98c);
    if (h > 150) return out.setHex(0x8c8f80);
    if (steep > 0.95) return out.setHex(n > 0.5 ? 0x8a7354 : 0x7d684d);
    if (h > 52) return out.setHex(n > 0.5 ? 0x2f6b3a : 0x38753d);
    // Bercak tanah merah khas pekarangan dan ladang.
    if (fbm(x * 0.021 + 31, z * 0.021) > 0.66) return out.setHex(n > 0.5 ? 0xa5623a : 0x96683c);
    const palette = [0x5f9e3c, 0x6dac42, 0x7fb646, 0x569338];
    return out.setHex(palette[Math.min(3, Math.floor(clamp((n - 0.25) * 2, 0, 0.999) * 4))]);
  }

  // Satu potongan tanah. step 1 = detail, 4 = jauh. Pinggirannya diberi "rok" penutup celah.
  chunkGeometry(cx, cz, step) {
    const ci = cx * CHUNK, cj = cz * CHUNK;
    const w = Math.min(CHUNK, N - 1 - ci), d = Math.min(CHUNK, N - 1 - cj);
    const xs = [], zs = [];
    for (let i = 0; i < w; i += step) xs.push(i);
    for (let j = 0; j < d; j += step) zs.push(j);
    xs.push(w); zs.push(d);
    const pos = [], col = [], uv = [], idx = [];
    const color = new THREE.Color();
    const vertex = (i, j, drop = 0) => {
      const x = (ci + i) * CELL - WORLD_HALF, z = (cj + j) * CELL - WORLD_HALF;
      const h = this.grid[(cj + j) * N + ci + i];
      pos.push(x, h - drop, z);
      uv.push(x / 17, z / 17);
      this.colorAt(x, z, h, this.slope(x, z), color);
      col.push(color.r, color.g, color.b);
      return pos.length / 3 - 1;
    };
    for (const j of zs) for (const i of xs) vertex(i, j);
    const W = xs.length;
    for (let j = 0; j < zs.length - 1; j++)
      for (let i = 0; i < W - 1; i++) {
        const a = j * W + i, b = a + 1, c = a + W, e = c + 1;
        idx.push(a, c, b, b, c, e);
      }
    const edges = [xs.map((i, k) => [i, 0, k]), xs.map((i, k) => [i, d, (zs.length - 1) * W + k]),
      zs.map((j, k) => [0, j, k * W]), zs.map((j, k) => [w, j, k * W + W - 1])];
    for (const edge of edges)
      for (let k = 0; k < edge.length - 1; k++) {
        const [i0, j0, a] = edge[k], [i1, j1, b] = edge[k + 1];
        const c = vertex(i0, j0, 7), e = vertex(i1, j1, 7);
        idx.push(a, c, b, b, c, e, a, b, c, b, e, c);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  surfaceY(x, z, base, ri) {
    // Jalan lintas sedikit lebih tinggi daripada jalan desa di persimpangan supaya sambungannya bersih.
    const kind = this.roadKind(ri);
    const tier = kind === 'lintas' ? 0.04 : kind === 'provinsi' ? 0.022 : 0;
    return Math.max(this.height(x, z), base - 0.1) + 0.22 + tier + (ri % 7) * 0.0025;
  }
}
