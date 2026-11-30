// Daftar lengkap semua kalimat yang diucapkan: [pembicara, kalimat].
import * as C from './content.js';
import * as T from './talk.js';
import { streetLines } from './talk-street.js';

export const FOLK_VOICES = ['Warga', 'Warga Ibu'];

export function spokenLines() {
  const out = [];
  const add = (who, ...texts) => texts.forEach((t) => out.push([who, t]));
  const lines = (list) => list.forEach(([who, text]) => add(who, text));

  lines(C.INTRO);
  lines(C.FINALE);
  add('Tamong', ...C.TAMONG_HINTS, C.ALL_DONE, C.AFTER_END);
  for (const q of C.QUESTS) {
    lines(q.intro);
    lines(q.outro);
    add(q.npc.name, C.NOT_YET, C.RESUME_ASK, q.goal + '.');
  }
  for (const [name, t] of Object.entries(T.NPC_TALK)) {
    add(name, t.greet, t.daerah, t.jalan, t.pribadi[1], ...T.BYE, T.RIDDLE_RIGHT, T.RIDDLE_WRONG);
    for (const r of T.RIDDLES) add(name, r.ask, r.punch);
    add(T.ME, t.pribadi[0]);
  }
  add(T.ME, ...Object.values(T.TOPIC_ASK), T.RIDDLE_ASK, T.BYE_ME, ...T.BUMP_LINES, T.FLAT_LINE, ...T.FALL_LINES);
  for (const who of FOLK_VOICES) {
    add(who, ...C.TOWNSFOLK_LINES, ...T.FOLK_GREETS, ...T.FOLK_ROAD, ...T.BYE, T.RIDDLE_RIGHT, T.RIDDLE_WRONG);
    for (const r of T.RIDDLES) add(who, r.ask, r.punch);
  }
  add('Penjaga Warung', ...C.WARUNG_GOSSIP);
  add('Bang Parkir', ...C.PARKING_LINES);
  add('Pantun', ...C.PANTUN);
  add('Tukang Tambal', T.PATCHER_LINE, T.PATCHER_FREE);

  for (const [who, text] of streetLines()) add(who, text);

  const seen = new Set();
  return out.filter(([w, t]) => !seen.has(w + '|' + t) && seen.add(w + '|' + t));
}
