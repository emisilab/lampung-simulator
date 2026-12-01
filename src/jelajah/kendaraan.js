// Kendaraan lain di mode Jelajah, dengan aturan dan kalimat mode cerita: kendaraan warga yang
// terparkir di pekarangan, dan kendaraan lalu lintas yang bisa dicegat. Pinjam baik-baik atau rampas;
// merampas membuat warga mengejar dan nama baik jatuh.
import { person, animatePerson, sit, motorbike } from '../world/models.js';
import { makeVehicle } from '../actors/fleet.js';
import { VEHICLES, rentFee, topSpeed } from '../core/vehicles.js';
import { REP_EVENT, clampRep, seizeHeat, coolHeat, pursuit, fine, willLend, RETURN_DISTANCE } from '../game/vehicle-rules.js';
import { isNight, CHASER_SPEED } from '../game/street-rules.js';
import { DIFFICULTY } from '../game/modes.js';
import { VEHICLE } from '../game/talk-npc.js';
import * as S from '../game/talk-street.js';
import { household, toWorld } from '../game/home-rules.js';
import { clamp, damp, angleDamp } from '../core/math.js';
import { KELAS, SEPI, SEDANG, PADAT, RUSAK, TANAH } from './aturan.js';
import { idDaerah, benihRumah } from './obrolan-aturan.js';
import { campuran, punyaKendaraan, ketemuPengejar } from './kendaraan-aturan.js';
import { rupiah } from './spbu.js';

const RULES = DIFFICULTY.menengah;
const DEKAT_RUMAH = 120; // kendaraan di pekarangan dimunculkan dalam jarak ini
const LEPAS_RUMAH = 180;
const MAKS_RUMAH = 6;
const PEMILIK = new Set(['Warga', 'Warga Ibu', 'Warga Sepuh']);
const PESISIR = new Set(['kotaagung', 'krui', 'kalianda', 'siger']);
const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Kendaraan {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.parkir = []; // kendaraan yang sedang diam di dunia
    this.diambil = new Set(); // nomor rumah yang kendaraannya sudah dibawa pemain
    this.orang = []; // sopir atau pemilik yang sedang berdiri di dekat kendaraannya
    this.heat = 0;
    this.kejar = null;
    this.periksa = 0;
    this.pengejar = [0x1f8a5b, 0xc8322b].map((warna) => {
      const mesh = motorbike(warna);
      const naik = person({ shirt: warna === 0x1f8a5b ? 0xd9a520 : 0x35506b, hat: 'peci' });
      naik.position.set(0, 0.24, -0.24);
      sit(naik);
      mesh.add(naik);
      mesh.visible = false;
      game.scene.add(mesh);
      return mesh;
    });
    game.pelaku.player.onRelease = (v) => this.ditinggal(v);
  }

  get pemain() {
    return this.game.pelaku.player;
  }

  // Kendaraan selain Si Jalu yang sedang dinaiki, atau null.
  get dipakai() {
    const p = this.pemain;
    return p.ride && p.ride !== p.jalu ? p.ride : null;
  }

  ongkos(kind) {
    return rentFee(kind, RULES.price * (this.pemain.mods?.priceMul ?? 1));
  }

  rep(event) {
    const { state } = this.game;
    state.rep = clampRep((state.rep ?? 50) + (REP_EVENT[event] ?? 0));
  }

  ucapKamu(teks) {
    this.game.voice.say('Kamu', teks);
    this.game.hud.toast(`"${teks}"`);
  }

  saksi(r) {
    const { pl, warga } = this.game;
    let n = warga.pejalan.filter((w) => jarak(w, pl) < r).length;
    for (const rombongan of warga.rombongan.values()) if (jarak(rombongan, pl) < r) n += 2;
    return n;
  }

  // ---------- Tombol F ----------
  // Saat menaiki kendaraan lain: [aksi] atau []. Saat jalan kaki: [aksi] atau null (biar Si Jalu).
  aksiF() {
    const { pl, misi, pelaku } = this.game;
    const v = this.dipakai;
    if (v) {
      if (Math.abs(pl.v) > 3) return [];
      const nama = v.spec.name.toLowerCase();
      if (v.stolen) return [['F', `Berhenti dan kembalikan ${nama}`, () => this.kembalikan()]];
      return [['F', `Turun dari ${nama}`, () => this.turun()]];
    }
    if (!pl.jalanKaki || misi.kejar || this.kejar) return null;
    // Di samping Si Jalu, F tetap untuk motor sendiri.
    const jalu = misi.curi ? Infinity : pelaku.jarakMotor();
    let dekat = null, d = 3.4;
    for (const k of this.parkir) {
      const jauh = jarak(k.mesh.position, pl);
      if (jauh < d) (dekat = k), (d = jauh);
    }
    if (dekat && (jalu > 2.7 || d < jalu)) {
      const nama = dekat.spec.name;
      const teks = dekat.rented || dekat.kept ? `Naik ${nama} (milikmu sementara)` : dekat.stolen ? `${nama} hasil rampasan` : `Naik ${nama} milik ${dekat.ownerName}`;
      return [['F', teks, () => this.dekati(dekat)]];
    }
    if (jalu < 2.7) return null;
    const mobil = this.game.lalu.find((c) => c.road !== null && jarak(c.mesh.position, pl) - c.halfL * 0.6 < 4);
    return mobil ? [['F', `Cegat ${VEHICLES[mobil.jenis].name.toLowerCase()} di jalan`, () => this.cegat(mobil)]] : null;
  }

  // ---------- Naik dan turun ----------
  naik(v) {
    const { pl, pelaku, rig, audio } = this.game;
    this.parkir = this.parkir.filter((k) => k !== v);
    if (v.benih) this.diambil.add(v.benih);
    v.parked = false;
    pelaku.ikut();
    this.pemain.takeRide(v);
    pelaku.salin();
    pl.jalanKaki = false;
    pl.v = pl.steer = 0;
    rig.yaw = pl.yaw;
    audio.play(v.spec.horn);
    this.game.save();
  }

  turun() {
    const { pl, pelaku } = this.game;
    pl.v = 0;
    pelaku.ikut();
    this.pemain.dismount(); // memanggil ditinggal()
    pelaku.salin();
    pl.jalanKaki = true;
    this.game.save();
  }

  // Dipanggil Player.release: kendaraan selain Si Jalu ditinggal di tempat.
  ditinggal(v) {
    v.parked = true;
    if (!this.parkir.includes(v)) this.parkir.push(v);
  }

  taruhKendaraan(v, x, z, yaw) {
    const { dunia, scene } = this.game;
    v.mesh.position.set(x, dunia.y(x, z), z);
    v.mesh.rotation.set(0, yaw, 0, 'YXZ');
    v.mesh.visible = true;
    if (!v.mesh.parent) scene.add(v.mesh);
    this.ditinggal(v);
  }

  hapus(v) {
    this.parkir = this.parkir.filter((k) => k !== v);
    this.game.scene.remove(v.mesh);
    if (v.benih) this.diambil.delete(v.benih);
    for (const o of this.orang) if (o.kendaraan === v) o.sisa = Math.min(o.sisa, 0);
  }

  // ---------- Orang di dekat kendaraan ----------
  hadirkan(profil, x, z, v, sisa = Infinity) {
    const mesh = person(profil.look || { shirt: 0x3a4a5a, pants: 0x2f3b52 });
    mesh.position.set(x, this.game.dunia.y(x, z), z);
    this.game.scene.add(mesh);
    const o = { mesh, nama: profil.name, voice: profil.voice, kendaraan: v, sisa, lari: null };
    this.orang.push(o);
    return o;
  }

  usir(o) {
    this.game.scene.remove(o.mesh);
    this.orang = this.orang.filter((k) => k !== o);
  }

  pemilik(v) {
    return this.orang.find((o) => o.kendaraan === v && !o.lari && o.mesh.visible) || null;
  }

  // ---------- Kendaraan terparkir ----------
  async dekati(v) {
    if (v.rented || v.kept) return this.naik(v);
    const { state, hud, audio } = this.game, ui = this.ui;
    const nama = v.spec.name, ongkos = this.ongkos(v.kind);
    if (v.stolen) {
      const mau = await ui.choice('Kamu', `${nama} ini hasil rampasanmu. Mau diapakan?`, [
        { label: 'Naik lagi dan kabur', value: 'naik' }, { label: 'Kembalikan ke pemilik', value: 'balik' }, { label: 'Biarkan', value: null },
      ], { silent: true });
      if (mau === 'naik') return this.naik(v);
      if (mau === 'balik') return this.pulangkan(v);
      return;
    }
    const pemilik = this.pemilik(v);
    if (pemilik && jarak(pemilik.mesh.position, this.game.pl) < 40) {
      this.game.partner = pemilik.mesh;
      const mau = await ui.choice(pemilik.nama, VEHICLE.ask, [
        { label: `Pinjam, sewa ${rupiah(ongkos)}`, value: 'sewa' }, { label: 'Bawa kabur (rampas)', value: 'rampas' }, { label: 'Tidak jadi', value: null },
      ], { as: pemilik.voice });
      if (mau === 'sewa') return this.pinjam(v, ongkos, pemilik);
      if (mau === 'rampas') return this.rampas(v, { pemilik });
      return;
    }
    const mau = await ui.choice('Kamu', `${nama} ini tidak ada yang jaga, milik ${v.ownerName}. Mau diapakan?`, [
      { label: `Tinggalkan uang sewa ${rupiah(ongkos)}, lalu pinjam`, value: 'sewa' }, { label: 'Bawa kabur (rampas)', value: 'rampas' }, { label: 'Tinggalkan saja', value: null },
    ], { silent: true });
    if (mau === 'sewa') {
      if (state.uang < ongkos) return hud.toast(`Uangmu kurang. Butuh ${rupiah(ongkos)}.`, 'bad');
      state.uang -= ongkos;
      v.rented = true;
      this.rep('sewa');
      audio.play('coin');
      hud.toast(`Uang sewa ${rupiah(ongkos)} ditinggal di jok. Kembalikan dengan menjauh atau memarkirnya.`, 'good');
      this.naik(v);
    } else if (mau === 'rampas') return this.rampas(v);
  }

  async pinjam(v, ongkos, pemilik) {
    const { state, hud, audio } = this.game;
    if (!willLend(state.rep ?? 50, v.kind)) return this.ui.dialog([[pemilik.nama, VEHICLE.refuse, pemilik.voice]]);
    if (state.uang < ongkos) return this.ui.dialog([[pemilik.nama, VEHICLE.poor, pemilik.voice]]);
    await this.ui.dialog([[pemilik.nama, VEHICLE.deal, pemilik.voice]]);
    state.uang -= ongkos;
    v.rented = true;
    this.rep('sewa');
    audio.play('coin');
    hud.toast(`Sewa ${v.spec.name.toLowerCase()} ${rupiah(ongkos)}. Kembalikan dengan memarkirnya dekat rumah pemilik.`, 'good');
    this.naik(v);
  }

  // ---------- Mencegat lalu lintas ----------
  dariLalu(mobil) {
    const v = makeVehicle(mobil.jenis, { variant: this.game.lalu.indexOf(mobil) });
    const p = mobil.mesh.position;
    this.taruhKendaraan(v, p.x, p.z, mobil.mesh.rotation.y);
    this.game.lepas(mobil);
    return v;
  }

  async cegat(mobil) {
    const { state, hud, audio, pl } = this.game, ui = this.ui;
    const jenis = mobil.jenis, sp = VEHICLES[jenis], ongkos = this.ongkos(jenis);
    mobil.v = 0;
    this.game.partner = null;
    const mau = await ui.choice('Pengemudi', VEHICLE.driverStop, [
      { label: `Sewa ${sp.name.toLowerCase()}, ${rupiah(ongkos)}`, value: 'sewa' }, { label: 'Rampas (begal)', value: 'rampas' }, { label: 'Tidak jadi', value: null },
    ], { as: 'Warga' });
    if (!mau || mobil.road === null) return;
    if (mau === 'sewa') {
      if (!willLend(state.rep ?? 50, jenis)) return ui.dialog([['Pengemudi', VEHICLE.refuse, 'Warga']]);
      if (state.uang < ongkos) return ui.dialog([['Pengemudi', VEHICLE.poor, 'Warga']]);
      await ui.dialog([['Pengemudi', VEHICLE.driverLend, 'Warga']]);
    }
    const v = this.dariLalu(mobil);
    // Sopirnya turun di sisi yang jauh dari badan kendaraan.
    const yaw = v.mesh.rotation.y, sisi = sp.halfW + 1.4;
    const x = v.mesh.position.x + Math.cos(yaw) * sisi, z = v.mesh.position.z - Math.sin(yaw) * sisi;
    const sopir = this.hadirkan({ name: 'Pengemudi', voice: 'Warga' }, x, z, v, 240);
    sopir.mesh.rotation.y = Math.atan2(pl.x - x, pl.z - z);
    v.ownerName = 'pengemudi tadi';
    if (mau === 'sewa') {
      state.uang -= ongkos;
      v.rented = true;
      this.rep('sewa');
      audio.play('coin');
      hud.toast(`Sewa ${sp.name.toLowerCase()} ${rupiah(ongkos)}. Sopirnya menunggu di pinggir jalan.`, 'good');
      return this.naik(v);
    }
    this.game.partner = sopir.mesh;
    await ui.dialog([['Pengemudi', VEHICLE.driverRob, 'Warga']]);
    const dx = x - pl.x, dz = z - pl.z, d = Math.hypot(dx, dz) || 1;
    Object.assign(sopir, { lari: { x: dx / d, z: dz / d }, sisa: 7 });
    return this.rampas(v, { sopir });
  }

  // ---------- Merampas ----------
  async rampas(v, { pemilik = null, sopir = null } = {}) {
    const { state, hud, audio, pl, warga } = this.game;
    const heat = seizeHeat(v.kind, { witnesses: this.saksi(32), night: isNight(state.jam), lonely: (pl.padat ?? 0) <= SEPI, owner: !!(pemilik || sopir) });
    this.rep('rampas');
    state.rampas = (state.rampas || 0) + 1;
    v.stolen = true;
    v.rented = v.kept = false;
    this.heat = heat;
    audio.play('warning');
    if (pemilik) {
      this.game.partner = pemilik.mesh;
      await this.ui.dialog([[pemilik.nama, VEHICLE.stolen, pemilik.voice]]);
      warga.ucap({ get x() { return pemilik.mesh.position.x; }, get z() { return pemilik.mesh.position.z; } }, 'Tolong! Kendaraan saya!');
    }
    hud.toast(`Nama baikmu turun. ${v.spec.name} ini bukan milikmu.`, 'bad');
    this.naik(v);
    if (pursuit(heat)) this.mulaiKejar();
    else hud.toast('Tidak ada yang melihat langsung. Tapi kabar cepat menyebar.');
  }

  mulaiKejar() {
    const { pl, hud, misi } = this.game;
    if (misi.kejar) misi.selesaiKejar();
    const mundur = 36;
    const at = { x: pl.x - Math.sin(pl.yaw) * mundur, z: pl.z - Math.cos(pl.yaw) * mundur };
    this.kejar = { tahap: 'awas', waktu: 0, jejak: [at, { x: pl.x, z: pl.z }], at: { ...at }, langkah: 1, jarak: mundur, laju: null, yaw: pl.yaw };
    this.ucapKamu(S.RAMPAS_WARNING);
    hud.banner('Warga Mengejarmu!', 'Kendaraan itu bukan milikmu. Terus melaju jauh dari mereka, atau berhenti dan kembalikan (F).');
  }

  akhiriKejar(hasil) {
    if (!this.kejar) return;
    this.kejar = null;
    this.game.misi.jeda = Math.max(this.game.misi.jeda, 260 * RULES.begalRest);
    for (const m of this.pengejar) m.visible = false;
    if (hasil === 'lolos') this.lolos();
  }

  // Kejaran lepas: kendaraannya kamu bawa, tapi namamu sudah tercoreng.
  lolos() {
    const v = this.dipakai;
    this.heat = 0;
    if (v) (v.stolen = false), (v.kept = true);
    this.game.state.escapes = (this.game.state.escapes || 0) + 1;
    this.ucapKamu(S.RAMPAS_LOST);
    this.game.save();
  }

  async kembalikan() {
    const v = this.dipakai;
    if (!v?.stolen) return;
    this.akhiriKejar(null);
    this.heat = 0;
    this.turun();
    this.ucapKamu(S.RAMPAS_BACK);
    this.rep('kembalikan');
    this.game.audio.play('ok');
    await this.pulangkan(v);
    this.game.hud.toast('Kamu mengembalikannya. Nama baikmu naik sedikit.', 'good');
  }

  // Kendaraan kembali ke pemiliknya; pemilik berterima kasih kalau sedang ada.
  async pulangkan(v, { diam = false } = {}) {
    const pemilik = diam ? null : this.pemilik(v);
    v.stolen = v.kept = v.rented = false;
    this.hapus(v);
    this.rep('kembalikan');
    if (pemilik && jarak(pemilik.mesh.position, this.game.pl) < 30 && !this.ui.busy) {
      this.game.partner = pemilik.mesh;
      await this.ui.dialog([[pemilik.nama, VEHICLE.thanks, pemilik.voice]]);
    }
    this.game.save();
  }

  async tertangkap(cara) {
    const { state, pl, hud, voice } = this.game;
    const v = this.dipakai;
    this.akhiriKejar(null);
    this.heat = 0;
    pl.v = 0;
    const denda = fine(state.uang, { max: RULES.robMax ?? 50000, share: RULES.robShare ?? 0.3, kind: v?.kind });
    state.uang -= denda;
    this.rep('denda');
    if (v) {
      this.turun();
      // Ucapan terima kasih dilewati supaya tidak bertabrakan dengan dialog pos ronda.
      this.pulangkan(v, { diam: true });
    }
    voice.stop();
    document.querySelector('#toasts')?.replaceChildren();
    this.game.save();
    await this.ui.dialog([
      ['Pencerita', S.BUSTED_STORY, 'Pencerita'],
      ['Kamu', S.BUSTED_ME],
      ['Ketua Ronda', S.BUSTED_LECTURE],
    ]);
    hud.toast(denda ? `Denda ${rupiah(denda)}. ${cara === 'warga' ? 'Warga ramai menahanmu.' : 'Pengejar menyusulmu.'}` : 'Tidak ada uang untuk denda. Kamu disuruh minta maaf saja.', 'bad');
    state.jam = (state.jam + 0.5) % 24;
  }

  gerakKejar(dt) {
    const { pl, dunia, audio, weather } = this.game;
    const k = this.kejar;
    const v = this.dipakai;
    k.waktu += dt;
    const akhir = k.jejak[k.jejak.length - 1];
    // Pindah jauh sekaligus (lompat jelajah) mengakhiri kejaran.
    if (!v || jarak(akhir, pl) > 40) return this.akhiriKejar(null);
    if (jarak(akhir, pl) > 2) k.jejak.push({ x: pl.x, z: pl.z });
    if (k.tahap === 'awas' && k.waktu > 2.8) {
      k.tahap = 'kejar';
      audio.play('rev');
    }
    const permukaan = pl.alas === 'tanah' ? CHASER_SPEED.dirt : pl.kondisiJalan === RUSAK || pl.kondisiJalan === TANAH ? CHASER_SPEED.broken : CHASER_SPEED.dry;
    const dasar = weather.wet > 0.5 ? Math.min(permukaan, CHASER_SPEED.wet) : permukaan;
    // Pengejar warga bukan pembalap: sedikit di bawah kecepatan puncak kendaraan curian, dan butuh
    // waktu menyalakan motor. Terus melaju berarti bisa lolos; berhenti pasti terkejar.
    const puncak = Math.max(4.5, topSpeed(v.spec) * 0.88);
    const mau = Math.min(puncak, k.tahap === 'awas' ? clamp(Math.abs(pl.v) * 0.5, 1.5, 9) : (dasar + clamp((k.jarak - 22) / 8, 0, 3.5)) * RULES.chaser * 0.86);
    k.laju = damp(k.laju ?? mau, mau, 1.5, dt);
    let sisa = k.laju * dt;
    while (sisa > 0 && k.langkah < k.jejak.length) {
      const ke = k.jejak[k.langkah], d = jarak(k.at, ke);
      if (d > 0.01) k.yaw = Math.atan2(ke.x - k.at.x, ke.z - k.at.z);
      if (d <= sisa) (sisa -= d), (k.at = { ...ke }), k.langkah++;
      else (k.at.x += ((ke.x - k.at.x) / d) * sisa), (k.at.z += ((ke.z - k.at.z) / d) * sisa), (sisa = 0);
    }
    k.jarak = jarak(pl, k.at);
    this.pengejar.forEach((m, i) => {
      const sisi = i ? 1 : -0.4, mundur = i * 3.4;
      const x = k.at.x - Math.sin(k.yaw) * mundur + Math.cos(k.yaw) * sisi, z = k.at.z - Math.cos(k.yaw) * mundur - Math.sin(k.yaw) * sisi;
      m.visible = true;
      m.position.set(x, dunia.y(x, z) + 0.2, z);
      m.rotation.y = angleDamp(m.rotation.y, k.yaw, 10, dt);
    });
    if (k.tahap !== 'kejar') return;
    const hasil = ketemuPengejar({ jarak: k.jarak, waktu: k.waktu, ramai: (pl.padat ?? 0) >= SEDANG });
    if (hasil === 'lolos') this.akhiriKejar('lolos');
    else if (hasil) this.tertangkap(hasil);
  }

  // ---------- Kendaraan di pekarangan warga ----------
  isiPekarangan() {
    const { pl, dunia, peta, tempat, state } = this.game;
    const calon = [];
    for (const chunk of dunia.around(pl.x, pl.z))
      for (const rumah of chunk.houses) {
        if (Math.abs(rumah.x - pl.x) > DEKAT_RUMAH || Math.abs(rumah.z - pl.z) > DEKAT_RUMAH) continue;
        const nomor = benihRumah(rumah);
        if (!punyaKendaraan(nomor) || this.diambil.has(nomor) || this.parkir.some((v) => v.benih === nomor)) continue;
        const d = jarak(rumah, pl);
        if (d < DEKAT_RUMAH) calon.push({ rumah, nomor, d });
      }
    let ada = this.parkir.filter((v) => v.benih).length;
    for (const { rumah, nomor } of calon.sort((a, b) => a.d - b.d)) {
      if (ada >= MAKS_RUMAH) break;
      const di = toWorld(rumah, 5.2 * rumah.skala, 3.2 * rumah.skala);
      const jalan = peta.nearest(di.x, di.z, 12);
      if ((jalan && jalan.d < KELAS[jalan.cls].half + 1.3) || peta.elevation(di.x, di.z) < 1.5) continue;
      const daerah = idDaerah(tempat, rumah);
      const kind = campuran(nomor, { pesisir: PESISIR.has(daerah), kota: peta.densityAt(rumah.x, rumah.z) >= PADAT });
      const keluarga = household(nomor, daerah, { coast: PESISIR.has(daerah), bali: rumah.type.startsWith('bali') });
      const profil = keluarga.find((m) => PEMILIK.has(m.voice)) || keluarga[0];
      const v = makeVehicle(kind, { variant: nomor % 11, ownerName: profil.name });
      v.benih = nomor;
      this.taruhKendaraan(v, di.x, di.z, rumah.rot + 0.15);
      // Siang hari sebagian pemiliknya sedang di halaman.
      if (nomor % 2 === 0 && state.jam >= 6 && state.jam < 19) {
        const orang = toWorld(rumah, 6.8 * rumah.skala, 3.4 * rumah.skala);
        this.hadirkan(profil, orang.x, orang.z, v);
      }
      ada++;
    }
  }

  // Setelah pindah tempat, pekarangan langsung diperiksa lagi.
  segarkan() {
    this.periksa = 0;
  }

  update(dt) {
    const { pl, hud } = this.game;
    if ((this.periksa -= dt) <= 0) {
      this.periksa = 1;
      for (const v of [...this.parkir]) {
        const d = jarak(v.mesh.position, pl);
        if (v.rented && d > RETURN_DISTANCE) {
          this.hapus(v);
          this.rep('kembalikan');
          hud.toast(`${v.spec.name} sewaan dikembalikan ke pemiliknya.`, 'good');
        } else if (v.benih && !v.rented && !v.kept && !v.stolen && d > LEPAS_RUMAH) this.hapus(v);
        else if (d > 600) this.hapus(v);
      }
      this.isiPekarangan();
    }
    for (const o of [...this.orang]) {
      const m = o.mesh.position, d = jarak(m, pl);
      o.sisa -= dt;
      if (o.lari) {
        m.x += o.lari.x * 3.8 * dt;
        m.z += o.lari.z * 3.8 * dt;
        m.y = this.game.dunia.y(m.x, m.z);
        o.mesh.rotation.y = Math.atan2(o.lari.x, o.lari.z);
        animatePerson(o.mesh, dt, 3.8 * 2.2);
        if (o.sisa <= 0) this.usir(o);
        continue;
      }
      if ((o.sisa <= 0 && d > 25) || d > 220) {
        this.usir(o);
        continue;
      }
      if (d < 9) o.mesh.rotation.y = angleDamp(o.mesh.rotation.y, Math.atan2(pl.x - m.x, pl.z - m.z), 5, dt);
      animatePerson(o.mesh, dt, 0);
    }
    if (this.kejar) this.gerakKejar(dt);
    if (this.heat > 0) {
      const v = this.dipakai;
      this.heat = coolHeat(this.heat, dt, !!this.kejar || !!(v?.stolen && this.saksi(25) > 1));
      if (this.heat <= 0 && v?.stolen) {
        v.stolen = false;
        v.kept = true;
        hud.toast('Kabar rampasan mereda. Kendaraan ini kini kamu bawa, tapi namamu tidak bersih.');
      }
    }
  }
}
