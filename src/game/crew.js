// Teman jalan: warga yang diajak berpetualang bersama (maksimal dua). Masing-masing punya peran
// yang benar-benar membantu: memungut koin, menunjuk gulungan pantun, menambal ban, dan lain-lain.
import { h } from '../ui/ui.js';
import { MAX_CREW, rapportTier, compass, distanceWords, leavesOnTheft } from './npc-rules.js';
import { CREW, COMMON, ROLES } from './talk-npc.js';
import { REP_EVENT, clampRep, repTier } from './vehicle-rules.js';
import { isNight } from './street-rules.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const ADVICE = [
  'Jangan terburu-buru. Jalan rusak tidak lari ke mana-mana.',
  'Sapa orang dengan baik, nanti dibalas baik.',
  'Pinjam itu bagus. Merampas hanya bikin hidup tidak tenang.',
  'Kalau lelah, istirahat. Motor juga butuh minum.',
];

export class Crew {
  constructor(game) {
    this.game = game;
    this.members = [];
    this.timers = { chat: 40, bekal: 120, tunjuk: 25, pandu: 60, nasihat: 90 };
    this.lastNight = null;
    this.lastWet = false;
    this.lastPlace = null;
    const crowd = game.life.crowd;
    for (const id of game.state.crew || []) {
      const a = crowd.byId(id);
      if (a && this.members.length < MAX_CREW) this.attach(a);
    }
    game.state.crew = this.members.map((a) => a.id);
  }

  get size() {
    return this.members.length;
  }

  has(role) {
    return this.members.some((a) => a.p.role === role);
  }

  isMember(a) {
    return this.members.includes(a);
  }

  attach(a) {
    a.slot = this.members.length;
    this.members.push(a);
    this.game.life.crowd.setCrew(a, true);
    const jalu = this.game.player.ride;
    if (jalu && this.game.player.mode === 'motor') this.boardOne(a, jalu);
  }

  recruit(a) {
    const g = this.game;
    this.attach(a);
    g.state.crew = this.members.map((m) => m.id);
    this.rep('ajak');
    g.audio.play('ok');
    g.ui.toast(`${a.p.name} ikut berpetualang. Peran: ${ROLES[a.p.role].name}. Tekan G untuk melihat rombongan.`, 'good');
    g.persist();
  }

  dismiss(a, quiet = false) {
    const i = this.members.indexOf(a);
    if (i < 0) return;
    const g = this.game;
    this.members.splice(i, 1);
    this.members.forEach((m, k) => (m.slot = k));
    const crowd = g.life.crowd;
    if (a.ride) crowd.unboard(a, g.player.pos.x + 1.4, g.player.pos.z);
    crowd.setCrew(a, false);
    g.state.crew = this.members.map((m) => m.id);
    if (!quiet) g.ui.toast(`${a.p.name} pamit dari rombongan.`);
    g.persist();
  }

  rep(event) {
    const { state } = this.game;
    state.rep = clampRep((state.rep ?? 50) + (REP_EVENT[event] ?? 0));
  }

  // Posisi teman yang sedang berjalan kaki; ikut memungut koin dan panen.
  points(role) {
    return this.members.filter((a) => !a.ride && a.mesh.visible && (!role || a.p.role === role)).map((a) => a.mesh.position);
  }

  // ---------- Naik kendaraan ----------
  boardOne(a, v) {
    const used = new Set(this.members.filter((m) => m.ride && m.ride.vehicle === v).map((m) => m.ride.seat));
    for (let s = 1; s < v.spec.seats.length; s++)
      if (!used.has(s)) return this.game.life.crowd.board(a, v, s), true;
    return false;
  }

  boardAll(v) {
    const crowd = this.game.life.crowd;
    for (const a of this.members) {
      if (a.ride) continue;
      if (!this.boardOne(a, v)) crowd.say(a, pick(CREW.motorOnly), 3);
    }
  }

  unboardAll(v) {
    const crowd = this.game.life.crowd, m = v.mesh;
    let k = 0;
    for (const a of this.members) {
      if (!a.ride || a.ride.vehicle !== v) continue;
      const side = k++ % 2 ? 1 : -1;
      crowd.unboard(a, m.position.x + Math.cos(m.rotation.y) * 1.8 * side, m.position.z - Math.sin(m.rotation.y) * 1.8 * side);
    }
  }

  // ---------- Kejadian ----------
  speak(a, text, secs = 3.4) {
    this.game.life.crowd.say(a, text, secs);
  }

  someone() {
    return this.members.length ? this.members[Math.floor(Math.random() * this.members.length)] : null;
  }

  onEvent(kind) {
    const a = this.someone();
    if (kind === 'rampas') {
      for (const m of [...this.members]) {
        if (leavesOnTheft(m.p)) {
          this.speak(m, pick(CREW.rampas), 3);
          this.game.ui.toast(`${m.p.name} kecewa dan meninggalkan rombonganmu.`);
          setTimeout(() => this.dismiss(m, true), 1200);
        } else this.speak(m, 'Wah, berani juga kamu...', 2.4);
      }
    } else if (a && CREW[kind]) this.speak(a, pick(CREW[kind]));
  }

  // ---------- Per frame ----------
  update(dt) {
    const g = this.game, pl = g.player, state = g.state;
    if (!this.members.length) return;
    const busy = g.ui.busy;
    const T = this.timers;
    // Bergumam menanggapi keadaan.
    const night = isNight(state.hour);
    if (this.lastNight !== null && night && !this.lastNight) this.onEvent('night');
    this.lastNight = night;
    const wet = pl.wet > 0.5;
    if (wet && !this.lastWet) this.onEvent('rain');
    this.lastWet = wet;
    if (g.currentPlace !== this.lastPlace) {
      if (g.currentPlace) this.onEvent('town');
      this.lastPlace = g.currentPlace;
    }
    for (const a of this.members) {
      if (a.catchUp) {
        a.catchUp = false;
        this.speak(a, pick(CREW.catchUp), 3);
      }
    }
    if (busy) return;
    for (const k of Object.keys(T)) T[k] -= dt;
    if (T.chat <= 0) {
      T.chat = 45 + Math.random() * 60;
      const a = this.someone();
      if (a && !pl.speed) this.speak(a, pick(CREW.idle));
    }
    // Peran membantu.
    for (const a of this.members) {
      switch (a.p.role) {
        case 'dagang':
        case 'bekal':
          if (T.bekal <= 0 && pl.boost <= 0) {
            T.bekal = a.p.role === 'dagang' ? 260 : 320;
            pl.boost = a.p.role === 'dagang' ? 25 : 35;
            this.speak(a, a.p.role === 'dagang' ? 'Gorengan hangat! Makan dulu biar bertenaga.' : 'Ini bekal dari rumah. Dimakan, ya.');
            g.audio.play('coin');
            g.ui.toast(`${a.p.name} membagi bekal: tenaga naik sebentar.`, 'good');
          }
          break;
        case 'penunjuk':
          if (T.tunjuk <= 0) {
            T.tunjuk = 55;
            const hint = this.scrollHint(a);
            if (hint) this.speak(a, hint, 5);
          }
          break;
        case 'pemandu':
          if (T.pandu <= 0 && g.currentPlace && g.currentPlace.id !== a.toldAbout) {
            a.toldAbout = g.currentPlace.id;
            T.pandu = 90;
            this.speak(a, g.currentPlace.desc, 6);
          }
          break;
        case 'penasihat':
          if (T.nasihat <= 0) {
            T.nasihat = 120;
            this.speak(a, pick(ADVICE), 5);
            state.rep = clampRep((state.rep ?? 50) + 0.4);
          }
          break;
        case 'montir':
          // Ban bocor di pinggir jalan: montir langsung menambal.
          if (pl.mode === 'motor' && pl.tire <= 0 && Math.abs(pl.speed) < 1) {
            a.fixing = (a.fixing || 0) + dt;
            if (a.fixing > 3.5) {
              a.fixing = 0;
              pl.tire = 100;
              if (pl.ride === pl.jalu) state.tire = 100;
              if (pl.ride) pl.ride.flatNoted = false;
              this.speak(a, 'Beres! Ban sudah saya tambal, gratis.', 4);
              g.audio.play('ok');
            }
          } else a.fixing = 0;
          break;
        default:
      }
    }
  }

  scrollHint(a) {
    const g = this.game, p = g.player.pos;
    let best = null, bd = 260;
    for (const s of g.scrolls) {
      if (!s.mesh.visible) continue;
      const d = Math.hypot(s.mesh.position.x - p.x, s.mesh.position.z - p.z);
      if (d < bd) { bd = d; best = s; }
    }
    if (!best) return null;
    return `Hei! Saya lihat sesuatu berkilau di arah ${compass(best.mesh.position.x - p.x, best.mesh.position.z - p.z)}, sekitar ${distanceWords(bd)}.`;
  }

  shopFactor() {
    return this.has('dagang') ? 0.8 : 1;
  }

  // ---------- Daftar rombongan (tombol G) ----------
  openPanel() {
    const { ui, state } = this.game;
    const render = () => {
      const rep = state.rep ?? 50;
      const rows = this.members.map((a) => h('li', {},
        h('b', {}, `${a.p.name} · ${a.p.title}`),
        h('span', {}, `${ROLES[a.p.role].name} · ${rapportTier(state.rapport?.[a.id] || 0)}`),
        h('p', {}, ROLES[a.p.role].desc),
        h('button', { onclick: () => { this.speak(a, COMMON.bye, 3); this.dismiss(a); ui.close(); this.openPanel(); } }, 'Pamit di sini')));
      const body = h('div', {},
        h('p', { class: 'summary' }, `Nama baik: ${repTier(rep)} (${Math.round(rep)}) · Rombongan ${this.members.length}/${MAX_CREW}`),
        rows.length ? h('ul', { class: 'quests' }, rows) : h('p', {}, 'Belum ada teman jalan. Ngobrol dengan warga beberapa kali sampai akrab, lalu pilih "Ikut jalan bareng, yuk!". Warga yang namanya baik di matamu lebih mudah diajak.'),
        h('p', { class: 'mode-note' }, 'Teman jalan ikut naik motor, sepeda, mobil, atau angkot selama kursinya cukup. Kalau kamu merampas kendaraan, yang jujur akan pergi.'));
      return ui.panel('Rombongan', body);
    };
    ui.open(render(), { onKey: (c) => (c === 'Escape' || c === 'KeyG') && ui.close() });
  }
}
