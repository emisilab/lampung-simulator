// Pita jalan: jalan lintas utama lebar, jalan provinsi, dan jalan kecil desa beserta bahu dan marka.
import * as THREE from 'three';
import { asphaltTexture, dirtTexture } from './textures.js';
import { surface } from './shading.js';
import { DIRT, BROKEN } from './roaddamage.js';

export const ROAD_HALF = 3.6; // acuan lebar standar lama
const PIECE = 36;

// Titik di atas permukaan pita jalan pada jarak menyamping off (-half..+half), sejajar dengan segitiga jalan.
function onRibbon(s, off, lift) {
  const t = Math.abs(off) / s.half;
  const edge = off < 0 ? s.left : s.right;
  return [
    s.mid[0] + (edge[0] - s.mid[0]) * t,
    s.mid[1] + (edge[1] - s.mid[1]) * t + lift,
    s.mid[2] + (edge[2] - s.mid[2]) * t,
  ];
}

export function buildRoads(terrain, levels, zones) {
  const asphaltTex = asphaltTexture();
  const dirtTex = dirtTexture();
  const asphaltMat = surface(new THREE.MeshLambertMaterial({ vertexColors: true, map: asphaltTex, side: THREE.DoubleSide }), 'aspal');
  const markMat = surface(new THREE.MeshLambertMaterial({
    vertexColors: true, map: asphaltTex, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }), 'aspal');
  const dirtMat = surface(new THREE.MeshLambertMaterial({ vertexColors: true, map: dirtTex, side: THREE.DoubleSide }), 'jalanTanah');
  const rutMat = surface(new THREE.MeshLambertMaterial({
    vertexColors: true, map: dirtTex, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  }), 'jalanTanah');
  const meshes = [];
  const color = new THREE.Color();

  terrain.roads.forEach((road, ri) => {
    const sections = terrain.roadSections[ri];
    const half = terrain.roadHalf(ri);
    const kind = terrain.roadKind(ri);
    const isLintas = kind === 'lintas';
    const isDesa = kind === 'desa';

    for (let start = 0; start < road.length - 1; start += PIECE) {
      const parts = [
        { pos: [], col: [], uv: [], mat: asphaltMat },
        { pos: [], col: [], uv: [], mat: markMat },
        { pos: [], col: [], uv: [], mat: dirtMat },
        { pos: [], col: [], uv: [], mat: rutMat },
      ];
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
        const [hard, marks, soft, rutsPart] = parts;
        const s0 = sections[i], s1 = sections[i + 1];
        const strip = (part, l, r, lift, hex, shade) => quad(part, onRibbon(s0, l, lift), onRibbon(s0, r, lift), onRibbon(s1, l, lift), onRibbon(s1, r, lift), hex, shade);
        // Bahu jalan tanah merah bergerigi mengikuti lebar jalan, landai turun menyatu ke tanah.
        const shoulderHex = level === DIRT ? 0x8a4f30 : 0xa8653c;
        const shoulderShade = 0.9 + (i % 3) * 0.05;
        quad(soft, s0.lOut, s0.lIn, s1.lOut, s1.lIn, shoulderHex, shoulderShade);
        quad(soft, s0.rIn, s0.rOut, s1.rIn, s1.rOut, shoulderHex, shoulderShade);
        if (level === DIRT) {
          const dirtShade = 0.92 + ((i * 7) % 5) * 0.03;
          quad(soft, s0.left, s0.mid, s1.left, s1.mid, 0xa05a34, dirtShade);
          quad(soft, s0.mid, s0.right, s1.mid, s1.right, 0xa05a34, dirtShade);
          const ruts = isDesa ? [-1.1, 1.1] : [-half * 0.58, -half * 0.24, half * 0.24, half * 0.58];
          for (const rut of ruts) strip(rutsPart, rut - 0.25, rut + 0.25, 0.008, 0x6c3b22, 0.9 + ((i + Math.round(rut)) % 3) * 0.06);
          continue;
        }
        const base = level === BROKEN
          ? (isDesa ? 0x69635d : 0x5d5753)
          : isDesa ? 0x64625e : zones[ri][i] === 'kota' ? 0x3e414a : isLintas ? 0x45474f : 0x4d4e55;
        const roadShade = 0.95 + ((i * 13) % 7) * 0.015;
        quad(hard, s0.left, s0.mid, s1.left, s1.mid, base, roadShade);
        quad(hard, s0.mid, s0.right, s1.mid, s1.right, base, roadShade);
        if (level < BROKEN) {
          if (isLintas) {
            // Jalan lintas utama: garis tengah kuning ganda + garis tepi putih tegas.
            const solidCenter = zones[ri][i] === 'kota' || i % 3 !== 2;
            if (solidCenter) {
              strip(marks, -0.22, -0.08, 0.008, 0xf2cf5c, level ? 0.82 : 1);
              strip(marks, 0.08, 0.22, 0.008, 0xf2cf5c, level ? 0.82 : 1);
            }
            for (const side of [-1, 1]) strip(marks, side * (half - 0.34) - 0.08, side * (half - 0.34) + 0.08, 0.008, 0xd8d3c2, level ? 0.78 : 1);
          } else if (!isDesa) {
            // Jalan provinsi: marka kuning putus-putus + tepi putih.
            if (i % 3 === 0) strip(marks, -0.09, 0.09, 0.008, 0xf0cf62);
            for (const side of [-1, 1]) strip(marks, side * (half - 0.3) - 0.06, side * (half - 0.3) + 0.06, 0.008, 0xcfcab8, level ? 0.75 : 1);
          } else {
            // Jalan kecil desa: tepi rabat/beton samar tanpa marka kuning jalan nasional.
            for (const side of [-1, 1]) strip(marks, side * (half - 0.16) - 0.06, side * (half - 0.16) + 0.06, 0.008, 0x878379, 0.92);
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
  return { meshes, materials: [asphaltMat, markMat, dirtMat, rutMat] };
}
