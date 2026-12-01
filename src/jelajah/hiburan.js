// Musik kendaraan, berteduh dari hujan, dan hajatan: fitur mode cerita yang dipasang di peta 1:1.
// Kelas ini sekaligus menjadi "permainan" yang dibaca aksi bersama dan kelas Hajatan.
import { musikAksi, teduhAksi, buildTeduhHud } from '../game/aksi-bersama.js';
import { load, freshState } from '../game/state.js';
import { normalizeRideMusic, normalizeMusicSource, trackById } from '../core/music.js';
import { SHELTER_ZONES, isRaining } from '../game/shelter-rules.js';
import { buildMusicPicker, buildMusicHud } from '../ui/music-ui.js';
import { sit } from '../world/models.js';
import { keadaanCerita } from './usaha.js';
import { HajatanJelajah } from './hajatan.js';

const KUNCI_MUSIK = ['music', 'rideMusic', 'musicSource', 'customMusicUrl'];
const POS_RONDA_PUTAR = Math.PI / 2;
const jarakKm = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`);

// Pengaturan musik awal mengikuti pilihan di mode cerita bila ada.
export function pengaturanMusik(state, storage) {
  const asal = load(storage)?.settings || freshState().settings;
  const s = { ...Object.fromEntries(KUNCI_MUSIK.map((k) => [k, asal[k]])), ...state.settings };
  s.rideMusic = normalizeRideMusic(s.rideMusic);
  s.musicSource = normalizeMusicSource(s.musicSource);
  s.customMusicUrl = typeof s.customMusicUrl === 'string' ? s.customMusicUrl.slice(0, 300) : '';
  s.music = s.music !== false;
  return s;
}

export class Hiburan {
  constructor(game, ui) {
    this.jelajah = game;
    this.modal = ui;
    game.state.settings = pengaturanMusik(game.state);
    game.state.hajatanSeed ||= 100 + Math.floor(Math.random() * 8900);
    this.state = keadaanCerita(game.state);
    this.scene = game.scene;
    this.dunia = game.dunia;
    this.peta = game.peta;
    this.audio = game.audio;
    this.weather = game.weather;
    this.world = {
      blockers: [],
      shops: [],
      addSolids: (kunci, daftar) => game.dunia.tambahan.set(kunci, daftar),
      removeSolids: (kunci) => game.dunia.tambahan.delete(kunci),
    };
    this.life = {
      crowd: {
        say: (a, teks) => {
          const { x, z } = a.mesh.position;
          game.warga.ucap({ x, z }, teks, 2.7);
        },
        clearBubble() {},
      },
    };
    // Pesan dan spanduk memakai tampilan Jelajah, jendela memakai jendela mode cerita.
    this.ui = {
      get busy() {
        return ui.busy;
      },
      toast: (teks, jenis) => game.hud.toast(teks, jenis),
      banner: (judul, teks) => game.hud.banner(judul, teks),
      open: (...a) => ui.open(...a),
      panel: (...a) => ui.panel(...a),
      close: () => ui.close(),
    };
    this.musicTipShown = false;
    this.shelter = null;
    this.playerWetness = 0;
    this.shelteringSit = false;
    this.rainTipShown = false;
    this.panelMusik = false;
    this.rute = null;
    this.waktu = 0;
    this.naik = false;
    this.hudMusik = null;
    this.hudTeduh = null;

    const s = game.state.settings;
    this.audio.setMusic(s.music);
    this.audio.setRideMusic(s.rideMusic);
    this.audio.setMusicSource(s.musicSource);
    this.audio.setCustomMusicUrl(s.customMusicUrl);
    this.hajatan = new HajatanJelajah(this, game);
  }

  get player() {
    return this.jelajah.pelaku.player;
  }

  get rig() {
    return this.jelajah.rig;
  }

  // Pesta penutup punya musik sendiri, jadi sound horeg diam dulu.
  get festival() {
    return !!this.jelajah.cerita.pesta;
  }

  persist() {
    this.jelajah.save();
  }

  // Atap di sekitar posisi: bangunan di petak 1:1 dan pos ronda. radius dalam kotak 64 m seperti mode cerita.
  nearbyShelterBuildings(pos, radius = 2) {
    const jangkau = (radius + 1) * 64, out = [];
    for (const chunk of this.dunia.around(pos.x, pos.z))
      for (const b of chunk.teduh) if (Math.abs(b.x - pos.x) < jangkau && Math.abs(b.z - pos.z) < jangkau) out.push(b);
    for (const d of this.jelajah.jalanan.aktif) {
      if (d.jenis !== 'ronda' || !d.mesh) continue;
      const p = this.jelajah.jalanan.samping(d, d.lebar + 3.2);
      if (Math.abs(p.x - pos.x) < jangkau && Math.abs(p.z - pos.z) < jangkau) out.push({ type: 'poskamling', x: p.x, z: p.z, rot: d.yaw - POS_RONDA_PUTAR });
    }
    return out.filter((b) => SHELTER_ZONES[b.type]);
  }

  waitForRainClear() {
    teduhAksi.waitForRainClear.call(this);
    this.jelajah.state.cuaca = this.weather.mode;
    this.persist();
  }

  // ---------- Per langkah ----------
  update(dt) {
    const { pl, weather, cerita } = this.jelajah, p = this.player;
    this.waktu += dt;
    p.rain = weather.rain;
    this.hajatan.update(dt, this.waktu);
    if (pl.perahu) (this.shelter = null), (this.shelteringSit = false);
    else this.updateShelter(dt);
    const berkendara = p.mode !== 'foot';
    if (berkendara && !this.naik) this.onBoardVehicle();
    this.naik = berkendara;
    this.audio.tickMusic(!!cerita.pesta, this.panelMusik ? 'motor' : p.mode);
  }

  // Dipanggil sesudah pemain digambar: pose duduk atau joget menimpa animasi jalan.
  pose() {
    const p = this.player;
    if (this.shelteringSit) {
      sit(p.model);
      p.model.position.y = p.pos.y - 0.25;
    }
    this.hajatan.posePemain(this.waktu);
  }

  // Pilihan tombol E: mampir hajatan, atau berteduh saat hujan.
  aksiHajatan() {
    return this.hajatan.action();
  }

  aksiTeduh() {
    const p = this.player;
    if (!this.shelter || !isRaining(p.rain) || Math.abs(p.speed) >= 3) return null;
    return ['E', `Berteduh di ${this.shelter.name}`, () => this.openShelterMenu()];
  }

  gantiLagu() {
    this.audio.unlock();
    this.cycleRideMusic(1);
    this.audio.online.kickAll();
  }

  bukaMusik() {
    this.audio.unlock();
    const game = this.jelajah;
    const picker = buildMusicPicker({
      state: { settings: game.state.settings, get day() { return game.state.day; } },
      player: this.player,
      audio: this.audio,
      hajatans: this.hajatan.activeList(),
      onSelect: (id) => {
        this.setRideMusic(id);
        this.audio.play('blip');
      },
      onToggleMusic: (on) => {
        game.state.settings.music = on;
        this.audio.setMusic(on);
        this.persist();
      },
      onToggleSource: (src) => this.setMusicSource(src),
      onSetCustomUrl: (url) => this.setCustomMusicUrl(url),
      onNavHajatan: (hj) => {
        this.tuju(hj.id);
        this.modal.close();
        game.hud.toast(`Rute dipasang menuju hajatan di ${hj.label}. Ikuti garis di peta kecil!`, 'good');
      },
    });
    this.panelMusik = true;
    this.modal.open(this.modal.panel('Musik Kendaraan & Hajatan', picker.node, { wide: true }), {
      onKey: (c) => {
        if (c === 'Escape') return this.modal.close();
        if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
        if (c === 'KeyV') return this.modal.close();
        if (c.startsWith('Digit')) picker.pickIndex(Number(c.slice(5)) - 1);
      },
      onClose: () => {
        this.panelMusik = false;
        picker.dispose();
      },
    });
  }

  get namaMusik() {
    return trackById(this.jelajah.state.settings.rideMusic).name;
  }

  // ---------- Rute menuju hajatan ----------
  tuju(id) {
    this.jelajah.state.tujuanHajatan = id;
    this.rute = null;
    this.persist();
  }

  // Keterangan, penanda, dan garis rute di layar; null kalau tidak sedang menuju hajatan.
  info() {
    const { state, pl, peta } = this.jelajah, id = state.tujuanHajatan;
    if (!id) return null;
    const v = this.hajatan.venues.find((k) => k.id === id);
    if (!v) {
      state.tujuanHajatan = null;
      return null;
    }
    const depan = this.hajatan.entranceOf(v);
    const d = Math.hypot(depan.x - pl.x, depan.z - pl.z);
    if (d < 22) {
      state.tujuanHajatan = null;
      this.jelajah.hud.toast(`Sampai di ${v.theme.title} (${v.family}). Parkir, turun (F), lalu mampir (E).`, 'good');
      return null;
    }
    const r = this.rute;
    if (!r || r.id !== id || (this.waktu - r.dibuat > 4 && Math.hypot(r.x - pl.x, r.z - pl.z) > 60))
      this.rute = { id, dibuat: this.waktu, x: pl.x, z: pl.z, isi: peta.route(pl, depan) };
    return { teks: `HAJATAN · ${v.label} · ${jarakKm(d)} lagi`, tujuan: depan, rute: this.rute.isi };
  }

  // ---------- HUD ----------
  hud() {
    const { audio, state } = this.jelajah;
    this.hudMusik ||= buildMusicHud(document.querySelector('#music-hud'), {
      onPlay: () => (audio.unlock(), audio.online.kickAll()),
      onNext: () => !this.modal.busy && this.gantiLagu(),
      onPick: () => !this.modal.busy && this.bukaMusik(),
    });
    this.hudMusik({ player: this.player, state, audio, hajatan: this.hajatan.nearest, elapsed: this.waktu });
    this.hudTeduh ||= buildTeduhHud(document.querySelector('#shelter-tag'), () => !this.modal.busy && this.openShelterMenu());
    this.hudTeduh({ player: this.player, rain: this.weather.rain, shelter: this.shelter, sitting: this.shelteringSit, hidden: !!this.jelajah.pl.perahu });
  }
}

const { waitForRainClear, ...teduhLain } = teduhAksi;
Object.assign(Hiburan.prototype, musikAksi, teduhLain);
