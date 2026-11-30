// Butiran efek: cipratan, lumpur, debu, dan asap. Satu kumpulan titik untuk semuanya,
// jadi cuma satu kali gambar.
import * as THREE from 'three';
import { wheelEffect, exhaust } from './fxrules.js';

const MAX = 700;
// [gravitasi (m/s2), hambatan udara, umur (dtk), ukuran awal (m), ukuran akhir (m), pekat]
const KINDS = {
  cipratan: [9.8, 0.8, 0.6, 0.11, 0.26, 0.72],
  lumpur: [9.8, 0.5, 0.6, 0.09, 0.14, 0.9],
  air: [9.8, 0.7, 0.55, 0.1, 0.2, 0.65],
  debu: [-0.25, 1.8, 1.5, 0.22, 1.25, 0.34],
  asap: [-0.7, 1.3, 1.3, 0.12, 0.75, 0.3],
};

export class Effects {
  constructor(scene) {
    this.pool = [];
    this.next = 0;
    this.carry = new Map(); // sisa butir yang belum genap per sumber
    const geo = new THREE.BufferGeometry();
    this.position = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.color = new THREE.BufferAttribute(new Float32Array(MAX * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.look = new THREE.BufferAttribute(new Float32Array(MAX * 2), 2).setUsage(THREE.DynamicDrawUsage); // ukuran, pekat
    geo.setAttribute('position', this.position);
    geo.setAttribute('color', this.color);
    geo.setAttribute('look', this.look);
    this.uniforms = { uScale: { value: 600 }, uLight: { value: 1 } };
    this.points = new THREE.Points(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: this.uniforms, vertexColors: true,
      vertexShader: `attribute vec2 look; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC = color; vA = look.y; vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = min(140.0, look.x * uScale / max(0.5, -mv.z)); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; uniform float uLight;
        void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = vA * (1.0 - smoothstep(0.35, 1.0, d));
        if (a < 0.01) discard; gl_FragColor = vec4(vC * uLight, a);
        #include <colorspace_fragment>
        }`,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.tint = new THREE.Color();
    for (let i = 0; i < MAX; i++) this.pool.push({ life: 0, age: 0, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, kind: 'debu', r: 1, g: 1, b: 1, alpha: 0 });
  }

  emit(kind, x, y, z, vx, vy, vz, color, alpha = null) {
    const p = this.pool[this.next];
    this.next = (this.next + 1) % MAX;
    const k = KINDS[kind];
    this.tint.setHex(color);
    Object.assign(p, { kind, x, y, z, vx, vy, vz, age: 0, life: k[2] * (0.7 + Math.random() * 0.6), r: this.tint.r, g: this.tint.g, b: this.tint.b, alpha: alpha ?? k[5] });
  }

  // Berapa butir yang keluar pada frame ini dari laju per detik.
  count(key, rate, dt) {
    const total = (this.carry.get(key) || 0) + rate * dt;
    const n = Math.floor(total);
    this.carry.set(key, total - n);
    return n;
  }

  // Semburan dari roda belakang sebuah kendaraan.
  wheels(key, { x, y, z, heading, speed, halfL, halfW, surface, wet, dry }, dt, share = 1) {
    const fx = wheelEffect(surface, wet, speed, dry);
    if (!fx) return;
    const s = Math.sin(heading), c = Math.cos(heading), dir = Math.sign(speed) || 1;
    for (let n = this.count(key, fx.rate * share, dt); n > 0; n--) {
      const side = halfW > 0.6 ? (Math.random() < 0.5 ? -1 : 1) * halfW * 0.82 : (Math.random() - 0.5) * 0.16;
      const back = -dir * halfL * 0.66;
      const px = x + s * back + c * side, pz = z + c * back - s * side;
      const spread = (Math.random() - 0.5) * 1.4, fling = -dir * (0.6 + Math.random() * Math.abs(speed) * 0.2);
      const up = fx.kind === 'debu' ? 0.25 + Math.random() * 0.7 : 0.9 + Math.random() * Math.min(2.8, Math.abs(speed) * 0.2);
      this.emit(fx.kind, px, y + 0.12, pz, s * (speed * 0.18 + fling) + c * spread, up, c * (speed * 0.18 + fling) - s * spread, fx.color);
    }
  }

  smoke(key, { x, y, z, heading, speed, halfL, halfW, kind, throttle }, dt) {
    const fx = exhaust(kind, throttle, speed);
    if (!fx) return;
    const s = Math.sin(heading), c = Math.cos(heading);
    for (let n = this.count(key, fx.rate, dt); n > 0; n--) {
      const side = -halfW * 0.6;
      this.emit('asap', x - s * halfL + c * side, y + 0.35, z - c * halfL - s * side,
        -s * 0.9 + (Math.random() - 0.5) * 0.3, 0.15 + Math.random() * 0.25, -c * 0.9 + (Math.random() - 0.5) * 0.3, fx.color, fx.alpha);
    }
  }

  update(dt, ground, viewHeight, fov, light) {
    this.uniforms.uScale.value = viewHeight / (2 * Math.tan((fov * Math.PI) / 360));
    this.uniforms.uLight.value = light;
    const pos = this.position.array, col = this.color.array, look = this.look.array;
    for (let i = 0; i < MAX; i++) {
      const p = this.pool[i];
      if (p.age >= p.life) { look[i * 2 + 1] = 0; continue; }
      p.age += dt;
      const k = KINDS[p.kind], drag = Math.exp(-k[1] * dt), t = Math.min(1, p.age / p.life);
      p.vx *= drag;
      p.vz *= drag;
      p.vy = p.vy * drag - k[0] * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      // Butiran berat berhenti saat menyentuh tanah.
      if (k[0] > 1 && p.vy < 0 && p.y < ground(p.x, p.z)) p.age = p.life;
      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;
      col[i * 3] = p.r;
      col[i * 3 + 1] = p.g;
      col[i * 3 + 2] = p.b;
      look[i * 2] = k[3] + (k[4] - k[3]) * t;
      look[i * 2 + 1] = p.alpha * (1 - t * t);
    }
    this.position.needsUpdate = this.color.needsUpdate = this.look.needsUpdate = true;
  }

  get alive() {
    return this.pool.reduce((n, p) => n + (p.age < p.life ? 1 : 0), 0);
  }
}
