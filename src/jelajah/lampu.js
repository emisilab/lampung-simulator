// Lampu lalu lintas yang berjalan: mengganti warna lensa, mengatur laju kendaraan lain, dan menilai pemain.
import { fase, hadang, lajuLampu } from './lampu-aturan.js';
import { clampRep } from '../game/vehicle-rules.js';

const DENDA = 15000;

export class Lampu {
  constructor(game) {
    this.game = game;
    this.t = 0;
    this.jeda = 0;
    this.jarakPemain = new Map(); // simpang -> jarak pemain ke garis henti pada langkah sebelumnya
    this.hukuman = 0;
  }

  warna(S, sumbu) {
    return fase(this.t, S.benih).warna[sumbu];
  }

  update(dt) {
    this.t += dt;
    this.hukuman -= dt;
    if ((this.jeda -= dt) <= 0) {
      this.jeda = 0.2;
      for (const chunk of this.game.dunia.chunks.values()) {
        const lensa = chunk.lensa;
        if (lensa) lensa.daftar.forEach((l, n) => lensa.atur(n, this.warna(l.S, l.sumbu)));
      }
    }
    this.periksaPemain();
  }

  // Laju terbesar yang boleh dipakai kendaraan di (x, z) yang menghadap yaw h, agar berhenti di garis bila merah.
  batas(x, z, h, halfL, laju) {
    let hasil = laju;
    for (const S of this.game.dunia.simpangDekat(x, z, 48)) {
      const d = hadang(S, x, z, h);
      if (d) hasil = Math.min(hasil, lajuLampu(laju, d.jarak - halfL, this.warna(S, d.sumbu)));
    }
    return hasil;
  }

  // Lampu terdekat di depan pemain: { warna, jarak, sisa } untuk keterangan di layar.
  didepan() {
    const { pl, dunia } = this.game;
    let dekat = null;
    for (const S of dunia.simpangDekat(pl.x, pl.z, 60)) {
      const d = hadang(S, pl.x, pl.z, pl.yaw);
      if (!d || d.jarak < -1 || (dekat && d.jarak >= dekat.jarak)) continue;
      dekat = { jarak: d.jarak, warna: this.warna(S, d.sumbu), S, sumbu: d.sumbu };
    }
    return dekat;
  }

  // Menerobos lampu merah dengan kendaraan: ditegur dan didenda.
  periksaPemain() {
    const { pl, dunia, state, hud, audio } = this.game;
    if (pl.jalanKaki || pl.perahu) return this.jarakPemain.clear();
    const ada = new Set();
    for (const S of dunia.simpangDekat(pl.x, pl.z, 40)) {
      const d = hadang(S, pl.x, pl.z, pl.yaw);
      if (!d) continue;
      ada.add(S.key);
      const sebelum = this.jarakPemain.get(S.key);
      this.jarakPemain.set(S.key, d.jarak);
      if (sebelum === undefined || sebelum <= 0 || d.jarak > 0 || pl.v < 2 || this.hukuman > 0) continue;
      if (this.warna(S, d.sumbu) !== 'merah') continue;
      this.hukuman = 8;
      const denda = Math.min(state.uang ?? 0, DENDA);
      state.uang -= denda;
      state.rep = clampRep((state.rep ?? 50) - 2);
      audio?.play?.('horn');
      hud.toast(denda ? `Menerobos lampu merah! Ditilang, denda Rp${denda.toLocaleString('id-ID')}.` : 'Menerobos lampu merah! Untung kamu ditegur saja.', 'bad');
    }
    for (const key of this.jarakPemain.keys()) if (!ada.has(key)) this.jarakPemain.delete(key);
  }
}
