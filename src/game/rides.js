// Naik kendaraan apa saja: pinjam, sewa, atau rampas dari warga dan lalu lintas.
// Merampas membuat warga mengejar dan nama baik jatuh; meminjam baik-baik justru menambah nama baik.
import { Fleet, makeVehicle } from '../actors/fleet.js';
import { VEHICLES, rentFee, topSpeed } from '../core/vehicles.js';
import { REP_EVENT, clampRep, seizeHeat, coolHeat, pursuit, fine, willLend } from './vehicle-rules.js';
import { isNight, isLonely } from './street-rules.js';
import { VEHICLE } from './talk-npc.js';
import * as S from './talk-street.js';

const money = (n) => 'Rp' + n.toLocaleString('id-ID');
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Rides {
  constructor(game) {
    this.game = game;
    this.heat = 0;
    this.fleet = new Fleet(game.world, game.scene, game.life.crowd);
    game.player.onRelease = (v) => this.leftBehind(v);
  }

  get pl() {
    return this.game.player;
  }

  fee(kind) {
    return rentFee(kind, (this.pl.rules?.price ?? 1) * (this.pl.mods?.priceMul ?? 1));
  }

  rep(event) {
    const { state } = this.game;
    state.rep = clampRep((state.rep ?? 50) + (REP_EVENT[event] ?? 0));
  }

  // ---------- Tombol F ----------
  footActions() {
    const { player: pl, street } = this.game;
    if (street.chase && street.chase.reason !== 'rampas') return [];
    const p = pl.pos, out = [];
    const v = this.fleet.nearest(p, 3.4);
    const jalu = pl.motorDistance();
    if (v && (jalu > 2.7 || dist(v.mesh.position, p) < jalu)) {
      const name = v.spec.name;
      const text = v.rented || v.kept ? `Naik ${name} (milikmu sementara)` : v.stolen ? `${name} hasil rampasan` : v.ownerName ? `Naik ${name} milik ${v.ownerName}` : `Naik ${name}`;
      out.push(['F', text, () => this.approachParked(v)]);
    } else if (!v && !street.chase && jalu >= 2.7) { // di samping Si Jalu, F tetap untuk motor sendiri
      const t = this.game.life.nearestTraffic(p, 4.6);
      if (t) out.push(['F', `Cegat ${VEHICLES[t.kind].name.toLowerCase()} di jalan`, () => this.approachTraffic(t)]);
    }
    return out;
  }

  // Turun dari kendaraan yang dinaiki. Kendaraan rampasan = menyerah dan mengembalikannya.
  rideActions() {
    const pl = this.pl, v = pl.ride;
    if (!v || v === pl.jalu || Math.abs(pl.speed) > 3) return null;
    if (v.stolen) return ['F', `Berhenti dan kembalikan ${v.spec.name.toLowerCase()}`, () => this.giveBack()];
    return ['F', `Turun dari ${v.spec.name.toLowerCase()}`, () => this.dismount()];
  }

  dismount() {
    const { player: pl } = this.game;
    pl.dismount();
  }

  // ---------- Naik ----------
  board(v) {
    const g = this.game, pl = this.pl;
    this.fleet.take(v);
    pl.takeRide(v);
    g.rig.yaw = pl.heading;
    g.audio.play(v.spec.horn === 'whistle' ? 'whistle' : 'horn');
    g.crew.boardAll(v);
    g.onBoardVehicle?.();
  }

  // Dipanggil Player.release: kendaraan selain Si Jalu ditinggal di tempat.
  leftBehind(v) {
    const m = v.mesh;
    this.fleet.park(v, m.position.x, m.position.z, m.rotation.y);
    this.game.crew?.unboardAll(v);
  }

  async approachParked(v) {
    const g = this.game, { ui, state } = g;
    if (v.rented || v.kept) return this.board(v);
    const owner = this.fleet.ownerOf(v);
    const present = !!owner && owner.mesh.visible && !owner.hidden && dist(owner.mesh.position, this.pl.pos) < 40;
    const fee = this.fee(v.kind);
    const sp = v.spec;
    if (v.stolen) {
      const what = await ui.choice('Kamu', `${sp.name} ini hasil rampasanmu. Mau diapakan?`, [
        { label: 'Naik lagi dan kabur', value: 'naik' }, { label: 'Kembalikan ke pemilik', value: 'balik' }, { label: 'Biarkan', value: null },
      ], { silent: true });
      if (what === 'naik') return this.board(v);
      if (what === 'balik') return this.restore(v);
      return;
    }
    if (present) {
      owner.talking = true;
      g.partner = owner.mesh;
      let pick;
      try {
        pick = await ui.choice(owner.p.name, VEHICLE.ask, [
          { label: `Pinjam, sewa ${money(fee)}`, value: 'sewa' }, { label: 'Bawa kabur (rampas)', value: 'rampas' }, { label: 'Tidak jadi', value: null },
        ], { as: owner.voice });
      } finally {
        owner.talking = false;
      }
      if (pick === 'sewa') return this.lend(v, fee, owner);
      if (pick === 'rampas') return this.seize(v, { owner });
      return;
    }
    const pick = await ui.choice('Kamu', `${sp.name} ini tidak ada yang jaga${v.ownerName ? `, milik ${v.ownerName}` : ''}. Mau diapakan?`, [
      { label: `Tinggalkan uang sewa ${money(fee)}, lalu pinjam`, value: 'sewa' }, { label: 'Bawa kabur (rampas)', value: 'rampas' }, { label: 'Tinggalkan saja', value: null },
    ], { silent: true });
    if (pick === 'sewa') {
      if (state.money < fee) return ui.toast(`Uangmu kurang. Butuh ${money(fee)}.`);
      state.money -= fee;
      v.rented = true;
      this.rep('sewa');
      g.audio.play('coin');
      ui.toast(`Uang sewa ${money(fee)} ditinggal di jok. Kembalikan dengan menjauh atau memarkirnya.`, 'good');
      this.board(v);
    } else if (pick === 'rampas') return this.seize(v, { owner: null });
  }

  async lend(v, fee, owner) {
    const g = this.game, { ui, state, audio } = g;
    if (!willLend(state.rep ?? 50, v.kind)) return ui.dialog([[owner.p.name, VEHICLE.refuse, owner.voice]]);
    if (state.money < fee) return ui.dialog([[owner.p.name, VEHICLE.poor, owner.voice]]);
    await ui.dialog([[owner.p.name, VEHICLE.deal, owner.voice]]);
    state.money -= fee;
    v.rented = true;
    this.rep('sewa');
    audio.play('coin');
    ui.toast(`Sewa ${v.spec.name.toLowerCase()} ${money(fee)}. Kembalikan dengan memarkirnya dekat rumah pemilik.`, 'good');
    this.board(v);
    g.persist();
  }

  // Kendaraan dari lalu lintas yang berhenti karena dicegat.
  async approachTraffic(t) {
    const g = this.game, { ui, state } = g;
    const sp = VEHICLES[t.kind];
    const fee = this.fee(t.kind);
    g.partner = null;
    const pick = await ui.choice('Pengemudi', VEHICLE.driverStop, [
      { label: `Sewa ${sp.name.toLowerCase()}, ${money(fee)}`, value: 'sewa' }, { label: 'Rampas (begal)', value: 'rampas' }, { label: 'Tidak jadi', value: null },
    ], { as: 'Warga' });
    if (!pick || !this.game.life.traffic.includes(t)) return;
    if (pick === 'sewa') {
      if (!willLend(state.rep ?? 50, t.kind)) return ui.dialog([['Pengemudi', VEHICLE.refuse, 'Warga']]);
      if (state.money < fee) return ui.dialog([['Pengemudi', VEHICLE.poor, 'Warga']]);
      await ui.dialog([['Pengemudi', VEHICLE.driverLend, 'Warga']]);
      state.money -= fee;
      this.rep('sewa');
      g.audio.play('coin');
      const v = this.fromTraffic(t);
      v.rented = true;
      const side = Math.cos(v.mesh.rotation.y), sz = -Math.sin(v.mesh.rotation.y);
      const driver = g.life.crowd.spawnTemp('pemuda', v.mesh.position.x + side * 3.2, v.mesh.position.z + sz * 3.2, { life: 240 });
      g.life.crowd.mood(driver, 'sit');
      v.owner = driver.id;
      v.ownerName = driver.p.name;
      ui.toast(`Sewa ${sp.name.toLowerCase()} ${money(fee)}. Sopirnya menunggu di pinggir jalan.`, 'good');
      this.board(v);
      g.persist();
    } else {
      const spot = { x: this.pl.pos.x, z: this.pl.pos.z };
      const v = this.fromTraffic(t);
      const driver = g.life.crowd.spawnTemp('pemuda', v.mesh.position.x + 2.6, v.mesh.position.z, { life: 120 });
      v.owner = driver.id;
      v.ownerName = driver.p.name;
      await ui.dialog([['Pengemudi', VEHICLE.driverRob, 'Warga']]);
      g.life.crowd.mood(driver, 'flee');
      void spot;
      return this.seize(v, { owner: driver, driver });
    }
  }

  fromTraffic(t) {
    const data = this.game.life.takeTraffic(t);
    const v = makeVehicle(data.kind, { variant: data.variant });
    v.mesh.position.set(data.x, this.game.world.ground(data.x, data.z), data.z);
    v.mesh.rotation.set(0, data.yaw, 0);
    this.game.scene.add(v.mesh);
    return v;
  }

  // ---------- Merampas ----------
  async seize(v, { owner = null, driver = null } = {}) {
    const g = this.game, { state, street, ui, audio, persist } = g;
    const pl = this.pl, crowd = g.life.crowd;
    const witnesses = crowd.witnesses(pl.pos, 32);
    const heat = seizeHeat(v.kind, { witnesses, night: isNight(state.hour), lonely: isLonely(street.zone()), owner: !!owner });
    this.rep('rampas');
    state.rampas = (state.rampas || 0) + 1;
    v.stolen = true;
    v.rented = false;
    v.kept = false;
    this.heat = heat;
    audio.play('warning');
    crowd.alarm(pl.pos, 34);
    if (owner && !driver) {
      g.partner = owner.mesh;
      await ui.dialog([[owner.p.name, VEHICLE.stolen, owner.voice]]);
      crowd.say(owner, 'Tolong! Kendaraan saya!', 4, 'teriak');
    }
    g.crew.onEvent('rampas', { vehicle: v });
    ui.toast(`Nama baikmu turun. ${v.spec.name} ini bukan milikmu.`);
    this.board(v);
    if (pursuit(heat)) street.startChase(36, 'rampas');
    else ui.toast('Tidak ada yang melihat langsung. Tapi kabar cepat menyebar.');
    persist();
  }

  // Kejaran dilepaskan: kendaraannya jadi milikmu, tapi namamu sudah tercoreng.
  escaped() {
    const { street, state, persist } = this.game, v = this.pl.ride;
    this.heat = 0;
    if (v) {
      v.stolen = false;
      v.kept = true;
    }
    state.escapes = (state.escapes || 0) + 1;
    street.say('Kamu', S.RAMPAS_LOST);
    persist();
  }

  // Berhenti dan mengembalikan atas kemauan sendiri.
  async giveBack() {
    const g = this.game, { street, ui, audio } = g;
    const v = this.pl.ride;
    if (!v || !v.stolen) return;
    street.endChase(null);
    this.heat = 0;
    this.pl.stop();
    this.pl.dismount();
    street.say('Kamu', S.RAMPAS_BACK);
    this.rep('kembalikan');
    audio.play('ok');
    this.restore(v);
    ui.toast('Kamu mengembalikannya. Nama baikmu naik sedikit.', 'good');
  }

  // Kendaraan kembali ke pemiliknya; pemilik berterima kasih kalau sedang ada.
  async restore(v) {
    const g = this.game, owner = this.fleet.ownerOf(v);
    v.stolen = v.kept = v.rented = false;
    if (owner && !owner.temp) {
      const at = g.life.crowd.free(owner.home.x + 1.5, owner.home.z + 1.5);
      this.fleet.park(v, at.x, at.z, v.mesh.rotation.y);
    } else this.fleet.remove(v);
    this.rep('kembalikan');
    if (owner && owner.mesh.visible && dist(owner.mesh.position, this.pl.pos) < 30 && !g.ui.busy) {
      g.partner = owner.mesh;
      await g.ui.dialog([[owner.p.name, VEHICLE.thanks, owner.voice]]);
    }
    g.persist();
  }

  // Tertangkap warga atau pengejar.
  async busted(how) {
    const g = this.game, { street, ui, state, persist, voice } = g;
    const pl = this.pl, v = pl.ride;
    street.endChase(null);
    this.heat = 0;
    pl.stop();
    const penalty = fine(state.money, { max: pl.rules?.robMax ?? 50000, share: pl.rules?.robShare ?? 0.3, kind: v?.kind });
    state.money -= penalty;
    this.rep('denda');
    if (v && v !== pl.jalu && pl.mode === 'motor') pl.dismount();
    if (v && v !== pl.jalu) this.restore(v);
    voice.stop();
    document.querySelector('#toasts')?.replaceChildren();
    persist();
    await ui.dialog([
      ['Pencerita', S.BUSTED_STORY, 'Pencerita'],
      ['Kamu', S.BUSTED_ME],
      ['Ketua Ronda', S.BUSTED_LECTURE],
    ]);
    ui.toast(penalty ? `Denda ${money(penalty)}. ${how === 'warga' ? 'Warga ramai menahanmu.' : 'Pengejar menyusulmu.'}` : 'Tidak ada uang untuk denda. Kamu disuruh minta maaf saja.');
    state.hour = (state.hour + 0.5) % 24;
  }

  update(dt) {
    const g = this.game, pl = this.pl;
    this.fleet.update(pl, (v) => {
      g.ui.toast(`${v.spec.name} sewaan dikembalikan ke pemiliknya.`, 'good');
      this.rep('kembalikan');
    });
    if (this.heat > 0) {
      const watched = !!g.street.chase || (pl.ride?.stolen && g.life.crowd.witnesses(pl.pos, 25) > 1);
      this.heat = coolHeat(this.heat, dt, watched);
      if (this.heat <= 0 && pl.ride?.stolen) {
        pl.ride.stolen = false;
        pl.ride.kept = true;
        g.ui.toast('Kabar rampasan mereda. Kendaraan ini kini kamu bawa, tapi namamu tidak bersih.');
      }
    }
  }

  // Kecepatan puncak kendaraan yang sedang dinaiki (km/j), untuk tampilan.
  topKmh() {
    return Math.round(topSpeed(this.pl.spec) * 3.6);
  }
}
