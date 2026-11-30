import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyContact, hullOffsets, driveStep, motorAccel, cornering, leanAngle, collide, surfaceAt, G, MOTOR, SURFACES } from '../src/core/physics.js';
import { PROPS, planProps } from '../src/world/propdefs.js';

import { DIFFICULTY, TIMES, WEATHERS, timeName } from '../src/game/modes.js';
import { CHASER_SPEED, robbery, burn } from '../src/game/street-rules.js';
import { Terrain } from '../src/world/terrain.js';
import { planDetails, DETAIL_SOLIDS } from '../src/world/detaildefs.js';
import { planZones } from '../src/world/zones.js';
import { planSettlement } from '../src/world/settlement.js';
import { VEHICLES } from '../src/core/vehicles.js';

// Simulasi lurus: gas penuh sampai kecepatan puncak.
function run(surface, seconds, opt = {}) {
  let v = 0, x = 0, t60 = null;
  for (let t = 0; t < seconds; t += 1 / 60) {
    v = Math.max(0, v + motorAccel(v, { throttle: 1, surface, ...opt }) / 60);
    x += v / 60;
    if (t60 === null && v >= 60 / 3.6) t60 = t;
  }
  return { v, x, t60 };
}

function braking(from, surface) {
  let v = from, x = 0;
  while (v > 0.1) {
    v += motorAccel(v, { brake: 1, surface }) / 120;
    x += Math.max(0, v) / 120;
  }
  return x;
}

test('motor bebek: puncak dan akselerasi masuk akal di aspal', () => {
  const r = run(surfaceAt('aspal', 0), 60);
  assert.ok(r.v * 3.6 > 80 && r.v * 3.6 < 110, `puncak ${(r.v * 3.6).toFixed(0)} km/j`);
  assert.ok(r.t60 > 3.5 && r.t60 < 9, `0-60 ${r.t60?.toFixed(1)} dtk`);
  console.log(`aspal: puncak ${(r.v * 3.6).toFixed(0)} km/j, 0-60 km/j ${r.t60.toFixed(1)} dtk`);
});

test('permukaan jelek lebih lambat: aspal > rusak > tanah > lumpur > sawah', () => {
  const top = [['aspal', 0], ['rusak', 0], ['tanah', 0], ['tanah', 1], ['sawah', 0]].map(([n, w]) => run(surfaceAt(n, w), 60).v);
  for (let i = 1; i < top.length; i++) assert.ok(top[i] < top[i - 1], top.map((v) => (v * 3.6).toFixed(0)).join(' > '));
  assert.ok(top[4] > 2, 'sawah masih bisa dilewati');
  console.log('puncak km/j:', top.map((v) => (v * 3.6).toFixed(0)).join(', '));
});

test('tanjakan memperlambat, turunan mempercepat', () => {
  const road = surfaceAt('aspal', 0);
  assert.ok(run(road, 30, { grade: 0.12 }).v < run(road, 30).v - 3);
  assert.ok(run(road, 30, { grade: -0.08 }).v > run(road, 30).v + 1);
  assert.ok(run(road, 30, { grade: 0.2 }).v > 3, 'tanjakan curam masih bisa didaki');
});

test('jarak rem bertambah di jalan basah dan tanah', () => {
  const dry = braking(60 / 3.6, surfaceAt('aspal', 0));
  const wet = braking(60 / 3.6, surfaceAt('aspal', 1));
  const mud = braking(60 / 3.6, surfaceAt('tanah', 1));
  assert.ok(dry > 12 && dry < 25, `rem kering ${dry.toFixed(1)} m`);
  assert.ok(wet > dry * 1.15, `basah ${wet.toFixed(1)} m`);
  assert.ok(mud < braking(60 / 3.6, surfaceAt('aspal', 0)) * 3);
});

test('belok: melebar saat licin, cengkeraman tidak pernah dilampaui', () => {
  for (const [name, wet] of [['aspal', 0], ['aspal', 1], ['tanah', 1]]) {
    const s = surfaceAt(name, wet);
    for (const v of [2, 8, 16, 24]) {
      const t = cornering(v, 1, s);
      assert.ok(v * t.yaw <= s.mu * G + 0.01, `${name} ${v}`);
    }
  }
  assert.ok(cornering(18, 1, surfaceAt('tanah', 1)).slide > cornering(18, 1, surfaceAt('aspal', 0)).slide);
  assert.ok(cornering(18, 1, surfaceAt('tanah', 1), 1).slide < cornering(18, 1, surfaceAt('tanah', 1), 0).slide);
  assert.equal(cornering(0, 1, surfaceAt('aspal', 0)).yaw, 0);
  assert.ok(leanAngle(15, 0.5) > 0.5 && leanAngle(15, 3) <= 0.75);
});

test('tumbukan: momentum terjaga, yang ringan terpental lebih jauh', () => {
  const a = { x: 10, z: 0 }, b = { x: 0, z: 0 };
  const hard = collide(a, b, -1, 0, MOTOR.mass, 7, 0.5, 0);
  assert.equal(hard, 10);
  assert.ok(Math.abs(MOTOR.mass * a.x + 7 * b.x - MOTOR.mass * 10) < 1e-6);
  assert.ok(b.x > a.x && a.x > 9, 'ban bekas terpental, motor hampir tidak terasa');
  const c = { x: 10, z: 0 }, truk = { x: 0, z: 0 };
  collide(c, truk, -1, 0, MOTOR.mass, 12000, 0.2, 0);
  assert.ok(c.x < 0 && truk.x < 0.3, 'motor mental dari truk');
  const wall = { x: 8, z: 6 };
  collide(wall, { x: 0, z: 0 }, -1, 0, MOTOR.mass, Infinity, 0.2, 0.1);
  assert.ok(wall.x < 0 && wall.z > 0 && wall.z < 6, 'menyerempet tetap meluncur, tapi tergesek');
  const away = { x: -3, z: 0 };
  assert.equal(collide(away, { x: 0, z: 0 }, -1, 0, 1, 1), 0);
});

test('mode: tiga tingkat berurutan, semua waktu dan cuaca tersedia', () => {
  const [p, m, s] = [DIFFICULTY.pemula, DIFFICULTY.menengah, DIFFICULTY.sulit];
  for (const key of ['tireWear', 'holeDrag', 'wobble', 'fuelUse', 'price', 'chaser', 'wetFall', 'robShare', 'robMax']) assert.ok(p[key] < m[key] && m[key] < s[key], key);
  for (const key of ['grip', 'assist', 'crashFall', 'begalRest', 'begalWait', 'deliveryTime', 'startMoney']) assert.ok(p[key] > m[key] && m[key] > s[key], key);
  assert.ok(s.noTravel && !m.noTravel);
  assert.deepEqual(Object.values(TIMES).filter((t) => t.hour !== null).map((t) => timeName(t.hour)), ['Pagi', 'Siang', 'Sore', 'Malam']);
  assert.equal(Object.keys(WEATHERS).length, 6);
  assert.ok(robbery(100000, s.robShare, s.robMax) > robbery(100000, p.robShare, p.robMax));
  assert.ok(burn(100, 500, s.fuelUse) < burn(100, 500, p.fuelUse));
  // Pengejar tidak pernah lebih cepat daripada motor yang digeber di aspal kering.
  assert.ok((CHASER_SPEED.dry + 0) * s.chaser < run(surfaceAt('aspal', 0), 60, { boost: 1.25 }).v);
});

test('benda lepas: punya sifat fisik dan tidak diletakkan di badan jalan', () => {
  const terrain = new Terrain();
  const spawns = planProps(planSettlement(terrain, planZones(terrain.roads), []).items);
  assert.ok(spawns.length > 600, `benda ${spawns.length}`);
  for (const d of Object.values(PROPS)) assert.ok(d.mass > 0 && d.r > 0 && d.h > 0 && d.drag > 0);
  const onAsphalt = spawns.filter((s) => terrain.onRoad(s.x, s.z, 3.6));
  assert.equal(onAsphalt.length, 0, onAsphalt.slice(0, 5).map((s) => s.type).join());
  console.log(`benda lepas ${spawns.length}`);
});

test('detail peta: banyak, beragam, dan tidak menghalangi badan jalan', () => {
  const terrain = new Terrain();
  const zones = planZones(terrain.roads);
  const list = planDetails(terrain, zones, planSettlement(terrain, zones, []).items);
  assert.ok(list.length > 2000, `detail ${list.length}`);
  const types = new Set(list.map((d) => d.type));
  assert.ok(types.size >= 18, [...types].join());
  const blocking = list.filter((d) => DETAIL_SOLIDS[d.type] && terrain.onRoad(d.x, d.z, 4.9));
  assert.equal(blocking.length, 0);
  assert.equal(list.filter((d) => terrain.onRoad(d.x, d.z, 4.6)).length, 0);
  const count = {};
  for (const d of list) count[d.type] = (count[d.type] || 0) + 1;
  console.log(`detail ${list.length}:`, JSON.stringify(count));
});

test('semua kendaraan bisa mundur dari diam, pada 30, 60, dan 120 fps', () => {
  for (const [kind, spec] of Object.entries(VEHICLES)) {
    for (const fps of [30, 60, 120]) {
      let v = 0;
      for (let i = 0; i < fps * 3; i++) v = driveStep(v, 1 / fps, { pedal: -1, surface: SURFACES.aspal, spec });
      assert.ok(v < -spec.reverse * 0.9, `${kind} @${fps}fps mundur ${v.toFixed(2)} m/s`);
      for (let i = 0; i < fps * 8; i++) v = driveStep(v, 1 / fps, { pedal: 0, surface: SURFACES.aspal, spec });
      assert.equal(v, 0, `${kind} berhenti sendiri setelah S dilepas`);
    }
  }
});

test('S mengerem dulu baru mundur, W menghentikan gerak mundur lalu maju', () => {
  const opt = { surface: SURFACES.aspal, spec: VEHICLES.mobil };
  let v = 10, lowest = 10;
  for (let i = 0; i < 60; i++) { v = driveStep(v, 1 / 60, { pedal: -1, ...opt }); lowest = Math.min(lowest, v); }
  assert.ok(lowest > 0.4, 'satu detik pertama masih mengerem');
  for (let i = 0; i < 300; i++) v = driveStep(v, 1 / 60, { pedal: -1, ...opt });
  assert.ok(v < -4, 'lanjut mundur');
  for (let i = 0; i < 180; i++) v = driveStep(v, 1 / 60, { pedal: 1, ...opt });
  assert.ok(v > 3, 'kembali maju');
});

test('badan memanjang menahan dari samping, depan, dan belakang', () => {
  const car = { x: 0, z: 0, yaw: 0, halfW: VEHICLES.mobil.halfW, halfL: VEHICLES.mobil.halfL };
  assert.equal(bodyContact(2, 0, 0.32, car), null, 'di samping, berjarak');
  const side = bodyContact(1.1, 0.5, 0.32, car);
  assert.ok(side.nx > 0.99 && side.depth > 0.1, 'didorong ke samping');
  const front = bodyContact(0, 2.3, 0.32, car);
  assert.ok(front.nz > 0.99, 'moncong ikut padat');
  const turned = bodyContact(2.3, 0, 0.32, { ...car, yaw: Math.PI / 2 });
  assert.ok(turned.nx > 0.99, 'ikut arah hadap');
});

test('titik tabrak menutupi seluruh panjang tiap kendaraan', () => {
  for (const [kind, s] of Object.entries(VEHICLES)) {
    const offsets = hullOffsets(s.halfL, s.radius);
    assert.ok(Math.max(...offsets) + s.radius >= s.halfL - 0.16, `${kind}: ujung depan tertutup`);
    const sorted = [...offsets].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) assert.ok(sorted[i] - sorted[i - 1] <= s.radius * 2 + 0.01, `${kind}: tidak ada celah`);
  }
});
