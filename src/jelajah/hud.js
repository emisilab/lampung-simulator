// Tampilan layar mode Jelajah: info jalan, peta kecil, peta provinsi, daftar order, dan aturan.
import { PETAK } from './peta.js';
import { KELAS, PANGKAT, JENIS_MISI, pangkat, daftarMulai } from './aturan.js';
import { project, unproject } from './proyeksi.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined));
  return node;
};
const rupiah = (n) => 'Rp' + n.toLocaleString('id-ID');

export class Hud {
  constructor(peta, tempat) {
    this.peta = peta;
    this.tempat = tempat;
    this.open = null;
    this.game = null;
    this.mini = $('#mini').getContext('2d');
  }

  toast(text, kind = '') {
    const t = el('div', { className: `toast ${kind}`, textContent: text });
    $('#toasts').append(t);
    while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
    setTimeout(() => t.remove(), 6500);
  }

  banner(title, text) {
    const b = $('#banner');
    b.replaceChildren(el('b', { textContent: title }), el('span', { textContent: text }));
    b.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove('show'), 3000);
  }

  flash() {
    const f = $('#flash');
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
  }

  shake(power) {
    const v = $('#view');
    v.style.translate = `${Math.min(14, power)}px 0`;
    setTimeout(() => (v.style.translate = ''), 90);
  }

  prompt(list) {
    const text = list.map(([k, label]) => `${k} · ${label}`).join('\n');
    if (text === this.promptText) return;
    this.promptText = text;
    $('#prompt').replaceChildren(...list.map(([k, label]) => el('div', {}, el('kbd', { textContent: k }), ' ' + label)));
  }

  close() {
    this.open = null;
    $('#panel').hidden = true;
  }

  toggle(name, game) {
    if (this.open === name) this.close();
    else this.panel(name, game);
  }

  frame(title, ...body) {
    $('#panel').hidden = false;
    $('#panel').replaceChildren(el('div', { className: 'kartu' },
      el('header', {}, el('h2', { textContent: title }), el('button', { textContent: 'Tutup (Esc)', onclick: () => this.close() })), ...body));
  }

  cerita(title, lines) {
    this.open = 'cerita';
    this.frame(title, ...lines.map((l) => el('p', { textContent: l })), el('button', { className: 'utama', textContent: 'Lanjut', onclick: () => this.close() }));
  }

  panel(name, game = this.game) {
    this.open = name;
    if (name === 'aturan') return this.aturan();
    if (name === 'order') return this.order(game);
    if (name === 'mulai') return this.mulai(game);
    this.petaBesar(game);
  }

  // Pilihan titik mulai. Dibuka otomatis pada permainan baru, dan kapan saja lewat G selama tidak sedang order.
  mulai(game = this.game, pertama = false) {
    this.open = 'mulai';
    const bebas = game.bebas?.() ?? true;
    const pergi = (x, z, nama) => {
      this.close();
      game.teleport(x, z);
      this.banner(nama, pertama ? 'Titik mulai' : 'Pindah tempat');
      if (pertama) this.panel('aturan');
    };
    const tombol = (nama, onclick, kecil = '') => el('button', { disabled: !bebas, textContent: nama + kecil, onclick });
    const grup = daftarMulai().map(({ grup: nama, titik }) => el('div', {}, el('h3', { textContent: nama }),
      el('div', { className: 'tempat mulai' }, ...titik.map((t) => {
        const snap = this.tempat.find((k) => k.id === t.id), p = snap || project(t.lon, t.lat);
        const jauh = pertama ? '' : ` · ${(Math.hypot(p.x - game.pl.x, p.z - game.pl.z) / 1000).toFixed(1)} km`;
        return tombol(t.nama, () => pergi(p.x, p.z, t.nama), jauh);
      }))));
    const acak = () => {
      const dasar = this.tempat[Math.floor(Math.random() * this.tempat.length)];
      for (let n = 0; n < 40; n++) {
        const x = dasar.x + (Math.random() - 0.5) * 12000, z = dasar.z + (Math.random() - 0.5) * 12000;
        const dekat = this.peta.nearest(x, z, 400, (c) => c >= 3 && c <= 5);
        if (dekat) return pergi(dekat.x, dekat.z, 'Jalan acak di Lampung');
      }
      pergi(dasar.x, dasar.z, dasar.nama);
    };
    const lokasiku = () => {
      if (!navigator.geolocation) return this.toast('Perangkat ini tidak menyediakan lokasi.', 'bad');
      this.toast('Mencari lokasimu…');
      navigator.geolocation.getCurrentPosition(
        (r) => {
          const t = project(r.coords.longitude, r.coords.latitude);
          const dekat = this.peta.nearest(t.x, t.z, 3000);
          if (!dekat) return this.toast('Lokasimu di luar peta Lampung. Pilih salah satu tempat di daftar.', 'bad');
          pergi(t.x, t.z, 'Lokasimu sekarang');
        },
        () => this.toast('Lokasi tidak bisa dibaca (izin ditolak atau tidak tersedia). Pilih dari daftar.', 'bad'),
        { timeout: 10000, maximumAge: 60000 },
      );
    };
    this.frame(pertama ? 'Mulai dari mana?' : 'Pindah titik mulai',
      el('p', { textContent: `Lampung 1:1 luas sekali: dari Bandar Lampung ke Liwa saja lebih dari 140 km garis lurus. Pilih tempat untuk memulai${bebas ? '.' : ' (mati selama order, pencarian, atau pengejaran).'}${pertama ? ' Kamu bisa pindah lagi kapan saja dengan G.' : ''}` }),
      el('div', { className: 'tempat mulai' }, tombol('Lokasiku sekarang (GPS)', lokasiku), tombol('Jalan acak di Lampung', acak)),
      ...grup,
      el('p', { className: 'catatan', textContent: 'Lokasi GPS hanya dipakai di perangkatmu untuk memilih titik mulai dan tidak dikirim ke mana pun. Di luar Lampung, pilih dari daftar.' }));
  }

  aturan() {
    const baris = (k) => el('tr', {},
      el('td', {}, el('i', { className: 'warna', style: `background:${k.warna}` }), k.nama),
      el('td', { textContent: `±${(k.half * 2).toFixed(1)} m` }), el('td', { textContent: `${k.limit} km/jam` }),
      el('td', { textContent: k.id === 'tanah' ? 'tanah' : `${Math.round((1 - k.mantap) * 100)}%` }));
    this.frame('Jelajah Lampung 1:1 — Aturan Main',
      el('p', { textContent: 'Satu meter di game = satu meter di peta. Jalan dari OpenStreetMap, kontur dari data ketinggian satelit.' }),
      el('table', {}, el('tr', {}, ...['Kelas jalan', 'Lebar aspal', 'Batas laju', 'Porsi rusak'].map((t) => el('th', { textContent: t }))), ...KELAS.map(baris)),
      el('p', { className: 'catatan', textContent: 'Lebar, batas laju, dan porsi rusak adalah nilai game. Letak lubang acak, bukan kondisi ruas yang sebenarnya.' }),
      el('ul', {}, ...[
        'Cerita Begawi sama dengan mode cerita: temui Tamong, kumpulkan sembilan bekal, lalu pukul gong di Menara Siger. Pilih tujuan, misi, dan perjalanan antarkota dari J. Penanda biru = cerita, penanda kuning = order. Antaran nanas memakai jarak asli, waktunya dihitung per ruas. Lumba-lumba (Kiluan) dan Anak Krakatau (Canti) ditempuh dengan perahu dari dermaga.',
        'Kejadian jalanan seperti mode cerita: mampir pos ronda (E) untuk menunggu pagi atau minta teman konvoi, sumbang posko tambal jalan, waspadai orang yang minta tumpangan di ruas sepi malam hari, pelan saat sapi menyeberang atau ada truk amblas. Saat dibuntuti, tekan K: warga di dekatmu akan keluar. Di pusat kota, tukang parkir bisa muncul saat kamu turun.',
        'G memilih titik mulai: dari kota mana pun di Lampung, lokasi GPS-mu, atau jalan acak. Jarak antarkota di sini nyata, jadi pakai G kalau tidak mau berkendara berjam-jam.',
        'Cari uang dan XP dari order (J): ojek, paket, obat darurat, ekspedisi antarkota, foto, dan survei jalan rusak.',
        'Tabrakan dan lubang mengurangi kondisi motor; lubang aman kalau dilewati di bawah ±40 km/jam. Servis di bengkel seperti di mode cerita: parkir, turun (F), lalu temui montirnya (E); jauh dari bengkel, tekan B untuk tukang tambal. Warung, toko, dan kios SPBU menjual jajanan penambah tenaga. Isi bensin seperti di mode cerita: berhenti di depan pompa SPBU (isi penuh) atau warung eceran (sebotol), lalu tekan E. Satu tangki ±180 km.',
        'F untuk turun dari motor, naik lagi, atau memanggilnya. C membuka studio karakter dan Si Jalu; karaktermu sama dengan di mode cerita. Saat berjalan kaki, tekan E untuk menyapa warga, petugas SPBU, atau mengetok pintu rumah.',
        'Kendaraan warga di pekarangan bisa dipinjam, dan kendaraan di jalan bisa dicegat (F saat berjalan kaki). Meminjam baik-baik menambah nama baik; merampas menjatuhkannya dan membuat warga mengejar. Sewaan yang ditinggal jauh kembali sendiri ke pemiliknya. Kendaraan lain tidak ikut tersimpan.',
        'Musik kendaraan, hajatan, dan berteduh sama dengan mode cerita. V memilih lagu, X menggantinya. Saat hujan, berdiri di bawah atap warung, teras, SPBU, pos ronda, atau tenda hajatan lalu tekan U. Ada empat hajatan tiap hari, salah satunya dekat tempat mulai; lokasinya ada di peta (M), dan rutenya bisa dipasang dari panel musik (V).',
        'Motor dilarang masuk tol, jadi rute tidak lewat tol.',
        'Perempatan besar di kota berlampu merah dengan zebra cross dan garis henti. Kendaraan lain berhenti saat merah. Kalau kamu menerobos saat merah, kamu ditilang Rp15.000 dan nama baikmu turun. Berhentilah sebelum garis putih.',
        'Pelan-pelan di permukiman. Tekan K untuk klakson. Menyenggol warga di atas ±13 km/jam membuatmu membayar biaya berobat dan kehilangan XP.',
        'Malam hari di ruas sepi rawan begal. Kalau tersusul, motormu benar-benar dirampas: lapor, tanya 2 saksi, cari persembunyiannya, lalu telepon polisi dalam 20 menit. Jangan melawan.',
        `Pangkat: ${PANGKAT.map(([xp, n]) => `${n} (${xp} XP)`).join(' → ')}.`,
      ].map((t) => el('li', { textContent: t }))),
      el('p', { textContent: 'WASD gerak · Shift gas penuh · Spasi rem tangan · Q/R putar kamera · Z kembali ke jalan · U berteduh · V musik · X ganti lagu · M peta · J cerita & order · P foto · T ganti waktu · K klakson · N suara · C karakter & motor · O cuaca · F turun, naik, atau panggil motor · E aksi · B antar bensin atau panggil montir saat mogok · H aturan' }),
      el('button', { className: 'utama', textContent: 'Gas!', onclick: () => this.close() }));
  }

  order(game) {
    this.game = game;
    const misi = game.misi;
    if (misi.curi) return this.frame('Motormu hilang', el('p', { textContent: misi.info().teks }));
    const order = misi.aktif
      ? [el('h3', { textContent: 'Order berjalan' }), el('p', { textContent: misi.info().teks }),
        el('button', { textContent: 'Batalkan order', onclick: () => (misi.batal(), this.close()) })]
      : [el('h3', { textContent: 'Order di sekitarmu' }), ...misi.buatTawaran().map((o) => el('div', { className: 'order' },
        el('div', {}, el('b', { textContent: o.judul }),
          el('small', { textContent: `${JENIS_MISI[o.jenis].cerita} ${o.meter ? `Jarak jalan ${(o.meter / 1000).toFixed(1)} km. ` : ''}Upah ±${rupiah(o.uang)}, ${o.xp} XP.` })),
        el('button', { textContent: 'Ambil', onclick: () => (misi.ambil(o), this.close()) })))];
    this.frame('Cerita, perjalanan, dan order', ...order, ...game.cerita.halaman(() => this.close()));
  }

  // Peta provinsi: jalan utama digambar sekali, lalu posisi dan tujuan di atasnya.
  petaBesar(game) {
    const { grid } = this.peta;
    const minx = grid.x0, maxx = grid.x0 + (grid.w - 1) * grid.cell, minz = grid.z0, maxz = grid.z0 + (grid.h - 1) * grid.cell;
    const size = 900, scale = size / Math.max(maxx - minx, maxz - minz);
    const X = (x) => (x - minx) * scale, Y = (z) => (z - minz) * scale;
    if (!this.base) {
      this.base = el('canvas', { width: size, height: size });
      const c = this.base.getContext('2d');
      const img = c.createImageData(size, size);
      for (let j = 0; j < size; j++)
        for (let i = 0; i < size; i++) {
          const h = this.peta.elevation(minx + i / scale, minz + j / scale), t = Math.min(1, h / 1300);
          const rgb = h <= 0 ? [28, 82, 108] : [96 + t * 110, 140 - t * 40, 76 - t * 20];
          img.data.set([...rgb, 255], (j * size + i) * 4);
        }
      c.putImageData(img, 0, 0);
      for (let cls = 3; cls >= 0; cls--) {
        c.strokeStyle = KELAS[cls].warna;
        c.lineWidth = cls <= 1 ? 1.8 : cls === 2 ? 1.1 : 0.55;
        c.beginPath();
        for (const r of this.peta.roads) {
          if (r.cls !== cls) continue;
          c.moveTo(X(r.pts[0]), Y(r.pts[1]));
          for (let k = 2; k < r.pts.length; k += 2) c.lineTo(X(r.pts[k]), Y(r.pts[k + 1]));
        }
        c.stroke();
      }
    }
    const canvas = el('canvas', { width: size, height: size, className: 'provinsi' });
    const c = canvas.getContext('2d');
    c.drawImage(this.base, 0, 0);
    const hajatan = game.hiburan.hajatan.activeList();
    for (const hj of hajatan) {
      c.fillStyle = hj.musicActive ? '#e6399b' : '#8a6b8c';
      c.beginPath();
      c.arc(X(hj.x), Y(hj.z), 6, 0, 7);
      c.fill();
    }
    const info = game.info();
    if (info.rute) this.garis(c, info.rute.points, X, Y, '#ff4fd8', 3);
    c.font = 'bold 13px sans-serif';
    for (const t of this.tempat) {
      c.fillStyle = '#fff';
      c.fillRect(X(t.x) - 3, Y(t.z) - 3, 6, 6);
      if (['rajabasa', 'teluk', 'panjang', 'kemiling', 'sukarame', 'adipura'].includes(t.id)) continue;
      c.fillText(t.nama.split(',')[0], X(t.x) + 6, Y(t.z) + 4);
    }
    c.fillText('Bandar Lampung', X(0) - 105, Y(0) + 16);
    c.fillStyle = '#ffd23f';
    c.beginPath();
    c.arc(X(game.pl.x), Y(game.pl.z), 6, 0, 7);
    c.fill();
    const bebas = !game.misi.aktif && !game.misi.curi && !game.misi.kejar && !game.kendaraan?.kejar && game.cerita.run?.quest.type !== 'delivery';
    const daftar = el('div', { className: 'tempat' }, ...this.tempat.map((t) => {
      const d = Math.hypot(t.x - game.pl.x, t.z - game.pl.z) / 1000;
      return el('button', { disabled: !bebas, textContent: `${t.nama} · ${d.toFixed(1)} km`, onclick: () => (this.close(), game.teleport(t.x, t.z), this.banner(t.nama, 'Lompat jelajah')) });
    }));
    daftar.prepend(...hajatan.map((hj) => {
      const d = Math.hypot(hj.x - game.pl.x, hj.z - game.pl.z) / 1000;
      const v = game.hiburan.hajatan.venues.find((k) => k.id === hj.id);
      const depan = game.hiburan.hajatan.entranceOf(v);
      return el('button', { disabled: !bebas, textContent: `♪ Hajatan ${hj.label} · ${d.toFixed(1)} km`, onclick: () => (this.close(), game.teleport(depan.x, depan.z), this.banner(hj.title, hj.label)) });
    }));
    const geo = unproject(game.pl.x, game.pl.z);
    this.frame('Peta Lampung 1:1',
      el('p', { textContent: `${bebas ? 'Klik tempat untuk lompat jelajah, atau ambil order (J) dan tempuh sendiri.' : 'Lompat jelajah mati selama order, pencarian, atau pengejaran.'} Posisi: ${geo.lat.toFixed(4)}, ${geo.lon.toFixed(4)}. Jarak daftar = garis lurus.` }),
      el('div', { className: 'peta-isi' }, canvas, daftar),
      el('p', { className: 'catatan', textContent: 'Jalan © kontributor OpenStreetMap (ODbL). Ketinggian: Terrain Tiles (AWS Open Data).' }));
  }

  garis(c, points, X, Y, color, width) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    points.forEach(([x, z], i) => (i ? c.lineTo(X(x), Y(z)) : c.moveTo(X(x), Y(z))));
    c.stroke();
  }

  update(game, data) {
    const { state, pl, misi } = game;
    this.game = game;
    const speed = Math.round(Math.abs(pl.v) * 3.6);
    $('#daerah').textContent = data.daerah;
    $('#jalan').textContent = data.jalan;
    $('#kelas').textContent = data.kelas;
    $('#lingkungan').textContent = data.lingkungan;
    const jam = `${String(Math.floor(state.jam)).padStart(2, '0')}.${String(Math.floor((state.jam % 1) * 60)).padStart(2, '0')}`;
    $('#status').textContent = `${jam} · ${rupiah(state.uang)} · ${pangkat(state.xp)} (${state.xp} XP) · ${(state.tempuh / 1000).toFixed(1)} km ditempuh`;
    $('#laju').textContent = pl.perahu ? `Perahu ${speed} km/jam` : pl.jalanKaki ? 'Jalan kaki' : `${speed} km/jam`;
    $('#laju').classList.toggle('lewat', !pl.jalanKaki && data.batas !== null && speed > data.batas);
    $('#batas').textContent = data.batas ? `batas ${data.batas}` : '';
    // Sepeda tidak pakai bensin.
    $('#bensin').value = game.pelaku.player.spec.fuel ? game.tangki : 100;
    $('#kondisi').value = state.kondisi;
    const info = game.info();
    const warga = game.kendaraan?.kejar;
    $('#misi').textContent = warga ? `DIKEJAR WARGA! Jarak ${Math.round(warga.jarak)} m` : misi.kejar ? `DIBUNTUTI! Jarak ${Math.round(misi.kejar.jarak)} m` : info.teks;
    $('#misi').classList.toggle('bahaya', !!warga || !!misi.kejar || !!misi.curi);
    this.petaKecil(game, info);
  }

  petaKecil(game, info) {
    const c = this.mini, w = 220, range = 380, scale = w / (range * 2);
    const { pl } = game;
    c.save();
    c.fillStyle = '#26382a';
    c.fillRect(0, 0, w, w);
    c.translate(w / 2, w / 2);
    // Arah pandang selalu ke atas.
    c.rotate(pl.yaw - Math.PI);
    const X = (x) => (x - pl.x) * scale, Y = (z) => (z - pl.z) * scale;
    const ci = Math.floor(pl.x / PETAK), cj = Math.floor(pl.z / PETAK);
    const byClass = KELAS.map(() => []);
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) for (const s of this.peta.segments(ci + a, cj + b)) byClass[this.peta.roads[s[0]].cls].push(s);
    for (let cls = KELAS.length - 1; cls >= 0; cls--) {
      c.strokeStyle = KELAS[cls].warna;
      c.lineWidth = Math.max(1, KELAS[cls].half * 2 * scale * 1.6);
      c.beginPath();
      for (const [id, k] of byClass[cls]) {
        const p = this.peta.roads[id].pts;
        c.moveTo(X(p[k]), Y(p[k + 1]));
        c.lineTo(X(p[k + 2]), Y(p[k + 3]));
      }
      c.stroke();
    }
    if (info.rute) this.garis(c, info.rute.points, X, Y, '#ff4fd8', 3);
    if (info.lingkaran) {
      c.strokeStyle = '#ff3b30';
      c.fillStyle = 'rgba(255,59,48,.18)';
      c.beginPath();
      c.arc(X(info.lingkaran.x), Y(info.lingkaran.z), info.lingkaran.r * scale, 0, 7);
      c.fill();
      c.stroke();
    }
    for (const v of game.hiburan.hajatan.venues) {
      if (Math.hypot(v.x - pl.x, v.z - pl.z) > range) continue;
      c.fillStyle = '#e6399b';
      c.beginPath();
      c.arc(X(v.x), Y(v.z), 7, 0, 7);
      c.fill();
    }
    if (info.tujuan) {
      let x = X(info.tujuan.x), y = Y(info.tujuan.z);
      const d = Math.hypot(x, y), edge = w / 2 - 10;
      if (d > edge) (x *= edge / d), (y *= edge / d);
      c.fillStyle = '#ffd23f';
      c.beginPath();
      c.arc(x, y, 6, 0, 7);
      c.fill();
    }
    c.restore();
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(w / 2, w / 2 - 8);
    c.lineTo(w / 2 + 6, w / 2 + 7);
    c.lineTo(w / 2 - 6, w / 2 + 7);
    c.fill();
  }
}
