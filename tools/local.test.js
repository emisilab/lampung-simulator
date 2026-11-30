import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, VILLAGES, place, toWorld } from '../src/world/geo.js';
import { ARCH_IDS } from '../src/game/npc-rules.js';
import { regionOf, dialectOf, localGreeting, localTopics, realKm, STALLS, PLACE_STALLS } from '../src/game/local-rules.js';

test('tiap daerah dan desa punya wilayah, dan tiap profesi punya bahan obrolan daerahnya', () => {
  for (const p of [...PLACES, ...VILLAGES]) {
    assert.ok(regionOf(p.id), p.id);
    for (const arch of ARCH_IDS) {
      const lines = localTopics(p.id, arch);
      assert.ok(lines.length >= 1, `${p.id} ${arch}`);
      for (const line of lines) assert.ok(line.length > 15 && !/undefined|\[object/.test(line), line);
    }
  }
});

test('sapaan mengikuti dialek daerah', () => {
  assert.equal(dialectOf('menggala'), 'O');
  assert.equal(dialectOf('krui'), 'A');
  assert.match(localGreeting('menggala'), /Nyo kabar/);
  assert.match(localGreeting('liwa'), /Api kabar/);
});

test('obrolan petani berbeda antar daerah', () => {
  assert.notDeepEqual(localTopics('liwa', 'petani'), localTopics('terbanggi', 'petani'));
});

test('jarak asli dihitung dari skala peta: Bandar Lampung ke Metro garis lurus sekitar 32 km', () => {
  const a = place('balam'), b = place('metro');
  const km = realKm(Math.hypot(a.x - b.x, a.z - b.z));
  assert.ok(km > 30 && km < 35, String(km));
  const north = toWorld(105, -4), south = toWorld(105, -5);
  assert.ok(Math.abs(realKm(Math.abs(north.z - south.z)) - 111) < 0.01);
});

test('semua lapak daerah terdefinisi', () => {
  for (const [id, list] of Object.entries(PLACE_STALLS)) {
    assert.ok(place(id), id);
    for (const type of list) assert.ok(STALLS[type], type);
  }
});

import { Terrain } from '../src/world/terrain.js';
import { planZones } from '../src/world/zones.js';
import { planSettlement } from '../src/world/settlement.js';
import { planDetails } from '../src/world/detaildefs.js';
import { planSigns } from '../src/world/signs.js';
import { DETAILS } from '../src/world/prefabs.js';

const terrain = new Terrain();
const zones = planZones(terrain.roads);

test('lapak hasil bumi muncul di tiap daerah, di luar badan jalan, dan modelnya ada', () => {
  const details = planDetails(terrain, zones, planSettlement(terrain, zones, []).items);
  const stalls = details.filter((d) => d.stall);
  for (const id of Object.keys(PLACE_STALLS)) assert.ok(stalls.some((d) => d.stall === id), `belum ada lapak di ${id}`);
  for (const d of stalls) {
    assert.ok(!terrain.onRoad(d.x, d.z, 5), `${d.type} di badan jalan`);
    assert.equal(typeof DETAILS[d.type], 'function', d.type);
    assert.ok(DETAILS[d.type]().body.attributes.position.count > 0, d.type);
  }
});

test('rambu jarak ada di pinggir jalan dengan angka yang masuk akal', () => {
  const signs = planSigns(terrain);
  assert.ok(signs.length >= 10, String(signs.length));
  for (const s of signs) {
    assert.ok(!terrain.onRoad(s.x, s.z, 5), 'rambu di badan jalan');
    for (let i = 0; i < s.rows.length; i++) assert.ok(s.rows[i].km > 3 && s.rows[i].km < 250, `${s.rows[i].name} ${s.rows[i].km}`);
    if (s.rows.length > 1) assert.ok(s.rows[1].km > s.rows[0].km);
  }
});
