// Tekstur dibuat di kanvas saat game dibuka: tidak menambah ukuran aplikasi.
import * as THREE from 'three';
import { rng } from '../core/math.js';

function canvasTexture(size, paint, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size, rng(size + repeat));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function speckle(g, size, rand, count, tones, min, max) {
  for (let i = 0; i < count; i++) {
    const v = tones[Math.floor(rand() * tones.length)];
    g.fillStyle = v;
    const r = min + rand() * (max - min);
    g.fillRect(rand() * size, rand() * size, r, r * (0.5 + rand()));
  }
}

// Dikalikan dengan warna tanah: rumput, kerikil, dan bercak.
export const groundTexture = () => canvasTexture(256, (g, s, rand) => {
  g.fillStyle = '#e4e4e4';
  g.fillRect(0, 0, s, s);
  speckle(g, s, rand, 2600, ['#cfcfcf', '#f6f6f6', '#bdbdbd', '#ffffff', '#d8d8d8'], 1, 4);
  g.lineWidth = 1;
  for (let i = 0; i < 900; i++) {
    const x = rand() * s, y = rand() * s;
    g.strokeStyle = rand() < 0.5 ? '#b4b4b4' : '#ffffff';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rand() - 0.5) * 4, y - 3 - rand() * 4);
    g.stroke();
  }
});

export const asphaltTexture = () => canvasTexture(256, (g, s, rand) => {
  g.fillStyle = '#d9d9d9';
  g.fillRect(0, 0, s, s);
  speckle(g, s, rand, 5200, ['#b9b9b9', '#ffffff', '#a8a8a8', '#eeeeee', '#c9c9c9'], 1, 3);
  g.strokeStyle = 'rgba(70,70,70,.55)';
  g.lineWidth = 1.2;
  for (let i = 0; i < 9; i++) {
    let x = rand() * s, y = rand() * s;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) g.lineTo((x += (rand() - 0.5) * 26), (y += (rand() - 0.3) * 20));
    g.stroke();
  }
});

export const dirtTexture = () => canvasTexture(128, (g, s, rand) => {
  g.fillStyle = '#dddddd';
  g.fillRect(0, 0, s, s);
  speckle(g, s, rand, 1100, ['#b5b5b5', '#ffffff', '#9d9d9d', '#c8c8c8'], 1, 5);
});
