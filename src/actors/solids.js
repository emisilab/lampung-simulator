// Benda hidup dan bergerak yang padat: kendaraan parkir, warga, tokoh misi, dan gajah.
// Reaksinya mengikuti berat: motor parkir terdorong atau rebah, mobil hanya bergeser sedikit,
// warga terhuyung lalu menegur, gajah tidak bergeser sama sekali.
import { bodyContact, hullOffsets, collide, G } from '../core/physics.js';

const FOOT = { radius: 0.32, mass: 65 };
const PERSON = { halfW: 0.28, halfL: 0, mass: 65 };
const ELEPHANT = { halfW: 1.2, halfL: 2.2, mass: 3200 };
const TIP_SPEED = 3.2; // benturan (m/s) yang cukup untuk merebahkan sepeda dan motor parkir
const SLIDE = 0.62 * G; // ban kendaraan parkir yang terseret

const COMPLAINTS = [
  'Aduh! Lihat-lihat jalannya!', 'Hei, pelan-pelan! Ini jalan orang.', 'Astaga, kaget saya!',
  'Remnya dipakai, dong!', 'Untung cuma kesenggol. Hati-hati!',
];

export class Solids {
  constructor({ player, life, world, parked = () => [], quest = () => [], extra = () => [], onPerson = () => {}, onVehicle = () => {} }) {
    Object.assign(this, { player, life, world, parked, quest, extra, onPerson, onVehicle });
    this.moving = new Set(); // kendaraan parkir yang sedang terseret atau rebah
    this.cooldown = new WeakMap();
    this.time = 0;
  }

  // Daftar badan di sekitar pemain.
  *bodies(p, reach = 9) {
    const near = (q) => Math.abs(q.x - p.x) < reach && Math.abs(q.z - p.z) < reach;
    const vehicle = (v) => ({
      type: 'kendaraan', ref: v, pos: v.mesh.position, yaw: v.mesh.rotation.y,
      halfW: v.spec.halfW, halfL: v.spec.halfL, mass: v.spec.mass,
    });
    for (const v of this.parked()) if (v.mesh.visible && near(v.mesh.position)) yield vehicle(v);
    // Si Jalu yang ditinggal parkir.
    const jalu = this.player.jalu;
    if (jalu && this.player.ride !== jalu && jalu.mesh.visible && near(jalu.mesh.position)) yield vehicle(jalu);
    for (const a of this.life.crowd.agents)
      if (a.mesh.visible && !a.hidden && !a.ride && near(a.mesh.position))
        yield { type: 'warga', ref: a, pos: a.mesh.position, halfL: 0, halfW: PERSON.halfW * (a.p.look?.scale || 1), mass: a.p.mass || PERSON.mass };
    for (const a of this.extra())
      if (a.mesh?.visible && near(a.mesh.position) && Math.abs(a.mesh.position.y - p.y) < 1.5)
        yield { type: 'warga', ref: a, pos: a.mesh.position, halfL: 0, halfW: PERSON.halfW * (a.p?.look?.scale || 1), mass: a.fixed ? Infinity : (a.p?.mass || PERSON.mass) };
    for (const n of this.quest()) if (n.mesh.visible && near(n.mesh.position)) yield { type: 'tokoh', ref: n, pos: n.mesh.position, ...PERSON, mass: Infinity };
    for (const e of this.life.elephants) {
      const scale = e.mesh.scale.x;
      if (e.mesh.visible && near(e.mesh.position))
        yield { type: 'gajah', ref: e, pos: e.mesh.position, yaw: e.mesh.rotation.y, halfW: ELEPHANT.halfW * scale, halfL: ELEPHANT.halfL * scale, mass: ELEPHANT.mass * scale };
    }
  }

  update(dt) {
    this.time += dt;
    this.slide(dt);
    const pl = this.player;
    if (pl.mode === 'boat') return;
    const riding = pl.mode === 'motor';
    const radius = riding ? pl.spec.radius : FOOT.radius;
    const mass = riding ? pl.spec.mass : FOOT.mass;
    let mine = null;
    for (const body of this.bodies(pl.pos)) {
      if (riding && body.ref === pl.ride) continue;
      const s = Math.sin(pl.heading), c = Math.cos(pl.heading);
      let touch = null;
      for (const offset of hullOffsets(riding ? pl.spec.halfL : 0, radius)) {
        const hit = bodyContact(pl.pos.x + s * offset, pl.pos.z + c * offset, radius, { x: body.pos.x, z: body.pos.z, yaw: body.yaw, halfL: body.halfL, halfW: body.halfW });
        if (hit && (!touch || hit.depth > touch.depth)) touch = hit;
      }
      if (!touch) continue;
      // Pemisahan dibagi menurut berat: yang ringan yang mengalah.
      const share = body.mass === Infinity ? 1 : body.mass / (body.mass + mass);
      pl.pos.x += touch.nx * touch.depth * share;
      pl.pos.z += touch.nz * touch.depth * share;
      if (share < 1) this.shift(body, -touch.nx * touch.depth * (1 - share), -touch.nz * touch.depth * (1 - share));
      mine ||= pl.velocity();
      const push = body.ref.shoveV;
      const theirs = { x: push?.x || 0, z: push?.z || 0 };
      const hard = collide(mine, theirs, touch.nx, touch.nz, mass, body.mass, body.type === 'warga' ? 0.05 : 0.2, 0.25);
      if (hard > 0) {
        pl.setVelocity(mine);
        this.react(body, hard, theirs, touch);
      }
    }
  }

  shift(body, dx, dz) {
    body.pos.x += dx;
    body.pos.z += dz;
    if (body.type !== 'gajah') body.pos.y = this.world.ground(body.pos.x, body.pos.z);
  }

  react(body, hard, theirs, touch) {
    if (body.type === 'kendaraan') {
      const v = body.ref;
      v.shoveV = { x: theirs.x, z: theirs.z };
      if (v.spec.twoWheel && hard > TIP_SPEED && !v.tipped) {
        // Rebah ke arah menjauhi benturan.
        const right = Math.cos(body.yaw) * -touch.nx - Math.sin(body.yaw) * -touch.nz;
        v.tipped = { side: right >= 0 ? -1 : 1, t: 0 };
        this.onVehicle(v, hard, true);
      }
      this.moving.add(v);
    } else if (body.type === 'warga') {
      const a = body.ref;
      if (body.mass !== Infinity && Math.hypot(theirs.x, theirs.z) > 0.4) a.shoveV = { x: theirs.x * 0.6, z: theirs.z * 0.6 };
      if (a.shoveV) this.moving.add(a);
    }
    if (hard < 1.6) return;
    if (this.player.mode === 'motor') this.player.bang(hard * (body.mass === Infinity ? 1 : Math.min(1, body.mass / this.player.spec.mass + 0.25)), body.type === 'gajah' ? 'hewan' : 'badan', touch.nx, touch.nz);
    if ((this.cooldown.get(body.ref) || 0) > this.time) return;
    this.cooldown.set(body.ref, this.time + 4);
    if (body.type === 'warga') this.onPerson(body.ref, hard, COMPLAINTS[Math.floor(Math.random() * COMPLAINTS.length)]);
    else if (body.type === 'kendaraan') this.onVehicle(body.ref, hard, false);
  }

  // Yang terdorong meluncur sebentar lalu berhenti karena gesekan; yang rebah ditegakkan lagi nanti.
  slide(dt) {
    for (const it of this.moving) {
      const v = it.shoveV, mesh = it.mesh;
      if (v) {
        const speed = Math.hypot(v.x, v.z), next = Math.max(0, speed - SLIDE * dt);
        if (next > 0) {
          v.x *= next / speed;
          v.z *= next / speed;
          mesh.position.x += v.x * dt;
          mesh.position.z += v.z * dt;
          this.world.resolve(mesh.position, it.spec?.halfW || PERSON.halfW);
          mesh.position.y = this.world.ground(mesh.position.x, mesh.position.z);
        } else it.shoveV = null;
      }
      if (it.tipped) {
        // Sedang dinaiki lagi: langsung tegak.
        if (this.player.ride === it) { it.tipped = null; mesh.rotation.z = 0; }
        else {
          it.tipped.t += dt;
          const fall = Math.min(1, it.tipped.t * 2.6);
          const up = Math.max(0, it.tipped.t - 14) * 1.2; // ditegakkan lagi setelah beberapa saat
          mesh.rotation.z = it.tipped.side * 1.32 * Math.max(0, fall * fall - up);
          if (up >= 1) { it.tipped = null; mesh.rotation.z = 0; }
        }
      }
      if (!it.shoveV && !it.tipped) this.moving.delete(it);
    }
  }
}

