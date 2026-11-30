// Kehidupan jalan: bensin, begal malam, pos ronda, orang minta tumpangan, posko tambal jalan, sapi lewat.
import * as THREE from 'three';
import { person, animatePerson, sit, motorbike, cow, truck, box, cyl, group, bake } from '../world/models.js';
import { label } from '../world/landmarks.js';
import { PLACES } from '../world/geo.js';
import { DIRT, BROKEN } from '../world/roaddamage.js';
import { clamp, damp, rng, angleDamp } from '../core/math.js';
import { burn, isNight, isLonely, isSettled, robbery, priced, BENSIN, CHASER_SPEED } from './street-rules.js';
import { collide } from '../core/physics.js';
import { topSpeed } from '../core/vehicles.js';
import * as S from './talk-street.js';

const money = (n) => 'Rp' + n.toLocaleString('id-ID');
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function rider(shirt, bikeColor, helmet = 'helm') {
  const g = new THREE.Group();
  const bike = motorbike(bikeColor);
  const man = person({ shirt, pants: 0x14161a, hat: helmet });
  man.position.set(0, 0.24, -0.24);
  sit(man);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff4c0, fog: false }));
  lamp.position.set(0, 1.4, 0.98);
  g.add(bike, man, lamp);
  return g;
}

export class Street {
  constructor(game) {
    this.game = game;
    const { world, scene } = game;
    this.world = world;
    this.scene = scene;
    this.rand = rng(9091);
    this.last = null;
    this.lowWarned = false;
    this.chase = null;
    this.cooldown = 100; // jeda sebelum begal pertama
    this.exposure = 0;
    this.need = 7;
    this.convoy = 0;
    this.honkWait = 0;
    this.stranger = null;
    this.strangerCooldown = 60;

    const items = world.settlement.items;
    this.fuelStops = items.filter((i) => i.type === 'warung' || i.type === 'spbu').map((i) => ({
      kind: i.type === 'spbu' ? 'spbu' : 'eceran',
      x: i.x + Math.sin(i.rot) * (i.type === 'spbu' ? 3.5 : 4.5),
      z: i.z + Math.cos(i.rot) * (i.type === 'spbu' ? 3.5 : 4.5),
    }));
    this.posts = world.settlement.posts;

    this.chasers = [rider(0x17181c, 0x23252b), rider(0x2a2320, 0x3a1d1d)];
    this.escorts = [rider(0x2f6b3a, 0x2563c9), rider(0x8a5a2a, 0x1f8a5b, 'peci')];
    // Warga yang mengejar kalau kendaraan dirampas pemain.
    this.hunters = [rider(0x6a4a2a, 0x7a5a2a, 'peci'), rider(0x3a6f8a, 0x1f8a5b)];
    for (const m of [...this.chasers, ...this.escorts, ...this.hunters]) {
      m.visible = false;
      scene.add(m);
    }
    this.trail = [];
    this.buildPosko();
    this.buildCattle();
    this.buildStuckTruck();
  }

  add(mesh) {
    (this.added ||= []).push(mesh);
    this.scene.add(mesh);
    return mesh;
  }

  // Titik di pinggir ruas jalan ke-i.
  beside(ri, i, off) {
    const road = this.world.terrain.roads[ri];
    const p = road[i], a = road[i - 1], b = road[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: p.x - ((b.z - a.z) / len) * off, z: p.z + ((b.x - a.x) / len) * off, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }

  buildPosko() {
    const { levels } = this.world.potholes;
    const spots = [];
    this.world.terrain.roads.forEach((road, ri) => {
      for (let i = 20; i < road.length - 20; i++) {
        const settled = isSettled(this.world.zones[ri][i]);
        if (settled && levels[ri][i] >= BROKEN && spots.every((s) => Math.hypot(s.x - road[i].x, s.z - road[i].z) > 600)) spots.push({ ri, i, x: road[i].x, z: road[i].z });
      }
    });
    this.posko = spots.slice(0, 5).map(({ ri, i }) => {
      const at = this.beside(ri, i, 5.4);
      const y = this.world.ground(at.x, at.z);
      const desk = bake(group(box(1.8, 0.1, 0.8, 0x8a5a34, 0, 1.05, 0), cyl(0.07, 0.07, 1, 0x5c3d24, -0.8, 0.5, 0),
        cyl(0.07, 0.07, 1, 0x5c3d24, 0.8, 0.5, 0), box(0.55, 0.45, 0.4, 0xc49a5c, 0, 1.33, 0),
        cyl(0.3, 0.24, 0.5, 0x2f5f9a, 1.5, 0.25, 0.4), box(1.1, 0.35, 0.8, 0x8d8375, -1.7, 0.17, 0.2)));
      desk.position.set(at.x, y, at.z);
      desk.rotation.y = at.yaw + Math.PI / 2;
      const sign = label('POSKO TAMBAL JALAN SWADAYA', { size: 0.3, bg: '#f4f1e6', fg: '#24140f' });
      sign.position.y = 3.1;
      desk.add(sign);
      this.add(desk);
      const folk = [0, 1].map((k) => {
        const m = person({ shirt: k ? 0xe76f51 : 0x2a9d8f, hat: k ? 'kerudung' : 'caping' });
        const f = this.beside(ri, i + (k ? 1 : -1), 4.8);
        m.position.set(f.x, this.world.ground(f.x, f.z), f.z);
        m.rotation.y = f.yaw + Math.PI / 2;
        return this.add(m);
      });
      return { x: at.x, z: at.z, desk, folk, given: false };
    });
  }

  buildCattle() {
    const spots = [];
    this.world.terrain.roads.forEach((road, ri) => {
      for (let i = 12; i < road.length - 12; i += 9) {
        const zone = this.world.zones[ri][i];
        if (['sawah', 'singkong', 'jagung', 'tebu', 'sawit'].includes(zone) && this.rand() < 0.2 && spots.every((s) => Math.hypot(s.x - road[i].x, s.z - road[i].z) > 450)) spots.push({ ri, i, x: road[i].x, z: road[i].z });
      }
    });
    const models = [cow(0xb98a5a), cow(0xded3c0), cow(0x5a4034)];
    this.herds = spots.slice(0, 7).map(({ ri, i, x, z }) => ({
      x, z,
      cows: [0, 1, 2].map((k) => {
        const mesh = this.add(models[(k + i) % 3].clone());
        const a = this.beside(ri, i + k - 1, 0);
        return { mesh, base: a, off: -9 - k * 3.5, dir: 1, wait: this.rand() * 5 };
      }),
    }));
  }

  buildStuckTruck() {
    const { levels } = this.world.potholes;
    let found = null;
    this.world.terrain.roads.forEach((road, ri) => {
      for (let i = 40; i < road.length - 40 && !found; i++)
        if (levels[ri][i] === DIRT && levels[ri][i + 5] === DIRT && ri !== 0) found = { ri, i };
    });
    if (!found) return;
    const at = this.beside(found.ri, found.i, 1.9);
    const mesh = this.add(truck('singkong', 0xc8322b));
    mesh.position.set(at.x, this.world.y(at.x, at.z) - 0.25, at.z);
    mesh.rotation.set(0, at.yaw, 0.13, 'YXZ');
    for (const k of [-2.6, 0, 2.6]) this.world.colliders.push({ x: at.x + Math.sin(at.yaw) * k, z: at.z + Math.cos(at.yaw) * k, r: 1.35 });
    this.world.buildHash();
    const sign = label('TRUK AMBLAS, LEWAT PELAN', { size: 0.45, bg: '#f2b928', fg: '#24140f' });
    sign.position.y = 6.2;
    mesh.add(sign);
    this.stuck = { x: at.x, z: at.z, said: false };
  }

  // Tangki kendaraan yang sedang dipakai. Si Jalu memakai state.fuel agar ikut tersimpan.
  get tank() {
    const { player: pl, state } = this.game;
    return pl.ride && pl.ride !== pl.jalu ? pl.ride.fuel : state.fuel;
  }

  set tank(v) {
    const { player: pl, state } = this.game;
    if (pl.ride && pl.ride !== pl.jalu) pl.ride.fuel = v;
    else state.fuel = v;
  }

  zone() {
    const p = this.game.player.pos;
    return this.world.zoneAt(p.x, p.z);
  }

  postNear(r) {
    const p = this.game.player.pos;
    return this.posts.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < r);
  }

  say(who, line, toast = true) {
    const g = this.game;
    if (who === 'Kamu') g.partner = g.player.model;
    g.voice.say(who, line);
    if (toast) g.ui.toast(who === 'Kamu' ? `"${line}"` : `${who}: "${line}"`);
  }

  // ---------- Bensin ----------
  updateFuel() {
    const { player: pl, state, audio, ui } = this.game;
    const moved = this.last ? Math.hypot(pl.pos.x - this.last.x, pl.pos.z - this.last.z) : 0;
    this.last = { x: pl.pos.x, z: pl.pos.z };
    if (pl.mode === 'motor' && moved < 12) this.tank = burn(this.tank, moved, pl.rules.fuelUse * pl.spec.fuel * (pl.mods?.fuelUseMul ?? 1));
    pl.fuel = pl.spec.fuel ? this.tank : 100; // sepeda tidak butuh bensin
    if (this.tank <= 0 && !this.emptySaid) {
      this.emptySaid = true;
      audio.play('fail');
      this.say('Kamu', S.FUEL_EMPTY);
      ui.toast('Bensin habis! Dorong pelan ke warung bensin, atau tekan B untuk minta diantar.');
    } else if (this.tank < 18 && !this.lowWarned) {
      this.lowWarned = true;
      this.say('Kamu', S.FUEL_LOW);
      ui.toast('Bensin menipis. Cari botol bensin eceran atau SPBU.');
    }
    if (this.tank > 25) this.lowWarned = false;
    if (this.tank > 0) this.emptySaid = false;
  }

  deal(name) {
    const base = BENSIN[name];
    return { ...base, price: priced(base.price, this.game.player.rules.price * (this.game.player.mods?.repairPriceMul ?? 1)) };
  }

  async refuel(kind) {
    const { state, ui, audio, persist, player, homes } = this.game;
    if (this.tank > 92) return ui.toast('Tangki masih penuh.');
    const voice = kind === 'spbu' ? 'Petugas SPBU' : 'Penjual Bensin';
    let deal = this.deal(kind);
    let debt = false;
    if (state.money < deal.price) {
      if (this.tank > 15) return ui.toast(`Uangmu kurang. Butuh ${money(deal.price)}.`);
      deal = this.deal('utang');
      debt = true;
    }
    player.stop();
    const ctx = homes?.prepareRefuel(kind) || null;
    const who = ctx?.name || voice;
    this.game.partner = ctx?.actor?.mesh || null;
    try {
      const lines = [];
      if (ctx?.emergency) lines.push([who, 'Sudah tutup sih, tapi kasihan kalau dorong motor malam-malam. Ini saya bukakan dulu.', ctx.actor.voice]);
      lines.push([who, debt ? S.FUEL_DEBT : pick(kind === 'spbu' ? S.SPBU_LINES : S.ECERAN_LINES), voice]);
      await ui.dialog(lines);
      state.money -= deal.price;
      this.tank = Math.min(100, this.tank + deal.fill);
      audio.play('coin');
      ui.toast(deal.price ? `Bensin diisi: -${money(deal.price)} (sekarang ${Math.round(this.tank)}%)` : 'Dapat bensin utangan. Warga memang baik.', 'good');
      persist();
    } finally {
      homes?.finishRefuel(ctx, kind);
    }
  }

  // Penjual bensin mengantar saat motor mogok jauh dari mana-mana.
  async rescue() {
    const { state, ui, audio, persist } = this.game;
    const delivery = this.deal('antar');
    const paid = state.money >= delivery.price;
    await ui.dialog([['Penjual Bensin', paid ? S.FUEL_DELIVERY : S.FUEL_DEBT]]);
    if (paid) state.money -= delivery.price;
    this.tank = Math.max(this.tank, paid ? BENSIN.antar.fill : BENSIN.utang.fill);
    audio.play('ok');
    persist();
  }

  // ---------- Begal ----------
  allowed() {
    const { state, run } = this.game;
    return state.settings.begal && state.stage !== 'intro' && !this.game.festival && !['delivery', 'escort'].includes(run?.quest.type);
  }

  startChase(behind = 46, reason = 'begal') {
    const pl = this.game.player;
    const back = { x: pl.pos.x - Math.sin(pl.heading) * behind, z: pl.pos.z - Math.cos(pl.heading) * behind };
    this.chase = { phase: 'warning', time: 0, path: [back, { x: pl.pos.x, z: pl.pos.z }], at: { ...back }, step: 1, gap: behind, hold: 0, reason };
    this.exposure = 0;
    this.game.audio.play('warning');
    if (reason === 'rampas') {
      this.say('Kamu', S.RAMPAS_WARNING);
      this.game.ui.banner('Warga Mengejarmu!', 'Kendaraan itu bukan milikmu. Terus melaju jauh dari mereka, atau berhenti dan kembalikan (F).');
      return;
    }
    this.say('Kamu', S.BEGAL_WARNING);
    this.game.ui.banner('Awas, Ada yang Mengikuti!', 'Terus melaju ke kampung atau pos ronda. K = klakson.');
  }

  endChase(result) {
    if (!this.chase) return;
    const reason = this.chase.reason;
    this.chase = null;
    this.cooldown = 260 * this.game.player.rules.begalRest;
    for (const m of [...this.chasers, ...this.hunters]) m.visible = false;
    if (reason === 'rampas') {
      if (result === 'lolos') this.game.rides.escaped();
      return;
    }
    const { audio, ui, state, persist } = this.game;
    if (result === 'warga') {
      audio.play('kentongan');
      this.say('Ketua Ronda', pick(S.RONDA_RESCUE));
      ui.banner('Selamat!', 'Warga keluar, para pengejar kabur.');
      state.escapes = (state.escapes || 0) + 1;
      persist();
    } else if (result === 'lolos') {
      audio.play('ok');
      this.say('Kamu', S.BEGAL_LOST);
      state.escapes = (state.escapes || 0) + 1;
      persist();
    }
  }

  async caught() {
    const { state, ui, player, persist, voice } = this.game;
    this.endChase(null);
    player.stop();
    const lost = robbery(state.money, player.rules.robShare * (player.mods?.robShareMul ?? 1), player.rules.robMax);
    state.money -= lost;
    persist();
    voice.stop();
    document.querySelector('#toasts').replaceChildren();
    await ui.dialog([
      ['Pencerita', S.CAUGHT_STORY, 'Pencerita'],
      ['Kamu', S.CAUGHT_ME],
      ['Ketua Ronda', S.CAUGHT_HELP],
    ]);
    ui.toast(lost ? `Uang hilang ${money(lost)}. Kamu selamat, itu yang penting.` : 'Dompetmu kosong. Mereka pergi dengan tangan hampa.');
    state.hour = (state.hour + 0.6) % 24;
  }

  honk() {
    const { audio, player } = this.game;
    audio.play(player.mode === 'motor' ? player.spec.horn : 'whistle');
    this.game.life.crowd.honk(player.pos);
    const c = this.chase;
    if (!c || c.phase !== 'chase' || this.honkWait > 0 || c.reason === 'rampas') return;
    this.honkWait = 6;
    const p = player.pos;
    const help = this.postNear(75) || this.world.settlement.items.some((i) => i.type !== 'tiang' && i.type !== 'lampu' && i.type !== 'saung' && i.type !== 'pabrik' && Math.hypot(i.x - p.x, i.z - p.z) < 45);
    if (help) return this.endChase('warga');
    c.hold = 1.4 * (player.mods?.honkHoldMul ?? 1); // pengejar ragu sebentar
    this.game.ui.toast('Klakson panjang! Mereka ragu sebentar. Terus cari permukiman.');
  }

  updateChase(dt) {
    const { player: pl, state, ui } = this.game;
    this.cooldown -= dt;
    this.honkWait -= dt;
    this.convoy -= dt;
    const c = this.chase;
    if (!c) {
      const exposed = this.allowed() && !this.game.crew?.has('pengawal') && this.cooldown <= 0 && this.convoy <= 0 && isNight(state.hour) && pl.mode === 'motor'
        && pl.speed > 6 && isLonely(this.zone()) && !this.postNear(60) && this.world.terrain.onRoad(pl.pos.x, pl.pos.z, 12)
        && !PLACES.some((t) => Math.hypot(pl.pos.x - t.x, pl.pos.z - t.z) < t.pad + 40);
      if (exposed) {
        this.exposure += dt;
        if (this.exposure > this.need * pl.rules.begalWait * (pl.mods?.begalWaitMul ?? 1)) {
          this.need = 6 + Math.random() * 14;
          this.startChase();
        }
      } else this.exposure = Math.max(0, this.exposure - dt * 0.5);
      return;
    }
    if (ui.busy) return;
    c.time += dt;
    // Jejak pemain: pengejar mengikuti jalur yang sama, tidak menembus kebun.
    const lastPoint = c.path[c.path.length - 1];
    if (Math.hypot(pl.pos.x - lastPoint.x, pl.pos.z - lastPoint.z) > 2) c.path.push({ x: pl.pos.x, z: pl.pos.z });
    if (Math.hypot(pl.pos.x - lastPoint.x, pl.pos.z - lastPoint.z) > 40 || pl.mode === 'boat') return this.endChase(null);
    if (c.phase === 'warning' && c.time > 2.8) {
      c.phase = 'chase';
      this.game.audio.play('rev');
    }
    c.hold -= dt;
    const surface = pl.surface === DIRT ? CHASER_SPEED.dirt : pl.surface >= BROKEN ? CHASER_SPEED.broken : CHASER_SPEED.dry;
    // Kalau tertinggal jauh mereka memacu lebih kencang, supaya tegangnya terasa.
    const base = pl.wet > 0.5 ? Math.min(surface, CHASER_SPEED.wet) : surface;
    const push = clamp((c.gap - 22) / 8, 0, 3.5);
    // Pengejar warga bukan pembalap: sedikit di bawah kecepatan puncak kendaraan curian, dan
    // butuh waktu menyalakan motor dulu. Terus melaju berarti bisa lolos; berhenti pasti terkejar.
    const warga = c.reason === 'rampas';
    const cap = warga ? Math.max(4.5, topSpeed(pl.spec) * 0.88) : Infinity;
    const start = warga ? clamp(Math.abs(pl.speed) * 0.5, 1.5, 9) : clamp(Math.abs(pl.speed), 6, 16);
    const pace = Math.min(cap, c.phase === 'warning' ? start : c.hold > 0 ? 7 : (base + push) * pl.rules.chaser * (warga ? 0.86 : 1));
    c.pace = damp(c.pace ?? pace, pace, 1.5, dt);
    let walk = c.pace * dt;
    while (walk > 0 && c.step < c.path.length) {
      const to = c.path[c.step];
      const d = Math.hypot(to.x - c.at.x, to.z - c.at.z);
      if (d <= walk) {
        walk -= d;
        c.at = { x: to.x, z: to.z };
        c.step++;
      } else {
        c.yaw = Math.atan2(to.x - c.at.x, to.z - c.at.z);
        c.at.x += ((to.x - c.at.x) / d) * walk;
        c.at.z += ((to.z - c.at.z) / d) * walk;
        walk = 0;
      }
    }
    c.gap = Math.hypot(pl.pos.x - c.at.x, pl.pos.z - c.at.z);
    const yaw = c.yaw ?? pl.heading;
    (c.reason === 'rampas' ? this.hunters : this.chasers).forEach((m, k) => {
      const side = k ? 1 : -0.4, back = k * 3.4;
      const x = c.at.x - Math.sin(yaw) * back + Math.cos(yaw) * side, z = c.at.z - Math.cos(yaw) * back - Math.sin(yaw) * side;
      m.visible = true;
      m.position.set(x, this.world.ground(x, z), z);
      m.rotation.y = angleDamp(m.rotation.y, yaw, 10, dt);
    });

    if (c.phase !== 'chase') return;
    if (c.reason === 'rampas') {
      // Di permukiman warga ikut mengepung kalau teriakan pengejar masih terdengar (jaraknya dekat).
      const crowd = (isSettled(this.zone()) && c.time > 8) || this.postNear(20) || PLACES.some((t) => Math.hypot(pl.pos.x - t.x, pl.pos.z - t.z) < t.pad);
      if (crowd && c.gap < 30) return this.game.rides.busted('warga');
      if (c.gap > 75 || c.time > 30) return this.endChase('lolos');
      if (c.gap < 2.4) this.game.rides.busted('kejar');
      return;
    }
    if (isSettled(this.zone()) && c.time > 5) return this.endChase('warga');
    if (this.postNear(20)) return this.endChase('warga');
    if (PLACES.some((t) => Math.hypot(pl.pos.x - t.x, pl.pos.z - t.z) < t.pad)) return this.endChase('warga');
    if (c.gap > 105 || c.time > 55) return this.endChase('lolos');
    if (c.gap < 2.4) this.caught();
  }

  updateConvoy(dt) {
    const pl = this.game.player;
    const on = this.convoy > 0;
    this.escorts.forEach((m, k) => {
      if (!on) return (m.visible = false);
      const side = k ? 1.6 : -1.6;
      const x = pl.pos.x - Math.sin(pl.heading) * (4.5 + k * 1.6) + Math.cos(pl.heading) * side;
      const z = pl.pos.z - Math.cos(pl.heading) * (4.5 + k * 1.6) - Math.sin(pl.heading) * side;
      if (!m.visible || Math.hypot(m.position.x - x, m.position.z - z) > 30) m.position.set(x, 0, z);
      m.visible = true;
      m.position.set(damp(m.position.x, x, 5, dt), 0, damp(m.position.z, z, 5, dt));
      m.position.y = this.world.ground(m.position.x, m.position.z);
      m.rotation.y = angleDamp(m.rotation.y, pl.heading, 8, dt);
    });
    if (this.wasConvoy && !on) this.say('Ketua Ronda', S.CONVOY_END);
    this.wasConvoy = on;
  }

  async visitPost() {
    const { ui, state, persist, audio } = this.game;
    const night = isNight(state.hour);
    const what = await ui.choice('Ketua Ronda', night ? S.RONDA_NIGHT : S.RONDA_DAY, night ? [
      { label: 'Numpang tunggu sampai pagi', value: 'pagi' }, { label: 'Minta teman konvoi', value: 'konvoi' }, { label: 'Lanjut sendiri', value: null },
    ] : [{ label: 'Ada tips aman, Pak?', value: 'tips' }, { label: 'Pamit', value: null }]);
    if (what === 'pagi') {
      state.hour = 6.2;
      state.settings.time = 'berjalan'; // waktu yang dikunci dilepas supaya paginya benar-benar datang
      this.cooldown = 60;
      audio.play('ok');
      ui.banner('Pagi, Aman', 'Kopi pos ronda memang tidak ada lawan.');
    } else if (what === 'konvoi') {
      this.convoy = 100;
      this.say('Ketua Ronda', S.CONVOY_START);
    } else if (what === 'tips') await ui.dialog([['Ketua Ronda', S.RONDA_TIPS]]);
    persist();
  }

  // ---------- Orang minta tumpangan di jalan sepi ----------
  stopStranger() {
    if (!this.stranger) return;
    this.scene.remove(this.stranger.mesh);
    this.stranger = null;
  }

  updateStranger(dt) {
    const { player: pl, state, ui } = this.game;
    this.strangerCooldown -= dt;
    const s = this.stranger;
    if (!s) {
      if (this.strangerCooldown > 0 || !this.allowed() || this.chase || this.convoy > 0 || !isNight(state.hour) || pl.mode !== 'motor' || pl.speed < 9 || !isLonely(this.zone())) return;
      this.strangerCooldown = 20;
      if (Math.random() > 0.35) return;
      const near = this.world.terrain.nearRoad(pl.pos.x, pl.pos.z, 9);
      if (!near) return;
      const road = this.world.terrain.roads[near.ri];
      const ahead = Math.sin(pl.heading) * (road[Math.min(road.length - 1, near.i + 1)].x - road[near.i].x) + Math.cos(pl.heading) * (road[Math.min(road.length - 1, near.i + 1)].z - road[near.i].z) > 0 ? 1 : -1;
      const i = near.i + ahead * 17;
      if (i < 2 || i > road.length - 3) return;
      const at = this.beside(near.ri, i, 4.4);
      const mesh = person({ shirt: 0x4a4f5a, hat: null });
      mesh.position.set(at.x, this.world.ground(at.x, at.z), at.z);
      this.scene.add(mesh);
      this.stranger = { mesh, called: false, closest: 1e9, asked: false };
      this.strangerCooldown = 210;
      return;
    }
    const d = Math.hypot(pl.pos.x - s.mesh.position.x, pl.pos.z - s.mesh.position.z);
    s.closest = Math.min(s.closest, d);
    s.mesh.rotation.y = angleDamp(s.mesh.rotation.y, Math.atan2(pl.pos.x - s.mesh.position.x, pl.pos.z - s.mesh.position.z), 6, dt);
    animatePerson(s.mesh, dt, 0);
    s.mesh.userData.arms[0].rotation.z = -2.2 + Math.sin(performance.now() / 160) * 0.4; // melambai
    if (!s.called && d < 38) {
      s.called = true;
      this.say('Orang Asing', S.STRANGER_CALL);
    }
    if (!s.asked && d < 7 && Math.abs(pl.speed) < 3 && !ui.busy) {
      s.asked = true;
      this.askRide();
    } else if (d > 80) {
      if (s.closest < 30 && !s.asked) ui.toast('Kamu memilih terus melaju. Di jalan sepi malam hari, itu keputusan aman. Kalau ada yang butuh bantuan, kabari pos ronda.', 'good');
      this.stopStranger();
    }
  }

  async askRide() {
    const { ui } = this.game;
    this.game.partner = this.stranger.mesh;
    const what = await ui.choice('Orang Asing', S.STRANGER_ASK, [{ label: 'Boleh, naik', value: true }, { label: 'Maaf, saya kabari pos ronda saja', value: false }]);
    if (what === true) {
      this.stopStranger();
      this.say('Kamu', S.STRANGER_TRAP);
      this.cooldown = 0;
      this.startChase(30);
    } else ui.toast('Kamu menolak dengan sopan. Gas pelan, tetap waspada.', 'good');
  }

  // ---------- Posko, sapi, truk ----------
  async donate(posko) {
    const { ui, state, audio, persist } = this.game;
    this.game.partner = posko.folk[1];
    const what = await ui.choice('Warga Posko', S.POSKO_ASK, [{ label: 'Sumbang Rp5.000', value: 5000 }, { label: 'Sumbang Rp10.000', value: 10000 }, { label: 'Lain kali, ya', value: 0 }], { as: 'Warga Ibu' });
    if (!what) return;
    if (state.money < what) return ui.toast('Uangmu tidak cukup. Doa juga diterima.');
    state.money -= what;
    state.donated = (state.donated || 0) + what;
    posko.given = true;
    audio.play('coin');
    persist();
    await ui.dialog([['Warga Posko', S.POSKO_THANKS, 'Warga Ibu']]);
    ui.toast(`Total sumbanganmu untuk jalan: ${money(state.donated)}`, 'good');
  }

  updateAmbient(dt) {
    const pl = this.game.player, p = pl.pos;
    for (const post of this.posko) {
      const near = Math.hypot(p.x - post.x, p.z - post.z) < 240;
      post.desk.visible = near;
      for (const f of post.folk) {
        f.visible = near;
        if (near) animatePerson(f, dt, 0);
      }
    }
    for (const herd of this.herds) {
      const near = Math.hypot(p.x - herd.x, p.z - herd.z) < 230;
      for (const c of herd.cows) {
        c.mesh.visible = near;
        if (!near) continue;
        c.wait -= dt;
        if (c.wait <= 0) {
          c.off += c.dir * 1.1 * dt;
          if (Math.abs(c.off) > 8) {
            c.dir = -Math.sign(c.off);
            c.off = Math.sign(c.off) * 8;
            c.wait = 3 + this.rand() * 9;
          }
        }
        // Menyeberang tegak lurus jalan.
        const x = c.base.x + Math.cos(c.base.yaw) * c.off + (c.shove?.x || 0), z = c.base.z - Math.sin(c.base.yaw) * c.off + (c.shove?.z || 0);
        c.mesh.position.set(x, this.world.ground(x, z), z);
        c.mesh.rotation.y = c.base.yaw + (c.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
        const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz), min = pl.mode === 'motor' ? 1.25 : 1;
        if (pl.mode !== 'boat' && d < min && d > 0.01) {
          // Sapi 400 kg: motor yang menabraknya yang paling banyak terpental.
          const nx = dx / d, nz = dz / d, mine = pl.velocity(), cow = { x: 0, z: 0 };
          const hard = collide(mine, cow, nx, nz, pl.mode === 'motor' ? 165 : 65, 400, 0.1, 0.4);
          p.x = x + nx * min;
          p.z = z + nz * min;
          if (hard > 0) pl.setVelocity(mine);
          if (hard > 2.5) {
            c.shove ||= { x: 0, z: 0 };
            c.shove.x += cow.x * 0.25;
            c.shove.z += cow.z * 0.25;
            c.wait = 4;
            pl.bang(hard, 'hewan', nx, nz);
            this.say('Kamu', S.COW_BUMP);
          }
        }
      }
    }
    if (this.stuck && !this.stuck.said && Math.hypot(p.x - this.stuck.x, p.z - this.stuck.z) < 28 && !this.game.ui.busy) {
      this.stuck.said = true;
      this.say('Warga', S.STUCK_TRUCK);
    }
  }

  // Aksi tambahan di posisi sekarang.
  actions() {
    const { player: pl, state } = this.game;
    if (pl.mode === 'boat' || this.chase) return [];
    const p = pl.pos;
    const close = (o, r) => Math.hypot(p.x - o.x, p.z - o.z) < r;
    if (pl.mode === 'motor') {
      if (Math.abs(pl.speed) > 4) return [];
      const stop = this.fuelStops.find((s) => close(s, s.kind === 'spbu' ? 8 : 5));
      if (stop && pl.spec.fuel && this.tank <= 92) {
        const deal = this.deal(stop.kind);
        return [['E', stop.kind === 'spbu' ? `Isi penuh di SPBU (${money(deal.price)})` : `Beli bensin eceran (${money(deal.price)})`, () => this.refuel(stop.kind)]];
      }
    }
    const post = this.postNear(6);
    if (post) return [['E', 'Mampir pos ronda', () => this.visitPost()]];
    const posko = this.posko.find((k) => !k.given && close(k, 7));
    if (posko) return [['E', 'Posko tambal jalan', () => this.donate(posko)]];
    return [];
  }

  update(dt) {
    this.updateFuel();
    this.updateChase(dt);
    this.updateConvoy(dt);
    this.updateStranger(dt);
    this.updateAmbient(dt);
  }
}
