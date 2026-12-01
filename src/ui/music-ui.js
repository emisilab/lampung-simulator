// Panel pemilih musik kendaraan (termasuk Remix Lampung) + info lokasi hajatan hari ini.
import { VEHICLE_TRACKS, trackById, playerDeckTitle } from '../core/music.js';
import { h } from './ui.js';

export function buildMusicPicker({ state, player, hajatans = [], onSelect, onToggleMusic, onNavHajatan }) {
  const wrap = h('div', { class: 'music-picker' });
  const riding = player.mode !== 'foot';
  const deckTitle = playerDeckTitle(player.mode, player.spec);

  const render = () => {
    const curId = state.settings.rideMusic;
    const cur = trackById(curId);
    const muted = !state.settings.music;

    const head = h('div', { class: 'music-head' },
      h('div', {},
        h('b', {}, riding ? `${deckTitle} · ${cur.name}` : `Pilihan Saat Berkendara · ${cur.name}`),
        h('small', {}, riding
          ? 'Diputar langsung saat naik motor, mobil, angkot, bus, truk, sepeda, atau perahu. Tekan X di jalan untuk ganti cepat.'
          : 'Pilih lagu favoritmu di sini — otomatis langsung diputar begitu kamu naik motor atau kendaraan lain.'),
      ),
      h('button', {
        type: 'button',
        class: muted ? 'big' : '',
        onclick: () => {
          onToggleMusic(!state.settings.music);
          render();
        },
      }, muted ? 'Nyalakan Musik Global' : 'Musik Global: Hidup'),
    );

    const list = h('div', { class: 'track-grid' },
      VEHICLE_TRACKS.map((t, i) => {
        const active = t.id === curId;
        const playing = active && riding && !muted && t.id !== 'mati';
        return h('button', {
          type: 'button',
          class: `track-card${active ? ' active' : ''}${t.id === 'remix_lampung' ? ' featured' : ''}`,
          onclick: () => {
            onSelect(t.id);
            render();
          },
        },
          h('div', { class: 'track-top' },
            h('span', { class: 'track-num' }, String(i + 1)),
            h('b', {}, t.name),
            h('em', { class: 'track-tag' }, playing ? 'Diputar' : active ? 'Terpilih' : t.tag),
          ),
          h('p', {}, t.subtitle),
        );
      }),
    );

    const hajatanSection = hajatans.length > 0 && h('div', { class: 'hajatan-box' },
      h('div', { class: 'hajatan-box-head' },
        h('b', {}, `Hajatan Hari Ini (Hari ke-${(state.day || 0) + 1})`),
        h('small', {}, hajatans[0]?.musicActive
          ? 'Sound system Remix Lampung aktif pukul 06.45–23.00. Mampir untuk makan prasmanan & joget!'
          : 'Saat ini larut malam, sound system sedang istirahat hingga pukul 06.45.'),
      ),
      h('div', { class: 'hajatan-list' },
        hajatans.map((hj) => h('div', { class: 'hajatan-item' },
          h('div', {},
            h('b', {}, `${hj.label}`),
            h('small', {}, `${hj.title} · ${hj.family}`),
          ),
          onNavHajatan && h('button', {
            type: 'button',
            onclick: () => onNavHajatan(hj),
          }, 'Pasang Rute'),
        )),
      ),
    );

    wrap.replaceChildren(...[head, list, hajatanSection].filter(Boolean));
  };

  render();
  return {
    node: wrap,
    pickIndex: (idx) => {
      const t = VEHICLE_TRACKS[idx];
      if (!t) return false;
      onSelect(t.id);
      render();
      return true;
    },
  };
}
