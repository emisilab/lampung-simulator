// Lapisan permukaan bersama: butiran dan variasi warna, basah dan genangan yang memantulkan langit,
// riak tetes hujan, serta daun yang bergoyang ditiup angin. Ditambahkan ke material Lambert biasa,
// jadi tetap ringan: derau diambil dari satu tekstur kecil, tanpa pass gambar tambahan.
import * as THREE from 'three';
import { rng, clamp, damp } from '../core/math.js';

const SIZE = 128;

// Tekstur derau yang bisa diulang. R: bercak lebar, G: butiran halus, B: acak per titik, A: sedang.
function noiseData() {
  const rand = rng(20261);
  const layer = (cells) => {
    const grid = Array.from({ length: cells * cells }, () => rand());
    const at = (i, j) => grid[((j + cells) % cells) * cells + ((i + cells) % cells)];
    return (x, y) => {
      const u = (x / SIZE) * cells, v = (y / SIZE) * cells, i = Math.floor(u), j = Math.floor(v);
      const fu = (u - i) ** 2 * (3 - 2 * (u - i)), fv = (v - j) ** 2 * (3 - 2 * (v - j));
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * fu, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fu;
      return a + (b - a) * fv;
    };
  };
  const wide = layer(6), fine = layer(64), mid = layer(16), mid2 = layer(32);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4;
      data[i] = Math.round((wide(x, y) * 0.7 + mid(x, y) * 0.3) * 255);
      data[i + 1] = Math.round((fine(x, y) * 0.65 + mid2(x, y) * 0.35) * 255);
      data[i + 2] = Math.floor(rand() * 256);
      data[i + 3] = Math.round((mid(x, y) * 0.6 + mid2(x, y) * 0.4) * 255);
    }
  return data;
}

const noise = new THREE.DataTexture(noiseData(), SIZE, SIZE, THREE.RGBAFormat);
noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
noise.magFilter = THREE.LinearFilter;
noise.minFilter = THREE.LinearMipmapLinearFilter;
noise.generateMipmaps = true;
noise.needsUpdate = true;

// Satu set nilai lingkungan untuk semua material.
export const ENV = {
  uNoise: { value: noise },
  uTime: { value: 0 },
  uWet: { value: 0 },
  uRain: { value: 0 },
  uDetail: { value: 1 },
  uWind: { value: new THREE.Vector2(0.3, 0.12) },
  uSkyTop: { value: new THREE.Color(0x4fa6e8) },
  uSkyHorizon: { value: new THREE.Color(0xbfe6f5) },
  uSunDir: { value: new THREE.Vector3(0.3, 0.8, 0.3).normalize() },
  uSunColor: { value: new THREE.Color(0xfff1d6) },
  uSunPower: { value: 1 },
};

// grain: kekuatan butiran, grainSize: ukuran butir (m), patch: variasi warna lebar,
// puddle: bagian permukaan datar yang bisa tergenang, shine: kekuatan pantulan saat basah,
// soak: seberapa gelap saat basah, murk: keruhnya genangan (air di tanah membawa lumpur).
export const SURFACE_LOOK = {
  tanah: { grain: 0.26, grainSize: 2.2, patch: 0.24, puddle: 0.28, shine: 0.16, soak: 0.36, murk: 0.78 },
  aspal: { grain: 0.3, grainSize: 1.3, patch: 0.14, puddle: 0.46, shine: 0.5, soak: 0.44, murk: 0.12 },
  jalanTanah: { grain: 0.3, grainSize: 1.8, patch: 0.28, puddle: 0.82, shine: 0.34, soak: 0.4, murk: 0.8 },
  benda: { grain: 0.1, grainSize: 1.1, patch: 0.12, puddle: 0, shine: 0.22, soak: 0.22, murk: 0 },
  daun: { grain: 0.18, grainSize: 0.9, patch: 0.2, puddle: 0, shine: 0.14, soak: 0.18, murk: 0 },
  badan: { grain: 0.035, grainSize: 0.8, patch: 0.03, puddle: 0, shine: 0.3, soak: 0.14, murk: 0 },
};

const VERTEX_PARS = `
varying vec3 vWorld;
uniform float uTime;
uniform vec2 uWind;
`;

// Daun dan batang melengkung makin kuat di bagian atas; tiap tanaman punya irama sendiri.
const SWAY = `
{
  #ifdef USE_INSTANCING
    vec3 root = instanceMatrix[3].xyz;
  #else
    vec3 root = modelMatrix[3].xyz;
  #endif
  float bend = clamp(transformed.y / 9.0, 0.0, 1.4);
  float gust = sin(uTime * 1.6 + root.x * 0.21 + root.z * 0.17) + 0.45 * sin(uTime * 3.7 + root.x * 0.09 - root.z * 0.31);
  float flutter = sin(uTime * 6.5 + transformed.x * 3.1 + transformed.z * 2.7) * 0.18;
  transformed.xz += uWind * (bend * bend) * (gust + 0.7 + flutter);
}
`;

const WORLD_POSITION = `
{
  vec4 sw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    sw = instanceMatrix * sw;
  #endif
  vWorld = (modelMatrix * sw).xyz;
}
`;

const FRAGMENT_PARS = `
varying vec3 vWorld;
uniform sampler2D uNoise;
uniform float uTime, uWet, uRain, uDetail, uSunPower;
uniform vec3 uSkyTop, uSkyHorizon, uSunDir, uSunColor;
uniform vec4 uLook;   // grain, 1/grainSize, patch, puddle
uniform vec3 uLookWet; // shine, soak, murk

// Riak tetes hujan: cincin yang melebar di petak-petak acak.
vec2 ripple(vec2 p) {
  vec2 cell = floor(p), f = fract(p) - 0.5;
  vec4 r = texture2D(uNoise, (cell + 0.5) / ${SIZE}.0);
  float age = fract(uTime * 1.35 + r.b);
  vec2 d = f - (vec2(r.b, fract(r.b * 7.31)) - 0.5) * 0.35;
  float len = length(d) + 1e-4;
  float ring = smoothstep(0.07, 0.0, abs(len - age * 0.45)) * (1.0 - age);
  return d / len * ring;
}
`;

const DETAIL = `
vec3 flatN = normalize(cross(dFdx(vWorld), dFdy(vWorld)));
if (dot(flatN, cameraPosition - vWorld) < 0.0) flatN = -flatN;
float upward = smoothstep(0.78, 0.97, flatN.y);
vec2 sp = vWorld.xz + vec2(vWorld.y * 0.73, vWorld.y * 0.41);
float camDist = length(cameraPosition - vWorld);
float nearFade = 1.0 - smoothstep(18.0, 70.0, camDist);
float fineN = texture2D(uNoise, sp * uLook.y * 0.11).g;
float wideN = texture2D(uNoise, sp * 0.021).r;
diffuseColor.rgb *= 1.0 + uDetail * ((fineN - 0.5) * uLook.x * 1.7 * nearFade + (wideN - 0.5) * uLook.z * 1.6);
float damp = smoothstep(0.0, 0.55, uWet);
float pool = 0.0;
if (uLook.w > 0.0 && uWet > 0.2) {
  // Genangan mengisi cekungan dan meluas seiring jalan makin basah.
  float hollow = texture2D(uNoise, vWorld.xz * 0.037 + 0.31).a;
  float level = uLook.w * smoothstep(0.25, 1.0, uWet);
  pool = smoothstep(1.0 - level * 0.62 - 0.03, 1.0 - level * 0.62 + 0.03, hollow) * upward;
}
diffuseColor.rgb *= 1.0 - uLookWet.y * damp - 0.18 * pool;
`;

const REFLECT = `
if (uWet > 0.01) {
  vec3 n = flatN;
  float grit = texture2D(uNoise, sp * 0.6).g - 0.5;
  // Permukaan basah yang kasar memantul tidak rata; genangan hampir rata seperti cermin.
  n = normalize(n + vec3(grit, 0.0, texture2D(uNoise, sp * 0.6 + 0.5).g - 0.5) * 0.35 * (1.0 - pool) * nearFade);
  if (uRain > 0.05 && upward > 0.0 && camDist < 45.0) {
    vec2 rr = ripple(vWorld.xz * 3.6) + ripple(vWorld.xz * 2.7 + 17.3);
    n = normalize(n + vec3(rr.x, 0.0, rr.y) * uRain * upward * (0.1 + pool * 0.7) * (1.0 - smoothstep(20.0, 45.0, camDist)));
  }
  vec3 view = normalize(vWorld - cameraPosition);
  vec3 bounce = reflect(view, n);
  vec3 skyColor = mix(uSkyHorizon, uSkyTop, sqrt(clamp(bounce.y, 0.0, 1.0)));
  float fresnel = 0.04 + 0.96 * pow(1.0 - clamp(dot(-view, n), 0.0, 1.0), 5.0);
  // Lapisan air tipis memantul lemah; hanya genangan yang mendekati cermin.
  float film = fresnel * uLookWet.x * (0.3 + 0.7 * upward);
  float mirror = clamp(fresnel * 1.2 + 0.16, 0.0, 0.78);
  vec3 silt = vec3(0.19, 0.105, 0.05) * (0.35 + dot(uSkyHorizon, vec3(0.33)));
  vec3 seen = mix(skyColor * 0.86, silt + skyColor * 0.18, uLookWet.z * pool);
  outgoingLight = mix(outgoingLight, seen, clamp(damp * mix(film, mirror, pool), 0.0, 0.8));
  float glint = pow(max(dot(bounce, uSunDir), 0.0), mix(60.0, 420.0, pool));
  outgoingLight += uSunColor * glint * uSunPower * damp * uLookWet.x * (0.3 + pool);
}
`;

// Pasang lapisan permukaan pada sebuah material. wind: ikut bergoyang tertiup angin.
export function surface(material, look = 'benda', { wind = false } = {}) {
  const l = SURFACE_LOOK[look];
  const uniforms = {
    uLook: { value: new THREE.Vector4(l.grain, 1 / l.grainSize, l.patch, l.puddle) },
    uLookWet: { value: new THREE.Vector3(l.shine, l.soak, l.murk) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, ENV, uniforms);
    shader.vertexShader = VERTEX_PARS + shader.vertexShader
      .replace('#include <begin_vertex>', `#include <begin_vertex>${wind ? SWAY : ''}${WORLD_POSITION}`);
    shader.fragmentShader = FRAGMENT_PARS + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>${DETAIL}`)
      .replace('#include <opaque_fragment>', `${REFLECT}\n#include <opaque_fragment>`);
  };
  // Semua material berlapis memakai program yang sama, kecuali yang bergoyang.
  material.customProgramCacheKey = () => (wind ? 'lapis-angin' : 'lapis');
  return material;
}

// Kekuatan angin menurut cuaca (0..1) dan hembusan yang berubah pelan.
export const windStrength = (rain, cloud, time = 0) => clamp(0.12 + cloud * 0.12 + rain * 0.32 + Math.sin(time * 0.21) * 0.05, 0.05, 0.65);

export function updateEnvironment(time, dt, sky, weather) {
  ENV.uTime.value = time;
  ENV.uWet.value = weather.wet;
  ENV.uRain.value = weather.rain;
  const wind = damp(ENV.uWind.value.length(), windStrength(weather.rain, weather.cloud, time), 0.8, dt);
  ENV.uWind.value.set(0.93, 0.37).normalize().multiplyScalar(wind);
  ENV.uSkyTop.value.copy(sky.top);
  ENV.uSkyHorizon.value.copy(sky.horizon);
  ENV.uSunDir.value.copy(sky.sunDir);
  ENV.uSunColor.value.copy(sky.sun.color);
  ENV.uSunPower.value = Math.max(0, 1 - weather.cloud) * (1 - sky.night * 0.7);
}
