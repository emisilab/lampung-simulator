// Cuaca Lampung: cerah, mendung, hujan deras. Juga kabut pagi Liwa, lampu motor, dan cipratan di layar.
import * as THREE from 'three';
import { place } from './geo.js';
import { clamp, damp } from '../core/math.js';

const NEXT = {
  cerah: [['mendung', 1]],
  mendung: [['hujan', 0.62], ['cerah', 0.38]],
  hujan: [['mendung', 1]],
};
const LASTS = { cerah: [170, 330], mendung: [45, 90], hujan: [80, 170] };
const DROPS = 1300;
const GREY_DAY = new THREE.Color(0x8d9aa2), GREY_NIGHT = new THREE.Color(0x18202b);
const MIST = new THREE.Color(0xdfe6e4);

function rainStreaks() {
  const pos = new Float32Array(DROPS * 6), end = new Float32Array(DROPS * 2);
  for (let i = 0; i < DROPS; i++) {
    const x = (Math.random() - 0.5) * 60, y = Math.random() * 30, z = (Math.random() - 0.5) * 60;
    pos.set([x, y, z, x, y, z], i * 6);
    end.set([0, 1], i * 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('end', new THREE.BufferAttribute(end, 1));
  // Gerak hujan dihitung di kartu grafis, hampir tanpa beban prosesor.
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: `attribute float end; uniform float uTime; void main(){
      vec3 p = position; p.y = mod(position.y - uTime * 34.0, 30.0) - 8.0 + end * 1.15; p.x += end * 0.14;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'uniform float uAlpha; void main(){ gl_FragColor = vec4(0.78, 0.86, 0.95, uAlpha); }',
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.frustumCulled = false;
  lines.visible = false;
  return lines;
}

export class Weather {
  constructor(scene, world, sky) {
    this.world = world;
    this.sky = sky;
    this.kind = 'cerah';
    this.mode = 'otomatis'; // atau 'cerah' / 'hujan'
    this.timer = 140;
    this.rain = 0; // derasnya hujan 0..1
    this.cloud = 0;
    this.wet = 0; // basahnya jalan 0..1
    this.mist = 0;
    this.thunder = 12;
    this.time = 0;
    this.streaks = rainStreaks();
    scene.add(this.streaks);

    // Lampu depan motor, selalu ada supaya shader tidak dikompilasi ulang.
    this.lamp = new THREE.SpotLight(0xffe9b8, 0, 75, 0.62, 0.65, 1.1);
    scene.add(this.lamp, this.lamp.target);
  }

  set(kind, seconds) {
    this.kind = kind;
    const [a, b] = LASTS[kind];
    this.timer = seconds ?? a + Math.random() * (b - a);
  }

  // Dipanggil setiap frame sesudah sky.update.
  update(dt, { camera, player, hour, scene, baseFog, onThunder, running = true }) {
    this.time += dt;
    if (this.mode !== 'otomatis') this.kind = this.mode;
    else if (running && (this.timer -= dt) <= 0) {
      let r = Math.random();
      for (const [next, p] of NEXT[this.kind]) if ((r -= p) <= 0) { this.set(next); break; }
    }
    this.rain = damp(this.rain, this.kind === 'hujan' ? 1 : 0, 0.35, dt);
    this.cloud = damp(this.cloud, this.kind === 'cerah' ? 0 : this.kind === 'mendung' ? 0.65 : 1, 0.3, dt);
    this.wet = clamp(this.wet + (this.rain > 0.35 ? dt / 22 : -dt / 120), 0, 1);

    const liwa = place('liwa');
    const nearHills = clamp(1 - (Math.hypot(player.pos.x - liwa.x, player.pos.z - liwa.z) - 220) / 260, 0, 1);
    const morning = hour >= 4.5 && hour < 9.5 ? Math.min(1, (hour - 4.5) / 0.8, (9.5 - hour) / 1.5) : 0;
    this.mist = damp(this.mist, nearHills * morning, 1.2, dt);

    const night = this.sky.night;
    const grey = night > 0.5 ? GREY_NIGHT : GREY_DAY;
    const k = this.cloud * 0.85;
    this.sky.horizon.lerp(grey, k);
    this.sky.top.lerp(grey, k * 0.9);
    this.sky.horizon.lerp(night > 0.5 ? GREY_NIGHT : MIST, this.mist * 0.8);
    scene.fog.color.copy(this.sky.horizon);
    this.sky.sun.intensity *= 1 - this.cloud * 0.62;
    this.sky.hemi.intensity *= 1 - this.cloud * 0.14;
    this.sky.stars.material.opacity *= 1 - this.cloud;
    scene.fog.far = baseFog * (1 - this.rain * 0.45) * (1 - this.mist * 0.68);
    scene.fog.near = 160 * (1 - this.rain * 0.8) * (1 - this.mist * 0.9) * Math.min(1, baseFog / 600);

    this.streaks.visible = this.rain > 0.03;
    if (this.streaks.visible) {
      this.streaks.position.copy(camera.position);
      this.streaks.material.uniforms.uTime.value = this.time;
      this.streaks.material.uniforms.uAlpha.value = this.rain * 0.42;
    }
    if (this.rain > 0.75 && (this.thunder -= dt) <= 0) {
      this.thunder = 14 + Math.random() * 30;
      this.flash = 0.5;
      onThunder?.();
    }
    if (this.flash > 0) {
      this.flash -= dt;
      if (this.flash > 0.3) this.sky.hemi.intensity += 2.2;
    }

    this.world.setWetness(this.wet);

    const riding = player.mode === 'motor';
    const dark = Math.max(night, this.rain * 0.45, this.mist * 0.5);
    this.lamp.intensity = riding ? 300 * dark : 0;
    const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
    this.lamp.position.set(player.pos.x + sin * 0.9, player.pos.y + 2.1, player.pos.z + cos * 0.9);
    this.lamp.target.position.set(player.pos.x + sin * 17, player.pos.y - 0.4, player.pos.z + cos * 17);
  }

  get label() {
    return this.mist > 0.4 ? 'Berkabut' : this.rain > 0.4 ? 'Hujan deras' : this.cloud > 0.35 ? 'Mendung' : 'Cerah';
  }
}

// Cipratan lumpur yang menempel di "layar", seperti kaca helm.
export class MudScreen {
  constructor() {
    this.el = document.querySelector('#mud');
  }
  splat(power) {
    const n = Math.round(3 + power * 7);
    for (let i = 0; i < n; i++) {
      const blot = document.createElement('i');
      const size = 12 + Math.random() ** 2 * 80 * power;
      const side = Math.random();
      blot.style.cssText = `left:${side < 0.5 ? Math.random() * 38 : 62 + Math.random() * 38}%;top:${48 + Math.random() * 50}%;width:${size}px;height:${size * (0.55 + Math.random() * 0.6)}px;transform:rotate(${Math.random() * 180}deg)`;
      this.el.append(blot);
      blot.addEventListener('animationend', () => blot.remove());
    }
    while (this.el.children.length > 36) this.el.firstChild.remove();
  }
}
