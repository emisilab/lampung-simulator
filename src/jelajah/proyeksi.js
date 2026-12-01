// Proyeksi 1:1: satu satuan dunia = satu meter. Titik nol di Bandar Lampung, utara = -Z.
export const LON0 = 105.26;
export const LAT0 = -5.43;
const MX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const MZ = 110574;

export const project = (lon, lat) => ({ x: (lon - LON0) * MX, z: -(lat - LAT0) * MZ });
export const unproject = (x, z) => ({ lon: LON0 + x / MX, lat: LAT0 - z / MZ });
