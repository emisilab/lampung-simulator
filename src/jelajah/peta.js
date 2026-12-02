// Isi peta 1:1: indeks ruas per petak, tinggi tanah, kepadatan, dan pencari rute. Tanpa grafis.
import { KELAS, kepadatan } from './aturan.js';

export const PETAK = 500; // ukuran petak muat (m)
export const SEL = 250; // sel kepadatan (m)
const kunci = (i, j) => (i + 4096) * 8192 + (j + 4096);

export function decodeRoad(row) {
  const [cls, name, unpaved] = row;
  const pts = new Int32Array(row.length - 3); // koordinat dalam meter bulat
  let x = 0, z = 0;
  for (let k = 3; k < row.length; k += 2) {
    x += row[k];
    z += row[k + 1];
    pts[k - 3] = x;
    pts[k - 2] = z;
  }
  return { cls, name, unpaved, pts };
}

// Data OSM disederhanakan, jadi tikungan berupa garis lurus yang patah. Tiap sudut dibulatkan dengan
// kurva Bezier. Titik yang dipakai bersama ruas lain (simpang) dan ujung ruas tidak boleh bergeser,
// supaya sambungan antarjalan dan graf rute tetap utuh.
const SUDUT_MIN = 0.1; // rad (≈6°): belokan lebih landai dibiarkan
const SUDUT_TAJAM = 1.0; // rad (≈57°): belokan lebih tajam dibatasi jari-jarinya
const POTONG_MAKS = 24; // m, panjang potongan di tiap sisi sudut
const JARI_TAJAM = 10; // m, jari-jari terbesar untuk belokan tajam

export function lengkungkan(pts, tetap) {
  const n = pts.length / 2;
  if (n < 3) return Float32Array.from(pts);
  const out = [pts[0], pts[1]];
  for (let i = 1; i < n - 1; i++) {
    const x = pts[i * 2], z = pts[i * 2 + 1];
    if (tetap(i)) {
      out.push(x, z);
      continue;
    }
    const ax = x - pts[i * 2 - 2], az = z - pts[i * 2 - 1], bx = pts[i * 2 + 2] - x, bz = pts[i * 2 + 3] - z;
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    if (la < 1.5 || lb < 1.5) {
      out.push(x, z);
      continue;
    }
    const belok = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    if (belok < SUDUT_MIN || belok > 2.6) {
      out.push(x, z);
      continue;
    }
    let d = Math.min(la / 2, lb / 2, POTONG_MAKS);
    if (belok > SUDUT_TAJAM) d = Math.min(d, JARI_TAJAM * Math.tan(belok / 2));
    const sx = x - (ax / la) * d, sz = z - (az / la) * d, ex = x + (bx / lb) * d, ez = z + (bz / lb) * d;
    const langkah = belok < 0.5 ? 2 : belok < 1.05 ? 3 : 4;
    for (let s = 0; s <= langkah; s++) {
      const t = s / langkah, q = 1 - t;
      out.push(q * q * sx + 2 * q * t * x + t * t * ex, q * q * sz + 2 * q * t * z + t * t * ez);
    }
  }
  out.push(pts[n * 2 - 2], pts[n * 2 - 1]);
  return Float32Array.from(out);
}

function haluskan(roads) {
  const dipakai = new Map();
  const kunciTitik = (x, z) => x * 4194304 + z;
  for (const road of roads)
    for (let k = 0; k < road.pts.length; k += 2) {
      const key = kunciTitik(road.pts[k], road.pts[k + 1]);
      dipakai.set(key, (dipakai.get(key) || 0) + 1);
    }
  for (const road of roads) {
    const p = road.pts;
    road.pts = lengkungkan(p, (i) => dipakai.get(kunciTitik(p[i * 2], p[i * 2 + 1])) > 1);
  }
  return roads;
}

function inPolygon(x, z, p) {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) inside = !inside;
  return inside;
}

export class Peta {
  constructor({ names, roads, lands }, heights, grid) {
    this.names = names;
    this.grid = grid;
    this.heights = heights;
    this.roads = haluskan(roads.map(decodeRoad));
    this.tiles = new Map(); // petak -> [roadId, titikAwal, jarakDariAwalRuas]
    this.cells = new Map(); // sel -> {lokal, utama}
    this.roads.forEach((road, id) => {
      let run = 0;
      const p = road.pts;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const ax = p[k], az = p[k + 1], bx = p[k + 2], bz = p[k + 3];
        const len = Math.hypot(bx - ax, bz - az);
        // Ruas panjang didaftarkan di setiap petak yang dilintasinya.
        const steps = Math.max(1, Math.ceil(len / 5));
        const seen = new Set();
        for (let s = 0; s <= steps; s++) {
          const key = kunci(Math.floor((ax + ((bx - ax) * s) / steps) / PETAK), Math.floor((az + ((bz - az) * s) / steps) / PETAK));
          if (seen.has(key)) continue;
          seen.add(key);
          if (!this.tiles.has(key)) this.tiles.set(key, []);
          this.tiles.get(key).push([id, k, run]);
        }
        const pieces = Math.max(1, Math.ceil(len / 50));
        for (let s = 0; s < pieces; s++) {
          const t = (s + 0.5) / pieces;
          const key = kunci(Math.floor((ax + (bx - ax) * t) / SEL), Math.floor((az + (bz - az) * t) / SEL));
          let cell = this.cells.get(key);
          if (!cell) this.cells.set(key, (cell = { lokal: 0, utama: 0 }));
          cell[road.cls >= 4 && road.cls <= 6 ? 'lokal' : 'utama'] += len / pieces;
        }
        run += len;
      }
    });
    this.lands = new Map();
    for (const [kind, ...p] of lands) {
      let minx = Infinity, maxx = -Infinity, minz = Infinity, maxz = -Infinity;
      for (let i = 0; i < p.length; i += 2) {
        minx = Math.min(minx, p[i]); maxx = Math.max(maxx, p[i]);
        minz = Math.min(minz, p[i + 1]); maxz = Math.max(maxz, p[i + 1]);
      }
      for (let i = Math.floor(minx / PETAK); i <= Math.floor(maxx / PETAK); i++)
        for (let j = Math.floor(minz / PETAK); j <= Math.floor(maxz / PETAK); j++) {
          const key = kunci(i, j);
          if (!this.lands.has(key)) this.lands.set(key, []);
          this.lands.get(key).push({ kind, p });
        }
    }
  }

  // Tinggi tanah mentah (m di atas laut), interpolasi kubik (Catmull-Rom) kisi 250 m supaya lereng mulus,
  // tanpa lipatan di garis kisi seperti interpolasi bilinear.
  elevation(x, z) {
    const { x0, z0, cell, w, h } = this.grid;
    const gx = Math.min(w - 1.001, Math.max(0, (x - x0) / cell)), gz = Math.min(h - 1.001, Math.max(0, (z - z0) / cell));
    const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, a = this.heights;
    const i0 = i > 0 ? i - 1 : 0, i2 = i + 1, i3 = i + 2 < w ? i + 2 : w - 1;
    const u2 = u * u, u3 = u2 * u;
    const c0 = -0.5 * u3 + u2 - 0.5 * u, c1 = 1.5 * u3 - 2.5 * u2 + 1, c2 = -1.5 * u3 + 2 * u2 + 0.5 * u, c3 = 0.5 * u3 - 0.5 * u2;
    const baris = [0, 0, 0, 0];
    for (let n = 0; n < 4; n++) {
      const jj = Math.min(h - 1, Math.max(0, j - 1 + n)) * w;
      baris[n] = a[jj + i0] * c0 + a[jj + i] * c1 + a[jj + i2] * c2 + a[jj + i3] * c3;
    }
    const v2 = v * v, v3 = v2 * v;
    const hasil = baris[0] * (-0.5 * v3 + v2 - 0.5 * v) + baris[1] * (1.5 * v3 - 2.5 * v2 + 1) + baris[2] * (-1.5 * v3 + 2 * v2 + 0.5 * v) + baris[3] * (0.5 * v3 - 0.5 * v2);
    // Tidak boleh melampaui nilai terendah dan tertinggi di sekeliling titik (tidak ada bukit atau lubang palsu).
    const j1 = j + 1 < h ? j + 1 : h - 1;
    const b0 = a[j * w + i], b1 = a[j * w + i2], b2 = a[j1 * w + i], b3 = a[j1 * w + i2];
    const lo = Math.min(b0, b1, b2, b3), hi = Math.max(b0, b1, b2, b3);
    return hasil < lo ? lo : hasil > hi ? hi : hasil;
  }

  segments(i, j) {
    return this.tiles.get(kunci(i, j)) || [];
  }

  landAt(x, z) {
    let found = null;
    for (const l of this.lands.get(kunci(Math.floor(x / PETAK), Math.floor(z / PETAK))) || [])
      if (inPolygon(x, z, l.p)) found = found === null ? l.kind : Math.max(found, l.kind);
    return found;
  }

  densityAt(x, z) {
    const cell = this.cells.get(kunci(Math.floor(x / SEL), Math.floor(z / SEL)));
    return kepadatan({ lokal: cell?.lokal || 0, utama: cell?.utama || 0, lahan: this.landAt(x, z) });
  }

  // Ruas terdekat dalam radius (m). filter menyaring kelas jalan.
  nearest(x, z, radius = 60, filter = null) {
    let best = null;
    const ring = Math.ceil(radius / PETAK);
    const ci = Math.floor(x / PETAK), cj = Math.floor(z / PETAK);
    for (let i = ci - ring; i <= ci + ring; i++)
      for (let j = cj - ring; j <= cj + ring; j++)
        for (const [id, k, run] of this.segments(i, j)) {
          const road = this.roads[id];
          if (filter && !filter(road.cls)) continue;
          const p = road.pts, ax = p[k], az = p[k + 1], dx = p[k + 2] - ax, dz = p[k + 3] - az;
          const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
          const px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
          // Jalan lebar menang bila titiknya berada di atas dua badan jalan sekaligus.
          const score = d - KELAS[road.cls].half;
          if (d <= radius && (!best || score < best.score))
            best = { id, k, d, score, x: px, z: pz, cls: road.cls, unpaved: road.unpaved, name: road.name, along: run + Math.hypot(px - ax, pz - az), yaw: Math.atan2(dx, dz) };
        }
    return best;
  }

  // Graf semua jalan; simpul disatukan bila koordinatnya sama. Sisi disimpan padat
  // (format CSR): tetangga simpul n ada di to[start[n] .. start[n + 1] - 1].
  buildGraph() {
    if (this.graph) return this.graph;
    let max = 0;
    for (const road of this.roads) max += road.pts.length / 2;
    const ids = new Map();
    const xs = new Int32Array(max), zs = new Int32Array(max);
    const from = new Int32Array(max * 2), dest = new Int32Array(max * 2), lens = new Float32Array(max * 2);
    let count = 0, m = 0;
    const node = (x, z) => {
      const key = (x + 1000000) * 2097152 + (z + 1000000);
      let n = ids.get(key);
      if (n === undefined) {
        ids.set(key, (n = count++));
        xs[n] = x;
        zs[n] = z;
      }
      return n;
    };
    for (const road of this.roads) {
      const p = road.pts;
      let prev = node(p[0], p[1]);
      for (let k = 2; k < p.length; k += 2) {
        const next = node(p[k], p[k + 1]);
        // Motor dilarang masuk tol, jadi tol tidak masuk graf.
        if (road.cls !== 0 && next !== prev) {
          const len = Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]);
          from[m] = prev; dest[m] = next; lens[m++] = len;
          from[m] = next; dest[m] = prev; lens[m++] = len;
        }
        prev = next;
      }
    }
    const start = new Int32Array(count + 1);
    for (let e = 0; e < m; e++) start[from[e] + 1]++;
    for (let n = 0; n < count; n++) start[n + 1] += start[n];
    const at = start.slice(0, count), to = new Int32Array(m), weight = new Float32Array(m);
    for (let e = 0; e < m; e++) {
      const slot = at[from[e]]++;
      to[slot] = dest[e];
      weight[slot] = lens[e];
    }
    // Simpul yang tersambung ke jaringan terbesar; titik misi tidak boleh jatuh di potongan terputus.
    const comp = new Int32Array(count).fill(-1);
    let main = 0, mainSize = 0;
    for (let s = 0; s < count; s++) {
      if (comp[s] >= 0 || start[s] === start[s + 1]) continue;
      const stack = [s];
      comp[s] = s;
      let size = 0;
      while (stack.length) {
        const n = stack.pop();
        size++;
        for (let e = start[n]; e < start[n + 1]; e++)
          if (comp[to[e]] < 0) {
            comp[to[e]] = s;
            stack.push(to[e]);
          }
      }
      if (size > mainSize) (mainSize = size), (main = s);
    }
    const buckets = new Map();
    for (let n = 0; n < count; n++) {
      if (comp[n] !== main) continue;
      const key = kunci(Math.floor(xs[n] / PETAK), Math.floor(zs[n] / PETAK));
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(n);
    }
    return (this.graph = { count, xs, zs, start, to, weight, buckets, main: comp, size: mainSize });
  }

  // Simpul jaringan utama yang paling dekat dengan titik.
  snap(x, z, maxRing = 12) {
    const g = this.buildGraph();
    const ci = Math.floor(x / PETAK), cj = Math.floor(z / PETAK);
    let best = -1, bd = Infinity;
    for (let ring = 0; ring <= maxRing; ring++) {
      for (let i = ci - ring; i <= ci + ring; i++)
        for (let j = cj - ring; j <= cj + ring; j++) {
          if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== ring) continue;
          for (const n of g.buckets.get(kunci(i, j)) || []) {
            const d = Math.hypot(g.xs[n] - x, g.zs[n] - z);
            if (d < bd) (bd = d), (best = n);
          }
        }
      if (best >= 0 && bd <= ring * PETAK) break;
    }
    return best < 0 ? null : { node: best, x: g.xs[best], z: g.zs[best], d: bd };
  }

  // Rute terpendek (A*). Mengembalikan { points: [[x,z]], meters } atau null.
  route(from, to) {
    const g = this.buildGraph();
    const a = this.snap(from.x, from.z), b = this.snap(to.x, to.z);
    if (!a || !b) return null;
    const dist = new Map([[a.node, 0]]), back = new Map(), heap = [[0, a.node]];
    const h = (n) => Math.hypot(g.xs[n] - b.x, g.zs[n] - b.z);
    const push = (item) => {
      heap.push(item);
      for (let i = heap.length - 1; i > 0; ) {
        const up = (i - 1) >> 1;
        if (heap[up][0] <= heap[i][0]) break;
        [heap[up], heap[i]] = [heap[i], heap[up]];
        i = up;
      }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ; ) {
          let m = i;
          for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    const done = new Set();
    while (heap.length) {
      const [, n] = pop();
      if (n === b.node) {
        const points = [];
        for (let at = n; at !== undefined; at = back.get(at)) points.push([g.xs[at], g.zs[at]]);
        return { points: points.reverse(), meters: dist.get(n) };
      }
      if (done.has(n)) continue;
      done.add(n);
      for (let e = g.start[n]; e < g.start[n + 1]; e++) {
        const m = g.to[e], d = dist.get(n) + g.weight[e];
        if (d < (dist.get(m) ?? Infinity)) {
          dist.set(m, d);
          back.set(m, n);
          push([d + h(m), m]);
        }
      }
    }
    return null;
  }
}
