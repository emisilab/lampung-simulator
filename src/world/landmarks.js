import * as THREE from 'three';
import { box, cyl, cone, ball, group, elephant, mat } from './models.js';

export function label(text, { size = 1, bg = '#7a1f1f', fg = '#ffe7a3' } = {}) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const font = '700 54px "Avenir Next", "Helvetica Neue", sans-serif';
  g.font = font;
  c.width = Math.ceil(g.measureText(text).width) + 56;
  c.height = 90;
  g.font = font;
  g.fillStyle = bg;
  g.beginPath();
  g.roundRect(2, 2, c.width - 4, 86, 14);
  g.fill();
  g.strokeStyle = fg;
  g.lineWidth = 4;
  g.stroke();
  g.fillStyle = fg;
  g.textBaseline = 'middle';
  g.fillText(text, 28, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex }));
  sprite.scale.set((c.width / 90) * 1.7 * size, 1.7 * size, 1);
  return sprite;
}

function gableRoof(w, d, h, color) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(0, h);
  s.lineTo(w / 2, 0);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false });
  geo.translate(0, 0, -d / 2);
  const m = new THREE.Mesh(geo, mat(color));
  m.castShadow = true;
  return m;
}

// Rumah panggung khas Lampung.
export function stiltHouse(wall = 0x9c6b3f, roof = 0x8e3326, w = 6, d = 5) {
  const g = new THREE.Group();
  for (const x of [-w / 2 + 0.4, 0, w / 2 - 0.4])
    for (const z of [-d / 2 + 0.4, d / 2 - 0.4]) g.add(cyl(0.16, 0.18, 1.5, 0x4d3422, x, 0.75, z));
  g.add(box(w, 0.25, d + 1.4, 0x6e4a2c, 0, 1.55, 0.7), box(w - 0.3, 2.3, d - 0.4, wall, 0, 2.8, 0));
  const r = gableRoof(w + 1.2, d + 0.6, 2.1, roof);
  r.position.y = 3.9;
  g.add(r);
  const front = d / 2 - 0.15;
  g.add(box(1.1, 1.7, 0.1, 0x3d2616, 0, 2.55, front));
  for (const x of [-w * 0.3, w * 0.3])
    g.add(box(1.0, 0.9, 0.1, 0xf5d77a, x, 2.95, front), box(0.1, 0.9, 0.14, 0x3d2616, x, 2.95, front));
  for (let i = 0; i < 4; i++) g.add(box(1.4, 0.16, 0.42, 0x6e4a2c, 0, 1.35 - i * 0.36, d / 2 + 1.5 + i * 0.36));
  for (let x = -w / 2 + 0.2; x <= w / 2 - 0.1; x += 0.7)
    if (Math.abs(x) > 0.9) g.add(box(0.1, 0.75, 0.1, 0xe5c15a, x, 2.05, d / 2 + 1.3));
  return g;
}

export function shop(sign, color = 0x2e8b7a) {
  const g = group(
    box(5, 2.8, 3.6, 0xe9dcc0, 0, 1.4, -0.4),
    box(4.4, 1.4, 0.2, 0x3a2a1e, 0, 1.75, 1.42),
    box(4.8, 1.0, 0.8, 0x8a5a34, 0, 0.5, 1.9),
    box(5.8, 0.2, 2.4, color, 0, 3.0, 1.2),
    cyl(0.1, 0.1, 3, 0x4d3422, -2.7, 1.5, 2.2), cyl(0.1, 0.1, 3, 0x4d3422, 2.7, 1.5, 2.2),
  );
  const jajan = [0xd9412f, 0xf4c430, 0x3d9b52, 0xe8761f];
  for (let i = 0; i < 9; i++) g.add(box(0.3, 0.5, 0.2, jajan[i % 4], -1.9 + i * 0.47, 2.2, 1.55));
  const s = label(sign, { size: 0.75 });
  s.position.set(0, 4.1, 1.8);
  g.add(s);
  return g;
}

export function menaraSiger() {
  const g = new THREE.Group();
  g.add(box(26, 2, 18, 0xb9a98c, 0, 1, 0), box(20, 1.4, 13, 0xd8c7a4, 0, 2.6, 0));
  g.add(box(14, 7, 8, 0xf3e2b8, 0, 6.8, 0), box(15, 0.8, 9, 0xb8392c, 0, 10.6, 0));
  for (const x of [-5, -2.5, 0, 2.5, 5])
    g.add(box(1.3, 4, 0.3, 0x7a2b1f, x, 5.4, 4.1), box(1.3, 4, 0.3, 0x7a2b1f, x, 5.4, -4.1));
  // Mahkota siger: sembilan puncak melengkung.
  const gold = 0xf5b81f, bright = 0xffd445;
  g.add(box(19, 2, 3, gold, 0, 12, 0));
  for (let i = -4; i <= 4; i++) {
    const a = Math.abs(i);
    const y = 13 + a * a * 0.34, h = 8.6 - a * 0.8, x = i * 2.35;
    const spike = cone(1.15, h, i % 2 ? gold : bright, x, y + h / 2, 0, 4);
    spike.scale.z = 0.7;
    spike.rotation.z = -i * 0.07;
    g.add(spike, ball(0.45, 0xd9412f, x + i * 0.07 * h * 0.5, y + h + 0.35, 0, 0), box(2.35, 1 + a * a * 0.34, 2.2, gold, x, 12.5 + (a * a * 0.34) / 2, 0));
  }
  for (const x of [-11.5, 11.5])
    g.add(cyl(1.1, 1.3, 8, 0xf3e2b8, x, 7, 4), cone(1.8, 2.6, 0xb8392c, x, 12.3, 4), ball(0.4, bright, x, 13.8, 4));
  return g;
}

// Balai adat Nuwo Sesat.
export function nuwoSesat() {
  const g = stiltHouse(0x8a4f2c, 0x6f2018, 13, 8);
  const top = gableRoof(8, 5, 2.4, 0x8e3326);
  top.position.y = 5.1;
  g.add(top, box(0.3, 0.3, 9, 0xf2b928, 0, 6.05, 0));
  for (let x = -5.6; x <= 5.6; x += 1.6) g.add(box(0.9, 0.45, 0.1, 0xf2b928, x, 3.85, 3.95), box(0.45, 0.2, 0.12, 0xb8231a, x, 3.85, 3.97));
  return g;
}

export function tuguGajah() {
  const g = group(
    cyl(9, 9.5, 0.7, 0x9aa0a6, 0, 0.35, 0, 20), cyl(6.5, 6.5, 0.5, 0x3d8f4a, 0, 0.9, 0, 20),
    box(3.4, 3.4, 3.4, 0xe9dcc0, 0, 2.6, 0), box(4, 0.5, 4, 0xb8392c, 0, 4.5, 0),
  );
  const e = elephant(0.75);
  e.position.y = 4.7;
  g.add(e);
  return g;
}

export function gapura(text, color = 0xb8392c) {
  const g = new THREE.Group();
  for (const x of [-6.5, 6.5]) {
    g.add(box(1.2, 6, 1.2, 0xf3e2b8, x, 3, 0), box(1.6, 0.6, 1.6, color, x, 6.2, 0));
    for (let i = -2; i <= 2; i++) g.add(cone(0.16, 0.9 - Math.abs(i) * 0.15, 0xf5b81f, x + i * 0.3, 6.9, 0, 4));
  }
  g.add(box(13, 0.5, 0.5, color, 0, 5.7, 0));
  const s = label(text, { size: 1.15 });
  s.position.set(0, 7.2, 0);
  g.add(s);
  return g;
}

export function pier(length = 22) {
  const g = new THREE.Group();
  for (let z = 0; z <= length; z += 2) g.add(box(4, 0.3, 1.85, z % 4 ? 0x8a5a34 : 0x9c6b3f, 0, 1.05, z));
  for (let z = 0; z <= length; z += 5.5)
    g.add(cyl(0.22, 0.22, 7, 0x4d3422, -2, -2, z), cyl(0.22, 0.22, 7, 0x4d3422, 2, -2, z));
  return g;
}

export function lighthouseLamp(x, z, y = 0) {
  return group(cyl(0.12, 0.15, 5, 0x3a3f47, x, y + 2.5, z), box(0.7, 0.35, 0.7, 0xfff0a8, x, y + 5.1, z));
}

export function surfboard(color = 0xf4c430) {
  const b = ball(1, color);
  b.scale.set(0.42, 0.07, 1.5);
  return b;
}
