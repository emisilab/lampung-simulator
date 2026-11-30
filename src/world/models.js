import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const matCache = new Map();
export function mat(color, extra) {
  const key = color + JSON.stringify(extra || {});
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra }));
  return matCache.get(key);
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
export function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(BOX, mat(color));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
export function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
export const cone = (r, h, color, x, y, z, seg = 8) => cyl(0, r, h, color, x, y, z, seg);
export function ball(r, color, x = 0, y = 0, z = 0, detail = 1) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
export const group = (...children) => {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
};

// Gabungkan mesh jadi satu geometri berwarna per-vertex: satu draw call per benda.
const baked = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

function mergeColored(meshes, inverse) {
  const list = meshes.map((o) => {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(inverse ? inverse.clone().multiply(o.matrixWorld) : o.matrix);
    const c = o.material.color;
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(list), baked);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function bake(root) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((o) => o.isMesh && meshes.push(o));
  const out = new THREE.Group();
  out.add(mergeColored(meshes, root.matrixWorld.clone().invert()));
  out.position.copy(root.position);
  out.rotation.copy(root.rotation);
  out.scale.copy(root.scale);
  return out;
}

// Untuk benda beranimasi: gabungkan hanya mesh anak langsung, sendi tetap bisa bergerak.
export function flatten(node) {
  const meshes = node.children.filter((c) => c.isMesh && !c.children.length);
  if (meshes.length < 2) return node;
  meshes.forEach((m) => m.updateMatrix());
  const merged = mergeColored(meshes);
  node.remove(...meshes);
  node.add(merged);
  return node;
}

// Satuan dunia = meter. Orang dewasa sekitar 1,7 m; model dasar digambar lalu diskalakan.
export const HUMAN = 0.68;

// ---------- Karakter ----------
export function person({ shirt = 0xd9412f, pants = 0x2f3b52, skin = 0xc98e62, hat = null, hair = 0x1c1512, sarong = null, scale = 1 } = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const limb = (x, y, w, h, color, tip) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(box(w, h, w, color, 0, -h / 2, 0), box(w * 1.05, 0.16, w * 1.2, tip, 0, -h - 0.04, 0.03));
    body.add(pivot);
    return pivot;
  };
  const legs = [limb(-0.2, 0.9, 0.28, 0.78, pants, 0x33261d), limb(0.2, 0.9, 0.28, 0.78, pants, 0x33261d)];
  const arms = [limb(-0.52, 1.72, 0.2, 0.66, shirt, skin), limb(0.52, 1.72, 0.2, 0.66, shirt, skin)];
  body.add(box(0.78, 0.9, 0.44, shirt, 0, 1.34, 0));
  if (sarong) body.add(box(0.82, 0.52, 0.5, sarong, 0, 0.82, 0), box(0.84, 0.08, 0.52, 0xd9a520, 0, 0.72, 0));
  const head = new THREE.Group();
  head.position.y = 2.12;
  head.add(
    box(0.56, 0.56, 0.52, skin),
    box(0.6, 0.2, 0.56, hair, 0, 0.3, -0.01),
    box(0.6, 0.42, 0.12, hair, 0, 0.08, -0.26),
    box(0.08, 0.08, 0.03, 0x17120f, -0.13, 0.04, 0.27),
    box(0.08, 0.08, 0.03, 0x17120f, 0.13, 0.04, 0.27),
  );
  if (hat === 'peci') head.add(cyl(0.31, 0.33, 0.26, 0x15151c, 0, 0.5, 0, 10));
  if (hat === 'caping') head.add(cone(0.82, 0.42, 0xd8b56a, 0, 0.56, 0, 14));
  if (hat === 'helm') head.add(ball(0.42, 0x2563c9, 0, 0.26, -0.03), box(0.6, 0.06, 0.2, 0x16202e, 0, 0.26, 0.34));
  if (hat === 'kerudung') head.add(box(0.68, 0.66, 0.4, 0x7a2f6b, 0, 0.06, -0.14), box(0.66, 0.18, 0.62, 0x7a2f6b, 0, 0.34, 0));
  if (hat === 'siger') {
    head.add(box(0.74, 0.16, 0.4, 0xf2b928, 0, 0.38, 0));
    for (let i = -4; i <= 4; i++)
      head.add(cone(0.07, 0.3 - Math.abs(i) * 0.015, 0xffd23f, i * 0.1, 0.58 + Math.abs(i) * 0.025, 0, 4));
  }
  body.add(head);
  [...legs, ...arms, head, body].forEach(flatten);
  const mouth = box(0.2, 0.05, 0.03, 0x5a241c, 0, -0.14, 0.275);
  head.add(mouth);
  root.scale.setScalar(scale * HUMAN);
  root.userData = { legs, arms, body, head, mouth, phase: Math.random() * 6 };
  return root;
}

export function animatePerson(p, dt, speed) {
  const u = p.userData;
  u.phase += dt * (speed > 0.2 ? 4 + speed * 0.75 : 2);
  const swing = speed > 0.2 ? Math.min(1, 0.25 + speed / 12) : 0;
  const s = Math.sin(u.phase);
  u.legs[0].rotation.x = s * swing;
  u.legs[1].rotation.x = -s * swing;
  u.arms[0].rotation.x = -s * swing * 0.85;
  u.arms[1].rotation.x = s * swing * 0.85;
  u.body.position.y = swing ? Math.abs(Math.cos(u.phase)) * 0.09 : Math.sin(u.phase) * 0.015;
}

// level 0..1 dari kerasnya suara: mulut buka, kepala mengangguk, tangan ikut bicara.
export function talkPerson(p, level, time) {
  const u = p.userData;
  u.mouth.scale.y = 0.05 + level * 0.2;
  u.mouth.scale.x = 0.2 - level * 0.04;
  u.head.rotation.x = Math.sin(time * 7) * 0.05 * level;
  if (level > 0) u.arms[1].rotation.x = -0.35 - level * 0.45 + Math.sin(time * 5) * 0.15;
}

export function sit(p) {
  const u = p.userData;
  u.legs.forEach((l) => (l.rotation.x = -1.45));
  u.arms.forEach((a) => (a.rotation.x = -1.15));
  u.body.position.y = 0;
}

// ---------- Kendaraan ----------
export function motorbike(color = 0xc8322b) {
  const g = new THREE.Group();
  const wheels = [-0.95, 0.95].map((z) => {
    const w = new THREE.Group();
    const tire = cyl(0.48, 0.48, 0.22, 0x1b1b1f, 0, 0, 0, 12);
    tire.rotation.z = Math.PI / 2;
    w.add(tire, box(0.25, 0.62, 0.1, 0xb8bcc2), box(0.25, 0.1, 0.62, 0xb8bcc2));
    w.position.set(0, 0.48, z);
    g.add(w);
    return w;
  });
  g.add(
    box(0.42, 0.5, 1.3, color, 0, 0.86, -0.1),
    box(0.36, 0.16, 1.0, 0x1d1d22, 0, 1.17, -0.4),
    box(0.5, 0.9, 0.22, color, 0, 1.05, 0.68),
    box(0.3, 0.3, 0.6, 0x565a61, 0, 0.55, 0),
    box(1.05, 0.1, 0.1, 0x2a2b30, 0, 1.62, 0.72),
    box(0.26, 0.22, 0.12, 0xfff2b0, 0, 1.38, 0.84),
    box(0.5, 0.08, 0.5, 0x2a2b30, 0, 1.02, -1.15),
  );
  wheels.forEach(flatten);
  flatten(g);
  g.userData.wheels = wheels;
  g.scale.setScalar(HUMAN); // panjang motor bebek sekitar 1,95 m
  return g;
}

export function angkot(color = 0xf0a92a) {
  const g = new THREE.Group();
  g.add(
    box(2.3, 1.1, 4.4, color, 0, 1.15, 0),
    box(2.2, 0.9, 3.5, 0x1f3344, 0, 2.12, -0.2),
    box(2.34, 0.22, 3.7, color, 0, 2.66, -0.2),
    box(2.36, 0.16, 4.42, 0xffffff, 0, 1.3, 0),
    box(0.4, 0.25, 0.1, 0xfff2b0, -0.7, 1.05, 2.23),
    box(0.4, 0.25, 0.1, 0xfff2b0, 0.7, 1.05, 2.23),
  );
  for (const x of [-1.1, 1.1])
    for (const z of [-1.35, 1.35]) {
      const w = cyl(0.55, 0.55, 0.35, 0x18181b, x, 0.55, z, 10);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    }
  g.scale.set(0.76, 0.72, 0.95); // minibus 1,75 x 2 x 4,2 m
  return bake(g);
}

export function boat(color = 0x1f7a8c) {
  const hull = new THREE.Group();
  const nose = cone(1.0, 1.8, color, 0, 0.45, 3.1, 4);
  nose.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  nose.scale.set(1, 1, 0.55);
  hull.add(
    box(1.5, 0.55, 4.6, color, 0, 0.35, 0), nose,
    box(1.7, 0.16, 4.7, 0xf6f1e0, 0, 0.68, 0),
    box(1.2, 0.1, 4.1, 0x8a5a34, 0, 0.74, 0),
    box(0.16, 0.16, 4.4, 0xd9412f, -2.2, 0.2, 0), box(0.16, 0.16, 4.4, 0xd9412f, 2.2, 0.2, 0),
    box(4.4, 0.12, 0.16, 0xe9dfc4, 0, 0.55, 1.3), box(4.4, 0.12, 0.16, 0xe9dfc4, 0, 0.55, -1.3),
    box(0.5, 0.7, 0.5, 0x33363d, 0, 0.95, -2.3),
  );
  hull.scale.setScalar(0.9);
  return bake(hull);
}

// ---------- Hewan ----------
export function elephant(scale = 1) {
  const g = new THREE.Group();
  const grey = 0x7d7a78, dark = 0x65625f;
  const legs = [];
  for (const x of [-0.75, 0.75])
    for (const z of [-1.05, 1.05]) {
      const p = new THREE.Group();
      p.position.set(x, 1.7, z);
      p.add(cyl(0.36, 0.4, 1.7, dark, 0, -0.85, 0));
      g.add(p);
      legs.push(p);
    }
  const body = ball(1.65, grey, 0, 2.5, 0, 1);
  body.scale.set(1, 0.92, 1.35);
  const head = new THREE.Group();
  head.position.set(0, 3.05, 2.2);
  head.add(ball(1.0, grey));
  for (const s of [-1, 1]) {
    const ear = ball(0.72, dark, s * 1.0, 0.05, -0.2);
    ear.scale.set(0.2, 1.1, 0.95);
    const tusk = cone(0.1, 0.8, 0xf3ead2, s * 0.38, -0.7, 0.8, 6);
    tusk.rotation.x = 2.2;
    head.add(ear, tusk, box(0.14, 0.14, 0.08, 0x111111, s * 0.45, 0.2, 0.87));
  }
  const trunk = new THREE.Group();
  trunk.position.set(0, -0.2, 0.85);
  trunk.add(cyl(0.24, 0.32, 1.0, grey, 0, -0.4, 0.1), cyl(0.16, 0.24, 0.9, grey, 0, -1.2, 0.2));
  head.add(trunk);
  g.add(body, head, cyl(0.06, 0.1, 1.2, dark, 0, 2.2, -2.3));
  [...legs, trunk, head, g].forEach(flatten);
  g.scale.setScalar(scale * 0.75); // gajah sumatra dewasa sekitar 2,8 m
  g.userData = { legs, trunk, phase: Math.random() * 6 };
  return g;
}
export function animateElephant(e, dt, speed) {
  const u = e.userData;
  u.phase += dt * (speed > 0.2 ? 6 : 1.5);
  const a = speed > 0.2 ? 0.45 : 0;
  u.legs.forEach((l, i) => (l.rotation.x = Math.sin(u.phase + (i === 1 || i === 2 ? Math.PI : 0)) * a));
  u.trunk.rotation.z = Math.sin(u.phase * 0.7) * 0.16;
}

export function chicken() {
  const out = bake(group(
    box(0.42, 0.4, 0.6, 0xf4ede0, 0, 0.45, 0),
    box(0.28, 0.3, 0.26, 0xf4ede0, 0, 0.78, 0.32),
    box(0.06, 0.16, 0.2, 0xd8342a, 0, 0.99, 0.32),
    box(0.12, 0.08, 0.16, 0xf2a01f, 0, 0.76, 0.52),
    box(0.12, 0.34, 0.2, 0xb5541f, 0, 0.66, -0.34),
    box(0.06, 0.28, 0.06, 0xf2a01f, -0.12, 0.14, 0),
    box(0.06, 0.28, 0.06, 0xf2a01f, 0.12, 0.14, 0),
  ));
  out.scale.setScalar(0.52);
  return out;
}

export function dolphin() {
  const g = new THREE.Group();
  const body = ball(0.8, 0x6f93ad);
  body.scale.set(0.6, 0.65, 2.2);
  const fin = cone(0.34, 0.9, 0x577a94, 0, 0.7, -0.1, 4);
  fin.rotation.x = -0.5;
  const nose = cone(0.22, 0.8, 0x8fb0c6, 0, -0.05, 1.95, 6);
  nose.rotation.x = Math.PI / 2;
  g.add(body, fin, nose, box(1.5, 0.08, 0.4, 0x577a94, 0, -0.05, -1.8));
  return bake(g);
}

function wheelsFor(g, xs, zs, r = 0.65) {
  for (const x of xs)
    for (const z of zs) {
      const w = cyl(r, r, 0.45, 0x18181b, x, r, z, 10);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    }
}

// Truk muatan berlebih (ODOL), pemandangan akrab di lintas Lampung.
export function truck(cargo = 'singkong', color = 0xe0a81c) {
  const g = new THREE.Group();
  g.add(
    box(2.7, 1.9, 1.9, color, 0, 2.0, 3.0),
    box(2.5, 0.8, 0.1, 0x1f3344, 0, 2.4, 3.97),
    box(2.7, 0.4, 7.8, 0x2a2b30, 0, 1.0, 0),
    box(2.9, 1.5, 5.6, 0x2f6b4a, 0, 1.95, -1.1),
    box(2.94, 0.2, 5.64, 0xd9412f, 0, 2.5, -1.1),
    box(0.4, 0.28, 0.1, 0xfff2b0, -0.85, 1.35, 3.97),
    box(0.4, 0.28, 0.1, 0xfff2b0, 0.85, 1.35, 3.97),
    box(0.35, 0.25, 0.1, 0xff3322, -1.1, 1.2, -3.93),
    box(0.35, 0.25, 0.1, 0xff3322, 1.1, 1.2, -3.93),
    box(2.4, 0.55, 0.1, 0xf4f1e6, 0, 1.55, -3.94),
  );
  if (cargo === 'tebu') {
    for (let i = 0; i < 26; i++) {
      const stalk = box(0.2, 0.2, 6.2 + (i % 3) * 0.5, i % 3 ? 0x9a8f3c : 0x7a8a34, -1.4 + (i % 7) * 0.47, 2.9 + Math.floor(i / 7) * 0.4, -1.2 - (i % 4) * 0.15);
      stalk.rotation.y = ((i % 5) - 2) * 0.03;
      g.add(stalk);
    }
  } else {
    // Karung singkong menjulang jauh di atas bak.
    for (let i = 0; i < 24; i++) {
      const row = Math.floor(i / 9);
      const sack = ball(0.74, i % 3 ? 0xd9c9a0 : 0xbfae84, -0.85 + (i % 3) * 0.85 + (row % 2) * 0.2, 3.0 + row * 0.82, 0.75 - Math.floor((i % 9) / 3) * 1.75 - row * 0.2, 0);
      sack.scale.set(1, 0.72, 1.2);
      g.add(sack);
    }
  }
  wheelsFor(g, [-1.35, 1.35], [3.0, -1.3, -2.8]);
  g.scale.set(0.88, 0.8, 1);
  return bake(g);
}

export function bus(color = 0x2f6bc4) {
  const g = new THREE.Group();
  g.add(
    box(2.8, 1.4, 8.6, color, 0, 1.6, 0),
    box(2.74, 1.1, 8.3, 0x1f3344, 0, 2.85, 0),
    box(2.82, 0.3, 8.6, 0xf2f2f2, 0, 3.55, 0),
    box(2.84, 0.22, 8.62, 0xf2b928, 0, 2.0, 0),
    box(0.45, 0.28, 0.1, 0xfff2b0, -0.9, 1.35, 4.33),
    box(0.45, 0.28, 0.1, 0xfff2b0, 0.9, 1.35, 4.33),
  );
  for (let z = -3.2; z <= 3.2; z += 1.6) g.add(box(2.8, 1.1, 0.16, color, 0, 2.85, z));
  wheelsFor(g, [-1.35, 1.35], [2.8, -2.8]);
  g.scale.set(0.9, 0.88, 1.15);
  return bake(g);
}

export function cow(color = 0xb98a5a) {
  const g = new THREE.Group();
  g.add(
    box(1.0, 1.0, 2.1, color, 0, 1.35, 0),
    box(0.6, 0.65, 0.75, color, 0, 1.85, 1.3),
    box(0.45, 0.3, 0.25, 0x6a4a36, 0, 1.65, 1.76),
    box(0.1, 0.35, 0.1, 0xe8dcc0, -0.28, 2.32, 1.25),
    box(0.1, 0.35, 0.1, 0xe8dcc0, 0.28, 2.32, 1.25),
    box(0.1, 0.9, 0.1, 0x5a4030, 0, 1.25, -1.12),
    box(0.7, 0.3, 0.5, 0xf0e6d0, 0, 0.9, -0.2),
  );
  for (const x of [-0.34, 0.34]) for (const z of [-0.75, 0.75]) g.add(box(0.26, 0.95, 0.26, color, x, 0.48, z));
  return bake(g);
}
