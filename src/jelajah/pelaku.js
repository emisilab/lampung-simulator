// Pemain mode Jelajah memakai Player mode cerita: karakter, Si Jalu, jalan kaki, lompat, serta
// naik-turun dan memanggil motor. Fisika berkendara tetap dihitung main.js di jalan asli.
import { Player } from '../actors/player.js';
import { poncho } from '../world/models.js';
import { normalizeCharacter } from '../game/character.js';
import { load, save } from '../game/state.js';
import { KELAS } from './aturan.js';
import { MUKA_LAUT } from './perahu.js';
import { gabung } from './cerita-aturan.js';

const NAIK = 2.7; // jarak untuk menaiki motor, sama dengan mode cerita

// Dunia 1:1 dalam bentuk yang dibaca Player.
function duniaPemain(dunia, peta) {
  const jalan = (x, z, batas = 0) => {
    const dekat = peta.nearest(x, z, batas + 6);
    return !!dekat && dekat.d <= Math.max(batas, KELAS[dekat.cls].half + 0.8);
  };
  const y = (x, z) => dunia.y(x, z);
  return {
    y,
    ground: (x, z) => y(x, z) + (jalan(x, z) ? 0.22 : 0),
    docks: [],
    props: null,
    terrain: { onRoad: (x, z, batas = 4.1) => jalan(x, z, batas) },
    potholes: { roughness: () => 0, at: () => null },
    zoneAt: () => null,
    roomAt: () => null,
    *contacts(p, radius) {
      // Di jalan sempit, bangunan tidak boleh menutup jalan.
      if (jalan(p.x, p.z)) return;
      for (const chunk of dunia.around(p.x, p.z))
        for (const s of chunk.solids) {
          if (s.lewat) continue;
          const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), depth = s.r + radius - d;
          if (depth > 0 && d > 0.01) yield { nx: dx / d, nz: dz / d, depth, material: 'tembok' };
        }
    },
  };
}

// Karakter di Jelajah adalah orang yang sama dengan di mode cerita: bila sudah ada simpanan cerita,
// penampilan, atribut, dan lemari gayanya dipakai bersama.
export function profilKarakter(state, storage) {
  const cerita = load(storage);
  const sumber = cerita || state;
  // Bekal dan pantun yang diraih di Jelajah ikut dihitung.
  const bekal = { done: gabung(cerita?.done, state.cerita?.done), pantun: gabung(cerita?.pantun, state.cerita?.pantun), quizSolved: cerita?.quizSolved || [] };
  return { ...bekal, character: normalizeCharacter(sumber.character, bekal), wardrobe: sumber.wardrobe || [] };
}

export function simpanKarakter(state, profil, storage) {
  state.character = profil.character;
  state.wardrobe = profil.wardrobe;
  const cerita = load(storage);
  if (!cerita) return;
  Object.assign(cerita, { character: profil.character, wardrobe: profil.wardrobe, hat: profil.character.look.hat });
  save(cerita, storage);
}

export class Pelaku {
  constructor(game, scene) {
    this.game = game;
    this.player = new Player(duniaPemain(game.dunia, game.peta), scene);
    // Ban Si Jalu di mode cerita sama dengan kondisi motor di Jelajah.
    Object.defineProperty(this.player.jalu, 'tire', { get: () => game.state.kondisi, set: (n) => (game.state.kondisi = n) });
    // Jarak ke Si Jalu; motor yang dirampas tidak bisa diservis atau diisi.
    this.player.motorDistance = () => (game.misi.curi ? Infinity : this.jarakMotor());
    this.profil = profilKarakter(game.state);
    this.pakai(this.profil.character);
    this.pertama = true;
  }

  get mods() {
    return this.player.mods;
  }

  pakai(character) {
    this.profil.character = normalizeCharacter(character, this.profil);
    const model = this.player.model;
    this.player.applyCharacter(this.profil.character);
    if (this.player.model !== model) this.jas = null;
  }

  // Jas hujan ponco dipakai selama berkendara saat hujan.
  ponco(hujan) {
    const warna = this.player.ponchoColor;
    if (!this.jas || this.warnaJas !== warna) {
      this.jas?.parent?.remove(this.jas);
      this.jas = poncho(warna);
      this.warnaJas = warna;
      this.player.model.add(this.jas);
    }
    this.jas.visible = !this.game.pl.jalanKaki && this.player.spec.twoWheel && hujan > 0.35;
  }

  jarakMotor() {
    const { pl } = this.game, m = this.player.jalu.mesh.position;
    return Math.hypot(m.x - pl.x, m.z - pl.z);
  }

  parkirDiSamping() {
    const { pl } = this.game;
    this.player.parkMotor(pl.x + Math.cos(pl.yaw) * 1.4, pl.z - Math.sin(pl.yaw) * 1.4, pl.yaw);
  }

  antarJalu() {
    const { pl, dunia } = this.game, m = this.player.jalu.mesh;
    const x = pl.x + Math.cos(pl.yaw) * 3, z = pl.z - Math.sin(pl.yaw) * 3;
    m.position.set(x, dunia.y(x, z), z);
    m.rotation.set(0, pl.yaw, 0, 'YXZ');
  }

  // Samakan Player dengan posisi dan keadaan permainan (setelah pindah tempat atau memuat simpanan).
  taruh() {
    const { pl, state } = this.game, p = this.player;
    p.mode = pl.jalanKaki ? 'foot' : 'motor';
    p.pos.set(pl.x, pl.y, pl.z);
    p.heading = pl.yaw;
    p.stop();
    p.grounded = true;
    p.lean = p.dive = 0;
    const pertama = this.pertama;
    this.pertama = false;
    if (!pl.jalanKaki) return;
    // Saat memuat simpanan, letak motor diambil dari simpanan; sesudah itu dari motornya sendiri.
    const m = pertama ? state.motor : { x: p.motor.position.x, z: p.motor.position.z, yaw: p.motorYaw };
    // Motor yang diparkir tetap di tempatnya; kalau terlalu jauh (lompat jelajah), ikut dibawa.
    if (m && Math.hypot(m.x - pl.x, m.z - pl.z) < 250) p.parkMotor(m.x, m.z, m.yaw);
    else this.parkirDiSamping();
  }

  // Keadaan bisa diubah dari luar (misalnya begal merebut motor); ikuti.
  selaraskan() {
    const { pl } = this.game, p = this.player;
    if (pl.jalanKaki && p.mode === 'motor') {
      p.heading = pl.yaw;
      p.pos.set(pl.x, pl.y, pl.z);
      p.dismount();
      this.salin();
    } else if (!pl.jalanKaki && p.mode === 'foot') {
      p.parkMotor(pl.x, pl.z, pl.yaw);
      p.mount();
    }
  }

  salin() {
    const { pl } = this.game, p = this.player;
    pl.x = p.pos.x;
    pl.y = p.pos.y;
    pl.z = p.pos.z;
    pl.yaw = p.heading;
  }

  // Satu langkah jalan kaki, sama dengan mode cerita (arah mengikuti kamera, Shift lari, Spasi lompat).
  jalanKaki(dt, input, kameraYaw, basah) {
    const p = this.player;
    // Posisi bisa tergeser dari luar (misalnya terserempet kendaraan).
    p.pos.x = this.game.pl.x;
    p.pos.z = this.game.pl.z;
    p.wet = basah;
    p.boost = Math.max(0, p.boost - dt);
    p.updateFoot(dt, input, input.axis(), kameraYaw);
    this.salin();
    this.game.pl.v = p.speed;
  }

  // Tombol F: turun, naik, atau memanggil motor. null kalau tidak berlaku.
  aksiF() {
    const { pl, misi, hud, kendaraan } = this.game;
    if (misi.curi || kendaraan?.dipakai) return null;
    if (!pl.jalanKaki) {
      if (Math.abs(pl.v) >= 3) return null;
      return ['F', 'Turun dari motor', () => {
        if (misi.kejar) return hud.toast('Jangan turun, kamu sedang dibuntuti!', 'bad');
        pl.v = 0;
        pl.jalanKaki = true;
        this.selaraskan();
        this.game.save();
        this.game.jalanan?.turun();
      }];
    }
    if (this.jarakMotor() < NAIK) return ['F', 'Naik Si Jalu', () => this.naik()];
    return ['F', 'Panggil Si Jalu', () => {
      this.parkirDiSamping();
      this.game.audio.play('horn');
      hud.toast('Si Jalu datang. Tekan F lagi untuk naik.');
    }];
  }

  naik() {
    const { pl } = this.game, p = this.player;
    p.mount();
    pl.jalanKaki = false;
    pl.v = 0;
    pl.steer = 0;
    this.salin();
    this.game.save();
  }

  // Posisi Si Jalu yang diparkir, untuk disimpan.
  dataMotor() {
    const { pl, misi, kendaraan } = this.game;
    if (misi.curi || (!pl.jalanKaki && !kendaraan?.dipakai)) return null;
    const m = this.player.jalu.mesh;
    return { x: m.position.x, z: m.position.z, yaw: m.rotation.y };
  }

  // Saat berkendara, fisika dihitung main.js; Player mengikuti.
  ikut() {
    const { pl, state } = this.game, p = this.player;
    if (!p.ride || p.ride === p.jalu) p.tire = state.kondisi;
    if (pl.jalanKaki) return;
    p.pos.set(pl.x, pl.y, pl.z);
    p.heading = pl.yaw;
    p.speed = pl.v;
    p.side = 0;
    p.grounded = true;
  }

  // Gambar pemain dan motor dengan animasi mode cerita.
  gambar(dt, waktu, belokan) {
    const { pl, misi } = this.game, p = this.player;
    this.ikut();
    if (!pl.jalanKaki) p.yawRate = belokan;
    p.sync(dt, null, waktu);
    // Laut di peta 1:1 sedikit di bawah muka laut peta mini.
    if (p.mode === 'boat') (p.boatMesh.position.y += MUKA_LAUT), (p.model.position.y += MUKA_LAUT);
    // Motor yang dirampas tidak terlihat.
    p.jalu.mesh.visible = !misi.curi;
  }
}
