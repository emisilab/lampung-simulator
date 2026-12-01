// Aturan lalu lintas mode Jelajah (kendaraan berjalan di lajur kiri). Murni angka, bisa dites.

// Jarak garis tengah kendaraan dari garis tengah jalan: badan tidak melewati garis tengah.
export const lajur = (half, halfW) => Math.max(halfW + 0.45, half * 0.5);

// Laju kendaraan lain bila ada pemain di depannya. depan = jarak dari moncong (m), samping = celah dari bodi (m).
export function lajuAman(laju, depan, samping) {
  if (depan < -1 || depan > 18 || samping > 0.8) return laju;
  return depan < 3 ? 0 : laju * ((depan - 3) / 15);
}

// Kondisi motor yang hilang (%) dari satu benturan. keras kira-kira laju benturan dalam m/s.
// Untuk lubang, keras = laju motor; di bawah ±40 km/jam tidak merusak.
export const rugiBentur = (keras, lubang = false) => (keras < 3 ? 0 : Math.min(30, Math.max(0, Math.round(lubang ? (keras - 10) * 0.35 : keras * 1.1))));

// ---------- Belok di tikungan dan simpang ----------
// Sebuah "potong" adalah satu ruas lurus yang dilalui searah: { road, k, dir }.
export function ujung(roads, { road, k, dir }) {
  const p = roads[road].pts, a = dir > 0 ? k : k + 2, b = dir > 0 ? k + 2 : k;
  const dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], len = Math.hypot(dx, dz) || 1;
  return { ax: p[a], az: p[a + 1], bx: p[b], bz: p[b + 1], len, yaw: Math.atan2(dx, dz) };
}

export const selisihSudut = (ke, dari) => Math.atan2(Math.sin(ke - dari), Math.cos(ke - dari));

// Semua potong yang berawal di ujung potong sekarang (koordinat jalan berupa meter bulat).
export function sambungan(peta, potong, petak = 500) {
  const { bx, bz } = ujung(peta.roads, potong), hasil = [];
  for (const [id, k] of peta.segments(Math.floor(bx / petak), Math.floor(bz / petak))) {
    if (id === potong.road && k === potong.k) continue;
    const p = peta.roads[id].pts;
    if (p[k] === bx && p[k + 1] === bz) hasil.push({ road: id, k, dir: 1 });
    if (p[k + 2] === bx && p[k + 3] === bz) hasil.push({ road: id, k, dir: -1 });
  }
  return hasil;
}

// Pilih arah di simpang: kebanyakan terus, sebagian belok. Tidak putar balik, dan tidak masuk
// jalan yang terlalu kecil untuk kendaraannya (paling = kelas terkecil yang boleh).
export function pilihArah(roads, potong, pilihan, paling, r) {
  const yaw = ujung(roads, potong).yaw;
  const boleh = [];
  for (const p of pilihan) {
    const cls = roads[p.road].cls;
    if (cls < 1 || cls > paling) continue;
    const belok = Math.abs(selisihSudut(ujung(roads, p).yaw, yaw));
    if (belok > 2.6) continue;
    boleh.push([p, belok < 0.45 ? (p.road === potong.road ? 5 : 2.5) : 1]);
  }
  let sisa = r * boleh.reduce((n, [, w]) => n + w, 0);
  for (const [p, w] of boleh) if ((sisa -= w) <= 0) return p;
  return boleh.at(-1)?.[0] || null;
}

// Titik di lajur sejauh u meter dari awal potong (lajur kiri: geser `geser` meter dari garis tengah).
const diLajur = (s, u, geser) => {
  const t = u / s.len;
  return [s.ax + (s.bx - s.ax) * t + Math.cos(s.yaw) * geser, s.az + (s.bz - s.az) * t - Math.sin(s.yaw) * geser];
};
const jariBelok = (a, b) => Math.min(7, a.len / 2, b.len / 2);

// Lengkungan dari potong `a` ke potong `b`; t = 0..1 (0.5 tepat di simpul).
function lengkung(a, geserA, b, geserB, t) {
  const R = jariBelok(a, b);
  const p0 = diLajur(a, a.len - R, geserA), p2 = diLajur(b, R, geserB);
  // Titik kendali: perpotongan kedua garis lajur; kalau hampir sejajar, rata-rata titik sudutnya.
  const s1 = diLajur(a, a.len, geserA), s2 = diLajur(b, 0, geserB);
  let c = [(s1[0] + s2[0]) / 2, (s1[1] + s2[1]) / 2];
  const ux = Math.sin(a.yaw), uz = Math.cos(a.yaw), vx = Math.sin(b.yaw), vz = Math.cos(b.yaw);
  const silang = ux * vz - uz * vx;
  if (Math.abs(silang) > 0.2) {
    const jauh = ((p2[0] - p0[0]) * vz - (p2[1] - p0[1]) * vx) / silang;
    const x = p0[0] + ux * jauh, z = p0[1] + uz * jauh;
    if (Math.hypot(x - a.bx, z - a.bz) <= R + Math.abs(geserA) + Math.abs(geserB)) c = [x, z];
  }
  const q = 1 - t;
  const x = q * q * p0[0] + 2 * q * t * c[0] + t * t * p2[0], z = q * q * p0[1] + 2 * q * t * c[1] + t * t * p2[1];
  const dx = q * (c[0] - p0[0]) + t * (p2[0] - c[0]), dz = q * (c[1] - p0[1]) + t * (p2[1] - c[1]);
  return { x, z, yaw: Math.hypot(dx, dz) > 1e-6 ? Math.atan2(dx, dz) : t < 0.5 ? a.yaw : b.yaw };
}

// Posisi dan arah badan kendaraan sejauh u meter pada potong `kini`. Dekat simpul, jalurnya
// melengkung dari `lalu` ke `kini` atau dari `kini` ke `depan`, jadi tidak patah atau melompat.
export function posisiJalur({ lalu = null, kini, depan = null, geserLalu = 0, geser, geserDepan = 0, u }) {
  if (depan) {
    const R = jariBelok(kini, depan);
    if (R > 0.3 && kini.len - u < R) return lengkung(kini, geser, depan, geserDepan, (R - (kini.len - u)) / (2 * R));
  }
  if (lalu) {
    const R = jariBelok(lalu, kini);
    if (R > 0.3 && u < R) return lengkung(lalu, geserLalu, kini, geser, 0.5 + u / (2 * R));
  }
  const [x, z] = diLajur(kini, u, geser);
  return { x, z, yaw: kini.yaw };
}
