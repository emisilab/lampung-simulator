import test from 'node:test';
import assert from 'node:assert/strict';
import { STILT, stiltSurface, stiltSolids, doorSolids, insideRoom, toLocal } from '../src/world/stilt.js';
import { refineLevels, SMOOTH, CRACKED, BROKEN, DIRT } from '../src/world/roaddamage.js';
import { insideMember, household } from '../src/game/home-rules.js';

test('tangga rumah panggung naik mulus dari tanah ke lantai', () => {
  let last = 0;
  for (let z = STILT.stairEnd; z >= STILT.porchEnd; z -= 0.1) {
    const h = stiltSurface(0, z, last) ?? 0;
    assert.ok(h - last < 0.3, `loncatan ${last.toFixed(2)} -> ${h.toFixed(2)} di z=${z.toFixed(1)}`);
    last = Math.max(last, h);
  }
  assert.ok(Math.abs(last - STILT.floor) < 0.2, 'tangga berakhir di lantai serambi');
});

test('kolong bisa dilalui di tanah, lantai hanya untuk yang sudah di atas', () => {
  assert.equal(stiltSurface(0, 0, 0), null);
  assert.equal(stiltSurface(0, 0, 1.0), null);
  assert.equal(stiltSurface(0, 0, STILT.floor), STILT.floor);
  assert.equal(stiltSurface(STILT.half + 1, 0, STILT.floor), null, 'di luar rumah tidak ada lantai');
  assert.ok(insideRoom(0, 0, STILT.floor) && !insideRoom(0, 0, 0) && !insideRoom(0, 3, STILT.floor));
});

test('dinding punya celah pintu yang muat badan, dan pintu tertutup menutupnya', () => {
  const walls = stiltSolids().filter(([, , , lo]) => lo != null);
  const radius = 0.34; // jari-jari pejalan kaki
  const blocked = (x, z, list) => list.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r + radius);
  assert.ok(!blocked(0, STILT.front, walls), 'tengah pintu bebas');
  assert.ok(!blocked(0.3, STILT.front, walls) && !blocked(-0.3, STILT.front, walls));
  assert.ok(blocked(2, STILT.front, walls), 'dinding depan menutup');
  assert.ok(blocked(0, STILT.back, walls) && blocked(STILT.half, 0, walls), 'dinding belakang dan samping menutup');
  assert.ok(blocked(0, STILT.front, doorSolids()), 'daun pintu tertutup menghalangi');
  // Tiang kolong hanya menghalangi yang berjalan di tanah.
  const post = stiltSolids().find(([x, z]) => x === 0 && z === 0);
  assert.ok(post[3] == null && post[4] < STILT.floor);
});

test('tangga tidak bisa diselip dari samping', () => {
  const rails = stiltSolids().filter(([x, z]) => Math.abs(x) > 0.9 && z > STILT.porchEnd && z < STILT.stairEnd);
  assert.ok(rails.length >= 6);
});

test('toLocal kebalikan dari toWorld', () => {
  const it = { x: 100, z: -40, rot: 0.9 };
  const c = Math.cos(it.rot), s = Math.sin(it.rot);
  const lx = 2.2, lz = 5.1;
  const w = { x: it.x + lx * c + lz * s, z: it.z - lx * s + lz * c };
  const l = toLocal(it, w.x, w.z);
  assert.ok(Math.abs(l.x - lx) < 1e-9 && Math.abs(l.z - lz) < 1e-9);
});

test('penghuni di dalam rumah: yang tidur di kasur, ibu memasak, lainnya duduk', () => {
  const family = household(11, 'balam');
  assert.equal(insideMember(family, 11, 2).pose, 'tidur');
  const day = insideMember(family, 11, 12.5);
  assert.ok(day === null || ['duduk', 'masak'].includes(day.pose));
  const out = family[0];
  const other = insideMember(family, 11, 3, 0, out);
  assert.ok(!other || other.who !== out, 'yang di teras tidak dobel di dalam');
  assert.equal(insideMember([], 1, 12), null, 'rumah tanpa penghuni tidak ada orang di dalam');
});

test('jalan tidak tiba-tiba berganti: lintas tanpa tanah, tiap ruas cukup panjang, peralihan bertahap', () => {
  const noisy = Array.from({ length: 200 }, (_, i) => [SMOOTH, DIRT, BROKEN, CRACKED, SMOOTH, BROKEN, DIRT][(i * 7) % 7]);
  const lintas = refineLevels(noisy, 'lintas');
  assert.ok(!lintas.includes(DIRT), 'jalan lintas tidak pernah tanah');
  const runs = (list) => list.join('').match(/(.)\1*/g).map((r) => r.length);
  for (const [kind, list] of [['lintas', lintas], ['provinsi', refineLevels(noisy, 'provinsi')]])
    for (const n of runs(list).slice(1, -1)) assert.ok(n >= 3, `${kind}: ruas terlalu pendek (${n})`);
  const mixed = [...Array(30).fill(SMOOTH), ...Array(30).fill(DIRT), ...Array(30).fill(SMOOTH)];
  const out = refineLevels(mixed, 'desa');
  for (let i = 1; i < out.length; i++) assert.ok(Math.abs(out[i] - out[i - 1]) <= 1, `loncat di ${i}: ${out[i - 1]} -> ${out[i]}`);
  assert.ok(out.includes(BROKEN) && out.includes(CRACKED), 'mulus ke tanah lewat retak dan rusak');
});
