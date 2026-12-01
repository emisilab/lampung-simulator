// Menyambungkan cuaca dengan pelaku: cipratan dan debu dari roda pemain serta lalu lintas,
// asap knalpot, percikan langkah, dan jas hujan pengendara motor.
import { VEHICLES } from '../core/vehicles.js';
import { poncho } from '../world/models.js';

const DRY = { kemarau: 1, pancaroba: 0.5, hujan: 0.1 };
const PONCHOS = [0x1f5c8a, 0x2f6b3f, 0xd9a520, 0x8c2f2a, 0x39394a];

function raincoat(holder, rider, show, color) {
  if (show && (!holder.coat || holder.coat.parent !== rider || holder.coatColor !== color)) {
    if (holder.coat?.parent) holder.coat.parent.remove(holder.coat);
    holder.coat = poncho(color);
    holder.coatColor = color;
    rider.add(holder.coat);
  }
  if (holder.coat) holder.coat.visible = show;
}

export function updateAtmosphere(dt, { effects, player, life, weather, world, throttle = 0, sheltered = false }) {
  const wet = weather.wet, dry = DRY[weather.season] ?? 0.5, raining = weather.rain > 0.35;
  const p = player.pos;
  const riding = player.mode === 'motor';

  // Jas hujan hanya untuk kendaraan terbuka saat kehujanan (dilepas otomatis ketika berteduh di bawah atap).
  raincoat(player, player.model, riding && player.spec.twoWheel && raining && !sheltered, player.ponchoColor ?? PONCHOS[0]);

  if (riding) {
    const base = {
      x: p.x, y: p.y, z: p.z, heading: player.heading, speed: player.speed,
      halfL: player.spec.halfL, halfW: player.spec.halfW, surface: player.under || 'aspal', wet, dry,
    };
    if (player.grounded) effects.wheels('pemain', base, dt);
    if (player.fuel > 0 || !player.spec.fuel) effects.smoke('asapPemain', { ...base, kind: player.ride?.kind || 'motor', throttle }, dt);
  } else if (player.mode === 'foot' && wet > 0.45 && player.grounded && player.speed > 1.5) {
    for (let n = effects.count('langkah', player.speed * 2.4, dt); n > 0; n--)
      effects.emit('cipratan', p.x + (Math.random() - 0.5) * 0.35, p.y + 0.06, p.z + (Math.random() - 0.5) * 0.35,
        (Math.random() - 0.5) * 1.1, 0.7 + Math.random(), (Math.random() - 0.5) * 1.1, 0xb7c3c9);
  }

  let i = 0;
  for (const t of life.traffic) {
    i++;
    const m = t.mesh;
    if (t.isBike) {
      const rider = m.children.find((c) => c.userData?.body);
      if (rider) raincoat(t, rider, m.visible && raining, PONCHOS[i % PONCHOS.length]);
    }
    if (!m.visible || Math.abs(m.position.x - p.x) > 45 || Math.abs(m.position.z - p.z) > 45) continue;
    const size = VEHICLES[t.kind];
    const state = {
      x: m.position.x, y: m.position.y - 0.18, z: m.position.z, heading: m.rotation.y, speed: t.moving || 0,
      halfL: size.halfL, halfW: size.halfW, surface: world.potholes.roughness(m.position.x, m.position.z) >= 2 ? 'tanah' : 'aspal', wet, dry,
    };
    effects.wheels(t, state, dt, 0.5);
    effects.smoke(m, { ...state, kind: t.kind, throttle: t.moving > 0.5 ? 0.4 : 0 }, dt);
  }
}
