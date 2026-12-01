// Pola obrolan dan tebak-tebakan: dipakai mode cerita dan Jelajah 1:1.
import * as T from './talk.js';
import { ASK } from './talk-npc.js';

// Mengembalikan nilai pilihan tambahan (extra) yang dipilih, atau undefined kalau obrolan selesai.
export async function converse({ ui, tebak }, { name, as = name, greet, answers, extra = [] }) {
  const opts = { as };
  let first = true;
  for (;;) {
    const options = [
      ...extra,
      { label: T.TOPIC_ASK.daerah, value: 'daerah' },
      { label: T.TOPIC_ASK.jalan, value: 'jalan' },
      answers.pribadi && { label: answers.pribadi()[0], value: 'pribadi' },
      { label: T.RIDDLE_ASK, value: 'tebak' },
      { label: T.BYE_ME, value: 'pamit' },
    ].filter(Boolean);
    const pick = await ui.choice(name, greet, options, { ...opts, silent: !first });
    first = false;
    if (pick === null) return;
    if (pick === 'pamit') {
      const bye = T.BYE[Math.floor(Math.random() * T.BYE.length)];
      return ui.dialog([[T.ME, T.BYE_ME], [name, bye, as]]);
    }
    if (pick === 'tebak') await tebak(name, as);
    else if (pick === 'pribadi') {
      const [ask, reply] = answers.pribadi();
      await ui.dialog([[T.ME, ask], [name, reply, as]]);
    } else if (answers[pick]) await ui.dialog([[T.ME, ASK[pick] || T.TOPIC_ASK[pick]], [name, answers[pick](), as]]);
    else return pick;
  }
}

// state menyimpan urutan dan tebakan yang sudah dijawab; menang(prize) dipanggil sekali per tebakan benar.
export async function riddle({ ui, state, menang, simpan }, name, as) {
  const i = (state.riddleAt || 0) % T.RIDDLES.length;
  const r = T.RIDDLES[i];
  await ui.dialog([[T.ME, T.RIDDLE_ASK], [name, r.ask, as]]);
  const pick = await ui.choice(name, r.ask, r.options.map((label, value) => ({ label, value })), { as, silent: true });
  if (pick === null) return;
  state.riddleAt = i + 1;
  const right = pick === r.answer;
  const solved = (state.solved ||= []);
  if (right && !solved.includes(i)) {
    solved.push(i);
    menang(2000);
  }
  simpan();
  await ui.dialog([[name, right ? T.RIDDLE_RIGHT : T.RIDDLE_WRONG, as], [name, r.punch, as]]);
}
