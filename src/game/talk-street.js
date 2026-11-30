// Kalimat bersuara untuk kejadian di jalan.
export const FUEL_LOW = 'Waduh, bensin tinggal sedikit. Cari botol eceran dulu.';
export const FUEL_EMPTY = 'Yah, mogok. Bensinnya habis. Olahraga dorong motor, deh.';
export const ECERAN_LINES = [
  'Pertalite botolan, Dek. Satu botol, cukup buat sampai kampung sebelah.',
  'Isi dulu, di depan kebun panjang, tidak ada yang jual.',
  'Corongnya pinjam dulu. Hati-hati tumpah, ya.',
];
export const SPBU_LINES = ['Selamat datang. Isi penuh, ya? Dimulai dari nol.', 'Antreannya lagi sepi, rezeki kamu hari ini.'];
export const FUEL_DEBT = 'Uangmu kurang? Bawa dulu satu botol kecil. Bayarnya kapan-kapan.';
export const FUEL_DELIVERY = 'Tadi ada yang bilang kamu dorong motor. Ini bensinnya saya antar.';

export const BEGAL_WARNING = 'Sebentar. Dua motor di belakang itu dari tadi mepet terus. Jangan berhenti!';
export const BEGAL_LOST = 'Mereka sudah tidak kelihatan. Huh, jantungku mau copot.';
export const RONDA_RESCUE = [
  'Hoi! Ada apa itu? Bunyikan kentongan! Sini, Dek, aman di sini.',
  'Warga, keluar semua! Nah, mereka putar balik. Kamu tidak apa-apa?',
];
export const CAUGHT_STORY = 'Dua motor memotong jalanmu. Kamu tidak melawan. Sejumlah uang kamu serahkan, lalu mereka pergi.';
export const CAUGHT_ME = 'Uang bisa dicari lagi. Yang penting aku selamat.';
export const CAUGHT_HELP = 'Keputusanmu benar, jangan dilawan. Ayo, kami antar. Besok kita lapor polisi.';
export const RONDA_NIGHT = 'Malam-malam begini mau terus? Di depan kebunnya panjang dan gelap.';
export const RONDA_DAY = 'Mampir dulu, Dek. Kopinya masih hangat.';
export const RONDA_TIPS = 'Kalau bisa, jangan lewat jalan sepi malam-malam, apalagi sendirian. Kalau terpaksa, cari teman jalan. Ada yang mencurigakan, jangan berhenti, cari keramaian.';
export const CONVOY_START = 'Ayo, kami temani sampai lewat bagian yang gelap.';
export const CONVOY_END = 'Sampai sini saja, ya. Di depan sudah lumayan aman.';

export const STRANGER_CALL = 'Bang! Bang, berhenti sebentar, Bang!';
export const STRANGER_ASK = 'Motor saya mogok, HP juga mati. Boleh numpang sampai depan sana?';
export const STRANGER_TRAP = 'Lho, kok ada motor lain nyala dari balik kebun? Cabut!';

export const POSKO_ASK = 'Permisi. Kami patungan beli batu sama semen, jalannya mau kami tambal sendiri. Mau ikut nyumbang?';
export const POSKO_THANKS = 'Terima kasih banyak. Sedikit-sedikit, lama-lama jadi jalan.';
export const COW_BUMP = 'Eh, maaf, Pi. Sapinya lebih berhak atas jalan ini.';
export const STUCK_TRUCK = 'Muatannya kebanyakan, jalannya lembek. Dari tadi pagi truk itu belum bisa keluar.';

export function streetLines() {
  const me = [FUEL_LOW, FUEL_EMPTY, BEGAL_WARNING, BEGAL_LOST, CAUGHT_ME, STRANGER_TRAP, COW_BUMP];
  return [
    ...me.map((t) => ['Kamu', t]),
    ...[...ECERAN_LINES, FUEL_DEBT, FUEL_DELIVERY].map((t) => ['Penjual Bensin', t]),
    ...[...SPBU_LINES, FUEL_DEBT].map((t) => ['Petugas SPBU', t]),
    ...[...RONDA_RESCUE, CAUGHT_HELP, RONDA_NIGHT, RONDA_DAY, RONDA_TIPS, CONVOY_START, CONVOY_END].map((t) => ['Ketua Ronda', t]),
    ['Pencerita', CAUGHT_STORY],
    ...[STRANGER_CALL, STRANGER_ASK].map((t) => ['Orang Asing', t]),
    ...[POSKO_ASK, POSKO_THANKS].map((t) => ['Warga Ibu', t]),
    ['Warga', STUCK_TRUCK],
  ];
}
