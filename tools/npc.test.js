import test from 'node:test';
import assert from 'node:assert/strict';
import { VEHICLES, VEHICLE_KINDS, topSpeed, rentFee, passengerSeats } from '../src/core/vehicles.js';
import { motorAccel, cornering, MOTOR } from '../src/core/physics.js';
import { surfaceAt } from '../src/core/physics.js';
import { seizeHeat, coolHeat, pursuit, fine, willLend, repTier, clampRep, HEAT_PURSUIT } from '../src/game/vehicle-rules.js';
import {
  ARCHETYPES, ARCH_IDS, activityFor, effectiveActivity, crowdPlan, makeProfile, joinVerdict, pickExchange, compass, rapportTier, tagName, MAX_CREW,
} from '../src/game/npc-rules.js';
import { TALK, COMMON, EXCHANGES, ROLES } from '../src/game/talk-npc.js';
import { PLACES } from '../src/world/geo.js';
import { rng } from '../src/core/math.js';
import { freshState, load, save } from '../src/game/state.js';
import { spokenLines, FOLK_VOICES } from '../src/game/script.js';

test('setiap kendaraan punya kecepatan puncak masuk akal dan kursi untuk pengemudi', () => {
  const kmh = Object.fromEntries(VEHICLE_KINDS.map((k) => [k, topSpeed(VEHICLES[k]) * 3.6]));
  assert.ok(kmh.sepeda > 15 && kmh.sepeda < 40, `sepeda ${kmh.sepeda}`);
  assert.ok(kmh.motor > 60 && kmh.motor < 100, `motor ${kmh.motor}`);
  for (const k of ['mobil', 'pickup', 'angkot']) assert.ok(kmh[k] > 70 && kmh[k] < 125, `${k} ${kmh[k]}`);
  for (const k of ['bus', 'truk']) assert.ok(kmh[k] > 50 && kmh[k] < 90, `${k} ${kmh[k]}`);
  // Yang berat lebih lambat dari mobil kecil; sepeda paling lambat.
  assert.ok(kmh.truk < kmh.mobil && kmh.sepeda < kmh.motor);
  for (const k of VEHICLE_KINDS) {
    const s = VEHICLES[k];
    assert.ok(s.seats.length >= 1, k);
    assert.ok(s.seats.every((seat) => seat.length === 3 && seat.every(Number.isFinite)), k);
    assert.equal(passengerSeats(k), s.seats.length - 1);
  }
});

test('fisika kendaraan: tanpa spec hasilnya sama dengan motor, dengan spec berbeda', () => {
  const surface = surfaceAt('aspal', 0);
  const args = { throttle: 1, surface };
  assert.equal(motorAccel(5, args), motorAccel(5, { ...args, spec: MOTOR }));
  // Truk berat mulai pelan, sepeda butuh waktu; mobil lebih cepat dari truk dari diam.
  assert.ok(motorAccel(1, { ...args, spec: VEHICLES.mobil }) > motorAccel(1, { ...args, spec: VEHICLES.truk }));
  assert.ok(motorAccel(10, { ...args, spec: VEHICLES.sepeda }) < 0.5, 'sepeda tidak bisa makin cepat di 36 km/j');
  // Sepeda meluncur lebih jauh daripada motor ketika gas dilepas.
  const coast = (spec) => motorAccel(8, { surface, spec });
  assert.ok(coast(VEHICLES.sepeda) > coast(VEHICLES.motor));
  // Belok: bus butuh jari-jari lebih besar daripada motor.
  const slow = cornering(5, 1, surface, 0, false, VEHICLES.bus.turnRadius, VEHICLES.bus.maxYaw).yaw;
  const motor = cornering(5, 1, surface, 0, false).yaw;
  assert.ok(slow < motor, `bus ${slow} motor ${motor}`);
});

test('sewa kendaraan mengikuti harga dan jenis', () => {
  assert.equal(rentFee('motor', 1), 10000);
  assert.ok(rentFee('bus', 1) > rentFee('mobil', 1) && rentFee('mobil', 1) > rentFee('sepeda', 1));
  assert.equal(rentFee('motor', 1.2), 12000);
  assert.equal(rentFee('sepeda', 0.75) % 500, 0);
});

test('merampas: saksi dan lokasi sepi menentukan kejaran, malam di jalan sepi lebih aman', () => {
  const ramai = seizeHeat('mobil', { witnesses: 3, owner: true });
  const sepi = seizeHeat('mobil', { witnesses: 0, night: true, lonely: true, owner: false });
  assert.ok(ramai >= HEAT_PURSUIT && pursuit(ramai));
  assert.ok(sepi < ramai);
  assert.ok(seizeHeat('bus', { witnesses: 1 }) > seizeHeat('sepeda', { witnesses: 1 }));
  assert.ok(seizeHeat('mobil', { witnesses: 20, owner: true }) <= 100);
  // Panas turun hanya kalau tidak terlihat.
  assert.equal(coolHeat(50, 10, true), 50);
  assert.ok(coolHeat(50, 10, false) < 50);
  assert.equal(coolHeat(1, 100, false), 0);
});

test('denda dan nama baik tidak pernah melewati batas', () => {
  assert.equal(fine(0, { kind: 'mobil' }), 0);
  assert.ok(fine(1000000, { max: 50000, kind: 'mobil' }) <= 50000);
  assert.ok(fine(10000, { kind: 'bus' }) <= 10000);
  assert.equal(fine(20000, { kind: 'motor' }) % 500, 0);
  assert.equal(clampRep(-5), 0);
  assert.equal(clampRep(500), 100);
  assert.equal(repTier(10), 'buruk');
  assert.equal(repTier(90), 'teladan');
  // Kendaraan mahal butuh nama baik lebih tinggi untuk dipinjamkan.
  assert.ok(willLend(30, 'motor'));
  assert.ok(!willLend(30, 'bus'));
  assert.ok(!willLend(10, 'sepeda'));
});

test('setiap profesi punya jadwal 24 jam, peran, suara, dan kalimatnya', () => {
  for (const id of ARCH_IDS) {
    const a = ARCHETYPES[id];
    assert.ok(a.schedule.length >= 3, id);
    for (let h = 0; h < 24; h += 0.5) assert.ok(activityFor(id, h), `${id} jam ${h}`);
    assert.ok(ROLES[a.role], `peran ${a.role}`);
    assert.ok(FOLK_VOICES.includes(a.voice), `suara ${a.voice}`);
    const t = TALK[id];
    assert.ok(t, `kalimat ${id}`);
    assert.equal(t.greet.length, 3);
    for (const line of [...t.greet, t.job, ...t.news, t.yes, t.no, t.help]) assert.ok(line.length > 10 && line.length < 190, `${id}: ${line}`);
  }
  assert.ok(Object.keys(TALK).length === ARCH_IDS.length);
});

test('malam sebagian besar warga tidur, ronda berjaga; hujan membuat yang di luar berteduh', () => {
  for (const id of ARCH_IDS.filter((k) => k !== 'ronda')) assert.equal(activityFor(id, 2), 'sleep', `${id} jam 02.00`);
  // Jam 23.30 hanya pemuda yang masih nongkrong.
  const awake = ARCH_IDS.filter((k) => k !== 'ronda' && activityFor(k, 23.5) !== 'sleep');
  assert.deepEqual(awake, ['pemuda']);
  assert.equal(activityFor('ronda', 23), 'guard');
  assert.equal(activityFor('ronda', 12), 'sleep');
  assert.equal(effectiveActivity('petani', 8, 0.9), 'shelter');
  assert.equal(effectiveActivity('petani', 8, 0), 'work');
  // Yang bekerja di bawah atap tetap bekerja, ronda tetap jaga.
  assert.equal(effectiveActivity('pedagang', 8, 0.9), 'work');
  assert.equal(effectiveActivity('ronda', 22, 0.9), 'guard');
});

test('profil warga bervariasi: nama unik dalam satu daerah, penampilan dan watak berbeda', () => {
  const rand = rng(99);
  const taken = new Set();
  const profiles = [];
  for (const place of PLACES) crowdPlan(rand, place.id).forEach((arch, n) => profiles.push(makeProfile(rand, arch, place.id, n, taken)));
  assert.ok(profiles.length >= 80, `hanya ${profiles.length} warga`);
  assert.equal(new Set(profiles.map((p) => p.id)).size, profiles.length, 'id harus unik');
  assert.ok(new Set(profiles.map((p) => p.name)).size > profiles.length * 0.8, 'nama harus beragam');
  assert.ok(new Set(profiles.map((p) => p.arch)).size >= 10, 'harus banyak profesi');
  assert.ok(new Set(profiles.map((p) => p.look.shirt)).size >= 8);
  assert.ok(new Set(profiles.map((p) => p.look.skin)).size >= 4);
  assert.ok(profiles.some((p) => p.traits.sociable < 0.4) && profiles.some((p) => p.traits.sociable > 0.8));
  // Deterministik: seed sama, warga sama (penting agar teman jalan tersimpan).
  const again = [];
  const r2 = rng(99), t2 = new Set();
  for (const place of PLACES) crowdPlan(r2, place.id).forEach((arch, n) => again.push(makeProfile(r2, arch, place.id, n, t2)));
  assert.deepEqual(again.map((p) => p.id + p.name), profiles.map((p) => p.id + p.name));
});

test('daerah pesisir ramai nelayan, desa ramai petani, kota ramai pedagang', () => {
  const count = (placeId, arch) => crowdPlan(rng(5), placeId, 40).filter((a) => a === arch).length;
  assert.ok(count('krui', 'nelayan') > count('balam', 'nelayan'));
  assert.ok(count('liwa', 'petani') > count('balam', 'petani'));
  assert.ok(count('balam', 'pedagang') > count('liwa', 'pedagang') - 3);
  for (const place of PLACES) {
    const plan = crowdPlan(rng(1), place.id);
    assert.ok(new Set(plan).size >= 5, `${place.id} kurang beragam`);
  }
});

test('ajakan jalan bareng: butuh akrab, nama baik, kursi, dan bukan tengah malam', () => {
  const p = { arch: 'petani', traits: { sociable: 0.8, honest: 0.8 } };
  const base = { rep: 60, rapport: 5, crew: 0, hour: 10, activity: 'rest', night: false };
  assert.equal(joinVerdict(p, base).ok, true);
  assert.equal(joinVerdict(p, { ...base, rapport: 0 }).why, 'asing');
  assert.equal(joinVerdict(p, { ...base, rep: 10 }).why, 'curiga');
  assert.equal(joinVerdict(p, { ...base, crew: MAX_CREW }).why, 'penuh');
  assert.equal(joinVerdict(p, { ...base, hour: 23, night: true }).why, 'malam');
  assert.equal(joinVerdict({ ...p, traits: { sociable: 0.2, honest: 1 } }, base).why, 'sibuk');
  // Ronda boleh malam hari.
  assert.equal(joinVerdict({ ...p, arch: 'ronda' }, { ...base, hour: 23, night: true }).ok, true);
  for (const why of ['penuh', 'asing', 'curiga', 'malam', 'sibuk']) assert.ok(COMMON.refuse[why] || why === 'sibuk', why);
});

test('obrolan antarwarga memilih pasangan yang cocok dan urutan pembicara benar', () => {
  const r = rng(3);
  for (let i = 0; i < 20; i++) {
    const lines = pickExchange(r, 'pedagang', 'ibu');
    assert.ok(lines.length >= 3);
    assert.ok(lines.every(([who, text]) => (who === 0 || who === 1) && text.length > 3));
  }
  // Pasangan terbalik: pembicara dibalik supaya tetap masuk akal.
  const direct = pickExchange(() => 0, 'pedagang', 'pemuda');
  const flipped = pickExchange(() => 0, 'pemuda', 'pedagang');
  assert.equal(direct.length, flipped.length);
  assert.deepEqual(direct.map((l) => l[0]), flipped.map((l) => 1 - l[0]));
  assert.ok(EXCHANGES.every((e) => e.lines.length >= 3 && e.lines.every(([w, t]) => (w === 0 || w === 1) && t.length < 80)));
});

test('arah mata angin, tingkat keakraban, dan papan nama', () => {
  assert.equal(compass(0, -10), 'utara');
  assert.equal(compass(10, 0), 'timur');
  assert.equal(compass(0, 10), 'selatan');
  assert.equal(compass(-10, 0), 'barat');
  assert.equal(compass(-7, -7), 'barat laut');
  assert.equal(rapportTier(0), 'asing');
  assert.equal(rapportTier(3), 'kenal');
  assert.equal(rapportTier(12), 'sahabat');
  const p = { name: 'Pak Karno', title: 'Petani' };
  assert.equal(tagName(p, 0), 'Petani');
  assert.equal(tagName(p, 1), 'Pak Karno');
});

test('simpanan lama tetap bisa dimuat dan mendapat nilai awal nama baik dan teman jalan', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  const old = freshState();
  delete old.rep;
  delete old.rapport;
  delete old.crew;
  old.money = 4321;
  save(old, storage);
  const loaded = load(storage);
  assert.equal(loaded.money, 4321);
  assert.equal(loaded.rep, 50);
  assert.deepEqual(loaded.rapport, {});
  assert.deepEqual(loaded.crew, []);
});

test('semua kalimat warga baru masuk daftar rekaman suara dengan pembicara yang benar', () => {
  const lines = spokenLines();
  const has = (who, text) => lines.some(([w, t]) => w === who && t === text);
  for (const [arch, t] of Object.entries(TALK)) {
    assert.ok(has(ARCHETYPES[arch].voice, t.job), `${arch} job`);
    assert.ok(has(ARCHETYPES[arch].voice, t.yes), `${arch} yes`);
  }
  for (const who of FOLK_VOICES) assert.ok(has(who, COMMON.joined) && has(who, COMMON.refuse.asing), who);
});
