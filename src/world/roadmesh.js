// Pita jalan: aspal, bahu tanah merah, dan ruas tanah berlumpur.
import * as THREE from 'three';
import { asphaltTexture, dirtTexture } from './textures.js';
import { DIRT, BROKEN } from './roaddamage.js';
import { rng } from '../core/math.js';

export const ROAD_HALF = 5.1;
const PIECE = 36;

export function buildRoads(terrain, levels, zones) {
  const rand = rng(4);
  const asphaltMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: asphaltTexture(), side: THREE.DoubleSide });
  const dirtMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: dirtTexture(), side: THREE.DoubleSide });
  const meshes = [];
  const color = new THREE.Color();

  terrain.roads.forEach((road, ri) => {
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
        // Bahu jalan bergerigi.
        for (const side of [-1, 1]) {
          const k = side < 0 ? 0 : 1;
          quad(soft, edge(i, side * ROAD_HALF, -0.02), edge(i, side * (6.4 + ragged[i][k]), -0.19),
            edge(j, side * ROAD_HALF, -0.02), edge(j, side * (6.4 + ragged[j][k]), -0.19), level === DIRT ? 0x8a4f30 : 0xa8653c, 0.9 + (i % 3) * 0.05);
        }
        if (level === DIRT) {
          strip(soft, -ROAD_HALF, ROAD_HALF, 0, 0xa05a34, 0.92 + ((i * 7) % 5) * 0.03);
          for (const rut of [-2.6, -1.0, 1.0, 2.6]) strip(soft, rut - 0.42, rut + 0.42, 0.016, 0x6c3b22, 0.9 + ((i + rut) % 3) * 0.06);
          continue;
        }
        const base = level === BROKEN ? 0x5d5753 : zones[ri][i] === 'kota' ? 0x43454d : 0x4d4e55;
        strip(hard, -ROAD_HALF, ROAD_HALF, 0, base, 0.95 + ((i * 13) % 7) * 0.015);
        if (level < BROKEN) {
          if (i % 3 === 0) strip(hard, -0.17, 0.17, 0.055, 0xf0cf62);
          for (const side of [-1, 1]) strip(hard, side * 4.55 - 0.1, side * 4.55 + 0.1, 0.045, 0xcfcab8, level ? 0.75 : 1);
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
