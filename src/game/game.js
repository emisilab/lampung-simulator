// Logika permainan: misi, interaksi, benda yang bisa dipungut, dan finale.
import { Solids } from '../actors/solids.js';
import { clampRep } from './vehicle-rules.js';
import * as THREE from 'three';
import { person, animatePerson, talkPerson, sit, elephant, animateElephant, box, ball, cone, cyl, group, mat, bake } from '../world/models.js';
import { label } from '../world/landmarks.js';
import { PLACES, VILLAGES, place, ISLANDS } from '../world/geo.js';
import { buildGraph, findRoute, departure, routeText } from '../world/route.js';
import { pointOf, journeyById, journeyTarget, advanceJourney, reached, DISCLAIMER } from './journeys.js';
import { QUESTS, INTRO, FINALE, TAMONG_HINTS, PANTUN, SHOP_ITEMS, WARUNG_GOSSIP, PARKING_LINES, NOT_YET, RESUME_ASK, ALL_DONE, AFTER_END } from './content.js';
import * as T from './talk.js';
import { MINIGAMES } from '../ui/minigames.js';
import { h } from '../ui/ui.js';
import { Splashes } from '../world/potholes.js';
import { MudScreen } from '../world/weather.js';
import { Street } from './street.js';
import { Rides } from './rides.js';
import { Crew } from './crew.js';
import { Homes } from './homes.js';
import { Hajatan } from './hajatan.js';
import { nextTrackId, trackById, normalizeRideMusic, normalizeMusicSource, parseMusicUrl } from '../core/music.js';
import {
  SHELTER_ZONES,
  isRaining,
  findShelterAt,
  nearestShelterInfo,
  stepPlayerWetness,
} from './shelter-rules.js';
import { compass, distanceWords } from './npc-rules.js';
import { chatAgent, greetingFor, rapportOf } from './folk.js';
import { STALLS } from './local-rules.js';
import { ASK } from './talk-npc.js';
import { priced } from './street-rules.js';
import { placeProfile, ZONE_FACTS } from '../data/lampung-kb.js';
import { statBudget, hatDefaultHex, normalizeCharacter } from './character.js';
import { rng, angleDamp, clamp } from '../core/math.js';

export const rupiah = (n) => 'Rp' + n.toLocaleString('id-ID');

export class Game {
  constructor({ world, scene, player, rig, life, weather = null, ui, audio, voice, map, state, persist, snapshot }) {
    Object.assign(this, { world, scene, player, rig, life, weather, ui, audio, voice, map, state, persist, snapshot });
    this.greetCooldown = 8;
    this.partner = null; // model karakter yang sedang diajak bicara
    this.talker = null;
    this.rand = rng(808);
    this.time = 0;
    this.items = []; // benda misi pisang
    this.run = null; // keadaan misi aktif
    this.fireworks = [];
    this.festival = false;
    this.parkingCooldown = 40;
    this.currentPlace = null;
    this.currentVillage = null;
    this.nearLocality = null;
    this.graph = world.graph ||= buildGraph(world.terrain);
    this.route = null; // rute jalan menuju tujuan sekarang, digambar di peta
    this.routeKey = '';
    this.routeAge = 0;
    this.seenPlaceFacts = new Set(['balam']);
    this.seenZoneFacts = new Set(['kota', 'kampung']);
    this.zoneFactCooldown = 30;
    this.jumpWas = true;
    this.buildNpcs();
    this.buildCoins();
    this.buildScrolls();
    this.buildMarkers();
    this.syncCharacter();
    player.tire = state.tire;
    this.splashes = new Splashes(scene);
    this.mud = new MudScreen();
    this.trail = 0;
    this.bumpCooldown = 0;
    this.street = new Street(this);
    state.rep ??= 50;
    state.rapport ||= {};
    state.crew ||= [];
    // Tangki Si Jalu disimpan di state supaya ikut tersimpan.
    Object.defineProperty(player.jalu, 'fuel', { get: () => state.fuel, set: (v) => { state.fuel = v; }, configurable: true });
    this.crew = new Crew(this);
    this.rides = new Rides(this);
    this.homes = new Homes(this);
    this.hajatan = new Hajatan(this);
    this.musicTipShown = false;
    this.shelter = null;
    this.playerWetness = 0;
    this.shelteringSit = false;
    this.rainTipShown = false;
    this.shelterGrid = new Map();
    for (const it of this.world.settlement.items) {
      if (!SHELTER_ZONES[it.type]) continue;
      const k = `${Math.floor(it.x / 64)},${Math.floor(it.z / 64)}`;
      if (!this.shelterGrid.has(k)) this.shelterGrid.set(k, []);
      this.shelterGrid.get(k).push(it);
    }
    this.solids = new Solids({
      player, life: this.life, world: this.world,
      parked: () => this.rides.fleet.parked,
      quest: () => [this.tamong, ...this.npcs],
      extra: () => this.homes.people(),
      onPerson: (a, hard, line) => this.bumpPerson(a, hard, line),
      onVehicle: (v, hard, tipped) => this.bumpVehicle(v, hard, tipped),
    });
    player.fuel = state.fuel;
    if (state.active) this.startRun(this.quest(state.active), true);
  }

  syncCharacter() {
    this.state.character = normalizeCharacter(this.state.character, this.state);
    this.state.hat = this.state.character.look.hat;
    this.player.applyCharacter(this.state.character);
    this.ui.playerName = this.state.character.name || 'Kamu';
  }

  notifyBudgetGain(before) {
    const after = statBudget(this.state);
    if (after > before) this.ui.toast(`Poin atribut naik (${after} poin)! Tekan C untuk tingkatkan karakter.`, 'good');
  }

  quest(id) {
    return QUESTS.find((q) => q.id === id);
  }

  // Titik kosong terdekat: bukan di jalan, bukan di air, tidak di dalam benda.
  spot(x, z, minH = 1.2) {
    for (let i = 0; i < 400; i++) {
      const a = i * 2.39996, r = Math.sqrt(i) * 1.5;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (this.world.y(px, pz) < minH || this.world.terrain.onRoad(px, pz)) continue;
      const probe = { x: px, z: pz };
      if (!this.world.resolve(probe, 0.8)) return { x: px, z: pz };
    }
    return { x, z };
  }

  seaSpot(x, z) {
    for (let r = 0; r < 300; r += 8)
      for (let k = 0; k < 24; k++) {
        const px = x + Math.cos((k / 24) * Math.PI * 2) * r, pz = z + Math.sin((k / 24) * Math.PI * 2) * r;
        if ([[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18]].every(([a, b]) => this.world.y(px + a, pz + b) < -3)) return { x: px, z: pz };
      }
    return { x, z };
  }

  makeNpc(name, look, x, z) {
    const at = this.spot(x, z);
    const mesh = person(look);
    mesh.position.set(at.x, this.world.ground(at.x, at.z), at.z);
    const tag = label(name, { size: 0.46, bg: '#24140f' });
    tag.position.y = 3.35;
    mesh.add(tag);
    this.scene.add(mesh);
    this.world.colliders.push({ x: at.x, z: at.z, r: 0.45 });
    this.world.buildHash();
    return { name, mesh, x: at.x, z: at.z };
  }

  buildNpcs() {
    this.tamong = this.makeNpc('Tamong', { shirt: 0xf3ead2, pants: 0x3a2a1e, hair: 0xcfcbc4, hat: 'peci', sarong: 0x6f1f2a }, place('balam').x - 10, place('balam').z - 8);
    this.npcs = QUESTS.map((q) => {
      const p = place(q.place);
      return { ...this.makeNpc(q.npc.name, q.npc.look, p.x + q.offset[0], p.z + q.offset[1]), quest: q };
    });
    const s = place('siger');
    this.siger = this.spot(s.x - 6, s.z + 6);
  }

  buildCoins() {
    const geo = new THREE.CylinderGeometry(0.34, 0.34, 0.09, 12);
    geo.rotateX(Math.PI / 2);
    const material = new THREE.MeshLambertMaterial({ color: 0xffc928, emissive: 0x6b4a00 });
    const spots = [];
    for (const road of this.world.terrain.roads)
      for (let i = 9; i < road.length - 4; i += 38)
        for (let k = 0; k < 3; k++) {
          const p = road[Math.min(road.length - 1, i + k)];
          spots.push({ x: p.x, z: p.z, y: this.world.ground(p.x, p.z) + 0.85 });
        }
    this.coinSpots = spots;
    this.coinTaken = new Set(this.state.coins);
    this.coinMesh = new THREE.InstancedMesh(geo, material, spots.length);
    this.coinMesh.frustumCulled = false;
    this.scene.add(this.coinMesh);
    this.coinDummy = new THREE.Object3D();
  }

  buildScrolls() {
    const hideouts = [
      ['balam', 34, -40], ['siger', 20, 12], ['kambas', 44, 22], ['liwa', -34, 20], ['krui', 22, 26], ['kiluan', -18, -22],
      ['metro', 26, -28], ['menggala', -26, 20], ['pringsewu', -30, -16], ['kalianda', -26, 18], ['kotaagung', 18, -20], ['terbanggi', 10, -40],
    ];
    this.scrolls = hideouts.map(([id, dx, dz], i) => {
      const at = this.spot(place(id).x + dx, place(id).z + dz);
      const roll = cyl(0.3, 0.3, 1.3, 0xf3e2b8);
      roll.rotation.z = Math.PI / 2;
      const mesh = group(roll, box(0.2, 0.68, 0.68, 0xb8231a));
      const glow = new THREE.Mesh(new THREE.TorusGeometry(1, 0.07, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
      mesh.add(glow);
      mesh.scale.setScalar(0.65);
      mesh.position.set(at.x, this.world.ground(at.x, at.z) + 1.4, at.z);
      mesh.visible = !this.state.pantun.includes(i);
      this.scene.add(mesh);
      return { mesh, glow };
    });
  }

  buildMarkers() {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 90, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.beam = beam;
    this.scene.add(beam);
    const gate = () => {
      const m = new THREE.Mesh(new THREE.TorusGeometry(4, 0.32, 8, 28), new THREE.MeshBasicMaterial({ color: 0xffc928 }));
      m.visible = false;
      this.scene.add(m);
      return m;
    };
    this.gate = gate();
    this.bang = (() => {
      const make = () => {
        const g = bake(group(cone(0.34, 0.8, 0xffd23f, 0, 0, 0, 6), ball(0.22, 0xffd23f, 0, 0.75, 0)));
        g.children.forEach((m) => (m.material = new THREE.MeshBasicMaterial({ color: 0xffd23f })));
        this.scene.add(g);
        return g;
      };
      return [make(), ...this.npcs.map(make)];
    })();
  }

  // ---------- Misi ----------
  startRun(q, resume = false) {
    this.clearRun();
    this.state.active = q.id;
    const run = (this.run = { quest: q, progress: 0 });
    if (q.type === 'collect') {
      const p = place(q.place);
      for (let i = 0; i < q.count; i++) {
        const a = (i / q.count) * Math.PI * 2 + 0.3, d = 24 + this.rand() * 34;
        const at = this.spot(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d);
        const bunch = group();
        for (let k = 0; k < 5; k++) {
          const f = cyl(0.1, 0.16, 0.8, 0xffd21f, (k - 2) * 0.22, Math.abs(k - 2) * 0.08, 0, 6);
          f.rotation.z = (k - 2) * -0.22;
          bunch.add(f);
        }
        bunch.add(box(1.1, 0.14, 0.14, 0x6a8a2a, 0, 0.48, 0));
        const mesh = bake(bunch);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffe27a }));
        mesh.add(ring);
        mesh.position.set(at.x, this.world.ground(at.x, at.z) + 0.8, at.z);
        mesh.scale.setScalar(0.7);
        this.scene.add(mesh);
        this.items.push(mesh);
      }
    } else if (q.type === 'escort') {
      const k = this.world.spots.kandang;
      const at = this.spot(k.x - 72, k.z + 38);
      const baby = elephant(0.5);
      baby.position.set(at.x, this.world.ground(at.x, at.z), at.z);
      const tag = label('Gembul', { size: 1.7 });
      tag.position.y = 5.6;
      baby.add(tag);
      this.scene.add(baby);
      run.baby = baby;
      run.following = false;
      run.warned = 0;
    } else if (q.type === 'delivery') {
      const from = place('terbanggi'), to = place('metro');
      const road = this.world.terrain.roads.find((r) => [from, to].every((p) => r.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 14)));
      const index = (p) => road.reduce((best, v, i) => (Math.hypot(v.x - p.x, v.z - p.z) < Math.hypot(road[best].x - p.x, road[best].z - p.z) ? i : best), 0);
      const a = index(from), b = index(to);
      run.gates = Array.from({ length: 6 }, (_, i) => road[Math.round(a + ((b - a) * (i + 1)) / 6)]);
      run.timeLeft = null; // waktu mulai saat naik motor melewati gerbang pertama
    } else if (q.type === 'dolphin') {
      const dock = this.world.docks.find((d) => d.id === 'kiluanDock');
      run.spots = [[-75, 120], [60, 175], [150, 95]].map(([dx, dz]) => this.seaSpot(dock.x + dx, dock.z + dz));
    }
    if (!resume) this.persist();
  }

  clearRun() {
    for (const m of this.items) this.scene.remove(m);
    this.items = [];
    if (this.run?.baby) this.scene.remove(this.run.baby);
    this.run = null;
    this.gate.visible = false;
    this.life.updateDolphins(null, 0);
  }

  async completeQuest() {
    const q = this.run.quest;
    const prevBudget = statBudget(this.state);
    this.clearRun();
    this.state.active = null;
    if (!this.state.done.includes(q.id)) this.state.done.push(q.id);
    const rewardMoney = Math.round((q.reward.money * (this.player.mods?.rewardMul ?? 1)) / 500) * 500;
    this.state.money += rewardMoney;
    this.state.items.push(q.reward.item);
    this.persist();
    this.audio.play('ok');
    await this.ui.dialog(q.outro);
    this.ui.banner(`${q.reward.item} didapat`, `+${rupiah(rewardMoney)} · Bekal ${this.state.done.length}/${QUESTS.length}`);
    this.ui.toast(q.fact, 'fact');
    this.notifyBudgetGain(prevBudget);
    if (this.state.done.length === QUESTS.length) this.ui.toast('Semua bekal lengkap! Tamong menunggu di Menara Siger, Bakauheni.', 'good');
  }

  // ---------- Ngobrol ----------
  async converse({ name, as = name, greet, answers, model, extra = [] }) {
    this.partner = model;
    const opts = { as };
    let first = true;
    for (;;) {
      const options = [
        ...extra,
        { label: T.TOPIC_ASK.daerah, value: 'daerah' },
        { label: T.TOPIC_ASK.jalan, value: 'jalan' },
        answers.pribadi && { label: answers.pribadi()[0], value: 'pribadi' },
        { label: T.RIDDLE_ASK, value: 'tebak' },
        { label: T.BYE_ME, value: 'pamit' },
      ].filter(Boolean);
      const pick = await this.ui.choice(name, greet, options, { ...opts, silent: !first });
      first = false;
      if (pick === null) return;
      if (pick === 'pamit') {
        const bye = T.BYE[Math.floor(Math.random() * T.BYE.length)];
        return this.ui.dialog([[T.ME, T.BYE_ME], [name, bye, as]]);
      }
      if (pick === 'tebak') await this.riddle(name, as);
      else if (pick === 'pribadi') {
        const [ask, reply] = answers.pribadi();
        await this.ui.dialog([[T.ME, ask], [name, reply, as]]);
      } else if (answers[pick]) await this.ui.dialog([[T.ME, ASK[pick] || T.TOPIC_ASK[pick]], [name, answers[pick](), as]]);
      else return pick;
    }
  }

  async riddle(name, as) {
    const i = (this.state.riddleAt || 0) % T.RIDDLES.length;
    const r = T.RIDDLES[i];
    await this.ui.dialog([[T.ME, T.RIDDLE_ASK], [name, r.ask, as]]);
    const pick = await this.ui.choice(name, r.ask, r.options.map((label, value) => ({ label, value })), { as, silent: true });
    if (pick === null) return;
    this.state.riddleAt = i + 1;
    const right = pick === r.answer;
    const solved = (this.state.solved ||= []);
    if (right && !solved.includes(i)) {
      solved.push(i);
      const prize = Math.round((2000 * (this.player.mods?.rewardMul ?? 1)) / 100) * 100;
      this.state.money += prize;
      this.audio.play('coin');
      this.ui.toast(`Tebakan benar: +${rupiah(prize)}`, 'good');
    }
    this.persist();
    await this.ui.dialog([[name, right ? T.RIDDLE_RIGHT : T.RIDDLE_WRONG, as], [name, r.punch, as]]);
  }

  chatNpc(npc) {
    const talk = T.NPC_TALK[npc.name];
    return this.converse({
      name: npc.name, greet: talk.greet, model: npc.mesh,
      answers: { daerah: () => talk.daerah, jalan: () => talk.jalan, pribadi: () => talk.pribadi },
    });
  }

  chatFolk(f) {
    return chatAgent(this, f);
  }

  async talkQuest(npc) {
    const q = npc.quest;
    this.partner = npc.mesh;
    if (this.state.stage === 'intro') return this.ui.dialog([[npc.name, NOT_YET]]);
    if (this.run?.quest.id === q.id) {
      if (q.type === 'minigame') return this.playMinigame(q);
      const what = await this.ui.choice(npc.name, RESUME_ASK, [{ label: 'Lanjutkan', value: 'lanjut' }, { label: 'Ulang dari awal', value: 'ulang' }, { label: 'Ngobrol dulu', value: 'ngobrol' }]);
      if (what === 'ulang') this.startRun(q);
      if (what === 'ngobrol') return this.chatNpc(npc);
      return;
    }
    if (this.state.done.includes(q.id)) return this.chatNpc(npc);
    await this.ui.dialog(q.intro);
    const what = await this.ui.choice(npc.name, q.goal + '.', [{ label: 'Gas, kerjakan', value: 'gas' }, { label: 'Ngobrol dulu', value: 'ngobrol' }, { label: 'Nanti dulu', value: 'nanti' }]);
    if (what === 'ngobrol') return this.chatNpc(npc);
    if (what !== 'gas') return;
    this.startRun(q);
    if (q.type === 'minigame') return this.playMinigame(q);
    this.ui.banner(q.title, q.goal);
  }

  async playMinigame(q) {
    this.voice.stop();
    const win = await MINIGAMES[q.game](this.ui);
    if (win) await this.completeQuest();
    else this.ui.toast('Belum berhasil. Tekan E lagi untuk coba ulang. Santai, tidak ada yang lihat.');
  }

  async talkTamong() {
    this.partner = this.tamong.mesh;
    if (this.state.stage === 'intro') {
      await this.ui.dialog(INTRO);
      this.state.stage = 'bekal';
      this.persist();
      this.ui.banner('Sembilan Bekal Begawi', 'Tekan M untuk memilih tujuan pertama');
      return;
    }
    const talk = T.NPC_TALK.Tamong;
    const done = this.state.stage === 'bebas';
    const pick = await this.converse({
      name: 'Tamong', greet: talk.greet, model: this.tamong.mesh,
      answers: { daerah: () => talk.daerah, jalan: () => talk.jalan, pribadi: () => talk.pribadi },
      extra: [{ label: done ? 'Gimana Begawinya, Tamong?' : 'Minta petunjuk bekal', value: 'petunjuk' }],
    });
    if (pick !== 'petunjuk') return;
    if (done) return this.ui.dialog([['Tamong', AFTER_END]]);
    if (this.state.done.length === QUESTS.length) return this.ui.dialog([['Tamong', ALL_DONE]]);
    this.ui.toast(`Bekal terkumpul ${this.state.done.length} dari ${QUESTS.length}.`);
    return this.ui.dialog([['Tamong', TAMONG_HINTS[Math.floor(Math.random() * TAMONG_HINTS.length)]]]);
  }

  async startFinale() {
    await this.ui.dialog(FINALE);
    this.state.stage = 'bebas';
    this.state.hour = 17.9;
    // Panggung finale: pemain menghadap Menara Siger.
    const s = place('siger');
    this.player.teleport(s.x, s.z + 22, Math.PI);
    this.rig.yaw = Math.PI;
    this.rig.pitch = 0.16;
    this.rig.zoom = 1.7;
    this.rig.snap = true;
    this.state.settings.clock && (this.clockHold = 60);
    this.persist();
    this.audio.play('gong');
    this.startFestival();
    this.ui.banner('Begawi Dimulai!', 'Tamat. Terima kasih sudah keliling Lampung.');
    setTimeout(() => !this.ui.busy && this.showEnding(), 14000);
  }

  startFestival() {
    this.festival = true;
    this.festivalTime = 60;
    const s = place('siger');
    const c = { x: s.x, z: s.z + 8 };
    this.guests = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      const g = person({
        shirt: [0xb8231a, 0x7a2f6b, 0x1f7a8c, 0xe8a020][i % 4], sarong: 0x6f1420,
        hat: i % 2 ? 'siger' : 'peci',
      });
      g.userData.angle = a;
      this.scene.add(g);
      return g;
    });
    this.fireCenter = c;
  }

  showEnding() {
    const mins = Math.round(this.state.playSeconds / 60);
    this.ui.open(this.ui.panel('Tamat: Begawi Sukses', h('div', { class: 'ending' },
      h('p', {}, 'Sembilan bekal terkumpul, keluarga besar kumpul, dan tidak ada yang bertanya "kapan nikah". Setidaknya belum.'),
      h('p', {}, `Waktu bermain ${mins} menit · Pantun ${this.state.pantun.length}/${PANTUN.length} · Uang ${rupiah(this.state.money)} · Foto ${this.state.photos}`),
      h('p', { class: 'motto' }, 'Sang Bumi Ruwa Jurai'),
      h('button', { class: 'big', onclick: () => this.ui.close() }, 'Lanjut jalan-jalan'))),
      { onKey: (c) => c === 'Escape' && this.ui.close() });
  }

  // Harga jajan, lebih murah kalau ada teman pedagang atau karisma/bakat menawar tinggi.
  price(item) {
    return Math.round((item.price * this.crew.shopFactor() * (this.player.mods?.priceMul ?? 1)) / 100) * 100;
  }

  async openShop(shop) {
    const keeper = this.homes?.keeperOfShop(shop);
    if (keeper) this.partner = keeper.mesh;
    const gossip = WARUNG_GOSSIP[Math.floor(this.time) % WARUNG_GOSSIP.length];
    const render = () => {
      const body = h('div', {},
        h('p', { class: 'gossip' }, gossip),
        h('p', {}, `Uangmu: ${rupiah(this.state.money)}`),
        SHOP_ITEMS.map((item, i) => {
          const owned = item.hat && this.state.hats.includes(item.hat);
          const worn = owned && this.state.hat === item.hat;
          return h('button', { class: 'item', onclick: () => buy(item) },
            h('b', {}, `${i + 1}. ${item.name}`), h('span', {}, item.desc),
            h('em', {}, worn ? 'Dipakai (klik: lepas)' : owned ? 'Pakai' : rupiah(this.price(item))));
        }));
      this.ui.open(this.ui.panel(shop.name, body), {
        onClose: () => !this.redrawing && this.voice.stop(),
        onKey: (c) => {
          if (c === 'Escape' || c === 'KeyE') return this.ui.close();
          const item = SHOP_ITEMS[Number(c.replace('Digit', '')) - 1];
          if (item) buy(item);
        },
      });
    };
    const buy = (item) => {
      const owned = item.hat && this.state.hats.includes(item.hat);
      if (!owned) {
        if (this.state.money < this.price(item)) {
          this.audio.play('fail');
          return this.ui.toast('Uang kurang. Warung ini tidak menerima janji.');
        }
        this.state.money -= this.price(item);
      }
      if (item.hat) {
        if (!owned) this.state.hats.push(item.hat);
        const nextHat = owned && this.state.hat === item.hat ? null : item.hat;
        this.state.hat = nextHat;
        this.state.character.look.hat = nextHat;
        if (nextHat) this.state.character.look.hatColor = hatDefaultHex(nextHat);
        this.syncCharacter();
      } else if (item.id === 'kopi') {
        const secs = Math.round(60 * (this.player.mods?.buffDurationMul ?? 1));
        this.player.boost = secs;
        this.ui.toast(`Melek total! Kecepatan naik ${secs} detik.`, 'good');
      } else {
        const secs = Math.round(60 * (this.player.mods?.buffDurationMul ?? 1));
        this.player.jumpBoost = secs;
        this.ui.toast(`Lempok masuk, tenaga loncat naik ${secs} detik.`, 'good');
      }
      this.audio.play('coin');
      this.homes?.onShopBuy(shop);
      this.persist();
      this.redrawing = true;
      render();
      this.redrawing = false;
    };
    render();
    this.voice.say('Penjaga Warung', gossip);
  }

  async parkingEvent() {
    this.parkingCooldown = 150;
    const p = this.player.pos;
    const man = person({ shirt: 0xe8761f, pants: 0x20242c, hat: 'caping' });
    man.position.set(p.x - 2, this.world.ground(p.x - 2, p.z + 1), p.z + 1);
    man.rotation.y = Math.atan2(p.x - man.position.x, p.z - man.position.z);
    this.scene.add(man);
    this.partner = man;
    this.audio.play('whistle');
    const line = PARKING_LINES[Math.floor(Math.random() * PARKING_LINES.length)];
    const pay = await this.ui.choice('Bang Parkir', line, [{ label: 'Bayar Rp2.000', value: true }, { label: '"Cuma sebentar, Bang"', value: false }]);
    if (pay && this.state.money >= 2000) {
      this.state.money -= 2000;
      this.audio.play('coin');
      this.ui.toast('Bang Parkir tersenyum, lalu menghilang. Karcisnya tidak pernah ada.');
    } else this.ui.toast('"Iya deh, sebentar." Sebentar versi dia: selamanya diingat.');
    this.persist();
    setTimeout(() => this.scene.remove(man), 2500);
  }

  takePhoto() {
    this.audio.play('shutter');
    this.state.photos++;
    const img = this.snapshot();
    let caption = this.currentPlace ? this.currentPlace.name : 'Jelajah Lampung';
    const run = this.run;
    const p = this.player.pos;
    if (run?.quest.type === 'dolphin') {
      const s = run.spots[run.progress];
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (this.player.mode === 'boat' && d < 34 && this.facing(s)) {
        run.progress++;
        caption = `Lumba-lumba Kiluan ${run.progress}/${run.quest.count}`;
        this.ui.toast(run.progress < run.quest.count ? 'Jepret! Kawanan berikutnya pindah, ikuti tiang cahaya.' : 'Album penuh!', 'good');
      } else if (d < 60) this.ui.toast(this.player.mode !== 'boat' ? 'Naik perahu dulu.' : !this.facing(s) ? 'Arahkan kamera ke lumba-lumbanya.' : 'Dekati sedikit lagi.');
    } else if (run?.quest.type === 'volcano') {
      const v = ISLANDS[0];
      const d = Math.hypot(p.x - v.x, p.z - v.z);
      if (this.player.mode === 'boat' && d < v.r + 130 && this.facing(v)) {
        run.progress = 1;
        caption = 'Anak Krakatau';
      } else this.ui.toast(d >= v.r + 130 ? 'Terlalu jauh. Dekati dengan perahu.' : 'Arahkan kamera ke gunungnya, dari atas perahu.');
    }
    this.persist();
    this.showPhoto(img, caption);
    if (run && run.progress >= (run.quest.count || 1) && ['dolphin', 'volcano'].includes(run.quest.type)) {
      this.run.completing = true;
      setTimeout(() => this.completeWhenFree(run), 2600);
    }
  }

  completeWhenFree(run) {
    if (this.run !== run) return;
    if (this.ui.busy) return setTimeout(() => this.completeWhenFree(run), 500);
    this.completeQuest();
  }

  facing(target) {
    const dx = target.x - this.player.pos.x, dz = target.z - this.player.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    return (Math.sin(this.rig.yaw) * dx + Math.cos(this.rig.yaw) * dz) / d > 0.82;
  }

  showPhoto(src, caption) {
    const el = document.querySelector('#polaroid');
    el.replaceChildren(h('img', { src, alt: caption }), h('span', {}, caption));
    el.classList.remove('play');
    void el.offsetWidth;
    el.classList.add('play');
  }

  // ---------- Perjalanan dan rute ----------
  // Mulai misi perjalanan. Selain di tingkat Sulit, pemain langsung diantar ke titik berangkat.
  startJourney(id) {
    const j = journeyById(id);
    if (!j) return;
    if (this.street.chase) return this.ui.toast('Selesaikan dulu kejar-kejarannya!');
    const origin = pointOf(j.origin);
    if (this.run) {
      this.clearRun();
      this.state.active = null;
      this.ui.toast('Misi bekal dijeda. Temui pemberi misinya kalau mau mengulang.');
    }
    this.state.nav = null;
    let step = reached(this.player.pos, origin) ? 0 : -1;
    if (step < 0 && !this.player.rules.noTravel) {
      const d = departure(this.graph, origin, pointOf(j.stops[0].id));
      this.player.teleport(d.x, d.z, d.heading);
      this.rig.yaw = d.heading;
      this.rig.snap = true;
      step = 0;
    }
    this.state.journey = { id, step };
    this.ui.close();
    this.ui.banner(j.title, step < 0 ? `Pergi dulu ke titik berangkat: ${origin.name}` : 'Ikuti garis biru di peta kecil');
    this.persist();
  }

  stopJourney() {
    this.state.journey = null;
    this.persist();
  }

  setRideMusic(id, { silent = false } = {}) {
    const clean = normalizeRideMusic(id);
    this.state.settings.rideMusic = clean;
    if (clean !== 'mati' && !this.state.settings.music) {
      this.state.settings.music = true;
      this.audio.setMusic(true);
    }
    this.audio.setRideMusic(clean);
    this.persist();
    if (!silent) {
      const t = trackById(clean);
      const suffix = this.player.mode === 'foot' && clean !== 'mati' ? ' (otomatis diputar saat naik kendaraan)' : '';
      this.ui.toast(`♪ Musik kendaraan: ${t.name}${suffix}`, clean === 'mati' ? '' : 'good');
    }
  }

  cycleRideMusic(dir = 1) {
    const next = nextTrackId(this.state.settings.rideMusic, dir);
    this.setRideMusic(next);
  }

  setMusicSource(src) {
    const clean = normalizeMusicSource(src);
    this.state.settings.musicSource = clean;
    this.audio.setMusicSource(clean);
    this.persist();
    this.ui.toast(clean === 'online' ? 'Sumber musik: Online asli (YouTube / Radio Live).' : 'Sumber musik: Offline (sintesis bawaan).', 'good');
  }

  setCustomMusicUrl(url) {
    const parsed = parseMusicUrl(url);
    if (!parsed) return false;
    this.state.settings.customMusicUrl = String(url).trim();
    this.state.settings.musicSource = 'online';
    this.state.settings.rideMusic = 'kustom';
    if (!this.state.settings.music) {
      this.state.settings.music = true;
      this.audio.setMusic(true);
    }
    this.audio.setMusicSource('online');
    this.audio.setCustomMusicUrl(this.state.settings.customMusicUrl);
    this.audio.setRideMusic('kustom');
    this.persist();
    this.ui.toast('♪ Memutar tautan musik pilihanmu!', 'good');
    return true;
  }

  onBoardVehicle() {
    if (this.musicTipShown) return;
    this.musicTipShown = true;
    const t = trackById(this.state.settings.rideMusic);
    this.ui.toast(`♪ Musik kendaraan: ${t.name}. Tekan V untuk pilih lagu (Remix Lampung online / link sendiri) atau X untuk ganti cepat.`, 'fact');
  }

  // ---------- Berteduh saat hujan ----------
  nearbyShelterBuildings(pos, radius = 2) {
    const out = [];
    const ci = Math.floor(pos.x / 64), cj = Math.floor(pos.z / 64);
    for (let a = ci - radius; a <= ci + radius; a++) {
      for (let b = cj - radius; b <= cj + radius; b++) {
        const list = this.shelterGrid.get(`${a},${b}`);
        if (list) out.push(...list);
      }
    }
    return out;
  }

  updateShelter(dt) {
    const pl = this.player;
    const rain = pl.rain || 0;
    const raining = isRaining(rain);
    const closedVehicleName = pl.mode === 'motor' && pl.spec?.closed ? pl.spec.name : null;
    const prev = this.shelter;
    this.shelter = findShelterAt(pl.pos, {
      buildings: this.nearbyShelterBuildings(pl.pos, 1),
      shops: this.world.shops || [],
      hajatans: this.hajatan?.venues || [],
      indoors: pl.indoors,
      closedVehicleName,
    });
    const hasPoncho = pl.mode === 'motor' && pl.spec?.twoWheel && rain > 0.35 && !this.shelter;
    this.playerWetness = stepPlayerWetness(this.playerWetness, dt, { rain, sheltered: !!this.shelter, hasPoncho });

    if (raining && !this.rainTipShown && !this.ui.busy) {
      this.rainTipShown = true;
      this.ui.toast(
        this.shelter
          ? `Hujan turun! Untung kamu sedang berteduh di ${this.shelter.name}. Tekan U untuk duduk santai / tunggu reda.`
          : 'Hujan turun! Warga pada neduh — cari warung, saung, pos ronda, SPBU, atau tenda hajatan, lalu tekan U untuk berteduh.',
        'fact',
      );
    }
    if (!raining) {
      this.rainTipShown = false;
      this.shelteringSit = false;
    }
    if (raining && this.shelter && !prev && !this.ui.busy && !closedVehicleName) {
      this.ui.toast(`☂ Berteduh di ${this.shelter.name}. Tekan U untuk duduk santai atau tunggu hujan reda.`, 'good');
    }

    // Jika pemain sedang duduk santai berteduh, hentikan bila bergerak, naik kendaraan, atau keluar atap.
    if (this.shelteringSit) {
      if (pl.mode !== 'foot' || Math.abs(pl.speed) > 0.45 || !this.shelter) {
        this.shelteringSit = false;
      } else {
        sit(pl.model);
        pl.model.position.y = pl.pos.y - 0.25;
      }
    }
  }

  waitForRainClear() {
    if (!this.weather) return;
    this.weather.clearRain();
    if (this.state.settings.weather === 'hujan' || this.state.settings.weather === 'gerimis') {
      this.state.settings.weather = 'otomatis';
    }
    this.state.hour = (this.state.hour + 0.55) % 24;
    this.playerWetness = 0;
    this.shelteringSit = false;
    this.player.boost = Math.max(this.player.boost, 25);
    this.audio.play('ok');
    this.persist();
    this.ui.close();
    this.ui.banner('Hujan Sudah Reda', 'Udara sejuk habis hujan · siap lanjut keliling Lampung');
    this.ui.toast('Selesai berteduh! Badan kering dan segar (+tenaga 25 detik).', 'good');
  }

  openShelterMenu() {
    const pl = this.player;
    const rain = pl.rain || 0;
    const raining = isRaining(rain);
    if (!this.shelter) {
      const near = nearestShelterInfo(pl.pos, {
        buildings: this.nearbyShelterBuildings(pl.pos, 4),
        shops: this.world.shops || [],
        hajatans: this.hajatan?.venues || [],
      }, 260);
      if (near) {
        const dir = compass(near.x - pl.pos.x, near.z - pl.pos.z);
        const distTxt = distanceWords(near.dist);
        this.ui.toast(
          raining
            ? `Kamu masih kehujanan! Tempat neduh terdekat: ${near.name} (${distTxt} ke arah ${dir}).`
            : `Tempat berteduh terdekat: ${near.name} (${distTxt} ke arah ${dir}).`,
          'fact',
        );
      } else {
        this.ui.toast('Belum ada bangunan berteduh di dekat sini. Cari warung, saung, SPBU, atau kampung terdekat.');
      }
      return;
    }

    const sh = this.shelter;
    const body = h('div', { class: 'shelter-panel' },
      h('p', { class: 'shelter-loc' }, `☂ ${sh.name}`),
      h('p', {}, raining
        ? (this.playerWetness > 0.35
          ? 'Lumayan basah kena hujan tadi. Enaknya duduk neduh sebentar sambil dengar rintik hujan di atap dan warga sekitar ngobrol.'
          : 'Di bawah atap sini aman dari hujan. Warga sekitar juga ikut neduh sambil nunggu reda.')
        : 'Cuaca sedang tidak hujan, tapi kamu tetap boleh duduk istirahat sebentar di sini.'),
      h('div', { class: 'menu' },
        pl.mode === 'foot' && h('button', {
          type: 'button',
          class: !raining ? 'big' : '',
          onclick: () => {
            this.shelteringSit = !this.shelteringSit;
            this.ui.close();
            this.ui.toast(this.shelteringSit ? `Duduk santai berteduh di ${sh.name}. Gerak (WASD) untuk berdiri lagi.` : 'Berdiri lagi, siap jalan.');
          },
        }, this.shelteringSit ? 'Berdiri lagi' : 'Duduk santai berteduh di sini'),
        raining && h('button', {
          type: 'button',
          class: 'big',
          onclick: () => this.waitForRainClear(),
        }, 'Tunggu sampai hujan reda (+30 menit)'),
        h('button', { type: 'button', onclick: () => this.ui.close() }, 'Lanjut jalan'),
      ),
    );
    this.ui.open(this.ui.panel(raining ? 'Berteduh dari Hujan' : 'Istirahat di Bawah Atap', body), {
      onKey: (c) => ['Escape', 'KeyU', 'KeyE'].includes(c) && this.ui.close(),
    });
  }

  setNav(id) {
    this.state.nav = id ? { id } : null;
    this.routeAge = 0;
    this.persist();
  }

  updateTravel() {
    const pl = this.player;
    // Tidak memotong dialog, pelayaran, kejaran, atau antaran yang sedang dihitung waktunya.
    if (this.ui.busy || pl.mode === 'boat' || this.street.chase || this.run?.timeLeft != null) return;
    const nav = this.state.nav && pointOf(this.state.nav.id);
    if (nav && reached(pl.pos, nav)) {
      this.state.nav = null;
      this.audio.play('ok');
      this.ui.toast(`Sampai di tujuan: ${nav.name}.`, 'good');
      this.persist();
    }
    const t = journeyTarget(this.state.journey);
    if (!t || !reached(pl.pos, t.point)) return;
    const result = advanceJourney(this.state);
    this.audio.play('ok');
    if (!t.stop) {
      this.ui.toast('Titik berangkat. Perjalanan dimulai!', 'good');
      return this.persist();
    }
    this.showStop(t, result);
  }

  showStop({ stop, point, journey }, result) {
    let reward = 0;
    if (result.done && result.first) {
      reward = Math.round((journey.reward * (this.player.mods?.rewardMul ?? 1)) / 500) * 500;
      this.state.money += reward;
    }
    this.persist();
    const next = journeyTarget(this.state.journey);
    const leg = next && findRoute(this.graph, point, next.point);
    const body = h('div', { class: 'stop-card' },
      h('p', {}, h('b', {}, 'Ada apa di sini: '), stop.see),
      h('p', {}, h('b', {}, 'Saran: '), stop.tip),
      next && h('p', { class: 'leg' }, h('b', {}, `Berikutnya: ${next.point.name}`),
        leg ? ` · ${routeText(leg)}${leg.via.length ? ` · lewat ${leg.via.slice(0, 4).join(', ')}` : ''}` : ''),
      result.done && h('p', { class: 'leg' }, h('b', {}, 'Perjalanan selesai! '), reward ? `Uang saku +${rupiah(reward)}.` : 'Hadiahnya sudah pernah diambil.',
        this.state.stage === 'intro' ? ' Sekarang temui Tamong di Bandar Lampung.' : ''),
      h('small', {}, DISCLAIMER),
      h('button', { class: 'big', onclick: () => this.ui.close() }, 'Lanjut jalan'));
    this.ui.open(this.ui.panel(`Sampai: ${point.name}`, body), {
      onKey: (c) => ['Escape', 'Enter', 'KeyE'].includes(c) && this.ui.close(),
    });
  }

  updateRoute(dt, target) {
    this.routeAge -= dt;
    const p = this.player.pos;
    const key = target ? `${Math.round(target.x / 8)},${Math.round(target.z / 8)}` : '';
    if (key === this.routeKey && this.routeAge > 0) return;
    this.routeKey = key;
    this.routeAge = 1;
    const wanted = target && this.player.mode !== 'boat' && this.world.y(target.x, target.z) > 0.5
      && Math.hypot(target.x - p.x, target.z - p.z) > (target.travel ? 40 : 160);
    this.route = wanted ? findRoute(this.graph, p, target) : null;
  }

  // Tujuan yang ditunjuk tiang cahaya dan peta.
  target() {
    const run = this.run;
    if (run) {
      const q = run.quest, p = this.player.pos;
      if (q.type === 'minigame') {
        const n = this.npcs.find((k) => k.quest === q);
        return { x: n.x, z: n.z, text: q.goal };
      }
      if (q.type === 'collect') {
        const item = this.items.reduce((best, m) => (!best || m.position.distanceTo(p) < best.position.distanceTo(p) ? m : best), null);
        return item && { x: item.position.x, z: item.position.z, text: `Pisang ${run.progress}/${q.count}` };
      }
      if (q.type === 'escort') {
        const k = this.world.spots.kandang;
        return run.following ? { x: k.x, z: k.z, text: 'Tuntun Gembul ke kandang (jalan kaki)' } : { x: run.baby.position.x, z: run.baby.position.z, text: 'Cari Gembul' };
      }
      if (q.type === 'delivery') {
        const g = run.gates[run.progress];
        const timer = run.timeLeft == null ? 'Naik motor, lewati gerbang emas' : `Antar nanas · ${Math.ceil(run.timeLeft)} detik`;
        return { x: g.x, z: g.z, text: `${timer} (${run.progress}/${run.gates.length})` };
      }
      if (q.type === 'dolphin' && run.progress < q.count) {
        if (this.player.mode !== 'boat') {
          const d = this.world.docks.find((k) => k.id === 'kiluanDock');
          return { x: d.x, z: d.z, text: 'Naik perahu di Dermaga Kiluan' };
        }
        return { ...run.spots[run.progress], text: `Foto lumba-lumba ${run.progress}/${q.count} (P)` };
      }
      if (q.type === 'volcano') {
        if (this.player.mode !== 'boat') {
          const d = this.world.docks.find((k) => k.id === 'kaliandaDock');
          return { x: d.x, z: d.z, text: 'Naik perahu di Dermaga Canti' };
        }
        const v = ISLANDS[0];
        return { x: v.x, z: v.z, text: 'Dekati Anak Krakatau lalu tekan P' };
      }
      return null;
    }
    const nav = this.state.nav && pointOf(this.state.nav.id);
    if (nav) return { x: nav.x, z: nav.z, travel: true, text: `Rute ke ${nav.name}` };
    const trip = journeyTarget(this.state.journey);
    if (trip) {
      const count = trip.stop ? ` (${this.state.journey.step + 1}/${trip.journey.stops.length})` : ' (titik berangkat)';
      return { x: trip.point.x, z: trip.point.z, travel: true, text: `Perjalanan: menuju ${trip.point.name}${count}` };
    }
    if (this.state.stage === 'intro') return { x: this.tamong.x, z: this.tamong.z, text: 'Temui Tamong' };
    if (this.state.stage === 'bekal') {
      if (this.state.done.length === QUESTS.length) return { x: this.siger.x, z: this.siger.z, text: 'Mulai Begawi di Menara Siger' };
      let best = null;
      for (const n of this.npcs) {
        if (this.state.done.includes(n.quest.id)) continue;
        const d = Math.hypot(n.x - this.player.pos.x, n.z - this.player.pos.z);
        if (!best || d < best.d) best = { d, n };
      }
      return { x: best.n.x, z: best.n.z, text: `Misi terdekat: ${best.n.quest.title}` };
    }
    return null;
  }

  // Aksi yang tersedia di posisi sekarang: [tombol, teks, fungsi]
  actions() {
    const pl = this.player, p = pl.pos;
    const out = this.street.actions();
    const close = (x, z, r) => Math.hypot(p.x - x, p.z - z) < r;
    if (pl.mode === 'boat') {
      const spot = pl.landingSpot();
      if (spot?.forbidden) out.push(['F', 'Dilarang mendarat di Anak Krakatau', () => this.ui.toast('Pak Herman dari kejauhan: "Dari laut saja!"')]);
      else if (spot) out.push(['F', 'Turun dari perahu', () => pl.leaveBoat(spot)]);
      return out;
    }
    if (pl.mode === 'motor') {
      if (pl.ride === pl.jalu) {
        if (Math.abs(pl.speed) < 3)
          out.push(['F', 'Turun dari motor', () => {
            pl.dismount();
            this.crew.unboardAll(pl.jalu);
            const town = PLACES.some((t) => t.id !== 'siger' && close(t.x, t.z, t.pad));
            if (town && this.parkingCooldown <= 0 && Math.random() < 0.45) this.parkingEvent();
          }]);
      } else {
        const ride = this.rides.rideActions();
        if (ride) out.push(ride);
      }
      if (!out.some((a) => a[0] === 'E') && Math.abs(pl.speed) < 3 && isRaining(pl.rain) && this.shelter) {
        out.push(['E', `Berteduh di ${this.shelter.name}`, () => this.openShelterMenu()]);
      }
      return out;
    }
    const npc = this.npcs.find((n) => close(n.x, n.z, 3));
    if (npc || close(this.tamong.x, this.tamong.z, 3)) out.length = 0;
    if (close(this.tamong.x, this.tamong.z, 3)) out.push(['E', 'Ngobrol dengan Tamong', () => this.talkTamong()]);
    else if (npc) out.push(['E', `Ngobrol dengan ${npc.name}`, () => this.talkQuest(npc)]);
    else if (this.state.stage === 'bekal' && this.state.done.length === QUESTS.length && close(this.siger.x, this.siger.z, 9))
      out.push(['E', 'Pukul gong, mulai Begawi', () => this.startFinale()]);
    else {
      const shop = this.world.shops.find((s) => close(s.x, s.z, 4.2));
      const dock = this.world.docks.find((d) => close(d.x + d.dx * 16, d.z + d.dz * 16, 13));
      const folk = this.life.nearestFolk(p, 3);
      const home = this.homes.action();
      const hajatanAct = this.hajatan.action();
      const folkD = folk ? Math.hypot(folk.mesh.position.x - p.x, folk.mesh.position.z - p.z) : Infinity;
      if (out.length) { /* aksi jalanan sudah mengisi tombol E */ } else if (shop) out.push(['E', `Jajan di ${shop.name}`, () => this.openShop(shop)]);
      else if (dock) out.push(['E', `Naik perahu (${dock.name})`, () => { pl.board(dock); this.rig.yaw = pl.heading; this.audio.play('splash'); this.onBoardVehicle(); }]);
      else if (hajatanAct) out.push(hajatanAct);
      else if (this.nearStall(p)) out.push(this.stallAction(this.nearStall(p)));
      else if (home && home.dist <= folkD) out.push(home.act);
      else if (folk) out.push(['E', `Ngobrol dengan ${rapportOf(this.state, folk) ? folk.p.name : folk.p.title.toLowerCase()}`, () => this.chatFolk(folk)]);
      else if (isRaining(pl.rain) && this.shelter) out.push(['E', `Berteduh di ${this.shelter.name}`, () => this.openShelterMenu()]);
    }
    out.push(...this.rides.footActions());
    if (pl.motorDistance() < 2.7) out.push(['F', 'Naik Si Jalu', () => this.rides.board(pl.jalu)]);
    else out.push(['F', 'Panggil Si Jalu', () => this.callMotor()]);
    return out;
  }

  // Lapak hasil bumi di pinggir jalan.
  nearStall(p) {
    this.stalls ||= this.world.scenery.details.filter((d) => d.stall);
    return this.stalls.find((s) => Math.abs(s.x - p.x) < 3 && Math.abs(s.z - p.z) < 3 && Math.hypot(s.x - p.x, s.z - p.z) < 2.9);
  }

  stallAction(stall) {
    const def = STALLS[stall.type];
    const label = def.price ? `${def.action} (${rupiah(priced(def.price, this.player.rules.price))})` : def.action;
    return ['E', label, () => this.useStall(stall.type)];
  }

  useStall(type) {
    const def = STALLS[type], cost = def.price ? priced(def.price, this.player.rules.price) : 0;
    if (cost > this.state.money) return this.ui.toast('Uangnya belum cukup. Narik paket dulu, yuk.');
    if (cost) {
      this.state.money -= cost;
      this.player.boost = Math.max(this.player.boost, def.boost);
      this.audio.play('coin');
      this.ui.toast(`${def.text} -${rupiah(cost)}, tenaga naik ${def.boost} detik.`, 'good');
      this.persist();
    } else this.ui.toast(def.text);
  }

  // Menyenggol warga: ditegur, dan kalau memakai kendaraan nama baik ikut turun. Tidak ada yang terluka.
  bumpPerson(a, hard, line) {
    this.life.crowd.say(a, line, 2.8, 'teriak');
    this.audio.play('badan', Math.min(1, hard / 8));
    if (this.player.mode === 'motor' && !this.crew.isMember(a)) this.state.rep = clampRep((this.state.rep ?? 50) - 2);
  }

  bumpVehicle(v, hard, tipped) {
    this.audio.play('besi', Math.min(1, hard / 9));
    if (tipped) this.ui.toast(v.ownerName ? `${v.spec.name} milik ${v.ownerName} rebah kesenggol.` : `${v.spec.name} yang parkir rebah kesenggol.`);
  }

  callMotor() {
    const pl = this.player;
    if (this.world.ground(pl.pos.x, pl.pos.z) < 0.2) return this.ui.toast('Si Jalu bukan jet ski. Ke daratan dulu.');
    pl.parkMotor(pl.pos.x + Math.cos(pl.heading) * 1.4, pl.pos.z - Math.sin(pl.heading) * 1.4, pl.heading);
    this.audio.play('horn');
    this.ui.toast('Si Jalu datang. Tekan F lagi untuk naik.');
  }

  travel(p) {
    if (this.street.chase) return this.ui.toast('Tidak bisa lompat cepat saat dikejar!');
    if (this.player.rules.noTravel) return this.ui.toast('Tingkat Sulit: tidak ada lompat cepat. Semua ditempuh sendiri.');
    const at = this.spot(p.x + 3, p.z + 5);
    this.player.teleport(at.x, at.z);
    this.rig.snap = true;
    this.state.hour = (this.state.hour + 0.8) % 24;
    this.ui.close();
    this.ui.banner(p.name, p.desc);
    this.persist();
  }

  questMarks() {
    const marks = {};
    for (const q of QUESTS) marks[q.place] = this.state.done.includes(q.id) ? 'done' : 'open';
    return marks;
  }

  update(dt, time) {
    this.time = time;
    this.parkingCooldown -= dt;
    const pl = this.player, p = pl.pos;

    for (const [i, n] of [this.tamong, ...this.npcs].entries()) {
      const d = Math.hypot(p.x - n.x, p.z - n.z);
      n.mesh.visible = d < 300;
      if (n.mesh.visible) {
        animatePerson(n.mesh, dt, 0);
        if (d < 14) n.mesh.rotation.y = angleDamp(n.mesh.rotation.y, Math.atan2(p.x - n.x, p.z - n.z), 6, dt);
      }
      const needs = i === 0 ? this.state.stage === 'intro' : this.state.stage === 'bekal' && !this.state.done.includes(n.quest.id);
      this.bang[i].visible = needs && d < 200;
      this.bang[i].position.set(n.x, n.mesh.position.y + 4.5 + Math.sin(time * 4 + i) * 0.2, n.z);
    }

    this.animateSpeech(dt, time);
    this.street.update(dt);
    this.homes.update(dt);
    this.hajatan.update(dt, time);
    this.updateShelter(dt);
    this.life.crowd.update(dt, {
      player: pl, hour: this.state.hour, wet: pl.wet, rain: pl.rain || 0, time, busy: this.ui.busy, rough: pl.surface >= 2,
      rapport: (id) => this.state.rapport?.[id] || 0,
      extras: this.homes.taggables(),
      hajatans: this.hajatan.venues,
    });
    this.rides.update(dt);
    this.solids.update(dt);
    this.crew.update(dt);
    this.updateRoad(dt);

    // Uang receh
    const dummy = this.coinDummy;
    const hands = [p, ...this.crew.points('pemungut')]; // teman pemungut ikut mengumpulkan
    const grabR = 1.8 * (pl.mods?.pickupRadiusMul ?? 1);
    const coinVal = pl.mods?.coinValue ?? 500;
    this.coinSpots.forEach((c, i) => {
      const taken = this.coinTaken.has(i);
      if (!taken && hands.some((q) => Math.abs(c.x - q.x) < grabR && Math.abs(c.z - q.z) < grabR && Math.abs(c.y - q.y) < 4)) {
        this.coinTaken.add(i);
        this.state.coins.push(i);
        this.state.money += coinVal;
        this.audio.play('coin');
      }
      dummy.position.set(c.x, c.y, c.z);
      dummy.rotation.y = time * 3 + i;
      dummy.scale.setScalar(this.coinTaken.has(i) ? 0 : 1);
      dummy.updateMatrix();
      this.coinMesh.setMatrixAt(i, dummy.matrix);
    });
    this.coinMesh.instanceMatrix.needsUpdate = true;

    this.scrolls.forEach((s, i) => {
      if (!s.mesh.visible) return;
      s.mesh.rotation.y += dt * 1.6;
      s.glow.rotation.x = time * 2;
      if (s.mesh.position.distanceTo(p) < 3 && !this.ui.busy) {
        const prevBudget = statBudget(this.state);
        s.mesh.visible = false;
        this.state.pantun.push(i);
        const prize = Math.round((5000 * (pl.mods?.rewardMul ?? 1)) / 500) * 500;
        this.state.money += prize;
        this.persist();
        this.audio.play('ok');
        this.notifyBudgetGain(prevBudget);
        this.ui.dialog([[`Pantun ${this.state.pantun.length}/${PANTUN.length}`, PANTUN[i], 'Pantun']]);
      }
    });

    // Daerah baru & fakta wawasan dari Knowledge Base Lampung
    const here = PLACES.find((k) => Math.hypot(p.x - k.x, p.z - k.z) < k.pad + 8) || null;
    if (here && here !== this.currentPlace) {
      this.ui.banner(here.name, here.desc);
      if (!this.state.visited.includes(here.id)) {
        this.state.visited.push(here.id);
        this.persist();
      }
      if (!this.seenPlaceFacts.has(here.id)) {
        this.seenPlaceFacts.add(here.id);
        const prof = placeProfile(here.id);
        if (prof?.fact) this.ui.toast(`Wawasan ${here.name}: ${prof.fact}`, 'fact');
      }
    }
    this.currentPlace = here;

    // Desa cabang (VILLAGES): tampilkan banner ketika memasuki pekon/tiyuh di jalan kecil.
    const hereVillage = !here ? VILLAGES.find((v) => Math.hypot(p.x - v.x, p.z - v.z) < v.pad + 12) || null : null;
    if (hereVillage && hereVillage !== this.currentVillage) {
      this.ui.banner(hereVillage.name, hereVillage.desc);
    }
    this.currentVillage = hereVillage;
    this.nearLocality = !here && !hereVillage ? this.world.localities?.find((l) => Math.hypot(p.x - l.x, p.z - l.z) < 45) || null : null;

    // Fakta singkat saat melintasi zona kebun/hutan/kampung Bali baru (tanpa spam).
    this.zoneFactCooldown = Math.max(0, this.zoneFactCooldown - dt);
    if (!here && !hereVillage && !this.ui.busy && this.zoneFactCooldown <= 0 && pl.mode === 'motor') {
      const zone = this.world.zoneAt(p.x, p.z);
      if (zone && ZONE_FACTS[zone] && !this.seenZoneFacts.has(zone)) {
        this.seenZoneFacts.add(zone);
        this.zoneFactCooldown = 45;
        this.ui.toast(ZONE_FACTS[zone], 'fact');
      }
    }

    this.updateRun(dt, time);
    this.updateTravel();
    this.updateFestival(dt, time);

    const target = this.target();
    this.updateRoute(dt, target);
    this.beam.visible = !!target && Math.hypot(target.x - p.x, target.z - p.z) > 9;
    if (target) this.beam.position.set(target.x, Math.max(0, this.world.y(target.x, target.z)) + 46, target.z);
    return target;
  }

  // ---------- Jalan rusak ----------
  updateRoad(dt) {
    this.splashes.update(dt);
    this.bumpCooldown -= dt;
    const pl = this.player, hit = pl.impact;
    const say = (line) => {
      if (this.ui.busy) return;
      this.partner = pl.model;
      this.voice.say(T.ME, line);
      this.ui.toast(`"${line}"`);
    };
    // Cipratan dan debu roda diurus efek suasana; di sini cuma lumpur yang menempel ke layar.
    this.trail -= dt;
    if (pl.mode === 'motor' && pl.surface === 3 && pl.wet > 0.35 && Math.abs(pl.speed) > 8 && Math.random() < dt * 0.45) this.mud.splat(0.25);
    // Ban selip di aspal berdecit, di tanah menyemburkan debu atau lumpur.
    if (pl.mode === 'motor' && pl.skid > 0.35 && pl.grounded && this.trail <= 0) {
      this.trail = 0.09;
      const paved = pl.ground.name === 'aspal' || pl.ground.name === 'rusak';
      if (paved && pl.wet < 0.4) this.audio.play('screech', Math.min(1, pl.skid));
      else this.splashes.burst(pl.pos.x - Math.sin(pl.heading) * 0.7, pl.pos.y + 0.05, pl.pos.z - Math.cos(pl.heading) * 0.7, pl.wet > 0.4 ? 0x8a6c44 : 0xc07a4c, 0.18);
    }
    // Suara benda lepas yang tersenggol (dibatasi supaya tidak bising).
    for (const e of this.world.props.events.splice(0).slice(0, 3)) this.audio.play(e.sound, e.strength);
    this.updateCrash(say);
    if (!hit) return;
    pl.impact = null;
    this.rig.shake = Math.min(1.4, this.rig.shake + hit.strength * 1.2);
    this.audio.play(hit.strength > 0.3 ? 'clunk' : 'thud');
    if (hit.wet) this.audio.play('splash');
    this.splashes.burst(hit.x, hit.y, hit.z, hit.wet ? 0xb59463 : 0xa8977c, hit.strength);
    if (hit.wet && hit.strength > 0.22) this.mud.splat(hit.strength);

    const wentFlat = this.tireCheck(pl);
    if (hit.fell) {
      this.mud.splat(1);
      this.audio.play('thud');
      say(T.FALL_LINES[Math.floor(Math.random() * T.FALL_LINES.length)]);
      this.bumpCooldown = 9;
      this.persist();
      if (!wentFlat) return;
    }
    if (wentFlat) {
      this.audio.play('pop');
      say(T.FLAT_LINE);
      this.ui.toast('Ban bocor! Tekan B untuk memanggil tukang tambal ban.');
      this.persist();
    } else if (hit.strength > 0.34 && this.bumpCooldown <= 0) {
      this.bumpCooldown = 9;
      say(T.BUMP_LINES[Math.floor(Math.random() * T.BUMP_LINES.length)]);
    }
  }

  // Ban Si Jalu tersimpan di state; ban kendaraan lain hanya dicatat di kendaraannya.
  tireCheck(pl) {
    const other = pl.ride && pl.ride !== pl.jalu;
    const was = other ? !pl.ride.flatNoted : this.state.tire > 0;
    if (other) pl.ride.flatNoted = pl.tire <= 0;
    else this.state.tire = pl.tire;
    return pl.tire <= 0 && was;
  }

  updateCrash(say) {
    const pl = this.player, crash = pl.crash;
    if (!crash) return;
    pl.crash = null;
    const strength = Math.min(1, crash.speed / 12);
    this.rig.shake = Math.min(1.4, this.rig.shake + strength * 1.3);
    this.audio.play(crash.material, 0.3 + strength * 0.7);
    const wentFlat = this.tireCheck(pl);
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    if (crash.fell) {
      this.audio.play('thud');
      if (pl.wet > 0.35) this.mud.splat(1);
      say(pick(T.CRASH_LINES));
      this.bumpCooldown = 9;
      this.persist();
    } else if (crash.speed > 3.5 && this.bumpCooldown <= 0) {
      this.bumpCooldown = 8;
      say(pick(T.SOFT_BUMP_LINES));
    }
    if (wentFlat) {
      this.audio.play('pop');
      this.ui.toast('Ban bocor! Tekan B untuk memanggil tukang tambal ban.');
      this.persist();
    }
  }

  async callPatcher() {
    const pl = this.player;
    if (this.street.chase) return this.ui.toast('Jangan berhenti dulu!');
    if (this.street.tank <= 8 && pl.spec.fuel && pl.mode !== 'boat') {
      pl.stop();
      await this.street.rescue();
      if (pl.tire >= 100) return;
    }
    if (pl.tire >= 100) return this.ui.toast('Ban masih sehat. Tukang tambalnya lagi ngopi.');
    const fee = this.crew.has('montir') ? 0 : priced(8000, pl.rules.price * (pl.mods?.repairPriceMul ?? 1));
    if (pl.mode === 'boat') return this.ui.toast('Tukang tambal tidak bisa berenang. Ke daratan dulu.');
    pl.stop();
    const paid = this.state.money >= fee;
    const man = person({ shirt: 0x3a4a5a, pants: 0x24282f, hat: 'caping' });
    const x = pl.pos.x - Math.cos(pl.heading) * 2.4, z = pl.pos.z + Math.sin(pl.heading) * 2.4;
    man.position.set(x, this.world.ground(x, z), z);
    man.rotation.y = Math.atan2(pl.pos.x - x, pl.pos.z - z);
    this.scene.add(man);
    this.partner = man;
    this.audio.play('horn');
    await this.ui.dialog([['Tukang Tambal', paid ? T.PATCHER_LINE : T.PATCHER_FREE]]);
    if (paid) this.state.money -= fee;
    pl.tire = 100;
    if (!pl.ride || pl.ride === pl.jalu) this.state.tire = 100;
    else pl.ride.flatNoted = false;
    this.audio.play('ok');
    this.ui.toast(!fee ? 'Ban ditambal gratis oleh temanmu.' : paid ? `Ban ditambal: -${rupiah(fee)}` : 'Ban ditambal gratis. Doanya jangan lupa.', 'good');
    this.persist();
    this.scene.remove(man);
  }

  animateSpeech(dt, time) {
    const who = this.voice.who;
    const model = who === 'Kamu' ? this.player.model : who ? this.partner : null;
    if (this.talker && this.talker !== model) talkPerson(this.talker, 0, time);
    if (model?.userData.mouth) talkPerson(model, this.voice.level(), time);
    this.talker = model?.userData.mouth ? model : null;

    // Warga menyapa duluan kalau pemain lewat dekat dengan jalan kaki.
    this.greetCooldown -= dt;
    if (this.greetCooldown <= 0 && !this.ui.busy && !this.voice.speaking && this.player.mode === 'foot') {
      const f = this.life.nearestFolk(this.player.pos, 6);
      if (f && !f.crew) {
        this.greetCooldown = 28;
        this.partner = f.mesh;
        const line = greetingFor(this.state, f);
        this.voice.say(f.voice, line);
        this.ui.toast(`${rapportOf(this.state, f) ? f.p.name : f.p.title}: "${line}"`);
      }
    }
  }

  updateRun(dt, time) {
    const run = this.run;
    if (!run) return;
    const q = run.quest, pl = this.player, p = pl.pos;
    if (q.type === 'collect') {
      const pickR = 2 * (pl.mods?.pickupRadiusMul ?? 1);
      for (const m of [...this.items]) {
        m.rotation.y += dt * 2;
        if ([p, ...this.crew.points('pemungut')].some((q) => Math.hypot(m.position.x - q.x, m.position.z - q.z) < pickR)) {
          this.scene.remove(m);
          this.items.splice(this.items.indexOf(m), 1);
          run.progress++;
          this.audio.play('pick');
          if (run.progress < q.count) this.ui.toast(`Pisang ${run.progress}/${q.count}`);
        }
      }
      if (!this.items.length && !this.ui.busy) this.completeQuest();
    } else if (q.type === 'escort') {
      const b = run.baby, k = this.world.spots.kandang;
      const dx = p.x - b.position.x, dz = p.z - b.position.z, d = Math.hypot(dx, dz);
      run.warned -= dt;
      let speed = 0;
      if (pl.mode !== 'foot') {
        if (d < 14 && run.warned <= 0) {
          run.warned = 5;
          this.audio.play('elephant');
          this.ui.toast('Gembul kaget bunyi mesin! Turun dulu, jalan kaki.');
        }
      } else if (d < 24) {
        if (!run.following) {
          run.following = true;
          this.audio.play('elephant');
          this.ui.toast('Gembul mengikuti. Jangan terlalu jauh meninggalkannya.', 'good');
        }
        if (d > 3.2) speed = Math.min(4.8, d * 0.7);
      } else if (run.following) {
        run.following = false;
        this.ui.toast('Gembul ketinggalan! Jemput lagi.');
      }
      if (speed) {
        b.position.x += (dx / d) * speed * dt;
        b.position.z += (dz / d) * speed * dt;
        this.world.resolve(b.position, 0.7);
        this.world.props.push({ x: b.position.x, y: b.position.y + 0.5, z: b.position.z }, 0.8, { x: (dx / d) * speed, z: (dz / d) * speed }, 900);
        b.rotation.y = angleDamp(b.rotation.y, Math.atan2(dx, dz), 5, dt);
      }
      b.position.y = this.world.ground(b.position.x, b.position.z);
      animateElephant(b, dt, speed);
      if (Math.hypot(b.position.x - k.x, b.position.z - k.z) < 11 && !this.ui.busy) this.completeQuest();
    } else if (q.type === 'delivery') {
      const g = run.gates[run.progress], next = run.gates[run.progress + 1] || place('metro');
      this.gate.visible = true;
      this.gate.position.set(g.x, this.world.ground(g.x, g.z) + 3.6, g.z);
      this.gate.rotation.y = Math.atan2(next.x - g.x, next.z - g.z);
      this.gate.scale.setScalar(1 + Math.sin(time * 5) * 0.05);
      if (run.timeLeft != null && !this.ui.busy) run.timeLeft -= dt;
      if (pl.mode === 'motor' && Math.hypot(p.x - g.x, p.z - g.z) < 7) {
        run.timeLeft ??= Math.round(q.time * pl.rules.deliveryTime);
        run.progress++;
        this.audio.play('pick');
        if (run.progress === run.gates.length) return void this.completeQuest();
      }
      if (run.timeLeft != null && run.timeLeft <= 0) {
        this.audio.play('fail');
        this.ui.toast('Waktu habis! Pembelinya bilang "besok saja". Mulai lagi dari gerbang pertama.');
        run.progress = 0;
        run.timeLeft = null;
      }
    } else if (q.type === 'dolphin') {
      this.life.updateDolphins(run.progress < q.count ? run.spots[run.progress] : null, time);
    }
  }

  updateFestival(dt, time) {
    if (!this.festival) return;
    this.festivalTime -= dt;
    const c = this.fireCenter;
    this.guests.forEach((g) => {
      const a = g.userData.angle + time * 0.25;
      const x = c.x + Math.cos(a) * 8, z = c.z + Math.sin(a) * 8;
      g.position.set(x, this.world.ground(x, z), z);
      g.rotation.y = Math.atan2(c.x - x, c.z - z);
      animatePerson(g, dt, 1);
      g.userData.arms[0].rotation.z = -1.2 + Math.sin(time * 3 + a) * 0.3;
      g.userData.arms[1].rotation.z = 1.2 - Math.sin(time * 3 + a) * 0.3;
    });
    if (this.festivalTime > 0 && Math.random() < dt * 2.4) this.launchFirework(c);
    for (let i = this.fireworks.length - 1; i >= 0; i--) {
      const f = this.fireworks[i];
      f.life -= dt;
      const pos = f.points.geometry.attributes.position;
      for (let k = 0; k < pos.count; k++) {
        f.vel[k * 3 + 1] -= 9 * dt;
        pos.setXYZ(k, pos.getX(k) + f.vel[k * 3] * dt, pos.getY(k) + f.vel[k * 3 + 1] * dt, pos.getZ(k) + f.vel[k * 3 + 2] * dt);
      }
      pos.needsUpdate = true;
      f.points.material.opacity = clamp(f.life / 1.6, 0, 1);
      if (f.life <= 0) {
        this.scene.remove(f.points);
        f.points.geometry.dispose();
        f.points.material.dispose();
        this.fireworks.splice(i, 1);
      }
    }
    if (this.festivalTime <= -3) {
      this.festival = false;
      this.guests.forEach((g) => this.scene.remove(g));
    }
  }

  launchFirework(c) {
    const n = 90, positions = new Float32Array(n * 3), vel = new Float32Array(n * 3);
    const x = c.x + (Math.random() - 0.5) * 60, y = this.world.y(c.x, c.z) + 26 + Math.random() * 22, z = c.z - 18 + (Math.random() - 0.5) * 40;
    for (let k = 0; k < n; k++) {
      positions.set([x, y, z], k * 3);
      const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = 13 + Math.random() * 3, r = Math.sqrt(1 - u * u);
      vel.set([Math.cos(a) * r * s, u * s, Math.sin(a) * r * s], k * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const color = [0xffd23f, 0xff5a4a, 0x6ee7ff, 0x9dff7a, 0xff8ad8][Math.floor(Math.random() * 5)];
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.9, transparent: true, fog: false }));
    points.frustumCulled = false;
    this.scene.add(points);
    this.fireworks.push({ points, vel, life: 1.7 });
    this.audio.play('boom');
  }
}
