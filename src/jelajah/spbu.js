// Isi bensin seperti mode cerita: petugas SPBU menghampiri, motor warga antre, eceran di warung,
// dialog bersuara, utang kalau uang kurang, dan antaran bensin saat mogok.
import { person, animatePerson, sit, motorbike } from '../world/models.js';
import { label } from '../world/landmarks.js';
import { SPBU, spbuCrew, spbuGap, toWorld } from '../game/home-rules.js';
import { BENSIN, priced } from '../game/street-rules.js';
import { DIFFICULTY } from '../game/modes.js';
import * as S from '../game/talk-street.js';
import { PUMP_CALL, PUMP_DONE, RIDER_CALL, RIDER_QUEUE } from '../game/talk-home.js';
import { angleDamp } from '../core/math.js';

const SERAGAM = { shirt: 0xd8262c, pants: 0x22262e, hat: null, sarong: null };
const WARNA_MOTOR = [0xc8322b, 0x2563c9, 0x1b1b1f, 0xe8e8e8, 0x1f8a5b];
const LANTAI = 0.08; // tinggi pelataran SPBU di atas titik bangunan
const acak = (list) => list[Math.floor(Math.random() * list.length)];
const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const rupiah = (n) => 'Rp' + n.toLocaleString('id-ID');
export const tarif = (nama) => ({ ...BENSIN[nama], price: priced(BENSIN[nama].price, DIFFICULTY.menengah.price) });

// Titik berhenti untuk mengisi: sedikit di depan bangunan, sama dengan mode cerita.
export function titikIsi(service) {
  const { x, z, rot } = service.bangunan;
  const depan = service.type === 'spbu' ? 3.5 : 4.5;
  return { x: x + Math.sin(rot) * depan, z: z + Math.cos(rot) * depan, radius: service.type === 'spbu' ? 8 : 5 };
}

// Gelembung ucapan yang mengikuti orangnya.
const ikut = (mesh) => ({ get x() { return mesh.position.x; }, get z() { return mesh.position.z; } });

export class Bensin {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.pos = new Map(); // service -> petugas dan motor antre di SPBU itu
    this.sibuk = false; // sedang melayani pemain
    this.sudahMenipis = false;
    this.sudahHabis = false;
  }

  orang(look, nama) {
    const mesh = person(look);
    if (nama) {
      const tag = label(nama, { size: 0.36, bg: '#24140f' });
      tag.position.y = 3.1;
      mesh.add(tag);
    }
    this.game.scene.add(mesh);
    return { mesh, laju: 0, sibuk: false, melayani: false };
  }

  bangun(service) {
    const kulit = [0xc98e62, 0xb57a52, 0xd9a077];
    const petugas = SPBU.pumps.map((pompa, k) => {
      const a = this.orang({ ...SERAGAM, skin: kulit[k], hair: 0x1c1512 }, 'Petugas SPBU');
      Object.assign(a, { pompa, jaga: [pompa + 0.8, SPBU.post], nomor: k });
      return a;
    });
    const kasir = this.orang({ ...SERAGAM, skin: kulit[1], hat: 'kerudung' }, 'Kasir SPBU');
    const motor = motorbike(WARNA_MOTOR[Math.abs(Math.round(service.bangunan.x)) % WARNA_MOTOR.length]);
    const pengendara = person({ shirt: 0x3a4a5a, hat: 'helm' });
    pengendara.position.set(0, 0.24, -0.24);
    sit(pengendara);
    const mesh = motor;
    mesh.add(pengendara);
    mesh.visible = false;
    this.game.scene.add(mesh);
    return { service, petugas, kasir, motor: { mesh, tahap: 'kosong', t: 2 + Math.random() * 5, x: 0, siapa: null, antre: false }, disapa: false };
  }

  buang(site) {
    for (const a of [...site.petugas, site.kasir]) this.game.scene.remove(a.mesh);
    this.game.scene.remove(site.motor.mesh);
  }

  reset() {
    for (const site of this.pos.values()) this.buang(site);
    this.pos.clear();
  }

  letak(site, lx, lz) {
    const it = site.service.bangunan, p = toWorld(it, lx, lz);
    return { x: p.x, y: it.y + LANTAI, z: p.z };
  }

  jalan(a, tujuan, dt) {
    const m = a.mesh.position;
    if (!a.siap) (m.set(tujuan.x, tujuan.y, tujuan.z), (a.siap = true));
    const dx = tujuan.x - m.x, dz = tujuan.z - m.z, d = Math.hypot(dx, dz);
    if (d < 0.08) return ((a.laju = 0), true);
    const s = Math.min(2.2, d / dt);
    m.x += (dx / d) * s * dt;
    m.z += (dz / d) * s * dt;
    m.y = tujuan.y;
    a.laju = s;
    a.mesh.rotation.y = angleDamp(a.mesh.rotation.y, Math.atan2(dx, dz), 9, dt);
    return false;
  }

  // Petugas dan motor antre hanya dihidupkan di SPBU yang dekat.
  update(dt) {
    const { pl, dunia, state, warga } = this.game;
    const dekat = new Set();
    for (const chunk of dunia.around(pl.x, pl.z))
      for (const s of chunk.services) if (s.type === 'spbu' && jarak(s.bangunan, pl) < 110) dekat.add(s);
    for (const [s, site] of this.pos) if (!dekat.has(s)) (this.buang(site), this.pos.delete(s));
    for (const s of dekat) {
      if (!this.pos.has(s)) this.pos.set(s, this.bangun(s));
      this.hidupkan(this.pos.get(s), dt, state.jam, warga);
    }
  }

  hidupkan(site, dt, jam, warga) {
    const { pl } = this.game, it = site.service.bangunan;
    const jaga = spbuCrew(jam);
    const bertugas = (a) => (jaga === 1 ? a.nomor === 1 : true);
    // Pemain datang naik motor: petugas terdekat menghampiri.
    const tengah = toWorld(it, 1, SPBU.lane);
    const mampir = !pl.jalanKaki && jarak(tengah, pl) < 11 && Math.abs(pl.v) < 3;
    if (!mampir && jarak(tengah, pl) > 16) site.disapa = false;
    let pelayan = null;
    if (mampir)
      for (const a of site.petugas)
        if (bertugas(a) && !a.sibuk && (!pelayan || jarak(a.mesh.position, pl) < jarak(pelayan.mesh.position, pl))) pelayan = a;
    site.pelayan = pelayan;
    for (const a of site.petugas) {
      a.mesh.visible = bertugas(a);
      if (!a.mesh.visible) continue;
      let tujuan = this.letak(site, ...a.jaga), hadap = it.rot;
      if (a === pelayan || a.melayani) {
        const samping = toWorld(it, 0, -1.1);
        tujuan = { x: pl.x + samping.x - it.x, y: it.y + LANTAI, z: pl.z + samping.z - it.z };
        hadap = Math.atan2(pl.x - a.mesh.position.x, pl.z - a.mesh.position.z);
        if (!site.disapa && jarak(a.mesh.position, pl) < 3) {
          site.disapa = true;
          warga.ucap(ikut(a.mesh), acak(PUMP_CALL));
        }
      } else if (a.sibuk) tujuan = this.letak(site, a.pompa + 0.25, 1.35);
      else if (jarak(a.mesh.position, pl) < 7) hadap = Math.atan2(pl.x - a.mesh.position.x, pl.z - a.mesh.position.z);
      const sampai = this.jalan(a, tujuan, dt);
      if (sampai) a.mesh.rotation.y = angleDamp(a.mesh.rotation.y, hadap, 5, dt);
      animatePerson(a.mesh, dt, a.laju);
      if ((a.sibuk || a.melayani) && sampai) a.mesh.userData.arms[1].rotation.x = -1.25; // memegang selang
    }
    const kasir = site.kasir;
    if (!kasir.siap) this.jalan(kasir, this.letak(site, ...SPBU.cashier), dt);
    kasir.mesh.rotation.y = angleDamp(kasir.mesh.rotation.y, jarak(kasir.mesh.position, pl) < 7 ? Math.atan2(pl.x - kasir.mesh.position.x, pl.z - kasir.mesh.position.z) : it.rot, 5, dt);
    animatePerson(kasir.mesh, dt, 0);
    this.motorAntre(site, dt, jam, warga, bertugas);
  }

  // Motor warga keluar-masuk SPBU, berhenti sopan kalau jalurnya dipakai pemain.
  motorAntre(site, dt, jam, warga, bertugas) {
    const b = site.motor, { pl } = this.game, it = site.service.bangunan;
    b.t -= dt;
    if (b.tahap === 'kosong') {
      b.mesh.visible = false;
      if (b.t > 0) return;
      const bebas = site.petugas.filter((a) => bertugas(a) && a !== site.pelayan && !a.sibuk && !a.melayani);
      if (!bebas.length) return void (b.t = 3);
      b.siapa = acak(bebas);
      Object.assign(b, { x: b.siapa.pompa - SPBU.wing, tahap: 'masuk', antre: false });
      b.mesh.visible = true;
    }
    const henti = b.siapa.pompa - 0.35;
    const terhalang = jarak(toWorld(it, b.x + 1.8, SPBU.lane), pl) < 2.6;
    if (b.tahap === 'masuk') {
      if (terhalang) {
        if (!b.antre) (warga.ucap(ikut(b.mesh), acak(RIDER_QUEUE)), (b.antre = true));
      } else {
        b.antre = false;
        const sisa = henti - b.x;
        b.x += Math.min(sisa, Math.max(1.2, Math.min(6, sisa * 1.4)) * dt);
        if (sisa < 0.02) {
          Object.assign(b, { tahap: 'isi', t: 6 + Math.random() * 4 });
          b.siapa.sibuk = true;
          warga.ucap(ikut(b.mesh), acak(RIDER_CALL));
        }
      }
    } else if (b.tahap === 'isi') {
      if (b.t <= 0) {
        b.tahap = 'keluar';
        b.siapa.sibuk = false;
        warga.ucap(ikut(b.siapa.mesh), acak(PUMP_DONE));
      }
    } else if (!terhalang) {
      b.x += Math.min(7, 1.5 + (b.x - henti) * 1.2) * dt;
      if (b.x > b.siapa.pompa + SPBU.wing) Object.assign(b, { tahap: 'kosong', t: spbuGap(jam) * (0.6 + Math.random() * 0.8) });
    }
    const at = toWorld(it, b.x, SPBU.lane);
    b.mesh.position.set(at.x, it.y + LANTAI, at.z);
    b.mesh.rotation.y = it.rot + Math.PI / 2;
  }

  // Pilihan mengisi untuk tombol E, atau null.
  aksi(services) {
    const { pl, state } = this.game;
    const badan = this.game.pelaku.player.spec;
    if (this.sibuk || pl.jalanKaki || !badan.fuel || Math.abs(pl.v) > 4 || this.game.tangki > 92) return null;
    for (const s of services) {
      if (s.type !== 'spbu' && s.type !== 'warung') continue;
      const t = titikIsi(s);
      if (jarak(t, pl) >= t.radius) continue;
      const harga = rupiah(tarif(s.type === 'spbu' ? 'spbu' : 'eceran').price);
      return ['E', s.type === 'spbu' ? `Isi penuh di SPBU (${harga})` : `Beli bensin eceran (${harga})`, () => this.isi(s)];
    }
    return null;
  }

  async isi(service) {
    const { state, pl, hud, audio } = this.game, spbu = service.type === 'spbu';
    let jenis = tarif(spbu ? 'spbu' : 'eceran'), utang = false;
    if (state.uang < jenis.price) {
      if (this.game.tangki > 15) return hud.toast(`Uangmu kurang. Butuh ${rupiah(jenis.price)}.`, 'bad');
      jenis = tarif('utang');
      utang = true;
    }
    this.sibuk = true;
    pl.v = 0;
    const suara = spbu ? 'Petugas SPBU' : 'Penjual Bensin';
    const pelayan = this.pos.get(service)?.pelayan || null;
    if (pelayan) pelayan.melayani = true;
    // Di warung, penjaganya sendiri yang menuangkan, seperti di mode cerita.
    const warung = spbu ? null : this.game.usaha.prepareRefuel('eceran');
    try {
      const kalimat = utang ? S.FUEL_DEBT : acak(spbu ? S.SPBU_LINES : S.ECERAN_LINES);
      this.game.partner = pelayan?.mesh || warung?.actor.mesh || null;
      await this.ui.dialog([[warung?.name ?? suara, kalimat, suara]]);
      state.uang -= jenis.price;
      this.game.tangki = Math.min(100, this.game.tangki + jenis.fill);
      audio.play('coin');
      hud.toast(jenis.price ? `Bensin diisi: -${rupiah(jenis.price)} (sekarang ${Math.round(this.game.tangki)}%)` : 'Dapat bensin utangan. Warga memang baik.', 'good');
      if (pelayan) this.game.warga.ucap(ikut(pelayan.mesh), acak(PUMP_DONE));
    } finally {
      if (pelayan) pelayan.melayani = false;
      this.game.usaha.finishRefuel(warung, 'eceran');
      this.sibuk = false;
    }
    this.game.save();
  }

  // Dipilih dari menu warung: sebotol eceran.
  isiEceran() {
    return this.isi({ type: 'warung' });
  }

  // Penjual bensin mengantar saat motor mogok jauh dari mana-mana (tombol B).
  async antar() {
    const { state, audio } = this.game;
    const kiriman = tarif('antar'), bayar = state.uang >= kiriman.price;
    this.sibuk = true;
    await this.ui.dialog([['Penjual Bensin', bayar ? S.FUEL_DELIVERY : S.FUEL_DEBT]]);
    if (bayar) state.uang -= kiriman.price;
    this.game.tangki = Math.max(this.game.tangki, bayar ? BENSIN.antar.fill : BENSIN.utang.fill);
    audio.play('ok');
    this.sibuk = false;
    this.game.save();
  }

  // Keluhan bersuara saat bensin menipis dan habis.
  periksa() {
    const { hud, audio, voice, pelaku } = this.game;
    if (!pelaku.player.spec.fuel) return; // sepeda tidak pakai bensin
    const sisa = this.game.tangki;
    if (sisa <= 0 && !this.sudahHabis) {
      this.sudahHabis = true;
      audio.play('fail');
      voice.say('Kamu', S.FUEL_EMPTY);
      hud.toast('Bensin habis! Dorong pelan ke warung bensin, atau tekan B untuk minta diantar.', 'bad');
    } else if (sisa > 0 && sisa < 18 && !this.sudahMenipis) {
      this.sudahMenipis = true;
      voice.say('Kamu', S.FUEL_LOW);
      hud.toast('Bensin menipis. Cari botol bensin eceran atau SPBU.', 'bad');
    }
    if (sisa > 25) this.sudahMenipis = false;
    if (sisa > 0) this.sudahHabis = false;
  }
}
