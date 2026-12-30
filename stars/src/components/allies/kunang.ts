/**
 * Pelukis kunang-kunang elektromedis, gambar buatan sendiri: kepala kaca hijau tua berwajah, dua pasang sayap kaca,
 * dan ekor lampu yang menyala mengikuti detak jantung (gelombang P, QRS, T) seperti layar monitor pasien.
 * Di logo EMAS ia terbang di depan orbit logo yang asli. Satuan = b, jari-jari badan, sama dengan Si Denyut.
 */
import { lukisAtom } from "../imms/atom";
import { BADAN } from "./denyut";
import { css, halus, jepit, type KanvasBaru, type Sikap } from "./jiwa";
import { KepalaKaca } from "./kaca";

type Ctx = CanvasRenderingContext2D;
const KEPALA = 0.7, YK = -0.3, TAU = Math.PI * 2, KACA = { aurora: 0.2, dasar: [0.02, 0.3, 0.33], pijar: [1, 0.86, 0.5] };
const bukit = (x: number, m: number, l: number) => Math.exp(-(((x - m) / l) ** 2));
/** Bentuk satu detak, fase 0 sampai 1. Dipakai untuk terangnya lampu dan garis di ekor, jadi keduanya selalu cocok. */
export const ekg = (f: number) => 0.13 * bukit(f, 0.2, 0.035) - 0.12 * bukit(f, 0.315, 0.012) + bukit(f, 0.345, 0.016) - 0.24 * bukit(f, 0.378, 0.014) + 0.26 * bukit(f, 0.58, 0.055);
/** Terang lampu: naik cepat di puncak detak, padam perlahan, menyala lagi sedikit di gelombang T. */
export const lampu = (f: number) => jepit(0.46 + 0.54 * (f < 0.345 ? halus(0.27, 0.345, f) : Math.exp(-(f - 0.345) * 6.5)) + 0.2 * bukit(f, 0.58, 0.09));

export class PelukisKunang {
  private kepala: KepalaKaca;
  constructor(readonly r: number, baru: KanvasBaru) { this.kepala = new KepalaKaca(Math.max(4, Math.round(r * KEPALA)), baru, KACA); }

  lukis(k: Ctx, x: number, y: number, b: number, s: Sikap, menyatu: boolean, gelap: boolean, bermulut = true, _terbang = false, /** detik, sama dengan jam logo EMAS */ waktu = 0, _besarPalang = 1, /** di logo, badannya sebesar sekian kali b supaya wajahnya terbaca */ mekar = 1) {
    const satuan = b / BADAN / 100; if (menyatu) b *= mekar;
    const muka = this.kepala.bola(s, 1.12 + 0.3 * jepit((30 - b) / 20), bermulut); if (!muka) return;
    const nyala = lampu(s.detak), h = 0.13 + s.alir * 0.045, ayun = s.toleh * 0.55 + 0.12 * Math.sin(s.alir * 1.7) + 0.9 * s.geser;
    k.save(); k.translate(x, y); k.lineCap = "round"; k.lineJoin = "round";
    // Orbit logo seluruhnya di belakang, agar wajah dan sayapnya tetap terbaca.
    if (menyatu) lukisAtom(k, satuan, waktu, gelap, () => {}, 1);
    k.translate(s.geser * b, s.naik * b); k.rotate(s.geser * 0.35);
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
