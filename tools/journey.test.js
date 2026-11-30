import test from 'node:test';
import assert from 'node:assert/strict';
import { Terrain } from '../src/world/terrain.js';
import { PLACES, VILLAGES, GATES, place, gate } from '../src/world/geo.js';
import { buildGraph, findRoute, departure } from '../src/world/route.js';
import { STARTS, JOURNEYS, pointOf, journeyById, journeyTarget, advanceJourney, reached, arriveRadius } from '../src/game/journeys.js';
import { freshState } from '../src/game/state.js';

const terrain = new Terrain();
const graph = buildGraph(terrain);

test('semua daerah, desa, dan pintu masuk tersambung lewat jalan', () => {
  for (const p of [...PLACES, ...VILLAGES, ...GATES]) {
    const r = findRoute(graph, place('balam'), p);
    assert.ok(r, p.name);
    const end = r.points[r.points.length - 1];
    assert.ok(Math.hypot(end.x - p.x, end.z - p.z) < arriveRadius(p), `${p.name}: jalan berhenti di luar radius sampai`);
  }
});

test('rute Bakauheni ke Bandar Lampung mendekati jarak asli dan lewat Kalianda', () => {
  const r = findRoute(graph, gate('pelabuhan'), place('balam'));
  assert.ok(r.km > 70 && r.km < 110, `${r.km.toFixed()} km`);
  assert.ok(r.via.includes('Kalianda'), r.via.join(', '));
  assert.ok(r.via.indexOf('Kalianda') < r.via.indexOf('Sidomulyo'), r.via.join(', '));
});

test('jalan tidak menembus plaza Menara Siger', () => {
  // Menara berdiri 16 satuan di utara titik daerah; plazanya 34 x 24 ditambah tangga dan prasasti.
  const s = place('siger'), cx = s.x, cz = s.z - 16;
  terrain.roads.forEach((road, ri) => {
    const half = terrain.roadHalf(ri);
    for (const p of road)
      assert.ok(Math.abs(p.x - cx) > 17 + half || p.z < cz - 14 - half || p.z > cz + 14 + half,
        `ruas ${ri} menembus menara di ${(p.x - s.x).toFixed()},${(p.z - s.z).toFixed()}`);
  });
});

test('data titik mulai dan misi perjalanan konsisten', () => {
  for (const s of STARTS) {
    if (!s.at) continue;
    assert.ok(pointOf(s.at), s.id);
    assert.equal(journeyById(s.journey)?.origin, s.at, s.id);
  }
  for (const j of JOURNEYS) {
    assert.ok(pointOf(j.origin), j.id);
    let from = pointOf(j.origin);
    for (const stop of j.stops) {
      const to = pointOf(stop.id);
      assert.ok(to && findRoute(graph, from, to), `${j.id}: ${stop.id}`);
      assert.ok(!reached(from, to), `${j.id}: ${stop.id} terlalu dekat persinggahan sebelumnya`);
      from = to;
    }
  }
});

test('titik berangkat berada di jalan dan di darat', () => {
  for (const s of STARTS.filter((k) => k.at)) {
    const first = journeyById(s.journey).stops[0];
    const d = departure(graph, pointOf(s.at), pointOf(first.id));
    assert.ok(terrain.height(d.x, d.z) > 1, s.id);
    assert.ok(terrain.onRoad(d.x, d.z, 6), s.id);
  }
});

test('misi perjalanan maju per persinggahan dan hadiahnya sekali', () => {
  const state = freshState();
  const j = JOURNEYS[0];
  for (let run = 0; run < 2; run++) {
    state.journey = { id: j.id, step: -1 };
    assert.equal(journeyTarget(state.journey).stop, null);
    advanceJourney(state);
    for (let i = 0; i < j.stops.length - 1; i++) assert.equal(advanceJourney(state).done, false);
    const end = advanceJourney(state);
    assert.ok(end.done);
    assert.equal(end.first, run === 0);
    assert.equal(state.journey, null);
  }
  assert.deepEqual(state.journeysDone, [j.id]);
});
