import * as THREE from 'three';
import { Terrain } from './terrain.js';
import { Scenery } from './scenery.js';
import { planZones } from './zones.js';
import { planSettlement } from './settlement.js';
import { buildRoads } from './roadmesh.js';
import { STILT, isStilt, toLocal, stiltSurface, insideRoom } from './stilt.js';
import { PLACES, VILLAGES, DOCKS, GATES, LOCALITIES, ROAD_SPECS, place, village, gate, ISLANDS, WORLD_HALF } from './geo.js';
import { bake, boat, box, cyl, ball, group } from './models.js';
import * as L from './landmarks.js';
import { planSigns } from './signs.js';
import { Potholes } from './potholes.js';
import { Props } from './props.js';
import { waveHeight, SEA_LEVEL } from './waves.js';
import { rng } from '../core/math.js';

const SEA_STEP = 14;

export class World {
  constructor(scene) {
    this.scene = scene;
    this.terrain = new Terrain();
    this.colliders = [];
    this.structures = [];
    this.blockers = [];
    this.shops = [];
    this.docks = [];
    this.spots = {}; // titik berdiri NPC & objek misi
    this.zones = planZones(this.terrain.roads);
    this.buildSea();
    this.buildLandmarks();
    this.buildDocks();
    this.buildGateways();
    this.buildTowns();
    this.settlement = planSettlement(this.terrain, this.zones, this.blockers);
    this.dynamic = new Map(); // benda padat dari petak yang sedang dimuat
    this.stilts = new Map(); // rumah panggung yang bisa dinaiki, per petak 12 m
    for (const it of this.settlement.items) {
      if (!isStilt(it.type)) continue;
      const key = `${Math.floor(it.x / 12)},${Math.floor(it.z / 12)}`;
      if (!this.stilts.has(key)) this.stilts.set(key, []);
      this.stilts.get(key).push(it);
    }
    this.potholes = new Potholes(this, scene, this.zones);
    this.structures.push(...this.potholes.props);
    const roads = buildRoads(this.terrain, this.potholes.levels, this.zones);
    scene.add(...roads.meshes);
    this.roadMeshes = roads.meshes;
    this.roadMaterials = roads.materials;
    this.buildHash();
    this.scenery = new Scenery(this, scene, this.zones, this.settlement, this.blockers);
    this.props = new Props(this, scene);
  }

  // Suasana di titik tertentu: nama zona atau null (alam liar).
  zoneAt(x, z) {
    return this.scenery.zoneAt(x, z);
  }

  addSolids(key, list) {
    this.dynamic.set(key, list);
    for (const c of list) this.hashPut(c);
  }

  removeSolids(key) {
    for (const c of this.dynamic.get(key) || []) {
      const cell = this.hash.get(`${Math.floor(c.x / 12)},${Math.floor(c.z / 12)}`);
      const i = cell ? cell.indexOf(c) : -1;
      if (i >= 0) cell.splice(i, 1);
    }
    this.dynamic.delete(key);
  }

  hashPut(c) {
    const key = `${Math.floor(c.x / 12)},${Math.floor(c.z / 12)}`;
    if (!this.hash.has(key)) this.hash.set(key, []);
    this.hash.get(key).push(c);
  }

  y(x, z) {
    return this.terrain.height(x, z);
  }

  // Letakkan struktur di dunia. collide: daftar lingkaran lokal [dx, dz, r].
  add(obj, x, z, { rot = 0, collide = [], clear = 0, y = null, baked = true } = {}) {
    obj.position.set(x, y ?? this.y(x, z), z);
    obj.rotation.y = rot;
    const out = baked ? this.bakeKeepSprites(obj) : obj;
    this.scene.add(out);
    this.structures.push(out);
    const c = Math.cos(rot), s = Math.sin(rot);
    for (const [dx, dz, r] of collide) this.colliders.push({ x: x + dx * c + dz * s, z: z - dx * s + dz * c, r });
    if (clear) this.blockers.push({ x, z, r: clear });
    return out;
  }

  bakeKeepSprites(obj) {
    const sprites = [];
    obj.traverse((o) => o.isSprite && sprites.push(o));
    const holders = sprites.map((s) => [s, s.parent]);
    holders.forEach(([s, p]) => p.remove(s));
    const out = bake(obj);
    holders.forEach(([s]) => out.add(s));
    return out;
  }

  buildSea() {
    const geo = new THREE.PlaneGeometry(SEA_STEP * 140, SEA_STEP * 140, 140, 140);
    geo.rotateX(-Math.PI / 2);
    this.seaTime = { value: 0 };
    const material = new THREE.MeshPhongMaterial({ color: 0x1597b8, specular: 0x88ccdd, shininess: 60, flatShading: true, transparent: true, opacity: 0.84 });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.seaTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y += sin((position.x + modelMatrix[3].x) * 0.09 + uTime * 1.3) * 0.18 + cos((position.z + modelMatrix[3].z) * 0.12 + uTime * 1.05) * 0.16;`,
      );
    };
    this.sea = new THREE.Mesh(geo, material);
    this.sea.position.y = SEA_LEVEL;
    this.scene.add(this.sea);
  }

  buildLandmarks() {
    const at = (id, dx, dz) => [place(id).x + dx, place(id).z + dz];
    const circles = (list, r) => list.map(([x, z]) => [x, z, r]);
    // Cari titik aman dekat lokasi tujuan yang tidak menabrak jalan mana pun.
    const safeNear = (base, dx, dz, roadGap = 11) => {
      for (let k = 0; k < 24; k++) {
        const a = k * 0.72, r = k === 0 ? 0 : 4 + k * 2.1;
        const x = base.x + dx + Math.cos(a) * r, z = base.z + dz + Math.sin(a) * r;
        if (this.y(x, z) > 1.5 && !this.terrain.onRoad(x, z, roadGap)) return [x, z];
      }
      return [base.x + dx, base.z + dz];
    };

    // Ikon utama Bandar Lampung & Menara Siger Bakauheni
    this.add(L.tuguGajah(), ...safeNear(place('balam'), 28, 22, 16), { collide: [[0, 0, 11.4]], clear: 17 });
    this.add(L.nuwoSesat(), ...safeNear(place('balam'), -14, -24, 12), { collide: circles([[-5.2, 0], [0, 0], [5.2, 0]], 3.8), clear: 15 });
    this.add(L.menaraSiger(), ...at('siger', 0, -16), { collide: circles([[-18, -4], [-18, 4], [-12, -5], [-12, 5], [-4, -5], [-4, 5], [4, -5], [4, 5], [12, -5], [12, 5], [18, -4], [18, 4]], 6), clear: 30 });
    this.add(L.halamanParkir(), ...at('siger', -1, 4.5), { clear: 14 });
    this.gateOnRoad('MENARA SIGER · SELAMAT DATANG', { x: place('siger').x + 42, z: place('siger').z + 20 }, 0);
    this.add(L.mercusuar('MERCUSUAR BAKAUHENI'), ...safeNear(place('siger'), 96, 70, 9), { collide: [[0, 0, 3.4]], clear: 10 });

    // Ikon kota utama lainnya
    this.add(L.tuguBambu(), ...safeNear(place('pringsewu'), -18, 16, 10), { collide: [[0, 0, 6.4]], clear: 12 });
    this.add(L.gerbangKambas(), ...safeNear(place('kambas'), -16, 18, 10), { collide: [[-6.2, 0, 1.1], [6.2, 0, 1.1]], clear: 11 });
    this.add(L.menaraOmbak('PANTAI KRUI · WSL PRO'), ...safeNear(place('krui'), -20, -14, 9), { collide: [[0, 0, 3.2]], clear: 9 });

    // Landmark ikonik di desa-desa cabang (VILLAGES)
    this.add(L.masjidTubaba(), ...safeNear(village('tubaba'), -16, -12, 13), { collide: circles([[-3, -1], [8, 1]], 7), clear: 18 });
    this.add(L.puraBali(), ...safeNear(village('seputihraman'), 14, -14, 11), { collide: circles([[-4, 0], [4, 0]], 6), clear: 15 });
    this.add(L.lambanPesagi(), ...safeNear(village('sekalabrak'), -14, -12, 10), { collide: circles([[-2, 0], [6, -1]], 4.5), clear: 13 });
    this.add(L.talangIndah(), ...safeNear(village('talangindah'), 0, -16, 11), { collide: circles([[-10, 0], [0, 0], [10, 0]], 2.2), clear: 15 });
    this.add(L.situsMegalitik(), ...safeNear(village('pugung'), 16, -14, 11), { collide: [[0, 0, 7.6]], clear: 15 });
    this.add(L.menaraOmbak('TANJUNG SETIA · SURF SPOT'), ...safeNear(village('tanjungsetia'), -14, 12, 9), { collide: [[0, 0, 3.2]], clear: 9 });
    this.add(L.mercusuar('MERCUSUAR DESA CANTI'), ...safeNear(village('canti'), -16, 14, 9), { collide: [[0, 0, 3.4]], clear: 10 });

    // Papan penanda nama tiap desa cabang di pinggir pintu masuk desa.
    for (const v of VILLAGES) {
      const [sx, sz] = safeNear(v, 9, 9, 6);
      const sign = group(cyl(0.11, 0.14, 3.2, 0x5c3a21, 0, 1.6, 0, 6));
      const tag = L.label(v.name.toUpperCase(), { size: 0.62, bg: '#2f4f2f', fg: '#fff3d6' });
      tag.position.y = 3.5;
      sign.add(tag);
      this.add(sign, sx, sz, { collide: [[0, 0, 0.4]], clear: 3 });
    }

    // Tapak Way Kambas: kandang gajah
    const [kx, kz] = at('kambas', 20, -18);
    const fence = new THREE.Group();
    for (let i = -14; i <= 14; i += 2.8)
      for (const [x, z] of [[i, -14], [-14, i], [14, i]]) {
        fence.add(cyl(0.2, 0.22, 2, 0x6e4a2c, x, 1, z));
      }
    for (const [w, d, x, z] of [[28, 0.2, 0, -14], [0.2, 28, -14, 0], [0.2, 28, 14, 0]])
      fence.add(box(w, 0.18, d, 0x8a5a34, x, 1.2, z), box(w, 0.18, d, 0x8a5a34, x, 1.8, z));
    this.add(fence, kx, kz, { clear: 22 });
    this.spots.kandang = { x: kx, z: kz };

    // Gerbang lebar tiap daerah utama, melintang tepat di atas jalan masuk (muat jalan lintas 10,8 m)
    for (const p of PLACES) {
      if (p.id === 'siger') continue;
      this.gateOnRoad(p.name.toUpperCase(), p, p.pad * 0.85);
    }

    for (const s of planSigns(this.terrain)) {
      const rows = s.rows.map((r) => [r.name, `± ${Math.max(1, Math.round(r.km))} km`]);
      this.add(L.roadSign(rows), s.x, s.z, { rot: s.rot, y: s.y, collide: [[-1.2, 0, 0.14], [1.2, 0, 0.14]], clear: 8, baked: false });
    }

    // Asap Anak Krakatau
    const v = ISLANDS[0];
    this.smoke = [];
    const smokeMat = new THREE.MeshLambertMaterial({ color: 0xb9b4b0, transparent: true, opacity: 0.55, flatShading: true });
    const sg = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 16; i++) {
      const puff = new THREE.Mesh(sg, smokeMat);
      puff.userData = { base: new THREE.Vector3(v.x, this.y(v.x, v.z) + 6, v.z), t: i / 16 };
      this.scene.add(puff);
      this.smoke.push(puff);
    }
    const lava = ball(4, 0xff6a1f);
    lava.material = new THREE.MeshBasicMaterial({ color: 0xff6a1f });
    lava.scale.y = 0.4;
    lava.position.set(v.x, this.y(v.x, v.z) + 1.5, v.z);
    this.scene.add(lava);
  }

  // Pasang gapura melintang di atas jalan, sekitar sejauh `want` dari titik pusat. Tiangnya
  // tidak boleh jatuh di badan jalan lain atau menabrak bangunan yang sudah ada.
  gateOnRoad(text, center, want) {
    const spots = [];
    this.terrain.roads.forEach((road, ri) => {
      for (let i = 1; i < road.length - 1; i++) {
        const p = road[i], off = Math.abs(Math.hypot(p.x - center.x, p.z - center.z) - want);
        // Jalan lebar dan sisi selatan daerah diutamakan.
        if (off < 40) spots.push({ p, i, road, score: off - this.terrain.roadHalf(ri) * 4 - (p.z > center.z ? 6 : 0) });
      }
    });
    spots.sort((a, b) => a.score - b.score);
    for (const { p, i, road } of spots) {
      const a = road[i - 1], b = road[i + 1];
      const rot = Math.atan2(b.x - a.x, b.z - a.z);
      const posts = [-7.8, 7.8].map((d) => ({ x: p.x + Math.cos(rot) * d, z: p.z - Math.sin(rot) * d }));
      if (posts.some((q) => this.terrain.onRoad(q.x, q.z, 5.2) || this.y(q.x, q.z) < 1.2
        || this.blockers.some((k) => Math.hypot(q.x - k.x, q.z - k.z) < k.r + 1.5))) continue;
      this.add(L.gapura(text), p.x, p.z, { rot, collide: [[-7.8, 0, 1.1], [7.8, 0, 1.1]], clear: 11 });
      return true;
    }
    return false;
  }

  // Pelabuhan, bandara, dan papan nama kecamatan di sepanjang jalan.
  buildGateways() {
    // Cari tempat di sekitar titik yang seluruh tapaknya (radius) bebas dari jalan dan bangunan lain.
    const clearSpot = (base, radius) => {
      for (let k = 0; k < 400; k++) {
        const a = k * 2.39996, r = radius + 4 + Math.sqrt(k) * 3.2;
        const x = base.x + Math.cos(a) * r, z = base.z + Math.sin(a) * r;
        const ring = [[0, 0], ...Array.from({ length: 8 }, (_, n) => [Math.cos(n * 0.785) * radius, Math.sin(n * 0.785) * radius])];
        if (ring.every(([dx, dz]) => this.y(x + dx, z + dz) > 1.3 && !this.terrain.onRoad(x + dx, z + dz, 5.6))
          && !this.blockers.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + radius * 0.8)) return { x, z };
      }
      return null;
    };
    const facing = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

    const port = gate('pelabuhan');
    const hall = clearSpot(port, 10.5);
    if (hall) this.add(L.terminalFeri(), hall.x, hall.z, { rot: facing(hall, port), collide: [[-5.4, -1.4, 3.4], [0, -1.4, 3.4], [5.4, -1.4, 3.4]], clear: 12 });
    this.gateOnRoad('PELABUHAN BAKAUHENI', port, 20);
    const dock = this.docks.find((d) => d.id === 'bakauheni');
    if (dock) {
      // Kapal feri sandar di laut, agak jauh dari dermaga perahu kecil.
      for (const [along, side] of [[52, 24], [52, -24], [70, 30], [70, -30], [92, 0]]) {
        const x = dock.x + dock.dx * along + dock.dz * side, z = dock.z + dock.dz * along - dock.dx * side;
        if ([-18, 0, 18].some((d) => this.y(x + dock.dz * d, z - dock.dx * d) > -2)) continue;
        this.add(L.kapalFeri(), x, z, { rot: Math.atan2(dock.dz, -dock.dx), y: 0, clear: 18 });
        break;
      }
    }

    // Kawasan pelabuhan dibuka: tidak ada pohon atau rumah antara terminal dan dermaga.
    if (dock) for (const t of [0, 0.35, 0.7, 1]) this.blockers.push({ x: port.x + (dock.x - port.x) * t, z: port.z + (dock.z - port.z) * t, r: 24 });

    const air = gate('bandara');
    this.add(L.halamanParkir(18, 18), air.x - 9, air.z, { rot: Math.PI / 2 });
    // Terminal di sebelah barat ujung jalan akses, menghadap ke timur.
    this.add(L.bandara(), air.x - 22, air.z, { rot: Math.PI / 2, collide: [[-7, 0, 4.4], [0, 0, 4.4], [7, 0, 4.4], [1, 14.5, 1.6]], clear: 34 });

    this.localities = [];
    for (const l of LOCALITIES) {
      const ri = ROAD_SPECS.findIndex((r) => r.id === l.road);
      const road = this.terrain.roads[ri];
      let at = 1;
      for (let i = 1; i < road.length - 1; i++) if (Math.hypot(road[i].x - l.x, road[i].z - l.z) < Math.hypot(road[at].x - l.x, road[at].z - l.z)) at = i;
      this.localities.push({ name: l.name, x: road[at].x, z: road[at].z });
      // Geser sepanjang jalan sampai ada tepi kiri yang kosong.
      for (const step of [0, 4, -4, 8, -8, 12, -12]) {
        const i = Math.min(road.length - 2, Math.max(1, at + step));
        const a = road[i - 1], b = road[i + 1], len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const off = this.terrain.roadHalf(ri) + 2.6;
        const x = road[i].x + ((b.z - a.z) / len) * off, z = road[i].z - ((b.x - a.x) / len) * off;
        if (this.y(x, z) < 1.2 || this.terrain.onRoad(x, z, 5.1) || this.blockers.some((k) => Math.hypot(x - k.x, z - k.z) < k.r + 1)) continue;
        this.add(L.localitySign(l.name), x, z, { rot: Math.atan2(a.x - b.x, a.z - b.z), collide: [[-0.9, 0, 0.12], [0.9, 0, 0.12]], clear: 3 });
        break;
      }
    }
  }

  // Warung cerita (tempat jajan) di tiap daerah. Rumah-rumah lain diatur settlement.js.
  buildTowns() {
    const names = {
      balam: 'Warung Bu Ratna', pringsewu: 'Warung Bi Sari', metro: 'Toko Serba Ada', liwa: 'Kedai Kopi Atu',
      krui: 'Lapak Bang Ombak', kalianda: 'Warung Wak Haji', menggala: 'Warung Tepi Way', kotaagung: 'Warung Teluk',
    };
    for (const p of PLACES) {
      if (!names[p.id]) continue;
      for (let i = 0; i < 90; i++) {
        const a = i * 2.4, d = 22 + i * 0.5;
        const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
        if (this.terrain.onRoad(x, z, 8.5) || this.y(x, z) < 1.4 || this.blockers.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + 5)) continue;
        const rot = Math.atan2(p.x - x, p.z - z);
        this.add(L.shop(names[p.id]), x, z, { rot, collide: [[-1.4, -0.3, 2], [1.4, -0.3, 2]], clear: 7 });
        this.shops.push({ x: x + Math.sin(rot) * 4.4, z: z + Math.cos(rot) * 4.4, bx: x, bz: z, rot, name: names[p.id], place: p.id });
        break;
      }
    }
  }

  buildDocks() {
    for (const d of DOCKS) {
      // Cari arah laut terdekat dari titik dermaga, lalu tambatkan ke garis pantai.
      let best = null;
      for (let r = 0; r <= 300 && !best; r += 4)
        for (let a = 0; a < 32 && !best; a++) {
          const x = d.x + Math.cos((a / 32) * Math.PI * 2) * r, z = d.z + Math.sin((a / 32) * Math.PI * 2) * r;
          const h = this.y(x, z);
          if (h > 0.6 && h < 3.5) {
            for (let b = 0; b < 32; b++) {
              const dx = Math.cos((b / 32) * Math.PI * 2), dz = Math.sin((b / 32) * Math.PI * 2);
              if (this.y(x + dx * 24, z + dz * 24) < -2 && this.y(x + dx * 34, z + dz * 34) < -2.5) {
                best = { x, z, dx, dz };
                break;
              }
            }
          }
        }
      if (!best) continue;
      const rot = Math.atan2(best.dx, best.dz);
      this.add(L.pier(24), best.x, best.z, { rot, y: 0, clear: 9 });
      const bx = best.x + best.dx * 24 + best.dz * 5, bz = best.z + best.dz * 24 - best.dx * 5;
      const moored = boat([0x1f7a8c, 0xd9412f, 0xf4a020][this.docks.length % 3]);
      moored.position.set(bx, 0, bz);
      moored.rotation.y = rot;
      this.scene.add(moored);
      const sign = L.label(d.name, { size: 0.7, bg: '#12495c' });
      sign.position.set(best.x, this.y(best.x, best.z) + 4.5, best.z);
      this.scene.add(sign);
      this.docks.push({ id: d.id, name: d.name, x: best.x, z: best.z, dx: best.dx, dz: best.dz, rot, boat: moored });
      this.blockers.push({ x: best.x, z: best.z, r: 12 });
    }
  }

  // Tinggi permukaan yang bisa diinjak (tanah, badan/bahu jalan, lantai rumah panggung, dan papan dermaga).
  // py (opsional) = tinggi kaki saat ini: yang sudah di atas boleh berdiri di lantai atau tangga rumah panggung.
  ground(x, z, py) {
    const h = this.terrain.groundHeight(x, z);
    if (py !== undefined) {
      const it = this.stiltAt(x, z);
      if (it) {
        const s = stiltSurface(...localOf(it, x, z), py - it.y);
        if (s !== null && it.y + s > h) return it.y + s;
      }
    }
    for (const d of this.docks) {
      const rx = x - d.x, rz = z - d.z;
      const along = rx * d.dx + rz * d.dz, side = Math.abs(rx * d.dz - rz * d.dx);
      if (along > -1 && along < 25 && side < 2.1) return Math.max(h, 1.2);
    }
    return h;
  }

  // Rumah panggung yang denahnya mencakup titik ini (tangga dan serambi ikut dihitung).
  stiltAt(x, z) {
    const i = Math.floor(x / 12), j = Math.floor(z / 12);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const it of this.stilts.get(`${a},${b}`) || []) {
          const l = toLocal(it, x, z);
          if (Math.abs(l.x) <= STILT.half + 0.3 && l.z >= STILT.back - 0.3 && l.z <= STILT.stairEnd + 1.6) return it;
        }
    return null;
  }

  // Apakah kaki di (x, py, z) berada di dalam ruangan rumah panggung? Mengembalikan rumahnya.
  roomAt(x, z, py) {
    const it = this.stiltAt(x, z);
    if (!it) return null;
    const l = toLocal(it, x, z);
    return insideRoom(l.x, l.z, py - it.y) ? it : null;
  }

  buildHash() {
    this.hash = new Map();
    for (const c of this.colliders) this.hashPut(c);
    for (const list of this.dynamic?.values() || []) for (const c of list) this.hashPut(c);
  }

  // Benda padat yang sedang ditembus lingkaran ini. Semak dan sejenisnya ditandai soft (bisa diterobos).
  contacts(pos, radius) {
    const out = [];
    const i = Math.floor(pos.x / 12), j = Math.floor(pos.z / 12);
    for (let a = i - 1; a <= i + 1; a++)
      for (let b = j - 1; b <= j + 1; b++)
        for (const c of this.hash.get(`${a},${b}`) || []) {
          const dx = pos.x - c.x, dz = pos.z - c.z, min = c.r + radius;
          if (Math.abs(dx) >= min || Math.abs(dz) >= min) continue;
          if (pos.y !== undefined && ((c.lo != null && pos.y < c.lo) || (c.hi != null && pos.y > c.hi))) continue;
          const d = Math.hypot(dx, dz);
          if (d < min && d > 1e-4)
            out.push({ nx: dx / d, nz: dz / d, depth: c.soft ? 0 : min - d, material: c.m || 'tembok', soft: c.soft || 0 });
        }
    return out;
  }

  // Dorong posisi keluar dari semua benda padat. Mengembalikan true bila menabrak.
  resolve(pos, radius) {
    let hit = false;
    for (const c of this.contacts(pos, radius)) {
      if (c.soft) continue;
      pos.x += c.nx * c.depth;
      pos.z += c.nz * c.depth;
      hit = true;
    }
    return hit;
  }

  setWetness(v) {
    this.potholes.setWetness(v);
  }

  // Sembunyikan yang sudah tertutup kabut.
  cull(focus, far, budget) {
    this.scenery.update(focus, far, budget);
    for (const m of this.roadMeshes) {
      const s = m.geometry.boundingSphere;
      m.visible = Math.hypot(s.center.x - focus.x, s.center.z - focus.z) - s.radius < far;
    }
    this.sea.position.x = Math.round(focus.x / SEA_STEP) * SEA_STEP;
    this.sea.position.z = Math.round(focus.z / SEA_STEP) * SEA_STEP;
    this.potholes.cull(focus, far);
    for (const o of this.structures)
      o.visible = Math.hypot(o.position.x - focus.x, o.position.z - focus.z) < far * 0.8;
  }

  update(dt, time) {
    this.seaTime.value = time;
    this.time = time;
    for (const p of this.smoke) {
      const u = p.userData;
      u.t = (u.t + dt * 0.055) % 1;
      p.position.set(u.base.x + u.t * u.t * 34, u.base.y + u.t * 46, u.base.z + Math.sin(u.t * 9) * 3);
      p.scale.setScalar(2 + u.t * 8);
    }
    for (const d of this.docks) {
      d.boat.position.y = waveHeight(d.boat.position.x, d.boat.position.z, time);
      d.boat.rotation.z = Math.sin(time + d.z) * 0.03;
    }
  }
}

const localOf = (it, x, z) => {
  const l = toLocal(it, x, z);
  return [l.x, l.z];
};

export const makeGroup = group;
