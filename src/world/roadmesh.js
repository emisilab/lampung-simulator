// Pita jalan: jalan lintas utama lebar, jalan provinsi, dan jalan kecil desa beserta bahu dan marka.
import * as THREE from 'three';
import { asphaltTexture, dirtTexture } from './textures.js';
import { surface } from './shading.js';
import { DIRT, BROKEN } from './roaddamage.js';
import { rng } from '../core/math.js';

export const ROAD_HALF = 3.6; // acuan lebar standar lama
const PIECE = 36;

export function buildRoads(terrain, levels, zones) {
  const rand = rng(4);
  const asphaltMat = surface(new THREE.MeshLambertMaterial({ vertexColors: true, map: asphaltTexture(), side: THREE.DoubleSide }), 'aspal');
  const dirtMat = surface(new THREE.MeshLambertMaterial({ vertexColors: true, map: dirtTexture(), side: THREE.DoubleSide }), 'jalanTanah');
  const meshes = [];
  const color = new THREE.Color();

  terrain.roads.forEach((road, ri) => {
    const half = terrain.roadHalf(ri);
    const kind = terrain.roadKind(ri);
    const isLintas = kind === 'lintas';
    const isDesa = kind === 'desa';
    const shoulder = isLintas ? 1.55 : isDesa ? 0.85 : 1.15;

    const edge = (i, off, lift) => {
      const p = road[i], q = road[Math.min(road.length - 1, i + 1)], o = road[Math.max(0, i - 1)];
      const dx = q.x - o.x, dz = q.z - o.z, len = Math.hypot(dx, dz) || 1;
      const x = p.x - (dz / len) * off, z = p.z + (dx / len) * off;
      return [x, terrain.surfaceY(x, z, p.y, ri) + lift, z];
    };
    const ragged = road.map(() => [rand() * 1.2, rand() * 1.2]);
    for (let start = 0; start < road.length - 1; start += PIECE) {
      const parts = [{ pos: [], col: [], uv: [], mat: asphaltMat }, { pos: [], col: [], uv: [], mat: dirtMat }];
      const quad = (part, a, b, c, d, hex, shade = 1) => {
        color.setHex(hex).multiplyScalar(shade);
        for (const v of [a, b, c, b, d, c]) {
          part.pos.push(...v);
          part.col.push(color.r, color.g, color.b);
          part.uv.push(v[0] / 9, v[2] / 9);
        }
      };
      for (let i = start; i < Math.min(road.length - 1, start + PIECE); i++) {
        const level = levels[ri][i];
        const [hard, soft] = parts;
        const j = i + 1;
        const strip = (part, l, r, lift, hex, shade) => quad(part, edge(i, l, lift), edge(i, r, lift), edge(j, l, lift), edge(j, r, lift), hex, shade);
        // Bahu jalan tanah merah bergerigi mengikuti lebar jalan.
        for (const side of [-1, 1]) {
          const k = side < 0 ? 0 : 1;
          const outW = half + shoulder + ragged[i][k] * (isDesa ? 0.55 : 0.85);
          const outWj = half + shoulder + ragged[j][k] * (isDesa ? 0.55 : 0.85);
          quad(soft, edge(i, side * half, -0.02), edge(i, side * outW, -0.19),
            edge(j, side * half, -0.02), edge(j, side * outWj, -0.19), level === DIRT ? 0x8a4f30 : 0xa8653c, 0.9 + (i % 3) * 0.05);
        }
        if (level === DIRT) {
          strip(soft, -half, half, 0, 0xa05a34, 0.92 + ((i * 7) % 5) * 0.03);
          const ruts = isDesa ? [-1.1, 1.1] : [-half * 0.58, -half * 0.24, half * 0.24, half * 0.58];
          for (const rut of ruts) strip(soft, rut - 0.25, rut + 0.25, 0.016, 0x6c3b22, 0.9 + ((i + Math.round(rut)) % 3) * 0.06);
          continue;
        }
        const base = level === BROKEN
          ? (isDesa ? 0x69635d : 0x5d5753)
          : isDesa ? 0x64625e : zones[ri][i] === 'kota' ? 0x3e414a : isLintas ? 0x45474f : 0x4d4e55;
        strip(hard, -half, half, 0, base, 0.95 + ((i * 13) % 7) * 0.015);
        if (level < BROKEN) {
          if (isLintas) {
            // Jalan lintas utama: garis tengah kuning ganda + garis tepi putih tegas.
            const solidCenter = zones[ri][i] === 'kota' || i % 3 !== 2;
            if (solidCenter) {
              strip(hard, -0.22, -0.08, 0.055, 0xf2cf5c, level ? 0.82 : 1);
              strip(hard, 0.08, 0.22, 0.055, 0xf2cf5c, level ? 0.82 : 1);
            }
            for (const side of [-1, 1]) strip(hard, side * (half - 0.34) - 0.08, side * (half - 0.34) + 0.08, 0.048, 0xd8d3c2, level ? 0.78 : 1);
          } else if (!isDesa) {
            // Jalan provinsi: marka kuning putus-putus + tepi putih.
            if (i % 3 === 0) strip(hard, -0.09, 0.09, 0.055, 0xf0cf62);
            for (const side of [-1, 1]) strip(hard, side * (half - 0.3) - 0.06, side * (half - 0.3) + 0.06, 0.045, 0xcfcab8, level ? 0.75 : 1);
          } else {
            // Jalan kecil desa: tepi rabat/beton samar tanpa marka kuning jalan nasional.
            for (const side of [-1, 1]) strip(hard, side * (half - 0.16) - 0.06, side * (half - 0.16) + 0.06, 0.032, 0x878379, 0.92);
          }
        }
      }
      for (const part of parts) {
        if (!part.pos.length) continue;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(part.pos, 3));
        geo.setAttribute('color', new THREE.Float32BufferAttribute(part.col, 3));
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(part.uv, 2));
        geo.computeVertexNormals();
        geo.computeBoundingSphere();
        const mesh = new THREE.Mesh(geo, part.mat);
        mesh.receiveShadow = true;
        meshes.push(mesh);
      }
    }
  });
  return { meshes, materials: [asphaltMat, dirtMat] };
}
