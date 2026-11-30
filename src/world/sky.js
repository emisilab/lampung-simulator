import * as THREE from 'three';
import { smooth, rng } from '../core/math.js';
import { ENV } from './shading.js';

// [jam, langit atas, cakrawala, warna matahari, intensitas matahari, intensitas ambient]
const KEYS = [
  [0, 0x0a1230, 0x233a66, 0x9db6f0, 0.75, 1.15],
  [5, 0x1c2a55, 0x6a4a6a, 0x9db6f0, 0.75, 1.15],
  [6.2, 0x5a86c8, 0xffa86b, 0xffb46a, 1.3, 0.9],
  [8.5, 0x4fa6e8, 0xbfe6f5, 0xfff1d6, 2.2, 1.25],
  [15.5, 0x4fa0e4, 0xcdeaf2, 0xfff0d0, 2.2, 1.25],
  [17.8, 0x4a5fa8, 0xff8f52, 0xff9a4a, 1.4, 0.95],
  [19, 0x1c2658, 0x7a4260, 0xae9ee8, 0.85, 1.2],
  [24, 0x0a1230, 0x233a66, 0x9db6f0, 0.75, 1.15],
];

export class Sky {
  constructor(scene) {
    this.top = new THREE.Color();
    this.horizon = new THREE.Color();
    this.scene = scene;
    scene.fog = new THREE.Fog(0xbfe6f5, 160, 620);

    this.sun = new THREE.DirectionalLight(0xffffff, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1536, 1536);
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -55;
    cam.right = cam.top = 55;
    cam.near = 20;
    cam.far = 260;
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.4;
    this.hemi = new THREE.HemisphereLight(0xdff3ff, 0x5a6b3a, 1);
    scene.add(this.sun, this.sun.target, this.hemi);

    this.sunDir = new THREE.Vector3(0.3, 0.8, 0.3).normalize();
    this.skyUniforms = {
      top: { value: this.top }, horizon: { value: this.horizon }, sunDir: { value: this.sunDir },
      sunColor: { value: this.sun.color }, uNoise: ENV.uNoise, uTime: ENV.uTime,
      uCover: { value: 0 }, uNight: { value: 0 },
    };
    // Langit digambar di shader: gradasi, cakram dan pendar matahari, bulan, dan dua lapis awan.
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1200, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: this.skyUniforms,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunColor;
          uniform sampler2D uNoise; uniform float uTime; uniform float uCover; uniform float uNight; varying vec3 vP;
          float cloudNoise(vec2 p){
            return texture2D(uNoise, p).r * 0.56 + texture2D(uNoise, p * 2.7 + 0.37).a * 0.29 + texture2D(uNoise, p * 6.1 + 0.71).g * 0.15;
          }
          void main(){
            vec3 d = normalize(vP);
            float k = pow(clamp(d.y, 0.0, 1.0), 0.55);
            vec3 color = mix(horizon, top, k);
            float toSun = max(dot(d, sunDir), 0.0);
            float clearSky = 1.0 - uCover * 0.92;
            // Pendar di sekitar matahari atau bulan, lalu cakramnya.
            color += sunColor * (pow(toSun, 8.0) * 0.16 + pow(toSun, 90.0) * 0.35) * clearSky * (1.0 - uNight * 0.7);
            color += sunColor * smoothstep(0.99955, 0.99975, toSun) * mix(6.0, 1.4, uNight) * clearSky;
            if (d.y > 0.015) {
              vec2 uv = d.xz / (d.y + 0.16);
              float base = cloudNoise(uv * 0.115 + vec2(uTime * 0.0021, uTime * 0.0008));
              float edge = mix(0.66, 0.24, uCover);
              float body = smoothstep(edge, edge + 0.22, base);
              // Sisi yang menghadap matahari lebih terang, perut awan lebih gelap.
              float shade = cloudNoise(uv * 0.115 + vec2(uTime * 0.0021, uTime * 0.0008) + sunDir.xz * 0.012);
              float lit = clamp(0.62 + (base - shade) * 4.0, 0.0, 1.0);
              vec3 bright = mix(horizon, vec3(1.0), 0.72 * (1.0 - uNight)) + sunColor * pow(toSun, 6.0) * 0.25;
              vec3 dull = mix(horizon, top, 0.35) * mix(0.92, 0.58, uCover);
              vec3 cloud = mix(dull, mix(bright, dull * 1.15, uCover), lit);
              cloud *= 1.0 - uNight * 0.55;
              color = mix(color, cloud, body * smoothstep(0.015, 0.2, d.y) * 0.94);
              float wisp = smoothstep(0.6, 0.85, cloudNoise(uv * vec2(0.05, 0.21) + vec2(uTime * 0.001, 0.4)));
              color = mix(color, bright * (1.0 - uNight * 0.6), wisp * 0.22 * (1.0 - uCover) * smoothstep(0.05, 0.3, d.y));
            }
            gl_FragColor = vec4(color, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.dome.renderOrder = -1;
    scene.add(this.dome);

    const rand = rng(77);
    const stars = [];
    for (let i = 0; i < 850; i++) {
      const a = rand() * Math.PI * 2, e = 0.08 + rand() * 1.4;
      stars.push(Math.cos(a) * Math.cos(e) * 1100, Math.sin(e) * 1100, Math.sin(a) * Math.cos(e) * 1100);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2.2, sizeAttenuation: false, transparent: true, fog: false }));
    scene.add(this.stars);

  }

  update(hour, focus) {
    let i = 0;
    while (i < KEYS.length - 2 && hour >= KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const t = (hour - a[0]) / (b[0] - a[0]);
    const mix = (out, x, y) => out.setHex(x).lerp(new THREE.Color(y), t);
    mix(this.top, a[1], b[1]);
    mix(this.horizon, a[2], b[2]);
    mix(this.sun.color, a[3], b[3]);
    this.sun.intensity = a[4] + (b[4] - a[4]) * t;
    this.hemi.intensity = a[5] + (b[5] - a[5]) * t;
    this.scene.fog.color.copy(this.horizon);

    const day = ((hour - 6) / 12) * Math.PI;
    const up = Math.sin(day);
    const dir = up > 0 ? new THREE.Vector3(Math.cos(day), Math.max(0.25, up), 0.35) : new THREE.Vector3(0.4, 0.8, 0.3);
    dir.normalize();
    this.sunDir.copy(dir);
    // Bayangan mengikuti pemain, dibulatkan supaya tidak berkedip.
    const fx = Math.round(focus.x / 2) * 2, fz = Math.round(focus.z / 2) * 2;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx, focus.y, fz).addScaledVector(dir, 130);

    this.dome.position.set(focus.x, 0, focus.z);
    this.stars.position.copy(this.dome.position);
    this.night = 1 - smooth(5.2, 6.6, hour) * (1 - smooth(17.8, 19.2, hour));
    this.stars.material.opacity = this.night;
    this.skyUniforms.uNight.value = this.night;
  }
}
