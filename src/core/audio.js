// Semua suara disintesis di tempat: tidak ada file audio, aplikasi tetap enteng.
// Mendukung gamolan pekhing, Remix Lampung (DJ/orgen tunggal), gitar klasik Lampung,
// orgen koplo, santai pesisir, serta sound system hajatan spasial (Sound Horeg).
import {
  DEFAULT_RIDE_MUSIC,
  DEFAULT_MUSIC_SOURCE,
  REMIX_LAMPUNG,
  GITAR_KLASIK,
  ORGEN_KOPLO,
  SANTAI_PESISIR,
  normalizeRideMusic,
  normalizeMusicSource,
  resolveMusicSource,
  resolveAudioMix,
  trackById,
} from './music.js';
import { OnlineAudio } from './online-audio.js';

const SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99];
const PHRASES = [
  [0, 2, 3, null, 4, 3, 2, null, 0, 2, 3, 4, 5, null, 4, null],
  [5, 4, 3, null, 2, 3, 4, null, 3, 2, 0, null, 2, null, 0, null],
  [3, 5, 6, 5, 3, null, 4, 5, 7, 6, 5, null, 3, 4, 3, null],
  [2, null, 3, 2, 0, null, 0, 2, 3, null, 5, 3, 2, null, null, null],
];

export class Audio {
  constructor() {
    this.ctx = null;
    this.musicOn = true;
    this.sfxOn = true;
    this.ducked = false;
    this.rideMusic = DEFAULT_RIDE_MUSIC;
    this.musicSource = DEFAULT_MUSIC_SOURCE;
    this.customMusicUrl = '';
    this.activeTrack = DEFAULT_RIDE_MUSIC;
    this.online = new OnlineAudio();
    this.step = 0;
    this.next = 0;
    this.hStep = 0;
    this.hNext = 0;
    this.hajatan = { level: 0, pan: 0, boost: 0, trackIdx: 0 };
    this.lastBeatTime = -10;
    this.lastHajatanBeatTime = -10;
  }

  // WebKit baru mengizinkan suara setelah ada klik/tombol.
  unlock() {
    if (this.ctx) return this.ctx.resume();
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    if (ctx.createDynamicsCompressor) {
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 14;
      comp.ratio.value = 5;
      comp.attack.value = 0.005;
      comp.release.value = 0.14;
      this.master.connect(comp);
      comp.connect(ctx.destination);
    } else {
      this.master.connect(ctx.destination);
    }

    this.music = ctx.createGain();
    this.music.gain.value = this.musicOn ? 0.5 : 0;
    this.music.connect(this.master);

    // Jalur khusus sound system hajatan: filter jarak (bass horeg dari jauh) + pan stereo.
    this.hajatanIn = ctx.createGain();
    this.hajatanIn.gain.value = 1;
    this.hajatanFilter = ctx.createBiquadFilter();
    this.hajatanFilter.type = 'lowpass';
    this.hajatanFilter.frequency.value = 260;
    this.hajatanFilter.Q.value = 1.1;
    this.hajatanGain = ctx.createGain();
    this.hajatanGain.gain.value = 0;
    this.hajatanIn.connect(this.hajatanFilter);
    if (ctx.createStereoPanner) {
      this.hajatanPan = ctx.createStereoPanner();
      this.hajatanFilter.connect(this.hajatanPan);
      this.hajatanPan.connect(this.hajatanGain);
    } else {
      this.hajatanPan = null;
      this.hajatanFilter.connect(this.hajatanGain);
    }
    this.hajatanGain.connect(this.master);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.sfxOn ? 1 : 0;
    this.sfx.connect(this.master);

    this.noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    this.engine = ctx.createOscillator();
    this.engine.type = 'sawtooth';
    const ef = ctx.createBiquadFilter();
    ef.type = 'lowpass';
    ef.frequency.value = 420;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engine.connect(ef).connect(this.engineGain).connect(this.sfx);
    this.engine.start();

    const sea = ctx.createBufferSource();
    sea.buffer = this.noiseBuf;
    sea.loop = true;
    const sf = ctx.createBiquadFilter();
    sf.type = 'lowpass';
    sf.frequency.value = 500;
    this.seaGain = ctx.createGain();
    this.seaGain.gain.value = 0;
    sea.connect(sf).connect(this.seaGain).connect(this.sfx);
    sea.start();

    const rain = ctx.createBufferSource();
    rain.buffer = this.noiseBuf;
    rain.loop = true;
    const rf = ctx.createBiquadFilter();
    rf.type = 'highpass';
    rf.frequency.value = 900;
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 5200;
    this.rainFilter = soft;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(rf).connect(soft).connect(this.rainGain).connect(this.sfx);
    rain.start(0, 0.7);

    this.next = ctx.currentTime + 0.2;
    this.hNext = ctx.currentTime + 0.2;
    return ctx.resume();
  }

  setMusic(on) {
    this.musicOn = !!on;
    this.duck(this.ducked);
  }

  setRideMusic(id) {
    this.rideMusic = normalizeRideMusic(id);
  }

  setMusicSource(src) {
    this.musicSource = normalizeMusicSource(src);
  }

  setCustomMusicUrl(url) {
    this.customMusicUrl = String(url || '').trim();
  }

  setHajatan(level = 0, pan = 0, boost = 0, trackIdx = 0) {
    this.hajatan.level = Math.max(0, Math.min(1, level || 0));
    this.hajatan.pan = Math.max(-0.75, Math.min(0.75, pan || 0));
    this.hajatan.boost = Math.max(0, Math.min(1, boost || 0));
    this.hajatan.trackIdx = Math.max(0, Math.floor(trackIdx || 0));
    this.online.setHajatanTrackIndex(this.hajatan.trackIdx);
  }

  // Denyut ketukan musik (0..1) untuk equalizer HUD & lampu/speaker hajatan.
  beatLevel(kind = 'any') {
    if (!this.musicOn) return 0;
    const nowSec = this.ctx ? this.ctx.currentTime : performance.now() / 1000;
    // Saat lagu online (YouTube / Radio Live) sedang memutar, hasilkan denyut sesuai BPM lagu.
    const onlineH = this.online.hajatan?.isPlaying && this.hajatan.level > 0.02;
    const onlineM = this.online.main?.isPlaying && this.activeTrack !== 'mati';
    if ((kind === 'hajatan' && onlineH) || (kind === 'any' && (onlineH || onlineM))) {
      const bpm = onlineH ? 138 : (trackById(this.activeTrack).bpm || 124);
      const period = 60 / bpm;
      const phase = (nowSec % period) / period;
      return Math.exp(-phase * 4.5);
    }
    if (!this.ctx) return 0;
    const at = kind === 'hajatan' ? this.lastHajatanBeatTime : Math.max(this.lastBeatTime, this.lastHajatanBeatTime);
    const dt = nowSec - at;
    if (dt < 0 || dt > 0.35) return 0;
    return Math.exp(-dt * 11);
  }

  // Musik mengecil saat ada yang bicara.
  duck(on) {
    this.ducked = !!on;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (this.music) this.music.gain.setTargetAtTime(this.musicOn ? (this.ducked ? 0.12 : 0.5) : 0, t, 0.15);
    if (this.hajatanGain && this.hajatan.level <= 0.004) this.hajatanGain.gain.setTargetAtTime(0, t, 0.15);
  }

  setSfx(on) {
    this.sfxOn = !!on;
    if (this.ctx) this.sfx.gain.value = this.sfxOn ? 1 : 0;
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, to = null, out = this.sfx } = {}) {
    if (!this.ctx) return;
    const t = at || this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(10, to), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise(dur, freq, vol, at = 0, out = this.sfx, filterType = 'bandpass', q = 1) {
    if (!this.ctx) return;
    const t = at || this.ctx.currentTime;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf;
    f.type = filterType;
    f.frequency.value = freq;
    f.Q.value = q;
    g.gain.setValueAtTime(Math.max(0.0002, vol), t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  // ---------- Instrumen Sintesis ----------
  bamboo(freq, at, vol, out = this.music) {
    this.tone(freq, 0.55, { at, vol, out });
    this.tone(freq * 3.01, 0.12, { at, vol: vol * 0.3, out });
    this.tone(freq * 6.2, 0.05, { at, vol: vol * 0.12, out });
  }

  kick(at, out, { vol = 0.36, punch = 152, sub = 43, dur = 0.19 } = {}) {
    this.tone(punch, dur, { type: 'sine', vol, at, to: sub, out });
    this.tone(punch * 1.4, 0.032, { type: 'triangle', vol: vol * 0.45, at, to: 65, out });
  }

  snareClap(at, out, vol = 0.14) {
    this.noise(0.11, 1850, vol, at, out, 'bandpass', 0.9);
    this.noise(0.07, 3200, vol * 0.65, at + 0.012, out, 'highpass', 0.8);
    this.tone(210, 0.06, { type: 'triangle', vol: vol * 0.55, at, to: 115, out });
  }

  hihat(at, out, { open = false, vol = 0.065 } = {}) {
    this.noise(open ? 0.11 : 0.035, open ? 7400 : 8800, vol, at, out, 'highpass', 0.7);
  }

  // Kendang / ketipung khas dangdut & remix Lampung ('dut' = membran rendah, 'tak' = tepukan tinggi).
  kendang(kind, at, out, vol = 0.16) {
    if (kind === 'dut') {
      this.tone(225, 0.14, { type: 'sine', vol, at, to: 96, out });
      this.tone(160, 0.09, { type: 'triangle', vol: vol * 0.45, at, to: 110, out });
    } else {
      this.tone(590, 0.045, { type: 'triangle', vol: vol * 0.65, at, to: 410, out });
      this.noise(0.042, 2400, vol * 0.85, at, out, 'bandpass', 2.2);
    }
  }

  bassNote(freq, dur, at, out, { vol = 0.22, cutoff = 560, type = 'sawtooth' } = {}) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, at);
    f.type = 'lowpass';
    f.Q.value = 3.2;
    f.frequency.setValueAtTime(cutoff * 2.1, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(110, cutoff * 0.42), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(f).connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.04);
  }

  leadNote(freq, dur, at, out, { vol = 0.1, type = 'sawtooth', cutoff = 3100, detune = 7 } = {}) {
    if (!this.ctx) return;
    const f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'lowpass';
    f.Q.value = 1.8;
    f.frequency.setValueAtTime(cutoff, at);
    f.frequency.exponentialRampToValueAtTime(Math.max(600, cutoff * 0.45), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    f.connect(g).connect(out);
    for (const d of [-detune, detune]) {
      const o = this.ctx.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(freq, at);
      o.detune.setValueAtTime(d, at);
      o.connect(f);
      o.start(at);
      o.stop(at + dur + 0.04);
    }
  }

  pluck(freq, dur, at, out, vol = 0.14) {
    this.tone(freq, dur, { type: 'triangle', vol, at, out });
    this.tone(freq * 2, dur * 0.45, { type: 'sine', vol: vol * 0.28, at, out });
    this.tone(freq * 3, dur * 0.2, { type: 'sine', vol: vol * 0.1, at, out });
  }

  epiano(freqs, dur, at, out, vol = 0.052) {
    for (const f of freqs) {
      this.tone(f, dur, { type: 'sine', vol, at, out });
      this.tone(f * 2, dur * 0.35, { type: 'triangle', vol: vol * 0.22, at, out });
    }
  }

  // ---------- Langkah Pola Tiap Aliran Musik ----------
  scheduleGamolan(s, at, festive, out) {
    const phrase = PHRASES[[0, 1, 0, 2, 3, 1, 2, 3][Math.floor(s / 16) % 8]];
    const n = phrase[s % 16];
    const rest = Math.floor(s / 128) % 3 === 2; // jeda sesekali supaya tidak bosan
    if (n !== null && !rest) this.bamboo(SCALE[n], at, 0.17, out);
    if (s % 8 === 0) this.bamboo(SCALE[s % 32 < 16 ? 0 : 3] / 2, at, 0.15, out);
    if (s % 4 === 0) {
      this.tone(105, 0.16, { at, vol: 0.12, to: 55, out });
      this.lastBeatTime = at;
    }
    if (s % 4 === 2 && (festive || !rest)) this.noise(0.05, 2200, 0.05, at, out);
    if (festive && s % 2 === 1) this.noise(0.03, 5000, 0.07, at, out);
  }

  // Remix Lampung (DJ Orgen Tunggal Jedag-Jedug 138 BPM).
  // horeg = true memberi dorongan sub-bass lebih dalam untuk sound system hajatan.
  scheduleRemixLampung(s, at, out, { horeg = false, trackBeat = 'main' } = {}) {
    const bar = Math.floor(s / 16) % 8;
    const step = s % 16;
    const drop = bar >= 4;
    const root = REMIX_LAMPUNG.bassRoots[bar];
    const chord = REMIX_LAMPUNG.chords[bar];
    const lead = REMIX_LAMPUNG.lead[bar][step];

    // Tendangan bass 4-on-the-floor + hentakan ganda di akhir bar 3 & 7.
    const isKick = step % 4 === 0 || ((bar === 3 || bar === 7) && step === 14);
    if (isKick) {
      this.kick(at, out, {
        vol: horeg ? 0.44 : 0.35,
        punch: horeg ? 162 : 148,
        sub: horeg ? 38 : 44,
        dur: horeg ? 0.22 : 0.18,
      });
      if (trackBeat === 'hajatan' || trackBeat === 'both') this.lastHajatanBeatTime = at;
      if (trackBeat === 'main' || trackBeat === 'both') this.lastBeatTime = at;
    }

    // Bass jedag-jedug offbeat (memantul tiap ketukan & naik oktaf saat drop).
    if (step % 4 === 2) {
      this.bassNote(root * (drop ? 2 : 1.995), 0.14, at, out, {
        vol: horeg ? 0.26 : 0.21,
        cutoff: drop ? 760 : 540,
      });
    } else if (drop && (step === 3 || step === 11)) {
      this.bassNote(root * 3, 0.09, at, out, { vol: horeg ? 0.16 : 0.13, cutoff: 820, type: 'triangle' });
    } else if (horeg && step % 4 === 0) {
      // Tambahan getaran sub-bass khas sound horeg.
      this.tone(root, 0.19, { type: 'sine', vol: 0.2, at, out });
    }

    // Clap / snare pada ketukan 2 dan 4, plus snare roll DJ di bar 3 & 7.
    if (step === 4 || step === 12) this.snareClap(at, out, horeg ? 0.16 : 0.13);
    if ((bar === 3 || bar === 7) && step >= 12) {
      this.snareClap(at, out, 0.09 + (step - 12) * 0.025);
      if (bar === 7) this.tone(420 + (step - 12) * 140, 0.09, { type: 'sawtooth', vol: 0.065, at, out });
    }

    // Hi-hat energik
    if (step % 4 === 2) this.hihat(at, out, { open: true, vol: 0.068 });
    else if (step % 2 === 1) this.hihat(at, out, { open: false, vol: 0.038 });

    // Isian ketipung / kendang khas Lampung Remix ("tak-dut-tak-dut").
    if (step === 6 || step === 14) this.kendang('dut', at, out, horeg ? 0.17 : 0.14);
    if (step === 3 || step === 7 || step === 11 || step === 15) this.kendang('tak', at, out, horeg ? 0.14 : 0.11);

    // Stab akor synth orgen tunggal pada offbeat.
    if (step === 2 || step === 10) {
      for (const f of chord) this.tone(f, 0.09, { type: 'square', vol: 0.024, at, out });
    }

    // Melodi utama Remix Lampung + sentuhan bambu gamolan saat drop!
    if (lead) {
      this.leadNote(lead, drop ? 0.14 : 0.17, at, out, {
        vol: drop ? 0.105 : 0.09,
        type: 'sawtooth',
        cutoff: drop ? 3600 : 2700,
        detune: drop ? 9 : 6,
      });
      if (drop && step % 4 === 0) this.bamboo(lead * 0.5, at, 0.08, out);
    }
  }

  // Gitar Klasik Lampung (petikan akustik hangat).
  scheduleGitarKlasik(s, at, out) {
    const bar = GITAR_KLASIK.bars[Math.floor(s / 16) % GITAR_KLASIK.bars.length];
    const step = s % 16;
    if (step === 0 || step === 6 || step === 8 || step === 12) {
      this.pluck(bar.bass, 0.42, at, out, step === 0 ? 0.16 : 0.12);
      if (step === 0 || step === 8) this.lastBeatTime = at;
    }
    const note = bar.arp[step];
    if (note) this.pluck(note, 0.34, at, out, step % 4 === 0 ? 0.125 : 0.095);
    if (step === 4 || step === 12) this.noise(0.03, 1200, 0.03, at, out); // tepukan badan gitar pelan
  }

  // Orgen Tunggal Koplo (kendang koplo & keyboard jalanan).
  scheduleOrgenKoplo(s, at, out) {
    const bar = Math.floor(s / 16) % 4;
    const step = s % 16;
    const root = ORGEN_KOPLO.bassRoots[bar];
    const lead = ORGEN_KOPLO.lead[bar][step];

    if (step % 4 === 0) {
      this.kick(at, out, { vol: 0.28, punch: 130, sub: 48, dur: 0.16 });
      this.lastBeatTime = at;
    }
    // Pola kendang koplo: dut - tak - dut - dut - tak
    if (step === 0 || step === 3 || step === 6 || step === 10 || step === 14) this.kendang('dut', at, out, 0.17);
    if (step === 2 || step === 4 || step === 8 || step === 12 || step === 15) this.kendang('tak', at, out, 0.14);
    if (step % 2 === 1) this.hihat(at, out, { open: false, vol: 0.03 });

    // Bass orgen memantul (akar & kwint)
    if (step === 0 || step === 8) this.bassNote(root, 0.19, at, out, { vol: 0.19, cutoff: 480, type: 'triangle' });
    if (step === 4 || step === 12) this.bassNote(root * 1.5, 0.16, at, out, { vol: 0.17, cutoff: 520, type: 'triangle' });

    if (lead) this.leadNote(lead, 0.16, at, out, { vol: 0.09, type: 'square', cutoff: 2300, detune: 5 });
  }

  // Santai Pesisir (akustik sore / lo-fi pantai).
  scheduleSantaiPesisir(s, at, out) {
    const bar = Math.floor(s / 8) % 4;
    const step = s % 8;
    const chord = SANTAI_PESISIR.chords[bar];
    const note = SANTAI_PESISIR.melody[bar][step];
    if (step === 0) {
      this.epiano(chord, 1.35, at, out, 0.048);
      this.tone(chord[0] * 0.5, 0.7, { type: 'sine', vol: 0.13, at, out });
      this.lastBeatTime = at;
    }
    if (step === 4) {
      this.tone(chord[0] * 0.5, 0.5, { type: 'sine', vol: 0.1, at, out });
      this.lastBeatTime = at;
    }
    if (step % 2 === 1) this.noise(0.04, 5200, 0.025, at, out, 'highpass');
    if (note) this.bamboo(note, at, 0.11, out);
  }

  stepDuration(track, festive) {
    if (track === 'remix_lampung' || track === 'radio_dangdut' || track === 'kustom') return REMIX_LAMPUNG.stepDur;
    if (track === 'gitar_klasik') return GITAR_KLASIK.stepDur;
    if (track === 'orgen_koplo') return ORGEN_KOPLO.stepDur;
    if (track === 'lagu_lampung' || track === 'radio_lampung' || track === 'santai_pesisir') return SANTAI_PESISIR.stepDur;
    return festive ? 0.17 : 0.27;
  }

  tickMusic(festive, mode = 'foot') {
    const mainSource = resolveMusicSource(this.rideMusic, this.customMusicUrl, this.musicSource);
    const preMix = resolveAudioMix({
      musicOn: this.musicOn,
      ducked: this.ducked,
      mode,
      rideMusic: this.rideMusic,
      musicSource: this.musicSource,
      festival: !!festive,
      hajatanLevel: this.hajatan.level,
      hajatanPan: this.hajatan.pan,
      hajatanBoost: this.hajatan.boost,
    });
    // Sinkronkan pemutar online dulu supaya status mainReady/hajatanReady langsung akurat tanpa suara sintesis nyelip.
    this.online.sync({
      useOnlineMain: preMix.useOnlineMain && mainSource.mode === 'online',
      mainSource,
      mainVol: preMix.onlineMainVol,
      useOnlineHajatan: preMix.useOnlineHajatan,
      hajatanVol: preMix.onlineHajatanVol,
    });

    const mix = resolveAudioMix({
      musicOn: this.musicOn,
      ducked: this.ducked,
      mode,
      rideMusic: this.rideMusic,
      musicSource: this.musicSource,
      festival: !!festive,
      hajatanLevel: this.hajatan.level,
      hajatanPan: this.hajatan.pan,
      hajatanBoost: this.hajatan.boost,
      onlineMainReady: mainSource.mode === 'online' && this.online.mainReady,
      onlineHajatanReady: this.online.hajatanReady,
    });

    if (!this.ctx) {
      this.activeTrack = mix.activeTrack;
      return;
    }
    const now = this.ctx.currentTime;

    if (mix.activeTrack !== this.activeTrack) {
      this.activeTrack = mix.activeTrack;
      this.step = 0;
      this.next = now + 0.06;
    }

    this.music.gain.setTargetAtTime(mix.mainGain, now, 0.12);
    this.hajatanGain.gain.setTargetAtTime(mix.hajatanGain, now, 0.12);
    this.hajatanFilter.frequency.setTargetAtTime(mix.hajatanCutoff, now, 0.1);
    if (this.hajatanPan) this.hajatanPan.pan.setTargetAtTime(mix.hajatanPan, now, 0.1);

    if (!this.musicOn) return;

    const hajatanAudible = mix.hajatanGain > 0.004;
    const syncedRemix = hajatanAudible && mix.activeTrack === 'remix_lampung';

    if (syncedRemix) {
      // Keduanya Remix Lampung: jadwalkan dari satu jam ketukan supaya 100% sinkron.
      if (this.next < now) this.next = now + 0.05;
      while (this.next < now + 0.26) {
        const s = this.step++;
        this.hStep = s;
        if (mix.mainGain > 0.004) this.scheduleRemixLampung(s, this.next, this.music, { horeg: false, trackBeat: 'main' });
        this.scheduleRemixLampung(s, this.next, this.hajatanIn, { horeg: true, trackBeat: 'both' });
        this.next += REMIX_LAMPUNG.stepDur;
        this.hNext = this.next;
      }
      return;
    }

    // Jadwalkan musik utama (fallback sintesis offline atau gamolan latar saat jalan kaki).
    if (mix.activeTrack !== 'mati' && mix.mainGain > 0.004) {
      if (this.next < now) this.next = now + 0.05;
      const dur = this.stepDuration(mix.activeTrack, festive);
      while (this.next < now + 0.28) {
        const s = this.step++;
        if (mix.activeTrack === 'remix_lampung' || mix.activeTrack === 'radio_dangdut' || mix.activeTrack === 'kustom') {
          this.scheduleRemixLampung(s, this.next, this.music, { horeg: false, trackBeat: 'main' });
        } else if (mix.activeTrack === 'gitar_klasik') this.scheduleGitarKlasik(s, this.next, this.music);
        else if (mix.activeTrack === 'orgen_koplo') this.scheduleOrgenKoplo(s, this.next, this.music);
        else if (mix.activeTrack === 'lagu_lampung' || mix.activeTrack === 'radio_lampung' || mix.activeTrack === 'santai_pesisir') {
          this.scheduleSantaiPesisir(s, this.next, this.music);
        } else this.scheduleGamolan(s, this.next, festive, this.music);
        this.next += dur;
      }
    }

    // Jadwalkan sound system hajatan (fallback sintesis offline jika YouTube/Radio sedang tidak tersambung).
    if (hajatanAudible) {
      if (this.hNext < now) this.hNext = now + 0.05;
      while (this.hNext < now + 0.26) {
        const hs = this.hStep++;
        this.scheduleRemixLampung(hs, this.hNext, this.hajatanIn, { horeg: true, trackBeat: 'hajatan' });
        this.hNext += REMIX_LAMPUNG.stepDur;
      }
    }
  }

  ambience(mode, speed, nearSea, night) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const riding = mode !== 'foot';
    this.engine.frequency.setTargetAtTime((mode === 'boat' ? 38 : 52) + Math.abs(speed) * (mode === 'boat' ? 1.5 : 3.6), t, 0.08);
    this.engineGain.gain.setTargetAtTime(riding ? 0.035 + Math.min(0.05, Math.abs(speed) / 600) : 0, t, 0.1);
    this.seaGain.gain.setTargetAtTime(nearSea ? 0.045 + Math.sin(t * 0.8) * 0.025 : 0, t, 0.3);
    if (night > 0.7 && Math.random() < 0.025)
      for (let i = 0; i < 3; i++) this.tone(4300, 0.04, { at: t + i * 0.07, vol: 0.016 });
  }

  // sheltered = true meredam suara hujan jadi lebih hangat seperti bunyi hujan di atap.
  rain(level, sheltered = false) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.rainGain.gain.setTargetAtTime(level * (sheltered ? 0.075 : 0.16), t, 0.3);
    if (this.rainFilter) this.rainFilter.frequency.setTargetAtTime(sheltered ? 1450 : 5200, t, 0.25);
  }

  // k = kerasnya (0..1)
  play(name, k = 1) {
    if (!this.ctx) return;
    const rate = 0.92 + Math.random() * 0.16;
    const t = this.ctx.currentTime;
    const seq = (notes, gap, opt) => notes.forEach((f, i) => this.tone(f, opt.dur || 0.18, { ...opt, at: t + i * gap }));
    if (name === 'coin') seq([988, 1319], 0.06, { type: 'square', vol: 0.07, dur: 0.12 });
    else if (name === 'pick') seq([660, 880, 1109], 0.05, { vol: 0.18 });
    else if (name === 'ok') seq([587, 740, 880, 1175], 0.1, { type: 'triangle', vol: 0.2, dur: 0.35 });
    else if (name === 'fail') seq([330, 262, 196], 0.14, { type: 'sawtooth', vol: 0.08, dur: 0.25 });
    else if (name === 'blip') this.tone(520, 0.05, { type: 'triangle', vol: 0.09 });
    else if (name === 'horn') seq([466, 587], 0.16, { type: 'square', vol: 0.06, dur: 0.22 });
    else if (name === 'telolet') seq([659, 523, 659, 784, 523], 0.12, { type: 'square', vol: 0.06, dur: 0.14 });
    else if (name === 'airhorn') {
      // Klakson DJ orgen tunggal ("pew-pew-peeeew!")
      for (const [delay, dur] of [[0, 0.11], [0.14, 0.11], [0.28, 0.42]]) {
        this.tone(466, dur, { type: 'sawtooth', vol: 0.075, at: t + delay, to: 454 });
        this.tone(587, dur, { type: 'sawtooth', vol: 0.065, at: t + delay, to: 572 });
        this.tone(740, dur, { type: 'square', vol: 0.04, at: t + delay, to: 722 });
      }
    } else if (name === 'whistle') seq([2300, 2300], 0.2, { vol: 0.1, dur: 0.16 });
    else if (name === 'shutter') { this.noise(0.06, 3000, 0.4); this.noise(0.08, 1500, 0.3, t + 0.09); }
    else if (name === 'splash') this.noise(0.45, 700, 0.35);
    else if (name === 'thud') this.noise(0.18, 160, 0.6);
    else if (name === 'jump') this.tone(260, 0.16, { to: 520, vol: 0.09 });
    else if (name === 'elephant') this.tone(340, 0.7, { type: 'sawtooth', to: 620, vol: 0.07 });
    else if (name === 'gong') { for (const [f, v] of [[98, 0.5], [147.5, 0.22], [197, 0.12]]) this.tone(f, 3.2, { vol: v }); }
    else if (name === 'clunk') { this.noise(0.22, 110, 0.9); this.noise(0.12, 900, 0.18, t + 0.03); this.tone(70, 0.2, { to: 40, vol: 0.3 }); }
    else if (name === 'pop') { this.noise(0.12, 1800, 0.8); this.noise(1.1, 3800, 0.12, t + 0.1); }
    else if (name === 'thunder') { this.noise(2.4, 90, 0.9); this.noise(1.4, 190, 0.5, t + 0.25); this.noise(2, 60, 0.7, t + 0.7); }
    else if (name === 'kentongan') for (let i = 0; i < 10; i++) { const at = t + i * 0.19 - (i > 5 ? (i - 5) * 0.035 : 0); this.tone(430, 0.09, { at, vol: 0.3, to: 300, type: 'triangle' }); this.noise(0.04, 900, 0.3, at); }
    else if (name === 'rev') { this.tone(70, 0.9, { type: 'sawtooth', to: 190, vol: 0.12 }); this.tone(96, 0.9, { type: 'sawtooth', to: 240, vol: 0.08, at: t + 0.15 }); }
    else if (name === 'warning') seq([220, 233, 220, 233], 0.22, { type: 'sawtooth', vol: 0.1, dur: 0.2 });
    // Suara benturan menurut bahan.
    else if (name === 'besi') { this.tone(620 * rate, 0.35, { vol: 0.16 * k, type: 'triangle' }); this.tone(1470 * rate, 0.2, { vol: 0.07 * k }); this.noise(0.05, 2600, 0.3 * k); }
    else if (name === 'kayu') { this.tone(190 * rate, 0.1, { vol: 0.25 * k, to: 110, type: 'triangle' }); this.noise(0.08, 600, 0.5 * k); }
    else if (name === 'plastik') { this.noise(0.07, 1500 * rate, 0.5 * k); this.tone(330 * rate, 0.07, { vol: 0.08 * k, type: 'square' }); }
    else if (name === 'botol') for (let i = 0; i < 4; i++) this.tone(1900 + Math.random() * 1500, 0.08, { vol: 0.09 * k, at: t + i * 0.035 });
    else if (name === 'karet') this.tone(120 * rate, 0.14, { vol: 0.35 * k, to: 70 });
    else if (name === 'karung') this.noise(0.14, 220, 0.6 * k);
    else if (name === 'tembok') { this.noise(0.25, 130, 0.9 * k); this.noise(0.1, 1100, 0.2 * k, t + 0.02); }
    else if (name === 'badan') { this.noise(0.2, 300, 0.8 * k); this.tone(150, 0.25, { vol: 0.2 * k, to: 80, type: 'sawtooth' }); }
    else if (name === 'tanah' || name === 'batu' || name === 'hewan') this.noise(0.2, name === 'batu' ? 400 : 150, 0.7 * k);
    else if (name === 'screech') this.noise(0.12, 2400 + Math.random() * 500, 0.07 * k);
    else if (name === 'boom') { this.noise(0.7, 240, 0.7); this.noise(0.5, 3200, 0.1, t + 0.12); }
  }
}
