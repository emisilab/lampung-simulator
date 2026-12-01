// Musik kendaraan dan berteduh dari hujan, dipakai mode cerita (Game) dan Jelajah 1:1.
// Pemakai menyediakan: state (hour, settings), audio, ui, player, weather, hajatan, persist(),
// nearbyShelterBuildings(pos, radius), dan world.shops.
import { h } from '../ui/ui.js';
import { sit } from '../world/models.js';
import { nextTrackId, trackById, normalizeRideMusic, normalizeMusicSource, parseMusicUrl } from '../core/music.js';
import { isRaining, findShelterAt, nearestShelterInfo, stepPlayerWetness } from './shelter-rules.js';
import { compass, distanceWords } from './npc-rules.js';

// Penanda "kehujanan / berteduh" di layar. Mengembalikan fungsi yang dipanggil tiap frame.
export function buildTeduhHud(el, onClick) {
  const teks = h('span');
  const tombol = h('button', { type: 'button', onclick: (e) => { e.stopPropagation(); onClick(); } });
  el.replaceChildren(teks, tombol);
  return ({ player, rain, shelter, sitting, hidden = false }) => {
    el.hidden = hidden || !(isRaining(rain) || sitting);
    if (el.hidden) return;
    el.className = shelter ? 'safe' : '';
    const pesan = shelter
      ? (sitting ? `☂ Duduk berteduh · ${shelter.name}` : `☂ Berteduh · ${shelter.name}`)
      : (player.mode === 'motor' && player.spec.twoWheel && rain > 0.35 ? '☔ Hujan · Pakai ponco (cari atap)' : '☔ Kehujanan · Cari tempat neduh');
    const label = shelter ? 'U Neduh' : 'U Cari Atap';
    if (teks.textContent !== pesan) teks.textContent = pesan;
    if (tombol.textContent !== label) tombol.textContent = label;
  };
}

export const musikAksi = {
  setRideMusic(id, { silent = false } = {}) {
    const clean = normalizeRideMusic(id);
    this.state.settings.rideMusic = clean;
    if (clean !== 'mati' && !this.state.settings.music) {
      this.state.settings.music = true;
      this.audio.setMusic(true);
    }
    this.audio.setRideMusic(clean);
    this.persist();
    if (!silent) {
      const t = trackById(clean);
      const suffix = this.player.mode === 'foot' && clean !== 'mati' ? ' (otomatis diputar saat naik kendaraan)' : '';
      this.ui.toast(`♪ Musik kendaraan: ${t.name}${suffix}`, clean === 'mati' ? '' : 'good');
    }
  },

  cycleRideMusic(dir = 1) {
    const next = nextTrackId(this.state.settings.rideMusic, dir);
    this.setRideMusic(next);
  },

  setMusicSource(src) {
    const clean = normalizeMusicSource(src);
    this.state.settings.musicSource = clean;
    this.audio.setMusicSource(clean);
    this.persist();
    this.ui.toast(clean === 'online' ? 'Sumber musik: Online asli (YouTube / Radio Live).' : 'Sumber musik: Offline (sintesis bawaan).', 'good');
  },

  setCustomMusicUrl(url) {
    const parsed = parseMusicUrl(url);
    if (!parsed) return false;
    this.state.settings.customMusicUrl = String(url).trim();
    this.state.settings.musicSource = 'online';
    this.state.settings.rideMusic = 'kustom';
    if (!this.state.settings.music) {
      this.state.settings.music = true;
      this.audio.setMusic(true);
    }
    this.audio.setMusicSource('online');
    this.audio.setCustomMusicUrl(this.state.settings.customMusicUrl);
    this.audio.setRideMusic('kustom');
    this.persist();
    this.ui.toast('♪ Memutar tautan musik pilihanmu!', 'good');
    return true;
  },

  onBoardVehicle() {
    if (this.musicTipShown) return;
    this.musicTipShown = true;
    const t = trackById(this.state.settings.rideMusic);
    this.ui.toast(`♪ Musik kendaraan: ${t.name}. Tekan V untuk pilih lagu (Remix Lampung online / link sendiri) atau X untuk ganti cepat.`, 'fact');
  },
};

export const teduhAksi = {
  updateShelter(dt) {
    const pl = this.player;
    const rain = pl.rain || 0;
    const raining = isRaining(rain);
    const closedVehicleName = pl.mode === 'motor' && pl.spec?.closed ? pl.spec.name : null;
    const prev = this.shelter;
    this.shelter = findShelterAt(pl.pos, {
      buildings: this.nearbyShelterBuildings(pl.pos, 1),
      shops: this.world.shops || [],
      hajatans: this.hajatan?.venues || [],
      indoors: pl.indoors,
      closedVehicleName,
    });
    const hasPoncho = pl.mode === 'motor' && pl.spec?.twoWheel && rain > 0.35 && !this.shelter;
    this.playerWetness = stepPlayerWetness(this.playerWetness, dt, { rain, sheltered: !!this.shelter, hasPoncho });

    if (raining && !this.rainTipShown && !this.ui.busy) {
      this.rainTipShown = true;
      this.ui.toast(
        this.shelter
          ? `Hujan turun! Untung kamu sedang berteduh di ${this.shelter.name}. Tekan U untuk duduk santai / tunggu reda.`
          : 'Hujan turun! Warga pada neduh — cari warung, saung, pos ronda, SPBU, atau tenda hajatan, lalu tekan U untuk berteduh.',
        'fact',
      );
    }
    if (!raining) {
      this.rainTipShown = false;
      this.shelteringSit = false;
    }
    if (raining && this.shelter && !prev && !this.ui.busy && !closedVehicleName) {
      this.ui.toast(`☂ Berteduh di ${this.shelter.name}. Tekan U untuk duduk santai atau tunggu hujan reda.`, 'good');
    }

    // Jika pemain sedang duduk santai berteduh, hentikan bila bergerak, naik kendaraan, atau keluar atap.
    if (this.shelteringSit) {
      if (pl.mode !== 'foot' || Math.abs(pl.speed) > 0.45 || !this.shelter) {
        this.shelteringSit = false;
      } else {
        sit(pl.model);
        pl.model.position.y = pl.pos.y - 0.25;
      }
    }
  },

  waitForRainClear() {
    if (!this.weather) return;
    this.weather.clearRain();
    if (this.state.settings.weather === 'hujan' || this.state.settings.weather === 'gerimis') {
      this.state.settings.weather = 'otomatis';
    }
    this.state.hour = (this.state.hour + 0.55) % 24;
    this.playerWetness = 0;
    this.shelteringSit = false;
    this.player.boost = Math.max(this.player.boost, 25);
    this.audio.play('ok');
    this.persist();
    this.ui.close();
    this.ui.banner('Hujan Sudah Reda', 'Udara sejuk habis hujan · siap lanjut keliling Lampung');
    this.ui.toast('Selesai berteduh! Badan kering dan segar (+tenaga 25 detik).', 'good');
  },

  openShelterMenu() {
    const pl = this.player;
    const rain = pl.rain || 0;
    const raining = isRaining(rain);
    if (!this.shelter) {
      const near = nearestShelterInfo(pl.pos, {
        buildings: this.nearbyShelterBuildings(pl.pos, 4),
        shops: this.world.shops || [],
        hajatans: this.hajatan?.venues || [],
      }, 260);
      if (near) {
        const dir = compass(near.x - pl.pos.x, near.z - pl.pos.z);
        const distTxt = distanceWords(near.dist);
        this.ui.toast(
          raining
            ? `Kamu masih kehujanan! Tempat neduh terdekat: ${near.name} (${distTxt} ke arah ${dir}).`
            : `Tempat berteduh terdekat: ${near.name} (${distTxt} ke arah ${dir}).`,
          'fact',
        );
      } else {
        this.ui.toast('Belum ada bangunan berteduh di dekat sini. Cari warung, saung, SPBU, atau kampung terdekat.');
      }
      return;
    }

    const sh = this.shelter;
    const body = h('div', { class: 'shelter-panel' },
      h('p', { class: 'shelter-loc' }, `☂ ${sh.name}`),
      h('p', {}, raining
        ? (this.playerWetness > 0.35
          ? 'Lumayan basah kena hujan tadi. Enaknya duduk neduh sebentar sambil dengar rintik hujan di atap dan warga sekitar ngobrol.'
          : 'Di bawah atap sini aman dari hujan. Warga sekitar juga ikut neduh sambil nunggu reda.')
        : 'Cuaca sedang tidak hujan, tapi kamu tetap boleh duduk istirahat sebentar di sini.'),
      h('div', { class: 'menu' },
        pl.mode === 'foot' && h('button', {
          type: 'button',
          class: !raining ? 'big' : '',
          onclick: () => {
            this.shelteringSit = !this.shelteringSit;
            this.ui.close();
            this.ui.toast(this.shelteringSit ? `Duduk santai berteduh di ${sh.name}. Gerak (WASD) untuk berdiri lagi.` : 'Berdiri lagi, siap jalan.');
          },
        }, this.shelteringSit ? 'Berdiri lagi' : 'Duduk santai berteduh di sini'),
        raining && h('button', {
          type: 'button',
          class: 'big',
          onclick: () => this.waitForRainClear(),
        }, 'Tunggu sampai hujan reda (+30 menit)'),
        h('button', { type: 'button', onclick: () => this.ui.close() }, 'Lanjut jalan'),
      ),
    );
    this.ui.open(this.ui.panel(raining ? 'Berteduh dari Hujan' : 'Istirahat di Bawah Atap', body), {
      onKey: (c) => ['Escape', 'KeyU', 'KeyE'].includes(c) && this.ui.close(),
    });
  },
};
