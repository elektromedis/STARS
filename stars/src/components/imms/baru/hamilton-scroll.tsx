"use client";

import { useEffect, useRef } from "react";

const JUMLAH_BINGKAI = 90;
const URL_BINGKAI = (nomor: number) =>
  `https://www.hamilton-medical.com/.webrotate/images/C3_360deg%20Rotation_${String(nomor).padStart(4, "0")}.jpg?imagesRoot=c8903498-86fe-46d5-b2e1-227ce9770425`;

export function HamiltonScroll({ id, style }: { id: string; style?: React.CSSProperties }) {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const keterangan = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = section.current, el = canvas.current, ctx = el?.getContext("2d");
    if (!host || !el || !ctx) return;
    const scroller = host.closest<HTMLElement>(".imms-gulir");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const frames = new Array<HTMLImageElement | undefined>(JUMLAH_BINGKAI);
    const loaded = new Set<number>();
    const requested = new Set<number>();
    let raf = 0, width = 0, height = 0, dead = false, target = 0;

    const requestFrame = (index: number) => {
      if (index < 0 || index >= JUMLAH_BINGKAI || requested.has(index)) return;
      requested.add(index);
      const image = new Image();
      frames[index] = image;
      image.onload = () => {
        if (dead) return;
        loaded.add(index);
        draw();
      };
      image.onerror = () => { requested.delete(index); };
      image.src = URL_BINGKAI(index);
    };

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
      const desired = Math.round(p * (JUMLAH_BINGKAI - 1));
      let current = desired;
      if (!loaded.has(current)) {
        let distance = 1;
        while (distance < JUMLAH_BINGKAI && !loaded.has(current)) {
          const left = desired - distance, right = desired + distance;
          if (left >= 0 && loaded.has(left)) current = left;
          else if (right < JUMLAH_BINGKAI && loaded.has(right)) current = right;
          distance++;
        }
      }
      const image = frames[current];
      if (image && loaded.has(current)) {
        const maxW = Math.min(w * .78, h * .78 * 1.22);
        const maxH = Math.min(h * .76, maxW / (image.naturalWidth / image.naturalHeight));
        const scale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight);
        const imageW = image.naturalWidth * scale, imageH = image.naturalHeight * scale;
        const zoom = 1 + Math.sin(Math.PI * p) * .012;
        const tilt = Math.sin(Math.PI * p) * .006;
        ctx.save();
        ctx.translate(w / 2, h * .45);
        ctx.rotate(tilt);
        ctx.scale(zoom, zoom);
        ctx.shadowColor = "rgba(0,0,0,.26)";
        ctx.shadowBlur = 22;
        ctx.shadowOffsetY = 12;
        ctx.drawImage(image, -imageW / 2, -imageH / 2, imageW, imageH);
        ctx.restore();
      } else {
        const bx = w * .25, by = h * .2, bw = w * .5, bh = h * .5;
        ctx.fillStyle = "#e8eceb"; ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 38); ctx.fill();
        ctx.fillStyle = "#10191c"; ctx.beginPath(); ctx.roundRect(bx + bw*.13, by + bh*.1, bw*.74, bh*.62, 14); ctx.fill();
        ctx.fillStyle = "#267f9f"; ctx.fillRect(bx + bw*.16, by + bh*.17, bw*.68, bh*.49);
        ctx.fillStyle = "#15263b"; ctx.beginPath(); ctx.arc(bx + bw*.78, by + bh*.82, bw*.07, 0, Math.PI*2); ctx.fill();
      }
      ctx.fillStyle = "rgba(163,220,214,.72)";
      ctx.font = "600 11px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.textAlign = "center"; ctx.fillText("HAMILTON C3  ·  360°", w / 2, h * .84);
    };

    const progress = () => {
      const r = host.getBoundingClientRect();
      const rootTop = scroller?.getBoundingClientRect().top ?? 0;
      const vh = scroller?.clientHeight ?? window.innerHeight;
      const relTop = r.top - rootTop;
      const p = Math.max(0, Math.min(1, (vh - relTop) / Math.max(1, r.height - vh)));
      host.dataset.progress = String(p);
      target = Math.round(p * (JUMLAH_BINGKAI - 1));
      // Load a small neighborhood around the scroll-selected frame. This keeps
      // the opening light while allowing the full Hamilton turntable to stream in.
      for (let offset = -2; offset <= 2; offset++) requestFrame(target + offset);
      if (keterangan.current) {
        keterangan.current.textContent = p < .5
          ? "Gulir untuk melihat Hamilton C3 dari setiap sisi."
          : "Tampilan sudut 360° dari Hamilton Medical.";
      }
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); });
    };

    const observer = new ResizeObserver(progress);
    observer.observe(host);
    if (scroller) scroller.addEventListener("scroll", progress, { passive: true });
    else window.addEventListener("scroll", progress, { passive: true });
    window.addEventListener("resize", progress, { passive: true });
    requestFrame(0);
    progress();
    return () => {
      dead = true; cancelAnimationFrame(raf); observer.disconnect();
      scroller?.removeEventListener("scroll", progress);
      window.removeEventListener("scroll", progress); window.removeEventListener("resize", progress);
      for (const image of frames) if (image) { image.onload = null; image.onerror = null; }
    };
  }, []);

  return (
    <section ref={section} id={id} className="eb-hamilton-scroll" aria-labelledby="eb-hamilton-title" data-hal-beranda="hamilton" style={style}>
      <div className="eb-hamilton-panggung">
        <canvas ref={canvas} aria-label="Tampilan sudut 360 derajat ventilator Hamilton C3" role="img" />
        <div className="eb-hamilton-kata">
          <p>SESI GULIR 6 · VENTILATOR</p>
          <h2 id="eb-hamilton-title">Hamilton C3.</h2>
          <span ref={keterangan}>Gulir untuk melihat Hamilton C3 dari setiap sisi.</span>
        </div>
        <span className="eb-hamilton-sumber">Model 360°: Hamilton Medical</span>
      </div>
    </section>
  );
}
