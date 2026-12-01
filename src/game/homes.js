// Rumah, warung, toko, bengkel, dan SPBU yang berpenghuni.
// - Rumah: punya keluarga sendiri (atau warga dari crowd.js yang tinggal di situ), pintunya bisa diketok,
//   penghuni membukakan pintu, bersantai di teras, atau menyapu halaman sesuai jam.
// - Warung (permukiman & warung cerita pusat kota): penjual berjaga, pelanggan datang-duduk-ngobrol-pergi,
//   bisa jajan, ngobrol dengan pengunjung, dan beli bensin eceran.
// - Toko (ruko): penjaga toko di depan rolling door.
// - Bengkel: montir bekerja di bawah atap, bisa tambal ban, cek angin, dan ngobrol.
// - SPBU: petugas berseragam di tiap pompa, motor warga datang antre isi bensin, kasir di kios.
// Aturan murninya ada di home-rules.js; berkas ini menggerakkan, menggambar, dan mengatur dialog.
import * as THREE from 'three';
import { person, animatePerson, sit, motorbike, box, umbrella, poncho } from '../world/models.js';
import { PLACES, VILLAGES, place as placeById } from '../world/geo.js';
import { localTopics, localGreeting, regionOf } from './local-rules.js';
import { makeProfile, tagName, compass, distanceWords } from './npc-rules.js';
import { chatAgent, rapportOf } from './folk.js';
import { priced, isNight } from './street-rules.js';
import { REP_EVENT, clampRep } from './vehicle-rules.js';
import { angleDamp, rng } from '../core/math.js';
import * as R from './home-rules.js';
import { STILT, doorSolids } from '../world/stilt.js';
import * as H from './talk-home.js';
import * as T from './talk.js';

const CELL = 64;
const ACTIVE = 85; // bangunan dalam jarak ini dihidupkan
const RELEASE = 110; // di luar jarak ini penghuninya disimpan lagi
const KEEP = 140; // batas bangunan yang modelnya disimpan di memori
const COAST = new Set(['kotaagung', 'krui', 'kiluan', 'kalianda', 'siger']);
const UNIFORM = { shirt: 0xd8262c, pants: 0x22262e, hat: null, sarong: null };
const BIKES = [0xc8322b, 0x2563c9, 0x1b1b1f, 0xe8e8e8, 0x1f8a5b];
const UMBRELLAS = [0xb8231a, 0x1f5c8a, 0x2e2e36, 0x1f7a4a, 0xd9a520, 0x7a2f6b];
const PONCHOS = [0x1f5c8a, 0x2f6b3f, 0xd9a520, 0x8c2f2a];

// Penjaga warung cerita di pusat tiap kota (world.shops).
const STORY_KEEPERS = {
  balam: { name: 'Bu Ratna', arch: 'pedagang', voice: 'Warga Ibu', look: { shirt: 0xc94a38, pants: 0x2f3b52, skin: 0xc98e62, hair: 0x1c1512, hat: 'kerudung', sarong: 0x6f1420, scale: 0.96 } },
  pringsewu: { name: 'Bi Sari', arch: 'pedagang', voice: 'Warga Ibu', look: { shirt: 0x2a9d8f, pants: 0x3a2a1e, skin: 0xd9a273, hair: 0x1c1512, hat: 'kerudung', sarong: 0x5a3a7a, scale: 0.95 } },
  metro: { name: 'Pak Hendro', arch: 'pedagang', voice: 'Warga', look: { shirt: 0x3b6fd4, pants: 0x20242c, skin: 0xc98e62, hair: 0x2a1d16, hat: 'peci', sarong: null, scale: 1.0 } },
  liwa: { name: 'Atu Kopi', arch: 'pedagang', voice: 'Warga Ibu', look: { shirt: 0x8a5a34, pants: 0x3a2a1e, skin: 0xb87d52, hair: 0x1c1512, hat: 'kerudung', sarong: 0x2f4a3a, scale: 0.96 } },
  krui: { name: 'Bang Ombak', arch: 'nelayan', voice: 'Warga', look: { shirt: 0x1f7a8c, pants: 0x2f3b52, skin: 0xa86f47, hair: 0x1c1512, hat: 'caping', sarong: null, scale: 1.04 } },
  kalianda: { name: 'Wak Haji', arch: 'sesepuh', voice: 'Warga Sepuh', look: { shirt: 0xf0ead8, pants: 0x27344f, skin: 0xb87d52, hair: 0xcfcbc4, hat: 'peci', sarong: 0x35506b, scale: 0.98 } },
  menggala: { name: 'Bu Tepi', arch: 'pedagang', voice: 'Warga Ibu', look: { shirt: 0xe76f51, pants: 0x3e4a3a, skin: 0xc98e62, hair: 0x1c1512, hat: 'kerudung', sarong: 0x7a2f2f, scale: 0.95 } },
  kotaagung: { name: 'Pak Teluk', arch: 'nelayan', voice: 'Warga', look: { shirt: 0x4f7f3a, pants: 0x2f3b52, skin: 0xa86f47, hair: 0x2a1d16, hat: 'caping', sarong: 0x2f4a3a, scale: 1.02 } },
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const money = (n) => 'Rp' + n.toLocaleString('id-ID');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// Model penghuni yang dibuang hanya melepas geometri hasil gabungan (yang punya warna per-vertex);
// geometri kotak bersama milik models.js tidak boleh ikut dilepas.
function release(obj) {
  obj.parent?.remove(obj);
  obj.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.color) o.geometry.dispose(); });
}

function rider(look, color) {
  const g = new THREE.Group();
  const man = person(look);
  man.position.set(0, 0.24, -0.24);
  sit(man);
  g.add(motorbike(color), man);
  g.userData.man = man;
  return g;
}

export class Homes {
  constructor(game) {
    this.game = game;
    this.world = game.world;
    this.scene = game.scene;
    this.crowd = game.life.crowd;
    this.rand = rng(52021);
    game.state.homes ||= {};
    this.sites = [];
    this.storyByShop = new Map();
    this.grid = new Map();
    const putSite = (site) => {
      this.sites.push(site);
      const key = `${Math.floor(site.it.x / CELL)},${Math.floor(site.it.z / CELL)}`;
      if (!this.grid.has(key)) this.grid.set(key, []);
      this.grid.get(key).push(site);
    };
    this.world.settlement.items.forEach((it, idx) => {
      const kind = R.siteKind(it.type);
      if (!kind) return;
      putSite({ id: `b${idx}`, idx, it, kind, shape: kind === 'rumah' ? R.shapeOf(it.type) : null, knocks: 0, knockAt: -99, active: false, used: 0, actors: null });
    });
    // Warung cerita di pusat tiap kota ikut dihidupkan dengan penjaga dan pengunjungnya.
    (this.world.shops || []).forEach((shop, idx) => {
      if (shop.bx == null || shop.bz == null) return;
      const it = { type: 'story', x: shop.bx, z: shop.bz, rot: shop.rot || 0, y: this.world.y(shop.bx, shop.bz), r: 3.5 };
      const site = { id: `shop-${shop.place}`, idx: 9000 + idx, it, kind: 'story', shop, place: shop.place, knocks: 0, knockAt: -99, active: false, used: 0, actors: null };
      putSite(site);
      this.storyByShop.set(shop, site);
    });
    this.active = new Set();
    this.kept = new Set();
    this.doors = new Set();
    this.leaves = new Set(); // daun pintu rumah panggung yang bisa dibuka sendiri
    this.scanT = 0;
    this.knocking = false;
    this.server = null;
    this.linkAgents();
  }

  // Warga crowd.js yang rumahnya kebetulan bangunan ini menjadi pemilik rumahnya.
  linkAgents() {
    for (const a of this.crowd.agents) {
      if (!a.home || a.p.arch === 'ronda') continue;
      const s = this.nearSites(a.home, 14).find((s) => s.kind === 'rumah' && !s.agent && dist(R.toWorld(s.it, 0, (s.it.r || 4) * 1.1), a.home) < 4.5);
      if (s) s.agent = a;
    }
  }

  nearSites(p, r) {
    const out = [];
    const i0 = Math.floor((p.x - r) / CELL), i1 = Math.floor((p.x + r) / CELL);
    const j0 = Math.floor((p.z - r) / CELL), j1 = Math.floor((p.z + r) / CELL);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++)
        for (const s of this.grid.get(`${i},${j}`) || []) if (dist(s.it, p) < r) out.push(s);
    return out;
  }

  placeOf(site) {
    if (site.place) return site.place;
    let best = null, bd = Infinity;
    for (const p of [...PLACES, ...VILLAGES]) {
      const d = dist(p, site.it);
      if (d < bd) { bd = d; best = p; }
    }
    return (site.place = best?.id || 'balam');
  }

  members(site) {
    if (site.agent) return [site.agent.p];
    const id = this.placeOf(site);
    return (site.family ||= R.household(site.idx, id, { coast: COAST.has(id), bali: site.it.type === 'bali' }));
  }

  // ---------- Pemeran ----------
  actor(profile, look = profile.look, extra = {}) {
    const mesh = person(look);
    mesh.visible = false;
    return {
      mesh, p: { ...profile, look }, sitting: false, bubble: null, voice: profile.voice,
      speed: 0, goal: null, say: 0, fixed: false, tag: null, tagWarm: false, ...extra,
    };
  }

  pos(site, lx, lz, lift = null) {
    const w = R.toWorld(site.it, lx, lz);
    const g = this.world.ground(w.x, w.z);
    return { x: w.x, z: w.z, y: lift == null ? g : Math.max(g, site.it.y + lift) };
  }

  place(a, at, yaw) {
    a.mesh.position.set(at.x, at.y, at.z);
    if (yaw != null) a.mesh.rotation.y = yaw;
  }

  // Payung untuk pengunjung warung yang berjalan saat hujan.
  shade(a, show) {
    if (show && !a.umbrella) {
      a.umbrella = umbrella(UMBRELLAS[(a.p.name.length + (a.slot || 0)) % UMBRELLAS.length]);
      a.mesh.add(a.umbrella);
    }
    if (a.umbrella) a.umbrella.visible = show;
    if (show) a.mesh.userData.arms[1].rotation.set(-1.35, 0, 0);
  }

  // Jas hujan ponco untuk pengendara motor yang datang ke SPBU saat hujan.
  raincoat(bike, show, idx) {
    const man = bike.mesh.userData.man;
    if (!man) return;
    if (show && !bike.coat) {
      bike.coat = poncho(PONCHOS[idx % PONCHOS.length]);
      man.add(bike.coat);
    }
    if (bike.coat) bike.coat.visible = show;
  }

  build(site) {
    const rand = rng(7000 + site.idx * 13), taken = new Set();
    const prof = (arch, n) => ({ ...makeProfile(rand, arch, site.id, n, taken), place: this.placeOf(site) });
    const A = { list: [] };
    const add = (a) => { A.list.push(a); this.scene.add(a.mesh); return a; };
    if (site.kind === 'rumah') {
      A.owners = new Map(); // dibuat saat dibutuhkan
    } else if (site.kind === 'warung') {
      const sp = prof('pedagang', 0);
      A.seller = add(this.actor(sp, sp.look, { fixed: true, tag: `${sp.name} · Warung` }));
      const pool = ['petani', 'pemuda', 'ibu', 'sesepuh', 'montir'];
      A.patrons = [0, 1].map((k) => {
        const pp = prof(pool[Math.floor(rand() * pool.length)], k + 1);
        const a = add(this.actor(pp, pp.look, { slot: k, phase: 'away', t: rand() * 14, tag: `${pp.title} · Nongkrong` }));
        return a;
      });
    } else if (site.kind === 'story') {
      const spec = STORY_KEEPERS[site.place] || STORY_KEEPERS.balam;
      const kp = { id: site.id, arch: spec.arch, name: spec.name, title: 'Penjaga Warung', voice: spec.voice, place: site.place, look: spec.look, mass: 62 };
      A.keeper = add(this.actor(kp, spec.look, { fixed: true, tag: spec.name, tagWarm: true }));
      const pp = prof(rand() < 0.5 ? 'pemuda' : 'petani', 1);
      A.patron = add(this.actor(pp, pp.look, { fixed: true, tag: `${pp.title} · Pengunjung` }));
    } else if (site.kind === 'toko') {
      const kp = prof(rand() < 0.5 ? 'pedagang' : 'pemuda', 0);
      A.keeper = add(this.actor(kp, kp.look, { fixed: true, tag: `${kp.name} · Toko` }));
    } else if (site.kind === 'bengkel') {
      const mp = prof('montir', 0);
      A.mechanic = add(this.actor(mp, mp.look, { fixed: true, tag: `${mp.name} · Bengkel` }));
    } else if (site.kind === 'spbu') {
      A.crew = R.SPBU.pumps.map((px, k) => {
        const p = prof(k === 1 ? 'pedagang' : 'pemuda', k);
        const a = add(this.actor(p, { ...p.look, ...UNIFORM }, { fixed: true, tag: 'Petugas SPBU' }));
        a.post = [px + 0.8, R.SPBU.post];
        a.pump = px;
        return a;
      });
      const c = prof('pedagang', 5);
      A.cashier = add(this.actor(c, { ...c.look, shirt: 0xd8262c, pants: 0x22262e }, { fixed: true, tag: 'Kasir SPBU' }));
      const rp = prof('pemuda', 6);
      A.bike = { mesh: rider({ ...rp.look, hat: 'helm' }, BIKES[site.idx % BIKES.length]), p: rp, phase: 'off', t: 2 + rand() * 5, bubble: null, sitting: true };
      A.bike.mesh.visible = false;
      A.bike.p.look = { ...rp.look, scale: 1 };
      this.scene.add(A.bike.mesh);
    }
    site.actors = A;
  }

  owner(site, profile) {
    const A = site.actors;
    if (!A.owners.has(profile.id)) {
      const a = this.actor(profile, profile.look, { fixed: true });
      this.scene.add(a.mesh);
      A.owners.set(profile.id, a);
      A.list.push(a);
    }
    const a = A.owners.get(profile.id);
    const rap = site.agent ? rapportOf(this.game.state, site.agent) : R.homeRapport(this.game.state, site.id);
    a.tag = rap >= 1 ? profile.name : 'Pemilik Rumah';
    a.tagWarm = rap >= 5;
    return a;
  }

  activate(site) {
    if (!site.actors) this.build(site);
    else for (const a of site.actors.list) this.scene.add(a.mesh);
    if (site.actors.bike) this.scene.add(site.actors.bike.mesh);
    site.active = true;
    this.active.add(site);
    this.kept.add(site);
    if (site.shape?.walk) this.makeLeaf(site);
  }

  deactivate(site) {
    if (site.leaf) this.dropLeaf(site);
    site.active = false;
    this.active.delete(site);
    for (const a of site.actors.list) { this.crowd.clearBubble(a); this.scene.remove(a.mesh); }
    if (site.actors.bike) {
      this.crowd.clearBubble(site.actors.bike);
      this.scene.remove(site.actors.bike.mesh);
      if (site.actors.bike.who) site.actors.bike.who.busy = false;
      site.actors.bike.phase = 'off';
    }
    site.greeted = false;
  }

  scan() {
    const p = this.game.player.pos;
    for (const s of this.nearSites(p, ACTIVE)) if (!s.active) this.activate(s);
    for (const s of [...this.active]) if (dist(s.it, p) > RELEASE && !s.visiting) this.deactivate(s);
    // Batasi jumlah model yang disimpan: buang yang paling lama tidak dikunjungi.
    if (this.kept.size > KEEP) {
      const idle = [...this.kept].filter((s) => !s.active).sort((a, b) => a.used - b.used);
      for (const s of idle.slice(0, this.kept.size - KEEP)) {
        for (const a of s.actors.list) release(a.mesh);
        if (s.actors.bike) release(s.actors.bike.mesh);
        s.actors = null;
        this.kept.delete(s);
      }
    }
  }

  // Semua pemeran yang sedang terlihat: dipakai Solids untuk tabrakan padat.
  *people() {
    for (const s of this.active) {
      if (!s.actors) continue;
      for (const a of s.actors.list) if (a.mesh.visible) yield a;
    }
  }

  // Semua pemeran yang bisa memunculkan papan nama mengambang di Crowd.
  *taggables() {
    for (const s of this.active) {
      if (!s.actors) continue;
      for (const a of s.actors.list) if (a.mesh.visible && a.tag) yield a;
    }
  }

  // Penjaga warung cerita di pusat kota (dipakai openShop di game.js).
  keeperOfShop(shop) {
    const site = this.storyByShop.get(shop);
    if (!site) return null;
    if (!site.active) this.activate(site);
    return site.actors?.keeper || null;
  }

  onShopBuy(shop) {
    const k = this.keeperOfShop(shop);
    if (k) this.speak(k, pick(H.STORY_THANKS), 2.8);
  }

  // Disambungkan dengan street.js saat isi bensin di SPBU atau warung.
  prepareRefuel(kind) {
    const p = this.game.player.pos;
    const want = kind === 'spbu' ? 'spbu' : 'warung';
    let best = null, bd = want === 'spbu' ? 18 : 12;
    for (const s of this.active) {
      if (s.kind !== want || !s.actors) continue;
      const d = dist(s.it, p);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) return null;
    if (want === 'spbu') {
      const crew = best.actors.crew.filter((a) => a.mesh.visible);
      const a = crew.reduce((x, y) => (!x || dist(y.mesh.position, p) < dist(x.mesh.position, p) ? y : x), null);
      if (!a) return null;
      best.visiting = true;
      a.serving = true;
      return { site: best, actor: a, name: 'Petugas SPBU', voice: 'Petugas SPBU', emergency: false };
    }
    const s = best.actors.seller;
    const emergency = !s.mesh.visible;
    if (emergency) {
      best.emergency = true;
      s.mesh.visible = true;
      if (!s.placed) { this.place(s, this.pos(best, R.WARUNG.seller[0], R.WARUNG.seller[1], 0.16), best.it.rot); s.placed = true; }
    }
    best.visiting = true;
    return { site: best, actor: s, name: s.p.name, voice: 'Penjual Bensin', emergency };
  }

  finishRefuel(ctx, kind) {
    if (!ctx) return;
    ctx.site.visiting = false;
    if (ctx.actor) {
      ctx.actor.serving = false;
      this.speak(ctx.actor, kind === 'spbu' ? pick(H.PUMP_DONE) : pick(H.SELLER_THANKS), 3);
    }
    if (ctx.emergency) setTimeout(() => { if (!ctx.site.visiting) ctx.site.emergency = false; }, 2200);
  }

  // ---------- Gerak ----------
  walk(a, to, dt, speed = 1.4) {
    const m = a.mesh.position;
    const dx = to.x - m.x, dz = to.z - m.z, d = Math.hypot(dx, dz);
    if (d < 0.08) { a.speed = 0; return true; }
    const s = Math.min(speed, d / dt);
    m.x += (dx / d) * s * dt;
    m.z += (dz / d) * s * dt;
    m.y = to.y != null && d < 0.6 ? to.y : this.world.ground(m.x, m.z);
    a.speed = s;
    a.mesh.rotation.y = angleDamp(a.mesh.rotation.y, Math.atan2(dx, dz), 9, dt);
    return false;
  }

  idle(a, dt, face = null) {
    if (a.sitting) sit(a.mesh);
    else animatePerson(a.mesh, dt, a.speed);
    if (face != null) a.mesh.rotation.y = angleDamp(a.mesh.rotation.y, face, 5, dt);
  }

  faceYaw(a, p) {
    return Math.atan2(p.x - a.mesh.position.x, p.z - a.mesh.position.z);
  }

  speak(a, text, secs = 3.2, tone) {
    if (!a?.mesh.visible) return;
    this.crowd.say(a, text, secs, tone);
  }

  // ---------- Pembaruan ----------
  update(dt) {
    const g = this.game, pl = g.player, p = pl.pos;
    this.hour = g.state.hour;
    this.rain = pl.rain || 0;
    this.time = g.time;
    this.scanT -= dt;
    if (this.scanT <= 0) { this.scanT = 0.5; this.scan(); }
    for (const s of this.active) {
      s.used = this.time;
      const near = dist(s.it, p) < 60;
      if (s.kind === 'rumah') this.updateHouse(s, dt, near);
      else if (s.kind === 'warung') this.updateWarung(s, dt, near);
      else if (s.kind === 'story') this.updateStoryShop(s, dt, near);
      else if (s.kind === 'toko') this.updateToko(s, dt, near);
      else if (s.kind === 'bengkel') this.updateBengkel(s, dt, near);
      else this.updateSpbu(s, dt, near);
    }
    this.updateDoors(dt);
    // Mulut petugas/penjual ikut bergerak saat dialog bensin dari street.js.
    if (g.ui.busy && !g.partner && this.server && dist(this.server.mesh.position, p) < 12) g.partner = this.server.mesh;
  }

  // Rumah: penghuni di teras atau halaman; saat bertamu, penghuni berdiri di ambang pintu.
  updateHouse(site, dt, near) {
    const A = site.actors, sh = site.shape, pl = this.game.player;
    if (site.agent) return; // warga crowd.js mengurus dirinya sendiri
    const slot = Math.floor(this.hour * 2) + (this.rain > 0.3 ? 100 : 0);
    if (slot !== site.slot && !site.visiting) {
      site.slot = slot;
      site.out = R.outdoorMember(this.members(site), site.idx, this.hour, this.rain);
      for (const a of A.owners.values()) { a.mesh.visible = false; this.crowd.clearBubble(a); }
      if (sh.walk) {
        for (const a of A.owners.values()) a.mesh.rotation.x = 0;
        site.inside = R.insideMember(this.members(site), site.idx, this.hour, this.rain, site.out?.who);
        if (site.inside) this.seatInside(site, this.owner(site, site.inside.who));
      }
      if (site.out) {
        const a = this.owner(site, site.out.who);
        const spot = site.out.pose === 'sapu' ? sh.yard : sh.porch;
        a.base = this.pos(site, spot[0], spot[1], spot[2] || null);
        a.sitting = site.out.pose === 'duduk';
        this.place(a, { ...a.base, y: a.base.y - (a.sitting ? 0.3 * a.p.look.scale : 0) }, site.it.rot);
        a.mesh.visible = true;
      }
    }
    if (sh.walk && near) this.tickInside(site, dt);
    if (site.visiting) {
      const a = site.host;
      if (a) this.idle(a, dt, this.faceYaw(a, pl.pos));
      return;
    }
    if (!site.out || !near) return;
    const a = this.owner(site, site.out.who);
    const d = dist(a.mesh.position, pl.pos);
    if (site.out.pose === 'sapu') {
      // Menyapu: maju-mundur pelan sambil mengayun lengan.
      const t = this.time * 0.6 + site.idx;
      const off = Math.sin(t) * 1.1;
      const at = R.toWorld(site.it, sh.yard[0] + off, sh.yard[1]);
      a.mesh.position.set(at.x, this.world.ground(at.x, at.z), at.z);
      animatePerson(a.mesh, dt, 0);
      const u = a.mesh.userData, swing = Math.sin(this.time * 5 + site.idx);
      u.arms[0].rotation.x = -0.7 + swing * 0.4;
      u.arms[1].rotation.x = -0.8 + swing * 0.4;
      u.body.rotation.x = 0.28;
      a.mesh.rotation.y = d < 6 ? angleDamp(a.mesh.rotation.y, this.faceYaw(a, pl.pos), 4, dt) : site.it.rot + Math.PI / 2 + (Math.cos(t) > 0 ? 0 : Math.PI);
      if (d < 6) u.body.rotation.x = 0;
    } else this.idle(a, dt, d < 9 ? this.faceYaw(a, pl.pos) : site.it.rot);
    a.say -= dt;
    if (d < 13 && a.say <= 0 && !a.bubble) {
      a.say = 28 + Math.random() * 20;
      const placeId = this.placeOf(site);
      const line = regionOf(placeId) && Math.random() < 0.25 ? localGreeting(placeId) : pick(H.OUTSIDE_IDLE[site.out.pose]);
      this.speak(a, line, 3.2);
    }
  }

  // ---------- Di dalam rumah panggung ----------
  seatInside(site, a) {
    const { pose, spot } = site.inside, it = site.it, k = a.p.look.scale || 1;
    const at = this.pos(site, spot[0], spot[1], STILT.floor);
    a.sitting = pose === 'duduk';
    a.mesh.rotation.x = 0;
    if (pose === 'tidur') {
      // Berbaring di kasur, kepala ke dinding kanan.
      this.place(a, { x: at.x, y: at.y + 0.42, z: at.z }, it.rot - Math.PI / 2);
      a.mesh.rotation.order = 'YXZ';
      a.mesh.rotation.x = -Math.PI / 2;
    } else this.place(a, { ...at, y: at.y - (a.sitting ? 0.3 * k : 0) }, it.rot + (pose === 'masak' ? Math.PI : 0));
    a.mesh.visible = true;
  }

  tickInside(site, dt) {
    const pl = this.game.player, it = site.it, inside = site.inside;
    const a = inside && this.owner(site, inside.who);
    const here = !!this.world.roomAt(pl.pos.x, pl.pos.z, pl.pos.y);
    if (a?.mesh.visible && !site.visiting) {
      if (inside.pose === 'duduk') this.idle(a, dt, here ? this.faceYaw(a, pl.pos) : it.rot);
      else if (inside.pose === 'masak') {
        animatePerson(a.mesh, dt, 0);
        a.mesh.userData.arms[1].rotation.x = -0.9 + Math.sin(this.time * 4 + site.idx) * 0.25;
      }
    }
    if (!here) {
      site.inT = 0;
      if (dist(it, pl.pos) > 14) site.told = false;
      return;
    }
    site.inT = (site.inT || 0) + dt;
    if (site.told || site.visiting || site.inT < 1.2) return;
    site.told = true;
    const g = this.game, state = g.state;
    if (!inside || !a) return g.ui.toast(pick(H.EMPTY_HOUSE));
    if (inside.pose === 'tidur') return g.ui.toast(pick(H.SLEEPING_INSIDE));
    const rap = site.agent ? rapportOf(state, site.agent) : R.homeRapport(state, site.id);
    if (site.invitedUntil > this.time || rap >= 5) return this.speak(a, pick(H.WELCOME_IN), 4);
    this.speak(a, pick(H.INTRUDER), 4.5);
    state.rep = clampRep((state.rep ?? 50) - 2);
    g.ui.toast('Masuk rumah orang tanpa diundang. Nama baikmu turun sedikit.');
  }

  // Pemain membuka atau menutup pintu sendiri, tanpa mengetok.
  toggleDoor(site) {
    const open = !site.leaf?.open;
    this.swing(site, open);
    if (!open) return;
    const a = site.inside && this.owner(site, site.inside.who);
    if (a?.mesh.visible && site.inside.pose !== 'tidur' && !(site.invitedUntil > this.time)) this.speak(a, pick(H.DOOR_OPENED_ON_HOST), 3.4);
  }

  async talkInside(site) {
    const who = site.inside?.who;
    if (who) await this.visit(site, who, { outside: true });
  }

  updateWarung(site, dt, near) {
    const A = site.actors, pl = this.game.player, W = R.WARUNG;
    const open = R.warungOpen(this.hour), s = A.seller;
    s.mesh.visible = open || !!site.emergency;
    if (s.mesh.visible) {
      if (!s.placed) { this.place(s, this.pos(site, W.seller[0], W.seller[1], 0.16), site.it.rot); s.placed = true; }
      const d = dist(s.mesh.position, pl.pos);
      this.idle(s, dt, d < 8 ? this.faceYaw(s, pl.pos) : site.it.rot);
      if (d >= 8) s.mesh.userData.arms[1].rotation.x = -0.5 + Math.sin(this.time * 2.2 + site.idx) * 0.3; // mengelap etalase
      s.say -= dt;
      if (near && d < 14 && s.say <= 0 && !s.bubble) {
        s.say = 24 + Math.random() * 18;
        const tank = this.game.street.tank;
        this.speak(s, pl.mode === 'motor' && pl.spec.fuel && tank < 60 ? pick(H.SELLER_FUEL) : pick(H.SELLER_IDLE));
      }
      if (pl.mode === 'motor' && d < 9) this.server = s;
    }
    const want = R.patrons(site.idx, this.hour);
    for (const c of A.patrons) this.patron(site, c, c.slot < want, dt);
    // Obrolan penjual dan pelanggan.
    site.chatT = (site.chatT ?? 5 + Math.random() * 6) - dt;
    if (site.chatT <= 0 && near) {
      site.chatT = 10 + Math.random() * 8;
      const c = A.patrons.find((c) => c.phase === 'stay' && !c.talking);
      if (c && s.mesh.visible && dist(c.mesh.position, pl.pos) < 30) {
        const [ask, reply] = pick(H.WARUNG_CHAT);
        this.speak(c, ask, 3);
        setTimeout(() => site.active && s.mesh.visible && this.speak(s, reply, 3.4), 2500);
      } else if (c && Math.random() < 0.45) this.speak(c, pick(H.PATRON_IDLE), 2.6);
    }
  }

  // Warung cerita pusat kota (Warung Bu Ratna, Warung Bi Sari, dst.).
  updateStoryShop(site, dt, near) {
    const A = site.actors, pl = this.game.player, k = A.keeper, p = A.patron;
    k.mesh.visible = true;
    if (!k.placed) { this.place(k, this.pos(site, R.STORY_SHOP.keeper[0], R.STORY_SHOP.keeper[1]), site.it.rot); k.placed = true; }
    const d = dist(k.mesh.position, pl.pos);
    this.idle(k, dt, d < 9 ? this.faceYaw(k, pl.pos) : site.it.rot);
    if (d >= 9) k.mesh.userData.arms[1].rotation.x = -0.45 + Math.sin(this.time * 2 + site.idx) * 0.25;
    k.say -= dt;
    if (near && d < 15 && k.say <= 0 && !k.bubble) {
      k.say = 26 + Math.random() * 18;
      this.speak(k, pick(H.STORY_IDLE), 3.4);
    }
    const showP = R.warungOpen(this.hour);
    p.mesh.visible = showP;
    if (showP) {
      const wantSpot = this.rain >= 0.25 ? [-1.55, 2.05] : R.STORY_SHOP.patron;
      const rainSig = this.rain >= 0.25 ? 1 : 0;
      if (!p.placed || p.rainSig !== rainSig) {
        this.place(p, this.pos(site, wantSpot[0], wantSpot[1]), site.it.rot + 0.6);
        p.placed = true;
        p.rainSig = rainSig;
      }
      const dp = dist(p.mesh.position, pl.pos);
      this.idle(p, dt, dp < 6 ? this.faceYaw(p, pl.pos) : site.it.rot + 0.6);
      p.say -= dt;
      if (near && dp < 14 && p.say <= 0 && !p.bubble) {
        p.say = 30 + Math.random() * 20;
        this.speak(p, this.rain >= 0.25 ? 'Hujan, Bang! Neduh sini dulu sambil ngopi.' : pick(H.PATRON_IDLE), 2.8);
      }
    }
  }

  // Pelanggan warung: datang dari jalan, duduk di bangku (atau berdiri di depan etalase), lalu pulang.
  patron(site, c, want, dt) {
    const W = R.WARUNG;
    const seat = c.slot === 0 ? W.bench[(site.idx % 2)] : W.counter;
    const spot = this.pos(site, seat[0], seat[1], c.slot === 0 ? null : 0.16);
    const gate = this.pos(site, W.enter[0] + c.slot * 1.4, W.enter[1]);
    c.t -= dt;
    if (c.phase === 'away') {
      c.mesh.visible = false;
      this.shade(c, false);
      if (want && c.t <= 0) {
        c.phase = 'arrive';
        this.place(c, gate);
        c.mesh.visible = true;
        c.sitting = false;
        c.fixed = false;
      }
    } else if (c.phase === 'arrive') {
      if (this.walk(c, spot, dt)) {
        c.phase = 'stay';
        c.t = 25 + Math.random() * 50;
        c.sitting = c.slot === 0;
        c.fixed = true;
        if (c.sitting) c.mesh.position.y = Math.max(this.world.ground(spot.x, spot.z), site.it.y) + W.seatY;
        c.mesh.rotation.y = site.it.rot + (c.slot === 0 ? 0 : Math.PI);
      }
      animatePerson(c.mesh, dt, c.speed);
      this.shade(c, this.rain > 0.35 && c.mesh.visible);
    } else if (c.phase === 'stay') {
      const pl = this.game.player;
      const d = dist(c.mesh.position, pl.pos);
      this.idle(c, dt, d < 5 ? this.faceYaw(c, pl.pos) : site.it.rot + (c.slot === 0 ? 0 : Math.PI));
      this.shade(c, false);
      if (c.sitting) c.mesh.userData.arms[1].rotation.x = -1.15 - Math.max(0, Math.sin(this.time * 0.8 + c.slot)) * 0.6; // menyeruput kopi
      // Saat hujan deras, pelanggan ikut berteduh di warung sampai hujan reda.
      if ((!want || c.t <= 0) && !c.talking && this.rain < 0.35) { c.phase = 'leave'; c.sitting = false; c.fixed = false; this.crowd.clearBubble(c); }
    } else if (c.phase === 'leave') {
      if (this.walk(c, gate, dt)) { c.phase = 'away'; c.t = 12 + Math.random() * 30; c.mesh.visible = false; }
      animatePerson(c.mesh, dt, c.speed);
      this.shade(c, this.rain > 0.35 && c.mesh.visible);
    }
  }

  updateToko(site, dt, near) {
    const k = site.actors.keeper, pl = this.game.player;
    k.mesh.visible = R.tokoOpen(this.hour);
    if (!k.mesh.visible) return;
    if (!k.placed) { this.place(k, this.pos(site, R.TOKO.keeper[0], R.TOKO.keeper[1], 0.08), site.it.rot); k.placed = true; }
    const d = dist(k.mesh.position, pl.pos);
    this.idle(k, dt, d < 8 ? this.faceYaw(k, pl.pos) : site.it.rot);
    k.say -= dt;
    if (near && d < 12 && k.say <= 0 && !k.bubble) {
      k.say = 32 + Math.random() * 20;
      this.speak(k, pick(H.KEEPER_IDLE));
    }
  }

  updateBengkel(site, dt, near) {
    const m = site.actors.mechanic, pl = this.game.player;
    m.mesh.visible = R.bengkelOpen(this.hour) || !!site.emergency;
    if (!m.mesh.visible) return;
    if (!m.placed) { this.place(m, this.pos(site, R.BENGKEL.mechanic[0], R.BENGKEL.mechanic[1]), site.it.rot); m.placed = true; }
    const d = dist(m.mesh.position, pl.pos);
    this.idle(m, dt, d < 8 ? this.faceYaw(m, pl.pos) : site.it.rot);
    if (d >= 8) {
      // Gerakan montir menyetel baut/ban di bengkel.
      const u = m.mesh.userData;
      u.arms[0].rotation.x = -0.85 + Math.sin(this.time * 3.2 + site.idx) * 0.25;
      u.arms[1].rotation.x = -0.95 + Math.cos(this.time * 3.8 + site.idx) * 0.3;
    }
    m.say -= dt;
    if (near && d < 14 && m.say <= 0 && !m.bubble) {
      m.say = 28 + Math.random() * 18;
      this.speak(m, pl.tire < 55 ? 'Bannya mulai kempes tuh, Bang! Mampir sini dulu.' : pick(H.MECHANIC_IDLE));
    }
  }

  updateSpbu(site, dt, near) {
    const A = site.actors, pl = this.game.player, S = R.SPBU, it = site.it;
    const crew = R.spbuCrew(this.hour);
    const lift = 0.08;
    // Pemain datang naik motor: petugas terdekat menghampiri.
    const center = R.toWorld(it, 1, S.lane);
    const visiting = pl.mode === 'motor' && dist(center, pl.pos) < 11 && Math.abs(pl.speed) < 3;
    if (!visiting && dist(center, pl.pos) > 16) site.greeted = false;
    let helper = null;
    if (visiting) {
      let bd = Infinity;
      for (const [k, a] of A.crew.entries()) {
        if (!(crew === 1 ? k === 1 : true) || a.busy) continue;
        const d = dist(a.mesh.position, pl.pos);
        if (d < bd) { bd = d; helper = a; }
      }
      this.server = helper;
    }
    for (const [k, a] of A.crew.entries()) {
      const on = crew === 1 ? k === 1 : true;
      a.mesh.visible = on;
      if (!on) continue;
      if (!a.placed) { this.place(a, this.pos(site, a.post[0], a.post[1], lift), it.rot); a.placed = true; }
      let target = this.pos(site, a.post[0], a.post[1], lift), face = it.rot;
      if (a === helper || a.serving) {
        const side = R.toWorld(it, 0, -1.1);
        const dx = side.x - it.x, dz = side.z - it.z;
        target = { x: pl.pos.x + dx, z: pl.pos.z + dz, y: null };
        face = this.faceYaw(a, pl.pos);
        if (!site.greeted && dist(a.mesh.position, pl.pos) < 3) { site.greeted = true; this.speak(a, pick(H.PUMP_CALL)); }
      } else if (a.busy) {
        target = this.pos(site, a.pump + 0.25, 1.35, lift);
        face = it.rot;
      } else if (dist(a.mesh.position, pl.pos) < 7) face = this.faceYaw(a, pl.pos);
      const there = this.walk(a, target, dt, 2.2);
      if (there) this.idle(a, dt, face);
      else animatePerson(a.mesh, dt, a.speed);
      if ((a.busy || a.serving) && there) a.mesh.userData.arms[1].rotation.x = -1.25; // memegang selang
    }
    // Kasir di depan kios.
    const c = A.cashier;
    c.mesh.visible = true;
    if (!c.placed) { this.place(c, this.pos(site, S.cashier[0], S.cashier[1], lift), it.rot); c.placed = true; }
    this.idle(c, dt, dist(c.mesh.position, pl.pos) < 7 ? this.faceYaw(c, pl.pos) : it.rot);
    this.updateBike(site, dt, crew, near);
  }

  // Motor warga keluar-masuk SPBU (berhenti sopan kalau jalur lagi dipakai pemain).
  updateBike(site, dt, crew, near) {
    const A = site.actors, b = A.bike, S = R.SPBU, it = site.it, pl = this.game.player;
    const yaw = it.rot + Math.PI / 2;
    b.t -= dt;
    if (b.phase === 'off') {
      b.mesh.visible = false;
      this.raincoat(b, false, site.idx);
      if (b.t > 0 || !near) return;
      const free = A.crew.filter((a, k) => (crew === 1 ? k === 1 : true) && a !== this.server && !a.busy && !a.serving);
      if (!free.length) { b.t = 3; return; }
      b.who = free[Math.floor(Math.random() * free.length)];
      b.x = b.who.pump - S.wing;
      b.phase = 'in';
      b.queued = false;
      b.mesh.visible = true;
    }
    const stop = b.who.pump - 0.35;
    let moving = false;
    const ahead = R.toWorld(it, b.x + 1.8, S.lane);
    const blocked = dist(ahead, pl.pos) < 2.6 || (pl.jalu?.mesh.visible && dist(ahead, pl.jalu.mesh.position) < 2.4);
    if (b.phase === 'in') {
      if (blocked) {
        if (!b.queued) { b.queued = true; this.speak(b, pick(H.RIDER_QUEUE), 2.4); }
      } else {
        b.queued = false;
        const left = stop - b.x;
        b.x += Math.min(left, Math.max(1.2, Math.min(6, left * 1.4)) * dt);
        moving = true;
        if (left < 0.02) {
          b.phase = 'fill';
          b.t = 6 + Math.random() * 4;
          b.who.busy = true;
          this.speak(b, pick(H.RIDER_CALL), 2.6);
          setTimeout(() => site.active && b.who && this.speak(b.who, pick(H.PUMP_CALL), 2.6), 1500);
        }
      }
    } else if (b.phase === 'fill') {
      if (b.t <= 0) { b.phase = 'out'; b.who.busy = false; this.speak(b.who, pick(H.PUMP_DONE), 2.4); }
    } else if (b.phase === 'out') {
      if (!blocked) {
        b.x += Math.min(7, 1.5 + (b.x - stop) * 1.2) * dt;
        moving = true;
      }
      if (b.x > b.who.pump + S.wing) { b.phase = 'off'; b.t = R.spbuGap(this.hour) * (0.6 + Math.random() * 0.8); this.crowd.clearBubble(b); }
    }
    const at = R.toWorld(it, b.x, S.lane);
    b.mesh.position.set(at.x, Math.max(this.world.ground(at.x, at.z), it.y + 0.08), at.z);
    b.mesh.rotation.y = yaw;
    this.raincoat(b, this.rain > 0.35 && b.mesh.visible, site.idx);
    const spin = moving ? dt * 6 : 0;
    for (const w of b.mesh.children[0].userData.wheels || []) w.rotation.x += spin;
  }

  // ---------- Pintu ----------
  openDoor(site) {
    if (site.shape.walk) return this.swing(site, true);
    const L = site.shape.leaf, it = site.it;
    const g = new THREE.Group();
    g.position.set(it.x, it.y, it.z);
    g.rotation.y = it.rot;
    const hinge = new THREE.Group();
    hinge.position.set(-L.w / 2, L.y, L.z + 0.04);
    hinge.add(box(L.w, L.h, 0.07, L.color, L.w / 2, 0, 0));
    const lit = isNight(this.hour);
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(L.w * 0.96, L.h * 0.97), new THREE.MeshBasicMaterial({ color: lit ? 0xffc77a : 0x21170f }));
    inside.position.set(0, L.y, L.z + 0.004);
    g.add(inside, hinge);
    this.scene.add(g);
    const door = { site, g, hinge, inside, t: 0, open: true };
    this.doors.add(door);
    site.door = door;
    this.game.audio.play('kayu', 0.35);
    return door;
  }

  closeDoor(site) {
    if (site.shape?.walk) return this.swing(site, false);
    if (site.door) site.door.open = false;
  }

  // Rumah panggung: daun pintu tetap ada selama rumah aktif, dan menutup celah dinding saat tertutup.
  makeLeaf(site) {
    const L = site.shape.leaf, it = site.it;
    const g = new THREE.Group();
    g.position.set(it.x, it.y, it.z);
    g.rotation.y = it.rot;
    const hinge = new THREE.Group();
    hinge.position.set(-L.w / 2, L.y, L.z);
    hinge.add(box(L.w, L.h, 0.07, L.color, L.w / 2, 0, 0));
    hinge.add(box(0.1, 0.16, 0.12, 0xe5c15a, L.w - 0.18, -0.1, -0.06)); // gagang
    g.add(hinge);
    this.scene.add(g);
    const open = !!site.doorOpen;
    const leaf = { site, g, hinge, t: open ? 1 : 0, open, solid: false };
    hinge.rotation.y = leaf.t * 1.7;
    site.leaf = leaf;
    this.leaves.add(leaf);
    this.latch(leaf);
    return leaf;
  }

  dropLeaf(site) {
    const leaf = site.leaf;
    this.scene.remove(leaf.g);
    this.world.removeSolids(`pintu-${site.id}`);
    this.leaves.delete(leaf);
    site.leaf = null;
    site.doorOpen = false;
  }

  // Pasang atau lepas penghalang di ambang pintu sesuai posisi daun.
  latch(leaf) {
    const shut = leaf.t < 0.4;
    if (shut === leaf.solid) return;
    leaf.solid = shut;
    const { site } = leaf, it = site.it;
    if (!shut) return this.world.removeSolids(`pintu-${site.id}`);
    const c = Math.cos(it.rot), s = Math.sin(it.rot);
    this.world.addSolids(`pintu-${site.id}`, doorSolids().map(([dx, dz, r, lo]) => ({ x: it.x + dx * c + dz * s, z: it.z - dx * s + dz * c, r, m: 'kayu', lo: it.y + lo })));
  }

  swing(site, open) {
    const leaf = site.leaf || this.makeLeaf(site);
    if (leaf.open !== open) this.game.audio.play('kayu', open ? 0.35 : 0.5);
    leaf.open = site.doorOpen = open;
    leaf.at = this.time;
    return leaf;
  }

  updateDoors(dt) {
    const p = this.game.player.pos;
    for (const d of this.leaves) {
      // Pintu yang ditinggal pergi akan ditutup penghuni.
      if (d.open && !d.site.visiting && dist(d.site.it, p) > 22 && this.time - (d.at || 0) > 20) this.swing(d.site, false);
      const to = d.open ? 1 : 0;
      if (d.t !== to) {
        d.t = Math.max(0, Math.min(1, d.t + (d.open ? dt * 1.8 : -dt * 1.5)));
        d.hinge.rotation.y = d.t * 1.7;
        this.latch(d);
      }
    }
    for (const d of this.doors) {
      d.t = Math.max(0, Math.min(1, d.t + (d.open ? dt * 1.8 : -dt * 1.5)));
      d.hinge.rotation.y = d.t * 1.7;
      if (!d.open && d.t <= 0) {
        this.scene.remove(d.g);
        d.inside.geometry.dispose();
        d.inside.material.dispose();
        this.doors.delete(d);
        if (d.site.door === d) d.site.door = null;
        this.game.audio.play('kayu', 0.5);
      }
    }
  }

  // ---------- Aksi tombol E ----------
  // Mengembalikan { act: [tombol, label, fn], dist } atau null agar game.js bisa memilih yang terdekat.
  action() {
    const pl = this.game.player, p = pl.pos;
    if (pl.mode !== 'foot' || this.knocking) return null;
    let best = null, bd = Infinity;
    const offer = (d, r, act) => { if (d < r && d < bd) { bd = d; best = { act, dist: d }; } };
    for (const s of this.active) {
      if (s.visiting || !s.actors) continue;
      const A = s.actors;
      if (s.kind === 'rumah') {
        const sh = s.shape, label = s.knocks && this.time - s.knockAt < 25 ? 'Ketok pintu lagi' : 'Ketok pintu';
        if (sh.walk) {
          // Rumah panggung: dari tanah mengetok di kaki tangga; di serambi bisa membuka pintu sendiri.
          const up = Math.abs(p.y - (s.it.y + STILT.floor)) < 0.9;
          if (up) {
            offer(dist(R.toWorld(s.it, 0, STILT.front + 0.6), p), 2.3, ['E', s.leaf?.open ? 'Tutup pintu' : 'Buka pintu', () => this.toggleDoor(s)]);
            if (!s.leaf?.open) offer(dist(R.toWorld(s.it, 0, STILT.porchEnd + 0.3), p), 1.2, ['E', label, () => this.knock(s)]);
          } else offer(dist(R.toWorld(s.it, sh.knock[0], sh.knock[1]), p), sh.knockR, ['E', label, () => this.knock(s)]);
          const ins = s.inside && this.owner(s, s.inside.who);
          if (ins?.mesh.visible && s.inside.pose !== 'tidur' && up) offer(dist(ins.mesh.position, p), 2.8, ['E', `Ngobrol dengan ${this.hostName(s, s.inside.who)}`, () => this.talkInside(s)]);
        } else {
          const k = R.toWorld(s.it, sh.knock[0], sh.knock[1]);
          offer(dist(k, p), sh.knockR || 2.4, ['E', label, () => this.knock(s)]);
        }
        if (s.out && !s.agent) {
          const a = this.owner(s, s.out.who);
          if (a.mesh.visible) offer(dist(a.mesh.position, p), 2.8, ['E', `Ngobrol dengan ${this.hostName(s, s.out.who)}`, () => this.visit(s, s.out.who, { outside: true })]);
        }
      } else if (s.kind === 'warung') {
        const at = R.toWorld(s.it, R.WARUNG.seller[0], R.WARUNG.seller[1] + 0.8);
        if (A.seller.mesh.visible) offer(dist(at, p), 3.4, ['E', `Jajan di warung ${A.seller.p.name}`, () => this.shop(s, 'warung')]);
        else offer(dist(at, p), 3.4, ['E', 'Ketok warung (sudah tutup)', () => this.knockWarung(s)]);
        for (const c of A.patrons) {
          if (c.mesh.visible && c.phase === 'stay')
            offer(dist(c.mesh.position, p), 2.5, ['E', `Ngobrol dengan ${c.p.title.toLowerCase()} di warung`, () => this.chatPatron(s, c)]);
        }
      } else if (s.kind === 'toko') {
        const at = R.toWorld(s.it, R.TOKO.keeper[0] - 1.6, R.TOKO.keeper[1]);
        if (A.keeper.mesh.visible) offer(dist(A.keeper.mesh.position, p), 3.2, ['E', `Belanja di toko ${A.keeper.p.name}`, () => this.shop(s, 'toko')]);
        else offer(dist(at, p), 3.2, ['E', 'Ketok rolling door', () => this.knockShutter(s)]);
      } else if (s.kind === 'bengkel') {
        const at = R.toWorld(s.it, R.BENGKEL.mechanic[0], R.BENGKEL.mechanic[1] + 0.6);
        if (A.mechanic.mesh.visible) offer(dist(A.mechanic.mesh.position, p), 3.2, ['E', `Servis di bengkel ${A.mechanic.p.name}`, () => this.visitBengkel(s)]);
        else offer(dist(at, p), 3.2, ['E', 'Ketok bengkel (sudah tutup)', () => this.knockBengkel(s)]);
      } else if (s.kind === 'spbu') {
        offer(dist(A.cashier.mesh.position, p), 2.8, ['E', 'Belanja di kios SPBU', () => this.shop(s, 'kios')]);
        for (const a of A.crew) if (a.mesh.visible) offer(dist(a.mesh.position, p), 2.6, ['E', 'Ngobrol dengan petugas SPBU', () => this.chatAttendant(s, a)]);
      }
    }
    return best;
  }

  hostName(site, profile) {
    const rap = site.agent ? rapportOf(this.game.state, site.agent) : R.homeRapport(this.game.state, site.id);
    return rap >= 1 ? profile.name : profile.title.toLowerCase() === 'ibu rumah tangga' ? 'ibu pemilik rumah' : 'pemilik rumah';
  }

  effectiveRep() {
    return (this.game.state.rep ?? 50) + (this.game.player.mods?.effectiveRepBonus ?? 0);
  }

  gainRapport(site, mult = 1) {
    const state = this.game.state;
    const step = (this.game.player.mods?.rapportGain ?? 1) * mult;
    if (site.agent) {
      state.rapport ||= {};
      state.rapport[site.agent.id] = Math.min(20, rapportOf(state, site.agent) + step);
    } else R.bumpHome(state, site.id, step);
  }

  buffSeconds(base) {
    return Math.round(base * (this.game.player.mods?.buffDurationMul ?? 1));
  }

  shopPrice(base) {
    const pl = this.game.player;
    return priced(base, pl.rules.price * this.game.crew.shopFactor() * (pl.mods?.priceMul ?? 1));
  }

  // ---------- Ketok pintu ----------
  async knock(site) {
    const g = this.game, { ui, audio, state } = g;
    if (this.knocking || ui.busy) return;
    this.knocking = true;
    try {
      if (this.time - site.knockAt > 25) site.knocks = 0;
      site.knocks++;
      site.knockAt = this.time;
      const hard = Math.min(1, 0.55 + site.knocks * 0.12);
      for (let i = 0; i < 3; i++) setTimeout(() => audio.play('kayu', hard), i * 190);
      g.partner = g.player.model;
      ui.toast(`"${pick(site.knocks === 1 ? H.KNOCK_CALLS : H.KNOCK_AGAIN)}"`);
      await wait(1350);
      if (site.agent) return await this.knockAgent(site);
      const out = R.knockOutcome(this.members(site), { hour: this.hour, rain: this.rain, knocks: site.knocks, rep: this.effectiveRep(), roll: Math.random() });
      if (out.kind === 'kosong') {
        if (out.sleeping) return ui.toast(pick(H.SLEEPING_SILENCE));
        if (site.knocks >= 3 && out.away) {
          const line = pick(H.NEIGHBOR(out.away.name, R.whereabouts(out.away, this.hour)));
          g.voice.say('Warga Ibu', line);
          return ui.toast(`Tetangga: "${line}"`);
        }
        return ui.toast(`${pick(H.NO_ANSWER)} Ketok lagi?`);
      }
      const who = out.who;
      if (out.kind === 'sahut') {
        const line = pick(out.wary ? H.VOICE_WARY : H.VOICE_SLEEPY);
        g.voice.say(who.voice, line);
        return ui.toast(`Dari dalam rumah: "${line}"`);
      }
      if (out.kind === 'kesal') state.rep = clampRep((state.rep ?? 50) - 1);
      await this.visit(site, who, { mood: out.kind === 'kesal' ? (out.sleepy ? 'ngantuk' : 'kesal') : 'biasa' });
    } finally {
      this.knocking = false;
    }
  }

  // Rumah milik warga crowd.js: dia ada di luar, tidur di dalam, atau sedang pergi.
  async knockAgent(site) {
    const g = this.game, a = site.agent, door = R.toWorld(site.it, 0, site.shape.door[1]);
    if (a.crew) return g.ui.toast(`Ini rumah ${a.p.name}, yang sedang jalan bersamamu. "Ayo, mampir sebentar!"`);
    if (!a.hidden && a.mesh.visible && dist(a.mesh.position, door) < 16) {
      a.waving = 1.6;
      this.speak(a, 'Saya di sini! Ada perlu apa?', 2.6);
      await wait(700);
      return chatAgent(g, a);
    }
    if (a.hidden && a.act === 'sleep') {
      if (site.knocks < 3) {
        const line = pick(H.VOICE_SLEEPY);
        g.voice.say(a.voice, line);
        return g.ui.toast(`Dari dalam rumah: "${line}"`);
      }
      return this.visit(site, a.p, { mood: 'ngantuk' });
    }
    if (site.knocks >= 2) {
      const line = pick(H.NEIGHBOR(a.p.name, R.whereabouts(a.p, this.hour)));
      g.voice.say('Warga Ibu', line);
      return g.ui.toast(`Tetangga: "${line}"`);
    }
    g.ui.toast(`${pick(H.NO_ANSWER)} Ketok lagi?`);
  }

  // Bertamu: tuan rumah membuka pintu (atau sudah di luar) lalu bisa diajak ngobrol.
  async visit(site, profile, { mood = 'biasa', outside = false } = {}) {
    const g = this.game, { state, player: pl } = g;
    const A = site.actors || (this.build(site), site.actors);
    const host = this.owner(site, profile);
    site.visiting = true;
    site.host = host;
    try {
      if (!outside) {
        for (const o of A.owners.values()) if (o !== host) o.mesh.visible = false;
        this.openDoor(site);
        const [dx, dz, lift] = site.shape.door;
        host.sitting = false;
        this.place(host, this.pos(site, dx, dz, lift), site.it.rot);
        host.mesh.position.y = site.it.y + lift;
        host.mesh.visible = true;
        await wait(550);
      } else if (host.sitting) {
        host.sitting = false;
        host.mesh.position.y += 0.3 * host.p.look.scale;
      }
      pl.stop?.();
      const agent = site.agent;
      const rap = agent ? rapportOf(state, agent) : R.homeRapport(state, site.id);
      const name = tagName(profile, rap + 1);
      const as = profile.voice;
      const placeId = this.placeOf(site);
      const greet = mood === 'biasa' && rap === 0 && regionOf(placeId) && Math.random() < 0.35
        ? `${localGreeting(placeId)} Ada perlu apa, Dek?`
        : pick(H.OPEN_GREET[mood !== 'biasa' ? mood : rap >= 5 ? 'akrab' : rap >= 1 ? 'kenal' : 'biasa']);
      const extra = [
        { label: 'Siapa saja yang tinggal di sini?', value: 'kenal' },
        { label: 'Boleh minta air minum?', value: 'minum' },
        { label: 'Numpang tanya jalan ke orang yang butuh bantuan', value: 'arah' },
        { label: 'Boleh numpang duduk sebentar?', value: 'mampir' },
      ];
      let first = greet;
      for (;;) {
        const choice = await g.converse({
          name, as, greet: first, model: host.mesh, extra,
          answers: { daerah: () => pick(localTopics(placeId, profile.arch)), jalan: () => pick(T.FOLK_ROAD) },
        });
        if (!choice) break;
        first = 'Ada lagi yang mau ditanyakan?';
        await this.hostAnswer(site, profile, choice, name, as);
      }
      this.gainRapport(site, 1);
      state.rep = clampRep((state.rep ?? 50) + REP_EVENT.ngobrol);
      g.persist();
    } finally {
      site.visiting = false;
      site.host = null;
      this.crowd.clearBubble(host);
      if (!outside) {
        this.closeDoor(site);
        setTimeout(() => { if (!site.visiting) { host.mesh.visible = false; site.slot = null; } }, 350);
      } else site.slot = null; // susun ulang posisi di teras
    }
  }

  async hostAnswer(site, profile, choice, name, as) {
    const g = this.game, { state, ui, player: pl, audio } = g;
    if (choice === 'kenal') {
      const list = this.members(site).map((m) => `${m.name} (${m.title.toLowerCase()})`);
      const names = list.length > 1 ? `${list.slice(0, -1).join(', ')} dan ${list[list.length - 1]}` : list[0];
      await ui.dialog([[T.ME, 'Siapa saja yang tinggal di sini?'], [name, H.WHO_LIVES(names), as]]);
    } else if (choice === 'minum') {
      const now = state.playSeconds || g.time;
      if (R.canAskWater(state, site.id, now)) {
        await ui.dialog([[T.ME, 'Boleh minta air minum? Haus sekali.'], [name, pick(H.GIVE_WATER), as]]);
        state.homes ||= {};
        state.homes[site.id] = { ...(state.homes[site.id] || { r: 0 }), water: now };
        const secs = this.buffSeconds(35);
        pl.boost = Math.max(pl.boost || 0, secs);
        audio.play('pick');
        ui.toast(`Segar! Tenaga naik ${secs} detik.`, 'good');
      } else await ui.dialog([[T.ME, 'Boleh minta air lagi?'], [name, pick(H.NO_MORE_WATER), as]]);
    } else if (choice === 'arah') {
      const open = g.npcs.filter((n) => !state.done.includes(n.quest.id));
      let line = H.DIRECTION_NONE;
      if (open.length) {
        const here = site.it;
        const n = open.reduce((a, b) => (dist(a, here) < dist(b, here) ? a : b));
        line = H.DIRECTION(n.name, placeById(n.quest.place)?.name || 'sana', compass(n.x - here.x, n.z - here.z), distanceWords(dist(n, here)));
      }
      await ui.dialog([[T.ME, 'Numpang tanya, ada yang butuh bantuan di sekitar sini?'], [name, line, as]]);
    } else if (choice === 'mampir') {
      const rap = site.agent ? rapportOf(state, site.agent) : R.homeRapport(state, site.id);
      if (R.welcomesIn(profile, rap, this.effectiveRep())) {
        await ui.dialog([[T.ME, 'Boleh numpang duduk sebentar? Capek di jalan.'], [name, pick(H.INVITE_IN), as], [name, pick(H.SNACK), as]]);
        state.hour = (state.hour + 0.5) % 24;
        site.invitedUntil = this.time + 600;
        const secs = this.buffSeconds(90);
        pl.boost = Math.max(pl.boost || 0, secs);
        this.gainRapport(site, 1);
        audio.play('ok');
        ui.toast(`Istirahat di teras setengah jam. Tenaga pulih (${secs} detik), dapat bekal camilan.`, 'good');
      } else await ui.dialog([[T.ME, 'Boleh numpang duduk sebentar?'], [name, pick(H.REFUSE_IN), as]]);
    }
  }

  // ---------- Warung, toko, kios ----------
  async shop(site, kind) {
    const g = this.game, { state, ui, player: pl, audio, street } = g;
    const A = site.actors;
    const who = kind === 'warung' ? A.seller : kind === 'toko' ? A.keeper : A.cashier;
    const menu = kind === 'warung' ? R.WARUNG_MENU : kind === 'toko' ? R.TOKO_MENU : R.KIOS_MENU;
    const name = kind === 'kios' ? 'Kasir SPBU' : who.p.name;
    const as = who.voice;
    g.partner = who.mesh;
    site.visiting = true;
    try {
      let line = pick(kind === 'warung' ? H.SELLER_GREET : kind === 'toko' ? H.KEEPER_GREET : H.CASHIER_GREET);
      let first = true;
      for (;;) {
        const jalu = pl.motorDistance() < 30;
        const options = [
          ...menu.map((m) => ({ label: `${m.label} (${money(this.shopPrice(m.price))})`, value: m.id })),
          kind === 'warung' && jalu && street.tank <= 92 && { label: `Bensin eceran untuk Si Jalu (${money(street.deal('eceran').price)})`, value: 'bensin' },
          kind === 'kios' && { label: 'Numpang ke toilet (Rp2.000)', value: 'toilet' },
          kind !== 'kios' && { label: 'Ngobrol dulu', value: 'ngobrol' },
          { label: 'Sudah, makasih', value: 'pamit' },
        ].filter(Boolean);
        const choice = await ui.choice(name, line, options, { as, silent: !first });
        first = false;
        if (!choice || choice === 'pamit') break;
        if (choice === 'bensin') { await street.refuel('eceran'); g.partner = who.mesh; line = 'Ada lagi?'; continue; }
        if (choice === 'toilet') {
          if (state.money < 2000) { line = 'Uangnya kurang? Ya sudah, gratis. Jangan bilang-bilang.'; continue; }
          state.money -= 2000;
          audio.play('coin');
          ui.toast(pick(H.TOILET));
          line = 'Ada lagi, Kak?';
          continue;
        }
        if (choice === 'ngobrol') {
          await g.converse({
            name, as, greet: pick(H.SELLER_THANKS.concat(H.SELLER_IDLE)), model: who.mesh,
            answers: { daerah: () => pick(localTopics(this.placeOf(site), who.p.arch)), jalan: () => pick(T.FOLK_ROAD) },
          });
          g.partner = who.mesh;
          line = 'Jadi, mau beli apa?';
          continue;
        }
        const item = menu.find((m) => m.id === choice);
        const cost = this.shopPrice(item.price);
        if (cost > state.money) { await ui.dialog([[name, H.SELLER_POOR, as]]); line = 'Ada yang lain?'; continue; }
        state.money -= cost;
        const secs = this.buffSeconds(item.boost);
        pl.boost = Math.max(pl.boost || 0, secs);
        audio.play('coin');
        ui.toast(`${item.text} -${money(cost)}, tenaga naik ${secs} detik.`, 'good');
        line = pick(H.SELLER_THANKS);
        g.persist();
      }
    } finally {
      site.visiting = false;
    }
  }

  async chatPatron(site, c) {
    const g = this.game;
    c.talking = true;
    try {
      await g.converse({
        name: c.p.name, as: c.voice, greet: pick(H.PATRON_GREET), model: c.mesh,
        answers: { daerah: () => pick(localTopics(this.placeOf(site), c.p.arch)), jalan: () => pick(T.FOLK_ROAD) },
      });
      g.state.rep = clampRep((g.state.rep ?? 50) + REP_EVENT.ngobrol);
      g.persist();
    } finally {
      c.talking = false;
      this.crowd.clearBubble(c);
    }
  }

  async knockWarung(site) {
    const g = this.game, { ui, audio, player: pl, street } = g;
    if (this.knocking || ui.busy) return;
    this.knocking = true;
    try {
      if (this.time - site.knockAt > 25) site.knocks = 0;
      site.knocks++;
      site.knockAt = this.time;
      for (let i = 0; i < 3; i++) setTimeout(() => audio.play('kayu', 0.8), i * 190);
      await wait(1200);
      if (site.knocks < 2) return ui.toast(pick(H.CLOSED_SILENCE));
      const s = site.actors.seller;
      const needy = pl.motorDistance() < 30 && street.tank <= 60;
      if (!needy) {
        const line = pick(H.CLOSED_VOICE);
        g.voice.say(s.voice, line);
        return ui.toast(`Dari dalam warung: "${line}"`);
      }
      site.emergency = true;
      s.mesh.visible = true;
      if (!s.placed) { this.place(s, this.pos(site, R.WARUNG.seller[0], R.WARUNG.seller[1], 0.16), site.it.rot); s.placed = true; }
      g.partner = s.mesh;
      await ui.dialog([[s.p.name, H.CLOSED_FUEL, s.voice]]);
      await street.refuel('eceran');
    } finally {
      site.emergency = false;
      this.knocking = false;
    }
  }

  knockShutter(site) {
    this.game.audio.play('besi', 0.6);
    setTimeout(() => this.game.audio.play('besi', 0.5), 220);
    this.game.ui.toast(pick(H.SHOP_CLOSED));
  }

  // ---------- Bengkel ----------
  bengkelFee(site) {
    const g = this.game, pl = g.player;
    if (g.crew.has('montir') || R.homeRapport(g.state, site.id) >= 3) return 0;
    return priced(R.BENGKEL.price, pl.rules.price * (pl.mods?.repairPriceMul ?? 1));
  }

  async visitBengkel(site, { emergency = false } = {}) {
    const g = this.game, { state, ui, player: pl, audio } = g;
    const m = site.actors.mechanic;
    site.visiting = true;
    g.partner = m.mesh;
    try {
      const fee = this.bengkelFee(site);
      let greet = emergency ? H.MECHANIC_EMERGENCY : pick(H.MECHANIC_GREET);
      for (;;) {
        const jalu = pl.motorDistance() < 30;
        const tire = pl.jalu?.tire ?? state.tire;
        const topics = Object.entries(H.MECHANIC_TOPICS);
        const extra = [
          jalu && { label: tire >= 98 ? 'Cek angin ban Si Jalu (gratis)' : `Tambal & servis ban Si Jalu (${fee ? money(fee) : 'gratis'})`, value: 'servis' },
          ...topics.map(([value, [label]]) => ({ label, value })),
        ].filter(Boolean);
        const choice = await g.converse({
          name: m.p.name, as: m.voice, greet, model: m.mesh, extra,
          answers: { daerah: () => pick(localTopics(this.placeOf(site), 'montir')), jalan: () => pick(T.FOLK_ROAD) },
        });
        if (!choice) break;
        if (choice === 'servis') {
          if (tire >= 98) {
            await ui.dialog([[m.p.name, H.MECHANIC_PATCH_OK, m.voice]]);
          } else if (fee > state.money) {
            await ui.dialog([[m.p.name, 'Uangnya kurang, Bang. Ya sudah, kali ini tambal dulu, bayarnya besok kalau lewat lagi.', m.voice]]);
            pl.tire = 100;
            state.tire = 100;
            if (pl.jalu) pl.jalu.tire = 100;
            audio.play('ok');
            ui.toast('Ban Si Jalu ditambal gratis oleh montir bengkel.', 'good');
          } else {
            state.money -= fee;
            pl.tire = 100;
            state.tire = 100;
            if (pl.jalu) pl.jalu.tire = 100;
            audio.play('ok');
            await ui.dialog([[m.p.name, pick(H.MECHANIC_PATCH_DONE), m.voice]]);
            ui.toast(fee ? `Ban Si Jalu beres: -${money(fee)}` : 'Ban Si Jalu diservis gratis!', 'good');
          }
          this.gainRapport(site, 1);
          g.persist();
          greet = 'Ada keluhan lain di motor, Bang?';
          continue;
        }
        const t = H.MECHANIC_TOPICS[choice];
        if (!t) break;
        await ui.dialog([[T.ME, t[0]], [m.p.name, t[1], m.voice]]);
        greet = 'Ada lagi, Bang?';
      }
    } finally {
      site.visiting = false;
    }
  }

  async knockBengkel(site) {
    const g = this.game, { ui, audio, player: pl } = g;
    if (this.knocking || ui.busy) return;
    this.knocking = true;
    try {
      for (let i = 0; i < 2; i++) setTimeout(() => audio.play('besi', 0.65), i * 210);
      await wait(1100);
      if (pl.motorDistance() < 30 && pl.tire <= 15) {
        site.emergency = true;
        const m = site.actors.mechanic;
        m.mesh.visible = true;
        if (!m.placed) { this.place(m, this.pos(site, R.BENGKEL.mechanic[0], R.BENGKEL.mechanic[1]), site.it.rot); m.placed = true; }
        await this.visitBengkel(site, { emergency: true });
      } else ui.toast(pick(H.MECHANIC_CLOSED));
    } finally {
      site.emergency = false;
      this.knocking = false;
    }
  }

  // ---------- SPBU ----------
  async chatAttendant(site, a) {
    const g = this.game, { player: pl, street } = g;
    site.visiting = true;
    try {
      const topics = Object.entries(H.ATTENDANT_TOPICS);
      let greet = pick(H.ATTENDANT_GREET);
      for (;;) {
        const canFill = pl.motorDistance() < 26 && street.tank <= 92;
        const extra = [
          canFill && { label: `Isi penuh bensin Si Jalu (${money(street.deal('spbu').price)})`, value: 'isi' },
          ...topics.map(([value, [label]]) => ({ label, value })),
        ].filter(Boolean);
        const choice = await g.converse({
          name: 'Petugas SPBU', as: 'Petugas SPBU', greet, model: a.mesh, extra,
          answers: { daerah: () => pick(localTopics(this.placeOf(site), 'pemuda')), jalan: () => H.ATTENDANT_TOPICS.jalan[1] },
        });
        if (choice === 'isi') {
          await street.refuel('spbu');
          greet = 'Ada lagi, Kak?';
          continue;
        }
        const t = H.ATTENDANT_TOPICS[choice];
        if (!t) break;
        await g.ui.dialog([[T.ME, t[0]], ['Petugas SPBU', t[1]]]);
        greet = 'Ada lagi, Kak?';
      }
    } finally {
      site.visiting = false;
    }
  }
}
