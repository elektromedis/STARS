/** Penggerak kanvas ALLIES: satu putaran bingkai untuk semua tempat, hemat saat diam, berhenti saat tidak terlihat. */
import { BADAN, PelukisDenyut } from "./denyut";
import type { Maskot } from "@/lib/emas-cms";
import { PelukisKunang } from "./kunang";
import { PelukisOrb } from "./orb";
import { bentukMaskot, DIAM, Jiwa, type Sikap, type Suasana } from "./jiwa";
import { tenang } from "./pindah";

/** jari = jari-jari badan (px CSS). Kanvasnya empat kali itu (di logo: empat kali pita yang mekar), memberi ruang untuk orbit dan pendar. */
export type Tampil = { jari: number; menyatu: boolean; suasana: Suasana; maskot: Maskot; /** wajahnya diminta tampil walau ia sedang bulat di logo */ sorot?: boolean; /** tema yang dipaksakan, untuk contoh berdampingan */ gelap?: boolean };
type Pelukis = PelukisDenyut | PelukisKunang | PelukisOrb;
/** Maskot dengan pelukisnya sendiri; selain ini memakai PelukisDenyut. */
const KHUSUS: Partial<Record<Maskot, typeof PelukisKunang | typeof PelukisOrb>> = { kunang: PelukisKunang, orb: PelukisOrb };
type Butir = { k: HTMLCanvasElement; c: CanvasRenderingContext2D; p: Pelukis; /** pelukis yang lebih tajam untuk pita yang mekar di logo */ m: Pelukis | null; skala: number; baca: () => Tampil; jiwa: Jiwa; tampak: boolean; cap: string; utang: number; /** tiruan yang sedang melompat */ lompat: boolean; mulai: number };

const utama = new Jiwa(), butir = new Set<Butir>(), pelukis = new Map<string, Pelukis>();
const kanvasBaru = (w: number, h: number) => { const k = document.createElement("canvas"); k.width = w; k.height = h; return k; };
let raf = 0, jeda: ReturnType<typeof setTimeout> | undefined, akhir = 0, ringan = 0, ganjil = 0, sibukSampai = 0, terpasang = false;

/** Pita yang mekar di logo: 9 px lebih lebar dari logonya, paling besar 36 px, jadi tidak menyentuh tulisan di sampingnya. */
const jariMekar = (jari: number) => Math.max(jari, Math.min(36, jari / BADAN + 9) * BADAN);
/** Palang logo hidup membesar lebih cepat dari logonya (ketajaman paling tinggi 2), dan logo diam memakai ukuran rancangannya. Disamakan dengan keduanya; di atas 30 px, ukuran logo terbesar di menu, perbandingannya dikunci supaya palang tidak melampaui inti. */
const palang = (jari: number, skala: number) => { const lebar = jari / BADAN; return tenang() ? 100 / (lebar * skala) : (Math.min(window.devicePixelRatio || 1, 2) / skala) * Math.min(1, 30 / lebar); };
function gambar(b: Butir, s: Sikap, gelap: boolean) {
  const t = b.baca(), h = b.k.width / 2;
  b.c.clearRect(0, 0, b.k.width, b.k.height);
  // Bersiap sebelum melompat antartempat: memipih sebentar, lalu melar di udara.
  if (b.lompat && t.maskot !== "asli") { const d = (performance.now() - b.mulai) / 1000; s = { ...s, pipih: d < 0.15 ? -0.16 * Math.sin((Math.PI * d) / 0.15) : 0.11 * Math.min(1, (d - 0.15) * 8) }; }
  // Maskot berupa logo tetap utuh dengan orbitnya di mana pun ia berada; geraknya ikut suasana: orbitnya lebih cepat saat bekerja, dan ia melonjak saat selesai.
  const logo = t.maskot === "asli" || t.maskot === "bulat", loncat = t.maskot === "asli" ? s.naik * t.jari * b.skala * 0.6 : 0;
  // Logonya sendiri hanya digerakkan utuh: condong sedikit dan membesar sama ke semua arah, jadi bentuknya tetap.
  b.c.save(); if (logo) { b.c.translate(h, h); b.c.rotate(s.miring * 0.4); b.c.scale(1 + s.besar, 1 + s.besar); b.c.translate(-h, -h); }
  (b.m && s.gulung < 0.97 ? b.m : b.p).lukis(b.c, h, h + loncat, t.jari * b.skala, s, logo || (t.menyatu && !b.lompat), t.gelap ?? gelap, t.jari >= 10, b.lompat || t.suasana === "kaget", tenang() ? 0 : logo ? s.alir : performance.now() / 1000, logo && !t.menyatu ? 100 / ((t.jari / BADAN) * b.skala) : palang(t.jari, b.skala), jariMekar(t.jari) / t.jari); b.c.restore(); // di bawah 10 mulutnya hanya jadi bercak
}

/** Giliran logo rumah sakit (merek.tsx): tokoh di logo tersembunyi, jadi ia berhenti dulu. Gilirannya sendiri ikut berhenti, tidak ada yang terlewat. */
const tertutup = (b: Butir) => !!b.k.closest('.al-tempat[data-giliran="rs"]');
function putar(kini: number) {
  raf = 0;
  if (!butir.size || document.hidden) return;
  const gelap = document.documentElement.classList.contains("dark");
  if (tenang()) {
    // "Kurangi gerakan": satu gambar diam, digambar ulang hanya bila suasana atau temanya berganti.
    for (const b of butir) { const t = b.baca(), cap = `${t.suasana}${t.menyatu}${t.sorot}${gelap}`; if (b.cap === cap) continue; b.cap = cap; gambar(b, { ...DIAM, senang: t.suasana === "senang" ? 1 : 0, bingung: t.suasana === "bingung" ? 1 : 0, ...bentukMaskot(t.maskot, t.menyatu, !!t.sorot, t.suasana === "diam") }, gelap); }
    clearTimeout(jeda); jeda = setTimeout(jalan, 400); return;
  }
  // Diam cukup sekitar 30 bingkai per detik; saat bekerja, melompat, atau ditatap: penuh, kecuali perangkatnya lambat.
  const cepat = ringan < 7 && (kini < sibukSampai || [...butir].some((b) => b.tampak && !tertutup(b) && (b.lompat || b.jiwa.bertingkah || b.baca().sorot || b.baca().suasana !== "diam")));
  if (kini - akhir >= (cepat ? 0 : 30)) {
    const dt = akhir ? (kini - akhir) / 1000 : 0.016, sikap = new Map<Jiwa, Sikap>(), mulai = performance.now(); akhir = kini;
    ganjil ^= 1; let ke = 0;
    for (const b of butir) {
      if (!b.tampak || tertutup(b)) continue;
      // Halaman dengan banyak contoh di perangkat lambat: contoh digambar bergantian, ALLIES utama tetap penuh.
      b.utang += dt; if (b.jiwa !== utama && ringan > 9 && (ke++ & 1) === ganjil) continue;
      let s = sikap.get(b.jiwa); if (!s) sikap.set(b.jiwa, (s = b.jiwa.maju(b.utang, b.baca().suasana, b.baca().menyatu, b.baca().sorot, b.baca().maskot))); b.utang = 0; b.cap = ""; gambar(b, s, gelap); if (b.jiwa.mekar !== b.k.hasAttribute("data-mekar")) b.k.toggleAttribute("data-mekar", b.jiwa.mekar); }
    ringan = ringan * 0.9 + (performance.now() - mulai) * 0.1;
  }
  // Semua di luar layar: berhenti, disambung lagi saat salah satunya tampak.
  const tampak = [...butir].filter((b) => b.tampak);
  if (tampak.some((b) => !tertutup(b))) jalan();
  else { akhir = 0; if (tampak.length) { clearTimeout(jeda); jeda = setTimeout(jalan, 120); } } // tertutup logo rumah sakit: cukup ditengok sesekali sampai gilirannya kembali
}
function jalan() { if (!raf && butir.size) raf = requestAnimationFrame(putar); }

/** Membuat ALLIES menengok ke suatu arah (-1 sampai 1) sebentar. */
export function tengok(x: number, y: number, detik = 1.6) {
  const j = (n: number) => Math.max(-1, Math.min(1, n));
  utama.tatap = { x: j(x), y: j(y), sampai: utama.sekarang + detik }; sibukSampai = performance.now() + detik * 1000;
}
function pasangTatap() {
  if (terpasang) return; terpasang = true;
  // Jari menyentuh layar: ia menengok ke arahnya.
  window.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    for (const b of butir) if (b.jiwa === utama && b.tampak) { const r = b.k.getBoundingClientRect(); if (r.width) tengok((e.clientX - r.left - r.width / 2) / 200, (e.clientY - r.top - r.height / 2) / 200, 1.3); return; }
  }, { passive: true });
  document.addEventListener("visibilitychange", () => { akhir = 0; if (!document.hidden) jalan(); }); // tab tersembunyi: berhenti, hemat baterai
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    for (const b of butir) if (b.jiwa === utama && b.tampak) { const r = b.k.getBoundingClientRect(); if (r.width) tengok((e.clientX - r.left - r.width / 2) / 320, (e.clientY - r.top - r.height / 2) / 320); return; }
  }, { passive: true });
}

/** Menyalakan satu kanvas. tajam > 1 untuk tiruan yang diperbesar saat melompat. sendiri = jiwa terpisah (contoh, bukan ALLIES utama). */
export function hidupkan(k: HTMLCanvasElement, baca: () => Tampil, { tajam = 1, sendiri = false } = {}): () => void {
  const c = k.getContext("2d"); if (!c) return () => {};
  const { jari, menyatu, maskot } = baca(), skala = Math.min(window.devicePixelRatio || 1, 2.5) * tajam, besar = menyatu ? jariMekar(jari) : jari;
  k.width = k.height = Math.round(besar * 4 * skala); k.style.width = k.style.height = `${besar * 4}px`;
  const ambil = (j: number) => {
    const r = Math.round(Math.min(j * (j < 12 ? skala : Math.min(skala, 2.2)), 84)), kunci = `${KHUSUS[maskot] ? maskot : ""}${r}${sendiri ? k.id || Math.random() : ""}`;
    let p = pelukis.get(kunci); if (!p) { p = new (KHUSUS[maskot] ?? PelukisDenyut)(r, kanvasBaru); if (!sendiri) pelukis.set(kunci, p); } return p;
  };
  const b: Butir = { k, c, p: ambil(KHUSUS[maskot] ? besar : jari), m: besar > jari && maskot !== "asli" && maskot !== "bulat" ? ambil(besar) : null, skala, baca, jiwa: sendiri ? new Jiwa(Math.random() * 40) : utama, tampak: true, cap: "", utang: 0, lompat: tajam > 1, mulai: performance.now() };
  butir.add(b); pasangTatap();
  const io = typeof IntersectionObserver === "function" ? new IntersectionObserver(([e]) => { b.tampak = e.isIntersecting; if (b.tampak) jalan(); }) : null; io?.observe(k);
  gambar(b, tenang() ? { ...DIAM, ...bentukMaskot(maskot, menyatu, false) } : b.jiwa.maju(0, baca().suasana, menyatu, baca().sorot, maskot), document.documentElement.classList.contains("dark")); // bingkai pertama langsung, tidak pernah kosong
  jalan();
  return () => { butir.delete(b); io?.disconnect(); if (b.lompat) utama.mendarat(); };
}
