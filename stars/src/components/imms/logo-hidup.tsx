"use client";

import { useEffect, useRef, useState } from "react";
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
    const t0 = performance.now();
    let tampak = true, rafId = 0;
    const io = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; if (tampak) jalan(); });
    io.observe(c);
    const gelap = () => document.documentElement.classList.contains("dark");
    // Model 3D: tiga orbit (lingkaran) dimiringkan di ruang, seluruh atom berputar pelan pada sumbu tegak,
    // lalu diproyeksikan dengan perspektif. Bagian orbit/elektron di belakang inti digambar lebih dulu dan lebih redup.
    const ORBIT = [{ az: 0, cepat: 0.9 }, { az: Math.PI / 3, cepat: 1.15 }, { az: (2 * Math.PI) / 3, cepat: 0.75 }];
    const MIRING = 1.2, R = 40, F = 220, N = 56;
    type T = { x: number; y: number; z: number };
    const putar = (p: T, yaw: number, pitch: number): T => {
      const x1 = p.x * Math.cos(yaw) + p.z * Math.sin(yaw), z1 = -p.x * Math.sin(yaw) + p.z * Math.cos(yaw);
      const y2 = p.y * Math.cos(pitch) - z1 * Math.sin(pitch), z2 = p.y * Math.sin(pitch) + z1 * Math.cos(pitch);
      return { x: x1, y: y2, z: z2 };
    };
    const titikOrbit = (az: number, th: number): T => {
      // lingkaran di bidang XY, dimiringkan pada sumbu X, lalu diputar az pada sumbu Z
      const x0 = R * Math.cos(th), y0 = R * Math.sin(th) * Math.cos(MIRING), z0 = R * Math.sin(th) * Math.sin(MIRING);
      return { x: x0 * Math.cos(az) - y0 * Math.sin(az), y: x0 * Math.sin(az) + y0 * Math.cos(az), z: z0 };
    };
    function gambar(now: number) {
      const t = (now - t0) / 1000, k = S / 100;
      const yaw = t * 0.55, pitch = 0.32 + Math.sin(t * 0.4) * 0.12;
      const proyek = (p: T) => { const q = putar(p, yaw, pitch), s2 = F / (F + q.z); return { x: q.x * s2 * k, y: q.y * s2 * k, z: q.z, s: s2 }; };
      ctx!.clearRect(0, 0, S, S);
      ctx!.save(); ctx!.translate(S / 2, S / 2);
      const garis = ctx!.createLinearGradient(-46 * k, -46 * k, 46 * k, 46 * k);
      garis.addColorStop(0, "#22d3ee"); garis.addColorStop(0.5, "#3b82f6"); garis.addColorStop(1, "#8b5cf6");
      const elektron = ORBIT.map((o, i) => proyek(titikOrbit(o.az, t * o.cepat * 2 + i * 2.1)));
      const gambarOrbit = (depan: boolean) => ORBIT.forEach((o) => {
        let prev = proyek(titikOrbit(o.az, 0));
        for (let j = 1; j <= N; j++) {
          const cur = proyek(titikOrbit(o.az, (j / N) * Math.PI * 2));
          const zTengah = (prev.z + cur.z) / 2;
          if ((zTengah < 0) === depan) {
            ctx!.beginPath(); ctx!.moveTo(prev.x, prev.y); ctx!.lineTo(cur.x, cur.y);
            ctx!.strokeStyle = garis; ctx!.lineCap = "round";
            ctx!.lineWidth = (depan ? 3.8 : 2.6) * k * ((prev.s + cur.s) / 2);
            ctx!.globalAlpha = depan ? 0.95 : 0.4; ctx!.stroke();
          }
          prev = cur;
        }
      });
      const gambarElektron = (depan: boolean) => elektron.forEach((e) => {
        if ((e.z < 0) !== depan) return;
        ctx!.globalAlpha = depan ? 1 : 0.55;
        const r = 6 * k * e.s;
        const g = ctx!.createRadialGradient(e.x - r * 0.3, e.y - r * 0.3, r * 0.1, e.x, e.y, r);
        g.addColorStop(0, "#a7f3d0"); g.addColorStop(1, "#14b8a6");
        ctx!.beginPath(); ctx!.arc(e.x, e.y, r, 0, Math.PI * 2); ctx!.fillStyle = g; ctx!.fill();
        ctx!.lineWidth = 1.4 * k; ctx!.strokeStyle = gelap() ? "#0b0d14" : "#ffffff"; ctx!.stroke();
      });
      gambarOrbit(false); gambarElektron(false);
      // inti: bola bercahaya dengan palang medis
      const r = 15 * k * (1 + Math.sin(t * 2.1) * 0.05);
      ctx!.globalAlpha = 0.35; ctx!.beginPath(); ctx!.arc(0, 0, r * 1.6, 0, Math.PI * 2);
      const halo = ctx!.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.6); halo.addColorStop(0, "rgba(45,212,191,.7)"); halo.addColorStop(1, "rgba(45,212,191,0)");
      ctx!.fillStyle = halo; ctx!.fill();
      ctx!.globalAlpha = 1;
      const inti = ctx!.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r);
      inti.addColorStop(0, "#99f6e4"); inti.addColorStop(0.55, "#14b8a6"); inti.addColorStop(1, "#0e7490");
      ctx!.beginPath(); ctx!.arc(0, 0, r, 0, Math.PI * 2); ctx!.fillStyle = inti; ctx!.fill();
      ctx!.lineWidth = 2.6 * k; ctx!.strokeStyle = "#3b82f6"; ctx!.stroke();
      const p = r / 15; ctx!.fillStyle = "#fff";
      ctx!.fillRect(-4 * k * p, -10 * k * p, 8 * k * p, 20 * k * p); ctx!.fillRect(-10 * k * p, -4 * k * p, 20 * k * p, 8 * k * p);
      gambarOrbit(true); gambarElektron(true);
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
