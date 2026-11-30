// Aturan efek roda, knalpot, dan perlengkapan hujan. Angka murni supaya bisa dites.
const SOIL = new Set(['tanah', 'semak', 'sawah', 'rumput', 'pasir', 'rusak']);

const DUST = { tanah: 1, rusak: 0.45, pasir: 0.7, semak: 0.2, rumput: 0.12, sawah: 0 };

// Apa yang terlempar dari roda: null, atau { kind, rate (butir per detik), color }.
// speed dalam m/s, wet 0..1, dry 0..1 (kemarau lebih berdebu).
export function wheelEffect(surface, wet, speed, dry = 0.5) {
  const pace = Math.abs(speed);
  if (surface === 'air' || (surface === 'sawah' && pace > 1)) return { kind: 'air', rate: Math.min(60, pace * 9), color: 0x9fb6bd };
  if (wet > 0.3) {
    if (pace < 2.5) return null;
    const mud = SOIL.has(surface) && surface !== 'rusak';
    const brown = mud || surface === 'rusak';
    return {
      kind: mud ? 'lumpur' : 'cipratan', rate: Math.min(75, (pace - 2) * (mud ? 5 : 4) * wet),
      color: mud ? 0x6e4023 : brown ? 0x8a7357 : 0xc4d2da,
    };
  }
  const amount = (DUST[surface] || 0) * (0.45 + dry * 0.9) * (1 - wet / 0.3);
  if (amount <= 0.05 || pace < 3) return null;
  return { kind: 'debu', rate: Math.min(45, pace * 3.2 * amount), color: surface === 'pasir' ? 0xd9c49a : surface === 'rusak' ? 0xb7a58c : 0xc2805a };
}

// Asap knalpot: truk dan bus berasap gelap saat digas, sepeda tidak punya knalpot.
export function exhaust(kind, throttle, speed) {
  if (kind === 'sepeda') return null;
  const heavy = kind === 'truk' || kind === 'bus';
  const rate = throttle > 0 ? (heavy ? 16 : 7) * (1 - Math.min(0.7, Math.abs(speed) / 30)) : heavy ? 3 : 1.4;
  return { rate, color: heavy ? 0x4a474a : 0x9c9ea3, alpha: heavy ? 0.42 : 0.22 };
}

// Siapa yang membuka payung: warga di luar rumah saat hujan. Anak-anak malah main hujan,
// petani dan nelayan sudah bercaping.
export const usesUmbrella = (arch, act, rain) => rain > 0.25 && !['anak', 'petani', 'nelayan'].includes(arch) && !['sleep', 'shelter', 'eat', 'rest'].includes(act);
