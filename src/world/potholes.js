// Tampilan jalan rusak dan pencarian cepat "roda sedang di lubang yang mana".
import * as THREE from 'three';
import { planDamage, BROKEN, DIRT } from './roaddamage.js';
import { bake, group, box, cyl } from './models.js';
import { label } from './landmarks.js';
import { rng } from '../core/math.js';

const SIGNS = ['AWAS! JALAN BERLUBANG', 'PELAN-PELAN, JALAN RUSAK', 'KOLAM LELE DADAKAN', 'JALAN INI MENUNGGU DIPERBAIKI'];
const CELL = 8;

function jagged(seed) {
  const rand = rng(seed);
  const pts = [];
  const n = 11;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, r = 0.72 + rand() * 0.42;
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts));
  g.rotateX(-Math.PI / 2);
  return g;
}

const AREA = 220; // decal dikelompokkan per wilayah supaya yang jauh bisa disembunyikan

export class Potholes {
  constructor(world, scene, zones) {
    const plan = planDamage(world.terrain.roads, zones);
    this.chunks = [];
    this.holes = plan.holes;
    this.levels = plan.levels;
    this.hash = new Map();
    this.levelHash = new Map();

    const surface = (x, z, base, ri) => {
      const r = world.terrain.roadHeight(x, z, ri, false);
      return r > -Infinity ? r : world.terrain.surfaceY(x, z, base, ri);
    };
    const key = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
    for (const h of this.holes) {
      h.y = surface(h.x, h.z, h.base, h.ri);
      const k = key(h.x, h.z);
      if (!this.hash.has(k)) this.hash.set(k, []);
      this.hash.get(k).push(h);
    }
    world.terrain.roads.forEach((road, ri) => road.forEach((p, i) => {
      const k = key(p.x, p.z);
      this.levelHash.set(k, Math.max(this.levelHash.get(k) || 0, this.levels[ri][i]));
    }));

    const dummy = new THREE.Object3D();
    const normal = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), tilt = new THREE.Quaternion(), turn = new THREE.Quaternion();
    // Decal menempel mengikuti kemiringan jalan.
    const lay = (item, lift, sx, sz, yaw) => {
      const s = (dx, dz) => surface(item.x + dx, item.z + dz, item.base, item.ri);
      normal.set(s(-0.4, 0) - s(0.4, 0), 0.8, s(0, -0.4) - s(0, 0.4)).normalize();
      tilt.setFromUnitVectors(up, normal);
      turn.setFromAxisAngle(up, yaw);
      dummy.quaternion.copy(tilt).multiply(turn);
      dummy.position.set(item.x, s(0, 0) + lift, item.z);
      dummy.scale.set(sx, 1, sz);
      dummy.updateMatrix();
      return dummy.matrix;
    };
    const decals = (geo, list, color, fn, extra = {}, Material = THREE.MeshLambertMaterial) => {
      if (!list.length) return;
      const material = Material ? new Material({ color, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, ...extra }) : this.puddle;
      const groups = new Map();
      for (const item of list) {
        const k = `${Math.floor(item.x / AREA)},${Math.floor(item.z / AREA)}`;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push(item);
      }
      for (const mine of groups.values()) {
        const mesh = new THREE.InstancedMesh(geo, material, mine.length);
        mine.forEach((item, i) => mesh.setMatrixAt(i, fn(item)));
        mesh.computeBoundingSphere();
        mesh.receiveShadow = true;
        scene.add(mesh);
        this.chunks.push(mesh);
      }
    };

    const patchGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (const dark of [true, false])
      decals(patchGeo, plan.patches.filter((p) => p.shade < 0.55 === dark), dark ? 0x26272c : 0x6d6a63, (p) => lay(p, 0.01, p.w, p.d, p.yaw));

    // Genangan yang muncul saat hujan di lubang yang tadinya kering.
    this.puddle = new THREE.MeshPhongMaterial({ color: 0x8a6c44, specular: 0xfff0cc, shininess: 110, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const shapes = [jagged(3), jagged(11), jagged(29)];
    shapes.forEach((shape, v) => {
      const mine = this.holes.filter((_, i) => i % 3 === v);
      const paved = mine.filter((h) => this.levels[h.ri][h.i] !== DIRT);
      const mud = mine.filter((h) => this.levels[h.ri][h.i] === DIRT);
      decals(shape, paved, 0x97866c, (h) => lay(h, 0.015, h.r * 1.42, h.r * 1.3, h.spin)); // pinggiran aspal pecah
      decals(shape, mud, 0x7a4326, (h) => lay(h, 0.014, h.r * 1.7, h.r * 1.5, h.spin)); // lumpur di sekeliling
      decals(shape, mine, 0x5a4330, (h) => lay(h, 0.02, h.r, h.r * 0.92, h.spin + 0.5));
      decals(shape, mine.filter((h) => !h.wet), 0x281b11, (h) => lay(h, 0.024, h.r * 0.62, h.r * 0.55, h.spin + 1.4));
      decals(shape, mine.filter((h) => !h.wet), 0, (h) => lay(h, 0.028, h.r * 0.9, h.r * 0.8, h.spin + 2.1), {}, null);
      decals(shape, mine.filter((h) => h.wet), 0x9a7c4e, (h) => lay(h, 0.026, h.r * 0.82, h.r * 0.74, h.spin + 2.1), { specular: 0xfff0cc, shininess: 90 }, THREE.MeshPhongMaterial);
    });

    const rand = rng(99);
    const gravel = [];
    for (const h of this.holes)
      if (h.depth > 0.45)
        for (let i = 0; i < 5; i++) {
          const a = rand() * 6.28, d = h.r * (1.1 + rand() * 0.7);
          gravel.push({ ...h, x: h.x + Math.cos(a) * d, z: h.z + Math.sin(a) * d, s: 0.035 + rand() * 0.07 });
        }
    decals(new THREE.DodecahedronGeometry(1), gravel, 0x8d8375, (g) => {
      lay(g, 0.015 + g.s * 0.45, 1, 1, g.spin);
      dummy.scale.setScalar(g.s);
      dummy.updateMatrix();
      return dummy.matrix;
    }, { flatShading: true });

    // Protes khas: pohon pisang ditanam di lubang paling dalam.
    this.props = [];
    const deepest = this.holes.filter((h) => h.depth > 0.85 && h.r > 0.85);
    deepest.filter((_, i) => i % 5 === 0).forEach((h) => {
      const plant = group(cyl(0.14, 0.2, 1.9, 0x86a64a, 0, 0.95, 0));
      for (let i = 0; i < 6; i++) {
        const leaf = box(0.5, 0.06, 1.5, i % 2 ? 0x6cb33f : 0x579a34);
        leaf.position.set(Math.sin(i * 1.05) * 0.6, 1.95 - (i % 2) * 0.2, Math.cos(i * 1.05) * 0.6);
        leaf.rotation.set(0.4, i * 1.05, 0, 'YXZ');
        plant.add(leaf);
      }
      const mesh = bake(plant);
      mesh.position.set(h.x, h.y, h.z);
      mesh.scale.setScalar(0.7);
      scene.add(mesh);
      h.depth = 1;
      this.props.push(mesh);
    });

    // Papan peringatan di awal ruas parah (menyesuaikan lebar badan jalan).
    plan.stretches.filter((_, n, all) => n % Math.max(1, Math.floor(all.length / 44)) === 0).forEach((s, n) => {
      const road = world.terrain.roads[s.ri];
      const off = world.terrain.roadHalf(s.ri) + 2.1;
      const p = road[s.i], a = road[s.i - 1], b = road[s.i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const x = p.x + ((b.z - a.z) / len) * off, z = p.z - ((b.x - a.x) / len) * off;
      if (world.y(x, z) < 0.5 || world.terrain.onRoad(x, z, 4.9)) return;
      const post = bake(group(cyl(0.09, 0.11, 2.4, 0x6e4a2c, 0, 1.2, 0)));
      post.position.set(x, world.y(x, z), z);
      const text = label(SIGNS[n % SIGNS.length], { size: 0.3, bg: '#f2b928', fg: '#24140f' });
      text.position.y = 2.45;
      post.add(text);
      scene.add(post);
      this.props.push(post);
    });
  }

  // Lubang yang sedang diinjak di titik (x, z), kalau ada.
  at(x, z) {
    const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const h of this.hash.get(`${a},${b}`) || []) if (Math.hypot(x - h.x, z - h.z) < h.r) return h;
    return null;
  }

  setWetness(v) {
    this.wetness = v;
    this.puddle.opacity = Math.min(0.92, v * 1.3);
    this.puddle.visible = v > 0.04;
  }

  cull(focus, far) {
    const reach = Math.min(far * 0.75, 340);
    for (const m of this.chunks) {
      const s = m.boundingSphere;
      m.visible = Math.hypot(s.center.x - focus.x, s.center.z - focus.z) - s.radius < reach;
    }
  }

  roughness(x, z) {
    return this.levelHash.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || 0;
  }
}

export { BROKEN };

// Cipratan air dan debu.
export class Splashes {
  constructor(scene) {
    this.scene = scene;
    this.live = [];
    // Titik bulat berpinggiran lembut supaya butirannya tidak kotak.
    const size = 32, data = new Uint8Array(size * size * 4);
    for (let i = 0; i < size * size; i++) {
      const d = Math.hypot((i % size) - 15.5, Math.floor(i / size) - 15.5) / 15.5;
      data.set([255, 255, 255, Math.round(255 * Math.max(0, Math.min(1, (1 - d) * 2.2)))], i * 4);
    }
    this.dot = new THREE.DataTexture(data, size, size);
    this.dot.needsUpdate = true;
  }
  burst(x, y, z, color, power) {
    const n = 26, pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos.set([x, y + 0.2, z], i * 3);
      const a = Math.random() * 6.28, s = 1 + Math.random() * 4 * power;
      vel.push([Math.cos(a) * s, 2 + Math.random() * 5 * power, Math.sin(a) * s]);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: 0.2, transparent: true, map: this.dot, alphaTest: 0.05, depthWrite: false }));
    points.frustumCulled = false;
    this.scene.add(points);
    this.live.push({ points, vel, life: 0.7 });
  }
  update(dt) {
    for (let k = this.live.length - 1; k >= 0; k--) {
      const f = this.live[k], p = f.points.geometry.attributes.position;
      f.life -= dt;
      f.vel.forEach((v, i) => {
        v[1] -= 16 * dt;
        p.setXYZ(i, p.getX(i) + v[0] * dt, p.getY(i) + v[1] * dt, p.getZ(i) + v[2] * dt);
      });
      p.needsUpdate = true;
      f.points.material.opacity = Math.max(0, f.life / 0.7);
      if (f.life <= 0) {
        this.scene.remove(f.points);
        f.points.geometry.dispose();
        f.points.material.dispose();
        this.live.splice(k, 1);
      }
    }
  }
}
