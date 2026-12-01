// Katalog musik kendaraan, pola nada (termasuk Remix Lampung), dan aturan mixing audio.
// Murni data & logika — bisa dites di Node tanpa Web Audio atau DOM.
import { clamp } from './math.js';

export const DEFAULT_RIDE_MUSIC = 'gamolan';

export const VEHICLE_TRACKS = [
  {
    id: 'remix_lampung',
    name: 'Remix Lampung',
    short: 'Remix Lampung',
    subtitle: 'DJ Orgen Tunggal jedag-jedug khas Lampung (138 BPM)',
    tag: 'Favorit',
    bpm: 138,
  },
  {
    id: 'gamolan',
    name: 'Gamolan Pekhing',
    short: 'Gamolan',
    subtitle: 'Alunan bilah bambu tradisional Lampung',
    tag: 'Tradisional',
    bpm: 111,
  },
  {
    id: 'gitar_klasik',
    name: 'Gitar Klasik Lampung',
    short: 'Gitar Klasik',
    subtitle: 'Petikan gitar tunggal khas pesisir dan pegunungan',
    tag: 'Akustik',
    bpm: 104,
  },
  {
    id: 'orgen_koplo',
    name: 'Orgen Tunggal Koplo',
    short: 'Orgen Koplo',
    subtitle: 'Kendang koplo & keyboard jalanan lintas Sumatra',
    tag: 'Jalanan',
    bpm: 132,
  },
  {
    id: 'santai_pesisir',
    name: 'Santai Pesisir',
    short: 'Santai',
    subtitle: 'Alunan hangat sore menyusuri teluk',
    tag: 'Santai',
    bpm: 92,
  },
  {
    id: 'mati',
    name: 'Matikan Musik',
    short: 'Hening',
    subtitle: 'Hanya suara mesin, hujan, ombak, dan jalanan',
    tag: 'Senyap',
    bpm: 0,
  },
];

export const TRACK_IDS = VEHICLE_TRACKS.map((t) => t.id);

export function normalizeRideMusic(id) {
  return TRACK_IDS.includes(id) ? id : DEFAULT_RIDE_MUSIC;
}

export function trackById(id) {
  return VEHICLE_TRACKS.find((t) => t.id === id) || VEHICLE_TRACKS.find((t) => t.id === DEFAULT_RIDE_MUSIC);
}

export function nextTrackId(currentId, dir = 1) {
  const idx = TRACK_IDS.indexOf(normalizeRideMusic(currentId));
  const len = TRACK_IDS.length;
  return TRACK_IDS[((idx + dir) % len + len) % len];
}

// Label sistem audio sesuai jenis kendaraan yang sedang dinaiki.
export function playerDeckTitle(mode, spec) {
  if (mode === 'boat') return 'Speaker Perahu';
  if (mode !== 'motor' || !spec) return 'Musik Kendaraan';
  if (spec.closed) return `Audio ${spec.name}`;
  if (spec.name === 'Sepeda') return 'Earphone Sepeda';
  return `Speaker ${spec.name}`;
}

// Hitung pencampuran musik utama (kendaraan/latar) dengan musik hajatan spasial di sekitar pemain.
// - Saat di dekat hajatan, musik kendaraan/latar mengecil halus supaya tidak bertabrakan tempo.
// - Saat hajatan jauh, frekuensi filter lowpass rendah (hanya dentuman bass "dug-dug" dari jauh).
export function resolveAudioMix({
  musicOn = true,
  ducked = false,
  mode = 'foot',
  rideMusic = DEFAULT_RIDE_MUSIC,
  festival = false,
  hajatanLevel = 0,
  hajatanPan = 0,
  hajatanBoost = 0,
} = {}) {
  const cleanTrack = normalizeRideMusic(rideMusic);
  const activeTrack = festival ? 'gamolan' : mode === 'foot' ? 'gamolan' : cleanTrack;
  const hLevel = musicOn && !festival ? clamp(hajatanLevel, 0, 1) : 0;
  const baseMain = !musicOn || activeTrack === 'mati' ? 0 : ducked ? 0.11 : 0.5;
  // Saat mendekati hajatan, musik utama meredup sampai 88% supaya sound hajatan yang dominan.
  const mainGain = baseMain * (1 - hLevel * 0.88);
  const boostMul = 1 + clamp(hajatanBoost, 0, 1) * 0.25;
  const hajatanGain = !musicOn || hLevel <= 0.004 ? 0 : (ducked ? 0.16 : 0.62) * hLevel * boostMul;
  const hajatanCutoff = Math.round(240 + Math.pow(hLevel, 2.1) * 13760);
  return {
    activeTrack,
    mainGain,
    hajatanGain,
    hajatanCutoff,
    hajatanPan: clamp(hajatanPan, -0.75, 0.75),
    hajatanDominant: hLevel >= 0.28,
  };
}

// ---------- Pola Nada Sintesis ----------

// Frekuensi nada standar (Hz)
const N = {
  A1: 55.0, Bb1: 58.27, C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0,
};

// 1) REMIX LAMPUNG (138 BPM, 16-step per bar, 8 bar = 128 step)
// Progresi minor energik: Dm - Bb - C - A (khas DJ / Orgen Remix Lampung).
export const REMIX_LAMPUNG = {
  stepDur: 60 / 138 / 4,
  bassRoots: [N.D2, N.Bb1, N.C2, N.A1, N.D2, N.Bb1, N.C2, N.A1],
  chords: [
    [N.D4, N.F4, N.A4],
    [N.Bb3, N.D4, N.F4],
    [N.C4, N.E4, N.G4],
    [N.A3, N.Cs4, N.E4],
    [N.D4, N.F4, N.A4],
    [N.Bb3, N.D4, N.F4],
    [N.C4, N.E4, N.G4],
    [N.A3, N.Cs4, N.E4],
  ],
  lead: [
    // Bar 0..3: Motif melodi utama Lampung Remix
    [N.D5, null, N.F5, N.D5, N.A4, null, N.D5, null, N.F5, N.G5, N.A5, null, N.F5, null, N.D5, null],
    [N.F5, null, N.D5, N.F5, N.Bb4, null, N.D5, null, N.F5, N.D5, N.F5, N.G5, N.F5, null, N.D5, null],
    [N.E5, null, N.C5, N.E5, N.G5, null, N.E5, null, N.C5, N.D5, N.E5, N.G5, N.E5, null, N.C5, null],
    [N.E5, null, N.Cs5, N.A4, N.Cs5, N.E5, N.A5, null, N.G5, N.F5, N.E5, N.Cs5, N.A4, null, null, null],
    // Bar 4..7: Drop jedag-jedug (lebih tinggi & hentak + aksen gamolan)
    [N.A5, null, N.A5, N.G5, N.F5, null, N.D5, N.F5, N.A5, null, N.G5, N.F5, N.D5, null, N.F5, N.G5],
    [N.F5, null, N.F5, N.D5, N.Bb4, null, N.D5, N.F5, N.G5, null, N.F5, N.D5, N.F5, null, N.D5, null],
    [N.G5, null, N.G5, N.E5, N.C5, null, N.E5, N.G5, N.A5, null, N.G5, N.E5, N.C5, null, N.D5, N.E5],
    [N.E5, N.E5, N.Cs5, N.E5, N.A5, null, N.E5, null, N.Cs5, null, N.E5, N.G5, N.A5, null, null, null],
  ],
};

// 2) GITAR KLASIK LAMPUNG (104 BPM, 16-step per bar, 4 bar)
// Petikan gitar tunggal akustik dalam D minor (Dm - Gm - A7 - Dm).
export const GITAR_KLASIK = {
  stepDur: 60 / 104 / 4,
  bars: [
    { bass: N.D3, arp: [N.A3, N.D4, N.F4, N.A4, N.F4, N.D4, N.A4, N.F4, N.D4, N.F4, N.A4, N.D5, N.A4, N.F4, N.D4, N.A3] },
    { bass: N.G2, arp: [N.G3, N.Bb3, N.D4, N.G4, N.D4, N.Bb3, N.G4, N.F4, N.D4, N.Bb3, N.D4, N.G4, N.F4, N.D4, N.Bb3, N.G3] },
    { bass: N.A2, arp: [N.A3, N.Cs4, N.E4, N.G4, N.E4, N.Cs4, N.A4, N.G4, N.E4, N.Cs4, N.E4, N.A4, N.G4, N.E4, N.Cs4, N.A3] },
    { bass: N.D3, arp: [N.D4, N.F4, N.A4, N.D5, N.A4, N.F4, N.E4, N.D4, N.F4, N.A4, N.D5, N.A4, N.F4, null, N.D4, null] },
  ],
};

// 3) ORGEN TUNGGAL KOPLO (132 BPM, 16-step per bar, 4 bar)
export const ORGEN_KOPLO = {
  stepDur: 60 / 132 / 4,
  bassRoots: [N.C3, N.A2, N.F2, N.G2],
  lead: [
    [N.G4, null, N.A4, N.C5, N.E5, null, N.D5, N.C5, N.A4, null, N.G4, N.A4, N.C5, null, null, null],
    [N.E5, null, N.D5, N.C5, N.A4, null, N.C5, N.D5, N.E5, null, N.C5, N.A4, N.E4, null, N.A4, null],
    [N.F4, null, N.A4, N.C5, N.F5, null, N.E5, N.D5, N.C5, null, N.A4, N.C5, N.D5, null, null, null],
    [N.D5, null, N.B4, N.G4, N.B4, N.D5, N.G5, null, N.F5, N.E5, N.D5, N.C5, N.B4, null, N.G4, null],
  ],
};

// 4) SANTAI PESISIR (92 BPM, 8-step per bar, 4 bar)
export const SANTAI_PESISIR = {
  stepDur: 60 / 92 / 2,
  chords: [
    [N.D3, N.Fs4, N.A4, N.E5],
    [N.B2, N.D4, N.Fs4, N.A4],
    [N.G2, N.B3, N.D4, N.Fs4],
    [N.A2, N.Cs4, N.E4, N.G4],
  ],
  melody: [
    [N.A4, null, N.Fs4, null, N.E4, null, N.D4, null],
    [N.Fs4, null, null, N.A4, N.B4, null, N.A4, null],
    [N.B4, null, N.A4, N.Fs4, N.D4, null, null, null],
    [N.E4, null, N.Fs4, null, N.A4, null, null, null],
  ],
};
