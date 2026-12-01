import { findRoute, routeText } from '../world/route.js';
import { pointOf, DISCLAIMER } from '../game/journeys.js';
import { PLACES, VILLAGES, GATES, ISLANDS, RIVERS, LAKES, MOUNTAINS } from '../world/geo.js';
import { placeProfile, regionById } from '../data/lampung-kb.js';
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
    const step = (BOUND * 2) / SIZE;
    for (let j = 0; j < SIZE; j++)
      for (let i = 0; i < SIZE; i++) {
        const x = i * step - BOUND, z = j * step - BOUND;
        const hgt = this.world.y(x, z);
        let rgb = hgt < -3.5 ? [20, 86, 116] : hgt < -0.8 ? [34, 118, 144] : hgt < 0 ? [58, 152, 170]
          : hgt < 1.4 ? [226, 206, 148] : hgt < 16 ? [116, 166, 78] : hgt < 48 ? [88, 140, 68]
            : hgt < 110 ? [64, 108, 60] : [136, 128, 112];
        // Bayangan lereng (hillshading) ringan di daratan supaya pegunungan Bukit Barisan & Rajabasa tampak 3D.
        if (hgt >= 0) {
          const hx = this.world.y(x + 12, z) - this.world.y(x - 12, z);
          const hz = this.world.y(x, z + 12) - this.world.y(x, z - 12);
          const shade = Math.max(0.76, Math.min(1.22, 1 - (hx + hz) * 0.015));
          rgb = rgb.map((v) => Math.min(255, Math.round(v * shade)));
        }
        img.data.set([...rgb, 255], (j * SIZE + i) * 4);
      }
    g.putImageData(img, 0, 0);

    // Sungai besar (Way Tulang Bawang, Way Seputih, Way Sekampung, Way Semangka).
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = 'rgba(56, 162, 194, 0.85)';
    g.lineWidth = 2.0;
    for (const rv of RIVERS) {
      g.beginPath();
      rv.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](this.px(p.x), this.px(p.z)));
      g.stroke();
    }

    // Gambar jalan berdasarkan hierarki: desa dulu (tipis), provinsi (sedang), lalu lintas utama (lebar & tegas).
    const styles = {
      desa: [[2.5, '#59422e'], [1.25, '#f2e8cf']],
      provinsi: [[4.0, '#442c1a'], [2.1, '#f4d97d']],
      lintas: [[6.0, '#361f12'], [3.5, '#ffcf48'], [0.7, '#fff6cc']],
    };
    const drawTier = (kind) => {
      const layers = styles[kind];
      for (const [w, color] of layers) {
        g.lineWidth = w;
        g.strokeStyle = color;
        this.world.terrain.roads.forEach((road, ri) => {
          if (this.world.terrain.roadKind(ri) !== kind) return;
          g.beginPath();
          road.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](this.px(p.x), this.px(p.z)));
          g.stroke();
        });
      }
    };
    drawTier('desa');
    drawTier('provinsi');
    drawTier('lintas');

    // Ruas rusak ditandai merah-oranye sesuai ketebalan kelas jalannya.
    this.world.terrain.roads.forEach((road, ri) => {
      const kind = this.world.terrain.roadKind(ri);
      g.lineWidth = kind === 'lintas' ? 2.4 : kind === 'provinsi' ? 1.8 : 1.1;
      g.strokeStyle = '#e0522a';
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

  diamond(g, x, y, r, fill) {
    g.beginPath();
    g.moveTo(x, y - r);
    g.lineTo(x + r, y);
    g.lineTo(x, y + r);
    g.lineTo(x - r, y);
    g.closePath();
    g.fillStyle = fill;
    g.fill();
    g.lineWidth = 1.2;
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

  drawMini(player, camYaw, target, route = null, hajatans = []) {
    const g = this.mini.getContext('2d');
    const S = this.mini.width, zoom = 5.4, R = S / 2;
    g.clearRect(0, 0, S, S);
    g.save();
    g.beginPath();
    g.arc(R, R, R - 1, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = '#145674';
    g.fillRect(0, 0, S, S);
    g.translate(R, R);
    g.rotate(camYaw - Math.PI); // arah pandang selalu di atas
    g.scale(zoom, zoom);
    g.drawImage(this.base, -this.px(player.pos.x), -this.px(player.pos.z));
    if (route) {
      g.lineJoin = g.lineCap = 'round';
      for (const [w, color] of [[1.5, '#0b3d91'], [0.8, '#4fa8ff']]) {
        g.lineWidth = w;
        g.strokeStyle = color;
        g.beginPath();
        route.points.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](this.px(p.x) - this.px(player.pos.x), this.px(p.z) - this.px(player.pos.z)));
        g.stroke();
      }
    }
    g.restore();
    const place = (x, z) => {
      const dx = (this.px(x) - this.px(player.pos.x)) * zoom, dy = (this.px(z) - this.px(player.pos.z)) * zoom;
      const a = camYaw - Math.PI;
      let rx = dx * Math.cos(a) - dy * Math.sin(a), ry = dx * Math.sin(a) + dy * Math.cos(a);
      const d = Math.hypot(rx, ry);
      if (d > R - 9) { rx *= (R - 9) / d; ry *= (R - 9) / d; }
      return [R + rx, R + ry];
    };
    // Penanda hajatan terdekat di peta kecil (dalam jangkauan ~450 m).
    for (const hj of hajatans || []) {
      if (Math.hypot(hj.x - player.pos.x, hj.z - player.pos.z) > 450) continue;
      const [hx, hy] = place(hj.x, hj.z);
      this.dot(g, hx, hy, 6, hj.musicActive ? '#e6399b' : '#8a6b8c');
      g.fillStyle = '#fff3d6';
      g.font = '800 9px "Avenir Next", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('♪', hx, hy + 0.5);
    }
    if (player.mode === 'foot' && player.motorDistance() > 6) this.dot(g, ...place(player.motor.position.x, player.motor.position.z), 4, '#4fa3ff');
    if (target) this.dot(g, ...place(target.x, target.z), 7, '#ffd23f');
    this.arrow(g, R, R, player.heading + Math.PI - camYaw + 0, 9);
  }

  // Peta besar interaktif: jalan lintas, jalan desa, sungai, gunung, 12 kota utama & 10 desa cabang.
  full({ player, visited, questMarks, target, onTravel, onOpenPustaka, noTravel, graph, nav, route: activeRoute, onNav, hajatans = [] }) {
    const canvas = h('canvas', { width: SIZE, height: SIZE, class: 'bigmap' });
    const g = canvas.getContext('2d');
    const nearest = PLACES.reduce((best, p) => {
      const d = Math.hypot(p.x - player.pos.x, p.z - player.pos.z);
      return !best || d < best.d ? { d, p } : best;
    }, null)?.p || PLACES[0];
    let listTab = 'kota'; // 'kota' | 'desa' | 'pintu'
    let from = ''; // '' = posisi pemain
    let preview = null; // rute dari "from" ke tempat yang dipilih
    let selected = { kind: 'place', item: nearest };

    const peaks = MOUNTAINS.filter((m) => ['Gunung Pesagi', 'Gunung Tanggamus', 'Gunung Rajabasa'].includes(m.name));

    const paintCanvas = () => {
      g.drawImage(this.base, 0, 0);
      g.textAlign = 'center';
      const text = (label, x, y, color = '#fff', font = '700 11px "Avenir Next", sans-serif') => {
        g.font = font;
        g.lineWidth = 3.2;
        g.strokeStyle = 'rgba(20,12,8,.85)';
        g.strokeText(label, x, y);
        g.fillStyle = color;
        g.fillText(label, x, y);
      };

      // Label danau, gunung utama, dan pulau (offset rapi agar tidak bertumpuk).
      for (const lk of LAKES) text(lk.name, this.px(lk.x) - 10, this.px(lk.z) + 4, '#b8ecff', 'italic 700 9.5px "Avenir Next", sans-serif');
      const peakOff = { 'Gunung Pesagi': [0, -9], 'Gunung Tanggamus': [0, -10], 'Gunung Rajabasa': [22, -6] };
      for (const m of peaks) {
        const mx = this.px(m.x), my = this.px(m.z);
        const [ox, oy] = peakOff[m.name] || [0, -8];
        g.beginPath();
        g.moveTo(mx, my - 5); g.lineTo(mx + 4.5, my + 3); g.lineTo(mx - 4.5, my + 3); g.closePath();
        g.fillStyle = '#e7ddc6'; g.fill();
        g.lineWidth = 1.2; g.strokeStyle = '#24140f'; g.stroke();
        text(m.name.replace('Gunung ', 'Gn. '), mx + ox, my + oy, '#ebe2ce', '600 9px "Avenir Next", sans-serif');
      }
      const islOff = { krakatau: [0, 22], sebesi: [18, 16], pahawang: [-26, 14], tabuan: [0, 20] };
      for (const i of ISLANDS) if (i.id in islOff) text(i.name, this.px(i.x) + islOff[i.id][0], this.px(i.z) + islOff[i.id][1], '#cfefff', '700 9.5px "Avenir Next", sans-serif');

      // Dermaga
      for (const d of this.world.docks) {
        g.fillStyle = '#8fe0ff';
        g.strokeStyle = '#12394a';
        g.lineWidth = 1.2;
        g.fillRect(this.px(d.x) - 3.8, this.px(d.z) - 3.8, 7.6, 7.6);
        g.strokeRect(this.px(d.x) - 3.8, this.px(d.z) - 3.8, 7.6, 7.6);
      }

      // Garis rute: pratinjau pilihan (kalau ada) atau rute yang sedang diikuti.
      const shown = preview || activeRoute;
      if (shown) {
        g.lineJoin = g.lineCap = 'round';
        for (const [w, color] of [[6, '#0b3d91'], [3.2, '#4fa8ff']]) {
          g.lineWidth = w;
          g.strokeStyle = color;
          g.beginPath();
          shown.points.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](this.px(p.x), this.px(p.z)));
          g.stroke();
        }
      }

      // Nama kecamatan yang dilewati jalan.
      for (const l of this.world.localities || []) {
        const x = this.px(l.x), y = this.px(l.z);
        this.dot(g, x, y, 2, '#ffffff');
        const name = l.name.replace(/\s*\(.*\)/, '');
        g.textAlign = 'left';
        text(name, x + 4.5, y + 3, '#e8f1ff', '600 8px "Avenir Next", sans-serif');
        g.textAlign = 'center';
      }

      // Pintu masuk: pelabuhan dan bandara.
      for (const k of GATES) {
        const x = this.px(k.x), y = this.px(k.z);
        g.fillStyle = selected.item.id === k.id ? '#ffffff' : '#7fd0ff';
        g.strokeStyle = '#12394a';
        g.lineWidth = 1.5;
        g.beginPath();
        g.roundRect(x - 5, y - 5, 10, 10, 2.5);
        g.fill();
        g.stroke();
        text(k.id === 'bandara' ? 'Bandara' : 'Pelabuhan', x - (k.id === 'bandara' ? 28 : -2), y + (k.id === 'bandara' ? 3 : 17), '#bfe8ff', '700 9.5px "Avenir Next", sans-serif');
      }

      // 10 Desa & Kawasan Cabang (belah ketupat oranye-krem di ujung jalan kecil).
      const vilOff = {
        talangindah: [-6, -9],
        bagelen: [-16, 13],
        canti: [-22, 10],
        gigihiu: [-22, 10],
        sekalabrak: [-22, -8],
      };
      for (const v of VILLAGES) {
        const x = this.px(v.x), y = this.px(v.z);
        if (selected.kind === 'village' && selected.item.id === v.id) {
          g.beginPath();
          g.arc(x, y, 9, 0, Math.PI * 2);
          g.strokeStyle = '#fff';
          g.lineWidth = 2.2;
          g.stroke();
        }
        this.diamond(g, x, y, 4.4, '#ffab4c');
        const shortName = v.name.replace(/^(Desa|Pekon|Kampung|Tiyuh|Situs)\s+/i, '').replace(/\s*\(.*\)/, '');
        const [ox, oy] = vilOff[v.id] || [0, 13];
        text(shortName, x + ox, y + oy, '#ffe3b3', '600 8.8px "Avenir Next", sans-serif');
      }

      // 12 Kota / Daerah Utama.
      for (const p of PLACES) {
        const x = this.px(p.x), y = this.px(p.z), mark = questMarks[p.id];
        if (selected.kind === 'place' && selected.item.id === p.id) {
          g.beginPath();
          g.arc(x, y, 10.5, 0, Math.PI * 2);
          g.strokeStyle = '#fff';
          g.lineWidth = 2.5;
          g.stroke();
        }
        this.dot(g, x, y, 5.6, mark === 'done' ? '#5ac46a' : mark === 'open' ? '#ffd23f' : visited.has(p.id) ? '#fff' : '#9a948c');
        text(p.name, x, y - 10);
      }

      // Hajatan hari ini (ikon musik magenta-emas).
      for (const hj of hajatans || []) {
        const hx = this.px(hj.x), hy = this.px(hj.z);
        g.beginPath();
        g.arc(hx, hy, 8.5, 0, Math.PI * 2);
        g.fillStyle = hj.musicActive ? 'rgba(230, 57, 155, 0.28)' : 'rgba(138, 107, 140, 0.22)';
        g.fill();
        this.dot(g, hx, hy, 5.4, hj.musicActive ? '#e6399b' : '#8a6b8c');
        g.fillStyle = '#fff3d6';
        g.font = '800 8.5px "Avenir Next", sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('♪', hx, hy + 0.5);
        g.textBaseline = 'alphabetic';
      }

      if (target) {
        g.beginPath();
        g.arc(this.px(target.x), this.px(target.z), 12.5, 0, Math.PI * 2);
        g.strokeStyle = '#ffd23f';
        g.lineWidth = 3;
        g.stroke();
      }
      this.arrow(g, this.px(player.pos.x), this.px(player.pos.z), player.heading, 9);
    };

    const infoCard = h('div', { class: 'map-info' });
    const tabBar = h('div', { class: 'map-tabs' });
    const buttonsEl = h('div', { class: 'travel-list' });

    const renderSidebar = () => {
      paintCanvas();
      tabBar.replaceChildren(
        h('button', {
          type: 'button',
          class: listTab === 'kota' ? 'kb-pill active' : 'kb-pill',
          onclick: () => { listTab = 'kota'; renderSidebar(); },
        }, `Kota Utama (${PLACES.length})`),
        h('button', {
          type: 'button',
          class: listTab === 'desa' ? 'kb-pill active' : 'kb-pill',
          onclick: () => { listTab = 'desa'; renderSidebar(); },
        }, `Desa & Wisata (${VILLAGES.length})`),
        h('button', {
          type: 'button',
          class: listTab === 'pintu' ? 'kb-pill active' : 'kb-pill',
          onclick: () => { listTab = 'pintu'; renderSidebar(); },
        }, `Pintu Masuk (${GATES.length})`),
      );

      if (listTab === 'kota') {
        buttonsEl.replaceChildren(
          ...PLACES.map((p) => {
            const seen = visited.has(p.id);
            const active = selected.kind === 'place' && selected.item.id === p.id;
            return h('button', {
              type: 'button',
              class: active ? 'selected' : '',
              onclick: () => choose({ kind: 'place', item: p }),
              ondblclick: () => !noTravel && seen && onTravel(p),
              title: p.desc,
            }, seen ? p.name : `${p.name} (belum)`);
          }),
        );
      } else if (listTab === 'pintu') {
        buttonsEl.replaceChildren(
          ...GATES.map((k) => h('button', {
            type: 'button',
            class: selected.item.id === k.id ? 'selected' : '',
            onclick: () => choose({ kind: 'gate', item: k }),
            title: k.desc,
          }, k.name)),
        );
      } else {
        buttonsEl.replaceChildren(
          ...VILLAGES.map((v) => {
            const active = selected.kind === 'village' && selected.item.id === v.id;
            return h('button', {
              type: 'button',
              class: active ? 'selected' : '',
              onclick: () => choose({ kind: 'village', item: v }),
              title: v.desc,
            }, v.name);
          }),
        );
      }

      if (selected.kind === 'place') {
        const p = selected.item;
        const prof = placeProfile(p.id);
        const seen = visited.has(p.id);
        infoCard.replaceChildren(...[
          h('b', {}, p.name),
          prof?.region && h('small', {}, `${prof.region.name} · ${prof.climate?.name || ''} (${prof.climate?.temp || ''})`),
          prof && h('p', {}, prof.fact),
          prof && h('p', { class: 'map-tip' }, `Adat: ${prof.adat}`),
          h('div', { class: 'map-actions' },
            h('button', {
              type: 'button',
              class: 'big',
              disabled: noTravel || !seen,
              onclick: () => onTravel(p),
            }, noTravel ? 'Sulit: tanpa lompat cepat' : seen ? 'Lompat cepat ke sini' : 'Kunjungi dulu untuk lompat'),
            onOpenPustaka && h('button', {
              type: 'button',
              onclick: () => onOpenPustaka({ initialPlaceId: p.id }),
            }, 'Buka di Pustaka (L)'),
          ),
        ].filter(Boolean));
      } else if (selected.kind === 'gate') {
        infoCard.replaceChildren(h('b', {}, selected.item.name), h('small', {}, 'Pintu masuk Lampung'), h('p', {}, selected.item.desc));
      } else {
        const v = selected.item;
        const reg = regionById(v.regionId);
        infoCard.replaceChildren(...[
          h('b', {}, v.name),
          reg && h('small', {}, `Jalan Desa · ${reg.name}`),
          h('p', {}, v.desc),
          reg && h('p', { class: 'map-tip' }, `Adat wilayah: ${reg.adat}`),
          h('div', { class: 'map-actions' },
            h('span', { class: 'kb-badge' }, 'Tempuh lewat jalan kecil desa'),
            onOpenPustaka && reg && h('button', {
              type: 'button',
              onclick: () => onOpenPustaka({ initialRegionId: reg.id }),
            }, 'Buka di Pustaka (L)'),
          ),
        ].filter(Boolean));
      }
      infoCard.append(planner());
    };

    // "Petunjuk arah": jarak, lama tempuh, dan tempat yang dilewati dari mana pun ke tempat terpilih.
    const planner = () => {
      const to = selected.item;
      const origin = from ? pointOf(from) : player.pos;
      const same = Math.hypot(origin.x - to.x, origin.z - to.z) < 40;
      const picker = h('select', { 'aria-label': 'Titik berangkat', onchange: (e) => { from = e.target.value; plan(); renderSidebar(); } },
        h('option', { value: '' }, 'Posisi saya'),
        [...GATES, ...PLACES, ...VILLAGES].map((k) => h('option', { value: k.id, selected: from === k.id }, k.name)));
      const heading = nav === to.id;
      return h('div', { class: 'map-route' },
        h('label', {}, 'Dari ', picker),
        same ? h('p', {}, 'Titik berangkat dan tujuan sama.')
          : preview ? h('p', {}, h('strong', {}, routeText(preview)), preview.via.length ? ` · lewat ${preview.via.join(' → ')}` : '')
            : h('p', {}, 'Belum ada jalan yang tersambung.'),
        onNav && h('button', {
          type: 'button',
          onclick: () => onNav(heading ? null : to.id),
        }, heading ? 'Hapus tujuan' : 'Pandu saya ke sini'),
        h('small', {}, DISCLAIMER));
    };
    const plan = () => {
      const origin = from ? pointOf(from) : player.pos;
      preview = graph && Math.hypot(origin.x - selected.item.x, origin.z - selected.item.z) >= 40 ? findRoute(graph, origin, selected.item) : null;
    };
    const choose = (next) => {
      selected = next;
      plan();
      renderSidebar();
    };

    canvas.addEventListener('click', (e) => {
      const rect = canvas.getBoundingClientRect();
      const cx = ((e.clientX - rect.left) / rect.width) * SIZE;
      const cy = ((e.clientY - rect.top) / rect.height) * SIZE;
      let hit = null, best = 24;
      for (const p of PLACES) {
        const d = Math.hypot(this.px(p.x) - cx, this.px(p.z) - cy);
        if (d < best) { best = d; hit = { kind: 'place', item: p }; }
      }
      for (const v of VILLAGES) {
        const d = Math.hypot(this.px(v.x) - cx, this.px(v.z) - cy);
        if (d < best) { best = d; hit = { kind: 'village', item: v }; }
      }
      for (const k of GATES) {
        const d = Math.hypot(this.px(k.x) - cx, this.px(k.z) - cy);
        if (d < best) { best = d; hit = { kind: 'gate', item: k }; }
      }
      if (hit) {
        listTab = { place: 'kota', village: 'desa', gate: 'pintu' }[hit.kind];
        choose(hit);
      }
    });

    // Saat dibuka, tampilkan rute yang sedang diikuti; pratinjau baru muncul setelah memilih tempat.
    if (nav && pointOf(nav)) {
      const item = pointOf(nav);
      selected = { kind: GATES.includes(item) ? 'gate' : VILLAGES.includes(item) ? 'village' : 'place', item };
      listTab = { place: 'kota', village: 'desa', gate: 'pintu' }[selected.kind];
    }
    if (!activeRoute) plan();
    renderSidebar();
    const list = h('div', { class: 'travel' },
      h('h3', {}, noTravel ? 'Peta & Info Daerah' : 'Daerah, Desa & Lompat Cepat'),
      infoCard,
      tabBar,
      buttonsEl,
      h('p', { class: 'legend' }, 'Garis emas tebal: Jalan Lintas · Garis tipis: Jalan Desa · Belah ketupat oranye: Desa/Wisata · Pink ♪: Hajatan Remix Lampung · Kuning: misi · Hijau: selesai · Biru: dermaga · Garis biru: rute · Merah: rusak parah'));
    return h('div', { class: 'mapwrap' }, canvas, list);
  }
}
