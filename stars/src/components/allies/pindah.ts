/** Gerak pindah tempat tokoh ALLIES: tiruan tokoh melompat melengkung dari tempat lama ke tempat baru, lalu mendarat. */

export type Kotak = { left: number; top: number; width: number; height: number };
export type Letak = { x: number; y: number };

export const tenang = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-diam");

/** Warna pelangi semua gambar tokoh memakai jam yang sama, jadi tidak meloncat saat tokoh pindah atau ditiru. */
export function selaraskan(el: Element) {
  if (typeof el.getAnimations !== "function") return;
  for (const a of el.getAnimations({ subtree: true })) if ((a as CSSAnimation).animationName === "tk-pelangi") a.startTime = 0;
}

const jepit = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const luwes = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Bingkai lompatan dalam koordinat relatif terhadap tempat tujuan. Murni, agar bisa diuji. */
export function bingkaiLompat(dari: Kotak, ke: Kotak, n = 16) {
  const dx = dari.left + dari.width / 2 - (ke.left + ke.width / 2), dy = dari.top + dari.height / 2 - (ke.top + ke.height / 2);
  const jarak = Math.hypot(dx, dy), tinggi = Math.min(110, jarak * 0.25), s0 = ke.width ? dari.width / ke.width : 1, arah = Math.sign(-dx);
  const bingkai = Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, e = luwes(t), udara = Math.sin(Math.PI * t), s = s0 + (1 - s0) * e;
    return { transform: `translate(${(dx * (1 - e)).toFixed(1)}px, ${(dy * (1 - e) - tinggi * udara).toFixed(1)}px) rotate(${(arah * 14 * Math.sin(2 * Math.PI * t)).toFixed(1)}deg) scale(${(s * (1 - 0.08 * udara)).toFixed(3)}, ${(s * (1 + 0.1 * udara)).toFixed(3)})` };
  });
  return { bingkai, lama: Math.round(jepit(380 + jarak * 0.35, 420, 820)), jarak };
}

let batalkan: (() => void) | null = null;
/** Kotak tokoh yang terlihat sekarang; saat sedang melompat, kotak tiruannya. */
export const kotakTokoh = (tokoh: HTMLElement | null): Kotak | null => {
  const r = (document.querySelector<HTMLElement>(".al-terbang") ?? tokoh)?.getBoundingClientRect();
  return r?.width ? r : null;
};

export function lompat(dari: Kotak, ke: HTMLElement, wadah: HTMLElement) {
  batalkan?.();
  const r = ke.getBoundingClientRect(), { bingkai, lama, jarak } = bingkaiLompat(dari, r);
  if (jarak < 4 || !r.width || typeof ke.animate !== "function") { ke.style.visibility = ""; return; }
  const tiruan = document.createElement("div");
  tiruan.className = "al-terbang"; tiruan.setAttribute("aria-hidden", "true");
  Object.assign(tiruan.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  if (ke.firstElementChild) tiruan.append(ke.firstElementChild.cloneNode(true));
  wadah.append(tiruan);
  selaraskan(tiruan);
  ke.style.visibility = "hidden";
  const gerak = tiruan.animate(bingkai, { duration: lama, easing: "linear", fill: "both" });
  const beres = () => { batalkan = null; gerak.onfinish = null; gerak.cancel(); tiruan.remove(); ke.style.visibility = ""; };
  gerak.onfinish = () => { beres(); ke.animate([{ transform: "scale(1.16, .8)" }, { transform: "scale(.94, 1.08)" }, { transform: "none" }], { duration: 260, easing: "ease-out" }); };
  batalkan = beres;
}

/* ---------- letak pilihan pengguna (diseret), disimpan di perangkat ini ---------- */
const KUNCI = "allies-letak";
export function bacaLetak(): Letak | null {
  try { const j = JSON.parse(localStorage.getItem(KUNCI) ?? "null") as Letak | null; return j && Number.isFinite(j.x) && Number.isFinite(j.y) ? { x: jepit(j.x, 0, 1), y: jepit(j.y, 0, 1) } : null; } catch { return null; }
}
export function simpanLetak(l: Letak | null) { try { if (l) localStorage.setItem(KUNCI, JSON.stringify(l)); else localStorage.removeItem(KUNCI); } catch { /* diblokir */ } }
/** Titik layar (px) menjadi pecahan layar, agar tetap di dalam layar saat ukuran atau arah HP berubah. */
export const keLetak = (x: number, y: number): Letak => ({ x: jepit(x / window.innerWidth, 0, 1), y: jepit(y / window.innerHeight, 0, 1) });
