// Kalimat warga: sapaan, pekerjaan, kabar, ajakan jalan bareng, dan obrolan antarwarga. Data murni.
// Kalimat di TALK, COMMON, dan VEHICLE diucapkan langsung ke pemain, jadi direkam suaranya (lihat script.js).
// Kalimat di AMBIENT dan EXCHANGES hanya tampil sebagai gelembung ucapan di atas kepala.

export const ASK = {
  doing: 'Lagi ngapain, nih?',
  news: 'Ada kabar apa belakangan ini?',
  help: 'Boleh minta tolong?',
  join: 'Ikut jalan bareng, yuk!',
  lend: 'Boleh pinjam kendaraannya?',
  part: 'Kita pisah di sini, ya.',
  back: 'Nggak jadi, deh.',
};

// Per profesi. greet: tiga sapaan. job: jawaban "lagi ngapain". news: dua kabar.
// yes/no: tanggapan ajakan berpetualang. help: kalimat sebelum layanan diberikan.
export const TALK = {
  petani: {
    greet: ['Tabik pun! Panas begini, untung ada caping.', 'Eh, mampir. Kalau mau bantu cabut rumput, saya tidak menolak.', 'Api kabar? Padi saya sehat, dompet saya masih belajar.'],
    job: 'Ngurus kebun. Tanah ini dari kakek saya, cangkulnya juga. Cuma gagangnya sudah ganti sepuluh kali.',
    news: ['Katanya harga singkong naik. Katanya. Di kebun tidak ada yang bisa membuktikan.', 'Truk panen tadi lewat sambil bunyi mirip orang batuk. Mungkin masuk angin.'],
    yes: 'Boleh! Kebun bisa ditinggal sebentar. Sapi saya juga sudah dikasih tahu.',
    no: 'Duh, sawah lagi butuh saya. Lain kali, ya.',
    help: 'Tenang, urusan memungut-mungut itu keahlian saya.',
  },
  pedagang: {
    greet: ['Mampir, mampir! Gorengan hangat, harga hangat juga.', 'Tabik pun! Beli apa? Lihat-lihat gratis, pegang-pegang bayar.', 'Wah, pelanggan baru! Atau pelanggan lama yang lupa bayar?'],
    job: 'Jualan! Pagi gorengan, siang nasi, malam kopi. Tidur belum masuk jadwal.',
    news: ['Harga cabai naik lagi. Di warung ini sambalnya jadi barang mewah.', 'Pembeli tadi tanya "bisa kurang?" tiga kali. Saya jawab: bisa, dagangannya yang dikurang.'],
    yes: 'Ikut? Warung dititip ke tetangga dulu. Bawa dagangan sedikit, siapa tahu laku di jalan.',
    no: 'Aduh, warung mana bisa ditinggal. Pembeli bisa kecewa.',
    help: 'Untuk langganan, harga teman. Nah, ini gorengan sama kopinya.',
  },
  ibu: {
    greet: ['Tabik pun, Nak. Sudah mengan belum?', 'Eh, kamu. Rambutnya jangan diacak-acak, nanti masuk angin.', 'Hati-hati di jalan ya, lubangnya makin dalam.'],
    job: 'Ngurus rumah. Kelihatannya sepi, aslinya ramai: cucian, jemuran, dan pertanyaan "makan apa hari ini".',
    news: ['Tetangga sebelah mau menikahkan anaknya. Undangannya sudah sampai tiga kali, tanpa alamat.', 'Pasar tadi pagi ramai. Cabai naik, bawang naik, harapan ikut naik.'],
    yes: 'Boleh, saya ikut. Sekalian bawakan bekal, kamu kurus begitu.',
    no: 'Aduh, anak-anak sebentar lagi pulang. Lain kali, Nak.',
    help: 'Sini, saya bawakan bekal. Dimakan, jangan dilihatin.',
  },
  anak: {
    greet: ['Kak! Kak! Lihat, saya bisa lompat dua kali!', 'Halo! Kakak dari mana? Kakak punya motor, ya?', 'Hati-hati ya, Kak. Ibu bilang jangan ngebut.'],
    job: 'Main! Tapi nanti ada PR. PR-nya belum, mainnya masih.',
    news: ['Di belakang rumah ada kucing punya anak lima. Kata Ibu jangan dibawa semua.', 'Saya tahu di mana gulungan pantun! Eh, rahasia ya.'],
    yes: 'Mau! Mau! Tapi jangan bilang Ibu, ya. Eh, bilang saja, nanti Ibu panik.',
    no: 'Nggak boleh sama Ibu. Kata Ibu, jangan ikut orang yang pakai motor.',
    help: 'Saya tahu banyak tempat rahasia. Ayo, ikut mataku!',
  },
  pelajar: {
    greet: ['Halo, Kak! Lagi tugas sekolah. Tentang daerah sendiri.', 'Permisi, Kak. Boleh wawancara sebentar? Cuma lima menit.', 'Tabik pun! Sekolah lagi bubar, jalanan jadi ramai.'],
    job: 'Cari bahan tugas. Tema: "Lampung di mata anak muda". Isinya cuma foto makanan.',
    news: ['Katanya Menara Siger bisa dilihat dari kapal. Saya belum pernah naik kapal.', 'Guru bilang Lampung punya dua jurai adat. Saya ingat, tapi lupa namanya. Kakak tahu?'],
    yes: 'Seru! Sekalian cari bahan tugas. Kakak jadi narasumber, ya!',
    no: 'Nanti ada ulangan. Kalau nilai jelek, uang jajan dipotong.',
    help: 'Saya baca buku sejarah daerah. Hasilnya lumayan, boleh dibagi.',
  },
  pemuda: {
    greet: ['Yo, Bang! Motor keren. Pakai bensin apa, doa?', 'Tabik pun! Mau ke mana, malam mingguan?', 'Santai, Bang. Hidup itu seperti jalan di sini: ada lubang, tetap jalan.'],
    job: 'Nongkrong sambil mikirin kerja. Dua-duanya sama-sama belum selesai.',
    news: ['Katanya di jalan sepi ada yang sering membuntuti motor malam-malam. Hati-hati, Bang.', 'Kemarin ada yang selfie di tengah lubang. Lubangnya kalah populer.'],
    yes: 'Gas! Saya temani. Kalau ada yang macam-macam di jalan, saya depan.',
    no: 'Lagi nunggu teman. Nanti dikasih kabar, ya.',
    help: 'Tenang, jalur ini saya hafal. Ikut saya.',
  },
  sesepuh: {
    greet: ['Tabik pun, Cu. Duduk dulu, jangan lari-lari terus.', 'Dulu jalan ini tanah semua. Sekarang aspal, tetap berlubang. Konsisten.', 'Kamu cucunya Tamong? Mirip sekali, sama-sama susah dibilangin.'],
    job: 'Duduk. Itu pekerjaan paling sulit. Anak muda tidak ada yang sanggup.',
    news: ['Orang tua bilang: kalau mau lewat jalan sepi malam, ajak teman. Zaman berubah, nasihatnya tetap.', 'Dulu kami berangkat Begawi jalan kaki tiga hari. Sekarang tiga jam, tapi sampainya lelah juga.'],
    yes: 'Wah, ajakan yang baik. Pelan-pelan saja, ya. Cerita saya panjang, jalannya jangan cepat-cepat.',
    no: 'Lutut saya sudah ikut rapat sendiri. Lain kali, Cu.',
    help: 'Dengar baik-baik. Nasihat orang tua itu gratis, tapi jangan dilupakan.',
  },
  nelayan: {
    greet: ['Tabik pun! Anginnya bagus pagi ini.', 'Ikannya lagi malu-malu. Kamu juga kelihatan malu-malu.', 'Awas, jaringnya. Kalau tersangkut, saya yang malu.'],
    job: 'Menunggu ikan. Mereka datang kalau mau, pulang kalau mau. Persis mantan.',
    news: ['Angin dari barat berarti ombak naik. Jangan nekat naik perahu kecil.', 'Dolphin sering muncul pagi hari. Kalau kamu tenang, mereka malah mendekat.'],
    yes: 'Boleh! Laut lagi tenang. Tapi di darat, kamu yang pegang kemudi.',
    no: 'Perahu saya tidak ada yang jaga. Lain kali, Dik.',
    help: 'Lihat awan, angin, dan arah burung. Itu peta saya.',
  },
  montir: {
    greet: ['Motornya kenapa? Bunyinya tadi seperti orang menyanyi sumbang.', 'Tabik pun! Ban, rantai, atau hati yang bocor?', 'Mampir, Bang. Oli, kunci, dan kopi, semuanya ada.'],
    job: 'Bongkar mesin. Dari dulu yang bocor ban, bukan semangat.',
    news: ['Jalan sini rusak, bengkel saya laris. Makanya saya tidak terlalu protes.', 'Hati-hati, aspal basah itu licin. Rem tangan jangan sembarangan.'],
    yes: 'Wah, kerja jalan! Kunci pas saya bawa, kalau ban bocor tinggal bilang.',
    no: 'Bengkel lagi penuh. Motor orang lebih ribut dari saya.',
    help: 'Sini saya lihat. Wah, ini sih gampang. Duduk dulu.',
  },
  guru: {
    greet: ['Selamat datang! Maaf kalau saya refleks mengoreksi kalimat.', 'Tabik pun. Ingat ya, jalan raya itu kelas terbuka.', 'Lho, sudah sampai sini? Belajar dari perjalanan itu bagus.'],
    job: 'Menyiapkan bahan pelajaran. Besok anak-anak belajar sejarah daerah, jadi saya belajar dulu.',
    news: ['Anak-anak minggu depan ada lomba pantun. Saya pakai pantun tua sebagai contoh.', 'Katanya ada gulungan pantun tersebar di Lampung. Saya penasaran isinya.'],
    yes: 'Wah, belajar langsung. Dengan senang hati! Saya catat, dan sekalian jadi pemandu.',
    no: 'Kelas dimulai sebentar lagi. Tanggung jawab dulu.',
    help: 'Mari kita lihat. Informasi yang tepat membuat perjalanan lebih ringan.',
  },
  ronda: {
    greet: ['Tabik pun, Dek. Malam begini lewat sini sendirian?', 'Kopi masih hangat. Mau ngobrol, atau cuma mau lewat?', 'Tenang, kami jaga. Kentongan siap bunyi kapan saja.'],
    job: 'Jaga pos. Kerjanya melek, supaya orang lain bisa tidur.',
    news: ['Tadi ada dua motor tanpa lampu lewat. Kami catat ciri-cirinya.', 'Kalau malam, jangan berhenti di jalan sepi. Cari keramaian, itu kuncinya.'],
    yes: 'Baik. Saya temani sampai kawasan yang aman. Jangan jauh dari saya.',
    no: 'Pos tidak boleh kosong. Lain kali, Dek.',
    help: 'Sekarang aman. Ikuti saya, jangan melambat di bagian gelap.',
  },
};

// Dipakai semua profesi. Dicatat per suara supaya tiap suara punya rekamannya.
export const COMMON = {
  known: ['Eh, kamu lagi! Sehat?', 'Wah, kita ketemu lagi. Jalan ini sempit, ya.', 'Tabik pun, kawan lama! Apa kabar?'],
  friend: ['Sahabatku datang! Mampir dulu, jangan lewat saja.', 'Kamu orang yang bisa dipercaya. Apa yang bisa saya bantu?'],
  bad: ['Oh, kamu. Saya dengar kabar tentangmu. Jangan dekat-dekat.', 'Pergi. Saya tidak mau urusan dengan orang yang suka ambil barang orang.'],
  refuse: {
    penuh: 'Rombonganmu sudah ramai. Dua orang cukup.',
    asing: 'Kita baru kenal, Dek. Ngobrol dulu beberapa kali, baru saya ikut.',
    curiga: 'Maaf. Kabar tentangmu kurang baik di sini. Saya tidak ikut.',
    malam: 'Malam begini? Besok pagi saja, ya.',
    sibuk: 'Lagi repot. Coba lagi nanti.',
  },
  left: 'Kalau begini caranya, saya pulang saja. Hati-hati, ya.',
  bye: 'Terima kasih sudah ajak. Sampai ketemu di jalan!',
  joined: 'Siap. Mulai sekarang kita satu rombongan.',
  rampas: 'Eh, jangan! Itu bukan milikmu! Kembalikan!',
  ready: 'Ada apa? Saya siap.',
};

// Jawaban pemilik kendaraan, diucapkan dengan suara pemilik.
export const VEHICLE = {
  ask: 'Mau pinjam? Boleh, tapi jangan dibawa jauh dan jangan dilecehkan.',
  deal: 'Ya sudah. Kuncinya di situ. Kembalikan dalam keadaan utuh, ya.',
  rich: 'Saya tidak kenal kamu. Bayar sewa dulu, baru saya percaya.',
  poor: 'Uangmu kurang? Ya sudah, tidak jadi. Kendaraan bukan barang amal.',
  refuse: 'Maaf, kendaraan ini bukan buat dipinjamkan ke orang yang saya tidak percaya.',
  stolen: 'Hei! Itu punya saya! Tolong! Ada yang bawa kabur kendaraan saya!',
  driverStop: 'Eh, ada apa? Mau menumpang, atau mau pinjam?',
  driverLend: 'Hmm, boleh. Tapi bayar sewanya, ya. Saya tunggu di pinggir jalan.',
  driverRob: 'Hei! Jangan begitu! Tolong! Ada begal!',
  driverGone: 'Aduh, kendaraan saya... Ronda! Ronda! Tolong!',
  thanks: 'Terima kasih sudah dikembalikan. Saya maafkan, tapi jangan diulangi.',
};

// Pelanggan, penumpang, dan warga biasa, per jenis kegiatan. Gelembung ucapan saja.
export const AMBIENT = {
  umum: {
    wander: ['Hmm, enaknya ke mana ya...', 'Tabik pun!', 'Panas banget hari ini.', 'Di sini, mah, begini terus.'],
    social: ['Hehe, iya juga ya.', 'Eh, serius?', 'Ngomong-ngomong...', 'Nanti saya ceritakan.'],
    rest: ['Istirahat dulu.', 'Capek juga, ya.', 'Ah, adem.'],
    errand: ['Jangan sampai lupa belanjanya.', 'Tinggal satu lagi...', 'Cepat, cepat.'],
    eat: ['Mengan dulu!', 'Sambalnya mantap.', 'Nasi hangat memang tiada duanya.'],
    shelter: ['Hujan! Berteduh!', 'Aduh, jemuran!', 'Tunggu reda dulu, ya.', 'Deras banget...'],
    play: ['Ayo kejar!', 'Hore!', 'Sini, sini!'],
    school: ['Jangan telat!', 'PR-nya belum...', 'Ayo masuk kelas.'],
    work: ['Sedikit lagi.', 'Pelan-pelan, tapi pasti.'],
    guard: ['Aman.', 'Ada yang lewat...', 'Kopi, mana kopi.'],
    night: ['Sudah malam, ya.', 'Ngantuk...'],
    honk: ['Awas!', 'Pelan-pelan, dong!', 'Hampir saja!'],
    wave: ['Hai!', 'Tabik pun!', 'Hati-hati ya!'],
    thief: ['BEGAL! TOLONG!', 'Ada yang bawa kabur kendaraan!', 'Tangkap dia!', 'Panggil ronda!'],
  },
  petani: { work: ['Cabut rumput dulu.', 'Semoga hujan malam ini.', 'Singkongnya subur.', 'Cangkul, aku cinta kamu.'] },
  pedagang: { work: ['Gorengan, gorengan!', 'Sambal sudah siap!', 'Es teh, es teh!', 'Murah, murah!'], social: ['Cabai naik lagi, loh.', 'Utang bulan lalu belum lunas...'] },
  ibu: { work: ['Jemuran sudah kering.', 'Ayo, masak dulu.'], errand: ['Beli bawang dulu.', 'Pasar ramai, ya.'] },
  anak: { play: ['Kejar aku!', 'Petak umpet!', 'Aku menang!', 'Main layang-layang, yuk!'] },
  pelajar: { school: ['Besok ulangan.', 'Pinjam pulpen, dong.'], social: ['Ada tugas kelompok.', 'Nonton, yuk.'] },
  pemuda: { social: ['Bro, motor baru, nih.', 'Sinyal susah, ya.', 'Besok futsal, yuk.'], work: ['Antar paket dulu.', 'Orderan sepi.'] },
  sesepuh: { rest: ['Dulu begini begitu...', 'Anak zaman sekarang...', 'Kopi pahit paling nikmat.'], wander: ['Jalan pagi, supaya sehat.'] },
  nelayan: { work: ['Ikan, di mana kau?', 'Jaring sobek lagi.', 'Anginnya bagus.', 'Sebentar lagi ada yang naik.'] },
  montir: { work: ['Baut ini macet.', 'Kunci 12, mana kunci 12?', 'Oli mesin habis.', 'Bannya bocor halus.'] },
  guru: { school: ['Anak-anak, tenang.', 'Buka halaman sepuluh.'], work: ['Menilai ulangan...'] },
  ronda: { guard: ['Sekitar aman.', 'Kentongan siap.', 'Ada yang mencurigakan? Tidak.', 'Kopi masih hangat.'] },
};

// Obrolan dua warga. who: 0 = pembuka, 1 = lawan bicara. Jenis pasangan: ['a','b'] atau null untuk bebas.
export const EXCHANGES = [
  { pair: ['pedagang', 'ibu'], lines: [[0, 'Bu, bawangnya turun harga, loh.'], [1, 'Ah, masa? Kemarin masih naik.'], [0, 'Tadi pagi turun. Siang naik lagi.'], [1, 'Plin-plan, kayak cuaca.']] },
  { pair: ['pedagang', 'pemuda'], lines: [[1, 'Mpok, es tehnya satu. Bayar besok, ya.'], [0, 'Bayar besok, besoknya lagi besok. Tiga bulan, Dek.'], [1, 'Hehe, yang penting konsisten.']] },
  { pair: ['petani', 'petani'], lines: [[0, 'Hujan semalam cukup, ya.'], [1, 'Cukup buat padi, kurang buat jemuran.'], [0, 'Ya, kalau hujan jangan pelit.']] },
  { pair: ['petani', 'sesepuh'], lines: [[1, 'Dulu panen begini, seluruh kampung kenyang.'], [0, 'Sekarang kenyang cuma kalau harga bagus, Wak.'], [1, 'Hehe, sama, dari dulu itu juga.']] },
  { pair: ['anak', 'anak'], lines: [[0, 'Aku punya kelereng baru!'], [1, 'Pinjam dong!'], [0, 'Boleh, tapi kalau kalah jangan nangis.'], [1, 'Nggak!']] },
  { pair: ['pelajar', 'pelajar'], lines: [[0, 'Tugas sejarah sudah?'], [1, 'Belum. Kamu?'], [0, 'Saya juga belum. Ayo kerjakan bareng.'], [1, 'Boleh. Sambil makan gorengan.']] },
  { pair: ['pemuda', 'montir'], lines: [[0, 'Bang, motor saya bunyi "tok tok tok".'], [1, 'Itu bukan bunyi. Itu doa.'], [0, 'Bisa dibenerin?'], [1, 'Bisa. Doanya gratis, bengkelnya tidak.']] },
  { pair: ['ronda', 'pemuda'], lines: [[0, 'Malam ini ikut ronda?'], [1, 'Siap, Pak. Tapi saya bawa kopi dulu.'], [0, 'Kopi duluan itu bagus. Jangan ketiduran.']] },
  { pair: ['nelayan', 'nelayan'], lines: [[0, 'Pagi ini ombak tenang.'], [1, 'Ikan juga tenang, tidak kelihatan.'], [0, 'Sabar. Ikan dan jodoh sama saja.']] },
  { pair: ['guru', 'ibu'], lines: [[1, 'Bu Guru, anak saya di kelas bagaimana?'], [0, 'Pintar, Bu. Tapi senang ngobrol.'], [1, 'Keturunan saya, dong.']] },
  { pair: ['sesepuh', 'anak'], lines: [[1, 'Wak, cerita lagi, dong!'], [0, 'Dulu ada gajah masuk kampung, nak.'], [1, 'Hah! Terus?'], [0, 'Terus kami kasih pisang. Dia pulang.']] },
  { pair: null, tone: 'jalan', lines: [[0, 'Lubang di tikungan itu makin dalam.'], [1, 'Katanya ada yang parkir di dalamnya.'], [0, 'Hehe, parkir gratis.']] },
  { pair: null, tone: 'cuaca', lines: [[0, 'Mendung tebal, ya.'], [1, 'Jemuran saya di luar.'], [0, 'Cepat angkat!'], [1, 'Terima kasih, Bu!']] },
  { pair: null, tone: 'umum', lines: [[0, 'Sudah dengar kabar?'], [1, 'Kabar apa?'], [0, 'Katanya cucu Tamong keliling cari bekal Begawi.'], [1, 'Wah, ramai, ya!']] },
  { pair: null, tone: 'umum', lines: [[0, 'Kopi di sini enak.'], [1, 'Dari Liwa. Robusta asli.'], [0, 'Pantas pahitnya lurus.']] },
];

// Kalimat teman jalan: hanya gelembung.
export const CREW = {
  hole: ['Aduh, pinggangku!', 'Pelan, dong, ada lubang!', 'Hati-hati, itu lubang!', 'Itu tadi lubang atau sumur?'],
  night: ['Sudah gelap. Jangan jauh-jauh dari saya.', 'Malam begini sebaiknya hati-hati.'],
  rain: ['Hujan! Cari tempat berteduh.', 'Jalannya licin. Pelan-pelan saja.'],
  town: ['Wah, sudah sampai. Bagus juga di sini.', 'Tabik pun, kampung orang!'],
  lowFuel: ['Bensinnya tinggal sedikit. Cari warung.', 'Awas mogok!'],
  idle: ['Perjalanan ini seru juga.', 'Saya baru pertama kali keliling begini.', 'Gimana kalau mampir makan?', 'Kamu tahu jalan, kan? Percaya saja.'],
  crash: ['Astaga!', 'Hati-hati, dong!', 'Jantung saya!'],
  rampas: ['Eh! Jangan begitu! Itu bukan milikmu!', 'Aku tidak mau ikut orang yang ambil barang orang.'],
  thanks: ['Terima kasih sudah ajak.', 'Seru. Sampai jumpa lagi.'],
  motorOnly: ['Saya naik ojek saja, ya. Nanti saya susul.', 'Kursinya penuh. Saya menyusul.'],
  catchUp: ['Maaf lama! Tadi macet.', 'Sudah sampai! Naik ojek ternyata cepat.'],
};

// Peran teman jalan.
export const ROLES = {
  pemungut: { name: 'Pemungut', desc: 'Ikut memungut koin dan hasil panen yang ada di dekatnya.' },
  dagang: { name: 'Pedagang', desc: 'Jajan di warung jadi lebih murah, dan sesekali membawa gorengan.' },
  bekal: { name: 'Pembawa bekal', desc: 'Memberi bekal saat kamu capek, tenaga naik sebentar.' },
  penunjuk: { name: 'Penunjuk jalan', desc: 'Mengendus gulungan pantun dan memberi tahu arahnya.' },
  pemandu: { name: 'Pemandu', desc: 'Menceritakan tempat yang dilewati dan memberi petunjuk misi.' },
  pengawal: { name: 'Pengawal', desc: 'Menemani. Pengejar malam jadi enggan mendekat.' },
  penasihat: { name: 'Penasihat', desc: 'Memberi nasihat, nama baikmu naik pelan-pelan.' },
  montir: { name: 'Montir', desc: 'Menambal ban gratis dan membantu kalau motor mogok.' },
};
