// Pemuatan bertahap: hanya petak di sekitar pemain yang dibuat, yang jauh dibuang.
import * as THREE from 'three';
import { BUILDINGS, PLANTS, DETAILS } from './prefabs.js';
import { planDetails, DETAIL_SOLIDS } from './detaildefs.js';
import { CELL, CHUNK, N } from './terrain.js';
import { WORLD_HALF, PLACES, ISLANDS } from './geo.js';
import { groundTexture } from './textures.js';
import { surface } from './shading.js';
import { planArea } from './settlement.js';

const TILE = 160; // petak isi dunia
const GROUND = CHUNK * CELL; // potongan tanah

// [jarak tanam, jarak minimum dari jalan, acak posisi]
const FIELDS = {
  sawit: [10, 9, 0.6], karet: [6.5, 7.5, 0.4], singkong: [4.6, 6.8, 0.7], tebu: [4.4, 6.8, 0.7], jagung: [4.4, 6.8, 0.5],
  sawah: [11.6, 11, 0], nanas: [3.9, 6.8, 0.35], kopi: [5.2, 7.2, 0.9], damar: [9, 8.5, 3], hutan: [8.6, 8, 5],
};
const CROP_PLANT = { sawah: 'padi', hutan: null };
const SMALL = new Set(['singkong', 'tebu', 'jagung', 'nanas', 'padi', 'kopi', 'semak', 'rumput', 'batu', ...Object.keys(DETAILS)]);
// Batang yang padat: jari-jari dalam meter. SOFT = bisa diterobos, angkanya seberapa menahan.
const TRUNK = { rimba: 0.75, raksasa: 1.5, sawit: 0.55, karet: 0.26, kelapa: 0.3, damar: 0.5, mangga: 0.4, batu: 0.65 };
const SOFT = { bambu: [0.9, 3], pisang: [0.55, 1.6], semak: [0.55, 1.2], kopi: [0.55, 1.4] };

const hash = (x, z) => {
  let h = (Math.round(x * 7) * 374761393 + Math.round(z * 7) * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export class Scenery {
  constructor(world, scene, zones, settlement, blockers) {
    this.world = world;
    this.terrain = world.terrain;
    this.blockers = blockers;
    this.area = planArea(world.terrain.roads, zones);
    this.root = new THREE.Group();
    scene.add(this.root);
    this.detailRange = 300;
    this.shadows = true;

    this.material = surface(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), 'benda');
    this.leafMaterial = surface(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), 'daun', { wind: true });
    this.glowMaterial = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, polygonOffset: true, polygonOffsetFactor: -1 });
    this.groundMaterial = surface(new THREE.MeshLambertMaterial({ vertexColors: true, map: groundTexture() }), 'tanah');
    this.wireMaterial = new THREE.MeshBasicMaterial({ color: 0x23252b });
    this.wireGeo = new THREE.BoxGeometry(0.05, 0.05, 1);
    this.prefabs = {};

    const bucket = (list, x, z, item) => {
      const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
      if (!list.has(key)) list.set(key, []);
      list.get(key).push(item);
    };
    this.built = new Map();
    this.wires = new Map();
    this.solidSpots = new Map();
    for (const it of settlement.items) {
      bucket(this.built, it.x, it.z, it);
      if (it.type !== 'tiang' && it.type !== 'lampu') bucket(this.solidSpots, it.x, it.z, it);
    }
    for (const w of settlement.wires) bucket(this.wires, w.a.x, w.a.z, w);
    this.furniture = new Map();
    this.details = planDetails(this.terrain, zones, settlement.items);
    for (const d of this.details) {
      bucket(this.furniture, d.x, d.z, d);
      if (DETAIL_SOLIDS[d.type]) bucket(this.solidSpots, d.x, d.z, { x: d.x, z: d.z, r: -0.8 }); // tanaman memberi ruang
    }

    this.tiles = new Map();
    this.grounds = new Map();
  }

  prefab(type) {
    return (this.prefabs[type] ||= (BUILDINGS[type] || PLANTS[type] || DETAILS[type])());
  }

  zoneAt(x, z) {
    return this.area(x, z)?.zone || null;
  }

  free(x, z, gap) {
    const h = this.terrain.height(x, z);
    if (h < 1 || h > 150) return null;
    if (this.terrain.onRoad(x, z, gap)) return null;
    for (const b of this.blockers) if (Math.abs(x - b.x) < b.r && Math.hypot(x - b.x, z - b.z) < b.r) return null;
    const i = Math.floor(x / TILE), j = Math.floor(z / TILE);
    for (let a = i - 1; a <= i + 1; a++)
      for (let c = j - 1; c <= j + 1; c++)
        for (const s of this.solidSpots.get(`${a},${c}`) || []) if (Math.hypot(x - s.x, z - s.z) < s.r + 2.4) return null;
    return h;
  }

  buildTile(ti, tj) {
    const key = `${ti},${tj}`;
    const x0 = ti * TILE, z0 = tj * TILE;
    const lists = new Map(), solids = [];
    const add = (type, x, y, z, rot, s = 1, len = 1, pitch = 0) => {
      if (!lists.has(type)) lists.set(type, []);
      lists.get(type).push({ x, y, z, rot, s, len, pitch });
    };

    for (const it of this.built.get(key) || []) {
      add(it.type, it.x, it.y, it.z, it.rot);
      const c = Math.cos(it.rot), s = Math.sin(it.rot);
      const m = it.type === 'tiang' || it.type === 'lampu' ? 'besi' : it.type.startsWith('panggung') || it.type === 'saung' ? 'kayu' : 'tembok';
      for (const [dx, dz, r, lo, hi] of this.prefab(it.type).solids) {
        const hit = { x: it.x + dx * c + dz * s, z: it.z - dx * s + dz * c, r, m };
        // Rumah panggung: dinding hanya berlaku di lantai atas, tiang kolong hanya di tanah.
        if (lo != null) hit.lo = it.y + lo;
        if (hi != null) hit.hi = it.y + hi;
        solids.push(hit);
      }
    }

    for (const d of this.furniture.get(key) || []) {
      add(d.type, d.x, d.y, d.z, d.rot, 1, d.len, d.pitch);
      const solid = DETAIL_SOLIDS[d.type];
      if (solid) solids.push({ x: d.x, z: d.z, ...solid });
    }

    const grow = (type, x, z, h, s, rot) => {
      add(type, x, h - 0.15, z, rot, s);
      if (TRUNK[type]) solids.push({ x, z, r: TRUNK[type] * s, m: type === 'batu' ? 'batu' : 'kayu' });
      else if (SOFT[type]) solids.push({ x, z, r: SOFT[type][0] * s, soft: SOFT[type][1] });
    };
    const volcano = ISLANDS[0];
    const scatter = (step, jitter, accept) => {
      for (let gx = Math.ceil(x0 / step) * step; gx < x0 + TILE; gx += step)
        for (let gz = Math.ceil(z0 / step) * step; gz < z0 + TILE; gz += step) {
          const r1 = hash(gx, gz), r2 = hash(gz + 11, gx - 5);
          accept(gx + (r1 - 0.5) * jitter * 2, gz + (r2 - 0.5) * jitter * 2, r1, r2);
        }
    };
    const inTown = (x, z) => PLACES.some((p) => Math.hypot(x - p.x, z - p.z) < p.pad);

    // Ladang teratur mengikuti zona.
    const present = new Set();
    for (let x = x0 + 10; x < x0 + TILE; x += 20)
      for (let z = z0 + 10; z < z0 + TILE; z += 20) present.add(this.zoneAt(x, z));
    for (const crop of present) {
      if (!FIELDS[crop]) continue;
      const [step, gap, jitter] = FIELDS[crop];
      scatter(step, jitter, (x, z, r1, r2) => {
        if (this.zoneAt(x, z) !== crop || inTown(x, z)) return;
        const h = this.free(x, z, gap);
        if (h === null) return;
        if (crop === 'sawah') {
          if (this.terrain.slope(x, z) > 0.09) return r1 < 0.3 && grow('kelapa', x, z, h, 0.8 + r2 * 0.3, r1 * 6);
          return add('padi', x, h - 0.02, z, 0);
        }
        if (crop === 'hutan') {
          const type = r1 < 0.07 ? 'raksasa' : r1 < 0.62 ? 'rimba' : r1 < 0.74 ? 'damar' : r1 < 0.84 ? 'bambu' : 'semak';
          return grow(type, x, z, h, 0.7 + r2 * 0.6, r1 * 31);
        }
        const aligned = crop === 'sawit' || crop === 'karet';
        grow(CROP_PLANT[crop] || crop, x, z, h, 0.85 + r2 * 0.3, aligned ? 0 : r1 * 6.28);
      });
    }

    // Pekarangan kampung dan alam liar di luar ladang.
    scatter(10.5, 4.6, (x, z, r1, r2) => {
      const zone = this.zoneAt(x, z);
      if (FIELDS[zone]) return;
      const village = zone !== null || inTown(x, z);
      if (village && r2 < 0.34) return;
      const h = this.free(x, z, village ? 8 : 7.2);
      if (h === null) return;
      let type;
      if (Math.hypot(x - volcano.x, z - volcano.z) < volcano.r + 8) { if (r1 > 0.25) return; type = 'batu'; }
      else if (h < 2.8) type = r1 < 0.7 ? 'kelapa' : r1 < 0.85 ? 'semak' : 'batu';
      else if (village) type = r1 < 0.26 ? 'pisang' : r1 < 0.46 ? 'mangga' : r1 < 0.62 ? 'kelapa' : r1 < 0.7 ? 'bambu' : r1 < 0.76 ? 'rimba' : r1 < 0.88 ? 'semak' : 'rumput';
      else if (h > 40) type = r1 < 0.08 ? 'raksasa' : r1 < 0.62 ? 'rimba' : r1 < 0.86 ? 'damar' : 'semak';
      else type = r1 < 0.03 ? 'raksasa' : r1 < 0.42 ? 'rimba' : r1 < 0.52 ? 'kelapa' : r1 < 0.62 ? 'pisang' : r1 < 0.7 ? 'bambu' : r1 < 0.88 ? 'semak' : r1 < 0.95 ? 'rumput' : 'batu';
      grow(type, x, z, h, 0.65 + hash(x, z) * 0.55, r1 * 31);
    });

    // Rumput tinggi di bahu jalan.
    scatter(5.5, 2.4, (x, z, r1) => {
      if (r1 > 0.42) return;
      const near = this.terrain.nearRoad(x, z, 12);
      if (!near || near.edge < 1.5 || near.edge > 6.0) return;
      const h = this.free(x, z, 5.1);
      if (h !== null) add('rumput', x, h, z, r1 * 20, 0.7 + r1);
    });

    const group = new THREE.Group();
    const dummy = new THREE.Object3D();
    const details = [], casters = [];
    for (const [type, list] of lists) {
      const prefab = this.prefab(type);
      const leafy = type in PLANTS && type !== 'batu';
      const variants = [[prefab.body, leafy ? this.leafMaterial : this.material]];
      if (prefab.glow) variants.push([prefab.glow, this.glowMaterial]);
      for (const [geo, material] of variants) {
        const mesh = new THREE.InstancedMesh(geo, material, list.length);
        list.forEach((it, i) => {
          dummy.position.set(it.x, it.y, it.z);
          dummy.rotation.set(it.pitch, it.rot, 0, 'YXZ');
          dummy.scale.set(it.s, it.s, it.s * it.len);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.computeBoundingSphere();
        mesh.receiveShadow = material !== this.glowMaterial;
        if (SMALL.has(type)) details.push(mesh);
        else if (material !== this.glowMaterial) casters.push(mesh);
        group.add(mesh);
      }
    }
    for (const { a, b } of this.wires.get(key) || []) {
      for (const [lift, sag] of [[9.95, 0], [9.2, 0.35]]) {
        const from = new THREE.Vector3(a.x, a.y + lift, a.z), to = new THREE.Vector3(b.x, b.y + lift, b.z);
        const mid = from.clone().add(to).multiplyScalar(0.5);
        mid.y -= 0.45 + sag;
        for (const [p, q] of [[from, mid], [mid, to]]) {
          const wire = new THREE.Mesh(this.wireGeo, this.wireMaterial);
          wire.position.copy(p).add(q).multiplyScalar(0.5);
          wire.lookAt(q);
          wire.scale.z = p.distanceTo(q);
          wire.updateMatrix();
          wire.matrixAutoUpdate = false;
          group.add(wire);
          details.push(wire);
        }
      }
    }
    this.root.add(group);
    this.world.addSolids(key, solids);
    return { group, details, casters, cx: x0 + TILE / 2, cz: z0 + TILE / 2 };
  }

  dropTile(key, tile) {
    this.root.remove(tile.group);
    tile.group.traverse((o) => o.isInstancedMesh && o.dispose());
    this.world.removeSolids(key);
    this.tiles.delete(key);
  }

  // Muat yang terdekat dulu; budget membatasi kerja per frame supaya tidak tersendat.
  update(focus, far, budget = 2) {
    const reach = far * 0.8;
    const ground = far + 120;
    this.loadRing(this.grounds, GROUND, ground, focus, budget === Infinity ? Infinity : 2, (i, j, key, dist) => this.updateGround(i, j, key, dist), -WORLD_HALF);
    for (const [key, g] of this.grounds) {
      const d = Math.hypot(g.cx - focus.x, g.cz - focus.z) - GROUND * 0.7;
      g.mesh.visible = d < ground;
      // Ganti tingkat detail bila jaraknya berubah.
      const want = d < 330 ? 1 : 4;
      if (want !== g.step && budget > 0) { this.setGroundStep(g, want); budget -= 0.5; }
      if (d > ground + 300) { this.root.remove(g.mesh); g.mesh.geometry.dispose(); this.grounds.delete(key); }
    }
    this.loadRing(this.tiles, TILE, reach, focus, Math.max(1, Math.ceil(budget)), (i, j, key) => this.tiles.set(key, this.buildTile(i, j)), 0);
    for (const [key, t] of this.tiles) {
      const d = Math.hypot(t.cx - focus.x, t.cz - focus.z) - TILE * 0.7;
      if (d > reach + 120) { this.dropTile(key, t); continue; }
      t.group.visible = d < reach;
      for (const m of t.details) m.visible = d < this.detailRange;
      const cast = this.shadows && d < 40;
      for (const m of t.casters) m.castShadow = cast;
    }
  }

  loadRing(store, size, reach, focus, budget, create, origin) {
    const wanted = [];
    const n = Math.ceil(reach / size) + 1;
    const fi = Math.floor((focus.x - origin) / size), fj = Math.floor((focus.z - origin) / size);
    for (let i = fi - n; i <= fi + n; i++)
      for (let j = fj - n; j <= fj + n; j++) {
        const key = `${i},${j}`;
        if (store.has(key)) continue;
        const cx = origin + (i + 0.5) * size, cz = origin + (j + 0.5) * size;
        if (Math.abs(cx) > WORLD_HALF + size || Math.abs(cz) > WORLD_HALF + size) continue;
        const d = Math.hypot(cx - focus.x, cz - focus.z) - size * 0.7;
        if (d < reach) wanted.push([d, i, j, key]);
      }
    wanted.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k < wanted.length && k < budget; k++) create(wanted[k][1], wanted[k][2], wanted[k][3], wanted[k][0]);
  }

  updateGround(i, j, key, dist) {
    const max = Math.ceil((N - 1) / CHUNK);
    if (i < 0 || j < 0 || i >= max || j >= max) return;
    const step = dist < 330 ? 1 : 4;
    const mesh = new THREE.Mesh(this.terrain.chunkGeometry(i, j, step), this.groundMaterial);
    mesh.receiveShadow = true;
    this.root.add(mesh);
    this.grounds.set(key, { mesh, step, i, j, cx: -WORLD_HALF + (i + 0.5) * GROUND, cz: -WORLD_HALF + (j + 0.5) * GROUND });
  }

  setGroundStep(g, step) {
    g.mesh.geometry.dispose();
    g.mesh.geometry = this.terrain.chunkGeometry(g.i, g.j, step);
    g.step = step;
  }

  // Bangun ulang seluruh sekitar sekaligus (setelah lompat cepat).
  flush(focus, far) {
    this.update(focus, far, Infinity);
  }
}
