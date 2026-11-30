// Makhluk dan lalu lintas: bikin dunia terasa hidup.
import * as THREE from 'three';
import { person, animatePerson, sit, motorbike, angkot, chicken, elephant, animateElephant, dolphin, truck, bus } from '../world/models.js';
import { PLACES, place } from '../world/geo.js';
import { rng, angleDamp } from '../core/math.js';
import { TRAFFIC_QUIPS, TOWNSFOLK_LINES } from '../game/content.js';

export class Life {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.rand = rng(5150);
    this.traffic = [];
    this.chickens = [];
    this.elephants = [];
    this.folk = [];
    this.pods = [];
    this.quipCooldown = 0;
    this.spawnTraffic();
    this.spawnChickens();
    this.spawnElephants();
    this.spawnFolk();
    this.spawnDolphins();
  }

  spawnTraffic() {
    const colors = [0xf0a92a, 0x2a9d8f, 0xd9412f, 0x3b6fd4, 0xe9e4d4];
    // Model dibuat sekali lalu digandakan: geometrinya dipakai bersama.
    const models = new Map();
    const copy = (key, make) => {
      if (!models.has(key)) models.set(key, make());
      return models.get(key).clone();
    };
    this.world.terrain.roads.forEach((road, ri) => {
      const n = Math.max(1, Math.round(road.length / 55));
      for (let i = 0; i < n; i++) {
        const heavy = (i + ri * 3) % 5 === 2 ? ((i + ri) % 3 === 0 ? 'bus' : 'truk') : null;
        const isBike = !heavy && (i + ri) % 2 === 0;
        const color = (i + ri) % 5;
        const cargo = (i + ri) % 2 ? 'tebu' : 'singkong';
        const mesh = heavy === 'bus' ? copy('bus', () => bus()) : heavy ? copy(`truk-${cargo}`, () => truck(cargo, cargo === 'tebu' ? 0x2f6bc4 : 0xe0a81c)) : isBike
          ? copy(`motor${i % 6}`, () => {
            const group = new THREE.Group();
            const rider = person({ shirt: colors[(i + 2) % 5], hat: i % 3 === 0 ? 'kerudung' : 'helm' });
            rider.position.set(0, 0.35, -0.35);
            sit(rider);
            group.add(motorbike([0x2563c9, 0x7a2f6b, 0x1f8a5b][i % 3]), rider);
            return group;
          })
          : copy(`angkot${color}`, () => angkot(colors[color]));
        this.scene.add(mesh);
        this.traffic.push({
          mesh, road, isBike, heavy, t: ((i + 0.3) / n) * (road.length - 1), dir: i % 2 ? 1 : -1,
          speed: heavy === 'truk' ? 1.5 + this.rand() * 0.4 : heavy ? 3 : isBike ? 3.4 + this.rand() : 2.6 + this.rand() * 0.8, honk: 0,
        });
      }
    });
  }

  spawnChickens() {
    for (const p of PLACES) {
      if (p.id === 'siger') continue;
      for (let i = 0; i < 5; i++) {
        const x = p.x + (this.rand() - 0.5) * p.pad * 1.3, z = p.z + (this.rand() - 0.5) * p.pad * 1.3;
        const mesh = chicken();
        mesh.position.set(x, this.world.ground(x, z), z);
        this.scene.add(mesh);
        this.chickens.push({ mesh, hx: x, hz: z, yaw: this.rand() * 6, timer: this.rand() * 3, speed: 0 });
      }
    }
  }

  spawnElephants() {
    const k = place('kambas');
    for (let i = 0; i < 5; i++) {
      const mesh = elephant(i < 3 ? 0.95 : 0.7);
      const x = k.x + 20 + (this.rand() - 0.5) * 18, z = k.z - 18 + (this.rand() - 0.5) * 18;
      mesh.position.set(x, this.world.ground(x, z), z);
      this.scene.add(mesh);
      this.elephants.push({ mesh, hx: k.x + 20, hz: k.z - 18, yaw: this.rand() * 6, timer: this.rand() * 4, speed: 0 });
    }
  }

  spawnFolk() {
    const shirts = [0x2a9d8f, 0xe76f51, 0x457b9d, 0x8d5aa8, 0xe9c46a, 0x4f7f3a];
    for (const p of PLACES) {
      for (let i = 0; i < 3; i++) {
        const hat = [null, 'peci', 'caping', 'kerudung'][Math.floor(this.rand() * 4)];
        const mesh = person({
          shirt: shirts[Math.floor(this.rand() * 6)], hat,
          sarong: this.rand() < 0.35 ? 0x7a2f2f : null, scale: 0.94 + this.rand() * 0.1,
        });
        const x = p.x + (this.rand() - 0.5) * 22, z = p.z + (this.rand() - 0.5) * 22;
        mesh.position.set(x, this.world.ground(x, z), z);
        this.scene.add(mesh);
        this.folk.push({ mesh, voice: hat === 'kerudung' ? 'Warga Ibu' : 'Warga', hx: x, hz: z, yaw: this.rand() * 6, timer: this.rand() * 5, speed: 0, line: Math.floor(this.rand() * TOWNSFOLK_LINES.length) });
      }
    }
  }

  spawnDolphins() {
    for (let i = 0; i < 4; i++) {
      const mesh = dolphin();
      mesh.visible = false;
      this.scene.add(mesh);
      this.pods.push(mesh);
    }
  }

  wander(a, dt, radius, pace) {
    a.timer -= dt;
    const m = a.mesh;
    if (a.timer <= 0) {
      a.timer = 1.5 + this.rand() * 4;
      a.speed = this.rand() < 0.5 ? 0 : pace;
      a.yaw = this.rand() * Math.PI * 2;
    }
    if (Math.hypot(m.position.x - a.hx, m.position.z - a.hz) > radius) a.yaw = Math.atan2(a.hx - m.position.x, a.hz - m.position.z);
    if (a.speed) {
      m.position.x += Math.sin(a.yaw) * a.speed * dt;
      m.position.z += Math.cos(a.yaw) * a.speed * dt;
      this.world.resolve(m.position, 0.4);
      m.position.y = this.world.ground(m.position.x, m.position.z);
    }
    m.rotation.y = angleDamp(m.rotation.y, a.yaw, 6, dt);
  }

  nearestFolk(pos, range) {
    return this.folk.find((f) => f.mesh.position.distanceTo(pos) < range);
  }

  update(dt, player, time, onQuip, onHonk) {
    const p = player.pos;
    const near = (m, r) => Math.abs(m.position.x - p.x) < r && Math.abs(m.position.z - p.z) < r;
    this.quipCooldown -= dt;

    for (const t of this.traffic) {
      const i = Math.floor(t.t), u = t.t - i;
      const a = t.road[i], b = t.road[Math.min(i + 1, t.road.length - 1)];
      let dx = (b.x - a.x) * t.dir, dz = (b.z - a.z) * t.dir;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const side = t.heavy ? 2.5 : 2.1; // lajur kiri, Indonesia banget
      const x = a.x + (b.x - a.x) * u + dz * side, z = a.z + (b.z - a.z) * u - dx * side;
      const reach = t.heavy ? 6.5 : 4;
      const blocked = Math.hypot(p.x - (x + dx * reach), p.z - (z + dz * reach)) < 3.6 && player.mode !== 'boat';
      // Badan truk dan bus padat: pemain tidak bisa menembusnya.
      if (t.heavy && player.mode !== 'boat') {
        const along = Math.max(-3.6, Math.min(3.6, (p.x - x) * dx + (p.z - z) * dz));
        const ox = p.x - x - dx * along, oz = p.z - z - dz * along, gap = Math.hypot(ox, oz);
        if (gap < 2.2 && gap > 0.01) {
          p.x += (ox / gap) * (2.2 - gap);
          p.z += (oz / gap) * (2.2 - gap);
          player.speed *= Math.exp(-5 * dt);
        }
      }
      if (!blocked) t.t += (t.dir * t.speed * (t.slow || 1) * dt * 4) / len;
      if (t.t >= t.road.length - 1.01) { t.t = t.road.length - 1.01; t.dir = -1; }
      if (t.t <= 0) { t.t = 0; t.dir = 1; }
      t.mesh.visible = Math.abs(x - p.x) < 260 && Math.abs(z - p.z) < 260;
      // Kendaraan lain juga ikut terguncang dan melambat di jalan rusak.
      const hole = t.mesh.visible && this.world.potholes.at(x, z);
      if (hole) t.jolt = hole.depth;
      t.jolt = (t.jolt || 0) * Math.exp(-3.5 * dt);
      t.slow = this.world.potholes.roughness(x, z) >= 2 ? 0.55 : 1;
      t.mesh.position.set(x, this.world.ground(x, z) + 0.2 + Math.abs(Math.sin(time * 18)) * t.jolt * 0.35, z);
      t.mesh.rotation.z = Math.sin(time * 13) * t.jolt * 0.12;
      t.mesh.rotation.y = Math.atan2(dx, dz);
      t.honk -= dt;
      const d = Math.hypot(p.x - x, p.z - z);
      if (blocked && t.honk <= 0) {
        t.honk = 4;
        onHonk(t.heavy === 'bus' || (!t.isBike && !t.heavy));
      }
      if (d < 4.5 && this.quipCooldown <= 0 && player.mode !== 'boat') {
        this.quipCooldown = 14;
        const list = t.heavy === 'truk' ? TRAFFIC_QUIPS.truk : t.heavy ? TRAFFIC_QUIPS.bus : t.isBike ? TRAFFIC_QUIPS.bike : TRAFFIC_QUIPS.angkot;
        onQuip(list[Math.floor(this.rand() * list.length)]);
      }
    }

    for (const c of this.chickens) {
      c.mesh.visible = near(c.mesh, 180);
      if (!c.mesh.visible) continue;
      if (c.mesh.position.distanceTo(p) < 3.5 && Math.abs(player.speed) > 3) {
        c.yaw = Math.atan2(c.mesh.position.x - p.x, c.mesh.position.z - p.z);
        c.speed = 9;
        c.timer = 0.9;
      }
      this.wander(c, dt, 14, 1.4);
    }
    for (const e of this.elephants) {
      if (!near(e.mesh, 380)) continue;
      this.wander(e, dt, 11, 1.1);
      animateElephant(e.mesh, dt, e.speed);
    }
    for (const f of this.folk) {
      f.mesh.visible = near(f.mesh, 240);
      if (!f.mesh.visible) continue;
      // Warga yang diajak ngobrol berhenti dan menghadap pemain.
      if (f.talking) {
        f.mesh.rotation.y = angleDamp(f.mesh.rotation.y, Math.atan2(p.x - f.mesh.position.x, p.z - f.mesh.position.z), 8, dt);
        animatePerson(f.mesh, dt, 0);
        continue;
      }
      this.wander(f, dt, 9, 1.8);
      animatePerson(f.mesh, dt, f.speed);
    }
  }

  // Lumba-lumba melompat berkelompok di titik yang diberikan.
  updateDolphins(spot, time) {
    this.pods.forEach((d, i) => {
      d.visible = !!spot;
      if (!spot) return;
      const a = time * 0.5 + i * 1.6, r = 5 + i * 1.7;
      const jump = Math.sin(time * 2.1 + i * 1.9);
      d.position.set(spot.x + Math.cos(a) * r, jump * 2.1 - 0.7, spot.z + Math.sin(a) * r);
      d.rotation.set(-Math.cos(time * 2.1 + i * 1.9) * 0.8, -a, 0, 'YXZ');
    });
  }
}
