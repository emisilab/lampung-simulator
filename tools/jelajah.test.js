import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Peta, lengkungkan } from '../src/jelajah/peta.js';
import { sudutTapak, titikUji, bertumpuk, didalamTapak, semuaDi } from '../src/jelajah/tapak.js';
import { fase, PANJANG_SIKLUS, lajuLampu, hadang, simpangBerlampu, sumbuArah } from '../src/jelajah/lampu-aturan.js';
import { KUALITAS, tingkat } from '../src/jelajah/aturan.js';
import { project } from '../src/jelajah/proyeksi.js';
import { lajur, lajuAman, rugiBentur, ujung, selisihSudut, sambungan, pilihArah, posisiJalur } from '../src/jelajah/lalu.js';
import { bodyContact } from '../src/core/physics.js';
import { idDaerah, archWarga, ARCH_ROMBONGAN, benihRumah } from '../src/jelajah/obrolan-aturan.js';
import { ARCHETYPES } from '../src/game/npc-rules.js';
import { regionOf } from '../src/game/local-rules.js';
import { converse } from '../src/game/converse.js';
import { jumlahPejalan, jumlahKendaraan, jenisWarga, jenisKerumunan, rugiSenggol, SAPAAN } from '../src/jelajah/warga-aturan.js';
import { daftarMulai, MULAI_TAMBAHAN, KELAS, TEMPAT, TANAH, RUSAK, PADAT, SEPI, kondisi, peluangBegal, upah, pangkat, POTONG } from '../src/jelajah/aturan.js';
import { jenisLalu, punyaKendaraan, campuran, ketemuPengejar } from '../src/jelajah/kendaraan-aturan.js';
import { VEHICLES } from '../src/core/vehicles.js';
import { LOKASI, titikAsli, gerbang, waktuRuas, sampai, gabung } from '../src/jelajah/cerita-aturan.js';
import { calon, COCOK } from '../src/jelajah/jalanan-aturan.js';
import { QUESTS } from '../src/game/content.js';
import { JOURNEYS } from '../src/game/journeys.js';
import { cariTapak, hajatanHarian, jangkarHajatan } from '../src/jelajah/hajatan-aturan.js';
import { HAJATAN_CANDIDATES } from '../src/game/hajatan-rules.js';
import { SHELTER_ZONES, shelterSpotFor, findShelterAt } from '../src/game/shelter-rules.js';

const read = (f) => readFileSync(new URL(`../public/peta/${f}`, import.meta.url));
const meta = JSON.parse(read('meta.json'));
const buf = read('tinggi.bin');
const peta = new Peta(JSON.parse(read('jalan.json')), new Int16Array(buf.buffer, buf.byteOffset, buf.length / 2), meta.grid);
const at = (id) => {
  const t = TEMPAT.find((k) => k.id === id);
  return project(t.lon, t.lat);
};

test('semua tempat dekat dengan jaringan jalan utama', () => {
  for (const t of TEMPAT) {
    const p = project(t.lon, t.lat), s = peta.snap(p.x, p.z);
    assert.ok(s && s.d < 1500, `${t.nama}: ${s?.d}`);
  }
});

test('tiap potongan jalan terdaftar di petak yang dilintasinya', () => {
  let hilang = 0, total = 0;
  for (let id = 0; id < peta.roads.length; id += 17) {
    const p = peta.roads[id].pts;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const len = Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]);
      for (let s = 3; s < len; s += 6) {
        const x = p[k] + ((p[k + 2] - p[k]) * s) / len, z = p[k + 1] + ((p[k + 3] - p[k + 1]) * s) / len;
        total++;
        if (!peta.segments(Math.floor(x / 500), Math.floor(z / 500)).some(([r, at]) => r === id && at === k)) hilang++;
      }
    }
  }
  assert.ok(hilang / total < 0.0005, `${hilang}/${total}`);
});

test('jarak jalan sesuai skala asli', () => {
  const r = peta.route(at('adipura'), at('siger'));
  const lurus = Math.hypot(at('adipura').x - at('siger').x, at('adipura').z - at('siger').z);
  assert.ok(r, 'rute ada');
  assert.ok(r.meters > lurus && r.meters < 110000, `${r.meters}`);
  assert.ok(r.meters > 70000, `${r.meters}`);
});

test('ketinggian: Liwa dataran tinggi, Bakauheni rendah', () => {
  const liwa = at('liwa'), teluk = at('teluk');
  assert.ok(peta.elevation(liwa.x, liwa.z) > 600);
  assert.ok(peta.elevation(teluk.x, teluk.z) < 80);
});

test('pusat kota jauh lebih padat daripada kebun', () => {
  const c = at('adipura');
  let padat = 0, total = 0;
  for (let dx = -1000; dx <= 1000; dx += 250)
    for (let dz = -1000; dz <= 1000; dz += 250) {
      total++;
      if (peta.densityAt(c.x + dx, c.z + dz) >= 2) padat++;
    }
  assert.ok(padat / total > 0.6, `${padat}/${total}`);
  const sepi = project(104.35, -5.25); // pegunungan barat
  assert.equal(peta.densityAt(sepi.x, sepi.z), SEPI);
  assert.ok(PADAT > SEPI);
});

test('lebar jalan mengecil sesuai kelas', () => {
  for (let c = 2; c <= 6; c++) assert.ok(KELAS[c].half <= KELAS[c - 1].half);
});

test('jalan kabupaten lebih sering rusak daripada jalan nasional', () => {
  const rusak = (cls) => {
    let n = 0;
    for (let id = 0; id < 3000; id++) if (kondisi(id, POTONG * 2, cls, 0) >= RUSAK) n++;
    return n / 3000;
  };
  assert.ok(Math.abs(rusak(1) - 0.08) < 0.03);
  assert.ok(Math.abs(rusak(3) - 0.52) < 0.05);
  assert.equal(kondisi(1, 0, 1, 1), TANAH);
});

test('begal hanya malam hari di tempat sepi, tidak di tol', () => {
  const dasar = { jam: 22, padat: SEPI, cls: 3, laju: 10, jedaSisa: 0 };
  assert.ok(peluangBegal(dasar) > 0);
  for (const ubah of [{ jam: 12 }, { padat: PADAT }, { cls: 0 }, { jedaSisa: 5 }, { laju: 0 }])
    assert.equal(peluangBegal({ ...dasar, ...ubah }), 0);
});

test('kendaraan lain tidak mengenai motor di dekat garis tengah dan mengerem di belakang pemain', () => {
  for (const kelas of KELAS.slice(1, 5)) {
    const halfW = 0.95, off = lajur(kelas.half, halfW);
    assert.equal(bodyContact(0, 0, 0.35, { x: off, z: 0, halfL: 2.1, halfW }), null, kelas.nama);
  }
  assert.equal(lajuAman(10, 2, 0), 0);
  assert.ok(lajuAman(10, 10, 0) < 10);
  assert.equal(lajuAman(10, 10, 2), 10);
  assert.equal(lajuAman(10, -5, 0), 10);
});

test('lubang yang dilewati pelan tidak merusak motor', () => {
  assert.equal(rugiBentur(11, true), 0);
  assert.ok(rugiBentur(22, true) > 0 && rugiBentur(22, true) < 6);
  assert.equal(rugiBentur(2), 0);
  assert.equal(rugiBentur(100), 30);
});

test('keramaian mengikuti kepadatan dan jam', () => {
  assert.ok(jumlahPejalan(PADAT, 7) > jumlahPejalan(SEPI, 7) * 5);
  assert.ok(jumlahPejalan(PADAT, 7) > jumlahPejalan(PADAT, 2) * 5);
  assert.ok(jumlahKendaraan(PADAT, 17) > jumlahKendaraan(PADAT, 23));
  assert.equal(jenisWarga(6.5, PADAT, 0.1), 'pelajar');
  assert.equal(jenisWarga(10, SEPI, 0.2), 'petani');
  assert.equal(jenisKerumunan('sekolah', 22, 0.1), null);
  assert.equal(jenisKerumunan('masjid', 12.2, 0.9), 'jamaah');
  assert.equal(jenisKerumunan('lapak', 8, 0.2), 'lapak');
  assert.equal(jenisKerumunan('lapak', 19, 0.2), 'tenda');
  for (const tipe of ['teras', 'lapak']) assert.equal(jenisKerumunan(tipe, 2, 0.1), null);
  for (let jam = 0; jam < 24; jam += 0.5)
    for (let padat = 0; padat < 6; padat++) for (const r of [0, 0.3, 0.55, 0.8, 0.99]) assert.ok(SAPAAN[jenisWarga(jam, padat, r)]);
});

test('menyenggol warga dengan kencang lebih mahal, pelan hanya ditegur', () => {
  assert.equal(rugiSenggol(2), null);
  assert.ok(rugiSenggol(15).uang > rugiSenggol(5).uang);
});

test('tip ojek berkurang karena benturan, pangkat naik dengan XP', () => {
  assert.ok(upah('ojek', 5000, { benturan: 4 }).uang < upah('ojek', 5000).uang);
  assert.notEqual(pangkat(0), pangkat(1000));
});

// Simpang tiruan: jalan lurus ke utara (dua potong), cabang ke timur, dan gang sempit ke barat.
const simpang = () => {
  const roads = [
    { cls: 2, pts: [0, 0, 0, 40, 0, 80] },
    { cls: 3, pts: [0, 40, 40, 40] },
    { cls: 6, pts: [-30, 40, 0, 40] },
  ];
  return { roads, segments: () => [[0, 0], [0, 2], [1, 0], [2, 0]] };
};

test('kendaraan memilih arah di simpang tanpa putar balik dan sesuai ukuran jalan', () => {
  const peta = simpang(), potong = { road: 0, k: 0, dir: 1 };
  const pilihan = sambungan(peta, potong);
  assert.equal(pilihan.length, 3);
  const mobil = new Set([0, 0.3, 0.6, 0.999].map((r) => pilihArah(peta.roads, potong, pilihan, 4, r).road));
  assert.deepEqual([...mobil].sort(), [0, 1], 'mobil terus atau belok, tidak ke gang');
  const motor = new Set(Array.from({ length: 40 }, (_, i) => pilihArah(peta.roads, potong, pilihan, 6, i / 40).road));
  assert.ok(motor.has(2), 'motor boleh masuk gang');
  assert.equal(pilihArah(peta.roads, { road: 0, k: 2, dir: 1 }, [], 4, 0.5), null);
});

test('jalur belok melengkung mulus tanpa lompatan', () => {
  const peta = simpang();
  const a = ujung(peta.roads, { road: 0, k: 0, dir: 1 }), b = ujung(peta.roads, { road: 1, k: 0, dir: 1 });
  const titik = [];
  for (let u = 20; u <= a.len; u += 0.5) titik.push(posisiJalur({ kini: a, geser: 2, depan: b, geserDepan: 2, u }));
  for (let u = 0.5; u <= 20; u += 0.5) titik.push(posisiJalur({ lalu: a, geserLalu: 2, kini: b, geser: 2, u }));
  for (let i = 1; i < titik.length; i++) {
    assert.ok(Math.hypot(titik[i].x - titik[i - 1].x, titik[i].z - titik[i - 1].z) < 1.1, `lompat di titik ${i}`);
    assert.ok(Math.abs(selisihSudut(titik[i].yaw, titik[i - 1].yaw)) < 0.35, `patah di titik ${i}`);
  }
  assert.ok(Math.abs(selisihSudut(titik.at(-1).yaw, Math.PI / 2)) < 0.01);
});

test('bahan obrolan warga mengikuti daerah di sekitarnya', () => {
  const tempat = TEMPAT.map((t) => ({ ...t, ...project(t.lon, t.lat) }));
  const di = (id) => tempat.find((t) => t.id === id);
  assert.equal(idDaerah(tempat, di('adipura')), 'balam');
  assert.equal(idDaerah(tempat, di('bandarjaya')), 'terbanggi');
  assert.equal(idDaerah(tempat, { x: 1e7, z: 1e7 }), 'kampung');
  for (const id of ['adipura', 'liwa', 'metro', 'menggala', 'krui']) assert.ok(regionOf(idDaerah(tempat, di(id))), id);
});

test('tiap warga dan kerumunan punya profesi yang dikenal; nomor rumah tetap', () => {
  for (const jenis of ['pelajar', 'anak', 'ibu', 'petani', 'karyawan', 'ronda', 'remaja', 'bapak'])
    for (const acak of [0.1, 0.9]) assert.ok(ARCHETYPES[archWarga(jenis, acak)], jenis);
  for (const arch of Object.values(ARCH_ROMBONGAN)) assert.ok(ARCHETYPES[arch], arch);
  assert.equal(benihRumah({ x: 120.2, z: -80.4 }), benihRumah({ x: 119.9, z: -80.1 }));
  assert.notEqual(benihRumah({ x: 120, z: -80 }), benihRumah({ x: 140, z: -80 }));
});

test('obrolan mengembalikan pilihan tambahan dan menjawab topik daerah', async () => {
  const urutan = ['daerah', 'bantu'], dialog = [];
  const ui = { choice: async () => urutan.shift(), dialog: async (baris) => dialog.push(baris) };
  const hasil = await converse({ ui, tebak: async () => {} }, { name: 'Bu Sri', greet: 'Halo', extra: [{ label: 'Tolong', value: 'bantu' }], answers: { daerah: () => 'Ramai.' } });
  assert.equal(hasil, 'bantu');
  assert.equal(dialog[0][1][1], 'Ramai.');
});

test('kendaraan lalu lintas dan pekarangan selalu jenis yang bisa dinaiki', () => {
  assert.equal(jenisLalu(-1), 'motor');
  for (let i = 0; i < 16; i++) assert.ok(VEHICLES[jenisLalu(i)], jenisLalu(i));
  for (let n = 0; n < 29 * 12; n += 29) {
    assert.ok(punyaKendaraan(n));
    for (const opsi of [{}, { kota: true }, { pesisir: true }]) assert.ok(VEHICLES[campuran(n, opsi)]);
  }
  assert.ok(!punyaKendaraan(30));
});

test('kejaran warga: terus melaju lolos, berhenti tertangkap', () => {
  assert.equal(ketemuPengejar({ jarak: 40, waktu: 10, ramai: false }), null);
  assert.equal(ketemuPengejar({ jarak: 80, waktu: 10, ramai: false }), 'lolos');
  assert.equal(ketemuPengejar({ jarak: 40, waktu: 31, ramai: true }), 'lolos');
  assert.equal(ketemuPengejar({ jarak: 20, waktu: 9, ramai: true }), 'warga');
  assert.equal(ketemuPengejar({ jarak: 2, waktu: 5, ramai: false }), 'kejar');
});

test('semua tempat misi bekal dan perjalanan ada di peta 1:1', () => {
  const perlu = [...QUESTS.map((q) => q.place), ...JOURNEYS.flatMap((j) => [j.origin, ...j.stops.map((s) => s.id)]), 'siger', 'kotaagung'];
  for (const id of perlu) {
    assert.ok(LOKASI[id], id);
    const [lon, lat] = LOKASI[id];
    assert.ok(lon > 103.5 && lon < 106 && lat > -6.2 && lat < -3.7, id);
    assert.ok(Number.isFinite(titikAsli(id).x));
  }
});

test('gerbang antaran dibagi rata dan waktunya mengikuti jarak', () => {
  const g = gerbang([[0, 0], [3000, 0], [3000, 3000]], 6);
  assert.deepEqual(g.map((p) => Math.round(p.meter)), [1000, 2000, 3000, 4000, 5000, 6000]);
  assert.deepEqual([Math.round(g[3].x), Math.round(g[3].z)], [3000, 1000]);
  assert.deepEqual([Math.round(g[5].x), Math.round(g[5].z)], [3000, 3000]);
  assert.ok(waktuRuas(6650) > 6650 / 12, 'cukup untuk melaju sekitar 45 km/jam');
  assert.ok(waktuRuas(6650) < 6650 / 6, 'tetap ada tekanan waktu');
  assert.ok(sampai({ x: 0, z: 0 }, { x: 100, z: 0 }) && !sampai({ x: 0, z: 0 }, { x: 200, z: 0 }));
  assert.deepEqual(gabung(['pisang'], ['pisang', 'kopi']), ['pisang', 'kopi']);
});

test('isi petak kejadian jalanan tetap sama dan aturannya masuk akal', () => {
  assert.deepEqual(calon(12, -7), calon(12, -7));
  const jumlah = {};
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) for (const c of calon(i, j)) jumlah[c.jenis] = (jumlah[c.jenis] || 0) + 1;
  for (const jenis of Object.keys(COCOK)) assert.ok(jumlah[jenis] > 200, jenis);
  assert.ok(!COCOK.ronda({ cls: 0 }, 1), 'tidak ada pos ronda di jalan tol');
  assert.ok(!COCOK.truk({ cls: 4, unpaved: false }, 0), 'truk amblas hanya di jalan tanah');
});

const tinggiTanah = (x, z) => Math.max(0.6, peta.elevation(x, z));

test('tiap daerah hajatan punya tapak di tepi jalan asli tanpa menutup jalan', () => {
  for (const c of HAJATAN_CANDIDATES) {
    const t = cariTapak(peta, tinggiTanah, c.id);
    assert.ok(t, c.id);
    const jalan = peta.nearest(t.x, t.z, 40);
    assert.ok(jalan, `${c.id} jauh dari jalan`);
    assert.ok(jalan.d >= KELAS[jalan.cls].half + 5.8, `${c.id} terlalu dekat jalan`);
    assert.ok(jalan.d < 25, `${c.id} terlalu jauh dari jalan`);
    assert.ok(Math.hypot(t.x - jangkarHajatan(peta, c.id).x, t.z - jangkarHajatan(peta, c.id).z) < 900, `${c.id} jauh dari daerahnya`);
  }
});

test('hajatan harian: empat daerah dan selalu ada satu dekat tempat mulai', () => {
  for (let hari = 0; hari < 40; hari++) {
    const daftar = hajatanHarian(hari, 100 + hari * 37);
    assert.equal(daftar.length, 4);
    assert.equal(new Set(daftar.map((d) => d.id)).size, 4);
    assert.ok(daftar.some((d) => d.id === 'balam'));
  }
});

test('atap bangunan bisa dicapai tanpa tertahan tembok, juga rumah yang diperkecil', () => {
  // Jari-jari penghalang bangunan di dunia.js; SPBU bisa dilewati.
  const jari = { spbu: 0, masjid: 7 * 0.85, sekolah: 9 * 0.85 };
  for (const type of ['spbu', 'warung', 'bengkel', 'ruko', 'masjid', 'sekolah', 'tembok1', 'tembok2', 'tembok3', 'panggung1', 'panggung2', 'bali']) {
    for (const skala of [0.62, 1]) {
      const b = { type, x: 120, z: -80, rot: 0.7, skala };
      SHELTER_ZONES[type].spots.forEach((_, i) => assert.ok(findShelterAt(shelterSpotFor(b, i), { buildings: [b] }), `${type} ${skala}: titik neduh di luar atap`));
      const [x0, x1, z0, z1] = SHELTER_ZONES[type].box;
      const radius = (jari[type] ?? 4.4 * 0.85) * skala;
      let luar = false;
      for (let lx = x0; lx <= x1; lx += 0.2) for (let lz = Math.max(0, z0); lz <= z1; lz += 0.2) if (Math.hypot(lx, lz) * skala >= radius + 0.4) luar = true;
      assert.ok(luar, `${type} skala ${skala}: seluruh atap tertutup tembok`);
    }
  }
});

// ---------- Jalan halus, tapak bangunan, dan lampu lalu lintas ----------
const belokan = (p, i) => {
  const a = Math.atan2(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]), b = Math.atan2(p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]);
  return Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
};

test('tikungan dibulatkan: ujung tetap, belokan tajam jadi beberapa belokan kecil, panjang nyaris sama', () => {
  const asli = [0, 0, 0, 60, 60, 60, 60, 120]; // dua sudut 90°
  const halus = lengkungkan(asli, () => false);
  assert.deepEqual([halus[0], halus[1], halus.at(-2), halus.at(-1)], [0, 0, 60, 120]);
  for (let i = 1; i < halus.length / 2 - 1; i++) assert.ok(belokan(halus, i) < 0.6, `belokan ${i}: ${belokan(halus, i)}`);
  const panjang = (p) => { let n = 0; for (let k = 2; k < p.length; k += 2) n += Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]); return n; };
  assert.ok(Math.abs(panjang(halus) - panjang(asli)) < 8);
});

test('titik simpang tidak bergeser, dan belokan landai atau pendek dibiarkan', () => {
  const asli = [0, 0, 0, 60, 60, 60, 60, 120];
  const halus = lengkungkan(asli, (i) => i === 1); // titik ke-2 dipakai jalan lain
  assert.ok(Array.from({ length: halus.length / 2 }, (_, i) => [halus[i * 2], halus[i * 2 + 1]]).some(([x, z]) => x === 0 && z === 60));
  assert.deepEqual(Array.from(lengkungkan([0, 0, 0, 50, 3, 100], () => false)), [0, 0, 0, 50, 3, 100]); // ≈3°: tetap
  assert.deepEqual(Array.from(lengkungkan([0, 0, 0, 1, 1, 1, 1, 2], () => false)), [0, 0, 0, 1, 1, 1, 1, 2]); // ruas 1 m
});

test('jalan di peta sudah halus dan simpangnya tetap tersambung', () => {
  const sudut = [];
  for (const r of peta.roads.slice(0, 20000)) for (let i = 1; i < r.pts.length / 2 - 1; i++) sudut.push(belokan(r.pts, i));
  const tajam = sudut.filter((v) => v > 0.9).length / sudut.length;
  assert.ok(tajam < 0.12, `belokan >52° masih ${(tajam * 100).toFixed(1)}%`);
  const g = peta.buildGraph();
  assert.ok(g.size > 0.9 * g.count * 0.8, 'jaringan utama masih besar');
  const a = project(...LOKASI.kalianda ?? [105.6, -5.7]), r = peta.route(at('adipura'), a);
  assert.ok(r && r.meters > 30000 && r.meters < 90000, `rute Kalianda ${r?.meters}`);
});

test('tapak bangunan: sudut, tumpang tindih, dan titik di dalam', () => {
  const kotak = [-4, 4, -5, 5];
  const lurus = sudutTapak(kotak, 100, 50, 0);
  assert.deepEqual(lurus.map(([x, z]) => [x, z]), [[96, 45], [104, 45], [104, 55], [96, 55]]);
  const putar = sudutTapak(kotak, 0, 0, Math.PI / 2); // +z menjadi +x
  assert.ok(putar.every(([x, z]) => Math.abs(Math.abs(x) - 5) < 1e-9 && Math.abs(Math.abs(z) - 4) < 1e-9));
  assert.equal(titikUji(lurus).length, 9);
  assert.ok(bertumpuk(lurus, sudutTapak(kotak, 106, 50, 0)));
  assert.ok(!bertumpuk(lurus, sudutTapak(kotak, 109, 50, 0)));
  assert.ok(!bertumpuk(lurus, sudutTapak(kotak, 100, 50, 0.3).map(([x, z]) => [x + 30, z])));
  assert.ok(bertumpuk(sudutTapak(kotak, 0, 0, 0.7), sudutTapak(kotak, 3, 3, -0.4)));
  assert.ok(semuaDi(lurus, 90, 110, 40, 60) && !semuaDi(lurus, 98, 110, 40, 60));
  const t = { cx: 100, cz: 50, yaw: 0.6, kotak };
  assert.ok(didalamTapak(t, 100, 50) && !didalamTapak(t, 130, 50) && didalamTapak(t, 100 + 8, 50, 8));
});

test('lampu merah: siklus bergantian tanpa dua sumbu hijau bersamaan', () => {
  let hijau0 = 0, hijau1 = 0;
  for (let t = 0; t < PANJANG_SIKLUS * 3; t += 0.5) {
    const { warna } = fase(t, 0.37);
    assert.ok(!(warna[0] === 'hijau' && warna[1] !== 'merah') && !(warna[1] === 'hijau' && warna[0] !== 'merah'), `bentrok di ${t}`);
    hijau0 += warna[0] === 'hijau';
    hijau1 += warna[1] === 'hijau';
  }
  assert.ok(hijau0 > 0 && hijau1 > 0 && hijau0 > hijau1);
  assert.deepEqual(fase(0).warna, ['hijau', 'merah']);
  assert.equal(fase(30.5).warna[0], 'kuning');
  assert.equal(fase(PANJANG_SIKLUS + 1, 0).warna[0], fase(1, 0).warna[0]);
});

test('lampu merah: kendaraan melambat, berhenti di garis, dan tidak menahan yang sudah lewat', () => {
  assert.equal(lajuLampu(10, 50, 'hijau'), 10);
  assert.ok(lajuLampu(10, 10, 'merah') < 10 && lajuLampu(10, 10, 'merah') > 0); // sudah dekat: mulai mengerem
  assert.equal(lajuLampu(10, 60, 'merah'), 10); // masih jauh: belum perlu
  assert.equal(lajuLampu(10, 0.1, 'merah'), 0);
  assert.equal(lajuLampu(10, -3, 'merah'), 10);
  assert.equal(lajuLampu(10, 4, 'kuning'), 10); // tidak sempat berhenti
  let v = 12, jarak = 60; // berhenti halus sebelum garis, tidak menembus
  for (let i = 0; i < 2000 && v > 0.01; i++) { v = Math.min(v, lajuLampu(12, jarak, 'merah')); jarak -= v / 30; }
  assert.ok(jarak > -0.5 && jarak < 1.5, `berhenti di ${jarak}`);
});

test('lampu merah: letak simpang terhadap kendaraan', () => {
  const S = { x: 0, z: 0, yaw0: 0, garis: 10 };
  const d = hadang(S, 0, -30, 0); // menuju simpang dari selatan
  assert.ok(d && Math.abs(d.jarak - 20) < 1e-9 && d.sumbu === 0);
  assert.equal(hadang(S, 0, 30, 0), null); // sudah lewat, menjauh
  assert.equal(hadang(S, 12, -30, 0), null); // jalur lain, terlalu ke samping
  assert.equal(hadang(S, 0, -80, 0), null); // masih jauh
  assert.equal(hadang(S, -30, 0, Math.PI / 2).sumbu, 1); // dari jalan yang memotong
  assert.equal(sumbuArah(Math.PI, 0), 0);
});

test('simpang berlampu hanya di persimpangan besar, tersebar, dan tetap sama', () => {
  const kota = [];
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) kota.push(...simpangBerlampu(peta, i, j));
  assert.ok(kota.length >= 30 && kota.length <= 200, `jumlah lampu di Bandar Lampung: ${kota.length}`);
  assert.equal(new Set(kota.map((s) => s.key)).size, kota.length, 'ada simpang ganda');
  for (const s of kota) {
    assert.ok(s.arms.length >= 3 && s.garis > 8);
    assert.ok(s.arms.filter((a) => a.cls <= 3).length >= 2 && s.arms.some((a) => a.cls <= 2));
  }
  for (let a = 0; a < kota.length; a++)
    for (let b = a + 1; b < kota.length; b++) assert.ok(Math.hypot(kota[a].x - kota[b].x, kota[a].z - kota[b].z) >= 120, `lampu berdekatan: ${kota[a].key} ${kota[b].key}`);
  assert.equal(simpangBerlampu(peta, 0, 0), simpangBerlampu(peta, 0, 0));
});

test('pilihan titik mulai: semua tempat ada, tanpa kembar, dan berada di dekat jalan', () => {
  const grup = daftarMulai();
  const semua = grup.flatMap((g) => g.titik);
  assert.ok(semua.every(Boolean));
  assert.equal(new Set(semua.map((t) => t.id)).size, semua.length);
  for (const t of TEMPAT) assert.ok(semua.some((k) => k.id === t.id), `${t.id} belum ada di pilihan mulai`);
  for (const t of MULAI_TAMBAHAN) assert.ok(semua.includes(t));
  for (const t of semua) {
    const p = project(t.lon, t.lat);
    assert.ok(peta.nearest(p.x, p.z, 3000), `${t.nama} jauh dari jalan`);
  }
});

test('tinggi tanah kubik: sama di titik kisi dan tidak melampaui tetangganya', () => {
  const g = peta.grid;
  for (const [i, j] of [[300, 400], [555, 600], [800, 300]]) {
    const x = g.x0 + i * g.cell, z = g.z0 + j * g.cell;
    assert.ok(Math.abs(peta.elevation(x, z) - peta.heights[j * g.w + i]) < 0.01);
  }
  for (let n = 0; n < 300; n++) {
    const x = g.x0 + (200 + (n * 37) % 700) * g.cell + (n % 7) * 31, z = g.z0 + (200 + (n * 53) % 700) * g.cell + (n % 11) * 19;
    const h = peta.elevation(x, z), i = Math.floor((x - g.x0) / g.cell), j = Math.floor((z - g.z0) / g.cell);
    const t = [0, 1].flatMap((a) => [0, 1].map((b) => peta.heights[(j + b) * g.w + i + a]));
    assert.ok(h >= Math.min(...t) - 1e-6 && h <= Math.max(...t) + 1e-6);
  }
});

test('pilihan grafis: makin hemat, makin tajam berkurang dan jarak model penuh mengecil', () => {
  const urut = ['tinggi', 'sedang', 'hemat'].map((k) => KUALITAS[k]);
  for (let n = 1; n < urut.length; n++) {
    assert.ok(urut[n].ratio < urut[n - 1].ratio);
    assert.ok(urut[n].lod < urut[n - 1].lod);
  }
  assert.equal(KUALITAS.hemat.bayangan, false);
  assert.ok(KUALITAS.otomatis.ratio >= KUALITAS.tinggi.ratio);
});

test('tingkat kesulitan jatuh ke menengah kalau pengaturan kosong atau salah', () => {
  assert.equal(tingkat(null), tingkat({ level: 'menengah' }));
  assert.equal(tingkat({ level: 'tidakada' }), tingkat({ level: 'menengah' }));
  assert.ok(tingkat({ level: 'pemula' }).assist > tingkat({ level: 'menengah' }).assist);
});
