/** Bola kaca berwajah, dipakai sebagai kepala kunang-kunang (kunang.ts) dan badan Si Orb (orb.ts). Tanpa DOM dan tanpa pustaka. */
import { halus, jepit, PELANGI, rona, type KanvasBaru, type Sikap } from "./jiwa";

type Ctx = CanvasRenderingContext2D;
const MATA = 0.33;
/** aurora = kuatnya pelangi yang membayang di kaca; tirai = tirai aurora yang mengalir di dalamnya; dasar = warna kacanya; pijar = warna cahaya mata. */
export type Kaca = { aurora: number; tirai?: boolean; /** kuatnya kilau diam di kiri atas; bawaan 1 */ kilau?: number; dasar: readonly number[]; pijar: readonly number[] };
/** Tiga helai tirai aurora di kedalaman berbeda: [dasar, tinggi, kedalaman, rona, geser]. Tepi bawahnya tegas, lalu memudar ke atas. */
const TIRAI = [[0.74, 0.8, 0.45, 0.02, 0.4], [0.36, 0.72, 0.2, 0.36, 2.6], [-0.1, 0.62, -0.1, 0.7, 4.9]] as const;
/** Kepala kaca berwajah: normal bola, pembiasan, dan cahaya tepi dihitung per piksel, jadi mata ikut berputar saat ia menoleh. */
export class KepalaKaca {
  private n: number; private kanvas: HTMLCanvasElement; private c: Ctx | null; private gambar: ImageData | null = null; private norm: Float32Array; private cahaya: Float32Array;
  /** r = jari-jari badan dalam piksel layar. */
  constructor(readonly r: number, baru: KanvasBaru, private kaca: Kaca) {
    const n = (this.n = Math.ceil(r) * 2 + 2), h = n / 2;
    this.kanvas = baru(n, n); this.c = this.kanvas.getContext("2d");
    if (this.c) this.gambar = this.c.createImageData(n, n);
    this.norm = new Float32Array(n * n * 4); this.cahaya = new Float32Array(n * n * 4);
    for (let j = 0, i = 0; j < n; j++) for (let x = 0; x < n; x++, i += 4) {
      const u = (x + 0.5 - h) / r, v = (j + 0.5 - h) / r, d = Math.hypot(u, v), q = Math.min(d, 0.9995), f = d > 0 ? q / d : 0;
      this.norm[i] = u * f; this.norm[i + 1] = v * f; this.norm[i + 2] = Math.sqrt(1 - q * q); this.norm[i + 3] = jepit((1 - d) * r + 0.5);
      // Sumber cahaya diam di kiri atas, jadi bagian ini cukup dihitung sekali: terang, tepi, kaustik kanan bawah, kilau.
      const nx = this.norm[i], ny = this.norm[i + 1], nz = this.norm[i + 2], kx = nx + 0.36, ky = ny + 0.5;
      this.cahaya[i] = 0.62 + 0.62 * Math.max(0, -0.46 * nx - 0.6 * ny + 0.65 * nz); this.cahaya[i + 1] = Math.pow(1 - nz, 1.9) * 0.92;
      this.cahaya[i + 2] = Math.pow(Math.max(0, 0.5 * nx + 0.66 * ny + 0.56 * nz), 5) * 0.55;
      this.cahaya[i + 3] = Math.exp(-(kx * kx * 26 + ky * ky * 64 + kx * ky * 34)) * 0.8 + Math.exp(-((nx + 0.58) ** 2 + (ny + 0.24) ** 2) * 210) * 0.45 + halus(0.8, 0.9, q) * (1 - halus(0.93, 0.99, q)) * Math.max(0, 0.55 * nx + 0.8 * ny) * 0.5;
    }
  }

  /** Menghitung bola kaca berwajah untuk satu bingkai, lalu mengembalikan kanvasnya. */
  bola(s: Sikap, besar: number, mulut: boolean) { if (this.gambar) this.badan(s, besar, mulut); return this.gambar ? this.kanvas : null; }

  private badan(s: Sikap, besar: number, bermulut: boolean) {
    const g = this.gambar!.data, m = this.norm, L = this.cahaya, f = s.alir, tajam = 1 / Math.max(6, this.r);
    const cy = Math.cos(s.toleh + s.putar), sy = Math.sin(s.toleh + s.putar), cp = Math.cos(s.tunduk), sp = Math.sin(s.tunduk), cr = Math.cos(s.miring), sr = Math.sin(s.miring);
    // Matanya melirik lebih dulu dan lebih jauh daripada kepalanya.
    const lx = 0.085 * s.lirikX, ly = 0.055 * s.lirikY;
    // Aurora ikut suasana: hijau dan cepat saat bekerja, pelangi terang saat berhasil, jingga redup saat gagal, ungu redup saat mengantuk.
    const [arahRona, tarik] = [[0.43, 0.75 * s.kerja], [0.08, 0.85 * s.bingung], [0.86, 0.6 * s.kantuk]].reduce((a, b) => (b[1] > a[1] ? b : a)), terangT = 1 + 0.5 * s.senang + 0.2 * s.kerja - 0.35 * s.bingung - 0.45 * s.kantuk, tinggiT = 1 + 0.35 * s.senang + 0.15 * s.kerja - 0.25 * s.bingung;
    const lebar = 1 + 0.16 * s.lebar, rx = 0.18 * besar * lebar, ry = 0.2 * besar * lebar, aa = tajam / rx, kanan = -1 + 2 * Math.min(s.kelopak, 0.93), kiriG = -1 + 2 * Math.min(Math.max(s.kelopak, s.sipit), 0.93);
    const { aurora, tirai, kilau: kuatKilau = 1, dasar, pijar: pijarMata } = this.kaca, sinar = [0, 0, 0], mb = 0.17 * besar, mt = 0.032 * besar, ryM = 0.11 * besar * s.mangap + 1e-3;
    for (let i = 0; i < m.length; i += 4) {
      const al = m[i + 3]; if (al <= 0) { g[i + 3] = 0; continue; }
      const nx = m[i], ny = m[i + 1], nz = m[i + 2];
      // Putar ke koordinat kepala: miring, lalu tunduk, lalu toleh.
      const ax = nx * cr + ny * sr, ay = -nx * sr + ny * cr, by = ay * cp - nz * sp, bz = ay * sp + nz * cp, px = ax * cy - bz * sy, pz = ax * sy + bz * cy, py = by;
      // Aurora di dua kedalaman: permukaan depan dan pantulan sisi belakang bola.
      const w1 = Math.sin(2.2 * px + 1.5 * py + f * 0.55 + 1.2 * Math.sin(1.8 * py - f * 0.34)) + Math.sin(1.4 * py - 2.4 * pz - f * 0.42 + 1.1 * Math.sin(2.1 * px + f * 0.27));
      const w2 = Math.sin(3.1 * px - 2.2 * py - f * 0.38 + Math.sin(2.7 * py + f * 0.31)) * nz;
      const pita = 0.5 + 0.5 * halus(-1.1, 1.3, w1), pita2 = halus(0, 1, w2), h = f * 0.05 + 0.1 * w1 + 0.26 * py - 0.2 * px;
      const kolam = pz > 0 ? 0.8 * Math.exp(-(px * px * 3.4 + (py + 0.02) * (py + 0.02) * 9)) : 0;
      const nyala = aurora * (1 - kolam), a1 = pita * nyala, a2 = pita2 * 0.3 * nyala, terang = L[i], tepi = L[i + 1], kaustik = L[i + 2], kilau0 = L[i + 3] * kuatKilau;
      const i1 = rona(h), i2 = rona(h + 0.15), i3 = rona(f * 0.05 + 0.3 * ny - 0.22 * nx + 0.38);
      sinar[0] = sinar[1] = sinar[2] = 0;
      if (tirai) for (const [y0, tinggi, dalam, warna, geser] of TIRAI) {
        // Makin dalam helainya, makin sedikit ia ikut berputar saat bolanya menoleh.
        const X = nx * dalam + px * (1 - dalam) + 0.12 * Math.sin(f * 0.21 + geser), naik = (y0 + 0.13 * Math.sin(2.3 * X + f * 0.5 + geser) + 0.07 * Math.sin(5.1 * X - f * 0.7 + geser * 2) - ny) / (tinggi * tinggiT);
        if (naik < -0.1 || naik > 1.6) continue;
        const berkas = 0.62 + 0.38 * Math.sin(11 * X + 1.7 * Math.sin(3.1 * X - f * 0.45) + f * 0.6 + geser), kuat = halus(-0.1, 0.08, naik) * Math.exp(-1.5 * Math.max(0, naik)) * berkas * nz * (1 - 0.92 * kolam), h0 = warna + 0.14 * X + 0.2 * naik + f * 0.03 - arahRona, w = rona(arahRona + (h0 - Math.round(h0)) * (1 - tarik));
        for (let k = 0; k < 3; k++) sinar[k] += PELANGI[w + k] * kuat;
      }
      // Mata: lingkaran bercahaya dengan kelopak yang turun sedikit; melengkung ke atas saat senang.
      let mata = 0, pijar = 0;
      if (pz > 0) {
        const kiri = px < lx, u = (px - lx + (kiri ? MATA : -MATA)) / rx, v = (py - ly + 0.03) / (kiri ? ry : ry * (1 - 0.3 * s.bingung)), d = Math.hypot(u, v), tutup = (kiri ? kiriG : kanan) + (kiri ? 0.24 : -0.24) * s.bingung * u * 0.6;
        const bulat = (1 - halus(1 - aa, 1 + aa, d)) * halus(tutup - aa, tutup + aa, v - 0.16 * u * u), busur = (1 - halus(0.24 - aa, 0.24 + aa, Math.abs(Math.hypot(u * 0.86, v - 0.62) - 1))) * (1 - halus(0.3 - aa, 0.3 + aa, v));
        mata = bulat + (busur - bulat) * s.senang; pijar = Math.exp(-d * d * 0.75) * 0.34 * (1 - 0.6 * halus(0.5, 0.95, s.kelopak));
        if (bermulut) {
          const mx = (px - lx * 0.6) / mb, vy = py - ly * 0.6 - (0.34 - 0.1 * s.mulut * (mx * mx - 0.35)), garisM = (1 - halus(mt - tajam, mt + tajam, Math.abs(vy))) * (1 - halus(0.86, 1.06, Math.abs(mx)));
          const dO = Math.hypot(px / (0.1 * besar), (py - 0.36) / ryM), bukaM = s.mangap > 0.08 ? 1 - halus(1 - tajam * 9, 1 + tajam * 9, dO) : 0;
          mata = Math.max(mata, garisM * (1 - 0.9 * s.mangap) * 0.92, bukaM);
        }
      }
      for (let k = 0; k < 3; k++) {
        const alas = dasar[k] * (1 + 0.55 * ny);
        let c = (alas + PELANGI[i1 + k] * a1 * 0.98 + PELANGI[i2 + k] * a2) * terang + sinar[k] * 1.35 * terangT;
        c += (PELANGI[i3 + k] * 1.05 - c) * tepi; c += PELANGI[i1 + k] * kaustik + kilau0 * (1 - pijar * 2.6);
        c += pijarMata[k] * pijar; c += ((k === 0 ? 0.95 : 1) - c) * mata;
        g[i + k] = jepit(c) * 255;
      }
      g[i + 3] = al * 255;
    }
    this.c!.putImageData(this.gambar!, 0, 0);
  }
}
