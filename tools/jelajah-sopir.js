// Sopir otomatis untuk uji coba di server pengembangan (tidak ikut build).
// Di konsol browser: const s = await import('/tools/jelajah-sopir.js')
const g = () => window.jelajah;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function tekan(...codes) {
  const { input } = g();
  input.held.clear();
  for (const c of codes) input.held.add(c);
}

export function sekali(code) {
  g().input.pressed.add(code);
}

export function langkah(dt = 0.05) {
  g().step(dt);
  g().input.endFrame();
}

export function keKiri(points, geser) {
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    return [p[0] + (dz / len) * geser, p[1] - (dx / len) * geser];
  });
}

export function buatSopir(rute, { gas = true, geser = 1.1 } = {}) {
  const points = keKiri(rute, geser);
  let at = 0;
  return {
    sisa: () => points.length - at,
    // Tombol yang ditekan pada langkah ini, mengikuti titik rute di depan.
    kemudi(boost = false) {
      const { pl } = g();
      const lihat = Math.max(7, Math.abs(pl.v) * 0.7);
      while (at < points.length - 1 && Math.hypot(points[at][0] - pl.x, points[at][1] - pl.z) < lihat) at++;
      // Titik rute bisa berjauhan, jadi bidik titik pada ruas di jarak pandang.
      const a = points[Math.max(0, at - 1)], b = points[at];
      const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(1, ((pl.x - a[0]) * dx + (pl.z - a[1]) * dz) / (len * len) + lihat / len));
      const diff = wrap(Math.atan2(a[0] + dx * t - pl.x, a[1] + dz * t - pl.z) - pl.yaw);
      const keys = [];
      if (diff > 0.04) keys.push('KeyA');
      if (diff < -0.04) keys.push('KeyD');
      // Rem sebelum tikungan tajam di depan.
      let tajam = Math.abs(diff);
      const c = points[at + 1];
      if (c && Math.hypot(b[0] - pl.x, b[1] - pl.z) < 8 + (pl.v * pl.v) / 9) tajam = Math.max(tajam, Math.abs(wrap(Math.atan2(c[0] - b[0], c[1] - b[1]) - Math.atan2(dx, dz))));
      const batas = tajam > 1.1 ? 4 : tajam > 0.6 ? 7 : tajam > 0.3 ? 12 : 40;
      if (pl.v > batas + 1) keys.push('KeyS');
      else if (gas && pl.v < batas) keys.push('KeyW');
      if (boost) keys.push('ShiftLeft');
      return keys;
    },
  };
}
