import test from 'node:test';
import assert from 'node:assert/strict';
import { Terrain } from '../src/world/terrain.js';
import { PLACES, DOCKS, ISLANDS, WORLD_HALF, place } from '../src/world/geo.js';
import { QUESTS, PANTUN } from '../src/game/content.js';
import { freshState, load, save } from '../src/game/state.js';
import { existsSync } from 'node:fs';
import { planDamage } from '../src/world/roaddamage.js';
import { spokenLines } from '../src/game/script.js';
import { voiceKey } from '../src/core/voicekey.js';
import { planZones, ZONE_NAMES, REMOTE } from '../src/world/zones.js';
import { planSettlement } from '../src/world/settlement.js';
import { burn, isNight, isLonely, robbery, TANK_RANGE, ROBBED_MAX } from '../src/game/street-rules.js';
import { MAP_VERSION } from '../src/game/state.js';

const terrain = new Terrain();

// Flood fill di grid: titik mana saja yang bisa dicapai dari titik awal.
function reach(start, passable, step = 5) {
  const key = (i, j) => i * 10000 + j;
  const si = Math.round(start.x / step), sj = Math.round(start.z / step);
  const seen = new Set([key(si, sj)]), queue = [[si, sj]];
  while (queue.length) {
    const [i, j] = queue.pop();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + a, nj = j + b, x = ni * step, z = nj * step;
      if (Math.abs(x) > WORLD_HALF || Math.abs(z) > WORLD_HALF || seen.has(key(ni, nj)) || !passable(x, z)) continue;
      seen.add(key(ni, nj));
      queue.push([ni, nj]);
    }
  }
  return (p, slack = 3) => {
    for (let a = -slack; a <= slack; a++)
      for (let b = -slack; b <= slack; b++) if (seen.has(key(Math.round(p.x / step) + a, Math.round(p.z / step) + b))) return true;
    return false;
  };
}

test('semua daerah berada di daratan', () => {
  for (const p of PLACES) assert.ok(terrain.height(p.x, p.z) > 1, `${p.name} tinggi ${terrain.height(p.x, p.z)}`);
});

test('semua daerah bisa dicapai motor dari Bandar Lampung', () => {
  const can = reach(place('balam'), (x, z) => terrain.height(x, z) > -0.35);
  for (const p of PLACES) assert.ok(can(p), p.name);
});

test('jalan raya tidak tenggelam', () => {
  for (const road of terrain.roads)
    for (const v of road) assert.ok(terrain.height(v.x, v.z) > 0, `jalan tenggelam di ${v.x.toFixed()},${v.z.toFixed()}`);
});

test('Anak Krakatau dan Teluk Kiluan terhubung lewat laut dengan dermaganya', () => {
  const sea = (x, z) => terrain.height(x, z) < -0.7;
  const krakatau = ISLANDS[0];
  const view = { x: krakatau.x, z: krakatau.z - (krakatau.r + 80) };
  const canti = DOCKS.find((d) => d.id === 'kaliandaDock');
  const fromView = reach(view, sea);
  assert.ok(fromView(canti, 20), 'Canti -> Krakatau');
  const kiluan = DOCKS.find((d) => d.id === 'kiluanDock');
  assert.ok(fromView(kiluan, 20), 'Kiluan -> laut lepas');
});

test('data misi konsisten', () => {
  assert.equal(new Set(QUESTS.map((q) => q.id)).size, 9);
  for (const q of QUESTS) assert.ok(place(q.place), q.id);
  assert.equal(PANTUN.length, 12);
});

test('simpanan bisa disimpan dan dimuat, data rusak diabaikan', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.equal(load(storage), null);
  const state = { ...freshState(), money: 999, done: ['kopi'] };
  save(state, storage);
  assert.equal(load(storage).money, 999);
  mem.set([...mem.keys()][0], '{rusak');
  assert.equal(load(storage), null);
});

test('jalan rusak: ada ruas mulus dan parah, lubang tidak keluar badan jalan', () => {
  const plan = planDamage(terrain.roads, planZones(terrain.roads));
  const all = plan.levels.flat();
  const share = (v) => all.filter((l) => l === v).length / all.length;
  assert.ok(share(2) > 0.12 && share(2) < 0.6, `ruas parah ${share(2).toFixed(2)}`);
  assert.ok(share(3) > 0.05 && share(3) < 0.3, `ruas tanah ${share(3).toFixed(2)}`);
  assert.ok(share(0) > 0.12, `ruas mulus ${share(0).toFixed(2)}`);
  assert.ok(plan.holes.length > 80, `lubang ${plan.holes.length}`);
  for (const h of plan.holes)
    assert.ok(terrain.roads[h.ri].some((p) => Math.hypot(p.x - h.x, p.z - h.z) < 4.5), 'lubang di luar jalan');
  console.log(`lubang ${plan.holes.length}, parah ${(share(2) * 100).toFixed(0)}%, mulus ${(share(0) * 100).toFixed(0)}%`);
});

test('setiap kalimat dialog punya rekaman suara', () => {
  for (const [who, text] of spokenLines())
    assert.ok(existsSync(new URL(`../public/voice/${voiceKey(who, text)}.m4a`, import.meta.url)), `${who}: ${text}`);
});

test('permukiman: rumah tidak menutup jalan, ada pos ronda dan tempat isi bensin dekat setiap ruas', () => {
  const zones = planZones(terrain.roads);
  for (const z of zones.flat()) assert.ok(z in ZONE_NAMES || ZONE_NAMES.includes?.(z), `zona asing ${z}`);
  const s = planSettlement(terrain, zones, []);
  for (const it of s.items) {
    const near = terrain.nearRoad(it.x, it.z, 40);
    if (it.type !== 'tiang' && it.type !== 'lampu') assert.ok(!near || near.d >= 8.9, `${it.type} terlalu dekat jalan (${near?.d.toFixed(1)})`);
  }
  assert.ok(s.items.length > 600, `bangunan ${s.items.length}`);
  assert.ok(s.posts.length >= 8, `pos ronda ${s.posts.length}`);
  const fuel = s.items.filter((i) => i.type === 'warung' || i.type === 'spbu');
  for (const road of terrain.roads)
    for (const p of road)
      assert.ok(fuel.some((f) => Math.hypot(f.x - p.x, f.z - p.z) < TANK_RANGE * 0.3), 'terlalu jauh dari bensin');
  assert.ok(zones.flat().some((z) => REMOTE.has(z)), 'tidak ada ruas sepi');
});

test('aturan bensin, malam, dan kehilangan uang', () => {
  assert.equal(burn(100, TANK_RANGE), 0);
  assert.ok(burn(50, 100) < 50);
  assert.ok(isNight(22) && isNight(2) && !isNight(12));
  assert.ok(isLonely('sawit') && isLonely(null) && !isLonely('kampung'));
  assert.equal(robbery(0), 0);
  assert.equal(robbery(1e7), ROBBED_MAX);
  assert.ok(robbery(25000) > 0 && robbery(25000) < 25000);
});

test('simpanan dari peta lama: posisi dan koin direset, kemajuan tetap', () => {
  const old = JSON.stringify({ money: 77, done: ['kopi'], pos: [1, 2, 3], coins: [4, 5], settings: { music: false } });
  const state = load({ getItem: () => old });
  assert.equal(state.pos, null);
  assert.deepEqual(state.coins, []);
  assert.deepEqual(state.done, ['kopi']);
  assert.equal(state.money, 77);
  assert.equal(state.map, MAP_VERSION);
  assert.equal(state.fuel, 100);
  assert.equal(state.settings.begal, true);
  assert.equal(state.settings.music, false);
});
