// Dunia 3D mode Jelajah: petak 500 m dibangun di sekitar pemain, lalu dibuang saat menjauh.
// Titik geometri disimpan relatif ke petaknya supaya tetap presisi ratusan km dari titik nol.
import * as THREE from 'three';
import { BUILDINGS, PLANTS, DETAILS } from '../world/prefabs.js';
import { surface } from '../world/shading.js';
import { toWorld } from '../game/home-rules.js';
import { SHELTER_ZONES } from '../game/shelter-rules.js';
import { groundTexture, asphaltTexture, dirtTexture } from '../world/textures.js';
import { fbm } from '../core/math.js';
import { PETAK } from './peta.js';
import { KELAS, ISI, hash, pilih, kondisi, MULUS, RETAK, RUSAK, TANAH, SEPI, DESA, SEDANG, PADAT, NIAGA } from './aturan.js';
import { sudutTapak, titikUji, bertumpuk, semuaDi, didalamTapak, JARAK_DEPAN } from './tapak.js';
import { simpangBerlampu, sumbuArah } from './lampu-aturan.js';

const RADIUS = 2; // petak detail di tiap arah
const GROUND_STEP = 25;
const FAR_CELL = 125, FAR_HALF = 72; // medan jauh ±9 km

// Lapisan permukaan yang sama dengan mode cerita: butiran, basah, genangan, dan daun tertiup angin.
const benda = surface(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), 'benda');
const daun = surface(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), 'daun', { wind: true });
const tanahMat = surface(new THREE.MeshLambertMaterial({ vertexColors: true, map: groundTexture() }), 'tanah');
const jalan = (map, look) => surface(new THREE.MeshLambertMaterial({ vertexColors: true, map, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), look);
const roadMat = jalan(asphaltTexture(), 'aspal');
const dirtMat = jalan(dirtTexture(), 'jalanTanah');
const wireMat = new THREE.LineBasicMaterial({ color: 0x23252b });
export const glowMat = new THREE.MeshBasicMaterial({ color: 0x8fb4c4 });

const cache = new Map();
const kunci = (set) => (set === BUILDINGS ? 'b:' : set === DETAILS ? 'd:' : 'p:');
function prefab(set, name) {
  const key = kunci(set) + name;
  if (!cache.has(key)) cache.set(key, typeof set[name] === 'function' ? set[name]() : set[name]);
  return cache.get(key);
}

// Geometri sederhana dari beberapa kotak berwarna yang digabung jadi satu.
function rakit(daftar) {
  const parts = daftar.map(([w, h, d, hex, x, y, z]) => {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    g.translate(x, y, z);
    const c = new THREE.Color(hex), n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const merged = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const arr = new Float32Array(parts.reduce((n, g) => n + g.attributes[name].array.length, 0));
    let at = 0;
    for (const g of parts) (arr.set(g.attributes[name].array, at), (at += g.attributes[name].array.length));
    merged.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  return merged;
}

// Versi ringan sebuah model untuk petak yang jauh: dua balok berwarna (bagian bawah dan atas), 24 segitiga.
// Warna dan ukuran diambil dari model aslinya, jadi siluet di kejauhan tetap mirip.
const proksiCache = new Map();
function proksi(geo) {
  if (proksiCache.has(geo)) return proksiCache.get(geo);
  const pos = geo.attributes.position, col = geo.attributes.color;
  let ymin = Infinity, ymax = -Infinity;
  for (let i = 0; i < pos.count; i++) (ymin = Math.min(ymin, pos.getY(i)), (ymax = Math.max(ymax, pos.getY(i))));
  const batas = ymin + (ymax - ymin) * 0.6;
  const pita = [0, 1].map(() => ({ x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity, r: 0, g: 0, b: 0, n: 0 }));
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), p = pita[y > batas ? 1 : 0];
    p.x0 = Math.min(p.x0, pos.getX(i)); p.x1 = Math.max(p.x1, pos.getX(i));
    p.z0 = Math.min(p.z0, pos.getZ(i)); p.z1 = Math.max(p.z1, pos.getZ(i));
    p.y0 = Math.min(p.y0, y); p.y1 = Math.max(p.y1, y);
    if (col) (p.r += col.getX(i), (p.g += col.getY(i)), (p.b += col.getZ(i)));
    p.n++;
  }
  const kotak = pita.filter((p) => p.n).map((p) => [Math.max(0.2, p.x1 - p.x0), Math.max(0.2, p.y1 - p.y0), Math.max(0.2, p.z1 - p.z0), col ? new THREE.Color(p.r / p.n, p.g / p.n, p.b / p.n).getHex() : 0x999999, (p.x0 + p.x1) / 2, (p.y0 + p.y1) / 2, (p.z0 + p.z1) / 2]);
  const hasil = rakit(kotak);
  proksiCache.set(geo, hasil);
  return hasil;
}

// Gedung bertingkat untuk pusat kota: tinggi diatur lewat skala instance (1 unit = 1 lantai).
const gedungGeo = rakit([[9, 0.55, 8, 0xd9d4c8, 0, 0.275, 0], [8.7, 0.45, 7.7, 0x3f6076, 0, 0.775, 0]]);

// Tiang lampu lalu lintas: +z menghadap pengemudi yang datang. Lensa menyala dibuat terpisah (lihat LENSA_Y).
const TINGGI_KOTAK_LAMPU = 5.1;
const LENSA_Y = { merah: TINGGI_KOTAK_LAMPU + 0.5, kuning: TINGGI_KOTAK_LAMPU, hijau: TINGGI_KOTAK_LAMPU - 0.5 };
const tiangLalinGeo = rakit([
  [0.18, 4.4, 0.18, 0x3a3d44, 0, 2.2, 0], [0.4, 0.3, 0.4, 0x2b2d33, 0, 0.15, 0],
  [0.62, 1.7, 0.42, 0x1f2126, 0, TINGGI_KOTAK_LAMPU, 0.05], [0.8, 1.9, 0.06, 0xf2f2ee, 0, TINGGI_KOTAK_LAMPU, -0.2],
  [0.4, 0.4, 0.05, 0x101114, 0, LENSA_Y.merah, 0.27], [0.4, 0.4, 0.05, 0x101114, 0, LENSA_Y.kuning, 0.27], [0.4, 0.4, 0.05, 0x101114, 0, LENSA_Y.hijau, 0.27],
]);
const lensaGeo = new THREE.BoxGeometry(0.34, 0.34, 0.05);
const lensaMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const WARNA_LAMPU = { merah: 0xff3b30, kuning: 0xffc933, hijau: 0x35d46a };

// Kotak alas tiap bangunan [x0, x1, z0, z1] dari geometrinya; +z adalah muka depan yang menghadap jalan.
const kotakCache = new Map();
function kotak(type) {
  if (!kotakCache.has(type)) {
    const made = prefab(BUILDINGS, type), geo = made.body || made.geometry || made;
    geo.computeBoundingBox();
    const b = geo.boundingBox;
    kotakCache.set(type, [b.min.x, b.max.x, b.min.z, b.max.z]);
  }
  return kotakCache.get(type);
}
const KOTAK_GEDUNG = [-4.5, 4.5, -4, 4];

// Vektor geser tepi jalan di sambungan dua ruas (a = ruas sebelumnya, b = sesudahnya; salah satu boleh kosong):
// rata-rata normal keduanya diperpanjang 1/cos(setengah sudut) supaya lebar pita tetap. Sudut terlalu tajam dibatasi.
function miterTepi(a, b) {
  const normal = (v) => {
    const l = Math.hypot(v[0], v[1]) || 1;
    return [v[1] / l, -v[0] / l];
  };
  const ada = (v) => v && Math.hypot(v[0], v[1]) >= 0.2;
  if (!ada(a)) return normal(b || a);
  if (!ada(b)) return normal(a);
  const na = normal(a), nb = normal(b), d = 1 + na[0] * nb[0] + na[1] * nb[1];
  if (d < 0.35) return nb;
  const mx = (na[0] + nb[0]) / d, mz = (na[1] + nb[1]) / d, l = Math.hypot(mx, mz);
  return l > 1.9 ? [(mx * 1.9) / l, (mz * 1.9) / l] : [mx, mz];
}

class Quads {
  constructor() {
    this.pos = [];
    this.col = [];
    this.c = new THREE.Color();
  }
  tri(a, b, c, hex, shade = 1) {
    this.c.setHex(hex).multiplyScalar(shade);
    for (const v of [a, b, c]) {
      this.pos.push(v[0], v[1], v[2]);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }
  quad(a, b, c, d, hex, shade) {
    this.tri(a, b, c, hex, shade);
    this.tri(b, d, c, hex, shade);
  }
  mesh(material, skala = 10) {
    const g = new THREE.BufferGeometry();
    const uv = new Float32Array((this.pos.length / 3) * 2);
    for (let i = 0; i < uv.length / 2; i++) (uv[i * 2] = this.pos[i * 3] / skala), (uv[i * 2 + 1] = this.pos[i * 3 + 2] / skala);
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    return mesh;
  }
}

// Jenis lahan di luar permukiman, tetap sama dalam satu blok 250 m supaya kebun terlihat utuh.
export function bentang(x, z, elev) {
  const r = hash(Math.floor(x / 250) + 911, Math.floor(z / 250) - 377);
  if (elev > 550) return r < 0.45 ? 'kopi' : r < 0.85 ? 'rimba' : 'sayur';
  if (elev > 200) return r < 0.35 ? 'rimba' : r < 0.55 ? 'karet' : r < 0.75 ? 'kopi' : r < 0.9 ? 'singkong' : 'jagung';
  if (elev < 60) return r < 0.34 ? 'sawah' : r < 0.52 ? 'sawit' : r < 0.7 ? 'singkong' : r < 0.82 ? 'tebu' : r < 0.92 ? 'jagung' : 'rimba';
  return r < 0.25 ? 'sawit' : r < 0.45 ? 'karet' : r < 0.62 ? 'singkong' : r < 0.76 ? 'jagung' : r < 0.9 ? 'sawah' : 'rimba';
}

const TANAH_WARNA = { sawah: 0x7cae3f, sawit: 0x4f7d34, karet: 0x55762f, singkong: 0x6d8f3a, tebu: 0x86a23c, jagung: 0x8a9a3e, kopi: 0x46692f, rimba: 0x2f5f2c, sayur: 0x6f9c45 };
// tanaman per jenis lahan: [cetakan, jarak tanam (m), peluang]
const TANAMAN = {
  sawah: ['padi', 12, 0.8], sawit: ['sawit', 14, 0.9], karet: ['karet', 11, 0.85], singkong: ['singkong', 11, 0.85],
  tebu: ['tebu', 10, 0.85], jagung: ['jagung', 10, 0.85], kopi: ['kopi', 10, 0.8], rimba: ['rimba', 13, 0.75], sayur: ['semak', 14, 0.6],
};
const HALAMAN = ['kelapa', 'mangga', 'pisang', 'bambu', 'semak', 'mangga'];

export class Dunia {
  constructor(scene, peta) {
    this.scene = scene;
    this.peta = peta;
    this.chunks = new Map();
    this.queue = [];
    this.antrianJauh = [];
    this.center = null;
    this.farAt = null;
    this.blockers = []; // [x, z, r] area bangunan khusus
    this.tambahan = new Map(); // penghalang benda sementara, misalnya tiang tenda hajatan
    this.warna = new THREE.Color();
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000), new THREE.MeshPhongMaterial({ color: 0x1597b8, specular: 0x88ccdd, shininess: 60 }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = -0.3;
    scene.add((this.sea = sea));
  }

  // Tinggi permukaan yang diinjak.
  // Persis mengikuti segitiga mesh tanah, supaya jalan tidak pernah tenggelam di bawahnya.
  y(x, z) {
    const s = GROUND_STEP;
    const x0 = Math.floor(x / s) * s, z0 = Math.floor(z / s) * s, u = (x - x0) / s, v = (z - z0) / s;
    const b = this.corner(x0, z0 + s), c = this.corner(x0 + s, z0);
    if (u + v <= 1) {
      const a = this.corner(x0, z0);
      return a + (c - a) * u + (b - a) * v;
    }
    const d = this.corner(x0 + s, z0 + s);
    return d + (b - d) * (1 - u) + (c - d) * (1 - v);
  }

  corner(x, z) {
    const h = this.peta.elevation(x, z);
    return h <= 0 ? h - 0.8 : Math.max(0.6, h);
  }

  groundColor(x, z, h, padat) {
    if (h < 1.5) return 0xd7c48c;
    if (padat >= NIAGA) return 0x9a948a;
    if (padat === PADAT) return 0x8f8d76;
    if (padat === SEDANG) return 0x71864a;
    return TANAH_WARNA[bentang(x, z, h)];
  }

  // Warna tanah per titik: rumput berbercak seperti mode cerita, dengan tanah merah khas pekarangan.
  groundTint(x, z, out) {
    const h = this.peta.elevation(x, z), n = fbm(x * 0.05, z * 0.05);
    if (h < -1) return out.setHex(0x8f9a78);
    if (h < 1.5) return out.setHex(n > 0.5 ? 0xe8d49a : 0xdfc98c);
    const padat = this.peta.densityAt(x, z);
    if (padat >= NIAGA) return out.setHex(n > 0.5 ? 0xa39c90 : 0x948e83);
    const rumput = [0x5f9e3c, 0x6dac42, 0x7fb646, 0x569338][Math.max(0, Math.min(3, Math.floor((n - 0.25) * 8)))];
    if (fbm(x * 0.021 + 31, z * 0.021) > 0.66) return out.setHex(n > 0.5 ? 0xa5623a : 0x96683c);
    if (padat === PADAT) return out.setHex(0x8f8d76).lerp(this.warna.setHex(rumput), n * 0.35);
    out.setHex(rumput);
    return padat === SEPI ? out.lerp(this.warna.setHex(TANAH_WARNA[bentang(x, z, h)]), 0.6) : out;
  }

  // Hanya benda di sekitar pemain yang menghasilkan bayangan.
  shadows(x, z) {
    for (const chunk of this.around(x, z))
      for (const q of chunk.casters) {
        const dekat = Math.max(Math.abs(q.x - x), Math.abs(q.z - z)) < PETAK / 2 + 55;
        if (q.dekat !== dekat) {
          q.dekat = dekat;
          for (const m of q.meshes) m.castShadow = dekat;
        }
      }
  }

  buildFar(cx, cz) {
    if (this.far) {
      this.scene.remove(this.far);
      this.far.geometry.dispose();
    }
    const ox = Math.round(cx / FAR_CELL) * FAR_CELL, oz = Math.round(cz / FAR_CELL) * FAR_CELL;
    const q = new Quads();
    const v = (i, j) => [i * FAR_CELL, this.y(ox + i * FAR_CELL, oz + j * FAR_CELL) - 5, j * FAR_CELL];
    for (let i = -FAR_HALF; i < FAR_HALF; i++)
      for (let j = -FAR_HALF; j < FAR_HALF; j++) {
        const x = ox + (i + 0.5) * FAR_CELL, z = oz + (j + 0.5) * FAR_CELL, h = this.peta.elevation(x, z);
        q.quad(v(i, j), v(i, j + 1), v(i + 1, j), v(i + 1, j + 1), this.groundColor(x, z, h, this.peta.densityAt(x, z)), 0.9 + hash(i, j) * 0.15);
      }
    this.far = q.mesh(tanahMat, 40);
    this.far.receiveShadow = false;
    this.far.position.set(ox, 0, oz);
    this.scene.add(this.far);
    this.farAt = { x: ox, z: oz };
  }

  // Membangun satu petak sekaligus (dipakai saat pindah tempat dan membangun ulang).
  build(i, j) {
    const kerja = this.bangunBertahap(i, j);
    while (!kerja.next().done);
  }

  // Petak dibangun bertahap: tiap `yield` memberi kesempatan menggambar bingkai, supaya tidak tersendat saat masuk petak baru.
  *bangunBertahap(i, j) {
    const peta = this.peta;
    const ox = i * PETAK, oz = j * PETAK;
    const group = new THREE.Group();
    group.position.set(ox, 0, oz);
    const chunk = { i, j, group, solids: [], holes: [], services: [], houses: [], spots: [], teduh: [], casters: [] };
    const local = (x, z, lift = 0) => [x - ox, this.y(x, z) + lift, z - oz];

    // Tanah
    const n = PETAK / GROUND_STEP, W = n + 1;
    const gpos = new Float32Array(W * W * 3), gcol = new Float32Array(W * W * 3), guv = new Float32Array(W * W * 2), gidx = [];
    const warna = new THREE.Color();
    for (let a = 0; a < W; a++)
      for (let b = 0; b < W; b++) {
        const x = ox + a * GROUND_STEP, z = oz + b * GROUND_STEP, at = a * W + b;
        gpos.set(local(x, z), at * 3);
        this.groundTint(x, z, warna);
        gcol.set([warna.r, warna.g, warna.b], at * 3);
        guv.set([(a * GROUND_STEP) / 12.5, (b * GROUND_STEP) / 12.5], at * 2);
        if (a < n && b < n) gidx.push(at, at + 1, at + W, at + 1, at + W + 1, at + W);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(gpos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(gcol, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(guv, 2));
    geo.setIndex(gidx);
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, tanahMat);
    ground.receiveShadow = true;
    group.add(ground);

    const instances = new Map();
    const place = (set, name, x, z, yaw, scale = [1, 1, 1]) => {
      const key = kunci(set) + name;
      if (!instances.has(key)) instances.set(key, { set, name, list: [] });
      instances.get(key).list.push({ x, z, y: this.y(x, z), yaw, scale });
    };
    const towers = [];
    const inside = (x, z) => x >= ox && x < ox + PETAK && z >= oz && z < oz + PETAK;
    // Kisi 25 m berisi ruas di petak ini dan sekitarnya, supaya cek jarak ke jalan cepat.
    const lanes = new Map();
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const [id, k] of peta.segments(i + a, j + b)) {
          const p = peta.roads[id].pts, ax = p[k], az = p[k + 1], bx = p[k + 2], bz = p[k + 3];
          const seg = [ax, az, bx - ax, bz - az, KELAS[peta.roads[id].cls].half];
          const x0 = Math.max(ox - 50, Math.min(ax, bx) - 18), x1 = Math.min(ox + PETAK + 50, Math.max(ax, bx) + 18);
          const z0 = Math.max(oz - 50, Math.min(az, bz) - 18), z1 = Math.min(oz + PETAK + 50, Math.max(az, bz) + 18);
          for (let gx = Math.floor(x0 / 25); gx <= Math.floor(x1 / 25); gx++)
            for (let gz = Math.floor(z0 / 25); gz <= Math.floor(z1 / 25); gz++) {
              const key = gx * 100000 + gz;
              if (!lanes.has(key)) lanes.set(key, new Set());
              lanes.get(key).add(seg);
            }
        }
    // Jalan terdekat (jarak dari tepi aspal), hanya yang dalam ±18 m.
    const roadside = (x, z) => {
      let best = null;
      for (const [ax, az, dx, dz, half] of lanes.get(Math.floor(x / 25) * 100000 + Math.floor(z / 25)) || []) {
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const px = ax + dx * t, pz = az + dz * t, gap = Math.hypot(x - px, z - pz) - half;
        if (!best || gap < best.gap) best = { gap, x: px, z: pz, yaw: Math.atan2(dx, dz) };
      }
      return best;
    };
    const clearOfRoads = (x, z, gap) => (roadside(x, z)?.gap ?? Infinity) >= gap;
    chunk.roadside = roadside;
    const tapaks = (chunk.tapaks = []); // tapak bangunan yang sudah berdiri di petak ini
    const free = (x, z, r) => !chunk.solids.some((s) => Math.hypot(s.x - x, s.z - z) < s.r + r)
      && !this.blockers.some(([bx, bz, br]) => Math.hypot(bx - x, bz - z) < br + r)
      && !tapaks.some((t) => Math.hypot(t.cx - x, t.cz - z) < t.rad + r && didalamTapak(t, x, z, r));

    // Pasang tapak bangunan kalau seluruhnya di dalam petak ini, di luar aspal (semua sudut dan sisi sedikitnya
    // `celah` m dari tepi jalan), di darat, dan tidak menimpa bangunan atau kerumunan lain.
    const letakkanTapak = (kb, cx, cz, yaw, skala, celah) => {
      const luas = sudutTapak(kb, cx, cz, yaw, skala);
      if (!semuaDi(luas, ox, ox + PETAK, oz, oz + PETAK)) return null;
      for (const [px, pz] of titikUji(luas)) if (!clearOfRoads(px, pz, celah) || peta.elevation(px, pz) < 1.5) return null;
      const rad = (Math.hypot(kb[1] - kb[0], kb[3] - kb[2]) / 2) * skala, lebar = sudutTapak(kb, cx, cz, yaw, skala, 0.35);
      if (this.blockers.some(([bx, bz, br]) => Math.hypot(bx - cx, bz - cz) < br + rad)) return null;
      if (tapaks.some((t) => Math.hypot(t.cx - cx, t.cz - cz) < t.rad + rad + 2.5 && bertumpuk(t.sudut, lebar))) return null;
      const tapak = { cx, cz, yaw, rad, c: Math.cos(yaw), s: Math.sin(yaw), kotak: kb.map((v) => v * skala), sudut: lebar };
      if (chunk.spots.some((o) => didalamTapak(tapak, o.x, o.z, 1.2))) return null;
      tapaks.push(tapak);
      return tapak;
    };

    // Kelompok orang di depan bangunan: beberapa titik uji harus di luar aspal dan di luar tembok, tidak bertumpuk.
    const spotAt = (type, sx, sz, yaw, celah = 0.8) => {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      for (const [lx, lz] of [[-2.2, 0.3], [0, 0.3], [2.2, 0.3], [0, 1]]) {
        const x = sx + lx * c + lz * s, z = sz - lx * s + lz * c;
        if (!clearOfRoads(x, z, celah) || tapaks.some((t) => didalamTapak(t, x, z, 0.2))) return;
      }
      if (!chunk.spots.some((o) => Math.hypot(o.x - sx, o.z - sz) < 4.5)) chunk.spots.push({ type, x: sx, z: sz, yaw });
    };

    yield;
    // Jalan: pita per potongan 10 m, lalu bangunan dan tiang di tepinya.
    const road = new Quads(), tanah = new Quads();
    let langkah = 0;
    for (const [id, k, run] of peta.segments(i, j)) {
      if (++langkah % 14 === 0) yield;
      const r = peta.roads[id], p = r.pts, spec = KELAS[r.cls];
      const ax = p[k], az = p[k + 1], bx = p[k + 2], bz = p[k + 3];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.5) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len;
      const half = spec.half, lift = 0.16 + (7 - r.cls) * 0.012;
      // Tepi pita di tiap sambungan ruas memakai satu garis miter bersama, jadi tikungan tidak berlubang atau bertumpuk.
      const awalRuas = k === 0, akhirRuas = k + 4 >= p.length;
      const [msx, msz] = miterTepi(awalRuas ? null : [p[k] - p[k - 2], p[k + 1] - p[k - 1]], [dx, dz]);
      const [mex, mez] = miterTepi([dx, dz], akhirRuas ? null : [p[k + 4] - bx, p[k + 5] - bz]);
      const titik = (s, off) => {
        const t = s / len;
        return [ax + dx * s + (msx + (mex - msx) * t) * off, az + dz * s + (msz + (mez - msz) * t) * off];
      };
      const at = (s, off, up = lift) => local(...titik(s, off), up);
      const pieces = Math.ceil(len / 6);
      for (let s = 0; s < pieces; s++) {
        const s0 = (len * s) / pieces, s1 = (len * (s + 1)) / pieces, mid = (s0 + s1) / 2;
        if (!inside(ax + dx * mid, az + dz * mid)) continue;
        const along = run + mid;
        const state = kondisi(id, along, r.cls, r.unpaved);
        // Antarpotongan sedikit tumpang tindih; ujung ruas tepat di garis miter.
        const a0 = s === 0 ? s0 : s0 - 0.3, a1 = s === pieces - 1 ? s1 : s1 + 0.3;
        const strip = (l, rr, hex, shade = 1, up = lift, ke = state === TANAH ? tanah : road) => ke.quad(at(a0, l, up), at(a0, rr, up), at(a1, l, up), at(a1, rr, up), hex, shade);
        const shade = 0.94 + hash(id, Math.floor(along / 10)) * 0.12;
        const base = state === TANAH ? 0x9b5b35 : state === RUSAK ? 0x6a625a : state === RETAK ? 0x53514f : r.cls >= 6 ? 0x8d8a83 : 0x3f4249;
        strip(-half, half, base, shade);
        if (r.cls <= 5) {
          const verge = r.cls <= 3 ? 1.1 : 0.6;
          strip(-half - verge, -half, 0xa8653c, shade, lift - 0.03, tanah);
          strip(half, half + verge, 0xa8653c, shade, lift - 0.03, tanah);
        }
        if (state === TANAH) {
          for (const o of [-half * 0.45, half * 0.45]) strip(o - 0.25, o + 0.25, 0x6f3c22, 1, lift + 0.012);
        } else if (state <= RETAK) {
          const faded = state === RETAK ? 0.72 : 1;
          if (r.cls <= 1) {
            strip(-0.2, -0.08, 0xf2cf5c, faded, lift + 0.014);
            strip(0.08, 0.2, 0xf2cf5c, faded, lift + 0.014);
          } else if (r.cls <= 3 && s % 2 === 0) strip(-0.07, 0.07, 0xe8e4d4, faded, lift + 0.014);
          if (r.cls <= 3) for (const side of [-1, 1]) strip(side * (half - 0.2) - 0.06, side * (half - 0.2) + 0.06, 0xe8e4d4, faded, lift + 0.014);
        }
        if (state === RETAK && hash(id, s + k) < 0.25) strip(-half * 0.8, -half * 0.1, 0x2c2c2e, 1, lift + 0.016); // tambalan
        if (state === RUSAK || (state === TANAH && hash(id, k + s) < 0.35)) {
          const count = state === RUSAK ? 1 + Math.floor(hash(id + 5, k * 31 + s) * 2.4) : 1;
          for (let h = 0; h < count; h++) {
            const seed = id * 131 + k * 17 + s * 7 + h;
            const off = (hash(seed, 1) - 0.5) * 2 * Math.max(0.2, half - 0.7), where = s0 + hash(seed, 2) * (s1 - s0);
            // Kebanyakan lubang kecil; hanya yang besar (jelas terlihat) yang merusak motor.
            const radius = Math.min(half * 0.55, 0.3 + hash(seed, 3) ** 2 * 0.75);
            const wet = hash(seed, 4) < 0.3;
            const ring = (scale, hex, up) => {
              const pts = [];
              for (let e = 0; e < 8; e++) {
                const ang = (e / 8) * Math.PI * 2, rr = radius * scale * (0.7 + hash(seed, 10 + e) * 0.5);
                pts.push(at(where + Math.cos(ang) * rr * 1.3, off + Math.sin(ang) * rr, up));
              }
              const centre = at(where, off, up);
              for (let e = 0; e < 8; e++) road.tri(centre, pts[(e + 1) % 8], pts[e], hex);
            };
            ring(1.35, 0x8a7a66, lift + 0.018); // kerikil lepas di bibir lubang
            ring(1, wet ? 0x5a4a38 : 0x34291f, lift + 0.024);
            if (radius > 0.75) {
              const [hx, hz] = titik(where, off);
              chunk.holes.push({ x: hx, z: hz, r: radius });
            }
          }
        }
      }
      // Cakram di ujung jalan (awal dan akhir) supaya pertemuan dengan jalan lain tidak berlubang.
      for (const [ux, uz, ada] of [[ax, az, awalRuas], [bx, bz, akhirRuas]]) {
        if (!ada || !inside(ux, uz)) continue;
        const c = local(ux, uz, lift - 0.004);
        const state = kondisi(id, run + (ux === ax ? 0 : len), r.cls, r.unpaved);
        const hex = state === TANAH ? 0x9b5b35 : state === RUSAK ? 0x6a625a : state === RETAK ? 0x53514f : r.cls >= 6 ? 0x8d8a83 : 0x3f4249;
        const sasaran = state === TANAH ? tanah : road;
        for (let e = 0; e < 10; e++) {
          const point = (m) => local(ux + Math.cos((m / 10) * Math.PI * 2) * half, uz + Math.sin((m / 10) * Math.PI * 2) * half, lift - 0.004);
          sasaran.tri(c, point(e + 1), point(e), hex);
        }
      }
    }
    yield;
    // Simpang berlampu: zebra cross dan garis henti di tiap lengan (tiang dan lensa dipasang setelah bangunan).
    const lampuSimpang = simpangBerlampu(peta, i, j);
    chunk.simpang = lampuSimpang;
    for (const S of lampuSimpang)
      for (const arm of S.arms) {
        if (arm.cls > 5) continue;
        const half = KELAS[arm.cls].half, lift = 0.16 + (7 - arm.cls) * 0.012 + 0.025;
        const dx = Math.sin(arm.yaw), dz = Math.cos(arm.yaw), lx = dz, lz = -dx; // arah lengan dan sisi lateralnya
        const titik = (d, o) => local(S.x + dx * d + lx * o, S.z + dz * d + lz * o, lift);
        // Zebra cross hanya di lengan yang cukup terpisah dari lengan lain, supaya belangnya tidak saling tumpang tindih.
        const terpisah = S.arms.every((o) => o === arm || Math.abs(Math.atan2(Math.sin(o.yaw - arm.yaw), Math.cos(o.yaw - arm.yaw))) > 1);
        if (terpisah) for (let o = -half + 0.7; o < half - 0.5; o += 1.1) road.quad(titik(S.garis - 3, o), titik(S.garis - 3, o + 0.55), titik(S.garis - 0.6, o), titik(S.garis - 0.6, o + 0.55), 0xe9e9e1, 1);
        // Garis henti di lajur kiri pengemudi yang datang.
        road.quad(titik(S.garis, -half + 0.2), titik(S.garis, -0.15), titik(S.garis + 0.35, -half + 0.2), titik(S.garis + 0.35, -0.15), 0xe9e9e1, 1);
      }
    if (road.pos.length) group.add(road.mesh(roadMat, 9));
    if (tanah.pos.length) group.add(tanah.mesh(dirtMat, 9));
    const kabel = [];

    yield;
    // Bangunan di tepi jalan: jalan besar diisi dulu supaya mukanya menghadap jalan utama.
    const segs = [...peta.segments(i, j)].sort((a, b) => peta.roads[a[0]].cls - peta.roads[b[0]].cls);
    langkah = 0;
    for (const [id, k, run] of segs) {
      if (++langkah % 14 === 0) yield;
      const r = peta.roads[id], p = r.pts, spec = KELAS[r.cls];
      if (r.cls === 0 || r.cls === 7) continue;
      const ax = p[k], az = p[k + 1], len = Math.hypot(p[k + 2] - ax, p[k + 3] - az);
      if (len < 0.5) continue;
      const dx = (p[k + 2] - ax) / len, dz = (p[k + 3] - az) / len;
      const jarakDepan = JARAK_DEPAN[r.cls];
      // Kelompok orang berdiri sekitar satu meter di depan muka bangunan, di luar aspal.
      const addSpot = (type, x, z, side, yaw) => {
        const depan = side * (spec.half + Math.max(1, jarakDepan - 1.1));
        spotAt(type, x + dz * depan, z - dx * depan, yaw, r.cls >= 5 ? 0.4 : 0.8);
      };
      const perabot = (x, z, side, half, yaw, r2, lebarRumah) => {
        const nama = r2 < 0.22 ? 'pagarBambu' : r2 < 0.42 ? 'pagarTembok' : r2 < 0.52 ? 'potBunga' : r2 < 0.6 ? 'jemuran' : r2 < 0.65 ? 'bendera' : r2 < 0.72 ? 'motorParkir' : r2 < 0.76 ? 'toren' : r2 < 0.79 ? 'kandangAyam' : r2 < 0.82 ? 'umbul' : null;
        if (!nama) return;
        // Jemuran, toren, dan kandang di halaman samping (di luar tembok rumah); pagar dan lainnya di halaman depan.
        const samping = nama === 'jemuran' || nama === 'toren' || nama === 'kandangAyam';
        const off = side * (half + (samping ? jarakDepan + 1 : Math.max(0.9, jarakDepan - 0.6))), geser = samping ? lebarRumah + 1.2 : 0;
        const px = x + dz * off + dx * geser, pz = z - dx * off + dz * geser;
        if (clearOfRoads(px, pz, 0.9) && free(px, pz, 0.5) && this.peta.elevation(px, pz) >= 1.5) place(DETAILS, nama, px, pz, yaw);
      };
      // Titik tanam mengikuti jarak sepanjang ruas, jadi tidak bergantung pada pecahan segmen.
      for (let along = Math.ceil(run / 5.5) * 5.5; along < run + len; along += 5.5) {
        const s = along - run, x = ax + dx * s, z = az + dz * s;
        if (!inside(x, z)) continue;
        const step = Math.round(along / 5.5);
        for (const side of [-1, 1]) {
          const padat = peta.densityAt(x, z), fill = ISI[padat];
          const every = Math.max(2, Math.round((r.cls === 6 ? fill.jeda * 0.85 : fill.jeda) / 5.5));
          if ((step + (side > 0 ? 1 : 0)) % every || hash(id, step * 2 + side) > fill.peluang) continue;
          let type = pilih(fill.jenis, hash(id + 71, step * 2 + side));
          if (r.cls === 6 && (type === 'ruko' || type === 'bengkel' || type === 'pabrik')) type = 'tembok1';
          const special = hash(id + 13, step * 2 + side);
          if (r.cls <= 5 && padat >= DESA) {
            if (special < 0.012) type = 'masjid';
            else if (special < 0.018) type = 'sekolah';
            else if (special < 0.024 && r.cls <= 3) type = 'spbu';
          }
          const tall = (padat === NIAGA || (padat === PADAT && r.cls <= 2)) && hash(id + 29, step * 2 + side) < 0.16 && Math.hypot(x, z) < 6000;
          const big = type === 'sekolah' || type === 'spbu' || type === 'pabrik';
          const size = r.cls === 6 ? 0.62 : 1;
          const radius = (big ? 9 : type === 'masjid' ? 7 : 4.4) * size;
          // Muka depan sejajar di jarak yang hampir sama dari tepi jalan sepanjang ruas, supaya deretannya rapi.
          const kb = tall ? KOTAK_GEDUNG : kotak(type);
          const jarak = jarakDepan + (hash(id + 37, step * 2 + side) - 0.5) * (r.cls === 6 ? 0.4 : 0.8);
          const off = side * (spec.half + jarak + kb[3] * size);
          const bxp = x + dz * off, bzp = z - dx * off;
          const yaw = Math.atan2(x - bxp, z - bzp);
          if (!letakkanTapak(kb, bxp, bzp, yaw, size, Math.max(0.8, jarak * 0.6))) continue;
          const spbu = type === 'spbu' && !tall;
          chunk.solids.push({ x: bxp, z: bzp, r: radius * 0.85, lewat: spbu });
          if (tall) towers.push({ x: bxp, z: bzp, y: this.y(bxp, bzp), yaw, floors: 3 + Math.floor(hash(id + 31, step) * 6) });
          else {
            place(BUILDINGS, type, bxp, bzp, yaw, [size, size, size]);
            // Tempat orang berkumpul: sedikit di depan bangunan, menghadap jalan.
            const rumah = /^(tembok|panggung|bali)/.test(type);
            if (['warung', 'ruko', 'bengkel', 'sekolah', 'masjid'].includes(type)) addSpot(type, x, z, side, yaw);
            else if (rumah && padat >= DESA && hash(id + 53, step * 2 + side) < (padat === DESA ? 0.55 : 0.35)) addSpot('teras', x, z, side, yaw);
            else if (rumah && r.cls <= 5) perabot(x, z, side, spec.half, yaw, hash(id + 59, step * 2 + side), kb[1] * size);
            const bangunan = { x: bxp, z: bzp, rot: yaw, y: this.y(bxp, bzp), skala: size };
            if (SHELTER_ZONES[type]) chunk.teduh.push({ ...bangunan, type });
            if (rumah) chunk.houses.push({ ...bangunan, type });
            if (spbu) for (const [lx, lz, r2] of prefab(BUILDINGS, 'spbu').solids) {
              const p = toWorld(bangunan, lx * size, lz * size);
              chunk.solids.push({ x: p.x, z: p.z, r: r2 * size });
            }
            const usaha = type === 'ruko' ? 'toko' : ['spbu', 'warung', 'bengkel'].includes(type) ? type : null;
            if (usaha) chunk.services.push({ type: usaha, bangunan, x: x + dz * side * spec.half, z: z - dx * side * spec.half });
          }
        }
        // Lapak kaki lima di jalan kota yang ramai.
        if (r.cls >= 1 && r.cls <= 5 && step % 4 === 2) {
          const padat = peta.densityAt(x, z), peluang = padat === NIAGA ? 0.6 : padat === PADAT ? 0.35 : r.cls <= 3 ? (padat === SEDANG ? 0.2 : padat === DESA ? 0.1 : 0) : 0;
          if (peluang && hash(id + 97, step) < peluang) {
            const side = hash(id + 98, step) < 0.5 ? -1 : 1, off = side * (spec.half + 2.5);
            const lx = x + dz * off, lz = z - dx * off;
            if (peta.elevation(lx, lz) >= 1.5) spotAt('lapak', lx, lz, Math.atan2(x - lx, z - lz));
          }
        }
        // Rumput tinggi di bahu jalan luar kota, patok kilometer, dan rambu.
        if (r.cls >= 1 && peta.densityAt(x, z) <= SEDANG) {
          for (const side of [-1, 1]) {
            const acak = hash(id + 61 + side, step);
            if (acak > 0.45) continue;
            const off = side * (spec.half + 1.4 + acak * 7), gx = x + dz * off, gz = z - dx * off;
            if (clearOfRoads(gx, gz, 0.9) && free(gx, gz, 0.2) && this.peta.elevation(gx, gz) >= 1.5) place(PLANTS, 'rumput', gx, gz, acak * 31, [0.8 + acak, 0.8 + acak, 0.8 + acak]);
          }
          if (r.cls <= 3 && step % 18 === 5) {
            const off = spec.half + 1.2, px = x + dz * off, pz = z - dx * off;
            if (clearOfRoads(px, pz, 0.6)) place(DETAILS, hash(id, step + 3) < 0.75 ? 'patok' : 'rambu', px, pz, Math.atan2(-dx, -dz));
          }
        }
        // Tiang listrik satu sisi.
        if (r.cls <= 5 && step % 8 === 0 && peta.densityAt(x, z) >= DESA) {
          const off = spec.half + 1.5, px = x + dz * off, pz = z - dx * off;
          if (clearOfRoads(px, pz, 0.8)) {
            place(BUILDINGS, step % 16 === 0 ? 'lampu' : 'tiang', px, pz, Math.atan2(-dz, dx));
            // Kabel ke tiang berikutnya (8 titik tanam = 44 m), mengendur di tengah.
            if (along + 44 < run + len && peta.densityAt(x + dx * 44, z + dz * 44) >= DESA) {
              const a0 = local(px, pz, 9.6), a2 = local(px + dx * 44, pz + dz * 44, 9.6);
              const a1 = [(a0[0] + a2[0]) / 2, (a0[1] + a2[1]) / 2 - 0.7, (a0[2] + a2[2]) / 2];
              kabel.push(...a0, ...a1, ...a1, ...a2);
            }
          }
        }
      }
    }

    yield;
    // Rumah di belakang deretan depan: hanya di permukiman, supaya kota terasa sepadat aslinya.
    const ISI_DALAM = { [SEDANG]: 0.5, [PADAT]: 0.92, [NIAGA]: 0.7 };
    for (let a = 0; a < 42; a++)
      for (let b = 0; b < 42; b++) {
        const seed = (i * 42 + a) * 7919 + j * 42 + b;
        const x = ox + a * 12 + 6 + (hash(seed, 1) - 0.5) * 3, z = oz + b * 12 + 6 + (hash(seed, 2) - 0.5) * 3;
        const padat = peta.densityAt(x, z);
        if (!ISI_DALAM[padat] || hash(seed, 3) > ISI_DALAM[padat] || peta.elevation(x, z) < 1.5) continue;
        const near = roadside(x, z);
        // Hanya dekat jalan atau gang, dan selalu menghadap jalan terdekat; tidak di lahan kosong yang luas.
        if (!near || near.gap > 26) continue;
        const yaw = Math.atan2(near.x - x, near.z - z);
        const type = pilih([['tembok1', 0.34], ['tembok2', 0.33], ['tembok3', 0.3], ['warung', 0.03]], hash(seed, 5));
        const size = 0.62 + hash(seed, 6) * 0.16;
        if (!letakkanTapak(kotak(type), x, z, yaw, size, 1.4)) continue;
        chunk.solids.push({ x, z, r: 4.2 * size });
        place(BUILDINGS, type, x, z, yaw, [size, size, size]);
        const belakang = { x, z, rot: yaw, y: this.y(x, z), skala: size };
        chunk.teduh.push({ ...belakang, type });
        if (type === 'warung') chunk.services.push({ type, bangunan: belakang, x, z });
        else chunk.houses.push({ ...belakang, type });
      }

    yield;
    // Tanaman: pekarangan di permukiman, kebun utuh di luar kota.
    for (let a = 0; a < 50; a++)
      for (let b = 0; b < 50; b++) {
        const x = ox + a * 10 + 5, z = oz + b * 10 + 5, h = peta.elevation(x, z);
        if (h < 1.5) continue;
        const padat = peta.densityAt(x, z);
        const seed = Math.round(x) * 3 + Math.round(z) * 7919;
        let name = null;
        if (padat === SEPI) {
          const [plant, spacing, chance] = TANAMAN[bentang(x, z, h)];
          if (plant === 'padi') continue; // sawah dipasang terpisah, rapi dalam kotak
          if ((a * 10) % spacing < 10 && (b * 10) % spacing < 10 && hash(seed, 1) < chance * 0.62) name = plant;
        } else if (padat <= SEDANG && hash(seed, 2) < (padat === DESA ? 0.13 : 0.08)) name = HALAMAN[Math.floor(hash(seed, 3) * HALAMAN.length)];
        else if (hash(seed, 2) < 0.015) name = 'mangga';
        if (!name) continue;
        const jx = x + (hash(seed, 4) - 0.5) * 6, jz = z + (hash(seed, 5) - 0.5) * 6;
        if (!clearOfRoads(jx, jz, 3) || !free(jx, jz, 1.5)) continue;
        const s = 0.8 + hash(seed, 6) * 0.45;
        place(PLANTS, name, jx, jz, hash(seed, 7) * 6.28, [s, s, s]);
      }

    yield;
    // Sawah: petak 12 m berderet rapi searah sumbu, rata, dan berjarak dari jalan (tepi jalan tetap rumput).
    {
      const S = 12, g0x = Math.floor(ox / S), g0z = Math.floor(oz / S), g1x = Math.ceil((ox + PETAK) / S), g1z = Math.ceil((oz + PETAK) / S);
      for (let gx = g0x; gx < g1x; gx++)
        for (let gz = g0z; gz < g1z; gz++) {
          const x = gx * S + S / 2, z = gz * S + S / 2;
          if (!inside(x, z)) continue;
          const h = peta.elevation(x, z);
          if (h < 3 || peta.densityAt(x, z) !== SEPI || bentang(x, z, h) !== 'sawah' || hash(gx, gz) > 0.93) continue;
          // Hanya di tanah yang cukup datar: tinggi keempat sudut dan tengahnya selisih kurang dari 0,9 m.
          const ys = [this.y(x - 6, z - 6), this.y(x + 6, z - 6), this.y(x - 6, z + 6), this.y(x + 6, z + 6), this.y(x, z)];
          if (Math.max(...ys) - Math.min(...ys) > 0.9) continue;
          const cx = [[-7, -7], [7, -7], [-7, 7], [7, 7], [0, 0], [0, -7], [0, 7], [-7, 0], [7, 0]];
          if (!cx.every(([dx, dz]) => clearOfRoads(x + dx, z + dz, 3.5) && peta.elevation(x + dx, z + dz) >= 2)) continue;
          if (!free(x, z, 8)) continue;
          // Petak datar: dasar dipasang di tinggi rata-rata supaya tidak miring ke lereng.
          const rata = ys.reduce((t, n) => t + n, 0) / ys.length;
          place(PLANTS, 'padi', x, z, 0, [1, 1, 1]);
          instances.get(kunci(PLANTS) + 'padi').list.at(-1).y = rata;
        }
    }

    const m = new THREE.Matrix4(), quat = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3();
    yield;
    // Hanya petak di sekitar pemain yang menghasilkan bayangan.
    const bayangan = { x: ox + PETAK / 2, z: oz + PETAK / 2, meshes: [], dekat: false };
    chunk.casters = [bayangan];
    const addInstances = (geo, material, list, scaleOf) => {
      const mesh = new THREE.InstancedMesh(geo, material, list.length);
      list.forEach((it, n2) => {
        const s = scaleOf(it);
        mesh.setMatrixAt(n2, m.compose(pos.set(it.x - ox, it.y, it.z - oz), quat.setFromAxisAngle(up, it.yaw), scl.set(...s)));
      });
      mesh.computeBoundingSphere();
      mesh.receiveShadow = material !== glowMat;
      group.add(mesh);
      return mesh;
    };
    // Tiang lampu lalu lintas di kiri tiap lengan (arah datang pengemudi) dan lensa menyalanya.
    const tiangLalin = [], lensa = [];
    for (const S of lampuSimpang)
      for (const arm of S.arms) {
        if (arm.cls > 4) continue;
        const half = KELAS[arm.cls].half, dx = Math.sin(arm.yaw), dz = Math.cos(arm.yaw);
        const x = S.x + dx * S.garis - dz * (half + 1), z = S.z + dz * S.garis + dx * (half + 1), y = this.y(x, z);
        if (!semuaDi([[x, z]], ox, ox + PETAK, oz, oz + PETAK)) continue;
        tiangLalin.push({ x, z, y, yaw: arm.yaw });
        lensa.push({ S, sumbu: sumbuArah(arm.yaw, S.yaw0), x: x + dx * 0.3, z: z + dz * 0.3, y, yaw: arm.yaw, warna: null });
      }
    if (tiangLalin.length) {
      const tiang = addInstances(tiangLalinGeo, benda, tiangLalin, () => [1, 1, 1]);
      bayangan.meshes.push(tiang);
    }
    if (lensa.length) {
      const mesh = new THREE.InstancedMesh(lensaGeo, lensaMat, lensa.length), warnaLensa = new THREE.Color();
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      group.add(mesh);
      // Lensa yang menyala digeser naik-turun sesuai warnanya: merah di atas, kuning di tengah, hijau di bawah.
      chunk.lensa = {
        daftar: lensa,
        atur: (n, warna) => {
          const l = lensa[n];
          if (l.warna === warna) return;
          l.warna = warna;
          mesh.setMatrixAt(n, m.compose(pos.set(l.x - ox, l.y + LENSA_Y[warna], l.z - oz), quat.setFromAxisAngle(up, l.yaw), scl.set(1, 1, 1)));
          mesh.setColorAt(n, warnaLensa.setHex(WARNA_LAMPU[warna]));
          mesh.instanceMatrix.needsUpdate = true;
          mesh.instanceColor.needsUpdate = true;
        },
      };
      lensa.forEach((_, n) => chunk.lensa.atur(n, 'merah'));
    }

    // Rumput dan tanaman rendah tidak perlu bayangan.
    const RENDAH = new Set(['rumput', 'padi', 'semak', 'batu', 'patok']);
    chunk.lod = [];
    for (const { set, name, list } of instances.values()) {
      const made = prefab(set, name);
      const geo = made.body || made.geometry || made;
      const bahan = set === PLANTS && name !== 'batu' ? daun : benda;
      const mesh = addInstances(geo, bahan, list, (it) => it.scale);
      if (!RENDAH.has(name)) bayangan.meshes.push(mesh);
      const glow = made.glow ? addInstances(made.glow, glowMat, list, (it) => it.scale) : null;
      chunk.lod.push({ mesh, glow, geo, bahan, rendah: RENDAH.has(name) });
    }
    if (towers.length) addInstances(gedungGeo, benda, towers.map((t) => ({ ...t })), (t) => [1, t.floors * 3.2, 1]);
    if (kabel.length) {
      const garis = new THREE.BufferGeometry();
      garis.setAttribute('position', new THREE.Float32BufferAttribute(kabel, 3));
      group.add(new THREE.LineSegments(garis, wireMat));
    }

    const antik = this.chunks.get(`${i},${j}`);
    if (antik) this.buang(`${i},${j}`, antik);
    this.scene.add(group);
    this.chunks.set(`${i},${j}`, chunk);
    if (this.pos) this.aturLod(chunk, this.pos.x, this.pos.z);
  }

  // Petak jauh digambar sebagai satu jaring balok ringan (satu panggilan gambar per petak) yang dirakit dari posisi tiap benda.
  rakitJauh(chunk) {
    const m = new THREE.Matrix4(), v = new THREE.Vector3(), nrm = new THREE.Matrix3();
    const daftar = chunk.lod.filter((e) => !e.rendah);
    const total = daftar.reduce((n, e) => n + proksi(e.geo).attributes.position.count * e.mesh.count, 0);
    const pos = new Float32Array(total * 3), normal = new Float32Array(total * 3), color = new Float32Array(total * 3);
    let at = 0;
    for (const e of daftar) {
      const g = proksi(e.geo), p = g.attributes.position, nn = g.attributes.normal, c = g.attributes.color;
      for (let k = 0; k < e.mesh.count; k++) {
        m.fromArray(e.mesh.instanceMatrix.array, k * 16);
        nrm.getNormalMatrix(m);
        for (let i = 0; i < p.count; i++, at += 3) {
          v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, at);
          v.fromBufferAttribute(nn, i).applyMatrix3(nrm).normalize().toArray(normal, at);
          v.fromBufferAttribute(c, i).toArray(color, at);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
    geo.computeBoundingSphere();
    chunk.jauh = new THREE.Mesh(geo, benda);
    chunk.jauh.visible = false;
    chunk.group.add(chunk.jauh);
  }

  // Tingkat detail petak menurut jaraknya dari pemain: model penuh di dekat, balok ringan di jauh.
  aturLod(chunk, x, z) {
    const dx = Math.max(chunk.i * PETAK - x, 0, x - (chunk.i + 1) * PETAK), dz = Math.max(chunk.j * PETAK - z, 0, z - (chunk.j + 1) * PETAK);
    const d = Math.hypot(dx, dz);
    const dekatKe = this.lodDekat || 420;
    let jauh = d >= dekatKe;
    // Jaring jauh dirakit satu petak per bingkai; sebelum jadi, petak tetap digambar lengkap.
    if (jauh && !chunk.jauh && chunk.lod?.length) {
      if (!chunk.antri) (chunk.antri = true), this.antrianJauh.push(chunk);
      jauh = false;
    }
    if (chunk.jauh) chunk.jauh.visible = jauh;
    for (const e of chunk.lod || []) {
      const dekat = d < (e.rendah ? dekatKe * 0.4 : dekatKe);
      e.mesh.visible = dekat;
      if (e.glow) e.glow.visible = d < dekatKe;
    }
  }

  update(x, z, budget = 1) {
    this.pos = { x, z };
    if (!this.lodAt || Math.hypot(this.lodAt.x - x, this.lodAt.z - z) > 15) {
      this.lodAt = { x, z };
      for (const chunk of this.chunks.values()) this.aturLod(chunk, x, z);
    }
    const ci = Math.floor(x / PETAK), cj = Math.floor(z / PETAK);
    if (!this.farAt || Math.hypot(this.farAt.x - x, this.farAt.z - z) > 2000) this.buildFar(x, z);
    if (this.center !== `${ci},${cj}`) {
      this.center = `${ci},${cj}`;
      this.queue = [];
      for (let a = -RADIUS; a <= RADIUS; a++)
        for (let b = -RADIUS; b <= RADIUS; b++)
          if (!this.chunks.has(`${ci + a},${cj + b}`) && !(this.kerja && this.kerjaPetak[0] === ci + a && this.kerjaPetak[1] === cj + b)) this.queue.push([ci + a, cj + b, a * a + b * b]);
      this.queue.sort((p, q) => p[2] - q[2]);
      for (const [key, chunk] of this.chunks)
        if (Math.max(Math.abs(chunk.i - ci), Math.abs(chunk.j - cj)) > RADIUS + 1) this.buang(key, chunk);
    }
    // Satu petak dikerjakan bertahap dalam jatah waktu tiap bingkai; budget > 1 (pindah tempat) membangun langsung.
    let dibangun = 0;
    if (budget > 1) {
      if (this.kerja) (this.queue.unshift(this.kerjaPetak), (this.kerja = null));
      for (; dibangun < budget && this.queue.length; dibangun++) {
        const [i, j] = this.queue.shift();
        this.build(i, j);
      }
    } else {
      const mulai = performance.now();
      do {
        if (!this.kerja) {
          const next = this.queue.shift();
          if (!next) break;
          this.kerja = this.bangunBertahap(next[0], next[1]);
          this.kerjaPetak = next;
        }
        dibangun = 1;
        if (this.kerja.next().done) {
          this.kerja = null;
          const [i, j] = this.kerjaPetak;
          const ci2 = Math.floor(x / PETAK), cj2 = Math.floor(z / PETAK);
          if (Math.max(Math.abs(i - ci2), Math.abs(j - cj2)) > RADIUS + 1) this.buang(`${i},${j}`, this.chunks.get(`${i},${j}`));
        }
      } while (performance.now() - mulai < 5);
    }
    while (!dibangun && this.antrianJauh.length) {
      const chunk = this.antrianJauh.shift();
      if (this.chunks.get(`${chunk.i},${chunk.j}`) !== chunk) continue;
      this.rakitJauh(chunk);
      this.aturLod(chunk, x, z);
      break;
    }
    this.sea.position.x = x;
    this.sea.position.z = z;
  }

  buang(key, chunk) {
    this.scene.remove(chunk.group);
    chunk.group.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.isMesh || o.isLineSegments) o.geometry.dispose();
    });
    this.chunks.delete(key);
  }

  // Petak yang sudah jadi dan menyentuh lingkaran ini dibangun lagi (setelah tapaknya berubah).
  bangunUlang(x, z, r) {
    for (const [key, chunk] of [...this.chunks]) {
      const dx = Math.max(chunk.i * PETAK - x, 0, x - (chunk.i + 1) * PETAK);
      const dz = Math.max(chunk.j * PETAK - z, 0, z - (chunk.j + 1) * PETAK);
      if (Math.hypot(dx, dz) > r) continue;
      const { i, j } = chunk;
      this.buang(key, chunk);
      this.build(i, j);
    }
  }

  // Jarak (m) dari titik ke tepi aspal jalan terdekat; negatif = di atas aspal. Infinity bila tidak ada jalan
  // dalam ±18 m atau petaknya belum dibangun.
  celah(x, z) {
    return this.tepiJalan(x, z)?.gap ?? Infinity;
  }

  // Jalan terdekat dari titik: { gap, x, z, yaw } (titik terdekat di garis tengah dan arah ruasnya), atau null.
  tepiJalan(x, z) {
    return this.chunks.get(`${Math.floor(x / PETAK)},${Math.floor(z / PETAK)}`)?.roadside(x, z) ?? null;
  }

  // Simpang berlampu dalam jarak `jari` m dari titik.
  simpangDekat(x, z, jari = 55) {
    const hasil = [];
    for (const chunk of this.around(x, z)) for (const S of chunk.simpang || []) if (Math.abs(S.x - x) < jari && Math.abs(S.z - z) < jari) hasil.push(S);
    return hasil;
  }

  // Semua penghalang di sekitar titik ini.
  *penghalang(x, z) {
    for (const chunk of this.around(x, z)) yield* chunk.solids;
    for (const daftar of this.tambahan.values()) yield* daftar;
  }

  around(x, z) {
    const out = [], ci = Math.floor(x / PETAK), cj = Math.floor(z / PETAK);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const c = this.chunks.get(`${ci + a},${cj + b}`);
        if (c) out.push(c);
      }
    return out;
  }
}
