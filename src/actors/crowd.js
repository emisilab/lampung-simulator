// Warga yang hidup sendiri: punya rumah, pekerjaan, jadwal harian, berteduh saat hujan,
// mengobrol dengan warga lain, dan bisa diajak jadi teman jalan.
// Aturan keputusannya ada di game/npc-rules.js; berkas ini hanya menggerakkan dan menggambar.
import * as THREE from 'three';
import { person, animatePerson, sit, umbrella } from '../world/models.js';
import { PLACES } from '../world/geo.js';
import { rng, angleDamp, clamp } from '../core/math.js';
import { crowdPlan, makeProfile, effectiveActivity, ambientLine, pickExchange, tagName, ARCHETYPES } from '../game/npc-rules.js';
import { usesUmbrella } from '../world/fxrules.js';
import { localTopics } from '../game/local-rules.js';
import { SHELTER_BUILDING_TYPES, shelterSpotFor, SHELTER_CHAT, isRaining } from '../game/shelter-rules.js';

const HOME_TYPES = ['tembok1', 'tembok2', 'tembok3', 'panggung1', 'panggung2', 'bali', 'ruko'];
const COVER_TYPES = SHELTER_BUILDING_TYPES;
const SEE = 330; // di luar jarak ini warga dibekukan
const DRAW = 150;
const UMBRELLAS = [0xb8231a, 0x1f5c8a, 0x2e2e36, 0x1f7a4a, 0xd9a520, 0x7a2f6b]; // di luar jarak ini warga tidak digambar (hemat tenaga grafis)
const NEAR = 120; // di dalam jarak ini warga bertabrakan dengan bangunan
const SOCIAL = new Set(['social', 'errand', 'wander', 'rest', 'work', 'eat', 'guard', 'shelter']);
const ROAM = { wander: 1.6, play: 3.4, social: 0.9, errand: 1.9, rest: 0, eat: 0, work: 0, school: 0.5, guard: 0, shelter: 0, sleep: 1.4 };

const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Crowd {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.rand = rng(31337);
    this.agents = [];
    this.temps = [];
    this.bubbles = new Set();
    this.chats = [];
    this.pairTimer = 0;
    this.waveCooldown = 0;
    this.wasRaining = false;
    this.shelterSlots = new Map();
    this.hajatans = [];
    this.items = new Map();
    for (const it of world.settlement.items) {
      if (!this.items.has(it.type)) this.items.set(it.type, []);
      this.items.get(it.type).push(it);
    }
    this.buildTag();
    this.build();
  }

  // ---------- Membangun ----------
  build() {
    const taken = new Set();
    for (const place of PLACES)
      crowdPlan(this.rand, place.id).forEach((arch, n) => this.spawn(makeProfile(this.rand, arch, place.id, n, taken), place));
    // Petugas ronda berjaga di pos sepanjang jalan sepi.
    this.world.settlement.posts.slice(0, 14).forEach((post, i) => {
      const home = { x: post.x, z: post.z };
      for (let k = 0; k < 2; k++) {
        const prof = makeProfile(this.rand, 'ronda', `pos${i}`, k, taken);
        this.spawn(prof, { id: `pos${i}`, x: post.x, z: post.z, pad: 12 }, { home, work: { x: post.x + k * 1.6 - 0.8, z: post.z + 1.2 } });
      }
    });
  }

  nearestItem(types, x, z, maxD = 140) {
    let best = null, bd = maxD;
    for (const t of types) for (const it of this.items.get(t) || []) {
      const d = Math.hypot(it.x - x, it.z - z);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  front(it, off = 1) {
    const r = (it.r || 4) * off;
    return { x: it.x + Math.sin(it.rot) * r, z: it.z + Math.cos(it.rot) * r };
  }

  free(x, z) {
    for (let i = 0; i < 30; i++) {
      const a = i * 2.4, r = Math.sqrt(i) * 1.1;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (this.world.ground(px, pz) < 1 || this.world.terrain.onRoad(px, pz, 4)) continue;
      const probe = { x: px, z: pz };
      if (!this.world.resolve(probe, 0.6)) return { x: px, z: pz };
    }
    return { x, z };
  }

  freeAt(p) {
    return this.free(p.x, p.z);
  }

  anchors(p, place) {
    const a = this.rand() * Math.PI * 2, d = 12 + this.rand() * place.pad * 0.8;
    const cx = place.x + Math.cos(a) * d, cz = place.z + Math.sin(a) * d;
    const house = this.nearestItem(HOME_TYPES, cx, cz, 90);
    const home = this.freeAt(house ? this.front(house, 1.1) : { x: cx, z: cz });
    const arch = ARCHETYPES[p.arch];
    let work;
    switch (arch.work) {
      case 'warung': case 'bengkel': {
        const it = this.nearestItem(arch.work === 'bengkel' ? ['bengkel', 'warung'] : ['warung', 'ruko'], place.x, place.z, 160);
        work = it ? this.front(it, 0.95) : null;
        break;
      }
      case 'sekolah': case 'masjid': {
        const it = this.nearestItem([arch.work], place.x, place.z, 220);
        work = it ? this.front(it, 1.1) : null;
        break;
      }
      case 'dermaga': {
        let best = null, bd = 450;
        for (const dk of this.world.docks) if (Math.hypot(dk.x - place.x, dk.z - place.z) < bd) { bd = Math.hypot(dk.x - place.x, dk.z - place.z); best = dk; }
        work = best ? { x: best.x + best.dx * 2.5, z: best.z + best.dz * 2.5 } : null;
        break;
      }
      case 'ladang': {
        const b = this.rand() * Math.PI * 2, r = place.pad * (0.95 + this.rand() * 0.7);
        work = { x: place.x + Math.cos(b) * r, z: place.z + Math.sin(b) * r };
        break;
      }
      default: work = null;
    }
    work = this.freeAt(work || home);
    return { home, work };
  }

  spawn(profile, place, preset = null) {
    const mesh = person({ ...profile.look });
    const at = preset || this.anchors(profile, place);
    mesh.position.set(at.home.x, this.world.ground(at.home.x, at.home.z), at.home.z);
    mesh.visible = false;
    this.scene.add(mesh);
    const a = {
      id: profile.id, p: profile, mesh, place, voice: profile.voice, home: at.home, work: at.work,
      act: '', state: 'idle', goal: null, arrived: true, timer: this.rand() * 3, yaw: this.rand() * 6, speed: 0,
      fresh: true, hidden: false, talking: false, crew: false, ride: null, sitting: false, chatWait: this.rand() * 20,
      stuck: 0, bubble: null, errand: null, waved: -99, dodge: null, heads: this.rand() * 6,
    };
    this.agents.push(a);
    return a;
  }

  // Payung dibuka saat hujan; dibuat hanya ketika pertama kali dibutuhkan.
  shade(a, rain) {
    const open = !a.ride && a.mesh.visible && !a.sitting && usesUmbrella(a.p.arch, a.crew ? 'wander' : a.act, rain);
    if (open && !a.umbrella) {
      a.umbrella = umbrella(UMBRELLAS[(a.id.length + a.p.name.length) % UMBRELLAS.length]);
      a.mesh.add(a.umbrella);
    }
    if (a.umbrella) a.umbrella.visible = open;
    // Tangan kanan terangkat memegang gagang.
    if (open) a.mesh.userData.arms[1].rotation.set(-1.35, 0, 0);
  }

  byId(id) {
    return this.agents.find((a) => a.id === id) || this.temps.find((a) => a.id === id) || null;
  }

  // Pengemudi atau saksi yang muncul sebentar.
  spawnTemp(archId, x, z, { name, life = 90 } = {}) {
    const profile = makeProfile(this.rand, archId, 'jalan', this.temps.length + Math.floor(this.rand() * 99));
    if (name) profile.name = name;
    const a = this.spawn(profile, { id: 'jalan', x, z, pad: 10 }, { home: { x, z }, work: { x, z } });
    a.temp = life;
    a.fresh = false;
    a.act = 'script';
    a.mood = 'stand';
    a.mesh.visible = true;
    a.mesh.position.set(x, this.world.ground(x, z), z);
    this.temps.push(a);
    return a;
  }

  // ---------- Tampilan: gelembung ucapan dan papan nama ----------
  buildTag() {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 72;
    this.tagCanvas = c;
    this.tagTex = new THREE.CanvasTexture(c);
    this.tagTex.colorSpace = THREE.SRGBColorSpace;
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tagTex, depthTest: false, transparent: true }));
    this.tag.scale.set(1.5, 0.28, 1);
    this.tag.renderOrder = 10;
    this.tag.visible = false;
    this.tagText = '';
    this.scene.add(this.tag);
  }

  showTag(a) {
    const rap = a.id ? this.rapport?.(a.id) || 0 : 0;
    const text = a.tag || (a.temp ? a.p.name : tagName(a.p, rap));
    const warm = a.tag ? !!a.tagWarm : rap >= 5;
    const sig = `${text}|${warm ? 1 : 0}`;
    if (sig !== this.tagText) {
      this.tagText = sig;
      const g = this.tagCanvas.getContext('2d');
      g.clearRect(0, 0, 384, 72);
      g.fillStyle = 'rgba(36,20,15,0.82)';
      g.beginPath();
      g.roundRect(2, 6, 380, 60, 16);
      g.fill();
      g.fillStyle = warm ? '#ffd86b' : '#fff1d0';
      g.font = '700 32px "Avenir Next", "Helvetica Neue", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 192, 38, 360);
      this.tagTex.needsUpdate = true;
    }
    const m = a.mesh;
    this.tag.visible = true;
    const scale = a.p?.look?.scale || 1;
    this.tag.position.set(m.position.x, m.position.y + 1.78 * scale + 0.22, m.position.z);
  }

  // Gelembung ucapan. Teks panjang dipotong jadi dua baris.
  say(a, text, secs = 3.4, tone = 'biasa') {
    if (!a || !a.mesh.visible || !this.player || dist(a.mesh.position, this.player.pos) > 34) return;
    this.clearBubble(a);
    const words = text.split(' ');
    const lines = [''];
    for (const w of words) {
      const last = lines[lines.length - 1];
      if ((last + ' ' + w).trim().length > 24 && lines.length < 3) lines.push(w);
      else lines[lines.length - 1] = (last + ' ' + w).trim();
    }
    const c = document.createElement('canvas');
    const g = c.getContext('2d');
    const font = '600 30px "Avenir Next", "Helvetica Neue", sans-serif';
    g.font = font;
    const w = Math.ceil(Math.max(...lines.map((l) => g.measureText(l).width))) + 36, h = lines.length * 38 + 26;
    c.width = w;
    c.height = h + 14;
    g.font = font;
    g.fillStyle = tone === 'teriak' ? '#fff2f0' : '#fffbef';
    g.strokeStyle = tone === 'teriak' ? '#b3262b' : '#5a3b24';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(3, 3, w - 6, h - 6, 16);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(w / 2 - 9, h - 4);
    g.lineTo(w / 2, h + 12);
    g.lineTo(w / 2 + 9, h - 4);
    g.fill();
    g.fillStyle = tone === 'teriak' ? '#8a1515' : '#2a1a10';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, w / 2, 26 + i * 38));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
    const k = 0.0105;
    sprite.scale.set(c.width * k, c.height * k, 1);
    sprite.center.set(0.5, 0);
    sprite.renderOrder = 11;
    this.scene.add(sprite);
    a.bubble = { sprite, t: secs, lift: lines.length * 0.02 };
    this.bubbles.add(a);
  }

  clearBubble(a) {
    if (!a.bubble) return;
    this.scene.remove(a.bubble.sprite);
    a.bubble.sprite.material.map.dispose();
    a.bubble.sprite.material.dispose();
    a.bubble = null;
    this.bubbles.delete(a);
  }

  updateBubbles(dt) {
    for (const a of this.bubbles) {
      a.bubble.t -= dt;
      if (a.bubble.t <= 0 || !a.mesh.visible) { this.clearBubble(a); continue; }
      const m = a.mesh;
      a.bubble.sprite.position.set(m.position.x, m.position.y + 1.78 * a.p.look.scale + 0.38 + (a.sitting ? -0.3 : 0), m.position.z);
    }
  }

  // ---------- Gerak ----------
  walk(a, dt, tx, tz, speed, solid) {
    const m = a.mesh;
    const dx = tx - m.position.x, dz = tz - m.position.z, d = Math.hypot(dx, dz);
    if (d < 0.06) return 0;
    a.yaw = Math.atan2(dx, dz);
    const s = Math.min(speed * (a.p.pace || 1), d / dt);
    const px = m.position.x, pz = m.position.z;
    m.position.x += (dx / d) * s * dt;
    m.position.z += (dz / d) * s * dt;
    if (solid) this.world.resolve(m.position, 0.35);
    const g = this.world.ground(m.position.x, m.position.z);
    if (g < 0.35) {
      m.position.x = px;
      m.position.z = pz;
      a.stuck += dt * 2;
      return 0;
    }
    if (Math.hypot(m.position.x - px, m.position.z - pz) < s * dt * 0.3) a.stuck += dt;
    else a.stuck = Math.max(0, a.stuck - dt);
    m.position.y = g;
    a.speed = s;
    return s;
  }

  // Titik berteduh terdekat tepat di bawah kanopi/teras/saung/SPBU/tenda hajatan.
  cover(a) {
    const p = a.mesh.position;
    let best = null;
    let bd = 95;
    for (const t of COVER_TYPES) {
      for (const it of this.items.get(t) || []) {
        const d = Math.hypot(it.x - p.x, it.z - p.z);
        if (d < bd) { bd = d; best = it; }
      }
    }
    for (const s of this.world.shops || []) {
      if (s.bx == null || s.bz == null) continue;
      const d = Math.hypot(s.bx - p.x, s.bz - p.z);
      if (d < bd) { bd = d; best = { type: 'story', x: s.bx, z: s.bz, rot: s.rot || 0 }; }
    }
    for (const hj of this.hajatans || []) {
      const d = Math.hypot(hj.x - p.x, hj.z - p.z);
      if (d < bd) { bd = d; best = { type: 'hajatan', x: hj.x, z: hj.z, rot: hj.rot || 0 }; }
    }
    if (!best) return this.freeAt(a.home);
    const key = `${Math.round(best.x)},${Math.round(best.z)}`;
    const slot = this.shelterSlots.get(key) || 0;
    this.shelterSlots.set(key, slot + 1);
    a.shelterYaw = best.rot || 0;
    return shelterSpotFor(best, slot);
  }

  errandGoal(a) {
    const place = a.place, p = a.mesh.position;
    const kinds = a.p.arch === 'ibu' ? [['warung'], ['warung'], ['masjid'], ['sekolah']] : a.p.arch === 'guru' || a.p.arch === 'pelajar' || a.p.arch === 'anak' ? [['sekolah'], ['warung']] : [['warung'], ['masjid'], ['bengkel']];
    const kind = kinds[Math.floor(this.rand() * kinds.length)];
    const it = this.nearestItem(kind, place.x + (this.rand() - 0.5) * 60, place.z + (this.rand() - 0.5) * 60, 170);
    return this.freeAt(it ? this.front(it, 0.95) : { x: p.x + (this.rand() - 0.5) * 30, z: p.z + (this.rand() - 0.5) * 30 });
  }

  // Mulai kegiatan baru.
  enter(a, act) {
    a.act = act;
    a.arrived = false;
    a.timer = 0;
    this.stand(a);
    switch (act) {
      case 'sleep': a.goal = a.home; break;
      case 'work': case 'school': a.goal = a.work; break;
      case 'guard': a.goal = a.work; break;
      case 'shelter': a.goal = this.cover(a); break;
      case 'errand': a.goal = this.errandGoal(a); break;
      case 'eat': a.goal = a.p.arch === 'pemuda' || a.p.arch === 'pedagang' ? a.work : a.home; break;
      case 'rest': a.goal = this.free(a.home.x + 1.2, a.home.z + 1.2); break;
      case 'social': a.goal = this.free(a.work.x + (this.rand() - 0.5) * 6, a.work.z + (this.rand() - 0.5) * 6); break;
      default: a.goal = null; a.arrived = true;
    }
    if (a.fresh) {
      a.fresh = false;
      // Pertama kali terlihat: langsung berada di tempat kegiatannya, jangan keluar rumah berbondong-bondong.
      const g = a.goal || a.home;
      a.mesh.position.set(g.x + (this.rand() - 0.5) * 1.5, this.world.ground(g.x, g.z), g.z + (this.rand() - 0.5) * 1.5);
      a.arrived = true;
      this.arrive(a);
    }
  }

  stand(a) {
    a.sitting = false;
    a.mesh.visible = true;
    a.hidden = false;
    a.mesh.position.y = this.world.ground(a.mesh.position.x, a.mesh.position.z);
  }

  arrive(a) {
    a.arrived = true;
    a.timer = 0;
    if (a.act === 'sleep') {
      a.hidden = true;
      a.mesh.visible = false;
    } else if (a.act === 'rest' || a.act === 'eat') a.sitting = true;
  }

  // Dipanggil tiap frame untuk warga yang bukan teman jalan.
  live(a, dt, ctx) {
    const m = a.mesh, d = dist(m.position, ctx.player.pos);
    a.timer += dt;
    // Pemain bicara: berhenti dan menghadap.
    if (a.talking) {
      m.rotation.y = angleDamp(m.rotation.y, Math.atan2(ctx.player.pos.x - m.position.x, ctx.player.pos.z - m.position.z), 8, dt);
      a.speed = 0;
      animatePerson(m, dt, 0);
      return;
    }
    if (a.hidden) return;
    // Sedang mengobrol dengan warga lain: gerak diatur updateChats.
    if (a.chat) {
      animatePerson(m, dt, a.speed);
      this.pose(a);
      return;
    }
    const solid = d < NEAR;
    // Menghindar dari kendaraan yang melaju ke arahnya.
    if (a.dodge) {
      a.dodge.t -= dt;
      m.position.x += a.dodge.x * 3.6 * dt;
      m.position.z += a.dodge.z * 3.6 * dt;
      m.position.y = this.world.ground(m.position.x, m.position.z);
      a.speed = 3.6;
      if (a.dodge.t <= 0) a.dodge = null;
    } else if (a.goal && !a.arrived) {
      const fast = a.act === 'shelter' ? 3.6 : a.act === 'play' ? 3 : 1.7;
      const s = this.walk(a, dt, a.goal.x, a.goal.z, d > SEE * 0.7 ? 6 : fast, solid);
      if (Math.hypot(a.goal.x - m.position.x, a.goal.z - m.position.z) < 0.9) this.arrive(a);
      else if (a.stuck > 3.5) { a.stuck = 0; this.arrive(a); } // buntu: anggap sudah sampai
      if (!s) a.speed = 0;
    } else this.loiter(a, dt, solid);
    if (a.sitting) {
      sit(m);
      m.position.y = this.world.ground(m.position.x, m.position.z) - 0.3 * a.p.look.scale;
    } else {
      animatePerson(m, dt, a.speed);
      this.pose(a);
    }
    if (a.speed > 0.1 || a.dodge) m.rotation.y = angleDamp(m.rotation.y, a.yaw, 9, dt);
  }

  // Warga sementara (sopir, pemilik) yang geraknya diatur kejadian: berdiri, kabur, mengejar, atau menunggu.
  tempStep(a, dt, ctx) {
    const m = a.mesh, pl = ctx.player;
    a.moodT = (a.moodT || 0) + dt;
    a.speed = 0;
    const toward = Math.atan2(pl.pos.x - m.position.x, pl.pos.z - m.position.z);
    if (a.mood === 'flee') {
      this.walk(a, dt, m.position.x - Math.sin(toward) * 6, m.position.z - Math.cos(toward) * 6, 5.4, true);
      if (a.moodT > 2.6) this.mood(a, 'stand');
    } else if (a.mood === 'chase') {
      this.walk(a, dt, pl.pos.x, pl.pos.z, 5.8, true);
      if (a.moodT > 4.5 || dist(m.position, pl.pos) < 1.4) this.mood(a, 'stand');
    } else a.yaw = toward;
    if (a.mood === 'sit') {
      sit(m);
      m.position.y = this.world.ground(m.position.x, m.position.z) - 0.3 * a.p.look.scale;
    } else {
      animatePerson(m, dt, a.speed);
      this.pose(a);
    }
    m.rotation.y = angleDamp(m.rotation.y, a.yaw, 9, dt);
  }

  mood(a, mood) {
    a.mood = mood;
    a.moodT = 0;
    a.sitting = mood === 'sit';
    if (mood !== 'sit') a.mesh.position.y = this.world.ground(a.mesh.position.x, a.mesh.position.z);
  }

  // Gerakan kecil sesuai kegiatan.
  loiter(a, dt, solid) {
    const m = a.mesh;
    a.speed = 0;
    const roam = ROAM[a.act] ?? 0;
    if (a.act === 'errand' && a.timer > 6 + a.p.traits.chatty * 6) {
      this.say(a, ambientLine(this.rand, a.p.arch, 'errand'), 2.8);
      this.enter(a, 'errand');
      return;
    }
    if (a.act === 'play' || a.act === 'wander' || a.act === 'social' || a.act === 'school') {
      if (a.timer > 1.5 + this.rand() * 3 && (a.act !== 'social' || this.rand() < 0.4)) {
        a.timer = 0;
        const around = a.act === 'wander' || a.act === 'play' ? a.place : a.work;
        const spread = a.act === 'wander' ? 26 : a.act === 'play' ? 22 : 5;
        const tx = around.x + (this.rand() - 0.5) * spread * 2, tz = around.z + (this.rand() - 0.5) * spread * 2;
        a.goal = this.rand() < 0.6 ? { x: a.mesh.position.x + (this.rand() - 0.5) * 8, z: a.mesh.position.z + (this.rand() - 0.5) * 8 } : { x: tx, z: tz };
        a.arrived = false;
      }
    } else if (roam && a.timer > 4 && this.rand() < dt * 0.4) {
      a.goal = { x: m.position.x + (this.rand() - 0.5) * 3, z: m.position.z + (this.rand() - 0.5) * 3 };
      a.arrived = false;
      a.timer = 0;
    }
    // Warga yang baru berteduh: arahkan pandang keluar menonton hujan & sesekali menyapa.
    if (a.act === 'shelter' && a.arrived && a.shelterYaw != null) {
      const d = dist(m.position, this.player.pos);
      if (d < 8) a.yaw = Math.atan2(this.player.pos.x - m.position.x, this.player.pos.z - m.position.z);
      else a.yaw = a.shelterYaw;
      m.rotation.y = angleDamp(m.rotation.y, a.yaw, 5, dt);
      if (a.timer > 3 && !a.bubble && d < 18 && this.rand() < dt * 0.08) {
        this.say(a, SHELTER_CHAT.huddle[Math.floor(this.rand() * SHELTER_CHAT.huddle.length)], 3.2);
      }
      return;
    }
    // Sesekali menggumam sendiri.
    if (a.timer > 2 && !a.bubble && this.rand() < dt * 0.04 * (0.4 + a.p.traits.chatty)) {
      const near = dist(m.position, this.player.pos) < 22;
      if (near) {
        const local = a.act !== 'sleep' && this.rand() < 0.25 ? localTopics(a.p.place, a.p.arch).filter((t) => t.length < 75) : [];
        this.say(a, local.length ? local[Math.floor(this.rand() * local.length)] : ambientLine(this.rand, a.p.arch, a.act === 'sleep' ? 'night' : a.act), 3);
      }
    }
    void solid;
  }

  pose(a) {
    const u = a.mesh.userData, t = this.time * 3 + u.phase;
    u.arms[0].rotation.z = 0;
    u.body.rotation.x = 0;
    if (a.waving > 0) {
      u.arms[0].rotation.z = -2.5 + Math.sin(this.time * 14) * 0.35;
      return;
    }
    if (a.speed > 0.3) return;
    if (a.act === 'work' && a.arrived) {
      const arch = a.p.arch;
      if (arch === 'petani' || arch === 'nelayan') {
        u.arms[0].rotation.x = -0.9 + Math.sin(t) * 0.7;
        u.arms[1].rotation.x = -0.9 + Math.sin(t + 0.4) * 0.7;
        u.body.rotation.x = 0.25 + Math.sin(t) * 0.12;
      } else u.arms[1].rotation.x = -0.6 + Math.sin(t * 1.4) * 0.35;
    } else if (a.chat) u.arms[1].rotation.x = -0.5 + Math.sin(t * 1.2) * 0.4;
    else if (a.act === 'play') u.arms[0].rotation.z = -1.2 + Math.sin(t * 2) * 0.4;
  }

  // ---------- Teman jalan ----------
  setCrew(a, on) {
    a.crew = on;
    a.talking = false;
    if (on) {
      a.hidden = false;
      a.mesh.visible = true;
      a.fresh = false;
      this.stand(a);
      this.clearChat(a);
    } else {
      a.ride = null;
      a.fresh = true;
      a.act = '';
      // Pulang ke daerah asalnya kalau ditinggal jauh.
      a.place = PLACES.reduce((b, p) => (dist(a.mesh.position, p) < dist(a.mesh.position, b) ? p : b), PLACES[0]);
    }
  }

  board(a, vehicle, seat) {
    a.ride = { vehicle, seat };
    a.sitting = false;
  }

  unboard(a, x, z) {
    a.ride = null;
    a.mesh.rotation.x = a.mesh.rotation.z = 0;
    a.mesh.visible = true;
    a.mesh.position.set(x, this.world.ground(x, z), z);
  }

  followStep(a, dt, ctx) {
    const m = a.mesh, pl = ctx.player;
    a.speed = 0;
    if (a.ride) {
      const v = a.ride.vehicle, [sx, sy, sz] = v.spec.seats[a.ride.seat];
      m.quaternion.copy(v.mesh.quaternion);
      m.position.set(sx, sy, sz).applyQuaternion(v.mesh.quaternion).add(v.mesh.position);
      m.visible = !v.spec.closed && pl.mode !== 'boat';
      sit(m);
      return;
    }
    const slot = a.slot ?? 0;
    const side = slot ? 1.7 : -1.7;
    const tx = pl.pos.x - Math.sin(pl.heading) * 2.6 + Math.cos(pl.heading) * side;
    const tz = pl.pos.z - Math.cos(pl.heading) * 2.6 - Math.sin(pl.heading) * side;
    const d = dist(m.position, pl.pos);
    if (d > 70 && pl.mode !== 'boat') {
      const spot = this.free(tx, tz);
      m.position.set(spot.x, this.world.ground(spot.x, spot.z), spot.z);
      a.catchUp = true;
    }
    if (a.talking) {
      m.rotation.y = angleDamp(m.rotation.y, Math.atan2(pl.pos.x - m.position.x, pl.pos.z - m.position.z), 8, dt);
      animatePerson(m, dt, 0);
      return;
    }
    const far = Math.hypot(tx - m.position.x, tz - m.position.z);
    if (far > 1.4 && pl.mode !== 'boat') this.walk(a, dt, tx, tz, clamp(1.6 + far * 1.1, 1.6, 7.4), true);
    else if (far <= 1.4) a.yaw = pl.heading;
    m.rotation.y = angleDamp(m.rotation.y, a.yaw, 9, dt);
    animatePerson(m, dt, a.speed);
  }

  // ---------- Obrolan antarwarga ----------
  clearChat(a) {
    const c = this.chats.find((k) => k.a === a || k.b === a);
    if (c) this.endChat(c);
  }

  endChat(c) {
    c.a.chat = c.b.chat = null;
    c.a.chatWait = c.b.chatWait = 25 + this.rand() * 50;
    this.chats.splice(this.chats.indexOf(c), 1);
  }

  pairUp(ctx) {
    const near = this.agents.filter((a) => a.mesh.visible && !a.hidden && !a.crew && !a.chat && !a.talking && a.arrived && a.chatWait <= 0
      && SOCIAL.has(a.act) && dist(a.mesh.position, ctx.player.pos) < 70 && a.p.traits.sociable > 0.35);
    for (const a of near) {
      if (a.chat) continue;
      const b = near.find((o) => o !== a && !o.chat && dist(o.mesh.position, a.mesh.position) < 6 && o.p.traits.sociable > 0.35);
      if (!b || this.rand() > 0.55) continue;
      const lines = pickExchange(this.rand, a.p.arch, b.p.arch, { rain: ctx.wet, rough: ctx.rough });
      const c = { a, b, lines, i: 0, t: 0.4 };
      a.chat = b.chat = c;
      this.chats.push(c);
    }
  }

  updateChats(dt) {
    for (const c of [...this.chats]) {
      const { a, b } = c;
      if (a.crew || b.crew || a.talking || b.talking || a.hidden || b.hidden) { this.endChat(c); continue; }
      // Saling mendekat dan berhadapan.
      for (const [x, y] of [[a, b], [b, a]]) {
        const d = dist(x.mesh.position, y.mesh.position);
        x.yaw = Math.atan2(y.mesh.position.x - x.mesh.position.x, y.mesh.position.z - x.mesh.position.z);
        x.mesh.rotation.y = angleDamp(x.mesh.rotation.y, x.yaw, 7, dt);
        if (d > 1.9 && x === a) this.walk(x, dt, y.mesh.position.x, y.mesh.position.z, 1.3, true);
        else x.speed = 0;
      }
      c.t -= dt;
      if (c.t > 0) continue;
      if (c.i >= c.lines.length) { this.endChat(c); continue; }
      const [who, text] = c.lines[c.i++];
      this.say(who ? b : a, text, 3.1);
      c.t = 3.2 + this.rand();
    }
  }

  // ---------- Reaksi terhadap pemain ----------
  react(a, dt, ctx) {
    const pl = ctx.player, m = a.mesh;
    const d = dist(m.position, pl.pos);
    a.waving = Math.max(0, (a.waving || 0) - dt);
    if (d > 26 || a.talking || a.hidden) return;
    const speed = Math.abs(pl.speed);
    // Menghindar kalau kendaraan melaju ke arahnya.
    if (pl.mode === 'motor' && speed > 5 && d < 9 && !a.dodge && !a.crew && !a.ride) {
      const ahead = ((m.position.x - pl.pos.x) * Math.sin(pl.heading) + (m.position.z - pl.pos.z) * Math.cos(pl.heading)) / d;
      const lateral = Math.abs((m.position.x - pl.pos.x) * Math.cos(pl.heading) - (m.position.z - pl.pos.z) * Math.sin(pl.heading));
      if (ahead > 0.6 && lateral < 2.2) {
        const sign = (m.position.x - pl.pos.x) * Math.cos(pl.heading) - (m.position.z - pl.pos.z) * Math.sin(pl.heading) >= 0 ? 1 : -1;
        a.dodge = { x: Math.cos(pl.heading) * sign, z: -Math.sin(pl.heading) * sign, t: 0.7 };
        a.yaw = Math.atan2(a.dodge.x, a.dodge.z);
        if (!a.bubble) this.say(a, ambientLine(this.rand, a.p.arch, 'honk'), 1.8, 'teriak');
      }
    }
    // Melambai kepada pemain yang lewat.
    if (!a.crew && d < 8 && speed > 1.5 && this.time - a.waved > 40 && a.p.traits.sociable > 0.5 && !a.bubble) {
      a.waved = this.time;
      a.waving = 1.5;
      a.yaw = Math.atan2(pl.pos.x - m.position.x, pl.pos.z - m.position.z);
      this.say(a, ambientLine(this.rand, a.p.arch, 'wave'), 2.2);
    }
  }

  // Klakson: warga di sekitar menoleh dan menegur.
  honk(pos) {
    for (const a of this.agents) {
      if (a.hidden || a.crew || a.talking || dist(a.mesh.position, pos) > 14 || a.bubble) continue;
      if (this.rand() < 0.5) this.say(a, ambientLine(this.rand, a.p.arch, 'honk'), 2, 'teriak');
    }
  }

  // Ada yang dirampok atau dibawa kabur: saksi berteriak. Mengembalikan jumlah saksi.
  alarm(pos, radius = 30) {
    let n = 0;
    for (const a of this.agents) {
      if (a.hidden || a.crew || dist(a.mesh.position, pos) > radius) continue;
      n++;
      a.witness = true;
      if (n <= 3) this.say(a, ambientLine(this.rand, a.p.arch, 'thief'), 4, 'teriak');
    }
    return n;
  }

  witnesses(pos, radius = 30) {
    return this.agents.filter((a) => !a.hidden && !a.crew && a.mesh.visible && dist(a.mesh.position, pos) < radius).length;
  }

  // ---------- Antarmuka ----------
  nearest(pos, range) {
    let best = null, bd = range;
    for (const a of this.agents) {
      if (!a.mesh.visible || a.hidden || a.ride) continue;
      const d = dist(a.mesh.position, pos);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  within(pos, range) {
    return this.agents.filter((a) => a.mesh.visible && !a.hidden && !a.ride && dist(a.mesh.position, pos) < range);
  }

  update(dt, ctx) {
    this.time = ctx.time;
    this.player = ctx.player;
    this.rapport = ctx.rapport;
    this.hajatans = ctx.hajatans || [];
    const pl = ctx.player;
    const rainVal = ctx.rain || 0;
    const rainingNow = isRaining(rainVal);
    const rainStarted = rainingNow && !this.wasRaining;
    if (rainStarted) {
      this.shelterSlots.clear();
      // Hujan baru mulai: hentikan obrolan luar ruangan supaya warga segera lari berteduh!
      for (const c of [...this.chats]) this.endChat(c);
    } else if (!rainingNow && this.wasRaining) {
      this.shelterSlots.clear();
    }
    this.wasRaining = rainingNow;
    let rushShouts = 0;

    this.pairTimer -= dt;
    if (this.pairTimer <= 0) {
      this.pairTimer = 1.1;
      this.pairUp(ctx);
    }
    let tagFor = null, tagD = 7;
    for (const a of this.agents) {
      a.chatWait -= dt;
      if (a.crew) {
        a.mesh.visible = true;
        this.followStep(a, dt, ctx);
      } else {
        const d = dist(a.mesh.position, pl.pos);
        if (d > SEE) { if (!a.fresh && !a.hidden) a.mesh.visible = false; continue; }
        // Jadwal dicek tiap beberapa detik, atau langsung saat hujan mulai/reda.
        if (a.act === 'script') this.tempStep(a, dt, ctx);
        else {
          a.sched = (a.sched ?? this.rand() * 2) - dt;
          if (!a.act || rainStarted || (!rainingNow && a.act === 'shelter')) a.sched = 0;
          const act = a.sched <= 0 ? effectiveActivity(a.p.arch, ctx.hour, rainVal) : a.act;
          if (a.sched <= 0) a.sched = 2 + this.rand();
          if (act !== a.act && !a.talking && !a.chat) {
            // Berganti kegiatan di luar pandangan: langsung pindah, tidak perlu berjalan.
            if (d > 90) a.fresh = true;
            this.enter(a, act);
            if (act === 'shelter' && d < 36 && rushShouts < 3 && !a.bubble) {
              rushShouts++;
              this.say(a, SHELTER_CHAT.rush[Math.floor(this.rand() * SHELTER_CHAT.rush.length)], 2.8);
            }
          }
          this.live(a, dt, ctx);
        }
        // Muncul lagi begitu pemain mendekat; yang jauh atau sedang tidur tidak digambar.
        if (!a.ride) a.mesh.visible = !a.hidden && dist(a.mesh.position, pl.pos) < DRAW;
      }
      this.shade(a, ctx.rain || 0);
      this.react(a, dt, ctx);
      if (a.mesh.visible && !a.ride && !a.hidden) {
        const d = dist(a.mesh.position, pl.pos);
        if (d < tagD) { tagD = d; tagFor = a; }
      }
    }
    for (const a of [...this.temps]) {
      a.temp -= dt;
      if (a.temp <= 0 && !a.talking) {
        this.clearBubble(a);
        this.scene.remove(a.mesh);
        this.temps.splice(this.temps.indexOf(a), 1);
        const i = this.agents.indexOf(a);
        if (i >= 0) this.agents.splice(i, 1);
      }
    }
    if (ctx.extras) {
      for (const a of ctx.extras) {
        if (!a.mesh?.visible) continue;
        const d = dist(a.mesh.position, pl.pos);
        if (d < tagD) { tagD = d; tagFor = a; }
      }
    }
    this.updateChats(dt);
    this.updateBubbles(dt);
    if (tagFor && !ctx.busy) this.showTag(tagFor);
    else this.tag.visible = false;
  }
}
