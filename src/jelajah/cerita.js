// Cerita Begawi di peta 1:1: Tamong, sembilan bekal, perjalanan antarkota, pantun, dan pesta penutup.
// Naskah, minigame, hadiah, dan suaranya sama dengan mode cerita; letaknya mengikuti peta asli.
import * as THREE from 'three';
import { person, animatePerson, elephant, animateElephant, box, cyl, cone, ball, group, bake } from '../world/models.js';
import { label } from '../world/landmarks.js';
import { place, village, gate } from '../world/geo.js';
import { QUESTS, INTRO, FINALE, TAMONG_HINTS, PANTUN, NOT_YET, RESUME_ASK, ALL_DONE, AFTER_END } from '../game/content.js';
import { JOURNEYS, journeyById, advanceJourney } from '../game/journeys.js';
import { NPC_TALK } from '../game/talk.js';
import { statBudget } from '../game/character.js';
import { load } from '../game/state.js';
import { DIFFICULTY } from '../game/modes.js';
import { MINIGAMES } from '../ui/minigames.js';
import { h } from '../ui/ui.js';
import { angleDamp, clamp } from '../core/math.js';
import { KELAS } from './aturan.js';
import { rupiah } from './spbu.js';
import { titikAsli, gerbang, waktuRuas, sampai, ceritaBaru, gabung, JARAK_FOTO_GUNUNG } from './cerita-aturan.js';

const jarak = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const km = (m) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);
const namaTempat = (id) => (place(id) || village(id) || gate(id))?.name || id;
const TAMONG = { shirt: 0xf3ead2, pants: 0x3a2a1e, hair: 0xcfcbc4, hat: 'peci', sarong: 0x6f1f2a };
// Jarak tiap gulungan pantun dari tempatnya, sama dengan mode cerita (dikalikan 3 untuk peta asli).
const PANTUN_DI = [['balam', 34, -40], ['siger', 20, 12], ['kambas', 44, 22], ['liwa', -34, 20], ['krui', 22, 26], ['kiluan', -18, -22], ['metro', 26, -28], ['menggala', -26, 20], ['pringsewu', -30, -16], ['kalianda', -26, 18], ['kotaagung', 18, -20], ['terbanggi', 10, -40]];
const CATATAN_JARAK = 'Jarak dihitung dari jalan OpenStreetMap di game; waktu tempuh hanya perkiraan. Jadwal, tarif, dan akses wisata bisa berubah: cek Google Maps dan sumber resmi sebelum berangkat.';

export class Cerita {
  constructor(game, ui) {
    this.game = game;
    this.ui = ui;
    this.run = null;
    this.rute = null; // { kunci, points, meters, dibuat }
    this.waktu = 0;
    this.pesta = null;
    this.titik = new Map();

    const state = game.state;
    state.cerita = { ...ceritaBaru(), ...state.cerita };
    // Bekal yang sudah diraih di mode cerita tetap dihitung untuk atribut karakter.
    this.sinkronKarakter();

    this.orang = [
      this.buatOrang('Tamong', TAMONG, 'balam', { maju: -14 }),
      ...QUESTS.map((q) => this.buatOrang(q.npc.name, q.npc.look, q.place, { quest: q })),
    ];
    this.tamong = this.orang[0];

    const terang = (warna) => new THREE.MeshBasicMaterial({ color: warna, fog: false });
    this.tanda = this.orang.map(() => {
      const g = bake(group(cone(0.34, 0.8, 0xffd23f, 0, 0, 0, 6), ball(0.22, 0xffd23f, 0, 0.75, 0)));
      g.children.forEach((m) => (m.material = terang(0xffd23f)));
      g.rotation.x = Math.PI;
      g.visible = false;
      game.scene.add(g);
      return g;
    });
    this.tiang = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 90, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x5fd0ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, fog: false }));
    this.gerbang = new THREE.Mesh(new THREE.TorusGeometry(4, 0.32, 8, 28), terang(0xffc928));
    this.tiang.visible = this.gerbang.visible = false;
    game.scene.add(this.tiang, this.gerbang);

    this.pantun = PANTUN_DI.slice(0, PANTUN.length).map(([id, dx, dz], i) => ({ i, id, geser: [dx * 3, dz * 3], mesh: null, di: null }));
  }

  get data() {
    return this.game.state.cerita;
  }

  sinkronKarakter() {
    const { pelaku, state } = this.game, p = pelaku.profil, asal = load();
    p.done = gabung(asal?.done, state.cerita.done);
    p.pantun = gabung(asal?.pantun, state.cerita.pantun);
  }

  // Titik di jalan untuk tempat cerita.
  lokasi(id) {
    let t = this.titik.get(id);
    if (t) return t;
    const { peta } = this.game, asli = titikAsli(id);
    const di = peta.nearest(asli.x, asli.z, 2000, (c) => c >= 1 && c <= 5) || peta.nearest(asli.x, asli.z, 20000, (c) => c >= 1) || asli;
    t = { id, x: di.x, z: di.z, yaw: di.yaw ?? 0, kelas: di.cls ?? 4, nama: namaTempat(id) };
    this.titik.set(id, t);
    return t;
  }

  // Titik di pinggir jalan, `maju` meter searah jalan dari titik tempat.
  pinggir(id, maju = 0, jauh = 3.4) {
    const t = this.lokasi(id), s = Math.sin(t.yaw), c = Math.cos(t.yaw);
    const sisi = KELAS[t.kelas].half + jauh;
    let x = t.x + s * maju + c * sisi, z = t.z + c * maju - s * sisi;
    if (this.game.peta.elevation(x, z) <= 0) (x -= 2 * c * sisi), (z += 2 * s * sisi);
    return { x, z, yaw: Math.atan2(t.x + s * maju - x, t.z + c * maju - z) };
  }

  buatOrang(nama, look, tempat, { quest = null, maju = 8 } = {}) {
    const di = this.pinggir(tempat, maju);
    const mesh = person(look);
    const papan = label(nama, { size: 0.46 });
    papan.position.y = 3.35;
    mesh.add(papan);
    mesh.visible = false;
    this.game.scene.add(mesh);
    this.game.dunia.blockers.push([di.x, di.z, 5]);
    return { nama, quest, tempat, mesh, ...di };
  }

  segarkan() {
    this.rute = null;
  }

  // ---------- Misi bekal ----------
  mulai(q, lanjut = false) {
    this.bersihkan();
    this.data.active = q.id;
    const { scene, peta, dunia } = this.game;
    const run = (this.run = { quest: q, progress: 0 });
    const npc = this.orang.find((o) => o.quest?.id === q.id);
    if (q.type === 'collect') {
      run.buah = [];
      for (let i = 0; i < q.count; i++) {
        const di = this.sebar(npc, (i / q.count) * Math.PI * 2 + 0.3, 70 + ((i * 97) % 260));
        const tandan = group();
        for (let k = 0; k < 5; k++) {
          const f = cyl(0.1, 0.16, 0.8, 0xffd21f, (k - 2) * 0.22, Math.abs(k - 2) * 0.08, 0, 6);
          f.rotation.z = (k - 2) * -0.22;
          tandan.add(f);
        }
        tandan.add(box(1.1, 0.14, 0.14, 0x6a8a2a, 0, 0.48, 0));
        const mesh = bake(tandan);
        mesh.add(new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffe27a })));
        mesh.position.set(di.x, dunia.y(di.x, di.z) + 1, di.z);
        mesh.scale.setScalar(0.8);
        scene.add(mesh);
        run.buah.push(mesh);
      }
    } else if (q.type === 'escort') {
      run.kandang = this.pinggir(q.place, -30, 12);
      const asal = this.pinggir(q.place, -105, 14);
      const gembul = elephant(0.5);
      gembul.position.set(asal.x, dunia.y(asal.x, asal.z), asal.z);
      const papan = label('Gembul', { size: 1.7 });
      papan.position.y = 5.6;
      gembul.add(papan);
      const k = label('KANDANG GEMBUL', { size: 0.7, bg: '#2f5a2a' });
      k.position.set(run.kandang.x, dunia.y(run.kandang.x, run.kandang.z) + 3.4, run.kandang.z);
      scene.add(gembul, k);
      Object.assign(run, { gembul, papanKandang: k, ikut: false, kaget: 0 });
    } else if (q.type === 'delivery') {
      const rute = peta.route(this.lokasi('terbanggi'), this.lokasi('metro'));
      run.gerbang = gerbang(rute.points, 6);
      run.total = rute.meters;
      run.sisa = null; // waktu mulai saat melewati gerbang pertama
    } else if (q.type === 'dolphin') {
      run.kawanan = this.game.perahu.titikLumba('kiluan');
    }
    if (!lanjut) this.game.save();
  }

  // Titik di bahu jalan sekitar `pusat`, supaya bisa dipungut sambil berkendara.
  sebar(pusat, sudut, jauh) {
    const { peta } = this.game;
    for (let n = 0; n < 8; n++) {
      const a = sudut + n * 0.5;
      const di = peta.nearest(pusat.x + Math.cos(a) * jauh, pusat.z + Math.sin(a) * jauh, 90, (c) => c >= 3 && c <= 6);
      if (!di) continue;
      const sisi = KELAS[di.cls].half - 0.4;
      return { x: di.x + Math.cos(di.yaw) * sisi, z: di.z - Math.sin(di.yaw) * sisi };
    }
    return { x: pusat.x + Math.cos(sudut) * 30, z: pusat.z + Math.sin(sudut) * 30 };
  }

  bersihkan() {
    const run = this.run, { scene, perahu } = this.game;
    for (const m of run?.buah || []) scene.remove(m);
    if (run?.gembul) scene.remove(run.gembul, run.papanKandang);
    this.run = null;
    this.rute = null;
    this.gerbang.visible = false;
    perahu?.lumba(null, 0);
  }

  jeda() {
    this.bersihkan();
    this.data.active = null;
    this.game.save();
  }

  async selesaiMisi() {
    const q = this.run.quest, { state, pelaku, audio, hud } = this.game;
    const sebelum = statBudget(pelaku.profil);
    this.bersihkan();
    this.data.active = null;
    if (!this.data.done.includes(q.id)) this.data.done.push(q.id);
    this.sinkronKarakter();
    const uang = Math.round((q.reward.money * (pelaku.mods?.rewardMul ?? 1)) / 500) * 500;
    state.uang += uang;
    state.xp += 40;
    this.data.items.push(q.reward.item);
    this.game.save();
    audio.play('ok');
    await this.ui.dialog(q.outro);
    hud.banner(`${q.reward.item} didapat`, `+${rupiah(uang)} · +40 XP · Bekal ${this.data.done.length}/${QUESTS.length}`);
    this.ui.toast(q.fact, 'fact');
    if (statBudget(pelaku.profil) > sebelum) this.ui.toast('Poin atribut karakter bertambah. Atur di studio (C).', 'good');
    if (this.data.done.length === QUESTS.length) this.ui.toast('Semua bekal lengkap! Tamong menunggu di Menara Siger, Bakauheni.', 'good');
  }

  // Dipanggil saat misi selesai di tengah kegiatan lain: tunggu sampai tidak ada dialog.
  selesaiSaatSenggang(run) {
    if (this.run !== run) return;
    if (this.ui.busy || this.game.obrolan.sibuk) return setTimeout(() => this.selesaiSaatSenggang(run), 500);
    this.selesaiMisi();
  }

  // ---------- Ngobrol ----------
  ngobrol(o) {
    const talk = NPC_TALK[o.nama];
    return this.game.obrolan.bicara({
      name: o.nama, greet: talk.greet, model: o.mesh,
      answers: { daerah: () => talk.daerah, jalan: () => talk.jalan, pribadi: () => talk.pribadi },
    });
  }

  temui(o) {
    const { pl, obrolan } = this.game;
    return obrolan.selama(o.mesh, async () => {
      obrolan.hadapkan(o, o.mesh);
      pl.v = 0;
      if (o.quest) await this.bicaraMisi(o);
      else await this.bicaraTamong();
    });
  }

  async bicaraMisi(o) {
    const q = o.quest, ui = this.ui;
    if (this.data.stage === 'intro') return ui.dialog([[o.nama, NOT_YET]]);
    if (this.run?.quest.id === q.id) {
      if (q.type === 'minigame') return this.main(q);
      const apa = await ui.choice(o.nama, RESUME_ASK, [{ label: 'Lanjutkan', value: 'lanjut' }, { label: 'Ulang dari awal', value: 'ulang' }, { label: 'Ngobrol dulu', value: 'ngobrol' }]);
      if (apa === 'ulang') this.mulai(q);
      if (apa === 'ngobrol') return this.ngobrol(o);
      return;
    }
    if (this.data.done.includes(q.id)) return this.ngobrol(o);
    await ui.dialog(q.intro);
    const apa = await ui.choice(o.nama, q.goal + '.', [{ label: 'Gas, kerjakan', value: 'gas' }, { label: 'Ngobrol dulu', value: 'ngobrol' }, { label: 'Nanti dulu', value: 'nanti' }]);
    if (apa === 'ngobrol') return this.ngobrol(o);
    if (apa !== 'gas') return;
    this.mulai(q);
    if (q.type === 'minigame') return this.main(q);
    this.game.hud.banner(q.title, q.goal);
    if (q.type === 'delivery') this.ui.toast(`Jarak aslinya ${km(this.run.total)} ke Metro, lewat 6 gerbang emas. Waktu dihitung per ruas.`);
    if (q.type === 'dolphin' || q.type === 'volcano') this.ui.toast('Ikuti penanda biru ke dermaga, lalu naik perahu (E).');
  }

  async main(q) {
    this.game.voice.stop();
    const menang = await MINIGAMES[q.game](this.ui);
    if (menang) await this.selesaiMisi();
    else this.ui.toast('Belum berhasil. Tekan E lagi untuk coba ulang. Santai, tidak ada yang lihat.');
  }

  async bicaraTamong() {
    const ui = this.ui;
    if (this.data.stage === 'intro') {
      await ui.dialog(INTRO);
      this.data.stage = 'bekal';
      this.game.save();
      this.game.hud.banner('Sembilan Bekal Begawi', 'Tekan J untuk memilih tujuan pertama');
      return;
    }
    const talk = NPC_TALK.Tamong, tamat = this.data.stage === 'bebas';
    const pilih = await this.game.obrolan.bicara({
      name: 'Tamong', greet: talk.greet, model: this.tamong.mesh,
      answers: { daerah: () => talk.daerah, jalan: () => talk.jalan, pribadi: () => talk.pribadi },
      extra: [{ label: tamat ? 'Gimana Begawinya, Tamong?' : 'Minta petunjuk bekal', value: 'petunjuk' }],
    });
    if (pilih !== 'petunjuk') return;
    if (tamat) return ui.dialog([['Tamong', AFTER_END]]);
    if (this.data.done.length === QUESTS.length) return ui.dialog([['Tamong', ALL_DONE]]);
    ui.toast(`Bekal terkumpul ${this.data.done.length} dari ${QUESTS.length}.`);
    return ui.dialog([['Tamong', TAMONG_HINTS[Math.floor(Math.random() * TAMONG_HINTS.length)]]]);
  }

  // ---------- Pesta penutup ----------
  get siapPesta() {
    return this.data.stage !== 'bebas' && this.data.done.length === QUESTS.length;
  }

  async mulaiPesta() {
    const { state, pl, audio, hud, rig } = this.game;
    await this.ui.dialog(FINALE);
    this.data.stage = 'bebas';
    state.jam = 17.9;
    const di = this.pinggir('siger', -22);
    const warna = [0xb8231a, 0x7a2f6b, 0x1f7a8c, 0xe8a020];
    const tamu = Array.from({ length: 12 }, (_, i) => {
      const g = person({ shirt: warna[i % 4], sarong: 0x6f1420, hat: i % 2 ? 'siger' : 'peci' });
      g.userData.angle = (i / 12) * Math.PI * 2;
      this.game.scene.add(g);
      return g;
    });
    this.pesta = { x: di.x, z: di.z, sisa: 60, tamu, kembang: [] };
    pl.v = 0;
    rig.pitch = 0.16;
    rig.zoom = 1.7;
    rig.snap = true;
    this.game.save();
    audio.play('gong');
    hud.banner('Begawi Dimulai!', 'Tamat. Terima kasih sudah keliling Lampung.');
    setTimeout(() => !this.ui.busy && this.tamat(), 14000);
  }

  tamat() {
    const { state } = this.game;
    this.ui.open(this.ui.panel('Tamat: Begawi Sukses', h('div', { class: 'ending' },
      h('p', {}, 'Sembilan bekal terkumpul, keluarga besar kumpul, dan tidak ada yang bertanya "kapan nikah". Setidaknya belum.'),
      h('p', {}, `Jarak ditempuh ${(state.tempuh / 1000).toFixed(1)} km · Pantun ${this.data.pantun.length}/${PANTUN.length} · Uang ${rupiah(state.uang)} · Foto ${this.data.photos}`),
      h('p', { class: 'motto' }, 'Sang Bumi Ruwa Jurai'),
      h('button', { class: 'big', onclick: () => this.ui.close() }, 'Lanjut jalan-jalan'))),
    { onKey: (c) => c === 'Escape' && this.ui.close() });
  }

  kembangApi() {
    const p = this.pesta, n = 60;
    const posisi = new Float32Array(n * 3), laju = new Float32Array(n * 3);
    const x = p.x + (Math.random() - 0.5) * 30, y = this.game.dunia.y(p.x, p.z) + 18 + Math.random() * 12, z = p.z + (Math.random() - 0.5) * 30;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), v = 7 + Math.random() * 4;
      posisi.set([x, y, z], i * 3);
      laju.set([Math.sin(b) * Math.cos(a) * v, Math.cos(b) * v, Math.sin(b) * Math.sin(a) * v], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(posisi, 3));
    const warna = [0xffd23f, 0xff5a4f, 0x6ee7ff, 0x9dff7a][Math.floor(Math.random() * 4)];
    const titik = new THREE.Points(geo, new THREE.PointsMaterial({ color: warna, size: 0.7, transparent: true, depthWrite: false, fog: false }));
    titik.frustumCulled = false;
    this.game.scene.add(titik);
    p.kembang.push({ titik, laju, umur: 1.6 });
    this.game.audio.play('thud');
  }

  gerakPesta(dt) {
    const p = this.pesta;
    if (!p) return;
    const { dunia, scene } = this.game;
    p.sisa -= dt;
    for (const g of p.tamu) {
      const a = g.userData.angle + this.waktu * 0.25;
      const x = p.x + Math.cos(a) * 6, z = p.z + Math.sin(a) * 6;
      g.position.set(x, dunia.y(x, z), z);
      g.rotation.y = Math.atan2(p.x - x, p.z - z);
      animatePerson(g, dt, 1);
      g.userData.arms[0].rotation.z = -1.2 + Math.sin(this.waktu * 3 + a) * 0.3;
      g.userData.arms[1].rotation.z = 1.2 - Math.sin(this.waktu * 3 + a) * 0.3;
    }
    if (p.sisa > 0 && Math.random() < dt * 2.4) this.kembangApi();
    for (let i = p.kembang.length - 1; i >= 0; i--) {
      const f = p.kembang[i], pos = f.titik.geometry.attributes.position;
      f.umur -= dt;
      for (let k = 0; k < pos.count; k++) {
        f.laju[k * 3 + 1] -= 9 * dt;
        pos.setXYZ(k, pos.getX(k) + f.laju[k * 3] * dt, pos.getY(k) + f.laju[k * 3 + 1] * dt, pos.getZ(k) + f.laju[k * 3 + 2] * dt);
      }
      pos.needsUpdate = true;
      f.titik.material.opacity = clamp(f.umur / 1.6, 0, 1);
      if (f.umur > 0) continue;
      scene.remove(f.titik);
      f.titik.geometry.dispose();
      f.titik.material.dispose();
      p.kembang.splice(i, 1);
    }
    if (p.sisa <= -3) {
      p.tamu.forEach((g) => scene.remove(g));
      this.pesta = null;
    }
  }

  // ---------- Foto lumba-lumba dan gunung ----------
  // Tombol P. false berarti bukan urusan cerita (foto biasa atau order foto).
  foto() {
    const run = this.run, { pl, perahu, hud, audio, rig } = this.game;
    const q = run?.quest;
    if (!q || !['dolphin', 'volcano'].includes(q.type) || !pl.perahu) return false;
    if (run.mengakhiri) return true;
    const sasaran = q.type === 'dolphin' ? run.kawanan[run.progress] : perahu.gunung;
    const batas = q.type === 'dolphin' ? 34 : JARAK_FOTO_GUNUNG;
    const dx = sasaran.x - pl.x, dz = sasaran.z - pl.z, d = Math.hypot(dx, dz) || 1;
    const terbidik = (Math.sin(rig.yaw) * dx + Math.cos(rig.yaw) * dz) / d > 0.82;
    const gambar = perahu.jepret();
    hud.flash();
    audio.play('pick');
    if (d >= batas || !terbidik) {
      this.ui.toast(d >= batas ? `Terlalu jauh (${km(d)}). Dekati dengan perahu.` : `Arahkan kamera (Q/R atau geser) ke ${q.type === 'dolphin' ? 'lumba-lumba' : 'gunungnya'}.`);
      return true;
    }
    run.progress++;
    this.data.photos++;
    perahu.polaroid(gambar, q.type === 'dolphin' ? `Lumba-lumba ${run.progress}/${q.count}` : 'Anak Krakatau');
    this.game.save();
    if (run.progress >= (q.count || 1)) {
      run.mengakhiri = true;
      setTimeout(() => this.selesaiSaatSenggang(run), 2600);
    }
    return true;
  }

  // ---------- Perjalanan antarkota ----------
  mulaiPerjalanan(id) {
    const j = journeyById(id), { pl, hud, misi, kendaraan } = this.game;
    if (!j) return;
    if (misi.kejar || misi.curi || misi.aktif || kendaraan.kejar) return hud.toast('Selesaikan dulu order atau kejar-kejaran yang berjalan.', 'bad');
    if (pl.perahu) return hud.toast('Merapat dulu ke dermaga.', 'bad');
    if (this.run) {
      this.jeda();
      this.ui.toast('Misi bekal dijeda. Temui pemberi misinya kalau mau mengulang.');
    }
    this.data.nav = null;
    const asal = this.lokasi(j.origin);
    // Seperti mode cerita: diantar dulu ke titik berangkat, sisanya ditempuh sendiri.
    if (!sampai(pl, asal)) this.game.teleport(asal.x, asal.z);
    this.data.journey = { id, step: 0 };
    this.rute = null;
    hud.banner(j.title, `Ikuti rute di peta kecil ke ${this.lokasi(j.stops[0].id).nama}`);
    this.game.save();
  }

  hentikanPerjalanan() {
    this.data.journey = null;
    this.rute = null;
    this.game.save();
  }

  arahkan(id) {
    this.data.nav = id;
    this.rute = null;
    this.game.save();
  }

  singgah() {
    const p = this.data.journey, { pl, state, audio, pelaku } = this.game;
    const j = journeyById(p?.id), stop = j?.stops[p.step];
    if (!stop || this.ui.busy || pl.perahu || this.run?.sisa != null || this.game.misi.kejar) return;
    const titik = this.lokasi(stop.id);
    if (!sampai(pl, titik)) return;
    const hasil = advanceJourney(this.data);
    let hadiah = 0;
    if (hasil.done && hasil.first) {
      hadiah = Math.round((j.reward * (pelaku.mods?.rewardMul ?? 1)) / 500) * 500;
      state.uang += hadiah;
    }
    this.rute = null;
    this.game.save();
    audio.play('ok');
    const lanjut = this.data.journey && this.lokasi(j.stops[this.data.journey.step].id);
    const ruas = lanjut && this.game.peta.route(titik, lanjut);
    this.ui.open(this.ui.panel(`Sampai: ${titik.nama}`, h('div', { class: 'stop-card' },
      h('p', {}, h('b', {}, 'Ada apa di sini: '), stop.see),
      h('p', {}, h('b', {}, 'Saran: '), stop.tip),
      lanjut && h('p', { class: 'leg' }, h('b', {}, `Berikutnya: ${lanjut.nama}`), ruas ? ` · ${km(ruas.meters)} lewat jalan` : ''),
      hasil.done && h('p', { class: 'leg' }, h('b', {}, 'Perjalanan selesai! '), hadiah ? `Uang saku +${rupiah(hadiah)}.` : 'Hadiahnya sudah pernah diambil.',
        this.data.stage === 'intro' ? ' Sekarang temui Tamong di Bandar Lampung.' : ''),
      h('small', {}, CATATAN_JARAK),
      h('button', { class: 'big', onclick: () => this.ui.close() }, 'Lanjut jalan'))),
    { onKey: (c) => ['Escape', 'Enter', 'KeyE'].includes(c) && this.ui.close() });
  }

  // ---------- Tujuan dan penunjuk ----------
  // { teks, x, z, rute } untuk layar; null kalau cerita tidak sedang menunjuk ke mana-mana.
  sasaran() {
    const run = this.run, { pl, perahu } = this.game;
    const ke = (t, teks) => ({ x: t.x, z: t.z, teks: `${teks} · ${km(jarak(pl, t))}` });
    if (run) {
      const q = run.quest, nama = `BEKAL: ${q.title}`;
      if (q.type === 'collect') {
        const dekat = run.buah.reduce((a, m) => (!a || jarak(m.position, pl) < jarak(a, pl) ? m.position : a), null);
        return dekat && ke(dekat, `${nama} · pisang ${run.progress}/${q.count}`);
      }
      if (q.type === 'minigame') return ke(this.orang.find((o) => o.quest === q), `${nama} · temui ${q.npc.name}`);
      if (q.type === 'escort') return run.ikut ? ke(run.kandang, `${nama} · tuntun Gembul ke kandang`) : ke(run.gembul.position, `${nama} · cari Gembul`);
      if (q.type === 'delivery') {
        const waktu = run.sisa == null ? 'waktu mulai di gerbang pertama' : `sisa ${Math.floor(run.sisa / 60)}:${String(Math.floor(run.sisa % 60)).padStart(2, '0')}`;
        return ke(run.gerbang[run.progress], `${nama} · gerbang ${run.progress + 1}/${run.gerbang.length} · ${waktu}`);
      }
      const dermaga = q.type === 'dolphin' ? 'kiluan' : 'canti';
      if (!pl.perahu) return ke(perahu.dermaga(dermaga), `${nama} · ke ${perahu.dermaga(dermaga).nama}`);
      if (q.type === 'dolphin') return run.progress < q.count ? ke(run.kawanan[run.progress], `${nama} · lumba-lumba ${run.progress}/${q.count}, tekan P`) : null;
      return ke(perahu.gunung, `${nama} · foto Anak Krakatau dari laut (P)`);
    }
    if (this.data.nav) {
      const o = this.orang.find((o) => o.quest?.id === this.data.nav) || (this.data.nav === 'tamong' && this.tamong);
      if (o) return ke(o, `TUJUAN: temui ${o.nama} di ${namaTempat(o.tempat)}`);
    }
    const p = this.data.journey, stop = p && journeyById(p.id)?.stops[p.step];
    if (stop) return ke(this.lokasi(stop.id), `PERJALANAN: menuju ${this.lokasi(stop.id).nama} (${p.step + 1}/${journeyById(p.id).stops.length})`);
    if (this.data.stage === 'intro') return ke(this.tamong, 'CERITA: temui Tamong');
    if (this.siapPesta) return ke(this.lokasi('siger'), 'CERITA: mulai Begawi di Menara Siger');
    return null;
  }

  // Bentuknya sama dengan misi.info(): { teks, tujuan, rute }.
  info() {
    const s = this.sasaran();
    if (!s) return null;
    return { teks: s.teks, tujuan: s, rute: this.jalur(s) };
  }

  // Rute di jalan asli dihitung seperlunya: saat tujuan berganti atau pemain keluar jalur.
  jalur(s) {
    const { pl, peta } = this.game;
    if (pl.perahu || jarak(pl, s) < 250) return null;
    const kunci = `${Math.round(s.x / 120)},${Math.round(s.z / 120)}`;
    const lama = this.rute;
    if (lama?.kunci === kunci) {
      if (this.waktu - lama.dibuat < 8) return lama.isi;
      if (lama.isi?.points.some(([x, z]) => Math.hypot(x - pl.x, z - pl.z) < 260)) return lama.isi;
    }
    this.rute = { kunci, dibuat: this.waktu, isi: peta.route(pl, s) };
    return this.rute.isi;
  }

  // ---------- Tombol E ----------
  aksi() {
    const { pl, misi, kendaraan } = this.game;
    if (pl.perahu || misi.curi || misi.kejar || kendaraan.kejar || Math.abs(pl.v) > 4) return [];
    const o = this.orang.find((o) => o.mesh.visible && jarak(o, pl) < 4.5);
    if (o) return [['E', `Ngobrol dengan ${o.nama}`, () => this.temui(o)]];
    if (this.siapPesta && jarak(this.pinggir('siger', -22), pl) < 30) return [['E', 'Pukul gong, mulai Begawi', () => this.mulaiPesta()]];
    return [];
  }

  update(dt) {
    this.waktu += dt;
    if (!this.run && this.data.active) {
      const q = QUESTS.find((q) => q.id === this.data.active);
      if (q) this.mulai(q, true);
      else this.data.active = null;
    }
    const { pl, dunia } = this.game;
    this.orang.forEach((o, i) => {
      const dekat = !pl.perahu && jarak(o, pl) < 380;
      o.mesh.visible = dekat;
      const baru = o.quest ? !this.data.done.includes(o.quest.id) && this.data.stage !== 'intro' : this.data.stage === 'intro' || this.siapPesta;
      this.tanda[i].visible = dekat && baru;
      if (!dekat) return;
      const y = dunia.y(o.x, o.z);
      o.mesh.position.set(o.x, y, o.z);
      if (this.game.partner !== o.mesh) {
        o.mesh.rotation.y = angleDamp(o.mesh.rotation.y, jarak(o, pl) < 8 ? Math.atan2(pl.x - o.x, pl.z - o.z) : o.yaw, 5, dt);
        animatePerson(o.mesh, dt, 0);
      }
      this.tanda[i].position.set(o.x, y + 4.7 + Math.sin(this.waktu * 3) * 0.18, o.z);
    });
    this.gerakMisi(dt);
    this.gerakPantun(dt);
    this.gerakPesta(dt);
    this.singgah();
    const s = this.sasaran();
    const { misi } = this.game;
    this.tiang.visible = !!s && this.run?.quest.type !== 'delivery' && !misi.curi && (!!this.run || !misi.aktif);
    if (s) this.tiang.position.set(s.x, dunia.y(s.x, s.z) + 46, s.z);
  }

  gerakPantun(dt) {
    const { pl, dunia, scene, state, audio, pelaku } = this.game;
    for (const p of this.pantun) {
      if (this.data.pantun.includes(p.i)) {
        if (p.mesh) (scene.remove(p.mesh), (p.mesh = null));
        continue;
      }
      if (!p.di) {
        const t = this.lokasi(p.id), x = t.x + p.geser[0], z = t.z + p.geser[1];
        const di = this.game.peta.nearest(x, z, 150, (c) => c >= 3 && c <= 6);
        p.di = di ? { x: di.x + Math.cos(di.yaw) * (KELAS[di.cls].half + 0.7), z: di.z - Math.sin(di.yaw) * (KELAS[di.cls].half + 0.7) } : { x, z };
      }
      const d = jarak(p.di, pl);
      if (d > 250) {
        if (p.mesh) p.mesh.visible = false;
        continue;
      }
      if (!p.mesh) {
        p.mesh = bake(group(cyl(0.16, 0.16, 0.9, 0xf2e2b4, 0, 0, 0, 8), cyl(0.2, 0.2, 0.1, 0xb8231a, 0, 0.45, 0, 8), cyl(0.2, 0.2, 0.1, 0xb8231a, 0, -0.45, 0, 8)));
        p.mesh.add(new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.05, 6, 20), new THREE.MeshBasicMaterial({ color: 0x8ef0ff, fog: false })));
        scene.add(p.mesh);
      }
      p.mesh.visible = true;
      p.mesh.position.set(p.di.x, dunia.y(p.di.x, p.di.z) + 1.1, p.di.z);
      p.mesh.rotation.y += dt * 1.6;
      if (d < 3 && !this.ui.busy && !this.game.misi.kejar) {
        this.data.pantun.push(p.i);
        this.sinkronKarakter();
        const hadiah = Math.round((5000 * (pelaku.mods?.rewardMul ?? 1)) / 500) * 500;
        state.uang += hadiah;
        audio.play('ok');
        this.ui.toast(`Gulungan pantun ditemukan: +${rupiah(hadiah)}`, 'good');
        this.ui.dialog([[`Pantun ${this.data.pantun.length}/${PANTUN.length}`, PANTUN[p.i], 'Pantun']]);
        this.game.save();
      }
    }
  }

  gerakMisi(dt) {
    const run = this.run;
    if (!run) return;
    const q = run.quest, { pl, dunia, audio, pelaku, hud } = this.game;
    if (q.type === 'collect') {
      const radius = 3.4 * (pelaku.mods?.pickupRadiusMul ?? 1);
      for (const m of [...run.buah]) {
        m.rotation.y += dt * 2;
        if (jarak(m.position, pl) >= radius) continue;
        this.game.scene.remove(m);
        run.buah.splice(run.buah.indexOf(m), 1);
        run.progress++;
        audio.play('pick');
        if (run.progress < q.count) this.ui.toast(`Pisang ${run.progress}/${q.count}`);
      }
      if (!run.buah.length && !this.ui.busy) this.selesaiMisi();
    } else if (q.type === 'escort') {
      const g = run.gembul, dx = pl.x - g.position.x, dz = pl.z - g.position.z, d = Math.hypot(dx, dz);
      run.kaget -= dt;
      let laju = 0;
      if (!pl.jalanKaki) {
        if (d < 14 && run.kaget <= 0) {
          run.kaget = 5;
          audio.play('elephant');
          this.ui.toast('Gembul kaget bunyi mesin! Turun dulu, jalan kaki.');
        }
      } else if (d < 24) {
        if (!run.ikut) {
          run.ikut = true;
          audio.play('elephant');
          this.ui.toast('Gembul mengikuti. Jangan terlalu jauh meninggalkannya.', 'good');
        }
        if (d > 3.2) laju = Math.min(4.8, d * 0.7);
      } else if (run.ikut) {
        run.ikut = false;
        this.ui.toast('Gembul ketinggalan! Jemput lagi.');
      }
      if (laju) {
        g.position.x += (dx / d) * laju * dt;
        g.position.z += (dz / d) * laju * dt;
        g.rotation.y = angleDamp(g.rotation.y, Math.atan2(dx, dz), 5, dt);
      }
      g.position.y = dunia.y(g.position.x, g.position.z);
      animateElephant(g, dt, laju);
      if (jarak(g.position, run.kandang) < 11 && !this.ui.busy) this.selesaiMisi();
    } else if (q.type === 'delivery') {
      const g = run.gerbang[run.progress], depan = run.gerbang[run.progress + 1] || this.lokasi('metro');
      this.gerbang.visible = true;
      this.gerbang.position.set(g.x, dunia.y(g.x, g.z) + 3.6, g.z);
      this.gerbang.rotation.y = Math.atan2(depan.x - g.x, depan.z - g.z);
      this.gerbang.scale.setScalar(1 + Math.sin(this.waktu * 5) * 0.05);
      if (run.sisa != null && !this.ui.busy) run.sisa -= dt;
      if (!pl.jalanKaki && jarak(pl, g) < 12) {
        run.progress++;
        audio.play('pick');
        if (run.progress === run.gerbang.length) return void this.selesaiMisi();
        run.sisa = waktuRuas(run.gerbang[run.progress].meter - g.meter, DIFFICULTY.menengah.deliveryTime);
        hud.toast(`Gerbang ${run.progress}/${run.gerbang.length}. Ruas berikutnya ${km(run.gerbang[run.progress].meter - g.meter)}.`, 'good');
      }
      if (run.sisa != null && run.sisa <= 0) {
        audio.play('fail');
        // Di jarak asli, mengulang dari Terbanggi terlalu jauh: cukup dari gerbang terakhir.
        this.ui.toast('Waktu habis! Pembelinya bilang "besok saja". Ulangi dari gerbang terakhir yang kamu lewati.');
        run.progress = Math.max(0, run.progress - 1);
        run.sisa = null;
      }
    } else if (q.type === 'dolphin') this.game.perahu.lumba(run.progress < q.count ? run.kawanan[run.progress] : null, this.waktu);
  }

  // ---------- Isi panel J ----------
  halaman(tutup) {
    const tombol = (teks, jalankan, mati = false) => h('button', { disabled: mati, onclick: () => (tutup(), jalankan()) }, teks);
    const data = this.data;
    const bekal = QUESTS.map((q) => {
      const o = this.orang.find((o) => o.quest === q), selesai = data.done.includes(q.id), aktif = data.active === q.id;
      return h('li', { class: selesai ? 'done' : aktif ? 'active' : '' },
        h('b', {}, q.title), h('span', {}, `${q.npc.name} · ${namaTempat(q.place)} · ${km(jarak(o, this.game.pl))}`), h('p', {}, q.goal),
        !selesai && !aktif && tombol(data.nav === q.id ? 'Sedang dituju' : 'Arahkan', () => this.arahkan(q.id), data.stage === 'intro'),
        aktif && tombol('Jeda misi ini', () => this.jeda()));
    });
    const perjalanan = JOURNEYS.map((j) => {
      const jalan = data.journey?.id === j.id, tamat = data.journeysDone.includes(j.id);
      return h('div', { class: `journey${jalan ? ' active' : ''}` },
        h('h3', {}, `${j.title}${tamat ? ' ✓' : ''}`),
        h('p', {}, `${j.summary} Berangkat dari ${namaTempat(j.origin)}, ${j.stops.length} persinggahan, uang saku ${rupiah(j.reward)}.`),
        jalan ? tombol('Berhenti', () => this.hentikanPerjalanan()) : tombol('Mulai (diantar ke titik berangkat)', () => this.mulaiPerjalanan(j.id)));
    });
    return [
      h('h3', {}, `Begawi · bekal ${data.done.length}/${QUESTS.length} · pantun ${data.pantun.length}/${PANTUN.length}`),
      data.stage === 'intro'
        ? h('p', {}, 'Temui Tamong dulu di dekat Tugu Adipura. ', tombol('Arahkan ke Tamong', () => this.arahkan('tamong')))
        : tombol('Arahkan ke Tamong', () => this.arahkan('tamong')),
      h('ul', { class: 'quests' }, bekal),
      h('h3', {}, 'Perjalanan antarkota'),
      h('div', { class: 'journeys' }, perjalanan),
    ];
  }
}
