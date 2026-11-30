// Merekam semua dialog dengan suara Indonesia bawaan macOS (Damayanti),
// lalu membedakan karakter lewat tinggi nada dan tempo. Jalankan: npm run voices
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdirSync, readdirSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir, cpus } from 'node:os';
import { join } from 'node:path';
import { spokenLines } from '../src/game/script.js';
import { voiceKey } from '../src/core/voicekey.js';

const run = promisify(execFile);
const OUT = new URL('../public/voice/', import.meta.url).pathname;

// [tinggi nada, tempo]. Nada < 1 terdengar lebih berat.
const CAST = {
  Kamu: [0.84, 1.07], Tamong: [0.72, 0.9], 'Bu Ratna': [1.02, 1.04], 'Bi Sari': [0.93, 1.0], 'Atu Melia': [1.1, 0.99],
  'Mas Jagawana': [0.81, 1.02], 'Pakde Warno': [0.74, 0.97], 'Wak Bahri': [0.7, 0.92], 'Bang Ombak': [0.87, 1.12],
  'Bang Udin': [0.79, 1.04], 'Pak Herman': [0.76, 0.95], Warga: [0.8, 1.03], 'Warga Ibu': [0.97, 1.03], 'Warga Anak': [1.3, 1.08], 'Warga Sepuh': [0.66, 0.86],
  'Penjaga Warung': [0.95, 1.06], 'Bang Parkir': [0.83, 1.15], Pantun: [0.74, 0.86], 'Tukang Tambal': [0.77, 1.05],
  'Ketua Ronda': [0.71, 0.99], 'Penjual Bensin': [0.99, 1.07], 'Petugas SPBU': [1.05, 1.1], Pencerita: [0.88, 0.92], 'Orang Asing': [0.78, 1.14],
};

// Perbaiki pelafalan singkatan dan istilah.
const say = (text) => text
  .replace(/Rp\s?2\.000/g, 'dua ribu rupiah').replace(/\bOTW\b/g, 'o te we').replace(/\bHP\b/g, 'ha pe')
  .replace(/\bRT\b/g, 'er te').replace(/\bSNI\b/g, 'es en i').replace(/"/g, '').replace(/\n/g, ' ').replace(/\.\.\./g, ', ');

mkdirSync(OUT, { recursive: true });
const jobs = spokenLines().map(([who, text]) => {
  if (!CAST[who]) throw new Error(`Belum ada profil suara untuk ${who}`);
  return { who, text, key: voiceKey(who, text) };
});

const keep = new Set(jobs.map((j) => `${j.key}.m4a`));
for (const f of readdirSync(OUT)) if (f.endsWith('.m4a') && !keep.has(f)) rmSync(join(OUT, f));

const todo = jobs.filter((j) => process.argv.includes('--semua') || !existsSync(join(OUT, `${j.key}.m4a`)));
let next = 0;
await Promise.all(Array.from({ length: Math.max(2, cpus().length - 2) }, async () => {
  while (next < todo.length) {
    const { who, text, key } = todo[next++];
    const [pitch, tempo] = CAST[who];
    const raw = join(tmpdir(), `lps-${key}.aiff`);
    await run('say', ['-v', 'Damayanti', '-o', raw, '--', say(text)]);
    const filter = [
      'aresample=22050', `asetrate=${Math.round(22050 * pitch)}`, 'aresample=22050', `atempo=${(tempo / pitch).toFixed(4)}`,
      'highpass=f=70', 'loudnorm=I=-17:TP=-2', 'aresample=22050',
    ].join(',');
    await run('ffmpeg', ['-y', '-loglevel', 'error', '-i', raw, '-af', filter, '-ac', '1', '-c:a', 'aac', '-b:a', '40k', join(OUT, `${key}.m4a`)]);
    rmSync(raw);
  }
}));
writeFileSync(join(OUT, 'index.json'), JSON.stringify(jobs.map((j) => j.key)));
console.log(`${jobs.length} kalimat, ${todo.length} baru direkam`);
