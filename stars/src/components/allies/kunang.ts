/**
 * Pelukis kunang-kunang elektromedis, gambar buatan sendiri: kepala kaca hijau tua berwajah, dua pasang sayap kaca,
 * dan ekor lampu yang menyala mengikuti detak jantung (gelombang P, QRS, T) seperti layar monitor pasien.
 * Di logo EMAS ia terbang di depan orbit logo yang asli. Satuan = b, jari-jari badan, sama dengan Si Denyut.
 */
import { lukisAtom } from "../imms/atom";
import { BADAN } from "./denyut";
import { css, halus, jepit, PELANGI, rona, type KanvasBaru, type Sikap } from "./jiwa";

type Ctx = CanvasRenderingContext2D;
const KEPALA = 0.7, YK = -0.3, TAU = Math.PI * 2;
const bukit = (x: number, m: number, l: number) => Math.exp(-(((x - m) / l) ** 2));
/** Bentuk satu detak, fase 0 sampai 1. Dipakai untuk terangnya lampu dan garis di ekor, jadi keduanya selalu cocok. */
export const ekg = (f: number) => 0.13 * bukit(f, 0.2, 0.035) - 0.12 * bukit(f, 0.315, 0.012) + bukit(f, 0.345, 0.016) - 0.24 * bukit(f, 0.378, 0.014) + 0.26 * bukit(f, 0.58, 0.055);
/** Terang lampu: naik cepat di puncak detak, padam perlahan, menyala lagi sedikit di gelombang T. */
export const lampu = (f: number) => jepit(0.46 + 0.54 * (f < 0.345 ? halus(0.27, 0.345, f) : Math.exp(-(f - 0.345) * 6.5)) + 0.2 * bukit(f, 0.58, 0.09));

const MATA = 0.33, AURORA = 0.2, KACA = [0.02, 0.3, 0.33], PIJAR = [1, 0.86, 0.5];
/** Kepala kaca berwajah: normal bola, pembiasan, dan cahaya tepi dihitung per piksel, jadi mata ikut berputar saat ia menoleh. */
class KepalaKaca {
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

  /** Menghitung bola kaca berwajah untuk satu bingkai, lalu mengembalikan kanvasnya. */
  bola(s: Sikap, besar: number, mulut: boolean) { if (this.gambar) this.badan(s, besar, mulut); return this.gambar ? this.kanvas : null; }

  private badan(s: Sikap, besar: number, bermulut: boolean) {
    const g = this.gambar!.data, m = this.norm, L = this.cahaya, f = s.alir, tajam = 1 / Math.max(6, this.r);
    const cy = Math.cos(s.toleh), sy = Math.sin(s.toleh), cp = Math.cos(s.tunduk), sp = Math.sin(s.tunduk), cr = Math.cos(s.miring), sr = Math.sin(s.miring);
    const lebar = 1 + 0.16 * s.lebar, rx = 0.18 * besar * lebar, ry = 0.2 * besar * lebar, aa = tajam / rx, kanan = -1 + 2 * Math.min(s.kelopak, 0.93), kiriG = -1 + 2 * Math.min(Math.max(s.kelopak, s.sipit), 0.93);
    const mb = 0.17 * besar, mt = 0.032 * besar, ryM = 0.11 * besar * s.mangap + 1e-3;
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
      const nyala = AURORA * (1 - kolam), a1 = pita * nyala, a2 = pita2 * 0.3 * nyala, terang = L[i], tepi = L[i + 1], kaustik = L[i + 2], kilau0 = L[i + 3];
      const i1 = rona(h), i2 = rona(h + 0.15), i3 = rona(f * 0.05 + 0.3 * ny - 0.22 * nx + 0.38);
      // Mata: lingkaran bercahaya dengan kelopak yang turun sedikit; melengkung ke atas saat senang.
      let mata = 0, pijar = 0;
      if (pz > 0) {
        const kiri = px < 0, u = (px + (kiri ? MATA : -MATA)) / rx, v = (py + 0.03) / (kiri ? ry : ry * (1 - 0.3 * s.bingung)), d = Math.hypot(u, v), tutup = (kiri ? kiriG : kanan) + (kiri ? 0.24 : -0.24) * s.bingung * u * 0.6;
        const bulat = (1 - halus(1 - aa, 1 + aa, d)) * halus(tutup - aa, tutup + aa, v - 0.16 * u * u), busur = (1 - halus(0.24 - aa, 0.24 + aa, Math.abs(Math.hypot(u * 0.86, v - 0.62) - 1))) * (1 - halus(0.3 - aa, 0.3 + aa, v));
        mata = bulat + (busur - bulat) * s.senang; pijar = Math.exp(-d * d * 0.75) * 0.34 * (1 - 0.6 * halus(0.5, 0.95, s.kelopak));
        if (bermulut) {
          const mx = px / mb, vy = py - (0.34 - 0.1 * s.mulut * (mx * mx - 0.35)), garisM = (1 - halus(mt - tajam, mt + tajam, Math.abs(vy))) * (1 - halus(0.86, 1.06, Math.abs(mx)));
          const dO = Math.hypot(px / (0.1 * besar), (py - 0.36) / ryM), bukaM = s.mangap > 0.08 ? 1 - halus(1 - tajam * 9, 1 + tajam * 9, dO) : 0;
          mata = Math.max(mata, garisM * (1 - 0.9 * s.mangap) * 0.92, bukaM);
        }
      }
      for (let k = 0; k < 3; k++) {
        const dasar = KACA[k] * (1 + 0.55 * ny);
        let c = (dasar + PELANGI[i1 + k] * a1 * 0.98 + PELANGI[i2 + k] * a2) * terang;
        c += (PELANGI[i3 + k] * 1.05 - c) * tepi; c += PELANGI[i1 + k] * kaustik + kilau0 * (1 - pijar * 2.6);
        c += PIJAR[k] * pijar; c += ((k === 0 ? 0.95 : 1) - c) * mata;
        g[i + k] = jepit(c) * 255;
      }
      g[i + 3] = al * 255;
    }
    this.c!.putImageData(this.gambar!, 0, 0);
  }
}

export class PelukisKunang {
  private kepala: KepalaKaca;
  constructor(readonly r: number, baru: KanvasBaru) { this.kepala = new KepalaKaca(Math.max(4, Math.round(r * KEPALA)), baru); }

  lukis(k: Ctx, x: number, y: number, b: number, s: Sikap, menyatu: boolean, gelap: boolean, bermulut = true, _terbang = false, /** detik, sama dengan jam logo EMAS */ waktu = 0, _besarPalang = 1, /** di logo, badannya sebesar sekian kali b supaya wajahnya terbaca */ mekar = 1) {
    const satuan = b / BADAN / 100; if (menyatu) b *= mekar;
    const muka = this.kepala.bola(s, 1.12 + 0.3 * jepit((30 - b) / 20), bermulut); if (!muka) return;
    const nyala = lampu(s.detak), h = 0.13 + s.alir * 0.045, ayun = s.toleh * 0.55 + 0.12 * Math.sin(s.alir * 1.7);
    k.save(); k.translate(x, y); k.lineCap = "round"; k.lineJoin = "round";
    // Orbit logo seluruhnya di belakang, agar wajah dan sayapnya tetap terbaca.
    if (menyatu) lukisAtom(k, satuan, waktu, gelap, () => {}, 1);
    k.translate(0, s.naik * b);
    // Ekor bergantung dari bawah kepala dan berayun seperti bandul.
    const sx = 0, sy = 0.2 * b, ex = sx + Math.sin(-ayun) * 0.62 * b, ey = sy + Math.cos(ayun) * 0.62 * b;
    const sinar = k.createRadialGradient(ex, ey, b * 0.1, ex, ey, b * 0.95), kuat = (gelap ? 0.75 : 0.6) * nyala; sinar.addColorStop(0, css(h, kuat)); sinar.addColorStop(0.45, css(h + 0.04, kuat * 0.36)); sinar.addColorStop(1, css(h + 0.08, 0));
    k.fillStyle = sinar; k.fillRect(ex - b, ey - b, b * 2, b * 2);
    this.sayap(k, b, s, gelap);
    this.ekor(k, b, ex, ey, ayun, s, nyala, h);
    // Sungut: dua lengkung tipis yang tertinggal sedikit di belakang gerak kepala.
    for (const a of [-1, 1]) {
      const px = a * 0.24 * b + s.toleh * 0.2 * b, py = (YK - KEPALA * 0.86) * b, ux = a * (0.52 + 0.1 * s.lebar) * b - s.toleh * 0.12 * b, uy = (YK - KEPALA - 0.3 - 0.06 * s.lebar + 0.16 * Math.max(0, -s.mulut)) * b;
      k.strokeStyle = gelap ? "#7fe3d2" : "#0f766e"; k.lineWidth = Math.max(0.7, 0.065 * b); k.beginPath(); k.moveTo(px, py + 0.06 * b); k.quadraticCurveTo(px + a * 0.02 * b, uy - 0.02 * b, ux, uy); k.stroke();
      k.fillStyle = css(h + 0.1, 1); k.beginPath(); k.arc(ux, uy, Math.max(0.9, 0.075 * b), 0, TAU); k.fill();
    }
    k.save(); k.translate(0, YK * b); k.scale(1 - s.pipih, 1 + s.pipih); k.imageSmoothingQuality = "high"; const u = (muka.width / this.kepala.r) * b * KEPALA; k.drawImage(muka, -u / 2, -u / 2, u, u); k.restore();
    // Pantulan cahaya lampu di dagu.
    const dagu = k.createRadialGradient(0, (YK + KEPALA * 1.02) * b, 0, 0, (YK + KEPALA * 1.02) * b, KEPALA * 0.75 * b); dagu.addColorStop(0, css(h, 0.6 * nyala)); dagu.addColorStop(1, css(h, 0));
    k.fillStyle = dagu; k.beginPath(); k.arc(0, YK * b, KEPALA * b, 0, TAU); k.fill();
    k.restore();
  }

  private sayap(k: Ctx, b: number, s: Sikap, gelap: boolean) {
    const kepak = Math.sin(s.alir * 19);
    for (const a of [-1, 1]) for (const [miring, panjang, lebar, y] of [[0.42, 0.98, 0.36, -0.12], [-0.42, 0.66, 0.25, 0.1]]) {
      k.save(); k.translate(a * 0.42 * b, y * b); k.scale(a, 1); k.rotate(-miring - 0.17 * kepak * Math.sign(miring) - 0.3 * s.senang * Math.max(0, miring) - s.miring * a * 0.4);
      const L = panjang * b, W = lebar * b;
      k.beginPath(); k.moveTo(0, 0); k.bezierCurveTo(L * 0.3, -W * 1.05, L * 0.95, -W * 1.25, L, -W * 0.1); k.bezierCurveTo(L * 1.02, W * 0.62, L * 0.42, W * 0.62, 0, 0); k.closePath();
      const g = k.createLinearGradient(0, -W, L, W); g.addColorStop(0, css(0.55 + s.alir * 0.02, gelap ? 0.3 : 0.34)); g.addColorStop(0.5, css(0.72 + s.alir * 0.02, gelap ? 0.4 : 0.42)); g.addColorStop(1, css(0.92 + s.alir * 0.02, gelap ? 0.62 : 0.6));
      k.fillStyle = g; k.fill(); k.strokeStyle = gelap ? "rgba(226,246,255,.8)" : "rgba(58,92,170,.72)"; k.lineWidth = Math.max(0.55, 0.04 * b); k.stroke();
      k.strokeStyle = "rgba(255,255,255,.75)"; k.lineWidth = Math.max(0.5, 0.05 * b); k.beginPath(); k.moveTo(L * 0.34, -W * 0.5); k.quadraticCurveTo(L * 0.62, -W * 0.86, L * 0.84, -W * 0.52); k.stroke();
      k.restore();
    }
  }

  private ekor(k: Ctx, b: number, x: number, y: number, ayun: number, s: Sikap, nyala: number, h: number) {
    k.save(); k.translate(x, y); k.rotate(ayun);
    const rx = 0.4 * b, ry = 0.5 * b;
    k.beginPath(); k.ellipse(0, 0, rx, ry, 0, 0, TAU); k.save(); k.clip();
    const isi = k.createRadialGradient(-rx * 0.1, ry * 0.25, 0, 0, ry * 0.1, ry * 1.1); isi.addColorStop(0, css(h - 0.03, 1)); isi.addColorStop(0.6, css(h, 1)); isi.addColorStop(1, css(h + 0.09, 1));
    // Padam = kaca hijau tua yang bening; menyala = warna pelangi penuh.
    const redup = k.createLinearGradient(0, -ry, 0, ry); redup.addColorStop(0, "#0a4a4c"); redup.addColorStop(1, "#2fa796"); k.fillStyle = redup; k.fillRect(-rx, -ry, rx * 2, ry * 2);
    k.globalAlpha = 0.68 + 0.32 * nyala; k.fillStyle = isi; k.fillRect(-rx, -ry, rx * 2, ry * 2); k.globalAlpha = 1;
    const inti = k.createRadialGradient(0, ry * 0.2, 0, 0, ry * 0.2, rx * 0.95); inti.addColorStop(0, `rgba(255,255,255,${(0.75 * nyala).toFixed(3)})`); inti.addColorStop(1, "rgba(255,255,255,0)"); k.fillStyle = inti; k.fillRect(-rx, -ry, rx * 2, ry * 2);
    // Ruas atas yang gelap, lalu garis detak.
    k.fillStyle = "#06343a"; k.beginPath(); k.ellipse(0, -ry * 0.98, rx * 1.3, ry * 0.62, 0, 0, TAU); k.fill();
    k.strokeStyle = "rgba(4,44,50,.92)"; k.lineWidth = Math.max(0.8, 0.065 * b); k.beginPath();
    for (let i = 0; i <= 44; i++) { const u = i / 44, X = (u * 2 - 1) * rx * 1.02, Y = ry * 0.32 - ekg(u * 0.62 + 0.04) * ry * 0.6; if (i) k.lineTo(X, Y); else k.moveTo(X, Y); }
    k.stroke();
    const kilau = k.createRadialGradient(-rx * 0.45, -ry * 0.1, 0, -rx * 0.45, -ry * 0.1, rx * 0.5); kilau.addColorStop(0, "rgba(255,255,255,.7)"); kilau.addColorStop(1, "rgba(255,255,255,0)"); k.fillStyle = kilau; k.fillRect(-rx, -ry, rx * 2, ry * 2);
    k.restore(); k.beginPath(); k.ellipse(0, 0, rx, ry, 0, 0, TAU); k.strokeStyle = css(h + 0.12, 0.8); k.lineWidth = Math.max(0.5, 0.03 * b); k.stroke(); k.restore();
  }
}
