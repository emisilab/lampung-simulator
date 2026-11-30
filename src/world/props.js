// Simulasi benda lepas: jatuh, memantul, menggelinding di turunan, saling dorong, dan rebah.
import * as THREE from 'three';
import { bake, group, box, cyl, ball } from './models.js';
import { PROPS, planProps } from './propdefs.js';
import { collide, G, MATERIALS } from '../core/physics.js';
import { damp } from '../core/math.js';

const NEAR = 85, FAR = 110;

function model(type) {
  const g = group();
  const d = PROPS[type];
  if (type === 'banBekas') {
    const t = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.11, 6, 12), new THREE.MeshLambertMaterial({ color: 0x1c1c20 }));
    t.rotation.x = Math.PI / 2;
    g.add(t);
  } else if (type === 'drum') g.add(cyl(0.3, 0.3, 0.9, 0x2563a8, 0, 0, 0, 12), cyl(0.32, 0.32, 0.05, 0x1b1f26, 0, 0.22, 0, 12), cyl(0.32, 0.32, 0.05, 0x1b1f26, 0, -0.22, 0, 12));
  else if (type === 'krat') {
    g.add(box(0.46, 0.24, 0.34, 0xc8322b, 0, -0.05, 0));
    for (let i = 0; i < 8; i++) g.add(cyl(0.035, 0.035, 0.18, 0x3f8f4a, -0.15 + (i % 4) * 0.1, 0.14, (i > 3 ? 0.08 : -0.08), 6));
  } else if (type === 'kursi') {
    g.add(box(0.42, 0.05, 0.42, 0x2f7fd0, 0, 0.03, 0), box(0.42, 0.42, 0.05, 0x2f7fd0, 0, 0.2, -0.19));
    for (const x of [-0.17, 0.17]) for (const z of [-0.17, 0.17]) g.add(box(0.05, 0.42, 0.05, 0x2a6fb8, x, -0.2, z));
  } else if (type === 'ember') g.add(cyl(0.2, 0.15, 0.34, 0xd84a3a, 0, 0, 0, 10));
  else if (type === 'kelapa') g.add(ball(0.15, 0x7a8a2a, 0, 0, 0, 1), ball(0.05, 0x5a4a1a, 0, 0.13, 0, 0));
  else if (type === 'kerucut') g.add(cyl(0.03, 0.17, 0.62, 0xf26a1b, 0, 0.02, 0, 10), box(0.4, 0.06, 0.4, 0x22252b, 0, -0.32, 0), cyl(0.085, 0.11, 0.1, 0xf5f5f0, 0, 0.03, 0, 10));
  else if (type === 'karung') {
    const s = ball(0.38, 0xcbb98c, 0, 0, 0, 1);
    s.scale.set(1, 0.58, 0.82);
    g.add(s, cyl(0.04, 0.09, 0.14, 0xa8966a, 0.38, 0.04, 0, 6));
  } else if (type === 'galon') g.add(cyl(0.17, 0.17, 0.38, 0x4aa8e0, 0, -0.04, 0, 12), cyl(0.06, 0.12, 0.1, 0x4aa8e0, 0, 0.2, 0, 8), cyl(0.05, 0.05, 0.04, 0xf5f5f0, 0, 0.26, 0, 8));
  else if (type === 'gerobak') {
    g.add(box(1.3, 0.6, 0.75, 0x2f8a5b, 0, -0.05, 0), box(1.34, 0.08, 0.8, 0xf4d35e, 0, 0.28, 0), box(1.1, 0.34, 0.5, 0xbfe3ea, 0, 0.48, 0),
      box(1.45, 0.06, 0.95, 0xc8322b, 0, 0.9, 0), box(0.05, 0.4, 0.05, 0x5c3d24, -0.62, 0.7, 0.3), box(0.05, 0.4, 0.05, 0x5c3d24, 0.62, 0.7, 0.3), box(0.5, 0.05, 0.05, 0x5c3d24, -0.9, 0.1, 0.25));
    for (const z of [-0.42, 0.42]) {
      const w = cyl(0.28, 0.28, 0.07, 0x1c1c20, 0.25, -0.27, z, 12);
      w.rotation.x = Math.PI / 2;
      g.add(w);
    }
  }
  const mesh = bake(g);
  mesh.userData.def = d;
  return mesh;
}

export class Props {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.spawns = planProps(world.settlement.items);
    this.cells = new Map();
    this.spawns.forEach((s, i) => {
      const k = `${Math.floor(s.x / 90)},${Math.floor(s.z / 90)}`;
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push(i);
    });
    this.active = new Map(); // indeks → benda hidup
    this.models = {};
    this.timer = 0;
    this.events = []; // dibaca game untuk suara
  }

  body(spec, id) {
    const def = PROPS[spec.type];
    const proto = (this.models[spec.type] ||= model(spec.type));
    const mesh = proto.clone();
    this.scene.add(mesh);
    const y = this.world.ground(spec.x, spec.z) + def.h / 2;
    const b = { id, type: spec.type, def, mesh, pos: new THREE.Vector3(spec.x, y, spec.z), v: { x: 0, z: 0 }, vy: 0, yaw: spec.yaw, spin: 0, tip: 0, tipTarget: 0, roll: 0, awake: false };
    this.place(b);
    return b;
  }

  // Benda sementara (misalnya kerucut di sekitar truk amblas).
  add(type, x, z, yaw = 0) {
    const id = `x${this.spawns.length}`;
    this.spawns.push({ type, x, z, yaw });
    const k = `${Math.floor(x / 90)},${Math.floor(z / 90)}`;
    if (!this.cells.has(k)) this.cells.set(k, []);
    this.cells.get(k).push(this.spawns.length - 1);
    return id;
  }

  refresh(focus) {
    const ci = Math.floor(focus.x / 90), cj = Math.floor(focus.z / 90);
    for (let a = ci - 1; a <= ci + 1; a++)
      for (let b = cj - 1; b <= cj + 1; b++)
        for (const i of this.cells.get(`${a},${b}`) || []) {
          const s = this.spawns[i];
          if (!this.active.has(i) && Math.hypot(s.x - focus.x, s.z - focus.z) < NEAR) this.active.set(i, this.body(s, i));
        }
    // Yang jauh dibuang; nanti muncul lagi rapi di tempat semula.
    for (const [i, body] of this.active)
      if (Math.hypot(body.pos.x - focus.x, body.pos.z - focus.z) > FAR) {
        this.scene.remove(body.mesh);
        this.active.delete(i);
      }
  }

  // Dorongan dari benda bergerak (pemain, kendaraan, hewan). Mengembalikan kerasnya benturan terbesar.
  push(pos, radius, vel, mass, height = 1.4) {
    let hardest = 0, hit = null;
    for (const b of this.active.values()) {
      const dx = pos.x - b.pos.x, dz = pos.z - b.pos.z;
      const min = radius + b.def.r;
      if (Math.abs(dx) > min || Math.abs(dz) > min || Math.abs(pos.y - b.pos.y) > height) continue;
      const d = Math.hypot(dx, dz);
      if (d >= min || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d;
      const closing = collide(vel, b.v, nx, nz, mass, b.def.mass, b.def.e, 0.2);
      // Pisahkan sebanding massanya: yang ringan lebih banyak tergeser.
      const share = b.def.mass / (b.def.mass + mass);
      pos.x += nx * (min - d) * share;
      pos.z += nz * (min - d) * share;
      b.pos.x -= nx * (min - d) * (1 - share);
      b.pos.z -= nz * (min - d) * (1 - share);
      b.awake = true;
      if (closing > 0.6) this.knock(b, closing);
      if (closing > hardest) {
        hardest = closing;
        hit = b;
      }
    }
    return { speed: hardest, body: hit };
  }

  knock(b, closing) {
    b.spin += (Math.random() - 0.5) * closing * 1.6;
    if (closing > 2) b.vy = Math.max(b.vy, Math.min(4.5, closing * (b.def.mass < 5 ? 0.38 : b.def.mass < 20 ? 0.16 : 0.03)));
    if (b.def.lean && closing > 1.3) b.tipTarget = Math.PI / 2;
    if (closing > 1.4) this.events.push({ sound: b.def.sound, strength: Math.min(1, closing / 12) });
  }

  place(b) {
    const m = b.mesh;
    // Benda yang rebah berbaring pada sisinya, jadi titik tengahnya turun.
    const lie = Math.sin(b.tip) * Math.max(0, b.def.h / 2 - b.def.r * 0.8);
    m.position.set(b.pos.x, b.pos.y - lie, b.pos.z);
    m.rotation.set(0, b.yaw, 0, 'YXZ');
    if (b.def.roll) m.rotation.set(b.roll, b.yaw, b.type === 'banBekas' && b.roll ? Math.PI / 2 : 0, 'YXZ');
    else m.rotation.x = b.tip;
  }

  step(dt) {
    const list = [...this.active.values()];
    for (const b of list) {
      if (!b.awake) continue;
      const p = b.pos;
      const floor = this.world.ground(p.x, p.z) + b.def.h / 2;
      b.vy -= G * dt;
      p.y += b.vy * dt;
      let grounded = false;
      if (p.y <= floor) {
        p.y = floor;
        grounded = true;
        if (b.vy < -1.4) {
          b.vy = -b.vy * b.def.e;
          this.events.push({ sound: b.def.sound, strength: 0.2 });
        } else b.vy = 0;
      }
      let speed = Math.hypot(b.v.x, b.v.z);
      if (grounded) {
        // Yang bulat meluncur turun mengikuti kemiringan tanah.
        if (b.def.roll) {
          b.v.x -= ((this.world.ground(p.x + 0.8, p.z) - this.world.ground(p.x - 0.8, p.z)) / 1.6) * G * 0.7 * dt;
          b.v.z -= ((this.world.ground(p.x, p.z + 0.8) - this.world.ground(p.x, p.z - 0.8)) / 1.6) * G * 0.7 * dt;
          speed = Math.hypot(b.v.x, b.v.z);
        }
        const slow = speed > 0 ? Math.max(0, speed - b.def.drag * dt) / speed : 0;
        b.v.x *= slow;
        b.v.z *= slow;
        speed *= slow;
        b.spin = damp(b.spin, 0, b.def.roll ? 1.2 : 6, dt);
      }
      p.x += b.v.x * dt;
      p.z += b.v.z * dt;
      if (b.def.roll && speed > 0.1) {
        b.yaw = Math.atan2(b.v.x, b.v.z);
        b.roll += (speed * dt) / b.def.r;
      } else b.yaw += b.spin * dt;
      b.tip = damp(b.tip, b.tipTarget, 9, dt);
      // Memantul dari benda diam.
      for (const c of this.world.contacts(p, b.def.r)) {
        collide(b.v, { x: 0, z: 0 }, c.nx, c.nz, b.def.mass, Infinity, b.def.e * (1 - MATERIALS.tembok.e), 0.2);
        p.x += c.nx * c.depth;
        p.z += c.nz * c.depth;
      }
      if (grounded && speed < 0.06 && Math.abs(b.vy) < 0.1 && Math.abs(b.tip - b.tipTarget) < 0.03) {
        b.awake = false;
        b.v.x = b.v.z = 0;
      }
      this.place(b);
    }
    // Antar benda lepas saling bertumbukan.
    for (const a of list) {
      if (!a.awake) continue;
      for (const b of list) {
        if (a === b || (b.awake && b.id < a.id)) continue;
        const dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, min = a.def.r + b.def.r;
        if (Math.abs(dx) > min || Math.abs(dz) > min || Math.abs(a.pos.y - b.pos.y) > (a.def.h + b.def.h) / 2) continue;
        const d = Math.hypot(dx, dz);
        if (d >= min || d < 1e-4) continue;
        const nx = dx / d, nz = dz / d;
        const closing = collide(a.v, b.v, nx, nz, a.def.mass, b.def.mass, Math.min(a.def.e, b.def.e), 0.2);
        a.pos.x += nx * (min - d) / 2;
        a.pos.z += nz * (min - d) / 2;
        b.pos.x -= nx * (min - d) / 2;
        b.pos.z -= nz * (min - d) / 2;
        if (closing > 0.25) b.awake = true;
        if (closing > 1.2) this.knock(b, closing);
      }
    }
  }

  update(dt, focus) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = 0.4;
      this.refresh(focus);
    }
    // Dipecah dua supaya benda cepat tidak menembus.
    this.step(dt / 2);
    this.step(dt / 2);
  }
}
