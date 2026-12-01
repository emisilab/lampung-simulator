// Dermaga dan perahu di peta 1:1. Gerak dan ombaknya memakai Player mode cerita.
import * as THREE from 'three';
import { boat, dolphin } from '../world/models.js';
import { pier, label } from '../world/landmarks.js';
import { h } from '../ui/ui.js';
import { project } from './proyeksi.js';
import { DERMAGA, ANAK_KRAKATAU } from './cerita-aturan.js';

export const MUKA_LAUT = -0.3; // sama dengan bidang laut di dunia.js
const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Perahu {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.asal = null; // dermaga keberangkatan
    this.daftar = new Map();
    this.gunung = project(...ANAK_KRAKATAU);
    this.pod = Array.from({ length: 4 }, () => {
      const m = dolphin();
      m.visible = false;
      game.scene.add(m);
      return m;
    });
    // Asap tipis di puncak Anak Krakatau supaya mudah dikenali dari laut.
    const asap = new THREE.MeshLambertMaterial({ color: 0xcfd2d6, transparent: true, opacity: 0.55, depthWrite: false });
    this.asap = Array.from({ length: 9 }, () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), asap);
      m.visible = false;
      game.scene.add(m);
      return m;
    });
    this.t = 0;
  }

  air(x, z) {
    return this.game.dunia.y(x, z) < -0.72;
  }

  // Laut terbuka sejauh 500 m ke arah (dx, dz), selebar jalur perahu. Teluk sempit tidak lolos.
  lepas(x, z, dx, dz) {
    for (let j = 12; j <= 520; j += 12) {
      const sx = x + dx * j, sz = z + dz * j;
      if (!this.air(sx, sz)) return false;
      if (j >= 100 && !(this.air(sx + dz * 90, sz - dx * 90) && this.air(sx - dz * 90, sz + dx * 90))) return false;
    }
    return true;
  }

  // Dermaga dicari sekali: titik pantai terdekat yang di depannya laut lepas.
  dermaga(id) {
    let d = this.daftar.get(id);
    if (d) return d;
    const data = DERMAGA[id], c = project(data.lon, data.lat);
    const arah = Array.from({ length: 32 }, (_, k) => [Math.sin((k / 32) * Math.PI * 2), Math.cos((k / 32) * Math.PI * 2)]);
    cari: for (let r = 0; r < 6000; r += 20)
      for (let k = 0; k < 96; k++) {
        const x = c.x + Math.cos((k / 96) * Math.PI * 2) * r, z = c.z + Math.sin((k / 96) * Math.PI * 2) * r;
        if (!this.air(x, z)) continue;
        for (const [dx, dz] of arah) {
          if (!this.lepas(x, z, dx, dz)) continue;
          // Pangkal dermaga mundur sampai menginjak daratan.
          for (let mundur = 6; mundur <= 60; mundur += 3) {
            const px = x - dx * mundur, pz = z - dz * mundur;
            if (this.game.dunia.y(px, pz) <= 0.1) continue;
            d = { id, nama: data.nama, x: px, z: pz, dx, dz, rot: Math.atan2(dx, dz), panjang: mundur + 12 };
            break cari;
          }
        }
      }
    if (!d) throw new Error(`Pantai untuk ${data.nama} tidak ditemukan`);
    const { scene, dunia } = this.game;
    const jembatan = pier(Math.round(d.panjang));
    jembatan.position.set(d.x, -0.55, d.z);
    jembatan.rotation.y = d.rot;
    const papan = label(data.nama.toUpperCase(), { size: 0.7, bg: '#f4f1e6', fg: '#24140f' });
    papan.position.set(d.x, dunia.y(d.x, d.z) + 4, d.z);
    const tambat = boat(0x1f7a8c);
    tambat.position.set(d.x + d.dx * d.panjang + d.dz * 3.6, MUKA_LAUT, d.z + d.dz * d.panjang - d.dx * 3.6);
    tambat.rotation.y = d.rot;
    scene.add(jembatan, papan, tambat);
    Object.assign(d, { jembatan, papan, tambat });
    this.daftar.set(id, d);
    return d;
  }

  // Ujung dermaga: tempat perahu berangkat dan merapat.
  ujung(d, tambah = 12) {
    return { x: d.x + d.dx * (d.panjang + tambah), z: d.z + d.dz * (d.panjang + tambah) };
  }

  // Tiga titik lumba-lumba di laut depan dermaga.
  titikLumba(id) {
    const d = this.dermaga(id), o = this.ujung(d, 0);
    // Semuanya di dalam jalur yang sudah dipastikan laut.
    return [[150, -60], [250, 70], [380, 10]].map(([maju, samping]) => ({ x: o.x + d.dx * maju + d.dz * samping, z: o.z + d.dz * maju - d.dx * samping }));
  }

  lumba(pusat, waktu) {
    this.pod.forEach((m, i) => {
      m.visible = !!pusat;
      if (!pusat) return;
      const a = waktu * 0.5 + i * 1.6, r = 5 + i * 1.7, lompat = Math.sin(waktu * 2.1 + i * 1.9);
      m.position.set(pusat.x + Math.cos(a) * r, lompat * 2.1 - 1, pusat.z + Math.sin(a) * r);
      m.rotation.set(-Math.cos(waktu * 2.1 + i * 1.9) * 0.8, -a, 0, 'YXZ');
    });
  }

  // Titik aman di laut untuk memotret. Di data ketinggian, laut paling terbuka ada di utara agak
  // timur puncak (timur lautnya tertutup Pulau Panjang).
  titikPotret() {
    for (let r = 1300; r < 4000; r += 60) {
      const x = this.gunung.x + r * 0.38, z = this.gunung.z - r * 0.92;
      if ([-80, 0, 80].every((g) => this.air(x + g, z + g) && this.air(x - g, z + g))) return { x, z };
    }
    return { x: this.gunung.x + 1100, z: this.gunung.z - 2700 };
  }

  taruhPerahu(x, z, hadap) {
    const { pl, pelaku, rig } = this.game, p = pelaku.player;
    pl.perahu = true;
    pl.jalanKaki = true;
    pl.x = x;
    pl.z = z;
    pl.y = MUKA_LAUT;
    pl.yaw = hadap;
    pl.v = 0;
    p.mode = 'boat';
    p.pos.set(x, MUKA_LAUT, z);
    p.heading = hadap;
    p.stop();
    p.boatMesh.visible = true;
    rig.yaw = hadap;
    rig.snap = true;
    this.game.dunia.update(x, z, 25);
  }

  async naik(d) {
    const { state, hud } = this.game;
    let cara = 'sendiri';
    if (d.id === 'canti') {
      cara = await this.ui.choice('Nakhoda', 'Anak Krakatau sekitar 38 km dari sini. Mau diantar sampai dekat gunungnya, atau pegang kemudi sendiri?', [
        { label: 'Diantar ke dekat Anak Krakatau (±1,5 jam)', value: 'antar' }, { label: 'Kemudikan sendiri', value: 'sendiri' }, { label: 'Nanti dulu', value: null },
      ], { silent: true });
      if (!cara) return;
    }
    this.asal = d.id;
    d.tambat.visible = false;
    if (cara === 'antar') {
      const t = this.titikPotret();
      state.jam = (state.jam + 1.5) % 24;
      this.taruhPerahu(t.x, t.z, Math.atan2(this.gunung.x - t.x, this.gunung.z - t.z));
      this.game.segarkanLain();
      hud.banner('Selat Sunda', 'Nakhoda mematikan mesin besar. Sisanya kamu yang kemudikan; jangan mendarat.');
    } else {
      const u = this.ujung(d);
      this.taruhPerahu(u.x, u.z, d.rot);
      hud.toast('W/S gas, A/D belok. Merapat lagi di ujung dermaga. U kembali ke dermaga.');
    }
    this.game.save();
  }

  turun(d) {
    const { pl, pelaku, rig } = this.game, p = pelaku.player;
    pl.perahu = false;
    p.mode = 'foot';
    p.boatMesh.visible = false;
    pl.x = d.x - d.dx * 2;
    pl.z = d.z - d.dz * 2;
    pl.y = this.game.dunia.y(pl.x, pl.z);
    pl.yaw = d.rot + Math.PI;
    pl.v = 0;
    p.pos.set(pl.x, pl.y, pl.z);
    p.heading = pl.yaw;
    p.stop();
    d.tambat.visible = true;
    rig.yaw = pl.yaw;
    rig.snap = true;
    this.asal = null;
    this.game.save();
  }

  // Kembali ke dermaga keberangkatan (U, atau diantar nakhoda).
  pulang(lama = 0) {
    const { state, hud } = this.game;
    const d = this.dermaga(this.asal || 'canti');
    state.jam = (state.jam + lama) % 24;
    this.turun(d);
    this.game.dunia.update(this.game.pl.x, this.game.pl.z, 25);
    this.game.segarkanLain();
    hud.toast(`Kembali ke ${d.nama}.`);
  }

  // Pindah tempat dari luar membatalkan pelayaran.
  reset() {
    const { pl, pelaku } = this.game;
    if (!pl.perahu) return;
    pl.perahu = false;
    pelaku.player.boatMesh.visible = false;
    for (const d of this.daftar.values()) d.tambat.visible = true;
    this.asal = null;
  }

  // Posisi yang disimpan selama berlayar: di dermaga, supaya memuat ulang tidak mulai di laut.
  posisiSimpan() {
    const d = this.dermaga(this.asal || 'canti');
    return { x: d.x - d.dx * 2, z: d.z - d.dz * 2 };
  }

  kemudi(dt, input) {
    const { pl, pelaku, state } = this.game, p = pelaku.player;
    const ox = pl.x, oz = pl.z;
    p.updateBoat(dt, input, input.axis());
    p.pos.y = MUKA_LAUT;
    pelaku.salin();
    pl.v = p.speed;
    pl.road = null;
    pl.padat = 0;
    pl.kondisiJalan = null;
    state.tempuh += Math.hypot(pl.x - ox, pl.z - oz);
  }

  aksi() {
    const { pl, kendaraan, hud } = this.game;
    if (pl.perahu) {
      for (const d of this.daftar.values())
        if (jarak(this.ujung(d), pl) < 20) return [['E', `Merapat di ${d.nama}`, () => this.turun(d)]];
      if (jarak(this.gunung, pl) < 4000 && this.asal === 'canti') return [['E', 'Diantar pulang ke Dermaga Canti (±1,5 jam)', () => this.pulang(1.5)]];
      return [];
    }
    if (kendaraan.dipakai) return [];
    for (const d of this.daftar.values()) {
      if (Math.min(jarak(d, pl), jarak(this.ujung(d, 0), pl)) > 16) continue;
      return pl.jalanKaki ? [['E', `Naik perahu di ${d.nama}`, () => this.naik(d)]] : [['E', 'Perahu: turun dari motor dulu (F)', () => hud.toast('Parkir dulu, tekan F untuk turun.')]];
    }
    return [];
  }

  update(dt) {
    const { pl } = this.game;
    this.t += dt;
    // Dermaga dibuat begitu pemain mendekati daerahnya.
    for (const id in DERMAGA) if (!this.daftar.has(id) && jarak(project(DERMAGA[id].lon, DERMAGA[id].lat), pl) < 3000) this.dermaga(id);
    const dekat = jarak(this.gunung, pl) < 7000;
    this.asap.forEach((m, i) => {
      m.visible = dekat;
      if (!dekat) return;
      const u = (this.t * 0.05 + i / this.asap.length) % 1;
      m.position.set(this.gunung.x + u * u * 150, this.game.dunia.y(this.gunung.x, this.gunung.z) + 10 + u * 220, this.gunung.z + Math.sin(i * 2.4) * 18 * u);
      m.scale.setScalar(12 + u * 55);
    });
  }

  // Foto dari layar permainan.
  jepret() {
    const { renderer, scene, camera } = this.game;
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/jpeg', 0.75);
  }

  polaroid(src, judul) {
    const el = document.querySelector('#polaroid');
    el.replaceChildren(h('img', { src, alt: judul }), h('span', {}, judul));
    el.classList.remove('play');
    void el.offsetWidth;
    el.classList.add('play');
  }
}
