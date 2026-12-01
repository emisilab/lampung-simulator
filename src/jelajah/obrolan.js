// Ngobrol dengan warga dan petugas SPBU serta ketok pintu rumah. Kalimat, aturan, dan suaranya
// sama dengan mode cerita; yang berbeda hanya orang dan rumahnya yang ada di peta 1:1.
import * as THREE from 'three';
import { person, animatePerson, box } from '../world/models.js';
import { makeProfile, tagName, compass, distanceWords } from '../game/npc-rules.js';
import { converse, riddle } from '../game/converse.js';
import { greetingFor, rapportOf, news, doing } from '../game/folk.js';
import { regionOf, localGreeting, localTopics } from '../game/local-rules.js';
import { QUESTS, TOWNSFOLK_LINES } from '../game/content.js';
import { clampRep, REP_EVENT } from '../game/vehicle-rules.js';
import { priced, isNight } from '../game/street-rules.js';
import { DIFFICULTY } from '../game/modes.js';
import * as R from '../game/home-rules.js';
import * as H from '../game/talk-home.js';
import * as T from '../game/talk.js';
import { ASK, TALK, COMMON } from '../game/talk-npc.js';
import { rng } from '../core/math.js';
import { rupiah, tarif } from './spbu.js';
import { idDaerah, archWarga, ARCH_ROMBONGAN, benihRumah } from './obrolan-aturan.js';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));
// Kabar tentang misi cerita tidak berlaku di Jelajah.
const TANPA_MISI = { done: QUESTS.map((q) => q.id) };
const PESISIR = new Set(['kotaagung', 'krui', 'kalianda', 'siger']);
const JANGKAUAN = { warga: 2.8, rombongan: 3.6, petugas: 3 };
const AJAKAN = {
  nongkrong: 'Ngobrol dengan yang nongkrong', ronda: 'Ngobrol dengan petugas ronda', gerobak: 'Sapa penjual gerobak',
  pangkalan: 'Ngobrol dengan tukang ojek', pelajar: 'Ngobrol dengan pelajar', lapak: 'Sapa pedagang lapak', tenda: 'Sapa pedagang tenda',
  teras: 'Sapa keluarga di teras', main: 'Ngobrol dengan anak-anak', jamaah: 'Ngobrol dengan jamaah',
};

export class Obrolan {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.sibuk = false;
    this.ketukan = new Map(); // id rumah -> { kali, kapan, diundang }
    this.nomor = 0;
  }

  daerah(titik) {
    return idDaerah(this.game.tempat, titik);
  }

  profil(arch, titik) {
    const id = `jelajah${++this.nomor}`;
    return { ...makeProfile(rng(97 + this.nomor * 31), arch, id, 0), place: this.daerah(titik) };
  }

  // ---------- Pola obrolan ----------
  bicara(opts) {
    const { state, audio, hud } = this.game;
    const tebak = (name, as) => riddle({
      ui: this.ui, state, simpan: () => this.game.save(),
      menang: (hadiah) => {
        const uang = Math.round((hadiah * (this.game.pelaku.mods?.rewardMul ?? 1)) / 100) * 100;
        state.uang += uang;
        audio.play('coin');
        hud.toast(`Tebakan benar: +${rupiah(uang)}`, 'good');
      },
    }, name, as);
    return converse({ ui: this.ui, tebak }, opts);
  }

  jawabanDaerah(placeId, arch) {
    return () => {
      const lokal = localTopics(placeId, arch);
      return pick(lokal.length ? lokal : TOWNSFOLK_LINES);
    };
  }

  // Selama mengobrol, tombol aksi lain dikunci.
  async selama(partner, jalankan) {
    if (this.sibuk || this.ui.busy) return;
    this.sibuk = true;
    this.game.partner = partner;
    try {
      await jalankan();
      this.game.save();
    } finally {
      this.sibuk = false;
      this.game.partner = null;
    }
  }

  hadapkan(titik, mesh) {
    const { pl, pelaku } = this.game;
    pl.yaw = Math.atan2(titik.x - pl.x, titik.z - pl.z);
    pl.v = 0;
    pelaku.player.stop();
    pelaku.player.heading = pl.yaw;
    if (mesh) {
      mesh.rotation.y = Math.atan2(pl.x - titik.x, pl.z - titik.z);
      animatePerson(mesh, 0, 0);
    }
  }

  akrab(id, n = 1) {
    const { state, pelaku } = this.game;
    state.rapport ||= {};
    state.rapport[id] = Math.min(20, (state.rapport[id] || 0) + n * (pelaku.mods?.rapportGain ?? 1));
  }

  tenaga(dasar) {
    const { pelaku } = this.game;
    const detik = Math.round(dasar * (pelaku.mods?.buffDurationMul ?? 1));
    pelaku.player.boost = Math.max(pelaku.player.boost, detik);
    return detik;
  }

  // ---------- Warga di jalan ----------
  warga(w) {
    w.profil ||= this.profil(archWarga(w.jenis, Math.random()), w);
    w.ngobrol = true;
    this.hadapkan(w, w.mesh);
    return this.selama(w.mesh, () => this.obrolWarga(w.profil, w.mesh)).finally(() => (w.ngobrol = false));
  }

  rombongan(r) {
    r.profil ||= this.profil(ARCH_ROMBONGAN[r.jenis], r);
    this.hadapkan(r);
    return this.selama(null, () => this.obrolWarga(r.profil, null));
  }

  async obrolWarga(p, mesh) {
    const { state, ui } = this.game;
    const warga = { id: p.id, p, mesh, voice: p.voice, act: this.game.weather.rain > 0.5 ? 'shelter' : null };
    const name = tagName(p, rapportOf(state, warga) + 1);
    const as = p.voice;
    const pilihan = await this.bicara({
      name, as, greet: greetingFor(state, warga),
      extra: [{ label: ASK.doing, value: 'doing' }, { label: ASK.news, value: 'news' }, { label: ASK.help, value: 'help' }],
      answers: {
        daerah: this.jawabanDaerah(p.place, p.arch), jalan: () => pick(T.FOLK_ROAD),
        doing: () => doing(warga), news: () => news(TANPA_MISI, warga),
      },
    });
    state.rep = clampRep((state.rep ?? 50) + REP_EVENT.ngobrol);
    if (pilihan === 'help') {
      await this.ui.dialog([[T.ME, ASK.help], [name, TALK[p.arch].help, as]]);
      const jawab = this.tolong(warga);
      await ui.dialog([[name, jawab, as]]);
    }
    this.akrab(p.id);
  }

  // Permintaan tolong sesuai peran, disesuaikan dengan hal yang ada di Jelajah.
  tolong(warga) {
    const { state, pl, audio, hud, pelaku, tempat, misi } = this.game;
    const peran = warga.p.role, kenal = rapportOf(state, warga);
    const sekarang = performance.now() / 1000;
    this.dibantu ||= new Map();
    if (sekarang - (this.dibantu.get(warga.id) ?? -99) < 60) return 'Tadi kan sudah dibantu. Sebentar, ya.';
    const selesai = (teks) => {
      this.dibantu.set(warga.id, sekarang);
      return teks;
    };
    if (peran === 'montir') {
      if (state.kondisi >= 96) return 'Motormu sehat. Cuma motor yang rewel kalau dikasih kopi, ya.';
      const biaya = kenal >= 5 ? 0 : Math.round((6000 * (pelaku.mods?.repairPriceMul ?? 1)) / 500) * 500;
      if (pelaku.jarakMotor() > 30) return 'Bawa motornya ke sini dulu.';
      if (state.uang < biaya) return 'Uangnya kurang. Datang lagi kalau sudah ada.';
      state.uang -= biaya;
      state.kondisi = Math.min(100, state.kondisi + 40);
      audio.play('ok');
      hud.toast(biaya ? `Motor dibetulkan: -${rupiah(biaya)}` : 'Motor dibetulkan gratis, tanda persahabatan.', 'good');
      return selesai('Sudah. Dikencangin juga bautnya. Jangan ngebut di lubang, ya.');
    }
    if (peran === 'dagang') {
      const biaya = priced(5000, DIFFICULTY.menengah.price * (pelaku.mods?.priceMul ?? 1));
      if (state.uang < biaya) return 'Uangnya kurang. Utang dulu juga boleh, tapi saya catat.';
      state.uang -= biaya;
      const detik = this.tenaga(40);
      audio.play('coin');
      hud.toast(`Gorengan dan kopi: -${rupiah(biaya)}, tenaga naik ${detik} detik.`, 'good');
      return selesai('Nih, masih hangat. Habis ini kuat naik gunung.');
    }
    if (peran === 'bekal') {
      if (kenal < 2) return 'Kita belum akrab, Nak. Ngobrol dulu beberapa kali, baru saya bawakan bekal.';
      const detik = this.tenaga(35);
      audio.play('ok');
      hud.toast(`Bekal dari rumah: tenaga naik ${detik} detik.`, 'good');
      return selesai('Sudah, dimakan. Jangan sampai kurus, nanti ibumu mengira saya yang salah.');
    }
    if (peran === 'penasihat') {
      state.rep = clampRep((state.rep ?? 50) + 1);
      return selesai('Dengar nasihat orang tua: pinjamlah dengan baik, jangan ambil yang bukan hakmu. Orang ingat kebaikan dan keburukan sama lamanya.');
    }
    if (peran === 'pengawal') return selesai(isNight(state.jam) ? 'Malam begini jangan melaju sendirian di jalan sepi.' : 'Siang aman, tapi tetap waspada.');
    // Penunjuk jalan: arah ke tujuan order, atau ke tempat bernama terdekat yang belum dicapai.
    const tujuan = misi.info().tujuan;
    const kota = tempat.filter((t) => jarak(t, pl) > 1500).reduce((a, b) => (!a || jarak(b, pl) < jarak(a, pl) ? b : a), null);
    const ke = tujuan || kota;
    if (!ke) return selesai('Jalan-jalan saja dulu. Banyak yang menarik di Lampung.');
    return selesai(`${tujuan ? 'Tujuanmu' : kota.nama} ke arah ${compass(ke.x - pl.x, ke.z - pl.z)}, sekitar ${distanceWords(jarak(ke, pl))}.`);
  }

  // ---------- Petugas SPBU ----------
  petugas(a, service) {
    this.hadapkan(a.mesh.position, a.mesh);
    return this.selama(a.mesh, async () => {
      const { state, pelaku, bensin } = this.game;
      const topik = Object.entries(H.ATTENDANT_TOPICS);
      let greet = pick(H.ATTENDANT_GREET);
      for (;;) {
        const bisaIsi = !this.game.misi.curi && pelaku.jarakMotor() < 26 && state.bensin <= 92;
        const pilihan = await this.bicara({
          name: 'Petugas SPBU', as: 'Petugas SPBU', greet,
          extra: [
            bisaIsi && { label: `Isi penuh bensin Si Jalu (${rupiah(tarif('spbu').price)})`, value: 'isi' },
            ...topik.map(([value, [label]]) => ({ label, value })),
          ].filter(Boolean),
          answers: { daerah: this.jawabanDaerah(this.daerah(service.bangunan), 'pemuda'), jalan: () => H.ATTENDANT_TOPICS.jalan[1] },
        });
        if (pilihan === 'isi') await bensin.isi(service);
        else {
          const t = H.ATTENDANT_TOPICS[pilihan];
          if (!t) break;
          await this.ui.dialog([[T.ME, t[0]], ['Petugas SPBU', t[1]]]);
        }
        this.game.partner = a.mesh;
        greet = 'Ada lagi, Kak?';
      }
    });
  }

  // ---------- Kios SPBU ----------
  kios(kasir, service) {
    this.hadapkan(kasir.mesh.position, kasir.mesh);
    return this.game.usaha.shop({ actors: { cashier: { mesh: kasir.mesh, voice: 'Warga Ibu', p: {} } }, it: service.bangunan }, 'kios');
  }

  // ---------- Ketok pintu ----------
  keluarga(rumah) {
    const placeId = this.daerah(rumah);
    return (rumah.keluarga ||= R.household(benihRumah(rumah), placeId, { coast: PESISIR.has(placeId), bali: rumah.type.startsWith('bali') }));
  }

  ketok(rumah) {
    return this.selama(this.game.pelaku.player.model, async () => {
      const { state, audio, hud, voice, weather } = this.game;
      const id = `rumah${benihRumah(rumah)}`;
      const k = this.ketukan.get(id) || { kali: 0, kapan: -99 };
      const sekarang = performance.now() / 1000;
      if (sekarang - k.kapan > 25) k.kali = 0;
      k.kali++;
      k.kapan = sekarang;
      this.ketukan.set(id, k);
      this.hadapkan(rumah);
      const keras = Math.min(1, 0.55 + k.kali * 0.12);
      for (let i = 0; i < 3; i++) setTimeout(() => audio.play('kayu', keras), i * 190);
      hud.toast(`"${pick(k.kali === 1 ? H.KNOCK_CALLS : H.KNOCK_AGAIN)}"`);
      await tunggu(1350);
      const nilaiNama = (state.rep ?? 50) + (this.game.pelaku.mods?.effectiveRepBonus ?? 0);
      const anggota = this.keluarga(rumah);
      const hasil = R.knockOutcome(anggota, { hour: state.jam, rain: weather.rain, knocks: k.kali, rep: nilaiNama, roll: Math.random() });
      if (hasil.kind === 'kosong') {
        if (hasil.sleeping) return hud.toast(pick(H.SLEEPING_SILENCE));
        if (k.kali >= 3 && hasil.away) {
          const baris = pick(H.NEIGHBOR(hasil.away.name, R.whereabouts(hasil.away, state.jam)));
          voice.say('Warga Ibu', baris);
          return hud.toast(`Tetangga: "${baris}"`);
        }
        return hud.toast(`${pick(H.NO_ANSWER)} Ketok lagi?`);
      }
      if (hasil.kind === 'sahut') {
        const baris = pick(hasil.wary ? H.VOICE_WARY : H.VOICE_SLEEPY);
        voice.say(hasil.who.voice, baris);
        return hud.toast(`Dari dalam rumah: "${baris}"`);
      }
      if (hasil.kind === 'kesal') state.rep = clampRep((state.rep ?? 50) - 1);
      await this.bertamu(rumah, id, hasil.who, hasil.kind === 'kesal' ? (hasil.sleepy ? 'ngantuk' : 'kesal') : 'biasa');
    });
  }

  // Daun pintu terbuka dan tuan rumah berdiri di ambang pintu.
  bukaPintu(rumah, profil) {
    const { scene, state } = this.game;
    const bentuk = R.shapeOf(rumah.type), daun = bentuk.leaf;
    const pintu = new THREE.Group();
    pintu.position.set(rumah.x, rumah.y, rumah.z);
    pintu.rotation.y = rumah.rot;
    pintu.scale.setScalar(rumah.skala);
    const engsel = new THREE.Group();
    engsel.position.set(-daun.w / 2, daun.y, daun.z + 0.04);
    engsel.add(box(daun.w, daun.h, 0.07, daun.color, daun.w / 2, 0, 0));
    engsel.rotation.y = -1.9;
    const dalam = new THREE.Mesh(new THREE.PlaneGeometry(daun.w * 0.96, daun.h * 0.97), new THREE.MeshBasicMaterial({ color: isNight(state.jam) ? 0xffc77a : 0x21170f }));
    dalam.position.set(0, daun.y, daun.z + 0.03);
    pintu.add(dalam, engsel);
    const tuan = person(profil.look);
    const [dx, dz, angkat] = bentuk.door;
    // Sedikit di depan daun pintu supaya tidak tertelan dinding.
    const di = R.toWorld(rumah, dx * rumah.skala, Math.max(dz, daun.z + 0.35) * rumah.skala);
    tuan.position.set(di.x, rumah.y + angkat * rumah.skala, di.z);
    tuan.rotation.y = rumah.rot;
    scene.add(pintu, tuan);
    return {
      tuan,
      tutup: () => {
        scene.remove(pintu, tuan);
        dalam.geometry.dispose();
        dalam.material.dispose();
      },
    };
  }

  async bertamu(rumah, id, profil, suasana) {
    const { state } = this.game;
    const { tuan, tutup } = this.bukaPintu(rumah, profil);
    this.game.partner = tuan;
    try {
      await tunggu(550);
      const placeId = this.daerah(rumah);
      const kenal = R.homeRapport(state, id);
      const name = tagName(profil, kenal + 1), as = profil.voice;
      let greet = suasana === 'biasa' && kenal === 0 && regionOf(placeId) && Math.random() < 0.35
        ? `${localGreeting(placeId)} Ada perlu apa, Dek?`
        : pick(H.OPEN_GREET[suasana !== 'biasa' ? suasana : kenal >= 5 ? 'akrab' : kenal >= 1 ? 'kenal' : 'biasa']);
      for (;;) {
        const pilihan = await this.bicara({
          name, as, greet,
          extra: [
            { label: 'Siapa saja yang tinggal di sini?', value: 'kenal' },
            { label: 'Boleh minta air minum?', value: 'minum' },
            { label: 'Boleh numpang duduk sebentar?', value: 'mampir' },
          ],
          answers: { daerah: this.jawabanDaerah(placeId, profil.arch), jalan: () => pick(T.FOLK_ROAD) },
        });
        if (!pilihan) break;
        greet = 'Ada lagi yang mau ditanyakan?';
        await this.jawabTuan(rumah, id, profil, pilihan, name, as);
      }
      R.bumpHome(state, id, this.game.pelaku.mods?.rapportGain ?? 1);
      state.rep = clampRep((state.rep ?? 50) + REP_EVENT.ngobrol);
    } finally {
      tutup();
    }
  }

  async jawabTuan(rumah, id, profil, pilihan, name, as) {
    const { state, audio, hud, pelaku } = this.game;
    if (pilihan === 'kenal') {
      const daftar = this.keluarga(rumah).map((m) => `${m.name} (${m.title.toLowerCase()})`);
      const nama = daftar.length > 1 ? `${daftar.slice(0, -1).join(', ')} dan ${daftar[daftar.length - 1]}` : daftar[0];
      await this.ui.dialog([[T.ME, 'Siapa saja yang tinggal di sini?'], [name, H.WHO_LIVES(nama), as]]);
    } else if (pilihan === 'minum') {
      const waktu = Math.floor(performance.now() / 1000);
      if (R.canAskWater(state, id, waktu)) {
        await this.ui.dialog([[T.ME, 'Boleh minta air minum? Haus sekali.'], [name, pick(H.GIVE_WATER), as]]);
        state.homes ||= {};
        state.homes[id] = { ...(state.homes[id] || { r: 0 }), water: waktu };
        const detik = this.tenaga(35);
        audio.play('pick');
        hud.toast(`Segar! Tenaga naik ${detik} detik.`, 'good');
      } else await this.ui.dialog([[T.ME, 'Boleh minta air lagi?'], [name, pick(H.NO_MORE_WATER), as]]);
    } else if (pilihan === 'mampir') {
      const nilaiNama = (state.rep ?? 50) + (pelaku.mods?.effectiveRepBonus ?? 0);
      if (R.welcomesIn(profil, R.homeRapport(state, id), nilaiNama)) {
        await this.ui.dialog([[T.ME, 'Boleh numpang duduk sebentar? Capek di jalan.'], [name, pick(H.INVITE_IN), as], [name, pick(H.SNACK), as]]);
        state.jam = (state.jam + 0.5) % 24;
        const detik = this.tenaga(90);
        R.bumpHome(state, id, pelaku.mods?.rapportGain ?? 1);
        audio.play('ok');
        hud.toast(`Istirahat di teras setengah jam. Tenaga pulih (${detik} detik), dapat bekal camilan.`, 'good');
      } else await this.ui.dialog([[T.ME, 'Boleh numpang duduk sebentar?'], [name, pick(H.REFUSE_IN), as]]);
    }
  }

  // ---------- Pilihan tombol E saat berjalan kaki: yang paling dekat ----------
  aksi() {
    const { pl, warga, bensin, dunia } = this.game;
    if (this.sibuk || !pl.jalanKaki) return null;
    let pilihan = null, terdekat = Infinity;
    const ajukan = (d, batas, label, jalankan) => {
      if (d < batas && d < terdekat) (terdekat = d), (pilihan = ['E', label, jalankan]);
    };
    for (const [service, site] of bensin.pos)
      for (const a of site.petugas)
        if (a.mesh.visible && !a.sibuk) ajukan(jarak(a.mesh.position, pl), JANGKAUAN.petugas, 'Ngobrol dengan Petugas SPBU', () => this.petugas(a, service));
    // Kios di SPBU, lalu warung, toko, dan bengkel (kalimat dan menunya dari mode cerita).
    for (const [service, site] of bensin.pos)
      ajukan(jarak(site.kasir.mesh.position, pl), 2.8, 'Belanja di kios SPBU', () => this.kios(site.kasir, service));
    const usaha = this.game.usaha.aksiKaki();
    if (usaha) ajukan(usaha.dist, Infinity, usaha.act[1], usaha.act[2]);
    for (const w of warga.pejalan)
      ajukan(jarak(w, pl), JANGKAUAN.warga, `Ngobrol dengan ${w.profil ? w.profil.name : 'warga'}`, () => this.warga(w));
    for (const r of warga.rombongan.values())
      if (ARCH_ROMBONGAN[r.jenis]) ajukan(jarak(r, pl), JANGKAUAN.rombongan, AJAKAN[r.jenis], () => this.rombongan(r));
    if (pilihan) return pilihan;
    // Orang lebih diutamakan daripada pintu.
    for (const chunk of dunia.around(pl.x, pl.z))
      for (const rumah of chunk.houses) {
        // Saring dulu: di kota padat ada ribuan rumah di sekitar pemain.
        if (Math.abs(rumah.x - pl.x) > 12 || Math.abs(rumah.z - pl.z) > 12) continue;
        const bentuk = R.shapeOf(rumah.type);
        const di = R.toWorld(rumah, bentuk.knock[0] * rumah.skala, bentuk.knock[1] * rumah.skala);
        ajukan(jarak(di, pl), Math.max(1.6, bentuk.knockR * rumah.skala) + 0.4, 'Ketok pintu rumah', () => this.ketok(rumah));
      }
    return pilihan;
  }
}
