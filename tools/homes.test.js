import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Terrain } from '../src/world/terrain.js';
import { planZones } from '../src/world/zones.js';
import { planSettlement } from '../src/world/settlement.js';
import { PLACES } from '../src/world/geo.js';
import { BUILDINGS } from '../src/world/prefabs.js';
import { freshState, load, save } from '../src/game/state.js';
import { Homes } from '../src/game/homes.js';
import { Solids } from '../src/actors/solids.js';
import {
  HOUSE_TYPES, siteKind, shapeOf, toWorld, household, isHome, isAsleep, whereabouts,
  knockOutcome, outdoorMember, warungOpen, tokoOpen, bengkelOpen, warungBusy, patrons,
  spbuCrew, spbuGap, homeRapport, bumpHome, canAskWater, welcomesIn, WATER_GAP,
  WARUNG, TOKO, SPBU, BENGKEL, WARUNG_MENU, TOKO_MENU, KIOS_MENU,
} from '../src/game/home-rules.js';
import * as H from '../src/game/talk-home.js';

test('siteKind memetakan semua rumah, warung, ruko, bengkel, dan SPBU secara benar', () => {
  for (const t of HOUSE_TYPES) {
    assert.equal(siteKind(t), 'rumah', t);
    const sh = shapeOf(t);
    assert.ok(sh && sh.knock && sh.door && sh.leaf && sh.porch && sh.yard, t);
  }
  assert.equal(siteKind('warung'), 'warung');
  assert.equal(siteKind('ruko'), 'toko');
  assert.equal(siteKind('spbu'), 'spbu');
  assert.equal(siteKind('bengkel'), 'bengkel');
  assert.equal(siteKind('tiang'), null);
  assert.equal(siteKind('lampu'), null);
});

test('penghuni rumah deterministik, nama Bali di rumah Bali, nelayan hanya di pesisir', () => {
  const a = household(42, 'balam');
  const b = household(42, 'balam');
  assert.deepEqual(a.map((m) => m.name), b.map((m) => m.name));
  assert.ok(a.length >= 1 && a.length <= 3);

  // Pedalaman tidak punya nelayan.
  for (let i = 0; i < 60; i++) {
    for (const m of household(i, 'liwa', { coast: false })) {
      assert.notEqual(m.arch, 'nelayan');
    }
  }
  // Pesisir memunculkan nelayan.
  let hasFisher = false;
  for (let i = 0; i < 40; i++) {
    if (household(i, 'krui', { coast: true }).some((m) => m.arch === 'nelayan')) hasFisher = true;
  }
  assert.ok(hasFisher, 'pesisir harus punya penghuni nelayan');

  // Rumah Bali memakai nama khas Bali.
  const bali = household(7, 'kampung', { bali: true });
  for (const m of bali) assert.match(m.name, /^(Bli|Mbok|Pekak|Dadong|Dek) (Wayan|Made|Nyoman|Ketut|Putu|Komang|Kadek|Gede)$/);
});

test('ketok pintu: siang buka, malam menyahut lalu kesal di ketokan ketiga, nama baik buruk waspada', () => {
  const fam = household(12, 'balam');
  // Tengah malam: semua tidur -> ketokan 1/2 sahut atau kosong, ketokan 3 buka dengan kesal + sleepy.
  const k2 = knockOutcome(fam, { hour: 2, knocks: 2, rep: 60, roll: 0.5 });
  assert.equal(k2.kind, 'sahut');
  assert.equal(k2.sleepy, true);
  const k3 = knockOutcome(fam, { hour: 2, knocks: 3, rep: 60, roll: 0.5 });
  assert.equal(k3.kind, 'kesal');
  assert.equal(k3.sleepy, true);
  assert.ok(k3.who);

  // Jam makan siang (12.2): warga di rumah dan terjaga -> buka pintu.
  const noon = knockOutcome(fam, { hour: 12.2, knocks: 1, rep: 60, roll: 0.5 });
  assert.equal(noon.kind, 'buka');
  assert.ok(noon.who);

  // Nama baik buruk: ragu membuka pada ketokan awal.
  const wary = knockOutcome(fam, { hour: 12.2, knocks: 1, rep: 15, roll: 0.5 });
  assert.equal(wary.kind, 'sahut');
  assert.equal(wary.wary, true);

  // Ketok berkali-kali saat siang bikin tuan rumah kesal.
  const annoyed = knockOutcome(fam, { hour: 12.2, knocks: 5, rep: 60, roll: 0.5 });
  assert.equal(annoyed.kind, 'kesal');

  // Rumah kosong saat semua penghuni keluar (contoh: satu petani kerja pagi di ladang).
  const soloFarmer = household(0, 'liwa').filter((m) => m.arch === 'petani').slice(0, 1);
  if (soloFarmer.length) {
    const empty = knockOutcome(soloFarmer, { hour: 8, rain: 0, knocks: 1, rep: 60, roll: 0.5 });
    assert.equal(empty.kind, 'kosong');
    assert.equal(empty.away, soloFarmer[0]);
    assert.equal(whereabouts(soloFarmer[0], 8), 'ke ladang');
    // Saat hujan deras, petani pulang berteduh ke rumah.
    assert.equal(isHome(soloFarmer[0], 8, 0.8), true);
  }
});

test('penghuni teras/halaman hanya muncul saat tidak hujan deras dan tidak tengah malam', () => {
  const fam = household(5, 'metro');
  assert.equal(outdoorMember(fam, 5, 2, 0), null);
  assert.equal(outdoorMember(fam, 5, 8, 0.7), null);
  let sawSweep = false, sawSit = false;
  for (let s = 0; s < 60; s++) {
    const f = household(s, 'metro');
    const morning = outdoorMember(f, s, 7.5, 0);
    if (morning?.pose === 'sapu') sawSweep = true;
    const noon = outdoorMember(f, s, 12.2, 0);
    if (noon?.pose === 'duduk') sawSit = true;
  }
  assert.ok(sawSweep, 'pagi hari ada warga menyapu halaman');
  assert.ok(sawSit, 'siang hari ada warga duduk di teras');
});

test('jam buka warung, toko, bengkel, pelanggan, dan jadwal petugas SPBU konsisten', () => {
  assert.equal(warungOpen(6), true);
  assert.equal(warungOpen(23), false);
  assert.equal(tokoOpen(10), true);
  assert.equal(tokoOpen(22), false);
  assert.equal(bengkelOpen(9), true);
  assert.equal(bengkelOpen(20), false);
  assert.equal(warungBusy(2), 0);
  assert.ok(warungBusy(18) > warungBusy(10));
  assert.equal(patrons(1, 2), 0);
  let maxP = 0;
  for (let s = 0; s < 30; s++) maxP = Math.max(maxP, patrons(s, 18));
  assert.equal(maxP, 2);

  assert.equal(spbuCrew(10), 3);
  assert.equal(spbuCrew(1), 1);
  assert.ok(spbuGap(7) < spbuGap(1));

  for (const menu of [WARUNG_MENU, TOKO_MENU, KIOS_MENU]) {
    assert.ok(menu.length >= 2);
    for (const item of menu) assert.ok(item.price > 0 && item.boost > 0 && item.label && item.text);
  }
});

test('keakraban tuan rumah, batas minta minum, dan sambutan mampir', () => {
  const state = freshState();
  assert.equal(homeRapport(state, 'b10'), 0);
  bumpHome(state, 'b10', 2);
  assert.equal(homeRapport(state, 'b10'), 2);
  bumpHome(state, 'b10', 50);
  assert.equal(homeRapport(state, 'b10'), 20);

  assert.equal(canAskWater(state, 'b10', 100), true);
  state.homes.b10.water = 100;
  assert.equal(canAskWater(state, 'b10', 100 + WATER_GAP - 1), false);
  assert.equal(canAskWater(state, 'b10', 100 + WATER_GAP), true);

  const prof = { traits: { sociable: 0.4 } };
  assert.equal(welcomesIn(prof, 0, 50), false);
  assert.equal(welcomesIn(prof, 2, 50), true);
  assert.equal(welcomesIn(prof, 10, 20), false);
});

test('posisi pintu, teras, penjual warung, kasir SPBU, dan montir bengkel bebas dari kolider bangunan', () => {
  const outside = (type, [x, z], name) => {
    const solids = BUILDINGS[type]().solids;
    for (const [sx, sz, sr] of solids) {
      const d = Math.hypot(x - sx, z - sz);
      assert.ok(d > sr, `${type} ${name} (${x},${z}) menabrak kolider (${sx},${sz},r=${sr}) jarak ${d.toFixed(2)}`);
    }
  };
  for (const t of HOUSE_TYPES) {
    const sh = shapeOf(t);
    outside(t, sh.knock, 'knock');
    outside(t, sh.door, 'door');
    outside(t, sh.porch, 'porch');
    outside(t, sh.yard, 'yard');
  }
  outside('warung', WARUNG.seller, 'seller');
  outside('warung', WARUNG.counter, 'counter');
  for (const b of WARUNG.bench) outside('warung', b, 'bench');
  outside('ruko', TOKO.keeper, 'keeper');
  outside('bengkel', BENGKEL.mechanic, 'mechanic');
  outside('spbu', SPBU.cashier, 'cashier');
  for (const px of SPBU.pumps) {
    outside('spbu', [px + 0.8, SPBU.post], `pump-${px}-post`);
    outside('spbu', [px - 0.35, SPBU.lane], `pump-${px}-lane`);
  }
});

test('dunia permukiman memiliki rumah, warung, ruko, bengkel, dan SPBU yang siap dihidupkan', () => {
  const terrain = new Terrain();
  const zones = planZones(terrain.roads);
  const s = planSettlement(terrain, zones, []);
  const counts = { rumah: 0, warung: 0, toko: 0, bengkel: 0, spbu: 0 };
  for (const it of s.items) {
    const k = siteKind(it.type);
    if (k) counts[k]++;
  }
  assert.ok(counts.rumah > 400, `rumah ${counts.rumah}`);
  assert.ok(counts.warung > 40, `warung ${counts.warung}`);
  assert.ok(counts.toko > 15, `toko ${counts.toko}`);
  assert.ok(counts.bengkel > 15, `bengkel ${counts.bengkel}`);
  assert.ok(counts.spbu >= 5, `spbu ${counts.spbu}`);

  // Uji konversi koordinat lokal ke dunia (rotasi 90 derajat).
  const p = toWorld({ x: 10, z: 20, rot: Math.PI / 2 }, 0, 5);
  assert.ok(Math.abs(p.x - 15) < 1e-6 && Math.abs(p.z - 20) < 1e-6);

  // Dialog tidak kosong atau undefined.
  assert.ok(H.KNOCK_CALLS.length >= 3 && H.WARUNG_CHAT.length >= 5 && H.PUMP_CALL.length >= 3 && H.MECHANIC_IDLE.length >= 3);
  assert.match(H.NEIGHBOR('Pak Budi', 'ke ladang')[0], /Pak Budi.*ke ladang/);
});

test('simpanan menyimpan keakraban rumah dan tetap kompatibel dengan simpanan lama', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const st = freshState();
  bumpHome(st, 'b5', 3);
  st.homes.b5.water = 123;
  save(st, storage);
  const loaded = load(storage);
  assert.equal(homeRapport(loaded, 'b5'), 3);
  assert.equal(loaded.homes.b5.water, 123);

  // Simpanan lama tanpa field homes tetap bisa dimuat.
  const old = { ...freshState(), money: 9999 };
  delete old.homes;
  save(old, storage);
  const migrated = load(storage);
  assert.deepEqual(migrated.homes, {});
  assert.equal(migrated.money, 9999);
});

test('simulasi runtime Homes + Solids: ketok pintu rumah, warung, warung cerita, bengkel, dan SPBU hidup', async () => {
  const terrain = new Terrain();
  const zones = planZones(terrain.roads);
  const settlement = planSettlement(terrain, zones, []);
  const scene = new THREE.Scene();
  const world = {
    terrain, zones, settlement,
    shops: [{ x: PLACES[0].x + 24, z: PLACES[0].z + 10, bx: PLACES[0].x + 20, bz: PLACES[0].z + 10, rot: 0, name: 'Warung Bu Ratna', place: 'balam' }],
    y: (x, z) => terrain.height(x, z),
    ground: (x, z) => terrain.height(x, z),
    addSolids() {},
    removeSolids() {},
    roomAt: () => null,
    resolve: () => false,
  };
  const crowd = { agents: [], say: (a, text) => { a.bubble = { text }; }, clearBubble: (a) => { a.bubble = null; } };
  const state = freshState();
  state.hour = 12.2;
  let nextChoices = [];
  const player = {
    pos: new THREE.Vector3(PLACES[0].x, terrain.height(PLACES[0].x, PLACES[0].z), PLACES[0].z),
    heading: 0, speed: 0, mode: 'foot', rain: 0, boost: 0, tire: 40,
    spec: { fuel: 1, radius: 0.45, halfL: 0.9, halfW: 0.4, mass: 150 },
    rules: { price: 1 },
    mods: { priceMul: 0.9, repairPriceMul: 0.8, buffDurationMul: 1.5, rapportGain: 2, effectiveRepBonus: 10 },
    jalu: { mesh: { visible: true, position: new THREE.Vector3(PLACES[0].x + 2, 0, PLACES[0].z + 2), rotation: { y: 0 } }, spec: { halfW: 0.4, halfL: 0.9, mass: 150, twoWheel: true }, tire: 40 },
    model: new THREE.Group(),
    stop: () => {}, motorDistance: () => 5, velocity: () => ({ x: 0, z: 0 }), setVelocity: () => {}, bang: () => {},
  };
  const game = {
    world, scene, state, player, time: 10, partner: null,
    life: { crowd, elephants: [] },
    npcs: [{ name: 'Bu Ratna', x: PLACES[0].x + 50, z: PLACES[0].z, quest: { id: 'q1', place: 'balam' } }],
    crew: { shopFactor: () => 1, has: () => false, isMember: () => false },
    audio: { play: () => {} }, voice: { say: () => {} }, persist: () => {},
    street: { tank: 50, deal: (k) => ({ price: k === 'spbu' ? 20000 : 13000, fill: k === 'spbu' ? 100 : 38 }), refuel: async () => { game.street.tank = 100; } },
    ui: { busy: false, toast: () => {}, dialog: async () => {}, choice: async () => (nextChoices.length ? nextChoices.shift() : null) },
    converse: async () => (nextChoices.length ? nextChoices.shift() : null),
  };

  const homes = new Homes(game);
  const solids = new Solids({ player, life: game.life, world, extra: () => homes.people() });
  const move = (site, lx, lz) => {
    const p = toWorld(site.it, lx, lz);
    player.pos.set(p.x, world.ground(p.x, p.z), p.z);
    homes.scanT = 0;
    for (let i = 0; i < 6; i++) { game.time += 0.1; homes.update(0.1); solids.update(0.1); }
  };

  // Rumah tembok, panggung, dan Bali: buka pintu, bertamu, tutup pintu bersih.
  for (const type of ['tembok1', 'panggung1', 'bali']) {
    const house = homes.sites.find((s) => s.it.type === type);
    // Sudah akrab, supaya hasil "numpang duduk" tidak bergantung pada watak rumah pertama di daftar.
    state.homes[house.id] = { r: 2 };
    move(house, house.shape.knock[0], house.shape.knock[1]);
    assert.match(homes.action()?.act?.[1] || '', /Ketok pintu/);
    nextChoices = ['kenal', 'minum', 'arah', 'mampir', null];
    await homes.visit(house, homes.members(house)[0]);
    assert.ok(player.boost >= Math.round(90 * 1.5));
    assert.ok(homeRapport(state, house.id) >= 2);
    for (let i = 0; i < 30; i++) { game.time += 0.05; homes.update(0.05); }
    assert.equal(homes.doors.size, 0);
  }

  // Warung: penjual, pelanggan (referensi tepat di A.list), payung hujan, belanja & bensin.
  state.hour = 17.5;
  const warung = homes.sites.find((s) => s.kind === 'warung' && patrons(s.idx, 17.5) >= 1);
  move(warung, WARUNG.seller[0], WARUNG.seller[1] + 1);
  assert.equal(warung.actors.seller.mesh.visible, true);
  player.rain = 0.8;
  for (let i = 0; i < 60; i++) { game.time += 0.15; homes.update(0.15); solids.update(0.15); }
  player.rain = 0;
  for (const c of warung.actors.patrons) assert.ok(warung.actors.list.includes(c));
  assert.match(homes.action()?.act?.[1] || '', /Jajan di warung/);
  const moneyBefore = state.money;
  nextChoices = ['kopi', 'bensin', 'pamit'];
  await homes.shop(warung, 'warung');
  assert.ok(state.money < moneyBefore);
  assert.equal(game.street.tank, 100);

  // Warung cerita pusat kota.
  const keeper = homes.keeperOfShop(world.shops[0]);
  assert.equal(keeper?.p.name, 'Bu Ratna');

  // SPBU: 3 petugas siang / 1 malam, kasir, motor AI + ponco, isi bensin.
  state.hour = 10;
  const spbu = homes.sites.find((s) => s.kind === 'spbu');
  move(spbu, SPBU.cashier[0], SPBU.cashier[1] + 0.8);
  assert.equal(spbu.actors.crew.filter((a) => a.mesh.visible).length, 3);
  assert.equal(spbu.actors.cashier.mesh.visible, true);
  assert.match(homes.action()?.act?.[1] || '', /kios SPBU/);
  player.mode = 'motor';
  const refCtx = homes.prepareRefuel('spbu');
  assert.equal(refCtx?.actor?.serving, true);
  homes.finishRefuel(refCtx, 'spbu');
  assert.equal(refCtx?.actor?.serving, false);
  player.mode = 'foot';
  state.hour = 23.5;
  homes.update(0.1);
  assert.equal(spbu.actors.crew.filter((a) => a.mesh.visible).length, 1);

  // Bengkel: montir terlihat dan bisa tambal ban.
  state.hour = 10;
  const bengkel = homes.sites.find((s) => s.kind === 'bengkel');
  move(bengkel, BENGKEL.mechanic[0], BENGKEL.mechanic[1] + 0.8);
  assert.equal(bengkel.actors.mechanic.mesh.visible, true);
  assert.match(homes.action()?.act?.[1] || '', /Servis di bengkel/);
  nextChoices = ['servis', null];
  await homes.visitBengkel(bengkel);
  assert.equal(player.tire, 100);

  // Pembersihan saat jauh dari permukiman.
  player.pos.set(99999, 10, 99999);
  homes.scanT = 0;
  homes.update(0.1);
  assert.equal(homes.active.size, 0);
});
