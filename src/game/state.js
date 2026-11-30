const KEY = 'lampung-simulator-save-v1';

// Naikkan bila ukuran dunia berubah: posisi dan koin lama jadi tidak berlaku.
export const MAP_VERSION = 2;

export function freshState() {
  return {
    stage: 'intro', // intro -> bekal -> bebas
    done: [], active: null, money: 25000, items: [], coins: [], pantun: [], visited: ['balam'],
    hat: null, hats: [], pos: null, hour: 7.2, photos: 0, playSeconds: 0,
    tire: 100,
    fuel: 100,
    map: MAP_VERSION,
    settings: { music: true, sfx: true, voice: true, autoNext: true, quality: 'tinggi', clock: true, road: 'asli', weather: 'otomatis', begal: true },
  };
}

export function load(storage = globalThis.localStorage) {
  try {
    const raw = storage.getItem(KEY);
    if (!raw) return null;
    const base = freshState();
    const data = JSON.parse(raw);
    const state = { ...base, ...data, settings: { ...base.settings, ...data.settings } };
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
