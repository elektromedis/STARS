/**
 * Jiwa ALLIES: warna pelangi dan gerak (tatapan, kedipan, ekspresi, detak, menggulung). Tanpa DOM dan tanpa pustaka.
 * Badannya dilukis di denyut.ts. Satuan ukuran = jari-jari badan, y ke bawah, z ke arah penonton.
 */
import type { Maskot } from "@/lib/emas-cms";

export type Suasana = "diam" | "kerja" | "senang" | "bingung" | "kaget" | "kantuk";
export type KanvasBaru = (w: number, h: number) => HTMLCanvasElement;

export const jepit = (n: number, a = 0, b = 1) => (n < a ? a : n > b ? b : n);
export const halus = (a: number, b: number, x: number) => { const t = jepit((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- pelangi ---------- */
const WARNA = [[255, 74, 154], [255, 120, 72], [255, 200, 70], [70, 224, 140], [38, 212, 238], [84, 138, 255], [172, 104, 255]], N = 512;
export const PELANGI = new Float32Array(N * 3);
for (let i = 0; i < N; i++) { const p = (i / N) * WARNA.length, a = WARNA[Math.floor(p)], b = WARNA[(Math.floor(p) + 1) % WARNA.length], f = halus(0, 1, p % 1); for (let k = 0; k < 3; k++) PELANGI[i * 3 + k] = (a[k] + (b[k] - a[k]) * f) / 255; }
export const rona = (h: number) => ((Math.floor(h * N) % N) + N) % N * 3;
export const css = (h: number, a: number) => { const i = rona(h); return `rgba(${Math.round(PELANGI[i] * 255)},${Math.round(PELANGI[i + 1] * 255)},${Math.round(PELANGI[i + 2] * 255)},${a.toFixed(3)})`; };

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

export type Sikap = { alir: number; toleh: number; tunduk: number; miring: number; kelopak: number; senang: number; bingung: number; naik: number; pipih: number; /** kedipan sebelah mata kiri */ sipit: number; /** -1 cemberut, 1 senyum */ mulut: number; mangap: number; lebar: number; /** 0 sampai 1: satu detak jantung */ detak: number; /** 0 = pita terbentang, 1 = menggulung jadi bulat */ gulung: number; /** saat bulat: 0 = sekecil inti logo tanpa wajah, 1 = membesar dan wajahnya muncul */ sorot: number; /** saat bulat di logo: 1 = inti logo asli dengan palangnya, 0 = ALLIES */ asli: number };
/** Di logo, inti asli dan ALLIES bergantian: masing-masing sekian detak, dan sekian detik untuk berganti. Pada satu dari tiga giliran ALLIES, bulatannya mekar menjadi pita bermata selama `muncul` detak. */
export const GILIR = { detak: 5, ganti: 1.2, muncul: 5 } as const;
const G = GILIR.detak, PUTARAN = G * 6 + GILIR.muncul, MEKAR = G + 2;
/** Isi giliran pada detak ke-n: inti asli, bulatan ALLIES, atau ALLIES yang mekar. */
const giliran = (n: number) => { const p = n % PUTARAN; return p >= MEKAR && p < MEKAR + GILIR.muncul ? "mekar" : Math.floor((p >= MEKAR ? p - GILIR.muncul : p) / G) % 2 ? "bulat" : "asli"; };
/** Bentuk maskot yang tidak bergilir (pilihan CMS Tampilan): gulung, sorot, dan asli seperti di Sikap. Untuk "gilir", keadaan diamnya di logo atau lepas. */
export function bentukMaskot(m: Maskot, diLogo: boolean, disorot: boolean, diam = true): { gulung: number; sorot: number; asli: number } {
  if (m === "asli") return { gulung: 1, sorot: 0, asli: 1 };
  if (m === "bulat") return { gulung: 1, sorot: +(disorot || !diLogo), asli: 0 }; // lepas dari logo, wajahnya tampil
  if (m !== "gilir") return { gulung: 0, sorot: 0, asli: 0 };
  return { gulung: +diLogo, sorot: +disorot, asli: +(diLogo && !disorot && diam) };
}
export class Jiwa {
  private t = 0; private kedip = 2.4; private lama: Suasana = "diam"; private alir = 0;
  private toleh = new Pegas(0, 5.2, 0.8); private tunduk = new Pegas(0, 5.2, 0.8); private miring = new Pegas(0, 4.4, 0.65);
  private kelopak = new Pegas(0.13, 26, 1); private senang = new Pegas(0, 13, 0.9); private bingung = new Pegas(0, 9, 0.9); private laju = new Pegas(1, 2.4, 1); private naik = new Pegas(0, 9, 0.42);
  private sipit = new Pegas(0, 24, 1); private mulut = new Pegas(0.4, 9, 0.8); private mangap = new Pegas(0, 14, 0.75); private lebar = new Pegas(0, 16, 0.6);
  private gulung: Pegas | null = null; private sorot = new Pegas(0, 13, 0.75); private detak = 0.4; private sepi = 0; private hitung = 0; private ketuk = 0; private asli = -1; private mekar = false;
  /** Arah tatap dari luar (kursor atau arah lompat), -1 sampai 1; memudar sendiri. */
  /** mula = titik awal, agar beberapa tokoh dalam satu halaman tidak berkedip serempak. */
  constructor(mula = 0) { this.t = mula; this.kedip += mula; this.alir = mula * 0.9; this.detak = (0.4 + mula * 0.37) % 1; }
  tatap: { x: number; y: number; sampai: number } | null = null;
  sekarang = 0;

  /** diLogo = menempel di logo EMAS: pitanya menggulung jadi bulat; selain itu terbentang. Perubahannya berlangsung selama ia berpindah. */
  maju(dt: number, s: Suasana, diLogo = false, disorot = false, maskot: Maskot = "gilir"): Sikap {
    dt = Math.min(dt, 0.05); this.t += dt; this.sekarang += dt;
    const t = this.t, kerja = s === "kerja";
    if (s !== this.lama) { if (s === "senang") { this.naik.v -= 3.4; this.kedip = t + 1.6; } if (kerja) this.kedip = t; if (s === "kaget") { this.naik.v -= 2.4; this.kedip = t + 2; } this.lama = s; this.sepi = 0; }
    const lihat = this.tatap && this.tatap.sampai > this.sekarang ? this.tatap : null;
    // Sesekali muncul utuh di logo: melonjak sedikit, lalu mengedipkan sebelah mata.
    const bentuk = bentukMaskot(maskot, diLogo, disorot), bergilir = maskot === "gilir" && diLogo && !disorot && s === "diam", mekar = bergilir && giliran(this.ketuk) === "mekar";
    if (mekar && !this.mekar) { this.sepi = 0; this.naik.v -= 2.2; this.hitung += 4 - (this.hitung % 5); this.kedip = t + 2.2; } this.mekar = mekar;
    // Lama tidak disapa: mengantuk. Begitu ditatap atau dipanggil, ia bangun lagi.
    this.sepi = s === "diam" && !lihat ? this.sepi + dt : 0;
    const kantuk = s === "kantuk" || this.sepi > 22, kaget = s === "kaget";
    // Diam: melirik pelan ke sekitar. Kerja: membaca baris di sebelah kanannya.
    const tx = kerja ? 0.34 + 0.2 * Math.sin(t * 2.6) : lihat ? lihat.x * 0.62 : ayun(t * 0.8, 1) * 0.42, ty = kantuk ? 0.2 + 0.07 * Math.sin(t * 0.9) : kerja ? 0.1 + 0.05 * Math.sin(t * 1.3) : lihat ? lihat.y * 0.42 : ayun(t * 0.7, 5) * 0.2;
    if (t > this.kedip + (this.hitung % 5 === 4 ? 0.3 : 0.13)) { this.hitung++; this.kedip = t + (Math.sin(t * 12.9898) * 43758.5453 % 1 + 1) % 1 * 3.4 + 1.9; }
    // Setiap kedipan kelima hanya sebelah mata.
    const kedip = t > this.kedip && !kaget, sebelah = kedip && this.hitung % 5 === 4 && s === "diam" && !kantuk, tutup = kedip && !sebelah ? 1 : kaget ? 0 : kantuk ? 0.56 : s === "bingung" ? 0.12 : kerja ? 0.27 : 0.13;
    const laju = this.laju.ke(kerja ? 2.9 : s === "senang" ? 1.9 : kantuk ? 0.5 : 1, dt);
    const detakLama = this.detak; this.detak = (this.detak + dt * (kerja ? 1.6 : s === "senang" || kaget ? 1.5 : kantuk ? 0.7 : 1)) % 1;
    // Menempel di logo dan tidak sedang apa-apa: mulai dari logo asli, lalu bergantian. Selain itu selalu ALLIES, dan sepulangnya ia tampil dulu.
    if (this.asli < 0) this.asli = +(bergilir || maskot === "asli");
    if (this.detak < detakLama) this.ketuk++; if (!bergilir) this.ketuk = G * 3 + GILIR.muncul; // giliran bulat, supaya tidak langsung mekar lagi
    const arah = maskot === "asli" || (bergilir && giliran(this.ketuk) === "asli") ? 1 : -1; this.asli = jepit(this.asli + (arah * dt) / (bergilir ? GILIR.ganti : 0.2));
    this.alir += dt * laju;
    const n = this.naik.ke(ayun(t * 1.5, 9) * 0.035, dt);
    return {
      alir: this.alir, toleh: this.toleh.ke(tx, dt), tunduk: this.tunduk.ke(ty, dt), miring: this.miring.ke(s === "bingung" ? 0.34 : lihat ? lihat.x * 0.2 : kantuk ? 0.16 : s === "senang" ? 0.16 * Math.sin(t * 9) : ayun(t * 0.6, 13) * 0.1, dt),
      kelopak: jepit(this.kelopak.ke(tutup, dt)), senang: jepit(this.senang.ke(s === "senang" ? 1 : 0, dt)), bingung: jepit(this.bingung.ke(s === "bingung" ? 1 : 0, dt)), naik: n, pipih: jepit(this.naik.v * 0.035, -0.09, 0.09),
      sipit: jepit(this.sipit.ke(sebelah ? 1 : 0, dt)), mulut: this.mulut.ke(s === "senang" ? 1 : s === "bingung" ? -0.75 : kerja || kantuk || kaget ? 0.1 : sebelah ? 0.95 : 0.55, dt), mangap: jepit(this.mangap.ke(kaget ? 1 : s === "senang" ? 0.45 : 0, dt)), lebar: jepit(this.lebar.ke(kaget ? 1 : lihat ? 0.35 : 0, dt), -0.2, 1.3), detak: this.detak, gulung: jepit((this.gulung ??= new Pegas(bentuk.gulung, 8.5, 0.9)).ke(mekar ? 0 : bentuk.gulung, dt)), sorot: jepit(this.sorot.ke(bentuk.sorot, dt), 0, 1.08), asli: halus(0, 1, this.asli),
    };
  }
}
export const DIAM: Sikap = { alir: 2.2, toleh: 0.12, tunduk: -0.02, miring: 0, kelopak: 0.13, senang: 0, bingung: 0, naik: 0, pipih: 0, sipit: 0, mulut: 0.55, mangap: 0, lebar: 0, detak: 0.3, gulung: 0, sorot: 0, asli: 0 };
