// Hajatan kampung Lampung yang hadir bergilir di daerah-daerah tertentu:
// tenda tarub warna-warni, janur kuning, panggung orgen tunggal, menara Sound Horeg,
// lampu kelap-kerlip, tamu joget mengikuti ketukan Remix Lampung, dan interaksi mampir.
import * as THREE from 'three';
import { box, cyl, cone, ball, group, person, animatePerson, sit, bake } from '../world/models.js';
import { label } from '../world/landmarks.js';
import { clamp, rng, angleDamp } from '../core/math.js';
import { clampRep } from './vehicle-rules.js';
import { h } from '../ui/ui.js';
import {
  HAJATAN_LINES,
  HAJATAN_MAX_RANGE,
  isHajatanMusicActive,
  selectDailyHajatans,
  hajatanAudioAt,
  planHajatanSpots,
} from './hajatan-rules.js';
import { isRaining } from './shelter-rules.js';

const BUILD_DIST = 260;
const DRAW_DIST = 220;
const ANIMATE_DIST = 145;

const pick = (list) => list[Math.floor(Math.random() * list.length)];

function disposeObj(root) {
  root.parent?.remove(root);
  root.traverse((o) => {
    if (o.isSprite) {
      o.material?.map?.dispose();
      o.material?.dispose();
    } else if (o.isMesh && o.geometry?.attributes?.color) {
      o.geometry.dispose();
    }
  });
}

// Bangun model 3D satu tempat hajatan: tenda, janur kuning, panggung, Sound Horeg, prasmanan, & lampu.
function buildVenueMesh(venue) {
  const { theme } = venue;
  const root = new THREE.Group();
  const staticPart = new THREE.Group();

  // Alas karpet merah-marun & panggung orgen tunggal di sisi belakang (-Z).
  staticPart.add(
    box(8.8, 0.08, 10.4, 0x5c191a, 0, 0.04, 0),
    box(8.4, 0.09, 10.0, 0x7a2224, 0, 0.05, 0),
    box(6.6, 0.56, 2.8, 0x5a3820, 0, 0.28, -3.5),
    box(6.75, 0.14, 2.92, theme.trim, 0, 0.56, -3.5),
    // Tirai pelaminan / latar panggung + pita tapis emas.
    box(6.4, 3.0, 0.18, theme.roof, 0, 2.05, -4.75),
    box(6.5, 0.28, 0.24, theme.trim, 0, 3.25, -4.72),
    box(6.5, 0.22, 0.24, theme.trim, 0, 1.05, -4.72),
    box(2.2, 2.2, 0.22, theme.cloth, 0, 1.9, -4.68),
  );

  // Tiang besi tenda (6 buah) + rangka atap pelana + rumbai tenda keliling.
  for (const sx of [-4.2, 4.2]) {
    for (const sz of [-4.6, 0, 4.6]) {
      staticPart.add(cyl(0.08, 0.09, 3.7, 0xd4d8de, sx, 1.85, sz, 6));
    }
  }
  // Atap tenda miring dua sisi + rumbai warna-warni.
  const leftRoof = box(4.9, 0.14, 10.2, theme.roof, -2.25, 4.1, 0);
  leftRoof.rotation.z = 0.24;
  const rightRoof = box(4.9, 0.14, 10.2, theme.roof, 2.25, 4.1, 0);
  rightRoof.rotation.z = -0.24;
  staticPart.add(
    leftRoof,
    rightRoof,
    box(0.28, 0.26, 10.3, theme.trim, 0, 4.68, 0),
    // Rumbai depan, belakang, kiri, kanan
    box(8.8, 0.45, 0.12, theme.trim, 0, 3.45, 4.7),
    box(8.8, 0.22, 0.14, theme.roof, 0, 3.66, 4.7),
    box(8.8, 0.45, 0.12, theme.trim, 0, 3.45, -4.7),
    box(0.12, 0.45, 9.6, theme.trim, -4.3, 3.45, 0),
    box(0.12, 0.45, 9.6, theme.trim, 4.3, 3.45, 0),
  );

  // Sepasang Janur Kuning melengkung di pintu masuk (+Z) — penanda hajatan paling ikonik!
  for (const side of [-1, 1]) {
    const jx = side * 4.7;
    const jz = 5.4;
    staticPart.add(cyl(0.06, 0.09, 4.8, 0x6f9436, jx, 2.4, jz, 6));
    for (let k = 0; k < 5; k++) {
      const tip = box(0.24, 0.65, 0.12, k % 2 ? 0xf5d033 : 0xd8ea52, jx - side * (0.25 + k * 0.34), 4.8 + Math.sin(k * 0.55) * 0.5 - k * 0.16, jz);
      tip.rotation.z = side * (0.35 + k * 0.22);
      staticPart.add(tip);
    }
    staticPart.add(ball(0.22, 0xf2b928, jx - side * 1.65, 4.2, jz, 0));
  }

  // Keyboard / Orgen Tunggal di atas panggung + meja mixer.
  staticPart.add(
    box(0.08, 0.9, 0.5, 0x22242a, -0.55, 1.0, -2.55),
    box(0.08, 0.9, 0.5, 0x22242a, 0.55, 1.0, -2.55),
    box(1.5, 0.14, 0.48, 0x1e2026, 0, 1.48, -2.55),
    box(1.36, 0.05, 0.22, 0xf5f5f0, 0, 1.56, -2.44),
    box(0.75, 0.72, 0.5, 0x2b2d35, 1.35, 0.92, -2.65),
    box(0.68, 0.06, 0.42, 0x454a56, 1.35, 1.31, -2.65),
  );

  // Dua Menara Sound Horeg mengapit panggung (box kabinet hitam statis; woofer & LED dibuat terpisah agar berdenyut!).
  for (const sx of [-3.35, 3.35]) {
    staticPart.add(
      box(1.18, 2.65, 0.96, 0x1a1c21, sx, 1.38, -2.3),
      box(1.22, 0.1, 1.0, 0x3a3d45, sx, 0.92, -2.3),
      box(1.22, 0.1, 1.0, 0x3a3d45, sx, 1.82, -2.3),
    );
  }

  // Meja prasmanan di sisi kanan (+X) lengkap dengan nampan lauk & dispenser es buah.
  staticPart.add(
    box(1.1, 0.85, 3.8, theme.cloth, 3.1, 0.46, 1.5),
    box(1.15, 0.12, 3.86, theme.roof, 3.1, 0.86, 1.5),
    box(0.55, 0.16, 0.72, 0xd8dce0, 3.05, 0.98, 0.4),
    box(0.55, 0.16, 0.72, 0xd8dce0, 3.05, 0.98, 1.3),
    box(0.55, 0.16, 0.72, 0xd8dce0, 3.05, 0.98, 2.2),
    cyl(0.22, 0.22, 0.44, 0xff6b8b, 3.05, 1.12, 3.0, 8), // galon es buah
  );

  // Meja penerima tamu & kotak amplop di dekat pintu masuk kiri.
  staticPart.add(
    box(1.1, 0.78, 0.75, theme.cloth, -2.9, 0.42, 3.8),
    box(0.42, 0.42, 0.42, 0xf2b928, -2.9, 1.02, 3.8),
    box(0.24, 0.04, 0.06, 0x24140f, -2.9, 1.24, 3.8),
  );

  // Deretan kursi plastik tamu di sisi kiri.
  for (let i = 0; i < 4; i++) {
    const cz = -0.3 + i * 0.92;
    staticPart.add(
      box(0.52, 0.44, 0.52, i % 2 ? 0xd9412f : 0x2a7ab0, -3.3, 0.24, cz),
      box(0.1, 0.48, 0.52, i % 2 ? 0xd9412f : 0x2a7ab0, -3.52, 0.66, cz),
    );
  }

  root.add(bake(staticPart));

  // Woofer speaker (bergerak/memompa sesuai ketukan bass Remix Lampung!).
  const woofers = [];
  const wooferGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.1, 12);
  wooferGeo.rotateX(Math.PI / 2);
  const wooferMat = new THREE.MeshLambertMaterial({ color: 0x525763, flatShading: true });
  const capGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.13, 10);
  capGeo.rotateX(Math.PI / 2);
  const capMat = new THREE.MeshLambertMaterial({ color: 0xf2b928, flatShading: true });
  for (const sx of [-3.35, 3.35]) {
    for (const wy of [0.55, 1.38, 2.22]) {
      const w = new THREE.Group();
      w.position.set(sx, wy, -1.79);
      w.add(new THREE.Mesh(wooferGeo, wooferMat), new THREE.Mesh(capGeo, capMat));
      root.add(w);
      woofers.push(w);
    }
  }

  // Lampu kelap-kerlip panggung & tenda (6 bola cahaya yang berganti warna mengikuti musik).
  const lights = [];
  const bulbGeo = new THREE.IcosahedronGeometry(0.18, 0);
  const lightCoords = [
    [-2.4, 3.45, -2.1], [0, 3.55, -2.1], [2.4, 3.45, -2.1],
    [-2.5, 3.35, 4.55], [0, 3.45, 4.55], [2.5, 3.35, 4.55],
  ];
  lightCoords.forEach(([lx, ly, lz], i) => {
    const m = new THREE.MeshBasicMaterial({ color: theme.lights[i % theme.lights.length] });
    const bulb = new THREE.Mesh(bulbGeo, m);
    bulb.position.set(lx, ly, lz);
    root.add(bulb);
    lights.push({ mesh: bulb, mat: m, baseIdx: i });
  });

  // Spanduk hajatan proporsional tepat di atas muka tenda.
  const sign = label(theme.banner, { size: 0.36, bg: '#5a1612', fg: '#ffe7a3' });
  sign.position.set(0, 4.95, 4.65);
  root.add(sign);

  // Pemeran di tenda: DJ/Operator Orgen, Tuan Rumah, dan 5 tamu joget/prasmanan.
  const r = rng(venue.seed);
  const actors = [];
  const makeActor = (look, lx, ly, lz, yaw, role) => {
    const mesh = person(look);
    mesh.position.set(lx, ly, lz);
    mesh.rotation.y = yaw;
    root.add(mesh);
    const a = {
      mesh,
      role,
      local: { x: lx, y: ly, z: lz },
      baseYaw: yaw,
      phase: r() * Math.PI * 2,
      sayTimer: 4 + r() * 14,
      p: { look: { scale: look.scale || 1 } },
      bubble: null,
      sitting: false,
    };
    actors.push(a);
    return a;
  };

  // Operator Orgen / DJ
  makeActor(
    { shirt: 0x222630, accent: 0xf2b928, pants: 0x1e222a, hat: 'topi', eyewear: 'hitam', outfitStyle: 'jaket' },
    0, 0.56, -3.15, 0, 'dj',
  );
  // Tuan Rumah di pintu masuk
  makeActor(
    { shirt: 0x9c2220, accent: 0xf2b928, pants: 0x2b241d, hat: 'peci', outfitStyle: 'tapis', sarong: 0x6f1420 },
    -1.65, 0.08, 4.15, 0.25, 'host',
  );
  // 4 tamu joget di tengah tenda
  const dancerLooks = [
    { shirt: 0x2a9d8f, accent: 0xf2b928, pants: 0x243042, outfitStyle: 'batik', hat: 'peci' },
    { shirt: 0xd9412f, accent: 0xffd23f, pants: 0x3b2638, outfitStyle: 'kebaya', hat: 'kerudung', hatColor: 0xb8231a },
    { shirt: 0x3b6fd4, accent: 0xf4f1e6, pants: 0x20242c, outfitStyle: 'kemeja', hairStyle: 'belah' },
    { shirt: 0xe89820, accent: 0x7a1f1f, pants: 0x2e2a24, outfitStyle: 'tapis', hat: 'kerudung', hatColor: 0x7a2f6b },
  ];
  const dancerSpots = [[-1.3, -0.4], [1.2, -0.3], [-0.5, 1.35], [1.35, 1.55]];
  dancerSpots.forEach(([dx, dz], i) => {
    makeActor(dancerLooks[i], dx, 0.08, dz, Math.atan2(-dx, -2.6 - dz), 'dancer');
  });
  // 1 tamu duduk di kursi
  const sitter = makeActor(
    { shirt: 0x6f4e37, pants: 0x2f3b52, hat: 'peci', outfitStyle: 'kemeja', hair: 0xbab6ae },
    -3.15, 0.02, 0.62, Math.PI / 2, 'guest',
  );
  sitter.sitting = true;

  // Kolider padat (tiang, sound tower, meja prasmanan, panggung belakang).
  const localSolids = [
    [-4.2, -4.6, 0.35, 'besi'], [4.2, -4.6, 0.35, 'besi'],
    [-4.2, 0, 0.35, 'besi'], [4.2, 0, 0.35, 'besi'],
    [-4.2, 4.6, 0.35, 'besi'], [4.2, 4.6, 0.35, 'besi'],
    [-3.35, -2.3, 0.78, 'kayu'], [3.35, -2.3, 0.78, 'kayu'],
    [3.1, 0.4, 0.75, 'kayu'], [3.1, 1.6, 0.75, 'kayu'], [3.1, 2.8, 0.75, 'kayu'],
    [-2.9, 3.8, 0.65, 'kayu'],
    [-2.0, -4.5, 1.1, 'kayu'], [0, -4.5, 1.1, 'kayu'], [2.0, -4.5, 1.1, 'kayu'],
  ];

  root.position.set(venue.x, venue.y, venue.z);
  root.rotation.y = venue.rot;
  return { root, woofers, lights, actors, localSolids };
}

export class Hajatan {
  constructor(game) {
    this.game = game;
    this.world = game.world;
    this.scene = game.scene;
    // Peta lain (Jelajah 1:1) boleh membawa pencari tapaknya sendiri.
    this.spots = game.hajatanSpots || planHajatanSpots(this.world.terrain, this.world.blockers, this.world.settlement.items);
    this.venues = [];
    this.lastHour = game.state.hour;
    this.activeDay = null;
    this.nearest = null;
    this.playerDance = null; // { timer, venue } saat pemain ikut joget
    this.announced = new Set();
    this.visitedToday = new Map(); // id -> { ate, danced, donated }
    this.syncDay(true);
  }

  // Pastikan daftar hajatan aktif sesuai hari di game (berubah saat berganti hari).
  syncDay(force = false) {
    const state = this.game.state;
    state.day ??= 0;
    state.hajatanSeed ??= 412;
    if (!force && this.activeDay === state.day) return;
    this.clearVenues();
    this.activeDay = state.day;
    this.announced.clear();
    this.visitedToday.clear();
    const list = this.pilihHari(state.day, state.hajatanSeed);
    this.venues = list
      .map((entry, i) => {
        const spot = this.spots.get(entry.id);
        if (!spot) return null;
        return {
          ...entry,
          x: spot.x,
          z: spot.z,
          y: spot.y,
          rot: spot.rot,
          seed: 9001 + state.day * 97 + i * 31,
          built: null,
          boostTimer: 0,
        };
      })
      .filter(Boolean);
    // Kosongkan pepohonan & semak di tapak hajatan aktif supaya tenda tidak tertembus pohon.
    for (const v of this.venues) {
      this.world.blockers.push({ x: v.x, z: v.z, r: 10.5, hajatan: true });
      this.refreshSceneryAround(v.x, v.z);
    }
  }

  pilihHari(day, seed) {
    return selectDailyHajatans(day, seed, 4);
  }

  refreshSceneryAround(x, z) {
    const sc = this.world.scenery;
    if (!sc?.tiles) return;
    const ti = Math.floor(x / 160), tj = Math.floor(z / 160);
    for (let a = ti - 1; a <= ti + 1; a++) {
      for (let b = tj - 1; b <= tj + 1; b++) {
        const key = `${a},${b}`;
        const tile = sc.tiles.get(key);
        if (tile && Math.hypot(tile.cx - x, tile.cz - z) < 130) sc.dropTile(key, tile);
      }
    }
  }

  clearVenues() {
    for (let i = this.world.blockers.length - 1; i >= 0; i--) {
      if (this.world.blockers[i].hajatan) this.world.blockers.splice(i, 1);
    }
    for (const v of this.venues) {
      if (v.built) {
        for (const a of v.built.actors) {
          if (a.proxy) this.game.life?.crowd?.clearBubble(a.proxy);
        }
        this.world.removeSolids(`hajatan-${v.id}`);
        disposeObj(v.built.root);
        v.built = null;
      }
      this.refreshSceneryAround(v.x, v.z);
    }
    this.venues = [];
    this.nearest = null;
    this.game.audio.setHajatan(0, 0, 0);
  }

  ensureBuilt(v) {
    if (v.built) return;
    v.built = buildVenueMesh(v);
    this.scene.add(v.built.root);
    const c = Math.cos(v.rot), s = Math.sin(v.rot);
    const solids = v.built.localSolids.map(([dx, dz, r, m]) => ({
      x: v.x + dx * c + dz * s,
      z: v.z - dx * s + dz * c,
      r,
      m,
    }));
    this.world.addSolids(`hajatan-${v.id}`, solids);
  }

  // Titik depan pintu masuk tenda (dalam koordinat dunia).
  entranceOf(v) {
    const s = Math.sin(v.rot), c = Math.cos(v.rot);
    return { x: v.x + s * 4.4, z: v.z + c * 4.4 };
  }

  // Daftar hajatan hari ini untuk ditampilkan di peta & panel musik.
  activeList() {
    const on = isHajatanMusicActive(this.game.state.hour);
    return this.venues.map((v) => ({
      id: v.id,
      area: v.area,
      label: v.label,
      title: v.theme.title,
      family: v.family,
      x: v.x,
      z: v.z,
      musicActive: on,
    }));
  }

  // Aksi tombol E saat pemain jalan kaki di dekat hajatan.
  action() {
    const pl = this.game.player;
    if (pl.mode !== 'foot') return null;
    for (const v of this.venues) {
      const d = Math.hypot(pl.pos.x - v.x, pl.pos.z - v.z);
      if (d < 8.5) return ['E', `Mampir ke ${v.theme.title} (${v.family})`, () => this.openMenu(v)];
    }
    return null;
  }

  openMenu(v) {
    const g = this.game;
    const active = isHajatanMusicActive(g.state.hour);
    const log = this.visitedToday.get(v.id) || { ate: false, danced: false, donated: false };
    this.visitedToday.set(v.id, log);

    const render = () => {
      const musicNow = g.state.settings.rideMusic === 'remix_lampung';
      const body = h('div', { class: 'hajatan-card' },
        h('p', { class: 'hajatan-sub' }, `${v.family} · ${v.label}`),
        h('p', {}, active
          ? `Tenda ramai dengan alunan Remix Lampung dari panggung orgen tunggal! Di meja prasmanan tersedia ${v.theme.food}.`
          : 'Sudah larut malam, sound system sedang istirahat supaya warga sekitar bisa tidur tenang. Besok pagi jam 07.00 mulai ramai lagi!'),
        h('div', { class: 'menu' },
          h('button', {
            type: 'button',
            class: 'big',
            onclick: () => {
              g.audio.play('ok');
              const secs = Math.round(55 * (g.player.mods?.buffDurationMul ?? 1));
              g.player.boost = Math.max(g.player.boost, secs);
              g.player.jumpBoost = Math.max(g.player.jumpBoost, Math.round(secs * 0.7));
              if (!log.ate) {
                log.ate = true;
                g.ui.toast(`Mantap! Makan ${v.theme.food} gratis — tenaga naik ${secs} detik!`, 'good');
              } else {
                g.ui.toast('Nambah sepiring lagi! Tuan rumah senyum sambil bilang "santuy, masih banyak."', 'good');
              }
              g.ui.close();
            },
          }, log.ate ? 'Makan prasmanan lagi (gratis)' : `Makan prasmanan gratis (${v.theme.food.split(',')[0]})`),
          active && h('button', {
            type: 'button',
            onclick: () => {
              this.startPlayerDance(v, log);
              g.ui.close();
            },
          }, log.danced ? 'Ikut joget Remix Lampung lagi!' : 'Ikut joget Remix Lampung! (+Nama Baik)'),
          active && h('button', {
            type: 'button',
            onclick: () => {
              v.boostTimer = 18;
              g.audio.play('airhorn');
              g.rig.shake = Math.max(g.rig.shake, 0.35);
              g.ui.toast('Operator orgen: "Cek sound! Bass Sound Horeg naik, tarik terus!"', 'good');
              g.ui.close();
            },
          }, 'Minta DJ naikkan bass (Sound Horeg!)'),
          h('button', {
            type: 'button',
            onclick: () => {
              if (log.donated) {
                g.ui.toast('Amplopmu tadi sudah masuk kotak. Terima kasih banyak, Bang!');
                return;
              }
              if (g.state.money < 5000) {
                g.audio.play('fail');
                g.ui.toast('Uang kurang dari Rp5.000. Tidak apa-apa, doa restu saja sudah cukup!');
                return;
              }
              g.state.money -= 5000;
              g.state.rep = clampRep((g.state.rep ?? 50) + 4);
              log.donated = true;
              g.audio.play('coin');
              g.ui.toast('Kasih amplop Rp5.000 — dapat besek berkat & Nama Baik naik!', 'good');
              g.persist();
              render();
            },
          }, log.donated ? 'Sudah kasih amplop (terima kasih!)' : 'Kasih amplop / nyumbang (Rp5.000 · +Nama Baik)'),
          !musicNow && h('button', {
            type: 'button',
            onclick: () => {
              g.setRideMusic('remix_lampung');
              g.audio.online?.kickAll();
              g.audio.play('ok');
              render();
            },
          }, 'Setel Remix Lampung sebagai musik kendaraan'),
          isRaining(g.player.rain) && h('button', {
            type: 'button',
            onclick: () => g.waitForRainClear(),
          }, 'Berteduh di tenda sampai hujan reda (+30 menit)'),
        ),
      );
      g.ui.open(g.ui.panel(v.theme.title, body), {
        onKey: (c) => (c === 'Escape' || c === 'KeyE') && g.ui.close(),
      });
    };

    render();
  }

  startPlayerDance(v, log) {
    const g = this.game;
    this.playerDance = { timer: 6.5, venue: v };
    g.audio.play('airhorn');
    if (!log.danced) {
      log.danced = true;
      g.state.rep = clampRep((g.state.rep ?? 50) + 2);
      g.persist();
      g.ui.toast(`${pick(HAJATAN_LINES.joinDance)} (+Nama Baik)`, 'good');
    } else {
      g.ui.toast(pick(HAJATAN_LINES.joinDance), 'good');
    }
  }

  // Perbarui posisi, animasi joget, lampu kelap-kerlip, dan audio spasial setiap frame.
  update(dt, time) {
    const g = this.game, pl = g.player, p = pl.pos;
    // Deteksi pergantian hari (lewat tengah malam).
    if (this.lastHour > 22 && g.state.hour < 2) {
      g.state.day = (g.state.day || 0) + 1;
      this.syncDay(true);
    }
    this.lastHour = g.state.hour;
    this.syncDay(false);

    const active = isHajatanMusicActive(g.state.hour);
    const beat = g.audio.beatLevel('hajatan');

    let best = null;
    let bestDist = Infinity;

    for (const v of this.venues) {
      v.boostTimer = Math.max(0, v.boostTimer - dt);
      const dx = v.x - p.x, dz = v.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < BUILD_DIST) this.ensureBuilt(v);
      if (v.built) {
        v.built.root.visible = d < DRAW_DIST;
        if (d < ANIMATE_DIST) this.animateVenue(v, dt, time, active, beat);
      }
      if (d < bestDist) {
        bestDist = d;
        best = { venue: v, dx, dz, dist: d };
      }
    }

    // Audio spasial Sound Horeg dari hajatan terdekat.
    if (best && best.dist < HAJATAN_MAX_RANGE && active && !g.festival) {
      const yaw = g.rig.yaw;
      // Vektor kanan kamera: (-cos(yaw), 0, sin(yaw)).
      const rightDot = (best.dx * -Math.cos(yaw) + best.dz * Math.sin(yaw)) / Math.max(1, best.dist);
      const relAngle = Math.asin(clamp(rightDot, -1, 1));
      const { level, pan } = hajatanAudioAt(best.dist, relAngle, true);
      const boost = best.venue.boostTimer > 0 ? 1 : 0;
      g.audio.setHajatan(level, pan, boost, best.venue.seed);
      this.nearest = { venue: best.venue, dist: best.dist, level, active: true };

      // Getaran halus bass Sound Horeg saat sangat dekat & mode boost aktif.
      if (boost && best.dist < 16 && beat > 0.72) {
        g.rig.shake = Math.max(g.rig.shake, 0.08 * (1 - best.dist / 16));
      }

      // Notifikasi sekali per hari saat pengendara mendekati area hajatan.
      if (best.dist < 85 && !this.announced.has(best.venue.id) && !g.ui.busy) {
        this.announced.add(best.venue.id);
        g.ui.toast(`Ada ${best.venue.theme.title} di ${best.venue.label}! Terdengar Remix Lampung — mampir yuk!`, 'fact');
      }
    } else {
      g.audio.setHajatan(0, 0, 0);
      this.nearest = best && best.dist < 60 ? { venue: best.venue, dist: best.dist, level: 0, active } : null;
    }

    // Animasi pemain ikut joget kalau baru memilih "Ikut joget".
    if (this.playerDance) {
      this.playerDance.timer -= dt;
      if (this.playerDance.timer <= 0 || pl.mode !== 'foot' || Math.abs(pl.speed) > 0.6) {
        this.playerDance = null;
      } else {
        this.posePemain(time, beat);
      }
    }
  }

  posePemain(time, beat = this.game.audio.beatLevel('hajatan')) {
    if (!this.playerDance) return;
    const u = this.game.player.model.userData;
    const groove = Math.sin(time * 9.5);
    u.body.position.y = Math.abs(groove) * 0.14 + beat * 0.06;
    u.arms[0].rotation.z = -1.6 + Math.sin(time * 9.5) * 0.55;
    u.arms[1].rotation.z = 1.6 - Math.sin(time * 9.5 + 0.6) * 0.55;
    u.arms[0].rotation.x = -0.5;
    u.arms[1].rotation.x = -0.5;
    u.head.rotation.z = Math.sin(time * 4.75) * 0.16;
  }

  animateVenue(v, dt, time, active, beat) {
    const b = v.built;
    const pulse = active ? beat * (v.boostTimer > 0 ? 1.4 : 1) : 0;

    // Woofer speaker memompa sesuai dentuman bass.
    const wScale = 1 + pulse * 0.18;
    for (const w of b.woofers) {
      w.scale.set(wScale, wScale, 1 + pulse * 0.35);
    }

    // Lampu kelap-kerlip berganti warna mengikuti tempo musik (atau redup hangat di tengah malam).
    const step = Math.floor(time * 4.6);
    const pal = v.theme.lights;
    for (const l of b.lights) {
      if (active) {
        const c = pal[(l.baseIdx + step) % pal.length];
        l.mat.color.setHex(c);
        l.mesh.scale.setScalar(0.85 + pulse * 0.45);
      } else {
        l.mat.color.setHex(0x6b5535);
        l.mesh.scale.setScalar(0.65);
      }
    }

    // Animasi DJ, Tuan Rumah, dan tamu joget.
    const pl = this.game.player;
    const c = Math.cos(v.rot), s = Math.sin(v.rot);
    for (const a of b.actors) {
      a.mesh.visible = active;
      if (!active) continue;
      const u = a.mesh.userData;
      if (a.role === 'dancer') {
        const g = Math.sin(time * 9.2 + a.phase);
        const h = Math.cos(time * 4.6 + a.phase);
        u.body.position.y = Math.abs(g) * 0.11 + pulse * 0.05;
        u.legs[0].rotation.x = g * 0.25;
        u.legs[1].rotation.x = -g * 0.25;
        u.arms[0].rotation.x = -0.65 + g * 0.35;
        u.arms[1].rotation.x = -0.65 - g * 0.35;
        u.arms[0].rotation.z = -0.65 + h * 0.45;
        u.arms[1].rotation.z = 0.65 - h * 0.45;
        u.head.rotation.z = h * 0.14;
        a.mesh.rotation.y = a.baseYaw + h * 0.28;
      } else if (a.role === 'dj') {
        u.body.position.y = pulse * 0.06;
        u.arms[0].rotation.x = -1.05 + Math.sin(time * 12) * 0.22;
        u.arms[1].rotation.x = -1.05 + Math.cos(time * 11) * 0.22;
        u.head.rotation.x = pulse * 0.18;
      } else if (a.role === 'host') {
        animatePerson(a.mesh, dt, 0);
        // Melambai ramah saat pemain lewat dekat.
        const wx = v.x + a.local.x * c + a.local.z * s;
        const wz = v.z - a.local.x * s + a.local.z * c;
        const distP = Math.hypot(pl.pos.x - wx, pl.pos.z - wz);
        if (distP < 16) {
          const toPlayer = Math.atan2(pl.pos.x - wx, pl.pos.z - wz) - v.rot;
          a.mesh.rotation.y = angleDamp(a.mesh.rotation.y, toPlayer, 5, dt);
          u.arms[0].rotation.z = -2.35 + Math.sin(time * 12) * 0.3;
        } else {
          a.mesh.rotation.y = angleDamp(a.mesh.rotation.y, a.baseYaw, 4, dt);
          u.arms[0].rotation.z = 0;
        }
      } else if (a.sitting) {
        sit(a.mesh);
        u.head.rotation.x = pulse * 0.12;
      }

      // Sesekali memunculkan ucapan ceria (tanpa perlu rekaman suara).
      a.sayTimer -= dt;
      if (a.sayTimer <= 0 && !a.bubble && (a.role === 'host' || a.role === 'dancer' || a.role === 'dj')) {
        a.sayTimer = 14 + Math.random() * 18;
        const wx = v.x + a.local.x * c + a.local.z * s;
        const wz = v.z - a.local.x * s + a.local.z * c;
        if (Math.hypot(pl.pos.x - wx, pl.pos.z - wz) < 28) {
          const lines = HAJATAN_LINES[a.role];
          // Crowd.say membaca a.mesh.position dalam koordinat dunia — kita pakai proksi posisi dunia sementara.
          this.sayAt(v, a, pick(lines));
        }
      }
    }
  }

  // Tampilkan gelembung ucapan di atas pemeran hajatan (karena pemeran anak dari root tenda).
  sayAt(v, actor, text) {
    if (actor.proxy) this.game.life.crowd.clearBubble(actor.proxy);
    const c = Math.cos(v.rot), s = Math.sin(v.rot);
    const wx = v.x + actor.local.x * c + actor.local.z * s;
    const wz = v.z - actor.local.x * s + actor.local.z * c;
    const wy = v.y + actor.local.y;
    const proxy = {
      mesh: { visible: true, position: new THREE.Vector3(wx, wy, wz) },
      p: actor.p,
      sitting: actor.sitting,
      bubble: null,
    };
    actor.proxy = proxy;
    this.game.life.crowd.say(proxy, text, 3.2);
  }
}
