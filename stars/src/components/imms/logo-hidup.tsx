"use client";

import { useEffect, useRef, useState } from "react";
import { LogoEmas } from "./logo";

/**
 * Logo EMAS yang dirender langsung (real-time) di <canvas>: tiga orbit atom berputar dalam ruang 3D semu,
 * elektron meninggalkan jejak cahaya, inti berdenyut dengan palang medis. Berhenti saat tidak terlihat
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
    const t0 = performance.now();
    let tampak = true, rafId = 0;
    const io = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; if (tampak) jalan(); });
    io.observe(c);
    const gelap = () => document.documentElement.classList.contains("dark");
    const ORBIT = [{ sudut: 90, cepat: 0.9 }, { sudut: 30, cepat: 1.15 }, { sudut: 150, cepat: 0.75 }];
    const JEJAK = 8; // jejak cahaya lebih pendek: lebih ringan digambar
    function gambar(now: number) {
      const t = (now - t0) / 1000, k = S / 100;
      ctx!.clearRect(0, 0, S, S);
      ctx!.save(); ctx!.translate(S / 2, S / 2);
      const goyang = Math.sin(t * 0.6) * 0.12; // kemiringan 3D semu
      ORBIT.forEach((o, i) => {
        const a = (o.sudut * Math.PI) / 180 + Math.sin(t * 0.25 + i) * 0.05;
        const ry = 17 * (1 + goyang * (i - 1));
        const g = ctx!.createLinearGradient(-46 * k, -46 * k, 46 * k, 46 * k);
        g.addColorStop(0, "#22d3ee"); g.addColorStop(0.5, "#3b82f6"); g.addColorStop(1, "#8b5cf6");
        ctx!.save(); ctx!.rotate(a);
        ctx!.beginPath(); ctx!.ellipse(0, 0, 46 * k, ry * k, 0, 0, Math.PI * 2);
        ctx!.strokeStyle = g; ctx!.lineWidth = 3.6 * k; ctx!.globalAlpha = 0.85; ctx!.stroke();
        // elektron + jejak cahaya
        for (let j = JEJAK; j >= 0; j--) {
          const th = t * o.cepat * 2 + i * 2.1 - j * 0.045;
          const x = 46 * k * Math.cos(th), y = ry * k * Math.sin(th);
          const depan = Math.sin(th) > 0; // separuh orbit di depan inti
          ctx!.globalAlpha = j === 0 ? 1 : (1 - j / JEJAK) * 0.35;
          ctx!.beginPath(); ctx!.arc(x, y, (j === 0 ? 6 : 5 - j * 0.25) * k * (depan ? 1.08 : 0.9), 0, Math.PI * 2);
          ctx!.fillStyle = j === 0 ? "#2dd4bf" : "#67e8f9"; ctx!.fill();
          if (j === 0) { ctx!.lineWidth = 1.5 * k; ctx!.strokeStyle = gelap() ? "#0b0d14" : "#ffffff"; ctx!.stroke(); }
        }
        ctx!.restore();
      });
      // inti berdenyut
      const r = 15 * k * (1 + Math.sin(t * 2.1) * 0.05);
      ctx!.globalAlpha = 0.35; ctx!.beginPath(); ctx!.arc(0, 0, r * 1.6, 0, Math.PI * 2);
      const halo = ctx!.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.6); halo.addColorStop(0, "rgba(45,212,191,.7)"); halo.addColorStop(1, "rgba(45,212,191,0)");
      ctx!.fillStyle = halo; ctx!.fill();
      ctx!.globalAlpha = 1;
      const inti = ctx!.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r);
      inti.addColorStop(0, "#5eead4"); inti.addColorStop(1, "#0891b2");
      ctx!.beginPath(); ctx!.arc(0, 0, r, 0, Math.PI * 2); ctx!.fillStyle = inti; ctx!.fill();
      ctx!.lineWidth = 3 * k; ctx!.strokeStyle = "#3b82f6"; ctx!.stroke();
      const p = r / 15; ctx!.fillStyle = "#fff";
      ctx!.fillRect(-4 * k * p, -10 * k * p, 8 * k * p, 20 * k * p); ctx!.fillRect(-10 * k * p, -4 * k * p, 20 * k * p, 8 * k * p);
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
