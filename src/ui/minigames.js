// Empat mini-game. Masing-masing mengembalikan Promise<boolean> (menang/tidak).
import { h } from './ui.js';
import { clamp } from '../core/math.js';

function shell(ui, title, help, body, run) {
  return new Promise((resolve) => {
    let raf = 0, done = false, result = false, onKey = () => {};
    const timers = new Set();
    const api = {
      key: (fn) => (onKey = fn),
      loop(fn) {
        let last = performance.now();
        const tick = (now) => {
          if (done) return;
          fn(Math.min(0.05, (now - last) / 1000));
          last = now;
          raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      wait: (ms, fn) => {
        const t = setTimeout(() => { timers.delete(t); if (!done) fn(); }, ms);
        timers.add(t);
      },
      finish(win) {
        if (done) return;
        done = true;
        result = win;
        cancelAnimationFrame(raf);
        ui.audio.play(win ? 'ok' : 'fail');
        setTimeout(() => ui.close(), 900);
      },
    };
    const start = h('button', { class: 'big', onclick: () => begin() }, 'Mulai (Enter)');
    const stage = h('div', { class: 'stage' }, start);
    let started = false;
    const begin = () => {
      if (started) return;
      started = true;
      stage.replaceChildren(body);
      run(api);
    };
    ui.open(h('section', { class: 'panel game' }, h('header', {}, h('h2', {}, title), h('button', { class: 'x', onclick: () => ui.close() }, 'Batal (Esc)')), h('p', { class: 'help' }, help), stage), {
      onKey: (c) => {
        if (c === 'Escape') ui.close();
        else if (!started && (c === 'Enter' || c === 'Space')) begin();
        else if (!done) onKey(c);
      },
      onClose: () => {
        done = true;
        cancelAnimationFrame(raf);
        timers.forEach(clearTimeout);
        resolve(result);
      },
    });
  });
}

function ulek(ui) {
  const zone = h('i', { class: 'zone' }), pin = h('i', { class: 'pin' });
  const info = h('p', { class: 'score' }), say = h('p', { class: 'say' }, 'Tekan SPASI saat jarum di zona hijau.');
  const hit = h('button', { class: 'big' }, 'ULEK! (Spasi)');
  const body = h('div', {}, info, h('div', { class: 'bar' }, zone, pin), say, hit);
  return shell(ui, 'Ulek Sambal Seruit', 'Kumpulkan 8 ulekan pas. Tiga kali meleset, cobek menyerah.', body, (api) => {
    let x = 0, dir = 1, good = 0, miss = 0, speed = 0.7, center = 0.5, width = 0.24;
    const place = () => {
      zone.style.left = `${(center - width / 2) * 100}%`;
      zone.style.width = `${width * 100}%`;
      info.textContent = `Pas ${good}/8 · Meleset ${miss}/3`;
    };
    const strike = () => {
      if (good >= 8 || miss >= 3) return;
      if (Math.abs(x - center) <= width / 2 + 0.012) {
        good++;
        ui.audio.play('thud');
        ui.audio.play('pick');
        say.textContent = ['Mantap!', 'Terasinya menyatu!', 'Harum, tetangga sampai nengok.', 'Wawai!'][good % 4];
        speed += 0.09;
        width = Math.max(0.13, width - 0.014);
        center = 0.2 + Math.random() * 0.6;
      } else {
        miss++;
        ui.audio.play('thud');
        say.textContent = ['Cabainya loncat ke mata!', 'Itu cobek, bukan drum.', 'Bi Sari menghela napas panjang.'][miss - 1];
      }
      place();
      if (good >= 8) api.finish(true);
      if (miss >= 3) api.finish(false);
    };
    hit.addEventListener('click', strike);
    api.key((c) => c === 'Space' && strike());
    api.loop((dt) => {
      x += dir * speed * dt;
      if (x > 1) { x = 1; dir = -1; }
      if (x < 0) { x = 0; dir = 1; }
      pin.style.left = `${x * 100}%`;
    });
    place();
  });
}

function tapis(ui) {
  const names = ['Pucuk Rebung', 'Kapal', 'Gajah', 'Bintang'];
  const info = h('p', { class: 'score' });
  let press = () => {};
  const pads = names.map((n, i) => h('button', { class: `motif m${i}`, onclick: () => press(i) }, h('i'), h('span', {}, `${i + 1}. ${n}`)));
  const body = h('div', {}, info, h('div', { class: 'motifs' }, pads));
  return shell(ui, 'Sulam Motif Tapis', 'Lihat motif yang menyala, lalu ulangi urutannya (klik atau tombol 1–4). 4 ronde, boleh salah sekali.', body, (api) => {
    const seq = [];
    let round = 0, at = 0, listening = false, mistakes = 0;
    const tones = [392, 494, 587, 740];
    const flash = (i) => {
      pads[i].classList.add('lit');
      ui.audio.tone(tones[i], 0.35, { type: 'triangle', vol: 0.22 });
      api.wait(380, () => pads[i].classList.remove('lit'));
    };
    const play = () => {
      listening = false;
      at = 0;
      info.textContent = `Ronde ${round}/4 · Perhatikan...`;
      seq.forEach((m, k) => api.wait(700 + k * 600, () => flash(m)));
      api.wait(700 + seq.length * 600, () => {
        listening = true;
        info.textContent = `Ronde ${round}/4 · Giliranmu (${seq.length} motif)`;
      });
    };
    const nextRound = () => {
      round++;
      while (seq.length < round + 2) seq.push(Math.floor(Math.random() * 4));
      play();
    };
    press = (i) => {
      if (!listening) return;
      flash(i);
      if (seq[at] !== i) {
        listening = false;
        if (++mistakes > 1) return api.finish(false);
        info.textContent = 'Benang kusut! Atu Melia kasih satu kesempatan lagi.';
        return api.wait(1300, play);
      }
      if (++at === seq.length) {
        listening = false;
        if (round === 4) return api.finish(true);
        info.textContent = 'Rapi! Lanjut.';
        api.wait(900, nextRound);
      }
    };
    api.key((c) => {
      const n = Number(c.replace('Digit', '')) - 1;
      if (n >= 0 && n < 4) press(n);
    });
    nextRound();
  });
}

function kopi(ui) {
  const W = 560, H = 300;
  const canvas = h('canvas', { width: W, height: H, class: 'field' });
  const info = h('p', { class: 'score' });
  const body = h('div', {}, info, canvas);
  return shell(ui, 'Petik Merah', 'Klik buah kopi MERAH. Petik 18 dalam 30 detik. Buah hijau mengurangi 2.', body, (api) => {
    const g = canvas.getContext('2d');
    const berries = [];
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 7; c++)
        berries.push({ x: 50 + c * 77 + (r % 2) * 14, y: 52 + r * 66, age: Math.random() * 3, ripe: 1.2 + Math.random() * 4, pop: 0 });
    let score = 0, left = 30;
    const stage = (b) => (b.age < b.ripe ? 'green' : b.age < b.ripe + 2.6 ? 'red' : 'black');
    const reset = (b) => { b.age = 0; b.ripe = 1.4 + Math.random() * 4.5; };
    canvas.addEventListener('pointerdown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * W, y = ((e.clientY - rect.top) / rect.height) * H;
      const b = berries.find((k) => Math.hypot(k.x - x, k.y - y) < 24);
      if (!b || b.pop > 0) return;
      const s = stage(b);
      if (s === 'red') { score++; ui.audio.play('pick'); }
      else { score = Math.max(0, score - (s === 'green' ? 2 : 1)); ui.audio.play('thud'); }
      b.pop = 0.35;
      if (score >= 18) api.finish(true);
    });
    api.loop((dt) => {
      left -= dt;
      g.fillStyle = '#23451f';
      g.fillRect(0, 0, W, H);
      for (const b of berries) {
        b.age += dt;
        if (stage(b) === 'black' && b.age > b.ripe + 4.2) reset(b);
        g.fillStyle = '#3d7a33';
        g.beginPath();
        g.ellipse(b.x - 18, b.y - 12, 22, 10, -0.6, 0, 7);
        g.ellipse(b.x + 19, b.y - 10, 22, 10, 0.6, 0, 7);
        g.fill();
        if (b.pop > 0) {
          b.pop -= dt;
          if (b.pop <= 0) reset(b);
          continue;
        }
        const s = stage(b);
        g.fillStyle = s === 'green' ? '#8bc34a' : s === 'red' ? '#e0332a' : '#3b1712';
        g.beginPath();
        g.arc(b.x, b.y + 3, s === 'green' ? 13 : 16, 0, 7);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.45)';
        g.beginPath();
        g.arc(b.x - 5, b.y - 2, 4, 0, 7);
        g.fill();
      }
      info.textContent = `Petik ${score}/18 · Sisa ${Math.max(0, Math.ceil(left))} detik`;
      if (left <= 0) api.finish(score >= 18);
    });
  });
}

function surf(ui) {
  const W = 560, H = 300;
  const canvas = h('canvas', { width: W, height: H, class: 'field' });
  const info = h('p', { class: 'score' });
  const held = { l: false, r: false };
  const btn = (k, label) => h('button', { class: 'big', onpointerdown: () => (held[k] = true), onpointerup: () => (held[k] = false), onpointerleave: () => (held[k] = false) }, label);
  const body = h('div', {}, info, canvas, h('div', { class: 'row' }, btn('l', 'Condong kiri (A)'), btn('r', 'Condong kanan (D)')));
  const codes = new Set();
  const down = (e) => codes.add(e.code), up = (e) => codes.delete(e.code);
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  return shell(ui, 'Selancar Krui', 'Tahan A atau D untuk melawan goyangan. Bertahan 22 detik tanpa terguling.', body, (api) => {
    const g = canvas.getContext('2d');
    let tilt = 0, vel = 0, t = 0, push = 0, pushTimer = 1.5;
    api.loop((dt) => {
      t += dt;
      pushTimer -= dt;
      if (pushTimer <= 0) {
        pushTimer = 0.7 + Math.random() * 1.3;
        push = (Math.random() < 0.5 ? -1 : 1) * (0.7 + Math.random() * 0.9 + t * 0.035);
      }
      const lean = (held.r || codes.has('KeyD') || codes.has('ArrowRight') ? 1 : 0) - (held.l || codes.has('KeyA') || codes.has('ArrowLeft') ? 1 : 0);
      vel += (push + tilt * 0.9 + lean * 4.2) * dt;
      vel *= Math.exp(-2.1 * dt);
      tilt += vel * dt;
      g.fillStyle = '#8fd3f0';
      g.fillRect(0, 0, W, H);
      for (let layer = 0; layer < 3; layer++) {
        g.fillStyle = ['#2f9fc0', '#177e9f', '#0f5f80'][layer];
        g.beginPath();
        g.moveTo(0, H);
        for (let x = 0; x <= W; x += 10)
          g.lineTo(x, 170 + layer * 36 + Math.sin(x * 0.018 + t * (2 + layer) + layer) * (26 - layer * 5));
        g.lineTo(W, H);
        g.fill();
      }
      const y = 165 + Math.sin(W / 2 * 0.018 + t * 2) * 22;
      g.save();
      g.translate(W / 2, y);
      g.rotate(tilt * 0.9);
      g.fillStyle = '#f4c430';
      g.beginPath();
      g.ellipse(0, 4, 78, 9, 0, 0, 7);
      g.fill();
      g.strokeStyle = '#24140f';
      g.lineWidth = 9;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(-18, 0); g.lineTo(0, -28); g.lineTo(18, 0);
      g.moveTo(0, -28); g.lineTo(0, -62);
      g.moveTo(-34, -48); g.lineTo(0, -56); g.lineTo(34, -48);
      g.stroke();
      g.fillStyle = '#c98e62';
      g.beginPath();
      g.arc(0, -76, 12, 0, 7);
      g.fill();
      g.restore();
      // Meteran keseimbangan
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(130, 16, 300, 14);
      g.fillStyle = '#5ac46a';
      g.fillRect(230, 16, 100, 14);
      g.fillStyle = Math.abs(tilt) > 0.65 ? '#e0332a' : '#fff';
      g.fillRect(280 + clamp(tilt, -1, 1) * 146 - 4, 11, 8, 24);
      info.textContent = `Bertahan ${Math.min(22, Math.floor(t))}/22 detik`;
      if (Math.abs(tilt) >= 1) { ui.audio.play('splash'); api.finish(false); }
      else if (t >= 22) api.finish(true);
    });
  }).finally(() => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  });
}

export const MINIGAMES = { ulek, tapis, kopi, surf };
