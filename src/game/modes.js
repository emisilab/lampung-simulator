// Pilihan mode main: tingkat kesulitan, musim, waktu, dan cuaca. Data murni, bisa dites.
import { SEASONS_KB } from '../data/lampung-kb.js';

export const DIFFICULTY = {
  pemula: {
    name: 'Pemula', desc: 'Santai menikmati jalan. Ban awet, tidak pernah jatuh, begal jarang dan lambat.',
    tireWear: 0.2, holeDrag: 0.45, wobble: 0.15, grip: 1.18, assist: 1, crashFall: Infinity, wetFall: 0,
    fuelUse: 0.55, price: 0.75,
    chaser: 0.82, begalRest: 2.2, begalWait: 1.7, robShare: 0.1, robMax: 10000,
    deliveryTime: 1.5, startMoney: 50000,
  },
  menengah: {
    name: 'Menengah', desc: 'Seimbang. Lubang dan jalan licin terasa, salah nabrak bisa jatuh.',
    tireWear: 1, holeDrag: 1, wobble: 1, grip: 1, assist: 0.35, crashFall: 11, wetFall: 0.25,
    fuelUse: 1, price: 1,
    chaser: 1, begalRest: 1, begalWait: 1, robShare: 0.3, robMax: 50000,
    deliveryTime: 1, startMoney: 25000,
  },
  sulit: {
    name: 'Sulit', desc: 'Seperti jalan aslinya lagi musim hujan. Tanpa bantuan setir, boros, dan tanpa lompat cepat.',
    tireWear: 1.6, holeDrag: 1.25, wobble: 1.5, grip: 0.9, assist: 0, crashFall: 8, wetFall: 0.5,
    fuelUse: 1.5, price: 1.2,
    chaser: 1.07, begalRest: 0.65, begalWait: 0.7, robShare: 0.4, robMax: 75000,
    deliveryTime: 0.85, startMoney: 15000, noTravel: true,
  },
};

// hour null = waktu berjalan sendiri.
export const TIMES = {
  berjalan: { name: 'Berjalan', hour: null },
  pagi: { name: 'Pagi', hour: 7.1 },
  siang: { name: 'Siang', hour: 12 },
  sore: { name: 'Sore', hour: 16.8 },
  malam: { name: 'Malam', hour: 20.5 },
};

export const WEATHERS = {
  otomatis: 'Berubah-ubah', cerah: 'Cerah', mendung: 'Mendung', gerimis: 'Gerimis', hujan: 'Hujan deras', kabut: 'Berkabut',
};

export const SEASONS = {
  hujan: SEASONS_KB.hujan.shortName,
  pancaroba: SEASONS_KB.pancaroba.shortName,
  kemarau: SEASONS_KB.kemarau.shortName,
};

export const season = (settings) => SEASONS_KB[settings?.season] || SEASONS_KB.pancaroba;

export const difficulty = (settings) => DIFFICULTY[settings?.level] || DIFFICULTY.menengah;

export const timeName = (hour) => (hour >= 4.8 && hour < 10 ? 'Pagi' : hour >= 10 && hour < 15 ? 'Siang' : hour >= 15 && hour < 18.4 ? 'Sore' : 'Malam');
