// Menu jeda Jelajah 1:1 (Esc): grafis, suara, tingkat kesulitan, begal, dan jalan pintas ke Pustaka, studio, serta bantuan.
import { h } from '../ui/ui.js';
import { buildPustaka } from '../ui/pustaka.js';
import { DIFFICULTY } from '../game/modes.js';
import { KUALITAS, tingkat } from './aturan.js';
import './jeda.css';

export class Jeda {
  constructor(game, ui, { terapkan, bukaStudio, bukaBantuan }) {
    this.game = game;
    this.ui = ui;
    this.terapkan = terapkan;
    this.bukaStudio = bukaStudio;
    this.bukaBantuan = bukaBantuan;
  }

  get settings() {
    return this.game.state.settings;
  }

  pilihan(label, kunci, daftar) {
    const s = this.settings;
    const tombol = daftar.map(([nilai, nama]) =>
      h('button', {
        type: 'button', 'data-value': String(nilai),
        onclick: () => {
          s[kunci] = nilai;
          segar();
          this.terapkan();
          this.game.save();
        },
      }, nama));
    const segar = () => tombol.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === String(s[kunci]))));
    segar();
    return h('div', { class: 'mode-row' }, h('span', {}, label), h('div', { class: 'seg', role: 'group', 'aria-label': label }, tombol));
  }

  pustaka() {
    const { game, ui } = this;
    const node = buildPustaka({
      state: { visited: [], quizSolved: game.state.quizSolved || [], settings: this.settings },
      onQuizReward: (q) => {
        const sudah = (game.state.quizSolved ||= []);
        if (sudah.includes(q.id)) return;
        sudah.push(q.id);
        game.state.uang += 2000;
        game.audio.play('coin');
        ui.toast('Kuis Pustaka Lampung benar: +Rp2.000', 'good');
        game.save();
      },
    });
    ui.open(ui.panel('Pustaka Lampung — Knowledge Base', node, { wide: true }), { onKey: (c) => (c === 'Escape' || c === 'KeyL') && ui.close() });
  }

  buka() {
    const { game, ui } = this;
    const s = this.settings;
    const catatan = h('p', { class: 'mode-note' });
    const segarCatatan = () => (catatan.textContent = tingkat(s).desc);
    segarCatatan();
    const hidup = [[true, 'Hidup'], [false, 'Mati']];
    const modes = h('div', { class: 'modes' },
      this.pilihan('Grafis', 'kualitas', Object.entries(KUALITAS).map(([k, v]) => [k, v.nama])),
      this.pilihan('Tingkat', 'level', Object.entries(DIFFICULTY).map(([k, v]) => [k, v.name])),
      this.pilihan('Begal', 'begal', [[true, 'Ada'], [false, 'Dimatikan']]),
      this.pilihan('Musik', 'music', hidup),
      this.pilihan('Suara', 'sfx', hidup),
      this.pilihan('Dialog', 'voice', hidup),
      catatan);
    modes.addEventListener('click', segarCatatan);
    ui.open(ui.panel('Jeda', h('div', { class: 'menu' },
      h('button', { class: 'big', onclick: () => ui.close() }, 'Lanjut main'),
      modes,
      h('small', {}, 'Grafis "Otomatis" menurunkan ketajaman gambar sendiri kalau permainan terasa berat.'),
      h('button', { onclick: () => this.bukaStudio() }, 'Kustomisasi Karakter & Si Jalu (C)'),
      h('button', { onclick: () => this.pustaka() }, 'Pustaka Lampung (L)'),
      h('button', { onclick: () => this.bukaBantuan() }, 'Aturan main (H)'),
      h('button', { onclick: () => { game.save(); location.href = './'; } }, 'Simpan dan ke menu utama'))),
    { onKey: (c) => c === 'Escape' && ui.close() });
  }
}
