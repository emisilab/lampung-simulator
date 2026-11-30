// Titik mulai (pintu masuk Lampung) dan misi perjalanan antarkota. Data dan aturan murni, bisa dites.
// Semua teks di sini hanya tampil di layar (tidak diucapkan), jadi tidak perlu rekaman suara.
import { place, village, gate } from '../world/geo.js';

export const pointOf = (id) => place(id) || village(id) || gate(id) || null;

export const DISCLAIMER = 'Jarak dan waktu dihitung dari peta mini game, bukan data lalu lintas. Jadwal, tarif, dan akses wisata bisa berubah: cek Google Maps dan sumber resmi sebelum berangkat.';

// at null = mulai di rumah Tamong seperti cerita asli.
export const STARTS = [
  {
    id: 'rumah', at: null, name: 'Rumah Tamong, Bandar Lampung', from: 'Sudah di kota', journey: null,
    desc: 'Langsung mulai cerita Begawi dari ibu kota provinsi.',
    arrive: 'Kamu sudah sampai di depan Nuwo Sesat. Tamong menunggu.',
  },
  {
    id: 'bakauheni', at: 'pelabuhan', name: 'Pelabuhan Bakauheni', from: 'Dari Pulau Jawa lewat darat', journey: 'gerbang_sumatra',
    desc: 'Turun dari feri Merak–Bakauheni, lalu menyusuri Jalan Lintas Sumatra ke Bandar Lampung.',
    arrive: 'Kapal sudah sandar. Menara Siger terlihat di bukit dekat pelabuhan. Selamat datang di Sumatra!',
    tips: [
      'Penyeberangan Merak–Bakauheni lazimnya sekitar 2 jam di laut, di luar antrean. Saat mudik dan libur panjang antreannya bisa lama.',
      'Tiket feri dibeli daring (Ferizy milik ASDP) sebelum tiba di pelabuhan.',
      'Ke Bandar Lampung ada dua pilihan: Tol Trans-Sumatra (lebih cepat, berbayar, khusus roda empat ke atas) atau Jalan Lintas Sumatra lewat Kalianda. Game ini menyusuri jalan lintas karena naik motor.',
    ],
  },
  {
    id: 'bandara', at: 'bandara', name: 'Bandara Radin Inten II', from: 'Naik pesawat', journey: 'mendarat',
    desc: 'Mendarat di Natar, Lampung Selatan, lalu masuk ke Bandar Lampung.',
    arrive: 'Pesawat sudah parkir. Si Jalu entah bagaimana sudah menunggu di depan terminal.',
    tips: [
      'Bandara Radin Inten II ada di Natar, Lampung Selatan, di luar Kota Bandar Lampung. Sisakan waktu untuk perjalanan ke kota.',
      'Pilihan ke kota: taksi bandara, ojek atau taksi daring, dan jemputan. Tanyakan titik jemput resmi di terminal.',
    ],
  },
  {
    id: 'utara', at: 'menggala', name: 'Menggala (jalur utara)', from: 'Dari Sumatra Selatan', journey: 'lintas_utara',
    desc: 'Masuk dari arah Palembang lewat Mesuji, lalu turun ke selatan.',
    arrive: 'Perjalanan panjang dari utara berhenti sebentar di Menggala, kota tua di tepi Way Tulang Bawang.',
    tips: [
      'Bagian utara jaraknya panjang dan banyak melewati kebun. Isi bensin selagi dekat permukiman.',
      'Hindari memaksakan diri berkendara malam di ruas yang belum dikenal. Istirahat di kota terdekat.',
    ],
  },
  {
    id: 'barat', at: 'krui', name: 'Krui (Pesisir Barat)', from: 'Dari Bengkulu', journey: 'pesisir_barat',
    desc: 'Masuk lewat jalur pantai barat, lalu naik ke dataran tinggi Lampung Barat.',
    arrive: 'Ombak Samudra Hindia menyambut. Dari sini jalan akan menanjak ke Liwa.',
    tips: [
      'Jalur Krui–Liwa berkelok dan membelah hutan Bukit Barisan Selatan. Rawan longsor saat hujan lebat, jadi cek kabar jalan dulu.',
      'Liwa berada di dataran tinggi dan udaranya sejuk. Siapkan jaket.',
    ],
  },
];

export const startById = (id) => STARTS.find((s) => s.id === id) || STARTS[0];

// Tiap persinggahan: tempat tujuan, apa yang ada di sana, dan saran praktis.
export const JOURNEYS = [
  {
    id: 'gerbang_sumatra', title: 'Gerbang Sumatra: Bakauheni ke Bandar Lampung', origin: 'pelabuhan', reward: 40000,
    summary: 'Rute pertama kebanyakan pendatang dari Jawa.',
    stops: [
      { id: 'siger', see: 'Menara berbentuk mahkota siger di bukit dekat pelabuhan, penanda titik nol Sumatra.', tip: 'Masuk lewat jalan akses lalu parkir di halaman. Dari ketinggian terlihat Selat Sunda dan kapal feri.' },
      { id: 'kalianda', see: 'Ibu kota Kabupaten Lampung Selatan di kaki Gunung Rajabasa.', tip: 'Dari Dermaga Canti perahu berangkat ke pulau-pulau di Selat Sunda. Akses ke kawasan Krakatau mengikuti aturan resmi.' },
      { id: 'balam', see: 'Ibu kota provinsi: gabungan Tanjung Karang dan Teluk Betung, kota di antara bukit dan teluk.', tip: 'Cari penginapan di sini kalau mau menjelajah beberapa hari. Oleh-oleh keripik pisang mudah ditemukan.' },
    ],
  },
  {
    id: 'mendarat', title: 'Baru Mendarat: Bandara, Kota, lalu Pringsewu', origin: 'bandara', reward: 35000,
    summary: 'Kenalan dengan kota, lalu mampir ke jalur barat.',
    stops: [
      { id: 'balam', see: 'Pusat kota, tugu gajah, dan sentra oleh-oleh.', tip: 'Jalan dalam kota ramai pada jam berangkat dan pulang kerja.' },
      { id: 'bagelen', see: 'Desa di Pesawaran tempat rombongan kolonisasi pertama dari Jawa menetap pada 1905.', tip: 'Cocok untuk memahami mengapa banyak warga Lampung berbahasa Jawa.' },
      { id: 'pringsewu', see: 'Kota dagang di jalur barat. Namanya berarti seribu bambu.', tip: 'Dari sini jalan bercabang ke Kota Agung dan ke Teluk Kiluan.' },
    ],
  },
  {
    id: 'timur', title: 'Ke Timur: Metro, Situs Purba, dan Way Kambas', origin: 'balam', reward: 45000,
    summary: 'Kota pendidikan, jejak megalitik, dan gajah sumatra.',
    stops: [
      { id: 'metro', see: 'Kota yang tertata, berkembang dari permukiman kolonisasi.', tip: 'Titik istirahat yang enak sebelum lanjut ke Lampung Timur.' },
      { id: 'pugung', see: 'Taman purbakala dengan punden berundak dan menhir.', tip: 'Pakai alas kaki nyaman dan hormati batu-batu situs: jangan dipanjat.' },
      { id: 'kambas', see: 'Taman nasional, habitat gajah sumatra yang terancam punah.', tip: 'Cek jam buka dan status kunjungan sebelum berangkat. Jangan memberi makan satwa liar.' },
    ],
  },
  {
    id: 'lintas_utara', title: 'Turun dari Utara: Menggala ke Bandar Lampung', origin: 'menggala', reward: 50000,
    summary: 'Dari tepi Way Tulang Bawang sampai ke teluk.',
    stops: [
      { id: 'tubaba', see: 'Islamic Center Tubaba dengan masjid tanpa kubah rancangan Andra Matin.', tip: 'Ini tempat ibadah. Berpakaian sopan.' },
      { id: 'terbanggi', see: 'Lampung Tengah dengan hamparan kebun nanas dan singkong.', tip: 'Truk hasil kebun sering lewat. Jaga jarak saat menyalip.' },
      { id: 'metro', see: 'Kota pendidikan yang rapi.', tip: 'Dari Metro bisa belok ke timur menuju Way Kambas.' },
      { id: 'balam', see: 'Akhir perjalanan: ibu kota provinsi.', tip: 'Dari sini semua penjuru Lampung bisa dijangkau.' },
    ],
  },
  {
    id: 'pesisir_barat', title: 'Ombak ke Kabut: Krui sampai Ranau', origin: 'krui', reward: 45000,
    summary: 'Pantai peselancar, hutan damar, kopi, dan danau.',
    stops: [
      { id: 'tanjungsetia', see: 'Kampung pantai yang ombaknya dikenal peselancar mancanegara.', tip: 'Ombak dan arus Samudra Hindia kuat. Berenang hanya di tempat yang dinyatakan aman oleh warga.' },
      { id: 'liwa', see: 'Ibu kota Lampung Barat di dataran tinggi, negeri kopi robusta.', tip: 'Pagi sering berkabut. Nyalakan lampu dan pelan-pelan.' },
      { id: 'sekalabrak', see: 'Tanah adat Sekala Brak, tidak jauh dari tepi Danau Ranau.', tip: 'Saat berkunjung ke rumah adat, minta izin dulu sebelum masuk atau memotret.' },
    ],
  },
  {
    id: 'teluk', title: 'Teluk Selatan: Pringsewu ke Kiluan', origin: 'balam', reward: 40000,
    summary: 'Dari sawah ke teluk tempat lumba-lumba melintas.',
    stops: [
      { id: 'pringsewu', see: 'Hamparan sawah dan pasar yang ramai.', tip: 'Isi bensin dan ambil uang tunai di sini sebelum ke arah teluk.' },
      { id: 'kiluan', see: 'Teluk di Tanggamus yang perairannya sering dilintasi lumba-lumba.', tip: 'Kemunculan lumba-lumba tidak bisa dijamin. Berangkat pagi dan pakai pelampung.' },
      { id: 'gigihiu', see: 'Pekon pesisir di arah Pantai Gigi Hiu yang berbatu karang tajam.', tip: 'Jalan menuju pantai bisa berat. Tanyakan kondisi terbaru ke warga.' },
    ],
  },
];

export const journeyById = (id) => JOURNEYS.find((j) => j.id === id) || null;

// Seberapa dekat dianggap sampai.
export const arriveRadius = (p) => p.pad + 8;

// Tujuan perjalanan sekarang. step -1 berarti masih menuju titik berangkat.
export function journeyTarget(progress) {
  const j = journeyById(progress?.id);
  if (!j) return null;
  if (progress.step < 0) return { point: pointOf(j.origin), stop: null, journey: j };
  const stop = j.stops[progress.step];
  return stop ? { point: pointOf(stop.id), stop, journey: j } : null;
}

export const reached = (pos, point) => Math.hypot(pos.x - point.x, pos.z - point.z) < arriveRadius(point);

// Maju satu langkah. done true kalau persinggahan terakhir sudah dicapai.
export function advanceJourney(state) {
  const j = journeyById(state.journey?.id);
  if (!j) return null;
  const step = state.journey.step + 1;
  if (step < j.stops.length) {
    state.journey = { id: j.id, step };
    return { journey: j, done: false, first: false };
  }
  state.journeysDone ||= [];
  const first = !state.journeysDone.includes(j.id);
  if (first) state.journeysDone.push(j.id);
  state.journey = null;
  return { journey: j, done: true, first };
}
