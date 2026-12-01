// Katalog musik kendaraan online asli (YouTube & Radio Live) + fallback sintesis offline,
// parser tautan lagu sendiri, dan aturan pencampuran audio kendaraan & hajatan.
// Murni data & logika — bisa dites di Node tanpa Web Audio atau DOM.
import { clamp } from './math.js';

export const DEFAULT_RIDE_MUSIC = 'remix_lampung';
export const DEFAULT_MUSIC_SOURCE = 'online'; // 'online' | 'synth'

// Daftar video Remix Lampung asli (terverifikasi embeddable) untuk sound system hajatan bergilir.
export const HAJATAN_YT_IDS = [
  '2HQAdI76fiU', // REMIX LAMPUNG FULL BASS JERNIH | ORGEN TUNGGAL 1 JAM NONSTOP (Tapis Electone)
  'u1mvGUwvqpU', // REMIX LAMPUNG ORGEN TUNGGAL FULL ALBUM 1 JAM NONSTOP (Tapis Electone)
  'BAFtAop_GQI', // FULL ALBUM REMIX LAMPUNG ORGEN TUNGGAL (Tapis Electone)
  'gTePOmg_U4Y', // FULL ALBUM ORGEN TUNGGAL REMIX LAMPUNG FULL BASS (Tapis Electone)
  'DoMbuELgz88', // REMIX LAMPUNG TERBARU FULL BASS (ZPTO_REMIX)
  'Vlc6fO4ngN4', // REMIX LAMPUNG DJ LAMPUNG ORGEN LAMPUNG (BAMASTA MUSIK OFFICIAL)
];

export const HAJATAN_STREAM_FALLBACK = 'https://mettaswara.com:8700/mix';

export const VEHICLE_TRACKS = [
  {
    id: 'remix_lampung',
    name: 'Remix Lampung (Full Bass)',
    short: 'Remix Lampung',
    subtitle: 'Orgen tunggal Remix Lampung 1 jam nonstop asli (YouTube)',
    tag: 'Favorit',
    bpm: 138,
    yt: ['2HQAdI76fiU', 'DoMbuELgz88', 'Vlc6fO4ngN4'],
    stream: 'https://mettaswara.com:8700/mix',
    credit: 'Tapis Electone · YouTube',
  },
  {
    id: 'orgen_koplo',
    name: 'Orgen Tunggal Lampung',
    short: 'Orgen Lampung',
    subtitle: 'Full album orgen tunggal & koplo Lampung nonstop (YouTube)',
    tag: 'Orgen',
    bpm: 132,
    yt: ['u1mvGUwvqpU', 'BAFtAop_GQI', 'gTePOmg_U4Y'],
    stream: 'https://mettaswara.com:8700/mix',
    credit: 'Tapis Electone · YouTube',
  },
  {
    id: 'gitar_klasik',
    name: 'Gitar Klasik Lampung',
    short: 'Gitar Klasik',
    subtitle: 'Instrumen Sang Bumi Ruwa Jurai gitar tunggal asli (YouTube)',
    tag: 'Akustik',
    bpm: 104,
    yt: ['LfLcZgA1_V8', 'ujFGY0H91us'],
    credit: 'Tiyuh Pekon · YouTube',
  },
  {
    id: 'gamolan',
    name: 'Gamolan Pekhing Asli',
    short: 'Gamolan Asli',
    subtitle: 'Tabuh Sambai Agung alat musik bambu khas Lampung (YouTube)',
    tag: 'Tradisional',
    bpm: 111,
    yt: ['yXESRGiv_2w', 'h1awt6516zg'],
    credit: 'Sangsaka Sound · YouTube',
  },
  {
    id: 'lagu_lampung',
    name: 'Lagu Daerah Lampung',
    short: 'Lagu Lampung',
    subtitle: 'Sang Bumi Ruwa Jurai vokal & akustik (YouTube)',
    tag: 'Daerah',
    bpm: 96,
    yt: ['s7e9EN9WgQ8', 'LfLcZgA1_V8'],
    credit: 'Lagu Daerah · YouTube',
  },
  {
    id: 'radio_dangdut',
    name: 'Radio Dangdut Remix',
    short: 'Radio Remix',
    subtitle: 'Siaran langsung 24 jam Mettaswara DhutKop Remix (Live)',
    tag: 'Radio Live',
    bpm: 134,
    stream: 'https://mettaswara.com:8700/mix',
    credit: 'Mettaswara Live Radio',
  },
  {
    id: 'radio_lampung',
    name: 'Radio Lampung Pop',
    short: 'Radio Lampung',
    subtitle: 'Siaran langsung 24 jam Arif Channel Lampung (Live)',
    tag: 'Radio Live',
    bpm: 118,
    stream: 'https://ig.idstreamer.com/listen/arif_channel/stream',
    credit: 'Arif Channel Lampung',
  },
  {
    id: 'kustom',
    name: 'Link Lagu Sendiri',
    short: 'Link Kustom',
    subtitle: 'Putar tautan YouTube Remix Lampung atau URL radio/MP3 pilihanmu',
    tag: 'Kustom',
    bpm: 132,
    custom: true,
    credit: 'Tautan pilihanmu',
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
  // Kompatibel dengan simpanan sebelumnya yang memakai 'santai_pesisir'.
  if (id === 'santai_pesisir') return 'lagu_lampung';
  return TRACK_IDS.includes(id) ? id : DEFAULT_RIDE_MUSIC;
}

export function normalizeMusicSource(src) {
  return src === 'synth' ? 'synth' : DEFAULT_MUSIC_SOURCE;
}

export function trackById(id) {
  const clean = normalizeRideMusic(id);
  return VEHICLE_TRACKS.find((t) => t.id === clean) || VEHICLE_TRACKS[0];
}

export function nextTrackId(currentId, dir = 1) {
  const idx = TRACK_IDS.indexOf(normalizeRideMusic(currentId));
  const len = TRACK_IDS.length;
  return TRACK_IDS[((idx + dir) % len + len) % len];
}

// Parse tautan YouTube atau URL stream audio langsung (http/https).
export function parseMusicUrl(raw) {
  const text = String(raw || '').trim();
  if (!text) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(text)) return { kind: 'youtube', id: text };
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  const host = url.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '').replace(/^music\./, '');
  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? { kind: 'youtube', id } : null;
  }
  if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const v = url.searchParams.get('v');
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return { kind: 'youtube', id: v };
    const segs = url.pathname.split('/').filter(Boolean);
    if (['embed', 'shorts', 'live'].includes(segs[0]) && segs[1] && /^[a-zA-Z0-9_-]{11}$/.test(segs[1])) {
      return { kind: 'youtube', id: segs[1] };
    }
    return null;
  }
  return { kind: 'stream', url: url.href };
}

// Rencanakan sumber pemutaran online untuk satu trek kendaraan.
export function resolveMusicSource(trackId, customUrl = '', musicSource = DEFAULT_MUSIC_SOURCE) {
  const track = trackById(trackId);
  if (track.id === 'mati') return { mode: 'off', ytIds: [], streamUrl: null, track };
  if (normalizeMusicSource(musicSource) === 'synth') return { mode: 'synth', ytIds: [], streamUrl: null, track };
  if (track.custom) {
    const parsed = parseMusicUrl(customUrl);
    if (!parsed) return { mode: 'synth', ytIds: [], streamUrl: null, track, needsUrl: true };
    return parsed.kind === 'youtube'
      ? { mode: 'online', ytIds: [parsed.id], streamUrl: null, track }
      : { mode: 'online', ytIds: [], streamUrl: parsed.url, track };
  }
  const ytIds = Array.isArray(track.yt) ? [...track.yt] : [];
  const streamUrl = track.stream || null;
  if (!ytIds.length && !streamUrl) return { mode: 'synth', ytIds: [], streamUrl: null, track };
  return { mode: 'online', ytIds, streamUrl, track };
}

// Label sistem audio sesuai jenis kendaraan yang sedang dinaiki.
export function playerDeckTitle(mode, spec) {
  if (mode === 'boat') return 'Speaker Perahu';
  if (mode !== 'motor' || !spec) return 'Musik Kendaraan';
  if (spec.closed) return `Audio ${spec.name}`;
  if (spec.name === 'Sepeda') return 'Earphone Sepeda';
  return `Speaker ${spec.name}`;
}

// Hitung pencampuran musik utama (kendaraan/latar) dengan musik hajatan spasial di sekitar pemain,
// termasuk pengendalian volume pemutar online (YouTube / Radio Live) vs fallback sintesis offline.
export function resolveAudioMix({
  musicOn = true,
  ducked = false,
  mode = 'foot',
  rideMusic = DEFAULT_RIDE_MUSIC,
  musicSource = DEFAULT_MUSIC_SOURCE,
  festival = false,
  hajatanLevel = 0,
  hajatanPan = 0,
  hajatanBoost = 0,
  onlineMainReady = false,
  onlineHajatanReady = false,
} = {}) {
  const cleanTrack = normalizeRideMusic(rideMusic);
  const src = normalizeMusicSource(musicSource);
  const riding = mode !== 'foot';
  const activeTrack = festival ? 'gamolan' : riding ? cleanTrack : 'gamolan';
  const hLevel = musicOn && !festival ? clamp(hajatanLevel, 0, 1) : 0;
  const useOnlineMain = musicOn && src === 'online' && riding && !festival && activeTrack !== 'mati';
  const useOnlineHajatan = musicOn && src === 'online' && !festival && hLevel > 0.004;

  const baseMain = !musicOn || activeTrack === 'mati' ? 0 : ducked ? 0.11 : 0.5;
  const mainRatio = 1 - hLevel * 0.88;
  const boostMul = 1 + clamp(hajatanBoost, 0, 1) * 0.25;

  // Volume pemutar online (0..100) untuk kendaraan & hajatan.
  const onlineMainVol = useOnlineMain ? Math.round(clamp((ducked ? 18 : 78) * mainRatio, 0, 100)) : 0;
  const onlineHajatanVol = useOnlineHajatan ? Math.round(clamp((ducked ? 22 : 94) * hLevel * boostMul, 0, 100)) : 0;

  // Sintesis bawaan otomatis bisu saat audio online asli aktif/sedang menyambung, dan menyala hanya sebagai fallback offline.
  const mainGain = useOnlineMain && onlineMainReady ? 0 : baseMain * mainRatio;
  const hajatanGain = !musicOn || hLevel <= 0.004 || (useOnlineHajatan && onlineHajatanReady)
    ? 0
    : (ducked ? 0.16 : 0.62) * hLevel * boostMul;

  const hajatanCutoff = Math.round(240 + Math.pow(hLevel, 2.1) * 13760);
  return {
    activeTrack,
    mainGain,
    hajatanGain,
    hajatanCutoff,
    hajatanPan: clamp(hajatanPan, -0.75, 0.75),
    hajatanDominant: hLevel >= 0.28,
    useOnlineMain,
    useOnlineHajatan,
    onlineMainVol,
    onlineHajatanVol,
  };
}

// ---------- Pola Nada Sintesis (Fallback Offline & Latar Jalan Kaki) ----------
const N = {
  A1: 55.0, Bb1: 58.27, C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, Bb2: 116.54, B2: 123.47,
  C3: 130.81, Cs3: 138.59, D3: 146.83, E3: 164.81, F3: 174.61, Fs3: 185.0, G3: 196.0, A3: 220.0, Bb3: 233.08, B3: 246.94,
  C4: 261.63, Cs4: 277.18, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, A4: 440.0, Bb4: 466.16, B4: 493.88,
  C5: 523.25, Cs5: 554.37, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0,
};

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
    [N.D5, null, N.F5, N.D5, N.A4, null, N.D5, null, N.F5, N.G5, N.A5, null, N.F5, null, N.D5, null],
    [N.F5, null, N.D5, N.F5, N.Bb4, null, N.D5, null, N.F5, N.D5, N.F5, N.G5, N.F5, null, N.D5, null],
    [N.E5, null, N.C5, N.E5, N.G5, null, N.E5, null, N.C5, N.D5, N.E5, N.G5, N.E5, null, N.C5, null],
    [N.E5, null, N.Cs5, N.A4, N.Cs5, N.E5, N.A5, null, N.G5, N.F5, N.E5, N.Cs5, N.A4, null, null, null],
    [N.A5, null, N.A5, N.G5, N.F5, null, N.D5, N.F5, N.A5, null, N.G5, N.F5, N.D5, null, N.F5, N.G5],
    [N.F5, null, N.F5, N.D5, N.Bb4, null, N.D5, N.F5, N.G5, null, N.F5, N.D5, N.F5, null, N.D5, null],
    [N.G5, null, N.G5, N.E5, N.C5, null, N.E5, N.G5, N.A5, null, N.G5, N.E5, N.C5, null, N.D5, N.E5],
    [N.E5, N.E5, N.Cs5, N.E5, N.A5, null, N.E5, null, N.Cs5, null, N.E5, N.G5, N.A5, null, null, null],
  ],
};

export const GITAR_KLASIK = {
  stepDur: 60 / 104 / 4,
  bars: [
    { bass: N.D3, arp: [N.A3, N.D4, N.F4, N.A4, N.F4, N.D4, N.A4, N.F4, N.D4, N.F4, N.A4, N.D5, N.A4, N.F4, N.D4, N.A3] },
    { bass: N.G2, arp: [N.G3, N.Bb3, N.D4, N.G4, N.D4, N.Bb3, N.G4, N.F4, N.D4, N.Bb3, N.D4, N.G4, N.F4, N.D4, N.Bb3, N.G3] },
    { bass: N.A2, arp: [N.A3, N.Cs4, N.E4, N.G4, N.E4, N.Cs4, N.A4, N.G4, N.E4, N.Cs4, N.E4, N.A4, N.G4, N.E4, N.Cs4, N.A3] },
    { bass: N.D3, arp: [N.D4, N.F4, N.A4, N.D5, N.A4, N.F4, N.E4, N.D4, N.F4, N.A4, N.D5, N.A4, N.F4, null, N.D4, null] },
  ],
};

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
