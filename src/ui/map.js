import { PLACES, ISLANDS } from '../world/geo.js';
import { h } from './ui.js';

const SIZE = 640;
const BOUND = 2750; // area dunia yang digambar di peta

export class GameMap {
  constructor(world) {
    this.world = world;
    this.base = this.render();
    this.mini = document.querySelector('#minimap');
  }

  px(v) {
    return ((v + BOUND) / (BOUND * 2)) * SIZE;
  }

  render() {
    const c = document.createElement('canvas');
    c.width = c.height = SIZE;
    const g = c.getContext('2d');
    const img = g.createImageData(SIZE, SIZE);
    for (let j = 0; j < SIZE; j++)
      for (let i = 0; i < SIZE; i++) {
        const x = (i / SIZE) * BOUND * 2 - BOUND, z = (j / SIZE) * BOUND * 2 - BOUND;
        const hgt = this.world.y(x, z);
        const rgb = hgt < -3 ? [22, 92, 122] : hgt < 0 ? [38, 128, 150] : hgt < 1.4 ? [224, 202, 140]
          : hgt < 20 ? [108, 158, 70] : hgt < 60 ? [76, 128, 62] : hgt < 140 ? [60, 100, 58] : [140, 132, 112];
        img.data.set([...rgb, 255], (j * SIZE + i) * 4);
      }
    g.putImageData(img, 0, 0);
    g.lineJoin = g.lineCap = 'round';
    for (const [w, color] of [[3.6, '#3b2a1c'], [1.7, '#f6dc8a']]) {
      g.lineWidth = w;
      g.strokeStyle = color;
      for (const road of this.world.terrain.roads) {
        g.beginPath();
        road.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](this.px(p.x), this.px(p.z)));
        g.stroke();
      }
    }
    // Ruas rusak ditandai merah-oranye.
    g.lineWidth = 1.9;
    g.strokeStyle = '#e0522a';
    this.world.terrain.roads.forEach((road, ri) => {
      for (let i = 1; i < road.length; i++) {
        if (this.world.potholes.levels[ri][i] < 2) continue;
        g.beginPath();
        g.moveTo(this.px(road[i - 1].x), this.px(road[i - 1].z));
        g.lineTo(this.px(road[i].x), this.px(road[i].z));
        g.stroke();
      }
    });
    return c;
  }

  dot(g, x, y, r, fill) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 1.5;
    g.strokeStyle = '#24140f';
    g.stroke();
  }

  arrow(g, x, y, heading, s) {
    g.save();
    g.translate(x, y);
    g.rotate(Math.PI - heading);
    g.beginPath();
    g.moveTo(0, -s);
    g.lineTo(s * 0.7, s * 0.8);
    g.lineTo(0, s * 0.4);
    g.lineTo(-s * 0.7, s * 0.8);
    g.closePath();
    g.fillStyle = '#e23b2e';
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#fff';
    g.stroke();
    g.restore();
  }

  drawMini(player, camYaw, target) {
    const g = this.mini.getContext('2d');
    const S = this.mini.width, zoom = 5.4, R = S / 2;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(R, R, R - 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#165c7a';
    g.fillRect(0, 0, S, S);
    g.translate(R, R);
    g.rotate(camYaw - Math.PI); // arah pandang selalu di atas
    g.scale(zoom, zoom);
    g.drawImage(this.base, -this.px(player.pos.x), -this.px(player.pos.z));
    g.restore();
    const place = (x, z) => {
      const dx = (this.px(x) - this.px(player.pos.x)) * zoom, dy = (this.px(z) - this.px(player.pos.z)) * zoom;
      const a = camYaw - Math.PI;
      let rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
      const d = Math.hypot(rx, ry);
      if (d > R - 9) { rx *= (R - 9) / d; ry *= (R - 9) / d; }
      return [R + rx, R + ry];
    };
    if (player.mode === 'foot' && player.motorDistance() > 6) this.dot(g, ...place(player.motor.position.x, player.motor.position.z), 4, '#4fa3ff');
    if (target) this.dot(g, ...place(target.x, target.z), 7, '#ffd23f');
    this.arrow(g, R, R, player.heading + Math.PI - camYaw + 0, 9);
  }

  // Peta besar dengan lompat cepat ke tempat yang sudah dikunjungi.
  full({ player, visited, questMarks, target, onTravel }) {
    const canvas = h('canvas', { width: SIZE, height: SIZE, class: 'bigmap' });
    const g = canvas.getContext('2d');
    g.drawImage(this.base, 0, 0);
    g.textAlign = 'center';
    g.font = '700 11px "Avenir Next", sans-serif';
    const text = (label, x, y, color = '#fff') => {
      g.lineWidth = 3.5;
      g.strokeStyle = 'rgba(20,12,8,.85)';
      g.strokeText(label, x, y);
      g.fillStyle = color;
      g.fillText(label, x, y);
    };
    for (const i of ISLANDS) if (['krakatau', 'sebesi', 'tabuan'].includes(i.id)) text(i.name, this.px(i.x), this.px(i.z) + 24, '#cfefff');
    for (const d of this.world.docks) {
      g.fillStyle = '#8fe0ff';
      g.fillRect(this.px(d.x) - 3.5, this.px(d.z) - 3.5, 7, 7);
    }
    for (const p of PLACES) {
      const x = this.px(p.x), y = this.px(p.z), mark = questMarks[p.id];
      this.dot(g, x, y, 5.5, mark === 'done' ? '#5ac46a' : mark === 'open' ? '#ffd23f' : visited.has(p.id) ? '#fff' : '#9a948c');
      text(p.name, x, y - 10);
    }
    if (target) {
      g.beginPath();
      g.arc(this.px(target.x), this.px(target.z), 12, 0, Math.PI * 2);
      g.strokeStyle = '#ffd23f';
      g.lineWidth = 3;
      g.stroke();
    }
    this.arrow(g, this.px(player.pos.x), this.px(player.pos.z), player.heading, 9);

    const list = h('div', { class: 'travel' }, h('h3', {}, 'Lompat cepat'),
      PLACES.map((p) => h('button', { disabled: !visited.has(p.id), onclick: () => onTravel(p), title: p.desc },
        visited.has(p.id) ? p.name : '??? belum dikunjungi')),
      h('p', { class: 'legend' }, 'Kuning: ada misi · Hijau: selesai · Kotak biru: dermaga · Garis merah: jalan rusak parah'));
    return h('div', { class: 'mapwrap' }, canvas, list);
  }
}
