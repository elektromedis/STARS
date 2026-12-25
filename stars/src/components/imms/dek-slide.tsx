"use client";

import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { JendelaMac } from "./jendela-mac";

const DURASI = 9000;
export type Slide = { kunci: string; judul: string; isi: React.ReactNode; /** baris kecil di bawah judul */ ket?: string; tanpaJudul?: boolean };

/** Slideshow di dalam jendela bergaya macOS. Dipakai Presentasi EMAS. */
export function DekSlide({ judul, slide, kanan, onTutup, onPindah, tahan = false, otomatis = true }: { judul: string; slide: Slide[]; kanan?: React.ReactNode; onTutup: () => void; onPindah?: () => void; tahan?: boolean; otomatis?: boolean }) {
  const [i, setI] = useState(0), [putar, setPutar] = useState(otomatis), [kecil, setKecil] = useState(false);
  const banyak = slide.length, jalan = putar && !kecil && !tahan;
  const ke = useCallback((x: number) => { setI(((x % banyak) + banyak) % banyak); onPindah?.(); }, [banyak, onPindah]);
  useEffect(() => { if (!jalan) return; const t = setTimeout(() => ke(i + 1), DURASI); return () => clearTimeout(t); }, [i, jalan, ke]);
  useEffect(() => {
    if (kecil) return;
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tombol = (e.target as HTMLElement | null)?.closest?.("button, a, input, select, textarea");
      if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !tombol)) { e.preventDefault(); ke(i + 1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); ke(i - 1); }
      else if (e.key.toLowerCase() === "p") setPutar((j) => !j);
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [i, ke, kecil]);
  const s = slide[i] ?? slide[0]; // jumlah slide bisa berkurang bila sesi berakhir
  return (
    <JendelaMac judul={judul} keterangan={s.judul} kanan={kanan} onTutup={onTutup} onKecil={setKecil}>
      <div key={i} className="emas-slide" aria-live={jalan ? "off" : "polite"}>{!s.tanpaJudul && <h2 className="emas-slide-judul">{s.judul}</h2>}{s.ket && <p className="emas-slide-ket">{s.ket}</p>}{s.isi}</div>
      <div className="emas-presentasi-bawah">
        <button type="button" className="kapsul" onClick={() => ke(i - 1)} aria-label="Slide sebelumnya"><ChevronLeft /></button>
        <button type="button" className="kapsul" onClick={() => setPutar((j) => !j)} aria-label={putar ? "Jeda" : "Putar"}>{putar ? <Pause /> : <Play />}</button>
        <button type="button" className="kapsul" onClick={() => ke(i + 1)} aria-label="Slide berikutnya"><ChevronRight /></button>
        <ol className="emas-slide-titik" aria-label="Pilih slide">{slide.map((x, k) => <li key={x.kunci}><button type="button" aria-label={x.judul} aria-current={k === i} onClick={() => ke(k)} /></li>)}</ol>
      </div>
      {jalan && <i key={`b${i}`} className="emas-slide-waktu" style={{ animationDuration: `${DURASI}ms` }} aria-hidden />}
    </JendelaMac>
  );
}

export function Angka({ v, k, nada, kecil }: { v: number | string; k: string; nada?: "merah" | "biru" | "hijau" | "kuning"; kecil?: boolean }) {
  return <div className={`emas-slide-kartu kaca ${kecil ? "kecil" : ""}`}><b style={nada ? { color: `var(--${nada === "biru" ? "aksen" : nada})` } : undefined}>{v}</b><span>{k}</span></div>;
}
