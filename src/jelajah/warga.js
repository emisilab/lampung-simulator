// Kehidupan di sekitar pemain: pejalan kaki, kerumunan di depan tempat, ayam, sapi, dan balon ucapan.
import * as THREE from 'three';
import { SHELTER_ZONES, shelterSpotFor, SHELTER_CHAT } from '../game/shelter-rules.js';
import { person, animatePerson, sit, umbrella, motorbike, chicken, cow, box, cyl, group, bake } from '../world/models.js';
import { KELAS, SEPI, DESA, SEDANG, NIAGA, hash } from './aturan.js';
import { MAKS_ROMBONGAN, ramaiJalan, jumlahPejalan, jenisWarga, jenisKerumunan, SAPAAN, SERUAN, KAGET, MARAH } from './warga-aturan.js';

const acak = (list) => list[Math.floor(Math.random() * list.length)];
const HUJAN_NEDUH = 0.28; // sama dengan warga mode cerita
const BUBAR_HUJAN = new Set(['main', 'teras', 'jamaah', 'nongkrong', 'pelajar', 'pangkalan']);
const BAJU = [0xd9412f, 0x2f7fd0, 0x2a9d8f, 0xe9a23b, 0x7b4fa8, 0x4a7c3a, 0xcfd3d8, 0x2b3a55, 0xe2688a];

// Penampilan per jenis warga.
function rupa(jenis) {
  const shirt = acak(BAJU), skin = acak([0xc98e62, 0xb57a4f, 0xdca57a]);
  const dasar = { shirt, skin };
  if (jenis === 'pelajar') return { ...dasar, shirt: 0xf4f4f0, pants: acak([0xb8261f, 0x27386b, 0x5a626c]), back: 'ransel', backColor: acak(BAJU), scale: 0.82 };
  if (jenis === 'anak') return { ...dasar, pants: 0x33425c, scale: 0.68 };
  if (jenis === 'ibu') return { ...dasar, hat: 'kerudung', hatColor: acak(BAJU), sarong: acak([0x7a2d3a, 0x2d4f6b, 0x5a4a2a]), scale: 0.95 };
  if (jenis === 'petani') return { ...dasar, hat: 'caping', pants: 0x4a4636, shirt: acak([0x6b6f4a, 0x8a5a34, 0x4a5a6b]) };
  if (jenis === 'karyawan') return { ...dasar, outfitStyle: 'kemeja', accent: 0xffffff, pants: 0x22262e };
  if (jenis === 'ronda') return { ...dasar, hat: 'peci', sarong: acak([0x3a2d5a, 0x1f4a3a]), outfitStyle: 'jaket', accent: 0x24262c };
  if (jenis === 'remaja') return { ...dasar, outfitStyle: acak(['kaos', 'hoodie', 'jersey']), accent: acak(BAJU), hairStyle: acak(['pendek', 'jabrik', 'belah']), hat: acak([null, null, 'topi']) };
  return { ...dasar, hat: acak([null, 'peci', 'topi']), facialHair: acak(['tanpa', 'tanpa', 'kumis']), outfitStyle: acak(['kaos', 'batik', 'kemeja']), accent: acak(BAJU) };
}

const orang = (jenis, x, z, yaw = 0, duduk = false) => {
  const p = person(rupa(jenis));
  if (duduk) sit(p);
  p.position.set(x, duduk ? -0.12 : 0, z);
  p.rotation.y = yaw;
  return p;
};
const motorDiam = (x, z, yaw, warna = acak(BAJU)) => {
  const m = motorbike(warna);
  m.position.set(x, 0, z);
  m.rotation.y = yaw;
  return m;
};

// Satu kerumunan digabung menjadi satu benda (satu draw call). +z menghadap jalan.
function kerumunan(jenis) {
  const g = group();
  if (jenis === 'nongkrong' || jenis === 'ronda') {
    const tamu = jenis === 'ronda' ? 'ronda' : null;
    g.add(box(2.2, 0.08, 0.4, 0x8a5a34, 0, 0.46, -0.35), box(0.1, 0.46, 0.34, 0x5c3d24, -1, 0.23, -0.35), box(0.1, 0.46, 0.34, 0x5c3d24, 1, 0.23, -0.35));
    g.add(orang(tamu || 'bapak', -0.6, -0.3, 0.25, true), orang(tamu || 'remaja', 0.5, -0.3, -0.3, true), orang(tamu || acak(['bapak', 'ibu']), 1.45, 0.2, -1.9));
    if (jenis === 'ronda') g.add(cyl(0.05, 0.05, 1.5, 0x5c3d24, -1.5, 0.75, 0), box(0.24, 0.3, 0.24, 0xffe08a, -1.5, 1.6, 0));
  } else if (jenis === 'gerobak') {
    g.add(
      box(1.5, 0.65, 0.7, acak([0x2f8a5b, 0x2f6bc4, 0xb8321f]), 0, 0.68, 0), box(1.56, 0.08, 0.76, 0xf4d35e, 0, 1.04, 0), box(1.2, 0.34, 0.5, 0xbfe3ea, 0, 1.26, 0),
      box(1.68, 0.07, 0.95, 0xc8322b, 0, 1.95, 0), box(0.06, 0.9, 0.06, 0x5c3d24, -0.72, 1.5, 0.3), box(0.06, 0.9, 0.06, 0x5c3d24, 0.72, 1.5, 0.3),
    );
    for (const z of [-0.4, 0.4]) {
      const roda = cyl(0.33, 0.33, 0.08, 0x1c1c20, 0.4, 0.33, z, 12);
      roda.rotation.x = Math.PI / 2;
      g.add(roda);
    }
    g.add(orang('bapak', -1.2, -0.1, 1.5), orang(acak(['ibu', 'remaja', 'anak']), 0.15, 0.85, Math.PI));
  } else if (jenis === 'parkir') {
    for (let i = 0; i < 3 + Math.floor(Math.random() * 2); i++) g.add(motorDiam(-1.5 + i * 0.85, 0, (Math.random() - 0.5) * 0.25));
  } else if (jenis === 'pangkalan') {
    for (let i = 0; i < 3; i++) {
      g.add(motorDiam(-1.2 + i * 1.2, -0.1, 0.1, 0x1f8a5b));
      if (i < 2) {
        const p = orang('bapak', -1.2 + i * 1.2, -0.25, 0.1, true);
        p.position.y = 0.24;
        g.add(p);
      }
    }
    g.add(orang('bapak', 2, 0.4, -1.2));
  } else if (jenis === 'pelajar') {
    for (const [x, z, a] of [[-1.5, 0.1, 1.2], [-0.7, 0.5, -1.4], [0.2, -0.1, 0.4], [0.9, 0.5, -0.8], [1.7, 0, 2.6]]) g.add(orang('pelajar', x, z, a));
  } else if (jenis === 'lapak' || jenis === 'tenda') {
    const malam = jenis === 'tenda';
    const terpal = acak([0x2f6bc4, 0xd9412f, 0x2a9d8f, 0xe9a23b]);
    g.add(box(3.2, 0.07, 1.7, terpal, 0, 2.15, 0));
    for (const x of [-1.5, 1.5]) for (const z of [-0.75, 0.75]) g.add(box(0.07, 2.15, 0.07, 0x5c3d24, x, 1.08, z));
    g.add(box(2.4, 0.1, 0.75, 0x8a5a34, 0, 0.72, 0.25));
    for (const x of [-1.1, 1.1]) g.add(box(0.1, 0.72, 0.6, 0x5c3d24, x, 0.36, 0.25));
    if (malam) {
      // Spanduk, lampu, dan bangku pembeli.
      g.add(box(3.2, 0.55, 0.05, 0xf4d35e, 0, 1.75, 0.86), box(0.22, 0.22, 0.22, 0xfff2a8, -0.8, 1.55, 0.3), box(0.22, 0.22, 0.22, 0xfff2a8, 0.8, 1.55, 0.3), box(2, 0.08, 0.3, 0x8a5a34, 0, 0.45, 1.15));
      g.add(orang('bapak', 0.1, -0.45, 0), orang('remaja', -0.65, 1.1, Math.PI, true), orang(acak(['bapak', 'karyawan']), 0.55, 1.1, Math.PI, true));
    } else {
      const sayur = [0x3f8f3a, 0xd9412f, 0xf4c430, 0x7b4fa8, 0xe8761f, 0x6fae3c];
      for (let i = 0; i < 10; i++) g.add(box(0.34, 0.18 + (i % 3) * 0.07, 0.3, sayur[i % 6], -1 + (i % 5) * 0.5, 0.88, i < 5 ? 0.1 : 0.42));
      g.add(orang('ibu', 0, -0.4, 0), orang('ibu', -0.7, 1.05, Math.PI - 0.2), orang(acak(['ibu', 'bapak']), 0.75, 1.1, Math.PI + 0.3));
    }
  } else if (jenis === 'teras') {
    g.add(box(1.5, 0.08, 0.4, 0x8a5a34, -0.2, 0.46, -0.3), box(0.1, 0.46, 0.34, 0x5c3d24, -0.85, 0.23, -0.3), box(0.1, 0.46, 0.34, 0x5c3d24, 0.45, 0.23, -0.3));
    g.add(orang(acak(['ibu', 'bapak']), -0.55, -0.25, 0.2, true), orang(acak(['ibu', 'remaja']), 0.2, -0.25, -0.2, true), orang('anak', 1.1, 0.25, -1.4));
  } else if (jenis === 'main') {
    for (const [x, z, a] of [[-1.5, 0, 1.4], [-0.2, 0.5, -2.4], [1.4, -0.1, -1.3], [0.5, -0.4, 0.5]]) g.add(orang('anak', x, z, a));
    g.add(box(0.24, 0.24, 0.24, 0xf4f4f0, 0.1, 0.14, 0.1));
  } else if (jenis === 'jamaah') {
    for (const [x, z, a] of [[-1.4, 0.2, 0.9], [-0.6, -0.2, -0.6], [0.4, 0.4, 2.9], [1.2, -0.1, -2.2]]) g.add(orang(Math.random() < 0.6 ? 'ronda' : 'ibu', x, z, a));
    g.add(motorDiam(2.4, 0, 0.1));
  }
  return bake(g);
}

function balon() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
  sprite.renderOrder = 10;
  sprite.visible = false;
  return { sprite, canvas, texture, sisa: 0, ikut: null };
}

export class Warga {
  constructor(game) {
    this.game = game;
    this.pejalan = [];
    this.cadangan = new Map(); // jenis -> model yang sedang menganggur
    this.rombongan = new Map(); // kunci tempat -> { benda, jenis, x, z }
    this.cetakan = new Map();
    this.ayam = Array.from({ length: 14 }, () => this.hewan(chicken()));
    this.sapi = Array.from({ length: 5 }, () => this.hewan(bake(cow(acak([0xb98a5a, 0xded3c0, 0x5a4034])))));
    this.balon = Array.from({ length: 3 }, () => {
      const b = balon();
      game.scene.add(b.sprite);
      return b;
    });
    this.jedaSapa = 0;
    this.jedaRombongan = 0;
    this.penuh = true; // isi langsung saat baru tiba di suatu tempat
    this.slot = new Map(); // atap -> jumlah warga yang sudah menempatinya
    this.basah = false;
    this.jedaNeduh = 0;
  }

  hewan(mesh) {
    mesh.visible = false;
    this.game.scene.add(mesh);
    return { mesh, x: 0, z: 0, rumah: null, yaw: 0, jeda: 0, aktif: false };
  }

  ucap(sasaran, teks, tinggi = 2.3) {
    const b = this.balon.find((i) => i.sisa <= 0) || this.balon.reduce((a, c) => (c.sisa < a.sisa ? c : a));
    const c = b.canvas.getContext('2d');
    c.clearRect(0, 0, 512, 96);
    c.font = '600 30px Avenir Next, system-ui, sans-serif';
    const w = Math.min(500, c.measureText(teks).width + 36);
    c.fillStyle = 'rgba(255,246,224,.96)';
    c.beginPath();
    c.roundRect(256 - w / 2, 18, w, 60, 18);
    c.fill();
    c.fillStyle = '#2a0f0c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(teks, 256, 49, 470);
    b.texture.needsUpdate = true;
    Object.assign(b, { sisa: 3.2, ikut: sasaran, tinggi });
    b.sprite.visible = true;
    this.terakhir = teks;
  }

  // Dipanggil setelah pindah tempat: kosongkan lalu isi lagi di sekitar pemain.
  reset() {
    for (const w of this.pejalan.splice(0)) this.lepas(w);
    for (const r of this.rombongan.values()) this.game.scene.remove(r.benda);
    this.rombongan.clear();
    for (const h of [...this.ayam, ...this.sapi]) (h.aktif = false), (h.mesh.visible = false);
    for (const b of this.balon) (b.sisa = 0), (b.sprite.visible = false);
    this.penuh = true;
    this.jedaRombongan = 0;
  }

  lepas(w) {
    w.mesh.visible = false;
    if (!this.cadangan.has(w.jenis)) this.cadangan.set(w.jenis, []);
    this.cadangan.get(w.jenis).push(w.mesh);
  }

  // Titik acak di jalan pada jarak min..max meter dari pemain.
  // Sebagian dicari searah pandangan, supaya jalan yang sedang dilalui terasa ramai.
  titikJalan(min, max, kelas = 6, depan = 0) {
    const { pl, peta } = this.game;
    // Sudut di sini diukur dari sumbu X; arah pandang pemain = (sin yaw, cos yaw).
    const a = Math.random() < depan ? Math.PI / 2 - pl.yaw + (Math.random() - 0.5) * 0.35 : Math.random() * Math.PI * 2;
    const d = min + Math.random() * (max - min);
    const near = peta.nearest(pl.x + Math.cos(a) * d, pl.z + Math.sin(a) * d, 30, (c) => c >= 1 && c <= kelas);
    if (!near || Math.hypot(near.x - pl.x, near.z - pl.z) < min) return null;
    return near;
  }

  munculkan(dekat, teman = null) {
    const { peta, state, scene } = this.game;
    const near = teman ? { id: teman.road, k: teman.k, x: teman.x, z: teman.z, cls: peta.roads[teman.road].cls } : this.titikJalan(dekat ? 7 : 40, dekat ? 75 : 95, 6, 0.55);
    if (!near) return false;
    const padat = peta.densityAt(near.x, near.z);
    // Di daerah sepi hanya sedikit yang lewat.
    if (padat === SEPI && Math.random() < 0.8) return false;
    const p = peta.roads[near.id].pts, k = near.k;
    const len = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) || 1;
    const t = Math.max(0, Math.min(1, ((near.x - p[k]) * (p[k + 2] - p[k]) + (near.z - p[k + 1]) * (p[k + 3] - p[k + 1])) / (len * len)));
    const jenis = teman && teman.jenis !== 'anak' && Math.random() < 0.7 ? teman.jenis : jenisWarga(state.jam, padat, Math.random());
    let mesh = this.cadangan.get(jenis)?.pop();
    if (!mesh) {
      mesh = person(rupa(jenis));
      scene.add(mesh);
    }
    mesh.visible = true;
    const sisi = teman ? teman.sisi : Math.random() < 0.5 ? -1 : 1;
    this.pejalan.push({
      mesh, jenis, road: near.id, k, t, arah: Math.random() < 0.5 ? 1 : -1, sisi,
      // Berjalan di bahu jalan, di luar aspal dan jalur tanahnya, bukan di badan jalan.
      jarakTepi: KELAS[near.cls].half + (near.cls <= 3 ? 1.9 : 1.3) + Math.random() * 0.9, posisi: 0, nyebrang: 0,
      laju: jenis === 'anak' || jenis === 'pelajar' ? 1.5 : 0.9 + Math.random() * 0.5,
      gx: 0, gz: 0, kaget: 0, x: near.x, z: near.z, yaw: 0, disapa: false,
    });
    if (teman) {
      const p2 = peta.roads[teman.road].pts, panjang = Math.hypot(p2[k + 2] - p2[k], p2[k + 3] - p2[k + 1]) || 1;
      Object.assign(this.pejalan[this.pejalan.length - 1], { t: Math.max(0, Math.min(1, teman.t - 0.9 / panjang)), arah: teman.arah, laju: teman.laju, jarakTepi: teman.jarakTepi + 0.25 });
    }
    const w = this.pejalan[this.pejalan.length - 1];
    w.posisi = sisi * w.jarakTepi;
    this.gerak(w, 0);
    if (!this.periksaTepi(w)) {
      this.pejalan.pop();
      this.lepas(w);
      return false;
    }
    if (teman) return true;
    // Sering kali orang berjalan berdua.
    if (Math.random() < 0.4) this.munculkan(dekat, w);
    return true;
  }

  // Pejalan tidak boleh berdiri di aspal jalan lain yang sejajar (jalur ganda atau jalan berimpitan): pindah ke sisi
  // seberang. Memotong mulut jalan yang tegak lurus tidak dipersoalkan. Mengembalikan false bila kedua sisi buruk.
  periksaTepi(w) {
    const { peta, dunia } = this.game;
    const buruk = () => {
      const tepi = dunia.tepiJalan(w.x, w.z);
      if (!tepi || tepi.gap >= 0.2) return false;
      const p = peta.roads[w.road].pts, k = w.k;
      return Math.abs(Math.sin(tepi.yaw - Math.atan2(p[k + 2] - p[k], p[k + 3] - p[k + 1]))) < 0.5;
    };
    if (!buruk()) return true;
    w.sisi = -w.sisi;
    w.posisi = w.sisi * w.jarakTepi;
    this.gerak(w, 0);
    return !buruk();
  }

  gerak(w, dt) {
    const { peta, dunia } = this.game;
    const p = peta.roads[w.road].pts;
    const k = w.k, ax = p[k], az = p[k + 1], dx = p[k + 2] - ax, dz = p[k + 3] - az, len = Math.hypot(dx, dz) || 1;
    if (w.teduh) return this.gerakTeduh(w, dt);
    const diam = w.kaget > 0 || w.ngobrol;
    if (!diam && !w.nyebrang) w.t += (w.arah * w.laju * dt) / len;
    if (w.t > 1 || w.t < 0) {
      const next = k + (w.t > 1 ? 2 : -2);
      if (next < 0 || next + 3 >= p.length) (w.arah *= -1), (w.t = Math.max(0, Math.min(1, w.t)));
      else (w.k = next), (w.t = w.t > 1 ? 0 : 1);
    }
    // Menyeberang: geser dari satu tepi ke tepi lain.
    if (w.nyebrang && !diam) {
      w.posisi += w.nyebrang * w.laju * dt;
      if (w.posisi * w.nyebrang >= w.jarakTepi) (w.posisi = w.nyebrang * w.jarakTepi), (w.sisi = w.nyebrang), (w.nyebrang = 0);
    }
    const nx = dz / len, nz = -dx / len;
    w.x = ax + dx * w.t + nx * w.posisi + w.gx;
    w.z = az + dz * w.t + nz * w.posisi + w.gz;
    w.yaw = w.nyebrang ? Math.atan2(nx * w.nyebrang, nz * w.nyebrang) : Math.atan2(dx * w.arah, dz * w.arah);
    w.mesh.position.set(w.x, dunia.y(w.x, w.z) + 0.06, w.z);
    w.mesh.rotation.y = w.yaw;
    animatePerson(w.mesh, dt, diam ? 0 : w.laju);
    // Sesekali periksa lagi, karena jalur ganda bisa muncul di tengah perjalanan.
    if (dt > 0 && !w.nyebrang && (w.cekTepi = (w.cekTepi || 0) - dt) <= 0) {
      w.cekTepi = 0.35;
      if (!this.periksaTepi(w)) w.buang = true;
    }
  }

  // Atap terdekat (bangunan, pos ronda, tenda hajatan) dalam 40 m; tiap atap dibagi beberapa tempat berdiri.
  cariAtap(w) {
    const h = this.game.hiburan;
    if (!h) return null;
    let pilihan = null, dekat = 40;
    const tenda = h.hajatan.venues.map((v) => ({ ...v, type: 'hajatan' }));
    for (const b of [...h.nearbyShelterBuildings(w, 0), ...tenda]) {
      const d = Math.hypot(b.x - w.x, b.z - w.z);
      if (d < dekat && SHELTER_ZONES[b.type]) (dekat = d), (pilihan = b);
    }
    if (!pilihan) return null;
    const kunci = `${Math.round(pilihan.x)},${Math.round(pilihan.z)}`, n = this.slot.get(kunci) || 0;
    if (n >= SHELTER_ZONES[pilihan.type].spots.length) return null;
    this.slot.set(kunci, n + 1);
    return { ...shelterSpotFor(pilihan, n), hadap: pilihan.rot || 0 };
  }

  // Berlari ke bawah atap, menunggu di sana, lalu kembali ke tepi jalan setelah reda.
  gerakTeduh(w, dt) {
    const t = w.teduh, tuju = t.pulang || t;
    const dx = tuju.x - w.x, dz = tuju.z - w.z, d = Math.hypot(dx, dz);
    let laju = 0;
    if (w.ngobrol) laju = 0;
    else if (d > 0.25) {
      laju = t.pulang ? 1.4 : 3;
      const langkah = Math.min(d, laju * dt);
      w.x += (dx / d) * langkah;
      w.z += (dz / d) * langkah;
      w.yaw = Math.atan2(dx, dz);
    } else if (t.pulang) w.teduh = null;
    else w.yaw = t.hadap;
    w.mesh.position.set(w.x, this.game.dunia.y(w.x, w.z) + 0.06, w.z);
    w.mesh.rotation.y = w.yaw;
    animatePerson(w.mesh, dt, laju);
  }

  // Titik di tepi jalan tempat pejalan tadi berada.
  titikAsal(w) {
    const p = this.game.peta.roads[w.road].pts, k = w.k;
    const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], len = Math.hypot(dx, dz) || 1;
    return { x: p[k] + dx * w.t + (dz / len) * w.posisi, z: p[k + 1] + dz * w.t - (dx / len) * w.posisi };
  }

  // Saat hujan, sebagian pejalan terus berjalan dengan payung, sisanya mencari atap.
  aturTeduh(dt, hujan) {
    const basah = hujan >= HUJAN_NEDUH;
    if (basah !== this.basah) {
      this.basah = basah;
      this.slot.clear();
      for (const w of this.pejalan) w.payungan = undefined;
    }
    this.jedaNeduh -= dt;
    let teriak = 0;
    for (const w of this.pejalan) {
      if (!basah) {
        if (w.teduh && !w.teduh.pulang) w.teduh.pulang = this.titikAsal(w);
        continue;
      }
      if (w.teduh || w.ngobrol || w.payungan !== undefined) continue;
      w.payungan = Math.random() < 0.3;
      if (w.payungan) continue;
      const atap = this.cariAtap(w);
      if (!atap) {
        w.payungan = true;
        continue;
      }
      Object.assign(w, { teduh: atap, gx: 0, gz: 0, nyebrang: 0, posisi: w.sisi * w.jarakTepi });
      if (teriak++ < 2 && Math.hypot(w.x - this.game.pl.x, w.z - this.game.pl.z) < 36) this.ucap(w, acak(SHELTER_CHAT.rush));
    }
    if (basah && this.jedaNeduh <= 0) {
      this.jedaNeduh = 7 + Math.random() * 8;
      const dekat = this.pejalan.find((w) => w.teduh && Math.hypot(w.x - this.game.pl.x, w.z - this.game.pl.z) < 18);
      if (dekat) this.ucap(dekat, acak(SHELTER_CHAT.huddle));
    }
  }

  payung(w, buka) {
    const data = w.mesh.userData;
    if (buka && !data.payung) data.body.add((data.payung = umbrella(acak(BAJU))));
    if (data.payung) data.payung.visible = buka;
  }

  // Menepi menjauhi garis jalan pemain.
  menepi(w, jauh) {
    const { pl } = this.game;
    const sx = Math.cos(pl.yaw), sz = -Math.sin(pl.yaw);
    const sisi = (w.x - pl.x) * sx + (w.z - pl.z) * sz >= 0 ? 1 : -1;
    w.gx += sx * sisi * jauh;
    w.gz += sz * sisi * jauh;
    const g = Math.hypot(w.gx, w.gz);
    if (g > 2.4) (w.gx *= 2.4 / g), (w.gz *= 2.4 / g);
  }

  klakson() {
    const { pl } = this.game;
    let dijawab = false;
    for (const w of this.pejalan) {
      const dx = w.x - pl.x, dz = w.z - pl.z;
      const depan = dx * Math.sin(pl.yaw) + dz * Math.cos(pl.yaw), samping = Math.abs(dx * Math.cos(pl.yaw) - dz * Math.sin(pl.yaw));
      if (depan < -2 || depan > 28 || samping > 6) continue;
      this.menepi(w, 1.6);
      w.nyebrang = 0;
      w.posisi = (w.posisi >= 0 ? 1 : -1) * w.jarakTepi;
      w.kaget = 1.2;
      if (!dijawab && depan < 14) (this.ucap(w, w.jenis === 'anak' ? 'Hore, tin tin!' : acak(KAGET)), (dijawab = true));
    }
    for (const h of this.ayam) if (h.aktif && Math.hypot(h.x - pl.x, h.z - pl.z) < 18) h.lari = 1.5;
  }

  update(dt) {
    const { pl } = this.game;
    this.jedaSapa -= dt;
    this.updatePejalan(dt);
    if ((this.jedaRombongan -= dt) <= 0) {
      this.jedaRombongan = 0.7;
      this.updateRombongan();
    }
    this.updateHewan(dt);
    for (const b of this.balon) {
      if (b.sisa <= 0) continue;
      b.sisa -= dt;
      const s = b.ikut, jauh = Math.hypot(s.x - pl.x, s.z - pl.z);
      b.sprite.position.set(s.x, this.game.dunia.y(s.x, s.z) + b.tinggi, s.z);
      const skala = Math.max(1, Math.min(2.2, jauh / 8));
      b.sprite.scale.set(4.3 * skala, 0.81 * skala, 1);
      if (b.sisa <= 0 || jauh > 40) (b.sisa = 0), (b.sprite.visible = false);
    }
  }

  updatePejalan(dt) {
    const { pl, peta, state } = this.game;
    const hujan = this.game.weather?.rain ?? 0;
    // Saat hujan lebih sedikit yang keluar, dan sebagian berpayung.
    const target = Math.round(jumlahPejalan(ramaiJalan(peta.densityAt(pl.x, pl.z), pl.road?.cls), state.jam) * (1 - hujan * 0.55));
    this.aturTeduh(dt, hujan);
    const coba = this.penuh ? 400 : 4;
    for (let n = 0; n < coba && this.pejalan.length < target; n++) this.munculkan(this.penuh);
    this.penuh = false;
    const maju = Math.abs(pl.v), fx = Math.sin(pl.yaw) * Math.sign(pl.v || 1), fz = Math.cos(pl.yaw) * Math.sign(pl.v || 1);
    for (let i = this.pejalan.length - 1; i >= 0; i--) {
      const w = this.pejalan[i];
      const jauh = Math.hypot(w.x - pl.x, w.z - pl.z);
      if (w.buang || jauh > 120 || (this.pejalan.length > target + 1 && jauh > 70)) {
        this.lepas(w);
        this.pejalan.splice(i, 1);
        continue;
      }
      w.kaget -= dt;
      this.payung(w, hujan > 0.25 && !w.teduh && w.jenis !== 'anak' && w.jenis !== 'petani');
      if (w.teduh) {
        this.gerak(w, dt);
        continue;
      }
      const dx = w.x - pl.x, dz = w.z - pl.z;
      const depan = dx * fx + dz * fz, samping = Math.abs(dx * fz - dz * fx);
      // Warga menghindar kalau melihat motor datang, tapi tidak sempat kalau terlalu kencang.
      if (!pl.jalanKaki && maju > 2.5 && depan > 0 && depan < 11 && samping < 1.3) this.menepi(w, 2.1 * dt);
      else {
        const pulih = Math.exp(-0.6 * dt);
        w.gx *= pulih;
        w.gz *= pulih;
      }
      // Menyeberang hanya di jalan kecil yang lengang; jalan raya tidak diseberangi sembarangan.
      if (!w.nyebrang && jauh > 25 && jauh < 70 && depan > 20 && peta.roads[w.road].cls >= 4 && Math.random() < 0.006 * dt) w.nyebrang = -w.sisi;
      this.gerak(w, dt);
      if (!pl.jalanKaki && jauh < 0.75) {
        const nx = (w.x - pl.x) / (jauh || 1), nz = (w.z - pl.z) / (jauh || 1);
        w.gx += nx * (0.85 - jauh);
        w.gz += nz * (0.85 - jauh);
        if (w.kaget <= 0) {
          w.kaget = 2;
          w.nyebrang = 0;
          const kena = this.game.senggol(maju);
          this.ucap(w, acak(kena ? MARAH : KAGET));
        }
      } else if (this.jedaSapa <= 0 && !w.disapa && jauh < 9 && maju < 6 && Math.random() < 0.8 * dt) {
        w.disapa = true;
        this.jedaSapa = 5;
        this.ucap(w, acak(SAPAAN[w.jenis]));
      }
    }
  }

  // Kerumunan di depan tempat-tempat terdekat. Pilihannya tetap selama satu jam permainan.
  updateRombongan() {
    const { pl, dunia, state, scene } = this.game;
    const dekat = [];
    for (const chunk of dunia.around(pl.x, pl.z))
      for (const s of chunk.spots) {
        const d = Math.hypot(s.x - pl.x, s.z - pl.z);
        if (d < 150) dekat.push([d, s]);
      }
    dekat.sort((a, b) => a[0] - b[0]);
    const pakai = new Set();
    const jam = Math.floor(state.jam * 2) / 2;
    for (const [d, s] of dekat) {
      if (pakai.size >= MAKS_ROMBONGAN) break;
      const jenis = jenisKerumunan(s.type, state.jam, hash(Math.round(s.x), Math.round(s.z) + Math.floor(jam)));
      // Kegiatan di tempat terbuka bubar saat hujan.
      if (!jenis || (BUBAR_HUJAN.has(jenis) && this.game.weather?.rain >= HUJAN_NEDUH)) continue;
      const kunci = `${Math.round(s.x)},${Math.round(s.z)},${jenis}`;
      pakai.add(kunci);
      if (!this.rombongan.has(kunci)) {
        const varian = `${jenis}:${Math.floor(hash(Math.round(s.z), Math.round(s.x)) * 3)}`;
        if (!this.cetakan.has(varian)) this.cetakan.set(varian, kerumunan(jenis));
        const benda = this.cetakan.get(varian).clone();
        benda.position.set(s.x, dunia.y(s.x, s.z) + 0.08, s.z);
        benda.rotation.y = s.yaw;
        scene.add(benda);
        this.rombongan.set(kunci, { benda, jenis, x: s.x, z: s.z, diseru: false });
      }
      const r = this.rombongan.get(kunci);
      if (d < 12 && !r.diseru && this.jedaSapa <= 0 && SERUAN[jenis] && Math.abs(pl.v) < 9) {
        r.diseru = true;
        this.jedaSapa = 5;
        this.ucap(r, acak(SERUAN[jenis]));
      }
    }
    for (const [kunci, r] of this.rombongan)
      if (!pakai.has(kunci)) {
        scene.remove(r.benda);
        this.rombongan.delete(kunci);
      }
  }

  updateHewan(dt) {
    const { pl, peta, dunia, state } = this.game;
    const siang = state.jam >= 5.5 && state.jam < 18;
    const taruh = (h, ayam) => {
      const near = this.titikJalan(ayam ? 15 : 40, ayam ? 80 : 150);
      if (!near) return;
      const padat = peta.densityAt(near.x, near.z);
      if (ayam ? padat !== DESA && padat !== SEDANG : padat > DESA) return;
      const sisi = Math.random() < 0.5 ? -1 : 1, off = KELAS[near.cls].half + (ayam ? 1 + Math.random() * 2.5 : 9 + Math.random() * 12);
      const x = near.x + Math.cos(near.yaw) * sisi * off, z = near.z - Math.sin(near.yaw) * sisi * off;
      if (peta.elevation(x, z) < 1.5 || peta.nearest(x, z, ayam ? 0.5 : 5) || peta.densityAt(x, z) >= NIAGA) return;
      Object.assign(h, { aktif: true, x, z, rumah: { x, z }, yaw: Math.random() * 6.28, jeda: 0, lari: 0 });
      h.mesh.visible = true;
    };
    for (const [daftar, ayam] of [[this.ayam, true], [this.sapi, false]])
      for (const h of daftar) {
        if (!h.aktif) {
          if (siang && Math.random() < 1.5 * dt) taruh(h, ayam);
          continue;
        }
        const jauh = Math.hypot(h.x - pl.x, h.z - pl.z);
        if (jauh > 200 || !siang) {
          h.aktif = false;
          h.mesh.visible = false;
          continue;
        }
        let tinggi = 0;
        if (ayam) {
          if (jauh < 5 && Math.abs(pl.v) > 3) h.lari = 1.2;
          if (h.lari > 0) {
            h.lari -= dt;
            h.yaw = Math.atan2(h.x - pl.x, h.z - pl.z);
            h.x += Math.sin(h.yaw) * 4 * dt;
            h.z += Math.cos(h.yaw) * 4 * dt;
            tinggi = Math.abs(Math.sin(h.lari * 14)) * 0.2;
          } else {
            h.jeda -= dt;
            if (h.jeda < -1.2) (h.jeda = Math.random() * 2), (h.yaw = Math.hypot(h.x - h.rumah.x, h.z - h.rumah.z) > 3 ? Math.atan2(h.rumah.x - h.x, h.rumah.z - h.z) : Math.random() * 6.28);
            if (h.jeda < 0) (h.x += Math.sin(h.yaw) * 0.6 * dt), (h.z += Math.cos(h.yaw) * 0.6 * dt);
          }
          // Mematuk saat diam.
          h.mesh.rotation.x = h.lari <= 0 && h.jeda > 0 ? Math.max(0, Math.sin(h.jeda * 9)) * 0.5 : 0;
        }
        h.mesh.position.set(h.x, dunia.y(h.x, h.z) + 0.05 + tinggi, h.z);
        h.mesh.rotation.y = h.yaw;
      }
  }

  hitung() {
    return { pejalan: this.pejalan.length, rombongan: this.rombongan.size, ayam: this.ayam.filter((h) => h.aktif).length, sapi: this.sapi.filter((h) => h.aktif).length };
  }
}
