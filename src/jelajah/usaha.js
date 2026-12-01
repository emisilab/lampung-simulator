// Warung, toko, dan bengkel memakai kelas Homes mode cerita: penjual, pelanggan, penjaga toko,
// montir, menu jajan, dan servisnya sama. Di sini hanya disambungkan ke bangunan di peta 1:1.
import { Homes } from '../game/homes.js';
import { person } from '../world/models.js';
import { label } from '../world/landmarks.js';
import { DIFFICULTY } from '../game/modes.js';
import { priced } from '../game/street-rules.js';
import * as T from '../game/talk.js';
import { idDaerah, benihRumah } from './obrolan-aturan.js';
import { rupiah, tarif } from './spbu.js';

const JENIS = new Set(['warung', 'toko', 'bengkel']);
const MAKS_HIDUP = 14; // di ruko yang berderet, cukup yang terdekat yang dihidupkan
const ONGKOS_TAMBAL = 8000;
// Nama keadaan di mode cerita -> nama di simpanan Jelajah.
const KUNCI = { money: 'uang', hour: 'jam', tire: 'kondisi', fuel: 'bensin' };

export const keadaanCerita = (state) => new Proxy(state, {
  get: (t, k) => t[KUNCI[k] ?? k],
  set: (t, k, v) => ((t[KUNCI[k] ?? k] = v), true),
});

// Hal-hal dari permainan cerita yang dipakai Homes, diisi dari permainan Jelajah.
function sambungan(game, ui) {
  const { scene, pelaku, hud, warga } = game;
  const ucapan = {
    agents: [],
    say: (a, teks) => a?.mesh.visible && warga.ucap({ get x() { return a.mesh.position.x; }, get z() { return a.mesh.position.z; } }, teks, 2.5),
    clearBubble() {},
  };
  const jembatan = {
    world: Object.assign(Object.create(pelaku.player.world), { settlement: { items: [] }, shops: [], addSolids() {}, removeSolids() {} }),
    scene,
    life: { crowd: ucapan },
    state: keadaanCerita(game.state),
    player: pelaku.player,
    ui: {
      get busy() {
        return ui.busy;
      },
      dialog: (baris) => ui.dialog(baris),
      choice: (...a) => ui.choice(...a),
      toast: (teks, jenis) => hud.toast(teks, jenis),
    },
    voice: game.voice,
    audio: game.audio,
    persist: () => game.save(),
    converse: (opsi) => {
      game.partner = opsi.model;
      return game.obrolan.bicara(opsi);
    },
    get partner() {
      return game.partner;
    },
    set partner(model) {
      game.partner = model;
    },
    time: 0,
    npcs: [],
    crew: { has: () => false, shopFactor: () => 1, isMember: () => false },
    street: {
      get tank() {
        return game.tangki;
      },
      deal: (jenis) => tarif(jenis),
      refuel: () => game.bensin.isiEceran(),
    },
  };
  return jembatan;
}

export class Usaha extends Homes {
  constructor(game, ui) {
    const jembatan = sambungan(game, ui);
    super(jembatan);
    this.jelajah = game;
    this.jembatan = jembatan;
    this.situsku = new Map(); // nomor bangunan -> situs
  }

  situs(layanan) {
    const b = layanan.bangunan, nomor = benihRumah(b);
    let s = this.situsku.get(nomor);
    if (!s) {
      const it = { ...b, type: layanan.type === 'toko' ? 'ruko' : layanan.type, r: 4 };
      s = { id: `b${nomor}`, idx: nomor, it, kind: layanan.type, shape: null, knocks: 0, knockAt: -99, active: false, used: 0, actors: null };
      this.situsku.set(nomor, s);
    }
    return s;
  }

  nearSites(p, r) {
    if (!this.jelajah) return [];
    const dekat = [];
    for (const chunk of this.jelajah.dunia.around(p.x, p.z))
      for (const layanan of chunk.services) {
        if (!JENIS.has(layanan.type)) continue;
        const d = Math.hypot(layanan.bangunan.x - p.x, layanan.bangunan.z - p.z);
        if (d < r) dekat.push([d, layanan]);
      }
    return dekat.sort((a, b) => a[0] - b[0]).slice(0, MAKS_HIDUP).map(([, layanan]) => this.situs(layanan));
  }

  placeOf(site) {
    return (site.place ||= idDaerah(this.jelajah.tempat, site.it));
  }

  // Bangunan di gang diperkecil, jadi letak orangnya ikut diperkecil.
  pos(site, lx, lz, lift = null) {
    const k = site.it.skala ?? 1;
    return super.pos(site, lx * k, lz * k, lift == null ? null : lift * k);
  }

  build(site) {
    super.build(site);
    for (const a of site.actors.list) {
      if (!a.tag) continue;
      const nama = label(a.tag, { size: 0.34, bg: '#24140f' });
      nama.position.y = 2.6;
      a.mesh.add(nama);
    }
  }

  update(dt) {
    const { pelaku, weather } = this.jelajah;
    this.jembatan.time += dt;
    pelaku.player.rain = weather.rain;
    super.update(dt);
  }

  // Setelah pindah tempat, bangunan di sekitar langsung diperiksa lagi.
  segarkan() {
    this.scanT = 0;
  }

  // Pilihan tombol E saat berjalan kaki: { act, dist } atau null.
  aksiKaki() {
    return this.action();
  }

  // Tombol B: tukang tambal keliling datang ke tempatmu, seperti di mode cerita.
  async tambal() {
    const { state, pl, pelaku, hud, audio, scene, dunia } = this.jelajah;
    const ui = this.jelajah.obrolan.ui;
    if (this.menambal) return;
    this.menambal = true;
    const biaya = priced(ONGKOS_TAMBAL, DIFFICULTY.menengah.price * (pelaku.mods?.repairPriceMul ?? 1));
    const bayar = state.uang >= biaya;
    pl.v = 0;
    const tukang = person({ shirt: 0x3a4a5a, pants: 0x24282f, hat: 'caping' });
    const x = pl.x - Math.cos(pl.yaw) * 2.4, z = pl.z + Math.sin(pl.yaw) * 2.4;
    tukang.position.set(x, dunia.y(x, z), z);
    tukang.rotation.y = Math.atan2(pl.x - x, pl.z - z);
    scene.add(tukang);
    this.jelajah.partner = tukang;
    audio.play('horn');
    try {
      await ui.dialog([['Tukang Tambal', bayar ? T.PATCHER_LINE : T.PATCHER_FREE]]);
      if (bayar) state.uang -= biaya;
      state.kondisi = 100;
      audio.play('ok');
      hud.toast(bayar ? `Motor dibetulkan: -${rupiah(biaya)}` : 'Motor dibetulkan gratis. Doanya jangan lupa.', 'good');
      this.jelajah.save();
    } finally {
      scene.remove(tukang);
      this.menambal = false;
    }
  }
}
