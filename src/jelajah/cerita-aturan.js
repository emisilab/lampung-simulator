// Aturan murni cerita di peta 1:1: letak tempat cerita, antaran nanas, dan kemajuan. Bisa dites.
import { project } from './proyeksi.js';

// Koordinat perkiraan tempat cerita dan persinggahan. Di game ditempelkan ke jalan terdekat.
// Yang di dalam hutan atau tanpa jalan di data (Way Kambas, Gigi Hiu) jatuh di ujung jalan terdekat.
export const LOKASI = {
  balam: [105.2612, -5.4296], siger: [105.748, -5.866], metro: [105.3067, -5.1131], pringsewu: [104.9744, -5.358],
  kambas: [105.675, -5.02], terbanggi: [105.23, -4.82], liwa: [104.078, -5.035], krui: [103.934, -5.19],
  kiluan: [105.0888, -5.7573], kalianda: [105.592, -5.734], kotaagung: [104.623, -5.493], menggala: [105.248, -4.48],
  pelabuhan: [105.753, -5.869], bandara: [105.176, -5.242], bagelen: [105.13, -5.4], pugung: [105.56, -5.12],
  tubaba: [105.08, -4.55], tanjungsetia: [104.06, -5.31], sekalabrak: [104.06, -4.93], gigihiu: [105.02, -5.7],
};

// Dermaga: dicari titik pantai terdekat dari koordinat ini.
export const DERMAGA = {
  kiluan: { nama: 'Dermaga Teluk Kiluan', lon: 105.105, lat: -5.755 },
  canti: { nama: 'Dermaga Canti', lon: 105.589, lat: -5.8 },
};
export const ANAK_KRAKATAU = [105.423, -6.102];
export const JARAK_FOTO_GUNUNG = 1700; // meter dari puncak, dari atas perahu

export const titikAsli = (id) => (LOKASI[id] ? project(...LOKASI[id]) : null);

export const RADIUS_SINGGAH = 130; // meter: persinggahan perjalanan dianggap tercapai
export const sampai = (a, b, r = RADIUS_SINGGAH) => Math.hypot(a.x - b.x, a.z - b.z) < r;

export const ceritaBaru = () => ({ stage: 'intro', done: [], active: null, items: [], pantun: [], journey: null, journeysDone: [], nav: null, photos: 0 });

// Gerbang antaran dibagi rata sepanjang rute asli. Hasil: [{x, z, meter}] dengan meter = jarak jalan dari awal.
export function gerbang(points, jumlah = 6) {
  const jarak = [0];
  for (let i = 1; i < points.length; i++) jarak.push(jarak[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const total = jarak[jarak.length - 1];
  let i = 1;
  return Array.from({ length: jumlah }, (_, n) => {
    const meter = (total * (n + 1)) / jumlah;
    while (i < points.length - 1 && jarak[i] < meter) i++;
    const u = (meter - jarak[i - 1]) / (jarak[i] - jarak[i - 1] || 1);
    return { x: points[i - 1][0] + (points[i][0] - points[i - 1][0]) * u, z: points[i - 1][1] + (points[i][1] - points[i - 1][1]) * u, meter };
  });
}

// Batas waktu satu ruas antar gerbang. Mode cerita memberi 60 detik untuk peta mini; di jarak asli
// dihitung dari rata-rata 32 km/jam ditambah cadangan.
export const waktuRuas = (meter, pengali = 1) => Math.round((meter / 9 + 25) * pengali);

// Gabungan dua daftar tanpa kembar (kemajuan dari mode cerita dan dari Jelajah).
export const gabung = (a, b) => [...new Set([...(a || []), ...(b || [])])];
