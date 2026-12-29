"use client";

import { useEffect, useRef, useState } from "react";
import { BELUM_LENGKAP, kabari } from "@/lib/emas-kabar";
import { pesanKuesioner } from "./pesan";

/** Bingkai kuesioner yang tingginya mengikuti isi (dikirim halaman kuesioner lewat postMessage), tanpa gulir ganda.
 *  Pesan hasil simpan di dalam bingkai (.pesan) diteruskan ke notifikasi EMAS supaya terlihat di mana pun layar sedang digulir. */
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
  const selesaiMuat = () => {
    // Pindah halaman di dalam kuesioner: kembali ke atas bingkai agar judul halaman baru terlihat.
    if (muat.current++ > 0) ref.current?.scrollIntoView({ block: "start" });
    let d: Document | null = null;
    try { d = ref.current?.contentDocument ?? null; } catch { /* halaman lain asal: tidak bisa dibaca */ }
    if (!d) return;
    for (const p of pesanKuesioner(d)) kabari(p.jenis, p.teks);
    d.addEventListener("invalid", () => kabari("galat", BELUM_LENGKAP), true);
  };
  return (
    <iframe
      ref={ref}
      src={src}
      title="Kuesioner Penelitian"
      className="emas-kuesioner"
      style={{ display: "block", width: "100%", height: tinggi, border: 0, background: "transparent" }}
      onLoad={selesaiMuat}
    />
  );
}
