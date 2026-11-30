// Makhluk dan lalu lintas: bikin dunia terasa hidup.
import * as THREE from 'three';
import { person, sit, motorbike, angkot, chicken, elephant, animateElephant, dolphin, truck, bus } from '../world/models.js';
import { buildVehicle } from '../world/vehicles.js';
import { Crowd } from './crowd.js';
import { PLACES, place } from '../world/geo.js';
import { rng, angleDamp } from '../core/math.js';
import { collide, bodyContact, hullOffsets } from '../core/physics.js';
import { VEHICLES } from '../core/vehicles.js';
import { TRAFFIC_QUIPS } from '../game/content.js';

// Berat kendaraan dalam kilogram, dipakai saat tabrakan.
const WEIGHT = { motor: 165, mobil: 1250, pickup: 1800, angkot: 1500, truk: 12000, bus: 9000 };

const isCar = (t) => t.kind === 'mobil' || t.kind === 'pickup';

export class Life {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.rand = rng(5150);
    this.traffic = [];
    this.chickens = [];
    this.elephants = [];
    this.taken = []; // kendaraan jalan raya yang dibawa pemain, muncul lagi nanti
    this.pods = [];
    this.quipCooldown = 0;
    this.spawnTraffic();
    this.spawnChickens();
    this.spawnElephants();
    this.crowd = new Crowd(world, scene);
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
      const kindRoad = this.world.terrain.roadKind(ri);
      const half = this.world.terrain.roadHalf(ri);
      const isDesa = kindRoad === 'desa';
      const n = Math.max(1, Math.round(road.length / (isDesa ? 82 : 55)));
      for (let i = 0; i < n; i++) {
        const heavy = !isDesa && (i + ri * 3) % 5 === 2 ? ((i + ri) % 3 === 0 ? 'bus' : 'truk') : null;
        const isBike = !heavy && (isDesa ? (i + ri) % 3 !== 0 : (i + ri) % 2 === 0);
        const color = (i + ri) % 5;
        const cargo = (i + ri) % 2 ? 'tebu' : 'singkong';
        // Selain angkot, jalan raya juga dilewati mobil pribadi dan pikap; jalan desa hanya motor & pikap/mobil.
        const car = !heavy && !isBike && (isDesa || (i + ri) % 3 !== 0) ? (isDesa || (i + ri) % 2 ? 'pickup' : 'mobil') : null;
        const kind = heavy === 'bus' ? 'bus' : heavy ? 'truk' : isBike ? 'motor' : car || 'angkot';
        const build = () => (heavy === 'bus' ? copy('bus', () => bus()) : heavy ? copy(`truk-${cargo}`, () => truck(cargo, cargo === 'tebu' ? 0x2f6bc4 : 0xe0a81c)) : isBike
          ? copy(`motor${i % 6}`, () => {
            const group = new THREE.Group();
            const rider = person({ shirt: colors[(i + 2) % 5], hat: i % 3 === 0 ? 'kerudung' : 'helm' });
            rider.position.set(0, 0.24, -0.24);
            sit(rider);
            group.add(motorbike([0x2563c9, 0x7a2f6b, 0x1f8a5b][i % 3]), rider);
            return group;
          })
          : car ? copy(`${car}${color}`, () => buildVehicle(car, undefined, color))
            : copy(`angkot${color}`, () => angkot(colors[color])));
        const mesh = build();
        this.scene.add(mesh);
        const baseSpeed = heavy === 'truk' ? 5.5 + this.rand() : heavy ? 11 : isBike ? 10 + this.rand() * 3 : 8.5 + this.rand() * 2.5;
        this.traffic.push({
          mesh, build, kind, variant: color, road, half, isBike, heavy, t: ((i + 0.3) / n) * (road.length - 1), dir: i % 2 ? 1 : -1,
          speed: isDesa ? baseSpeed * 0.68 : baseSpeed, honk: 0, shove: { x: 0, z: 0 }, stun: 0,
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
      this.world.resolve(m.position, 0.3);
      m.position.y = this.world.ground(m.position.x, m.position.z);
    }
    m.rotation.y = angleDamp(m.rotation.y, a.yaw, 6, dt);
  }

  get folk() {
    return this.crowd.agents;
  }

  nearestFolk(pos, range) {
    return this.crowd.nearest(pos, range);
  }

  // Kendaraan jalan raya yang paling dekat dengan titik, untuk dicegat pemain.
  nearestTraffic(pos, range) {
    let best = null, bd = range;
    for (const t of this.traffic) {
      if (!t.mesh.visible) continue;
      const d = Math.hypot(t.mesh.position.x - pos.x, t.mesh.position.z - pos.z);
      if (d < bd) { bd = d; best = t; }
    }
    return best;
  }

  // Kendaraan dibawa pemain: hilang dari lalu lintas dan muncul lagi di ruas yang sama setelah beberapa saat.
  takeTraffic(t) {
    this.traffic.splice(this.traffic.indexOf(t), 1);
    this.scene.remove(t.mesh);
    this.taken.push({ t, wait: 120 });
    return { kind: t.kind, variant: t.variant, x: t.mesh.position.x, z: t.mesh.position.z, yaw: t.mesh.rotation.y };
  }

  respawnTraffic(dt, p) {
    for (const k of [...this.taken]) {
      k.wait -= dt;
      const a = k.t.road[Math.floor(k.t.t)];
      if (k.wait > 0 || Math.hypot(a.x - p.x, a.z - p.z) < 320) continue;
      this.taken.splice(this.taken.indexOf(k), 1);
      k.t.mesh = k.t.build();
      this.scene.add(k.t.mesh);
      this.traffic.push(k.t);
    }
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
      const roadHalf = t.half || 3.6;
      const side = roadHalf * (t.heavy ? 0.5 : t.isBike ? 0.66 : 0.52); // lajur kiri sesuai lebar jalan
      const x = a.x + (b.x - a.x) * u + dz * side + t.shove.x, z = a.z + (b.z - a.z) * u - dx * side + t.shove.z;
      const reach = t.heavy ? 6 : 3.4;
      const blocked = Math.hypot(p.x - (x + dx * reach), p.z - (z + dz * reach)) < 2.4 && player.mode !== 'boat';
      const advance = blocked || t.stun > 0 ? 0 : t.speed * (t.slow || 1);
      t.moving = advance;
      // Tumbukan berdasarkan massa: badan kendaraan dianggap kapsul sepanjang badannya.
      if (player.mode !== 'boat' && Math.abs(p.x - x) < 7 && Math.abs(p.z - z) < 7) {
        const size = VEHICLES[t.kind], yaw = Math.atan2(dx, dz);
        const radius = player.mode === 'motor' ? player.spec.radius : 0.32;
        const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
        let touch = null;
        for (const offset of hullOffsets(player.mode === 'motor' ? player.spec.halfL : 0, radius)) {
          const hit = bodyContact(p.x + sin * offset, p.z + cos * offset, radius, { x, z, yaw, halfL: size.halfL, halfW: size.halfW });
          if (hit && (!touch || hit.depth > touch.depth)) touch = hit;
        }
        if (touch) {
          const { nx, nz, depth } = touch;
          const mine = player.velocity(), theirs = { x: dx * advance, z: dz * advance };
          const weight = WEIGHT[t.kind];
          const hard = collide(mine, theirs, nx, nz, player.mode === 'motor' ? player.spec.mass : 65, weight, 0.22, 0.2);
          p.x += nx * depth;
          p.z += nz * depth;
          if (hard > 0) {
            player.setVelocity(mine);
            // Yang ringan ikut terdorong dari lajurnya.
            t.shove.x += (theirs.x - dx * advance) * 0.12;
            t.shove.z += (theirs.z - dz * advance) * 0.12;
            if (hard > 2) {
              t.stun = 1.6;
              player.bang(hard, 'badan', nx, nz);
              if (player.mode === 'foot' && hard > 3) onHonk(false);
            }
          }
        }
      }
      t.stun -= dt;
      const settle = Math.exp(-1.2 * dt);
      t.shove.x *= settle;
      t.shove.z *= settle;
      t.t += (t.dir * advance * dt) / len;
      if (t.t >= t.road.length - 1.01) { t.t = t.road.length - 1.01; t.dir = -1; }
      if (t.t <= 0) { t.t = 0; t.dir = 1; }
      t.mesh.visible = Math.abs(x - p.x) < 260 && Math.abs(z - p.z) < 260;
      // Kendaraan lain juga ikut terguncang dan melambat di jalan rusak.
      const hole = t.mesh.visible && this.world.potholes.at(x, z);
      if (hole) t.jolt = hole.depth;
      t.jolt = (t.jolt || 0) * Math.exp(-3.5 * dt);
      t.slow = this.world.potholes.roughness(x, z) >= 2 ? 0.55 : 1;
      const gy = this.world.ground(x, z);
      const grade = (this.world.ground(x + dx * 1.4, z + dz * 1.4) - this.world.ground(x - dx * 1.4, z - dz * 1.4)) / 2.8;
      t.mesh.position.set(x, gy + Math.abs(Math.sin(time * 18)) * t.jolt * 0.35, z);
      t.mesh.rotation.set(-Math.atan(grade), Math.atan2(dx, dz), Math.sin(time * 13) * t.jolt * 0.12, 'YXZ');
      t.honk -= dt;
      const d = Math.hypot(p.x - x, p.z - z);
      if (blocked && t.honk <= 0) {
        t.honk = 4;
        onHonk(t.heavy === 'bus' || (!t.isBike && !t.heavy));
      }
      if (t.mesh.visible && d < 12 && advance > 1) this.world.props.push({ x, y: t.mesh.position.y + 0.4, z }, t.heavy ? 1.4 : 0.8, { x: dx * advance, z: dz * advance }, WEIGHT[t.kind]);
      if (d < 4.5 && this.quipCooldown <= 0 && player.mode !== 'boat') {
        this.quipCooldown = 14;
        const list = t.heavy === 'truk' ? TRAFFIC_QUIPS.truk : t.heavy ? TRAFFIC_QUIPS.bus : t.isBike ? TRAFFIC_QUIPS.bike : isCar(t) ? TRAFFIC_QUIPS.mobil : TRAFFIC_QUIPS.angkot;
        onQuip(list[Math.floor(this.rand() * list.length)]);
      }
    }

    for (const c of this.chickens) {
      c.mesh.visible = near(c.mesh, 180);
      if (!c.mesh.visible) continue;
      if (c.mesh.position.distanceTo(p) < 3.2 && Math.abs(player.speed) > 2.5) {
        c.yaw = Math.atan2(c.mesh.position.x - p.x, c.mesh.position.z - p.z);
        c.speed = 4.5;
        c.timer = 0.9;
      }
      this.wander(c, dt, 11, 0.7);
    }
    for (const e of this.elephants) {
      if (!near(e.mesh, 380)) continue;
      this.wander(e, dt, 11, 0.9);
      animateElephant(e.mesh, dt, e.speed);
    }
    this.respawnTraffic(dt, p);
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
