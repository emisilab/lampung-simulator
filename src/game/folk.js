// Ngobrol dengan warga biasa: mereka mengingatmu, punya kabar sendiri, bisa dimintai tolong,
// dan kalau sudah akrab bisa diajak jalan bareng.
import { place } from '../world/geo.js';
import { QUESTS, TOWNSFOLK_LINES } from './content.js';
import * as T from './talk.js';
import { ASK, TALK, COMMON } from './talk-npc.js';
import { rapportTier, tagName, joinVerdict, compass, distanceWords } from './npc-rules.js';
import { isNight } from './street-rules.js';
import { REP_EVENT, clampRep } from './vehicle-rules.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const money = (n) => 'Rp' + n.toLocaleString('id-ID');

export const rapportOf = (state, a) => state.rapport?.[a.id] || 0;

function bump(state, a, n = 1) {
  state.rapport ||= {};
  state.rapport[a.id] = Math.min(20, rapportOf(state, a) + n);
}

// Sapaan sesuai seberapa kenal dan seberapa baik namamu di matanya.
export function greetingFor(state, a) {
  const rap = rapportOf(state, a), rep = state.rep ?? 50;
  if (rep < 25) return pick(COMMON.bad);
  if (rap >= 5) return pick(COMMON.friend);
  if (rap >= 2) return pick(COMMON.known);
  return pick(TALK[a.p.arch].greet);
}

// Kabar: kadang urusan warga sendiri, kadang kabar misi orang lain di daerah itu.
function news(state, a) {
  const t = TALK[a.p.arch];
  const open = QUESTS.filter((q) => !state.done.includes(q.id));
  const roll = Math.random();
  if (open.length && roll < 0.35) {
    const q = pick(open);
    return `Katanya ${q.npc.name} di ${place(q.place).name} lagi butuh bantuan: ${q.title}. Kalau lewat sana, mampirlah.`;
  }
  if (roll < 0.5) return `Saya sih lagi memikirkan ${a.p.worry}. Kalau hobi, ya ${a.p.hobby}.`;
  return pick(t.news);
}

function doing(a) {
  if (a.act === 'shelter') return 'Berteduh, Dek. Hujannya deras sekali.';
  if (a.act === 'rest') return 'Istirahat sebentar. Capek juga ternyata.';
  if (a.act === 'eat') return 'Makan dulu. Perut jangan diajak berdebat.';
  return TALK[a.p.arch].job;
}

// Permintaan tolong sesuai peran. Mengembalikan teks balasan; efeknya langsung diterapkan.
async function service(game, a) {
  const { state, player: pl, ui, audio, persist } = game;
  const role = a.p.role, rap = rapportOf(state, a);
  const now = performance.now() / 1000;
  if (a.helpedAt && now - a.helpedAt < 60) return 'Tadi kan sudah dibantu. Sebentar, ya.';
  const done = (text) => {
    a.helpedAt = now;
    bump(state, a);
    persist();
    return text;
  };
  const p = pl.pos;
  switch (role) {
    case 'montir': {
      if (pl.tire >= 100) return 'Ban kamu sehat. Cuma motor yang rewel kalau dikasih kopi, ya.';
      const cost = rap >= 5 ? 0 : 6000;
      if (state.money < cost) return 'Uangnya kurang. Datang lagi kalau sudah ada.';
      state.money -= cost;
      pl.tire = 100;
      if (pl.ride === pl.jalu || !pl.ride) state.tire = 100;
      else pl.ride.flatNoted = false;
      audio.play('ok');
      ui.toast(cost ? `Ban ditambal: -${money(cost)}` : 'Ban ditambal gratis, tanda persahabatan.', 'good');
      return done('Sudah. Dikencangin juga bautnya. Jangan ngebut di lubang, ya.');
    }
    case 'dagang': {
      if (state.money < 5000) return 'Uangnya kurang. Utang dulu juga boleh, tapi saya catat.';
      state.money -= 5000;
      pl.boost = Math.max(pl.boost, 40);
      audio.play('coin');
      ui.toast('Gorengan dan kopi: -Rp5.000, tenaga naik 40 detik.', 'good');
      return done('Nih, masih hangat. Habis ini kuat naik gunung.');
    }
    case 'bekal': {
      if (rap < 2) return 'Kita belum akrab, Nak. Ngobrol dulu beberapa kali, baru saya bawakan bekal.';
      pl.boost = Math.max(pl.boost, 35);
      audio.play('ok');
      ui.toast('Bekal dari rumah: tenaga naik 35 detik.', 'good');
      return done('Sudah, dimakan. Jangan sampai kurus, nanti ibumu mengira saya yang salah.');
    }
    case 'penunjuk':
    case 'pemungut': {
      let best = null, bd = 400;
      for (const s of game.scrolls) {
        if (!s.mesh.visible) continue;
        const d = Math.hypot(s.mesh.position.x - p.x, s.mesh.position.z - p.z);
        if (d < bd) { bd = d; best = s; }
      }
      if (!best) return 'Tidak ada yang berkilau di sekitar sini. Coba daerah lain.';
      return done(`Ada gulungan pantun di arah ${compass(best.mesh.position.x - p.x, best.mesh.position.z - p.z)}, sekitar ${distanceWords(bd)}. Rahasia, ya!`);
    }
    case 'pemandu': {
      const target = game.target();
      if (target && state.stage !== 'intro') {
        const d = Math.hypot(target.x - p.x, target.z - p.z);
        return done(`Tujuanmu ke arah ${compass(target.x - p.x, target.z - p.z)}, sekitar ${distanceWords(d)}. ${target.text}.`);
      }
      return done(game.currentPlace?.desc || 'Jalan-jalan saja dulu. Banyak yang menarik di Lampung.');
    }
    case 'penasihat': {
      state.rep = clampRep((state.rep ?? 50) + 1);
      return done('Dengar nasihat orang tua: pinjamlah dengan baik, jangan ambil yang bukan hakmu. Orang ingat kebaikan dan keburukan sama lamanya.');
    }
    case 'pengawal': {
      let best = null, bd = 900;
      for (const post of game.street.posts) {
        const d = Math.hypot(post.x - p.x, post.z - p.z);
        if (d < bd) { bd = d; best = post; }
      }
      const tip = isNight(state.hour) ? 'Malam begini jangan melaju sendirian di jalan sepi.' : 'Siang aman, tapi tetap waspada.';
      return done(best ? `Pos ronda terdekat ke arah ${compass(best.x - p.x, best.z - p.z)}, sekitar ${distanceWords(bd)}. ${tip}` : tip);
    }
    default:
      return 'Maaf, saya tidak bisa membantu soal itu.';
  }
}

export async function chatAgent(game, a) {
  const { state, ui, crew } = game;
  const crowd = game.life.crowd;
  a.talking = true;
  const rap = rapportOf(state, a);
  const t = TALK[a.p.arch];
  const name = tagName(a.p, rap + 1); // sesudah ngobrol, namanya sudah dikenal
  const as = a.voice;
  const member = crew.isMember(a);
  const vehicle = game.rides.fleet.parked.find((v) => v.owner === a.id && Math.hypot(v.mesh.position.x - a.mesh.position.x, v.mesh.position.z - a.mesh.position.z) < 40);
  try {
    const extra = [
      { label: ASK.doing, value: 'doing' }, { label: ASK.news, value: 'news' },
      { label: ASK.help, value: 'help' },
      member ? { label: ASK.part, value: 'pisah' } : { label: ASK.join, value: 'join' },
      vehicle && !member && { label: ASK.lend, value: 'lend' },
    ].filter(Boolean);
    const greet = member ? COMMON.ready : greetingFor(state, a);
    const pickd = await game.converse({
      name, as, greet, model: a.mesh, extra,
      answers: {
        daerah: () => pick(TOWNSFOLK_LINES), jalan: () => pick(T.FOLK_ROAD),
        doing: () => doing(a), news: () => news(state, a),
      },
    });
    state.rep = clampRep((state.rep ?? 50) + REP_EVENT.ngobrol);
    if (pickd === 'help') {
      await ui.dialog([[T.ME, ASK.help], [name, t.help, as]]);
      const text = await service(game, a);
      await ui.dialog([[name, text, as]]);
    } else if (pickd === 'join') await invite(game, a, name, as);
    else if (pickd === 'pisah') {
      await ui.dialog([[T.ME, ASK.part], [name, COMMON.bye, as]]);
      crew.dismiss(a);
    } else if (pickd === 'lend') {
      await ui.dialog([[T.ME, ASK.lend]]);
      const fee = game.rides.fee(vehicle.kind);
      await game.rides.lend(vehicle, fee, a);
    }
    bump(state, a);
    game.persist();
  } finally {
    a.talking = false;
    crowd.clearBubble(a);
  }
}

async function invite(game, a, name, as) {
  const { state, ui, crew } = game;
  const t = TALK[a.p.arch];
  const verdict = joinVerdict(a.p, {
    rep: state.rep ?? 50, rapport: rapportOf(state, a), crew: crew.size, hour: state.hour, activity: a.act, night: isNight(state.hour),
  });
  await ui.dialog([[T.ME, ASK.join]]);
  if (!verdict.ok) {
    await ui.dialog([[name, verdict.why === 'sibuk' ? t.no : COMMON.refuse[verdict.why], as]]);
    return;
  }
  await ui.dialog([[name, t.yes, as], [name, COMMON.joined, as]]);
  crew.recruit(a);
}
