import * as THREE from 'three';
import './style.css';
import { World } from './world/world.js';
import { Sky } from './world/sky.js';
import { ENV, updateEnvironment } from './world/shading.js';
import { Effects } from './world/fx.js';
import { updateAtmosphere } from './actors/atmosphere.js';
import { Weather } from './world/weather.js';
import { place } from './world/geo.js';
import { buildGraph, findRoute, departure, routeText } from './world/route.js';
import { STARTS, JOURNEYS, startById, journeyById, pointOf, DISCLAIMER } from './game/journeys.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { Voice } from './core/voice.js';
import { Player, CameraRig } from './actors/player.js';
import { Life } from './actors/life.js';
import { Game, rupiah } from './game/game.js';
import { QUESTS, PANTUN } from './game/content.js';
import { freshState, load, save } from './game/state.js';
import { DIFFICULTY, TIMES, WEATHERS, SEASONS, difficulty, season, timeName } from './game/modes.js';
import { UI, h } from './ui/ui.js';
import { GameMap } from './ui/map.js';
import { buildPustaka } from './ui/pustaka.js';
import { buildCustomizer } from './ui/customizer.js';
import { buildMusicPicker } from './ui/music-ui.js';
import { trackById, playerDeckTitle, normalizeRideMusic, normalizeMusicSource } from './core/music.js';
import { isRaining } from './game/shelter-rules.js';
import { characterMods, statBudget, normalizeCharacter, PRESETS } from './game/character.js';

const $ = (s) => document.querySelector(s);
const canvas = $('#view');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  $('#loading').textContent = 'Kartu grafis tidak bisa memulai WebGL. Coba tutup aplikasi lain lalu buka lagi.';
  throw err;
}
// Tone mapping sinematik: terang tidak mudah memutih dan bayangan tetap berisi.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1800);
const audio = new Audio();
const voice = new Voice(audio);
const ui = new UI(audio, voice);
const input = new Input(canvas);

let world, sky, weather, effects, baseFog = 600, player, rig, life, game, map, state;
let mode = 'title';
let paused = false;
let musicPickerOpen = false;
let musicHudNodes = null;
let shelterHudNodes = null;
let elapsed = 0;
let saveTimer = 0;
let miniTimer = 0;

const QUALITY = {
  hemat: { ratio: 1, shadows: false, fog: 340, detail: 150 },
  sedang: { ratio: 1.2, shadows: true, fog: 460, detail: 220 },
  tinggi: { ratio: 1.5, shadows: true, fog: 600, detail: 300 },
};

function resize() {
  const q = QUALITY[state?.settings.quality || 'tinggi'];
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.ratio));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}

function applySettings() {
  const s = state.settings, q = QUALITY[s.quality];
  s.rideMusic = normalizeRideMusic(s.rideMusic);
  s.musicSource = normalizeMusicSource(s.musicSource);
  audio.setMusic(s.music);
  audio.setRideMusic(s.rideMusic);
  audio.setMusicSource(s.musicSource);
  audio.setCustomMusicUrl(s.customMusicUrl || '');
  audio.setSfx(s.sfx);
  voice.setEnabled(s.voice);
  ui.autoNext = s.autoNext;
  player.rules = difficulty(s);
  if (TIMES[s.time]?.hour != null) state.hour = TIMES[s.time].hour;
  sky.sun.castShadow = q.shadows;
  ENV.uDetail.value = q.detail > 200 ? 1 : 0;
  world.scenery.shadows = q.shadows;
  world.scenery.detailRange = q.detail;
  baseFog = q.fog;
  scene.fog.far = q.fog;
  if (weather.mode !== s.weather) {
    weather.mode = s.weather;
    weather.snap();
  }
  weather.setSeason(s.season || 'pancaroba');
  resize();
}

function persist() {
  if (!game || mode !== 'play') return;
  // Posisi disimpan hanya saat di darat, supaya tidak pernah muncul di tengah laut.
  if (player.mode !== 'boat' && world.ground(player.pos.x, player.pos.z) > 0.2) state.pos = [player.pos.x, player.pos.z, player.heading];
  save(state);
}

function snapshot() {
  renderer.render(scene, camera);
  return canvas.toDataURL('image/jpeg', 0.82);
}

function build() {
  world = new World(scene);
  world.graph = buildGraph(world.terrain);
  sky = new Sky(scene);
  weather = new Weather(scene, world, sky);
  effects = new Effects(scene);
  map = new GameMap(world);
  player = new Player(world, scene);
  rig = new CameraRig(camera, world);
  life = new Life(world, scene);
}

function startPlay(fresh, startId = 'rumah') {
  const origin = startById(startId);
  if (fresh) {
    const settings = state.settings;
    const character = normalizeCharacter(state.character);
    const wardrobe = Array.isArray(state.wardrobe) ? state.wardrobe : [];
    const mods = characterMods(character);
    state = { ...freshState(), settings, character, wardrobe, hat: character.look.hat, hajatanSeed: 100 + Math.floor(Math.random() * 8900) };
    state.money = difficulty(settings).startMoney + mods.startMoneyBonus;
    state.rep = Math.min(100, 50 + mods.startRepBonus);
    // Mulai dari pintu masuk lain: muncul di jalan di sana, dengan misi perjalanannya sendiri.
    if (origin.at) {
      const first = journeyById(origin.journey).stops[0];
      const d = departure(world.graph, pointOf(origin.at), pointOf(first.id));
      Object.assign(state, { start: origin.id, pos: [d.x, d.z, d.heading], visited: [], journey: { id: origin.journey, step: 0 } });
    }
  }
  game = new Game({ world, scene, player, rig, life, weather, ui, audio, voice, map, state, persist, snapshot });
  // Pemain baru langsung menghadap Tamong.
  const sx = place('balam').x - 5, sz = place('balam').z + 1;
  const [x, z, heading] = state.pos || [sx, sz, Math.atan2(game.tamong.x - sx, game.tamong.z - sz)];
  player.teleport(x, z, heading);
  rig.yaw = heading;
  rig.pitch = 0.3;
  rig.snap = true;
  mode = 'play';
  audio.unlock();
  applySettings();
  ui.show('#title', false);
  ui.show('#hud', true);
  persist();
  if (fresh && origin.at) openArrival(origin);
  else if (state.stage === 'intro' && !state.journey) {
    ui.banner('Bandar Lampung', 'Tamong menunggu di depan Nuwo Sesat');
    ui.toast('Jalan: WASD · Lari: Shift · Ngobrol: E · Motor: F · Karakter: C · Bantuan: H', 'good');
  }
}

// Rangkaian persinggahan sebuah perjalanan beserta jarak tiap potongnya.
function itinerary(journey) {
  let from = pointOf(journey.origin);
  let km = 0, hours = 0;
  const legs = journey.stops.map((stop) => {
    const to = pointOf(stop.id), r = findRoute(world.graph, from, to);
    from = to;
    km += r.km;
    hours += r.hours;
    return h('li', {}, h('b', {}, to.name), h('span', {}, `${routeText(r)}${r.via.length ? ` · lewat ${r.via.slice(0, 4).join(', ')}` : ''}`));
  });
  return { total: routeText({ km, hours }), node: h('ol', { class: 'legs' }, h('li', { class: 'origin' }, h('b', {}, pointOf(journey.origin).name), h('span', {}, 'Titik berangkat')), legs) };
}

function openArrival(origin) {
  const journey = journeyById(origin.journey);
  const trip = itinerary(journey);
  modal(ui.panel(`Tiba di ${origin.name}`, h('div', { class: 'stop-card' },
    h('p', {}, origin.arrive),
    h('h3', {}, 'Yang perlu diketahui'),
    h('ul', {}, origin.tips.map((t) => h('li', {}, t))),
    h('h3', {}, `${journey.title} (${trip.total})`),
    trip.node,
    h('small', {}, DISCLAIMER),
    h('button', { class: 'big', onclick: () => ui.close() }, 'Gas, mulai jalan'))));
  ui.toast('Naik Si Jalu: F · Peta & petunjuk arah: M · Daftar perjalanan: N', 'good');
}

// Layar pilih titik mulai untuk permainan baru.
function openStartPicker() {
  modal(ui.panel('Mulai dari mana?', h('div', { class: 'journeys' },
    h('p', {}, 'Pilih sesuai caramu datang ke Lampung. Cerita Begawi tetap sama; bedanya perjalanan pertamamu.'),
    STARTS.map((s) => {
      const journey = journeyById(s.journey);
      return h('button', { type: 'button', class: 'start-card', onclick: () => { ui.close(); startPlay(true, s.id); } },
        h('em', {}, s.from), h('b', {}, s.name), h('span', {}, s.desc),
        journey && h('small', {}, `Perjalanan pertama: ${[journey.origin, ...journey.stops.map((k) => k.id)].map((id) => pointOf(id).name).join(' → ')} · ${itinerary(journey).total}`));
    })), { wide: true }));
}

function openJourneys() {
  const nav = state.nav && pointOf(state.nav.id);
  const noTravel = difficulty(state.settings).noTravel;
  modal(ui.panel('Perjalanan Keliling Lampung', h('div', { class: 'journeys' },
    h('p', {}, noTravel
      ? 'Tingkat Sulit: datangi sendiri titik berangkatnya, lalu ikuti persinggahan satu per satu.'
      : 'Kamu diantar ke titik berangkat, lalu menempuh sendiri tiap persinggahan. Tiap tempat punya info dan saran.'),
    nav && h('p', {}, `Tujuan di peta: ${nav.name}. `, h('button', { type: 'button', onclick: () => { game.setNav(null); openJourneys(); } }, 'Hapus tujuan')),
    JOURNEYS.map((j) => {
      const active = state.journey?.id === j.id, done = state.journeysDone?.includes(j.id);
      const trip = itinerary(j);
      return h('section', { class: `journey${active ? ' active' : ''}` },
        h('h3', {}, j.title),
        h('p', {}, `${j.summary} Total ${trip.total}.${done ? ' · Sudah selesai' : ` · Uang saku ${rupiah(j.reward)}`}`),
        h('details', { open: active }, h('summary', {}, 'Lihat rute'), trip.node),
        active
          ? h('button', { type: 'button', onclick: () => { game.stopJourney(); openJourneys(); } }, 'Berhenti dari perjalanan ini')
          : h('button', { type: 'button', onclick: () => game.startJourney(j.id) }, done ? 'Jalani lagi' : 'Mulai perjalanan'));
    }),
    h('small', {}, DISCLAIMER)), { wide: true }), ['KeyN']);
}

// Tombol T: pagi → siang → sore → malam.
function nextTime() {
  const order = ['pagi', 'siang', 'sore', 'malam'];
  const next = order[(order.indexOf(timeName(state.hour).toLowerCase()) + 1) % order.length];
  state.hour = TIMES[next].hour;
  if (state.settings.time !== 'berjalan') state.settings.time = next;
  game.clockHold = 0;
  ui.toast(`Waktu: ${TIMES[next].name}.`);
}

// Empat baris pilihan mode: tingkat kesulitan, musim Lampung, waktu, dan cuaca.
function modePicker(onChange) {
  const note = h('p', { class: 'mode-note' });
  const row = (label, key, options) => {
    const buttons = options.map(([value, name]) => h('button', {
      type: 'button', 'data-value': value,
      onclick: () => {
        state.settings[key] = value;
        paint();
        onChange();
      },
    }, name));
    return { key, buttons, node: h('div', { class: 'mode-row' }, h('span', {}, label), h('div', { class: 'seg', role: 'group', 'aria-label': label }, buttons)) };
  };
  const rows = [
    row('Tingkat', 'level', Object.entries(DIFFICULTY).map(([k, v]) => [k, v.name])),
    row('Musim', 'season', Object.entries(SEASONS)),
    row('Waktu', 'time', Object.entries(TIMES).map(([k, v]) => [k, v.name])),
    row('Cuaca', 'weather', Object.entries(WEATHERS)),
  ];
  const paint = () => {
    for (const r of rows) for (const b of r.buttons) b.setAttribute('aria-pressed', String(b.dataset.value === state.settings[r.key]));
    const s = season(state.settings);
    note.textContent = `${difficulty(state.settings).desc} ${s.name} (${s.months}): ${s.roadEffect}`;
  };
  paint();
  return h('div', { class: 'modes' }, rows.map((r) => r.node), note);
}

// ---------- Menu ----------
function helpBody() {
  const rows = [
    ['W A S D / panah', 'Jalan, gas, rem, belok'], ['Shift', 'Lari / tambah gas'], ['Spasi', 'Lompat / rem tangan'],
    ['E', 'Ketok pintu rumah, ngobrol warga/petugas, jajan warung/toko, servis bengkel, isi bensin, naik perahu'], ['F', 'Naik/turun kendaraan, panggil motor, cegat kendaraan di jalan, turun perahu'], ['Geser trackpad / mouse', 'Putar kamera (klik tahan lalu geser)'],
    ['Q dan R', 'Putar kamera lewat keyboard'], ['Scroll dua jari', 'Perbesar dan perkecil'], ['M', 'Peta, info daerah, petunjuk arah, dan lompat cepat'], ['N', 'Misi perjalanan antarkota'],
    ['J', 'Buku petualangan'], ['C', 'Studio kustomisasi karakter, atribut, bakat, & Si Jalu'], ['L', 'Pustaka Lampung (ensiklopedia, kamus, dan kuis)'], ['V', 'Pilih musik kendaraan online asli (Remix Lampung, Radio, link sendiri) & info hajatan'], ['X', 'Ganti cepat lagu berikutnya saat berkendara'], ['U', 'Berteduh saat hujan / cari tempat neduh terdekat'], ['P', 'Foto'], ['B', 'Panggil tukang tambal ban atau antar bensin'], ['G', 'Rombongan teman jalan dan nama baik'], ['K', 'Klakson (minta tolong saat dikejar)'], ['T', 'Ganti waktu: pagi, siang, sore, malam'], ['Esc', 'Jeda dan pengaturan'],
  ];
  return h('div', { class: 'keys' }, rows.map(([k, d]) => h('div', {}, h('kbd', {}, k), h('span', {}, d))));
}

const modal = (node, closeKeys = []) => ui.open(node, { onKey: (c) => (c === 'Escape' || closeKeys.includes(c)) && ui.close() });

const openHelp = () => modal(ui.panel('Cara Main', helpBody()), ['KeyH']);

function openPustaka(opts = {}) {
  const node = buildPustaka({
    state,
    ...opts,
    onQuizReward: (q) => {
      state.quizSolved ||= [];
      if (state.quizSolved.includes(q.id)) return;
      const prevBudget = statBudget(state);
      state.quizSolved.push(q.id);
      if (mode === 'play') {
        const prize = Math.round((2000 * (player.mods?.rewardMul ?? 1)) / 100) * 100;
        state.money += prize;
        audio.play('coin');
        ui.toast(`Kuis Pustaka Lampung benar: +${rupiah(prize)}`, 'good');
        game?.notifyBudgetGain(prevBudget);
        persist();
      } else if (load()) {
        save(state);
      }
    },
  });
  modal(ui.panel('Pustaka Lampung — Knowledge Base', node, { wide: true }), ['KeyL']);
}

function openCustomizer(onDone) {
  const studio = buildCustomizer({
    state,
    onApply: (char, { silent = false } = {}) => {
      state.character = normalizeCharacter(char, state);
      state.hat = state.character.look.hat;
      if (game) game.syncCharacter();
      else {
        player.applyCharacter(state.character);
        ui.playerName = state.character.name || 'Kamu';
      }
      if (mode === 'play') persist();
      else if (load()) save(state);
      if (!silent) {
        audio.play('ok');
        ui.toast(`Karakter "${state.character.name}" & Si Jalu diperbarui!`, 'good');
        onDone?.();
      }
    },
    onWardrobeChange: () => {
      if (mode === 'play') persist();
      else if (load()) save(state);
    },
    onClose: () => ui.close(),
  });
  ui.open(ui.panel('Studio Karakter & Si Jalu', studio.node, { wide: true }), {
    onKey: (c) => (c === 'Escape' || c === 'KeyC') && ui.close(),
    onClose: () => {
      studio.dispose();
      onDone?.();
    },
  });
}

function openMusicPicker() {
  audio.unlock();
  const picker = buildMusicPicker({
    state,
    player,
    audio,
    hajatans: game?.hajatan?.activeList() || [],
    onSelect: (id) => {
      game.setRideMusic(id);
      audio.play('blip');
    },
    onToggleMusic: (on) => {
      state.settings.music = on;
      applySettings();
      persist();
    },
    onToggleSource: (src) => {
      game.setMusicSource(src);
    },
    onSetCustomUrl: (url) => {
      game.setCustomMusicUrl(url);
    },
    onNavHajatan: (hj) => {
      game.setNav(hj.id);
      ui.close();
      ui.toast(`Rute dipasang menuju hajatan di ${hj.label}. Ikuti garis biru di peta kecil!`, 'good');
    },
  });
  musicPickerOpen = true;
  ui.open(ui.panel('Musik Kendaraan & Hajatan', picker.node, { wide: true }), {
    onKey: (c) => {
      const typing = document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName);
      if (c === 'Escape') return ui.close();
      if (typing) return;
      if (c === 'KeyV') return ui.close();
      if (c.startsWith('Digit')) picker.pickIndex(Number(c.slice(5)) - 1);
    },
    onClose: () => {
      musicPickerOpen = false;
      picker.dispose();
    },
  });
}

function openMap() {
  modal(ui.panel('Peta Lampung', map.full({
    player, visited: new Set(state.visited), questMarks: game.questMarks(), target: game.target(),
    onTravel: (p) => game.travel(p),
    onOpenPustaka: (opts) => openPustaka(typeof opts === 'string' ? { initialPlaceId: opts } : opts),
    noTravel: difficulty(state.settings).noTravel,
    graph: world.graph,
    nav: state.nav?.id,
    route: game.route,
    hajatans: game.hajatan.activeList(),
    onNav: (id) => {
      game.setNav(id);
      ui.close();
      if (id) ui.toast(`Rute dipasang ke ${pointOf(id).name}. Ikuti garis biru di peta kecil.`, 'good');
    },
  }), { wide: true }), ['KeyM']);
}

function openJournal() {
  const quests = QUESTS.map((q) => {
    const done = state.done.includes(q.id), active = state.active === q.id;
    return h('li', { class: done ? 'done' : active ? 'active' : '' },
      h('b', {}, q.title), h('span', {}, `${place(q.place).name} · ${q.npc.name}`),
      h('p', {}, done ? q.fact : q.goal),
      !done && state.stage !== 'intro' && !difficulty(state.settings).noTravel && h('button', {
        onclick: () => {
          if (state.active !== q.id) { game.clearRun(); state.active = null; }
          const n = game.npcs.find((k) => k.quest.id === q.id);
          const at = game.spot(n.x + 2.5, n.z + 2.5);
          if (state.visited.includes(q.place)) {
            player.teleport(at.x, at.z, Math.atan2(n.x - at.x, n.z - at.z));
            rig.yaw = player.heading;
            rig.snap = true;
            ui.close();
          } else ui.toast('Datangi dulu daerahnya sekali, baru bisa lompat cepat.');
        },
      }, 'Lompat ke pemberi misi'));
  });
  modal(ui.panel('Buku Petualangan', h('div', {},
    h('div', { class: 'journal-head' },
      h('p', { class: 'summary' }, `Bekal ${state.done.length}/${QUESTS.length} · Pantun ${state.pantun.length}/${PANTUN.length} · Daerah ${state.visited.length}/12 · ${rupiah(state.money)}`),
      h('button', { type: 'button', onclick: openJourneys }, 'Perjalanan (N)'),
      h('button', { type: 'button', onclick: () => openPustaka() }, 'Buka Pustaka Lampung (L)'),
    ),
    h('ul', { class: 'quests' }, quests),
    state.pantun.length > 0 && h('div', {}, h('h3', {}, 'Koleksi pantun'), h('div', { class: 'pantun' }, state.pantun.map((i) => h('p', {}, PANTUN[i]))))), { wide: true }), ['KeyJ']);
}

function openPause() {
  const s = state.settings;
  const toggle = (label, key, values, names) => {
    const btn = h('button', {
      onclick: () => {
        s[key] = values[(values.indexOf(s[key]) + 1) % values.length];
        btn.textContent = `${label}: ${names[values.indexOf(s[key])]}`;
        applySettings();
        persist();
      },
    }, `${label}: ${names[values.indexOf(s[key])]}`);
    return btn;
  };
  paused = true;
  ui.open(ui.panel('Jeda', h('div', { class: 'menu' },
    h('button', { class: 'big', onclick: () => ui.close() }, 'Lanjut main'),
    modePicker(() => { applySettings(); persist(); }),
    toggle('Musik', 'music', [true, false], ['hidup', 'mati']),
    toggle('Efek suara', 'sfx', [true, false], ['hidup', 'mati']),
    toggle('Suara karakter', 'voice', [true, false], ['hidup', 'mati']),
    toggle('Dialog lanjut otomatis', 'autoNext', [true, false], ['ya', 'tidak']),
    toggle('Grafis', 'quality', ['tinggi', 'sedang', 'hemat'], ['tinggi', 'sedang', 'hemat baterai']),
    toggle('Begal malam', 'begal', [true, false], ['ada (tanpa kekerasan)', 'dimatikan']),
    h('button', { onclick: openMusicPicker }, `Musik Kendaraan: ${trackById(s.rideMusic).name} (V)`),
    h('button', { onclick: openJourneys }, 'Perjalanan Keliling Lampung (N)'),
    h('button', { onclick: () => openCustomizer() }, 'Kustomisasi Karakter & Si Jalu (C)'),
    h('button', { onclick: () => openPustaka() }, 'Pustaka Lampung (L)'),
    h('button', { onclick: openHelp }, 'Cara main'),
    h('button', {
      onclick: () => {
        const at = game.spot(player.pos.x, player.pos.z);
        if (world.y(at.x, at.z) > 1) player.teleport(at.x, at.z);
        else game.travel(place('balam'));
        rig.snap = true;
        ui.close();
      },
    }, 'Lepaskan saya (kalau nyangkut)'),
    h('button', { onclick: () => { persist(); location.reload(); } }, 'Simpan dan ke menu utama'))),
  { onKey: (c) => c === 'Escape' && ui.close(), onClose: () => (paused = false) });
}

function titleScreen() {
  const saved = load();
  state = saved || freshState();
  const actions = $('#title-actions');
  const buttons = [];
  if (saved) buttons.push(h('button', { class: 'big', onclick: () => startPlay(false) }, `Lanjutkan (bekal ${saved.done.length}/${QUESTS.length})`));
  const startNew = h('button', {
    class: saved ? '' : 'big',
    onclick: () => {
      if (saved && !startNew.dataset.sure) {
        startNew.dataset.sure = '1';
        startNew.textContent = 'Klik lagi untuk menghapus simpanan lama';
        return;
      }
      audio.unlock();
      openStartPicker();
    },
  }, saved ? 'Main dari awal' : 'Mulai petualangan');
  const customBtn = h('button', {
    onclick: () => {
      audio.unlock();
      openCustomizer(() => updateCustomBtn());
    },
  });
  const updateCustomBtn = () => {
    const c = normalizeCharacter(state.character, state);
    const presetName = PRESETS.find((p) => p.id === c.preset)?.name;
    const tag = c.name !== 'Kamu' ? c.name : presetName || 'Kustom';
    customBtn.textContent = `Kustom Karakter & Si Jalu (${tag})`;
  };
  updateCustomBtn();
  buttons.push(
    startNew,
    customBtn,
    h('button', { onclick: () => { audio.unlock(); openPustaka(); } }, 'Pustaka Lampung (Knowledge Base)'),
    h('button', { onclick: () => { audio.unlock(); openHelp(); } }, 'Cara main'),
  );
  actions.replaceChildren(modePicker(() => saved && save(state)), ...buttons);
  ui.show('#loading', false);
  ui.show('#title', true);
}

// ---------- Loop ----------
function hud(target) {
  const cname = state.character?.name || 'Kamu';
  ui.show('#char-tag', cname !== 'Kamu');
  if (cname !== 'Kamu') ui.set('#char-tag', cname);
  ui.set('#money', rupiah(state.money));
  const hh = Math.floor(state.hour), mm = Math.floor((state.hour % 1) * 6) * 10;
  const seasonTag = state.settings.weather === 'otomatis' ? ` · ${season(state.settings).shortName}` : '';
  ui.set('#clock', `${String(hh).padStart(2, '0')}.${String(mm).padStart(2, '0')} ${timeName(state.hour)} · ${weather.label}${seasonTag}`);
  ui.set('#where', game.currentPlace?.name || game.currentVillage?.name || (player.mode === 'boat' ? 'Di perairan' : game.nearLocality ? `Melintasi ${game.nearLocality.name}` : 'Perjalanan'));
  ui.set('#bekal', `Bekal ${state.done.length}/${QUESTS.length} · ${difficulty(state.settings).name}`);
  let text = target?.text || 'Jalan-jalan bebas. Cari pantun!';
  if (target) {
    const d = Math.hypot(target.x - player.pos.x, target.z - player.pos.z);
    if (target.travel && game.route) text += ` · ${routeText(game.route)} (jarak asli)`;
    else if (d > 20) text += ` · ${d > 1000 ? (d / 1000).toFixed(1) + ' km' : Math.round(d / 10) * 10 + ' m'}`;
  }
  ui.set('#objective', text);
  ui.show('#speed', player.mode !== 'foot');
  const tank = game.street.tank;
  const fuel = player.spec.fuel ? (tank <= 0 ? ' · BENSIN HABIS, tekan B' : ` · bensin ${Math.ceil(tank)}%`) : '';
  const ride = player.mode === 'motor' ? ` · ${player.spec.name}${player.ride?.stolen ? ' (curian)' : ''}` : '';
  ui.set('#speed', `${Math.round(Math.abs(player.speed) * 3.6)} km/j${ride}${player.mode === 'motor' ? (player.tire <= 0 ? ' · BAN BOCOR, tekan B' : ` · ban ${Math.ceil(player.tire)}%`) + fuel : ''}${player.boost > 0 ? ' · efek kopi' : ''}`);
  updateMusicHud();
  updateShelterHud();
  const chase = game.street.chase;
  ui.show('#danger', !!chase);
  if (chase) ui.set('#danger', chase.reason === 'rampas' ? `Warga mengejar ${Math.round(chase.gap)} m di belakang · lepaskan mereka di jalan sepi, atau berhenti dan kembalikan (F)` : `Pengejar ${Math.round(chase.gap)} m di belakang · menuju kampung atau pos ronda · K klakson`);
}

function updateShelterHud() {
  const el = $('#shelter-tag');
  if (!el) return;
  const raining = isRaining(weather.rain);
  const show = raining || game.shelteringSit;
  el.hidden = !show;
  if (!show) return;
  if (!shelterHudNodes) {
    const text = h('span');
    const btn = h('button', {
      type: 'button',
      onclick: (e) => {
        e.stopPropagation();
        if (!ui.busy) game.openShelterMenu();
      },
    });
    el.replaceChildren(text, btn);
    shelterHudNodes = { text, btn };
  }
  const sh = game.shelter;
  el.className = sh ? 'safe' : '';
  const msg = sh
    ? (game.shelteringSit ? `☂ Duduk berteduh · ${sh.name}` : `☂ Berteduh · ${sh.name}`)
    : (player.mode === 'motor' && player.spec.twoWheel && weather.rain > 0.35
      ? '☔ Hujan · Pakai ponco (cari atap)'
      : '☔ Kehujanan · Cari tempat neduh');
  const btnTxt = sh ? 'U Neduh' : 'U Cari Atap';
  if (shelterHudNodes.text.textContent !== msg) shelterHudNodes.text.textContent = msg;
  if (shelterHudNodes.btn.textContent !== btnTxt) shelterHudNodes.btn.textContent = btnTxt;
}

function updateMusicHud() {
  const box = $('#music-hud');
  if (!box) return;
  const riding = player.mode !== 'foot';
  const hj = game.hajatan?.nearest;
  const nearHajatan = !!(hj && hj.active && hj.level > 0.08);
  const show = riding || nearHajatan;
  box.hidden = !show;
  if (!show) return;

  if (!musicHudNodes) {
    const bars = [h('i'), h('i'), h('i')];
    const title = h('span', { class: 'mh-title' });
    const sub = h('span', { class: 'mh-sub' });
    const playBtn = h('button', {
      type: 'button',
      class: 'mh-btn',
      title: 'Putar audio online',
      onclick: (e) => { e.stopPropagation(); audio.unlock(); audio.online.kickAll(); },
    }, '▶');
    const nextBtn = h('button', {
      type: 'button',
      class: 'mh-btn',
      title: 'Ganti lagu berikutnya (X)',
      onclick: (e) => { e.stopPropagation(); if (!ui.busy) { audio.unlock(); game.cycleRideMusic(1); audio.online.kickAll(); } },
    }, 'X ›');
    const pickBtn = h('button', {
      type: 'button',
      class: 'mh-btn',
      title: 'Pilih musik kendaraan (V)',
      onclick: (e) => { e.stopPropagation(); if (!ui.busy) openMusicPicker(); },
    }, 'V Pilih');
    box.replaceChildren(
      h('span', { class: 'eq', 'aria-hidden': 'true' }, ...bars),
      h('div', { class: 'mh-info' }, title, sub),
      h('div', { class: 'mh-btns' }, playBtn, nextBtn, pickBtn),
    );
    musicHudNodes = { bars, title, sub, playBtn, nextBtn };
  }

  const track = trackById(state.settings.rideMusic);
  const muted = !state.settings.music || (!nearHajatan && track.id === 'mati');
  const onlineMode = state.settings.musicSource !== 'synth';
  const st = audio.online.status(nearHajatan ? 'hajatan' : 'main');
  const needClick = !muted && onlineMode && st.state === 'need-click';
  box.className = `${riding ? '' : 'foot'}${nearHajatan ? ' hajatan' : ''}${muted ? ' muted' : ''}`.trim();
  musicHudNodes.nextBtn.hidden = !riding;
  musicHudNodes.playBtn.hidden = !needClick;

  const badge = !onlineMode ? 'Offline' : st.state === 'playing' ? (st.mode === 'stream' ? 'Live' : 'Online') : st.state === 'loading' ? 'Menyambung...' : st.state === 'need-click' ? 'Klik ▶' : 'Sintesis';

  if (nearHajatan) {
    const titleTxt = `♪ Hajatan · Remix Lampung`;
    const subTxt = `${hj.venue.label} (${Math.round(hj.dist)} m) · ${badge}${riding ? '' : ' · E mampir'}`;
    if (musicHudNodes.title.textContent !== titleTxt) musicHudNodes.title.textContent = titleTxt;
    if (musicHudNodes.sub.textContent !== subTxt) musicHudNodes.sub.textContent = subTxt;
  } else {
    const deck = playerDeckTitle(player.mode, player.spec);
    const titleTxt = `♪ ${track.name}`;
    const subTxt = !state.settings.music ? `${deck} · Musik global mati` : track.id === 'mati' ? `${deck} · Hening` : `${deck} · ${badge} · X ganti`;
    if (musicHudNodes.title.textContent !== titleTxt) musicHudNodes.title.textContent = titleTxt;
    if (musicHudNodes.sub.textContent !== subTxt) musicHudNodes.sub.textContent = subTxt;
  }

  if (!muted) {
    const beat = audio.beatLevel(nearHajatan ? 'hajatan' : 'any');
    const t = elapsed;
    musicHudNodes.bars[0].style.height = `${Math.round(4 + (0.35 + 0.65 * Math.abs(Math.sin(t * 7.4))) * (5 + beat * 7))}px`;
    musicHudNodes.bars[1].style.height = `${Math.round(5 + (0.4 + 0.6 * Math.abs(Math.cos(t * 9.2))) * (6 + beat * 6))}px`;
    musicHudNodes.bars[2].style.height = `${Math.round(4 + (0.3 + 0.7 * Math.abs(Math.sin(t * 6.1 + 1.1))) * (5 + beat * 7))}px`;
  }
}

function step(dt) {
  elapsed += dt;
  if (mode !== 'play') {
    // Kamera sinematik di layar judul: mengitari Menara Siger.
    const s = place('siger');
    const a = elapsed * 0.07 + 0.5;
    camera.position.set(s.x + Math.sin(a) * 62, world.y(s.x, s.z) + 24, s.z - 16 + Math.cos(a) * 62);
    camera.lookAt(s.x, world.y(s.x, s.z) + 13, s.z - 16);
    sky.update(17.1, new THREE.Vector3(s.x, 0, s.z), dt);
    updateEnvironment(elapsed, dt, sky, { wet: 0, rain: 0, cloud: 0.3 });
    sky.skyUniforms.uCover.value = 0.3;
    world.cull(s, scene.fog.far, 1);
    world.update(dt, elapsed);
    audio.tickMusic(false);
    return;
  }

  for (const code of input.pressed) {
    if (ui.busy) ui.key(code);
    else if (code === 'Escape') openPause();
    else if (code === 'KeyM') openMap();
    else if (code === 'KeyN') openJourneys();
    else if (code === 'KeyJ' || code === 'Tab') openJournal();
    else if (code === 'KeyC') openCustomizer();
    else if (code === 'KeyL') openPustaka();
    else if (code === 'KeyV') openMusicPicker();
    else if (code === 'KeyX') { audio.unlock(); game.cycleRideMusic(1); audio.online.kickAll(); }
    else if (code === 'KeyU') game.openShelterMenu();
    else if (code === 'KeyH') openHelp();
    else if (code === 'KeyP') game.takePhoto();
    else if (code === 'KeyB') game.callPatcher();
    else if (code === 'KeyG') game.crew.openPanel();
    else if (code === 'KeyK') game.street.honk();
    else if (code === 'KeyT') nextTime();
    else if (code === 'KeyE' || code === 'KeyF') {
      const action = game.actions().find((a) => 'Key' + a[0] === code);
      if (action) action[2]();
    }
  }

  if (!paused) {
    const frozen = ui.busy;
    if (frozen) input.dragX = input.dragY = input.wheel = 0;
    const controls = frozen ? { axis: () => ({ x: 0, y: 0 }), down: () => false, hit: () => false } : input;
    const wasGrounded = player.grounded;
    player.update(dt, controls, rig.yaw, elapsed);
    world.props.update(dt, player.pos);
    if (wasGrounded && !player.grounded && controls.hit('Space')) audio.play('jump');
    if (!frozen) {
      state.playSeconds += dt;
      game.clockHold = Math.max(0, (game.clockHold || 0) - dt);
      const fixed = TIMES[state.settings.time]?.hour;
      if (!game.clockHold) state.hour = fixed ?? (state.hour + dt / 40) % 24;
    }
    life.update(dt, player, elapsed, (q) => ui.toast(q), (big) => audio.play(big ? 'telolet' : 'horn'));
    const target = game.update(dt, elapsed);
    rig.update(dt, ui.busy ? { dragX: 0, dragY: 0, wheel: 0, down: () => false, axis: () => ({ x: 0, y: 0 }), lastDrag: input.lastDrag } : input, player, performance.now() / 1000);
    sky.update(state.hour, player.pos, dt);
    const sheltered = !!game.shelter;
    weather.update(dt, { camera, player, hour: state.hour, scene, baseFog, onThunder: () => audio.play('thunder'), running: !ui.busy, sheltered });
    updateEnvironment(elapsed, dt, sky, weather);
    player.wet = weather.wet;
    player.rain = weather.rain;
    updateAtmosphere(dt, { effects, player, life, weather, world, throttle: controls.axis().y > 0 ? 1 : 0, sheltered });
    effects.update(dt, (x, z) => world.ground(x, z), renderer.domElement.height, camera.fov, 1 - sky.night * 0.65);
    audio.rain(weather.rain, sheltered);
    world.cull(player.pos, scene.fog.far, 1);
    world.update(dt, elapsed);
    hud(target);
    miniTimer -= dt;
    if (miniTimer <= 0) { miniTimer = 0.05; map.drawMini(player, rig.yaw, target, game.route, game.hajatan.activeList()); }
    const action = ui.busy ? null : game.actions();
    const main = action?.find((a) => a[0] === 'E') || action?.find((a) => !a[1].startsWith('Panggil'));
    ui.prompt(main?.[0], main?.[1]);
    const nearSea = player.mode === 'boat' || world.y(player.pos.x, player.pos.z) < 1.6;
    audio.ambience(player.mode, player.speed * 1.4, nearSea, sky.night);
    saveTimer += dt;
    if (saveTimer > 8) { saveTimer = 0; persist(); }
  } else {
    audio.ambience('foot', 0, false, 0);
    audio.rain(0);
  }
  audio.tickMusic(game.festival, musicPickerOpen ? 'motor' : player.mode);
}

let last = performance.now();
let frames = 0, fpsAt = last, fps = 60;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  frames++;
  if (now - fpsAt > 1000) { fps = (frames * 1000) / (now - fpsAt); frames = 0; fpsAt = now; }
  step(dt);
  input.endFrame();
  renderer.render(scene, camera);
}

window.addEventListener('resize', resize);
window.addEventListener('beforeunload', persist);
document.addEventListener('visibilitychange', () => document.hidden && persist());
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });
window.addEventListener('keydown', (e) => {
  if (mode === 'title' && e.code === 'Escape') ui.close();
});

// Beri browser kesempatan menampilkan layar loading sebelum dunia dibangun.
setTimeout(() => {
  try {
    build();
    titleScreen();
    // Sekitar layar judul dimuat sekaligus.
    world.cull(place('siger'), 600, Infinity);
    resize();
    requestAnimationFrame(frame);
    if (import.meta.env.DEV) {
      window.__debug = {
        get game() { return game; }, get state() { return state; }, get fps() { return fps; },
        world, player, rig, renderer, scene, ui, life, weather, camera, sky, input, effects, audio,
        // Jalankan simulasi manual (berguna saat tab tidak terlihat).
        tick(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) { step(dt); input.endFrame(); } renderer.render(scene, camera); },
      };
    }
  } catch (err) {
    console.error(err);
    $('#loading').textContent = `Gagal memuat dunia: ${err.message}`;
  }
}, 60);
