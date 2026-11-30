// Spesifikasi semua kendaraan yang bisa dinaiki. Murni angka (meter, detik, kilogram), bisa dites.
// Nama kolom fisika (mass, power, launch, brake, drag) sama dengan MOTOR di physics.js,
// jadi motorAccel() bisa dipakai untuk semuanya.
//
// seats: posisi duduk relatif ke badan kendaraan, [x, y, z]. y diukur untuk titik asal tubuh orang
// (kaki), bukan pinggul. Kursi pertama milik pengemudi.

export const VEHICLES = {
  sepeda: {
    name: 'Sepeda', article: 'sepeda', halfW: 0.29, halfL: 0.91, reverse: 1.0, mass: 95, power: 260, launch: 1.3, brake: 4.6, drag: 0.004, coast: 0.12,
    radius: 0.45, turnRadius: 1.9, maxYaw: 2.2, twoWheel: true, closed: false, fuel: 0, tires: true, shock: 1.25,
    wheelR: 0.34, camera: 5.6, horn: 'whistle', fare: 3000, value: 1,
    seats: [[0, 0.33, -0.12], [0, 0.33, -0.55]],
  },
  motor: {
    name: 'Motor', article: 'motor', halfW: 0.36, halfL: 0.97, reverse: 1.6, mass: 165, power: 6500, launch: 4.3, brake: 7.6, drag: 0.0022, coast: 0.8,
    radius: 0.55, turnRadius: 2.1, maxYaw: 2.3, twoWheel: true, closed: false, fuel: 1, tires: true, shock: 1,
    wheelR: 0.33, camera: 6.8, horn: 'horn', fare: 10000, value: 3,
    seats: [[0, 0.24, -0.24], [0, 0.27, -0.6]],
  },
  mobil: {
    name: 'Mobil', article: 'mobil', halfW: 0.94, halfL: 2.16, reverse: 5, mass: 1250, power: 30000, launch: 3.0, brake: 8.2, drag: 0.0009, coast: 0.8,
    radius: 0.95, turnRadius: 4.9, maxYaw: 1.35, twoWheel: false, closed: true, fuel: 1.6, tires: true, shock: 0.55,
    wheelR: 0.3, camera: 8.2, horn: 'horn', fare: 30000, value: 8,
    seats: [[-0.4, 0.2, 0.3], [0.4, 0.2, 0.3], [-0.4, 0.2, -0.6], [0.4, 0.2, -0.6]],
  },
  pickup: {
    name: 'Pikap', article: 'pikap', halfW: 0.98, halfL: 2.56, reverse: 4.5, mass: 1800, power: 36000, launch: 2.4, brake: 7.4, drag: 0.0011, coast: 0.8,
    radius: 1.05, turnRadius: 5.4, maxYaw: 1.25, twoWheel: false, closed: true, fuel: 1.8, tires: true, shock: 0.5,
    wheelR: 0.34, camera: 8.6, horn: 'horn', fare: 25000, value: 7,
    seats: [[-0.4, 0.3, 0.55], [0.4, 0.3, 0.55], [0, 0.5, -1.5]],
  },
  angkot: {
    name: 'Angkot', article: 'angkot', halfW: 0.97, halfL: 2.15, reverse: 4.5, mass: 1700, power: 33000, launch: 2.2, brake: 7, drag: 0.0012, coast: 0.8,
    radius: 1.05, turnRadius: 5.6, maxYaw: 1.2, twoWheel: false, closed: true, fuel: 2, tires: true, shock: 0.5,
    wheelR: 0.33, camera: 9, horn: 'telolet', fare: 30000, value: 7,
    seats: [[-0.4, 0.3, 0.9], [0.4, 0.3, 0.9], [-0.5, 0.3, -0.2], [0.5, 0.3, -0.2], [-0.5, 0.3, -1.1], [0.5, 0.3, -1.1]],
  },
  bus: {
    name: 'Bus', article: 'bus', halfW: 1.42, halfL: 5.0, reverse: 3, mass: 8000, power: 140000, launch: 1.6, brake: 6.2, drag: 0.0016, coast: 0.8,
    radius: 1.4, turnRadius: 9.5, maxYaw: 0.8, twoWheel: false, closed: true, fuel: 3, tires: true, shock: 0.35,
    wheelR: 0.5, camera: 12, horn: 'telolet', fare: 60000, value: 14,
    seats: [[-0.5, 0.5, 3.1], [0.5, 0.5, 3.1], [-0.6, 0.5, 1], [0.6, 0.5, 1], [-0.6, 0.5, -1], [0.6, 0.5, -1], [-0.6, 0.5, -3], [0.6, 0.5, -3]],
  },
  truk: {
    name: 'Truk', article: 'truk', halfW: 1.43, halfL: 4.0, reverse: 2.8, mass: 12000, power: 150000, launch: 1.2, brake: 5.5, drag: 0.0018, coast: 0.8,
    radius: 1.5, turnRadius: 8.8, maxYaw: 0.85, twoWheel: false, closed: true, fuel: 3.4, tires: true, shock: 0.3,
    wheelR: 0.55, camera: 12.5, horn: 'telolet', fare: 50000, value: 12,
    seats: [[-0.45, 1.1, 2.6], [0.45, 1.1, 2.6]],
  },
};

export const VEHICLE_KINDS = Object.keys(VEHICLES);

export const spec = (kind) => VEHICLES[kind] || VEHICLES.motor;

// Kecepatan puncak di aspal kering (m/s): daya mesin = hambatan angin + gelinding.
export function topSpeed(s, roll = 0.16) {
  let lo = 0.5, hi = 80;
  for (let i = 0; i < 40; i++) {
    const v = (lo + hi) / 2;
    const push = s.power / (s.mass * v), pull = s.drag * v * v + roll;
    if (push > pull) lo = v;
    else hi = v;
  }
  return Math.min(lo, 80);
}

// Jumlah penumpang selain pengemudi.
export const passengerSeats = (kind) => spec(kind).seats.length - 1;

// Ongkos pinjam atau sewa, ikut harga tingkat kesulitan.
export const rentFee = (kind, priceFactor = 1) => Math.round((spec(kind).fare * priceFactor) / 500) * 500;
