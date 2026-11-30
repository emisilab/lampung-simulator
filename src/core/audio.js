// Semua suara disintesis di tempat: tidak ada file audio, aplikasi tetap enteng.
// Musiknya terinspirasi gamolan pekhing, alat musik bilah bambu khas Lampung.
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
    this.step = 0;
    this.next = 0;
  }

  // WebKit baru mengizinkan suara setelah ada klik/tombol.
  unlock() {
    if (this.ctx) return this.ctx.resume();
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(ctx.destination);
    this.music = ctx.createGain();
    this.music.gain.value = this.musicOn ? 0.5 : 0;
    this.music.connect(this.master);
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
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(rf).connect(soft).connect(this.rainGain).connect(this.sfx);
    rain.start(0, 0.7);

    this.next = ctx.currentTime + 0.2;
    return ctx.resume();
  }

  setMusic(on) {
    this.musicOn = on;
    this.duck(this.ducked);
  }
  // Musik mengecil saat ada yang bicara.
  duck(on) {
    this.ducked = on;
    if (this.ctx) this.music.gain.setTargetAtTime(this.musicOn ? (on ? 0.12 : 0.5) : 0, this.ctx.currentTime, 0.15);
  }
  setSfx(on) {
    this.sfxOn = on;
    if (this.ctx) this.sfx.gain.value = on ? 1 : 0;
  }

  tone(freq, dur, { type = 'sine', vol = 0.2, at = 0, to = null, out = this.sfx } = {}) {
    if (!this.ctx) return;
    const t = at || this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise(dur, freq, vol, at = 0, out = this.sfx) {
    if (!this.ctx) return;
    const t = at || this.ctx.currentTime;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random());
    s.stop(t + dur + 0.05);
  }

  bamboo(freq, at, vol) {
    const out = this.music;
    this.tone(freq, 0.55, { at, vol, out });
    this.tone(freq * 3.01, 0.12, { at, vol: vol * 0.3, out });
    this.tone(freq * 6.2, 0.05, { at, vol: vol * 0.12, out });
  }

  tickMusic(festive) {
    if (!this.ctx || !this.musicOn) return;
    if (this.next < this.ctx.currentTime) this.next = this.ctx.currentTime + 0.05;
    const beat = festive ? 0.17 : 0.27;
    while (this.next < this.ctx.currentTime + 0.3) {
      const s = this.step++;
      const phrase = PHRASES[[0, 1, 0, 2, 3, 1, 2, 3][Math.floor(s / 16) % 8]];
      const n = phrase[s % 16];
      const rest = Math.floor(s / 128) % 3 === 2; // jeda sesekali supaya tidak bosan
      if (n !== null && !rest) this.bamboo(SCALE[n], this.next, 0.17);
      if (s % 8 === 0) this.bamboo(SCALE[s % 32 < 16 ? 0 : 3] / 2, this.next, 0.15);
      if (s % 4 === 0) this.tone(105, 0.16, { at: this.next, vol: 0.12, to: 55, out: this.music });
      if (s % 4 === 2 && (festive || !rest)) this.noise(0.05, 2200, 0.05, this.next, this.music);
      if (festive && s % 2 === 1) this.noise(0.03, 5000, 0.07, this.next, this.music);
      this.next += beat;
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

  rain(level) {
    if (this.ctx) this.rainGain.gain.setTargetAtTime(level * 0.16, this.ctx.currentTime, 0.3);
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
    else if (name === 'whistle') seq([2300, 2300], 0.2, { vol: 0.1, dur: 0.16 });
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
    else if (name === 'tanah' || name === 'batu' || name === 'hewan') this.noise(0.2, name === 'batu' ? 400 : 150, 0.7 * k)
    else if (name === 'screech') this.noise(0.12, 2400 + Math.random() * 500, 0.07 * k);
    else if (name === 'boom') { this.noise(0.7, 240, 0.7); this.noise(0.5, 3200, 0.1, t + 0.12); }
  }
}
