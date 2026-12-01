// Panel pemilih musik kendaraan (Online asli YouTube/Radio + Link Kustom + Fallback Offline)
// beserta daftar lokasi hajatan hari ini.
import { VEHICLE_TRACKS, trackById, playerDeckTitle, parseMusicUrl } from '../core/music.js';
import { h } from './ui.js';

function statusText(audio, state) {
  if (!state.settings.music) return { text: 'Musik global mati', cls: 'off' };
  if (state.settings.musicSource === 'synth') return { text: 'Mode Offline (Sintesis)', cls: 'synth' };
  const st = audio.online.status('main');
  if (st.state === 'playing') return { text: st.mode === 'stream' ? '● Live Radio Online' : '● Online · YouTube', cls: 'live' };
  if (st.state === 'loading') return { text: '◌ Menyambungkan lagu online...', cls: 'loading' };
  if (st.state === 'need-click') return { text: '▶ Klik "Putar Online" untuk mulai', cls: 'warn' };
  if (st.state === 'fallback') return { text: 'Offline / diblokir · pakai sintesis', cls: 'synth' };
  return { text: 'Siap putar lagu online asli', cls: 'live' };
}

export function buildMusicPicker({
  state,
  player,
  audio,
  hajatans = [],
  onSelect,
  onToggleMusic,
  onToggleSource,
  onSetCustomUrl,
  onNavHajatan,
}) {
  const wrap = h('div', { class: 'music-picker' });
  const riding = player.mode !== 'foot';
  const deckTitle = playerDeckTitle(player.mode, player.spec);
  let urlMsg = '';
  let urlErr = false;

  const render = () => {
    const curId = state.settings.rideMusic;
    const cur = trackById(curId);
    const muted = !state.settings.music;
    const isOnline = state.settings.musicSource !== 'synth';
    const st = statusText(audio, state);
    const ytSt = audio.online.status('main');

    const head = h('div', { class: 'music-head' },
      h('div', { class: 'music-head-info' },
        h('b', {}, riding ? `${deckTitle} · ${cur.name}` : `Pilihan Saat Berkendara · ${cur.name}`),
        h('div', { class: 'music-status-row' },
          h('span', { class: `music-badge ${st.cls}` }, st.text),
          cur.credit && isOnline && cur.id !== 'mati' && h('small', {}, `Sumber: ${cur.credit}`),
        ),
        h('small', {}, riding
          ? 'Lagu asli diputar langsung dari YouTube / Radio Live. Tekan X di jalan untuk ganti cepat.'
          : 'Saat panel ini dibuka, lagu langsung diputar sebagai pratinjau — lalu otomatis jalan saat naik kendaraan.'),
      ),
      h('div', { class: 'music-head-btns' },
        h('button', {
          type: 'button',
          class: isOnline ? 'big' : '',
          onclick: () => {
            onToggleSource(isOnline ? 'synth' : 'online');
            render();
          },
        }, isOnline ? 'Sumber: Online (Asli)' : 'Sumber: Offline (Sintesis)'),
        h('button', {
          type: 'button',
          onclick: () => {
            onToggleMusic(!state.settings.music);
            render();
          },
        }, muted ? 'Nyalakan Musik' : 'Musik: Hidup'),
        isOnline && ytSt.mode === 'youtube' && h('button', {
          type: 'button',
          onclick: () => {
            audio.online.toggleVisible();
            audio.online.kickAll();
            render();
          },
        }, audio.online.visible ? 'Sembunyikan Video' : 'Lihat Video Mini'),
        isOnline && (ytSt.state === 'need-click' || ytSt.state === 'fallback') && h('button', {
          type: 'button',
          class: 'big',
          onclick: () => {
            audio.online.kickAll();
            setTimeout(render, 500);
          },
        }, '▶ Putar Online'),
      ),
    );

    const list = h('div', { class: 'track-grid' },
      VEHICLE_TRACKS.map((t, i) => {
        const active = t.id === curId;
        const playing = active && !muted && t.id !== 'mati';
        return h('button', {
          type: 'button',
          class: `track-card${active ? ' active' : ''}${t.id === 'remix_lampung' ? ' featured' : ''}`,
          onclick: () => {
            onSelect(t.id);
            audio.online.kickAll();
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

    // Input tautan YouTube / Radio Stream sendiri.
    const urlInput = h('input', {
      type: 'url',
      class: 'kb-search music-url-input',
      value: state.settings.customMusicUrl || '',
      placeholder: 'Tempel link YouTube Remix Lampung (https://youtu.be/...) atau URL radio MP3/AAC',
    });
    const applyCustom = () => {
      const val = urlInput.value.trim();
      const parsed = parseMusicUrl(val);
      if (!parsed) {
        urlMsg = 'Tautan tidak dikenali. Gunakan link YouTube (youtube.com / youtu.be) atau URL stream http(s).';
        urlErr = true;
        render();
        return;
      }
      urlMsg = parsed.kind === 'youtube' ? `Sip! Memutar video YouTube (${parsed.id}).` : 'Sip! Menyambungkan stream audio pilihanmu.';
      urlErr = false;
      onSetCustomUrl(val);
      audio.online.kickAll();
      render();
    };
    urlInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        applyCustom();
      }
    });

    const customBox = h('div', { class: 'music-custom' },
      h('b', {}, 'Punya Lagu Remix Lampung Favorit Sendiri?'),
      h('div', { class: 'music-custom-row' },
        urlInput,
        h('button', { type: 'button', class: 'big', onclick: applyCustom }, 'Putar Link Ini'),
      ),
      urlMsg && h('small', { class: urlErr ? 'music-err' : 'music-ok' }, urlMsg),
    );

    const hajatanSection = hajatans.length > 0 && h('div', { class: 'hajatan-box' },
      h('div', { class: 'hajatan-box-head' },
        h('b', {}, `Hajatan Hari Ini (Hari ke-${(state.day || 0) + 1})`),
        h('small', {}, hajatans[0]?.musicActive
          ? 'Sound system Remix Lampung online aktif pukul 06.45–23.00. Mampir untuk makan prasmanan, joget, atau neduh pas hujan!'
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

    wrap.replaceChildren(...[head, list, customBox, hajatanSection].filter(Boolean));
  };

  render();
  // Segarkan badge status menyambung -> online selama modal terbuka.
  const poll = setInterval(() => {
    if (!document.activeElement || document.activeElement.tagName !== 'INPUT') {
      const badge = wrap.querySelector('.music-badge');
      if (badge) {
        const st = statusText(audio, state);
        if (badge.textContent !== st.text) {
          badge.textContent = st.text;
          badge.className = `music-badge ${st.cls}`;
        }
      }
    }
  }, 700);

  return {
    node: wrap,
    dispose: () => clearInterval(poll),
    pickIndex: (idx) => {
      const t = VEHICLE_TRACKS[idx];
      if (!t) return false;
      onSelect(t.id);
      audio.online.kickAll();
      render();
      return true;
    },
  };
}

// Kartu kecil "sedang diputar" di layar. Mengembalikan fungsi yang dipanggil tiap frame.
export function buildMusicHud(box, { onPlay, onNext, onPick }) {
  const klik = (fn) => (e) => { e.stopPropagation(); fn(); };
  const bars = [h('i'), h('i'), h('i')];
  const title = h('span', { class: 'mh-title' });
  const sub = h('span', { class: 'mh-sub' });
  const playBtn = h('button', { type: 'button', class: 'mh-btn', title: 'Putar audio online', onclick: klik(onPlay) }, '▶');
  const nextBtn = h('button', { type: 'button', class: 'mh-btn', title: 'Ganti lagu berikutnya (X)', onclick: klik(onNext) }, 'X ›');
  const pickBtn = h('button', { type: 'button', class: 'mh-btn', title: 'Pilih musik kendaraan (V)', onclick: klik(onPick) }, 'V Pilih');
  box.replaceChildren(
    h('span', { class: 'eq', 'aria-hidden': 'true' }, ...bars),
    h('div', { class: 'mh-info' }, title, sub),
    h('div', { class: 'mh-btns' }, playBtn, nextBtn, pickBtn),
  );
  const tulis = (el, teks) => { if (el.textContent !== teks) el.textContent = teks; };

  return ({ player, state, audio, hajatan, elapsed }) => {
    const riding = player.mode !== 'foot';
    const nearHajatan = !!(hajatan && hajatan.active && hajatan.level > 0.08);
    box.hidden = !(riding || nearHajatan);
    if (box.hidden) return;

    const track = trackById(state.settings.rideMusic);
    const muted = !state.settings.music || (!nearHajatan && track.id === 'mati');
    const onlineMode = state.settings.musicSource !== 'synth';
    const st = audio.online.status(nearHajatan ? 'hajatan' : 'main');
    box.className = `${riding ? '' : 'foot'}${nearHajatan ? ' hajatan' : ''}${muted ? ' muted' : ''}`.trim();
    nextBtn.hidden = !riding;
    playBtn.hidden = !(!muted && onlineMode && st.state === 'need-click');

    const badge = !onlineMode ? 'Offline' : st.state === 'playing' ? (st.mode === 'stream' ? 'Live' : 'Online') : st.state === 'loading' ? 'Menyambung...' : st.state === 'need-click' ? 'Klik ▶' : 'Sintesis';
    if (nearHajatan) {
      tulis(title, '♪ Hajatan · Remix Lampung');
      tulis(sub, `${hajatan.venue.label} (${Math.round(hajatan.dist)} m) · ${badge}${riding ? '' : ' · E mampir'}`);
    } else {
      const deck = playerDeckTitle(player.mode, player.spec);
      tulis(title, `♪ ${track.name}`);
      tulis(sub, !state.settings.music ? `${deck} · Musik global mati` : track.id === 'mati' ? `${deck} · Hening` : `${deck} · ${badge} · X ganti`);
    }

    if (!muted) {
      const beat = audio.beatLevel(nearHajatan ? 'hajatan' : 'any');
      bars[0].style.height = `${Math.round(4 + (0.35 + 0.65 * Math.abs(Math.sin(elapsed * 7.4))) * (5 + beat * 7))}px`;
      bars[1].style.height = `${Math.round(5 + (0.4 + 0.6 * Math.abs(Math.cos(elapsed * 9.2))) * (6 + beat * 6))}px`;
      bars[2].style.height = `${Math.round(4 + (0.3 + 0.7 * Math.abs(Math.sin(elapsed * 6.1 + 1.1))) * (5 + beat * 7))}px`;
    }
  };
}
