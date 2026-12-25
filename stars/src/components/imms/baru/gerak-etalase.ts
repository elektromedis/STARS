/**
 * Gerak khusus Beranda versi 4.0.0 (Etalase): deret kartu dengan panah dan garis kemajuan, isi yang muncul bergiliran, dan pembanding geser.
 * Tanpa skrip semua isi tetap tampil: kelas .et-siap (penyembunyi awal) baru dipasang di sini.
 */
export function pasangEtalase(akar: HTMLElement, { mati = false }: { mati?: boolean } = {}): () => void {
  const layar = akar.closest<HTMLElement>(".imms-gulir"); if (!layar) return () => {};
  const putus = new AbortController(), opsi = { signal: putus.signal }, pengamat: { disconnect: () => void }[] = [];
  const mq = matchMedia("(prefers-reduced-motion: reduce)"), diam = () => mati || mq.matches || document.documentElement.classList.contains("a11y-diam");
  const $$ = <T extends Element = HTMLElement>(s: string, a: ParentNode = akar) => [...a.querySelectorAll<T>(s)];

  /* muncul bergiliran saat masuk layar */
  akar.classList.toggle("et-siap", !diam());
  const lihat = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("et-tampil"); lihat.unobserve(e.target); } }), { root: layar, rootMargin: "0px 0px -12% 0px" });
  $$(".et-giliran").forEach((e) => lihat.observe(e)); pengamat.push(lihat);
  mq.addEventListener("change", () => akar.classList.toggle("et-siap", !diam()), opsi);

  /* deret kartu */
  for (const d of $$("[data-deret]")) {
    const rel = d.querySelector<HTMLElement>(".et-rel"), [mundur, lanjut] = $$<HTMLButtonElement>(".et-panah button", d), maju = d.querySelector<HTMLElement>(".et-maju i"), kendali = d.querySelector<HTMLElement>(".et-kendali");
    if (!rel || !mundur || !lanjut || !maju || !kendali) continue;
    const cek = () => {
      const sisa = rel.scrollWidth - rel.clientWidth, b = rel.scrollWidth ? rel.clientWidth / rel.scrollWidth : 1;
      kendali.hidden = sisa < 4; mundur.disabled = rel.scrollLeft < 4; lanjut.disabled = rel.scrollLeft > sisa - 4;
      maju.style.width = `${b * 100}%`; maju.style.transform = `translateX(${sisa > 0 ? (rel.scrollLeft / sisa) * (1 / b - 1) * 100 : 0}%)`;
    };
    const geser = (arah: number) => { const k = rel.firstElementChild as HTMLElement | null, l = (k?.offsetWidth ?? 300) + 20; rel.scrollBy({ left: arah * Math.max(l, Math.floor(rel.clientWidth / l) * l), behavior: diam() ? "auto" : "smooth" }); };
    mundur.addEventListener("click", () => geser(-1), opsi); lanjut.addEventListener("click", () => geser(1), opsi);
    rel.addEventListener("scroll", cek, { ...opsi, passive: true });
    const besar = new ResizeObserver(cek); besar.observe(rel); pengamat.push(besar); cek();
  }

  /* pembanding: geser garis tengah (papan ketik lewat input range) */
  for (const b of $$(".et-banding")) { const r = b.querySelector<HTMLInputElement>("input"); r?.addEventListener("input", () => b.style.setProperty("--p", `${r.value}%`), opsi); }

  return () => { putus.abort(); pengamat.forEach((p) => p.disconnect()); akar.classList.remove("et-siap"); };
}
