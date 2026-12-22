"use client";

import { useEffect, useRef } from "react";
import type { KodeAnimasi } from "@/lib/emas-cms";

/**
 * Panggung Beranda EMAS dengan animasi pilihan CMS. Semua animasi:
 * - berhenti saat panggung tidak terlihat atau tab disembunyikan, dan mati bila pengguna memilih gerak dikurangi;
 * - hanya memakai transform/opacity (CSS) atau satu canvas 2D (3D titik & partikel), tanpa pustaka tambahan.
 */
export function AnimasiBeranda({ jenis, className, label, children }: { jenis: KodeAnimasi; className: string; label: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);

  // Status jalan (untuk CSS) + posisi kursor (hero, spotlight, 3D).
  useEffect(() => {
    const el = ref.current;
    if (!el || jenis === "mati" || jenis === "bawaan") return;
    let tampak = false;
    const atur = () => { el.dataset.jalan = tampak && document.visibilityState === "visible" ? "1" : "0"; };
    const io = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; atur(); });
    io.observe(el);
    document.addEventListener("visibilitychange", atur);
    let rf = 0;
    const gerak = (e: PointerEvent) => {
      const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      cancelAnimationFrame(rf);
      rf = requestAnimationFrame(() => {
        el.style.setProperty("--ax", x.toFixed(3)); el.style.setProperty("--ay", y.toFixed(3));
        el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`); el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        if (jenis === "hero") { el.style.setProperty("--ry", `${((x - 0.5) * 10).toFixed(2)}deg`); el.style.setProperty("--rx", `${((0.5 - y) * 8).toFixed(2)}deg`); }
      });
    };
    const lepas = () => { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); };
    el.addEventListener("pointermove", gerak);
    el.addEventListener("pointerleave", lepas);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", atur); el.removeEventListener("pointermove", gerak); el.removeEventListener("pointerleave", lepas); cancelAnimationFrame(rf); };
  }, [jenis]);

  // Canvas: bola titik 3D berputar (real-time 3D rendering) atau jaringan partikel.
  useEffect(() => {
    const cv = kanvas.current, el = ref.current;
    if (!cv || !el || (jenis !== "3d" && jenis !== "partikel")) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    let w = 0, h = 0, rf = 0, t0 = performance.now();
    const ukur = () => { const r = cv.getBoundingClientRect(); w = r.width; h = r.height; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    ukur();
    const ro = new ResizeObserver(ukur); ro.observe(cv);
    const warna = getComputedStyle(el).getPropertyValue("--aksen").trim() || "#0a84ff";
    // Titik bola: spiral Fibonacci. Partikel: posisi acak + kecepatan.
    const N = jenis === "3d" ? 420 : Math.min(70, Math.round((w * h) / 9000) + 20);
    const titik = Array.from({ length: N }, (_, i) => {
      if (jenis === "3d") { const y = 1 - (2 * (i + 0.5)) / N, r = Math.sqrt(1 - y * y), a = i * 2.399963; return { x: Math.cos(a) * r, y, z: Math.sin(a) * r, vx: 0, vy: 0 }; }
      return { x: Math.random() * w, y: Math.random() * h, z: 0, vx: (Math.random() - 0.5) * 0.35, vy: (Math.random() - 0.5) * 0.35 };
    });
    const gambar = (kini: number) => {
      rf = requestAnimationFrame(gambar);
      if (el.dataset.jalan !== "1") return;
      const dt = Math.min(50, kini - t0); t0 = kini;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = warna; ctx.strokeStyle = warna;
      if (jenis === "3d") {
        const ax = Number(el.style.getPropertyValue("--ax") || 0.5), ay = Number(el.style.getPropertyValue("--ay") || 0.5);
        const rotY = kini * 0.00025 + (ax - 0.5) * 1.6, rotX = (ay - 0.5) * 1.2 + 0.35;
        const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
        const R = Math.min(w, h) * 0.42, ox = w / 2, oy = h / 2;
        for (const p of titik) {
          const x1 = p.x * cy - p.z * sy, z1 = p.x * sy + p.z * cy;
          const y2 = p.y * cx - z1 * sx, z2 = p.y * sx + z1 * cx;
          const sk = 2.2 / (2.2 + z2); // perspektif
          ctx.globalAlpha = 0.15 + 0.6 * ((1 - z2) / 2);
          ctx.beginPath(); ctx.arc(ox + x1 * R * sk, oy + y2 * R * sk, 1.6 * sk, 0, 6.283); ctx.fill();
        }
      } else {
        for (const p of titik) { p.x += p.vx * dt * 0.06; p.y += p.vy * dt * 0.06; if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1; }
        for (let i = 0; i < titik.length; i++) {
          const a = titik[i];
          ctx.globalAlpha = 0.55; ctx.beginPath(); ctx.arc(a.x, a.y, 1.8, 0, 6.283); ctx.fill();
          for (let j = i + 1; j < titik.length; j++) {
            const b = titik[j], d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 110) { ctx.globalAlpha = 0.28 * (1 - d / 110); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
          }
        }
      }
      ctx.globalAlpha = 1;
    };
    rf = requestAnimationFrame(gambar);
    return () => { cancelAnimationFrame(rf); ro.disconnect(); };
  }, [jenis]);

  return (
    <section ref={ref} className={`${className} emas-anim`} data-anim={jenis} data-jalan="0" aria-label={label}>
      {(jenis === "3d" || jenis === "partikel") && <canvas ref={kanvas} className="emas-anim-kanvas" aria-hidden />}
      {jenis === "morph" && <div className="emas-anim-morph" aria-hidden><i /><i /><i /></div>}
      {jenis === "aurora" && <div className="emas-anim-aurora" aria-hidden><i /><i /><i /></div>}
      {(jenis === "spotlight" || jenis === "hero") && <div className="emas-anim-sorot" aria-hidden />}
      <div className="emas-anim-isi">{children}</div>
    </section>
  );
}
