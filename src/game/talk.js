// Percakapan interaktif: pemain memilih mau bilang apa, karakternya menjawab bersuara.
// Setiap topik = [kalimat pemain, [jawaban karakter...]]

export const ME = 'Kamu';

export const NPC_TALK = {
  Tamong: {
    greet: 'Eh, cucuku. Sini duduk dulu. Mau ngobrol apa?',
    daerah: 'Bandar Lampung ini bukitnya dekat, lautnya dekat. Dulu Tamong ke teluk jalan kaki. Sekarang ke warung saja naik motor.',
    jalan: 'Jalan? Ada yang mulus, ada yang lubangnya sudah punya nama. Pelan-pelan, Cu. Velg Si Jalu itu tidak ada gantinya.',
    pribadi: ['Tamong dulu mudanya ngapain?', 'Merantau, Cu. Pulang-pulang bawa koper besar. Isinya baju kotor, sama rindu.'],
  },
  'Bu Ratna': {
    greet: 'Eh, ada tamu. Api kabar? Mau ngobrol apa?',
    daerah: 'Kota ini ramai, tapi orangnya hangat. Kalau mau oleh-oleh, cari aroma pisang goreng. Hidungmu pasti sampai.',
    jalan: 'Lubang di tikungan sana yang bikin karung saya mental. Pisangnya terbang semua.',
    pribadi: ['Resep keripiknya apa, Bu?', 'Rahasia keluarga. Yang tahu cuma saya, ibu saya, dan seluruh grup arisan.'],
  },
  'Bi Sari': {
    greet: 'Sini, sini. Sambalnya belum jadi, ngobrol dulu.',
    daerah: 'Metro itu kotanya tenang. Sore enak buat jalan kaki, asal jangan lupa bawa jajan.',
    jalan: 'Kalau lewat jalan rusak sambil bawa sambal, sampai rumah sudah teraduk sendiri. Hemat tenaga ngulek.',
    pribadi: ['Seruit paling enak pakai ikan apa?', 'Ikan sungai yang segar, dibakar. Tapi yang paling bikin enak itu makannya ramai-ramai.'],
  },
  'Atu Melia': {
    greet: 'Duduk pelan-pelan, awas benangnya. Mau tanya apa?',
    daerah: 'Pringsewu itu artinya seribu bambu. Bambunya banyak, ceritanya lebih banyak.',
    jalan: 'Saya pernah menyulam di angkot. Sekali kena lubang, motif gajahnya jadi motif cacing.',
    pribadi: ['Belajar menyulam dari siapa, Atu?', 'Dari nenek. Katanya, benang kusut itu diurai pelan, bukan ditarik. Berlaku juga buat masalah.'],
  },
  'Mas Jagawana': {
    greet: 'Halo. Suaranya pelan-pelan saja, gajahnya lagi istirahat.',
    daerah: 'Way Kambas ini hutan dan rawa yang luas. Rumah gajah, dan banyak satwa lain yang harus kita jaga.',
    jalan: 'Jalan ke sini kalau hujan bisa berubah jadi kubangan. Gajah saja kadang mikir dua kali.',
    pribadi: ['Gajah paling suka makan apa?', 'Rumput, daun, buah. Gembul suka semuanya. Termasuk bekal saya kemarin.'],
  },
  'Pakde Warno': {
    greet: 'Lho, mampir. Nanasnya manis, orangnya juga.',
    daerah: 'Di sini kebunnya luas. Kalau tersesat di tengah nanas, jangan lari. Daunnya tajam.',
    jalan: 'Truk panen lewat tiap hari, jalannya jadi bergelombang. Bawa nanas pelan salah, ngebut apalagi.',
    pribadi: ['Gimana pilih nanas yang manis, Pakde?', 'Cium pangkalnya. Kalau wangi, bawa pulang. Kalau bau bensin, itu motormu.'],
  },
  'Wak Bahri': {
    greet: 'Duduk. Kopinya baru diseduh. Apa yang mau diobrolkan?',
    daerah: 'Liwa itu dingin. Pagi berkabut. Selimut di sini bukan gaya, tapi kebutuhan.',
    jalan: 'Jalan gunung berkelok, kadang lubangnya sembunyi di balik tikungan. Klakson, pelankan, baru belok.',
    pribadi: ['Sehari minum kopi berapa gelas, Wak?', 'Cuma satu gelas. Diisi ulang terus.'],
  },
  'Bang Ombak': {
    greet: 'Yo, bro! Ombak lagi santai, abang juga.',
    daerah: 'Pesisir Barat, pantainya panjang. Sore hari mataharinya tenggelam pas di depan mata. Gratis.',
    jalan: 'Jalan ke sini naik turun, berlubang. Abang anggap latihan keseimbangan sebelum surfing.',
    pribadi: ['Pernah ketemu hiu, Bang?', 'Pernah. Di warung. Namanya Bang Hiu, tukang utang.'],
  },
  'Bang Udin': {
    greet: 'Eh, penumpang. Perahu siap, ceritanya juga siap.',
    daerah: 'Teluk Kiluan itu airnya jernih kalau cuaca bagus. Berangkat pagi, peluang lihat lumba-lumba lebih besar.',
    jalan: 'Nah, jalan ke Kiluan itu terkenal bikin pinggang olahraga. Sampai sini badan sudah dipijat gratis.',
    pribadi: ['Nggak takut ombak, Bang?', 'Takut itu perlu. Makanya selalu pakai pelampung dan lihat cuaca dulu.'],
  },
  'Pak Herman': {
    greet: 'Selamat datang. Saya lagi mengamati arah angin. Ada yang mau ditanya?',
    daerah: 'Kalianda di kaki Rajabasa. Dari pesisirnya kita bisa memandang ke arah Selat Sunda.',
    jalan: 'Jalan rusak itu mirip gunung api. Kelihatannya diam, tahu-tahu bikin kaget.',
    pribadi: ['Bapak pernah lihat letusan?', 'Dari jauh pernah. Pelajarannya satu: patuhi status gunung dan jangan sok berani.'],
  },
};

export const TOPIC_ASK = {
  daerah: 'Ceritain daerah sini, dong.',
  jalan: 'Jalan di sini kok begitu, ya?',
};

// Warga biasa. Dipakai dua jenis suara: bapak dan ibu.
export const FOLK_GREETS = ['Tabik pun! Api kabar?', 'Mau ke mana? Hati-hati, di depan banyak lubang.', 'Eh, cucunya Tamong, ya?', 'Mampir, ngopi dulu!', 'Awas motor, jalannya licin.'];
export const FOLK_ROAD = [
  'Lubang yang itu sudah lama. Sudah dianggap warga tetap.',
  'Kemarin ditambal. Habis hujan, tambalannya pamit.',
  'Warga sampai tanam pisang di lubang. Biar kelihatan, sekalian bisa dipanen.',
  'Kalau naik motor lurus terus malah dicurigai. Di sini orang waras jalannya zig-zag.',
  'Tukang tambal ban di sini rezekinya lancar. Jalannya yang tidak.',
  'Harapan kami sederhana: berangkat kerja, pinggang tetap utuh.',
];

export const RIDDLES = [
  { ask: 'Buah apa yang paling kaya?', options: ['Srikaya', 'Durian', 'Nanas'], answer: 0, punch: 'Srikaya! Namanya saja sudah kaya.' },
  { ask: 'Gajah apa yang bisa terbang?', options: ['Gajah pakai sayap', 'Gajah naik pesawat', 'Gajah mada'], answer: 1, punch: 'Gajah naik pesawat. Tiketnya dua kursi, bagasinya satu belalai.' },
  { ask: 'Kenapa motor kalau malam diam saja?', options: ['Ngantuk', 'Kuncinya dibawa tidur', 'Takut gelap'], answer: 1, punch: 'Karena kuncinya kamu bawa tidur!' },
  { ask: 'Ikan apa yang bisa bikin kaget?', options: ['Ikan lele', 'Ikan tiba-tiba', 'Ikan tuhuk'], answer: 1, punch: 'Ikan tiba-tiba! Munculnya tidak bilang-bilang.' },
  { ask: 'Lubang apa yang paling ditunggu warga?', options: ['Lubang hidung', 'Lubang celengan', 'Lubang jalan yang sudah ditambal'], answer: 2, punch: 'Lubang jalan yang sudah ditambal. Ditunggunya lama sekali.' },
  { ask: 'Kopi apa yang paling sedih?', options: ['Kopi tanpa kamu', 'Kopi pahit', 'Kopi dingin'], answer: 0, punch: 'Kopi tanpa kamu. Aduh, malah jadi curhat.' },
];
export const RIDDLE_ASK = 'Kasih tebak-tebakan, dong!';
export const RIDDLE_RIGHT = 'Wawai! Betul.';
export const RIDDLE_WRONG = 'Salah! Dengar baik-baik.';
export const BYE_ME = 'Pamit dulu, ya.';
export const BYE = ['Hati-hati di jalan. Pilih lubang yang paling kecil.', 'Ya sudah. Mampir lagi kapan-kapan.', 'Salam buat Tamong!'];

// Teriakan spontan saat menghantam lubang atau ban bocor.
export const BUMP_LINES = [
  'Aduh, pinggangku!', 'Astaga, dalam banget!', 'Itu lubang apa sumur?', 'Maaf ya, Jalu!',
  'Gigi hampir copot!', 'Jalan apa wahana?', 'Ya ampun, velgnya!', 'Itu tadi bukan polisi tidur!',
];
export const FALL_LINES = [
  'Waduh, kepleset! Aman, aman. Cuma harga diri yang lecet.', 'Mandi lumpur gratis. Terima kasih, jalan.', 'Jalu, kita istirahatnya jangan begini caranya.',
];
export const CRASH_LINES = [
  'Aduh! Maaf, Jalu. Aku yang salah rem.', 'Waduh, nyium aspal. Untung pakai helm.', 'Oke, pelajaran hari ini: benda diam tidak mau minggir.',
];
export const SOFT_BUMP_LINES = ['Eh, maaf, kesenggol.', 'Hati-hati, Jalu. Pelan sedikit.'];
export const FLAT_LINE = 'Waduh, bannya bocor! Panggil tukang tambal ban dulu.';
export const PATCHER_LINE = 'Santai, saya sudah biasa. Di jalan begini, saya tidak pernah libur. Nah, beres!';
export const PATCHER_FREE = 'Uangmu kurang? Ya sudah, bayar pakai doa saja.';
