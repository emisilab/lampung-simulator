// Hajatan mode cerita (tenda, janur, sound horeg, tamu joget) yang berdiri di tepi jalan peta 1:1.
import { Hajatan } from '../game/hajatan.js';
import { hajatanHarian, cariTapak } from './hajatan-aturan.js';

export class HajatanJelajah extends Hajatan {
  // `jembatan` = hal-hal permainan cerita yang dipakai Hajatan, disediakan oleh Hiburan.
  constructor(jembatan, game) {
    const tapak = new Map();
    jembatan.hajatanSpots = {
      get(id) {
        if (!tapak.has(id)) tapak.set(id, cariTapak(game.peta, (x, z) => game.dunia.y(x, z), id));
        return tapak.get(id);
      },
    };
    super(jembatan);
  }

  pilihHari(hari, benih) {
    return hajatanHarian(hari, benih);
  }

  // Lahan tenda dikosongkan: petak di sekitarnya dibangun ulang tanpa rumah dan pohon di tapak itu.
  refreshSceneryAround(x, z) {
    const { dunia } = this.game;
    for (let i = dunia.blockers.length - 1; i >= 0; i--) if (dunia.blockers[i].hajatan) dunia.blockers.splice(i, 1);
    for (const b of this.world.blockers) dunia.blockers.push(Object.assign([b.x, b.z, b.r], { hajatan: true }));
    dunia.bangunUlang(x, z, 14);
  }
}
