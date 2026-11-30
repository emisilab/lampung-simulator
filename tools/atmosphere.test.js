import test from 'node:test';
import assert from 'node:assert/strict';
import { wheelEffect, exhaust, usesUmbrella } from '../src/world/fxrules.js';
import { SURFACES } from '../src/core/physics.js';
import { windStrength, SURFACE_LOOK } from '../src/world/shading.js';

test('jalan basah menciprat, jalan tanah basah melempar lumpur', () => {
  assert.equal(wheelEffect('aspal', 1, 15).kind, 'cipratan');
  assert.equal(wheelEffect('tanah', 1, 8).kind, 'lumpur');
  assert.equal(wheelEffect('air', 0, 5).kind, 'air');
  assert.ok(wheelEffect('aspal', 1, 20).rate > wheelEffect('aspal', 1, 6).rate, 'makin kencang makin banyak');
});

test('debu hanya saat kering, lebih tebal di musim kemarau, dan tidak ada di aspal', () => {
  assert.equal(wheelEffect('aspal', 0, 20), null);
  assert.equal(wheelEffect('tanah', 0, 12).kind, 'debu');
  assert.ok(wheelEffect('tanah', 0, 12, 1).rate > wheelEffect('tanah', 0, 12, 0.1).rate);
  assert.notEqual(wheelEffect('tanah', 0.9, 12).kind, 'debu');
});

test('diam tidak melempar apa-apa di semua permukaan', () => {
  for (const name of Object.keys(SURFACES)) {
    if (name === 'air') continue;
    assert.equal(wheelEffect(name, 0, 0), null, name);
    assert.equal(wheelEffect(name, 1, 0), null, name);
  }
});

test('knalpot: sepeda tidak berasap, truk lebih gelap dan banyak daripada motor', () => {
  assert.equal(exhaust('sepeda', 1, 3), null);
  assert.ok(exhaust('truk', 1, 3).rate > exhaust('motor', 1, 3).rate);
  assert.ok(exhaust('truk', 1, 3).alpha > exhaust('motor', 1, 3).alpha);
});

test('payung dibuka saat hujan, kecuali anak, petani, dan yang sedang berteduh', () => {
  assert.ok(usesUmbrella('ibu', 'errand', 0.8));
  assert.ok(!usesUmbrella('ibu', 'errand', 0));
  assert.ok(!usesUmbrella('anak', 'play', 1));
  assert.ok(!usesUmbrella('petani', 'work', 1));
  assert.ok(!usesUmbrella('ibu', 'shelter', 1));
});

test('angin menguat saat hujan dan tetap dalam batas', () => {
  assert.ok(windStrength(1, 1) > windStrength(0, 0) * 2);
  for (let t = 0; t < 60; t += 3) assert.ok(windStrength(1, 1, t) <= 0.65 && windStrength(0, 0, t) >= 0.05);
});

test('genangan di tanah keruh, di aspal lebih jernih, dan benda berdiri tidak tergenang', () => {
  assert.ok(SURFACE_LOOK.jalanTanah.murk > SURFACE_LOOK.aspal.murk * 3);
  for (const k of ['benda', 'daun', 'badan']) assert.equal(SURFACE_LOOK[k].puddle, 0);
});
