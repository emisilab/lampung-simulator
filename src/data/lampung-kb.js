// Knowledge Base Provinsi Lampung — data murni untuk dunia game, cuaca/musim, peta,
// fakta perjalanan, ensiklopedia Pustaka Lampung, dan kuis wawasan.
// Rujukan utama: BPS Provinsi Lampung (2024–2025), BMKG Lampung, PVMBG, KLHK, Kemendikbudristek.

export const LAMPUNG_OVERVIEW = {
  name: 'Provinsi Lampung',
  capital: 'Kota Bandar Lampung',
  motto: 'Sang Bumi Ruwa Jurai',
  mottoMeaning: 'Satu bumi yang dihuni dua jurai (dua aliran masyarakat adat utama: Saibatin dan Pepadun) serta beragam suku bangsa dalam satu keluarga.',
  founded: '18 Maret 1964',
  legalBasis: 'Undang-Undang Nomor 14 Tahun 1964 (pemekaran dari Provinsi Sumatera Selatan)',
  areaKm2: 33570.76,
  population: '±9,4–9,5 juta jiwa (BPS 2024–2025)',
  density: '±281–286 jiwa/km²',
  regenciesCount: 13,
  citiesCount: 2,
  totalRegions: 15,
  highestPeak: 'Gunung Pesagi (±2.262 mdpl, Lampung Barat)',
  coordinates: '3°45\' LS – 6°45\' LS, 103°40\' BT – 105°50\' BT',
  borders: {
    utara: 'Provinsi Sumatera Selatan dan Provinsi Bengkulu',
    selatan: 'Selat Sunda',
    timur: 'Laut Jawa',
    barat: 'Samudra Hindia',
  },
  historyTimeline: [
    { era: 'Prasejarah – Klasik', title: 'Peradaban Megalitikum & Sekala Brak', note: 'Situs Pugung Raharjo (Lampung Timur) dan Batu Brak (Lampung Barat) merekam jejak megalitik, diikuti berdirinya Kerajaan Adat Paksi Pak Sekala Brak di lereng Gunung Pesagi sebagai cikal bakal masyarakat adat Lampung.' },
    { era: 'Abad ke-16 – 18', title: 'Era Emas Lada Hitam & Kesultanan Banten', note: 'Lampung terkenal di perdagangan dunia lewat komoditas Lampung Black Pepper, menjalin hubungan politik dan niaga erat dengan Kesultanan Banten.' },
    { era: 'Abad ke-19 (1856)', title: 'Perjuangan Pahlawan Nasional Radin Inten II', note: 'Keratuan Darah Putih di Lampung Selatan dipimpin Radin Inten II melakukan perlawanan heroik terhadap kolonial Belanda, melahirkan pula tradisi sakral Tupping 12 Wajah.' },
    { era: '27 Agustus 1883', title: 'Letusan Dahsyat Gunung Krakatau', note: 'Salah satu erupsi vulkanik terbesar dalam sejarah modern di Selat Sunda, meruntuhkan Krakatau purba, memicu tsunami besar, dan melahirkan Anak Krakatau pada 1927–1930.' },
    { era: 'November 1905', title: 'Kolonisasi Gedong Tataan (Titik Nol Transmigrasi)', note: '155 KK dari Karesidenan Kedu (Jawa Tengah) dipindahkan ke Desa Bagelen, Gedong Tataan — awal mula sejarah transmigrasi Indonesia yang membentuk Lampung sebagai Miniatur Indonesia.' },
    { era: '18 Maret 1964', title: 'Lahirnya Provinsi Lampung', note: 'Berdasarkan UU No. 14 Tahun 1964, Keresidenan Lampung resmi menjadi provinsi otonom yang terpisah dari Sumatera Selatan.' },
  ],
};

export const PIIL_PESENGGIRI = [
  { name: 'Piil Pesenggiri', meaning: 'Harga diri, martabat, keluhuran budi, dan rasa malu bila melanggar kehormatan serta norma sosial.' },
  { name: 'Juluk Adok', meaning: 'Gelar atau nama baik adat yang membawa tanggung jawab moral untuk menjaga perilaku terpuji.' },
  { name: 'Nemui Nyimah', meaning: 'Sikap ramah-tamah, bermurah hati, dan terbuka menyambut tamu dengan penghormatan tinggi.' },
  { name: 'Nengah Nyappur', meaning: 'Gemar bergaul luas, membaur tanpa sekat suku/golongan, dan aktif dalam kehidupan bermasyarakat.' },
  { name: 'Sakai Sambayan', meaning: 'Semangat gotong royong, tolong-menolong, dan solidaritas sosial demi kebaikan bersama.' },
];

export const ADAT_COMPARISON = [
  { aspect: 'Wilayah Adat', saibatin: 'Pesisir & barat-selatan: Pesisir Barat, Lampung Barat (Sekala Brak), Tanggamus, Pesawaran pesisir, Lampung Selatan, Teluk Betung.', pepadun: 'Pedalaman, tengah & utara: Abung Siwo Mego (Lampung Utara, Tengah, Timur), Megou Pak Tulang Bawang, Pubian Telu Suku, Way Kanan/Sungkai.' },
  { aspect: 'Kepemimpinan', saibatin: 'Aristokratis & garis keturunan lurus (Sai Batin = satu junjungan/pemimpin adat, mis. Paksi Pak Sekala Brak).', pepadun: 'Lebih terbuka/egaliter; gelar adat (Penyimbang, Suttan) dapat diraih melalui musyawarah dan upacara Begawi Cakak Pepadun.' },
  { aspect: 'Mahkota Siger', saibatin: 'Siger berlekuk 7 — melambangkan 7 tingkatan gelar/marga bangsawan pesisir.', pepadun: 'Siger berlekuk 9 — melambangkan 9 marga/jurai penyatu (seperti di Menara Siger Bakauheni).' },
  { aspect: 'Dialek Utama', saibatin: 'Dominan Dialek A (Api).', pepadun: 'Dialek O (Nyo) di Abung & Tulang Bawang; Dialek A (Api) di Pubian, Way Kanan & Sungkai.' },
  { aspect: 'Warna & Busana', saibatin: 'Dominan merah menyala berpadu emas dan kain tapis.', pepadun: 'Dominan putih, kuning keemasan, dan kain tapis.' },
  { aspect: 'Rumah Adat', saibatin: 'Lamban Pesagi dan Gedung Dalom.', pepadun: 'Nuwo Sesat (balai adat musyawarah) dan Nuwo Balak.' },
  { aspect: 'Pesta Adat Besar', saibatin: 'Nayuh (arak-arakan Butabuh & Pencak Khakot).', pepadun: 'Begawi (Cakak Pepadun di atas singgasana kayu).' },
];

export const DEMOGRAPHY_ETHNICS = [
  { group: 'Suku Jawa', share: '±64%', notes: 'Mayoritas akibat sejarah kolonisasi 1905 dan transmigrasi nasional; tersebar merata di hampir semua kabupaten/kota.' },
  { group: 'Suku Lampung (Asli)', share: '±13,6%', notes: 'Masyarakat pribumi pewaris adat Saibatin dan Pepadun di seluruh 15 kabupaten/kota.' },
  { group: 'Suku Sunda', share: '±11,9%', notes: 'Banyak bermukim di wilayah agraris Pesawaran, Lampung Selatan, Tanggamus, Pringsewu, dan Lampung Tengah.' },
  { group: 'Melayu / Semendo / Palembang / Ogan / Komering', share: '±5–6%', notes: 'Berkembang di wilayah perbatasan utara-barat seperti Lampung Utara, Way Kanan, Lampung Barat, dan Mesuji.' },
  { group: 'Suku Bali', share: '±1,4%', notes: 'Membentuk kantong permukiman budaya Bali lengkap dengan pura di Seputih Raman (Lampung Tengah), Way Jepara, Mesuji, dan Lampung Selatan.' },
  { group: 'Banten, Minangkabau, Batak, Tionghoa, Bugis & lainnya', share: '±3–4%', notes: 'Kuat di pusat perdagangan dan pelabuhan Bandar Lampung, Kota Metro, Kalianda, dan pesisir.' },
];

export const CULTURAL_HERITAGE = [
  { kind: 'Upacara', name: 'Begawi Cakak Pepadun', area: 'Lampung Pepadun', desc: 'Upacara adat agung penganugerahan gelar adat di atas singgasana kayu (pepadun) yang menyatukan keluarga besar — menjadi kisah utama di Lampung Simulator.' },
  { kind: 'Upacara', name: 'Nayuh', area: 'Lampung Saibatin', desc: 'Pesta adat pernikahan atau syukuran besar masyarakat pesisir, diiringi arak-arakan Butabuh dan atraksi Pencak Khakot.' },
  { kind: 'Tradisi', name: 'Sekura Cakak Buah', area: 'Lampung Barat', desc: 'Pesta topeng pasca-Idulfitri yang memadukan Sekura Betik (topeng halus) dan Sekura Kamak (topeng jenaka) bersama lomba panjat pinang sebagai ajang silaturahmi.' },
  { kind: 'Tradisi', name: 'Tupping 12 Wajah', area: 'Kalianda, Lampung Selatan', desc: 'Dua belas topeng kayu sakral Keratuan Darah Putih yang melambangkan pasukan pengawal rahasia Radin Inten II; jumlah dan ekspresinya mutlak tidak boleh diubah.' },
  { kind: 'Tari', name: 'Tari Sigeh Pengunten', area: 'Seluruh Lampung', desc: 'Tari resmi penyambutan tamu agung mengenakan Siger dan membawa tepak sirih sebagai wujud falsafah Nemui Nyimah.' },
  { kind: 'Tari', name: 'Tari Bedana & Tari Melinting', area: 'Pesisir & Lampung Timur', desc: 'Tari Bedana bernapaskan Islam yang dinamis dengan gambus/rebana; Tari Melinting adalah tarian keraton bersejarah Marga Melinting menggunakan kipas.' },
  { kind: 'Musik', name: 'Gamolan Pekhing & Talo Balak', area: 'Seluruh Lampung', desc: 'Gamolan Pekhing (Cetik) terbuat dari bilah bambu berlaras pentatonis; Talo Balak adalah perangkat kulintang, gong, dan gendang pengiring upacara adat.' },
  { kind: 'Wastra', name: 'Kain Tapis, Kain Kapal & Pelepai', area: 'Seluruh Lampung', desc: 'Kain Tapis disulam benang emas/perak berbulan-bulan; Kain Kapal dan Pelepai adalah wastra kuno bermotif perahu yang melambangkan perjalanan fase kehidupan.' },
  { kind: 'Arsitektur', name: 'Nuwo Sesat & Lamban Pesagi', area: 'Pepadun & Saibatin', desc: 'Rumah panggung kayu khas Lampung yang tahan kelembapan tropis dan lentur terhadap gempa; Nuwo Sesat berfungsi sebagai balai musyawarah para Penyimbang.' },
];

export const LAMPUNG_DICTIONARY = [
  { id: 'salam', indo: 'Permisi / Salam hormat', dialekA: 'Tabik pun', dialekO: 'Tabik pun', note: 'Dijawab dengan "Iya pun".' },
  { id: 'kabar', indo: 'Apa kabar?', dialekA: 'Api kabar?', dialekO: 'Nyo / Nyow kabar?', note: 'Sapaan akrab saat bertemu.' },
  { id: 'baik', indo: 'Bagus / Baik', dialekA: 'Helau / Betik / Wawai', dialekO: 'Wawai', note: '"Wawai" sangat populer lintas daerah.' },
  { id: 'saya', indo: 'Saya / Aku', dialekA: 'Nyak / Ikam', dialekO: 'Nyak / Ikam', note: '"Ikam" adalah bentuk lebih halus/sopan.' },
  { id: 'kamu', indo: 'Kamu / Anda', dialekA: 'Niku / Puskam', dialekO: 'Nikeu / Puskam', note: '"Puskam" dipakai kepada orang lebih tua.' },
  { id: 'apa', indo: 'Apa', dialekA: 'Api', dialekO: 'Nyo / Nyow', note: 'Kata kunci penamaan dua dialek utama Lampung.' },
  { id: 'makan', indo: 'Makan', dialekA: 'Mengan', dialekO: 'Mengan', note: 'Sama pada kedua dialek.' },
  { id: 'mau', indo: 'Mau / Hendak', dialekA: 'Haga', dialekO: 'Ago', note: 'Contoh: "Haga guk pa?" (Mau ke mana?).' },
  { id: 'sudah', indo: 'Sudah', dialekA: 'Ghadu', dialekO: 'Ghadeu', note: 'Contoh: "Nyak ghadu mengan" (Saya sudah makan).' },
  { id: 'pulang', indo: 'Pulang', dialekA: 'Mulang', dialekO: 'Mulang', note: 'Sering dipakai saat merantau pulang kampung.' },
  { id: 'rumah', indo: 'Rumah', dialekA: 'Lamban', dialekO: 'Nuwo', note: 'Tampak pada nama Lamban Pesagi & Nuwo Sesat.' },
  { id: 'kampung', indo: 'Desa / Kampung', dialekA: 'Pekon', dialekO: 'Tiyuh / Anek', note: 'Nama administratif desa di Tanggamus & Lampung Barat memakai "Pekon".' },
  { id: 'air', indo: 'Air / Sungai', dialekA: 'Way', dialekO: 'Way', note: 'Asal nama Way Kambas, Way Kanan, Way Seputih, Way Halim.' },
  { id: 'orang', indo: 'Orang', dialekA: 'Ulun', dialekO: 'Jimo / Ulun', note: '"Ulun Lampung" berarti orang Lampung.' },
  { id: 'kakek', indo: 'Kakek', dialekA: 'Tamong', dialekO: 'Datuk / Tamong', note: 'Tokoh kakek pemain di Lampung Simulator.' },
  { id: 'nenek', indo: 'Nenek', dialekA: 'Kajong', dialekO: 'Nyai / Kajong', note: 'Sapaan hormat untuk nenek.' },
  { id: 'kakak_pr', indo: 'Kakak perempuan', dialekA: 'Atu / Wo', dialekO: 'Wo / Atu', note: 'Dipakai oleh karakter Atu Melia di Pringsewu.' },
  { id: 'kakak_lk', indo: 'Kakak laki-laki', dialekA: 'Kiyai / Dang', dialekO: 'Udo / Kiyai', note: 'Sapaan akrab kakak laki-laki.' },
  { id: 'muda', indo: 'Pemudi / Pemuda', dialekA: 'Muli / Mekhanai', dialekO: 'Mulei / Meghanai', note: 'Dikenal lewat ajang duta wisata Muli Mekhanai.' },
  { id: 'terima_kasih', indo: 'Terima kasih', dialekA: 'Teghima kasih', dialekO: 'Teghimo kasih', note: 'Ungkapan sopan setelah dibantu.' },
  { id: 'jalan', indo: 'Jalan', dialekA: 'Ghanglaya / Ranggaya', dialekO: 'Ghanglayo', note: 'Juga merujuk jalan besar.' },
  { id: 'laut', indo: 'Laut', dialekA: 'Lawok', dialekO: 'Lawet / Lawok', note: 'Akrab bagi masyarakat pesisir Saibatin.' },
];

export const AKSARA_LAMPUNG = {
  name: 'Had Lampung (KaGaNga)',
  origin: 'Berakar dari aksara Pallawa India Selatan yang berakulturasi dengan penanda bunyi lokal dan Arab; diajarkan sebagai muatan lokal di sekolah-sekolah Lampung.',
  childCount: 12,
  childNote: 'Selain 20 induk huruf (Kelabai Surat) bervokal bawaan "a", terdapat 12 anak huruf (Benah Surat) di atas, bawah, dan samping untuk bunyi i, u, e, o, ai, au, ng, r, h, n, serta tanda mati (nengen).',
  letters: ['Ka', 'Ga', 'Nga', 'Pa', 'Ba', 'Ma', 'Ta', 'Da', 'Na', 'Ca', 'Ja', 'Nya', 'Ya', 'A', 'La', 'Ra', 'Sa', 'Wa', 'Ha', 'Gha'],
};

// Musim Lampung berdasarkan pola BMKG — langsung dipakai untuk simulasi Weather di game.
export const SEASONS_KB = {
  hujan: {
    id: 'hujan',
    name: 'Musim Hujan',
    shortName: 'Hujan',
    months: 'Oktober/November – Maret/April',
    wind: 'Angin Muson Barat (lembap dari Samudra Hindia)',
    summary: 'Curah hujan tinggi disertai petir dan angin kencang. Lampung Barat dan Pesisir Barat umumnya masuk musim hujan paling awal (dasarian III Oktober).',
    roadEffect: 'Jalan berlubang cepat tergenang lumpur, aspal dan tanah merah sangat licin, jarak rem memanjang, dan jalan mengering jauh lebih lambat.',
    natureNote: 'Kabut pegunungan Liwa menebal sejak dini hari; jalur Bukit Barisan rawan longsor dan genangan.',
    transitions: {
      cerah: [['mendung', 0.85], ['gerimis', 0.15]],
      mendung: [['hujan', 0.58], ['gerimis', 0.27], ['cerah', 0.15]],
      gerimis: [['hujan', 0.55], ['mendung', 0.45]],
      hujan: [['gerimis', 0.4], ['mendung', 0.5], ['hujan', 0.1]],
    },
    durations: { cerah: [95, 190], mendung: [35, 75], gerimis: [55, 120], hujan: [100, 210] },
    drySeconds: 185,
    wetSecondsRain: 16,
    mistBoost: 1.28,
    highlandRainBonus: 0.2,
  },
  pancaroba: {
    id: 'pancaroba',
    name: 'Pancaroba',
    shortName: 'Pancaroba',
    months: 'April–Mei & September–Oktober',
    wind: 'Angin peralihan lokal & awan konvektif sore',
    summary: 'Masa peralihan antara kemarau dan hujan. Pagi sering cerah, siang terasa gerah, lalu sore berubah mendung atau turun hujan lokal singkat.',
    roadEffect: 'Kondisi jalan berimbang: aspal kering di pagi-siang, sesekali licin dan berlumpur setelah hujan sore.',
    natureNote: 'Ideal untuk menjelajah lintas zona — kabut pagi tetap turun di dataran tinggi Liwa sementara pesisir cenderung hangat.',
    transitions: {
      cerah: [['mendung', 1]],
      mendung: [['hujan', 0.45], ['gerimis', 0.2], ['cerah', 0.35]],
      gerimis: [['hujan', 0.4], ['mendung', 0.6]],
      hujan: [['gerimis', 0.35], ['mendung', 0.65]],
    },
    durations: { cerah: [170, 330], mendung: [45, 90], gerimis: [50, 110], hujan: [80, 170] },
    drySeconds: 120,
    wetSecondsRain: 22,
    mistBoost: 1.0,
    highlandRainBonus: 0.1,
  },
  kemarau: {
    id: 'kemarau',
    name: 'Musim Kemarau',
    shortName: 'Kemarau',
    months: 'Mei/Juni – September (puncak Juli–September)',
    wind: 'Angin Muson Timur (kering dari Australia)',
    summary: 'Langit dominan cerah, curah hujan jauh berkurang, dan udara dataran rendah terasa terik. Saat El Niño, kekeringan dapat memicu karhutla di lahan gambut timur.',
    roadEffect: 'Aspal kering dengan cengkeraman terbaik dan cepat mengering; jalan tanah merah memunculkan kepulan debu tebal.',
    natureNote: 'Periode ombak terbaik untuk berselancar di Pantai Krui & Tanjung Setia (April–Oktober) serta perairan jernih di Teluk Kiluan dan Pahawang.',
    transitions: {
      cerah: [['cerah', 0.55], ['mendung', 0.45]],
      mendung: [['cerah', 0.72], ['gerimis', 0.2], ['hujan', 0.08]],
      gerimis: [['mendung', 0.85], ['hujan', 0.15]],
      hujan: [['gerimis', 0.45], ['mendung', 0.55]],
    },
    durations: { cerah: [240, 420], mendung: [40, 80], gerimis: [35, 75], hujan: [45, 95] },
    drySeconds: 65,
    wetSecondsRain: 30,
    mistBoost: 0.65,
    highlandRainBonus: 0.05,
  },
};

export const CLIMATE_ZONES = [
  {
    id: 'bukit_barisan',
    name: 'Dataran Tinggi Bukit Barisan',
    temp: '16°C – 24°C',
    rainfall: '>2.500 – 3.500 mm/tahun',
    mistFactor: 1.0,
    rainBias: 0.22,
    places: ['liwa'],
    desc: 'Kawasan pegunungan sejuk (Liwa, Sekincau, Suoh, Danau Ranau). Masuk musim hujan paling awal dan rutin diselimuti kabut pagi tebal hingga sekitar pukul 09.00.',
  },
  {
    id: 'samudra_hindia',
    name: 'Pesisir Samudra Hindia',
    temp: '21°C – 30°C',
    rainfall: '2.500 – 3.200 mm/tahun',
    mistFactor: 0.35,
    rainBias: 0.14,
    places: ['krui', 'kotaagung'],
    desc: 'Garis pantai panjang menghadap samudra lepas dengan angin laut kencang dan ombak tinggi konsisten (puncak selancar April–Oktober).',
  },
  {
    id: 'dataran_tengah',
    name: 'Dataran Rendah Tengah & Utara',
    temp: '24°C – 34°C',
    rainfall: '1.800 – 2.400 mm/tahun',
    mistFactor: 0.15,
    rainBias: -0.05,
    places: ['metro', 'pringsewu', 'terbanggi', 'menggala'],
    desc: 'Hamparan pertanian dan perkebunan luas yang hangat. Cepat kering serta berdebu saat kemarau, berlumpur di jalan tanah saat hujan deras.',
  },
  {
    id: 'teluk_sunda',
    name: 'Pesisir Teluk Lampung & Selat Sunda',
    temp: '25°C – 33°C',
    rainfall: '2.000 – 2.600 mm/tahun',
    mistFactor: 0.2,
    rainBias: 0.02,
    places: ['balam', 'kiluan', 'kalianda', 'siger'],
    desc: 'Dipengaruhi angin darat-laut dan hujan konvektif sore hari. Pagi hari perairan Teluk Kiluan dan Pahawang cenderung tenang dan jernih.',
  },
  {
    id: 'rawa_timur',
    name: 'Rawa & Hutan Pantai Timur',
    temp: '24°C – 33°C',
    rainfall: '2.000 – 2.500 mm/tahun',
    mistFactor: 0.4,
    rainBias: 0.06,
    places: ['kambas'],
    desc: 'Ekosistem rawa air tawar, padang ilalang, dan hutan pantai Laut Jawa. Sangat lembap saat hujan, rawan kebakaran padang ilalang/gambut saat kemarau El Niño.',
  },
];

export const GEOGRAPHY_KB = {
  topography: [
    { zone: 'Wilayah Barat (Pegunungan Bukit Barisan)', areas: 'Lampung Barat, Pesisir Barat, Tanggamus barat', desc: 'Pegunungan curam, lembah patahan Semangko, kebun kopi dataran tinggi, dan pantai berombak besar Samudra Hindia.' },
    { zone: 'Wilayah Tengah (Perbukitan & Dataran Aluvial)', areas: 'Lampung Tengah, Lampung Utara, Way Kanan, Pringsewu, Pesawaran, Metro, Bandar Lampung', desc: 'Lahan subur pusat permukiman, persawahan beririgasi, serta perkebunan nanas, singkong, jagung, tebu, dan karet.' },
    { zone: 'Wilayah Timur & Selatan (Rawa Pantai & Teluk Vulkanik)', areas: 'Lampung Timur, Tulang Bawang, Tubaba, Mesuji, Lampung Selatan', desc: 'Dataran rendah rawa pantai Laut Jawa di timur serta teluk dalam dan pulau vulkanik Selat Sunda di selatan.' },
  ],
  mountains: [
    { name: 'Gunung Pesagi', region: 'Lampung Barat', elevation: '±2.262 mdpl', note: 'Titik tertinggi di Lampung; sakral bagi peradaban Paksi Pak Sekala Brak.' },
    { name: 'Gunung Tangkit Tebak', region: 'Lampung Utara / Lampung Barat', elevation: '±2.115 mdpl', note: 'Puncak tinggi di rangkaian Bukit Barisan bagian utara-barat.' },
    { name: 'Gunung Tanggamus', region: 'Tanggamus', elevation: '±2.100 mdpl', note: 'Gunung tertinggi kedua di Lampung, menjulang di atas Kota Agung & Teluk Semangka.' },
    { name: 'Gunung Seminung', region: 'Lampung Barat / OKU Selatan', elevation: '±1.881 mdpl', note: 'Gunung api tipe maar tidak aktif di tepi Danau Ranau.' },
    { name: 'Gunung Sekincau', region: 'Lampung Barat', elevation: '±1.718 mdpl', note: 'Kaldera vulkanik dan kawasan potensi panas bumi di sentra kopi.' },
    { name: 'Gunung Rajabasa', region: 'Lampung Selatan', elevation: '±1.281 mdpl', note: 'Gunung api strato berhutan lebat di dekat Kalianda dan Bakauheni.' },
    { name: 'Gunung Betung', region: 'Pesawaran / Bandar Lampung', elevation: '±1.240 mdpl', note: 'Kawasan Tahura Wan Abdul Rachman dan penyangga air Bandar Lampung.' },
    { name: 'Gunung Anak Krakatau', region: 'Selat Sunda (Lampung Selatan)', elevation: 'Fluktuatif (aktif)', note: 'Gunung api muda aktif yang tumbuh sejak 1927–1930 di kaldera letusan 1883; dipantau ketat PVMBG.' },
  ],
  rivers: [
    { name: 'Way Tulang Bawang', basin: 'Lampung Utara – Tulang Bawang – Laut Jawa', note: 'Sungai besar bersejarah jalur perdagangan kota tua Menggala.' },
    { name: 'Way Seputih', basin: 'Lampung Tengah – Laut Jawa', note: 'Tulang punggung irigasi pertanian wilayah tengah Lampung.' },
    { name: 'Way Sekampung', basin: 'Tanggamus – Pringsewu – Metro – Lampung Timur/Selatan', note: 'Ditopang Bendungan Batu Tegi dan Margatiga untuk lumbung pangan.' },
    { name: 'Way Mesuji', basin: 'Mesuji – perbatasan Sumsel – Laut Jawa', note: 'Sungai besar kawasan rawa dan permukiman timur laut.' },
    { name: 'Way Semangka', basin: 'Lampung Barat – Tanggamus – Teluk Semangka', note: 'Mengalir mengikuti lembah patahan Semangko.' },
  ],
  lakesAndBays: [
    { name: 'Danau Ranau', kind: 'Danau Tektonik-Vulkanik', region: 'Lampung Barat (perbatasan Sumsel)', note: 'Danau terbesar kedua di Pulau Sumatra dengan Pulau Marisa dan sumber air panas di tengahnya.' },
    { name: 'Kawasan Danau Suoh', kind: 'Depresi Vulkanik & Geotermal', region: 'Lampung Barat', note: 'Memiliki Danau Asam, Danau Lebar, Danau Minyak, savana, serta kerak panas bumi Keramikan.' },
    { name: 'Teluk Lampung & Teluk Semangka', kind: 'Teluk Utama', region: 'Bandar Lampung, Pesawaran, Lampung Selatan, Tanggamus', note: 'Dua teluk besar yang membentuk siluet khas ujung selatan Pulau Sumatra.' },
    { name: 'Kepulauan Krakatau, Sebesi, Pahawang, Tabuan & Pisang', kind: 'Gugusan Pulau', region: 'Selat Sunda, Teluk Lampung & Samudra Hindia', note: 'Menghadirkan keanekaragaman dari pulau vulkanik aktif hingga taman terumbu karang.' },
  ],
  hazards: [
    { name: 'Aktivitas Vulkanik Anak Krakatau', area: 'Selat Sunda', note: 'Erupsi 1883 dan keruntuhan lereng 22 Desember 2018 memicu tsunami Selat Sunda. Akses wisata laut mengikuti radius aman PVMBG.' },
    { name: 'Sesar Semangko (Great Sumatran Fault)', area: 'Liwa, Suoh, Lembah Semangka', note: 'Patahan darat aktif penyebab Gempa Liwa 16 Februari 1994 (Mw ~7,0), mendorong penerapan rumah tahan gempa.' },
    { name: 'Megathrust Selat Sunda', area: 'Pesisir Barat, Tanggamus, Lampung Selatan', note: 'Zona subduksi Indo-Australia yang memerlukan kesiapsiagaan gempa dan jalur evakuasi tsunami.' },
    { name: 'Longsor & Karhutla Musiman', area: 'Bukit Barisan (hujan) & Rawa Timur (kemarau)', note: 'Jalur lintas barat rawan longsor saat puncak hujan; rawa gambut timur rawan karhutla saat El Niño.' },
  ],
};

export const ENVIRONMENT_KB = {
  conservation: [
    { name: 'Taman Nasional Way Kambas (TNWK)', area: 'Lampung Timur (±125.621 ha)', focus: 'Gajah Sumatra, Badak Sumatra (SRS), Harimau Sumatra, Tapir, Mentok Rimba.', desc: 'Salah satu suaka margasatwa tertua di Indonesia (dirintis 1937) dengan ekosistem hutan rawa, padang ilalang, dan hutan pantai.' },
    { name: 'Taman Nasional Bukit Barisan Selatan (TNBBS)', area: 'Lampung Barat, Pesisir Barat, Tanggamus', focus: 'Warisan Dunia UNESCO; habitat bersama Harimau, Badak & Gajah Sumatra.', desc: 'Benteng terakhir hutan hujan tropis dataran rendah-pegunungan serta habitat Bunga Bangkai dan Rafflesia arnoldii.' },
    { name: 'Repong Damar Krui (KDTI)', area: 'Pesisir Barat', focus: 'Agroforestri adat pohon Damar Mata Kucing (Shorea javanica).', desc: 'Kearifan lokal masyarakat adat Marga Krui yang diakui dunia karena menyatukan fungsi hutan alami, konservasi satwa, dan ekonomi getah damar.' },
    { name: 'Cagar Alam Laut Kepulauan Krakatau', area: 'Selat Sunda (Lampung Selatan)', focus: 'Laboratorium ekologi suksesi primer dunia.', desc: 'Memperlihatkan regenerasi alami ekosistem hutan dari tanah vulkanik steril pasca-letusan 1883.' },
    { name: 'Mangrove Pesisir & Koridor Teluk Kiluan', area: 'Lampung Timur, Pesawaran, Tanggamus', focus: 'Pelindung abrasi, terumbu karang, dan lumba-lumba liar.', desc: 'Hutan mangrove menjaga garis pantai timur & Teluk Lampung; Teluk Kiluan menjadi jalur alami lumba-lumba hidung botol dan paruh panjang.' },
  ],
  wildlife: [
    { name: 'Gajah Sumatra (Elephas maximus sumatranus)', status: 'Kritis (Dilindungi)', habitat: 'TN Way Kambas & TNBBS', note: 'Maskot Provinsi Lampung; punya ingatan kuat dan jalur jelajah luas.' },
    { name: 'Badak Sumatra (Dicerorhinus sumatrensis)', status: 'Kritis (Dilindungi)', habitat: 'Suaka Rhino Sumatera TNWK & TNBBS', note: 'Badak bercula dua terkecil di dunia; berhasil dikembangbiakkan secara semi-alami di Way Kambas.' },
    { name: 'Harimau Sumatra (Panthera tigris sumatrae)', status: 'Kritis (Dilindungi)', habitat: 'TNBBS & TN Way Kambas', note: 'Subspesies harimau terakhir yang masih bertahan di Indonesia.' },
    { name: 'Lumba-lumba Hidung Botol & Paruh Panjang', status: 'Dilindungi', habitat: 'Teluk Kiluan & Selat Sunda', note: 'Sering tampak pagi hari saat perairan tenang; perahu wisata wajib menjaga jarak aman.' },
    { name: 'Mentok Rimba & Rangkong', status: 'Terancam / Dilindungi', habitat: 'Rawa TNWK & hutan Bukit Barisan', note: 'Indikator kesehatan hutan rawa dan hutan hujan primer Sumatra.' },
    { name: 'Bunga Bangkai & Rafflesia arnoldii', status: 'Flora Langka Dilindungi', habitat: 'Hutan TNBBS & Bukit Barisan', note: 'Flora raksasa endemik hutan hujan Sumatra.' },
    { name: 'Damar Mata Kucing (Shorea javanica)', status: 'Kearifan Ekologis', habitat: 'Repong Damar Pesisir Barat', note: 'Penghasil getah damar jernih bernilai ekspor tinggi.' },
  ],
  challenges: [
    { issue: 'Konflik Manusia–Gajah', detail: 'Terjadi di desa penyangga TN Way Kambas saat gajah mencari pakan ke kebun warga; ditangani lewat patroli gabungan dan pembatas alami.' },
    { issue: 'Alih Fungsi Lahan Penyangga', detail: 'Pengurangan tutupan hutan di hulu Bukit Barisan memengaruhi debit sungai dan memicu longsor/banjir.' },
    { issue: 'Karhutla Lahan Gambut & Ilalang', detail: 'Risiko meningkat tajam saat kemarau panjang El Niño di kawasan timur dan utara.' },
    { issue: 'Abrasi & Sampah Laut', detail: 'Menuntut pemulihan mangrove di pantai timur serta pengelolaan wisata bahari ramah lingkungan di Teluk Lampung.' },
  ],
};

export const ECONOMY_KB = {
  commodities: [
    { name: 'Kopi Robusta Lampung', rank: 'Produsen teratas nasional (Indikasi Geografis)', hubs: 'Lampung Barat (Liwa), Tanggamus, Way Kanan, Lampung Utara' },
    { name: 'Lada Hitam (Lampung Black Pepper)', rank: 'Rempah ekspor dunia sejak abad ke-16', hubs: 'Lampung Timur, Lampung Utara, Way Kanan' },
    { name: 'Nanas Segar & Olahan', rank: 'Salah satu eksportir terbesar dunia', hubs: 'Lampung Tengah (Terbanggi Besar)' },
    { name: 'Singkong (Ubi Kayu)', rank: 'Produsen terbesar di Indonesia (pusat industri tapioka)', hubs: 'Lampung Tengah, Tulang Bawang, Lampung Timur, Lampung Utara' },
    { name: 'Padi & Jagung', rank: 'Lumbung pangan utama Sumatra bagian selatan', hubs: 'Pringsewu, Lampung Tengah, Lampung Timur, Metro, Lampung Selatan' },
    { name: 'Tebu (Gula)', rank: 'Sentra gula nasional utama di luar Jawa', hubs: 'Tulang Bawang, Lampung Tengah, Way Kanan' },
    { name: 'Kelapa Sawit & Karet', rank: 'Penopang perkebunan rakyat & korporasi', hubs: 'Tulang Bawang, Mesuji, Way Kanan, Lampung Selatan' },
    { name: 'Getah Damar Mata Kucing', rank: 'Komoditas agroforestri adat khas Krui', hubs: 'Pesisir Barat' },
    { name: 'Perikanan Tangkap & Tambak Udang', rank: 'Sentra udang & ikan laut/sungai', hubs: 'Tulang Bawang, Lampung Selatan, Tanggamus, Pesisir Barat' },
  ],
  infrastructure: [
    { name: 'Jalan Tol Trans Sumatra (JTTS)', desc: 'Ruas Bakauheni–Terbanggi Besar (Bakter ±140 km) dan Terbanggi Besar–Kayu Agung (Terpeka) memangkas waktu distribusi komoditas Sumatra–Jawa.' },
    { name: 'Tiga Koridor Lintas Sumatra', desc: 'Jalintim (pesisir timur), Jalinteng (Bandar Lampung–Metro–Kotabumi–Way Kanan), dan Jalinbar (pesisir barat & Bukit Barisan menuju Bengkulu).' },
    { name: 'Pelabuhan Bakauheni', desc: 'Simpul penyeberangan tersibuk Jawa–Sumatra di Selat Sunda, berdekatan dengan Menara Siger dan Bakauheni Harbour City.' },
    { name: 'Pelabuhan Panjang & Tarahan', desc: 'Pelabuhan ekspor samudra komoditas Lampung serta terminal batu bara strategis untuk kelistrikan Jawa–Bali.' },
    { name: 'Bandara Radin Inten II', desc: 'Bandar udara utama Provinsi Lampung di Branti Raya, Lampung Selatan.' },
    { name: 'Kereta Api Babaranjang & Divre IV', desc: 'Rangkaian panjang gerbong batu bara (±60 gerbong) dari Sumsel menuju Tarahan, di samping KA penumpang Rajabasa dan Kuala Stabas.' },
  ],
  roadCulture: [
    'Truk angkutan berat (singkong, sawit, tebu, batu) dan fenomena kelebihan muatan (ODOL) mempercepat kerusakan ruas jalan daerah, terutama saat musim hujan.',
    'Di ruas pedalaman yang membelah kebun sawit/karet/tebu/singkong, penerangan malam hari minim sehingga pengendara mengandalkan pos ronda, kampung, dan perjalanan beriringan.',
    'Warung kopi, pertamini/bensin eceran, tukang tambal ban, angkot, bus telolet, dan juru parkir pinggir jalan menjadi ekosistem sosial sehari-hari jalanan Lampung.',
  ],
};

// Data lengkap seluruh 15 Kabupaten/Kota di Provinsi Lampung.
export const REGIONS_KB = [
  {
    id: 'bandar_lampung', name: 'Kota Bandar Lampung', type: 'Kota', capital: 'Bandar Lampung',
    areaKm2: 183.72, population: '±1,07–1,21 juta jiwa', adat: 'Campuran (Saibatin pesisir, Pepadun & multietnis)',
    dialect: 'Indonesia, Lampung A/O, Jawa, Sunda', climateZone: 'teluk_sunda', gamePlaces: ['balam'], coords: [105.27, -5.39],
    commodities: ['Perdagangan & jasa', 'Pelabuhan ekspor Panjang', 'Industri keripik pisang & olahan pangan'],
    landmarks: ['Tugu Adipura (Tugu Gajah)', 'Museum Negeri Lampung Ruwa Jurai', 'Sentra Keripik Pisang Gang PU', 'Pantai Mutun & Pulau Tangkil', 'Vihara Thay Hin Bio'],
    culinary: ['Keripik Pisang', 'Pindang Baung', 'Seruit', 'Pempek Lampung', 'Bakso Son Haji Sony'],
    fact: 'Ibu kota provinsi yang unik karena diapit perbukitan (Gunung Betung/Bukit Kunyit) dan Teluk Lampung sekaligus memiliki dua pusat historis: Tanjungkarang dan Telukbetung.',
  },
  {
    id: 'metro', name: 'Kota Metro', type: 'Kota', capital: 'Metro',
    areaKm2: 73.21, population: '±175–182 ribu jiwa', adat: 'Multietnis (Jawa, Lampung Pepadun, Sunda)',
    dialect: 'Indonesia, Jawa, Lampung O', climateZone: 'dataran_tengah', gamePlaces: ['metro'], coords: [105.31, -5.10],
    commodities: ['Pendidikan & jasa kreatif', 'Pertanian padi perkotaan', 'UMKM kuliner'],
    landmarks: ['Taman Merdeka Metro', 'Masjid Taqwa Metro', 'Pasar Kreatif Payungi (Pasar Yosomulyo Pelangi)', 'Cagar Budaya Dokterswoning'],
    culinary: ['Seruit', 'Jajanan Pasar Payungi', 'Pindang Patin', 'Kue Tradisional'],
    fact: 'Wilayah terkecil secara luas (73,21 km²) namun sangat tertata sejak era kolonial sebagai kota irigasi; kini dikenal sebagai Kota Pendidikan dan pelopor pasar wisata komunitas Payungi.',
  },
  {
    id: 'lampung_selatan', name: 'Kabupaten Lampung Selatan', type: 'Kabupaten', capital: 'Kalianda',
    areaKm2: 2227.36, population: '±1,11–1,12 juta jiwa', adat: 'Lampung Saibatin (Keratuan Darah Putih) & multietnis',
    dialect: 'Lampung Dialek A, Jawa, Sunda, Banten', climateZone: 'teluk_sunda', gamePlaces: ['kalianda', 'siger'], coords: [105.58, -5.69],
    commodities: ['Jagung', 'Pisang', 'Karet & sawit', 'Perikanan & pelabuhan penyeberangan'],
    landmarks: ['Menara Siger & Pelabuhan Bakauheni', 'Kepulauan Krakatau & Pulau Sebesi', 'Gunung Rajabasa', 'Makam Pahlawan Radin Inten II', 'Pantai Kedu Warna & Marina'],
    culinary: ['Otak-otak Kalianda', 'Ikan Bakar Pesisir', 'Gulai Taboh', 'Kemplang'],
    fact: 'Gerbang selatan Pulau Sumatra tempat berdirinya Menara Siger dan Pelabuhan Bakauheni, serta tanah perjuangan Pahlawan Nasional Radin Inten II dan tradisi Tupping 12 Wajah.',
  },
  {
    id: 'lampung_tengah', name: 'Kabupaten Lampung Tengah', type: 'Kabupaten', capital: 'Gunung Sugih',
    areaKm2: 4559.57, population: '±1,39–1,52 juta jiwa', adat: 'Lampung Pepadun (Pubian, Abung) & multietnis (Jawa, Bali)',
    dialect: 'Jawa, Lampung A/O, Bali', climateZone: 'dataran_tengah', gamePlaces: ['terbanggi'], coords: [105.23, -4.82],
    commodities: ['Nanas (skala global)', 'Singkong/tapioka', 'Tebu', 'Padi & jagung'],
    landmarks: ['Perkebunan Nanas Terbanggi Besar', 'Kampung Bali Seputih Raman', 'Nuwo Balak Gunung Sugih', 'Bendungan Way Pengubuan'],
    culinary: ['Nanas Madu & Olahan Nanas', 'Seruit', 'Sate & Kuliner Kampung Bali'],
    fact: 'Kabupaten terluas (4.559,57 km²) sekaligus berpenduduk terbanyak di Lampung; hamparan nanas dan singkongnya memasok pasar nasional hingga ekspor dunia.',
  },
  {
    id: 'lampung_timur', name: 'Kabupaten Lampung Timur', type: 'Kabupaten', capital: 'Sukadana',
    areaKm2: 3860.55, population: '±1,12–1,15 juta jiwa', adat: 'Lampung Pepadun (Melinting, Abung) & multietnis',
    dialect: 'Jawa, Lampung O/A, Bali', climateZone: 'rawa_timur', gamePlaces: ['kambas'], coords: [105.72, -4.94],
    commodities: ['Lada hitam', 'Padi', 'Singkong', 'Jagung & perikanan pesisir timur'],
    landmarks: ['Taman Nasional Way Kambas', 'Suaka Rhino Sumatera (SRS)', 'Taman Purbakala Pugung Raharjo', 'Hutan Mangrove Pandan Alas'],
    culinary: ['Seruit', 'Pindang Ikan Rawa', 'Kue Sekubal', 'Olahan Lada Hitam'],
    fact: 'Rumah bagi dua warisan kelas dunia sekaligus: konservasi Gajah & Badak Sumatra di Way Kambas serta kompleks megalitikum terlengkap Lampung di Pugung Raharjo.',
  },
  {
    id: 'lampung_utara', name: 'Kabupaten Lampung Utara', type: 'Kabupaten', capital: 'Kotabumi',
    areaKm2: 2669.30, population: '±659–675 ribu jiwa', adat: 'Lampung Pepadun (Abung Siwo Mego & Sungkai)',
    dialect: 'Lampung Dialek O & A, Jawa, Semendo', climateZone: 'dataran_tengah', gamePlaces: [], coords: [104.88, -4.82],
    commodities: ['Lada hitam', 'Kopi robusta', 'Singkong', 'Karet & sawit'],
    landmarks: ['Bendungan Way Rarem', 'Taman Wisata Way Tebabeng', 'Tugu Payan Mas Kotabumi', 'Makam Minak Trio Deso'],
    culinary: ['Gulai Tempoyak', 'Seruit Abung', 'Engkak Ketan'],
    fact: 'Jantung sejarah masyarakat adat Abung Siwo Mego (Sembilan Marga) dan salah satu sentra tradisional lada hitam serta kopi di jalur Lintas Tengah.',
  },
  {
    id: 'lampung_barat', name: 'Kabupaten Lampung Barat', type: 'Kabupaten', capital: 'Liwa',
    areaKm2: 2110.10, population: '±313–315 ribu jiwa', adat: 'Lampung Saibatin (Kerajaan Adat Paksi Pak Sekala Brak)',
    dialect: 'Lampung Dialek A, Semendo, Jawa', climateZone: 'bukit_barisan', gamePlaces: ['liwa'], coords: [104.18, -5.00],
    commodities: ['Kopi Robusta Liwa (utama)', 'Lada', 'Sayuran dataran tinggi'],
    landmarks: ['Gunung Pesagi', 'Danau Ranau & Gunung Seminung', 'Kawasan Geotermal Suoh', 'Kebun Raya Liwa', 'Situs Megalitikum Batu Brak', 'Istana Gedung Dalom'],
    culinary: ['Kopi Robusta Petik Merah', 'Gulai Taboh', 'Tempoyak', 'Ikan Mujair Danau Ranau'],
    fact: 'Tanah asal peradaban suku Lampung (Sekala Brak) di lereng Gunung Pesagi; berhawa sejuk berkabut pagi dan penghasil kopi robusta utama provinsi.',
  },
  {
    id: 'pesisir_barat', name: 'Kabupaten Pesisir Barat', type: 'Kabupaten', capital: 'Krui',
    areaKm2: 2937.50, population: '±172–177 ribu jiwa', adat: 'Lampung Saibatin (Marga Krui)',
    dialect: 'Lampung Dialek A (Krui)', climateZone: 'samudra_hindia', gamePlaces: ['krui'], coords: [103.99, -5.20],
    commodities: ['Getah Damar Mata Kucing (Repong Damar)', 'Kelapa & cengkih', 'Perikanan Samudra Hindia (Ikan Tuhuk)'],
    landmarks: ['Pantai Tanjung Setia & Pantai Krui (WSL Krui Pro)', 'Pantai Labuhan Jukung', 'Pulau Pisang', 'Hutan Adat Repong Damar'],
    culinary: ['Sate & Gulai Ikan Tuhuk (Blue Marlin)', 'Gulai Taboh Iwa Tapa', 'Kue Cucur & Lempok'],
    fact: 'Kabupaten termuda di Lampung (mekar 2012) yang langsung mendunia berkat ombak selancar kelas internasional dan hutan agroforestri adat Repong Damar.',
  },
  {
    id: 'tanggamus', name: 'Kabupaten Tanggamus', type: 'Kabupaten', capital: 'Kota Agung',
    areaKm2: 2947.19, population: '±641–670 ribu jiwa', adat: 'Lampung Saibatin (Teluk Semangka) & multietnis',
    dialect: 'Lampung Dialek A, Jawa, Sunda', climateZone: 'samudra_hindia', gamePlaces: ['kotaagung', 'kiluan'], coords: [104.64, -5.46],
    commodities: ['Kopi robusta', 'Kakao', 'Lada', 'Perikanan Teluk Semangka'],
    landmarks: ['Teluk Kiluan & Laguna Gayau', 'Pantai Gigi Hiu (Kelumbayan)', 'Gunung Tanggamus', 'Bendungan Batu Tegi', 'Air Terjun Way Lalaan'],
    culinary: ['Otak-otak & Ikan Bakar Kota Agung', 'Gulai Taboh', 'Kopi Robusta Ulu Belu'],
    fact: 'Memadukan megahnya Gunung Tanggamus, pembangkit panas bumi Ulu Belu, pantai karang dramatis Gigi Hiu, dan habitat lumba-lumba liar Teluk Kiluan.',
  },
  {
    id: 'pesawaran', name: 'Kabupaten Pesawaran', type: 'Kabupaten', capital: 'Gedong Tataan',
    areaKm2: 1286.84, population: '±500–501 ribu jiwa', adat: 'Lampung Saibatin pesisir, Pepadun Pubian & transmigran',
    dialect: 'Jawa, Lampung A, Sunda', climateZone: 'teluk_sunda', gamePlaces: [], coords: [105.08, -5.40],
    commodities: ['Kakao', 'Padi', 'Kerajinan Kain Tapis (Negeri Katon)', 'Wisata bahari'],
    landmarks: ['Pulau Pahawang', 'Pulau Kelagian & Tegal Mas', 'Museum Nasional Ketransmigrasian (Desa Bagelen)', 'Air Terjun Anglo'],
    culinary: ['Ikan Bakar Teluk Lampung', 'Kopi & Cokelat Kakao Pesawaran', 'Tempoyak'],
    fact: 'Di Desa Bagelen, Gedong Tataan inilah kolonisasi 1905 dimulai (kini berdiri satu-satunya Museum Transmigrasi di dunia), sementara pesisirnya adalah surga snorkeling Pulau Pahawang.',
  },
  {
    id: 'pringsewu', name: 'Kabupaten Pringsewu', type: 'Kabupaten', capital: 'Pringsewu',
    areaKm2: 617.19, population: '±424–444 ribu jiwa', adat: 'Multietnis (Jawa, Lampung, Sunda)',
    dialect: 'Jawa, Indonesia, Lampung A/O', climateZone: 'dataran_tengah', gamePlaces: ['pringsewu'], coords: [104.97, -5.34],
    commodities: ['Padi (lumbung pangan)', 'Karet', 'Kerajinan bambu & Kain Tapis', 'Pendidikan & jasa'],
    landmarks: ['Talang Indah Pajaresuk (1928)', 'Bukit Pangonan', 'Goa Maria Padangbulan', 'Sentra Sulam Tapis'],
    culinary: ['Seruit', 'Sate & Kuliner Bambu', 'Kue Lapis & Keripik'],
    fact: 'Namanya berasal dari bahasa Jawa yang berarti "Seribu Bambu" karena dahulu kawasan ini dipenuhi rumpun bambu lebat sebelum dibuka menjadi sentra persawahan subur.',
  },
  {
    id: 'tulang_bawang', name: 'Kabupaten Tulang Bawang', type: 'Kabupaten', capital: 'Menggala',
    areaKm2: 3118.61, population: '±440–450 ribu jiwa', adat: 'Lampung Pepadun (Megou Pak Tulang Bawang)',
    dialect: 'Lampung Dialek O (Menggala), Jawa', climateZone: 'dataran_tengah', gamePlaces: ['menggala'], coords: [105.27, -4.47],
    commodities: ['Kelapa sawit', 'Tebu & karet', 'Singkong', 'Tambak udang pesisir timur'],
    landmarks: ['Kota Tua Menggala & Tangga Raja', 'Sungai Way Tulang Bawang', 'Cakat Raya (Taman Wisata Miniatur)', 'Masjid Agung Baiturrahman Menggala'],
    culinary: ['Pindang Baung Menggala', 'Seruit Ikan Sungai', 'Engkak Ketan', 'Umbu'],
    fact: 'Menggala adalah salah satu kota bandar sungai tertua di Lampung di tepi Way Tulang Bawang dan pusat konfederasi adat Megou Pak (Empat Marga).',
  },
  {
    id: 'tulang_bawang_barat', name: 'Kabupaten Tulang Bawang Barat', type: 'Kabupaten', capital: 'Panaragan Jaya',
    areaKm2: 1257.09, population: '±298–312 ribu jiwa', adat: 'Lampung Pepadun (Megou Pak) & multietnis',
    dialect: 'Lampung Dialek O, Jawa', climateZone: 'dataran_tengah', gamePlaces: [], coords: [105.05, -4.55],
    commodities: ['Karet', 'Kelapa sawit', 'Singkong & padi'],
    landmarks: ['Islamic Center Tubaba & Masjid Baitus Shobur (karya Andra Matin)', 'Sessat Agung Bumi Gayo', 'Uluan Nughik', 'Patung Megow Pak'],
    culinary: ['Seruit', 'Pindang Patin', 'Gulai Tempoyak'],
    fact: 'Mencuri perhatian dunia arsitektur lewat kompleks Islamic Center Tubaba (Masjid 99 Cahaya tanpa kubah) karya Andra Matin yang memadukan beton modern dengan Aksara Lampung.',
  },
  {
    id: 'way_kanan', name: 'Kabupaten Way Kanan', type: 'Kabupaten', capital: 'Blambangan Umpu',
    areaKm2: 3522.11, population: '±495–497 ribu jiwa', adat: 'Lampung Pepadun (Buay Lima / Way Kanan)',
    dialect: 'Lampung Dialek A (Way Kanan), Semendo, Jawa', climateZone: 'dataran_tengah', gamePlaces: [], coords: [104.52, -4.46],
    commodities: ['Kopi robusta', 'Lada hitam', 'Karet & sawit', 'Tebu'],
    landmarks: ['Air Terjun Putri Malu (±80 m)', 'Curup Gangsa', 'Kampung Adat Negeri Baru', 'Bendungan Way Umpu'],
    culinary: ['Pindang Ikan Sungai', 'Tempoyak', 'Seruit Way Kanan'],
    fact: 'Dijuluki negeri seribu air terjun dengan Curup Putri Malu yang megah di tengah hutan tropis, sekaligus koridor penting Jalinteng menuju Sumatera Selatan.',
  },
  {
    id: 'mesuji', name: 'Kabupaten Mesuji', type: 'Kabupaten', capital: 'Wiralaga Mulya',
    areaKm2: 2200.41, population: '±241 ribu jiwa', adat: 'Melayu-Lampung perbatasan & multietnis (Jawa, Bali)',
    dialect: 'Melayu Mesuji, Jawa, Lampung, Bali', climateZone: 'rawa_timur', gamePlaces: [], coords: [105.40, -4.04],
    commodities: ['Kelapa sawit', 'Karet', 'Padi lahan rawa', 'Perikanan sungai'],
    landmarks: ['Taman Keanekaragaman Hayati (Kehati) Mesuji', 'Wisata Susur Sungai Mesuji', 'Desa Wiralaga'],
    culinary: ['Pindang Ikan Sungai Mesuji', 'Brekecek / Ikan Asap', 'Tempoyak'],
    fact: 'Berada di ujung timur laut Lampung berbatasan langsung dengan Sumatera Selatan; didominasi lanskap rawa gambut, kebun sawit-karet, dan Sungai Mesuji yang lebar.',
  },
];

// Profil terindeks untuk 12 titik lokasi yang ada di peta game (src/world/geo.js).
export const PLACE_KB = {
  balam: {
    regionId: 'bandar_lampung',
    climateZone: 'teluk_sunda',
    adat: 'Perpaduan Saibatin (pesisir Teluk Betung), Pepadun, dan masyarakat multietnis.',
    highlight: 'Ibu kota provinsi, rumah Tamong, Nuwo Sesat, Tugu Gajah, dan sentra keripik pisang.',
    fact: 'Bandar Lampung merupakan gabungan dua kota historis: Tanjungkarang di perbukitan dan Telukbetung di tepi Teluk Lampung.',
    roadTip: 'Lalu lintas kota paling ramai: waspadai angkot berhenti mendadak dan juru parkir dadakan.',
  },
  pringsewu: {
    regionId: 'pringsewu',
    climateZone: 'dataran_tengah',
    adat: 'Harmoni multietnis Jawa, Lampung, dan Sunda yang kuat dengan tradisi gotong royong.',
    highlight: 'Kota "Seribu Bambu", persawahan subur, Talang Indah 1928, dan sulam Kain Tapis.',
    fact: 'Pringsewu terkenal dengan lanskap sawah hijau dan sejarah irigasi Talang Indah yang dibangun sejak 1928.',
    roadTip: 'Ruas sawah relatif nyaman saat cerah, namun persimpangan menuju Kiluan mulai bergelombang.',
  },
  metro: {
    regionId: 'metro',
    climateZone: 'dataran_tengah',
    adat: 'Kota multietnis yang tertib; kuliner seruit dan komunitas kreatif Payungi tumbuh subur.',
    highlight: 'Kota Pendidikan yang rapi, Pasar Yosomulyo Pelangi (Payungi), dan tradisi nyeruit.',
    fact: 'Kota Metro adalah kota berluas terkecil di Lampung (73,21 km²) yang dulu dirancang sebagai pusat irigasi kolonial dan kini dikenal sangat ramah pejalan kaki.',
    roadTip: 'Jalanan dalam kota cenderung lebih rapi dan tenang dibanding koridor truk lintas.',
  },
  terbanggi: {
    regionId: 'lampung_tengah',
    climateZone: 'dataran_tengah',
    adat: 'Wilayah Pepadun Pubian & Abung berdampingan dengan desa transmigran Jawa dan Kampung Bali.',
    highlight: 'Hamparan perkebunan nanas raksasa, singkong tapioka, dan simpul Tol Trans Sumatra.',
    fact: 'Perkebunan nanas di Lampung Tengah menjadikan Lampung salah satu eksportir nanas olahan terbesar di dunia.',
    roadTip: 'Hati-hati truk singkong dan nanas bermuatan tinggi di ruas lurus menuju Metro atau Menggala.',
  },
  kambas: {
    regionId: 'lampung_timur',
    climateZone: 'rawa_timur',
    adat: 'Wilayah adat Melinting dan Abung (Pepadun) dengan desa penyangga yang menjaga koridor satwa.',
    highlight: 'Taman Nasional Way Kambas (±125.621 ha), Pusat Konservasi Gajah, dan Suaka Badak Sumatra.',
    fact: 'Way Kambas adalah salah satu suaka margasatwa tertua di Indonesia (1937) sekaligus benteng terakhir Badak dan Gajah Sumatra.',
    roadTip: 'Dekat hutan dan rawa: kurangi kecepatan saat hujan karena permukaan tanah merah cepat berubah menjadi kubangan lumpur.',
  },
  menggala: {
    regionId: 'tulang_bawang',
    climateZone: 'dataran_tengah',
    adat: 'Pusat adat Lampung Pepadun konfederasi Megou Pak Tulang Bawang (Dialek O).',
    highlight: 'Kota tua di tepi Way Tulang Bawang, Tangga Raja, dan sabuk kebun sawit–tebu–karet.',
    fact: 'Sejak berabad-abad lalu, Menggala berkembang sebagai bandar niaga sungai lada hitam yang menghubungkan pedalaman dengan Laut Jawa.',
    roadTip: 'Ruas perkebunan sawit, karet, dan tebu di utara sangat panjang dan sepi — hindari kehabisan bensin saat malam.',
  },
  liwa: {
    regionId: 'lampung_barat',
    climateZone: 'bukit_barisan',
    adat: 'Jantung Lampung Saibatin & Kerajaan Adat Paksi Pak Sekala Brak di kaki Gunung Pesagi.',
    highlight: 'Dataran tinggi sejuk berkabut pagi, sentra Kopi Robusta, Danau Ranau, Suoh, dan pesta Sekura.',
    fact: 'Liwa dan Sekala Brak diyakini sebagai titik awal peradaban suku Lampung; iklim dinginnya membuat pagi hari rutin diselimuti kabut tipis hingga tebal.',
    roadTip: 'Jalur pegunungan berkelok, curam, dan sering berkabut di pagi hari; jaga kecepatan di tikungan.',
  },
  krui: {
    regionId: 'pesisir_barat',
    climateZone: 'samudra_hindia',
    adat: 'Masyarakat adat Saibatin Marga Krui penjaga kearifan hutan adat Repong Damar.',
    highlight: 'Ombak selancar kelas dunia (WSL Krui Pro), hutan Damar Mata Kucing, Pulau Pisang, dan Ikan Tuhuk.',
    fact: 'Sistem kebun hutan Repong Damar milik masyarakat Krui diakui dunia sebagai contoh sukses konservasi hutan berbasis adat.',
    roadTip: 'Jalan menurun dari Bukit Barisan menuju pantai menghadap Samudra Hindia berkelok tajam dan licin saat hujan.',
  },
  kotaagung: {
    regionId: 'tanggamus',
    climateZone: 'samudra_hindia',
    adat: 'Masyarakat adat Lampung Saibatin pesisir Teluk Semangka (Dialek A).',
    highlight: 'Kota pelabuhan di tepi Teluk Semangka di bawah bayang megah Gunung Tanggamus.',
    fact: 'Teluk Semangka adalah ujung selatan jalur patahan besar Semangko yang membelah Pulau Sumatra dari Aceh hingga Lampung.',
    roadTip: 'Perhatikan perubahan kontur perbukitan saat berkendara dari Kota Agung ke arah barat menuju Liwa.',
  },
  kiluan: {
    regionId: 'tanggamus',
    climateZone: 'teluk_sunda',
    adat: 'Komunitas pesisir Tanggamus yang menjaga wisata bahari ramah lumba-lumba.',
    highlight: 'Perairan jernih habitat lumba-lumba liar, perahu jukung, Laguna Gayau, dan dekat Pantai Gigi Hiu.',
    fact: 'Waktu terbaik berlayar melihat lumba-lumba hidung botol di Teluk Kiluan adalah pagi hari saat laut paling tenang.',
    roadTip: 'Jalur selatan menuju Kiluan terkenal naik-turun dan berlubang — pastikan ban dan bensin prima.',
  },
  kalianda: {
    regionId: 'lampung_selatan',
    climateZone: 'teluk_sunda',
    adat: 'Wilayah bersejarah Keratuan Darah Putih (Saibatin), Radin Inten II, dan tradisi Tupping 12 Wajah.',
    highlight: 'Kota pesisir di kaki Gunung Rajabasa dan gerbang Dermaga Canti menuju Pulau Sebesi & Anak Krakatau.',
    fact: 'Dari pesisir Kalianda, siluet Gunung Anak Krakatau terlihat di cakrawala Selat Sunda saat langit cerah.',
    roadTip: 'Berlayar ke Krakatau hanya dari jarak aman di laut; dilarang mendarat tanpa izin resmi PVMBG.',
  },
  siger: {
    regionId: 'lampung_selatan',
    climateZone: 'teluk_sunda',
    adat: 'Simbol pemersatu Sang Bumi Ruwa Jurai; mahkota Siger 9 lekuk raksasa menghadap Selat Sunda.',
    highlight: 'Titik Nol Pulau Sumatra di atas bukit Pelabuhan Bakauheni dan panggung perayaan Begawi.',
    fact: 'Menara Siger diresmikan 2008 sebagai penanda gerbang selatan Sumatra dengan 9 puncak melengkung berlapis warna emas dan merah.',
    roadTip: 'Pemandangan paling dramatis muncul menjelang senja ketika cahaya matahari menyapu Selat Sunda.',
  },
};

export const TOURISM_KB = [
  { name: 'Pulau Pahawang', region: 'Pesawaran', category: 'bahari', bestSeason: 'Kemarau (Mei–Sep)', desc: 'Surga snorkeling Teluk Lampung dengan terumbu karang terjaga, ikan badut (nemo), dan pasir timbul.' },
  { name: 'Teluk Kiluan & Laguna Gayau', region: 'Tanggamus', category: 'bahari', bestSeason: 'Kemarau / Pagi Cerah', desc: 'Berlayar perahu jukung menyaksikan kawanan lumba-lumba liar dan kolam alami di balik tebing.' },
  { name: 'Pantai Tanjung Setia & Krui', region: 'Pesisir Barat', category: 'bahari', bestSeason: 'April – Oktober', desc: 'Spot selancar kelas dunia tuan rumah WSL Krui Pro dengan ombak Samudra Hindia panjang dan konsisten.' },
  { name: 'Pantai Gigi Hiu (Pegadungan)', region: 'Tanggamus', category: 'bahari', bestSeason: 'Kemarau (Sore/Pagi)', desc: 'Gugusan karang runcing dramatis di tengah debur ombak, lokasi ikonik fotografi lanskap.' },
  { name: 'Kepulauan Krakatau & Pulau Sebesi', region: 'Lampung Selatan', category: 'bahari', bestSeason: 'Kemarau (ikuti status PVMBG)', desc: 'Wisata bahari dan geologi vulkanik di Selat Sunda yang diakses lewat Dermaga Canti, Kalianda.' },
  { name: 'Taman Nasional Way Kambas', region: 'Lampung Timur', category: 'alam', bestSeason: 'Kemarau / Pancaroba', desc: 'Ekowisata konservasi Gajah Sumatra dan Suaka Badak Sumatra di hutan rawa dataran rendah.' },
  { name: 'Kawasan Geotermal Suoh', region: 'Lampung Barat', category: 'alam', bestSeason: 'Kemarau', desc: 'Kaldera aktif dengan Danau Asam, Danau Lebar, Danau Minyak, padang savana, dan hamparan Keramikan.' },
  { name: 'Danau Ranau & Gunung Seminung', region: 'Lampung Barat', category: 'alam', bestSeason: 'Sepanjang tahun', desc: 'Danau terbesar kedua di Sumatra yang berhawa sejuk dengan pemandian air panas Pulau Marisa.' },
  { name: 'Air Terjun Putri Malu', region: 'Way Kanan', category: 'alam', bestSeason: 'Pancaroba / Awal Kemarau', desc: 'Air terjun megah setinggi ±80 meter di tengah hutan tropis asri Way Kanan.' },
  { name: 'Hutan Adat Repong Damar', region: 'Pesisir Barat', category: 'alam', bestSeason: 'Sepanjang tahun', desc: 'Kebun hutan damar mata kucing kearifan lokal Marga Krui yang teduh dan edukatif.' },
  { name: 'Menara Siger & Bakauheni', region: 'Lampung Selatan', category: 'budaya', bestSeason: 'Sepanjang tahun', desc: 'Landmark mahkota Siger raksasa di titik nol Pulau Sumatra menghadap Selat Sunda.' },
  { name: 'Taman Purbakala Pugung Raharjo', region: 'Lampung Timur', category: 'budaya', bestSeason: 'Sepanjang tahun', desc: 'Situs megalitikum dan klasik terlengkap di Lampung dengan punden berundak, menhir, dan benteng parit.' },
  { name: 'Museum Nasional Ketransmigrasian', region: 'Pesawaran (Gedong Tataan)', category: 'budaya', bestSeason: 'Sepanjang tahun', desc: 'Satu-satunya museum transmigrasi di dunia di Desa Bagelen, lokasi kolonisasi pertama 1905.' },
  { name: 'Situs Megalitikum Batu Brak & Gedung Dalom', region: 'Lampung Barat', category: 'budaya', bestSeason: 'Sepanjang tahun', desc: 'Warisan purba batu tegak dan istana adat Kerajaan Paksi Pak Sekala Brak.' },
  { name: 'Islamic Center Tubaba (Masjid Baitus Shobur)', region: 'Tulang Bawang Barat', category: 'kota', bestSeason: 'Sepanjang tahun', desc: 'Mahakarya arsitektur modern tanpa kubah rancangan Andra Matin dengan 99 titik cahaya dan Aksara Lampung.' },
  { name: 'Kampung Wisata Payungi', region: 'Kota Metro', category: 'kota', bestSeason: 'Minggu pagi', desc: 'Pasar kreatif berbasis komunitas di kebun bambu dengan kuliner tempo dulu dan pemberdayaan warga.' },
];

export const CULINARY_KB = [
  { name: 'Seruit', origin: 'Seluruh Lampung', ingredients: 'Ikan sungai bakar/goreng, sambal terasi, tempoyak atau mangga muda, lalapan', desc: 'Ikon kuliner Lampung yang identik dengan tradisi nyeruit — makan bersama dalam satu wadah untuk mempererat kebersamaan.' },
  { name: 'Tempoyak', origin: 'Seluruh Lampung', ingredients: 'Daging buah durian fermentasi + garam', desc: 'Beraroma tajam dan bercita rasa asam-gurih; pelengkap sambal seruit atau bumbu gulai ikan.' },
  { name: 'Pindang Baung / Patin', origin: 'Bandar Lampung, Menggala, Metro', ingredients: 'Ikan baung/patin sungai, kunyit, serai, asam/nanas, kemangi', desc: 'Sup ikan berkuah kuning segar dengan paduan rasa gurih, asam, dan pedas.' },
  { name: 'Gulai Taboh', origin: 'Pesisir Saibatin (Krui, Kalianda, Lambar)', ingredients: 'Ikan asap (iwa tapa) atau ikan segar, santan (taboh), rebung, kacang merah', desc: 'Masakan bersantan gurih yang kerap hadir pada jamuan keluarga dan perayaan adat.' },
  { name: 'Sate & Gulai Ikan Tuhuk', origin: 'Krui, Pesisir Barat', ingredients: 'Ikan Tuhuk (Blue Marlin) laut dalam', desc: 'Daging ikan marlin biru yang tebal dan lembut, menjadi primadona kuliner pesisir barat.' },
  { name: 'Umbu & Gabing', origin: 'Tradisional Adat Lampung', ingredients: 'Pucuk rotan muda (Umbu) & batang kelapa muda (Gabing)', desc: 'Sayuran tradisional khas: Umbu bercita rasa pahit segar, Gabing renyah dimasak santan gurih.' },
  { name: 'Engkak Ketan', origin: 'Seluruh Lampung', ingredients: 'Tepung ketan, santan, telur, mentega, gula', desc: 'Kue lapis panggang legit wajib hadir saat Idulfitri dan upacara adat Begawi/Nayuh.' },
  { name: 'Sekubal', origin: 'Seluruh Lampung', ingredients: 'Beras ketan, santan, daun pisang', desc: 'Ketan santan gurih yang dibungkus daun pisang, dikukus lama, dan dipadatkan — ikon Lebaran Lampung.' },
  { name: 'Lempok Durian', origin: 'Lampung & Sumatra Selatan', ingredients: 'Daging durian murni dan gula tanpa tepung', desc: 'Olahan legit mirip dodol namun 100% berbahan daging durian pekat.' },
  { name: 'Keripik Pisang Lampung', origin: 'Gang PU, Bandar Lampung', ingredients: 'Pisang kepok pilihan + aneka balutan rasa', desc: 'Oleh-oleh paling terkenal dari Lampung dengan rasa cokelat, keju, susu, moka, hingga original.' },
  { name: 'Kopi Robusta Lampung', origin: 'Liwa (Lampung Barat), Tanggamus, Way Kanan', ingredients: 'Biji kopi robusta petik merah', desc: 'Kopi berkarakter kuat, pahit-cokelat mantap dengan status Indikasi Geografis nasional.' },
];

// Fakta singkat untuk zona jalanan (src/world/zones.js).
export const ZONE_FACTS = {
  kota: 'Kawasan perkotaan Lampung tumbuh di simpul perdagangan dan pendidikan seperti Bandar Lampung dan Kota Metro.',
  kampung: 'Di banyak wilayah Lampung, desa adat disebut Pekon (Dialek A) atau Tiyuh (Dialek O), menjunjung semangat Sakai Sambayan.',
  bali: 'Kampung Bali di Lampung lahir dari sejarah transmigrasi sejak 1950–1960-an, terutama di Seputih Raman dan Lampung Timur.',
  sawit: 'Kelapa sawit adalah komoditas perkebunan utama dataran utara-timur Lampung; ruas jalannya panjang dan minim penerangan di malam hari.',
  karet: 'Perkebunan karet rakyat tersebar luas di Lampung Tengah, Tulang Bawang, Way Kanan, hingga Lampung Selatan.',
  singkong: 'Lampung adalah produsen singkong (ubi kayu) terbesar di Indonesia yang memasok industri tepung tapioka nasional.',
  tebu: 'Hamparan kebun tebu di Tulang Bawang dan Lampung Tengah menjadikan Lampung salah satu sentra gula terbesar di luar Jawa.',
  jagung: 'Jagung bersama padi menempatkan Lampung sebagai lumbung pangan utama Sumatra bagian selatan.',
  sawah: 'Persawahan subur di Pringsewu, Metro, dan Lampung Tengah ditopang irigasi bersejarah DAS Way Sekampung dan Way Seputih.',
  nanas: 'Hamparan nanas di Lampung Tengah merupakan salah satu sentra ekspor nanas segar dan olahan terbesar di dunia.',
  kopi: 'Kopi Robusta Lampung — terutama dari lereng sejuk Lampung Barat (Liwa) — adalah salah satu produksi kopi terbesar Indonesia.',
  damar: 'Hutan Repong Damar di Krui (Pesisir Barat) adalah sistem agroforestri adat yang diakui dunia karena menyatukan konservasi dan ekonomi.',
  hutan: 'Lampung menjaga dua taman nasional kelas dunia: Taman Nasional Way Kambas dan Taman Nasional Bukit Barisan Selatan (UNESCO).',
};

// Bank soal kuis edukatif Pustaka Lampung.
export const QUIZ_QUESTIONS = [
  {
    id: 'semboyan', topic: 'Budaya',
    question: 'Apa arti semboyan Provinsi Lampung "Sang Bumi Ruwa Jurai"?',
    options: ['Satu bumi, dua jurai (aliran adat)', 'Negeri seribu gunung berapi', 'Bumi gajah dan kopi', 'Pintu gerbang samudra'],
    answer: 0,
    explain: 'Sang Bumi Ruwa Jurai berarti satu bumi yang menaungi dua jurai masyarakat adat Lampung (Saibatin dan Pepadun) serta beragam suku bangsa.',
  },
  {
    id: 'siger_lekuk', topic: 'Adat',
    question: 'Berapa jumlah lekuk mahkota Siger Pepadun (yang juga menjadi bentuk Menara Siger di Bakauheni)?',
    options: ['5 lekuk', '7 lekuk', '9 lekuk', '12 lekuk'],
    answer: 2,
    explain: 'Siger Pepadun berlekuk 9 (melambangkan 9 marga penyatu), sedangkan Siger Saibatin berlekuk 7.',
  },
  {
    id: 'hari_jadi', topic: 'Sejarah',
    question: 'Kapan Provinsi Lampung resmi berdiri sebagai provinsi otonom berdasarkan UU No. 14 Tahun 1964?',
    options: ['17 Agustus 1945', '18 Maret 1964', '12 Desember 2004', '27 Agustus 1883'],
    answer: 1,
    explain: 'Provinsi Lampung resmi berdiri pada 18 Maret 1964 setelah dimekarkan dari Provinsi Sumatera Selatan.',
  },
  {
    id: 'gunung_tertinggi', topic: 'Geografi',
    question: 'Gunung manakah yang merupakan titik tertinggi di Provinsi Lampung (±2.262 mdpl)?',
    options: ['Gunung Rajabasa', 'Gunung Tanggamus', 'Gunung Pesagi', 'Gunung Betung'],
    answer: 2,
    explain: 'Gunung Pesagi di Kabupaten Lampung Barat adalah puncak tertinggi Lampung sekaligus kawasan bersejarah Paksi Pak Sekala Brak.',
  },
  {
    id: 'kabupaten_jumlah', topic: 'Administrasi',
    question: 'Berapa jumlah total kabupaten dan kota di Provinsi Lampung?',
    options: ['10 (8 kabupaten, 2 kota)', '12 (10 kabupaten, 2 kota)', '15 (13 kabupaten, 2 kota)', '17 (14 kabupaten, 3 kota)'],
    answer: 2,
    explain: 'Provinsi Lampung terdiri atas 13 kabupaten dan 2 kota (Bandar Lampung dan Metro), total 15 daerah.',
  },
  {
    id: 'transmigrasi', topic: 'Demografi',
    question: 'Di daerah manakah kolonisasi pertama tahun 1905 (titik nol transmigrasi Indonesia) berlangsung?',
    options: ['Desa Bagelen, Gedong Tataan (Pesawaran)', 'Menggala (Tulang Bawang)', 'Krui (Pesisir Barat)', 'Sukadana (Lampung Timur)'],
    answer: 0,
    explain: '155 KK dari Karesidenan Kedu dipindahkan ke Desa Bagelen, Gedong Tataan pada 1905; kini di sana berdiri Museum Nasional Ketransmigrasian.',
  },
  {
    id: 'repong_damar', topic: 'Lingkungan',
    question: 'Apa nama sistem agroforestri hutan adat milik masyarakat Krui (Pesisir Barat) yang mendunia?',
    options: ['Subak Lampung', 'Repong Damar', 'Tumpang Sari Way', 'Taman Kehati'],
    answer: 1,
    explain: 'Repong Damar adalah kebun hutan polikultur pohon damar mata kucing (Shorea javanica) yang diakui sebagai KDTI.',
  },
  {
    id: 'musim_awal', topic: 'Musim',
    question: 'Menurut BMKG Lampung, wilayah mana yang umumnya paling awal memasuki musim hujan (dasarian III Oktober)?',
    options: ['Mesuji dan Tulang Bawang', 'Kota Metro dan Lampung Timur', 'Lampung Barat dan Pesisir Barat', 'Bandar Lampung dan Bakauheni'],
    answer: 2,
    explain: 'Karena menghadap langsung Samudra Hindia dan pegunungan Bukit Barisan, Lampung Barat dan Pesisir Barat paling awal masuk musim hujan.',
  },
  {
    id: 'dialek', topic: 'Bahasa',
    question: 'Dalam Bahasa Lampung Dialek A (Api) dan Dialek O (Nyo), apa arti kata "Way"?',
    options: ['Gunung', 'Air atau Sungai', 'Rumah adat', 'Perahu layar'],
    answer: 1,
    explain: '"Way" berarti air atau sungai — itulah mengapa banyak nama wilayah di Lampung memakai awalan Way (Way Kambas, Way Kanan, Way Seputih).',
  },
  {
    id: 'aksara', topic: 'Bahasa',
    question: 'Berapa jumlah induk huruf (Kelabai Surat) dalam Aksara Had Lampung (KaGaNga)?',
    options: ['18 induk huruf', '20 induk huruf', '24 induk huruf', '26 induk huruf'],
    answer: 1,
    explain: 'Aksara Lampung memiliki 20 induk huruf (Ka sampai Gha) bervokal dasar "a" serta 12 anak huruf (Benah Surat).',
  },
  {
    id: 'piil', topic: 'Adat',
    question: 'Dalam falsafah hidup Piil Pesenggiri, nilai "Sakai Sambayan" bermakna...',
    options: ['Gotong royong dan tolong-menolong', 'Memberi gelar adat', 'Menyambut tamu dengan sirih', 'Berlayar di laut lepas'],
    answer: 0,
    explain: 'Sakai Sambayan berarti semangat gotong royong dan saling membantu; sementara menyambut tamu dengan ramah adalah Nemui Nyimah.',
  },
  {
    id: 'tupping', topic: 'Budaya',
    question: 'Tradisi topeng sakral "Tupping 12 Wajah" dari Kalianda (Lampung Selatan) berkaitan erat dengan perjuangan...',
    options: ['Sultan Agung', 'Radin Inten II', 'Pangeran Diponegoro', 'Tuanku Imam Bonjol'],
    answer: 1,
    explain: 'Tupping 12 Wajah melambangkan 12 prajurit pengawal rahasia Pahlawan Nasional Radin Inten II dari Keratuan Darah Putih.',
  },
  {
    id: 'kuliner_seruit', topic: 'Kuliner',
    question: 'Apa bahan fermentasi khas yang sering dicampurkan ke dalam sambal Seruit bersama ikan bakar?',
    options: ['Terasi udang bakar saja', 'Tempoyak (durian fermentasi)', 'Kecap manis kedelai', 'Santan kelapa kental'],
    answer: 1,
    explain: 'Seruit umumnya memadukan ikan sungai bakar dengan sambal terasi dan tempoyak (fermentasi durian) atau mangga muda.',
  },
  {
    id: 'babaranjang', topic: 'Infrastruktur',
    question: 'Apakah "Babaranjang" yang sangat ikonik di jalur kereta api Provinsi Lampung?',
    options: ['Bus antarkota lintas barat', 'Kereta api angkutan batu bara rangkaian panjang', 'Kapal feri cepat Bakauheni–Merak', 'Jembatan gantung di Danau Ranau'],
    answer: 1,
    explain: 'Babaranjang (Batu Bara Rangkaian Panjang) adalah kereta api berangkaian puluhan gerbong dari Sumatera Selatan menuju Pelabuhan Tarahan, Bandar Lampung.',
  },
  {
    id: 'konservasi_tnwk', topic: 'Lingkungan',
    question: 'Selain Pusat Konservasi Gajah, fasilitas Suaka Rhino Sumatera (SRS) di Way Kambas fokus menyelamatkan...',
    options: ['Orangutan Sumatra', 'Badak Sumatra', 'Komodo', 'Bekantan'],
    answer: 1,
    explain: 'Suaka Rhino Sumatera (SRS) di TN Way Kambas adalah pusat penangkaran semi-alami dunia bagi Badak Sumatra (Dicerorhinus sumatrensis).',
  },
];

// ---------- Helper murni ----------

export function regionById(id) {
  return REGIONS_KB.find((r) => r.id === id) || null;
}

export function placeProfile(placeId) {
  const p = PLACE_KB[placeId];
  if (!p) return null;
  const region = regionById(p.regionId);
  const climate = CLIMATE_ZONES.find((c) => c.id === p.climateZone) || null;
  return { id: placeId, ...p, region, climate };
}

export function seasonConfig(seasonId) {
  return SEASONS_KB[seasonId] || SEASONS_KB.pancaroba;
}

export function climateZoneForPlace(placeId) {
  const p = PLACE_KB[placeId];
  return CLIMATE_ZONES.find((c) => c.id === p?.climateZone) || CLIMATE_ZONES[2];
}

// Menentukan profil iklim mikro terdekat dari koordinat pemain di peta game.
export function nearestClimateProfile(x, z, places) {
  let best = null;
  let bestD = Infinity;
  for (const p of places) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return climateZoneForPlace(best?.id);
}

export function searchRegions(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return REGIONS_KB;
  return REGIONS_KB.filter((r) =>
    [r.name, r.capital, r.adat, r.dialect, r.fact, ...r.commodities, ...r.landmarks, ...r.culinary]
      .join(' ')
      .toLowerCase()
      .includes(q),
  );
}

export function searchDictionary(query) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return LAMPUNG_DICTIONARY;
  return LAMPUNG_DICTIONARY.filter((d) =>
    [d.indo, d.dialekA, d.dialekO, d.note].join(' ').toLowerCase().includes(q),
  );
}
