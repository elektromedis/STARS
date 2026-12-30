/**
 * Pelukis Si Orb, gambar buatan sendiri: bola kaca padat berwajah, duduk di dudukan hijau toska yang berlayar EKG
 * seperti alat di samping tempat tidur pasien. Tirai aurora berwarna pelangi mengalir pelan di dalam kacanya, lebih cepat saat ia bekerja.
 * Cahayanya tinggal di dalam bola: tanpa orbit, titik cahaya, atau ekor, juga saat berada di logo EMAS.
 * Satuan = b, jari-jari badan, sama dengan Si Denyut.
 */
import { css, jepit, type KanvasBaru, type Sikap } from "./jiwa";
import { KepalaKaca } from "./kaca";
import { ekg } from "./kunang";

type Ctx = CanvasRenderingContext2D;
const BOLA = 0.84, YB = -0.26, TAU = Math.PI * 2, KACA = { aurora: 0.1, tirai: true, dasar: [0.085, 0.03, 0.16], pijar: [1, 0.92, 0.84] };
/** Dudukan: bibir atas, kaki bawah, dan setengah lebarnya. */
const ATAS = 0.42, BAWAH = 1.12, LA = 0.6, LB = 0.74;

export class PelukisOrb {
  private bola: KepalaKaca;
  constructor(readonly r: number, baru: KanvasBaru) { this.bola = new KepalaKaca(Math.max(5, Math.round(r * BOLA)), baru, KACA); }

  lukis(k: Ctx, x: number, y: number, b: number, s: Sikap, menyatu: boolean, gelap: boolean, bermulut = true, /** melompat atau diseret: dudukannya berayun */ terbang = false, _waktu = 0, _besarPalang = 1, /** di logo, badannya sebesar sekian kali b supaya wajahnya terbaca */ mekar = 1) {
    if (menyatu) b *= mekar;
    const muka = this.bola.bola(s, 1.1 + 0.3 * jepit((30 - b) / 20), bermulut); if (!muka) return;
    k.save(); k.translate(x, y); k.lineJoin = "round"; k.lineCap = "round";
    if (terbang) k.rotate(-0.16 * s.toleh);
    // Bagian belakang bibir dudukan, lalu bolanya, lalu dudukannya: bola tampak duduk di dalam.
    k.fillStyle = "#0b4f52"; k.beginPath(); k.ellipse(0, ATAS * b, LA * b, 0.15 * b, 0, 0, TAU); k.fill();
    k.save(); k.translate(0, (YB + Math.min(0.03, s.naik)) * b); k.scale(1 - s.pipih, 1 + s.pipih); k.imageSmoothingQuality = "high";
    const u = (muka.width / this.bola.r) * b * BOLA; k.drawImage(muka, -u / 2, -u / 2, u, u); k.restore();
    this.dudukan(k, b, s, gelap);
    k.restore();
  }

  private dudukan(k: Ctx, b: number, s: Sikap, gelap: boolean) {
    const a = ATAS * b, w = BAWAH * b, la = LA * b, lb = LB * b, sudut = 0.16 * b;
    // Badan: tepi atasnya melengkung mengikuti bola, kakinya melebar dan bersudut tumpul.
    k.beginPath(); k.moveTo(-la, a); k.quadraticCurveTo(0, a + 0.34 * b, la, a); k.lineTo(lb, w - sudut); k.quadraticCurveTo(lb + 0.02 * b, w, lb - sudut, w); k.lineTo(-lb + sudut, w); k.quadraticCurveTo(-lb - 0.02 * b, w, -lb, w - sudut); k.closePath();
    const badan = k.createLinearGradient(-lb, 0, lb, 0); badan.addColorStop(0, "#2dd4bf"); badan.addColorStop(0.45, "#14b8a6"); badan.addColorStop(1, "#0e7490");
    k.fillStyle = badan; k.fill(); k.strokeStyle = gelap ? "#99f6e4" : "#0f5f66"; k.lineWidth = Math.max(0.6, 0.045 * b); k.stroke();
    // Layar kecil dengan garis EKG yang berjalan seirama detaknya.
    const lx = 0.46 * b, ly = 0.13 * b, cy = 0.89 * b, r = 0.07 * b;
    k.beginPath(); k.moveTo(-lx + r, cy - ly); k.lineTo(lx - r, cy - ly); k.quadraticCurveTo(lx, cy - ly, lx, cy - ly + r); k.lineTo(lx, cy + ly - r); k.quadraticCurveTo(lx, cy + ly, lx - r, cy + ly); k.lineTo(-lx + r, cy + ly); k.quadraticCurveTo(-lx, cy + ly, -lx, cy + ly - r); k.lineTo(-lx, cy - ly + r); k.quadraticCurveTo(-lx, cy - ly, -lx + r, cy - ly); k.closePath();
    k.fillStyle = "#06282c"; k.fill();
    k.strokeStyle = s.bingung > 0.5 ? css(0.2, 1) : "#7dfce0"; k.lineWidth = Math.max(0.7, 0.05 * b); k.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40, X = (t * 2 - 1) * lx * 0.86, Y = cy + 0.045 * b - ekg((((t * 0.9 + s.detak) % 1) + 1) % 1) * ly * 1.25; if (i) k.lineTo(X, Y); else k.moveTo(X, Y); }
    k.stroke();
  }
}
