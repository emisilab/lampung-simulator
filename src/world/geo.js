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

// Sungai utama (Way) untuk detail geografi di peta.
export const RIVERS = [
  { name: 'Way Tulang Bawang', pts: poly([[104.62, -4.54], [104.92, -4.52], [105.16, -4.48], [105.36, -4.44], [105.62, -4.40], [105.86, -4.36]]) },
  { name: 'Way Seputih', pts: poly([[104.82, -4.98], [105.08, -4.92], [105.34, -4.86], [105.62, -4.78], [105.86, -4.72]]) },
  { name: 'Way Sekampung', pts: poly([[104.74, -5.36], [105.00, -5.30], [105.26, -5.22], [105.54, -5.26], [105.82, -5.34]]) },
  { name: 'Way Semangka', pts: poly([[104.26, -5.06], [104.42, -5.24], [104.56, -5.42], [104.60, -5.50]]) },
];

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

// Lokasi utama (12 kota/daerah yang punya misi, pantun, dan lompat cepat). pad = radius tanah diratakan.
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

// Desa, pekon, tiyuh, dan kawasan wisata cabang di luar jalan lintas utama.
const V = (id, name, lon, lat, pad, zone, regionId, desc) => ({ id, name, ...toWorld(lon, lat), pad, zone, regionId, desc });
export const VILLAGES = [
  V('bagelen', 'Desa Bagelen (Gedong Tataan)', 105.13, -5.40, 26, 'kampung', 'pesawaran', 'Titik nol kolonisasi 1905 dan cikal bakal transmigrasi Indonesia di Pesawaran.'),
  V('talangindah', 'Pekon Talang Indah', 104.94, -5.26, 24, 'sawah', 'pringsewu', 'Dusun sawah dengan saluran irigasi bersejarah peninggalan tahun 1928.'),
  V('seputihraman', 'Kampung Bali Seputih Raman', 105.41, -4.93, 28, 'bali', 'lampung_tengah', 'Perkampungan budaya Bali lengkap dengan Candi Bentar dan pura di Lampung Tengah.'),
  V('pugung', 'Situs Pugung Raharjo', 105.56, -5.12, 26, 'kampung', 'lampung_timur', 'Desa situs megalitikum terlengkap di Lampung dengan punden berundak dan menhir.'),
  V('tubaba', 'Tiyuh Panaragan (Tubaba)', 105.08, -4.55, 28, 'kampung', 'tulang_bawang_barat', 'Rumah Masjid Baitus Shobur (Islamic Center Tubaba) karya arsitek Andra Matin.'),
  V('waykanan', 'Kampung Way Kanan', 104.58, -4.53, 24, 'kopi', 'way_kanan', 'Dusun perkebunan kopi dan lada di perbukitan utara Lampung.'),
  V('sekalabrak', 'Pekon Sekala Brak (Ranau)', 104.06, -4.93, 26, 'kampung', 'lampung_barat', 'Tanah adat Paksi Pak Sekala Brak dengan Lamban Pesagi menuju tepi Danau Ranau.'),
  V('tanjungsetia', 'Desa Tanjung Setia', 104.06, -5.31, 24, 'damar', 'pesisir_barat', 'Kampung pesisir dan hutan adat Repong Damar, spot ombak selancar dunia.'),
  V('gigihiu', 'Pekon Kelumbayan', 105.00, -5.74, 22, 'kampung', 'tanggamus', 'Dusun pesisir selatan di sekitar Teluk Kiluan dan arah Pantai Gigi Hiu.'),
  V('canti', 'Desa Canti (Rajabasa)', 105.55, -5.75, 22, 'kampung', 'lampung_selatan', 'Kampung nelayan di kaki Gunung Rajabasa, gerbang Dermaga Canti menuju Krakatau.'),
];

export const village = (id) => VILLAGES.find((v) => v.id === id);

// Lebar setengah badan jalan tiap kelas (meter):
// lintas = 10,8 m (Jalan Lintas Sumatra), provinsi = 8,4 m, desa = 4,6 m (jalan kecil desa/wisata).
export const ROAD_WIDTHS = {
  lintas: 5.4,
  provinsi: 4.2,
  desa: 2.3,
};

const refPt = (p) => {
  if (typeof p !== 'string') return toWorld(...p);
  const found = place(p) || village(p) || gate(p);
  return { x: found.x, z: found.z };
};

const R = (id, name, kind, pts, villageZone = null) => ({
  id, name, kind, half: ROAD_WIDTHS[kind], villageZone, pts: pts.map(refPt),
});

// 7 ruas jalan utama (indeks 0..6 tetap terjaga agar kompatibel dengan logika misi & kerusakan)
// ditambah jaringan jalan kecil / jalan desa bercabang ke desa, situs budaya, dan dermaga.
// Pintu masuk Lampung yang bukan "daerah" misi: pelabuhan penyeberangan dan bandara.
const G = (id, name, lon, lat, desc) => ({ id, name, ...toWorld(lon, lat), pad: 22, desc });
export const GATES = [
  G('pelabuhan', 'Pelabuhan Bakauheni', 105.769, -5.901, 'Dermaga feri dari Merak, Banten. Pintu masuk lewat darat dan laut dari Pulau Jawa.'),
  { ...G('bandara', 'Bandara Radin Inten II', 105.166, -5.236, 'Bandara utama Lampung di Natar, Lampung Selatan.'), pad: 44, flat: true },
];

export const gate = (id) => GATES.find((g) => g.id === id);

export const ROAD_SPECS = [
  // --- Jalan Lintas Utama & Provinsi ---
  R('jalinbar', 'Jalan Lintas Barat (Balam–Pringsewu–Kota Agung–Liwa)', 'lintas', [
    'balam', [105.15, -5.33], 'pringsewu', [104.82, -5.36], 'kotaagung', [104.55, -5.36], [104.37, -5.26], [104.27, -5.08], 'liwa',
  ]),
  R('liwa_krui', 'Jalan Lintas Barat (Liwa–Pantai Krui)', 'lintas', [
    'liwa', [104.09, -5.07], [104.04, -5.17], 'krui',
  ]),
  R('jalinteng', 'Jalan Lintas Tengah (Balam–Metro–Terbanggi–Menggala)', 'lintas', [
    'balam', [105.222, -5.312], [105.213, -5.228], [105.226, -5.165], 'metro', [105.26, -4.96], 'terbanggi', [105.22, -4.64], 'menggala', [105.30, -4.20], [105.36, -3.92],
  ]),
  R('metro_kambas', 'Jalan Provinsi Metro–Way Kambas', 'provinsi', [
    'metro', [105.47, -5.08], [105.60, -4.99], 'kambas',
  ]),
  R('jalinsum_selatan', 'Jalan Lintas Sumatra Selatan (Balam–Kalianda–Bakauheni)', 'lintas', [
    'balam', [105.38, -5.42], [105.46, -5.56], 'kalianda', [105.66, -5.76], [105.730, -5.808], [105.767, -5.838], [105.771, -5.872], 'pelabuhan',
  ]),
  R('pringsewu_kiluan', 'Jalan Provinsi Pringsewu–Teluk Kiluan', 'provinsi', [
    'pringsewu', [104.99, -5.50], [105.02, -5.64], 'kiluan',
  ]),
  R('liwa_terbanggi', 'Jalan Lintas Tengah–Barat (Liwa–Bukit Kemuning–Terbanggi)', 'provinsi', [
    'liwa', [104.30, -4.80], [104.55, -4.66], [104.88, -4.74], 'terbanggi',
  ]),

  // --- Jalan Kecil / Jalan Desa & Akses Wisata/Dermaga ---
  R('desa_bagelen', 'Jalan Desa Bagelen (Gedong Tataan)', 'desa', [
    [105.15, -5.33], [105.14, -5.37], 'bagelen',
  ], 'kampung'),
  R('desa_mutun', 'Jalan Pesisir Dermaga Mutun', 'desa', [
    'balam', [105.265, -5.44], [105.262, -5.485],
  ], 'kampung'),
  R('desa_talang', 'Jalan Sawah Pekon Talang Indah', 'desa', [
    'pringsewu', [104.96, -5.30], 'talangindah',
  ], 'sawah'),
  R('desa_bali', 'Jalan Kampung Bali Seputih Raman', 'desa', [
    [105.26, -4.96], [105.34, -4.95], 'seputihraman',
  ], 'bali'),
  R('desa_pugung', 'Jalan Desa Situs Pugung Raharjo', 'desa', [
    [105.47, -5.08], [105.51, -5.11], 'pugung',
  ], 'kampung'),
  R('desa_tubaba', 'Jalan Tiyuh Panaragan (Islamic Center Tubaba)', 'desa', [
    [105.22, -4.64], [105.15, -4.60], 'tubaba',
  ], 'kampung'),
  R('desa_waykanan', 'Jalan Kebun Kampung Way Kanan', 'desa', [
    [104.55, -4.66], [104.56, -4.59], 'waykanan',
  ], 'kopi'),
  R('desa_sekalabrak', 'Jalan Adat Sekala Brak – Danau Ranau', 'desa', [
    'liwa', [104.12, -4.97], 'sekalabrak',
  ], 'kampung'),
  R('desa_tanjungsetia', 'Jalan Repong Damar – Tanjung Setia', 'desa', [
    'krui', [104.01, -5.26], 'tanjungsetia',
  ], 'damar'),
  R('desa_kelumbayan', 'Jalan Pesisir Pekon Kelumbayan', 'desa', [
    'kiluan', [105.05, -5.74], 'gigihiu',
  ], 'kampung'),
  R('desa_canti', 'Jalan Desa Canti – Dermaga Canti', 'desa', [
    'kalianda', [105.565, -5.725], 'canti',
  ], 'kampung'),
  // Menara Siger punya jalan masuk sendiri yang berakhir di halaman parkir, tidak menembus menara.
  R('akses_siger', 'Jalan Masuk Menara Siger', 'desa', [
    [105.771, -5.872], [105.758, -5.8715], [105.7445, -5.8645],
  ], 'kampung'),
  R('akses_bandara', 'Jalan Akses Bandara Radin Inten II', 'provinsi', [
    [105.213, -5.228], [105.19, -5.236], 'bandara',
  ], 'kampung'),
];

export const ROADS = ROAD_SPECS.map((r) => r.pts);

// Dermaga perahu
const D = (id, name, lon, lat) => ({ id, name, ...toWorld(lon, lat) });
export const DOCKS = [
  D('mutun', 'Dermaga Mutun', 105.262, -5.505),
  D('kiluanDock', 'Dermaga Kiluan', 105.085, -5.793),
  D('kaliandaDock', 'Dermaga Canti', 105.545, -5.775),
  D('bakauheni', 'Pelabuhan Bakauheni', 105.775, -5.918),
  D('kruiDock', 'Dermaga Krui', 103.935, -5.225),
];

// Nama kecamatan dan kota yang dilewati, seperti label di peta. Posisinya menempel ke ruas jalan.
const L = (name, lon, lat, road) => ({ name, road, ...toWorld(lon, lat) });
export const LOCALITIES = [
  L('Penengahan', 105.660, -5.760, 'jalinsum_selatan'),
  L('Sidomulyo', 105.491, -5.599, 'jalinsum_selatan'),
  L('Tarahan', 105.436, -5.517, 'jalinsum_selatan'),
  L('Panjang', 105.385, -5.424, 'jalinsum_selatan'),
  L('Natar', 105.216, -5.290, 'jalinteng'),
  L('Tegineneng', 105.224, -5.168, 'jalinteng'),
  L('Punggur', 105.279, -5.006, 'jalinteng'),
  L('Bandar Jaya', 105.242, -4.890, 'jalinteng'),
  L('Simpang Pematang (Mesuji)', 105.315, -4.121, 'jalinteng'),
  L('Gedong Tataan', 105.150, -5.330, 'jalinbar'),
  L('Gading Rejo', 105.049, -5.330, 'jalinbar'),
  L('Talang Padang', 104.819, -5.360, 'jalinbar'),
  L('Gisting', 104.734, -5.414, 'jalinbar'),
  L('Sumber Jaya', 104.300, -4.800, 'liwa_terbanggi'),
  L('Bukit Kemuning', 104.550, -4.660, 'liwa_terbanggi'),
  L('Kotabumi', 104.879, -4.740, 'liwa_terbanggi'),
  L('Sukadana', 105.540, -5.035, 'metro_kambas'),
];

export const WORLD_HALF = 2900;
