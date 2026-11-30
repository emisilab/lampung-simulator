import * as THREE from 'three';
import { person, animatePerson, sit, motorbike, boat } from '../world/models.js';
import { clamp, damp, angleDamp } from '../core/math.js';
import { WORLD_HALF, ISLANDS } from '../world/geo.js';
import { G, MATERIALS, surfaceAt, driveStep, cornering, leanAngle, collide, hullOffsets } from '../core/physics.js';
import { DIFFICULTY } from '../game/modes.js';
import { DIRT, BROKEN } from '../world/roaddamage.js';
import { waveHeight } from '../world/waves.js';
import { VEHICLES } from '../core/vehicles.js';
import { defaultCharacter, normalizeCharacter, characterMods, personOptions, motorbikeOptions, hatDefaultHex } from '../game/character.js';

const DEEP = -0.9; // batas air yang tidak bisa dilalui jalan kaki
const SHALLOW = -0.7; // batas perahu
const FOOT_MASS = 65;
const RADIUS = { foot: 0.34, motor: 0.55 };
const CROPS = { sawah: 'sawah', singkong: 'semak', tebu: 'semak', jagung: 'semak', nanas: 'semak', kopi: 'semak' };

export class Player {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.pos = new THREE.Vector3();
    this.heading = 0;
    this.speed = 0; // searah hadap
    this.side = 0; // kecepatan menyamping (tergelincir)
    this.vy = 0;
    this.grounded = true;
    this.indoors = false;
    this.mode = 'foot';
    this.boost = 0;
    this.jumpBoost = 0;
    this.hat = null;
    this.tire = 100;
    this.rules = DIFFICULTY.menengah;
    this.impact = null; // lubang, dibaca game untuk suara dan efek
    this.crash = null; // tabrakan, dibaca game
    this.lastHole = null;
    this.joltY = 0;
    this.joltVel = 0;
    this.wet = 0; // basahnya jalan, diisi dari cuaca
    this.surface = 0; // tingkat kerusakan jalan di bawah roda
    this.ground = surfaceAt('aspal', 0);
    this.fallen = 0; // detik tersisa setelah terpeleset
    this.fuel = 100;
    this.fallCooldown = 0;
    this.steer = 0;
    this.yawRate = 0;
    this.lean = 0;
    this.dive = 0; // anggukan depan saat rem atau gas
    this.accel = 0;
    this.skid = 0;
    this.air = 0;
    this.wobbleTime = 0;

    this.character = defaultCharacter();
    this.mods = characterMods(this.character);
    const bikeOpt = motorbikeOptions(this.character);
    this.ponchoColor = bikeOpt.ponchoColor;
    this.lookSig = '';
    this.bikeSig = '';
    this.boatColor = bikeOpt.boatColor;

    this.motor = motorbike(bikeOpt.color, { accent: bikeOpt.accent, seatColor: bikeOpt.seatColor, extra: bikeOpt.extra }); // badan kendaraan yang sedang dipakai; Si Jalu kalau tidak ada yang lain
    this.motorYaw = 0;
    this.spec = VEHICLES.motor; // spesifikasi kendaraan yang sedang dinaiki (core/vehicles.js)
    this.jalu = { id: 'jalu', kind: 'motor', spec: VEHICLES.motor, mesh: this.motor, owner: 'player', fuel: 100, tire: 100, rented: false, stolen: false };
    this.ride = null; // kendaraan yang sedang dinaiki, null kalau berjalan kaki
    this.onRelease = null; // dipanggil dengan kendaraan selain Si Jalu yang baru ditinggalkan
    this.boatMesh = boat(bikeOpt.boatColor);
    this.boatMesh.visible = false;
    scene.add(this.motor, this.boatMesh);
    this.applyCharacter(this.character);
  }

  applyCharacter(raw) {
    const char = normalizeCharacter(raw);
    this.character = char;
    this.mods = characterMods(char);
    this.hat = char.look.hat;
    const lookSig = JSON.stringify(char.look);
    if (!this.model || this.lookSig !== lookSig) {
      const prevPos = this.model?.position.clone();
      const prevRot = this.model?.rotation.clone();
      const prevVis = this.model ? this.model.visible : true;
      if (this.model) this.scene.remove(this.model);
      this.coat = null;
      this.model = person(personOptions(char));
      if (prevPos) this.model.position.copy(prevPos);
      if (prevRot) this.model.rotation.copy(prevRot);
      this.model.visible = prevVis;
      this.scene.add(this.model);
      this.lookSig = lookSig;
    }

    const opt = motorbikeOptions(char);
    this.ponchoColor = opt.ponchoColor;
    const bikeSig = `${opt.color}|${opt.accent}|${opt.seatColor}|${opt.extra}`;
    if (this.bikeSig && this.bikeSig !== bikeSig && this.jalu?.mesh) {
      const old = this.jalu.mesh;
      const usingJalu = this.motor === old;
      const next = motorbike(opt.color, { accent: opt.accent, seatColor: opt.seatColor, extra: opt.extra });
      next.position.copy(old.position);
      next.rotation.copy(old.rotation);
      next.visible = old.visible;
      this.scene.remove(old);
      this.scene.add(next);
      this.jalu.mesh = next;
      if (usingJalu) this.motor = next;
    }
    this.bikeSig = bikeSig;

    if (this.boatColor !== opt.boatColor && this.boatMesh) {
      const old = this.boatMesh;
      const next = boat(opt.boatColor);
      next.position.copy(old.position);
      next.rotation.copy(old.rotation);
      next.visible = old.visible;
      this.scene.remove(old);
      this.scene.add(next);
      this.boatMesh = next;
      this.boatColor = opt.boatColor;
    }
  }

  setHat(hat) {
    const next = {
      ...this.character,
      look: { ...this.character.look, hat: hat || null, hatColor: hat ? hatDefaultHex(hat) : this.character.look.hatColor },
    };
    this.applyCharacter(next);
  }

  stop() {
    this.speed = this.side = this.vy = this.yawRate = this.steer = 0;
  }

  teleport(x, z, heading = this.heading) {
    this.release();
    this.mode = 'foot';
    this.boatMesh.visible = false;
    this.pos.set(x, this.world.ground(x, z), z);
    this.heading = heading;
    this.stop();
    this.fallen = 0;
    this.grounded = true;
    this.parkMotor(x + Math.cos(heading) * 1.4, z - Math.sin(heading) * 1.4, heading);
  }

  parkMotor(x, z, yaw) {
    const s = Math.sin(yaw), c = Math.cos(yaw);
    const grade = (this.world.ground(x + s * 1.2, z + c * 1.2) - this.world.ground(x - s * 1.2, z - c * 1.2)) / 2.4;
    this.motor.position.set(x, this.world.ground(x, z), z);
    this.motor.rotation.set(-Math.atan(grade), yaw, 0, 'YXZ');
    this.motorYaw = yaw;
  }

  motorDistance() {
    return Math.hypot(this.motor.position.x - this.pos.x, this.motor.position.z - this.pos.z);
  }

  // Naik kendaraan apa pun: Si Jalu, mobil sewaan, angkot rampasan.
  takeRide(v) {
    if (v !== this.jalu) this.jalu.tire = this.tire;
    this.ride = v;
    this.spec = v.spec;
    this.motor = v.mesh;
    this.tire = v === this.jalu ? this.tire : v.tire;
    this.motorYaw = v.mesh.rotation.y;
    this.seat();
  }

  // Berhenti memakai kendaraan sekarang dan kembali ke Si Jalu sebagai motor sendiri.
  release() {
    const v = this.ride;
    if (v && v !== this.jalu) {
      v.tire = this.tire;
      this.tire = this.jalu.tire;
      this.onRelease?.(v);
    }
    this.ride = null;
    this.spec = VEHICLES.motor;
    this.motor = this.jalu.mesh;
    this.model.visible = true;
    this.model.rotation.set(0, this.heading, 0);
  }

  mount() {
    this.takeRide(this.jalu);
  }

  seat() {
    this.mode = 'motor';
    this.heading = this.motorYaw;
    this.pos.set(this.motor.position.x, this.motor.position.y, this.motor.position.z);
    this.stop();
    this.grounded = true;
    this.lean = this.dive = 0;
  }

  dismount() {
    const out = this.spec.radius + 0.45;
    const sx = Math.cos(this.heading) * out, sz = -Math.sin(this.heading) * out;
    this.parkMotor(this.pos.x, this.pos.z, this.heading);
    this.mode = 'foot';
    this.pos.x += sx;
    this.pos.z += sz;
    this.stop();
    this.release();
  }

  board(dock) {
    this.mode = 'boat';
    this.pos.set(dock.x + dock.dx * 36, 0, dock.z + dock.dz * 36);
    this.heading = dock.rot;
    this.stop();
    this.boatMesh.visible = true;
  }

  // Cari daratan terdekat untuk turun dari perahu.
  landingSpot() {
    for (const d of this.world.docks)
      if (Math.hypot(this.pos.x - d.x - d.dx * 28, this.pos.z - d.z - d.dz * 28) < 22)
        return { x: d.x - d.dx * 2, z: d.z - d.dz * 2, dock: d };
    const v = ISLANDS[0];
    for (let r = 3; r <= 13; r += 2)
      for (let a = 0; a < 24; a++) {
        const x = this.pos.x + Math.cos((a / 24) * Math.PI * 2) * r, z = this.pos.z + Math.sin((a / 24) * Math.PI * 2) * r;
        if (this.world.ground(x, z) > 0.5) {
          if (Math.hypot(x - v.x, z - v.z) < v.r + 14) return { forbidden: true };
          return { x, z };
        }
      }
    return null;
  }

  leaveBoat(spot) {
    this.mode = 'foot';
    this.boatMesh.visible = false;
    this.pos.set(spot.x, this.world.ground(spot.x, spot.z), spot.z);
    this.stop();
    this.parkMotor(spot.x + 1.4, spot.z, this.heading);
  }

  // Kecepatan dalam koordinat dunia, dan sebaliknya.
  velocity() {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    return { x: s * this.speed - c * this.side, z: c * this.speed + s * this.side };
  }

  setVelocity(v) {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    this.speed = v.x * s + v.z * c;
    this.side = -v.x * c + v.z * s;
  }

  // Jenis permukaan di bawah kaki atau roda.
  readSurface() {
    const { x, z } = this.pos;
    const h = this.world.ground(x, z);
    const onRoad = this.world.terrain.onRoad(x, z, 4.1);
    this.surface = onRoad ? this.world.potholes.roughness(x, z) : 0;
    let name;
    if (h < -0.05) name = 'air';
    else if (onRoad) name = this.surface === DIRT ? 'tanah' : this.surface >= BROKEN ? 'rusak' : 'aspal';
    else if (this.world.terrain.onRoad(x, z, 5.6)) name = 'tanah'; // bahu tanah merah
    else if (h < 1.3) name = 'pasir';
    else name = CROPS[this.world.zoneAt(x, z)] || 'rumput';
    return (this.ground = surfaceAt(name, this.wet));
  }

  fall(kind) {
    if (!this.spec.twoWheel) return false; // roda empat tidak terguling
    if (this.fallen > 0 || this.fallCooldown > 0) return false;
    this.fallen = 2.4 * this.mods.fallDurationMul;
    this.fallCooldown = 20;
    this.speed *= 0.35;
    this.side *= 0.35;
    this.fellBy = kind;
    return true;
  }

  update(dt, input, camYaw, time) {
    this.boost = Math.max(0, this.boost - dt);
    this.jumpBoost = Math.max(0, this.jumpBoost - dt);
    const axis = input.axis();
    this.fallCooldown -= dt;
    if (this.mode === 'boat') this.updateBoat(dt, input, axis);
    else if (this.fallen > 0) {
      // Terpeleset: motor rebah dan meluncur sebentar, lalu pemain bangkit.
      this.fallen -= dt;
      const v = this.velocity(), now = Math.hypot(v.x, v.z), next = Math.max(0, now - 7 * dt);
      this.speed *= now ? next / now : 0;
      this.side *= now ? next / now : 0;
      this.move(dt, this.spec.radius, this.spec.mass);
    } else if (this.mode === 'foot') this.updateFoot(dt, input, axis, camYaw);
    else this.updateMotor(dt, input, axis);
    this.pos.x = clamp(this.pos.x, -WORLD_HALF - 80, WORLD_HALF + 80);
    this.pos.z = clamp(this.pos.z, -WORLD_HALF - 80, WORLD_HALF + 120);
    this.sync(dt, axis, time);
  }

  // Gerakkan, lalu selesaikan benturan dengan benda diam dan benda lepas.
  move(dt, radius, mass) {
    const v = this.velocity();
    const steps = Math.max(1, Math.ceil((Math.hypot(v.x, v.z) * dt) / 0.35));
    let changed = false;
    for (let i = 0; i < steps; i++) {
      this.pos.x += (v.x * dt) / steps;
      this.pos.z += (v.z * dt) / steps;
      for (const c of this.hullContacts(radius)) {
        this.pos.x += c.nx * c.depth;
        this.pos.z += c.nz * c.depth;
        if (c.soft) {
          // Semak, pisang, dan bambu bisa diterobos tapi menahan laju.
          const keep = Math.exp(-c.soft * dt * 3);
          v.x *= keep;
          v.z *= keep;
          changed = true;
          continue;
        }
        const m = MATERIALS[c.material] || MATERIALS.tembok;
        const hit = collide(v, { x: 0, z: 0 }, c.nx, c.nz, mass, Infinity, m.e, m.friction);
        if (hit > 0) {
          changed = true;
          this.bang(hit, c.material, c.nx, c.nz);
        }
      }
    }
    if (this.world.props) {
      const kick = this.world.props.push(this.pos, radius, v, mass);
      if (kick.speed > 0.2) {
        changed = true;
        if (this.mode === 'motor' && kick.body.def.mass > 40 && kick.speed > 5) this.bang(kick.speed * 0.55, 'kayu', 0, 0);
      }
    }
    if (changed) this.setVelocity(v);
  }

  // Benda diam yang tertembus badan: satu lingkaran untuk pejalan kaki, beberapa sepanjang badan kendaraan.
  *hullContacts(radius) {
    const halfL = this.mode === 'motor' ? this.spec.halfL : 0;
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    for (const offset of hullOffsets(halfL, radius))
      yield* this.world.contacts({ x: this.pos.x + s * offset, y: this.pos.y, z: this.pos.z + c * offset }, radius);
  }

  // Dipanggil saat membentur sesuatu dengan kecepatan tegak lurus `speed`.
  bang(speed, material, nx, nz) {
    if (this.mode !== 'motor' || speed < 2.5) return;
    // Menyerempet membuat arah motor ikut terbelok menyusuri benda.
    const along = this.velocity();
    if ((nx || nz) && Math.hypot(along.x, along.z) > 3 && speed < 8) this.heading = angleDamp(this.heading, Math.atan2(along.x, along.z), 6, 0.1);
    this.joltVel += Math.min(3, speed * 0.28 * this.mods.shockMul);
    const fell = speed > this.rules.crashFall * this.mods.crashFallMul && this.fall('tabrak');
    if (speed > 6) this.tire = Math.max(0, this.tire - (speed - 6) * 0.8 * this.rules.tireWear * this.mods.tireWearMul * this.spec.shock);
    if (!this.crash || this.crash.speed < speed) this.crash = { speed, material, fell };
  }

  updateFoot(dt, input, axis, camYaw) {
    const moving = axis.x || axis.y;
    const run = input.down('ShiftLeft', 'ShiftRight');
    const ground = this.readSurface();
    let drag = ground.name === 'air' ? 0.45 : ground.name === 'sawah' ? 0.5 : ground.name === 'semak' ? 0.75 : ground.name === 'tanah' && this.wet > 0.5 ? 0.8 : ground.name === 'pasir' ? 0.86 : 1;
    if ((ground.name === 'air' || ground.name === 'pasir') && this.mods.sandWaterBoost > 1) drag = Math.min(1, drag * this.mods.sandWaterBoost);
    const grade = this.grade();
    let top = (run ? 5.6 : 2.4) * this.mods.footSpeedMul * (this.boost > 0 ? 1.35 : 1) * drag;
    top *= clamp(1 - Math.max(0, grade) * 0.9 * (1 - this.mods.slopeResist), 0.55, 1);
    // Tanah licin membuat langkah lebih lambat berubah arah dan berhenti.
    const response = 4 + ground.mu * 10;
    if (moving) {
      const target = camYaw + Math.atan2(-axis.x, axis.y);
      this.heading = angleDamp(this.heading, target, 12, dt);
    }
    this.speed = damp(this.speed, moving ? top : 0, this.grounded ? response : 0.6, dt);
    this.side = damp(this.side, 0, response, dt);
    const before = this.pos.clone();
    this.move(dt, RADIUS.foot, FOOT_MASS);
    if (this.world.ground(this.pos.x, this.pos.z) < DEEP) {
      this.pos.x = before.x;
      this.pos.z = before.z;
      this.speed = this.side = 0;
    }
    if (this.grounded && input.hit('Space')) {
      this.vy = (this.jumpBoost > 0 ? 5.6 : 3.7) * this.mods.jumpMul; // lompat sekitar 0,7 m
      this.grounded = false;
    }
    // Pejalan kaki yang sudah di atas boleh berdiri di tangga, serambi, dan lantai rumah panggung.
    const floor = Math.max(this.world.ground(this.pos.x, this.pos.z, this.pos.y), -0.75);
    this.vy -= G * dt;
    this.pos.y += this.vy * dt;
    // Tempel ke tanah saat berjalan menurun.
    if (this.pos.y <= floor || (this.grounded && this.pos.y - floor < 0.45)) {
      this.pos.y = floor;
      this.vy = 0;
      this.grounded = true;
    } else this.grounded = false;
    this.indoors = !!this.world.roomAt(this.pos.x, this.pos.z, this.pos.y);
  }

  grade() {
    const s = Math.sin(this.heading), c = Math.cos(this.heading);
    return (this.world.ground(this.pos.x + s * 1.2, this.pos.z + c * 1.2) - this.world.ground(this.pos.x - s * 1.2, this.pos.z - c * 1.2)) / 2.4;
  }

  updateMotor(dt, input, axis) {
    const ground = this.readSurface();
    this.under = ground.name;
    const flat = this.tire <= 0;
    const airborne = !this.grounded;
    const handbrake = input.down('Space');
    const was = this.speed;
    this.steer = damp(this.steer, axis.x, axis.x ? 6.5 : 9, dt);

    if (!airborne) {
      const grip = { ...ground, mu: ground.mu * this.rules.grip * this.mods.gripMul * (flat ? 0.6 : 1) };
      const brake = axis.y < 0 && this.speed > 0.4 ? 1 : 0;
      let boost = (input.down('ShiftLeft', 'ShiftRight') ? 1.25 : 1) * this.mods.motorBoostMul;
      if (this.boost > 0) boost *= 1.3;
      const surface = flat ? { ...grip, roll: grip.roll + 3.2 } : grip;
      if (this.fuel <= 0) {
        // Mesin mati: motor didorong pelan.
        this.speed = damp(this.speed, axis.y * 1.6, 2, dt);
      } else {
        this.speed = driveStep(this.speed, dt, { pedal: Math.sign(axis.y), surface, grade: this.grade(), boost, handbrake, spec: this.spec });
      }

      const turn = cornering(this.speed, this.steer, grip, this.rules.assist, handbrake && Math.abs(this.speed) > 4, this.spec.turnRadius, this.spec.maxYaw);
      this.yawRate = turn.yaw;
      this.heading -= turn.yaw * dt;
      this.side += turn.slide * -Math.sign(this.steer) * dt * 0.75;
      // Roda belakang geal-geol di lumpur dan jalan licin.
      this.wobbleTime += dt * (4 + Math.abs(this.speed) * 0.22);
      const slick = clamp((0.5 - grip.mu) * 3, 0, 1) * this.rules.wobble * this.mods.wobbleMul;
      if (slick && Math.abs(this.speed) > 5) {
        const sway = Math.sin(this.wobbleTime) * Math.sin(this.wobbleTime * 0.37) * slick;
        this.heading += sway * 0.3 * dt;
        this.side += sway * 2.4 * dt;
      }
      // Ban menggigit kembali: geseran samping habis sesuai daya cengkeram.
      const bite = grip.mu * G * (handbrake ? 0.35 : 0.9) * dt;
      this.side = Math.abs(this.side) <= bite ? 0 : this.side - Math.sign(this.side) * bite;
      this.skid = Math.max(Math.abs(this.side) / 3, (handbrake || (brake && ground.mu < 0.6)) && Math.abs(this.speed) > 5 ? 0.6 : 0);
      if (Math.abs(this.side) > 4.2 && this.rules.crashFall < Infinity && this.fall('selip')) this.crash = { speed: 6, material: 'tanah', fell: true };
    } else {
      this.skid = 0;
      this.yawRate = 0;
    }

    this.accel = damp(this.accel, clamp((this.speed - was) / dt, -12, 8), 8, dt);
    const before = this.pos.clone();
    this.move(dt, this.spec.radius, this.spec.mass);
    if (this.world.ground(this.pos.x, this.pos.z) < -0.35) {
      this.pos.x = before.x;
      this.pos.z = before.z;
      this.speed = this.side = 0;
    }
    this.suspend(dt, before);
    if (this.grounded) this.checkPothole(dt, flat);
  }

  // Motor mengikuti tanah, dan melayang bila tanah turun lebih cepat daripada gravitasi.
  suspend(dt, before) {
    const floor = this.world.ground(this.pos.x, this.pos.z);
    const climb = (floor - this.world.ground(before.x, before.z)) / dt;
    this.vy -= G * dt;
    const free = this.pos.y + this.vy * dt;
    if (free <= floor + 0.04) {
      if (!this.grounded && this.air > 0.18) {
        const slam = Math.max(0, climb - this.vy);
        this.joltVel += Math.min(3.2, slam * 0.5 * this.mods.shockMul);
        if (slam > 4) this.crash = { speed: slam * 0.7, material: 'tanah', fell: slam > this.rules.crashFall * this.mods.crashFallMul && this.fall('mendarat') };
      }
      this.pos.y = floor;
      this.vy = clamp(climb, -6, 3.5);
      this.grounded = true;
      this.air = 0;
    } else {
      this.pos.y = free;
      this.air += dt;
      this.grounded = free - floor < 0.1;
    }
  }

  checkPothole(dt, flat) {
    const road = this.world.potholes, rules = this.rules;
    const fx = this.pos.x + Math.sin(this.heading) * 0.65, fz = this.pos.z + Math.cos(this.heading) * 0.65;
    const hole = road.at(fx, fz);
    const pace = Math.abs(this.speed);
    if (hole && hole !== this.lastHole && pace > 2) {
      const strength = clamp(pace / 20, 0.15, 1) * hole.depth * this.spec.shock * this.mods.shockMul;
      this.speed *= 1 - 0.3 * strength * rules.holeDrag * this.mods.holeDragMul;
      this.joltVel += strength * 2.6 * rules.holeDrag * this.mods.holeDragMul;
      this.heading += (Math.random() - 0.5) * 0.18 * strength * rules.wobble * this.mods.wobbleMul;
      if (pace > 10 && this.tire > 0) this.tire = Math.max(0, this.tire - strength * 5.5 * rules.tireWear * this.mods.tireWearMul);
      const flooded = hole.wet || this.wet > 0.5;
      this.impact = { strength, wet: flooded, x: fx, y: hole.y, z: fz };
      if (flooded && hole.depth > 0.75 && pace > 18 && Math.random() < rules.wetFall / this.mods.crashFallMul && this.fall('lubang')) this.impact.fell = true;
    }
    this.lastHole = hole;
    // Getaran halus di ruas rusak, goyang kalau ban bocor.
    if (this.surface && pace > 4) this.joltVel += (Math.random() - 0.5) * this.surface * pace * 0.017 * this.spec.shock * this.mods.shockMul;
    if (flat && pace > 1) {
      this.joltVel += (Math.random() - 0.5) * 0.45;
      this.heading += Math.sin(performance.now() / 90) * 0.3 * dt;
    }
  }

  updateBoat(dt, input, axis) {
    const top = (input.down('ShiftLeft', 'ShiftRight') ? 17 : 14) * this.mods.boatSpeedMul;
    // Hambatan air naik kuadrat; mesin tempel mendorong lembut.
    const thrust = (axis.y > 0 ? 4.2 : axis.y < 0 ? -2.4 : 0) * this.mods.boatSpeedMul;
    const resist = this.speed * Math.abs(this.speed) * (4.2 / (top * top)) + this.speed * 0.12;
    this.speed += (thrust - resist) * dt;
    this.steer = damp(this.steer, axis.x, 2.6, dt);
    this.yawRate = this.steer * clamp(this.speed / 5, -0.6, 1) * 0.85;
    this.heading -= this.yawRate * dt;
    // Di air perahu masih terdorong ke arah lama sesudah berbelok.
    this.side -= this.yawRate * this.speed * dt * 0.7;
    this.side = damp(this.side, 0, 1.7, dt);
    const before = this.pos.clone(), v = this.velocity();
    this.pos.x += v.x * dt;
    this.pos.z += v.z * dt;
    const bx = this.pos.x + Math.sin(this.heading) * 3, bz = this.pos.z + Math.cos(this.heading) * 3;
    if ((this.world.y(bx, bz) > SHALLOW && this.speed > 0) || this.world.y(this.pos.x, this.pos.z) > SHALLOW) {
      this.pos.copy(before);
      this.speed *= -0.25;
      this.side = 0;
    }
    this.pos.y = 0;
    this.grounded = true;
  }

  sync(dt, axis, time) {
    // Pegas suspensi, dipecah kecil supaya stabil.
    for (let i = 0; i < 4; i++) {
      this.joltVel += (-190 * this.joltY - 13 * this.joltVel) * (dt / 4);
      this.joltY += this.joltVel * (dt / 4);
    }
    const m = this.model;
    m.position.copy(this.pos);
    m.rotation.set(0, this.heading, 0);
    if (this.mode !== 'motor') m.visible = true;
    if (this.mode === 'foot') {
      animatePerson(m, dt, this.speed * 2.2);
    } else if (this.mode === 'motor') {
      const s = Math.sin(this.heading), c = Math.cos(this.heading);
      const pitch = this.grounded ? -Math.atan(this.grade()) : clamp(-this.vy * 0.04, -0.25, 0.25);
      this.dive = damp(this.dive, clamp(-this.accel * 0.012, -0.06, 0.09), 7, dt);
      this.lean = damp(this.lean, leanAngle(this.speed, this.yawRate) * (this.spec.twoWheel ? 1 : 0.18) + clamp(this.side * 0.05, -0.2, 0.2), 9, dt);
      const down = this.fallen > 0 ? clamp(Math.min((2.4 - this.fallen) * 6, this.fallen * 2.5), 0, 1) : 0;
      const kick = pitch + this.dive - this.joltY * 0.2;
      const roll = this.lean + this.joltY * 0.14 + down * 1.35;
      this.motor.position.copy(this.pos);
      this.motor.position.y += this.joltY * 0.55;
      this.motor.rotation.set(kick, this.heading, roll, 'YXZ');
      this.motorYaw = this.heading;
      for (const w of this.motor.userData.wheels || []) w.rotation.x += (this.speed * dt) / this.spec.wheelR;
      // Pengendara ikut miring dengan sumbu di titik sentuh ban.
      m.rotation.set(kick, this.heading, roll, 'YXZ');
      const seat = this.spec.seats[0];
      m.visible = !this.spec.closed; // di dalam kabin tidak terlihat
      const up = new THREE.Vector3(seat[0], seat[1], seat[2]).applyEuler(m.rotation);
      m.position.copy(this.motor.position).add(up);
      m.position.y += Math.max(0, this.joltY * 0.35);
      sit(m);
      if (down) {
        m.position.x += c * down * 0.9;
        m.position.z -= s * down * 0.9;
        m.position.y = this.pos.y - 0.45 * down + seat[1] * (1 - down);
      }
    } else {
      // Perahu mengapung mengikuti ombak yang sama dengan permukaan laut.
      const s = Math.sin(this.heading), c = Math.cos(this.heading);
      const bow = waveHeight(this.pos.x + s * 2, this.pos.z + c * 2, time), stern = waveHeight(this.pos.x - s * 2, this.pos.z - c * 2, time);
      const port = waveHeight(this.pos.x + c, this.pos.z - s, time), star = waveHeight(this.pos.x - c, this.pos.z + s, time);
      const bob = (bow + stern) / 2 - 0.02;
      this.boatMesh.position.set(this.pos.x, bob, this.pos.z);
      this.boatMesh.rotation.set(-Math.atan((bow - stern) / 4) - clamp(this.speed / 90, -0.05, 0.16), this.heading, Math.atan((port - star) / 2) + clamp(this.yawRate * this.speed * 0.014, -0.2, 0.2), 'YXZ');
      m.position.set(this.pos.x - s, bob + 0.45, this.pos.z - c);
      sit(m);
    }
  }
}

export class CameraRig {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.yaw = Math.PI;
    this.pitch = 0.3;
    this.zoom = 1;
    this.target = new THREE.Vector3();
    this.snap = true;
    this.shake = 0;
  }

  update(dt, input, player, now) {
    this.yaw -= input.dragX * 0.0055;
    this.pitch = clamp(this.pitch + input.dragY * 0.004, -0.05, 1.25);
    this.zoom = clamp(this.zoom + input.wheel * 0.0009, 0.55, 2.4);
    const turn = (input.down('KeyQ') ? 1 : 0) - (input.down('KeyR') ? 1 : 0);
    this.yaw += turn * 2.2 * dt;
    const idleDrag = now - input.lastDrag > 1.4 && !turn;
    if (player.mode !== 'foot' && idleDrag && Math.abs(player.speed) > 1.5) this.yaw = angleDamp(this.yaw, player.heading, 3.2, dt);
    else if (player.mode === 'foot' && idleDrag && player.speed > 1 && input.axis().y >= 0)
      this.yaw = angleDamp(this.yaw, player.heading, 0.9, dt);

    // Di dalam rumah kamera merapat supaya tidak menembus dinding dan atap.
    this.close = damp(this.close ?? 1, player.indoors && player.mode === 'foot' ? 0.38 : 1, 6, dt);
    const dist = (player.mode === 'foot' ? 6.2 : player.mode === 'motor' ? player.spec.camera : 12) * this.zoom * this.close;
    const goal = new THREE.Vector3(player.pos.x, player.pos.y + (player.mode === 'boat' ? 1.8 : 1.45), player.pos.z);
    if (this.snap) this.target.copy(goal);
    else this.target.lerp(goal, 1 - Math.exp(-16 * dt));
    this.snap = false;

    const cp = Math.cos(this.pitch);
    const want = new THREE.Vector3(
      this.target.x - Math.sin(this.yaw) * cp * dist,
      this.target.y + Math.sin(this.pitch) * dist,
      this.target.z - Math.cos(this.yaw) * cp * dist,
    );
    want.y = Math.max(want.y, this.world.ground(want.x, want.z) + 0.8, 0.8);
    if (player.indoors && player.mode === 'foot') want.y = Math.min(want.y, player.pos.y + 2.3); // di bawah langit-langit
    this.camera.position.copy(want);
    this.camera.lookAt(this.target);
    if (this.shake > 0.01) {
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.28;
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.16;
      this.camera.rotateZ((Math.random() - 0.5) * this.shake * 0.035);
      this.shake *= Math.exp(-7 * dt);
    }
    const fov = 62 + clamp(Math.abs(player.speed) - 10, 0, 18) * 0.75;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, fov, 4, dt);
      this.camera.updateProjectionMatrix();
    }
  }
}
