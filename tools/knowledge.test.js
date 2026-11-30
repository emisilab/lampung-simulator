import test from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, VILLAGES, ROAD_SPECS, ROAD_WIDTHS, RIVERS } from '../src/world/geo.js';
import { Terrain } from '../src/world/terrain.js';
import { ZONE_NAMES } from '../src/world/zones.js';
import { SEASONS, season } from '../src/game/modes.js';
import { freshState, load, save } from '../src/game/state.js';
import { nextWeatherKind, SKIES } from '../src/world/weather.js';
import {
  LAMPUNG_OVERVIEW, PIIL_PESENGGIRI, ADAT_COMPARISON, DEMOGRAPHY_ETHNICS,
  CULTURAL_HERITAGE, LAMPUNG_DICTIONARY, AKSARA_LAMPUNG, SEASONS_KB,
  CLIMATE_ZONES, GEOGRAPHY_KB, ENVIRONMENT_KB, ECONOMY_KB, REGIONS_KB,
  PLACE_KB, TOURISM_KB, CULINARY_KB, ZONE_FACTS, QUIZ_QUESTIONS,
  placeProfile, regionById, nearestClimateProfile, searchRegions, searchDictionary,
} from '../src/data/lampung-kb.js';

test('knowledge base mencakup seluruh 15 kabupaten/kota Provinsi Lampung dengan luas valid', () => {
  assert.equal(REGIONS_KB.length, 15);
  assert.equal(new Set(REGIONS_KB.map((r) => r.id)).size, 15);
  const cities = REGIONS_KB.filter((r) => r.type === 'Kota');
  const regencies = REGIONS_KB.filter((r) => r.type === 'Kabupaten');
  assert.equal(cities.length, 2);
  assert.equal(regencies.length, 13);
  const totalArea = REGIONS_KB.reduce((sum, r) => sum + r.areaKm2, 0);
  assert.ok(Math.abs(totalArea - LAMPUNG_OVERVIEW.areaKm2) < 5, `total luas ${totalArea.toFixed(2)}`);
  for (const r of REGIONS_KB) {
    assert.ok(r.capital && r.population && r.adat && r.fact, r.id);
    assert.ok(CLIMATE_ZONES.some((c) => c.id === r.climateZone), `${r.id} iklim ${r.climateZone}`);
    assert.ok(r.commodities.length >= 2 && r.landmarks.length >= 2 && r.culinary.length >= 2, r.id);
  }
});

test('semua 12 lokasi peta game terpetakan ke profil knowledge base dan iklim mikro', () => {
  assert.equal(PLACES.length, 12);
  for (const p of PLACES) {
    const prof = placeProfile(p.id);
    assert.ok(prof, `profil hilang untuk ${p.id}`);
    assert.ok(prof.region && regionById(prof.regionId), `wilayah tidak valid untuk ${p.id}`);
    assert.ok(prof.climate, `iklim mikro hilang untuk ${p.id}`);
    assert.ok(prof.fact.length > 25 && prof.roadTip.length > 15, p.id);
    assert.ok(prof.region.gamePlaces.includes(p.id), `${p.id} belum tercantum di gamePlaces ${prof.regionId}`);
  }
  const liwa = PLACES.find((p) => p.id === 'liwa');
  const terbanggi = PLACES.find((p) => p.id === 'terbanggi');
  assert.equal(nearestClimateProfile(liwa.x, liwa.z, PLACES).id, 'bukit_barisan');
  assert.equal(nearestClimateProfile(terbanggi.x, terbanggi.z, PLACES).id, 'dataran_tengah');
});

test('semua zona jalanan punya fakta edukatif', () => {
  for (const key of Object.keys(ZONE_NAMES)) {
    assert.ok(ZONE_FACTS[key] && ZONE_FACTS[key].length > 20, `fakta zona hilang: ${key}`);
  }
});

test('musim BMKG Lampung valid dan memengaruhi simulasi cuaca secara realistis', () => {
  assert.deepEqual(Object.keys(SEASONS), ['hujan', 'pancaroba', 'kemarau']);
  assert.equal(season({ season: 'hujan' }).id, 'hujan');
  assert.equal(season({}).id, 'pancaroba');

  for (const s of Object.values(SEASONS_KB)) {
    for (const [from, edges] of Object.entries(s.transitions)) {
      assert.ok(from in SKIES, `cuaca asal tidak dikenal: ${from}`);
      const sum = edges.reduce((acc, [, p]) => acc + p, 0);
      assert.ok(Math.abs(sum - 1) < 1e-6, `jumlah probabilitas ${s.id}.${from} = ${sum}`);
      for (const [to] of edges) assert.ok(to in SKIES, `cuaca tujuan tidak dikenal: ${to}`);
    }
    for (const [kind, [a, b]] of Object.entries(s.durations)) {
      assert.ok(kind in SKIES && a > 0 && b > a, `durasi ${s.id}.${kind}`);
    }
  }

  // Kemarau mengering jauh lebih cepat daripada musim hujan.
  assert.ok(SEASONS_KB.kemarau.drySeconds < SEASONS_KB.pancaroba.drySeconds);
  assert.ok(SEASONS_KB.pancaroba.drySeconds < SEASONS_KB.hujan.drySeconds);

  // Dari mendung: di musim hujan peluang hujan/gerimis mendominasi, di kemarau cerah mendominasi.
  const sample = (seasonId, climate) => {
    let rain = 0, clear = 0;
    for (let i = 0; i < 100; i++) {
      const n = nextWeatherKind('mendung', seasonId, climate, i / 100);
      if (n === 'hujan' || n === 'gerimis') rain++;
      if (n === 'cerah') clear++;
    }
    return { rain, clear };
  };
  const wet = sample('hujan', CLIMATE_ZONES[0]);
  const dry = sample('kemarau', CLIMATE_ZONES[2]);
  assert.ok(wet.rain > 75 && dry.clear > 65, `hujan=${JSON.stringify(wet)} kemarau=${JSON.stringify(dry)}`);
});

test('budaya, bahasa, aksara, geografi, lingkungan, wisata, kuliner, dan kuis konsisten', () => {
  assert.equal(PIIL_PESENGGIRI.length, 5);
  assert.ok(ADAT_COMPARISON.length >= 6);
  assert.ok(DEMOGRAPHY_ETHNICS.length >= 5);
  assert.ok(CULTURAL_HERITAGE.length >= 8);
  assert.equal(AKSARA_LAMPUNG.letters.length, 20);
  assert.ok(LAMPUNG_DICTIONARY.length >= 20);
  assert.ok(GEOGRAPHY_KB.mountains.length >= 7);
  assert.ok(ENVIRONMENT_KB.conservation.length >= 5);
  assert.ok(ECONOMY_KB.commodities.length >= 8 && ECONOMY_KB.infrastructure.length >= 5);
  assert.ok(TOURISM_KB.length >= 15 && CULINARY_KB.length >= 10);

  assert.ok(searchRegions('nanas').some((r) => r.id === 'lampung_tengah'));
  assert.ok(searchRegions('Andra Matin').some((r) => r.id === 'tulang_bawang_barat'));
  assert.ok(searchDictionary('tabik').length >= 1);
  assert.ok(searchDictionary('way').some((d) => d.id === 'air'));

  assert.ok(QUIZ_QUESTIONS.length >= 12);
  assert.equal(new Set(QUIZ_QUESTIONS.map((q) => q.id)).size, QUIZ_QUESTIONS.length);
  for (const q of QUIZ_QUESTIONS) {
    assert.equal(q.options.length, 4, q.id);
    assert.ok(q.answer >= 0 && q.answer < 4, q.id);
    assert.ok(q.explain.length > 20, q.id);
  }
});

test('simpanan lama tetap kompatibel dan menyimpan pilihan musim serta kuis', () => {
  const legacy = JSON.stringify({ money: 12000, done: ['seruit'], settings: { level: 'pemula' } });
  const loaded = load({ getItem: () => legacy });
  assert.equal(loaded.settings.season, 'pancaroba');
  assert.deepEqual(loaded.quizSolved, []);

  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = freshState();
  s.settings.season = 'hujan';
  s.quizSolved.push('semboyan');
  save(s, storage);
  const back = load(storage);
  assert.equal(back.settings.season, 'hujan');
  assert.deepEqual(back.quizSolved, ['semboyan']);
});

test('hierarki jalan lintas lebih lebar dari jalan provinsi dan jalan desa, semua desa cabang valid', () => {
  assert.ok(ROAD_WIDTHS.lintas > ROAD_WIDTHS.provinsi && ROAD_WIDTHS.provinsi > ROAD_WIDTHS.desa);
  const lintas = ROAD_SPECS.filter((r) => r.kind === 'lintas');
  const desa = ROAD_SPECS.filter((r) => r.kind === 'desa');
  assert.ok(lintas.length >= 4, `jalan lintas ${lintas.length}`);
  assert.ok(desa.length >= 10, `jalan desa ${desa.length}`);
  assert.ok(RIVERS.length >= 4);

  const terrain = new Terrain();
  assert.equal(VILLAGES.length, 10);
  for (const v of VILLAGES) {
    assert.ok(regionById(v.regionId), `regionId tidak valid untuk desa ${v.id}`);
    assert.ok(terrain.height(v.x, v.z) > 1.2, `desa ${v.name} tenggelam: ${terrain.height(v.x, v.z)}`);
    const near = terrain.nearRoad(v.x, v.z, 25);
    assert.ok(near, `desa ${v.name} tidak terhubung jalan`);
  }
  // Cek adaptasi onRoad: titik di pinggir aspal lintas (4,8 m) masih dianggap badan aspal, di jalan desa sudah di luar.
  const riLintas = ROAD_SPECS.findIndex((r) => r.kind === 'lintas');
  const riDesa = ROAD_SPECS.findIndex((r) => r.kind === 'desa');
  const samplePt = (ri, off) => {
    const r = terrain.roads[ri], m = Math.floor(r.length / 2);
    const a = r[m - 1], b = r[m + 1], p = r[m];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: p.x - ((b.z - a.z) / len) * off, z: p.z + ((b.x - a.x) / len) * off };
  };
  const pLintas = samplePt(riLintas, 4.8);
  const pDesa = samplePt(riDesa, 3.0);
  assert.equal(terrain.onRoad(pLintas.x, pLintas.z, 3.6), true, 'jalan lintas harus >= 9,6 m lebar aspal');
  assert.equal(terrain.onRoad(pDesa.x, pDesa.z, 3.6), false, 'jalan desa harus lebih sempit dari 6 m');
});
