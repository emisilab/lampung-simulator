// Semua cerita, misi, dan guyonan. Data murni, tanpa logika.
// Sapaan Lampung yang dipakai: "Tabik pun" (permisi/salam hormat), "Api kabar" (apa kabar),
// "wawai" (bagus), "mengan" (makan), "nyak" (aku), "niku" (kamu).

export const PLAYER_NAME = 'Kamu';

export const INTRO = [
  ['Tamong', 'Tabik pun! Api kabar? Akhirnya cucuku pulang juga. Tiga lebaran niku bilang "lagi diusahakan".'],
  ['Kamu', 'Tiketnya mahal, Tamong. Kemarin sudah mau beli, eh kepencet promo yang lain.'],
  ['Tamong', 'Alasan diterima, tapi tidak dimaafkan. Dengar: bulan ini kita gelar Begawi, pesta adat keluarga besar.'],
  ['Tamong', 'Tamunya dari seluruh Lampung. Nyak butuh sembilan bekal, dari sembilan penjuru. Kaki Tamong sudah tidak kuat.'],
  ['Kamu', 'Sembilan? Bisa dikirim lewat ojek online saja?'],
  ['Tamong', 'Bisa. Kalau ojolnya mau antar gajah dan memotret gunung berapi. Sudah, bawa Si Jalu, motor pusaka kita.'],
  ['Tamong', 'Si Jalu setia. Kalau ketinggalan, tekan F, nanti dia nongol. Jangan tanya caranya. Pokoknya wawai.'],
  ['Tamong', 'Buka peta dengan M untuk memilih tujuan. Urutannya bebas. Yang penting pulang bawa hasil, bukan bawa alasan.'],
];

export const QUESTS = [
  {
    id: 'pisang', title: 'Keripik Pisang Seisi Kota', place: 'balam', offset: [12, -6],
    npc: { name: 'Bu Ratna', look: { shirt: 0xe76f51, hat: 'kerudung', sarong: 0x5a3a7a } },
    goal: 'Kumpulkan 10 tandan pisang kepok di sekitar Bandar Lampung', type: 'collect', count: 10,
    intro: [
      ['Bu Ratna', 'Keripik pisang buat Begawi? Siap. Masalahnya pisang saya kabur semua.'],
      ['Kamu', 'Pisang bisa kabur, Bu?'],
      ['Bu Ratna', 'Karung saya bolong, saya naik motor keliling kota, baru sadar pas sampai rumah. Tolong pungut sepuluh tandan.'],
    ],
    outro: [
      ['Bu Ratna', 'Lengkap! Nanti saya bikin rasa cokelat, keju, susu, sama rasa original buat yang hidupnya sudah cukup berwarna.'],
      ['Bu Ratna', 'Ambil sebungkus. Oleh-oleh wajib. Pulang dari Lampung tanpa keripik pisang itu bisa dicoret dari kartu keluarga.'],
    ],
    reward: { money: 20000, item: 'Keripik Pisang' },
    fact: 'Keripik pisang adalah oleh-oleh andalan Lampung. Di Bandar Lampung ada kawasan yang terkenal sebagai sentra penjualnya.',
  },
  {
    id: 'seruit', title: 'Seruit Anti Gagal', place: 'metro', offset: [-9, 9],
    npc: { name: 'Bi Sari', look: { shirt: 0x2a9d8f, hat: 'kerudung', sarong: 0x7a2f2f } },
    goal: 'Ulek sambal seruit dengan irama yang pas', type: 'minigame', game: 'ulek',
    intro: [
      ['Bi Sari', 'Seruit itu bukan sekadar makanan. Ikan bakar, sambal terasi, tempoyak atau mangga, diaduk jadi satu, dimakan ramai-ramai.'],
      ['Kamu', 'Gampang itu, Bi. Saya jago ngulek.'],
      ['Bi Sari', 'Yang terakhir bilang begitu, cobeknya pecah dan terasinya nempel di plafon. Ulek ikut irama!'],
    ],
    outro: [
      ['Bi Sari', 'Wawai! Pedasnya pas: keringat keluar, tapi mantan tidak ikut teringat.'],
      ['Bi Sari', 'Ayo mengan dulu. Di sini nyeruit itu soal kebersamaan. Yang main HP, jatah ikannya hangus.'],
    ],
    reward: { money: 25000, item: 'Sambal Seruit' },
    fact: 'Nyeruit adalah tradisi makan bersama masyarakat Lampung: ikan dengan sambal terasi, sering dicampur tempoyak (durian fermentasi) atau mangga.',
  },
  {
    id: 'tapis', title: 'Benang Emas Kain Tapis', place: 'pringsewu', offset: [10, 8],
    npc: { name: 'Atu Melia', look: { shirt: 0x7a2f6b, sarong: 0x5a1420, hat: 'kerudung' } },
    goal: 'Ingat urutan motif lalu sulam ulang', type: 'minigame', game: 'tapis',
    intro: [
      ['Atu Melia', 'Kain tapis ini disulam benang emas, motif demi motif. Satu kain bisa makan waktu berbulan-bulan.'],
      ['Kamu', 'Berbulan-bulan? Saya balas chat saja sering lupa.'],
      ['Atu Melia', 'Justru itu, kita latih ingatanmu. Perhatikan urutan motifnya, lalu ulangi persis.'],
    ],
    outro: [
      ['Atu Melia', 'Rapi! Tidak satu benang pun nyasar. Niku punya bakat, sayang dipakai buat hafal jadwal diskon.'],
      ['Atu Melia', 'Bawa tapis ini untuk Tamong. Dipakai hati-hati, jangan dibuat lap motor.'],
    ],
    reward: { money: 30000, item: 'Kain Tapis' },
    fact: 'Tapis adalah kain tenun khas Lampung yang dihias sulaman benang emas atau perak, dan dipakai dalam upacara adat.',
  },
  {
    id: 'gajah', title: 'Gembul Pulang Kandang', place: 'kambas', offset: [-9, 10],
    npc: { name: 'Mas Jagawana', look: { shirt: 0x4a6b3a, pants: 0x3b4a2a, hat: 'caping' } },
    goal: 'Cari Gembul si anak gajah, lalu tuntun ke kandang dengan berjalan kaki', type: 'escort',
    intro: [
      ['Mas Jagawana', 'Gawat. Gembul, anak gajah kami, jalan-jalan sendirian. Katanya cari camilan.'],
      ['Mas Jagawana', 'Temukan dia, lalu jalan pelan-pelan ke kandang. Dia akan membuntuti. Jangan pakai motor, dia trauma knalpot brong.'],
      ['Kamu', 'Sama, Mas. Saya juga.'],
    ],
    outro: [
      ['Mas Jagawana', 'Gembul pulang! Lihat, dia senang sekali. Atau dia cuma lapar. Susah dibedakan.'],
      ['Mas Jagawana', 'Ingat: gajah sumatra itu satwa dilindungi. Dikagumi boleh, diganggu jangan. Ini plakat Sahabat Gajah buat Begawi.'],
    ],
    reward: { money: 35000, item: 'Plakat Sahabat Gajah' },
    fact: 'Taman Nasional Way Kambas di Lampung Timur adalah habitat gajah sumatra dan punya pusat konservasi gajah. Satwa ini terancam punah.',
  },
  {
    id: 'nanas', title: 'Kurir Nanas Kilat', place: 'terbanggi', offset: [9, 9],
    npc: { name: 'Pakde Warno', look: { shirt: 0x457b9d, hat: 'caping' } },
    goal: 'Naik motor lewati semua titik antar ke Metro sebelum waktu habis', type: 'delivery', time: 60,
    intro: [
      ['Pakde Warno', 'Nanasnya sudah dipanen. Tapi pembeli di Metro bilang "lima menit lagi saya tutup" sejak tadi.'],
      ['Kamu', 'Lima menit versi orang Indonesia atau versi jam?'],
      ['Pakde Warno', 'Versi jam! Naik Si Jalu, lewati semua gerbang emas. Jangan sampai nanasnya jadi selai di jalan.'],
    ],
    outro: [
      ['Pakde Warno', 'Sampai tepat waktu! Kurir paket saja kalah. Padahal niku tidak sekali pun teriak "PAKEEET".'],
      ['Pakde Warno', 'Ini nanas termanis, buat hidangan Begawi.'],
    ],
    reward: { money: 40000, item: 'Nanas Madu' },
    fact: 'Lampung adalah salah satu penghasil nanas terbesar di Indonesia, dengan perkebunan luas di Lampung Tengah.',
  },
  {
    id: 'kopi', title: 'Petik Merah Liwa', place: 'liwa', offset: [-10, -8],
    npc: { name: 'Wak Bahri', look: { shirt: 0x6e4a2c, hat: 'peci', sarong: 0x2f4a3a } },
    goal: 'Petik buah kopi yang sudah merah, jangan yang hijau', type: 'minigame', game: 'kopi',
    intro: [
      ['Wak Bahri', 'Robusta Lampung itu kebanggaan. Rahasianya satu: petik merah.'],
      ['Wak Bahri', 'Yang hijau masih muda, jangan dipaksa. Kayak ditanya "kapan nikah" waktu baru lulus.'],
      ['Kamu', 'Siap, Wak. Itu pengalaman pribadi saya juga.'],
    ],
    outro: [
      ['Wak Bahri', 'Panen bagus. Ini bubuk kopi terbaik. Seduh tanpa gula, hidup sudah cukup drama, jangan ditambah diabetes.'],
    ],
    reward: { money: 30000, item: 'Kopi Robusta Liwa' },
    fact: 'Lampung termasuk penghasil kopi robusta terbesar di Indonesia. Lampung Barat adalah salah satu sentra utamanya.',
  },
  {
    id: 'surfing', title: 'Ombak Pesisir Barat', place: 'krui', offset: [-6, 10],
    npc: { name: 'Bang Ombak', look: { shirt: 0xf4a020, pants: 0x1f5f7a, skin: 0xa86f47 } },
    goal: 'Jaga keseimbangan di atas papan selancar', type: 'minigame', game: 'surf',
    intro: [
      ['Bang Ombak', 'Mau ikan tuhuk buat Begawi? Ikan blue marlin khas Krui, satenya juara.'],
      ['Bang Ombak', 'Tapi abang cuma kasih ke orang bermental ombak. Naik papan ini, tahan sampai ombaknya habis.'],
      ['Kamu', 'Saya bisa renang gaya batu, Bang.'],
    ],
    outro: [
      ['Bang Ombak', 'Gokil! Bule saja tepuk tangan. Satu bule. Yang lain lagi tidur.'],
      ['Bang Ombak', 'Nih ikan tuhuk segar. Bilang ke Tamong, salam dari anak pantai paling ganteng se-RT.'],
    ],
    reward: { money: 35000, item: 'Ikan Tuhuk' },
    fact: 'Pesisir Barat, terutama sekitar Krui dan Tanjung Setia, dikenal peselancar mancanegara. Ikan tuhuk (blue marlin) jadi kuliner khasnya.',
  },
  {
    id: 'lumba', title: 'Salam dari Teluk Kiluan', place: 'kiluan', offset: [7, 6],
    npc: { name: 'Bang Udin', look: { shirt: 0x1f7a8c, hat: 'caping', skin: 0xa86f47 } },
    goal: 'Naik perahu dari Dermaga Kiluan, foto 3 kawanan lumba-lumba (tombol P)', type: 'dolphin', count: 3,
    intro: [
      ['Bang Udin', 'Tamu Begawi suka foto lumba-lumba. Naik perahu dari dermaga, cari yang melompat.'],
      ['Bang Udin', 'Jaga jarak ya. Mereka tamu laut, bukan artis yang bisa diajak selfie nempel.'],
    ],
    outro: [
      ['Bang Udin', 'Jepretannya bening! Biasanya orang cuma dapat foto air sama jempol sendiri.'],
    ],
    reward: { money: 35000, item: 'Album Lumba-lumba' },
    fact: 'Teluk Kiluan di Tanggamus terkenal sebagai tempat melihat kawanan lumba-lumba di alam liar. Perahu sebaiknya menjaga jarak.',
  },
  {
    id: 'krakatau', title: 'Potret Anak Krakatau', place: 'kalianda', offset: [8, -8],
    npc: { name: 'Pak Herman', look: { shirt: 0xb5542f, hat: 'peci' } },
    goal: 'Berlayar dari Dermaga Canti, foto Anak Krakatau dari laut (tombol P)', type: 'volcano',
    intro: [
      ['Pak Herman', 'Letusan Krakatau 1883 terdengar sampai ribuan kilometer. Sekarang anaknya yang aktif, namanya Anak Krakatau.'],
      ['Pak Herman', 'Potret buat pameran Begawi. Dari laut saja, jangan mendarat. Gunung ini tidak menerima tamu dadakan.'],
      ['Kamu', 'Mirip kos saya, Pak. Jam sembilan gerbang dikunci.'],
    ],
    outro: [
      ['Pak Herman', 'Foto yang gagah. Asapnya dapat, jaraknya aman, dan niku pulang utuh. Tiga-tiganya penting.'],
    ],
    reward: { money: 45000, item: 'Foto Anak Krakatau' },
    fact: 'Anak Krakatau muncul dari laut di kaldera Krakatau pada akhir 1920-an. Ia gunung api aktif di Selat Sunda, jadi akses mengikuti status dan aturan resmi.',
  },
];

export const FINALE = [
  ['Tamong', 'Sembilan bekal, lengkap! Keripik, seruit, tapis, nanas, kopi, tuhuk... bahkan gajahnya ikut kirim plakat.'],
  ['Kamu', 'Capek, Tamong. Tapi baru sadar, Lampung luas dan cantik banget.'],
  ['Tamong', 'Nah, itu bekal yang kesepuluh. Yang tidak bisa dibungkus.'],
  ['Tamong', 'Sang Bumi Ruwa Jurai. Satu bumi, dua jurai: beda adat, tetap satu keluarga. Pendatang atau asli, duduknya satu tikar.'],
  ['Tamong', 'Sekarang pukul gongnya. Begawi kita mulai!'],
];

export const TAMONG_HINTS = [
  'Bekalnya belum lengkap. Cek buku petualanganmu. Tamong tunggu sambil nyeruput kopi.',
  'Capek? Mampir warung. Kopi bikin larimu seperti dikejar cicilan.',
  'Di jalan ada uang receh. Pungut saja, yang jatuhkan sudah ikhlas. Mungkin.',
  'Cari gulungan pantun yang berkilau. Tamong sebar waktu muda, lupa naruh di mana.',
  'Tempat yang pernah didatangi bisa dilompati lewat peta. Zaman sekarang enak.',
];

export const TOWNSFOLK_LINES = [
  'Api kabar? Mampir dulu, ngopi. Pulang boleh, asal jangan buru-buru.',
  'Saya sudah OTW dari tadi. OTW mandi.',
  'Durian jatuh itu rezeki. Kalau jatuh di kepala, itu ujian.',
  'Kemarin ayam saya nyeberang jalan. Sampai sekarang belum kasih alasan.',
  'Tabik pun! Permisi dulu baru lewat, itu adatnya orang beradab.',
  'Warung sebelah bilang "sebentar ya". Saya pesan mi dari zaman rambut saya masih hitam.',
  'Gajah di Way Kambas itu ingatannya kuat. Utang saya saja dia hafal.',
  'Hujan lokal. Yang basah cuma jemuran saya.',
  'Sinyal di sini bagus, asal manjat pohon kelapa.',
  'Anak muda sekarang healing terus. Dulu kami capek ya tidur.',
  'Kalau tersesat, tanya warga. Jawabannya "lurus saja, dekat kok". Siapkan bensin.',
  'Menara Siger itu bentuknya mahkota pengantin Lampung. Gagah, kan?',
  'Saya diet. Nasinya cuma dua piring.',
  'Lempok durian buatan ibu saya, sekali gigit lupa password.',
];

export const TRAFFIC_QUIPS = {
  bike: [
    'Ibu bermotor: sein kiri, belok kanan. Sains belum bisa menjelaskan.',
    'Pengendara: "Mas, standarnya!" Padahal itu standar dia sendiri.',
    'Lewat motor bonceng galon, kasur, dan harapan keluarga.',
    'Terdengar: "Helm dipakai, jangan cuma dicantol di spion!"',
  ],
  angkot: [
    'Sopir angkot: "Kosong, kosong!" Isinya empat belas orang dan seekor ayam.',
    'Angkot berhenti mendadak. Rem bekerja, sein sedang cuti.',
    'Stiker angkot: "Doa Ibu, Cicilan Bapak".',
    'Musik angkot: dangdut remix. Lantai ikut bergetar.',
  ],
  truk: [
    'Truk singkong muatannya menjulang. Lebih tinggi dari cita-cita.',
    'Di bak truk tertulis: "Pergi karena tugas, pulang karena beras".',
    'Truk kelebihan muatan lewat. Aspal di bawahnya terdengar mengeluh.',
    'Stiker truk: "Sabar ya, lagi nanjak. Sama, aku juga."',
  ],
  mobil: [
    'Mobil lewat pelan menghindari lubang. Sopirnya komat-kamit, mungkin berdoa.',
    'Stiker mobil: "Jaga jarak, bukan jaga hati".',
    'Pengemudi mobil: "Maaf, Dek, ban saya sayang velgnya."',
    'Klakson mobil dua kali. Artinya "terima kasih" atau "minggir", tergantung mood.',
  ],
  bus: ['Bus lewat sambil telolet. Anak-anak di pinggir jalan bahagia.', 'Bus antarkota menyalip. Kardus di atapnya ikut deg-degan.'],
};

export const PARKING_LINES = [
  'Priiit! Terus, terus... Dua ribu, Bang.',
  'Motornya saya jagain dari tadi. Dari tadi banget. Dua ribu ya.',
  'Priiit! Saya muncul dari dimensi parkir. Dua ribu.',
];

export const PANTUN = [
  'Pergi ke Liwa membeli kopi,\nsinggah sebentar di tepi ranau.\nKalau hatimu sedang sepi,\njangan cek mantan, nanti kacau.',
  'Naik angkot ke Tanjung Karang,\nduduk berimpit dekat pak tani.\nBoleh merantau negeri seberang,\nasal pulang bawa diri.',
  'Pisang kepok digoreng tipis,\ndiberi cokelat harum mewangi.\nWajah boleh tampak manis,\nutang jangan dibawa lari.',
  'Gajah mandi di Way Kambas,\nairnya jernih bikin segar.\nKalau janji jangan kandas,\nbilang OTW ya harus keluar.',
  'Ombak Krui bergulung tinggi,\nbule meluncur sambil tertawa.\nBangun pagi jangan ditunda lagi,\nalarm bunyi sudah lima.',
  'Ikan bakar sambalnya terasi,\ndimakan ramai di atas tikar.\nSusah senang kita berbagi,\nkuota habis jangan menjalar.',
  'Menara Siger kuning berseri,\nkapal berlabuh di Bakauheni.\nJauh langkah mencari rezeki,\nrumah tetap di hati ini.',
  'Beli durian di pinggir jalan,\nsatu dibelah isinya tiga.\nKalau punya banyak kenalan,\njangan lupa bayar juga.',
  'Anak Krakatau berasap putih,\ndilihat jauh dari perahu.\nHati yang tulus tidak akan letih,\nwalau sinyal hilang melulu.',
  'Kain tapis berbenang emas,\ndisulam sabar berbulan lamanya.\nKerja jangan asal tuntas,\nnanti revisi datang bersamanya.',
  'Petik nanas di Lampung Tengah,\ndurinya tajam harus hati-hati.\nIbu bilang jangan marah,\nsandal terbang tanda peduli.',
  'Tabik pun kepada semua,\ntamu datang kami sambut ramah.\nSang Bumi Ruwa Jurai namanya,\nbeda jurai satu rumah.',
];

export const SHOP_ITEMS = [
  { id: 'kopi', name: 'Kopi Robusta', price: 5000, desc: 'Lari dan motor lebih kencang 60 detik' },
  { id: 'lempok', name: 'Lempok Durian', price: 8000, desc: 'Lompatan jadi tinggi 60 detik' },
  { id: 'peci', name: 'Peci Hitam', price: 15000, desc: 'Wibawa naik, kecepatan tetap', hat: 'peci' },
  { id: 'caping', name: 'Caping Petani', price: 12000, desc: 'Anti panas, anti hujan tipis', hat: 'caping' },
  { id: 'helm', name: 'Helm SNI', price: 25000, desc: 'Dipakai di kepala, bukan di siku', hat: 'helm' },
];

export const WARUNG_GOSSIP = [
  '"Bayar sekarang ya. Buku bon sudah jilid tiga."',
  '"Es-nya habis. Yang ada es batu. Eh, itu juga habis."',
  '"Kembaliannya permen, mau? Permennya bisa dipakai belanja lagi. Di sini saja."',
  '"Mi rebus sebentar ya." Kalimat paling panjang di dunia.',
  '"Anak saya kerja di Jakarta. Pulang bawa logat baru."',
];

export const NOT_YET = 'Tabik pun. Niku cucunya Tamong, ya? Temui Tamong dulu di Bandar Lampung.';
export const RESUME_ASK = 'Tugas yang tadi mau diteruskan, atau diulang dari awal?';
export const ALL_DONE = 'Lengkap semua! Kita ketemu di Menara Siger, Bakauheni. Tamong naik travel duluan.';
export const AFTER_END = 'Begawi-nya sukses! Sekarang jalan-jalan sesukamu. Cari pantun yang belum ketemu, ya.';
