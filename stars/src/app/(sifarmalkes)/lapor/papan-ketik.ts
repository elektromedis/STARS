/** Isian teks tetap terlihat saat papan ketik HP atau tablet muncul (Lapor EMAS).
 *  Halaman EMAS terkunci setinggi layar dan hanya .emas-publik yang bergulir, sedangkan papan ketik iPhone, iPad, dan Android
 *  menutupi bagian bawah tanpa mengecilkan halaman. Maka: isian yang disentuh dinaikkan ke bawah bilah kemajuan sebelum papan
 *  ketik muncul, dan setinggi papan ketik ditambahkan di bawah agar isian terakhir masih bisa digulir naik. */
const TEKS = "textarea, input:not([type=radio]):not([type=checkbox]):not([type=file]):not([type=hidden])";
const PAPAN_MIN = 120; // selisih tinggi di bawah ini berasal dari bilah alamat, bukan papan ketik

export function pasangPapanKetik(form: HTMLElement): () => void {
  const area = form.closest<HTMLElement>(".emas-publik"), vv = window.visualViewport;
  if (!area) return () => {};
  let papan = 0;

  const naikkan = (paksa: boolean) => {
    const el = document.activeElement;
    if (!(el instanceof HTMLElement) || !form.contains(el) || !el.matches(TEKS)) return;
    const kolom = el.closest(".ls-kolom") ?? el, bilah = form.querySelector<HTMLElement>(".ls-kemajuan");
    const lengket = bilah && getComputedStyle(bilah).position === "sticky" ? bilah.offsetHeight + 8 : 0;
    const atas = Math.max(area.getBoundingClientRect().top, vv?.offsetTop ?? 0) + lengket + 12;
    const bawah = (vv ? vv.offsetTop + vv.height : window.innerHeight) - 12, r = el.getBoundingClientRect();
    // Sebelum papan ketik muncul, anggap separuh bawah layar akan tertutup.
    const batas = paksa ? Math.min(bawah, atas + (window.innerHeight - atas) * 0.4) : bawah;
    if (r.top >= atas && r.bottom <= batas) return;
    area.scrollTop += kolom.getBoundingClientRect().top - atas;
  };

  const sentuh = window.matchMedia("(any-pointer: coarse)");
  const fokus = () => { if (sentuh.matches) naikkan(true); };
  const ukur = () => {
    if (!vv || vv.scale > 1.05) return; // layar sedang diperbesar dengan dua jari
    const baru = window.innerHeight - vv.height > PAPAN_MIN ? Math.round(window.innerHeight - vv.height) : 0;
    if (baru !== papan) { papan = baru; area.style.paddingBottom = papan ? `${papan + 24}px` : ""; }
    if (papan) naikkan(false);
  };
  form.addEventListener("focusin", fokus);
  vv?.addEventListener("resize", ukur);
  return () => { form.removeEventListener("focusin", fokus); vv?.removeEventListener("resize", ukur); area.style.paddingBottom = ""; };
}
