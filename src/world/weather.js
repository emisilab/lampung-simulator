// Cuaca Lampung: cerah, mendung, hujan deras. Mengikuti musim (hujan/pancaroba/kemarau),
// iklim mikro zona Lampung, kabut pagi Liwa, lampu motor, dan cipratan di layar.
import * as THREE from 'three';
import { PLACES, place } from './geo.js';
import { clamp, damp } from '../core/math.js';
import { seasonConfig, nearestClimateProfile } from '../data/lampung-kb.js';

// Menentukan cuaca berikutnya berdasarkan musim BMKG Lampung dan bias iklim mikro lokal.
export function nextWeatherKind(current, seasonId = 'pancaroba', climate = null, roll = Math.random()) {
  const cfg = seasonConfig(seasonId);
  const raw = cfg.transitions[current] || cfg.transitions.cerah;
  const bias = climate?.rainBias || 0;
  // Di dataran tinggi Bukit Barisan/Pesisir Barat, kecenderungan hujan/gerimis sedikit lebih tinggi.
  const weighted = raw.map(([kind, weight]) => {
    let w = weight;
    if (bias > 0 && (kind === 'hujan' || kind === 'gerimis')) w += bias * (cfg.highlandRainBonus || 0.1) * 2.5;
    if (bias < 0 && kind === 'cerah') w += Math.abs(bias);
    return [kind, Math.max(0.01, w)];
  });
  const total = weighted.reduce((s, [, w]) => s + w, 0);
  let r = clamp(roll, 0, 0.999999) * total;
  for (const [next, w] of weighted) if ((r -= w) <= 0) return next;
  return weighted[weighted.length - 1][0];
}
// derasnya hujan, tebal awan, kabut, batas basah jalan
export const SKIES = {
  cerah: { rain: 0, cloud: 0, mist: 0, wet: 0 },
  mendung: { rain: 0, cloud: 0.65, mist: 0, wet: 0 },
  gerimis: { rain: 0.36, cloud: 0.8, mist: 0.12, wet: 0.55 },
  hujan: { rain: 1, cloud: 1, mist: 0, wet: 1 },
  kabut: { rain: 0, cloud: 0.35, mist: 0.9, wet: 0.18 },
};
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
  // Saat pemain berteduh di bawah atap, uClearRadius mengosongkan tetesan tepat di atas kepala.
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uClearRadius: { value: 0 } },
    vertexShader: `attribute float end; uniform float uTime; uniform float uClearRadius; varying float vFade; void main(){
      vec3 p = position; p.y = mod(position.y - uTime * 34.0, 30.0) - 8.0 + end * 1.15; p.x += end * 0.14;
      vFade = uClearRadius > 0.1 ? smoothstep(uClearRadius * 0.65, uClearRadius + 1.6, length(position.xz)) : 1.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: 'uniform float uAlpha; varying float vFade; void main(){ float a = uAlpha * vFade; if (a < 0.01) discard; gl_FragColor = vec4(0.78, 0.86, 0.95, a); }',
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
    this.season = 'pancaroba'; // 'hujan' | 'pancaroba' | 'kemarau'
    this.climate = null;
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
    const cfg = seasonConfig(this.season);
    const [a, b] = cfg.durations[kind] || cfg.durations.cerah;
    this.timer = seconds ?? a + Math.random() * (b - a);
  }

  setSeason(seasonId) {
    if (this.season === seasonId) return;
    this.season = seasonId;
    if (this.mode === 'otomatis') this.set(this.kind);
  }

  // Dipanggil setiap frame sesudah sky.update.
  // local: { climate, hills } untuk peta yang tidak memakai tempat mode cerita (mode Jelajah).
  update(dt, { camera, player, hour, scene, baseFog, onThunder, running = true, local = null, sheltered = false }) {
    this.time += dt;
    const cfg = seasonConfig(this.season);
    this.climate = local ? local.climate : nearestClimateProfile(player.pos.x, player.pos.z, PLACES);
    if (this.mode !== 'otomatis') this.kind = this.mode;
    else if (running && (this.timer -= dt) <= 0) {
      this.set(nextWeatherKind(this.kind, this.season, this.climate, Math.random()));
    }
    const sky = SKIES[this.kind];
    this.rain = damp(this.rain, sky.rain, 0.35, dt);
    this.cloud = damp(this.cloud, sky.cloud, 0.3, dt);
    // Jalan basah dan kering mengikuti karakter musim Lampung (kemarau cepat kering, hujan lambat kering).
    const wetSecs = this.kind === 'hujan' ? cfg.wetSecondsRain : cfg.wetSecondsRain * 2;
    if (this.wet < sky.wet) this.wet = Math.min(sky.wet, this.wet + dt / wetSecs);
    else this.wet = Math.max(sky.wet, this.wet - dt / cfg.drySeconds);

    const liwa = local ? null : place('liwa');
    const nearHills = local ? local.hills : clamp(1 - (Math.hypot(player.pos.x - liwa.x, player.pos.z - liwa.z) - 220) / 260, 0, 1);
    const morning = hour >= 4.5 && hour < 9.5 ? Math.min(1, (hour - 4.5) / 0.8, (9.5 - hour) / 1.5) : 0;
    const localMist = Math.max(nearHills, (this.climate?.mistFactor || 0) * 0.25) * morning * cfg.mistBoost;
    this.mist = damp(this.mist, clamp(Math.max(sky.mist, this.mode === 'otomatis' ? localMist : 0), 0, 0.95), 1.2, dt);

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
    scene.fog.far = baseFog * (1 - this.rain * 0.45) * (1 - this.mist * 0.78);
    scene.fog.near = 160 * (1 - this.rain * 0.8) * (1 - this.mist * 1.05) * Math.min(1, baseFog / 600);

    this.streaks.visible = this.rain > 0.03;
    if (this.streaks.visible) {
      this.streaks.position.copy(camera.position);
      this.streaks.material.uniforms.uTime.value = this.time;
      this.streaks.material.uniforms.uAlpha.value = this.rain * (sheltered ? 0.34 : 0.42);
      this.streaks.material.uniforms.uClearRadius.value = sheltered ? 4.4 : 0;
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
    // Tebal awan dan kabut menentukan tutupan langit.
    this.sky.skyUniforms.uCover.value = clamp(Math.max(this.cloud, this.mist * 0.85), 0, 1);

    const riding = player.mode === 'motor';
    const dark = Math.max(night, this.rain * 0.45, this.mist * 0.5);
    this.lamp.intensity = riding ? 300 * dark : 0;
    const sin = Math.sin(player.heading), cos = Math.cos(player.heading);
    this.lamp.position.set(player.pos.x + sin * 0.9, player.pos.y + 2.1, player.pos.z + cos * 0.9);
    this.lamp.target.position.set(player.pos.x + sin * 17, player.pos.y - 0.4, player.pos.z + cos * 17);
  }

  // Langsung ke kondisi yang dipilih (dipakai saat pemain mengganti cuaca).
  snap() {
    if (this.mode === 'otomatis') return;
    const sky = SKIES[this.mode];
    Object.assign(this, { kind: this.mode, rain: sky.rain, cloud: sky.cloud, mist: sky.mist, wet: sky.wet });
  }

  // Dipakai saat pemain berteduh dan memilih menunggu sampai hujan reda.
  clearRain() {
    if (this.mode === 'hujan' || this.mode === 'gerimis') this.mode = 'otomatis';
    this.set('cerah', 150 + Math.random() * 90);
    this.rain = 0;
    this.cloud = 0.22;
    this.wet = Math.min(this.wet, 0.3);
  }

  get label() {
    return this.mist > 0.4 ? 'Berkabut' : this.rain > 0.6 ? 'Hujan deras' : this.rain > 0.15 ? 'Gerimis' : this.cloud > 0.35 ? 'Mendung' : 'Cerah';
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
