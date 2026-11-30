// Aturan kejadian jalanan (murni logika, bisa dites tanpa grafis).
import { REMOTE } from '../world/zones.js';

export const TANK_RANGE = 4200; // jarak tempuh satu tangki penuh, satuan dunia
export const BENSIN = { eceran: { price: 13000, fill: 38 }, spbu: { price: 20000, fill: 100 }, utang: { price: 0, fill: 15 }, antar: { price: 15000, fill: 22 } };
export const CHASER_SPEED = { dry: 26.5, wet: 20, dirt: 21.5 };
export const ROBBED_SHARE = 0.3, ROBBED_MAX = 50000;

export const burn = (fuel, distance) => Math.max(0, fuel - (distance / TANK_RANGE) * 100);

export const isNight = (hour) => hour >= 18.4 || hour < 4.8;

// Ruas sepi: perkebunan, hutan, atau jalan tanpa permukiman.
export const isLonely = (zone) => !zone || REMOTE.has(zone);
export const isSettled = (zone) => zone === 'kota' || zone === 'kampung' || zone === 'bali';

export const robbery = (money) => Math.min(money, ROBBED_MAX, Math.round((money * ROBBED_SHARE) / 500) * 500);
