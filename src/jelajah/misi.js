// Order bebas (antar, ojek, obat, survei, foto), begal yang merebut motor, dan pencarian motor.
import * as THREE from 'three';
import { motorbike, person, sit } from '../world/models.js';
import { KELAS, JENIS_MISI, RUSAK, SEDANG, BATAS_CARI, radiusCari, peluangBegal, batasWaktu, upah, pangkat } from './aturan.js';

const rupiah = (n) => 'Rp' + n.toLocaleString('id-ID');
const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const acak = (list) => list[Math.floor(Math.random() * list.length)];

export class Misi {
  constructor(game) {
    this.game = game;
    this.aktif = null;
    this.tawaran = null;
    this.tawaranDi = null;
    this.kejar = null;
    this.curi = null; // pencarian motor
    this.jeda = 90;
    this.detik = 0;

    const pillar = (color) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 90, 16, 1, true), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false, fog: false }));
      m.visible = false;
      game.scene.add(m);
      return m;
    };
    this.tiang = pillar(0xffd23f);
    this.pengejar = [0x23252b, 0x3a1d1d].map((color) => {
      const g = new THREE.Group();
      const man = person({ shirt: 0x17181c, hat: 'helm' });
      man.position.set(0, 0.24, -0.24);
      sit(man);
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff4c0, fog: false }));
      light.position.set(0, 1.2, 0.8);
      g.add(motorbike(color), man, light);
      g.visible = false;
      game.scene.add(g);
      return g;
    });
    this.pulihkan(game.state.curi);
    this.pulihkanJalan(game.state);
  }

  // Order yang sedang jalan dan kejaran begal ikut disimpan, supaya memuat ulang tidak membatalkannya.
  dataAktif() {
    if (!this.aktif) return null;
    const { rute, ...data } = this.aktif;
    return data;
  }

  dataKejar() {
    return this.kejar ? { jarak: this.kejar.jarak, waktu: this.kejar.waktu } : null;
  }

  pulihkanJalan({ order, kejar }) {
    if (this.curi) return;
    const { pl, peta } = this.game;
    if (order?.judul) this.aktif = { ...order, rute: order.tujuan ? peta.route(pl, order.tujuan) : null };
    if (kejar && !this.game.state.jalanKaki) {
      this.mulaiKejar(Math.min(140, Math.max(30, kejar.jarak || 60)), { diam: true });
      this.kejar.waktu = kejar.waktu || 0;
    }
  }

  // Pencarian motor ikut disimpan, supaya memuat ulang game tidak mengembalikan motor.
  dataCuri() {
    if (!this.curi) return null;
    const { rute, ...data } = this.curi;
    return data;
  }

  pulihkan(data) {
    if (!data?.lapor || !data.sembunyi) return;
    this.curi = { ...data, rute: null };
    this.game.pl.jalanKaki = true;
    const tujuan = this.tujuanPencarian();
    if (tujuan) this.curi.rute = this.game.peta.route(this.game.pl, tujuan);
  }

  // Titik di jalan, sekitar min..max meter dari asal. cocok(kepadatan, kelas) menyaring lokasi.
  titik(asal, min, max, cocok = () => true) {
    const { peta } = this.game;
    for (let i = 0; i < 250; i++) {
      const a = Math.random() * Math.PI * 2, d = min + Math.random() * (max - min);
      const near = peta.nearest(asal.x + Math.cos(a) * d, asal.z + Math.sin(a) * d, 200, (c) => c >= 1 && c <= 6);
      if (!near || !cocok(peta.densityAt(near.x, near.z), near.cls)) continue;
      const snap = peta.snap(near.x, near.z, 2);
      if (snap && snap.d < 120) return { x: near.x, z: near.z, nama: peta.names[near.name] || `${KELAS[near.cls].nama.toLowerCase()} tanpa nama (${this.sekitar(near)})` };
    }
    return null;
  }

  sekitar(p) {
    const t = this.game.tempat.reduce((a, b) => (jarak(b, p) < jarak(a, p) ? b : a));
    return jarak(t, p) < 2000 ? t.nama : `${(jarak(t, p) / 1000).toFixed(1)} km dari ${t.nama}`;
  }

  buatTawaran() {
    const { pl, tempat, peta } = this.game;
    if (this.tawaran && jarak(this.tawaranDi, pl) < 800) return this.tawaran;
    const out = [];
    const tambah = (jenis, tujuan, judul) => {
      if (!tujuan) return;
      const rute = peta.route(pl, tujuan);
      if (!rute) return;
      out.push({ jenis, tujuan, judul, meter: rute.meters, ...upah(jenis, rute.meters, { sisaWaktu: 0 }) });
    };
    for (const [jenis, min, max] of [['ojek', 600, 2500], ['paket', 1500, 5000], ['obat', 1000, 3500], ['ojek', 2500, 8000]]) {
      const t = this.titik(pl, min, max, (padat) => padat >= 1);
      if (t) tambah(jenis, t, `${JENIS_MISI[jenis].nama} ke ${t.nama}`);
    }
    // Ekspedisi antarkota dan perburuan foto ke tempat bernama.
    const jauh = tempat.filter((t) => jarak(t, pl) > 8000).sort((a, b) => jarak(a, pl) - jarak(b, pl));
    if (jauh.length) {
      const kota = acak(jauh.slice(0, 4));
      tambah('paket', kota, `Ekspedisi antarkota ke ${kota.nama}`);
      const foto = acak(jauh.slice(0, 8));
      tambah('foto', foto, `Foto perjalanan: ${foto.nama}`);
    }
    out.push({ jenis: 'survei', judul: JENIS_MISI.survei.nama, meter: 0, ...upah('survei', 0) });
    this.tawaranDi = { x: pl.x, z: pl.z };
    return (this.tawaran = out);
  }

  ambil(order) {
    const { hud, pl, peta } = this.game;
    if (this.curi) return hud.toast('Cari motormu dulu.', 'bad');
    const aktif = { ...order, waktu: null, catatan: [], rute: null };
    if (order.tujuan) {
      aktif.rute = peta.route(pl, order.tujuan);
      if (order.jenis === 'paket' || order.jenis === 'obat') aktif.waktu = aktif.total = batasWaktu(order.meter, order.jenis);
    }
    this.aktif = aktif;
    this.game.benturan = 0;
    this.tawaran = null;
    hud.toast(`Order diambil: ${order.judul}. ${JENIS_MISI[order.jenis].cerita}`, 'good');
  }

  batal() {
    this.aktif = null;
    this.game.hud.toast('Order dibatalkan.');
  }

  selesai() {
    const { state, hud } = this.game;
    const m = this.aktif;
    const hasil = upah(m.jenis, m.meter, { benturan: this.game.benturan, sisaWaktu: m.total ? m.waktu / m.total : 0 });
    hasil.uang = Math.round((hasil.uang * (this.game.pelaku?.mods?.rewardMul ?? 1)) / 500) * 500;
    const lama = pangkat(state.xp);
    state.uang += hasil.uang;
    state.xp += hasil.xp;
    state.selesai++;
    this.aktif = null;
    hud.banner('Order selesai!', `+${rupiah(hasil.uang)} · +${hasil.xp} XP`);
    if (pangkat(state.xp) !== lama) setTimeout(() => hud.banner('Naik pangkat!', pangkat(state.xp)), 3200);
    this.game.save();
  }

  // Barang dan penumpang ada di motor: order baru selesai kalau motornya ikut sampai.
  adaMotor() {
    const { pl, pelaku } = this.game;
    return !pl.jalanKaki || !pelaku || pelaku.jarakMotor() < 60;
  }

  foto() {
    const { pl, hud } = this.game;
    const m = this.aktif;
    if (m?.jenis === 'foto' && jarak(pl, m.tujuan) < 400) return this.selesai();
    hud.flash();
  }

  // ---------- Begal ----------
  mulaiKejar(mundur = 60, { diam = false } = {}) {
    const { pl, hud } = this.game;
    const at = { x: pl.x - Math.sin(pl.yaw) * mundur, z: pl.z - Math.cos(pl.yaw) * mundur };
    this.kejar = { jejak: [at, { x: pl.x, z: pl.z }], at: { ...at }, langkah: 1, waktu: 0, jarak: mundur };
    hud.banner('Awas, ada yang membuntuti!', 'Jangan berhenti. Cari permukiman atau pos ronda. K = klakson.');
    if (!diam) this.game.jalanan?.begalMulai();
  }

  selesaiKejar() {
    this.kejar = null;
    this.jeda = 240;
    this.pengejar.forEach((m) => (m.visible = false));
  }

  rebutMotor() {
    const { pl, state, hud, peta } = this.game;
    this.selesaiKejar();
    const tkp = { x: pl.x, z: pl.z };
    const uang = Math.min(state.uang, Math.round((state.uang * 0.25) / 500) * 500);
    state.uang -= uang;
    const sembunyi = this.titik(tkp, 900, 2800, (padat) => padat <= 1) || this.titik(tkp, 300, 4000);
    const lapor = this.titik(tkp, 150, 2500, (padat) => padat >= SEDANG) || this.titik(tkp, 150, 6000, (padat) => padat >= 1) || this.titik(tkp, 100, 6000);
    if (!sembunyi || !lapor) {
      hud.banner('Selamat!', 'Warga lewat, pengejar kabur.');
      return;
    }
    if (this.aktif) (hud.toast('Order gagal karena motormu dirampas.', 'bad'), (this.aktif = null));
    pl.jalanKaki = true;
    pl.v = 0;
    this.curi = { sembunyi, lapor, tahap: 'lapor', info: 0, saksi: null, pusat: tkp, waktu: BATAS_CARI, rute: peta.route(pl, lapor) };
    hud.cerita('Motormu dirampas', [
      'Dua orang memepetmu di ruas sepi. Kamu memilih menyerahkan Si Jalu. Nyawamu jauh lebih berharga daripada motor.',
      uang ? `Dompetmu ikut berkurang ${rupiah(uang)}.` : 'Dompetmu kosong, mereka pergi hanya membawa motor.',
      'Jangan mengejar sendirian. Lapor dulu, kumpulkan keterangan warga, lalu biarkan polisi yang bertindak. Tekan O untuk menumpang ojek.',
    ]);
    this.game.save();
  }

  saksiBaru() {
    const c = this.curi;
    // Saksi berikutnya makin dekat ke persembunyian.
    const kira = { x: c.sembunyi.x + (c.pusat.x - c.sembunyi.x) * (1 - c.info * 0.4), z: c.sembunyi.z + (c.pusat.z - c.sembunyi.z) * (1 - c.info * 0.4) };
    c.saksi = this.titik(kira, 50, 600, (padat) => padat >= 1) || this.titik(kira, 20, 900) || c.sembunyi;
    c.rute = this.game.peta.route(this.game.pl, c.saksi);
  }

  tujuanPencarian() {
    const c = this.curi;
    return c.tahap === 'lapor' ? c.lapor : c.tahap === 'saksi' ? c.saksi : null;
  }

  kembali(ketemu) {
    const { pl, state, hud } = this.game;
    this.curi = null;
    // Kalau sedang memakai kendaraan lain, Si Jalu diantar ke sampingmu.
    if (this.game.kendaraan?.dipakai) this.game.pelaku.antarJalu();
    else {
      pl.jalanKaki = false;
      pl.v = 0;
    }
    this.jeda = 400;
    if (ketemu) {
      state.kondisi = Math.max(20, state.kondisi - 20);
      state.xp += 60;
      hud.cerita('Si Jalu kembali!', ['Polisi bersama warga mendatangi tempat itu. Pelakunya kabur, motormu diamankan.', 'Motor lecet sedikit. +60 XP karena melapor dengan benar.']);
    } else {
      state.motorBekas = true;
      state.kondisi = 70;
      hud.cerita('Si Jalu belum ditemukan', ['Laporanmu tetap diproses. Untuk sementara kamu dipinjami motor tua tetangga: tenaganya lebih lemah.', 'Selesaikan 3 order untuk menebus perbaikan motor sendiri.']);
      state.tebus = state.selesai + 3;
    }
    this.game.save();
  }

  actions() {
    const { pl, hud, state } = this.game;
    const list = [];
    const c = this.curi;
    if (c) {
      const tujuan = this.tujuanPencarian();
      if (c.tahap === 'lapor' && jarak(pl, c.lapor) < 14) list.push(['E', 'Lapor ke pos polisi/ronda', () => {
        c.tahap = 'saksi';
        this.saksiBaru();
        hud.toast('Laporan dicatat. Tanyai warga yang mungkin melihat motormu lewat.', 'good');
        this.game.save();
      }]);
      else if (c.tahap === 'saksi' && tujuan && jarak(pl, tujuan) < 14) list.push(['E', 'Tanya saksi', () => {
        c.info++;
        hud.toast(acak(['"Tadi ada motor merah dibawa ngebut ke arah sana, Dek."', '"Knalpotnya saya kenal. Belok ke jalan kecil."', '"Anak saya lihat motor itu didorong masuk kebun."']), 'good');
        if (c.info >= 2) {
          c.tahap = 'cari';
          c.saksi = null;
          c.rute = null;
          c.pusat = { x: c.sembunyi.x + (Math.random() - 0.5) * radiusCari(2), z: c.sembunyi.z + (Math.random() - 0.5) * radiusCari(2) };
          hud.toast('Area pencarian menyempit. Cari di dalam lingkaran merah pada peta kecil.', 'good');
        } else this.saksiBaru();
        this.game.save();
      }]);
      else if (c.tahap === 'cari' && jarak(pl, c.sembunyi) < 45) list.push(['E', 'Motormu terlihat! Telepon polisi', () => this.kembali(true)]);
      if (!this.game.kendaraan?.dipakai) list.push(['O', 'Naik ojek ke tujuan (Rp15.000, boleh utang)', () => {
        const to = this.tujuanPencarian() || c.pusat;
        state.uang = Math.max(0, state.uang - 15000);
        c.waktu -= 60;
        this.game.teleport(to.x, to.z);
        c.rute = null;
        this.game.save();
      }]);
      return list;
    }
    const m = this.aktif;
    if (m?.jenis === 'survei' && pl.road && pl.kondisiJalan >= RUSAK && Math.abs(pl.v) < 3 && m.catatan.every((n) => jarak(n, pl) > 150))
      list.push(['E', 'Catat jalan rusak ini', () => {
        m.catatan.push({ x: pl.x, z: pl.z });
        hud.toast(`Tercatat ${m.catatan.length}/${JENIS_MISI.survei.target}.`, 'good');
        if (m.catatan.length >= JENIS_MISI.survei.target) this.selesai();
      }]);
    return list;
  }

  update(dt) {
    const { pl, state, hud, dunia } = this.game;
    const m = this.aktif;
    if (state.motorBekas && state.selesai >= (state.tebus ?? 0)) {
      state.motorBekas = false;
      state.tebus = null;
      hud.toast('Perbaikan lunas. Tenaga motormu kembali normal.', 'good');
    }
    if (m?.waktu !== null && m?.waktu !== undefined && (m.waktu -= dt) <= 0) {
      this.aktif = null;
      hud.banner('Waktu habis', 'Order gagal. Ambil lagi dari daftar order (J).');
    } else if (m?.tujuan && m.jenis !== 'foto' && jarak(pl, m.tujuan) < 18 && Math.abs(pl.v) < 4 && this.adaMotor()) this.selesai();

    if (this.curi) {
      this.curi.waktu -= dt;
      if (this.curi.waktu <= 0) this.kembali(false);
    }

    this.jeda -= dt;
    const k = this.kejar;
    if (!k) {
      this.detik += dt;
      if (this.detik >= 1) {
        this.detik = 0;
        // Begal mengincar Si Jalu, dan tidak datang saat warga sedang mengejar.
        if (!pl.jalanKaki && !this.game.kendaraan?.dipakai && !this.game.jalanan?.aman() && Math.random() < peluangBegal({ jam: state.jam, padat: pl.padat, cls: pl.road?.cls ?? 4, laju: Math.abs(pl.v), jedaSisa: this.jeda })) this.mulaiKejar();
      }
    } else {
      k.waktu += dt;
      const akhir = k.jejak[k.jejak.length - 1];
      if (jarak(akhir, pl) > 60) return this.selesaiKejar();
      if (jarak(akhir, pl) > 2) k.jejak.push({ x: pl.x, z: pl.z });
      // Pengejar mengikuti jejak pemain; jalan rusak memperlambat mereka juga.
      k.tahan = Math.max(0, (k.tahan || 0) - dt); // ragu sebentar karena klakson
      const laju = k.waktu < 3 ? 9 : k.tahan > 0 ? 7 : pl.kondisiJalan >= RUSAK ? 12.5 : 18.5;
      let sisa = laju * dt, yaw = pl.yaw;
      while (sisa > 0 && k.langkah < k.jejak.length) {
        const to = k.jejak[k.langkah], d = jarak(k.at, to);
        if (d > 0.01) yaw = Math.atan2(to.x - k.at.x, to.z - k.at.z);
        if (d <= sisa) (sisa -= d), (k.at = { ...to }), k.langkah++;
        else (k.at.x += ((to.x - k.at.x) / d) * sisa), (k.at.z += ((to.z - k.at.z) / d) * sisa), (sisa = 0);
      }
      k.jarak = jarak(pl, k.at);
      this.pengejar.forEach((mesh, i) => {
        const x = k.at.x - Math.sin(yaw) * i * 3 + Math.cos(yaw) * (i ? 1 : -0.5), z = k.at.z - Math.cos(yaw) * i * 3 - Math.sin(yaw) * (i ? 1 : -0.5);
        mesh.visible = true;
        mesh.position.set(x, dunia.y(x, z) + 0.2, z);
        mesh.rotation.y = yaw;
      });
      const warga = (pl.padat >= SEDANG && k.waktu > 6) || (k.waktu > 4 && this.game.jalanan?.posDekat(22));
      if (warga) (this.selesaiKejar(), hud.banner('Lolos!', 'Warga keluar. Mereka berbalik arah.'), this.game.jalanan?.begalLolos('warga'));
      else if (k.jarak > 140 || k.waktu > 75) (this.selesaiKejar(), hud.banner('Lolos!', 'Pengejar tertinggal.'), this.game.jalanan?.begalLolos('lolos'));
      else if (k.jarak < 2.6 && k.waktu > 3) this.rebutMotor();
    }

    const titik = this.curi ? this.tujuanPencarian() : m?.tujuan;
    this.tiang.visible = !!titik;
    if (titik) this.tiang.position.set(titik.x, dunia.y(titik.x, titik.z) + 40, titik.z);
  }

  // Ringkasan untuk layar: { teks, tujuan, rute, lingkaran, titik }.
  info() {
    const { pl } = this.game;
    const menit = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    const km = (t) => (jarak(pl, t) < 1000 ? `${Math.round(jarak(pl, t))} m` : `${(jarak(pl, t) / 1000).toFixed(1)} km`);
    const c = this.curi;
    if (c) {
      const t = this.tujuanPencarian();
      const teks = c.tahap === 'lapor' ? `Lapor ke pos terdekat (${km(c.lapor)})` : c.tahap === 'saksi' ? `Tanya saksi ${c.info + 1}/2 (${km(t)})` : 'Cari motormu di dalam lingkaran merah';
      return { teks: `PENCARIAN MOTOR · ${teks} · sisa ${menit(c.waktu)}`, tujuan: t, rute: c.rute, lingkaran: c.tahap === 'cari' ? { ...c.pusat, r: radiusCari(c.info) } : null };
    }
    const m = this.aktif;
    if (!m) return { teks: 'Bebas berkeliling. Tekan J untuk cerita, perjalanan, dan order.' };
    if (m.jenis === 'survei') return { teks: `${m.judul} · tercatat ${m.catatan.length}/${JENIS_MISI.survei.target}. Berhenti di ruas rusak, tekan E.` };
    return {
      teks: `${m.judul} · ${km(m.tujuan)} lagi (${this.sekitar(m.tujuan)})${m.waktu ? ` · sisa ${menit(m.waktu)}` : ''}${m.jenis === 'foto' ? ' · tekan P di dekat tempatnya' : ''}`,
      tujuan: m.tujuan, rute: m.rute,
    };
  }
}
