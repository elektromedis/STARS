"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play, Volume2, VolumeX } from "lucide-react";

export type ItemGaleri = { id: string; src: string; jenis: "foto" | "video"; judul: string; keterangan: string };

/**
 * Galeri foto/video di Beranda EMAS (diisi lewat CMS, mis. untuk sidang skripsi).
 * Foto berganti tiap `durasi` detik; video diputar sampai selesai lalu lanjut. Tombol layar penuh untuk proyektor.
 * Hanya slide aktif (dan berikutnya) yang dimuat, agar Beranda tetap ringan.
 */
export function GaleriEmas({ judul, keterangan, item, otomatis, durasi, suara }: { judul: string; keterangan: string; item: ItemGaleri[]; otomatis: boolean; durasi: number; suara: boolean }) {
  const [i, setI] = useState(0);
  const [jalan, setJalan] = useState(otomatis);
  const [bisu, setBisu] = useState(!suara);
  const [penuh, setPenuh] = useState(false);
  const wadah = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const n = item.length, kini = item[Math.min(i, n - 1)];
  const ke = useCallback((d: number) => setI((x) => (x + d + n) % n), [n]);

  // Foto: ganti otomatis. Video: menunggu event "ended".
  useEffect(() => {
    if (!jalan || n < 2 || kini?.jenis === "video") return;
    const t = setTimeout(() => ke(1), durasi * 1000);
    return () => clearTimeout(t);
  }, [jalan, n, i, kini?.jenis, durasi, ke]);

  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = bisu;
    if (jalan) v.play().catch(() => { v.muted = true; setBisu(true); v.play().catch(() => {}); });
    else v.pause();
  }, [i, jalan, bisu]);

  useEffect(() => {
    const f = () => setPenuh(document.fullscreenElement === wadah.current);
    document.addEventListener("fullscreenchange", f);
    return () => document.removeEventListener("fullscreenchange", f);
  }, []);
  const gantiPenuh = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void wadah.current?.requestFullscreen?.(); };
  const tombol = (e: React.KeyboardEvent) => { if (e.key === "ArrowRight") ke(1); if (e.key === "ArrowLeft") ke(-1); };

  if (!kini) return null;
  return (
    <section ref={wadah} className="kaca panel emas-galeri" data-penuh={penuh ? "1" : "0"} aria-roledescription="carousel" aria-label={judul} onKeyDown={tombol} tabIndex={-1}>
      <div className="emas-galeri-kepala">
        <div className="min-w-0">
          <h2 className="!mb-0">{judul}</h2>
          {keterangan && <p className="redup text-[13px]">{keterangan}</p>}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {n > 1 && <button type="button" className="kapsul" onClick={() => setJalan((j) => !j)} aria-label={jalan ? "Jeda" : "Putar"}>{jalan ? <Pause size={15} /> : <Play size={15} />}</button>}
          {kini.jenis === "video" && <button type="button" className="kapsul" onClick={() => setBisu((b) => !b)} aria-label={bisu ? "Nyalakan suara" : "Matikan suara"}>{bisu ? <VolumeX size={15} /> : <Volume2 size={15} />}</button>}
          <button type="button" className="kapsul" onClick={gantiPenuh} aria-label={penuh ? "Keluar layar penuh" : "Layar penuh"}>{penuh ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
        </div>
      </div>
      <div className="emas-galeri-bingkai">
        {item.map((m, k) => {
          const dekat = k === i || k === (i + 1) % n; // muat slide aktif + berikutnya saja
          return (
            <figure key={m.id} className="emas-galeri-slide" data-aktif={k === i ? "1" : "0"} aria-hidden={k !== i} aria-roledescription="slide" aria-label={`${k + 1} dari ${n}`}>
              {m.jenis === "video"
                ? (k === i ? <video ref={video} src={m.src} playsInline muted={bisu} controls={!jalan} preload="metadata" onEnded={() => (jalan && n > 1 ? ke(1) : undefined)} loop={n === 1} /> : dekat ? <video src={m.src} preload="metadata" muted playsInline /> : null)
                : dekat ? <img src={m.src} alt={m.judul || `Foto ${k + 1}`} loading={k === 0 ? "eager" : "lazy"} decoding="async" /> : null}
              {(m.judul || m.keterangan) && <figcaption>{m.judul && <b>{m.judul}</b>}{m.keterangan && <span>{m.keterangan}</span>}</figcaption>}
            </figure>
          );
        })}
        {n > 1 && <>
          <button type="button" className="emas-galeri-panah kiri" onClick={() => ke(-1)} aria-label="Sebelumnya"><ChevronLeft /></button>
          <button type="button" className="emas-galeri-panah kanan" onClick={() => ke(1)} aria-label="Berikutnya"><ChevronRight /></button>
        </>}
      </div>
      {n > 1 && <div className="emas-slide-titik mt-3 flex justify-center gap-1.5">{item.map((m, k) => <button key={m.id} type="button" aria-current={k === i} aria-label={`Ke slide ${k + 1}`} onClick={() => setI(k)} />)}</div>}
    </section>
  );
}
