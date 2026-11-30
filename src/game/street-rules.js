// Aturan kejadian jalanan (murni logika, bisa dites tanpa grafis).
import { REMOTE } from '../world/zones.js';

export const TANK_RANGE = 4200; // jarak tempuh satu tangki penuh, meter (dipadatkan supaya isi bensin terasa)
export const BENSIN = { eceran: { price: 13000, fill: 38 }, spbu: { price: 20000, fill: 100 }, utang: { price: 0, fill: 15 }, antar: { price: 15000, fill: 22 } };
export const CHASER_SPEED = { dry: 19.5, wet: 14.5, broken: 13, dirt: 12 }; // m/s, mereka juga kena jalan jelek
export const ROBBED_SHARE = 0.3, ROBBED_MAX = 50000;

export const burn = (fuel, distance, thirst = 1) => Math.max(0, fuel - (distance / TANK_RANGE) * 100 * thirst);

export const isNight = (hour) => hour >= 18.4 || hour < 4.8;

// Ruas sepi: perkebunan, hutan, atau jalan tanpa permukiman.
export const isLonely = (zone) => !zone || REMOTE.has(zone);
export const isSettled = (zone) => zone === 'kota' || zone === 'kampung' || zone === 'bali';

export const robbery = (money, share = ROBBED_SHARE, max = ROBBED_MAX) => Math.min(money, max, Math.round((money * share) / 500) * 500);

// Harga disesuaikan tingkat kesulitan, dibulatkan ke Rp500.
export const priced = (amount, factor = 1) => Math.round((amount * factor) / 500) * 500;
