// Memutar rekaman dialog dan memberi tahu seberapa keras suaranya (untuk gerak mulut).
import { voiceKey } from './voicekey.js';

export class Voice {
  constructor(audio) {
    this.audio = audio;
    this.enabled = true;
    this.cache = new Map();
    this.token = 0;
    this.who = null;
    this.source = null;
    this.samples = new Uint8Array(256);
  }

  get speaking() {
    return !!this.source;
  }

  setEnabled(on) {
    this.enabled = on;
    if (!on) this.stop();
  }

  async buffer(key) {
    if (!this.cache.has(key)) {
      const promise = fetch(`./voice/${key}.m4a`)
        .then((r) => { if (!r.ok) throw new Error(`suara ${r.status}`); return r.arrayBuffer(); })
        .then((data) => new Promise((ok, fail) => {
          // Kalimat tanpa rekaman jatuh ke sini; janji bawaan decodeAudioData ikut ditangkap.
          this.audio.ctx.decodeAudioData(data, ok, fail)?.catch(() => {});
        }))
        .catch(() => { this.cache.delete(key); return null; });
      this.cache.set(key, promise);
      // Simpan secukupnya saja supaya hemat memori.
      if (this.cache.size > 40) this.cache.delete(this.cache.keys().next().value);
    }
    return this.cache.get(key);
  }

  // Mengembalikan { duration, ended } atau null kalau tidak ada suara.
  async say(who, text) {
    this.stop();
    const ctx = this.audio.ctx;
    if (!ctx || !this.enabled) return null;
    const mine = this.token;
    const buffer = await this.buffer(voiceKey(who, text));
    if (!buffer || mine !== this.token) return null;
    if (!this.out) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 256;
      this.out = ctx.createGain();
      this.out.gain.value = 1.15;
      this.out.connect(this.analyser);
      this.analyser.connect(this.audio.master);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(this.out);
    const ended = new Promise((resolve) => {
      source.onended = () => {
        if (this.source === source) {
          this.source = null;
          this.who = null;
          this.audio.duck(false);
        }
        resolve(mine === this.token);
      };
    });
    this.source = source;
    this.who = who;
    this.audio.duck(true);
    source.start();
    return { duration: buffer.duration, ended };
  }

  stop() {
    this.token++;
    if (!this.source) return;
    const s = this.source;
    this.source = null;
    this.who = null;
    this.audio.duck(false);
    s.stop();
  }

  level() {
    if (!this.source) return 0;
    this.analyser.getByteTimeDomainData(this.samples);
    let sum = 0;
    for (const v of this.samples) sum += (v - 128) ** 2;
    return Math.min(1, Math.sqrt(sum / this.samples.length) / 30);
  }
}
