/** Gerak pindah tempat tokoh ALLIES: tiruan tokoh melayang melengkung dari tempat lama ke tempat baru, lalu mendarat. */

export type Kotak = { left: number; top: number; width: number; height: number };
export type Letak = { x: number; y: number };

export const tenang = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-diam");

const jepit = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
/** Berangkat dan mendarat dengan kecepatan nol, jadi tidak ada sentakan. */
const luwes = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** Bingkai lompatan dalam koordinat relatif terhadap tempat tujuan. Murni, agar bisa diuji. */
export function bingkaiLompat(dari: Kotak, ke: Kotak, n = 32) {
  const dx = dari.left + dari.width / 2 - (ke.left + ke.width / 2), dy = dari.top + dari.height / 2 - (ke.top + ke.height / 2);
  const jarak = Math.hypot(dx, dy), tinggi = Math.min(120, jarak * 0.24), s0 = ke.width ? dari.width / ke.width : 1, arah = Math.sign(-dx);
  const bingkai = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, e = luwes(t), udara = Math.sin(Math.PI * e), s = (s0 + (1 - s0) * e) * (1 + 0.12 * udara); // di puncak lengkung ia mendekat ke layar
    return { transform: `translate(${(dx * (1 - e)).toFixed(2)}px, ${(dy * (1 - e) - tinggi * udara).toFixed(2)}px) rotate(${(arah * 7 * udara).toFixed(2)}deg) scale(${s.toFixed(4)})` };
  });
  return { bingkai, lama: Math.round(jepit(480 + jarak * 0.42, 540, 980)), jarak };
}

let batalkan: (() => void) | null = null;
/** Kotak tokoh yang terlihat sekarang; saat sedang melompat, kotak tiruannya. */
export const kotakTokoh = (tokoh: HTMLElement | null): Kotak | null => {
  const r = (document.querySelector<HTMLElement>(".al-terbang") ?? tokoh)?.getBoundingClientRect();
  return r?.width ? r : null;
};

export function lompat(dari: Kotak, ke: HTMLElement, wadah: HTMLElement, isi: (tiruan: HTMLElement) => () => void) {
  batalkan?.();
  const r = ke.getBoundingClientRect(), { bingkai, lama, jarak } = bingkaiLompat(dari, r);
  if (jarak < 4 || !r.width || typeof ke.animate !== "function") { ke.style.visibility = ""; return; }
  const tiruan = document.createElement("div");
  tiruan.className = "al-terbang"; tiruan.setAttribute("aria-hidden", "true");
  Object.assign(tiruan.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  wadah.append(tiruan);
  const padam = isi(tiruan);
  ke.style.visibility = "hidden";
  const gerak = tiruan.animate(bingkai, { duration: lama, easing: "linear", fill: "both" });
  const beres = () => { batalkan = null; gerak.onfinish = null; gerak.cancel(); padam(); tiruan.remove(); ke.style.visibility = ""; };
  gerak.onfinish = beres;
  batalkan = beres;
}

/* ---------- letak pilihan pengguna (diseret), disimpan di perangkat ini ---------- */
const KUNCI = "allies-letak", TEPI = 28; // TEPI = jarak pusat tokoh ke tepi layar, sama dengan .al-bebas
export function bacaLetak(): Letak | null {
  try { const j = JSON.parse(localStorage.getItem(KUNCI) ?? "null") as Letak | null; return j && Number.isFinite(j.x) && Number.isFinite(j.y) ? { x: jepit(j.x, 0, 1), y: jepit(j.y, 0, 1) } : null; } catch { return null; }
}
export function simpanLetak(l: Letak | null) { try { if (l) localStorage.setItem(KUNCI, JSON.stringify(l)); else localStorage.removeItem(KUNCI); } catch { /* diblokir */ } }
/** Satu langkah tombol panah dari kotak tokoh sekarang, tidak keluar layar. */
export const geserLetak = (k: Kotak, [ax, ay]: [number, number], langkah: number): Letak => keLetak(jepit(k.left + k.width / 2 + ax * langkah, TEPI, window.innerWidth - TEPI), jepit(k.top + k.height / 2 + ay * langkah, TEPI, window.innerHeight - TEPI));
/** Titik layar (px) menjadi pecahan layar, agar tetap di dalam layar saat ukuran atau arah HP berubah. */
export const keLetak = (x: number, y: number): Letak => ({ x: jepit(x / window.innerWidth, 0, 1), y: jepit(y / window.innerHeight, 0, 1) });
