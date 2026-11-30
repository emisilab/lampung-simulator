import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_STAT_POINTS, MAX_STAT_POINTS, MIN_STAT, MAX_STAT, MAX_TRAITS,
  HAIR_STYLES, FACIAL_HAIRS, EYEWEARS, BUILDS, OUTFIT_STYLES,
  SARONG_STYLES, HATS, BACK_ITEMS, NECK_ITEMS, BIKE_EXTRAS,
  STAT_DEFS, TRAITS, PRESETS,
  defaultCharacter, normalizeCharacter, applyPreset, randomizeCharacter,
  personOptions, motorbikeOptions, characterMods, summarizeEffects, statBudget, totalStats,
} from '../src/game/character.js';
import { person, motorbike } from '../src/world/models.js';
import { freshState, load, save } from '../src/game/state.js';

test('semua preset karakter valid, unik, dan sesuai batas poin awal', () => {
  assert.ok(PRESETS.length >= 8);
  assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length);
  for (const p of PRESETS) {
    const norm = normalizeCharacter(p);
    assert.equal(totalStats(norm.stats), BASE_STAT_POINTS, `${p.id} total stat`);
    assert.ok(norm.traits.length <= MAX_TRAITS && norm.traits.length >= 1, p.id);
    for (const s of STAT_DEFS) {
      assert.ok(norm.stats[s.id] >= MIN_STAT && norm.stats[s.id] <= MAX_STAT, `${p.id}.${s.id}`);
    }
  }
});

test('normalizeCharacter membersihkan data rusak, membatasi poin, dan migrasi topi lama', () => {
  const dirty = {
    name: '   Raden   Inten   Pahlawan   Lampung   ',
    look: { skin: 'bukan-hex', hairStyle: 'alien', scale: 5, hat: 'mahkota-palsu', outfitStyle: 'astronot' },
    bike: { color: '#123', extra: 'roket' },
    stats: { agility: 5, riding: 5, mechanic: 5, charisma: 5, luck: 5 },
    traits: ['kopi_liwa', 'kopi_liwa', 'tidak_ada', 'anak_ombak', 'pawang_malam'],
  };
  const clean = normalizeCharacter(dirty);
  assert.ok(clean.name.length <= 18);
  assert.equal(clean.look.scale, 1.12);
  assert.equal(clean.look.hat, null);
  assert.equal(clean.look.outfitStyle, defaultCharacter().look.outfitStyle);
  assert.equal(clean.bike.extra, 'standar');
  assert.equal(totalStats(clean.stats), BASE_STAT_POINTS);
  assert.deepEqual(clean.traits, ['kopi_liwa', 'anak_ombak']);

  // Migrasi simpanan lama yang hanya punya state.hat
  const migrated = normalizeCharacter(null, { hat: 'peci' });
  assert.equal(migrated.look.hat, 'peci');
});

test('anggaran poin atribut meningkat seiring progres misi, pantun, dan kuis', () => {
  assert.equal(statBudget(null), BASE_STAT_POINTS);
  assert.equal(statBudget({ done: ['a', 'b'], pantun: [], quizSolved: [] }), BASE_STAT_POINTS + 1);
  assert.equal(statBudget({ done: Array(9).fill('x'), pantun: Array(12).fill(1), quizSolved: Array(12).fill('q') }), MAX_STAT_POINTS);
});

test('semua atribut dan bakat memberi pengaruh gameplay yang terukur', () => {
  const base = defaultCharacter();
  base.traits = [];
  base.stats = { agility: 3, riding: 3, mechanic: 3, charisma: 3, luck: 3 };
  const mBase = characterMods(base);

  const highAgi = { ...base, stats: { ...base.stats, agility: 5 } };
  assert.ok(characterMods(highAgi).footSpeedMul > mBase.footSpeedMul);
  assert.ok(characterMods(highAgi).jumpMul > mBase.jumpMul);
  assert.ok(characterMods(highAgi).fallDurationMul < mBase.fallDurationMul);

  const highRid = { ...base, stats: { ...base.stats, riding: 5 } };
  assert.ok(characterMods(highRid).motorBoostMul > mBase.motorBoostMul);
  assert.ok(characterMods(highRid).gripMul > mBase.gripMul);
  assert.ok(characterMods(highRid).wobbleMul < mBase.wobbleMul);

  const highMec = { ...base, stats: { ...base.stats, mechanic: 5 } };
  assert.ok(characterMods(highMec).tireWearMul < mBase.tireWearMul);
  assert.ok(characterMods(highMec).fuelUseMul < mBase.fuelUseMul);

  const highCha = { ...base, stats: { ...base.stats, charisma: 5 } };
  assert.ok(characterMods(highCha).priceMul < mBase.priceMul);
  assert.ok(characterMods(highCha).rapportGain > mBase.rapportGain);
  assert.ok(characterMods(highCha).effectiveRepBonus > mBase.effectiveRepBonus);

  const highLuk = { ...base, stats: { ...base.stats, luck: 5 } };
  assert.ok(characterMods(highLuk).pickupRadiusMul > mBase.pickupRadiusMul);
  assert.ok(characterMods(highLuk).coinValue > mBase.coinValue);
  assert.ok(characterMods(highLuk).buffDurationMul > mBase.buffDurationMul);

  // Setiap bakat mengubah setidaknya satu parameter gameplay.
  for (const tr of TRAITS) {
    const withTrait = characterMods({ ...base, traits: [tr.id] });
    const diff = Object.keys(mBase).some((k) => withTrait[k] !== mBase[k]);
    assert.ok(diff, `bakat ${tr.id} harus punya efek gameplay`);
  }

  assert.equal(summarizeEffects(base).length, 6);
});

test('applyPreset dan randomizeCharacter menghasilkan konfigurasi valid', () => {
  const start = defaultCharacter();
  start.name = 'Bima';
  const styledOnly = applyPreset(start, 'adat_siger', { includeBuild: false });
  assert.equal(styledOnly.name, 'Bima');
  assert.equal(styledOnly.look.hat, 'siger');
  assert.deepEqual(styledOnly.stats, start.stats);

  const full = applyPreset(start, 'touring', { includeBuild: true });
  assert.equal(full.look.outfitStyle, 'jaket');
  assert.equal(full.stats.riding, 5);

  let seed = 0.13;
  const fakeRand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const rnd = randomizeCharacter(start, { includeBuild: true, rand: fakeRand });
  assert.equal(totalStats(rnd.stats), BASE_STAT_POINTS);
  assert.equal(rnd.traits.length, MAX_TRAITS);
});

test('semua model 3D karakter, aksesori, dan Si Jalu berhasil dibangun tanpa galat', () => {
  for (const p of PRESETS) {
    const mesh = person(personOptions(p));
    assert.ok(mesh.userData.legs.length === 2 && mesh.userData.arms.length === 2 && mesh.userData.mouth, p.id);
    const bo = motorbikeOptions(p);
    const bike = motorbike(bo.color, { accent: bo.accent, seatColor: bo.seatColor, extra: bo.extra });
    assert.equal(bike.userData.wheels.length, 2, `motor ${p.id}`);
  }
  // Cek seluruh variasi gaya rambut, busana, topi, punggung, leher, dan aksesori motor.
  for (const hs of HAIR_STYLES) assert.ok(person({ hairStyle: hs.id }));
  for (const fh of FACIAL_HAIRS) assert.ok(person({ facialHair: fh.id }));
  for (const ew of EYEWEARS) assert.ok(person({ eyewear: ew.id }));
  for (const b of BUILDS) assert.ok(person({ build: b.id }));
  for (const os of OUTFIT_STYLES) assert.ok(person({ outfitStyle: os.id }));
  for (const ss of SARONG_STYLES) assert.ok(person({ sarongStyle: ss.id, sarong: ss.id === 'tanpa' ? null : 0x6f1420 }));
  for (const h of HATS) assert.ok(person({ hat: h.id, hatColor: 0x2563c9 }));
  for (const bk of BACK_ITEMS) assert.ok(person({ back: bk.id, backColor: 0x5e3c24 }));
  for (const nk of NECK_ITEMS) assert.ok(person({ neck: nk.id }));
  for (const ex of BIKE_EXTRAS) assert.equal(motorbike(0xc8322b, { accent: 0xf2b928, seatColor: 0x6b4228, extra: ex.id }).userData.wheels.length, 2);
});

test('simpanan menyimpan kustomisasi karakter dan slot gaya serta kompatibel dengan simpanan lama', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };

  const legacy = JSON.stringify({ money: 15000, hat: 'caping', hats: ['caping'] });
  const loadedLegacy = load({ getItem: () => legacy });
  assert.equal(loadedLegacy.hat, 'caping');
  assert.equal(loadedLegacy.character.look.hat, 'caping');
  assert.deepEqual(loadedLegacy.wardrobe, []);

  const s = freshState();
  s.character = applyPreset(s.character, 'pantai', { includeBuild: true });
  s.character.name = 'Nadia';
  s.wardrobe = [{ label: 'Pantai', character: s.character }];
  save(s, storage);

  const back = load(storage);
  assert.equal(back.character.name, 'Nadia');
  assert.equal(back.character.look.back, 'papan');
  assert.equal(back.character.bike.extra, 'windshield');
  assert.equal(back.character.stats.agility, 5);
  assert.equal(back.wardrobe.length, 1);
  assert.equal(back.wardrobe[0].label, 'Pantai');
});
