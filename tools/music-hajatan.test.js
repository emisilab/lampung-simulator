import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VEHICLE_TRACKS,
  DEFAULT_RIDE_MUSIC,
  REMIX_LAMPUNG,
  GITAR_KLASIK,
  ORGEN_KOPLO,
  SANTAI_PESISIR,
  normalizeRideMusic,
  trackById,
  nextTrackId,
  playerDeckTitle,
  resolveAudioMix,
} from '../src/core/music.js';
import {
  HAJATAN_CANDIDATES,
  HAJATAN_MAX_RANGE,
  HAJATAN_FULL_RANGE,
  isHajatanMusicActive,
  selectDailyHajatans,
  hajatanAudioAt,
  planHajatanSpots,
} from '../src/game/hajatan-rules.js';
import { Terrain } from '../src/world/terrain.js';
import { planZones } from '../src/world/zones.js';
import { planSettlement } from '../src/world/settlement.js';
import { place } from '../src/world/geo.js';
import { VEHICLES } from '../src/core/vehicles.js';
import { freshState, load, save } from '../src/game/state.js';

test('katalog musik kendaraan mencakup Remix Lampung dan navigasi trek valid', () => {
  const ids = VEHICLE_TRACKS.map((t) => t.id);
  assert.equal(new Set(ids).size, VEHICLE_TRACKS.length);
  assert.ok(ids.includes('remix_lampung'));
  assert.ok(ids.includes('gamolan'));
  assert.ok(ids.includes('mati'));
  assert.equal(normalizeRideMusic('remix_lampung'), 'remix_lampung');
  assert.equal(normalizeRideMusic('tidak-ada'), DEFAULT_RIDE_MUSIC);
  assert.equal(trackById('remix_lampung').name, 'Remix Lampung');
  assert.equal(trackById('ngawur').id, DEFAULT_RIDE_MUSIC);

  // Berputar maju & mundur kembali ke awal
  let cur = ids[0];
  for (let i = 0; i < ids.length; i++) cur = nextTrackId(cur, 1);
  assert.equal(cur, ids[0]);
  assert.equal(nextTrackId(ids[0], -1), ids[ids.length - 1]);

  assert.equal(playerDeckTitle('boat', null), 'Speaker Perahu');
  assert.equal(playerDeckTitle('motor', VEHICLES.motor), 'Speaker Motor');
  assert.equal(playerDeckTitle('motor', VEHICLES.angkot), 'Audio Angkot');
  assert.equal(playerDeckTitle('motor', VEHICLES.sepeda), 'Earphone Sepeda');
});

test('pola nada Remix Lampung dan lagu kendaraan lain valid', () => {
  assert.equal(REMIX_LAMPUNG.bassRoots.length, 8);
  assert.equal(REMIX_LAMPUNG.chords.length, 8);
  assert.equal(REMIX_LAMPUNG.lead.length, 8);
  for (const bar of REMIX_LAMPUNG.lead) {
    assert.equal(bar.length, 16);
    for (const f of bar) if (f !== null) assert.ok(f > 100 && f < 2000);
  }
  assert.equal(GITAR_KLASIK.bars.length, 4);
  for (const b of GITAR_KLASIK.bars) assert.equal(b.arp.length, 16);
  assert.equal(ORGEN_KOPLO.lead.length, 4);
  assert.equal(SANTAI_PESISIR.melody.length, 4);
});

test('mixing audio: kendaraan memutar pilihan pemain, hajatan meredam musik utama dan membuka filter saat dekat', () => {
  const foot = resolveAudioMix({ musicOn: true, mode: 'foot', rideMusic: 'remix_lampung' });
  assert.equal(foot.activeTrack, 'gamolan');
  assert.ok(foot.mainGain > 0.4);
  assert.equal(foot.hajatanGain, 0);

  const riding = resolveAudioMix({ musicOn: true, mode: 'motor', rideMusic: 'remix_lampung' });
  assert.equal(riding.activeTrack, 'remix_lampung');
  assert.ok(riding.mainGain > 0.4);

  const silentRide = resolveAudioMix({ musicOn: true, mode: 'motor', rideMusic: 'mati' });
  assert.equal(silentRide.mainGain, 0);

  const farH = resolveAudioMix({ musicOn: true, mode: 'motor', rideMusic: 'gamolan', hajatanLevel: 0.15, hajatanPan: -0.4 });
  const nearH = resolveAudioMix({ musicOn: true, mode: 'motor', rideMusic: 'gamolan', hajatanLevel: 0.95, hajatanPan: 0.5 });
  assert.ok(nearH.hajatanGain > farH.hajatanGain);
  assert.ok(nearH.mainGain < farH.mainGain);
  assert.ok(farH.hajatanCutoff < 700, `dari jauh harus terdengar bass teredam, cutoff=${farH.hajatanCutoff}`);
  assert.ok(nearH.hajatanCutoff > 10000, `saat dekat harus jernih penuh, cutoff=${nearH.hajatanCutoff}`);
  assert.equal(nearH.hajatanDominant, true);

  const muted = resolveAudioMix({ musicOn: false, mode: 'motor', rideMusic: 'remix_lampung', hajatanLevel: 1 });
  assert.equal(muted.mainGain, 0);
  assert.equal(muted.hajatanGain, 0);

  const talking = resolveAudioMix({ musicOn: true, ducked: true, mode: 'motor', rideMusic: 'remix_lampung', hajatanLevel: 1 });
  assert.ok(talking.hajatanGain < nearH.hajatanGain * 0.5);

  const fest = resolveAudioMix({ musicOn: true, festival: true, mode: 'motor', rideMusic: 'remix_lampung', hajatanLevel: 1 });
  assert.equal(fest.activeTrack, 'gamolan');
  assert.equal(fest.hajatanGain, 0);
});

test('jadwal hajatan bergilir per hari, jam aktif realistis, dan redaman jarak tepat', () => {
  assert.equal(isHajatanMusicActive(7.2), true);
  assert.equal(isHajatanMusicActive(14), true);
  assert.equal(isHajatanMusicActive(21), true);
  assert.equal(isHajatanMusicActive(23.5), false);
  assert.equal(isHajatanMusicActive(3), false);

  const day0 = selectDailyHajatans(0, 412, 4);
  const day1 = selectDailyHajatans(1, 412, 4);
  const day2 = selectDailyHajatans(2, 412, 4);
  assert.equal(day0.length, 4);
  assert.equal(new Set(day0.map((d) => d.id)).size, 4);
  // Minimal ada variasi antarday (tidak selalu daerah yang sama persis)
  const sig = (list) => list.map((d) => d.id).sort().join(',');
  assert.ok(sig(day0) !== sig(day1) || sig(day1) !== sig(day2), 'lokasi hajatan harus bergilir antarhari');
  // Setiap hari selalu ada hajatan di koridor awal agar mudah dijumpai
  const nearIds = new Set(HAJATAN_CANDIDATES.filter((c) => c.nearStart).map((c) => c.id));
  assert.ok(day0.some((d) => nearIds.has(d.id)));

  // Redaman jarak spasial & stereo pan
  const full = hajatanAudioAt(HAJATAN_FULL_RANGE - 5, 0.5, true);
  const mid = hajatanAudioAt((HAJATAN_FULL_RANGE + HAJATAN_MAX_RANGE) / 2, -0.5, true);
  const out = hajatanAudioAt(HAJATAN_MAX_RANGE + 5, 0.5, true);
  const off = hajatanAudioAt(5, 0.5, false);
  assert.equal(full.level, 1);
  assert.ok(mid.level > 0 && mid.level < 1);
  assert.equal(out.level, 0);
  assert.equal(off.level, 0);
  assert.ok(full.pan > 0);
  assert.ok(mid.pan < 0);
});

test('penempatan lokasi hajatan aman di daratan dan tidak menutupi jalan raya', () => {
  const terrain = new Terrain();
  const zones = planZones(terrain.roads);
  const settlement = planSettlement(terrain, zones, []);
  const spots = planHajatanSpots(terrain, [], settlement.items);
  assert.ok(spots.size >= 10, `lokasi hajatan valid hanya ${spots.size}`);
  for (const spot of spots.values()) {
    assert.ok(terrain.height(spot.x, spot.z) > 1.4, `hajatan ${spot.id} terlalu rendah`);
    assert.ok(!terrain.onRoad(spot.x, spot.z, 10.5), `hajatan ${spot.id} menutup badan jalan`);
  }
  const balamSpot = spots.get('balam');
  if (balamSpot) {
    const balam = place('balam');
    assert.ok(Math.hypot(balamSpot.x - balam.x, balamSpot.z - balam.z) >= 110, 'hajatan Bandar Lampung terlalu dekat pusat intro/Tamong');
  }
});

test('simpanan menyimpan pilihan musik kendaraan & hari hajatan serta kompatibel dengan simpanan lama', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = freshState();
  assert.equal(s.settings.rideMusic, DEFAULT_RIDE_MUSIC);
  s.settings.rideMusic = 'remix_lampung';
  s.day = 3;
  s.hajatanSeed = 777;
  save(s, storage);
  const loaded = load(storage);
  assert.equal(loaded.settings.rideMusic, 'remix_lampung');
  assert.equal(loaded.day, 3);
  assert.equal(loaded.hajatanSeed, 777);

  // Simpanan lama tanpa rideMusic/day tetap aman dimuat
  const legacy = JSON.stringify({ money: 15000, settings: { music: true, rideMusic: 'tidak_valid' } });
  const migrated = load({ getItem: () => legacy });
  assert.equal(migrated.settings.rideMusic, DEFAULT_RIDE_MUSIC);
  assert.equal(migrated.day, 0);
  assert.ok(migrated.hajatanSeed > 0);
});
