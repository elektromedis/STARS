/**
 * Pelukis ALLIES: bola kaca berisi aurora pelangi, dua mata bercahaya yang menempel di permukaan bola, dan orbit atom EMAS.
 * Badannya dihitung per piksel (normal bola, pembiasan, cahaya tepi), jadi saat ia menoleh, mata dan auroranya ikut berputar di ruang 3D.
 * Tanpa DOM dan tanpa pustaka: ukuran memakai satuan jari-jari badan, y ke bawah, z ke arah penonton.
 */
export type Suasana = "diam" | "kerja" | "senang" | "bingung";
type V = readonly [number, number, number];
type Ctx = CanvasRenderingContext2D;
export type KanvasBaru = (w: number, h: number) => HTMLCanvasElement;

const jepit = (n: number, a = 0, b = 1) => (n < a ? a : n > b ? b : n);
const halus = (a: number, b: number, x: number) => { const t = jepit((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- pelangi ---------- */
const WARNA = [[255, 74, 154], [255, 120, 72], [255, 200, 70], [70, 224, 140], [38, 212, 238], [84, 138, 255], [172, 104, 255]], N = 512;
const PELANGI = new Float32Array(N * 3);
for (let i = 0; i < N; i++) { const p = (i / N) * WARNA.length, a = WARNA[Math.floor(p)], b = WARNA[(Math.floor(p) + 1) % WARNA.length], f = halus(0, 1, p % 1); for (let k = 0; k < 3; k++) PELANGI[i * 3 + k] = (a[k] + (b[k] - a[k]) * f) / 255; }
const rona = (h: number) => ((Math.floor(h * N) % N) + N) % N * 3;
const css = (h: number, a: number) => { const i = rona(h); return `rgba(${Math.round(PELANGI[i] * 255)},${Math.round(PELANGI[i + 1] * 255)},${Math.round(PELANGI[i + 2] * 255)},${a.toFixed(3)})`; };

/* ---------- gerak: satu jiwa untuk semua tempat, jadi tidak mulai dari nol saat ia pindah ---------- */
class Pegas {
  v = 0;
  constructor(public x: number, private kaku: number, private redam = 1) {}
  /** Dihitung dalam langkah kecil: di perangkat lambat (sekitar 20 bingkai per detik) satu langkah besar membuat pegas kaku bergetar. */
  ke(tujuan: number, dt: number) {
    const w = this.kaku, n = Math.max(1, Math.ceil(dt * w * 4)), h = dt / n;
    for (let i = 0; i < n; i++) { this.v += (w * w * (tujuan - this.x) - 2 * this.redam * w * this.v) * h; this.x += this.v * h; }
    return this.x;
  }
}
/** Derau halus tanpa pola berulang yang kentara, sekitar -1 sampai 1. */
const ayun = (t: number, s: number) => (Math.sin(t * 0.71 + s) + Math.sin(t * 1.13 + s * 2.3) * 0.6 + Math.sin(t * 0.37 + s * 4.1) * 0.9) / 2.5;

export type Sikap = { alir: number; edar: number; toleh: number; tunduk: number; miring: number; kelopak: number; senang: number; bingung: number; naik: number; pipih: number };
export class Jiwa {
  private t = 0; private kedip = 2.4; private lama: Suasana = "diam"; private alir = 0; private edar = 0;
  private toleh = new Pegas(0, 5.2, 0.8); private tunduk = new Pegas(0, 5.2, 0.8); private miring = new Pegas(0, 4.4, 0.65);
  private kelopak = new Pegas(0.13, 26, 1); private senang = new Pegas(0, 13, 0.9); private bingung = new Pegas(0, 9, 0.9); private laju = new Pegas(1, 2.4, 1); private naik = new Pegas(0, 9, 0.42);
  /** Arah tatap dari luar (kursor atau arah lompat), -1 sampai 1; memudar sendiri. */
  tatap: { x: number; y: number; sampai: number } | null = null;
  sekarang = 0;

  maju(dt: number, s: Suasana): Sikap {
    dt = Math.min(dt, 0.05); this.t += dt; this.sekarang += dt;
    const t = this.t, kerja = s === "kerja";
    if (s !== this.lama) { if (s === "senang") { this.naik.v -= 3.4; this.kedip = t + 1.6; } if (kerja) this.kedip = t; this.lama = s; }
    const lihat = this.tatap && this.tatap.sampai > this.sekarang ? this.tatap : null;
    // Diam: melirik pelan ke sekitar. Kerja: membaca baris di sebelah kanannya.
    const tx = kerja ? 0.34 + 0.2 * Math.sin(t * 2.6) : lihat ? lihat.x * 0.62 : ayun(t * 0.8, 1) * 0.42, ty = kerja ? 0.1 + 0.05 * Math.sin(t * 1.3) : lihat ? lihat.y * 0.42 : ayun(t * 0.7, 5) * 0.2;
    if (t > this.kedip + 0.13) this.kedip = t + (Math.sin(t * 12.9898) * 43758.5453 % 1 + 1) % 1 * 3.4 + 1.9;
    const tutup = t > this.kedip ? 1 : s === "bingung" ? 0.12 : kerja ? 0.27 : 0.13;
    const laju = this.laju.ke(kerja ? 2.9 : s === "senang" ? 1.9 : 1, dt);
    this.alir += dt * laju; this.edar += dt * laju * 1.15;
    const n = this.naik.ke(ayun(t * 1.5, 9) * 0.035, dt);
    return {
      alir: this.alir, edar: this.edar, toleh: this.toleh.ke(tx, dt), tunduk: this.tunduk.ke(ty, dt), miring: this.miring.ke(s === "bingung" ? 0.34 : s === "senang" ? 0.16 * Math.sin(t * 9) : ayun(t * 0.6, 13) * 0.1, dt),
      kelopak: jepit(this.kelopak.ke(tutup, dt)), senang: jepit(this.senang.ke(s === "senang" ? 1 : 0, dt)), bingung: jepit(this.bingung.ke(s === "bingung" ? 1 : 0, dt)), naik: n, pipih: jepit(this.naik.v * 0.035, -0.09, 0.09),
    };
  }
}
export const DIAM: Sikap = { alir: 2.2, edar: 0.9, toleh: 0.12, tunduk: -0.02, miring: 0, kelopak: 0.13, senang: 0, bingung: 0, naik: 0, pipih: 0 };

/* ---------- orbit ---------- */
/** Kemiringan orbit. Lintasan dan bolanya memakai titik yang sama persis, jadi bola tidak bisa keluar dari lintasannya. */
export type Orbit = { az: number; m: number; r: number; laju: number; mula: number };
export const ORBIT_LOGO: Orbit[] = [{ az: Math.PI / 2, m: 1.2, r: 1.2, laju: 1, mula: 0.4 }, { az: Math.PI / 6, m: 1.2, r: 1.2, laju: 0.8, mula: 2.6 }, { az: (5 * Math.PI) / 6, m: 1.2, r: 1.2, laju: 1.2, mula: 4.4 }];
export const ORBIT_LEPAS: Orbit[] = [{ az: -0.2, m: 1.22, r: 1.32, laju: 1.5, mula: 0.3 }];
const JAUH = 6.5;
export function titikOrbit(o: Orbit, sudut: number): V {
  const c = Math.cos(sudut) * o.r, s = Math.sin(sudut) * o.r, y0 = s * Math.cos(o.m), z = s * Math.sin(o.m), k = JAUH / (JAUH - z);
  return [(c * Math.cos(o.az) - y0 * Math.sin(o.az)) * k, (c * Math.sin(o.az) + y0 * Math.cos(o.az)) * k, z];
}
const sudutBola = (o: Orbit, edar: number) => o.mula + edar * o.laju;
export const letakBola = (o: Orbit, edar: number) => titikOrbit(o, sudutBola(o, edar));

/* ---------- badan ---------- */
const MATA = 0.33;
export class Pelukis {
  private n: number; private kanvas: HTMLCanvasElement; private c: Ctx | null; private gambar: ImageData | null = null; private norm: Float32Array; private cahaya: Float32Array;
  /** r = jari-jari badan dalam piksel layar. */
  constructor(readonly r: number, baru: KanvasBaru) {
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

  private badan(s: Sikap, besar: number) {
    const g = this.gambar!.data, m = this.norm, L = this.cahaya, f = s.alir, tajam = 1 / Math.max(6, this.r);
    const cy = Math.cos(s.toleh), sy = Math.sin(s.toleh), cp = Math.cos(s.tunduk), sp = Math.sin(s.tunduk), cr = Math.cos(s.miring), sr = Math.sin(s.miring);
    const rx = 0.18 * besar, ry = 0.2 * besar, aa = tajam / rx, garis = -1 + 2 * Math.min(s.kelopak, 0.93);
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
      const a1 = pita * (1 - kolam), a2 = pita2 * 0.3 * (1 - kolam), terang = L[i], tepi = L[i + 1], kaustik = L[i + 2], kilau0 = L[i + 3];
      const i1 = rona(h), i2 = rona(h + 0.15), i3 = rona(f * 0.05 + 0.3 * ny - 0.22 * nx + 0.38);
      // Mata: lingkaran bercahaya dengan kelopak yang turun sedikit; melengkung ke atas saat senang.
      let mata = 0, pijar = 0;
      if (pz > 0) {
        const kiri = px < 0, u = (px + (kiri ? MATA : -MATA)) / rx, v = (py + 0.03) / (kiri ? ry : ry * (1 - 0.3 * s.bingung)), d = Math.hypot(u, v), tutup = garis + (kiri ? 0.24 : -0.24) * s.bingung * u * 0.6;
        const bulat = (1 - halus(1 - aa, 1 + aa, d)) * halus(tutup - aa, tutup + aa, v - 0.16 * u * u), busur = (1 - halus(0.24 - aa, 0.24 + aa, Math.abs(Math.hypot(u * 0.86, v - 0.62) - 1))) * (1 - halus(0.3 - aa, 0.3 + aa, v));
        mata = bulat + (busur - bulat) * s.senang; pijar = Math.exp(-d * d * 0.75) * 0.34 * (1 - 0.6 * halus(0.5, 0.95, s.kelopak));
      }
      for (let k = 0; k < 3; k++) {
        const dasar = k === 0 ? 0.075 + 0.05 * ny : k === 1 ? 0.045 + 0.03 * ny : 0.2 + 0.1 * ny;
        let c = (dasar + PELANGI[i1 + k] * a1 * 0.98 + PELANGI[i2 + k] * a2) * terang;
        c += (PELANGI[i3 + k] * 1.05 - c) * tepi; c += PELANGI[i1 + k] * kaustik + kilau0 * (1 - pijar * 2.6);
        c += (k === 0 ? 0.62 : k === 1 ? 0.9 : 1) * pijar; c += ((k === 0 ? 0.95 : 1) - c) * mata;
        g[i + k] = jepit(c) * 255;
      }
      g[i + 3] = al * 255;
    }
    this.c!.putImageData(this.gambar!, 0, 0);
  }

  /** Menggambar tokoh berpusat di (x, y). b = jari-jari badan di kanvas tujuan. */
  lukis(k: Ctx, x: number, y: number, b: number, s: Sikap, menyatu: boolean, gelap: boolean) {
    if (!this.gambar) return;
    this.badan(s, 1 + 0.32 * jepit((30 - b) / 20)); // makin kecil, matanya makin besar agar tetap terbaca;
    const orbit = menyatu ? ORBIT_LOGO : ORBIT_LEPAS;
    k.save(); k.translate(x, y + s.naik * b);
    const sinar = k.createRadialGradient(0, 0, b * 0.8, 0, 0, b * 1.55), kuat = gelap ? 0.46 : 0.3, hs = 0.8 + 0.16 * Math.sin(s.alir * 0.3);
    sinar.addColorStop(0, css(hs, kuat)); sinar.addColorStop(0.45, css(hs - 0.05, kuat * 0.34)); sinar.addColorStop(1, css(hs - 0.1, 0));
    k.fillStyle = sinar; k.fillRect(-b * 1.8, -b * 1.8, b * 3.6, b * 3.6);
    orbit.forEach((o) => this.lintasan(k, b, o, s, menyatu, false));
    k.save(); k.scale(1 - s.pipih, 1 + s.pipih); k.imageSmoothingQuality = "high"; const u = (this.n / this.r) * b; k.drawImage(this.kanvas, -u / 2, -u / 2, u, u); k.restore();
    orbit.forEach((o) => this.lintasan(k, b, o, s, menyatu, true));
    k.restore();
  }

  /** Setengah lintasan (di depan atau di belakang badan), ekor cahaya bola, lalu bolanya. Semuanya dari titikOrbit yang sama. */
  private lintasan(k: Ctx, b: number, o: Orbit, s: Sikap, menyatu: boolean, depan: boolean) {
    const bola = sudutBola(o, s.edar), ujung = o.r * b, gx = Math.cos(o.az) * ujung, gy = Math.sin(o.az) * ujung, garis = k.createLinearGradient(-gx, -gy, gx, gy);
    // Orbit logo yang lewat di depan wajah dibuat tipis agar matanya tetap terbaca.
    const samar = depan && menyatu;
    for (const [d, a] of samar ? [[0, 0.95], [0.14, 0.8], [0.32, 0.1], [0.68, 0.1], [0.86, 0.8], [1, 0.95]] : [[0, 1], [0.5, 1], [1, 1]]) garis.addColorStop(d, css(0.56 + 0.3 * d, a * (depan ? 0.95 : 0.55)));
    const jejak = (dari: number, sampai: number, tebal: number, warna: string | CanvasGradient) => {
      const n = Math.max(3, Math.ceil(Math.abs(sampai - dari) * 11)); let ada = false;
      k.beginPath();
      for (let i = 0; i <= n; i++) { const p = titikOrbit(o, dari + ((sampai - dari) * i) / n); if (p[2] >= -1e-6 !== depan) { ada = false; continue; } if (ada) k.lineTo(p[0] * b, p[1] * b); else k.moveTo(p[0] * b, p[1] * b); ada = true; }
      k.strokeStyle = warna; k.lineWidth = Math.max(0.6, tebal * b); k.lineJoin = "round"; k.stroke();
    };
    k.lineCap = "round"; jejak(depan ? 0 : Math.PI + 1e-3, depan ? Math.PI : 2 * Math.PI - 1e-3, depan ? 0.066 : 0.048, garis);
    const p = titikOrbit(o, bola), h = 0.72 + 0.2 * Math.sin(s.alir * 0.25 + o.mula), redup = samar && Math.hypot(p[0], p[1]) < 0.86 ? 0.4 : 1;
    for (let i = 1; i <= 7; i++) jejak(bola - i * 0.13, bola, 0.02 + 0.008 * (8 - i), css(h, 0.13 * redup));
    if (p[2] >= 0 !== depan) return;
    const r = Math.max(1.1, b * 0.082) * (JAUH / (JAUH - p[2])) * (1 + 0.16 * (p[2] / o.r)), X = p[0] * b, Y = p[1] * b;
    k.globalAlpha = redup;
    const sinar = k.createRadialGradient(X, Y, r * 0.4, X, Y, r * 2.5); sinar.addColorStop(0, css(h, 0.6)); sinar.addColorStop(1, css(h, 0)); k.fillStyle = sinar; k.beginPath(); k.arc(X, Y, r * 2.5, 0, 7); k.fill();
    const isi = k.createRadialGradient(X - r * 0.35, Y - r * 0.4, r * 0.05, X, Y, r); isi.addColorStop(0, "#fff"); isi.addColorStop(0.5, "#f1ecff"); isi.addColorStop(1, css(h, 1)); k.fillStyle = isi; k.beginPath(); k.arc(X, Y, r, 0, 7); k.fill();
    k.globalAlpha = 1;
  }
}
