// Menentukan suasana tiap ruas jalan: kota, kampung, kampung Bali, kebun, sawah, atau hutan.
// Murni data supaya bisa dites. Zona dipakai untuk rumah, tanaman, lampu, dan daerah rawan.
import { PLACES, VILLAGES, ROAD_SPECS } from './geo.js';
import { rng } from '../core/math.js';

export const REMOTE = new Set(['sawit', 'karet', 'singkong', 'tebu', 'hutan']);
export const CROPS = new Set(['sawit', 'karet', 'singkong', 'tebu', 'jagung', 'sawah', 'nanas', 'kopi', 'damar', 'hutan']);

export const ZONE_NAMES = {
  kota: 'Pusat kota', kampung: 'Kampung', bali: 'Kampung Bali', sawit: 'Kebun sawit', karet: 'Kebun karet',
  singkong: 'Ladang singkong', tebu: 'Kebun tebu', jagung: 'Ladang jagung', sawah: 'Persawahan',
  nanas: 'Kebun nanas', kopi: 'Kebun kopi', damar: 'Hutan damar', hutan: 'Hutan',
};

// Tanaman khas di sekitar daerah tertentu (radius dalam satuan dunia).
const REGIONS = [
  ['terbanggi', 420, ['nanas', 'singkong', 'tebu']],
  ['liwa', 460, ['kopi', 'kopi', 'hutan']],
  ['krui', 420, ['damar', 'hutan', 'sawah']],
  ['menggala', 520, ['sawit', 'karet', 'singkong', 'tebu']],
  ['kambas', 420, ['hutan', 'singkong', 'sawah']],
  ['pringsewu', 330, ['sawah', 'sawah', 'karet']],
  ['metro', 330, ['sawah', 'jagung', 'singkong']],
  ['kotaagung', 360, ['hutan', 'kopi', 'sawah']],
  ['kiluan', 360, ['hutan', 'karet', 'hutan']],
  ['kalianda', 360, ['jagung', 'karet', 'sawit']],
  ['balam', 380, ['karet', 'jagung', 'sawah']],
];
const GENERAL = ['singkong', 'sawit', 'karet', 'jagung', 'tebu', 'hutan', 'sawah'];

export function planZones(roads) {
  const rand = rng(1801);
  const place = Object.fromEntries(PLACES.map((p) => [p.id, p]));
  return roads.map((road, ri) => {
    const spec = ROAD_SPECS[ri];
    const isDesa = spec?.kind === 'desa';
    const zones = new Array(road.length);
    let kind = spec?.villageZone || 'kampung', left = 0, rural = true;
    for (let i = 0; i < road.length; i++) {
      const v = road[i];
      const town = PLACES.find((p) => p.id !== 'siger' && Math.hypot(v.x - p.x, v.z - p.z) < p.pad + 25);
      if (town) {
        zones[i] = town.id === 'balam' || town.id === 'metro' ? 'kota' : 'kampung';
        continue;
      }
      const vil = VILLAGES.find((k) => Math.hypot(v.x - k.x, v.z - k.z) < k.pad + 22);
      if (vil) {
        zones[i] = vil.zone;
        continue;
      }
      if (isDesa) {
        // Jalan kecil desa: dominan kampung/zona desa khas dengan selingan sawah atau kebun pendek.
        if (left-- <= 0) {
          rural = !rural;
          if (!rural) {
            kind = spec.villageZone === 'bali' ? 'bali' : 'kampung';
            left = 14 + Math.floor(rand() * 14);
          } else {
            const region = REGIONS.find(([id, r]) => Math.hypot(v.x - place[id].x, v.z - place[id].z) < r);
            kind = spec.villageZone && spec.villageZone !== 'kampung' && spec.villageZone !== 'bali'
              ? spec.villageZone
              : region ? region[2][Math.floor(rand() * region[2].length)] : 'sawah';
            left = 12 + Math.floor(rand() * 14);
          }
        }
        zones[i] = kind;
        continue;
      }
      if (left-- <= 0) {
        // Bergantian: permukiman pendek, lalu bentang kebun yang panjang dan sepi.
        rural = !rural;
        if (rural) {
          const region = REGIONS.find(([id, r]) => Math.hypot(v.x - place[id].x, v.z - place[id].z) < r);
          const pool = region ? region[2] : GENERAL;
          kind = pool[Math.floor(rand() * pool.length)];
          left = 34 + Math.floor(rand() * 46);
        } else {
          const baliArea = v.x > 300 && v.z < 150; // kawasan transmigran di timur dan tengah
          kind = baliArea && rand() < 0.35 ? 'bali' : 'kampung';
          left = 16 + Math.floor(rand() * 22);
        }
      }
      zones[i] = kind;
    }
    return zones;
  });
}
