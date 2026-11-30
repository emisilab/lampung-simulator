// Bentuk ombak, dipakai shader laut dan perahu supaya keduanya sama persis.
export const SEA_LEVEL = -0.1;
export const waveHeight = (x, z, t) => SEA_LEVEL + Math.sin(x * 0.09 + t * 1.3) * 0.18 + Math.cos(z * 0.12 + t * 1.05) * 0.16;
