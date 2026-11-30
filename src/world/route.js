// Pencari rute di jaringan jalan, seperti petunjuk arah di aplikasi peta. Murni data, bisa dites.
import { PLACES, VILLAGES, GATES, LOCALITIES } from './geo.js';
import { realKm } from '../game/local-rules.js';

// Kecepatan tempuh rata-rata yang wajar (km/jam) untuk memperkirakan lama perjalanan asli.
export const SPEED = { lintas: 40, provinsi: 35, desa: 25 };
const JOIN = 7; // titik dua ruas sedekat ini dianggap persimpangan
const CELL = 12;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function buildGraph(terrain) {
  const nodes = [], grid = new Map();
  const link = (a, b) => {
    const d = dist(nodes[a], nodes[b]);
    nodes[a].next.push([b, d]);
    nodes[b].next.push([a, d]);
  };
  terrain.roads.forEach((road, ri) => {
    let prev = -1;
    for (const p of road) {
      const id = nodes.push({ x: p.x, z: p.z, ri, next: [] }) - 1;
      if (prev >= 0) link(prev, id);
      prev = id;
      const i = Math.floor(p.x / CELL), j = Math.floor(p.z / CELL);
      for (let a = i - 1; a <= i + 1; a++)
        for (let b = j - 1; b <= j + 1; b++)
          for (const o of grid.get(`${a},${b}`) || []) if (nodes[o].ri !== ri && dist(nodes[o], p) < JOIN) link(o, id);
      const key = `${i},${j}`;
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(id);
    }
  });
  return { nodes, kind: (ri) => terrain.roadKind(ri) };
}

export function nearestNode(graph, p) {
  let best = 0, bd = Infinity;
  graph.nodes.forEach((n, i) => {
    const d = (n.x - p.x) ** 2 + (n.z - p.z) ** 2;
    if (d < bd) { bd = d; best = i; }
  });
  return best;
}

// Dijkstra dengan antrean prioritas biner.
function shortest(graph, from, to) {
  const cost = new Float64Array(graph.nodes.length).fill(Infinity);
  const prev = new Int32Array(graph.nodes.length).fill(-1);
  const heap = [[0, from]];
  cost[from] = 0;
  const pop = () => {
    const top = heap[0], last = heap.pop();
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= last[0]) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top;
  };
  const push = (item) => {
    let i = heap.push(item) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= item[0]) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = item;
  };
  while (heap.length) {
    const [c, id] = pop();
    if (id === to) break;
    if (c > cost[id]) continue;
    for (const [n, d] of graph.nodes[id].next)
      if (c + d < cost[n]) {
        cost[n] = c + d;
        prev[n] = id;
        push([c + d, n]);
      }
  }
  if (!Number.isFinite(cost[to])) return null;
  const path = [];
  for (let i = to; i >= 0; i = prev[i]) path.push(i);
  return path.reverse();
}

const NAMED = [...PLACES, ...VILLAGES, ...GATES, ...LOCALITIES];
const shortName = (name) => name.replace(/\s*\([^)]*\)/g, '');

// Rute dari titik ke titik: { points, units, km, hours, via } atau null kalau jalannya tidak tersambung.
export function findRoute(graph, from, to) {
  const path = shortest(graph, nearestNode(graph, from), nearestNode(graph, to));
  if (!path) return null;
  const points = path.map((i) => graph.nodes[i]);
  let units = 0, hours = 0;
  for (let i = 1; i < points.length; i++) {
    const d = dist(points[i - 1], points[i]);
    units += d;
    hours += realKm(d) / SPEED[graph.kind(points[i].ri)];
  }
  // Tempat yang dilewati, urut dari awal, tanpa titik berangkat dan tujuan.
  const via = NAMED
    .filter((n) => dist(n, from) > 80 && dist(n, to) > 80)
    .map((n) => {
      let at = -1, best = 30;
      points.forEach((p, i) => {
        const d = dist(p, n);
        if (d < best) { best = d; at = i; }
      });
      return { name: shortName(n.name), at };
    })
    .filter((v) => v.at >= 0)
    .sort((a, b) => a.at - b.at)
    .map((v) => v.name);
  return { points, units, km: realKm(units), hours, via };
}

export function durationText(hours) {
  const mins = Math.max(5, Math.round((hours * 60) / 5) * 5);
  const h = Math.floor(mins / 60), m = mins % 60;
  return h ? `${h} jam${m ? ` ${m} menit` : ''}` : `${m} menit`;
}

export const routeText = (r) => `± ${Math.max(1, Math.round(r.km))} km · ± ${durationText(r.hours)}`;

// Titik jalan terdekat dari sebuah tempat beserta arah hadap menuju titik lain (untuk titik mulai).
export function departure(graph, from, toward) {
  const route = findRoute(graph, from, toward);
  const pts = route?.points || [graph.nodes[nearestNode(graph, from)]];
  const a = pts[Math.min(3, pts.length - 1)], b = pts[Math.min(8, pts.length - 1)];
  const heading = a === b ? 0 : Math.atan2(b.x - a.x, b.z - a.z);
  // Di tepi kiri jalan, seperti lalu lintas Indonesia.
  return { x: a.x + Math.cos(heading) * 2.2, z: a.z - Math.sin(heading) * 2.2, heading };
}
