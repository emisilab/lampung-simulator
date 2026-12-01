import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surface } from './shading.js';

const matCache = new Map();
export function mat(color, extra) {
  const key = color + JSON.stringify(extra || {});
  if (!matCache.has(key)) matCache.set(key, surface(new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra }), 'badan'));
  return matCache.get(key);
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
export function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(BOX, mat(color));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
export function cyl(rt, rb, h, color, x = 0, y = 0, z = 0, seg = 8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
export const cone = (r, h, color, x, y, z, seg = 8) => cyl(0, r, h, color, x, y, z, seg);
export function ball(r, color, x = 0, y = 0, z = 0, detail = 1) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(r, detail), mat(color));
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
export const group = (...children) => {
  const g = new THREE.Group();
  if (children.length) g.add(...children);
  return g;
};

// Gabungkan mesh jadi satu geometri berwarna per-vertex: satu draw call per benda.
const baked = surface(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 'badan');

function mergeColored(meshes, inverse) {
  const list = meshes.map((o) => {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.deleteAttribute('uv');
    g.applyMatrix4(inverse ? inverse.clone().multiply(o.matrixWorld) : o.matrix);
    // Mesh yang sudah pernah digabung menyimpan warnanya per titik; jangan ditimpa warna material.
    if (!(o.material.vertexColors && g.attributes.color)) {
      const c = o.material.color;
      const colors = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
      g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    }
    return g;
  });
  const mesh = new THREE.Mesh(mergeGeometries(list), baked);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function bake(root) {
  root.updateMatrixWorld(true);
  const meshes = [];
  root.traverse((o) => o.isMesh && meshes.push(o));
  const out = new THREE.Group();
  out.add(mergeColored(meshes, root.matrixWorld.clone().invert()));
  out.position.copy(root.position);
  out.rotation.copy(root.rotation);
  out.scale.copy(root.scale);
  return out;
}

// Untuk benda beranimasi: gabungkan hanya mesh anak langsung, sendi tetap bisa bergerak.
export function flatten(node) {
  const meshes = node.children.filter((c) => c.isMesh && !c.children.length);
  if (meshes.length < 2) return node;
  meshes.forEach((m) => m.updateMatrix());
  const merged = mergeColored(meshes);
  node.remove(...meshes);
  node.add(merged);
  return node;
}

// Satuan dunia = meter. Orang dewasa sekitar 1,7 m; model dasar digambar lalu diskalakan.
export const HUMAN = 0.68;

const BUILD_DIMS = {
  ramping: [0.88, 0.9],
  sedang: [1, 1],
  tegap: [1.13, 1.07],
  gempal: [1.24, 1.18],
};

// ---------- Karakter ----------
export function person({
  shirt = 0xd9412f,
  accent = 0xf2b928,
  pants = 0x2f3b52,
  skin = 0xc98e62,
  hat = null,
  hatColor = null,
  hair = 0x1c1512,
  hairStyle = 'pendek',
  facialHair = 'tanpa',
  eyewear = 'tanpa',
  outfitStyle = 'kaos',
  sarong = null,
  sarongStyle = null,
  shoes = 0x33261d,
  back = 'tanpa',
  backColor = 0x5e3c24,
  neck = 'tanpa',
  build = 'sedang',
  scale = 1,
} = {}) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const [bw, bd] = BUILD_DIMS[build] || BUILD_DIMS.sedang;
  const tw = 0.78 * bw;
  const td = 0.44 * bd;
  const legW = 0.28 * (0.55 + 0.45 * bw);
  const legX = 0.2 * Math.max(0.95, Math.min(1.12, bw));
  const armW = 0.2 * (0.65 + 0.35 * bw);
  const armX = tw / 2 + armW / 2 + 0.03;

  const limb = (x, y, w, h, color, tip, cuff = null) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    pivot.add(box(w, h, w, color, 0, -h / 2, 0), box(w * 1.05, 0.16, w * 1.2, tip, 0, -h - 0.04, 0.03));
    if (cuff != null) pivot.add(box(w * 1.08, 0.1, w * 1.08, cuff, 0, -h + 0.08, 0));
    body.add(pivot);
    return pivot;
  };

  const sleeveColor = outfitStyle === 'rompi' ? accent : shirt;
  const sleeveCuff = ['tapis', 'jaket', 'jersey', 'kebaya'].includes(outfitStyle) ? accent : null;
  const legs = [limb(-legX, 0.9, legW, 0.78, pants, shoes), limb(legX, 0.9, legW, 0.78, pants, shoes)];
  const arms = [limb(-armX, 1.72, armW, 0.66, sleeveColor, skin, sleeveCuff), limb(armX, 1.72, armW, 0.66, sleeveColor, skin, sleeveCuff)];

  // Pakaian atas (torso)
  if (outfitStyle === 'jaket') {
    body.add(
      box(tw * 0.44, 0.88, td * 0.96, accent, 0, 1.34, 0.02),
      box(tw * 0.34, 0.9, td + 0.03, shirt, -tw * 0.34, 1.34, 0),
      box(tw * 0.34, 0.9, td + 0.03, shirt, tw * 0.34, 1.34, 0),
      box(tw, 0.9, td * 0.56, shirt, 0, 1.34, -td * 0.24),
      box(tw * 0.72, 0.14, td * 0.9, shirt, 0, 1.81, -0.02),
      box(0.18, 0.16, 0.05, accent, -tw * 0.3, 1.12, td / 2 + 0.02),
      box(0.18, 0.16, 0.05, accent, tw * 0.3, 1.12, td / 2 + 0.02),
    );
  } else if (outfitStyle === 'rompi') {
    body.add(
      box(tw * 0.96, 0.88, td * 0.96, accent, 0, 1.34, 0),
      box(tw + 0.04, 0.84, td * 0.58, shirt, 0, 1.32, -td * 0.24),
      box(tw * 0.36, 0.84, td + 0.04, shirt, -tw * 0.33, 1.32, 0),
      box(tw * 0.36, 0.84, td + 0.04, shirt, tw * 0.33, 1.32, 0),
      box(0.18, 0.14, 0.05, accent, -tw * 0.3, 1.44, td / 2 + 0.03),
      box(0.18, 0.14, 0.05, accent, tw * 0.3, 1.44, td / 2 + 0.03),
    );
  } else {
    body.add(box(tw, 0.9, td, shirt, 0, 1.34, 0));
    if (outfitStyle === 'tapis') {
      body.add(
        box(tw + 0.04, 0.09, td + 0.04, accent, 0, 1.58, 0),
        box(tw + 0.04, 0.09, td + 0.04, accent, 0, 0.96, 0),
        box(0.16, 0.86, td + 0.05, accent, 0, 1.34, 0),
        box(0.36, 0.1, 0.36, accent, 0, 1.81, 0),
      );
    } else if (outfitStyle === 'batik') {
      body.add(
        box(tw + 0.03, 0.14, td + 0.03, accent, 0, 1.48, 0),
        box(tw + 0.03, 0.08, td + 0.03, accent, 0, 1.24, 0),
        box(tw + 0.03, 0.1, td + 0.03, accent, 0, 0.98, 0),
        box(0.24, 0.22, td + 0.05, shirt, 0, 1.48, 0),
        box(0.12, 0.12, td + 0.06, accent, 0, 1.48, 0),
      );
    } else if (outfitStyle === 'hoodie') {
      body.add(
        box(tw * 0.62, 0.24, 0.08, accent, 0, 1.08, td / 2 + 0.02),
        box(0.04, 0.28, 0.04, accent, -0.1, 1.62, td / 2 + 0.03),
        box(0.04, 0.28, 0.04, accent, 0.1, 1.62, td / 2 + 0.03),
        box(0.54, 0.24, 0.24, shirt, 0, 1.8, -td / 2 - 0.06),
      );
    } else if (outfitStyle === 'jersey') {
      body.add(
        box(tw + 0.03, 0.16, td + 0.03, accent, 0, 1.46, 0),
        box(0.12, 0.88, td + 0.03, accent, -tw * 0.44, 1.34, 0),
        box(0.12, 0.88, td + 0.03, accent, tw * 0.44, 1.34, 0),
        box(0.26, 0.08, 0.06, accent, 0, 1.76, td / 2 + 0.01),
      );
    } else if (outfitStyle === 'kemeja') {
      body.add(
        box(tw * 0.6, 0.1, td + 0.04, shirt, 0, 1.79, 0.01),
        box(0.1, 0.84, 0.04, accent, 0, 1.33, td / 2 + 0.015),
        box(0.05, 0.05, 0.05, 0x24140f, 0, 1.6, td / 2 + 0.02),
        box(0.05, 0.05, 0.05, 0x24140f, 0, 1.38, td / 2 + 0.02),
        box(0.05, 0.05, 0.05, 0x24140f, 0, 1.16, td / 2 + 0.02),
        box(0.18, 0.18, 0.04, accent, tw * 0.25, 1.48, td / 2 + 0.015),
      );
    } else if (outfitStyle === 'kebaya') {
      body.add(
        box(tw + 0.04, 0.24, td + 0.04, shirt, 0, 0.88, 0),
        box(0.14, 0.78, 0.05, accent, 0, 1.34, td / 2 + 0.01),
        box(0.12, 0.12, 0.06, 0xffd23f, 0, 1.56, td / 2 + 0.03),
        box(0.09, 0.09, 0.06, 0xffd23f, 0, 1.38, td / 2 + 0.03),
        box(0.09, 0.09, 0.06, 0xffd23f, 0, 1.2, td / 2 + 0.03),
      );
    } else if (outfitStyle === 'kemeja') {
      body.add(
        box(tw * 0.56, 0.1, td + 0.04, shirt, 0, 1.78, 0.01),
        box(0.1, 0.84, 0.03, accent, 0, 1.33, td / 2 + 0.014),
        box(0.045, 0.045, 0.04, 0x24140f, 0, 1.6, td / 2 + 0.022),
        box(0.045, 0.045, 0.04, 0x24140f, 0, 1.38, td / 2 + 0.022),
        box(0.045, 0.045, 0.04, 0x24140f, 0, 1.16, td / 2 + 0.022),
        box(0.17, 0.17, 0.03, accent, tw * 0.24, 1.48, td / 2 + 0.014),
      );
    }
  }

  // Kain pinggang / sarung / sabuk
  const waistMode = sarongStyle || (sarong ? 'tapis' : 'tanpa');
  if (waistMode === 'tapis' && sarong) {
    body.add(
      box(tw + 0.06, 0.52, td + 0.08, sarong, 0, 0.82, 0),
      box(tw + 0.08, 0.08, td + 0.1, 0xd9a520, 0, 0.72, 0),
      box(tw + 0.08, 0.05, td + 0.1, 0xffd23f, 0, 0.61, 0),
    );
  } else if (waistMode === 'sarung' && sarong) {
    body.add(
      box(tw + 0.06, 0.56, td + 0.08, sarong, 0, 0.8, 0),
      box(tw + 0.08, 0.06, td + 0.1, accent, 0, 0.9, 0),
      box(tw + 0.08, 0.06, td + 0.1, accent, 0, 0.66, 0),
      box(0.08, 0.56, td + 0.1, accent, -tw * 0.24, 0.8, 0),
      box(0.08, 0.56, td + 0.1, accent, tw * 0.24, 0.8, 0),
    );
  } else if (waistMode === 'sabuk') {
    const beltColor = sarong || 0x4a3525;
    body.add(
      box(tw + 0.06, 0.12, td + 0.07, beltColor, 0, 0.92, 0),
      box(0.18, 0.14, 0.06, 0xf2b928, 0, 0.92, td / 2 + 0.04),
      box(0.16, 0.18, 0.14, beltColor, tw / 2 + 0.04, 0.88, 0.06),
    );
  }

  // Aksesoris punggung & bahu
  if (back === 'ransel') {
    body.add(
      box(0.54, 0.64, 0.28, backColor, 0, 1.38, -td / 2 - 0.15),
      box(0.56, 0.16, 0.3, accent, 0, 1.66, -td / 2 - 0.15),
      box(0.38, 0.24, 0.1, accent, 0, 1.24, -td / 2 - 0.3),
      cyl(0.1, 0.1, 0.52, 0xd8c39a, 0, 1.8, -td / 2 - 0.15, 8),
      box(0.08, 0.72, td + 0.08, backColor, -tw * 0.32, 1.42, 0),
      box(0.08, 0.72, td + 0.08, backColor, tw * 0.32, 1.42, 0),
    );
    body.children[body.children.length - 3].rotation.z = Math.PI / 2;
  } else if (back === 'selempang') {
    const strap = box(0.1, 1.06, td + 0.08, backColor, 0, 1.34, 0);
    strap.rotation.z = -0.58;
    body.add(
      strap,
      box(0.36, 0.32, 0.18, backColor, -tw * 0.26, 1.08, -td / 2 - 0.1),
      box(0.38, 0.1, 0.2, accent, -tw * 0.26, 1.2, -td / 2 - 0.1),
    );
  } else if (back === 'selendang') {
    const sash = box(0.16, 1.12, td + 0.09, backColor, 0, 1.36, 0);
    sash.rotation.z = 0.55;
    const trim = box(0.06, 1.14, td + 0.11, 0xf2b928, 0, 1.36, 0);
    trim.rotation.z = 0.55;
    body.add(sash, trim);
  } else if (back === 'gitar') {
    const gtr = new THREE.Group();
    gtr.position.set(0.02, 1.42, -td / 2 - 0.1);
    gtr.rotation.z = -0.45;
    gtr.add(
      cyl(0.28, 0.28, 0.12, backColor, 0, -0.22, 0, 10),
      cyl(0.22, 0.22, 0.12, backColor, 0, 0.05, 0, 10),
      cyl(0.09, 0.09, 0.14, 0x24140f, 0, -0.06, -0.01, 8),
      box(0.1, 0.72, 0.06, 0x4a2e1a, 0, 0.48, 0),
      box(0.16, 0.2, 0.07, 0x2d1b10, 0, 0.9, 0),
    );
    gtr.children[0].rotation.x = Math.PI / 2;
    gtr.children[1].rotation.x = Math.PI / 2;
    gtr.children[2].rotation.x = Math.PI / 2;
    gtr.updateMatrixWorld(true);
    body.add(bake(gtr));
  } else if (back === 'papan') {
    const board = new THREE.Group();
    board.position.set(0, 1.42, -td / 2 - 0.09);
    board.rotation.z = -0.32;
    board.add(
      box(0.38, 1.24, 0.07, backColor, 0, 0, 0),
      cone(0.21, 0.36, backColor, 0, 0.8, 0, 4),
      box(0.08, 1.36, 0.085, accent, 0, 0.04, 0),
    );
    board.children[1].scale.set(1, 1, 0.28);
    board.updateMatrixWorld(true);
    body.add(bake(board));
  } else if (back === 'jubah') {
    const tail1 = box(0.22, 0.78, 0.06, backColor, -0.1, 1.42, -td / 2 - 0.1);
    tail1.rotation.x = 0.2;
    const tail2 = box(0.18, 0.64, 0.06, accent, 0.12, 1.48, -td / 2 - 0.12);
    tail2.rotation.x = 0.28;
    body.add(box(0.6, 0.16, 0.56, backColor, 0, 1.81, 0), tail1, tail2);
  } else if (back === 'keranjang') {
    body.add(
      cyl(0.29, 0.21, 0.62, backColor, 0, 1.38, -td / 2 - 0.22, 8),
      cyl(0.3, 0.3, 0.06, accent, 0, 1.66, -td / 2 - 0.22, 8),
      cyl(0.26, 0.26, 0.05, 0x5c3d24, 0, 1.34, -td / 2 - 0.22, 8),
      ball(0.11, 0xb8231a, -0.08, 1.72, -td / 2 - 0.2, 0),
      ball(0.11, 0xd63626, 0.09, 1.73, -td / 2 - 0.24, 0),
      ball(0.1, 0x9c1c16, 0, 1.74, -td / 2 - 0.16, 0),
      box(0.07, 0.64, td + 0.06, 0x5c3d24, -tw * 0.28, 1.42, 0),
      box(0.07, 0.64, td + 0.06, 0x5c3d24, tw * 0.28, 1.42, 0),
    );
  }

  // Aksesoris leher / dada
  if (neck === 'syal') {
    body.add(
      box(tw * 0.72, 0.14, td + 0.12, accent, 0, 1.79, 0.01),
      box(0.16, 0.42, 0.06, accent, -tw * 0.2, 1.54, td / 2 + 0.04),
    );
  } else if (neck === 'kamera') {
    const lens = cyl(0.065, 0.065, 0.09, 0x454952, 0, 1.39, td / 2 + 0.14, 8);
    lens.rotation.x = Math.PI / 2;
    body.add(
      box(0.04, 0.34, 0.03, 0x1e2026, -0.14, 1.62, td / 2 + 0.022),
      box(0.04, 0.34, 0.03, 0x1e2026, 0.14, 1.62, td / 2 + 0.022),
      box(0.28, 0.18, 0.11, 0x22242a, 0, 1.4, td / 2 + 0.06),
      box(0.1, 0.05, 0.09, 0xb8bcc2, 0, 1.51, td / 2 + 0.06),
      lens,
    );
  } else if (neck === 'kalung') {
    body.add(
      box(0.32, 0.05, 0.04, 0xf2b928, 0, 1.72, td / 2 + 0.022),
      box(0.12, 0.12, 0.05, 0xffd23f, 0, 1.62, td / 2 + 0.028),
    );
  } else if (back === 'keranjang') {
    body.add(
      cyl(0.29, 0.21, 0.62, backColor, 0, 1.38, -td / 2 - 0.22, 8),
      cyl(0.3, 0.3, 0.06, 0x7d572a, 0, 1.66, -td / 2 - 0.22, 8),
      cyl(0.26, 0.26, 0.05, 0x7d572a, 0, 1.34, -td / 2 - 0.22, 8),
      ball(0.11, 0xb8231a, -0.08, 1.72, -td / 2 - 0.2, 0),
      ball(0.11, 0xd63626, 0.09, 1.73, -td / 2 - 0.24, 0),
      ball(0.1, 0x9c1c16, 0, 1.74, -td / 2 - 0.16, 0),
      box(0.07, 0.64, td + 0.06, 0x7d572a, -tw * 0.28, 1.44, 0),
      box(0.07, 0.64, td + 0.06, 0x7d572a, tw * 0.28, 1.44, 0),
    );
  }

  // Aksesoris leher & dada
  if (neck === 'syal') {
    body.add(
      box(tw * 0.72, 0.14, td + 0.12, accent, 0, 1.79, 0.01),
      box(0.16, 0.42, 0.06, accent, -tw * 0.2, 1.54, td / 2 + 0.04),
    );
  } else if (neck === 'kamera') {
    const lens = cyl(0.065, 0.065, 0.09, 0x454952, 0, 1.39, td / 2 + 0.14, 8);
    lens.rotation.x = Math.PI / 2;
    body.add(
      box(0.04, 0.34, 0.03, 0x1e2026, -0.14, 1.62, td / 2 + 0.022),
      box(0.04, 0.34, 0.03, 0x1e2026, 0.14, 1.62, td / 2 + 0.022),
      box(0.28, 0.18, 0.11, 0x22242a, 0, 1.4, td / 2 + 0.06),
      box(0.1, 0.05, 0.09, 0xb8bcc2, 0, 1.51, td / 2 + 0.06),
      lens,
    );
  } else if (neck === 'kalung') {
    body.add(
      box(0.32, 0.05, 0.04, 0xf2b928, 0, 1.72, td / 2 + 0.024),
      box(0.12, 0.12, 0.05, 0xffd23f, 0, 1.62, td / 2 + 0.03),
    );
  }

  // Kepala
  const head = new THREE.Group();
  head.position.y = 2.12;
  head.add(
    box(0.56, 0.56, 0.52, skin),
    box(0.08, 0.08, 0.03, 0x17120f, -0.13, 0.04, 0.27),
    box(0.08, 0.08, 0.03, 0x17120f, 0.13, 0.04, 0.27),
  );

  // Rambut (disesuaikan agar tidak menembus helm/kerudung)
  const fullCover = hat === 'helm' || hat === 'helmRetro' || hat === 'kerudung';
  if (!fullCover && hairStyle !== 'gundul') {
    if (hairStyle === 'pendek') {
      head.add(box(0.6, 0.2, 0.56, hair, 0, 0.3, -0.01), box(0.6, 0.42, 0.12, hair, 0, 0.08, -0.26));
    } else if (hairStyle === 'belah') {
      head.add(
        box(0.38, 0.24, 0.58, hair, -0.11, 0.31, 0.01),
        box(0.24, 0.16, 0.56, hair, 0.19, 0.28, -0.01),
        box(0.6, 0.4, 0.12, hair, 0, 0.08, -0.26),
      );
    } else if (hairStyle === 'jabrik') {
      head.add(box(0.6, 0.18, 0.54, hair, 0, 0.28, -0.02), box(0.58, 0.38, 0.12, hair, 0, 0.07, -0.26));
      if (!hat || hat === 'bandana') {
        for (const [sx, sy, sz, rx] of [[-0.16, 0.46, 0.08, 0.2], [0, 0.5, 0.12, 0.15], [0.16, 0.46, 0.08, 0.2], [-0.1, 0.45, -0.12, -0.2], [0.1, 0.45, -0.12, -0.2]]) {
          const sp = cone(0.11, 0.24, hair, sx, sy, sz, 5);
          sp.rotation.x = rx;
          head.add(sp);
        }
      }
    } else if (hairStyle === 'panjang') {
      head.add(
        box(0.62, 0.2, 0.56, hair, 0, 0.3, -0.01),
        box(0.64, 0.84, 0.16, hair, 0, -0.14, -0.28),
        box(0.1, 0.56, 0.2, hair, -0.31, -0.04, -0.04),
        box(0.1, 0.56, 0.2, hair, 0.31, -0.04, -0.04),
      );
    } else if (hairStyle === 'kuncir') {
      const tail = cyl(0.1, 0.14, 0.52, hair, 0, -0.08, -0.42, 7);
      tail.rotation.x = 0.35;
      head.add(
        box(0.6, 0.2, 0.56, hair, 0, 0.3, -0.01),
        box(0.6, 0.42, 0.12, hair, 0, 0.08, -0.26),
        box(0.14, 0.1, 0.12, accent, 0, 0.14, -0.34),
        tail,
      );
    } else if (hairStyle === 'cepol') {
      head.add(
        box(0.6, 0.2, 0.56, hair, 0, 0.3, -0.01),
        box(0.6, 0.42, 0.12, hair, 0, 0.08, -0.26),
        ball(0.22, hair, 0, 0.24, -0.36, 1),
        box(0.36, 0.04, 0.04, 0xf2b928, 0, 0.28, -0.38),
      );
    } else if (hairStyle === 'kribo') {
      head.add(
        ball(0.38, hair, 0, 0.32, -0.04, 1),
        ball(0.26, hair, -0.26, 0.22, -0.06, 1),
        ball(0.26, hair, 0.26, 0.22, -0.06, 1),
        ball(0.28, hair, 0, 0.14, -0.24, 1),
      );
    }
  } else if (fullCover) {
    head.add(box(0.58, 0.16, 0.54, hair, 0, 0.26, -0.02));
  }

  // Kumis & jenggot
  if (facialHair === 'kumis') {
    head.add(box(0.28, 0.055, 0.05, hair, 0, -0.075, 0.28));
  } else if (facialHair === 'jenggot') {
    head.add(box(0.2, 0.14, 0.08, hair, 0, -0.24, 0.24));
  } else if (facialHair === 'brewok') {
    head.add(
      box(0.3, 0.055, 0.05, hair, 0, -0.075, 0.28),
      box(0.46, 0.16, 0.12, hair, 0, -0.23, 0.22),
      box(0.1, 0.26, 0.18, hair, -0.26, -0.14, 0.12),
      box(0.1, 0.26, 0.18, hair, 0.26, -0.14, 0.12),
    );
  }

  // Kacamata
  if (eyewear === 'hitam') {
    head.add(
      box(0.18, 0.12, 0.05, 0x151820, -0.14, 0.05, 0.285),
      box(0.18, 0.12, 0.05, 0x151820, 0.14, 0.05, 0.285),
      box(0.58, 0.035, 0.04, 0x1e222b, 0, 0.08, 0.285),
      box(0.04, 0.035, 0.34, 0x1e222b, -0.29, 0.07, 0.12),
      box(0.04, 0.035, 0.34, 0x1e222b, 0.29, 0.07, 0.12),
    );
  } else if (eyewear === 'bulat') {
    for (const sx of [-0.14, 0.14]) {
      const frame = cyl(0.095, 0.095, 0.04, 0xd9a520, sx, 0.045, 0.28, 8);
      frame.rotation.x = Math.PI / 2;
      const lens = cyl(0.07, 0.07, 0.048, 0xdbeeff, sx, 0.045, 0.282, 8);
      lens.rotation.x = Math.PI / 2;
      head.add(frame, lens);
    }
    head.add(box(0.12, 0.03, 0.04, 0xd9a520, 0, 0.055, 0.285));
  } else if (eyewear === 'sport') {
    head.add(
      box(0.52, 0.13, 0.06, 0x1c78a8, 0, 0.05, 0.285),
      box(0.58, 0.04, 0.07, 0x1d2026, 0, 0.11, 0.285),
      box(0.04, 0.05, 0.32, 0x1d2026, -0.29, 0.08, 0.13),
      box(0.04, 0.05, 0.32, 0x1d2026, 0.29, 0.08, 0.13),
    );
  } else if (eyewear === 'merah') {
    head.add(
      box(0.2, 0.13, 0.04, 0xc8322b, -0.14, 0.045, 0.28),
      box(0.2, 0.13, 0.04, 0xc8322b, 0.14, 0.045, 0.28),
      box(0.14, 0.08, 0.05, 0xe8f4ff, -0.14, 0.045, 0.283),
      box(0.14, 0.08, 0.05, 0xe8f4ff, 0.14, 0.045, 0.283),
      box(0.1, 0.03, 0.04, 0xc8322b, 0, 0.06, 0.283),
    );
  }

  // Penutup kepala / topi
  if (hat === 'peci') head.add(cyl(0.31, 0.33, 0.26, hatColor ?? 0x15151c, 0, 0.5, 0, 10));
  if (hat === 'caping') head.add(cone(0.82, 0.42, hatColor ?? 0xd8b56a, 0, 0.56, 0, 14));
  if (hat === 'helm') {
    head.add(
      ball(0.42, hatColor ?? 0x2563c9, 0, 0.26, -0.03),
      box(0.6, 0.06, 0.2, 0x16202e, 0, 0.26, 0.34),
      box(0.12, 0.24, 0.72, 0xf6ead0, 0, 0.45, -0.04),
    );
  }
  if (hat === 'helmRetro') {
    const gl = cyl(0.1, 0.1, 0.08, 0x22242a, -0.14, 0.36, 0.36, 8);
    const gr = cyl(0.1, 0.1, 0.08, 0x22242a, 0.14, 0.36, 0.36, 8);
    const ll = cyl(0.075, 0.075, 0.09, 0xd8a832, -0.14, 0.36, 0.365, 8);
    const lr = cyl(0.075, 0.075, 0.09, 0xd8a832, 0.14, 0.36, 0.365, 8);
    gl.rotation.x = gr.rotation.x = ll.rotation.x = lr.rotation.x = Math.PI / 2;
    head.add(
      ball(0.41, hatColor ?? 0xd8c59e, 0, 0.27, -0.02),
      cyl(0.4, 0.41, 0.07, 0x3a261a, 0, 0.21, -0.02, 10),
      gl, gr, ll, lr,
    );
  }
  if (hat === 'kerudung') {
    const kc = hatColor ?? 0x7a2f6b;
    head.add(
      box(0.68, 0.68, 0.42, kc, 0, 0.05, -0.14),
      box(0.66, 0.2, 0.62, kc, 0, 0.34, 0),
      box(0.68, 0.2, 0.44, kc, 0, -0.32, 0.02),
    );
  }
  if (hat === 'siger') {
    const sc = hatColor ?? 0xf2b928;
    head.add(box(0.74, 0.16, 0.4, sc, 0, 0.38, 0));
    for (let i = -4; i <= 4; i++)
      head.add(cone(0.07, 0.3 - Math.abs(i) * 0.015, 0xffd23f, i * 0.1, 0.58 + Math.abs(i) * 0.025, 0, 4));
  }
  if (hat === 'topi') {
    const tc = hatColor ?? 0xb8231a;
    head.add(
      cyl(0.31, 0.35, 0.22, tc, 0, 0.44, -0.02, 10),
      box(0.48, 0.05, 0.34, tc, 0, 0.34, 0.31),
      box(0.1, 0.04, 0.1, accent, 0, 0.56, -0.02),
    );
  }
  if (hat === 'rimba') {
    const rc = hatColor ?? 0x4a6b3a;
    head.add(
      cyl(0.28, 0.33, 0.24, rc, 0, 0.47, 0, 10),
      cyl(0.6, 0.64, 0.05, rc, 0, 0.35, 0, 12),
      cyl(0.34, 0.34, 0.06, 0xd9a520, 0, 0.39, 0, 10),
    );
  }
  if (hat === 'iket') {
    const ic = hatColor ?? 0x5a1420;
    head.add(
      cyl(0.31, 0.34, 0.28, ic, 0, 0.5, 0, 10),
      cyl(0.345, 0.345, 0.06, 0xf2b928, 0, 0.42, 0, 10),
      cyl(0.325, 0.325, 0.05, 0xffd23f, 0, 0.58, 0, 10),
      cone(0.1, 0.16, 0xffd23f, 0, 0.54, 0.32, 4),
    );
  }
  if (hat === 'bandana') {
    const bc = hatColor ?? 0xd9412f;
    const knot1 = box(0.08, 0.24, 0.04, bc, -0.08, 0.12, -0.32);
    knot1.rotation.z = -0.35;
    const knot2 = box(0.08, 0.2, 0.04, bc, 0.08, 0.14, -0.32);
    knot2.rotation.z = 0.35;
    head.add(box(0.62, 0.13, 0.58, bc, 0, 0.23, 0), knot1, knot2);
  }

  body.add(head);
  [...legs, ...arms, head, body].forEach(flatten);
  const mouth = box(0.2, 0.05, 0.03, 0x5a241c, 0, -0.14, 0.275);
  head.add(mouth);
  root.scale.setScalar(scale * HUMAN);
  root.userData = { legs, arms, body, head, mouth, phase: Math.random() * 6 };
  return root;
}

// Payung dipegang tangan kanan, digantung pada tubuh orang (satuan model).
export function umbrella(color = 0xb8231a) {
  const g = new THREE.Group();
  g.add(cone(1.15, 0.42, color, 0, 3.12, 0.05, 10), cyl(0.04, 0.04, 1.5, 0x2a2b30, 0, 2.3, 0.18, 5), ball(0.07, 0x2a2b30, 0, 3.38, 0.05, 0));
  g.position.x = 0.34;
  return bake(g);
}

// Jas hujan ponco untuk pengendara.
export function poncho(color = 0x1f5c8a) {
  const g = new THREE.Group();
  g.add(cyl(0.3, 0.78, 1.15, color, 0, 1.36, -0.03, 10), cone(0.42, 0.34, color, 0, 2.5, -0.03, 10));
  return bake(g);
}

export function animatePerson(p, dt, speed) {
  const u = p.userData;
  u.phase += dt * (speed > 0.2 ? 4 + speed * 0.75 : 2);
  const swing = speed > 0.2 ? Math.min(1, 0.25 + speed / 12) : 0;
  const s = Math.sin(u.phase);
  u.legs[0].rotation.x = s * swing;
  u.legs[1].rotation.x = -s * swing;
  u.arms[0].rotation.x = -s * swing * 0.85;
  u.arms[1].rotation.x = s * swing * 0.85;
  u.body.position.y = swing ? Math.abs(Math.cos(u.phase)) * 0.09 : Math.sin(u.phase) * 0.015;
}

// level 0..1 dari kerasnya suara: mulut buka, kepala mengangguk, tangan ikut bicara.
export function talkPerson(p, level, time) {
  const u = p.userData;
  u.mouth.scale.y = 0.05 + level * 0.2;
  u.mouth.scale.x = 0.2 - level * 0.04;
  u.head.rotation.x = Math.sin(time * 7) * 0.05 * level;
  if (level > 0) u.arms[1].rotation.x = -0.35 - level * 0.45 + Math.sin(time * 5) * 0.15;
}

export function sit(p) {
  const u = p.userData;
  u.legs.forEach((l) => (l.rotation.x = -1.45));
  u.arms.forEach((a) => (a.rotation.x = -1.15));
  u.body.position.y = 0;
}

// ---------- Kendaraan ----------
export function motorbike(color = 0xc8322b, { accent = 0x1d1d22, seatColor = null, extra = 'standar' } = {}) {
  const g = new THREE.Group();
  const wheels = [-0.95, 0.95].map((z) => {
    const w = new THREE.Group();
    const tire = cyl(0.48, 0.48, 0.22, 0x1b1b1f, 0, 0, 0, 12);
    tire.rotation.z = Math.PI / 2;
    w.add(tire, box(0.25, 0.62, 0.1, 0xb8bcc2), box(0.25, 0.1, 0.62, 0xb8bcc2));
    w.position.set(0, 0.48, z);
    g.add(w);
    return w;
  });
  g.add(
    box(0.42, 0.5, 1.3, color, 0, 0.86, -0.1),
    box(0.45, 0.1, 1.16, accent, 0, 0.86, -0.12),
    box(0.36, 0.16, 1.0, seatColor ?? accent, 0, 1.17, -0.4),
    box(0.5, 0.9, 0.22, color, 0, 1.05, 0.68),
    box(0.52, 0.12, 0.24, accent, 0, 1.15, 0.68),
    box(0.3, 0.3, 0.6, 0x565a61, 0, 0.55, 0),
    box(1.05, 0.1, 0.1, 0x2a2b30, 0, 1.62, 0.72),
    box(0.26, 0.22, 0.12, 0xfff2b0, 0, 1.38, 0.84),
    box(0.5, 0.08, 0.5, 0x2a2b30, 0, 1.02, -1.15),
  );
  if (extra === 'boks' || extra === 'lengkap') {
    g.add(
      box(0.56, 0.44, 0.52, 0x24262c, 0, 1.28, -1.18),
      box(0.58, 0.09, 0.54, accent, 0, 1.46, -1.18),
      box(0.34, 0.08, 0.05, 0xd92626, 0, 1.24, -1.45),
    );
  }
  if (extra === 'keranjang' || extra === 'lengkap') {
    g.add(
      box(0.46, 0.34, 0.34, 0x3a3d45, 0, 1.2, 0.98),
      box(0.4, 0.28, 0.28, 0xd8b56a, 0, 1.24, 0.98),
      box(0.48, 0.06, 0.36, accent, 0, 1.36, 0.98),
    );
  }
  if (extra === 'windshield' || extra === 'lengkap') {
    const shield = box(0.62, 0.5, 0.05, 0x8bc2dc, 0, 1.88, 0.8);
    shield.rotation.x = -0.25;
    g.add(
      shield,
      box(0.64, 0.06, 0.07, accent, 0, 1.65, 0.84),
      cyl(0.025, 0.025, 0.26, 0x2a2b30, -0.44, 1.76, 0.72, 5),
      cyl(0.025, 0.025, 0.26, 0x2a2b30, 0.44, 1.76, 0.72, 5),
      box(0.18, 0.11, 0.05, 0x2a2b30, -0.48, 1.9, 0.72),
      box(0.18, 0.11, 0.05, 0x2a2b30, 0.48, 1.9, 0.72),
    );
  }
  if (extra === 'bendera' || extra === 'lengkap') {
    g.add(
      cyl(0.02, 0.02, 0.95, 0xd8dce0, -0.24, 1.86, -1.36, 5),
      box(0.04, 0.13, 0.36, 0xd92626, -0.24, 2.26, -1.53),
      box(0.04, 0.12, 0.36, 0xf6f6f4, -0.24, 2.13, -1.53),
    );
  }
  wheels.forEach(flatten);
  flatten(g);
  g.userData.wheels = wheels;
  g.scale.setScalar(HUMAN); // panjang motor bebek sekitar 1,95 m
  return g;
}

export function angkot(color = 0xf0a92a) {
  const g = new THREE.Group();
  g.add(
    box(2.3, 1.1, 4.4, color, 0, 1.15, 0),
    box(2.2, 0.9, 3.5, 0x1f3344, 0, 2.12, -0.2),
    box(2.34, 0.22, 3.7, color, 0, 2.66, -0.2),
    box(2.36, 0.16, 4.42, 0xffffff, 0, 1.3, 0),
    box(0.4, 0.25, 0.1, 0xfff2b0, -0.7, 1.05, 2.23),
    box(0.4, 0.25, 0.1, 0xfff2b0, 0.7, 1.05, 2.23),
  );
  for (const x of [-1.1, 1.1])
    for (const z of [-1.35, 1.35]) {
      const w = cyl(0.55, 0.55, 0.35, 0x18181b, x, 0.55, z, 10);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    }
  g.scale.set(0.76, 0.72, 0.95); // minibus 1,75 x 2 x 4,2 m
  return bake(g);
}

export function boat(color = 0x1f7a8c) {
  const hull = new THREE.Group();
  const nose = cone(1.0, 1.8, color, 0, 0.45, 3.1, 4);
  nose.rotation.set(Math.PI / 2, Math.PI / 4, 0);
  nose.scale.set(1, 1, 0.55);
  hull.add(
    box(1.5, 0.55, 4.6, color, 0, 0.35, 0), nose,
    box(1.7, 0.16, 4.7, 0xf6f1e0, 0, 0.68, 0),
    box(1.2, 0.1, 4.1, 0x8a5a34, 0, 0.74, 0),
    box(0.16, 0.16, 4.4, 0xd9412f, -2.2, 0.2, 0), box(0.16, 0.16, 4.4, 0xd9412f, 2.2, 0.2, 0),
    box(4.4, 0.12, 0.16, 0xe9dfc4, 0, 0.55, 1.3), box(4.4, 0.12, 0.16, 0xe9dfc4, 0, 0.55, -1.3),
    box(0.5, 0.7, 0.5, 0x33363d, 0, 0.95, -2.3),
  );
  hull.scale.setScalar(0.9);
  return bake(hull);
}

// ---------- Hewan ----------
export function elephant(scale = 1) {
  const g = new THREE.Group();
  const grey = 0x7d7a78, dark = 0x65625f;
  const legs = [];
  for (const x of [-0.75, 0.75])
    for (const z of [-1.05, 1.05]) {
      const p = new THREE.Group();
      p.position.set(x, 1.7, z);
      p.add(cyl(0.36, 0.4, 1.7, dark, 0, -0.85, 0));
      g.add(p);
      legs.push(p);
    }
  const body = ball(1.65, grey, 0, 2.5, 0, 1);
  body.scale.set(1, 0.92, 1.35);
  const head = new THREE.Group();
  head.position.set(0, 3.05, 2.2);
  head.add(ball(1.0, grey));
  for (const s of [-1, 1]) {
    const ear = ball(0.72, dark, s * 1.0, 0.05, -0.2);
    ear.scale.set(0.2, 1.1, 0.95);
    const tusk = cone(0.1, 0.8, 0xf3ead2, s * 0.38, -0.7, 0.8, 6);
    tusk.rotation.x = 2.2;
    head.add(ear, tusk, box(0.14, 0.14, 0.08, 0x111111, s * 0.45, 0.2, 0.87));
  }
  const trunk = new THREE.Group();
  trunk.position.set(0, -0.2, 0.85);
  trunk.add(cyl(0.24, 0.32, 1.0, grey, 0, -0.4, 0.1), cyl(0.16, 0.24, 0.9, grey, 0, -1.2, 0.2));
  head.add(trunk);
  g.add(body, head, cyl(0.06, 0.1, 1.2, dark, 0, 2.2, -2.3));
  [...legs, trunk, head, g].forEach(flatten);
  g.scale.setScalar(scale * 0.75); // gajah sumatra dewasa sekitar 2,8 m
  g.userData = { legs, trunk, phase: Math.random() * 6 };
  return g;
}
export function animateElephant(e, dt, speed) {
  const u = e.userData;
  u.phase += dt * (speed > 0.2 ? 6 : 1.5);
  const a = speed > 0.2 ? 0.45 : 0;
  u.legs.forEach((l, i) => (l.rotation.x = Math.sin(u.phase + (i === 1 || i === 2 ? Math.PI : 0)) * a));
  u.trunk.rotation.z = Math.sin(u.phase * 0.7) * 0.16;
}

export function chicken() {
  const out = bake(group(
    box(0.42, 0.4, 0.6, 0xf4ede0, 0, 0.45, 0),
    box(0.28, 0.3, 0.26, 0xf4ede0, 0, 0.78, 0.32),
    box(0.06, 0.16, 0.2, 0xd8342a, 0, 0.99, 0.32),
    box(0.12, 0.08, 0.16, 0xf2a01f, 0, 0.76, 0.52),
    box(0.12, 0.34, 0.2, 0xb5541f, 0, 0.66, -0.34),
    box(0.06, 0.28, 0.06, 0xf2a01f, -0.12, 0.14, 0),
    box(0.06, 0.28, 0.06, 0xf2a01f, 0.12, 0.14, 0),
  ));
  out.scale.setScalar(0.52);
  return out;
}

export function dolphin() {
  const g = new THREE.Group();
  const body = ball(0.8, 0x6f93ad);
  body.scale.set(0.6, 0.65, 2.2);
  const fin = cone(0.34, 0.9, 0x577a94, 0, 0.7, -0.1, 4);
  fin.rotation.x = -0.5;
  const nose = cone(0.22, 0.8, 0x8fb0c6, 0, -0.05, 1.95, 6);
  nose.rotation.x = Math.PI / 2;
  g.add(body, fin, nose, box(1.5, 0.08, 0.4, 0x577a94, 0, -0.05, -1.8));
  return bake(g);
}

function wheelsFor(g, xs, zs, r = 0.65) {
  for (const x of xs)
    for (const z of zs) {
      const w = cyl(r, r, 0.45, 0x18181b, x, r, z, 10);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    }
}

// Truk muatan berlebih (ODOL), pemandangan akrab di lintas Lampung.
export function truck(cargo = 'singkong', color = 0xe0a81c) {
  const g = new THREE.Group();
  g.add(
    box(2.7, 1.9, 1.9, color, 0, 2.0, 3.0),
    box(2.5, 0.8, 0.1, 0x1f3344, 0, 2.4, 3.97),
    box(2.7, 0.4, 7.8, 0x2a2b30, 0, 1.0, 0),
    box(2.9, 1.5, 5.6, 0x2f6b4a, 0, 1.95, -1.1),
    box(2.94, 0.2, 5.64, 0xd9412f, 0, 2.5, -1.1),
    box(0.4, 0.28, 0.1, 0xfff2b0, -0.85, 1.35, 3.97),
    box(0.4, 0.28, 0.1, 0xfff2b0, 0.85, 1.35, 3.97),
    box(0.35, 0.25, 0.1, 0xff3322, -1.1, 1.2, -3.93),
    box(0.35, 0.25, 0.1, 0xff3322, 1.1, 1.2, -3.93),
    box(2.4, 0.55, 0.1, 0xf4f1e6, 0, 1.55, -3.94),
  );
  if (cargo === 'tebu') {
    for (let i = 0; i < 26; i++) {
      const stalk = box(0.2, 0.2, 6.2 + (i % 3) * 0.5, i % 3 ? 0x9a8f3c : 0x7a8a34, -1.4 + (i % 7) * 0.47, 2.9 + Math.floor(i / 7) * 0.4, -1.2 - (i % 4) * 0.15);
      stalk.rotation.y = ((i % 5) - 2) * 0.03;
      g.add(stalk);
    }
  } else {
    // Karung singkong menjulang jauh di atas bak.
    for (let i = 0; i < 24; i++) {
      const row = Math.floor(i / 9);
      const sack = ball(0.74, i % 3 ? 0xd9c9a0 : 0xbfae84, -0.85 + (i % 3) * 0.85 + (row % 2) * 0.2, 3.0 + row * 0.82, 0.75 - Math.floor((i % 9) / 3) * 1.75 - row * 0.2, 0);
      sack.scale.set(1, 0.72, 1.2);
      g.add(sack);
    }
  }
  wheelsFor(g, [-1.35, 1.35], [3.0, -1.3, -2.8]);
  g.scale.set(0.88, 0.8, 1);
  return bake(g);
}

export function bus(color = 0x2f6bc4) {
  const g = new THREE.Group();
  g.add(
    box(2.8, 1.4, 8.6, color, 0, 1.6, 0),
    box(2.74, 1.1, 8.3, 0x1f3344, 0, 2.85, 0),
    box(2.82, 0.3, 8.6, 0xf2f2f2, 0, 3.55, 0),
    box(2.84, 0.22, 8.62, 0xf2b928, 0, 2.0, 0),
    box(0.45, 0.28, 0.1, 0xfff2b0, -0.9, 1.35, 4.33),
    box(0.45, 0.28, 0.1, 0xfff2b0, 0.9, 1.35, 4.33),
  );
  for (let z = -3.2; z <= 3.2; z += 1.6) g.add(box(2.8, 1.1, 0.16, color, 0, 2.85, z));
  wheelsFor(g, [-1.35, 1.35], [2.8, -2.8]);
  g.scale.set(0.9, 0.88, 1.15);
  return bake(g);
}

export function cow(color = 0xb98a5a) {
  const g = new THREE.Group();
  g.add(
    box(1.0, 1.0, 2.1, color, 0, 1.35, 0),
    box(0.6, 0.65, 0.75, color, 0, 1.85, 1.3),
    box(0.45, 0.3, 0.25, 0x6a4a36, 0, 1.65, 1.76),
    box(0.1, 0.35, 0.1, 0xe8dcc0, -0.28, 2.32, 1.25),
    box(0.1, 0.35, 0.1, 0xe8dcc0, 0.28, 2.32, 1.25),
    box(0.1, 0.9, 0.1, 0x5a4030, 0, 1.25, -1.12),
    box(0.7, 0.3, 0.5, 0xf0e6d0, 0, 0.9, -0.2),
  );
  for (const x of [-0.34, 0.34]) for (const z of [-0.75, 0.75]) g.add(box(0.26, 0.95, 0.26, color, x, 0.48, z));
  return bake(g);
}
