// Model semua kendaraan yang bisa dinaiki. Satuan meter, moncong menghadap +Z.
// Setiap model punya userData: { kind, wheels, wheelR }.
import * as THREE from 'three';
import { box, cyl, group, flatten, mat, motorbike, angkot, bus, truck } from './models.js';
import { VEHICLES } from '../core/vehicles.js';

const GLASS = 0x1f3344;
export const CAR_COLORS = [0xe3e0d8, 0x2a2d34, 0x9aa3ab, 0xb3262b, 0x2f5f9a, 0x4a6b3a];
export const BIKE_COLORS = [0x2563c9, 0xd9412f, 0x1f8a5b, 0xe9a52a, 0x7a2f6b];

function wheel(r, width, x, y, z, color = 0x18181b) {
  const w = new THREE.Group();
  const tire = cyl(r, r, width, color, 0, 0, 0, 12);
  tire.rotation.z = Math.PI / 2;
  w.add(tire, box(width * 0.9, r * 1.2, 0.05, 0xb8bcc2), box(width * 0.9, 0.05, r * 1.2, 0xb8bcc2));
  w.position.set(x, y, z);
  return w;
}

function finish(g, kind, wheels, wheelR) {
  wheels.forEach(flatten);
  flatten(g);
  g.userData = { kind, wheels, wheelR };
  return g;
}

export function bicycle(color = 0x2563c9) {
  const g = new THREE.Group();
  const ring = (z) => {
    const w = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.312, 0.028, 5, 14), mat(0x1b1b1f));
    rim.rotation.y = Math.PI / 2;
    rim.castShadow = true;
    w.add(rim, box(0.03, 0.62, 0.03, 0xb8bcc2), box(0.03, 0.03, 0.62, 0xb8bcc2));
    w.position.set(0, 0.34, z);
    return w;
  };
  const wheels = [ring(-0.55), ring(0.55)];
  g.add(...wheels);
  const tube = (len, x, y, z, rx, c = color) => {
    const t = box(0.04, 0.04, len, c, x, y, z);
    t.rotation.x = rx;
    return t;
  };
  g.add(
    tube(0.62, 0, 0.7, 0.02, 0), tube(0.78, 0, 0.5, 0.1, -0.55), tube(0.5, 0, 0.56, -0.28, 0.9),
    tube(0.55, 0, 0.38, -0.3, 0.05), tube(0.7, 0, 0.62, 0.52, 1.25, 0x2a2b30),
    box(0.58, 0.035, 0.035, 0x2a2b30, 0, 1.0, 0.52), box(0.16, 0.06, 0.3, 0x1d1d22, 0, 0.93, -0.18),
    box(0.22, 0.04, 0.4, 0x2a2b30, 0, 0.84, -0.6), box(0.1, 0.1, 0.05, 0xfff2b0, 0, 0.96, 0.7),
  );
  return finish(g, 'sepeda', wheels, 0.34);
}

export function car(color = 0xe3e0d8) {
  const g = new THREE.Group();
  g.add(
    box(1.7, 0.55, 4.2, color, 0, 0.66, 0),
    box(1.5, 0.52, 2.2, GLASS, 0, 1.2, -0.25),
    box(1.56, 0.1, 2.0, color, 0, 1.51, -0.25),
    box(1.6, 0.2, 0.9, color, 0, 0.98, 1.4),
    box(1.74, 0.16, 4.24, 0x2a2b30, 0, 0.4, 0),
    box(0.4, 0.17, 0.08, 0xfff2b0, -0.6, 0.74, 2.12), box(0.4, 0.17, 0.08, 0xfff2b0, 0.6, 0.74, 2.12),
    box(0.4, 0.17, 0.08, 0xff3322, -0.6, 0.78, -2.12), box(0.4, 0.17, 0.08, 0xff3322, 0.6, 0.78, -2.12),
    box(1.2, 0.05, 0.06, 0xd8d8d8, 0, 0.55, 2.14),
  );
  const wheels = [[-0.83, 1.35], [0.83, 1.35], [-0.83, -1.3], [0.83, -1.3]].map(([x, z]) => wheel(0.31, 0.22, x, 0.31, z));
  g.add(...wheels);
  return finish(g, 'mobil', wheels, 0.31);
}

export function pickup(color = 0x2f6b4a) {
  const g = new THREE.Group();
  g.add(
    box(1.76, 0.3, 4.8, 0x2a2b30, 0, 0.6, 0),
    box(1.74, 1.0, 1.7, color, 0, 1.25, 1.2),
    box(1.54, 0.45, 1.74, GLASS, 0, 1.55, 1.2),
    box(1.76, 0.1, 1.76, color, 0, 1.78, 1.2),
    box(1.74, 0.45, 0.8, color, 0, 0.98, 2.1),
    box(1.74, 0.1, 2.5, 0x6b5a45, 0, 0.8, -1.3),
    box(0.08, 0.45, 2.5, color, -0.84, 1.03, -1.3), box(0.08, 0.45, 2.5, color, 0.84, 1.03, -1.3),
    box(1.74, 0.45, 0.08, color, 0, 1.03, -2.5),
    box(0.4, 0.2, 0.08, 0xfff2b0, -0.6, 0.98, 2.5), box(0.4, 0.2, 0.08, 0xfff2b0, 0.6, 0.98, 2.5),
    box(0.35, 0.2, 0.08, 0xff3322, -0.7, 0.95, -2.54), box(0.35, 0.2, 0.08, 0xff3322, 0.7, 0.95, -2.54),
  );
  const wheels = [[-0.86, 1.6], [0.86, 1.6], [-0.86, -1.5], [0.86, -1.5]].map(([x, z]) => wheel(0.34, 0.24, x, 0.34, z));
  g.add(...wheels);
  return finish(g, 'pickup', wheels, 0.34);
}

// Angkot, bus, dan truk sudah digabung jadi satu bentuk, rodanya tidak berputar.
const solid = (kind, make) => (color) => {
  const g = make(color);
  g.userData = { kind, wheels: [], wheelR: VEHICLES[kind].wheelR };
  return g;
};

const MAKERS = {
  sepeda: bicycle,
  motor: (c) => {
    const m = motorbike(c);
    m.userData.kind = 'motor';
    m.userData.wheelR = VEHICLES.motor.wheelR;
    return m;
  },
  mobil: car,
  pickup,
  angkot: solid('angkot', angkot),
  bus: solid('bus', (c) => bus(c)),
  truk: solid('truk', (c) => truck('singkong', c)),
};

// Kendaraan kosong tanpa pengemudi. Kalau tanpa warna, dipilih dari palet jenisnya.
export function buildVehicle(kind, color, variant = 0) {
  const palette = kind === 'sepeda' ? BIKE_COLORS : CAR_COLORS;
  const c = color ?? (kind === 'motor' ? [0x2563c9, 0x7a2f6b, 0x1f8a5b, 0xc8322b][variant % 4] : kind === 'angkot' ? [0xf0a92a, 0x2a9d8f, 0xd9412f, 0x3b6fd4][variant % 4] : palette[variant % palette.length]);
  return MAKERS[kind](c);
}
