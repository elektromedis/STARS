/**
 * Pelukis Si Denyut, tokoh buatan sendiri: sehelai pita cahaya yang berbentuk garis EKG. Pitanya setipis garis di kedua ujung (P dan T),
 * lalu mengembang di puncak R, tempat dua matanya. Di belakangnya ada helai kedua yang tembus pandang dan bergerak sedikit terlambat.
 * Di logo EMAS pitanya menggulung jadi bulatan sebesar inti logo dan berdetak di tengah orbitnya (s.gulung: 0 pita, 1 bulat). Sekecil itu wajah tidak terbaca,
 * jadi wajahnya baru muncul saat ia disorot dan membesar (s.sorot), dengan garis EKG sebagai mulutnya, atau sesekali saat pitanya mekar di logo.
 * Tepi atas dan bawah pita dihitung per kolom, lalu lipatan dan cahayanya per piksel. Satuan = b, jari-jari badan.
 */
import { INTI, intiPalang, lukisAtom, TEPI_INTI } from "../imms/atom";
import { css, halus, jepit, PELANGI, rona, type KanvasBaru, type Sikap } from "./jiwa";

type Ctx = CanvasRenderingContext2D;
type Helai = { geser: number; tinggi: number; lebar: number; lambat: number; pekat: number; belakang: boolean };
const BELAKANG: Helai = { geser: 0.3, tinggi: 0.8, lebar: 0.5, lambat: 0.9, pekat: 0.6, belakang: true }, DEPAN: Helai = { geser: 0, tinggi: 1, lebar: 0.55, lambat: 0, pekat: 1, belakang: false };
const LUAS = 1.6, UJUNG = 1.36, BESAR = 0.92, GARIS = 0.46, KR = 0.68;
const campur = (a: number, b: number, t: number) => a + (b - a) * t;
/** Badan 13 dari kotak 36. Inti logo (dengan garis tepinya) dalam satuan b, bila kotaknya sebesar logo. */
export const BADAN = 13 / 36; const BULAT = (INTI + TEPI_INTI / 2) / 100 / BADAN;
const punuk = (x: number, m: number, l: number) => Math.exp(-(((x - m) / l) ** 2));
/** Satu kompleks QRS di x: Q, R, S. */
const ekg = (x: number) => punuk(x, 0, 0.13) - 0.22 * punuk(x, -0.24, 0.1) - 0.42 * punuk(x, 0.25, 0.11);
/** Kuatnya denyut pada saat ini, 0 sampai 1. */
const dug = (s: Sikap) => punuk(s.detak, 0.5, 0.09) + 0.55 * punuk(s.detak, 0.74, 0.08);

export class PelukisDenyut {
  private n: number; private kanvas: HTMLCanvasElement; private c: Ctx | null; private gambar: ImageData | null = null;
  private atas: Float32Array; private bawah: Float32Array;
  constructor(readonly r: number, baru: KanvasBaru) {
    const n = (this.n = Math.ceil(r * LUAS) * 2);
    this.kanvas = baru(n, n); this.c = this.kanvas.getContext("2d"); if (this.c) this.gambar = this.c.createImageData(n, n);
    this.atas = new Float32Array(n + 2); this.bawah = new Float32Array(n + 2);
  }

  /** Garis tengah dan setengah tebal pita di x. Ujungnya bebas bergerak: terangkat saat senang, lunglai saat sedih atau mengantuk. */
  private pita(x: number, s: Sikap, o: Helai, terbang: boolean): [number, number] {
    const t = s.alir - o.lambat * 0.5, X = x - o.geser - s.toleh * 0.16, tepi = halus(0.45, 1.3, Math.abs(X)), lesu = Math.max(0, -s.mulut) * 0.7 + halus(0.42, 0.56, s.kelopak) * (1 - s.senang) * 0.55;
    const R = Math.exp(-(Math.abs(X / o.lebar) ** 2.5)) * o.tinggi, rambat = punuk(((s.detak - o.lambat * 0.12 + 1) % 1) * 3.8 - 1.9, x, 0.22) * tepi;
    const y = GARIS - 0.88 * R * (1 + 0.05 * s.lebar) - 0.2 * punuk(X, -1.02, 0.1) + 0.2 * punuk(X, -0.7, 0.085) + 0.46 * punuk(X, 0.68, 0.095) - 0.3 * punuk(X, 1.03, 0.13)
      + Math.sin(t * 1.7 - x * 2.6) * 0.07 * tepi - 0.2 * rambat - (s.ombak > 0 ? 0.52 * punuk(x, s.ombak * 4.4 - 2.2 - o.lambat * 0.18, 0.3) * (0.42 + 0.58 * tepi) : 0) - tepi * (0.72 * s.senang + 0.26 * s.lebar - 0.2 * lesu) + s.miring * x * 0.4 + (terbang ? tepi * 0.25 * Math.sin(t * 3 - x * 3) : 0);
    return [y, (0.055 + 0.05 * (1 - tepi) + 0.045 * rambat) * Math.min(1, (UJUNG + 0.06 - Math.abs(x)) * 7) + 0.7 * R];
  }

  private helai(s: Sikap, o: Helai, besar: number, bermulut: boolean, terbang: boolean) {
    const { n, r, atas, bawah } = this, h = n / 2, g = this.gambar!.data, f = s.alir - o.lambat * 0.5;
    // Menggulung: pita memendek ke tengah sambil tiap kolomnya menebal menjadi lingkaran.
    const G = s.gulung, penuh = G > 0.985, jari = campur(BULAT * (1 + 0.1 * dug(s)), BESAR * (1 + 0.04 * dug(s)), s.sorot), ukur = campur(1, jari / 0.8, G), K = KR * ukur, W = 1 - G * (1 - jepit(s.sorot * 1.4 - 0.4)), nyala = 0.55 * dug(s) * (1 - W), lebarnya = campur(UJUNG + 0.05, jari, G);
    for (let i = 0; i < n + 2; i++) {
      const u = (i - 0.5 - h) / r / lebarnya, [y, t] = penuh ? [0, 0] : this.pita(jepit(u, -1.2, 1.2) * (UJUNG + 0.05), s, o, terbang), T = campur(t, jari * Math.sqrt(Math.max(0, 1 - u * u)), G), Y = y * (1 - G); atas[i] = Y - T; bawah[i] = Y + T;
    }
    const ky = campur(this.pita(s.toleh * 0.16, s, o, false)[0] + 0.05, -0.16 * ukur, G), kx = s.toleh * 0.16 * (1 - G), putar = s.toleh * campur(0.3, 0.7, G) + s.putar * G, guling = s.putar / 6.283 + f * 0.11, lx = 0.055 * s.lirikX, ly = 0.035 * s.lirikY, cy = Math.cos(putar), sy = Math.sin(putar), cp = Math.cos(s.tunduk * 0.6), sp = Math.sin(s.tunduk * 0.6), co = Math.cos(s.miring), so = Math.sin(s.miring);
    // Badannya condong ke arah tatapan dan wajahnya hanya berputar sedikit, supaya kedua mata tidak pernah terpotong tepi pita.
    const lebar = (1 + 0.16 * s.lebar) * campur(1, 1.1, G), rx = 0.2 * besar * lebar, ry = 0.235 * besar * lebar, aa = 1 / Math.max(5, r * K), ax = aa / rx, kanan = -1 + 2 * Math.min(s.kelopak, 0.93), kiri = -1 + 2 * Math.min(Math.max(s.kelopak, s.sipit), 0.93);
    const mb = 0.17 * besar, mt = 0.036 * besar, ryM = 0.12 * besar * s.mangap + 1e-3, paket = s.detak * 3.6 - 1.8, sinyal = s.detak * 2.4 - 1.2, tinggiE = 0.19 * Math.sin(Math.PI * s.detak) ** 0.8, mE = Math.max(0.042 * besar, 0.55 * aa);
    for (let i = 0; i < n; i++) {
      const x = (i + 0.5 - h) / r; if (Math.abs(x) > lebarnya + (penuh ? 1 / r : 0)) continue;
      const A = atas[i + 1], B = bawah[i + 1], dA = ((atas[i + 2] - atas[i]) * r) / 2, dB = ((bawah[i + 2] - bawah[i]) * r) / 2, pA = Math.hypot(1, dA), pB = Math.hypot(1, dB), empuk = Math.min(0.3, (B - A) * 0.5), lewat = punuk(x, paket, 0.2);
      const j0 = Math.max(0, Math.floor(A * r + h - 1)), j1 = Math.min(n - 1, Math.ceil(B * r + h + 1));
      for (let j = j0; j <= j1; j++) {
        const y = (j + 0.5 - h) / r, a1 = (y - A) / pA, a2 = (B - y) / pB, tutup = jepit((penuh ? jari - Math.hypot(x, y) : Math.min(a1, a2)) * r + 0.5); if (tutup <= 0) continue;
        const v = jepit((y - A) / (B - A + 1e-6)), wA = (1 - jepit(a1 / empuk)) ** 1.5, wB = (1 - jepit(a2 / empuk)) ** 1.5, dalam = (1 - wA) * (1 - wB), q = i + j * n << 2;
        // Lipatan kain: gelombang yang turun dari puncak ke kedua ujung.
        const lipat = Math.cos(4.6 * Math.sqrt((x - kx * 0.5) ** 2 + 0.03) - 3.1 * y - f * 1.25 + Math.sin(2.3 * y + f * 0.5)), nx0 = (dA / pA) * wA * 0.96 - (dB / pB) * wB * 0.96 + 0.42 * lipat * dalam * Math.tanh(x * 5), ny0 = -wA * 0.96 / pA + wB * 0.96 / pB - 0.2 * lipat * dalam;
        // Gulungan: normal bola, dengan alur pita yang melingkar pelan.
        const bx0 = x / jari, by0 = y / jari, bz0 = Math.sqrt(Math.max(0.05, 1 - bx0 * bx0 - by0 * by0)), ulir = (by0 * 0.94 - bx0 * 0.34) * 1.25 + Math.atan2(bx0, bz0) / 6.283 + guling, alur = G * punuk((((ulir % 1) + 1.5) % 1) - 0.5, 0, 0.09);
        const nx = campur(nx0, bx0, G), ny = campur(ny0, by0, G) - 0.25 * alur, nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
        const w = campur(x * 0.4 + 0.2 * v + 0.05 * lipat, (ulir - guling) * 0.42 + 0.12 * bx0, G) - f * 0.075, serat = (0.5 + 0.5 * Math.sin(v * 15 + 1.6 * Math.sin(x * 2.4 - f * 0.9))) ** 2, tepi = (1 - nz) ** 2 * 0.8, terang = 0.62 + 0.62 * Math.max(0, -0.46 * nx - 0.6 * ny + 0.65 * nz), kilau = Math.exp(-((nx + 0.42) ** 2 * 26 + (ny + 0.5) ** 2 * 40)) * 0.75;
        let mata = 0, pijar = 0, kolam = 0;
        const hx = (x - kx) / K, hy = (y - ky) / K, hh = hx * hx + hy * hy;
        if (!o.belakang && W > 0 && hh < 0.98) {
          const hz = Math.sqrt(1 - hh), bx = hx * co + hy * so, by = -hx * so + hy * co, py = by * cp - hz * sp, qz = by * sp + hz * cp, px = bx * cy - qz * sy, pz = bx * sy + qz * cy;
          if (pz > 0) {
            const ki = px < lx, e = (px - lx + (ki ? 0.3 : -0.3)) / rx, u = (py - ly + 0.02) / (ki ? ry : ry * (1 - 0.3 * s.bingung)), d = Math.hypot(e, u), lid = (ki ? kiri : kanan) + (ki ? 0.24 : -0.24) * s.bingung * e * 0.6;
            const bulat = (1 - halus(1 - ax, 1 + ax, d)) * halus(lid - ax, lid + ax, u - 0.16 * e * e), busur = (1 - halus(0.27 - ax, 0.27 + ax, Math.abs(Math.hypot(e * 0.86, u - 0.62) - 1))) * (1 - halus(0.3 - ax, 0.3 + ax, u));
            mata = bulat + (busur - bulat) * s.senang; pijar = Math.exp(-d * d * 0.75) * 0.3 * (1 - 0.6 * halus(0.5, 0.95, s.kelopak)); kolam = campur(0.86 * Math.exp(-(px * px * 2.8 + py * py * 5.5)), 0.88 * Math.exp(-(px * px * 2.3 + (py - 0.02) ** 2 * 5)), G);
            if (G > 0.02) {
              // Garis EKG di badan bulat sekaligus jadi mulutnya: melengkung menurut suasana, dan satu denyut berlari di sepanjangnya setiap detak.
              const L = px * 1.7 - sinyal, E = 0.5 - tinggiE * ekg(L) - 0.85 * s.mulut * (px * px - 0.1), lereng = (tinggiE * (ekg(L + 0.03) - ekg(L - 0.03)) * 1.7) / 0.06 + 1.7 * s.mulut * px, jarak = Math.abs(py - E) / Math.hypot(1, lereng);
              mata = Math.max(mata, G * (1 - halus(mE - aa * 0.7, mE + aa * 0.7, jarak)) * (1 - halus(0.5, 0.62, Math.abs(px))) * (0.72 + 0.28 * punuk(L, 0, 0.6)));
            }
            if (bermulut && G < 0.98) {
              const mx = px / mb, vy = py - (0.4 - 0.11 * s.mulut * (mx * mx - 0.35)), gm = (1 - halus(mt - aa, mt + aa, Math.abs(vy))) * (1 - halus(0.86, 1.06, Math.abs(mx)));
              mata = Math.max(mata, (1 - G) * gm * (1 - 0.9 * s.mangap) * 0.92, s.mangap > 0.08 ? (1 - G) * (1 - halus(1 - aa * 9, 1 + aa * 9, Math.hypot(px / (0.1 * besar), (py - 0.42) / ryM))) : 0);
            }
          }
        }
        mata *= W; pijar *= W; kolam *= W;
        const i1 = rona(w), i2 = rona(w + 0.17), k1 = (0.62 + 0.24 * serat + 0.34 * lewat) * (1 - kolam), k2 = 0.2 * (1 - kolam), putih = (0.16 * serat + 0.12 * lewat + nyala * nz) * (1 - kolam), pekat = tutup * o.pekat * (o.belakang ? (0.55 + 0.45 * serat) * (1 - G) : 1), sisa = 1 - pekat;
        for (let k = 0; k < 3; k++) {
          let c = ((k === 0 ? 0.07 : k === 1 ? 0.06 : 0.2) + PELANGI[i1 + k] * k1 + PELANGI[i2 + k] * k2 + putih) * terang * (1 - 0.3 * alur * (1 - kolam));
          c += (PELANGI[i2 + k] * 1.06 - c) * tepi; c += kilau * (1 - pijar * 2.6); c += (k === 0 ? 0.62 : k === 1 ? 0.9 : 1) * pijar; c += ((k === 0 ? 0.95 : 1) - c) * mata;
          // Tumpuk di atas helai belakang (alfa belum dikalikan).
          const ada = g[q + 3] / 255, hasil = pekat + ada * sisa; g[q + k] = hasil > 0 ? (jepit(c) * 255 * pekat + g[q + k] * ada * sisa) / hasil : 0;
        }
        g[q + 3] = (pekat + (g[q + 3] / 255) * sisa) * 255;
      }
    }
  }

  lukis(k: Ctx, x: number, y: number, b: number, s: Sikap, menyatu: boolean, gelap: boolean, bermulut = true, /** melompat atau diseret: ujung pitanya berkibar */ terbang = false, /** detik, sama dengan jam logo EMAS */ waktu = 0, besarPalang = 1, /** di logo, pitanya terbentang sebesar sekian kali b supaya wajahnya terbaca */ mekar = 1) {
    if (!this.gambar) return;
    const lepas = menyatu ? 1 - s.gulung : 0, B = b * campur(1, mekar, lepas), besar = 1 + 0.26 * jepit((30 - B) / 20);
    const asli = s.asli * halus(0.5, 0.98, s.gulung); // inti asli mundur bila ia mulai terbentang
    if (asli < 1) { this.gambar.data.fill(0); if (s.gulung < 0.98) this.helai(s, BELAKANG, besar, false, terbang); this.helai(s, DEPAN, besar, bermulut, terbang); this.c!.putImageData(this.gambar, 0, 0); }
    k.save(); k.translate(x, y);
    // Menempel di logo: orbit logo yang asli, dengan ALLIES sebagai intinya. Saat disorot atau mekar, orbit depan mundur supaya wajahnya tidak tercoret.
    const satuan = b / BADAN / 100, badan = () => this.badan(k, B, s, gelap, terbang), inti = () => this.inti(k, satuan, waktu, asli, besarPalang, badan, s.ketuk);
    if (menyatu) lukisAtom(k, satuan, waktu, gelap, inti, jepit(Math.max(s.sorot, lepas * 1.6))); else inti();
    k.restore();
  }

  /** Inti logo asli dan ALLIES bergantian di tempat yang sama: ALLIES mekar dari tengah palang sampai menutup inti; saat kembali, ia menguncup lagi. */
  private inti(k: Ctx, satuan: number, waktu: number, asli: number, besarPalang: number, badan: () => void, ketuk: number) {
    if (asli <= 0) { badan(); return; }
    if (asli >= 1) { const u = 1 + 0.12 * ketuk; k.save(); k.scale(u, u); intiPalang(k, satuan, waktu, 1, besarPalang); k.restore(); return; }
    const r = (1 - asli) * (INTI + TEPI_INTI * 1.5) * satuan, luar = INTI * 2 * satuan, lingkar = () => k.arc(0, 0, r, 0, Math.PI * 2);
    k.save(); k.beginPath(); k.rect(-luar, -luar, luar * 2, luar * 2); lingkar(); k.clip("evenodd"); intiPalang(k, satuan, waktu, halus(0, 0.25, asli), besarPalang); k.restore();
    k.save(); k.beginPath(); lingkar(); k.clip(); badan(); k.restore();
    k.save(); k.globalAlpha = 0.6 * halus(0, 0.3, asli) * halus(0, 0.15, 1 - asli); k.lineWidth = 1.4 * satuan; k.strokeStyle = "#fff"; k.beginPath(); lingkar(); k.stroke(); k.restore();
  }

  private badan(k: Ctx, b: number, s: Sikap, gelap: boolean, terbang: boolean) {
    const buka = 1 - s.gulung;
    k.save(); k.translate(s.geser * b, s.naik * b * campur(1, 0.25 + 0.5 * s.sorot, s.gulung));
    const kuat = (gelap ? 0.32 : 0.2) * buka;
    if (buka > 0.02) for (const [X, Y, R] of [[-0.95, 0.4, 0.6], [0.05, -0.3, 1.25], [0.95, 0.3, 0.7]]) {
      const h = X * 0.4 - s.alir * 0.075 + 0.1, sinar = k.createRadialGradient(X * b, Y * b, 0, X * b, Y * b, R * b); sinar.addColorStop(0, css(h, kuat)); sinar.addColorStop(0.5, css(h, kuat * 0.42)); sinar.addColorStop(1, css(h, 0));
      k.fillStyle = sinar; k.fillRect((X - R) * b, (Y - R) * b, R * b * 2, R * b * 2);
    }
    k.save(); k.scale(1 - s.pipih, 1 + s.pipih); k.imageSmoothingQuality = "high"; const L = (this.n / this.r) * b; k.drawImage(this.kanvas, -L / 2, -L / 2, L, L); k.restore();
    if (buka < 0.02) { k.restore(); return; }
    // Titik monitor di ujung garis.
    k.globalAlpha = buka;
    const X = campur(UJUNG - 0.04, BULAT, s.gulung) * b, Y = this.pita(UJUNG - 0.04, s, DEPAN, terbang)[0] * b * buka, R = Math.max(0.9, 0.075 * b), h = 0.63 - s.alir * 0.075, titik = k.createRadialGradient(X, Y, 0, X, Y, R * 2.3); titik.addColorStop(0, "#fff"); titik.addColorStop(0.4, css(h, 0.95)); titik.addColorStop(1, css(h, 0));
    k.fillStyle = titik; k.beginPath(); k.arc(X, Y, R * 2.3, 0, 7); k.fill();
    k.restore();
  }
}
