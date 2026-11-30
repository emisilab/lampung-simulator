// Kendaraan yang terparkir di dunia: sepeda, motor, mobil, pikap, dan angkot milik warga.
// Satu objek kendaraan = { id, kind, spec, mesh, owner, fuel, tire, rented, stolen }.
// Si Jalu (motor pemain) dan kendaraan yang diambil dari jalan memakai bentuk objek yang sama.
import { PLACES } from '../world/geo.js';
import { spec as specOf } from '../core/vehicles.js';
import { buildVehicle } from '../world/vehicles.js';
import { RETURN_DISTANCE } from '../game/vehicle-rules.js';
import { rng } from '../core/math.js';

const MIX = {
  kota: ['sepeda', 'sepeda', 'motor', 'motor', 'mobil', 'angkot', 'pickup', 'motor'],
  desa: ['sepeda', 'motor', 'motor', 'pickup', 'sepeda', 'mobil'],
  pesisir: ['sepeda', 'motor', 'pickup', 'motor'],
};
const KIND = { balam: 'kota', metro: 'kota', pringsewu: 'kota', menggala: 'kota', kalianda: 'kota', terbanggi: 'desa', kambas: 'desa', liwa: 'desa' };
const ADULT = new Set(['Warga', 'Warga Ibu']);
const SEE = 260;

let serial = 0;

export function makeVehicle(kind, { mesh, color, variant = 0, owner = null, ownerName = null } = {}) {
  const sp = specOf(kind);
  return {
    id: `v${++serial}`, kind, spec: sp, mesh: mesh || buildVehicle(kind, color, variant), owner, ownerName,
    fuel: 35 + Math.random() * 45, tire: 100, rented: false, stolen: false, parked: false,
  };
}

export class Fleet {
  constructor(world, scene, crowd) {
    this.world = world;
    this.scene = scene;
    this.crowd = crowd;
    this.rand = rng(4242);
    this.parked = [];
    this.build();
  }

  build() {
    const byPlace = new Map();
    for (const a of this.crowd.agents) {
      if (!byPlace.has(a.place.id)) byPlace.set(a.place.id, []);
      byPlace.get(a.place.id).push(a);
    }
    for (const place of PLACES) {
      if (place.id === 'siger') continue;
      const folk = byPlace.get(place.id) || [];
      const kinds = MIX[KIND[place.id] || 'pesisir'];
      const count = place.id === 'balam' ? 14 : place.id === 'metro' || place.id === 'pringsewu' ? 8 : 5;
      for (let i = 0; i < count; i++) {
        const kind = kinds[(i + Math.floor(this.rand() * kinds.length)) % kinds.length];
        const pool = folk.filter((a) => (kind === 'sepeda' ? a.voice !== 'Warga Sepuh' : ADULT.has(a.voice)));
        const owner = pool[Math.floor(this.rand() * pool.length)] || null;
        const base = owner ? owner.home : { x: place.x + (this.rand() - 0.5) * place.pad, z: place.z + (this.rand() - 0.5) * place.pad };
        const at = this.crowd.free(base.x + (this.rand() - 0.5) * 7, base.z + (this.rand() - 0.5) * 7);
        const v = makeVehicle(kind, { variant: i + Math.floor(this.rand() * 6), owner: owner?.id, ownerName: owner?.p.name });
        this.park(v, at.x, at.z, this.rand() * Math.PI * 2);
      }
    }
  }

  park(v, x, z, yaw) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const reach = Math.max(1.2, v.spec.halfL * 0.6);
    const grade = (this.world.ground(x + s * reach, z + c * reach) - this.world.ground(x - s * reach, z - c * reach)) / (reach * 2);
    v.mesh.position.set(x, this.world.ground(x, z), z);
    v.mesh.rotation.set(-Math.atan(grade), yaw, 0, 'YXZ');
    v.mesh.visible = true;
    v.parked = true;
    v.tipped = v.shoveV = null;
    if (!v.mesh.parent) this.scene.add(v.mesh);
    if (!this.parked.includes(v)) this.parked.push(v);
  }

  take(v) {
    v.parked = false;
    const i = this.parked.indexOf(v);
    if (i >= 0) this.parked.splice(i, 1);
  }

  remove(v) {
    this.take(v);
    this.scene.remove(v.mesh);
  }

  nearest(pos, range) {
    let best = null, bd = range;
    for (const v of this.parked) {
      const d = Math.hypot(v.mesh.position.x - pos.x, v.mesh.position.z - pos.z);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  // Pemilik kendaraan yang sedang berada di dekat sini (bukan sedang tidur).
  ownerOf(v) {
    return v.owner ? this.crowd.byId(v.owner) : null;
  }

  // Sembunyikan yang jauh, dan kembalikan kendaraan sewaan yang ditinggal jauh.
  update(player, onReturn) {
    const p = player.pos;
    for (const v of [...this.parked]) {
      const d = Math.hypot(v.mesh.position.x - p.x, v.mesh.position.z - p.z);
      v.mesh.visible = d < SEE;
      if (v.rented && d > RETURN_DISTANCE) {
        this.remove(v);
        onReturn?.(v);
      }
    }
  }
}
