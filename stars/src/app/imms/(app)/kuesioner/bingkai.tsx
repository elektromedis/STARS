"use client";

import { useEffect, useRef, useState } from "react";

/** Bingkai kuesioner yang tingginya mengikuti isi (dikirim halaman kuesioner lewat postMessage), tanpa gulir ganda. */
export function BingkaiKuesioner({ src }: { src: string }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const muat = useRef(0);
  const [tinggi, setTinggi] = useState(900);
  useEffect(() => {
    const dengar = (ev: MessageEvent) => {
      if (ev.origin !== window.location.origin || ev.source !== ref.current?.contentWindow) return;
      const t = Number((ev.data as { kuesionerTinggi?: unknown } | null)?.kuesionerTinggi);
      if (Number.isFinite(t) && t > 100 && t < 100_000) setTinggi(Math.ceil(t));
    };
    window.addEventListener("message", dengar);
    return () => window.removeEventListener("message", dengar);
  }, []);
  return (
    <iframe
      ref={ref}
      src={src}
      title="Kuesioner Penelitian"
      className="emas-kuesioner"
      style={{ display: "block", width: "100%", height: tinggi, border: 0, background: "transparent" }}
      // Pindah halaman di dalam kuesioner: kembali ke atas bingkai agar judul halaman baru terlihat.
      onLoad={() => { if (muat.current++ > 0) ref.current?.scrollIntoView({ block: "start" }); }}
    />
  );
}
