import * as THREE from 'three';
import { person, animatePerson, sit, motorbike, boat } from '../world/models.js';
import { clamp, damp, angleDamp } from '../core/math.js';
import { WORLD_HALF, ISLANDS } from '../world/geo.js';

const DEEP = -0.9; // batas air yang tidak bisa dilalui jalan kaki
const SHALLOW = -0.7; // batas perahu

export class Player {
  constructor(world, scene) {
    this.world = world;
    this.scene = scene;
    this.pos = new THREE.Vector3();
    this.heading = 0;
    this.speed = 0;
    this.vy = 0;
    this.grounded = true;
    this.mode = 'foot';
    this.boost = 0;
    this.jumpBoost = 0;
    this.hat = null;
    this.tire = 100;
    this.roadMode = 'asli';
    this.impact = null; // dibaca game untuk suara dan efek
    this.lastHole = null;
    this.joltY = 0;
    this.joltVel = 0;
    this.wet = 0; // basahnya jalan, diisi dari cuaca
    this.surface = 0; // tingkat kerusakan jalan di bawah roda
    this.fallen = 0; // detik tersisa setelah terpeleset
    this.fuel = 100;
    this.fallCooldown = 0;
    this.slide = 0;

    this.motor = motorbike();
    this.motorYaw = 0;
    this.boatMesh = boat(0xe8661f);
    this.boatMesh.visible = false;
    scene.add(this.motor, this.boatMesh);
    this.setHat(null);
  }

  setHat(hat) {
    this.hat = hat;
    if (this.model) this.scene.remove(this.model);
    this.model = person({ shirt: 0xc8322b, pants: 0x27344f, hat, sarong: null });
    this.scene.add(this.model);
  }

  teleport(x, z, heading = this.heading) {
    this.mode = 'foot';
    this.boatMesh.visible = false;
    this.pos.set(x, this.world.ground(x, z), z);
    this.heading = heading;
    this.speed = this.vy = 0;
    this.fallen = 0;
    this.parkMotor(x + 2.2, z + 0.5, heading);
  }

  parkMotor(x, z, yaw) {
    this.motor.position.set(x, this.world.ground(x, z), z);
    this.motor.rotation.set(0, yaw, 0);
    this.motorYaw = yaw;
  }

  motorDistance() {
    return Math.hypot(this.motor.position.x - this.pos.x, this.motor.position.z - this.pos.z);
  }

  mount() {
    this.mode = 'motor';
    this.heading = this.motorYaw;
    this.pos.set(this.motor.position.x, this.motor.position.y, this.motor.position.z);
    this.speed = 0;
  }

  dismount() {
    const sx = Math.cos(this.heading), sz = -Math.sin(this.heading);
    this.parkMotor(this.pos.x, this.pos.z, this.heading);
    this.mode = 'foot';
    this.pos.x += sx * 1.6;
    this.pos.z += sz * 1.6;
    this.speed = 0;
  }

  board(dock) {
    this.mode = 'boat';
    this.pos.set(dock.x + dock.dx * 36, 0, dock.z + dock.dz * 36);
    this.heading = dock.rot;
    this.speed = 0;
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
    this.speed = 0;
    this.parkMotor(spot.x + 2, spot.z, this.heading);
  }

  update(dt, input, camYaw, time) {
    this.boost = Math.max(0, this.boost - dt);
    this.jumpBoost = Math.max(0, this.jumpBoost - dt);
    const axis = input.axis();
    this.fallCooldown -= dt;
    if (this.fallen > 0) {
      // Terpeleset: motor rebah, pemain duduk sebentar lalu bangkit.
      this.fallen -= dt;
      this.speed = damp(this.speed, 0, 6, dt);
    } else if (this.mode === 'foot') this.updateFoot(dt, input, axis, camYaw);
    else this.updateRide(dt, input, axis);
    this.pos.x = clamp(this.pos.x, -WORLD_HALF - 80, WORLD_HALF + 80);
    this.pos.z = clamp(this.pos.z, -WORLD_HALF - 80, WORLD_HALF + 120);
    this.sync(dt, axis, time);
  }

  updateFoot(dt, input, axis, camYaw) {
    const moving = axis.x || axis.y;
    const run = input.down('ShiftLeft', 'ShiftRight');
    const top = (run ? 13 : 7) * (this.boost > 0 ? 1.45 : 1);
    this.speed = damp(this.speed, moving ? top : 0, 12, dt);
    if (moving) {
      const target = camYaw + Math.atan2(-axis.x, axis.y);
      this.heading = angleDamp(this.heading, target, 14, dt);
    }
    const before = this.pos.clone();
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    this.world.resolve(this.pos, 0.55);
    const g = this.world.ground(this.pos.x, this.pos.z);
    if (g < DEEP) {
      this.pos.x = before.x;
      this.pos.z = before.z;
      this.speed = 0;
    }
    if (this.grounded && input.hit('Space')) {
      this.vy = this.jumpBoost > 0 ? 15 : 9;
      this.grounded = false;
    }
    const floor = Math.max(this.world.ground(this.pos.x, this.pos.z), -0.75);
    this.vy -= 26 * dt;
    this.pos.y += this.vy * dt;
    // Tempel ke tanah saat berjalan menurun.
    if (this.pos.y <= floor || (this.grounded && this.pos.y - floor < 0.8)) {
      this.pos.y = floor;
      this.vy = 0;
      this.grounded = true;
    } else this.grounded = false;
  }

  updateRide(dt, input, axis) {
    const sailing = this.mode === 'boat';
    const onRoad = !sailing && this.world.terrain.onRoad(this.pos.x, this.pos.z);
    this.surface = sailing ? 0 : onRoad ? this.world.potholes.roughness(this.pos.x, this.pos.z) : 0;
    const dirt = this.surface === 3;
    const wet = sailing ? 0 : this.wet;
    let top = sailing ? 30 : !onRoad ? 23 - wet * 5 : dirt ? 27 - wet * 9 : 34 - wet * 3;
    if (input.down('ShiftLeft', 'ShiftRight')) top *= 1.2;
    if (this.boost > 0) top *= 1.3;
    const flat = !sailing && this.tire <= 0;
    if (flat) top = 9;
    if (!sailing && this.fuel <= 0) top = 4; // didorong
    if (axis.y > 0) this.speed = Math.min(top, this.speed + (sailing ? 11 : 19 - wet * (dirt ? 8 : 3)) * dt);
    else if (axis.y < 0) this.speed = Math.max(-7, this.speed - (34 - wet * 12) * dt);
    else this.speed = damp(this.speed, 0, sailing ? 0.7 : 1.1, dt);
    if (this.speed > top) this.speed = damp(this.speed, top, 3, dt);
    if (input.down('Space')) this.speed = damp(this.speed, 0, 5, dt);

    const grip = clamp(Math.abs(this.speed) / 6, 0, 1) * (this.speed < 0 ? -1 : 1);
    this.heading -= axis.x * (sailing ? 1.25 : 2.1 - wet * 0.25) * grip * dt;
    // Ban belakang geal-geol di jalan licin, paling terasa di lumpur.
    const slick = this.roadMode === 'santai' ? 0 : wet * (dirt ? 1 : axis.x ? 0.32 : 0.06);
    this.slide += dt * (5 + Math.abs(this.speed) * 0.15);
    if (slick && Math.abs(this.speed) > 8) this.heading += Math.sin(this.slide) * Math.sin(this.slide * 0.37) * slick * 0.42 * dt;

    const before = this.pos.clone();
    this.pos.x += Math.sin(this.heading) * this.speed * dt;
    this.pos.z += Math.cos(this.heading) * this.speed * dt;
    if (sailing) {
      const bx = this.pos.x + Math.sin(this.heading) * 3, bz = this.pos.z + Math.cos(this.heading) * 3;
      if (this.world.y(bx, bz) > SHALLOW && this.speed > 0 || this.world.y(this.pos.x, this.pos.z) > SHALLOW) {
        this.pos.copy(before);
        this.speed *= -0.2;
      }
      this.pos.y = 0;
    } else {
      this.bumped = this.world.resolve(this.pos, 0.9) && Math.abs(this.speed) > 12;
      if (this.bumped) this.speed *= 0.25;
      const g = this.world.ground(this.pos.x, this.pos.z);
      if (g < -0.35) {
        this.pos.x = before.x;
        this.pos.z = before.z;
        this.speed = 0;
      }
      this.pos.y = damp(this.pos.y, this.world.ground(this.pos.x, this.pos.z), 22, dt);
      this.checkPothole(dt, flat);
    }
  }

  checkPothole(dt, flat) {
    const road = this.world.potholes;
    const fx = this.pos.x + Math.sin(this.heading) * 0.95, fz = this.pos.z + Math.cos(this.heading) * 0.95;
    const hole = road.at(fx, fz);
    const pace = Math.abs(this.speed);
    const easy = this.roadMode === 'santai';
    if (hole && hole !== this.lastHole && pace > 2.5) {
      const strength = clamp(pace / 28, 0.15, 1) * hole.depth;
      this.speed *= 1 - (easy ? 0.14 : 0.34) * strength;
      this.joltVel += strength * (easy ? 2.6 : 5.4);
      if (!easy) this.heading += (Math.random() - 0.5) * 0.2 * strength;
      if (!easy && pace > 14 && this.tire > 0) this.tire = Math.max(0, this.tire - strength * 5.5);
      const flooded = hole.wet || this.wet > 0.5;
      this.impact = { strength, wet: flooded, x: fx, y: hole.y, z: fz };
      if (!easy && flooded && hole.depth > 0.75 && pace > 26 && this.fallCooldown <= 0 && Math.random() < 0.3) {
        this.fallen = 2.4;
        this.fallCooldown = 75;
        this.speed *= 0.3;
        this.impact.fell = true;
      }
    }
    this.lastHole = hole;
    // Getaran halus di ruas rusak, goyang kalau ban bocor.
    const rough = road.roughness(this.pos.x, this.pos.z);
    if (rough && pace > 5) this.joltVel += (Math.random() - 0.5) * rough * pace * (easy ? 0.012 : 0.028);
    if (flat && pace > 1) {
      this.joltVel += (Math.random() - 0.5) * 0.7;
      this.heading += Math.sin(performance.now() / 90) * 0.35 * dt;
    }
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
    if (this.mode === 'foot') {
      animatePerson(m, dt, this.speed);
    } else if (this.mode === 'motor') {
      const lean = -axis.x * clamp(this.speed / 34, 0, 1) * -0.32;
      const f = this.world.ground(this.pos.x + Math.sin(this.heading), this.pos.z + Math.cos(this.heading));
      const r = this.world.ground(this.pos.x - Math.sin(this.heading), this.pos.z - Math.cos(this.heading));
      const pitch = -Math.atan2(f - r, 2);
      const kick = pitch - this.joltY * 0.28;
      const wobble = lean + this.joltY * 0.16;
      this.motor.position.copy(this.pos);
      this.motor.position.y += this.joltY;
      const down = this.fallen > 0 ? clamp(Math.min((2.4 - this.fallen) * 6, this.fallen * 2.5), 0, 1) : 0;
      this.motor.rotation.set(kick, this.heading, wobble + down * 1.35, 'YXZ');
      this.motorYaw = this.heading;
      for (const w of this.motor.userData.wheels) w.rotation.x += this.speed * dt * 2;
      m.rotation.set(kick, this.heading, wobble, 'YXZ');
      m.position.y += 0.35 + Math.max(this.joltY * 1.6, this.joltY);
      m.position.x -= Math.sin(this.heading) * 0.35;
      m.position.z -= Math.cos(this.heading) * 0.35;
      sit(m);
      if (down) {
        m.position.x += Math.cos(this.heading) * down * 1.7;
        m.position.z -= Math.sin(this.heading) * down * 1.7;
        m.position.y -= down * 0.9;
        m.rotation.z += down * 0.35;
      }
    } else {
      const bob = Math.sin(time * 2.2) * 0.14;
      this.boatMesh.position.set(this.pos.x, bob, this.pos.z);
      this.boatMesh.rotation.set(-clamp(this.speed / 120, 0, 0.25), this.heading, axis.x * 0.1 * clamp(this.speed / 20, 0, 1), 'YXZ');
      m.position.set(this.pos.x - Math.sin(this.heading) * 1.2, bob + 0.55, this.pos.z - Math.cos(this.heading) * 1.2);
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
    this.zoom = clamp(this.zoom + input.wheel * 0.0009, 0.55, 2.2);
    const turn = (input.down('KeyQ') ? 1 : 0) - (input.down('KeyR') ? 1 : 0);
    this.yaw += turn * 2.2 * dt;
    const idleDrag = now - input.lastDrag > 1.4 && !turn;
    if (player.mode !== 'foot' && idleDrag && Math.abs(player.speed) > 2) this.yaw = angleDamp(this.yaw, player.heading, 2.6, dt);
    else if (player.mode === 'foot' && idleDrag && player.speed > 2 && input.axis().y >= 0)
      this.yaw = angleDamp(this.yaw, player.heading, 0.9, dt);

    const dist = (player.mode === 'foot' ? 11 : player.mode === 'motor' ? 13 : 18) * this.zoom;
    const goal = new THREE.Vector3(player.pos.x, player.pos.y + 2.4, player.pos.z);
    if (this.snap) this.target.copy(goal);
    else this.target.lerp(goal, 1 - Math.exp(-14 * dt));
    this.snap = false;

    const cp = Math.cos(this.pitch);
    const want = new THREE.Vector3(
      this.target.x - Math.sin(this.yaw) * cp * dist,
      this.target.y + Math.sin(this.pitch) * dist,
      this.target.z - Math.cos(this.yaw) * cp * dist,
    );
    want.y = Math.max(want.y, this.world.ground(want.x, want.z) + 1.2, 1.1);
    this.camera.position.copy(want);
    this.camera.lookAt(this.target);
    if (this.shake > 0.01) {
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.55;
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.3;
      this.camera.rotateZ((Math.random() - 0.5) * this.shake * 0.035);
      this.shake *= Math.exp(-7 * dt);
    }
    const fov = 60 + clamp(Math.abs(player.speed) - 18, 0, 25) * 0.4;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = damp(this.camera.fov, fov, 4, dt);
      this.camera.updateProjectionMatrix();
    }
  }
}
