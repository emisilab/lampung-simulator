// Kalimat untuk rumah berpenghuni, warung, toko, dan SPBU.

// Pemain mengetok pintu.
export const KNOCK_CALLS = ['Tok tok tok... Assalamualaikum!', 'Tabik pun! Permisi, ada orang?', 'Tok tok... Punten, numpang tanya!', 'Permisi, Pak, Bu... Tok tok tok!'];
export const KNOCK_AGAIN = ['Tok tok tok! Permisi...', 'Tok... tok... Halo?', 'Assalamualaikum... (lebih keras)'];

// Tidak ada jawaban.
export const NO_ANSWER = ['Sepi. Tidak ada jawaban.', 'Hening. Cuma terdengar suara jangkrik.', 'Tidak ada yang menyahut. Mungkin lagi di belakang?'];
export const SLEEPING_SILENCE = ['Lampunya sudah padam. Sepertinya penghuninya tidur.', 'Terdengar dengkuran dari dalam. Jangan diganggu, ah.'];
// Tetangga memberi kabar kalau pemain mengetok berkali-kali di rumah kosong.
export const NEIGHBOR = (name, where) => [
  `Cari ${name}? Orangnya lagi ${where}. Nanti saja ke sini lagi.`,
  `Itu rumah ${name}. Dari tadi kosong, lagi ${where}.`,
  `Ketok sampai pintunya lepas juga tidak ada yang buka, Dek. ${name} lagi ${where}.`,
];

// Menjawab dari dalam tanpa membuka pintu.
export const VOICE_SLEEPY = ['Siapa itu malam-malam? Besok saja, ya...', 'Hmm? Sudah malam, Dek. Besok pagi saja.', 'Iya, siapa? Kami sudah mau tidur.'];
export const VOICE_WARY = ['Siapa? Maaf, kami tidak menerima tamu yang tidak dikenal.', 'Dengar-dengar kamu suka bawa motor orang. Maaf, pintunya tidak saya buka.'];

// Membuka pintu.
export const OPEN_GREET = {
  biasa: ['Waalaikumsalam. Eh, ada tamu. Cari siapa, Dek?', 'Iya, iya, sebentar... Oh, ada apa, Dek?', 'Tabik pun! Ada yang bisa dibantu?', 'Waalaikumsalam. Mari, mari. Ada perlu apa?'],
  kenal: ['Eh, kamu lagi! Ayo masuk, jangan sungkan.', 'Lho, tamu kemarin. Mampir lagi? Senang saya.', 'Wah, yang suka keliling naik motor. Apa kabar?'],
  akrab: ['Nah, ini dia! Sudah seperti keluarga sendiri. Masuk, masuk!', 'Kok lama tidak mampir? Ibu sudah masak banyak, nih.'],
  kesal: ['Iya, iya! Sabar! Pintunya bukan beduk!', 'Astaga, ketoknya seperti debt collector. Ada apa sih?'],
  ngantuk: ['Hoahm... Siapa malam-malam begini? Ada yang darurat?', 'Haduh, saya baru terlelap. Ada apa, Dek?'],
};
export const INVITE_IN = ['Ayo duduk di teras dulu. Ibu bikinkan teh, ya.', 'Silakan duduk. Pas sekali, ada pisang goreng baru diangkat.', 'Mari mampir. Anggap rumah sendiri, tapi jangan bawa pulang kursinya.'];
export const REFUSE_IN = ['Aduh, maaf, di dalam lagi berantakan. Lain kali, ya.', 'Maaf, Dek, kami lagi mau pergi. Lain kali mampir.'];
export const GIVE_WATER = ['Ini, air putih dingin dari kendi. Diminum pelan-pelan.', 'Ini tehnya. Manisnya pas, kayak yang bikin.', 'Air sumur kami segar, Dek. Silakan.'];
export const NO_MORE_WATER = ['Tadi kan sudah minum. Mau saya carikan galon sekalian?', 'Aduh, airnya tinggal buat masak. Ke warung depan saja, ya.'];
export const SNACK = ['Bawa ini sekalian: singkong rebus, buat bekal di jalan.', 'Ini ada pisang dari kebun belakang. Bawa saja.', 'Ini kemplang buat cemilan di jalan.'];
export const WHO_LIVES = (names) => `Di rumah ini ada ${names}. Rumahnya kecil, tapi pintunya selalu terbuka buat tamu yang sopan.`;
export const BYE_HOME = ['Hati-hati di jalan, ya. Mampir lagi kapan-kapan.', 'Salam buat keluarga. Pelan-pelan bawa motornya.', 'Iya, sama-sama. Jangan kapok mampir.'];
export const DIRECTION = (who, place, dir, far) => `Kalau mau ke ${who} di ${place}, ambil arah ${dir}. Kira-kira ${far} lagi.`;
export const DIRECTION_NONE = 'Semua orang yang butuh bantuan sudah kamu tolong? Hebat. Pulang ke Tamong saja.';

// Pemilik rumah yang sedang di luar (teras / halaman).
export const OUTSIDE_IDLE = {
  sapu: ['Pagi-pagi nyapu daun, sore nyapu lagi. Pohonnya rajin, saya juga.', 'Halaman bersih, hati tenang.', 'Daun mangga ini jatuhnya tidak pernah izin.'],
  duduk: ['Duduk di teras, lihat orang lewat. Hiburan gratis.', 'Anginnya enak sore begini.', 'Lewat, Dek? Mampir dulu sini.'],
};

// ---------- Warung ----------
export const SELLER_IDLE = ['Kopi, gorengan, bensin eceran, semua ada!', 'Mampir, mampir! Gorengan baru diangkat.', 'Es teh, es teh! Panas begini enaknya yang dingin.', 'Warung buka, rezeki jangan tutup.'];
export const SELLER_FUEL = ['Bensin, Bang? Eceran ada, botolan!', 'Pertalite botol, Bang! Daripada dorong.'];
export const SELLER_GREET = ['Mau beli apa, Dek? Lihat-lihat dulu boleh.', 'Silakan, silakan. Kopi Lampung asli, bukan kaleng-kaleng.', 'Eh, pelanggan baru. Duduk dulu, nanti saya buatkan.'];
export const SELLER_THANKS = ['Makasih, ya. Kembaliannya pas, saya tidak bohong.', 'Laris manis! Mampir lagi.', 'Makasih. Doakan warung ini tetap buka sampai cucu saya.'];
export const SELLER_POOR = 'Uangnya kurang, Dek. Ngutang boleh, tapi namanya dicatat di buku hitam. Bercanda. Narik paket dulu, yuk.';
export const CLOSED_SILENCE = ['Warungnya sudah tutup. Papan "TUTUP" tergantung miring.', 'Gelap. Warungnya tutup, besok pagi buka lagi.'];
export const CLOSED_VOICE = ['Sudah tutup, Dek! Besok pagi, ya!', 'Tutup! Kalau darurat bensin, bilang saja.'];
export const CLOSED_FUEL = 'Ya sudah, kalau bensin saja saya bukakan. Kasihan juga kalau dorong motor malam-malam.';

// Obrolan penjual dan pelanggan: [kalimat pelanggan, jawaban penjual].
export const WARUNG_CHAT = [
  ['Kopi satu, Bu. Gulanya sedikit saja.', 'Sedikit itu berapa sendok? Hidup sudah pahit, kopinya jangan.'],
  ['Gorengannya berapa, Bu?', 'Seribu satu. Ambil tiga, bayar tiga. Tidak ada promo.'],
  ['Bu, harga cabai naik lagi, ya?', 'Naik terus. Sambal di warung ini sekarang barang mewah.'],
  ['Bensinnya masih ada, Bu?', 'Ada. Botol terakhir, sisa satu buat yang beruntung.'],
  ['Sudah dengar? Jalan ke desa sebelah mau diaspal.', 'Sudah dengar dari tahun lalu. Aspalnya masih di pikiran.'],
  ['Utang yang kemarin besok saya bayar ya, Bu.', 'Besok yang mana? Besok kemarin atau besok lusa?'],
  ['Hujan tidak, ya, nanti sore?', 'Kalau jemuran saya angkat, pasti tidak hujan.'],
  ['Mi rebus satu, Bu, telurnya setengah matang.', 'Siap. Setengah matang, setengah sabar.'],
];
export const PATRON_IDLE = ['Kopinya mantap.', 'Duduk sebentar, capek juga.', 'Gorengan ini bikin lupa diet.', 'Nunggu hujan reda, eh malah tidak hujan.'];
export const PATRON_GREET = [
  'Eh, duduk sini, Bang! Kopi di sini enak, harganya masuk akal.',
  'Lagi keliling Lampung, ya? Istirahat dulu, jangan ngebut terus.',
  'Mampir juga? Tadi saya baru habis gorengan tiga biji, masih pengin nambah.',
];

// ---------- Warung cerita pusat kota ----------
export const STORY_IDLE = [
  'Mampir, mampir! Oleh-oleh, kopi, sama topi khas Lampung ada di sini.',
  'Silakan lihat-lihat! Harga bersahabat, gosip kampung gratis.',
  'Capek keliling? Jajan dulu di sini biar tenaga balik lagi.',
];
export const STORY_THANKS = ['Makasih ya! Mampir lagi kalau lewat.', 'Cocok banget! Semoga lancar perjalanannya.', 'Laris manis! Salam buat Tamong di kota.'];

// ---------- Toko (ruko) ----------
export const KEEPER_IDLE = ['Mari, mampir! Ada roti, minuman, keripik.', 'Toko buka, silakan pilih-pilih.', 'Keripik pisang buat oleh-oleh, ada!'];
export const KEEPER_GREET = ['Silakan, mau cari apa?', 'Mau belanja apa, Dek? Harga tetangga.', 'Selamat datang. Pelan-pelan pilihnya.'];
export const SHOP_CLOSED = ['Rolling door tertutup rapat. Tokonya sudah tutup.', 'Tokonya tutup. Ada tulisan: "Buka jam 7 pagi".'];

// ---------- Bengkel ----------
export const MECHANIC_IDLE = [
  'Tambal ban, isi angin, ganti oli — merapat sini!',
  'Lubang jalan Lampung itu sahabat karib bengkel.',
  'Kompresor siap! Ban kempes jangan dipaksa jalan.',
];
export const MECHANIC_GREET = [
  'Halo, Bang! Motornya aman atau bannya mulai goyang?',
  'Sini masuk, Bang. Mau tambal ban, cek angin, atau sekadar ngopi?',
  'Habis lewat jalan berlubang, ya? Coba sini saya lihat bannya.',
];
export const MECHANIC_PATCH_DONE = [
  'Beres! Tambalan rapi, angin sudah pas. Jangan hajar lubang lagi, ya.',
  'Sip, ban Si Jalu sehat lagi seperti baru. Hati-hati di tikungan.',
];
export const MECHANIC_PATCH_OK = 'Ban motormu masih sehat, Bang! Sudah saya tambahin angin sedikit, gratis.';
export const MECHANIC_CLOSED = ['Bengkel sudah tutup. Kunci pasnya lagi istirahat.', 'Gelap, bengkel buka lagi besok jam tujuh pagi.'];
export const MECHANIC_EMERGENCY = 'Waduh, bannya bocor malam-malam? Sini masuk sebentar, saya tambalkan dulu biar bisa pulang.';
export const MECHANIC_TOPICS = {
  ban: ['Kenapa ban sering bocor di sini?', 'Jalan lintas kadang mulus, eh habis tikungan ketemu lubang sedalam kolam lele. Kurangi gas kalau aspal mulai bergelombang.'],
  motor: ['Si Jalu masih kuat keliling Lampung?', 'Motor bebek itu bandel, Bang. Asal rutin cek ban dan jangan kehabisan bensin, dari Bakauheni sampai Krui pasti kuat.'],
};

// ---------- SPBU ----------
export const PUMP_CALL = ['Mulai dari nol, ya!', 'Isi berapa, Pak?', 'Silakan maju, Kak!', 'Pertalite atau Pertamax?'];
export const RIDER_CALL = ['Full, Mas!', 'Dua puluh ribu aja.', 'Penuhin, Mas, mau ke Liwa.', 'Isi, Mas. Uang pas.'];
export const RIDER_QUEUE = ['Antre dulu, Bang!', 'Santai, saya tunggu di belakang.', 'Beresin dulu, Bang, tidak buru-buru.'];
export const PUMP_DONE = ['Sudah, ya. Terima kasih!', 'Pas! Hati-hati di jalan.', 'Tutup tangkinya, Pak. Selamat jalan.'];
export const ATTENDANT_GREET = ['Selamat datang di SPBU! Ada yang bisa dibantu?', 'Silakan, Kak. Mau isi bensin atau numpang toilet?', 'Kalau mau isi, bawa motornya ke pompa, ya.'];
export const ATTENDANT_TOPICS = {
  shift: ['Shift-nya enak?', 'Jaga dari jam enam pagi. Kalau malam gantian. Mata harus melek, senyum harus tetap.'],
  ramai: ['Kapan paling ramai?', 'Pagi sama sore. Truk singkong, motor anak sekolah, semua antre. Kayak konser, tapi baunya bensin.'],
  jalan: ['Jalan ke depan bagus, Mas?', 'Lintas Sumatra lancar, tapi hati-hati truk besar. Kalau malam, jangan ngebut.'],
};
export const CASHIER_GREET = ['Selamat datang, ada yang bisa dibantu?', 'Silakan, Kak. Mau minum atau mau ke toilet?'];
export const TOILET = ['Toiletnya bersih. Ada tulisan: "Siram setelah dipakai, kami percaya Anda."', 'Lega. Rp2.000 untuk kebahagiaan, harga yang wajar.'];

// Rumah panggung yang pintunya dibuka tanpa permisi atau didatangi tanpa diundang.
export const DOOR_OPENED_ON_HOST = ['Eh! Ketok dulu, dong, Dek.', 'Lho, siapa itu? Ada perlu apa?', 'Astaga, kaget saya! Permisi dulu kalau mau masuk.'];
export const INTRUDER = ['Dek, ini rumah orang. Kalau ada perlu, bilang dulu.', 'Permisi, Dek. Tidak enak masuk rumah orang tanpa diundang.', 'Hei, hei. Silakan menunggu di serambi saja.'];
export const WELCOME_IN = ['Masuk, masuk! Jangan sungkan, lepas sandalnya saja.', 'Nah, begitu. Duduk di tikar, Dek. Anggap rumah sendiri.'];
export const EMPTY_HOUSE = ['Rumahnya kosong. Tidak sopan berlama-lama di dalam.', 'Tidak ada orang. Sebaiknya jangan masuk tanpa izin.'];
export const SLEEPING_INSIDE = ['Ada yang sedang tidur di kasur. Pelan-pelan saja.', 'Dengkurnya terdengar halus. Jangan dibangunkan.'];
