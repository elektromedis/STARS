/**
 * Pelukis Si Orb, gambar buatan sendiri: bola kaca padat berwajah, duduk di dudukan hijau toska yang berlayar EKG
 * seperti alat di samping tempat tidur pasien. Tirai aurora berwarna pelangi mengalir pelan di dalam kacanya, lebih cepat saat ia bekerja.
 * Ia bernapas, melirik, melompat dengan bersiap dulu, dan memantul saat mendarat (tingkahPada di jiwa.ts).
 * Cahayanya tinggal di dalam bola: tanpa orbit, titik cahaya, atau ekor, juga saat berada di logo EMAS.
 * Satuan = b, jari-jari badan, sama dengan Si Denyut.
 */
import { css, halus, jepit, type KanvasBaru, type Sikap } from "./jiwa";
import { KepalaKaca } from "./kaca";
import { ekg } from "./kunang";

type Ctx = CanvasRenderingContext2D;
const BOLA = 0.84, YB = -0.26, TAU = Math.PI * 2, KACA = { aurora: 0.1, tirai: true, kilau: 0.3, dasar: [0.085, 0.03, 0.16], pijar: [1, 0.92, 0.84] };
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
    // Dudukan tertekan sedikit saat bolanya memipih di atasnya, dan bolanya ikut turun.
    const tekan = Math.max(0, -s.pipih) * halus(-0.12, 0, s.naik), pijak = () => { k.translate(0, BAWAH * b); k.scale(1 + 0.22 * tekan, 1 - 0.4 * tekan); k.translate(0, -BAWAH * b); };
    k.save(); pijak(); k.fillStyle = "#0b4f52"; k.beginPath(); k.ellipse(0, ATAS * b, LA * b, 0.2 * b, 0, 0, TAU); k.fill(); k.restore();
    // Ia memipih dan melar dari titik sentuhnya dengan dudukan, dan bernapas pelan.
    const R = BOLA * b, alas = YB * b + R; k.save(); k.translate(0, alas + (Math.min(0.03, s.naik) + 0.24 * tekan) * b); k.scale((1 - s.pipih) * (1 + 0.012 * s.nafas), (1 + s.pipih) * (1 + 0.016 * s.nafas)); k.translate(0, -R); k.imageSmoothingQuality = "high";
    const u = (muka.width / this.bola.r) * R; k.drawImage(muka, -u / 2, -u / 2, u, u); this.kilau(k, R, s); k.restore();
    k.save(); pijak(); this.dudukan(k, b, s, gelap); k.restore();
    k.restore();
  }

  /** Kilau kaca: bintik di kiri atas yang bergeser mengikuti gerak kepala, dan sesekali seberkas cahaya yang menyapu permukaannya. Keduanya terpotong tepi bola. */
  private kilau(k: Ctx, R: number, s: Sikap) {
    k.beginPath(); k.arc(0, 0, R * 0.985, 0, TAU); k.clip();
    const x = (-0.36 + 0.13 * s.toleh + 0.1 * s.miring) * R, y = (-0.55 + 0.1 * s.tunduk + 0.012 * s.nafas) * R;
    k.save(); k.translate(x, y); k.rotate(-0.5 + 0.3 * s.toleh); k.scale(1, 0.55); const g = k.createRadialGradient(0, 0, 0, 0, 0, R * 0.3); g.addColorStop(0, "rgba(255,255,255,.92)"); g.addColorStop(0.35, "rgba(255,255,255,.6)"); g.addColorStop(1, "rgba(255,255,255,0)"); k.fillStyle = g; k.fillRect(-R * 0.3, -R * 0.3, R * 0.6, R * 0.6); k.restore();
    if (s.kilap <= 0) return;
    k.save(); k.rotate(0.5); const X = (s.kilap * 3.2 - 1.6) * R, w = R * 0.3, p = k.createLinearGradient(X - w, 0, X + w, 0), a = 0.34 * Math.sin(Math.PI * s.kilap); p.addColorStop(0, "rgba(255,255,255,0)"); p.addColorStop(0.5, `rgba(255,255,255,${a.toFixed(3)})`); p.addColorStop(1, "rgba(255,255,255,0)"); k.fillStyle = p; k.fillRect(X - w, -R * 1.5, w * 2, R * 3); k.restore();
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
    k.strokeStyle = s.bingung > 0.5 ? css(0.16, 1) : "#7dfce0"; k.lineWidth = Math.max(0.7, 0.05 * b); k.beginPath();
    for (let i = 0; i <= 40; i++) { const t = i / 40, X = (t * 2 - 1) * lx * 0.86, Y = cy + 0.045 * b - ekg((((t * 0.9 + s.detak) % 1) + 1) % 1) * ly * 1.25; if (i) k.lineTo(X, Y); else k.moveTo(X, Y); }
    k.stroke();
  }
}
