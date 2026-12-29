"use client";

import { useEffect, useRef, useState } from "react";
import { lukisAtom } from "./atom";
import { LogoEmas } from "./logo";

/**
 * Logo EMAS yang dirender langsung (real-time 3D) di <canvas>: tiga orbit atom dimiringkan di ruang dan berputar
 * dengan proyeksi perspektif; orbit/elektron di belakang inti tertutup inti, yang di depan lebih tebal dan terang. Berhenti saat tidak terlihat
 * (IntersectionObserver / tab tersembunyi) dan diganti logo SVG statis bila "kurangi gerakan" aktif.
 */
export function LogoEmasHidup({ ukuran = 96, className = "" }: { ukuran?: number; className?: string }) {
  const kanvas = useRef<HTMLCanvasElement>(null);
  const [diam, setDiam] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const cek = () => setDiam(mq.matches || document.documentElement.classList.contains("a11y-diam"));
    cek(); mq.addEventListener("change", cek);
    const mo = new MutationObserver(cek); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => { mq.removeEventListener("change", cek); mo.disconnect(); };
  }, []);

  useEffect(() => {
    if (diam) return;
    const c = kanvas.current; if (!c) return;
    const ctx = c.getContext("2d"); if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), S = ukuran * dpr;
    c.width = S; c.height = S;
    let tampak = true, rafId = 0;
    const io = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; if (tampak) jalan(); });
    io.observe(c);
    const gelap = () => document.documentElement.classList.contains("dark");
    function gambar(now: number) {
      ctx!.clearRect(0, 0, S, S);
      ctx!.save(); ctx!.translate(S / 2, S / 2);
      lukisAtom(ctx!, S / 100, now / 1000, gelap());
      ctx!.restore();
    }
    function jalan() {
      cancelAnimationFrame(rafId);
      let akhir = 0;
      // Dibatasi ±30 fps: gerak tetap halus, beban CPU separuhnya.
      const langkah = (now: number) => { if (!tampak || document.hidden) return; if (now - akhir >= 32) { akhir = now; gambar(now); } rafId = requestAnimationFrame(langkah); };
      rafId = requestAnimationFrame(langkah);
    }
    const lihat = () => { if (!document.hidden && tampak) jalan(); };
    document.addEventListener("visibilitychange", lihat);
    gambar(performance.now()); // bingkai pertama langsung, agar logo tidak pernah tampak kosong
    jalan();
    return () => { cancelAnimationFrame(rafId); io.disconnect(); document.removeEventListener("visibilitychange", lihat); };
  }, [diam, ukuran]);

  if (diam) return <LogoEmas ukuran={ukuran} className={className} />;
  return <canvas ref={kanvas} width={ukuran} height={ukuran} style={{ width: ukuran, height: ukuran }} className={`emas-logo-hidup ${className}`} role="img" aria-label="Logo EMAS" />;
}
