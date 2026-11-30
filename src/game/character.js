// Data kustomisasi karakter, atribut, bakat khas Lampung, preset, dan pengubah gameplay.
// Murni data & logika tanpa DOM/Three.js supaya mudah dites.
import { clamp } from '../core/math.js';

export const BASE_STAT_POINTS = 13;
export const MAX_STAT_POINTS = 21;
export const MIN_STAT = 1;
export const MAX_STAT = 5;
export const MAX_TRAITS = 2;
export const MAX_WARDROBE = 3;
export const MAX_NAME_LENGTH = 18;

export const SKIN_TONES = [
  { id: 'cerah', name: 'Cerah', hex: '#e5b892' },
  { id: 'langsat', name: 'Kuning Langsat', hex: '#d9a273' },
  { id: 'sawo', name: 'Sawo Matang', hex: '#c98e62' },
  { id: 'hangat', name: 'Cokelat Hangat', hex: '#b4784d' },
  { id: 'pantai', name: 'Cokelat Pantai', hex: '#99603d' },
  { id: 'manis', name: 'Gelap Manis', hex: '#7c4b31' },
];

export const HAIR_STYLES = [
  { id: 'pendek', name: 'Pendek Rapi' },
  { id: 'belah', name: 'Belah Samping' },
  { id: 'jabrik', name: 'Jabrik' },
  { id: 'panjang', name: 'Panjang' },
  { id: 'kuncir', name: 'Kuncir' },
  { id: 'cepol', name: 'Cepol / Sanggul' },
  { id: 'kribo', name: 'Ikal / Kribo' },
  { id: 'gundul', name: 'Plontos' },
];

export const HAIR_COLORS = [
  { id: 'hitam', name: 'Hitam Legam', hex: '#1c1512' },
  { id: 'cokelat', name: 'Cokelat Tua', hex: '#3a261a' },
  { id: 'kopi', name: 'Kopi Liwa', hex: '#5c3824' },
  { id: 'pirang', name: 'Pirang Pantai', hex: '#b58a42' },
  { id: 'marun', name: 'Merah Marun', hex: '#6f1f26' },
  { id: 'uban', name: 'Perak / Uban', hex: '#c9c6be' },
  { id: 'biru', name: 'Biru Laut', hex: '#234a78' },
  { id: 'ungu', name: 'Ungu Tapis', hex: '#5a2d6b' },
];

export const FACIAL_HAIRS = [
  { id: 'tanpa', name: 'Polos' },
  { id: 'kumis', name: 'Kumis Rapi' },
  { id: 'jenggot', name: 'Jenggot Dagu' },
  { id: 'brewok', name: 'Brewok Gagah' },
];

export const EYEWEARS = [
  { id: 'tanpa', name: 'Tanpa' },
  { id: 'hitam', name: 'Kacamata Hitam' },
  { id: 'bulat', name: 'Bulat Emas' },
  { id: 'sport', name: 'Touring Sport' },
  { id: 'merah', name: 'Bingkai Merah' },
];

export const BUILDS = [
  { id: 'ramping', name: 'Ramping' },
  { id: 'sedang', name: 'Proporsional' },
  { id: 'tegap', name: 'Tegap' },
  { id: 'gempal', name: 'Gempal' },
];

export const OUTFIT_STYLES = [
  { id: 'kaos', name: 'Kaus Santai' },
  { id: 'kemeja', name: 'Kemeja Kerah' },
  { id: 'tapis', name: 'Baju Adat Tapis' },
  { id: 'batik', name: 'Batik Lampung' },
  { id: 'kebaya', name: 'Kebaya Adat' },
  { id: 'jaket', name: 'Jaket Touring' },
  { id: 'rompi', name: 'Rompi Petualang' },
  { id: 'hoodie', name: 'Hoodie Hangat' },
  { id: 'jersey', name: 'Jersey Sport' },
];

export const SHIRT_COLORS = [
  { id: 'merah', name: 'Merah Pusaka', hex: '#c8322b' },
  { id: 'marun', name: 'Marun Tapis', hex: '#7a1f24' },
  { id: 'emas', name: 'Emas Siger', hex: '#dca322' },
  { id: 'biru', name: 'Biru Kiluan', hex: '#2563a8' },
  { id: 'toska', name: 'Toska Krui', hex: '#1f8a82' },
  { id: 'hijau', name: 'Hijau Way Kambas', hex: '#3d6e3a' },
  { id: 'ungu', name: 'Ungu Adat', hex: '#6c2f72' },
  { id: 'oranye', name: 'Oranye Senja', hex: '#dd6b26' },
  { id: 'kopi', name: 'Cokelat Kopi', hex: '#6c472c' },
  { id: 'krem', name: 'Putih Krem', hex: '#efe5ce' },
  { id: 'hitam', name: 'Hitam Doft', hex: '#26282e' },
  { id: 'karang', name: 'Karang Muda', hex: '#d45a6e' },
];

export const ACCENT_COLORS = [
  { id: 'emas', name: 'Benang Emas', hex: '#f2b928' },
  { id: 'krem', name: 'Krem Cerah', hex: '#f6ebd0' },
  { id: 'merah', name: 'Merah Cabai', hex: '#c8322b' },
  { id: 'biru', name: 'Biru Langit', hex: '#4ea2d9' },
  { id: 'hijau', name: 'Hijau Daun', hex: '#4f9d54' },
  { id: 'hitam', name: 'Hitam Pekat', hex: '#1e2026' },
  { id: 'oranye', name: 'Oranye Jeruk', hex: '#e87e24' },
  { id: 'perak', name: 'Perak Tapis', hex: '#d7dce2' },
];

export const PANTS_COLORS = [
  { id: 'navy', name: 'Biru Dongker', hex: '#27344f' },
  { id: 'hitam', name: 'Hitam', hex: '#1f2229' },
  { id: 'denim', name: 'Denim', hex: '#3b5c82' },
  { id: 'khaki', name: 'Khaki', hex: '#a48d67' },
  { id: 'cokelat', name: 'Cokelat Tanah', hex: '#543b2a' },
  { id: 'army', name: 'Hijau Army', hex: '#3e4d38' },
  { id: 'abu', name: 'Abu Gelap', hex: '#4e545e' },
  { id: 'krem', name: 'Krem Pantai', hex: '#d8c8a4' },
];

export const SARONG_STYLES = [
  { id: 'tanpa', name: 'Tanpa Kain' },
  { id: 'tapis', name: 'Kain Tapis Emas' },
  { id: 'sarung', name: 'Sarung Kotak' },
  { id: 'sabuk', name: 'Sabuk Petualang' },
];

export const SARONG_COLORS = [
  { id: 'marun', name: 'Marun Tapis', hex: '#6f1420' },
  { id: 'ungu', name: 'Ungu Adat', hex: '#5a2b6d' },
  { id: 'hijau', name: 'Hijau Botol', hex: '#264d3b' },
  { id: 'biru', name: 'Biru Laut', hex: '#24466b' },
  { id: 'hitam', name: 'Hitam Emas', hex: '#242024' },
  { id: 'sogan', name: 'Cokelat Sogan', hex: '#6e4328' },
];

export const SHOE_COLORS = [
  { id: 'kulit', name: 'Kulit Cokelat', hex: '#3a291e' },
  { id: 'hitam', name: 'Boots Hitam', hex: '#1c1d22' },
  { id: 'putih', name: 'Sneakers Putih', hex: '#ece6da' },
  { id: 'merah', name: 'Merah Sport', hex: '#b82d26' },
  { id: 'biru', name: 'Biru Kasual', hex: '#2d5c94' },
  { id: 'kuning', name: 'Kuning Pantai', hex: '#d89b28' },
];

export const HATS = [
  { id: null, name: 'Tanpa', defaultHex: '#2563c9' },
  { id: 'peci', name: 'Peci Hitam', defaultHex: '#15151c' },
  { id: 'iket', name: 'Peci / Iket Tapis', defaultHex: '#5a1420' },
  { id: 'siger', name: 'Mahkota Siger', defaultHex: '#f2b928' },
  { id: 'caping', name: 'Caping Petani', defaultHex: '#d8b56a' },
  { id: 'helm', name: 'Helm SNI', defaultHex: '#2563c9' },
  { id: 'helmRetro', name: 'Helm Retro Bogo', defaultHex: '#d8c59e' },
  { id: 'kerudung', name: 'Kerudung / Hijab', defaultHex: '#7a2f6b' },
  { id: 'topi', name: 'Topi Baseball', defaultHex: '#b8231a' },
  { id: 'rimba', name: 'Topi Rimba', defaultHex: '#4a6b3a' },
  { id: 'bandana', name: 'Bandana / Ikat', defaultHex: '#d9412f' },
];

export const HAT_COLORS = [
  { id: 'biru', name: 'Biru Helm', hex: '#2563c9' },
  { id: 'merah', name: 'Merah Marun', hex: '#9e2624' },
  { id: 'ungu', name: 'Ungu Kerudung', hex: '#7a2f6b' },
  { id: 'hijau', name: 'Hijau Rimba', hex: '#4a6b3a' },
  { id: 'emas', name: 'Emas Lampung', hex: '#f2b928' },
  { id: 'hitam', name: 'Hitam Doft', hex: '#1c1e24' },
  { id: 'krem', name: 'Krem Pasir', hex: '#d8c59e' },
  { id: 'toska', name: 'Toska Laut', hex: '#1f7a8c' },
];

export const BACK_ITEMS = [
  { id: 'tanpa', name: 'Tanpa' },
  { id: 'ransel', name: 'Ransel Petualang' },
  { id: 'selempang', name: 'Tas Selempang' },
  { id: 'selendang', name: 'Selendang Tapis' },
  { id: 'gitar', name: 'Gitar Akustik' },
  { id: 'papan', name: 'Papan Selancar Krui' },
  { id: 'keranjang', name: 'Keranjang Kopi' },
  { id: 'jubah', name: 'Syal Berkibar' },
];

export const BACK_COLORS = [
  { id: 'cokelat', name: 'Kulit Cokelat', hex: '#6b472b' },
  { id: 'hijau', name: 'Hijau Rimba', hex: '#435e3a' },
  { id: 'marun', name: 'Marun Tapis', hex: '#7a1f24' },
  { id: 'toska', name: 'Toska Ombak', hex: '#23a69b' },
  { id: 'kayu', name: 'Kayu Gitar', hex: '#b87638' },
  { id: 'hitam', name: 'Hitam Taktis', hex: '#262930' },
  { id: 'emas', name: 'Kuning Emas', hex: '#d99e20' },
  { id: 'biru', name: 'Biru Laut', hex: '#255c99' },
];

export const NECK_ITEMS = [
  { id: 'tanpa', name: 'Tanpa' },
  { id: 'syal', name: 'Syal Hangat' },
  { id: 'kamera', name: 'Kamera Wisata' },
  { id: 'kalung', name: 'Kalung Emas Adat' },
];

export const PONCHO_COLORS = [
  { id: 'biru', name: 'Biru Hujan', hex: '#1f5c8a' },
  { id: 'hijau', name: 'Hijau Daun', hex: '#2f6b3f' },
  { id: 'kuning', name: 'Kuning Terang', hex: '#d9a520' },
  { id: 'merah', name: 'Merah Marun', hex: '#8c2f2a' },
  { id: 'ungu', name: 'Ungu Terong', hex: '#5f3575' },
  { id: 'hitam', name: 'Hitam Kelam', hex: '#2f323b' },
];

export const BIKE_COLORS = [
  { id: 'merah', name: 'Merah Pusaka', hex: '#c8322b' },
  { id: 'biru', name: 'Biru Teluk', hex: '#2460b0' },
  { id: 'hijau', name: 'Hijau Way Kambas', hex: '#2d7a4a' },
  { id: 'emas', name: 'Emas Siger', hex: '#d99e20' },
  { id: 'hitam', name: 'Hitam Doft', hex: '#26282f' },
  { id: 'putih', name: 'Putih Mutiara', hex: '#eae4d5' },
  { id: 'oranye', name: 'Oranye Senja', hex: '#e06922' },
  { id: 'ungu', name: 'Ungu Tapis', hex: '#6c2d73' },
  { id: 'toska', name: 'Toska Krui', hex: '#1f8a88' },
  { id: 'kopi', name: 'Cokelat Klasik', hex: '#6f482c' },
];

export const BIKE_ACCENTS = [
  { id: 'hitam', name: 'Hitam Standar', hex: '#1d1d22' },
  { id: 'emas', name: 'Garis Emas', hex: '#f2b928' },
  { id: 'krem', name: 'Krem Retro', hex: '#e6d6b0' },
  { id: 'merah', name: 'Merah Balap', hex: '#c8322b' },
  { id: 'cokelat', name: 'Kulit Cokelat', hex: '#6b4228' },
  { id: 'perak', name: 'Perak Krom', hex: '#cfd4da' },
];

export const BIKE_SEAT_COLORS = [
  { id: 'hitam', name: 'Hitam Standar', hex: '#1d1d22' },
  { id: 'cokelat', name: 'Kulit Cokelat', hex: '#6b4228' },
  { id: 'marun', name: 'Marun Klasik', hex: '#6a1f24' },
  { id: 'krem', name: 'Krem Retro', hex: '#c7b084' },
];

export const BIKE_EXTRAS = [
  { id: 'standar', name: 'Standar Pusaka' },
  { id: 'keranjang', name: 'Keranjang Depan' },
  { id: 'boks', name: 'Boks Touring' },
  { id: 'windshield', name: 'Kaca Depan & Spion' },
  { id: 'bendera', name: 'Bendera Merah Putih' },
  { id: 'lengkap', name: 'Touring Lengkap' },
];

export const BOAT_COLORS = [
  { id: 'oranye', name: 'Oranye Jukung', hex: '#e8661f' },
  { id: 'biru', name: 'Biru Kiluan', hex: '#1f7a8c' },
  { id: 'merah', name: 'Merah Nelayan', hex: '#bd2f28' },
  { id: 'hijau', name: 'Hijau Pesisir', hex: '#2d8254' },
  { id: 'kuning', name: 'Kuning Cerah', hex: '#dca322' },
  { id: 'putih', name: 'Putih Samudra', hex: '#e7e4dc' },
];

export const STAT_DEFS = [
  {
    id: 'agility',
    name: 'Kelincahan',
    short: 'Lari & Lompat',
    desc: 'Mempercepat lari, menambah tinggi lompatan, dan lebih cepat bangkit saat terjatuh.',
  },
  {
    id: 'riding',
    name: 'Kemudi',
    short: 'Kontrol & Gas',
    desc: 'Menambah tenaga motor, cengkeraman ban di jalan licin, dan menahan goyangan jalan rusak.',
  },
  {
    id: 'mechanic',
    name: 'Mekanik',
    short: 'Ban & Bensin',
    desc: 'Menghemat bensin, membuat ban jauh lebih awet di lubang, dan meringankan ongkos tambal.',
  },
  {
    id: 'charisma',
    name: 'Karisma & Adat',
    short: 'Warga & Diskon',
    desc: 'Mempercepat keakraban warga, membuka potongan harga warung/sewa, dan memperkuat nama baik.',
  },
  {
    id: 'luck',
    name: 'Insting Jelajah',
    short: 'Koin & Buff',
    desc: 'Memperlebar jarak pungut koin/pisang, menambah nilai koin jalanan, dan memperpanjang efek kopi/lempok.',
  },
];

export const TRAITS = [
  {
    id: 'kopi_liwa',
    name: 'Anak Kopi Liwa',
    tag: 'Stamina',
    desc: 'Efek kopi & lempok 60% lebih lama, dan langkah di tanjakan hampir tidak melambat.',
  },
  {
    id: 'jawara_lintas',
    name: 'Jawara Jalan Lintas',
    tag: 'Motor',
    desc: 'Ban 30% lebih tahan lubang dan guncangan jalan rusak berkurang 25%.',
  },
  {
    id: 'pandai_tawar',
    name: 'Pandai Menawar',
    tag: 'Ekonomi',
    desc: 'Potongan 18% di warung, bensin, tambal ban, dan sewa kendaraan.',
  },
  {
    id: 'piil_ramah',
    name: 'Jiwa Piil Pesenggiri',
    tag: 'Sosial',
    desc: 'Keakraban warga naik 2× lebih cepat, +10 nama baik efektif untuk ajak rombongan, dan modal nama baik +12 saat mulai baru.',
  },
  {
    id: 'pemburu_harta',
    name: 'Pemburu Pantun & Receh',
    tag: 'Jelajah',
    desc: 'Radius pungut koin & pisang +45% lebih luas serta +Rp200 ekstra tiap koin jalanan.',
  },
  {
    id: 'pawang_malam',
    name: 'Pawang Jalan Malam',
    tag: 'Keamanan',
    desc: 'Begal lebih lama muncul (+45%), klakson menahan pengejar lebih lama, dan kerugian berkurang 25%.',
  },
  {
    id: 'anak_ombak',
    name: 'Anak Ombak Krui',
    tag: 'Bahari',
    desc: 'Perahu 25% lebih cepat dan berjalan kaki di pasir atau air dangkal terasa jauh lebih ringan.',
  },
  {
    id: 'cucu_tamong',
    name: 'Cucu Kesayangan Tamong',
    tag: 'Rezeki',
    desc: 'Hadiah misi, pantun, dan kuis +15% rupiah, plus uang saku ekstra +Rp15.000 saat mulai baru.',
  },
];

export const PRESETS = [
  {
    id: 'rantau',
    name: 'Anak Rantau',
    desc: 'Gaya bawaan pulang kampung: seimbang untuk segala medan Lampung.',
    look: {
      skin: '#c98e62', hairStyle: 'pendek', hairColor: '#1c1512', facialHair: 'tanpa', eyewear: 'tanpa',
      build: 'sedang', scale: 1, outfitStyle: 'kaos', shirtColor: '#c8322b', accentColor: '#f2b928',
      pantsColor: '#27344f', sarongStyle: 'tanpa', sarongColor: '#6f1420', shoeColor: '#3a291e',
      hat: null, hatColor: '#2563c9', back: 'tanpa', backColor: '#6b472b', neck: 'tanpa', ponchoColor: '#1f5c8a',
    },
    bike: { color: '#c8322b', accent: '#1d1d22', seatColor: '#1d1d22', extra: 'standar', boatColor: '#e8661f' },
    stats: { agility: 3, riding: 3, mechanic: 3, charisma: 2, luck: 2 },
    traits: ['cucu_tamong', 'kopi_liwa'],
  },
  {
    id: 'adat_siger',
    name: 'Insan Adat Tapis',
    desc: 'Kebaya/baju adat bersulam emas, Mahkota Siger, dan selendang tapis. Disegani sekampung.',
    look: {
      skin: '#d9a273', hairStyle: 'cepol', hairColor: '#1c1512', facialHair: 'tanpa', eyewear: 'tanpa',
      build: 'sedang', scale: 1, outfitStyle: 'kebaya', shirtColor: '#7a1f24', accentColor: '#f2b928',
      pantsColor: '#1f2229', sarongStyle: 'tapis', sarongColor: '#6f1420', shoeColor: '#1c1d22',
      hat: 'siger', hatColor: '#f2b928', back: 'selendang', backColor: '#7a1f24', neck: 'kalung', ponchoColor: '#8c2f2a',
    },
    bike: { color: '#d99e20', accent: '#7a1f24', seatColor: '#6a1f24', extra: 'bendera', boatColor: '#bd2f28' },
    stats: { agility: 2, riding: 2, mechanic: 2, charisma: 5, luck: 2 },
    traits: ['piil_ramah', 'cucu_tamong'],
  },
  {
    id: 'touring',
    name: 'Rider Lintas Sumatra',
    desc: 'Jaket touring, helm SNI, kacamata sport, dan Si Jalu lengkap. Tangguh melibas jalan berlubang.',
    look: {
      skin: '#b4784d', hairStyle: 'jabrik', hairColor: '#1c1512', facialHair: 'kumis', eyewear: 'sport',
      build: 'tegap', scale: 1.04, outfitStyle: 'jaket', shirtColor: '#26282e', accentColor: '#e87e24',
      pantsColor: '#1f2229', sarongStyle: 'sabuk', sarongColor: '#242024', shoeColor: '#1c1d22',
      hat: 'helm', hatColor: '#9e2624', back: 'ransel', backColor: '#262930', neck: 'syal', ponchoColor: '#2f323b',
    },
    bike: { color: '#26282f', accent: '#f2b928', seatColor: '#6b4228', extra: 'lengkap', boatColor: '#1f7a8c' },
    stats: { agility: 2, riding: 5, mechanic: 4, charisma: 1, luck: 1 },
    traits: ['jawara_lintas', 'pawang_malam'],
  },
  {
    id: 'rimba',
    name: 'Penjelajah Way Kambas',
    desc: 'Rompi safari, topi rimba, kamera wisata, dan ransel. Sigap di kebun dan hutan konservasi.',
    look: {
      skin: '#c98e62', hairStyle: 'belah', hairColor: '#3a261a', facialHair: 'tanpa', eyewear: 'tanpa',
      build: 'sedang', scale: 1.02, outfitStyle: 'rompi', shirtColor: '#3d6e3a', accentColor: '#f6ebd0',
      pantsColor: '#a48d67', sarongStyle: 'sabuk', sarongColor: '#6e4328', shoeColor: '#3a291e',
      hat: 'rimba', hatColor: '#4a6b3a', back: 'ransel', backColor: '#435e3a', neck: 'kamera', ponchoColor: '#2f6b3f',
    },
    bike: { color: '#2d7a4a', accent: '#e6d6b0', seatColor: '#6b4228', extra: 'keranjang', boatColor: '#2d8254' },
    stats: { agility: 4, riding: 2, mechanic: 2, charisma: 1, luck: 4 },
    traits: ['pemburu_harta', 'kopi_liwa'],
  },
  {
    id: 'pantai',
    name: 'Anak Pantai Krui',
    desc: 'Jersey cerah, kacamata hitam, papan selancar di punggung. Jago ombak dan pasir.',
    look: {
      skin: '#99603d', hairStyle: 'panjang', hairColor: '#5c3824', facialHair: 'tanpa', eyewear: 'hitam',
      build: 'ramping', scale: 1, outfitStyle: 'jersey', shirtColor: '#1f8a82', accentColor: '#f6ebd0',
      pantsColor: '#d8c8a4', sarongStyle: 'tanpa', sarongColor: '#24466b', shoeColor: '#d89b28',
      hat: 'topi', hatColor: '#1f7a8c', back: 'papan', backColor: '#23a69b', neck: 'kalung', ponchoColor: '#d9a520',
    },
    bike: { color: '#1f8a88', accent: '#e6d6b0', seatColor: '#c7b084', extra: 'windshield', boatColor: '#1f7a8c' },
    stats: { agility: 5, riding: 2, mechanic: 1, charisma: 2, luck: 3 },
    traits: ['anak_ombak', 'pemburu_harta'],
  },
  {
    id: 'kopi',
    name: 'Peracik Kopi Liwa',
    desc: 'Batik hangat, iket tapis, keranjang kopi, dan irit bensin. Santai menembus kabut pagi.',
    look: {
      skin: '#c98e62', hairStyle: 'pendek', hairColor: '#1c1512', facialHair: 'jenggot', eyewear: 'bulat',
      build: 'sedang', scale: 0.98, outfitStyle: 'batik', shirtColor: '#6c472c', accentColor: '#f2b928',
      pantsColor: '#543b2a', sarongStyle: 'sarung', sarongColor: '#6e4328', shoeColor: '#3a291e',
      hat: 'iket', hatColor: '#5a1420', back: 'keranjang', backColor: '#b87638', neck: 'syal', ponchoColor: '#d9a520',
    },
    bike: { color: '#6f482c', accent: '#f2b928', seatColor: '#6b4228', extra: 'boks', boatColor: '#dca322' },
    stats: { agility: 2, riding: 2, mechanic: 4, charisma: 3, luck: 2 },
    traits: ['kopi_liwa', 'pandai_tawar'],
  },
  {
    id: 'tongkrongan',
    name: 'Musisi Tanjung Karang',
    desc: 'Hoodie santai, gitar akustik di punggung, helm retro. Akrab dan penuh gaya.',
    look: {
      skin: '#e5b892', hairStyle: 'kribo', hairColor: '#1c1512', facialHair: 'tanpa', eyewear: 'bulat',
      build: 'ramping', scale: 0.98, outfitStyle: 'hoodie', shirtColor: '#6c2f72', accentColor: '#f6ebd0',
      pantsColor: '#3b5c82', sarongStyle: 'tanpa', sarongColor: '#5a2b6d', shoeColor: '#ece6da',
      hat: 'helmRetro', hatColor: '#d8c59e', back: 'gitar', backColor: '#b87638', neck: 'kalung', ponchoColor: '#5f3575',
    },
    bike: { color: '#e06922', accent: '#e6d6b0', seatColor: '#6b4228', extra: 'windshield', boatColor: '#e8661f' },
    stats: { agility: 3, riding: 2, mechanic: 1, charisma: 4, luck: 3 },
    traits: ['piil_ramah', 'pandai_tawar'],
  },
  {
    id: 'jawara',
    name: 'Pendekar Ruwa Jurai',
    desc: 'Baju adat tapis hitam-emas, bandana, dan syal berkibar. Tenang melintasi malam.',
    look: {
      skin: '#b4784d', hairStyle: 'kuncir', hairColor: '#1c1512', facialHair: 'brewok', eyewear: 'tanpa',
      build: 'tegap', scale: 1.08, outfitStyle: 'tapis', shirtColor: '#26282e', accentColor: '#f2b928',
      pantsColor: '#1f2229', sarongStyle: 'tapis', sarongColor: '#242024', shoeColor: '#1c1d22',
      hat: 'bandana', hatColor: '#9e2624', back: 'jubah', backColor: '#7a1f24', neck: 'tanpa', ponchoColor: '#2f323b',
    },
    bike: { color: '#c8322b', accent: '#f2b928', seatColor: '#1d1d22', extra: 'bendera', boatColor: '#bd2f28' },
    stats: { agility: 4, riding: 4, mechanic: 2, charisma: 2, luck: 1 },
    traits: ['jawara_lintas', 'pawang_malam'],
  },
];

const HEX_RE = /^#[0-9a-f]{6}$/i;
export const hexToInt = (hex, fallback = 0xc8322b) => (typeof hex === 'string' && HEX_RE.test(hex) ? parseInt(hex.slice(1), 16) : typeof hex === 'number' ? hex : fallback);
export const cleanHex = (hex, fallback) => (typeof hex === 'string' && HEX_RE.test(hex) ? hex.toLowerCase() : fallback);

const validId = (list, value, fallback) => (list.some((x) => x.id === value) ? value : fallback);

export function hatDefaultHex(hat) {
  return HATS.find((h) => h.id === hat)?.defaultHex || '#2563c9';
}

export function defaultCharacter() {
  const base = PRESETS[0];
  return {
    name: 'Kamu',
    preset: base.id,
    look: { ...base.look },
    bike: { ...base.bike },
    stats: { ...base.stats },
    traits: [...base.traits],
  };
}

// Total poin atribut yang tersedia: 13 awal + bonus progres (misi, pantun, kuis) hingga 21.
export function statBudget(state) {
  if (!state) return BASE_STAT_POINTS;
  const fromQuests = Math.min(4, Math.floor((state.done?.length || 0) / 2));
  const fromPantun = Math.min(3, Math.floor((state.pantun?.length || 0) / 4));
  const fromQuiz = Math.min(1, Math.floor((state.quizSolved?.length || 0) / 6));
  return Math.min(MAX_STAT_POINTS, BASE_STAT_POINTS + fromQuests + fromPantun + fromQuiz);
}

export function totalStats(stats) {
  return STAT_DEFS.reduce((sum, s) => sum + (Number(stats?.[s.id]) || MIN_STAT), 0);
}

export function cleanName(raw) {
  const s = String(raw ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
  return s || 'Kamu';
}

export function normalizeCharacter(raw, state = null) {
  const def = defaultCharacter();
  const src = raw && typeof raw === 'object' ? raw : {};
  const srcLook = src.look && typeof src.look === 'object' ? src.look : {};
  const srcBike = src.bike && typeof src.bike === 'object' ? src.bike : {};
  const srcStats = src.stats && typeof src.stats === 'object' ? src.stats : {};

  // Kompatibilitas simpanan lama: bila belum ada character.look.hat, ikuti state.hat.
  const legacyHat = !raw && state && 'hat' in state ? state.hat : undefined;
  const rawHat = srcLook.hat !== undefined ? srcLook.hat : legacyHat !== undefined ? legacyHat : def.look.hat;
  const hat = validId(HATS, rawHat === 'none' ? null : rawHat, null);

  const look = {
    skin: cleanHex(srcLook.skin, def.look.skin),
    hairStyle: validId(HAIR_STYLES, srcLook.hairStyle, def.look.hairStyle),
    hairColor: cleanHex(srcLook.hairColor, def.look.hairColor),
    facialHair: validId(FACIAL_HAIRS, srcLook.facialHair, def.look.facialHair),
    eyewear: validId(EYEWEARS, srcLook.eyewear, def.look.eyewear),
    build: validId(BUILDS, srcLook.build, def.look.build),
    scale: Math.round(clamp(Number(srcLook.scale) || def.look.scale, 0.86, 1.12) * 100) / 100,
    outfitStyle: validId(OUTFIT_STYLES, srcLook.outfitStyle, def.look.outfitStyle),
    shirtColor: cleanHex(srcLook.shirtColor, def.look.shirtColor),
    accentColor: cleanHex(srcLook.accentColor, def.look.accentColor),
    pantsColor: cleanHex(srcLook.pantsColor, def.look.pantsColor),
    sarongStyle: validId(SARONG_STYLES, srcLook.sarongStyle, def.look.sarongStyle),
    sarongColor: cleanHex(srcLook.sarongColor, def.look.sarongColor),
    shoeColor: cleanHex(srcLook.shoeColor, def.look.shoeColor),
    hat,
    hatColor: cleanHex(srcLook.hatColor, hatDefaultHex(hat)),
    back: validId(BACK_ITEMS, srcLook.back, def.look.back),
    backColor: cleanHex(srcLook.backColor, def.look.backColor),
    neck: validId(NECK_ITEMS, srcLook.neck, def.look.neck),
    ponchoColor: cleanHex(srcLook.ponchoColor, def.look.ponchoColor),
  };

  const bike = {
    color: cleanHex(srcBike.color, def.bike.color),
    accent: cleanHex(srcBike.accent, def.bike.accent),
    seatColor: cleanHex(srcBike.seatColor, def.bike.seatColor),
    extra: validId(BIKE_EXTRAS, srcBike.extra, def.bike.extra),
    boatColor: cleanHex(srcBike.boatColor, def.bike.boatColor),
  };

  const budget = statBudget(state);
  const stats = {};
  for (const d of STAT_DEFS) stats[d.id] = clamp(Math.round(Number(srcStats[d.id]) || def.stats[d.id]), MIN_STAT, MAX_STAT);
  let over = totalStats(stats) - budget;
  for (let pass = 0; pass < 5 && over > 0; pass++) {
    for (const d of [...STAT_DEFS].reverse()) {
      if (over <= 0) break;
      if (stats[d.id] > MIN_STAT) { stats[d.id]--; over--; }
    }
  }

  const rawTraits = Array.isArray(src.traits) ? src.traits : def.traits;
  const traits = [...new Set(rawTraits.filter((id) => TRAITS.some((t) => t.id === id)))].slice(0, MAX_TRAITS);

  return {
    name: cleanName(src.name),
    preset: typeof src.preset === 'string' ? src.preset : null,
    look,
    bike,
    stats,
    traits,
  };
}

export function cloneCharacter(char, state = null) {
  const c = normalizeCharacter(char, state);
  return {
    name: c.name,
    preset: c.preset,
    look: { ...c.look },
    bike: { ...c.bike },
    stats: { ...c.stats },
    traits: [...c.traits],
  };
}

export function applyPreset(current, presetId, { includeBuild = true, state = null } = {}) {
  const p = PRESETS.find((x) => x.id === presetId);
  if (!p) return cloneCharacter(current, state);
  const next = cloneCharacter(current, state);
  next.preset = p.id;
  next.look = { ...p.look };
  next.bike = { ...p.bike };
  if (includeBuild) {
    next.stats = { ...p.stats };
    next.traits = [...p.traits];
  }
  return normalizeCharacter(next, state);
}

// Konversi konfigurasi look karakter ke argumen fungsi 3D person() di models.js.
export function personOptions(character) {
  const c = normalizeCharacter(character);
  const l = c.look;
  return {
    shirt: hexToInt(l.shirtColor, 0xc8322b),
    accent: hexToInt(l.accentColor, 0xf2b928),
    outfitStyle: l.outfitStyle,
    pants: hexToInt(l.pantsColor, 0x27344f),
    skin: hexToInt(l.skin, 0xc98e62),
    hair: hexToInt(l.hairColor, 0x1c1512),
    hairStyle: l.hairStyle,
    facialHair: l.facialHair,
    eyewear: l.eyewear,
    build: l.build,
    hat: l.hat,
    hatColor: hexToInt(l.hatColor, hexToInt(hatDefaultHex(l.hat), 0x2563c9)),
    sarong: l.sarongStyle === 'tanpa' ? null : hexToInt(l.sarongColor, 0x6f1420),
    sarongStyle: l.sarongStyle,
    shoes: hexToInt(l.shoeColor, 0x3a291e),
    back: l.back,
    backColor: hexToInt(l.backColor, 0x6b472b),
    neck: l.neck,
    scale: l.scale,
  };
}

export function motorbikeOptions(character) {
  const c = normalizeCharacter(character);
  return {
    color: hexToInt(c.bike.color, 0xc8322b),
    accent: hexToInt(c.bike.accent, 0x1d1d22),
    seatColor: hexToInt(c.bike.seatColor, 0x1d1d22),
    extra: c.bike.extra,
    boatColor: hexToInt(c.bike.boatColor, 0xe8661f),
    ponchoColor: hexToInt(c.look.ponchoColor, 0x1f5c8a),
  };
}

// Menghitung semua pengubah gameplay dari 5 atribut + maksimal 2 bakat.
export function characterMods(character) {
  const c = normalizeCharacter(character);
  const s = c.stats;
  const has = (id) => c.traits.includes(id);

  const agi = s.agility - 3;
  const rid = s.riding - 3;
  const mec = s.mechanic - 3;
  const cha = s.charisma - 3;
  const luk = s.luck - 3;

  const priceFactor = (1 - cha * 0.06) * (has('pandai_tawar') ? 0.82 : 1);
  const repairFactor = (1 - mec * 0.07) * (has('pandai_tawar') ? 0.82 : 1);

  return {
    // Gerak kaki & perahu
    footSpeedMul: 1 + agi * 0.08,
    jumpMul: 1 + agi * 0.07,
    fallDurationMul: clamp(1 - agi * 0.1, 0.72, 1.25),
    slopeResist: has('kopi_liwa') ? 0.7 : 0,
    sandWaterBoost: has('anak_ombak') ? 1.38 : 1,
    boatSpeedMul: (1 + agi * 0.03) * (has('anak_ombak') ? 1.25 : 1),

    // Motor & kendali
    motorBoostMul: 1 + rid * 0.055,
    gripMul: 1 + rid * 0.06,
    wobbleMul: clamp(1 - rid * 0.12, 0.65, 1.3),
    holeDragMul: clamp((1 - rid * 0.09) * (has('jawara_lintas') ? 0.78 : 1), 0.55, 1.25),
    shockMul: clamp((1 - rid * 0.08) * (has('jawara_lintas') ? 0.75 : 1), 0.55, 1.2),
    crashFallMul: 1 + rid * 0.09,

    // Ketahanan & bensin
    tireWearMul: clamp((1 - mec * 0.13) * (has('jawara_lintas') ? 0.7 : 1), 0.45, 1.3),
    fuelUseMul: clamp(1 - mec * 0.11, 0.72, 1.25),

    // Ekonomi & sosial
    priceMul: clamp(priceFactor, 0.65, 1.2),
    repairPriceMul: clamp(repairFactor, 0.65, 1.2),
    rapportGain: Math.max(1, 1 + (s.charisma >= 4 ? 1 : 0) + (has('piil_ramah') ? 1 : 0)),
    effectiveRepBonus: cha * 4 + (has('piil_ramah') ? 10 : 0),
    startRepBonus: has('piil_ramah') ? 12 : 0,
    startMoneyBonus: has('cucu_tamong') ? 15000 : 0,

    // Jelajah, buff, hadiah, keamanan malam
    pickupRadiusMul: (1 + luk * 0.16) * (has('pemburu_harta') ? 1.45 : 1),
    coinValue: Math.max(350, Math.round((500 + luk * 75 + (has('pemburu_harta') ? 200 : 0)) / 50) * 50),
    buffDurationMul: (1 + luk * 0.15) * (has('kopi_liwa') ? 1.6 : 1),
    rewardMul: (1 + Math.max(0, luk) * 0.04) * (has('cucu_tamong') ? 1.15 : 1),
    begalWaitMul: has('pawang_malam') ? 1.45 : 1,
    honkHoldMul: has('pawang_malam') ? 1.65 : 1,
    robShareMul: clamp((1 - luk * 0.09) * (has('pawang_malam') ? 0.75 : 1), 0.5, 1.2),
  };
}

// Ringkasan singkat efek nyata karakter untuk ditampilkan di UI.
export function summarizeEffects(character) {
  const m = characterMods(character);
  const pct = (v) => `${v >= 1 ? '+' : ''}${Math.round((v - 1) * 100)}%`;
  return [
    { label: 'Lari', value: pct(m.footSpeedMul) },
    { label: 'Tenaga Motor', value: pct(m.motorBoostMul) },
    { label: 'Awet Ban', value: pct(2 - m.tireWearMul) },
    { label: 'Irit Bensin', value: pct(2 - m.fuelUseMul) },
    { label: 'Harga Jajan', value: pct(m.priceMul) },
    { label: 'Koin Jalan', value: `Rp${m.coinValue.toLocaleString('id-ID')}` },
  ];
}

export function randomizeCharacter(current, { state = null, includeBuild = false, rand = Math.random } = {}) {
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const next = cloneCharacter(current, state);
  next.preset = null;
  const hat = rand() < 0.8 ? pick(HATS.slice(1)).id : null;
  next.look = {
    skin: pick(SKIN_TONES).hex,
    hairStyle: pick(HAIR_STYLES).id,
    hairColor: pick(HAIR_COLORS).hex,
    facialHair: rand() < 0.35 ? pick(FACIAL_HAIRS.slice(1)).id : 'tanpa',
    eyewear: rand() < 0.45 ? pick(EYEWEARS.slice(1)).id : 'tanpa',
    build: pick(BUILDS).id,
    scale: Math.round((0.92 + rand() * 0.16) * 50) / 50,
    outfitStyle: pick(OUTFIT_STYLES).id,
    shirtColor: pick(SHIRT_COLORS).hex,
    accentColor: pick(ACCENT_COLORS).hex,
    pantsColor: pick(PANTS_COLORS).hex,
    sarongStyle: rand() < 0.42 ? pick(SARONG_STYLES.slice(1)).id : 'tanpa',
    sarongColor: pick(SARONG_COLORS).hex,
    shoeColor: pick(SHOE_COLORS).hex,
    hat,
    hatColor: hat === 'peci' || hat === 'caping' || hat === 'siger' ? hatDefaultHex(hat) : pick(HAT_COLORS).hex,
    back: rand() < 0.72 ? pick(BACK_ITEMS.slice(1)).id : 'tanpa',
    backColor: pick(BACK_COLORS).hex,
    neck: rand() < 0.45 ? pick(NECK_ITEMS.slice(1)).id : 'tanpa',
    ponchoColor: pick(PONCHO_COLORS).hex,
  };
  next.bike = {
    color: pick(BIKE_COLORS).hex,
    accent: pick(BIKE_ACCENTS).hex,
    seatColor: pick(BIKE_SEAT_COLORS).hex,
    extra: pick(BIKE_EXTRAS).id,
    boatColor: pick(BOAT_COLORS).hex,
  };
  if (includeBuild) {
    const budget = statBudget(state);
    const stats = Object.fromEntries(STAT_DEFS.map((d) => [d.id, MIN_STAT]));
    let rem = budget - STAT_DEFS.length * MIN_STAT;
    while (rem > 0) {
      const k = pick(STAT_DEFS).id;
      if (stats[k] < MAX_STAT) { stats[k]++; rem--; }
    }
    const pool = [...TRAITS];
    const traits = [];
    while (traits.length < MAX_TRAITS && pool.length) {
      const idx = Math.floor(rand() * pool.length);
      traits.push(pool.splice(idx, 1)[0].id);
    }
    next.stats = stats;
    next.traits = traits;
  }
  return normalizeCharacter(next, state);
}
