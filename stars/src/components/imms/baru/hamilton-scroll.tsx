"use client";

import { useEffect, useRef } from "react";

const FOTO_HAMILTON = "https://media.ffycdn.net/eu/hamilton-medical-ag/hPkiUEfTT3SVb96ZhaiQ.png?width=1600&quality=72";

export function HamiltonScroll({ id, style }: { id: string; style?: React.CSSProperties }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const keterangan = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = section.current, el = canvas.current, ctx = el?.getContext("2d");
    if (!host || !el || !ctx) return;
    const scroller = host.closest<HTMLElement>(".imms-gulir");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const photo = new Image();
    let loaded = false, raf = 0, width = 0, height = 0, dead = false;
    photo.onload = () => { loaded = true; draw(); };
    photo.onerror = () => draw();
    photo.src = FOTO_HAMILTON;

    const draw = () => {
      if (dead || !el.width || !el.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = el.clientWidth, h = el.clientHeight;
      if (!w || !h) return;
      if (w !== width || h !== height) {
        width = w; height = h; el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const glow = ctx.createRadialGradient(w * .5, h * .42, 20, w * .5, h * .48, Math.max(w, h) * .62);
      glow.addColorStop(0, "#15201f"); glow.addColorStop(1, "#080d0c");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

      const p = reduced.matches ? 0 : Number(host.dataset.progress || 0);
      const spread = Math.sin(Math.PI * Math.max(0, Math.min(1, p)));
      const dw = Math.min(w * .76, h * .78 * 1.15), dh = Math.min(h * .74, dw / 1.05);
      const iw = loaded ? photo.naturalWidth : 4, ih = loaded ? photo.naturalHeight : 5;
      const scale = Math.min(dw / iw, dh / ih), imageW = iw * scale, imageH = ih * scale;
      const x = (w - imageW) / 2, y = h * .45 - imageH / 2;
      const n = 28, sw = iw / n;
      if (loaded) {
        for (let i = 0; i < n; i++) {
          const shift = spread * Math.sin((i / (n - 1)) * Math.PI * 4) * Math.min(20, w * .025);
          const drop = spread * (i - (n - 1) / 2) * Math.min(1.15, h * .0014);
          const sx = i * sw, sx2 = i === n - 1 ? iw - sx : sw;
          ctx.save();
          ctx.shadowColor = "rgba(112,222,215,.18)";
          ctx.shadowBlur = spread * 9;
          ctx.drawImage(photo, sx, 0, sx2, ih, x + i * imageW / n + shift, y + drop, imageW / n + .5, imageH);
          ctx.restore();
        }
      } else {
        const bx = w * .25, by = h * .2, bw = w * .5, bh = h * .5;
        ctx.fillStyle = "#e8eceb"; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 38); ctx.fill();
        ctx.fillStyle = "#10191c"; ctx.beginPath(); ctx.roundRect(bx + bw*.13, by + bh*.1, bw*.74, bh*.62, 14); ctx.fill();
        ctx.fillStyle = "#267f9f"; ctx.fillRect(bx + bw*.16, by + bh*.17, bw*.68, bh*.49);
        ctx.fillStyle = "#15263b"; ctx.beginPath(); ctx.arc(bx + bw*.78, by + bh*.82, bw*.07, 0, Math.PI*2); ctx.fill();
      }
      ctx.fillStyle = "rgba(163,220,214,.72)";
      ctx.font = "600 11px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.textAlign = "center"; ctx.fillText("HAMILTON C3  ·  2.5D SLICE", w / 2, h * .84);
    };
    const progress = () => {
      const r = host.getBoundingClientRect();
      const rootTop = scroller?.getBoundingClientRect().top ?? 0;
      const vh = scroller?.clientHeight ?? window.innerHeight;
      const relTop = r.top - rootTop;
      const p = Math.max(0, Math.min(1, (vh - relTop) / Math.max(1, r.height - vh)));
      host.dataset.progress = String(p);
      if (keterangan.current) keterangan.current.textContent = p < .28 ? "Dari bentuk utuh, detail alat mulai terbuka." : p < .72 ? "Potongan vertikal bergerak mengikuti gulir." : "Slice kembali menyatu pada akhir adegan.";
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); });
    };
    const observer = new ResizeObserver(progress);
    observer.observe(host);
    if (scroller) scroller.addEventListener("scroll", progress, { passive: true });
    else window.addEventListener("scroll", progress, { passive: true });
    window.addEventListener("resize", progress, { passive: true });
    progress();
    return () => {
      dead = true; cancelAnimationFrame(raf); observer.disconnect();
      scroller?.removeEventListener("scroll", progress);
      window.removeEventListener("scroll", progress); window.removeEventListener("resize", progress);
      photo.onload = null; photo.onerror = null;
    };
  }, []);

  return (
    <section ref={section} id={id} className="eb-hamilton-scroll" aria-labelledby="eb-hamilton-title" data-hal-beranda="hamilton" style={style}>
      <div className="eb-hamilton-panggung">
        <canvas ref={canvas} aria-label="Animasi slice 2.5D ventilator Hamilton C3" role="img" />
        <div className="eb-hamilton-kata">
          <p>SESI GULIR 6 · VENTILATOR</p>
          <h2 id="eb-hamilton-title">Hamilton C3.</h2>
          <span ref={keterangan}>Dari bentuk utuh, detail alat mulai terbuka.</span>
        </div>
        <span className="eb-hamilton-sumber">Referensi visual: Hamilton Medical</span>
      </div>
    </section>
  );
}
