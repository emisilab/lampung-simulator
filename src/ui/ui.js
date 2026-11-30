const $ = (s) => document.querySelector(s);

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat().filter((c) => c != null && c !== false));
  return el;
}

export class UI {
  constructor(audio, voice) {
    this.audio = audio;
    this.voice = voice;
    this.autoNext = true;
    this.playerName = 'Kamu';
    this.layer = $('#modal');
    this.stack = null; // modal aktif
    this.cache = {};
  }

  get busy() {
    return !!this.stack;
  }

  set(id, text) {
    if (this.cache[id] === text) return;
    this.cache[id] = text;
    $(id).textContent = text;
  }

  show(id, on) {
    $(id).hidden = !on;
  }

  toast(text, kind = '') {
    const el = h('div', { class: `toast ${kind}` }, text);
    const box = $('#toasts');
    // Pesan yang sama persis dan masih tampil tidak ditumpuk dua kali.
    if ([...box.children].some((c) => c.textContent === el.textContent && !c.classList.contains('out'))) return;
    box.append(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.classList.add('out'), 4200);
    setTimeout(() => el.remove(), 4700);
  }

  banner(title, sub) {
    const el = $('#banner');
    el.replaceChildren(h('b', {}, title), h('span', {}, sub));
    el.classList.remove('play');
    void el.offsetWidth;
    el.classList.add('play');
  }

  prompt(key, text) {
    const el = $('#prompt');
    const sig = text ? `${key}|${text}` : '';
    if (this.cache.prompt === sig) return;
    this.cache.prompt = sig;
    el.hidden = !text;
    if (text) el.replaceChildren(h('kbd', {}, key), ' ' + text);
  }

  // Satu modal pada satu waktu. onKey menerima kode tombol.
  open(node, { onKey = null, onClose = null, kind = '' } = {}) {
    this.close();
    this.layer.className = kind;
    this.layer.replaceChildren(node);
    this.layer.hidden = false;
    this.stack = { onKey, onClose };
  }

  close() {
    if (!this.stack) return;
    const { onClose } = this.stack;
    this.stack = null;
    this.layer.hidden = true;
    this.layer.replaceChildren();
    document.activeElement?.blur();
    onClose?.();
  }

  key(code) {
    this.stack?.onKey?.(code);
  }

  // lines: [nama, kalimat, suara?]. Kalimat bersuara bisa lanjut otomatis.
  dialog(lines) {
    return new Promise((resolve) => {
      let i = 0, shown = 0, timer = null, auto = null, turn = 0;
      const who = h('div', { class: 'who' });
      const text = h('p');
      const next = h('small', {}, 'Spasi / klik untuk lanjut · Esc lewati');
      const type = (line, perChar) => {
        clearInterval(timer);
        const start = performance.now();
        timer = setInterval(() => {
          shown = Math.min(line.length, Math.max(shown, Math.ceil((performance.now() - start) / perChar)));
          text.textContent = line.slice(0, shown);
          if (shown >= line.length) clearInterval(timer);
        }, 22);
      };
      const render = async () => {
        const [name, line, as] = lines[i];
        const mine = ++turn;
        const isMe = name === 'Kamu';
        who.textContent = isMe ? (this.playerName || 'Kamu') : name;
        who.dataset.me = isMe;
        shown = 0;
        text.textContent = '';
        clearTimeout(auto);
        clearInterval(timer);
        const speech = await this.voice.say(as || name, line);
        if (mine !== turn) return;
        type(line, speech ? (speech.duration * 880) / line.length : 11);
        speech?.ended.then((natural) => {
          if (natural && mine === turn && this.autoNext) auto = setTimeout(() => mine === turn && step(), 650);
        });
      };
      const step = () => {
        if (++i < lines.length) render();
        else this.close();
      };
      const advance = () => {
        const line = lines[i][1];
        if (shown < line.length) {
          clearInterval(timer);
          shown = line.length;
          text.textContent = line;
        } else step();
      };
      this.open(h('div', { class: 'dialog', onclick: advance }, who, text, next), {
        kind: 'low',
        onKey: (c) => {
          if (c === 'Escape') this.close();
          else if (['Space', 'Enter', 'KeyE'].includes(c)) advance();
        },
        onClose: () => {
          turn++;
          clearInterval(timer);
          clearTimeout(auto);
          this.voice.stop();
          resolve();
        },
      });
      render();
    });
  }

  choice(who, line, options, { as = who, silent = false } = {}) {
    return new Promise((resolve) => {
      let picked = null;
      const pick = (v) => {
        picked = v;
        this.close();
      };
      const label = who === 'Kamu' ? (this.playerName || 'Kamu') : who;
      this.open(
        h('div', { class: 'dialog' }, h('div', { class: 'who', 'data-me': String(who === 'Kamu') }, label), h('p', {}, line),
          h('div', { class: options.length > 3 ? 'row stack' : 'row' }, options.map((o, i) => h('button', { onclick: () => pick(o.value) }, `${i + 1}. ${o.label}`)))),
        {
          kind: 'low',
          onKey: (c) => {
            const n = Number(c.replace('Digit', '')) - 1;
            if (options[n]) pick(options[n].value);
            else if (c === 'Escape') this.close();
          },
          onClose: () => {
            this.voice.stop();
            resolve(picked);
          },
        },
      );
      if (!silent) this.voice.say(as, line);
    });
  }

  panel(title, body, { wide = false, onClose } = {}) {
    const node = h('section', { class: `panel${wide ? ' wide' : ''}` },
      h('header', {}, h('h2', {}, title), h('button', { class: 'x', onclick: () => this.close() }, 'Tutup (Esc)')),
      h('div', { class: 'content' }, body));
    return node;
  }
}
