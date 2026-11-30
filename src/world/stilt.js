// Denah rumah panggung Lampung yang bisa dinaiki. Murni data, bisa dites tanpa grafis.
// Koordinat lokal dalam meter: depan rumah = +Z, tinggi diukur dari tanah di titik tengah rumah.
//
//   z = -2.6  dinding belakang
//   z =  2.0  dinding depan (pintu di tengah)
//   z =  3.3  tepi serambi, tangga turun ke z = 5.7
export const STILT = {
  floor: 1.9, // tinggi lantai dari tanah
  half: 3.6, // setengah lebar rumah
  back: -2.6,
  front: 2.0,
  porchEnd: 3.3,
  stairEnd: 5.7,
  stairHalf: 0.9, // setengah lebar tangga
  doorHalf: 0.6, // setengah lebar bukaan pintu
  doorHeight: 1.95,
  wallHeight: 2.6,
  stepUp: 0.5, // selisih tinggi yang masih dianggap "sudah di atas"
};

const S = STILT;

// Ubah titik dunia menjadi titik lokal rumah.
export function toLocal(it, x, z) {
  const c = Math.cos(it.rot), s = Math.sin(it.rot), dx = x - it.x, dz = z - it.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export const isStilt = (type) => type.startsWith('panggung');

// Permukaan yang bisa diinjak di titik lokal (lx, lz), dalam tinggi relatif terhadap tanah rumah.
// py = tinggi relatif kaki saat ini. Orang yang berjalan di bawah kolong tidak ikut naik ke lantai.
export function stiltSurface(lx, lz, py) {
  let h = null;
  if (Math.abs(lx) <= S.half && lz >= S.back && lz <= S.porchEnd) h = S.floor;
  else if (Math.abs(lx) <= S.stairHalf && lz > S.porchEnd && lz <= S.stairEnd + 1.5) h = S.floor * (1 - (lz - S.porchEnd) / (S.stairEnd - S.porchEnd));
  if (h == null || h < 0.02) return null;
  return py >= h - S.stepUp ? h : null;
}

// Apakah titik ini di dalam ruangan (di antara dinding) pada lantai rumah?
export function insideRoom(lx, lz, py) {
  return py >= S.floor - S.stepUp && Math.abs(lx) < S.half - 0.15 && lz > S.back + 0.15 && lz < S.front - 0.1;
}

// Lingkaran padat [dx, dz, r, bawah, atas]; bawah/atas = rentang tinggi kaki (relatif) tempat benda ini berlaku.
export function stiltSolids() {
  const out = [];
  const under = S.floor - 0.6; // di bawah ini orang berjalan di kolong
  // Tiang kolong: hanya menghalangi yang berjalan di tanah.
  for (const x of [-3.3, 0, 3.3]) for (const z of [-2.2, 0, 2.2, 3.0]) out.push([x, z, 0.22, null, under]);
  const wall = (x0, z0, x1, z1, skip) => {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.4));
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n;
      if (!skip?.(x, z)) out.push([x, z, 0.2, under, null]);
    }
  };
  const gap = S.doorHalf + 0.4; // celah pintu + ruang tubuh
  wall(-S.half, S.back, S.half, S.back); // belakang
  wall(-S.half, S.back, -S.half, S.front); // kiri
  wall(S.half, S.back, S.half, S.front); // kanan
  wall(-S.half, S.front, S.half, S.front, (x) => Math.abs(x) < gap); // depan, ada celah pintu
  // Pagar serambi: samping dan tepi depan (kecuali bukaan tangga).
  wall(-S.half, S.front, -S.half, S.porchEnd);
  wall(S.half, S.front, S.half, S.porchEnd);
  wall(-S.half, S.porchEnd, S.half, S.porchEnd, (x) => Math.abs(x) < S.stairHalf + 0.1);
  // Pegangan tangga: berlaku untuk siapa saja supaya tidak bisa menyelip dari samping.
  for (let z = S.porchEnd + 0.3; z < S.stairEnd; z += 0.5) for (const x of [-S.stairHalf - 0.08, S.stairHalf + 0.08]) out.push([x, z, 0.14, null, null]);
  return out;
}

// Penghalang pintu saat daun pintu tertutup.
export function doorSolids() {
  const out = [];
  for (let x = -gapHalf(); x <= gapHalf() + 1e-6; x += 0.3) out.push([x, S.front, 0.2, S.floor - 0.6, null]);
  return out;
}
function gapHalf() {
  return S.doorHalf + 0.4;
}

// Tempat di dalam rumah (lokal) untuk penghuni.
export const STILT_SPOTS = {
  sit: [-1.6, -0.5], // duduk di tikar
  sleep: [2.2, -1.6], // kasur
  cook: [-2.5, -1.9], // dapur
  door: [0, 1.5], // di balik pintu
  porch: [2.2, 2.7], // serambi
};
