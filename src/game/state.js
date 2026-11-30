const KEY = 'lampung-simulator-save-v1';

import { timeName } from './modes.js';

// Naikkan bila ukuran dunia berubah: posisi dan koin lama jadi tidak berlaku.
export const MAP_VERSION = 2;

export function freshState() {
  return {
    stage: 'intro', // intro -> bekal -> bebas
    done: [], active: null, money: 25000, items: [], coins: [], pantun: [], visited: ['balam'], quizSolved: [],
    hat: null, hats: [], pos: null, hour: 7.2, photos: 0, playSeconds: 0,
    tire: 100,
    fuel: 100,
    rep: 50, // nama baik, 0-100: turun kalau merampas, naik kalau meminjam dan menolong
    rapport: {}, // seberapa akrab dengan tiap warga: { idWarga: jumlah ngobrol }
    crew: [], // id warga yang sedang jadi teman jalan
    map: MAP_VERSION,
    settings: { music: true, sfx: true, voice: true, autoNext: true, quality: 'tinggi', level: 'menengah', season: 'pancaroba', time: 'berjalan', weather: 'otomatis', begal: true },
  };
}

export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const base = freshState();
    const data = JSON.parse(raw);
    const state = { ...base, ...data, settings: { ...base.settings, ...data.settings } };
    // Pengaturan versi lama.
    const old = data.settings || {};
    if (old.road === 'santai' && !old.level) state.settings.level = 'pemula';
    if (old.clock === false && !old.time) state.settings.time = timeName(state.hour).toLowerCase();
    delete state.settings.road;
    delete state.settings.clock;
    if (data.map !== MAP_VERSION) Object.assign(state, { map: MAP_VERSION, pos: null, coins: [] });
    return state;
  } catch {
    return null;
  }
}

export function save(state, storage = globalThis.localStorage) {
  try {
    storage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
