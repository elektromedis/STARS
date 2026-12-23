"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * Gerak Beranda dengan GSAP + ScrollTrigger (23 Des 2026):
 * - judul cerita EMAS muncul per kata (naik + buram → tajam) saat digulir ke layar,
 * - keterangan di bawahnya masuk dengan efek buram → tajam (blur in),
 * - angka (kartu ringkasan & bulatan 3D) menghitung naik dari 0.
 * Mati bila pengguna memilih gerak dikurangi; tanpa skrip semua teks tetap tampil apa adanya.
 */
export function GsapBeranda() {
  const jangkar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const akar = jangkar.current?.parentElement;
    if (!akar) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-diam")) return;
    gsap.registerPlugin(ScrollTrigger);
    const scroller = akar.closest<HTMLElement>(".imms-gulir, .emas-publik") ?? undefined;
    const asli = new Map<HTMLElement, string>();
    const ctx = gsap.context(() => {
      akar.querySelectorAll<HTMLElement>("[data-gsap-kata]").forEach((h) => {
        h.dataset.gsapKata = "1";
        gsap.fromTo(h.querySelectorAll(".emas-kata"), { opacity: 0, y: 18, filter: "blur(8px)" },
          { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "power3.out", stagger: 0.09,
            scrollTrigger: { trigger: h, scroller, start: "top 90%", toggleActions: "play none none none" } });
      });
      akar.querySelectorAll<HTMLElement>("[data-gsap-blur]").forEach((p) => {
        gsap.fromTo(p, { opacity: 0, y: 12, filter: "blur(10px)" },
          { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.9, ease: "power2.out", delay: 0.25,
            scrollTrigger: { trigger: p, scroller, start: "top 92%", toggleActions: "play none none none" } });
      });
      akar.querySelectorAll<HTMLElement>(".emas-kisah-gumpal b, .angka").forEach((el) => {
        if (el.childElementCount) return;
        const teks = el.textContent ?? "";
        if (!/\d/.test(teks)) return;
        asli.set(el, teks);
        const nilai = { p: 0 };
        const tulis = () => { el.textContent = teks.replace(/\d+/g, (d) => String(Math.round(Number(d) * nilai.p))); };
        tulis();
        gsap.to(nilai, { p: 1, duration: 1.4, ease: "power2.out", onUpdate: tulis, onComplete: () => { el.textContent = teks; },
          scrollTrigger: { trigger: el, scroller, start: "top 95%", toggleActions: "play none none none" } });
      });
    }, akar);
    // Tata letak bisa bergeser setelah gambar/galeri dimuat: hitung ulang posisi pemicu.
    const t = window.setTimeout(() => ScrollTrigger.refresh(), 600);
    return () => { clearTimeout(t); ctx.revert(); asli.forEach((v, el) => { el.textContent = v; }); };
  }, []);
  return <span ref={jangkar} hidden />;
}

/** Pecah teks jadi kata (span) agar bisa dianimasikan satu per satu; pembaca layar tetap membaca kalimat utuh. */
export function KataKata({ teks }: { teks: string }) {
  const kata = teks.split(/(\s+)/).filter(Boolean);
  return <>{kata.map((k, i) => /\s/.test(k) ? k : <span key={i} className="emas-kata">{k}</span>)}</>;
}
