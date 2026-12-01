const KEY = 'lampung-simulator-save-v1';

import { timeName } from './modes.js';
import { defaultCharacter, normalizeCharacter, MAX_WARDROBE } from './character.js';
import { DEFAULT_RIDE_MUSIC, DEFAULT_MUSIC_SOURCE, normalizeRideMusic, normalizeMusicSource } from '../core/music.js';

// Naikkan bila ukuran dunia berubah: posisi dan koin lama jadi tidak berlaku.
export const MAP_VERSION = 2;

export function freshState() {
  return {
    stage: 'intro', // intro -> bekal -> bebas
    start: 'rumah', journey: null, journeysDone: [], nav: null, // titik mulai, misi perjalanan, dan tujuan rute di peta
    done: [], active: null, money: 25000, items: [], coins: [], pantun: [], visited: ['balam'], quizSolved: [],
    hat: null, hats: [], pos: null, hour: 7.2, day: 0, hajatanSeed: 412, photos: 0, playSeconds: 0,
    tire: 100,
    fuel: 100,
    rep: 50, // nama baik, 0-100: turun kalau merampas, naik kalau meminjam dan menolong
    rapport: {}, // seberapa akrab dengan tiap warga: { idWarga: jumlah ngobrol }
    homes: {}, // keakraban dengan rumah/bengkel: { idBangunan: { r, water? } }
    crew: [], // id warga yang sedang jadi teman jalan
    character: defaultCharacter(),
    wardrobe: [], // hingga 3 slot gaya & atribut tersimpan
    map: MAP_VERSION,
    settings: { music: true, sfx: true, voice: true, autoNext: true, quality: 'tinggi', level: 'menengah', season: 'pancaroba', time: 'berjalan', weather: 'otomatis', begal: true, rideMusic: DEFAULT_RIDE_MUSIC, musicSource: DEFAULT_MUSIC_SOURCE, customMusicUrl: '' },
  };
}

export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const base = freshState();
    const data = JSON.parse(raw);
    const state = { ...base, ...data, settings: { ...base.settings, ...data.settings } };
    state.settings.rideMusic = normalizeRideMusic(state.settings.rideMusic);
    state.settings.musicSource = normalizeMusicSource(state.settings.musicSource);
    state.settings.customMusicUrl = typeof state.settings.customMusicUrl === 'string' ? state.settings.customMusicUrl.slice(0, 300) : '';
    state.day = Number.isFinite(data.day) && data.day >= 0 ? Math.floor(data.day) : 0;
    state.hajatanSeed = Number.isFinite(data.hajatanSeed) && data.hajatanSeed > 0 ? Math.floor(data.hajatanSeed) : base.hajatanSeed;
    state.homes ||= {};
    state.character = normalizeCharacter(data.character, state);
    state.hat = state.character.look.hat;
    state.wardrobe = Array.isArray(data.wardrobe)
      ? data.wardrobe.slice(0, MAX_WARDROBE).map((slot) => (slot ? { label: String(slot.label || 'Gaya').slice(0, 18), character: normalizeCharacter(slot.character, state) } : null))
      : [];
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
