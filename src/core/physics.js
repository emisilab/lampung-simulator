// Fisika kendaraan dan benturan. Murni angka (satuan meter, detik, kilogram), bisa dites.
import { clamp, damp } from './math.js';

export const G = 9.81;

// mu = daya cengkeram ban; roll = hambatan gelinding (m/s²); visc = hambatan yang naik seiring laju
// (lumpur, rumput tinggi, air). Awalan wet = nilainya saat basah.
export const SURFACES = {
  aspal: { mu: 0.85, roll: 0.16, visc: 0, wetMu: 0.6, wetRoll: 0.2, wetVisc: 0 },
  rusak: { mu: 0.72, roll: 0.45, visc: 0.008, wetMu: 0.5, wetRoll: 0.6, wetVisc: 0.012 },
  tanah: { mu: 0.55, roll: 0.7, visc: 0.02, wetMu: 0.28, wetRoll: 1.1, wetVisc: 0.11 }, // basah = lumpur
  rumput: { mu: 0.48, roll: 0.9, visc: 0.07, wetMu: 0.34, wetRoll: 1, wetVisc: 0.1 },
  semak: { mu: 0.45, roll: 1.2, visc: 0.22, wetMu: 0.32, wetRoll: 1.2, wetVisc: 0.25 }, // kebun rapat
  sawah: { mu: 0.3, roll: 1.2, visc: 0.3, wetMu: 0.26, wetRoll: 1.1, wetVisc: 0.34 },
  pasir: { mu: 0.42, roll: 1.5, visc: 0.09, wetMu: 0.5, wetRoll: 1.1, wetVisc: 0.06 }, // pasir basah lebih padat
  air: { mu: 0.35, roll: 1, visc: 0.45, wetMu: 0.35, wetRoll: 1, wetVisc: 0.45 },
};

export function surfaceAt(name, wet) {
  const s = SURFACES[name] || SURFACES.aspal;
  const mix = (a, b) => a + (b - a) * wet;
  return { name, mu: mix(s.mu, s.wetMu), roll: mix(s.roll, s.wetRoll), visc: mix(s.visc, s.wetVisc) };
}

// Motor bebek 110 cc: motor 100 kg + pengendara 65 kg.
export const MOTOR = { reverse: 1.6, mass: 165, power: 6500, launch: 4.3, brake: 7.6, drag: 0.0022 };

// Percepatan searah motor. grade = tanjakan (naik positif), throttle 0..1, brake 0..1.
export function motorAccel(v, { throttle = 0, brake = 0, surface, grade = 0, boost = 1, handbrake = false, spec = MOTOR }) {
  const speed = Math.abs(v), dir = Math.sign(v);
  let a = -G * clamp(grade, -0.35, 0.35) * 0.85;
  if (throttle > 0) {
    // Tenaga mesin tetap: makin cepat makin kecil dorongannya. Ban selip membatasi di permukaan licin.
    const engine = Math.min(spec.launch, (spec.power * boost) / (spec.mass * Math.max(speed, 1)));
    a += Math.min(engine, surface.mu * G * 0.78) * throttle;
  }
  let resist = spec.drag * speed * speed + (speed > 0.05 ? surface.roll : 0) + surface.visc * speed;
  if (!throttle && speed > 0.5) resist += spec.coast ?? 0.8; // rem mesin
  if (brake > 0) resist += Math.min(spec.brake, surface.mu * G) * brake;
  if (handbrake) resist += surface.mu * G * 0.55;
  a -= dir * resist;
  return a;
}

// Satu langkah kendali memanjang kendaraan: gas, rem, lalu mundur bila S tetap ditahan saat berhenti.
// pedal: 1 = W, -1 = S, 0 = lepas.
export function driveStep(v, dt, { pedal = 0, surface, grade = 0, boost = 1, handbrake = false, spec = MOTOR }) {
  if (pedal < 0 && v <= 0.4) {
    // Gigi mundur (mobil) atau didorong kaki (motor dan sepeda). Lumpur dan air memperlambatnya.
    const top = (spec.reverse ?? 1.6) * Math.min(1, 0.35 + surface.mu);
    return damp(v, -top, 2.4, dt);
  }
  const throttle = pedal > 0 ? 1 : 0, brake = pedal < 0 ? 1 : 0;
  let next = v + motorAccel(v, { throttle, brake, surface, grade, boost, handbrake, spec }) * dt;
  // Hambatan dan rem tidak boleh membalik arah gerak.
  if (!throttle && v !== 0 && Math.sign(next) !== Math.sign(v)) next = 0;
  // Hanya sisa laju yang sangat kecil yang dianggap diam.
  return !throttle && Math.abs(next) < 0.25 && Math.abs(next) <= Math.abs(v) ? 0 : next;
}

// Belok: dibatasi radius putar saat pelan dan kemiringan serta cengkeraman saat cepat.
// radius = jari-jari putar terkecil (m), maxYaw = laju putar tertinggi (rad/s). Bawaan: motor.
export function cornering(v, steer, surface, assist = 0, handbrake = false, radius = 2.1, maxYaw = 2.3) {
  const speed = Math.abs(v);
  if (speed < 0.15) return { yaw: 0, slide: 0 };
  const wanted = Math.min(speed / radius, (G * 0.82) / speed, maxYaw) * (handbrake ? 1.35 : 1);
  const grip = surface.mu * G * (handbrake ? 0.55 : 1);
  const demand = speed * wanted * Math.abs(steer);
  const excess = Math.max(0, demand - grip);
  // Bantuan setir meredam gejala melebar dan tergelincir.
  const limit = excess > 0 ? (grip * (1 + assist * 0.35)) / demand : 1;
  return { yaw: wanted * steer * Math.min(1, limit) * Math.sign(v), slide: excess * (1 - assist * 0.8) };
}

// Sudut miring motor saat menikung.
export const leanAngle = (v, yaw) => clamp(Math.atan((v * yaw) / G), -0.75, 0.75);

// Tumbukan dua benda di bidang datar. n = arah normal dari benda B ke A.
// massB boleh Infinity (tembok). Mengubah va dan vb di tempat, mengembalikan kerasnya benturan (m/s).
export function collide(va, vb, nx, nz, massA, massB, restitution = 0.2, friction = 0.15) {
  const rx = va.x - vb.x, rz = va.z - vb.z;
  const closing = -(rx * nx + rz * nz);
  if (closing <= 0) return 0;
  const invA = 1 / massA, invB = massB === Infinity ? 0 : 1 / massB;
  const j = ((1 + restitution) * closing) / (invA + invB);
  // Gesekan menyerempet melawan arah geser, tidak lebih besar dari geserannya sendiri.
  const tx = -nz, tz = nx;
  const slip = rx * tx + rz * tz;
  const jt = -Math.sign(slip) * Math.min(Math.abs(slip) / (invA + invB), j * friction);
  va.x += (j * nx + jt * tx) * invA;
  va.z += (j * nz + jt * tz) * invA;
  vb.x -= (j * nx + jt * tx) * invB;
  vb.z -= (j * nz + jt * tz) * invB;
  return closing;
}

// Badan memanjang (kendaraan, gajah, orang) berbentuk kapsul: ruas sepanjang badan dengan jari-jari halfW.
// yaw 0 berarti menghadap +Z. Mengembalikan normal dari badan ke lingkaran beserta dalamnya tembus.
export function bodyContact(px, pz, radius, { x, z, yaw = 0, halfL = 0, halfW }) {
  const sx = Math.sin(yaw), sz = Math.cos(yaw), reach = Math.max(0, halfL - halfW);
  const along = clamp((px - x) * sx + (pz - z) * sz, -reach, reach);
  const ox = px - x - sx * along, oz = pz - z - sz * along;
  const gap = Math.hypot(ox, oz), min = halfW + radius;
  if (gap >= min) return null;
  // Tepat di garis tengah: dorong ke samping.
  return gap > 1e-4 ? { nx: ox / gap, nz: oz / gap, depth: min - gap } : { nx: sz, nz: -sx, depth: min };
}

// Titik-titik lingkaran di sepanjang badan, supaya moncong dan ekor kendaraan ikut menabrak.
export const hullOffsets = (halfL, radius) => {
  const reach = Math.max(0, halfL - radius);
  return reach < 0.15 ? [0] : reach > radius * 2 ? [0, reach, -reach, reach / 2, -reach / 2] : [0, reach, -reach];
};

// Bahan benda padat.
export const MATERIALS = {
  tembok: { e: 0.18, friction: 0.35 },
  kayu: { e: 0.12, friction: 0.3 },
  batu: { e: 0.24, friction: 0.4 },
  besi: { e: 0.3, friction: 0.2 },
  hewan: { e: 0.1, friction: 0.4 },
  badan: { e: 0.22, friction: 0.25 }, // badan kendaraan
};
