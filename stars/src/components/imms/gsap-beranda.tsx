"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";

/**
 * Gerak Beranda dengan GSAP, dipicu IntersectionObserver (24 Des 2026; sebelumnya ScrollTrigger, yang posisinya bisa meleset
 * sehingga angka berhenti di 0):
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
    const gerak = new Map<Element, gsap.core.Tween>();
    const lihat = new IntersectionObserver((daftar) => {
      for (const x of daftar) if (x.isIntersecting) { lihat.unobserve(x.target); gerak.get(x.target)?.play(); }
    }, { rootMargin: "0px 0px -5% 0px" });
    const saatTampak = (el: Element, t: gsap.core.Tween) => { gerak.set(el, t); lihat.observe(el); };
    const asli = new Map<HTMLElement, string>();
    const ctx = gsap.context(() => {
      akar.querySelectorAll<HTMLElement>("[data-gsap-kata]").forEach((h) => {
        h.dataset.gsapKata = "1";
        saatTampak(h, gsap.fromTo(h.querySelectorAll(".emas-kata"), { opacity: 0, y: 18, filter: "blur(8px)" },
          { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.7, ease: "power3.out", stagger: 0.09, paused: true }));
      });
      akar.querySelectorAll<HTMLElement>("[data-gsap-blur]").forEach((p) => {
        saatTampak(p, gsap.fromTo(p, { opacity: 0, y: 12, filter: "blur(10px)" },
          { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.9, ease: "power2.out", delay: 0.25, paused: true }));
      });
      akar.querySelectorAll<HTMLElement>(".emas-kisah-gumpal b, .angka").forEach((el) => {
        if (el.childElementCount) return;
        const teks = el.textContent ?? "";
        if (!/\d/.test(teks)) return;
        asli.set(el, teks);
        const nilai = { p: 0 };
        const tulis = () => { el.textContent = teks.replace(/\d+/g, (d) => String(Math.round(Number(d) * nilai.p))); };
        tulis();
        saatTampak(el, gsap.to(nilai, { p: 1, duration: 1.4, ease: "power2.out", onUpdate: tulis, onComplete: () => { el.textContent = teks; }, paused: true }));
      });
    }, akar);
    return () => { lihat.disconnect(); ctx.revert(); asli.forEach((v, el) => { el.textContent = v; }); };
  }, []);
  return <span ref={jangkar} hidden />;
}

/** Pecah teks jadi kata (span) agar bisa dianimasikan satu per satu; pembaca layar tetap membaca kalimat utuh. */
export function KataKata({ teks }: { teks: string }) {
  const kata = teks.split(/(\s+)/).filter(Boolean);
  return <>{kata.map((k, i) => /\s/.test(k) ? k : <span key={i} className="emas-kata">{k}</span>)}</>;
}
