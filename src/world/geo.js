// Geografi Lampung versi mini. Koordinat asli (bujur, lintang) yang disederhanakan,
// lalu diproyeksikan ke satuan dunia game. Utara = -Z.
export const SCALE = 2100;
const K = SCALE / 900; // pengali ukuran bentang alam
const LON0 = 104.75;
const LAT0 = -4.95;

export const toWorld = (lon, lat) => ({ x: (lon - LON0) * SCALE, z: -(lat - LAT0) * SCALE });

const poly = (pts) => pts.map(([lo, la]) => toWorld(lo, la));

export const MAINLAND = poly([
  [103.56, -4.84], [103.66, -4.97], [103.78, -5.09], [103.89, -5.20], [103.92, -5.31],
  [104.04, -5.40], [104.20, -5.55], [104.36, -5.74], [104.47, -5.93], [104.56, -5.95],
  [104.58, -5.80], [104.50, -5.68], [104.47, -5.52], [104.60, -5.48], [104.74, -5.57],
  [104.88, -5.70], [105.02, -5.79], [105.14, -5.81], [105.22, -5.75], [105.17, -5.66],
  [105.19, -5.56], [105.26, -5.50], [105.31, -5.46], [105.36, -5.53], [105.46, -5.64],
  [105.52, -5.74], [105.60, -5.83], [105.70, -5.93], [105.80, -5.92], [105.84, -5.80],
  [105.82, -5.60], [105.87, -5.40], [105.85, -5.20], [105.90, -5.00], [105.88, -4.76],
  [105.93, -4.52], [105.91, -4.26], [105.94, -4.02], [105.78, -3.88], [105.45, -3.80],
  [105.14, -3.88], [104.84, -3.84], [104.62, -4.02], [104.44, -4.22], [104.22, -4.34],
  [104.06, -4.58], [103.95, -4.74], [103.76, -4.76],
]);

// Pulau kecil: [bujur, lintang, radius (unit dunia), tinggi puncak]
export const ISLANDS = [
  { id: 'krakatau', name: 'Anak Krakatau', at: [105.42, -6.10], r: 62, h: 46, volcano: true },
  { id: 'rakata', name: 'Rakata', at: [105.46, -6.19], r: 46, h: 30 },
  { id: 'sertung', name: 'Sertung', at: [105.32, -6.09], r: 34, h: 13 },
  { id: 'sebesi', name: 'Pulau Sebesi', at: [105.49, -5.95], r: 40, h: 22 },
  { id: 'pahawang', name: 'Pulau Pahawang', at: [105.23, -5.71], r: 20, h: 8 },
  { id: 'tangkil', name: 'Pulau Tangkil', at: [105.29, -5.57], r: 15, h: 6 },
  { id: 'tabuan', name: 'Pulau Tabuan', at: [104.76, -5.83], r: 38, h: 18 },
].map((i) => ({ ...i, r: i.r * K * 0.85, h: i.h * 1.7, ...toWorld(...i.at) }));

export const LAKES = [{ name: 'Danau Ranau', ...toWorld(103.95, -4.87), r: 52 * K }];

const RAW_MOUNTAINS = [
  { name: 'Gunung Pesagi', ...toWorld(104.15, -4.84), r: 150, h: 92 },
  { name: 'Gunung Seminung', ...toWorld(104.03, -4.87), r: 55, h: 34 },
  { name: 'Bukit Barisan', ...toWorld(104.22, -5.18), r: 170, h: 66 },
  { name: 'Bukit Barisan', ...toWorld(104.38, -5.44), r: 130, h: 54 },
  { name: 'Bukit Barisan', ...toWorld(103.90, -5.05), r: 100, h: 34 },
  { name: 'Gunung Tanggamus', ...toWorld(104.67, -5.40), r: 110, h: 78 },
  { name: 'Gunung Betung', ...toWorld(105.11, -5.43), r: 70, h: 42 },
  { name: 'Gunung Rajabasa', ...toWorld(105.63, -5.78), r: 66, h: 48 },
];
export const MOUNTAINS = RAW_MOUNTAINS.map((m) => ({ ...m, r: m.r * K * 0.95, h: m.h * 1.75 }));

// Lokasi yang bisa dikunjungi. pad = radius tanah diratakan.
const P = (id, name, lon, lat, pad, desc) => ({ id, name, ...toWorld(lon, lat), pad: Math.round(pad * 1.5), desc });
export const PLACES = [
  P('balam', 'Bandar Lampung', 105.27, -5.39, 70, 'Ibu kota provinsi. Kota di antara bukit dan teluk.'),
  P('pringsewu', 'Pringsewu', 104.97, -5.34, 40, 'Namanya berarti "seribu bambu".'),
  P('metro', 'Kota Metro', 105.31, -5.10, 40, 'Kota yang tenang dan rapi, terkenal sebagai kota pendidikan.'),
  P('terbanggi', 'Kebun Nanas Lampung Tengah', 105.23, -4.82, 40, 'Hamparan nanas sejauh mata memandang.'),
  P('kambas', 'Way Kambas', 105.72, -4.94, 55, 'Taman nasional, rumah gajah sumatra yang dilindungi.'),
  P('menggala', 'Menggala', 105.27, -4.47, 36, 'Kota tua di tepi Way Tulang Bawang.'),
  P('liwa', 'Liwa', 104.18, -5.00, 40, 'Dataran tinggi sejuk, negeri kopi robusta.'),
  P('krui', 'Pantai Krui', 103.99, -5.20, 36, 'Pesisir Barat. Ombaknya dikenal peselancar dunia.'),
  P('kotaagung', 'Kota Agung', 104.64, -5.46, 30, 'Di tepi Teluk Semangka, di kaki Tanggamus.'),
  P('kiluan', 'Teluk Kiluan', 105.09, -5.73, 28, 'Perairannya sering dilintasi kawanan lumba-lumba.'),
  P('kalianda', 'Kalianda', 105.58, -5.69, 34, 'Gerbang menuju Krakatau, di kaki Rajabasa.'),
  P('siger', 'Menara Siger', 105.74, -5.86, 30, 'Mahkota siger raksasa di Bakauheni, titik nol Sumatra.'),
];

export const place = (id) => PLACES.find((p) => p.id === id);

// Jalan raya: daftar titik (bujur, lintang) atau id lokasi.
export const ROADS = [
  ['balam', [105.15, -5.33], 'pringsewu', [104.82, -5.36], 'kotaagung', [104.55, -5.36], [104.37, -5.26], [104.27, -5.08], 'liwa'],
  ['liwa', [104.09, -5.07], [104.04, -5.17], 'krui'],
  ['balam', [105.28, -5.26], 'metro', [105.26, -4.96], 'terbanggi', [105.22, -4.64], 'menggala', [105.30, -4.20], [105.36, -3.92]],
  ['metro', [105.47, -5.08], [105.60, -4.99], 'kambas'],
  ['balam', [105.38, -5.42], [105.46, -5.56], 'kalianda', [105.66, -5.76], 'siger'],
  ['pringsewu', [104.99, -5.50], [105.02, -5.64], 'kiluan'],
  ['liwa', [104.30, -4.80], [104.55, -4.66], [104.88, -4.74], 'terbanggi'],
].map((r) => r.map((p) => (typeof p === 'string' ? { x: place(p).x, z: place(p).z } : toWorld(...p))));

// Dermaga perahu
const D = (id, name, lon, lat) => ({ id, name, ...toWorld(lon, lat) });
export const DOCKS = [
  D('mutun', 'Dermaga Mutun', 105.262, -5.505),
  D('kiluanDock', 'Dermaga Kiluan', 105.085, -5.793),
  D('kaliandaDock', 'Dermaga Canti', 105.545, -5.775),
  D('bakauheni', 'Pelabuhan Bakauheni', 105.775, -5.918),
  D('kruiDock', 'Dermaga Krui', 103.935, -5.225),
];

export const WORLD_HALF = 2900;
