// Kejadian jalanan seperti mode cerita: suara saat dibuntuti begal, bantuan warga dan pos ronda,
// konvoi, orang minta tumpangan, posko tambal jalan, sapi menyeberang, truk amblas, dan tukang parkir.
import * as THREE from 'three';
import { person, animatePerson, sit, motorbike, cow, truck, box, cyl, cone, group, bake } from '../world/models.js';
import { label } from '../world/landmarks.js';
import { PARKING_LINES } from '../game/content.js';
import { DIFFICULTY } from '../game/modes.js';
import { isNight } from '../game/street-rules.js';
import * as S from '../game/talk-street.js';
import * as T from '../game/talk.js';
import { angleDamp, damp } from '../core/math.js';
import { KELAS, DESA, PADAT, kondisi } from './aturan.js';
import { calon, COCOK, PETAK_KEJADIAN } from './jalanan-aturan.js';
import { rupiah } from './spbu.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Jalanan {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.petak = new Map(); // kunci -> daftar kejadian di petak itu
    this.aktif = [];
    this.pusat = '';
    this.waktu = 0;
    this.konvoi = 0;
    this.jedaKlakson = 0;
    this.jedaAsing = 60;
    this.jedaParkir = 60;
    this.jedaUcap = 0;
    this.asing = null;
    this.sibuk = false;
    this.pengawal = [0x2f6b3a, 0x8a5a2a].map((warna, k) => {
      const g = new THREE.Group();
      const orang = person({ shirt: warna, pants: 0x14161a, hat: k ? 'peci' : 'helm' });
      orang.position.set(0, 0.24, -0.24);
      sit(orang);
      g.add(motorbike(k ? 0x1f8a5b : 0x2563c9), orang);
      g.visible = false;
      game.scene.add(g);
      return g;
    });
  }

  ucap(siapa, kalimat, tulis = true) {
    if (siapa === 'Kamu') this.game.partner = this.game.pelaku.player.model;
    this.game.voice.say(siapa, kalimat);
    if (tulis) this.ui.toast(siapa === 'Kamu' ? `"${kalimat}"` : `${siapa}: "${kalimat}"`);
  }

  // ---------- Isi petak ----------
  isi(i, j) {
    const kunci = `${i},${j}`;
    let daftar = this.petak.get(kunci);
    if (daftar) return daftar;
    const { peta } = this.game;
    daftar = [];
    for (const { jenis, titik } of calon(i, j)) {
      for (const p of titik) {
        const jalan = peta.nearest(p.x, p.z, 220, (c) => c >= 2 && c <= 5);
        if (!jalan || !COCOK[jenis](jalan, peta.densityAt(jalan.x, jalan.z), kondisi(jalan.id, jalan.along, jalan.cls, jalan.unpaved))) continue;
        if (daftar.some((d) => jarak(d, jalan) < 120)) continue;
        daftar.push({ jenis, x: jalan.x, z: jalan.z, yaw: jalan.yaw, lebar: KELAS[jalan.cls].half, mesh: null, beres: false });
        break;
      }
    }
    this.petak.set(kunci, daftar);
    return daftar;
  }

  // Titik di samping jalan: `samping` meter dari sumbu, `maju` meter searah jalan.
  samping(d, samping, maju = 0) {
    const s = Math.sin(d.yaw), c = Math.cos(d.yaw);
    return { x: d.x + s * maju + c * samping, z: d.z + c * maju - s * samping };
  }

  taruh(mesh, di, hadap = 0, naik = 0) {
    mesh.position.set(di.x, this.game.dunia.y(di.x, di.z) + naik, di.z);
    mesh.rotation.y = hadap;
    return mesh;
  }

  bangun(d) {
    const g = new THREE.Group();
    d.orang = [];
    if (d.jenis === 'ronda') {
      const di = this.samping(d, d.lebar + 3.2);
      const pos = group(box(3, 0.25, 2.4, 0x8a5a34, 0, 0.6, 0), box(3, 0.9, 0.12, 0x7a4a2a, 0, 1.15, -1.15),
        ...[-1.35, 1.35].flatMap((x) => [-1.05, 1.05].map((z) => cyl(0.09, 0.09, 2.7, 0x5c3d24, x, 1.35, z))),
        cyl(0.14, 0.14, 0.9, 0x6b4a22, 1.75, 1.7, 1.05), cyl(0.04, 0.04, 2.2, 0x5c3d24, 1.75, 1.1, 1.05));
      const atap = cone(2.7, 1.2, 0x8a2f24, 0, 3.2, 0, 4);
      atap.rotation.y = Math.PI / 4;
      pos.add(atap);
      const mesh = bake(pos);
      const papan = label('POS RONDA', { size: 0.34, bg: '#f4f1e6', fg: '#24140f' });
      papan.position.y = 4.35;
      mesh.add(papan);
      g.add(this.taruh(mesh, di, d.yaw - Math.PI / 2));
      for (const k of [-1, 1]) {
        const orang = person({ shirt: k < 0 ? 0x3a4a5a : 0x6a4a2a, hat: 'peci', sarong: 0x3a2d5a });
        g.add(this.taruh(orang, this.samping(d, d.lebar + 1.7, k * 1.2), d.yaw - Math.PI / 2, 0.05));
        d.orang.push(orang);
      }
      d.titik = this.samping(d, d.lebar + 1.4);
    } else if (d.jenis === 'posko') {
      const meja = bake(group(box(1.8, 0.1, 0.8, 0x8a5a34, 0, 1.05, 0), cyl(0.07, 0.07, 1, 0x5c3d24, -0.8, 0.5, 0),
        cyl(0.07, 0.07, 1, 0x5c3d24, 0.8, 0.5, 0), box(0.55, 0.45, 0.4, 0xc49a5c, 0, 1.33, 0),
        cyl(0.3, 0.24, 0.5, 0x2f5f9a, 1.5, 0.25, 0.4), box(1.1, 0.35, 0.8, 0x8d8375, -1.7, 0.17, 0.2)));
      const papan = label('POSKO TAMBAL JALAN SWADAYA', { size: 0.3, bg: '#f4f1e6', fg: '#24140f' });
      papan.position.y = 3.1;
      meja.add(papan);
      g.add(this.taruh(meja, this.samping(d, d.lebar + 1.7), d.yaw - Math.PI / 2));
      for (const k of [-1, 1]) {
        const orang = person({ shirt: k > 0 ? 0xe76f51 : 0x2a9d8f, hat: k > 0 ? 'kerudung' : 'caping' });
        g.add(this.taruh(orang, this.samping(d, d.lebar + 0.9, k * 1.6), d.yaw - Math.PI / 2, 0.05));
        d.orang.push(orang);
      }
      d.titik = this.samping(d, d.lebar + 0.6);
    } else if (d.jenis === 'sapi') {
      d.sapi = [0xb98a5a, 0xded3c0, 0x5a4034].map((warna, k) => {
        const mesh = cow(warna);
        g.add(mesh);
        return { mesh, maju: (k - 1) * 3.2, off: -d.lebar - 3 - k * 3.5, arah: 1, tunggu: Math.random() * 5 };
      });
    } else if (d.jenis === 'truk') {
      const di = this.samping(d, d.lebar - 0.4);
      const mesh = truck('singkong', 0xc8322b);
      this.taruh(mesh, di, d.yaw, -0.25);
      mesh.rotation.set(0, d.yaw, 0.13, 'YXZ');
      const papan = label('TRUK AMBLAS, LEWAT PELAN', { size: 0.45, bg: '#f2b928', fg: '#24140f' });
      papan.position.y = 6.2;
      mesh.add(papan);
      g.add(mesh);
      d.titik = di;
      d.badan = [-2.4, 0, 2.4].map((m) => ({ x: di.x + Math.sin(d.yaw) * m, z: di.z + Math.cos(d.yaw) * m, r: 1.3 }));
    }
    this.game.scene.add(g);
    d.mesh = g;
  }

  lepas(d) {
    if (!d.mesh) return;
    this.game.scene.remove(d.mesh);
    d.mesh = null;
  }

  atur() {
    const { pl } = this.game;
    const ci = Math.floor(pl.x / PETAK_KEJADIAN), cj = Math.floor(pl.z / PETAK_KEJADIAN);
    if (`${ci},${cj}` === this.pusat) return;
    this.pusat = `${ci},${cj}`;
    const baru = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) baru.push(...this.isi(ci + a, cj + b));
    for (const d of this.aktif) if (!baru.includes(d)) this.lepas(d);
    this.aktif = baru;
  }

  segarkan() {
    this.pusat = '';
    this.konvoi = 0;
    this.hapusAsing();
  }

  posDekat(radius) {
    const { pl } = this.game;
    return this.aktif.find((d) => d.jenis === 'ronda' && jarak(d, pl) < radius);
  }

  // ---------- Begal ----------
  // true kalau begal tidak boleh muncul sekarang.
  aman() {
    const run = this.game.cerita?.run;
    return this.game.state.settings?.begal === false || this.konvoi > 0 || !!this.game.cerita?.pesta || run?.quest.type === 'escort' || run?.sisa != null || !!this.posDekat(60);
  }

  begalMulai() {
    this.ucap('Kamu', S.BEGAL_WARNING, false);
    this.game.audio.play('warning');
  }

  begalLolos(cara) {
    const { audio } = this.game;
    if (cara === 'warga') {
      audio.play('kentongan');
      this.ucap('Ketua Ronda', pick(S.RONDA_RESCUE));
    } else {
      audio.play('ok');
      this.ucap('Kamu', S.BEGAL_LOST);
    }
  }

  // Klakson saat dibuntuti: warga terdekat keluar, atau pengejar ragu sebentar.
  klakson() {
    const { pl, misi, dunia, pelaku } = this.game, k = misi.kejar;
    if (!k || k.waktu < 3 || this.jedaKlakson > 0) return;
    this.jedaKlakson = 6;
    const adaWarga = this.posDekat(75) || dunia.around(pl.x, pl.z).some((c) => c.houses.some((h) => Math.abs(h.x - pl.x) < 45 && Math.abs(h.z - pl.z) < 45 && jarak(h, pl) < 45));
    if (adaWarga) {
      misi.selesaiKejar();
      this.game.hud.banner('Selamat!', 'Warga keluar, para pengejar kabur.');
      return this.begalLolos('warga');
    }
    k.tahan = 1.4 * (pelaku.mods?.honkHoldMul ?? 1);
    this.ui.toast('Klakson panjang! Mereka ragu sebentar. Terus cari permukiman.');
  }

  async mampir() {
    const { state, audio, hud, misi } = this.game;
    const malamIni = isNight(state.jam);
    const apa = await this.ui.choice('Ketua Ronda', malamIni ? S.RONDA_NIGHT : S.RONDA_DAY, malamIni ? [
      { label: 'Numpang tunggu sampai pagi', value: 'pagi' }, { label: 'Minta teman konvoi', value: 'konvoi' }, { label: 'Lanjut sendiri', value: null },
    ] : [{ label: 'Ada tips aman, Pak?', value: 'tips' }, { label: 'Pamit', value: null }]);
    if (apa === 'pagi') {
      state.jam = 6.2;
      misi.jeda = Math.max(misi.jeda, 60);
      audio.play('ok');
      hud.banner('Pagi, Aman', 'Kopi pos ronda memang tidak ada lawan.');
    } else if (apa === 'konvoi') {
      this.konvoi = 100;
      this.ucap('Ketua Ronda', S.CONVOY_START);
    } else if (apa === 'tips') await this.ui.dialog([['Ketua Ronda', S.RONDA_TIPS]]);
    this.game.save();
  }

  gerakKonvoi(dt) {
    const { pl, dunia } = this.game;
    const ada = this.konvoi > 0;
    if (ada) this.konvoi -= dt;
    this.pengawal.forEach((m, k) => {
      if (this.konvoi <= 0 || pl.jalanKaki) return (m.visible = false);
      const s = Math.sin(pl.yaw), c = Math.cos(pl.yaw), sisi = k ? 1.5 : -1.5, mundur = 4.5 + k * 1.6;
      const x = pl.x - s * mundur + c * sisi, z = pl.z - c * mundur - s * sisi;
      if (!m.visible || Math.hypot(m.position.x - x, m.position.z - z) > 30) m.position.set(x, 0, z);
      m.visible = true;
      m.position.set(damp(m.position.x, x, 5, dt), 0, damp(m.position.z, z, 5, dt));
      m.position.y = dunia.y(m.position.x, m.position.z) + 0.2;
      m.rotation.y = angleDamp(m.rotation.y, pl.yaw, 8, dt);
    });
    if (ada && this.konvoi <= 0) this.ucap('Ketua Ronda', S.CONVOY_END);
  }

  // ---------- Orang minta tumpangan di jalan sepi ----------
  hapusAsing() {
    if (!this.asing) return;
    this.game.scene.remove(this.asing.mesh);
    this.asing = null;
  }

  munculkanAsing() {
    const { pl, peta, dunia, scene } = this.game;
    const x = pl.x + Math.sin(pl.yaw) * 150, z = pl.z + Math.cos(pl.yaw) * 150;
    const jalan = peta.nearest(x, z, 18, (c) => c >= 2 && c <= 5);
    if (!jalan || peta.densityAt(jalan.x, jalan.z) > DESA) return;
    const sisi = KELAS[jalan.cls].half + 1;
    const titik = { x: jalan.x + Math.cos(jalan.yaw) * sisi, z: jalan.z - Math.sin(jalan.yaw) * sisi };
    const mesh = person({ shirt: 0x4a4f5a, hat: null });
    mesh.position.set(titik.x, dunia.y(titik.x, titik.z), titik.z);
    scene.add(mesh);
    this.asing = { ...titik, mesh, dipanggil: false, terdekat: Infinity, ditanya: false };
    this.jedaAsing = 210;
  }

  gerakAsing(dt) {
    const { pl, state, misi, kendaraan, cerita } = this.game;
    this.jedaAsing -= dt;
    const a = this.asing;
    if (!a) {
      const boleh = this.jedaAsing <= 0 && !this.aman() && !misi.kejar && !misi.curi && misi.jeda <= 0 && !cerita.run && cerita.data.stage !== 'intro'
        && isNight(state.jam) && !pl.jalanKaki && !kendaraan.dipakai && Math.abs(pl.v) > 9 && pl.padat <= DESA && !!pl.road;
      if (!boleh) return;
      this.jedaAsing = 20;
      if (Math.random() < 0.35) this.munculkanAsing();
      return;
    }
    const d = jarak(a, pl);
    a.terdekat = Math.min(a.terdekat, d);
    a.mesh.rotation.y = angleDamp(a.mesh.rotation.y, Math.atan2(pl.x - a.x, pl.z - a.z), 6, dt);
    animatePerson(a.mesh, dt, 0);
    a.mesh.userData.arms[0].rotation.z = -2.2 + Math.sin(this.waktu * 6) * 0.4; // melambai
    if (!a.dipanggil && d < 38) {
      a.dipanggil = true;
      this.ucap('Orang Asing', S.STRANGER_CALL);
    }
    if (!a.ditanya && d < 7 && Math.abs(pl.v) < 3 && !this.ui.busy) {
      a.ditanya = true;
      this.tanyaTumpangan();
    } else if (d > 220 || (a.terdekat < 40 && d > 80)) {
      if (a.terdekat < 30 && !a.ditanya) this.ui.toast('Kamu memilih terus melaju. Di jalan sepi malam hari, itu keputusan aman. Kalau ada yang butuh bantuan, kabari pos ronda.', 'good');
      this.hapusAsing();
    }
  }

  async tanyaTumpangan() {
    const { misi } = this.game;
    this.game.partner = this.asing.mesh;
    const mau = await this.ui.choice('Orang Asing', S.STRANGER_ASK, [{ label: 'Boleh, naik', value: true }, { label: 'Maaf, saya kabari pos ronda saja', value: false }]);
    if (mau !== true) return this.ui.toast('Kamu menolak dengan sopan. Gas pelan, tetap waspada.', 'good');
    this.hapusAsing();
    misi.mulaiKejar(30, { diam: true });
    this.ucap('Kamu', S.STRANGER_TRAP);
  }

  // ---------- Posko, sapi, truk ----------
  async sumbang(d) {
    const { state, audio, hud } = this.game;
    this.game.partner = d.orang[1];
    const nilai = await this.ui.choice('Warga Posko', S.POSKO_ASK, [{ label: 'Sumbang Rp5.000', value: 5000 }, { label: 'Sumbang Rp10.000', value: 10000 }, { label: 'Lain kali, ya', value: 0 }], { as: 'Warga Ibu' });
    if (!nilai) return;
    if (state.uang < nilai) return hud.toast('Uangmu tidak cukup. Doa juga diterima.');
    state.uang -= nilai;
    state.donasi = (state.donasi || 0) + nilai;
    d.beres = true;
    audio.play('coin');
    this.game.save();
    await this.ui.dialog([['Warga Posko', S.POSKO_THANKS, 'Warga Ibu']]);
    this.ui.toast(`Total sumbanganmu untuk jalan: ${rupiah(state.donasi)}`, 'good');
  }

  gerakSapi(d, dt) {
    const { pl, dunia, tabrak } = this.game, batas = d.lebar + 4;
    for (const c of d.sapi) {
      if ((c.tunggu -= dt) <= 0) {
        c.off += c.arah * 1.1 * dt;
        if (Math.abs(c.off) > batas) {
          c.arah = -Math.sign(c.off);
          c.off = Math.sign(c.off) * batas;
          c.tunggu = 3 + Math.random() * 9;
        }
      }
      // Menyeberang tegak lurus jalan.
      const di = this.samping(d, c.off, c.maju);
      c.mesh.position.set(di.x, dunia.y(di.x, di.z) + 0.2, di.z);
      c.mesh.rotation.y = d.yaw + (c.arah > 0 ? Math.PI / 2 : -Math.PI / 2);
      const dx = pl.x - di.x, dz = pl.z - di.z, jauh = Math.hypot(dx, dz), min = pl.jalanKaki ? 1 : 1.3;
      if (pl.perahu || jauh >= min || jauh < 0.01) continue;
      pl.x = di.x + (dx / jauh) * min;
      pl.z = di.z + (dz / jauh) * min;
      const keras = Math.abs(pl.v);
      if (!pl.jalanKaki && keras > 3) {
        tabrak(keras, 'sapi');
        pl.v *= 0.2;
        c.tunggu = 4;
        if (this.jedaUcap <= 0) (this.ucap('Kamu', S.COW_BUMP), (this.jedaUcap = 9));
      }
    }
  }

  gerakTruk(d) {
    const { pl, tabrak } = this.game;
    if (!d.beres && jarak(d.titik, pl) < 28 && !this.ui.busy) {
      d.beres = true;
      this.ucap('Warga', S.STUCK_TRUCK);
    }
    for (const b of d.badan) {
      const dx = pl.x - b.x, dz = pl.z - b.z, jauh = Math.hypot(dx, dz), min = b.r + (pl.jalanKaki ? 0.35 : 0.45);
      if (jauh >= min || jauh < 0.01) continue;
      pl.x = b.x + (dx / jauh) * min;
      pl.z = b.z + (dz / jauh) * min;
      if (!pl.jalanKaki) (tabrak(Math.abs(pl.v), 'truk amblas'), (pl.v *= 0.2));
    }
  }

  // ---------- Tukang parkir ----------
  // Dipanggil setelah turun dari kendaraan.
  turun() {
    const { pl, misi } = this.game;
    if (this.jedaParkir > 0 || (pl.padat ?? 0) < PADAT || misi.kejar || misi.curi || Math.random() >= 0.45) return;
    this.jedaParkir = 150;
    setTimeout(() => !this.ui.busy && !this.game.obrolan.sibuk && this.parkir(), 700);
  }

  async parkir() {
    const { pl, state, audio, scene, dunia } = this.game;
    const orang = person({ shirt: 0xe8761f, pants: 0x20242c, hat: 'caping' });
    const x = pl.x - Math.cos(pl.yaw) * 1.8, z = pl.z + Math.sin(pl.yaw) * 1.8;
    orang.position.set(x, dunia.y(x, z) + 0.05, z);
    orang.rotation.y = Math.atan2(pl.x - x, pl.z - z);
    scene.add(orang);
    this.game.partner = orang;
    audio.play('whistle');
    const bayar = await this.ui.choice('Bang Parkir', pick(PARKING_LINES), [{ label: 'Bayar Rp2.000', value: true }, { label: '"Cuma sebentar, Bang"', value: false }]);
    if (bayar && state.uang >= 2000) {
      state.uang -= 2000;
      audio.play('coin');
      this.ui.toast('Bang Parkir tersenyum, lalu menghilang. Karcisnya tidak pernah ada.');
    } else this.ui.toast('"Iya deh, sebentar." Sebentar versi dia: selamanya diingat.');
    this.game.save();
    setTimeout(() => scene.remove(orang), 2500);
  }

  // Celetukan Si Jalu setelah benturan, sama dengan mode cerita.
  kaget(apa, keras) {
    if (this.jedaUcap > 0) return;
    const daftar = apa === 'lubang' ? (keras > 12 ? T.BUMP_LINES : null) : apa === 'sapi' ? null : keras > 8 ? T.CRASH_LINES : keras > 3.5 ? T.SOFT_BUMP_LINES : null;
    if (!daftar) return;
    this.jedaUcap = 9;
    this.ucap('Kamu', pick(daftar));
  }

  update(dt) {
    this.waktu += dt;
    this.jedaKlakson -= dt;
    this.jedaParkir -= dt;
    this.jedaUcap -= dt;
    this.atur();
    const { pl } = this.game;
    for (const d of this.aktif) {
      const dekat = jarak(d, pl) < 300;
      if (!dekat) {
        this.lepas(d);
        continue;
      }
      if (!d.mesh) this.bangun(d);
      for (const o of d.orang) animatePerson(o, dt, 0);
      if (d.sapi) this.gerakSapi(d, dt);
      if (d.badan) this.gerakTruk(d);
    }
    this.gerakKonvoi(dt);
    this.gerakAsing(dt);
  }

  aksi() {
    const { pl, misi, kendaraan } = this.game;
    if (pl.perahu || misi.kejar || misi.curi || kendaraan.kejar || Math.abs(pl.v) > 4) return [];
    for (const d of this.aktif) {
      if (!d.mesh || !d.titik) continue;
      if (d.jenis === 'ronda' && jarak(d.titik, pl) < 6) return [['E', 'Mampir pos ronda', () => this.mampir()]];
      if (d.jenis === 'posko' && !d.beres && jarak(d.titik, pl) < 6) return [['E', 'Posko tambal jalan', () => this.sumbang(d)]];
    }
    return [];
  }
}
