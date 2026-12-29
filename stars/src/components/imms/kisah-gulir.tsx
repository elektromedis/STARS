"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Scrollytelling ringan untuk area gulir EMAS: setiap blok halaman muncul (morph: buram → tajam, naik, sudut membulat)
 * saat masuk layar, dan bilah kemajuan di atas mengikuti posisi gulir. Tanpa pustaka; mati bila "kurangi gerakan".
 */
export function KisahGulir() {
  const jangkar = useRef<HTMLSpanElement>(null);
  const path = usePathname();
  useEffect(() => {
    const gulir = jangkar.current?.closest<HTMLElement>(".imms-gulir, .emas-publik");
    if (!gulir) return;
    const bilah = document.querySelector<HTMLElement>(".emas-kemajuan > i");
    const diam = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-diam");
    let raf = 0;
    const kemajuan = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const maks = gulir.scrollHeight - gulir.clientHeight;
        const p = maks > 0 ? gulir.scrollTop / maks : 0;
        if (bilah) bilah.style.transform = `scaleX(${p})`;
        // Hanya ubah atribut & kirim event saat ambang terlewati, agar gulir tidak memicu hitung ulang gaya tiap frame.
        const lewat = gulir.scrollTop > 320 ? "1" : "0";
        if (gulir.dataset.tergulir !== lewat) {
          gulir.dataset.tergulir = lewat;
          window.dispatchEvent(new CustomEvent("emas:gulir", { detail: gulir.scrollTop }));
        }
      });
    };
    gulir.addEventListener("scroll", kemajuan, { passive: true }); kemajuan();
    if (diam) return () => gulir.removeEventListener("scroll", kemajuan);
    gulir.dataset.kisahSiap = "1";
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { (e.target as HTMLElement).dataset.tampak = "1"; io.unobserve(e.target); } },
      // Ambang 0, bukan persentase: blok yang jauh lebih tinggi dari layar (mis. tabel ratusan baris di HP) tidak pernah memperlihatkan 8% dirinya sekaligus, sehingga tersangkut tak terlihat.
      { root: gulir, rootMargin: "0px 0px -8% 0px", threshold: 0 });
    const pasang = () => gulir.querySelectorAll<HTMLElement>(".emas-morph-masuk > * > *, .emas-publik > * > section, [data-kisah]").forEach((el, i) => {
      if (el.dataset.tampak || el.closest(".emas-presentasi")) return;
      // Blok yang sudah dipasang oleh pengamat lama (saat pindah menu) diamati ulang di sini; dulu blok itu tersangkut tak terlihat → layar kosong.
      if (!el.dataset.kisahPasang) { el.dataset.kisahPasang = "1"; el.style.setProperty("--kisah-tunda", `${Math.min(i, 6) * 60}ms`); }
      io.observe(el);
    });
    pasang();
    const mo = new MutationObserver(pasang); mo.observe(gulir, { childList: true, subtree: true });
    // Jaring pengaman: apa pun yang sudah di layar tetapi belum tampil setelah 1,2 dtk langsung ditampilkan.
    const jaga = window.setTimeout(() => {
      const t = gulir.getBoundingClientRect();
      gulir.querySelectorAll<HTMLElement>("[data-kisah-pasang]:not([data-tampak])").forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top < t.bottom && r.bottom > t.top) el.dataset.tampak = "1";
      });
    }, 1200);
    return () => {
      gulir.removeEventListener("scroll", kemajuan); io.disconnect(); mo.disconnect(); cancelAnimationFrame(raf); clearTimeout(jaga);
      // Lepas tanda pada blok yang belum tampil agar pengamat halaman berikutnya memasangnya lagi.
      gulir.querySelectorAll<HTMLElement>("[data-kisah-pasang]:not([data-tampak])").forEach((el) => { delete el.dataset.kisahPasang; });
    };
  }, [path]);
  return <span ref={jangkar} hidden />;
}
