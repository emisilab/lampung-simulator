import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VEHICLE_TRACKS,
  DEFAULT_RIDE_MUSIC,
  DEFAULT_MUSIC_SOURCE,
  HAJATAN_YT_IDS,
  REMIX_LAMPUNG,
  GITAR_KLASIK,
  ORGEN_KOPLO,
  SANTAI_PESISIR,
  normalizeRideMusic,
  normalizeMusicSource,
  trackById,
  nextTrackId,
  parseMusicUrl,
  resolveMusicSource,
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
import {
  SHELTER_ZONES,
  SHELTER_BUILDING_TYPES,
  isRaining,
  isHeavyRain,
  shelterSpotFor,
  findShelterAt,
  nearestShelterInfo,
  stepPlayerWetness,
} from '../src/game/shelter-rules.js';
import { effectiveActivity } from '../src/game/npc-rules.js';
import { Terrain } from '../src/world/terrain.js';
import { planZones } from '../src/world/zones.js';
import { planSettlement } from '../src/world/settlement.js';
import { place } from '../src/world/geo.js';
import { VEHICLES } from '../src/core/vehicles.js';
import { freshState, load, save } from '../src/game/state.js';

test('katalog musik kendaraan online mencakup Remix Lampung asli, radio live, link kustom, dan navigasi trek valid', () => {
  const ids = VEHICLE_TRACKS.map((t) => t.id);
  assert.equal(new Set(ids).size, VEHICLE_TRACKS.length);
  assert.ok(ids.includes('remix_lampung'));
  assert.ok(ids.includes('radio_dangdut'));
  assert.ok(ids.includes('kustom'));
  assert.ok(ids.includes('mati'));
  assert.ok(HAJATAN_YT_IDS.length >= 4);
  for (const id of HAJATAN_YT_IDS) assert.match(id, /^[a-zA-Z0-9_-]{11}$/);

  const remix = trackById('remix_lampung');
  assert.ok(remix.yt.length >= 2);
  assert.ok(remix.stream.startsWith('https://'));

  assert.equal(normalizeRideMusic('remix_lampung'), 'remix_lampung');
  assert.equal(normalizeRideMusic('santai_pesisir'), 'lagu_lampung');
  assert.equal(normalizeRideMusic('tidak-ada'), DEFAULT_RIDE_MUSIC);
  assert.equal(normalizeMusicSource('synth'), 'synth');
  assert.equal(normalizeMusicSource('online'), 'online');
  assert.equal(normalizeMusicSource('aneh'), DEFAULT_MUSIC_SOURCE);

  let cur = ids[0];
  for (let i = 0; i < ids.length; i++) cur = nextTrackId(cur, 1);
  assert.equal(cur, ids[0]);
  assert.equal(nextTrackId(ids[0], -1), ids[ids.length - 1]);

  assert.equal(playerDeckTitle('boat', null), 'Speaker Perahu');
  assert.equal(playerDeckTitle('motor', VEHICLES.motor), 'Speaker Motor');
  assert.equal(playerDeckTitle('motor', VEHICLES.angkot), 'Audio Angkot');
  assert.equal(playerDeckTitle('motor', VEHICLES.sepeda), 'Earphone Sepeda');
});

test('parseMusicUrl mengenali tautan YouTube, radio stream, dan menolak URL tidak aman', () => {
  assert.deepEqual(parseMusicUrl('https://www.youtube.com/watch?v=2HQAdI76fiU'), { kind: 'youtube', id: '2HQAdI76fiU' });
  assert.deepEqual(parseMusicUrl('https://youtu.be/2HQAdI76fiU?t=45'), { kind: 'youtube', id: '2HQAdI76fiU' });
  assert.deepEqual(parseMusicUrl('https://music.youtube.com/watch?v=LfLcZgA1_V8'), { kind: 'youtube', id: 'LfLcZgA1_V8' });
  assert.deepEqual(parseMusicUrl('https://www.youtube.com/shorts/u1mvGUwvqpU'), { kind: 'youtube', id: 'u1mvGUwvqpU' });
  assert.deepEqual(parseMusicUrl('2HQAdI76fiU'), { kind: 'youtube', id: '2HQAdI76fiU' });
  assert.deepEqual(parseMusicUrl('https://mettaswara.com:8700/mix'), { kind: 'stream', url: 'https://mettaswara.com:8700/mix' });
  assert.equal(parseMusicUrl('javascript:alert(1)'), null);
  assert.equal(parseMusicUrl('bukan url'), null);
  assert.equal(parseMusicUrl(''), null);

  const onlineRemix = resolveMusicSource('remix_lampung', '', 'online');
  assert.equal(onlineRemix.mode, 'online');
  assert.ok(onlineRemix.ytIds.length >= 2);
  assert.equal(resolveMusicSource('remix_lampung', '', 'synth').mode, 'synth');
  assert.equal(resolveMusicSource('mati', '', 'online').mode, 'off');
  const customYt = resolveMusicSource('kustom', 'https://youtu.be/DoMbuELgz88', 'online');
  assert.equal(customYt.mode, 'online');
  assert.deepEqual(customYt.ytIds, ['DoMbuELgz88']);
  const customEmpty = resolveMusicSource('kustom', '', 'online');
  assert.equal(customEmpty.mode, 'synth');
  assert.equal(customEmpty.needsUrl, true);
});

test('pola nada fallback offline Remix Lampung dan lagu kendaraan lain valid', () => {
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

test('mixing audio: mode online membisukan sintesis saat lagu asli aktif, dan fallback saat offline', () => {
  // Saat berkendara dengan audio online aktif: sintesis bisu, pemutar online menyala.
  const onlineRide = resolveAudioMix({
    musicOn: true, mode: 'motor', rideMusic: 'remix_lampung', musicSource: 'online', onlineMainReady: true,
  });
  assert.equal(onlineRide.useOnlineMain, true);
  assert.equal(onlineRide.mainGain, 0);
  assert.ok(onlineRide.onlineMainVol > 60);

  // Saat audio online belum tersambung/offline: fallback sintesis menyala.
  const offlineFallback = resolveAudioMix({
    musicOn: true, mode: 'motor', rideMusic: 'remix_lampung', musicSource: 'online', onlineMainReady: false,
  });
  assert.ok(offlineFallback.mainGain > 0.4);

  // Saat mendekati hajatan (online): musik hajatan naik, musik kendaraan meredup, sintesis bisu.
  const nearOnlineH = resolveAudioMix({
    musicOn: true, mode: 'motor', rideMusic: 'remix_lampung', musicSource: 'online',
    hajatanLevel: 0.9, onlineMainReady: true, onlineHajatanReady: true,
  });
  assert.equal(nearOnlineH.hajatanGain, 0);
  assert.ok(nearOnlineH.onlineHajatanVol > 70);
  assert.ok(nearOnlineH.onlineMainVol < onlineRide.onlineMainVol * 0.35);

  // Saat mode offline sintesis dipilih: pakai filter lowpass jarak untuk sound horeg.
  const farH = resolveAudioMix({ musicOn: true, mode: 'motor', rideMusic: 'gamolan', musicSource: 'synth', hajatanLevel: 0.15 });
  const nearH = resolveAudioMix({ musicOn: true, mode: 'motor', rideMusic: 'gamolan', musicSource: 'synth', hajatanLevel: 0.95 });
  assert.equal(farH.useOnlineMain, false);
  assert.ok(nearH.hajatanGain > farH.hajatanGain);
  assert.ok(farH.hajatanCutoff < 700);
  assert.ok(nearH.hajatanCutoff > 10000);

  // Saat dialog bicara, volume online dan sintesis ikut mengecil.
  const talking = resolveAudioMix({
    musicOn: true, ducked: true, mode: 'motor', rideMusic: 'remix_lampung', musicSource: 'online',
    hajatanLevel: 1, onlineMainReady: true, onlineHajatanReady: true,
  });
  assert.ok(talking.onlineHajatanVol < nearOnlineH.onlineHajatanVol * 0.4);

  // Musik mati membisukan semuanya.
  const muted = resolveAudioMix({ musicOn: false, mode: 'motor', rideMusic: 'remix_lampung', hajatanLevel: 1 });
  assert.equal(muted.mainGain, 0);
  assert.equal(muted.hajatanGain, 0);
  assert.equal(muted.onlineMainVol, 0);
  assert.equal(muted.onlineHajatanVol, 0);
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
  const sig = (list) => list.map((d) => d.id).sort().join(',');
  assert.ok(sig(day0) !== sig(day1) || sig(day1) !== sig(day2), 'lokasi hajatan harus bergilir antarhari');
  const nearIds = new Set(HAJATAN_CANDIDATES.filter((c) => c.nearStart).map((c) => c.id));
  assert.ok(day0.some((d) => nearIds.has(d.id)));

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

test('aturan berteduh saat hujan: warga neduh di gerimis/hujan, titik neduh tepat di bawah atap, dan pemain bisa berteduh', () => {
  assert.equal(isRaining(0), false);
  assert.equal(isRaining(0.36), true);
  assert.equal(isHeavyRain(0.36), false);
  assert.equal(isHeavyRain(0.9), true);

  // Warga luar ruangan berteduh sejak gerimis (0.36) maupun hujan deras (0.9)
  assert.equal(effectiveActivity('petani', 8, 0.36), 'shelter');
  assert.equal(effectiveActivity('ibu', 17, 0.36), 'shelter');
  assert.equal(effectiveActivity('pedagang', 8, 0.36), 'work'); // di bawah atap warung
  assert.equal(effectiveActivity('ronda', 22, 0.9), 'guard');

  // Setiap titik neduh warga berada di dalam zona atap bangunan masing-masing (untuk berbagai rotasi!)
  for (const type of SHELTER_BUILDING_TYPES) {
    for (const rot of [0, Math.PI / 2, Math.PI, -0.7]) {
      const b = { type, x: 100, z: -50, rot };
      const count = SHELTER_ZONES[type].spots.length;
      for (let slot = 0; slot < count; slot++) {
        const pt = shelterSpotFor(b, slot);
        const found = findShelterAt(pt, { buildings: [b] });
        assert.ok(found, `${type} slot ${slot} rot ${rot} harus terdeteksi di bawah atap`);
        assert.equal(found.kind, type);
      }
    }
  }

  // Deteksi berteduh di tenda hajatan, warung cerita, rumah panggung, dan kendaraan tertutup
  const hj = { id: 'balam', label: 'Pinggiran Bandar Lampung', x: 20, z: 30, rot: 0.4 };
  assert.equal(findShelterAt({ x: 20, z: 30 }, { hajatans: [hj] })?.kind, 'hajatan');
  assert.equal(findShelterAt({ x: 50, z: 50 }, { hajatans: [hj] }), null);
  assert.equal(findShelterAt({ x: 0, z: 0 }, { closedVehicleName: 'Angkot' })?.name, 'Di dalam Angkot');
  assert.equal(findShelterAt({ x: 0, z: 0 }, { indoors: true })?.kind, 'rumah');

  // Pencarian tempat neduh terdekat
  const b1 = { type: 'warung', x: 30, z: 0, rot: 0 };
  const b2 = { type: 'spbu', x: 90, z: 0, rot: 0 };
  const near = nearestShelterInfo({ x: 0, z: 0 }, { buildings: [b1, b2] });
  assert.equal(near.type, 'warung');
  assert.equal(near.dist, 30);

  // Kebasahan pemain: naik saat kehujanan, kering saat berteduh
  const wet1 = stepPlayerWetness(0, 5, { rain: 1, sheltered: false, hasPoncho: false });
  const wetPoncho = stepPlayerWetness(0, 5, { rain: 1, sheltered: false, hasPoncho: true });
  const dried = stepPlayerWetness(0.8, 5, { rain: 1, sheltered: true, hasPoncho: false });
  assert.ok(wet1 > wetPoncho && wetPoncho > 0);
  assert.ok(dried < 0.8);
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

test('simpanan menyimpan musik online, link kustom, hari hajatan, serta kompatibel dengan simpanan lama', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const s = freshState();
  assert.equal(s.settings.rideMusic, DEFAULT_RIDE_MUSIC);
  assert.equal(s.settings.musicSource, DEFAULT_MUSIC_SOURCE);
  s.settings.rideMusic = 'kustom';
  s.settings.musicSource = 'online';
  s.settings.customMusicUrl = 'https://youtu.be/2HQAdI76fiU';
  s.day = 3;
  s.hajatanSeed = 777;
  save(s, storage);
  const loaded = load(storage);
  assert.equal(loaded.settings.rideMusic, 'kustom');
  assert.equal(loaded.settings.musicSource, 'online');
  assert.equal(loaded.settings.customMusicUrl, 'https://youtu.be/2HQAdI76fiU');
  assert.equal(loaded.day, 3);
  assert.equal(loaded.hajatanSeed, 777);

  // Simpanan lama tetap aman dimuat
  const legacy = JSON.stringify({ money: 15000, settings: { music: true, rideMusic: 'santai_pesisir', musicSource: 'ngawur' } });
  const migrated = load({ getItem: () => legacy });
  assert.equal(migrated.settings.rideMusic, 'lagu_lampung');
  assert.equal(migrated.settings.musicSource, DEFAULT_MUSIC_SOURCE);
  assert.equal(migrated.settings.customMusicUrl, '');
  assert.equal(migrated.day, 0);
  assert.ok(migrated.hajatanSeed > 0);
});
