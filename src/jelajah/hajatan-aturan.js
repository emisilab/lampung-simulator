// Aturan murni hajatan di peta 1:1: daerahnya sama dengan mode cerita, tapaknya dicari di tepi jalan asli.
import { HAJATAN_CANDIDATES, selectDailyHajatans } from '../game/hajatan-rules.js';
import { LOKASI, DERMAGA } from './cerita-aturan.js';
import { KELAS, TEMPAT } from './aturan.js';
import { project } from './proyeksi.js';

const JARAK_DARI_PUSAT = 350; // meter, supaya tenda ada di pinggiran daerahnya
export const SETENGAH_TAPAK = { x: 4.5, z: 5.4 };

// Titik pusat tiap daerah kandidat. Yang "Pinggiran Bandar Lampung" berada dekat tempat mulai.
export function pusatHajatan(id) {
  if (id === 'balam') {
    const t = TEMPAT.find((k) => k.id === 'adipura');
    return project(t.lon, t.lat);
  }
  const asal = LOKASI[id] || (DERMAGA[id] && [DERMAGA[id].lon, DERMAGA[id].lat]);
  return asal ? project(...asal) : null;
}

// Di peta 1:1 daerahnya berjauhan puluhan kilometer, jadi hajatan dekat tempat mulai selalu ada.
export function hajatanHarian(hari, benih) {
  const daftar = selectDailyHajatans(hari, benih, 4);
  if (daftar.some((d) => d.id === 'balam')) return daftar;
  const dekat = HAJATAN_CANDIDATES.find((c) => c.id === 'balam');
  return [{ ...daftar[0], id: dekat.id, area: dekat.area, label: dekat.label }, ...daftar.slice(1)];
}

// Titik acuan yang berada di jalan kampung: beberapa koordinat daerah jatuh di lahan tanpa jalan.
export function jangkarHajatan(peta, id) {
  const pusat = pusatHajatan(id);
  return pusat && (peta.nearest(pusat.x, pusat.z, 3000, (c) => c >= 3 && c <= 6) || pusat);
}

// Tapak tenda: di samping jalan kabupaten sampai jalan lingkungan, tidak menutup jalan, tidak di air,
// dan cukup datar. Pintu tenda (+z) menghadap jalan. `tinggi(x, z)` = tinggi permukaan.
export function cariTapak(peta, tinggi, id) {
  const pusat = jangkarHajatan(peta, id), calon = HAJATAN_CANDIDATES.find((c) => c.id === id);
  if (!pusat || !calon) return null;
  const arah = Math.atan2(calon.offset[1], calon.offset[0]);
  const tx = pusat.x + Math.cos(arah) * JARAK_DARI_PUSAT, tz = pusat.z + Math.sin(arah) * JARAK_DARI_PUSAT;
  const bebasJalan = (x, z, sela) => {
    const dekat = peta.nearest(x, z, 20);
    return !dekat || dekat.d >= KELAS[dekat.cls].half + sela;
  };
  for (let k = 0; k < 600; k++) {
    const a = k * 2.39996, r = k ? 4 + Math.sqrt(k) * 14 : 0;
    const jalan = peta.nearest(tx + Math.cos(a) * r, tz + Math.sin(a) * r, 60, (c) => c >= 3 && c <= 6);
    if (!jalan) continue;
    for (const sisi of [1, -1]) {
      const jauh = KELAS[jalan.cls].half + 7.8;
      const x = jalan.x + Math.cos(jalan.yaw) * sisi * jauh, z = jalan.z - Math.sin(jalan.yaw) * sisi * jauh;
      const rot = Math.atan2(jalan.x - x, jalan.z - z), c = Math.cos(rot), s = Math.sin(rot);
      const y = tinggi(x, z);
      if (peta.elevation(x, z) < 1.5 || !bebasJalan(x, z, 5.8)) continue;
      const sudut = [-1, 1].flatMap((i) => [-1, 1].map((j) => [x + i * SETENGAH_TAPAK.x * c + j * SETENGAH_TAPAK.z * s, z - i * SETENGAH_TAPAK.x * s + j * SETENGAH_TAPAK.z * c]));
      if (sudut.some(([px, pz]) => peta.elevation(px, pz) < 1.3 || Math.abs(tinggi(px, pz) - y) > 1.35 || !bebasJalan(px, pz, 0.8))) continue;
      return { id, area: calon.area, label: calon.label, x, z, y: Math.max(y, ...sudut.map(([px, pz]) => tinggi(px, pz) - 0.35)), rot };
    }
  }
  return null;
}
