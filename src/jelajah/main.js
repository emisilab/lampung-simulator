// Mode Jelajah 1:1: naik motor di jalan asli Lampung, ambil order, dan waspada di ruas sepi.
import * as THREE from 'three';
import { Peta, PETAK } from './peta.js';
import { Dunia, glowMat } from './dunia.js';
import { Misi } from './misi.js';
import { Hud } from './hud.js';
import { project } from './proyeksi.js';
import { lajur, lajuAman, rugiBentur, ujung, selisihSudut, sambungan, pilihArah, posisiJalur } from './lalu.js';
import { KUALITAS, tingkat, KELAS, NAMA_KONDISI, NAMA_KEPADATAN, TEMPAT, RUSAK, TANAH, kondisi, malam } from './aturan.js';
import { motorbike, person, sit, talkPerson, angkot, truck, bus, bake } from '../world/models.js';
import { Audio } from '../core/audio.js';
import { Sky } from '../world/sky.js';
import { Weather } from '../world/weather.js';
import { updateEnvironment } from '../world/shading.js';
import { Effects } from '../world/fx.js';
import { Warga } from './warga.js';
import { Bensin } from './spbu.js';
import { UI } from '../ui/ui.js';
import { Voice } from '../core/voice.js';
import { CameraRig } from '../actors/player.js';
import { VEHICLES } from '../core/vehicles.js';
import { buildCustomizer } from '../ui/customizer.js';
import { Pelaku, simpanKarakter } from './pelaku.js';
import { Obrolan } from './obrolan.js';
import { Usaha } from './usaha.js';
import { Kendaraan } from './kendaraan.js';
import { jenisLalu } from './kendaraan-aturan.js';
import { Cerita } from './cerita.js';
import { Perahu } from './perahu.js';
import { Jalanan } from './jalanan.js';
import { Hiburan } from './hiburan.js';
import { Lampu } from './lampu.js';
import { Jeda } from './jeda.js';
import '../studio.css';
import { MAKS_KENDARAAN, ramaiJalan, jumlahKendaraan, rugiSenggol } from './warga-aturan.js';
import { menaraSiger, tuguGajah } from '../world/landmarks.js';
import { Input } from '../core/input.js';
import { driveStep, cornering, surfaceAt, leanAngle, bodyContact, MOTOR } from '../core/physics.js';
import { clamp, damp, angleDamp } from '../core/math.js';

const SAVE = 'lampung-jelajah-v1';
const TANGKI_METER = 180000; // motor bebek: kira-kira 4 liter x 45 km
const fresh = () => ({ cuaca: 'otomatis', x: null, z: null, yaw: 0, jam: 7.2, uang: 50000, xp: 0, bensin: 100, kondisi: 100, tempuh: 0, selesai: 0, motorBekas: false, curi: null, jalanKaki: false, motor: null, rep: 50, rapport: {}, homes: {}, riddleAt: 0, solved: [], character: null, wardrobe: [], cerita: null, day: 0, order: null, kejar: null, quizSolved: [], hajatanSeed: 0, tujuanHajatan: null, settings: null });

async function boot() {
  const loading = document.querySelector('#loading');
  const get = async (f) => {
    const r = await fetch(`./peta/${f}`);
    if (!r.ok) throw new Error(`Data peta gagal dimuat: ${f}`);
    return r;
  };
  const [meta, data, bin] = await Promise.all([get('meta.json').then((r) => r.json()), get('jalan.json').then((r) => r.json()), get('tinggi.bin').then((r) => r.arrayBuffer())]);
  loading.textContent = 'Menyusun jaringan jalan Lampung...';
  const peta = new Peta(data, new Int16Array(bin), meta.grid);
  peta.buildGraph();

  const canvas = document.querySelector('#view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 14000);
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();
  const sky = new Sky(scene);
  // Cuaca memberi tahu dunia seberapa basah jalan; di sini lapisan permukaan sudah mengurusnya.
  const weather = new Weather(scene, { setWetness() {} }, sky);
  const effects = new Effects(scene);

  const dunia = new Dunia(scene, peta);

  // Titik tempat ditempelkan ke jalan utama terdekat.
  const tempat = TEMPAT.map((t) => {
    const p = project(t.lon, t.lat);
    const near = peta.nearest(p.x, p.z, 1500, (c) => c >= 1 && c <= 3) || peta.snap(p.x, p.z);
    return { ...t, x: near.x, z: near.z, asli: p };
  });

  // Landmark. Menara Siger berdiri di titik aslinya di bukit di atas Bakauheni.
  const landmark = (asli, x, z, rot, radius) => {
    const model = bake(asli); // ratusan kotak digabung jadi beberapa mesh
    let top = -Infinity;
    for (const [dx, dz] of [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius]]) top = Math.max(top, dunia.y(x + dx * 0.6, z + dz * 0.6));
    model.position.set(x, top, z);
    model.rotation.y = rot;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.25, 14, 24), new THREE.MeshLambertMaterial({ color: 0x5d7a3a }));
    base.position.set(x, top - 7.2, z);
    scene.add(model, base);
    dunia.blockers.push([x, z, radius + 4]);
    return model;
  };
  const siger = tempat.find((t) => t.id === 'siger');
  // Titik kosong terdekat dari posisi aslinya: tapak selebar ±50 m tidak boleh menimpa jalan.
  let sigerAt = siger.asli;
  for (let n = 0; n < 300 && peta.nearest(sigerAt.x, sigerAt.z, 55); n++) {
    const r = 6 + n * 1.2;
    sigerAt = { x: siger.asli.x + Math.cos(n * 2.4) * r, z: siger.asli.z + Math.sin(n * 2.4) * r };
  }
  landmark(menaraSiger(), sigerAt.x, sigerAt.z, Math.atan2(siger.x - sigerAt.x, siger.z - sigerAt.z), 27);
  const adipura = tempat.find((t) => t.id === 'adipura');
  landmark(tuguGajah(), adipura.x + 24, adipura.z + 20, 0, 13);

  // ---------- Pemain ----------
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(SAVE));
  } catch {}
  const state = { ...fresh(), ...saved };
  weather.mode = state.cuaca;
  weather.snap();
  if (state.x === null) {
    state.x = adipura.x;
    state.z = adipura.z;
    state.yaw = peta.nearest(adipura.x, adipura.z, 80)?.yaw || 0;
  }
  const pl = { x: state.x, z: state.z, y: dunia.y(state.x, state.z), yaw: state.yaw, v: 0, jalanKaki: !!state.jalanKaki, road: null, lean: 0 };
  const input = new Input(canvas);
  const hud = new Hud(peta, tempat);
  const game = {
    peta, dunia, scene, state, pl, hud, tempat,
    benturan: 0,
    // Bensin kendaraan yang sedang dinaiki; Si Jalu kalau tidak memakai kendaraan lain.
    get tangki() {
      const v = game.kendaraan?.dipakai;
      return v ? v.fuel : state.bensin;
    },
    set tangki(n) {
      const v = game.kendaraan?.dipakai;
      if (v) v.fuel = n;
      else state.bensin = n;
    },
    save() {
      // Kendaraan lain tidak ikut disimpan: memuat ulang dimulai dengan jalan kaki di tempat itu.
      Object.assign(state, { x: pl.x, z: pl.z, yaw: pl.yaw, curi: misi.dataCuri(), order: misi.dataAktif(), kejar: misi.dataKejar(), jalanKaki: pl.jalanKaki || !!game.kendaraan?.dipakai, motor: game.pelaku?.dataMotor() ?? null });
      if (pl.perahu) Object.assign(state, game.perahu.posisiSimpan());
      try {
        localStorage.setItem(SAVE, JSON.stringify(state));
      } catch {}
    },
    // Pindah tempat: petak sekitar tujuan dibangun dulu sebelum jalan.
    teleport(x, z) {
      const near = peta.nearest(x, z, 200, (c) => c > 0) || peta.snap(x, z);
      pl.x = near.x;
      pl.z = near.z;
      pl.yaw = near.yaw ?? pl.yaw;
      pl.v = 0;
      pl.y = dunia.y(pl.x, pl.z);
      pl.padat = peta.densityAt(pl.x, pl.z);
      pl.road = peta.nearest(pl.x, pl.z, 10);
      if (pl.road) pl.kondisiJalan = kondisi(pl.road.id, pl.road.along, pl.road.cls, pl.road.unpaved);
      dunia.update(pl.x, pl.z, 25);
      game.segarkan?.();
    },
  };
  const misi = (game.misi = new Misi(game));
  game.weather = weather;
  const warga = (game.warga = new Warga(game));
  const audio = new Audio();
  for (const jenis of ['keydown', 'pointerdown']) addEventListener(jenis, () => audio.unlock());
  addEventListener('visibilitychange', () => audio.ctx && (document.hidden ? audio.ctx.suspend() : audio.ctx.resume()));
  // Dialog bersuara dan kamera yang sama dengan mode cerita.
  const voice = (game.voice = new Voice(audio));
  const ui = new UI(audio, voice);
  game.audio = audio;
  const bensin = (game.bensin = new Bensin(game, ui));
  const pelaku = (game.pelaku = new Pelaku(game, scene));
  const obrolan = (game.obrolan = new Obrolan(game, ui));
  const usaha = (game.usaha = new Usaha(game, ui));
  const kendaraan = (game.kendaraan = new Kendaraan(game, ui));
  Object.assign(game, { renderer, camera });
  const perahu = (game.perahu = new Perahu(game, ui));
  const cerita = (game.cerita = new Cerita(game, ui));
  const jalanan = (game.jalanan = new Jalanan(game, ui));
  // Keterangan dan rute di layar: pencarian motor, lalu cerita yang sedang dikerjakan, lalu order.
  game.bebas = () => !misi.aktif && !misi.curi && !misi.kejar && !game.kendaraan?.kejar && cerita.run?.quest.type !== 'delivery';
  game.info = () => (!misi.curi && !misi.aktif && game.hiburan.info()) || (!misi.curi && (cerita.run || !misi.aktif) && cerita.info()) || misi.info();
  ui.playerName = pelaku.profil.character.name || 'Kamu';
  const rig = (game.rig = new CameraRig(camera, { ground: (x, z) => dunia.y(x, z) }));
  rig.yaw = pl.yaw;
  // Musik kendaraan, berteduh, dan hajatan dari mode cerita.
  const hiburan = (game.hiburan = new Hiburan(game, ui));
  const lampu = (game.lampu = new Lampu(game));
  state.settings = { kualitas: 'otomatis', level: 'menengah', begal: true, sfx: true, voice: true, ...state.settings };

  // ---------- Grafis ----------
  // 'otomatis' mengikuti kecepatan gambar: ketajaman turun kalau berat dan naik lagi kalau ringan.
  let ratio = Math.min(devicePixelRatio, KUALITAS.otomatis.ratio), emaDt = 1 / 60, jedaRatio = 4;
  const pasangRatio = (r) => {
    ratio = r;
    renderer.setPixelRatio(r);
    renderer.setSize(innerWidth, innerHeight, false);
  };
  function terapkan() {
    const s = state.settings, q = KUALITAS[s.kualitas] || KUALITAS.otomatis;
    pasangRatio(Math.min(devicePixelRatio, q.ratio));
    sky.sun.castShadow = q.bayangan;
    dunia.lodDekat = q.lod;
    dunia.lodAt = null;
    audio.setMusic(s.music);
    audio.setSfx(s.sfx);
    voice.setEnabled(s.voice);
    ui.autoNext = true;
  }
  function sesuaikanRatio(dtMentah, dt) {
    emaDt += (Math.min(dtMentah, 0.1) - emaDt) * 0.04;
    if (state.settings.kualitas !== 'otomatis' || document.hidden || (jedaRatio -= dt) > 0) return;
    const maks = Math.min(devicePixelRatio, KUALITAS.otomatis.ratio);
    if (emaDt > 0.024 && ratio > 0.8) (pasangRatio(Math.max(0.8, ratio - 0.15)), (jedaRatio = 2.5));
    else if (emaDt < 0.0185 && ratio < maks) (pasangRatio(Math.min(maks, ratio + 0.1)), (jedaRatio = 8));
  }

  // ---------- Lalu lintas (lajur kiri) ----------
  // Seperti jalanan Lampung: sebagian besar motor, lalu angkot/mobil, truk, dan bus.
  const warnaMotor = [0x2563c9, 0x1f8a5b, 0x23252b, 0xc8322b, 0xe9e6dc, 0x7b4fa8];
  function pemotor(i) {
    const g = new THREE.Group();
    const orang = (z, shirt) => {
      const p = person({ shirt, hat: i % 7 === 3 && z < -0.4 ? 'kerudung' : 'helm' });
      p.position.set(0, 0.24, z);
      sit(p);
      g.add(p);
    };
    g.add(motorbike(warnaMotor[i % warnaMotor.length], { extra: i % 5 === 1 ? 'boks' : i % 5 === 4 ? 'keranjang' : 'standar' }));
    orang(-0.2, [0x3a4a5a, 0xd9412f, 0x2f6b45, 0x24262c][i % 4]);
    if (i % 3 === 0) orang(-0.56, [0xe2688a, 0xe9a23b, 0x2f7fd0][i % 3]); // berboncengan
    return bake(g);
  }
  const besar = [
    () => angkot(0xf0a92a), () => truck('singkong', 0xe0a81c), () => angkot(0xd9dce0), () => bus(0x2f6bc4),
    () => angkot(0x2a9d8f), () => truck('pisang', 0xc8322b), () => angkot(0x23252b), () => angkot(0xb8261f),
  ];
  const lalu = Array.from({ length: MAKS_KENDARAAN }, (_, i) => {
    const motor = i % 5 !== 0 && i % 5 !== 3;
    const jenis = motor ? -1 : Math.floor(i / 5) * 2 + (i % 5 === 3 ? 1 : 0);
    const mesh = motor ? pemotor(i) : besar[jenis % besar.length]();
    mesh.visible = false;
    scene.add(mesh);
    const panjang = jenis % besar.length === 1 || jenis % besar.length === 3 || jenis % besar.length === 5;
    const [halfW, halfL] = motor ? [0.4, 1] : panjang ? [1.2, 3.6] : [0.95, 2.1];
    return { mesh, jenis: jenisLalu(jenis), road: null, kini: null, asal: null, nanti: null, u: 0, speed: 0, v: 0, wait: 0, motor, besar: panjang, halfW, halfL, macet: 0 };
  });
  const lepas = (car) => {
    car.road = null;
    car.mesh.visible = false;
    car.wait = 0.5 + Math.random();
  };
  Object.assign(game, { lalu, lepas });
  function spawn(car, dekat) {
    // Separuhnya dicari searah jalan pemain (depan), supaya arus terlihat. Sudut diukur dari sumbu X.
    const sudut = Math.random() < 0.5 ? Math.PI / 2 - pl.yaw + (Math.random() - 0.5) * 0.4 : Math.random() * Math.PI * 2, jauh = dekat ? 22 + Math.random() * 170 : 90 + Math.random() * 180;
    const paling = kelasPaling(car);
    const near = peta.nearest(pl.x + Math.cos(sudut) * jauh, pl.z + Math.sin(sudut) * jauh, 40, (c) => c >= 1 && c <= paling);
    if (!near || Math.hypot(near.x - pl.x, near.z - pl.z) < (dekat ? 20 : 90)) return;
    if (lalu.some((o) => o !== car && o.road !== null && Math.hypot(o.mesh.position.x - near.x, o.mesh.position.z - near.z) < 12)) return;
    const speed = near.cls >= 5 ? 4 + Math.random() * 3 : 7 + Math.random() * (car.motor ? 7 : 5);
    const kini = { road: near.id, k: near.k, dir: Math.random() < 0.5 ? 1 : -1 };
    Object.assign(car, { road: near.id, kini, asal: null, nanti: arahBerikut(car, kini), u: 0, speed, v: speed, macet: 0 });
    car.mesh.visible = true;
    const pos = jalur(car);
    car.mesh.rotation.set(0, pos.yaw, 0, 'YXZ');
    car.mesh.position.set(pos.x, dunia.y(pos.x, pos.z) + 0.2, pos.z);
  }
  // Motor masuk sampai jalan lingkungan, mobil sampai jalan desa, truk dan bus hanya jalan besar.
  const kelasPaling = (car) => (car.motor ? 6 : car.besar ? 3 : 4);
  const arahBerikut = (car, kini) => pilihArah(peta.roads, kini, sambungan(peta, kini, PETAK), kelasPaling(car), Math.random());
  const geserLajur = (car, potong) => lajur(KELAS[peta.roads[potong.road].cls].half, car.halfW);
  const jalur = (car) => posisiJalur({
    lalu: car.asal && ujung(peta.roads, car.asal), geserLalu: car.asal ? geserLajur(car, car.asal) : 0,
    kini: ujung(peta.roads, car.kini), geser: geserLajur(car, car.kini),
    depan: car.nanti && ujung(peta.roads, car.nanti), geserDepan: car.nanti ? geserLajur(car, car.nanti) : 0,
    u: car.u,
  });
  let isiPenuh = true;
  function updateTrafficSemua(dt) {
    const target = jumlahKendaraan(ramaiJalan(pl.padat ?? 0, pl.road?.cls), state.jam);
    let aktif = lalu.reduce((n, c) => n + (c.road !== null), 0);
    for (const [i, car] of lalu.entries()) {
      if (car.road !== null || aktif >= target) continue;
      if (isiPenuh) for (let n = 0; n < 12 && car.road === null; n++) spawn(car, true);
      else if ((car.wait -= dt) <= 0) (spawn(car, false), (car.wait = 0.4 + (i % 5) * 0.1));
      if (car.road !== null) aktif++;
    }
    isiPenuh = false;
    updateTraffic(dt);
  }
  function updateTraffic(dt) {
    const badan = kendaraan.dipakai?.spec;
    const panjangKu = badan ? badan.halfL : 1, lebarKu = badan ? badan.radius : 0.35;
    for (const car of lalu) {
      if (car.road === null) continue;
      const road = peta.roads[car.road];
      const kini = ujung(peta.roads, car.kini);
      const state2 = kondisi(car.road, 0, road.cls, road.unpaved);
      // Pengemudi lain mengerem kalau pemain ada tepat di depannya.
      const facing = car.mesh.rotation.y;
      const dxp = pl.x - car.mesh.position.x, dzp = pl.z - car.mesh.position.z;
      const depan = dxp * Math.sin(facing) + dzp * Math.cos(facing), samping = Math.abs(dxp * Math.cos(facing) - dzp * Math.sin(facing));
      let target = lajuAman(car.speed * (state2 >= RUSAK ? 0.6 : 1), depan - car.halfL - (panjangKu - 1), samping - car.halfW - (lebarKu - 0.35));
      // Antre di belakang kendaraan lain yang searah.
      for (const o of lalu) {
        if (o === car || o.road === null || Math.cos(o.mesh.rotation.y - facing) < 0.5) continue;
        const ox = o.mesh.position.x - car.mesh.position.x, oz = o.mesh.position.z - car.mesh.position.z;
        const maju = ox * Math.sin(facing) + oz * Math.cos(facing);
        if (maju > 0.3) target = Math.min(target, lajuAman(car.speed, maju - car.halfL - o.halfL, Math.abs(ox * Math.cos(facing) - oz * Math.sin(facing)) - car.halfW - o.halfW));
      }
      // Berhenti di garis henti saat lampu merah (atau kuning bila masih sempat berhenti).
      target = lampu.batas(car.mesh.position.x, car.mesh.position.z, facing, car.halfL, target);
      // Yang macet terlalu lama dan jauh dari pemain diganti supaya jalan tidak buntu.
      car.macet = car.v < 0.4 ? car.macet + dt : 0;
      if (car.macet > 12 && Math.hypot(dxp, dzp) > 60) {
        lepas(car);
        continue;
      }
      // Melambat sebelum tikungan tajam atau belok di simpang.
      if (car.nanti && kini.len - car.u < 14) target *= 1 - 0.55 * Math.min(1, Math.abs(selisihSudut(ujung(peta.roads, car.nanti).yaw, kini.yaw)) / 1.57);
      car.v = damp(car.v, target, target < car.v ? 5 : 1.2, dt);
      car.u += car.v * dt;
      if (car.u > kini.len) {
        if (!car.nanti) {
          lepas(car); // ujung jalan buntu
          continue;
        }
        car.u -= kini.len;
        car.asal = car.kini;
        car.kini = car.nanti;
        car.road = car.kini.road;
        car.nanti = arahBerikut(car, car.kini);
        car.u = Math.min(car.u, ujung(peta.roads, car.kini).len);
      }
      const { x, z, yaw } = jalur(car);
      const putar = selisihSudut(yaw, car.mesh.rotation.y) / Math.max(dt, 1e-3);
      car.mesh.position.set(x, dunia.y(x, z) + 0.2, z);
      car.mesh.rotation.y = yaw;
      // Motor ikut miring saat menikung.
      if (car.motor) car.mesh.rotation.z = damp(car.mesh.rotation.z, -leanAngle(car.v, clamp(putar, -2, 2)), 8, dt);
      const d = Math.hypot(x - pl.x, z - pl.z);
      if (d > 330) lepas(car);
      else if (d < car.halfL + panjangKu) {
        const kena = bodyContact(pl.x, pl.z, lebarKu, { x, z, yaw, halfL: car.halfL, halfW: car.halfW });
        if (!kena) continue;
        pl.x += kena.nx * (kena.depth + 0.05);
        pl.z += kena.nz * (kena.depth + 0.05);
        // Kerasnya benturan dari selisih gerak ke arah badan kendaraan; serempetan pelan tidak merusak.
        const rvx = Math.sin(pl.yaw) * pl.v - Math.sin(yaw) * car.v, rvz = Math.cos(pl.yaw) * pl.v - Math.cos(yaw) * car.v;
        const keras = Math.max(0, -(rvx * kena.nx + rvz * kena.nz));
        tabrak(keras, 'kendaraan');
        if (keras > 3) pl.v *= 0.35;
        car.v *= 0.5;
      }
    }
  }

  let bumpWait = 0;
  game.tabrak = tabrak;
  function tabrak(keras, apa) {
    const awal = rugiBentur(keras, apa === 'lubang');
    if (!awal || bumpWait > 0 || pl.jalanKaki) return;
    game.jalanan?.kaget(apa, keras);
    if (kendaraan.dipakai) {
      // Kondisi hanya dihitung untuk Si Jalu; kendaraan lain cuma terguncang.
      pelaku.player.joltVel += Math.min(2.4, keras * 0.18);
      bumpWait = apa === 'lubang' ? 2.5 : 1;
      game.benturan += apa === 'lubang' ? 0.5 : 1;
      return hud.shake(keras);
    }
    const rugi = Math.ceil(awal * pelaku.mods.shockMul);
    pelaku.player.joltVel += Math.min(2.4, keras * 0.18);
    bumpWait = apa === 'lubang' ? 2.5 : 1;
    const sebelum = state.kondisi;
    state.kondisi = Math.max(0, state.kondisi - rugi);
    game.benturan += apa === 'lubang' ? 0.5 : 1;
    hud.shake(keras);
    hud.toast(apa === 'lubang' ? `Menghantam lubang! Kondisi motor -${rugi}%` : `Menabrak ${apa}! Kondisi motor -${rugi}%`, 'bad');
    if (sebelum && !state.kondisi) hud.toast('Motor rusak berat. Pelan-pelan ke bengkel (turun F, lalu E), atau tekan B untuk panggil tukang tambal.', 'bad');
  }

  // Dipanggil saat motor mengenai pejalan kaki. Mengembalikan true kalau ada ganti rugi.
  game.senggol = (laju) => {
    const rugi = rugiSenggol(laju);
    pl.v *= 0.15;
    if (!rugi) return false;
    const uang = Math.min(state.uang, rugi.uang), xp = Math.min(state.xp, rugi.xp);
    state.uang -= uang;
    state.xp -= xp;
    game.benturan += 2;
    hud.shake(laju);
    audio.play('badan');
    hud.toast(`Kamu menyenggol warga! Bantu biaya berobat -Rp${uang.toLocaleString('id-ID')}, -${xp} XP.`, 'bad');
    return true;
  };

  // Suara: mesin motor, jangkrik malam, laut, dan sesekali ayam serta klakson di keramaian.
  let jedaBunyi = 3;
  function suasana(dt) {
    const gelap = malam(state.jam) ? 1 : 0;
    audio.ambience(pl.perahu ? 'boat' : pl.jalanKaki || kendaraan.dipakai?.kind === 'sepeda' ? 'foot' : 'bike', pl.v, peta.elevation(pl.x, pl.z) < 4, gelap);
    if ((jedaBunyi -= dt) > 0) return;
    jedaBunyi = 2.5 + Math.random() * 5;
    if (warga.ayam.some((h) => h.aktif && Math.hypot(h.x - pl.x, h.z - pl.z) < 30)) {
      for (let i = 0; i < 3; i++) audio.tone(720 + Math.random() * 120, 0.07, { type: 'square', vol: 0.03, at: audio.ctx ? audio.ctx.currentTime + i * 0.11 : 0, to: 460 });
    } else if (pl.padat >= 2 && lalu.some((c) => c.road !== null && Math.hypot(c.mesh.position.x - pl.x, c.mesh.position.z - pl.z) < 60)) audio.play('horn');
  }

  function drive(dt) {
    if (pl.perahu) return perahu.kemudi(dt, input);
    const axis = input.axis();
    const near = peta.nearest(pl.x, pl.z, 25);
    const onRoad = near && near.d <= KELAS[near.cls].half + 0.8;
    pl.road = onRoad ? near : null;
    const state2 = onRoad ? kondisi(near.id, near.along, near.cls, near.unpaved) : null;
    pl.kondisiJalan = state2;
    const sea = peta.elevation(pl.x, pl.z) <= 0;
    pl.alas = sea ? 'air' : !onRoad ? 'rumput' : state2 === TANAH ? 'tanah' : state2 === RUSAK ? 'rusak' : 'aspal';
    pelaku.selaraskan();
    const mods = pelaku.mods;
    if (pl.jalanKaki) {
      // Jalan kaki memakai gerak mode cerita.
      const [lx, lz] = [pl.x, pl.z];
      pelaku.jalanKaki(dt, input, rig.yaw, weather.wet);
      if (peta.elevation(pl.x, pl.z) < -2) (pl.x = lx), (pl.z = lz), (pl.v = 0);
      pl.padat = peta.densityAt(pl.x, pl.z);
      return;
    }
    const dasar = surfaceAt(pl.alas, weather.wet); // jalan basah lebih licin
    const surface = { ...dasar, mu: dasar.mu * mods.gripMul };
    const tenaga = pelaku.player.boost > 0 ? 1.3 : 1; // bekal dan jajanan
    pelaku.player.boost = Math.max(0, pelaku.player.boost - dt);
    const throttle = axis.y;
    // Kendaraan lain memakai spesifikasinya sendiri dari mode cerita; Si Jalu tetap seperti semula.
    const lain = kendaraan.dipakai;
    const badan = lain ? lain.spec : VEHICLES.motor;
    const power = (state.motorBekas ? 0.7 : 1) * (state.kondisi < 25 ? 0.4 : 1);
    const spec = lain ? badan : { ...MOTOR, power: MOTOR.power * power, launch: MOTOR.launch * Math.max(0.6, power), coast: 0.8 };
    const mogok = badan.fuel > 0 && game.tangki <= 0;
    const gas = input.down('ShiftLeft', 'ShiftRight') ? (lain ? 1.25 : 1.6) : 1;
    const grade = (dunia.y(pl.x + Math.sin(pl.yaw) * 6, pl.z + Math.cos(pl.yaw) * 6) - dunia.y(pl.x, pl.z)) / 6;
    // Bensin habis: mesin mati, motor didorong pelan seperti di mode cerita.
    pl.v = mogok ? damp(pl.v, throttle * 1.6, 2, dt) : driveStep(pl.v, dt, { pedal: throttle, surface, grade, boost: gas * mods.motorBoostMul * tenaga, handbrake: input.down('Space'), spec });
    if (!lain && state.kondisi <= 0) pl.v = clamp(pl.v, -1.5, 4);
    // Tanpa gas, motor yang sudah pelan ditahan kaki pengendara (tidak merayap di tanjakan).
    if (!axis.y && Math.abs(pl.v) < 1.5) pl.v = 0;
    pl.steer = damp(pl.steer || 0, axis.x, axis.x ? 6.5 : 9, dt);
    const rem = input.down('Space');
    const turn = cornering(pl.v, pl.steer, surface, tingkat(state.settings).assist, rem && Math.abs(pl.v) > 4, badan.turnRadius, badan.maxYaw);
    pl.yaw -= turn.yaw * dt;
    pl.belok = turn.yaw;
    pl.lean = damp(pl.lean, leanAngle(pl.v, turn.yaw), 9, dt);
    const ox = pl.x, oz = pl.z;
    pl.x += Math.sin(pl.yaw) * pl.v * dt;
    pl.z += Math.cos(pl.yaw) * pl.v * dt;
    if (peta.elevation(pl.x, pl.z) < -2) (pl.x = ox), (pl.z = oz), (pl.v = 0);
    for (const s of dunia.penghalang(pl.x, pl.z)) {
      if (s.lewat) continue;
      const dx = pl.x - s.x, dz = pl.z - s.z, d = Math.hypot(dx, dz), min = s.r + (lain ? badan.radius : 0.4);
      if (d >= min || d < 0.01) continue;
      // Bangunan yang tepat di jalan sempit tidak boleh menutup jalan.
      if (pl.road && pl.road.d < KELAS[pl.road.cls].half) continue;
      pl.x = s.x + (dx / d) * min;
      pl.z = s.z + (dz / d) * min;
      tabrak(Math.abs(pl.v), 'bangunan');
      pl.v *= 0.2;
    }
    for (const chunk of dunia.around(pl.x, pl.z)) {
      if (Math.abs(pl.v) > 8)
        for (const h of chunk.holes)
          if (Math.hypot(h.x - pl.x, h.z - pl.z) < h.r + 0.1) {
            tabrak(Math.abs(pl.v), 'lubang');
            pl.v *= 0.88;
          }
    }
    const moved = Math.hypot(pl.x - ox, pl.z - oz);
    state.tempuh += moved;
    game.tangki = Math.max(0, game.tangki - (moved / TANGKI_METER) * 100 * mods.fuelUseMul * tingkat(state.settings).fuelUse * badan.fuel);
    pl.y = damp(pl.y, dunia.y(pl.x, pl.z) + (onRoad ? 0.22 : 0), 14, dt);
    pl.padat = peta.densityAt(pl.x, pl.z);
  }

  const sekitar = () => dunia.around(pl.x, pl.z).flatMap((chunk) => chunk.services);

  function actions() {
    if (pl.perahu) return perahu.aksi();
    // Satu tombol satu aksi: urusan misi didahulukan, lalu cerita.
    const list = [...misi.actions(), ...cerita.aksi(), ...perahu.aksi(), ...jalanan.aksi()];
    const mampir = hiburan.aksiHajatan();
    if (mampir) list.push(mampir);
    const lainF = kendaraan.aksiF();
    if (lainF) list.push(...lainF);
    else {
      const motorF = pelaku.aksiF();
      if (motorF) list.push(motorF);
    }
    const ngobrol = obrolan.aksi();
    if (ngobrol) list.push(ngobrol);
    const isi = bensin.aksi(sekitar());
    if (isi) list.push(isi);
    // Berteduh paling akhir: tombol E dipakai urusan lain dulu.
    const neduh = hiburan.aksiTeduh();
    if (neduh) list.push(neduh);
    return list.filter(([key], i) => list.findIndex((a) => a[0] === key) === i);
  }

  const jeda = (game.jeda = new Jeda(game, ui, {
    terapkan,
    bukaStudio: () => bukaStudio(),
    bukaBantuan: () => (ui.close(), hud.toggle('aturan')),
  }));
  terapkan();

  // ---------- Studio karakter & Si Jalu, sama dengan mode cerita ----------
  function bukaStudio() {
    const simpan = () => {
      simpanKarakter(state, pelaku.profil);
      game.save();
    };
    const studio = buildCustomizer({
      state: pelaku.profil,
      onApply: (char, { silent = false } = {}) => {
        pelaku.pakai(char);
        ui.playerName = pelaku.profil.character.name || 'Kamu';
        simpan();
        if (!silent) {
          audio.play('ok');
          hud.toast(`Karakter "${ui.playerName}" & Si Jalu diperbarui!`, 'good');
        }
      },
      onWardrobeChange: simpan,
      onClose: () => ui.close(),
    });
    ui.open(ui.panel('Studio Karakter & Si Jalu', studio.node, { wide: true }), {
      onKey: (c) => (c === 'Escape' || c === 'KeyC') && ui.close(),
      onClose: () => studio.dispose(),
    });
  }

  // ---------- Langit, cuaca, dan efek: sistem yang sama dengan mode cerita ----------
  const JARAK_KABUT = 3800;
  const URUTAN_CUACA = ['otomatis', 'cerah', 'mendung', 'gerimis', 'hujan', 'kabut'];
  const aturCuaca = (mode) => {
    weather.mode = state.cuaca = mode;
    weather.snap();
  };
  // Orang, kendaraan, dan benda lepas hanya membuang bayangan kalau dekat pemain: setiap bayangan menggambar ulang modelnya.
  let jedaBayangan = 0;
  function bayanganDekat(dt) {
    if ((jedaBayangan -= dt) > 0) return;
    jedaBayangan = 0.3;
    const petak = new Set([...dunia.chunks.values()].map((c) => c.group));
    for (const o of scene.children) {
      if (!o.isGroup || petak.has(o) || Math.abs(o.position.x) + Math.abs(o.position.z) < 1) continue;
      const dekat = Math.hypot(o.position.x - pl.x, o.position.z - pl.z) < 45;
      if (o.userData.bayangDekat === dekat) continue;
      o.userData.bayangDekat = dekat;
      o.traverse((m) => {
        if (!m.isMesh) return;
        m.userData.bayangAsli ??= m.castShadow;
        m.castShadow = dekat && m.userData.bayangAsli;
      });
    }
  }
  let waktu = 0;
  function atmosfer(dt) {
    waktu += dt;
    const elev = peta.elevation(pl.x, pl.z);
    sky.update(state.jam, { x: pl.x, y: pl.y, z: pl.z });
    weather.update(dt, {
      camera, scene, hour: state.jam, baseFog: JARAK_KABUT, running: !hud.open,
      player: { pos: { x: pl.x, y: pl.y, z: pl.z }, heading: pl.yaw, mode: pl.perahu ? 'boat' : pl.jalanKaki ? 'foot' : 'motor' },
      // Dataran tinggi (Liwa dan Bukit Barisan) lebih sering berkabut pagi.
      local: { climate: null, hills: clamp((elev - 350) / 300, 0, 1) },
      sheltered: !!hiburan.shelter,
      onThunder: () => audio.play('thunder'),
    });
    // Medan di sini berbukit tinggi: kubah langit dan bintang mengikuti ketinggian kamera.
    sky.dome.position.y = sky.stars.position.y = camera.position.y;
    updateEnvironment(waktu, dt, sky, weather);
    glowMat.color.set(sky.night > 0.5 || weather.rain > 0.6 ? 0xffd98a : 0x8fb4c4);
    pelaku.ponco(hiburan.shelter ? 0 : weather.rain);
    audio.rain(weather.rain, !!hiburan.shelter);
    dunia.shadows(pl.x, pl.z);
    bayanganDekat(dt);

    // Cipratan, debu, dan asap dari roda motor serta kendaraan di dekatnya.
    const bawah = { wet: weather.wet, dry: 0.5 };
    if (!pl.jalanKaki && !hud.open) {
      const badan = pelaku.player.spec;
      const dasar = { x: pl.x, y: pl.y, z: pl.z, heading: pl.yaw, speed: pl.v, halfL: badan.halfL, halfW: badan.halfW, surface: pl.alas || 'aspal', ...bawah };
      effects.wheels('pemain', dasar, dt);
      if (badan.fuel && game.tangki > 0) effects.smoke('asapPemain', { ...dasar, kind: badan.closed ? 'mobil' : 'motor', throttle: input.axis().y > 0 ? 1 : 0 }, dt);
    }
    for (const car of lalu) {
      const p = car.mesh.position;
      if (car.road === null || Math.abs(p.x - pl.x) > 45 || Math.abs(p.z - pl.z) > 45) continue;
      const jalanIni = peta.roads[car.road];
      const keadaan = { x: p.x, y: p.y - 0.18, z: p.z, heading: car.mesh.rotation.y, speed: car.v, halfL: car.halfL, halfW: car.halfW, surface: jalanIni.unpaved ? 'tanah' : 'aspal', ...bawah };
      effects.wheels(car, keadaan, dt, 0.5);
      effects.smoke(car.mesh, { ...keadaan, kind: car.besar ? 'truk' : car.motor ? 'motor' : 'mobil', throttle: car.v > 0.5 ? 0.4 : 0 }, dt);
    }
    effects.update(dt, (x, z) => dunia.y(x, z), renderer.domElement.height, camera.fov, 1 - sky.night * 0.65);
  }

  // Setelah pindah tempat, kendaraan dan warga langsung diisi lagi di sekitar pemain.
  game.segarkanLain = () => {
    lalu.forEach(lepas);
    isiPenuh = true;
    bensin.reset();
    usaha.segarkan();
    kendaraan.segarkan();
    cerita.segarkan();
    jalanan.segarkan();
    rig.yaw = pl.yaw;
    rig.snap = true;
    warga.reset();
  };
  game.segarkan = () => {
    perahu.reset();
    pelaku.taruh();
    game.segarkanLain();
  };
  game.teleport(pl.x, pl.z);
  loading.remove();
  document.querySelector('#hud').hidden = false;
  if (!saved) hud.mulai(game, true);

  let last = performance.now(), saveWait = 8, jedaHud = 0, mulut = null;
  // Satu langkah permainan tanpa menggambar, supaya bisa diuji lebih cepat dari waktu nyata.
  function step(dt) {
    if (ui.busy || obrolan.sibuk) {
      for (const code of [...input.pressed]) if (ui.busy) ui.key(code);
      pl.v = 0;
      pelaku.player.speed = 0;
      hud.prompt([]);
      bensin.update(dt);
      pelaku.ikut();
      usaha.update(dt);
      cerita.gerakPesta(dt);
      hiburan.update(dt);
      dunia.update(pl.x, pl.z, 1);
      atmosfer(dt);
      return;
    }
    if (input.hit('KeyH')) hud.toggle('aturan');
    if (input.hit('KeyM')) hud.toggle('peta', game);
    if (input.hit('KeyJ')) hud.toggle('order', game);
    if (input.hit('KeyG')) hud.toggle('mulai', game);
    if (input.hit('Escape')) hud.open ? hud.close() : jeda.buka();
    if (input.hit('KeyL') && !hud.open) jeda.pustaka();
    if (!hud.open) {
      bumpWait -= dt;
      state.jam = (state.jam + dt / 60) % 24; // satu jam game = satu menit nyata
      if (input.hit('KeyT')) state.jam = malam(state.jam) ? 7 : state.jam >= 16 ? 21 : 17.5;
      drive(dt);
      lampu.update(dt);
      updateTrafficSemua(dt);
      warga.update(dt);
      if (input.hit('KeyK') && !pl.jalanKaki) {
        audio.play(pelaku.player.spec.horn);
        warga.klakson();
        jalanan.klakson();
      }
      if (input.hit('KeyN')) {
        audio.setSfx(!audio.sfxOn);
        hud.toast(audio.sfxOn ? 'Suara menyala.' : 'Suara dimatikan.');
      }
      suasana(dt);
      misi.update(dt);
      kendaraan.update(dt);
      perahu.update(dt);
      cerita.update(dt);
      jalanan.update(dt);
      // U berteduh seperti mode cerita; di laut U kembali ke dermaga. Z kembali ke jalan.
      if (input.hit('KeyU')) pl.perahu ? perahu.pulang() : hiburan.openShelterMenu();
      if (input.hit('KeyZ') && !pl.perahu) game.teleport(pl.x, pl.z);
      if (input.hit('KeyV')) hiburan.bukaMusik();
      if (input.hit('KeyX')) hiburan.gantiLagu();
      bensin.update(dt);
      bensin.periksa();
      pelaku.ikut();
      usaha.update(dt);
      if (input.hit('KeyP') && !cerita.foto()) misi.foto();
      if (input.hit('KeyB') && !pl.jalanKaki && pelaku.player.spec.fuel && game.tangki <= 2) bensin.antar();
      else if (input.hit('KeyB') && !pl.jalanKaki && !kendaraan.dipakai && state.kondisi < 96) usaha.tambal();
      const list = actions();
      hud.prompt(list);
      for (const [key, , run] of list) if (input.hit('Key' + key)) run();
      if ((saveWait -= dt) <= 0) (game.save(), (saveWait = 8));
    }
    hiburan.update(dt);
    if (input.hit('KeyC') && !hud.open) bukaStudio();
    if (input.hit('KeyO')) {
      aturCuaca(URUTAN_CUACA[(URUTAN_CUACA.indexOf(weather.mode) + 1) % URUTAN_CUACA.length]);
      hud.toast(`Cuaca: ${weather.mode === 'otomatis' ? 'berubah-ubah' : weather.label}.`);
    }
    dunia.update(pl.x, pl.z, 1);
    atmosfer(dt);
  }

  function frame(now) {
    const mentah = (now - last) / 1000, dt = Math.min(0.05, mentah);
    last = now;
    sesuaikanRatio(mentah, dt);
    step(dt);

    pelaku.gambar(dt, now / 1000, ui.busy ? 0 : pl.belok || 0);
    hiburan.pose();
    hiburan.hud();
    // Mulut yang sedang bicara ikut bergerak.
    const bicara = voice.who === 'Kamu' ? pelaku.player.model : voice.who ? game.partner : null;
    if (mulut && mulut !== bicara) talkPerson(mulut, 0, now / 1000);
    if (bicara?.userData.mouth) talkPerson(bicara, voice.level(), now / 1000);
    mulut = bicara?.userData.mouth ? bicara : null;

    rig.update(dt, ui.busy ? { dragX: 0, dragY: 0, wheel: 0, down: () => false, axis: () => ({ x: 0, y: 0 }), lastDrag: input.lastDrag } : input, pelaku.player, performance.now() / 1000);

    if ((jedaHud -= dt) <= 0) {
      jedaHud = 0.12;
      const road = pl.road;
      const terdekat = tempat.reduce((a, b) => (Math.hypot(b.x - pl.x, b.z - pl.z) < Math.hypot(a.x - pl.x, a.z - pl.z) ? b : a));
      const jauh = Math.hypot(terdekat.x - pl.x, terdekat.z - pl.z);
      hud.update(game, {
        daerah: jauh < 2500 ? terdekat.nama : `${(jauh / 1000).toFixed(1)} km dari ${terdekat.nama}`,
        jalan: pl.perahu ? 'Di laut' : road ? `${peta.names[road.name] || 'Tanpa nama'}` : 'Di luar jalan',
        kelas: road ? `${KELAS[road.cls].nama} · lebar ±${(KELAS[road.cls].half * 2).toFixed(1)} m · ${NAMA_KONDISI[pl.kondisiJalan]}` : pl.perahu ? 'W/S gas · A/D belok · U kembali ke dermaga' : 'Tekan Z untuk kembali ke jalan',
        lingkungan: `${pl.perahu ? 'Perairan' : NAMA_KEPADATAN[pl.padat]} · ${Math.max(0, Math.round(peta.elevation(pl.x, pl.z)))} m dpl · ${weather.label}`,
        batas: road ? KELAS[road.cls].limit : null,
      });
    }
    renderer.render(scene, camera);
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  addEventListener('pagehide', () => game.save());
  // Dipakai untuk uji coba di server pengembangan.
  if (import.meta.env.DEV) window.jelajah = Object.assign(game, { input, step, lalu, weather, sky, aturCuaca, ui, rig });
}

boot().catch((e) => {
  console.error(e);
  document.querySelector('#loading').textContent = e.message;
});
