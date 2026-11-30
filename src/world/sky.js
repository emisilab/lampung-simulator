import * as THREE from 'three';
import { smooth, rng } from '../core/math.js';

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

    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(1200, 24, 12),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: { top: { value: this.top }, horizon: { value: this.horizon } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: `uniform vec3 top; uniform vec3 horizon; varying vec3 vP;
          void main(){ float k = pow(clamp(normalize(vP).y, 0.0, 1.0), 0.55);
          gl_FragColor = vec4(mix(horizon, top, k), 1.0);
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

    this.clouds = new THREE.Group();
    const cm = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x555a66, flatShading: true, transparent: true, opacity: 0.92 });
    const cg = new THREE.IcosahedronGeometry(1, 1);
    for (let i = 0; i < 60; i++) {
      const c = new THREE.Group();
      for (let j = 0; j < 5; j++) {
        const p = new THREE.Mesh(cg, cm);
        p.position.set((j - 2) * 9, rand() * 3, rand() * 8 - 4);
        p.scale.set(8 + rand() * 7, 3 + rand() * 3, 6 + rand() * 5);
        c.add(p);
      }
      c.position.set((rand() - 0.5) * 3000, 230 + rand() * 60, (rand() - 0.5) * 3000);
      this.clouds.add(c);
    }
    scene.add(this.clouds);
  }

  update(hour, focus, dt) {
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
    // Bayangan mengikuti pemain, dibulatkan supaya tidak berkedip.
    const fx = Math.round(focus.x / 2) * 2, fz = Math.round(focus.z / 2) * 2;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.set(fx, focus.y, fz).addScaledVector(dir, 130);

    this.dome.position.set(focus.x, 0, focus.z);
    this.stars.position.copy(this.dome.position);
    this.night = 1 - smooth(5.2, 6.6, hour) * (1 - smooth(17.8, 19.2, hour));
    this.stars.material.opacity = this.night;
    for (const c of this.clouds.children) {
      c.position.x += dt * 2.2;
      // Awan ikut membungkus di sekitar pemain karena dunianya luas.
      if (c.position.x - focus.x > 1500) c.position.x -= 3000;
      if (focus.x - c.position.x > 1500) c.position.x += 3000;
      if (c.position.z - focus.z > 1500) c.position.z -= 3000;
      if (focus.z - c.position.z > 1500) c.position.z += 3000;
    }
  }
}
