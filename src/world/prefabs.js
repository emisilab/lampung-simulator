// Cetakan bangunan dan tanaman. Tiap cetakan jadi satu geometri berwarna, lalu diulang
// dengan instancing: ratusan rumah tetap ringan. Depan bangunan menghadap +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { STILT, stiltSolids } from './stilt.js';

const tmp = new THREE.Matrix4(), quat = new THREE.Quaternion(), euler = new THREE.Euler();
const ONE = new THREE.Vector3(1, 1, 1);

function paint(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  g.deleteAttribute('uv');
  g.applyMatrix4(tmp.compose(new THREE.Vector3(x, y, z), quat.setFromEuler(euler.set(rx, ry, rz, 'YXZ')), ONE));
  const c = new THREE.Color(color);
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

function kit() {
  const body = [], glow = [];
  const k = {
    box: (w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => body.push(paint(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz)),
    cyl: (a, b, h, c, x = 0, y = 0, z = 0, seg = 6, rx = 0, ry = 0, rz = 0) => body.push(paint(new THREE.CylinderGeometry(a, b, h, seg), c, x, y, z, rx, ry, rz)),
    cone: (r, h, c, x, y, z, seg = 6, ry = 0) => body.push(paint(new THREE.ConeGeometry(r, h, seg), c, x, y, z, 0, ry, 0)),
    blob: (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => {
      const g = new THREE.IcosahedronGeometry(r, 0);
      g.scale(sx, sy, sz);
      body.push(paint(g, c, x, y, z, x * 0.7, z * 0.9, 0));
    },
    // Jendela dan lampu yang menyala di malam hari.
    light: (w, h, d, x, y, z) => {
      const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
      g.deleteAttribute('uv');
      g.translate(x, y, z);
      glow.push(g);
      k.box(w, h, d * 0.8, 0x7fa3b5, x, y, z);
    },
    gable: (w, d, h, c, x = 0, y = 0, z = 0, ry = 0) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
      g.translate(0, 0, -d / 2);
      body.push(paint(g, c, x, y, z, 0, ry, 0));
    },
    fronds: (y, c, count, len, droop = 0.42, width = 1) => {
      for (let i = 0; i < count; i++) {
        const leaf = new THREE.BoxGeometry(width, 0.08, len);
        leaf.translate(0, 0, len / 2);
        body.push(paint(leaf, i % 2 ? c : c + 0x0a1400, 0, y, 0, droop, (i / count) * Math.PI * 2, 0));
      }
    },
    done: (solids = []) => ({ body: mergeGeometries(body), glow: glow.length ? mergeGeometries(glow) : null, solids }),
  };
  return k;
}

// size = [lebar, tinggi, dalam] pengali menuju ukuran nyata dalam meter.
const make = (fn, solids, size = [1, 1, 1]) => () => {
  const k = kit();
  fn(k);
  const out = k.done((solids || []).map(([x, z, r, lo, hi]) => (lo === undefined && hi === undefined ? [x * size[0], z * size[2], r * size[0]] : [x * size[0], z * size[2], r * size[0], lo, hi])));
  out.body.scale(...size);
  out.glow?.scale(...size);
  return out;
};
const WIDE = [[-2.4, 0, 3.1], [2.4, 0, 3.1]];

function brickHouse(k, wall, roof, trim) {
  k.box(10.4, 3, 8.4, 0x8d8377, 0, -1.2, 0); // pondasi
  k.box(9.4, 3.9, 6.6, wall, 0, 2.25, -0.6);
  k.box(9.6, 0.5, 6.8, trim, 0, 0.55, -0.6);
  k.gable(10.8, 8.2, 2.5, roof, 0, 4.2, -0.6, Math.PI / 2);
  k.gable(7.4, 10.4, 1.9, roof, 0, 4.1, -0.6);
  k.box(9.8, 0.25, 2.6, 0xc9c2b4, 0, 0.35, 3.9); // teras
  k.box(9.9, 0.18, 2.8, roof, 0, 3.75, 3.9, 0.16);
  for (const x of [-4.5, -1.4, 1.4, 4.5]) k.box(0.28, 3.3, 0.28, trim, x, 2.0, 4.9);
  k.box(1.5, 2.7, 0.12, 0x6b4126, 0, 1.85, 2.75);
  for (const x of [-3, 3]) { k.light(1.9, 1.4, 0.14, x, 2.4, 2.75); k.box(0.12, 1.4, 0.2, trim, x, 2.4, 2.78); }
  k.box(0.9, 0.55, 0.5, 0xb8453a, 3.4, 0.75, 4.4); // pot dan kursi teras
  k.blob(0.55, 0x3f8a3a, 3.4, 1.4, 4.4);
}

// Rumah panggung Lampung: kolong tinggi, serambi berpagar, tangga kayu, dinding papan, atap pelana.
// Ukurannya sesuai denah di stilt.js: ruangan berongga, pintu di tengah, isi rumah sederhana.
function stilt(k, wall, roof) {
  const { floor: F, half: W, back, front, porchEnd, stairEnd, stairHalf, doorHalf, doorHeight, wallHeight } = STILT;
  const wood = 0x6e4a2c, dark = 0x4d3422, plank = new THREE.Color(wall).multiplyScalar(0.82).getHex();
  const top = F + wallHeight;
  // Tiang kolong beralas batu, dan barang-barang yang biasa disimpan di bawah rumah.
  for (const x of [-3.3, 0, 3.3]) for (const z of [-2.2, 0, 2.2, 3.0]) {
    k.cyl(0.17, 0.21, F + 1.6, dark, x, (F - 1.6) / 2, z);
    k.box(0.5, 0.28, 0.5, 0x86807a, x, -0.12, z);
  }
  k.box(7.4, 0.14, 0.14, dark, 0, F - 0.35, 2.2); // balok pengikat
  k.box(7.4, 0.14, 0.14, dark, 0, F - 0.35, -2.2);
  for (let i = 0; i < 6; i++) k.cyl(0.11, 0.11, 0.8, 0x7a4a2a, -2.6 + i * 0.2, 0.3, -1.6, 5, 0, 0, 0.12); // kayu bakar
  k.cyl(0.4, 0.34, 0.85, 0x9a5a38, 2.0, 0.42, -1.5, 8); // gentong
  // Lantai papan: ruangan dan serambi.
  k.box(2 * W + 0.4, 0.2, porchEnd - back + 0.4, wood, 0, F - 0.1, (porchEnd + back) / 2);
  for (let x = -W + 0.5; x < W; x += 0.6) k.box(0.03, 0.02, porchEnd - back, dark, x, F + 0.005, (porchEnd + back) / 2);
  // Dinding papan dengan alur datar.
  const planks = (w, d, x, z) => { for (let i = 0; i < 6; i++) k.box(w, 0.03, d, plank, x, F + 0.35 + i * 0.4, z); };
  k.box(2 * W, wallHeight, 0.14, wall, 0, F + wallHeight / 2, back);
  planks(2 * W + 0.02, 0.17, 0, back);
  for (const sx of [-1, 1]) {
    k.box(0.14, wallHeight, front - back, wall, sx * W, F + wallHeight / 2, (front + back) / 2);
    planks(0.17, front - back + 0.02, sx * W, (front + back) / 2);
  }
  const panel = (x0, x1) => {
    k.box(x1 - x0, wallHeight, 0.14, wall, (x0 + x1) / 2, F + wallHeight / 2, front);
    for (let i = 0; i < 6; i++) k.box(x1 - x0 + 0.02, 0.03, 0.17, plank, (x0 + x1) / 2, F + 0.35 + i * 0.4, front);
  };
  panel(-W, -doorHalf);
  panel(doorHalf, W);
  k.box(2 * doorHalf, wallHeight - doorHeight, 0.14, wall, 0, F + doorHeight + (wallHeight - doorHeight) / 2, front); // ambang atas pintu
  for (const x of [-doorHalf, doorHalf]) k.box(0.1, doorHeight, 0.2, dark, x, F + doorHeight / 2, front); // kusen
  k.box(2 * doorHalf + 0.2, 0.1, 0.2, dark, 0, F + doorHeight, front);
  // Jendela berdaun: kaca menyala di malam hari.
  for (const x of [-2.3, 2.3]) {
    k.light(1.0, 0.8, 0.18, x, F + 1.5, front);
    k.box(1.2, 0.1, 0.22, dark, x, F + 1.95, front); k.box(1.2, 0.1, 0.22, dark, x, F + 1.05, front);
    k.box(0.1, 0.9, 0.22, dark, x - 0.55, F + 1.5, front); k.box(0.1, 0.9, 0.22, dark, x + 0.55, F + 1.5, front);
  }
  k.light(0.8, 0.7, 0.18, -W, F + 1.5, -0.4); k.light(0.8, 0.7, 0.18, W, F + 1.5, -0.4);
  // Langit-langit dan atap pelana dengan teritis lebar.
  k.box(2 * W - 0.2, 0.08, front - back - 0.2, 0x8a6a48, 0, top, (front + back) / 2);
  const span = 3.45, rise = 1.95, ang = Math.atan2(rise, span), len = Math.hypot(span, rise) + 0.35;
  const mid = 0.2, ridge = top + rise - 0.1;
  k.box(2 * W + 1.2, 0.14, len, roof, 0, ridge - rise / 2 + 0.05, mid + span / 2 - 0.05, ang);
  k.box(2 * W + 1.2, 0.14, len, roof, 0, ridge - rise / 2 + 0.05, mid - span / 2 + 0.05, -ang);
  k.box(2 * W + 1.3, 0.2, 0.34, dark, 0, ridge + 0.04, mid);
  // Segitiga papan di sisi kiri-kanan atap, dengan hiasan bertingkat.
  for (const sx of [-1, 1]) for (let i = 0; i < 5; i++) {
    const w = (span - 0.35) * 2 * (1 - i / 5) - 0.2;
    k.box(0.12, rise / 5 + 0.02, Math.max(0.3, w), plank, sx * (W + 0.02), top + 0.1 + i * (rise / 5), mid);
  }
  // Tiang serambi dan pagar.
  for (const sx of [-1, 1]) {
    k.box(0.16, wallHeight, 0.16, dark, sx * (W - 0.05), F + wallHeight / 2, porchEnd - 0.05);
    k.box(0.1, 0.1, porchEnd - front, dark, sx * W, F + 0.95, (porchEnd + front) / 2);
    for (let z = front + 0.25; z < porchEnd - 0.1; z += 0.3) k.box(0.06, 0.8, 0.06, 0xe5c15a, sx * W, F + 0.5, z);
    const x0 = sx > 0 ? stairHalf + 0.1 : -W, x1 = sx > 0 ? W : -stairHalf - 0.1;
    k.box(x1 - x0, 0.1, 0.1, dark, (x0 + x1) / 2, F + 0.95, porchEnd);
    for (let x = x0 + 0.2; x < x1 - 0.1; x += 0.35) k.box(0.06, 0.8, 0.06, 0xe5c15a, x, F + 0.5, porchEnd);
  }
  k.box(2 * W, 0.1, 0.16, dark, 0, top - 0.05, porchEnd - 0.05); // balok depan serambi
  // Tangga kayu: anak tangga, tali tangga, dan pegangan.
  const steps = 8, run = (stairEnd - porchEnd) / steps;
  for (let i = 0; i < steps; i++) {
    const h = F * (1 - (i + 1) / (steps + 0.4));
    k.box(2 * stairHalf, 0.09, run + 0.04, wood, 0, h, porchEnd + run * (i + 0.5));
  }
  for (const sx of [-1, 1]) {
    const L = Math.hypot(stairEnd - porchEnd, F), a = Math.atan2(F, stairEnd - porchEnd);
    k.box(0.1, 0.22, L, dark, sx * stairHalf, F / 2 - 0.15, (porchEnd + stairEnd) / 2, a);
    k.box(0.07, 0.07, L, dark, sx * (stairHalf + 0.06), F / 2 + 0.85, (porchEnd + stairEnd) / 2, a);
    k.box(0.1, 1.0, 0.1, dark, sx * (stairHalf + 0.06), F + 0.35, porchEnd + 0.05);
    k.box(0.1, 0.8, 0.1, dark, sx * (stairHalf + 0.06), 0.4, stairEnd - 0.05);
  }
  // Isi rumah: tikar, lemari, kasur, meja rendah, dan tungku.
  k.box(2.6, 0.03, 1.8, 0xb5883a, -1.6, F + 0.03, -0.5);
  k.box(1.6, 1.7, 0.5, 0x5b3a22, -2.7, F + 0.85, back + 0.35);
  k.box(1.9, 0.3, 1.0, 0xc9bfa8, 2.2, F + 0.15, -1.9);
  k.box(0.6, 0.12, 0.35, 0xe8e0d0, 2.9, F + 0.4, -1.9);
  k.box(0.9, 0.3, 0.6, 0x7a5332, -1.6, F + 0.15, -0.5);
  k.box(1.3, 0.12, 1.0, 0x4d4a47, -2.5, F + 0.55, -1.0);
  k.box(1.5, 0.08, 0.4, 0x7a5332, -2.6, F + 1.4, back + 0.3); // rak dapur
  k.light(0.3, 0.3, 0.3, 0.8, top - 0.3, -0.6); // lampu gantung
  k.box(0.04, 0.35, 0.04, dark, 0.8, top - 0.12, -0.6);
}

function bottleRack(k, x, z) {
  k.box(2.4, 0.14, 0.8, 0x7a5332, x, 1.5, z);
  k.box(2.4, 0.14, 0.8, 0x7a5332, x, 0.75, z);
  for (const sx of [-1.1, 1.1]) k.box(0.14, 1.7, 0.7, 0x5c3d24, x + sx, 0.85, z);
  for (let i = 0; i < 6; i++) { k.cyl(0.14, 0.14, 0.62, i < 4 ? 0x4fbf5a : 0x4a9be8, x - 0.85 + i * 0.34, 1.88, z); k.cyl(0.05, 0.05, 0.16, 0xd8342a, x - 0.85 + i * 0.34, 2.26, z); }
}

const HOUSE = [0.9, 0.8, 0.9]; // tinggi dinding sekitar 3,1 m, pintu 2,1 m

export const BUILDINGS = {
  tembok1: make((k) => brickHouse(k, 0xe8dcc2, 0xa84a30, 0x8a5a3c), WIDE, HOUSE),
  tembok2: make((k) => brickHouse(k, 0x9fc4b4, 0x7d3a2a, 0x2f6b5a), WIDE, HOUSE),
  tembok3: make((k) => brickHouse(k, 0xe6b98a, 0x4a5d6b, 0x8c3d2e), WIDE, HOUSE),
  panggung1: make((k) => stilt(k, 0x9c6b3f, 0x8e3326), stiltSolids()),
  panggung2: make((k) => stilt(k, 0x7f6a55, 0x5b6066), stiltSolids()),
  warung: make((k) => {
    k.box(7, 3, 5, 0x8d8377, 0, -1.3, 0);
    k.box(6.4, 3.4, 4, 0xd9c9a5, 0, 1.9, -0.6);
    k.box(7.6, 0.2, 6.8, 0x8b8f94, 0, 3.75, 0.5, 0.1);
    k.box(5.4, 1.8, 0.16, 0x33251a, 0, 2.3, 1.45);
    k.box(5.8, 1.1, 0.9, 0x8a5a34, 0, 0.75, 1.9);
    const jajan = [0xd9412f, 0xf4c430, 0x3d9b52, 0xe8761f, 0x3b6fd4];
    for (let i = 0; i < 13; i++) k.box(0.28, 0.62, 0.2, jajan[i % 5], -2.4 + i * 0.4, 2.75, 1.6);
    bottleRack(k, 5, 2.6); // pertalite eceran
    k.box(2.6, 0.2, 0.7, 0x9c6b3f, -5, 0.75, 2.6);
    k.box(0.2, 0.7, 0.6, 0x5c3d24, -6, 0.35, 2.6); k.box(0.2, 0.7, 0.6, 0x5c3d24, -4, 0.35, 2.6);
    k.light(1.2, 0.3, 0.3, 0, 3.4, 2.4);
  }, [[0, -0.3, 3.4], [5, 2.6, 1.2]], HOUSE),
  ruko: make((k) => {
    k.box(9.4, 3, 7.4, 0x8d8377, 0, -1.4, 0);
    k.box(9, 7.2, 6.4, 0xf0e6d0, 0, 3.7, -0.4);
    for (const [x, c] of [[-2.25, 0x2563c9], [2.25, 0xc8322b]]) {
      k.box(3.9, 2.6, 0.2, 0x5b626b, x, 1.45, 2.85);
      for (let i = 0; i < 5; i++) k.box(3.9, 0.06, 0.24, 0x747c86, x, 0.55 + i * 0.5, 2.86);
      k.box(4.2, 0.75, 0.3, c, x, 3.35, 2.95);
      k.light(1.5, 1.7, 0.16, x - 0.9, 5.3, 2.85);
      k.light(1.5, 1.7, 0.16, x + 0.9, 5.3, 2.85);
    }
    k.box(9.4, 0.4, 6.8, 0x9c3a2c, 0, 7.45, -0.4);
    // Mahkota siger di atap, ciri bangunan di Lampung.
    k.box(6.4, 0.5, 0.4, 0xf2b928, 0, 7.9, 2.7);
    for (let i = -4; i <= 4; i++) k.cone(0.34, 1.7 - Math.abs(i) * 0.14, i % 2 ? 0xf2a91a : 0xffd445, i * 0.76, 8.75 + Math.abs(i) * 0.07, 2.7, 4);
  }, WIDE, [0.9, 0.84, 0.9]),
  masjid: make((k) => {
    k.box(13, 3, 12, 0x8d8377, 0, -1.2, 0);
    k.box(11, 5, 10, 0xf4f1e6, 0, 2.8, 0);
    k.box(11.6, 0.5, 10.6, 0x2f8a5b, 0, 5.5, 0);
    k.box(6, 1.6, 6, 0xf4f1e6, 0, 6.5, 0);
    k.blob(3.3, 0x2f9a66, 0, 8.6, 0, 1, 0.95, 1);
    k.cone(0.5, 1.8, 0xf2b928, 0, 12.2, 0);
    for (const x of [-3.4, 0, 3.4]) { k.box(2, 3.2, 0.16, 0x2f6b4a, x, 1.9, 5.05); k.light(1.4, 0.8, 0.18, x, 4.2, 5.05); }
    k.cyl(0.8, 1, 12, 0xf4f1e6, 7.4, 5.8, 3, 8);
    k.cyl(1.2, 1.2, 0.4, 0x2f8a5b, 7.4, 10.4, 3, 8);
    k.cone(1.1, 2.4, 0x2f9a66, 7.4, 13, 3, 8);
    k.light(0.8, 0.8, 0.8, 7.4, 11.2, 3);
  }, [[-3, 0, 5], [3, 0, 5], [7.4, 3, 1.2]]),
  bali: make((k) => {
    k.box(11, 3, 10, 0x8d8377, 0, -1.3, 0);
    k.box(7.4, 3.2, 4.8, 0xc98d5c, 0, 1.9, -2);
    k.gable(9.4, 6.4, 2.6, 0x4a3326, 0, 3.4, -2, Math.PI / 2);
    for (const x of [-3, 3]) k.light(1.3, 1.2, 0.14, x, 2.3, 0.45);
    k.box(1.3, 2.4, 0.12, 0xd9a520, 0, 1.5, 0.45);
    // Candi bentar.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const w = 1.9 - i * 0.34;
        k.box(w, 0.95, 1.3 - i * 0.14, i % 2 ? 0x8f4630 : 0xa8563a, side * (1.5 + w / 2), 0.5 + i * 0.95, 5.2);
        k.box(w + 0.18, 0.16, 1.4 - i * 0.14, 0x6f6a64, side * (1.5 + w / 2), 1.02 + i * 0.95, 5.2);
      }
      k.box(2.6, 1.5, 0.5, 0x9a5238, side * 4.6, 0.7, 5.2);
    }
    // Penjor melengkung.
    for (let i = 0; i < 9; i++) k.cyl(0.07, 0.09, 1.25, 0xc9b35a, -4.9 + (i > 5 ? (i - 5) ** 2 * 0.17 : 0), 0.6 + i * 1.12 - (i > 6 ? (i - 6) ** 2 * 0.28 : 0), 6.3, 5, 0, 0, i > 5 ? -(i - 5) * 0.34 : 0);
    k.blob(0.45, 0xf4d35e, -3.1, 7.6, 6.3);
    // Pelinggih kecil.
    k.box(1.2, 1.6, 1.2, 0x7d776f, 4.4, 0.8, 1.2);
    k.box(0.9, 0.9, 0.9, 0x9a5238, 4.4, 2, 1.2);
    k.cone(0.95, 0.9, 0x25201c, 4.4, 2.9, 1.2, 4, Math.PI / 4);
  }, [[-2, -2, 3], [2, -2, 3]], HOUSE),
  poskamling: make((k) => {
    for (const x of [-1.8, 1.8]) for (const z of [-1.4, 1.4]) k.box(0.2, 3.4, 0.2, 0x5c3d24, x, 1.4, z);
    k.box(4, 0.25, 3.2, 0x8a5a34, 0, 1, 0);
    k.box(4, 1.1, 0.14, 0x2f6b4a, 0, 1.6, -1.45);
    k.gable(4.8, 4, 1.3, 0x7d3a2a, 0, 3.05, 0, Math.PI / 2);
    k.cyl(0.18, 0.18, 1.3, 0x9bb54a, 1.5, 2.2, 1.5); // kentongan
    k.light(0.4, 0.35, 0.4, 0, 2.75, 0);
  }, [[0, 0, 2.2]], [0.8, 0.82, 0.8]),
  sekolah: make((k) => {
    k.box(19, 3, 8, 0x8d8377, 0, -1.3, 0);
    k.box(18, 3.8, 5.6, 0xf0ead8, 0, 2.1, -0.6);
    k.gable(7.6, 19.4, 2.4, 0xa8452c, 0, 4, -0.2, Math.PI / 2);
    for (let x = -7; x <= 7; x += 3.5) { k.light(1.9, 1.3, 0.14, x, 2.5, 2.25); k.box(0.22, 3.5, 0.22, 0x8c3d2e, x + 1.75, 2, 4); }
    k.box(18.2, 0.7, 0.2, 0x8c3d2e, 0, 0.7, 2.25);
    k.cyl(0.09, 0.11, 8, 0xd8d8d8, 0, 4, 8);
    k.box(2.2, 0.7, 0.08, 0xce1126, 1.2, 7.6, 8);
    k.box(2.2, 0.7, 0.08, 0xf8f8f8, 1.2, 6.9, 8);
  }, [[-6, -0.5, 3.6], [0, -0.5, 3.6], [6, -0.5, 3.6], [0, 8, 0.4]], [0.92, 0.84, 0.9]),
  bengkel: make((k) => {
    k.box(6, 3, 4.4, 0x6f6457, 0, 1.4, -1);
    k.box(7.4, 0.18, 6.4, 0x7d8a94, 0, 3.25, 0.4, 0.12);
    for (const x of [-3.4, 3.4]) k.cyl(0.12, 0.12, 3.1, 0x4d3422, x, 1.55, 3);
    k.box(3.2, 2.2, 0.16, 0x2b2520, 0, 1.2, 1.25);
    for (const [x, n] of [[-3.8, 5], [3.9, 3]]) for (let i = 0; i < n; i++) k.cyl(0.72, 0.72, 0.34, i % 2 ? 0x1b1b1f : 0x242429, x, 0.2 + i * 0.36, 2.9, 10);
    k.cyl(0.55, 0.55, 1.5, 0xd8342a, 2.2, 0.6, 2.2, 10); // kompresor
    k.box(3.6, 0.8, 0.16, 0xf4d35e, 0, 2.75, 1.35);
  }, [[0, -1, 3], [-3.8, 2.9, 0.9], [3.9, 2.9, 0.9]], HOUSE),
  spbu: make((k) => {
    k.box(17, 3, 12, 0x55585e, 0, -1.42, 0);
    for (const x of [-5.4, 5.4]) k.cyl(0.32, 0.32, 6, 0xdadada, x, 3, 0, 10);
    k.box(15, 0.9, 8.6, 0xf2f2f2, 0, 6.3, 0);
    k.box(15.2, 0.36, 8.8, 0xd8262c, 0, 6.05, 0);
    for (const x of [-3, 1, 5]) { k.box(0.9, 2, 0.7, 0xd8262c, x, 1.1, 0); k.box(0.7, 0.5, 0.74, 0x16202e, x, 1.7, 0); }
    for (const x of [-4, 0, 4]) k.light(2.2, 0.14, 2.2, x, 5.82, 0);
    k.box(6, 3.4, 3, 0xe9e4d4, 0, 1.7, -7);
    k.light(3.4, 1.3, 0.16, 0, 2.1, -5.45);
  }, [[-3, 0, 0.7], [1, 0, 0.7], [5, 0, 0.7], [-5.4, 0, 0.5], [5.4, 0, 0.5], [0, -7, 3]]),
  pabrik: make((k) => {
    k.box(26, 3, 16, 0x7d776f, 0, -1.3, 0);
    k.box(20, 6.4, 11, 0x9aa3a8, -2, 3.2, -1);
    k.gable(12, 20.6, 3, 0x8c5a40, -2, 6.4, -1, Math.PI / 2);
    for (let x = -10; x <= 6; x += 4) k.light(1.8, 1.1, 0.16, x, 4, 4.55);
    k.cyl(0.8, 1.15, 17, 0xb5543a, 10.4, 8.5, -3, 10);
    k.cyl(0.95, 0.95, 0.8, 0x3a2f2a, 10.4, 17.2, -3, 10);
    for (let i = 0; i < 14; i++) k.blob(1.1, i % 3 ? 0xc9a878 : 0xb59464, 8 + (i % 5) * 1.1 - 1, 0.6 + Math.floor(i / 5) * 0.9, 5 - (i % 3) * 0.9, 1.3, 0.7, 0.9); // tumpukan singkong
  }, [[-8, -1, 6.4], [0, -1, 6.4], [10.4, -3, 1.4]]),
  saung: make((k) => {
    for (const x of [-1.5, 1.5]) for (const z of [-1.1, 1.1]) k.cyl(0.1, 0.12, 2.8, 0x6b5a30, x, 1.2, z);
    k.box(3.4, 0.2, 2.6, 0x9c7a44, 0, 0.9, 0);
    k.gable(4.4, 3.4, 1.4, 0xb59a52, 0, 2.5, 0, Math.PI / 2);
  }, [[0, 0, 1.8]], [0.8, 0.82, 0.8]),
  tiang: make((k) => {
    k.cyl(0.17, 0.24, 10.5, 0x8d8a84, 0, 4.9, 0, 7);
    k.box(2.2, 0.14, 0.14, 0x3a3f47, 0, 9.9, 0);
    k.box(1.6, 0.12, 0.12, 0x3a3f47, 0, 9.2, 0);
  }, [[0, 0, 0.35]]),
  lampu: make((k) => {
    k.cyl(0.17, 0.24, 10.5, 0x8d8a84, 0, 4.9, 0, 7);
    k.box(2.2, 0.14, 0.14, 0x3a3f47, 0, 9.9, 0);
    k.box(0.12, 0.12, 2.2, 0x3a3f47, 0, 7.4, 1.1);
    k.light(0.75, 0.26, 0.85, 0, 7.25, 2.3);
  }, [[0, 0, 0.35]]),
};

// ---------- Tanaman ----------
const plant = (fn, size) => make(fn, [], size);
const resized = (list, entry) => { for (const [name, s] of Object.entries(entry)) { const base = list[name]; list[name] = () => { const out = base(); out.body.scale(...s); return out; }; } };
export const PLANTS = {
  kelapa: plant((k) => {
    for (let i = 0; i < 5; i++) k.cyl(0.25 - i * 0.02, 0.3 - i * 0.02, 2.6, i % 2 ? 0x8a6a48 : 0x7d5f40, i * i * 0.06, 1.2 + i * 2.5, 0, 6, 0, 0, -i * 0.05);
    k.fronds(13.2, 0x3f9142, 9, 5.4, 0.4, 1.2);
    k.fronds(13.5, 0x5aa84a, 5, 3.6, -0.25, 0.9);
    for (const [x, z] of [[1.4, 0.3], [0.7, -0.4], [1, 0.5]]) k.blob(0.42, 0x8a5a20, x, 12.6, z);
  }),
  sawit: plant((k) => {
    k.cyl(0.75, 0.95, 5, 0x5e4630, 0, 2.4, 0, 7);
    for (let i = 0; i < 4; i++) k.cyl(0.95 - i * 0.04, 0.86, 0.3, 0x7a5c3c, 0, 1 + i * 1.15, 0, 7);
    k.fronds(5.3, 0x24662c, 11, 5, 0.38, 1.35);
    k.fronds(5.9, 0x3d8a34, 7, 4, -0.3, 1.1);
    k.blob(0.55, 0xb5441f, 0.8, 4.7, 0.4);
  }),
  karet: plant((k) => {
    k.cyl(0.24, 0.36, 9, 0xb9b3a4, 0, 4.4, 0, 6);
    k.box(0.5, 0.3, 0.5, 0x2c241c, 0, 2.1, 0.22); // mangkuk sadap
    k.box(0.52, 1.1, 0.08, 0xf2efe4, 0, 2.9, 0.3, 0, 0, 0.5);
    k.blob(2.3, 0x4a7d34, 0, 10, 0, 1.15, 0.75, 1.15);
    k.blob(1.7, 0x5b8c3a, 1, 11.2, 0.5);
  }),
  rimba: plant((k) => {
    k.cyl(0.5, 0.85, 7, 0x66492f, 0, 3.4, 0, 7);
    k.cyl(0.18, 0.28, 3.4, 0x66492f, 1.2, 6.6, 0, 5, 0, 0, -0.7);
    k.blob(4.1, 0x2e7038, 0, 9.4, 0, 1.15, 0.85, 1.15);
    k.blob(2.9, 0x3b8440, 2.8, 8.2, 0.9);
    k.blob(2.7, 0x25602f, -2.4, 8.8, -0.9);
    k.blob(2.5, 0x46903e, 0.4, 12, 0.6);
  }),
  raksasa: plant((k) => {
    for (let i = 0; i < 6; i++) k.box(0.5, 4.5, 2.8, 0x6d5842, Math.cos(i * 1.05) * 1.1, 1.6, Math.sin(i * 1.05) * 1.1, 0, -i * 1.05 + 1.57, 0);
    k.cyl(1.1, 1.8, 16, 0x7a634a, 0, 8, 0, 8);
    k.blob(7.2, 0x245c30, 0, 19.5, 0, 1.2, 0.7, 1.2);
    k.blob(4.8, 0x2f7038, 5.4, 17.4, 1.6, 1, 0.75, 1);
    k.blob(4.6, 0x1f5229, -5, 17.8, -2, 1, 0.75, 1);
    k.blob(4.2, 0x3a7c3c, 0.8, 22.8, 1);
  }),
  damar: plant((k) => {
    k.cyl(0.34, 0.62, 12, 0x7d6650, 0, 5.8, 0, 7);
    k.cone(3.4, 6, 0x24593a, 0, 12.4, 0, 7);
    k.cone(2.5, 5, 0x2e6b44, 0, 15.4, 0, 7);
  }),
  pisang: plant((k) => {
    k.cyl(0.26, 0.38, 3.6, 0x86a64a, 0, 1.7, 0);
    k.fronds(3.6, 0x6cb33f, 7, 3.2, 0.12, 1.25);
    k.fronds(4.1, 0x82c44a, 3, 2.4, -0.65, 1);
    k.blob(0.5, 0xd9c22a, 0.35, 3, 0.3, 1, 1.5, 1);
  }),
  mangga: plant((k) => {
    k.cyl(0.32, 0.48, 3.6, 0x604530, 0, 1.7, 0);
    k.blob(2.9, 0x2f6b2c, 0, 5.2, 0, 1.1, 0.85, 1.1);
    k.blob(1.9, 0x3f8036, 1.6, 4.6, 0.8);
    for (const [x, y, z] of [[2.4, 4, 1.6], [-1.8, 3.8, 1.8], [0.4, 3.4, 2.6]]) k.blob(0.28, 0xe8a42a, x, y, z);
  }),
  bambu: plant((k) => {
    for (let i = 0; i < 7; i++) {
      const x = Math.cos(i * 2.2) * 0.9, z = Math.sin(i * 2.2) * 0.9, h = 8 + (i % 4);
      k.cyl(0.13, 0.17, h, 0x9bb54a, x * 1.15, h / 2, z * 1.15, 5, z * 0.07, 0, -x * 0.07);
      k.blob(1.05, 0x7fae3c, x * 1.9, h + 0.2, z * 1.9, 1, 0.6, 1);
    }
  }),
  kopi: plant((k) => {
    // Perdu bercabang: beberapa gerumbul daun gepeng, buah merah menempel di tepinya.
    k.cyl(0.07, 0.11, 1.6, 0x6e5138, 0, 0.8, 0, 5);
    for (const [x, y, z, r] of [[0, 2.05, 0, 0.62], [0.68, 1.45, 0.25, 0.58], [-0.62, 1.6, 0.4, 0.54], [-0.3, 1.25, -0.7, 0.6], [0.45, 0.85, -0.42, 0.52], [-0.55, 0.8, 0.35, 0.5], [0.2, 1.05, 0.72, 0.5]])
      k.blob(r, y > 1.3 ? 0x2c7a3c : 0x1f5e33, x, y, z, 1.15, 0.62, 1.15);
    for (const [x, y, z] of [[1.15, 1.4, 0.45], [-0.95, 1.55, 0.7], [0.2, 2.38, -0.35], [-0.45, 1.2, -1.28], [0.35, 1.05, 1.28], [0.9, 0.85, -0.75]]) k.blob(0.1, 0xc22f24, x, y, z);
  }),
  // Rumpun murah untuk ladang luas.
  singkong: plant((k) => {
    for (const [x, z, h] of [[0, 0, 2.8], [1.5, 1.2, 2.3], [-1.3, 1.4, 2.5]]) {
      k.cyl(0.06, 0.1, h, 0x93603c, x, h / 2, z, 4);
      k.blob(0.8, 0x4f9c34, x, h + 0.15, z, 1.2, 0.42, 1.2);
      k.blob(0.55, 0x63ac3c, x + 0.3, h - 0.75, z - 0.2, 1.3, 0.35, 1.3);
    }
  }),
  tebu: plant((k) => {
    for (let i = 0; i < 6; i++) {
      const x = Math.cos(i * 1.9) * (0.5 + (i % 3) * 0.55), z = Math.sin(i * 1.9) * (0.5 + (i % 3) * 0.55), h = 3.8 + (i % 3) * 0.5;
      k.cyl(0.09, 0.12, h, 0x9a8f3c, x, h / 2, z, 4);
      k.cone(0.62, 2.1, i % 2 ? 0x8fb53a : 0x7aa530, x, h + 0.5, z, 4, i);
    }
  }),
  jagung: plant((k) => {
    for (const [x, z] of [[0, 0], [1.5, 0.3], [-1.2, 1.1], [0.4, -1.4]]) {
      k.cyl(0.06, 0.09, 2.6, 0x7aa83a, x, 1.3, z, 4);
      k.box(1.5, 0.05, 0.28, 0x5f9c30, x, 1.5, z, 0, x * 2, 0.35);
      k.box(1.3, 0.05, 0.26, 0x6fac38, x, 2.1, z, 0, x * 2 + 1.6, -0.35);
      k.cone(0.16, 0.8, 0xd9b84a, x, 2.95, z, 4);
    }
  }),
  nanas: plant((k) => {
    for (const [x, z] of [[0, 0], [1.6, 0.4], [0.3, 1.6]]) {
      for (let i = 0; i < 5; i++) k.box(0.28, 0.06, 1.2, 0x5a8f5a, x + Math.sin(i * 1.26) * 0.5, 0.5, z + Math.cos(i * 1.26) * 0.5, -0.45, i * 1.26, 0);
      k.cyl(0.36, 0.4, 0.85, 0xe3a21c, x, 1.05, z, 6);
      k.cone(0.3, 0.7, 0x4f8a3c, x, 1.8, z, 5);
    }
  }),
  padi: plant((k) => {
    k.box(11.4, 0.1, 11.4, 0x6f9a8a, 0, 0.12, 0); // air sawah
    k.box(12.4, 0.34, 0.8, 0x8a6a40, 0, 0.18, 6);
    k.box(0.8, 0.34, 12.4, 0x8a6a40, 6, 0.18, 0);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) k.cone(0.42, 0.85, (i + j) % 2 ? 0x8cbf3c : 0xa4c944, i * 2.2 + (j % 2) * 0.4, 0.55, j * 2.2, 4, i);
  }),
  semak: plant((k) => {
    k.blob(1.1, 0x4c8434, 0, 0.5, 0, 1.2, 0.7, 1.2);
    k.blob(0.7, 0x6a9c3c, 1, 0.35, 0.5);
  }),
  rumput: plant((k) => {
    for (let i = 0; i < 7; i++) k.cone(0.12, 0.9 + (i % 3) * 0.25, i % 2 ? 0x7fb03c : 0x9cba48, Math.cos(i * 2.4) * (0.2 + (i % 3) * 0.3), 0.45, Math.sin(i * 2.4) * (0.2 + (i % 3) * 0.3), 3, i);
  }),
  batu: plant((k) => {
    k.blob(1.3, 0x77736c, 0, 0.4, 0, 1, 0.75, 1);
    k.blob(0.7, 0x8a857c, 1.1, 0.25, 0.4);
  }),
};

// Tinggi tanaman mengikuti aslinya: tebu 3,5 m, jagung 2,3 m, nanas 1,1 m, rumput setengah meter.
resized(PLANTS, {
  tebu: [0.8, 0.72, 0.8], jagung: [0.8, 0.78, 0.8], nanas: [0.62, 0.62, 0.62], kopi: [0.85, 0.85, 0.85],
  singkong: [0.85, 0.9, 0.85], semak: [0.75, 0.75, 0.75], rumput: [0.8, 0.55, 0.8], batu: [0.75, 0.75, 0.75],
});

// ---------- Perabot halaman dan isi pinggir jalan (ukuran dalam meter) ----------
// Alas jemuran: terpal dengan hamparan hasil kebun.
const drying = (tarp, a, b) => make((k) => {
  k.box(2, 0.03, 3.4, tarp, 0, 0.17, 0);
  for (let i = 0; i < 60; i++) k.box(0.14, 0.05, 0.14, i % 3 ? a : b, ((i * 37) % 17) / 10 - 0.8, 0.2, ((i * 53) % 31) / 10 - 1.5, 0, i);
});

// Meja lapak beratap yang dipakai bersama. Depan menghadap +Z (ke jalan).
function stand(k, roof) {
  for (const x of [-1.1, 1.1]) {
    k.box(0.09, 2.15, 0.09, 0x6e4a2c, x, 1.07, -0.55);
    k.box(0.09, 1.85, 0.09, 0x6e4a2c, x, 0.92, 0.55);
  }
  k.box(2.65, 0.07, 1.6, roof, 0, 2.08, 0, 0.17);
  k.box(2.2, 0.09, 0.85, 0x9c7445, 0, 0.82, 0.12);
  for (const x of [-0.95, 0.95]) k.box(0.1, 0.8, 0.7, 0x7a5532, x, 0.4, 0.12);
}

export const DETAILS = {
  lapakNanas: make((k) => {
    stand(k, 0xc9a45c);
    for (let i = 0; i < 8; i++) {
      const x = -0.84 + (i % 4) * 0.56, z = i > 3 ? -0.08 : 0.32, y = 1.03;
      k.cyl(0.13, 0.15, 0.34, 0xe0a020, x, y, z, 7);
      k.cone(0.11, 0.24, 0x3f7a2c, x, y + 0.28, z, 5);
    }
    for (let i = 0; i < 5; i++) k.cyl(0.14, 0.16, 0.34, 0xc98a18, -1 + i * 0.5, 0.17, 0.92, 7);
  }),
  lapakKeripik: make((k) => {
    stand(k, 0xc8322b);
    for (let i = 0; i < 12; i++) k.box(0.26, 0.34, 0.14, i % 3 ? 0xf0c43a : 0xe8862a, -0.9 + (i % 6) * 0.36, 1.05, i > 5 ? -0.05 : 0.34, -0.12);
    for (let i = 0; i < 7; i++) k.box(0.22, 0.3, 0.1, 0xf4d35e, -0.9 + i * 0.3, 1.72, 0.55);
    k.box(2.2, 0.03, 0.03, 0x3a3f47, 0, 1.9, 0.55);
  }),
  lapakKopi: make((k) => {
    stand(k, 0x4f6b3a);
    for (const x of [-0.72, 0, 0.72]) {
      k.cyl(0.27, 0.23, 0.36, 0xc7b183, x, 1.05, 0.12, 8);
      k.cyl(0.24, 0.24, 0.05, x ? 0x3a2012 : 0x8c2f22, x, 1.25, 0.12, 8);
    }
    k.cyl(0.3, 0.26, 0.55, 0xb59c6c, -0.75, 0.28, 0.9, 8);
    k.box(0.28, 0.3, 0.28, 0x8b8f94, 0.85, 1.02, -0.2);
  }),
  lapakPisang: make((k) => {
    stand(k, 0x2f6b8f);
    for (const x of [-0.75, 0, 0.75]) {
      k.cyl(0.03, 0.03, 0.8, 0x5a6b2a, x, 1.55, 0.5);
      for (let i = 0; i < 12; i++) k.box(0.07, 0.24, 0.07, x ? 0xe8c832 : 0x8fae34, x + Math.cos(i * 1.57) * 0.13, 1.72 - Math.floor(i / 4) * 0.21, 0.5 + Math.sin(i * 1.57) * 0.13, 0.3);
    }
    for (let i = 0; i < 10; i++) k.box(0.1, 0.09, 0.34, 0xe8c832, -0.9 + i * 0.2, 0.92, 0.12, 0, 0.3);
  }),
  lapakLada: make((k) => {
    stand(k, 0x7a5532);
    for (let i = 0; i < 4; i++) {
      k.cyl(0.22, 0.2, 0.3, 0xc7b183, -0.82 + i * 0.55, 1.02, 0.12, 8);
      k.cyl(0.2, 0.2, 0.05, i % 2 ? 0x22180f : 0x4a3a24, -0.82 + i * 0.55, 1.19, 0.12, 8);
    }
  }),
  rakIkan: make((k) => {
    for (const x of [-1.25, 1.25]) for (const z of [-0.5, 0.5]) k.box(0.08, 0.95, 0.08, 0xb08c48, x, 0.47, z);
    for (const z of [-0.5, -0.17, 0.17, 0.5]) k.box(2.6, 0.04, 0.07, 0xc9a45c, 0, 0.93, z);
    for (let i = 0; i < 24; i++) {
      const x = -1.05 + (i % 8) * 0.3, z = -0.33 + Math.floor(i / 8) * 0.33;
      k.box(0.09, 0.035, 0.24, i % 3 ? 0xb9bcc0 : 0xa68a62, x, 0.98, z, 0, (i % 5) * 0.12);
      k.box(0.13, 0.025, 0.07, 0x9aa0a6, x, 0.98, z - 0.14);
    }
  }),
  lapakSingkong: make((k) => {
    stand(k, 0x6b7078);
    k.cyl(0.32, 0.28, 0.34, 0x8b8f94, -0.6, 1.03, 0.1, 10);
    k.cyl(0.34, 0.34, 0.05, 0xb9bcc0, -0.6, 1.23, 0.1, 10);
    for (let i = 0; i < 6; i++) k.cyl(0.07, 0.09, 0.42, 0xe9dcb8, 0.2 + (i % 3) * 0.28, 0.93 + (i > 2 ? 0.14 : 0), 0.14, 6, 0, 0, Math.PI / 2);
    for (let i = 0; i < 14; i++) k.cyl(0.07, 0.11, 0.55, i % 2 ? 0x8a5a34 : 0x734828, -0.8 + (i % 7) * 0.27, 0.1 + Math.floor(i / 7) * 0.16, 0.95, 6, Math.PI / 2, (i % 3) * 0.25);
  }),
  jemurGabah: make((k) => {
    k.box(3.1, 0.04, 2.1, 0x2a5d8c, 0, 0.03, 0);
    k.box(2.75, 0.07, 1.75, 0xd9b45a, 0, 0.07, 0);
    for (let i = 0; i < 6; i++) k.box(2.7, 0.045, 0.1, 0xc49c42, 0, 0.125, -0.7 + i * 0.28);
    k.cyl(0.025, 0.025, 1.7, 0x7a5532, 1.15, 0.17, 0.1, 6, Math.PI / 2, 0.4);
    k.box(0.55, 0.05, 0.12, 0x5c3d24, 0.82, 0.17, -0.65, 0, 0.4);
  }),
  getahDamar: make((k) => {
    for (const [x, z, s] of [[-0.75, 0, 1], [0.05, -0.25, 1.15], [0.75, 0.1, 0.95]]) {
      k.cyl(0.3 * s, 0.34 * s, 0.62 * s, 0xc7b183, x, 0.31 * s, z, 8);
      for (let i = 0; i < 7; i++) k.blob(0.1, i % 2 ? 0xe9d9a0 : 0xd7bd72, x + Math.cos(i * 0.9) * 0.15 * s, 0.66 * s, z + Math.sin(i * 0.9) * 0.15 * s, 1, 0.8, 1);
    }
  }),
  pagarBambu: make((k) => {
    for (let i = 0; i < 8; i++) k.box(0.07, 0.9, 0.04, i % 2 ? 0xc9a45c : 0xb08c48, -0.78 + i * 0.22, 0.45, 0);
    for (const y of [0.3, 0.68]) k.box(1.75, 0.06, 0.05, 0x8a6a38, 0, y, 0.04);
  }),
  pagarTembok: make((k) => {
    k.box(1.8, 0.55, 0.14, 0xe4ded0, 0, 0.27, 0);
    k.box(1.8, 0.06, 0.18, 0x9c3a2c, 0, 0.57, 0);
    for (let i = 0; i < 7; i++) k.box(0.05, 0.45, 0.05, 0x2f3339, -0.75 + i * 0.25, 0.82, 0);
    k.box(0.22, 1.15, 0.22, 0xd8d0be, -0.9, 0.57, 0);
  }),
  motorParkir: make((k) => {
    for (const z of [-0.62, 0.62]) k.cyl(0.29, 0.29, 0.1, 0x18191d, 0, 0.29, z, 10, 0, 0, Math.PI / 2);
    k.box(0.24, 0.3, 0.9, 0x2563c9, 0, 0.55, -0.05);
    k.box(0.2, 0.1, 0.62, 0x15161a, 0, 0.76, -0.24);
    k.box(0.3, 0.5, 0.2, 0x2563c9, 0, 0.72, 0.46, -0.25);
    k.box(0.62, 0.06, 0.06, 0x3a3f47, 0, 1.02, 0.5);
    k.box(0.14, 0.16, 0.1, 0xf5efc8, 0, 0.88, 0.62);
    k.box(0.12, 0.18, 0.5, 0x4a4f57, 0, 0.34, 0.02);
  }),
  jemuran: make((k) => {
    for (const x of [-1.4, 1.4]) k.cyl(0.04, 0.05, 1.75, 0x8a6a48, x, 0.87, 0);
    k.box(2.8, 0.02, 0.02, 0x3a3f47, 0, 1.68, 0);
    [0xd9412f, 0xf4f1e6, 0x2a7ab0, 0xf4c430, 0x4f8a3f].forEach((c, i) => k.box(0.42, i % 2 ? 0.75 : 0.55, 0.03, c, -1 + i * 0.5, i % 2 ? 1.29 : 1.39, 0));
  }),
  toren: make((k) => {
    for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) k.box(0.1, 2.6, 0.1, 0x6b7078, x, 1.3, z);
    k.box(1.25, 0.08, 1.25, 0x4a4f57, 0, 2.62, 0);
    k.cyl(0.58, 0.58, 1.15, 0xe8761f, 0, 3.25, 0, 10);
    k.cyl(0.22, 0.5, 0.22, 0xc9641a, 0, 3.92, 0, 10);
    k.box(0.06, 2.6, 0.06, 0xdde2e6, 0.56, 1.3, 0.56);
  }),
  bendera: make((k) => {
    k.cyl(0.035, 0.045, 4.4, 0xd8dde2, 0, 2.2, 0);
    k.box(1.05, 0.34, 0.02, 0xd1201f, 0.55, 4.18, 0);
    k.box(1.05, 0.34, 0.02, 0xf6f4ee, 0.55, 3.84, 0);
  }),
  umbul: make((k) => {
    for (const [i, c] of [0xd9412f, 0xf4c430, 0x2a9d8f].entries()) {
      k.cyl(0.025, 0.03, 3.4, 0xc9a45c, 0, 1.7, (i - 1) * 1.1);
      k.box(0.42, 1.9, 0.02, c, 0.22, 2.35, (i - 1) * 1.1, 0, 0, -0.05);
    }
  }),
  kayuBakar: make((k) => {
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 6 - row; i++) k.cyl(0.11, 0.11, 0.8, i % 2 ? 0x7a5230 : 0x946a40, -0.6 + i * 0.23 + row * 0.115, 0.11 + row * 0.2, 0, 6, Math.PI / 2);
    k.box(1.6, 0.05, 1, 0x8b8f94, 0, 0.72, 0, 0.12);
  }),
  parabola: make((k) => {
    k.cyl(0.05, 0.06, 1.1, 0x6b7078, 0, 0.55, 0);
    k.cyl(0.85, 0.28, 0.2, 0xbfc5cb, 0, 1.3, 0.1, 12, 0.85);
    k.box(0.03, 0.03, 0.75, 0x3a3f47, 0, 1.62, 0.4, -0.65);
  }),
  potBunga: make((k) => {
    for (let i = 0; i < 4; i++) {
      k.cyl(0.14, 0.1, 0.24, i % 2 ? 0xb5553a : 0x3a3f47, i * 0.42 - 0.63, 0.12, 0, 8);
      k.blob(0.17, i % 3 ? 0x3d8a34 : 0xc2487a, i * 0.42 - 0.63, 0.36, 0);
    }
  }),
  sumur: make((k) => {
    k.cyl(0.65, 0.68, 0.75, 0x9a948a, 0, 0.37, 0, 12);
    k.cyl(0.48, 0.48, 0.05, 0x1f3238, 0, 0.76, 0, 12);
    for (const x of [-0.65, 0.65]) k.box(0.08, 1.5, 0.08, 0x6e4a2c, x, 1.2, 0);
    k.box(1.4, 0.08, 0.08, 0x6e4a2c, 0, 1.92, 0);
    k.cyl(0.14, 0.11, 0.24, 0x2563a8, 0.25, 0.9, 0.5, 8);
  }),
  kandangAyam: make((k) => {
    k.box(1.2, 0.55, 0.75, 0xa8854e, 0, 0.55, 0);
    for (let i = 0; i < 8; i++) k.box(0.04, 0.55, 0.78, 0x6e4a2c, -0.55 + i * 0.157, 0.55, 0);
    k.box(1.4, 0.06, 0.95, 0x7a4a32, 0, 0.9, 0, 0.1);
    for (const x of [-0.55, 0.55]) k.box(0.07, 0.3, 0.07, 0x5c3d24, x, 0.15, 0);
  }),
  jemurKopi: drying(0x2b62a8, 0x7a2f1c, 0x4a2a14),
  jemurGaplek: drying(0x2f3a42, 0xf0e8d0, 0xd9cda8),
  jemurJagung: drying(0xc9641a, 0xf4c430, 0xe0a81c),
  tbs: make((k) => {
    for (let i = 0; i < 9; i++) {
      const top = i > 5;
      const x = top ? (i - 7) * 0.36 : ((i % 3) - 1) * 0.46, z = top ? 0 : i < 3 ? -0.24 : 0.24;
      k.blob(0.28, i % 3 ? 0x5a1f14 : 0x8a3018, x, top ? 0.56 : 0.24, z, 1, 0.85, 1);
      k.blob(0.12, 0xc9641a, x + 0.1, (top ? 0.56 : 0.24) + 0.16, z);
    }
  }),
  karungTumpuk: make((k) => {
    for (const [x, y, z] of [[-0.35, 0.2, 0], [0.38, 0.2, 0.05], [0, 0.55, 0]]) k.blob(0.42, y > 0.4 ? 0xd8cba0 : 0xc4b282, x, y, z, 1, 0.55, 0.75);
  }),
  patok: make((k) => {
    k.box(0.3, 0.55, 0.18, 0xf2f0e8, 0, 0.27, 0);
    k.box(0.3, 0.18, 0.18, 0xf2b928, 0, 0.62, 0);
    k.box(0.18, 0.1, 0.19, 0x22252b, 0, 0.34, 0);
  }),
  rambu: make((k) => {
    k.cyl(0.045, 0.055, 2.3, 0x9aa0a6, 0, 1.15, 0);
    k.box(0.62, 0.62, 0.04, 0xf2c21b, 0, 2.45, 0, 0, 0, Math.PI / 4);
    k.box(0.09, 0.3, 0.05, 0x17181c, -0.06, 2.4, 0.01);
    k.box(0.26, 0.09, 0.05, 0x17181c, 0.05, 2.56, 0.01, 0, 0, 0.5);
  }),
  pengaman: make((k) => {
    k.box(0.08, 0.28, 4.2, 0xc3c9cf, 0, 0.68, 0);
    for (const z of [-1.6, 0, 1.6]) {
      k.box(0.12, 0.8, 0.12, 0x6b7078, 0.08, 0.38, z);
      k.box(0.1, 0.1, 0.14, 0xd1201f, 0, 0.68, z);
    }
  }),
  selokan: make((k) => {
    k.box(0.36, 0.03, 4, 0x33312a, 0, 0.045, 0);
    for (const x of [-0.23, 0.23]) k.box(0.1, 0.09, 4, 0x8f8a80, x, 0.045, 0);
  }),
};
