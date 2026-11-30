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

// Papan petunjuk jarak hijau seperti di jalan raya. rows: [nama tujuan, jarak].
export function roadSign(rows) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 70 + rows.length * 78;
  const g = c.getContext('2d');
  g.fillStyle = '#0f6b3c';
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#f4f6f2';
  g.lineWidth = 8;
  g.strokeRect(10, 10, c.width - 20, c.height - 20);
  g.fillStyle = '#f4f6f2';
  g.textBaseline = 'middle';
  rows.forEach(([name, dist], i) => {
    const y = 66 + i * 78;
    g.font = '700 46px "Avenir Next", "Helvetica Neue", sans-serif';
    g.textAlign = 'left';
    g.fillText(name, 36, y, 300);
    g.textAlign = 'right';
    g.fillText(dist, 476, y, 130);
  });
  g.font = '500 24px "Avenir Next", "Helvetica Neue", sans-serif';
  g.textAlign = 'center';
  g.fillText('perkiraan jarak asli', 256, c.height - 30);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const w = 3.2, h = (w * c.height) / c.width;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex }));
  face.position.set(0, 2.2 + h / 2, 0.06);
  const sign = group(face, box(w + 0.1, h + 0.1, 0.08, 0x6b7078, 0, 2.2 + h / 2, 0));
  for (const x of [-1.2, 1.2]) sign.add(cyl(0.08, 0.09, 2.4 + h, 0x8b9096, x, (2.4 + h) / 2, -0.1, 6));
  return sign;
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

// Mahkota Siger 9 lekuk (Pepadun) yang bisa diskalakan untuk Menara Siger, Nuwo Sesat, dan Gapura.
function sigerCrown(scale = 1) {
  const g = new THREE.Group();
  const gold = 0xf2b418, bright = 0xffd74a, deep = 0xc98a10, red = 0xa8201a, crimson = 0x7a1612;

  // Lengkungan dasar mahkota berbentuk perahu (sabuk emas + lis tapis merah).
  for (let i = -5; i <= 5; i++) {
    const a = Math.abs(i);
    const lift = a * a * 0.14;
    const x = i * 1.95;
    const w = 2.08;
    const seg = box(w, 1.55 + lift * 0.3, 2.8 - a * 0.12, gold, x, 0.8 + lift, 0);
    seg.rotation.z = i * 0.055;
    const trim = box(w + 0.04, 0.38, 2.94 - a * 0.12, red, x, 0.28 + lift, 0);
    trim.rotation.z = i * 0.055;
    const rib = box(w + 0.04, 0.24, 3.0 - a * 0.12, bright, x, 1.55 + lift, 0);
    rib.rotation.z = i * 0.055;
    g.add(seg, trim, rib);
    // Motif pucuk rebung (segitiga hias) di sisi depan & belakang sabuk.
    for (const z of [-1.42 + a * 0.05, 1.42 - a * 0.05]) {
      const tooth = cone(0.32, 0.72, i % 2 ? bright : red, x, 0.95 + lift, z, 4);
      tooth.rotation.z = i * 0.055;
      g.add(tooth);
    }
  }

  // Sembilan puncak tanduk melengkung: puncak tengah paling tinggi, kiri-kanan bertingkat anggun.
  for (let i = -4; i <= 4; i++) {
    const a = Math.abs(i);
    const baseLift = a * a * 0.28;
    const h = 9.4 - a * 0.95 + (i === 0 ? 1.1 : 0);
    const x = i * 2.28;
    const tilt = -i * 0.078;
    const p = new THREE.Group();
    p.position.set(x, 1.5 + baseLift, 0);
    p.rotation.z = tilt;

    // Bilah luar emas + tulang tengah emas terang + panel pangkal merah marun.
    const body = cone(1.22 - a * 0.06, h, i % 2 ? gold : bright, 0, h / 2, 0, 4);
    body.scale.set(1, 1, 0.62);
    const spine = cone(0.45, h * 0.94, deep, 0, h * 0.48, 0, 4);
    spine.scale.set(0.7, 1, 0.95);
    const collar = box(1.95 - a * 0.08, 0.75, 1.45, crimson, 0, 0.35, 0);
    const ring = box(1.5 - a * 0.08, 0.28, 1.15, bright, 0, 1.3, 0);
    // Kembang goyang / pucuk merah-emas di ujung tiap tanduk.
    const stem = cyl(0.08, 0.1, 0.95, bright, 0, h + 0.35, 0, 6);
    const tip = ball(0.42 - a * 0.03, i === 0 ? 0xff3b2f : red, 0, h + 0.85, 0, 0);
    const halo = cyl(0.55 - a * 0.04, 0.55 - a * 0.04, 0.14, bright, 0, h + 0.12, 0, 6);
    p.add(body, spine, collar, ring, stem, tip, halo);
    g.add(p);
  }

  // Sayap ujung melengkung khas mahkota Siger Lampung di sisi paling kiri dan kanan.
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 10.9, 3.7, 0);
    wing.rotation.z = -side * 0.42;
    const blade = cone(1.05, 4.6, bright, 0, 2.2, 0, 4);
    blade.scale.z = 0.55;
    wing.add(blade, ball(0.36, red, 0, 4.7, 0, 0));
    g.add(wing);
  }

  g.scale.setScalar(scale);
  return g;
}

// Payung Agung 3 tingkat warna tradisional Lampung (putih, kuning, merah).
function payungAgung(x, y, z, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.add(cyl(0.11, 0.14, 5.2, 0xc98a10, 0, 2.6, 0, 8));
  const tiers = [
    [1.65, 0.62, 0xb8231a, 2.65],
    [1.3, 0.55, 0xf5c024, 3.65],
    [0.92, 0.48, 0xf7f1e1, 4.55],
  ];
  for (const [r, h, col, ty] of tiers) {
    g.add(cone(r, h, col, 0, ty, 0, 10), cyl(r * 0.98, r * 0.98, 0.12, 0xf2b928, 0, ty - h / 2, 0, 10));
  }
  g.add(ball(0.24, 0xffd74a, 0, 5.05, 0, 0));
  g.scale.setScalar(scale);
  return g;
}

// Pita ornamen kain tapis (merah, emas, oranye) untuk dinding bangunan adat/monumen.
function tapisBand(w, d, y) {
  return group(
    box(w + 0.12, 0.24, d + 0.12, 0x6f1614, 0, y - 0.22, 0),
    box(w + 0.16, 0.24, d + 0.16, 0xf5c024, 0, y, 0),
    box(w + 0.12, 0.2, d + 0.12, 0xd96b27, 0, y + 0.2, 0),
  );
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

// Menara Siger Bakauheni versi super detail: plasa 3 tingkat, pilar & ornamen tapis,
// ruang observasi berkaca, 4 menara sudut, Payung Agung 3 warna, dan mahkota Siger 9 lekuk lengkap.
export function menaraSiger() {
  const g = new THREE.Group();
  const stone = 0xb6a88f, cream = 0xf4e4bd, wall = 0xebdab0, red = 0xa8241d, darkRed = 0x731814, gold = 0xf2b928, glass = 0x274c63;

  // Plasa dasar bertingkat tiga + taman sudut.
  g.add(
    box(34, 1.4, 24, 0x998c76, 0, 0.7, 0),
    box(29, 1.3, 20, stone, 0, 2.05, 0),
    box(23.5, 1.2, 15.5, 0xd8c8a4, 0, 3.3, 0),
  );
  // Tangga lebar di sisi depan (+Z) dan belakang (-Z) dengan lis emas.
  for (const dir of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      g.add(box(7.8 - i * 0.25, 0.52, 1.0, i % 2 ? cream : stone, 0, 0.9 + i * 0.5, dir * (12.2 - i * 0.85)));
    }
    for (const sx of [-4.2, 4.2]) {
      g.add(box(0.55, 1.6, 5.2, red, sx, 2.2, dir * 10.2), box(0.65, 0.2, 5.3, gold, sx, 3.05, dir * 10.2));
    }
  }
  // Pagar langkan emas-merah keliling teras tingkat tiga.
  for (let x = -11; x <= 11; x += 2.2) {
    if (Math.abs(x) < 4.2) continue;
    for (const z of [-7.5, 7.5]) g.add(box(0.22, 1.1, 0.22, gold, x, 4.4, z));
  }
  for (const z of [-7.5, 7.5]) {
    for (const sx of [-7.6, 7.6]) g.add(box(7.2, 0.18, 0.28, red, sx, 5.0, z), box(7.2, 0.12, 0.22, gold, sx, 4.2, z));
  }
  for (const x of [-11.5, 11.5]) {
    g.add(box(0.28, 0.18, 15.2, red, x, 5.0, 0), box(0.22, 0.12, 15.2, gold, x, 4.2, 0));
    for (let z = -6.5; z <= 6.5; z += 2.6) g.add(box(0.22, 1.1, 0.22, gold, x, 4.4, z));
  }

  // Taman rumput + bunga tropis di keempat sudut plasa bawah + lentera taman.
  for (const sx of [-13.5, 13.5]) {
    for (const sz of [-9, 9]) {
      g.add(
        box(5.2, 0.4, 4.4, 0x3b8a42, sx, 1.6, sz),
        ball(0.7, 0xd93829, sx - 1.1, 2.1, sz, 0),
        ball(0.65, 0xf5c024, sx + 1.1, 2.05, sz + 0.5, 0),
        cyl(0.12, 0.18, 3.2, 0x3a322a, sx * 0.85, 3.0, sz * 0.82, 6),
        box(0.55, 0.7, 0.55, 0xfff0a6, sx * 0.85, 4.8, sz * 0.82),
      );
    }
  }

  // Lantai 1: Gedung pameran utama berkolom klasik & sabuk Kain Tapis.
  g.add(
    box(17.5, 5.8, 10.6, cream, 0, 6.8, 0),
    tapisBand(17.5, 10.6, 9.2),
    box(18.8, 0.75, 11.8, red, 0, 10.0, 0),
    box(19.2, 0.25, 12.2, gold, 0, 10.48, 0),
  );
  // Gerbang utama megah & deretan jendela berkusen emas di depan dan belakang.
  for (const dir of [-1, 1]) {
    const fz = dir * 5.38;
    g.add(
      box(3.4, 4.1, 0.5, darkRed, 0, 5.95, fz),
      box(2.5, 3.4, 0.56, 0x2c1b12, 0, 5.65, fz),
      box(4.2, 0.42, 1.6, red, 0, 8.2, fz + dir * 0.45),
      box(4.4, 0.16, 1.7, gold, 0, 8.48, fz + dir * 0.45),
    );
    for (const x of [-6.4, -3.6, 3.6, 6.4]) {
      g.add(
        box(1.7, 2.9, 0.28, glass, x, 6.5, fz),
        box(1.9, 0.18, 0.36, gold, x, 8.0, fz),
        box(1.9, 0.18, 0.36, gold, x, 5.0, fz),
        box(0.16, 2.9, 0.34, gold, x, 6.5, fz),
      );
    }
    for (const x of [-8.2, -5.0, -2.0, 2.0, 5.0, 8.2]) {
      g.add(
        cyl(0.36, 0.42, 5.6, wall, x, 6.75, dir * 5.8, 8),
        box(0.95, 0.38, 0.95, gold, x, 9.6, dir * 5.8),
        box(1.0, 0.45, 1.0, stone, x, 4.05, dir * 5.8),
      );
    }
  }
  // Jendela sisi samping (kiri & kanan).
  for (const sx of [-8.82, 8.82]) {
    for (const z of [-2.8, 0, 2.8]) {
      g.add(box(0.28, 2.7, 1.65, glass, sx, 6.5, z), box(0.34, 0.16, 1.85, gold, sx, 7.9, z));
    }
  }

  // Lantai 2: Ruang pandang/observasi panorama menghadap Selat Sunda.
  g.add(
    box(15.2, 3.4, 8.4, wall, 0, 12.2, 0),
    tapisBand(15.2, 8.4, 13.4),
    box(16.4, 0.65, 9.4, darkRed, 0, 14.15, 0),
    box(16.8, 0.24, 9.8, gold, 0, 14.58, 0),
  );
  for (const dir of [-1, 1]) {
    for (let x = -5.6; x <= 5.6; x += 2.24) {
      g.add(box(1.6, 2.0, 0.25, glass, x, 12.0, dir * 4.25), box(1.74, 0.16, 0.32, gold, x, 13.05, dir * 4.25));
    }
  }

  // Empat menara sudut kecil beratap limas merah-emas di empat penjuru teras.
  for (const sx of [-11.8, 11.8]) {
    for (const sz of [-6.8, 6.8]) {
      g.add(
        cyl(1.1, 1.3, 6.8, cream, sx, 7.2, sz, 8),
        cyl(1.38, 1.38, 0.35, gold, sx, 10.65, sz, 8),
        cone(1.95, 2.9, red, sx, 12.2, sz, 6),
        ball(0.42, 0xffd74a, sx, 13.85, sz, 0),
      );
    }
  }

  // Mahkota Siger 9 lekuk raksasa di puncak bangunan!
  const crown = sigerCrown(1.06);
  crown.position.set(0, 14.7, 0);
  g.add(crown);

  // Payung Agung 3 warna khas Menara Siger di sisi kiri & kanan teras atas.
  g.add(payungAgung(-9.6, 10.4, 0, 1.05), payungAgung(9.6, 10.4, 0, 1.05));

  // Sepasang tiang bendera Merah Putih & prasasti Titik Nol di halaman depan.
  for (const sx of [-7.6, 7.6]) {
    g.add(
      cyl(0.09, 0.13, 9.5, 0xe8e4da, sx, 6.1, 11.4, 6),
      ball(0.22, gold, sx, 10.95, 11.4, 0),
      box(2.1, 0.65, 0.08, 0xd62828, sx + 1.05, 10.2, 11.4),
      box(2.1, 0.65, 0.08, 0xfaf7f0, sx + 1.05, 9.55, 11.4),
    );
  }
  const stoneSign = box(3.8, 1.5, 0.7, 0x3a2f2a, 0, 2.05, 13.6);
  stoneSign.rotation.x = -0.22;
  g.add(stoneSign, box(3.4, 1.1, 0.76, gold, 0, 2.08, 13.62));
  const title = label('MENARA SIGER · TITIK NOL SUMATRA', { size: 0.9, bg: '#6f1614', fg: '#ffd74a' });
  title.position.set(0, 30.0, 0);
  g.add(title);
  return g;
}

// Balai adat Nuwo Sesat super detail: panggung tinggi, tangga Ijan Geladak beratap Rurung Agung,
// ukiran tapis, atap tumpang dua, mahkota Siger & Payung Agung di puncak bubungan.
export function nuwoSesat() {
  const g = new THREE.Group();
  const wood = 0x7d4626, darkWood = 0x452616, wall = 0x995832, roof = 0x7c2017, roofTop = 0x962c20, gold = 0xf2b928, stone = 0x8d8376;

  // Tiang panggung berumpak batu kali.
  for (const x of [-6.4, -3.2, 0, 3.2, 6.4]) {
    for (const z of [-4.2, -1.2, 1.8, 4.6]) {
      g.add(box(0.75, 0.45, 0.75, stone, x, 0.22, z), cyl(0.22, 0.26, 2.3, darkWood, x, 1.5, z, 8));
    }
  }
  // Lantai panggung & serambi luas (Anjungan/Pusiban).
  g.add(
    box(14.8, 0.38, 10.6, wood, 0, 2.72, 0.3),
    box(15.0, 0.22, 10.8, gold, 0, 2.52, 0.3),
    box(13.6, 3.5, 6.8, wall, 0, 4.65, -1.2),
    tapisBand(13.6, 6.8, 6.1),
  );
  // Pagar langkan berukir emas-merah mengelilingi serambi depan.
  for (let x = -6.8; x <= 6.8; x += 0.95) {
    if (Math.abs(x) < 1.8) continue;
    g.add(box(0.14, 1.05, 0.14, gold, x, 3.42, 5.4));
  }
  g.add(
    box(5.2, 0.16, 0.22, roof, -4.5, 3.98, 5.4),
    box(5.2, 0.16, 0.22, roof, 4.5, 3.98, 5.4),
    box(0.22, 0.16, 4.2, roof, -7.2, 3.98, 3.4),
    box(0.22, 0.16, 4.2, roof, 7.2, 3.98, 3.4),
  );
  // Pintu ukir besar & jendela berkisi hangat.
  g.add(
    box(2.1, 2.6, 0.18, darkWood, 0, 4.2, 2.24),
    box(2.4, 0.26, 0.28, gold, 0, 5.56, 2.28),
  );
  for (const x of [-4.4, -2.5, 2.5, 4.4]) {
    g.add(box(1.25, 1.35, 0.16, 0xf7db86, x, 4.8, 2.24), box(0.12, 1.35, 0.22, darkWood, x, 4.8, 2.26), box(1.35, 0.12, 0.22, gold, x, 5.52, 2.26));
  }
  // Pilar serambi depan & gong adat (Talo Balak) di beranda.
  for (const x of [-6.8, -2.2, 2.2, 6.8]) g.add(cyl(0.2, 0.22, 3.5, darkWood, x, 4.6, 5.2, 8), box(0.55, 0.25, 0.55, gold, x, 6.3, 5.2));
  g.add(
    box(0.14, 1.7, 0.14, darkWood, -4.6, 3.7, 4.1), box(0.14, 1.7, 0.14, darkWood, -3.2, 3.7, 4.1),
    box(1.7, 0.14, 0.16, gold, -3.9, 4.5, 4.1),
    cyl(0.48, 0.48, 0.16, 0xd4961a, -3.9, 3.8, 4.1, 10),
  );

  // Tangga Ijan Geladak + atap kecil Rurung Agung di bagian depan.
  for (let i = 0; i < 6; i++) {
    g.add(box(2.8, 0.2, 0.58, wood, 0, 2.45 - i * 0.42, 5.9 + i * 0.54));
  }
  for (const sx of [-1.5, 1.5]) {
    g.add(cyl(0.15, 0.17, 4.6, darkWood, sx, 2.3, 8.6, 6), box(0.16, 0.18, 3.6, gold, sx, 2.1, 7.2));
  }
  const porchRoof = gableRoof(3.8, 3.8, 1.35, roofTop);
  porchRoof.position.set(0, 4.55, 7.2);
  g.add(porchRoof);

  // Atap tumpang dua khas Nuwo Sesat + bubungan emas + Siger mini & Payung Agung di puncaknya!
  const lowerRoof = gableRoof(16.4, 11.4, 3.2, roof);
  lowerRoof.position.set(0, 6.35, 0.2);
  const upperRoof = gableRoof(10.8, 7.2, 2.7, roofTop);
  upperRoof.position.set(0, 8.2, -0.4);
  g.add(lowerRoof, upperRoof, box(0.36, 0.36, 11.8, gold, 0, 9.5, 0.2), box(0.32, 0.32, 7.6, gold, 0, 10.85, -0.4));

  const miniSiger = sigerCrown(0.24);
  miniSiger.position.set(0, 10.95, 2.6);
  g.add(miniSiger, payungAgung(0, 10.6, -0.6, 0.55));

  const tag = label('BALAI ADAT NUWO SESAT', { size: 0.72, bg: '#5a1612', fg: '#ffd74a' });
  tag.position.set(0, 15.2, 0);
  g.add(tag);
  return g;
}

// Tugu Adipura / Bundaran Gajah Bandar Lampung: bundaran bertingkat, kolam air mancur,
// lampu bundaran, pedestal tapis, induk & anak gajah berpelana tapis, dan mahkota Siger puncak.
export function tuguGajah() {
  const g = new THREE.Group();
  const gold = 0xf2b928, red = 0xa8241d, cream = 0xf1e2be, water = 0x2ea7c7;

  g.add(
    cyl(11.4, 12.0, 0.65, 0x8e959c, 0, 0.32, 0, 24),
    cyl(9.6, 9.9, 0.55, 0x3b8f48, 0, 0.85, 0, 24),
    cyl(7.2, 7.5, 0.9, 0xd8c8a4, 0, 1.35, 0, 24),
    cyl(6.5, 6.5, 0.45, water, 0, 1.68, 0, 24),
  );
  // Taman bunga & 8 pilar lampu bundaran melingkar.
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 8.4, z = Math.sin(a) * 8.4;
    g.add(
      cyl(0.14, 0.2, 2.7, 0x3a322a, x, 2.3, z, 6),
      ball(0.32, 0xfff0a6, x, 3.8, z, 0),
      ball(0.65, i % 2 ? 0xe04632 : 0xf5c024, Math.cos(a + 0.38) * 8.3, 1.4, Math.sin(a + 0.38) * 8.3, 0),
    );
  }
  // 4 pancuran air mancur di dalam kolam.
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    for (let k = 0; k < 4; k++) {
      const r = 5.4 - k * 0.75;
      const y = 2.0 + Math.sin((k / 3) * Math.PI) * 1.4;
      g.add(ball(0.22, 0xbef0ff, Math.cos(a) * r, y, Math.sin(a) * r, 0));
    }
  }

  // Pedestal tugu berundak dengan panel ornamen kain tapis.
  g.add(
    box(5.4, 1.2, 5.4, 0x998c76, 0, 2.1, 0),
    box(4.4, 3.8, 4.4, cream, 0, 4.5, 0),
    tapisBand(4.4, 4.4, 5.4),
    box(5.2, 0.55, 5.2, red, 0, 6.6, 0),
    box(5.5, 0.2, 5.5, gold, 0, 6.95, 0),
  );
  // Induk gajah & anak gajah berpelana kain tapis di atas pedestal.
  const mom = elephant(0.86);
  mom.position.set(-0.4, 7.05, 0.2);
  mom.rotation.y = 0.25;
  const calf = elephant(0.46);
  calf.position.set(1.55, 7.05, 0.7);
  calf.rotation.y = -0.35;
  g.add(mom, calf);
  // Pelana tapis merah-emas di punggung induk gajah.
  g.add(box(1.5, 0.18, 1.8, red, -0.4, 9.75, 0.2), box(1.55, 0.08, 1.85, gold, -0.4, 9.86, 0.2));

  // Tiang mahkota Siger menjulang di belakang patung gajah.
  g.add(cyl(0.32, 0.42, 4.6, cream, 0, 9.3, -1.65, 8));
  const topCrown = sigerCrown(0.22);
  topCrown.position.set(0, 11.6, -1.65);
  g.add(topCrown);

  const tag = label('TUGU ADIPURA · GAJAH', { size: 0.72, bg: '#6f1614', fg: '#ffd74a' });
  tag.position.set(0, 15.2, 0);
  g.add(tag);
  return g;
}

// Gapura Lampung lebar (muat jalan lintas 10,8 m) bermahkota Siger 9 lekuk lengkap.
export function gapura(text, color = 0xa8241d) {
  const g = new THREE.Group();
  const gold = 0xf2b928, cream = 0xf3e2b8;
  for (const x of [-7.8, 7.8]) {
    g.add(
      box(2.1, 1.1, 2.1, 0x8d8376, x, 0.55, 0),
      box(1.5, 6.4, 1.5, cream, x, 4.2, 0),
      box(1.64, 0.35, 1.64, color, x, 2.5, 0),
      box(1.68, 0.26, 1.68, gold, x, 2.85, 0),
      box(1.64, 0.35, 1.64, color, x, 6.2, 0),
      box(1.95, 0.65, 1.95, color, x, 7.6, 0),
      box(2.1, 0.2, 2.1, gold, x, 8.0, 0),
    );
    const sideCrown = sigerCrown(0.14);
    sideCrown.position.set(x, 8.12, 0);
    g.add(sideCrown);
  }
  // Balok lintang gerbang bertingkat + atap pelana mini + mahkota Siger tengah.
  g.add(
    box(16.6, 0.95, 1.25, color, 0, 7.2, 0),
    box(16.9, 0.24, 1.38, gold, 0, 7.75, 0),
    box(16.9, 0.2, 1.38, gold, 0, 6.68, 0),
  );
  const centerCrown = sigerCrown(0.32);
  centerCrown.position.set(0, 7.9, 0);
  g.add(centerCrown);

  const s = label(text, { size: 1.1 });
  s.position.set(0, 12.6, 0);
  g.add(s);
  return g;
}

// ---------- Landmark Ikonik Daerah & Desa Cabang (Berbasis Knowledge Base) ----------

// Islamic Center Tubaba / Masjid Baitus Shobur (rancangan Andra Matin): menara beton vertikal tanpa kubah,
// 114 kolom simbolis, kolam refleksi biru, dan balai Sessat Agung horizontal di sampingnya.
export function masjidTubaba() {
  const g = new THREE.Group();
  const concrete = 0xe4e0d5, shadow = 0xc9c4b8, dark = 0x5c5b57, water = 0x2d94b5, wood = 0x7c4e2c;

  // Kolam refleksi & jembatan masuk.
  g.add(
    box(24, 0.6, 22, 0x9b968c, 0, 0.3, 0),
    box(22.2, 0.35, 20.2, water, 0, 0.58, 0),
    box(4.2, 0.5, 9.5, concrete, 0, 0.72, 7.4),
  );
  // Bangunan utama Masjid Baitus Shobur: kubus + menara vertikal meruncing bertingkat.
  g.add(
    box(13.5, 5.2, 13.5, concrete, -1.5, 3.3, -1),
    box(9.6, 6.8, 9.6, shadow, -1.5, 9.2, -1),
    box(6.4, 7.4, 6.4, concrete, -1.5, 16.0, -1),
    box(4.0, 4.6, 4.0, shadow, -1.5, 21.8, -1),
  );
  // Deretan sirip kolom vertikal khas fasad beton Baitus Shobur.
  for (let i = -5; i <= 5; i += 1.25) {
    for (const dir of [-1, 1]) {
      g.add(box(0.28, 5.4, 0.42, dark, -1.5 + i, 3.4, -1 + dir * 6.8));
      g.add(box(0.42, 5.4, 0.28, dark, -1.5 + dir * 6.8, 3.4, -1 + i));
    }
  }
  // Balai horizontal Sessat Agung modern di sisi kanan.
  g.add(
    box(7.8, 0.5, 11.5, concrete, 8.4, 1.0, 1.5),
    box(7.2, 0.42, 10.8, wood, 8.4, 4.8, 1.5),
  );
  for (const x of [5.4, 11.4]) for (const z of [-3.2, 0.2, 3.6, 6.2]) g.add(cyl(0.22, 0.24, 3.7, wood, x, 2.95, z, 6));

  const tag = label('ISLAMIC CENTER TUBABA · BAITUS SHOBUR', { size: 0.75, bg: '#263845', fg: '#f6e7c1' });
  tag.position.set(0, 26.2, -1);
  g.add(tag);
  return g;
}

// Pura & Candi Bentar Kampung Bali Seputih Raman.
export function puraBali() {
  const g = new THREE.Group();
  const brick = 0xb84a2f, stone = 0x7a766f, trim = 0xd9c69e, ijuk = 0x262422, gold = 0xf2b928;

  g.add(box(18, 0.8, 18, stone, 0, 0.4, 0), box(16.6, 0.3, 16.6, 0xc9b896, 0, 0.9, 0));
  // Gerbang Candi Bentar (gapura terbelah bertingkat) di sisi depan (+Z).
  for (const side of [-1, 1]) {
    for (let t = 0; t < 6; t++) {
      const w = 2.4 - t * 0.32;
      const d = 2.3 - t * 0.26;
      const ox = side * (2.65 + t * 0.16);
      g.add(box(w, 0.95, d, t % 2 ? brick : trim, ox, 1.45 + t * 0.92, 7.6));
    }
  }
  // Meru 3 tumpang beratap ijuk hitam di tengah pelataran pura.
  g.add(box(4.8, 2.2, 4.8, brick, 0, 2.0, -2.5), box(3.6, 2.1, 3.6, trim, 0, 4.1, -2.5));
  for (const [w, y, h] of [[6.2, 5.2, 1.8], [4.6, 7.0, 1.6], [3.1, 8.6, 1.5]]) {
    g.add(cone(w * 0.65, h, ijuk, 0, y + h / 2, -2.5, 4));
  }
  g.add(ball(0.32, gold, 0, 10.35, -2.5, 0));
  // Dua pelinggih kecil & penjor kuning-putih.
  for (const sx of [-5.6, 5.6]) {
    g.add(box(2.0, 2.0, 2.0, brick, sx, 1.9, -2.0), cone(1.7, 1.7, ijuk, sx, 3.7, -2.0, 4));
    g.add(cyl(0.08, 0.12, 6.2, 0x8ea643, sx * 0.9, 3.6, 8.6, 6), ball(0.45, gold, sx * 0.9 - (sx > 0 ? 0.6 : -0.6), 6.6, 8.6, 0));
  }
  const tag = label('PURA KAMPUNG BALI · SEPUTIH RAMAN', { size: 0.72, bg: '#7a2518', fg: '#ffe399' });
  tag.position.set(0, 12.2, -1);
  g.add(tag);
  return g;
}

// Rumah Adat Lamban Pesagi khas Saibatin Lampung Barat + lumbung padi (Walai).
export function lambanPesagi() {
  const g = new THREE.Group();
  const dark = 0x3b2416, wall = 0x6b3e24, roof = 0x4a2219, gold = 0xf2b928;
  for (const x of [-4.2, -1.4, 1.4, 4.2]) for (const z of [-3.4, 0, 3.4]) g.add(cyl(0.24, 0.28, 2.4, dark, x, 1.2, z, 6));
  g.add(
    box(9.8, 0.35, 8.2, dark, 0, 2.5, 0),
    box(8.6, 3.1, 6.8, wall, 0, 4.2, 0),
    tapisBand(8.6, 6.8, 5.4),
    cone(7.2, 4.6, roof, 0, 8.0, 0, 4),
    ball(0.45, gold, 0, 10.5, 0, 0),
  );
  // Tangga depan & lumbung Walai kecil di sebelah kanan.
  for (let i = 0; i < 5; i++) g.add(box(1.9, 0.18, 0.48, dark, 0, 2.2 - i * 0.44, 4.3 + i * 0.46));
  g.add(
    cyl(0.16, 0.18, 2.0, dark, 7.2, 1.0, -1, 6), cyl(0.16, 0.18, 2.0, dark, 9.2, 1.0, -1, 6),
    box(2.8, 2.2, 2.4, wall, 8.2, 3.1, -1),
    cone(2.5, 2.2, roof, 8.2, 5.3, -1, 4),
  );
  const tag = label('LAMBAN PESAGI · SEKALA BRAK', { size: 0.72, bg: '#5a1612', fg: '#ffd74a' });
  tag.position.set(1, 12.2, 0);
  g.add(tag);
  return g;
}

// Jembatan Irigasi Talang Indah 1928 (Pringsewu).
export function talangIndah() {
  const g = new THREE.Group();
  const stone = 0x8a8275, iron = 0x4f5b66, water = 0x2ca2c4;
  for (let x = -12; x <= 12; x += 6) {
    g.add(box(1.4, 5.4, 2.2, stone, x, 2.7, 0), box(1.8, 0.5, 2.6, 0x6b645a, x, 0.25, 0));
  }
  g.add(
    box(27, 0.55, 2.6, iron, 0, 5.5, 0),
    box(27, 1.1, 0.25, iron, 0, 6.2, -1.2),
    box(27, 1.1, 0.25, iron, 0, 6.2, 1.2),
    box(26.6, 0.5, 2.1, water, 0, 6.0, 0),
  );
  const tag = label('TALANG INDAH 1928 · PRINGSEWU', { size: 0.72, bg: '#1e5266', fg: '#fff3d6' });
  tag.position.set(0, 8.8, 0);
  g.add(tag);
  return g;
}

// Situs Megalitikum Punden Berundak Pugung Raharjo (Lampung Timur).
export function situsMegalitik() {
  const g = new THREE.Group();
  const rock = 0x7b7870, moss = 0x4e7c3e;
  g.add(
    box(15, 1.6, 15, moss, 0, 0.8, 0),
    box(15.2, 0.45, 15.2, rock, 0, 1.65, 0),
    box(10.8, 1.6, 10.8, moss, 0, 2.5, 0),
    box(11.0, 0.45, 11.0, rock, 0, 3.35, 0),
    box(6.6, 1.5, 6.6, moss, 0, 4.15, 0),
    box(6.8, 0.4, 6.8, rock, 0, 4.95, 0),
  );
  // Menhir (batu tegak) di puncak dan mengelilingi punden.
  const menhir = [
    [0, 5.1, 0, 2.8], [-8.8, 0, 6.2, 2.4], [8.6, 0, 6.4, 2.1],
    [-9.2, 0, -5.8, 2.3], [9.0, 0, -6.0, 2.5], [0, 0, 9.6, 1.9],
  ];
  for (const [x, y, z, h] of menhir) {
    const m = cyl(0.32, 0.56, h, rock, x, y + h / 2, z, 6);
    m.rotation.z = (x * 0.015);
    g.add(m);
  }
  const tag = label('SITUS MEGALITIKUM PUGUNG RAHARJO', { size: 0.72, bg: '#3c4a2e', fg: '#ffe7a3' });
  tag.position.set(0, 9.6, 0);
  g.add(tag);
  return g;
}

// Gerbang Konservasi Taman Nasional Way Kambas dengan sepasang gading gajah melengkung.
export function gerbangKambas() {
  const g = new THREE.Group();
  const wood = 0x5c3a21, leaf = 0x2f6e34, ivory = 0xf5ecd6;
  for (const sx of [-6.2, 6.2]) {
    g.add(cyl(0.55, 0.72, 6.6, wood, sx, 3.3, 0, 8), box(1.8, 0.7, 1.8, 0x7c7466, sx, 0.35, 0));
    // Gading gajah melengkung di tiap pilar.
    for (let k = 0; k < 5; k++) {
      const a = k * 0.26;
      const tusk = cyl(0.24 - k * 0.038, 0.28 - k * 0.038, 1.15, ivory, sx - Math.sign(sx) * (0.4 + k * 0.55), 5.6 + Math.sin(a) * 1.9, 0.55, 7);
      tusk.rotation.z = Math.sign(sx) * (0.35 + a * 0.9);
      g.add(tusk);
    }
  }
  g.add(box(14.2, 1.0, 1.1, wood, 0, 6.4, 0), box(14.6, 0.4, 1.5, leaf, 0, 7.1, 0));
  const tag = label('TAMAN NASIONAL WAY KAMBAS', { size: 0.9, bg: '#215428', fg: '#ffe7a3' });
  tag.position.set(0, 9.6, 0);
  g.add(tag);
  return g;
}

// Tugu Bambu Seribu (Pringsewu).
export function tuguBambu() {
  const g = new THREE.Group();
  g.add(cyl(6.2, 6.6, 0.65, 0x8d8376, 0, 0.32, 0, 20), cyl(5.3, 5.3, 0.38, 0x2ea7c7, 0, 0.65, 0, 20), cyl(2.6, 3.0, 1.2, 0x3b8f48, 0, 1.1, 0, 16));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const h = 6.2 + (i % 3) * 1.9;
    const stalk = cyl(0.18, 0.26, h, i % 2 ? 0xe5b828 : 0x6ba638, Math.cos(a) * 1.1, 1.2 + h / 2, Math.sin(a) * 1.1, 7);
    stalk.rotation.z = -Math.cos(a) * 0.14;
    stalk.rotation.x = Math.sin(a) * 0.14;
    g.add(stalk);
  }
  const tag = label('TUGU BAMBU SERIBU · PRINGSEWU', { size: 0.68, bg: '#2f5c28', fg: '#ffe7a3' });
  tag.position.set(0, 11.4, 0);
  g.add(tag);
  return g;
}

// Mercusuar pesisir (Pelabuhan Bakauheni / Desa Canti).
export function mercusuar(titleText = 'MERCUSUAR SELAT SUNDA') {
  const g = new THREE.Group();
  g.add(box(6.4, 1.2, 6.4, 0x8d8376, 0, 0.6, 0));
  for (let i = 0; i < 6; i++) {
    g.add(cyl(1.45 - i * 0.12, 1.57 - i * 0.12, 2.2, i % 2 ? 0xc82b24 : 0xf4f0e6, 0, 2.3 + i * 2.2, 0, 12));
  }
  g.add(
    cyl(1.65, 1.55, 0.45, 0x333840, 0, 14.6, 0, 12),
    cyl(0.95, 0.95, 1.9, 0xfff0a0, 0, 15.8, 0, 10),
    cone(1.35, 1.7, 0xc82b24, 0, 17.5, 0, 10),
    ball(0.25, 0xffd74a, 0, 18.5, 0, 0),
  );
  const tag = label(titleText, { size: 0.68, bg: '#16455c', fg: '#fff3d6' });
  tag.position.set(0, 20.4, 0);
  g.add(tag);
  return g;
}

// Menara pandang & rak papan selancar di Pantai Krui / Tanjung Setia.
export function menaraOmbak(titleText = 'SPOT OMBAK PESISIR BARAT') {
  const g = new THREE.Group();
  const wood = 0x8a5a34, roof = 0xd96b27;
  for (const x of [-2.0, 2.0]) for (const z of [-2.0, 2.0]) g.add(cyl(0.18, 0.22, 5.2, wood, x, 2.6, z, 6));
  g.add(box(4.8, 0.28, 4.8, wood, 0, 4.8, 0), box(3.8, 2.2, 3.8, 0xf2e4c4, 0, 6.0, 0), cone(3.8, 1.9, roof, 0, 8.0, 0, 4));
  const cols = [0xf4c430, 0x2aa198, 0xd9412f, 0x3b6fd4, 0xf48c20];
  cols.forEach((c, i) => {
    const b = surfboard(c);
    b.position.set(-2.2 + i * 1.1, 1.5, 3.2);
    b.rotation.set(Math.PI / 2 - 0.15, 0, 0);
    g.add(b);
  });
  const tag = label(titleText, { size: 0.68, bg: '#12546b', fg: '#ffe7a3' });
  tag.position.set(0, 10.6, 0);
  g.add(tag);
  return g;
}

// Papan nama kecamatan di tepi jalan, supaya terasa sedang melewati tempat yang nyata.
export function localitySign(name) {
  const g = group(cyl(0.07, 0.08, 2.5, 0x8b9096, -0.9, 1.25, 0, 6), cyl(0.07, 0.08, 2.5, 0x8b9096, 0.9, 1.25, 0, 6));
  const tag = label(name.toUpperCase(), { size: 0.55, bg: '#14548a', fg: '#ffffff' });
  tag.position.y = 2.9;
  g.add(tag);
  return g;
}

// Halaman parkir berpaving di depan Menara Siger: garis parkir, trotoar, dan pot bunga.
export function halamanParkir(w = 24, d = 13) {
  const g = group(box(w, 0.18, d, 0x8f8a80, 0, 0.02, 0), box(7.8, 0.2, d, 0xb9a98a, 0, 0.03, 0));
  for (let x = -w / 2 + 1; x <= -5; x += 2.2) g.add(box(0.14, 0.02, 4.2, 0xf4f0e6, x, 0.13, d / 2 - 2.8));
  for (const x of [-w / 2 + 0.6, -4.4, 4.4]) g.add(box(0.9, 0.5, 0.9, 0x8d4f32, x, 0.35, -d / 2 + 0.8), ball(0.55, 0x3b8a42, x, 0.95, -d / 2 + 0.8, 0));
  return g;
}

// Terminal penumpang pelabuhan: ruang tunggu beratap, loket tiket, dan papan jurusan. Depan = +Z.
export function terminalFeri() {
  const g = new THREE.Group();
  const cream = 0xf3e6c4, blue = 0x1d5d86, gold = 0xf2b928, glass = 0x274c63;
  g.add(box(18, 0.4, 9, 0x9a9287, 0, 0.2, 0), box(15, 3.6, 5.2, cream, 0, 2.2, -1.4), box(16.6, 0.4, 8.6, blue, 0, 4.4, 0), box(16.8, 0.16, 8.8, gold, 0, 4.68, 0));
  for (const x of [-7.6, -2.6, 2.6, 7.6]) g.add(cyl(0.18, 0.2, 3.9, 0xd8d3c2, x, 2.35, 3.5, 8));
  for (const x of [-5.2, -1.8, 1.8, 5.2]) g.add(box(2.2, 1.5, 0.2, glass, x, 2.5, 1.24), box(2.4, 0.18, 0.5, gold, x, 1.65, 1.35));
  for (const x of [-5, -2, 1, 4]) g.add(box(1.9, 0.14, 0.7, 0x6e4a2c, x + 0.4, 0.95, 2.6), box(0.14, 0.5, 0.6, 0x3a3f47, x - 0.3, 0.65, 2.6), box(0.14, 0.5, 0.6, 0x3a3f47, x + 1.1, 0.65, 2.6));
  const crown = sigerCrown(0.2);
  crown.position.set(0, 4.75, 3.2);
  g.add(crown);
  const s = label('TERMINAL PENUMPANG · MERAK ⇄ BAKAUHENI', { size: 0.72, bg: '#123f5e', fg: '#fff3d6' });
  s.position.set(0, 7.4, 1.5);
  g.add(s);
  return g;
}

// Kapal feri penyeberangan. Haluan menghadap +Z.
export function kapalFeri() {
  const g = new THREE.Group();
  const hull = 0x1d3f63, white = 0xf2f1ea, red = 0xb8332a, glass = 0x274c63;
  g.add(box(9, 3, 26, hull, 0, 0.8, 0), box(9.1, 0.5, 26.1, red, 0, -0.2, 0), box(8.4, 0.4, 25, 0x8a8f96, 0, 2.5, 0));
  // Haluan: prisma segitiga setinggi lambung.
  const bow = new THREE.Shape();
  bow.moveTo(-4.5, 13);
  bow.lineTo(4.5, 13);
  bow.lineTo(0, 20);
  bow.closePath();
  const bowGeo = new THREE.ExtrudeGeometry(bow, { depth: 3, bevelEnabled: false });
  bowGeo.rotateX(Math.PI / 2);
  const nose = new THREE.Mesh(bowGeo, mat(hull));
  nose.position.y = 2.3;
  nose.castShadow = true;
  g.add(nose);
  g.add(box(7.6, 2.4, 18, white, 0, 3.9, -1), box(6.4, 2.1, 11, white, 0, 6.1, -2.5), box(5.2, 1.7, 3.6, white, 0, 8, 2));
  for (const side of [-1, 1])
    for (let z = -8.5; z <= 6.5; z += 2.5) {
      g.add(box(0.12, 0.9, 1.4, glass, side * 3.82, 4.1, z));
      if (z < 2.5 && z > -7) g.add(box(0.12, 0.8, 1.4, glass, side * 3.22, 6.3, z));
    }
  g.add(box(4.8, 0.8, 0.12, glass, 0, 8.2, 3.84), cyl(0.85, 1, 3.2, red, 0, 8.7, -5.5, 10), cyl(0.88, 0.88, 0.5, 0x22252b, 0, 10.5, -5.5, 10), cyl(0.07, 0.09, 4, white, 0, 10.6, 2, 6));
  for (const side of [-1, 1]) for (const z of [-6, -1, 4]) {
    const raft = cyl(0.45, 0.45, 1.8, 0xe8761f, side * 4.1, 5.35, z, 8);
    raft.rotation.x = Math.PI / 2;
    g.add(raft);
  }
  return g;
}

// Bandara kecil: terminal beratap siger, menara pengawas, apron, landas pacu, dan pesawat parkir.
// Depan terminal = +Z (menghadap jalan), landas pacu di belakang.
export function bandara() {
  const g = new THREE.Group();
  const cream = 0xf1e5c6, red = 0xa8241d, gold = 0xf2b928, glass = 0x2f6076, asphalt = 0x41444c;
  g.add(box(22, 4.2, 7.5, cream, 0, 2.1, 0), box(23.6, 0.5, 9, red, 0, 4.45, 0), box(23.8, 0.18, 9.2, gold, 0, 4.78, 0), box(19, 2.4, 0.2, glass, 0, 2, 3.82));
  for (let x = -9.5; x <= 9.5; x += 3.8) g.add(box(0.28, 4.2, 0.4, gold, x, 2.1, 3.95));
  g.add(box(9, 0.3, 3.4, red, 0, 3.5, 5.4), cyl(0.18, 0.2, 3.4, cream, -4, 1.7, 6.8, 8), cyl(0.18, 0.2, 3.4, cream, 4, 1.7, 6.8, 8));
  const crown = sigerCrown(0.42);
  crown.position.set(0, 4.9, 3);
  g.add(crown);
  // Menara pengawas.
  g.add(cyl(1, 1.3, 11, cream, 14.5, 5.5, -1, 8), cyl(2.1, 1.5, 1.9, glass, 14.5, 11.9, -1, 8), cyl(2.35, 2.35, 0.3, red, 14.5, 13, -1, 8), cyl(0.06, 0.08, 2.4, 0xd8d3c2, 14.5, 14.3, -1, 6), ball(0.2, 0xd62828, 14.5, 15.6, -1, 0));
  // Apron dan landas pacu.
  g.add(box(30, 0.14, 12, 0x7d7f84, 0, 0.04, -10.5), box(44, 0.16, 7, asphalt, 0, 0.05, -21));
  for (let x = -19; x <= 19; x += 4.4) g.add(box(2.2, 0.02, 0.3, 0xf4f0e6, x, 0.14, -21));
  // Pesawat penumpang parkir di apron.
  const plane = new THREE.Group();
  const body = cyl(1.15, 1.15, 11, 0xf5f4ef, 0, 2.1, 0, 10);
  body.rotation.z = Math.PI / 2;
  const nose = cone(1.15, 2.2, 0xf5f4ef, 6.6, 2.1, 0, 10);
  nose.rotation.z = -Math.PI / 2;
  const tail = cone(1.15, 3, 0xf5f4ef, -7, 2.1, 0, 10);
  tail.rotation.z = Math.PI / 2;
  plane.add(body, nose, tail, box(2.6, 0.22, 14, 0xdfe2e6, 0.4, 1.9, 0), box(1.5, 3.2, 0.24, red, -7.2, 4, 0), box(1.3, 0.18, 5, 0xdfe2e6, -7.4, 2.4, 0));
  for (const z of [-3.2, 3.2]) {
    const engine = cyl(0.55, 0.55, 1.9, 0x8b9096, 1, 1.35, z, 10);
    engine.rotation.z = Math.PI / 2;
    plane.add(engine, cyl(0.1, 0.1, 1.1, 0x33373d, -0.4, 0.55, z * 0.4, 6));
  }
  for (let x = -3.5; x <= 4.5; x += 1) plane.add(box(0.45, 0.35, 2.34, glass, x, 2.45, 0));
  plane.position.set(-4, 0, -11.5);
  g.add(plane);
  const s = label('BANDARA RADIN INTEN II · LAMPUNG', { size: 1, bg: '#6f1614', fg: '#ffd74a' });
  s.position.set(0, 10.2, 3);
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
