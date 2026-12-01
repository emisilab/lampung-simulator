// Tapak bangunan berbentuk persegi panjang. Murni geometri, bisa dites tanpa grafis.
// Koordinat lokal: +z = bagian depan (menghadap jalan), diputar sebesar yaw seperti rotation.y di three.js.

// kotak = [x0, x1, z0, z1] (meter, lokal), skala dan pad (jarak tambahan ke semua sisi) opsional.
export function sudutTapak([x0, x1, z0, z1], cx, cz, yaw, skala = 1, pad = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const X0 = x0 * skala - pad, X1 = x1 * skala + pad, Z0 = z0 * skala - pad, Z1 = z1 * skala + pad;
  return [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]].map(([lx, lz]) => [cx + lx * c + lz * s, cz - lx * s + lz * c]);
}

// Sudut, titik tengah tiap sisi, dan pusat: titik uji kedekatan ke jalan.
export function titikUji(sudut) {
  const out = sudut.map((p) => [p[0], p[1]]);
  for (let i = 0; i < 4; i++) {
    const a = sudut[i], b = sudut[(i + 1) % 4];
    out.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  }
  out.push([(sudut[0][0] + sudut[2][0]) / 2, (sudut[0][1] + sudut[2][1]) / 2]);
  return out;
}

// Dua persegi panjang (empat sudut berurutan) saling menimpa? Uji sumbu pemisah.
export function bertumpuk(a, b) {
  for (const poly of [a, b])
    for (let i = 0; i < 4; i++) {
      const p = poly[i], q = poly[(i + 1) % 4];
      const nx = p[1] - q[1], nz = q[0] - p[0];
      let minA = Infinity, maxA = -Infinity, minB = Infinity, maxB = -Infinity;
      for (const [x, z] of a) {
        const d = x * nx + z * nz;
        minA = Math.min(minA, d);
        maxA = Math.max(maxA, d);
      }
      for (const [x, z] of b) {
        const d = x * nx + z * nz;
        minB = Math.min(minB, d);
        maxB = Math.max(maxB, d);
      }
      if (maxA < minB || maxB < minA) return false;
    }
  return true;
}

export function semuaDi(sudut, x0, x1, z0, z1) {
  return sudut.every(([x, z]) => x >= x0 && x < x1 && z >= z0 && z < z1);
}

// Titik (dengan jari-jari r) berada di dalam tapak? Tapak disimpan sebagai { cx, cz, yaw, kotak (sudah berskala) }.
export function didalamTapak(t, x, z, r = 0) {
  const dx = x - t.cx, dz = z - t.cz, c = t.c ?? Math.cos(t.yaw), s = t.s ?? Math.sin(t.yaw);
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  const [x0, x1, z0, z1] = t.kotak;
  return lx >= x0 - r && lx <= x1 + r && lz >= z0 - r && lz <= z1 + r;
}

// Jarak garis depan bangunan dari tepi aspal (m) menurut kelas jalan: jalan besar punya halaman lebih lega.
export const JARAK_DEPAN = [0, 5, 4.5, 3.6, 3.2, 3, 1.5, 3];
