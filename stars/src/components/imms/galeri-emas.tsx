"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Pause, Play, Volume2, VolumeX } from "lucide-react";

export type ItemGaleri = { id: string; src: string; jenis: "foto" | "video"; judul: string; keterangan: string };

/**
 * Galeri foto/video di Beranda EMAS (diisi lewat CMS, mis. untuk sidang skripsi).
 * Foto berganti tiap `durasi` detik; video diputar sampai selesai lalu lanjut. Tombol layar penuh untuk proyektor.
 * Hanya slide aktif (dan berikutnya) yang dimuat, agar Beranda tetap ringan.
 */
export function GaleriEmas({ judul, keterangan, item, otomatis, durasi, suara, tampilan = "galeri", scrollLayar = 6 }: { judul: string; keterangan: string; item: ItemGaleri[]; otomatis: boolean; durasi: number; suara: boolean; tampilan?: "galeri" | "scroll"; scrollLayar?: number }) {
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
    if (tampilan === "scroll" || !jalan || n < 2 || kini?.jenis === "video") return;
    const t = setTimeout(() => ke(1), durasi * 1000);
    return () => clearTimeout(t);
  }, [jalan, n, i, kini?.jenis, durasi, ke, tampilan]);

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
  const fotoSudut = item.filter((m) => m.jenis === "foto");
  if (tampilan === "scroll" && fotoSudut.length >= 2) return <GaleriScroll judul={judul} keterangan={keterangan} item={fotoSudut} layar={scrollLayar} />;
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


/** Rangkaian foto utuh yang dipetakan ke posisi gulir; stiker tidak dicrop atau diubah. */
function GaleriScroll({ judul, keterangan, item, layar }: { judul: string; keterangan: string; item: ItemGaleri[]; layar: number }) {
  const section = useRef<HTMLElement>(null);
  const progress = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const root = el.closest<HTMLElement>(".imms-gulir, .emas-publik");
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const tinggiLayar = root?.clientHeight ?? window.innerHeight;
        const jarak = Math.max(1, el.offsetHeight - tinggiLayar);
        const p = Math.max(0, Math.min(1, (tinggiLayar - el.getBoundingClientRect().top) / jarak));
        const tujuan = Math.round(p * (item.length - 1));
        setIndex((lama) => (lama === tujuan ? lama : tujuan));
        if (progress.current) progress.current.style.transform = `scaleX(${p})`;
      });
    };
    const target: HTMLElement | Window = root ?? window;
    target.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    update();
    return () => { target.removeEventListener("scroll", update); window.removeEventListener("resize", update); cancelAnimationFrame(raf); };
  }, [item.length]);
  const kini = item[Math.min(index, item.length - 1)];
  const tinggi = Math.max(2, Math.min(12, Math.round(layar || 6)));
  return (
    <section ref={section} className="emas-scroll-galeri" aria-label={judul} style={{ height: `${tinggi * 100}vh`, position: "relative" }}>
      <div className="kaca panel" style={{ position: "sticky", top: 0, height: "100vh", minHeight: 460, display: "flex", flexDirection: "column", justifyContent: "center", overflow: "hidden", background: "#07100f", color: "#f5fffc", borderRadius: 0 }}>
        <div className="mx-auto flex h-full w-full max-w-6xl flex-col justify-center px-4 py-8 md:px-8">
          <header className="mb-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-[.18em] text-emerald-300">EMAS · Putaran foto 2.5D</p>
            <h2 className="!mb-0 text-2xl font-bold md:text-4xl">{judul}</h2>
            {keterangan && <p className="mt-1 text-sm text-emerald-50/70">{keterangan}</p>}
            <p className="mt-2 text-xs text-emerald-50/60">Gulir untuk melihat sudut alat. Foto tampil utuh agar stiker kalibrasi dan barcode tetap terbaca.</p>
          </header>
          <figure className="relative mx-auto flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden rounded-2xl bg-black/30">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img key={kini.id} src={kini.src} alt={kini.judul || `Foto alat, sudut ${index + 1} dari ${item.length}`} loading={index < 2 ? "eager" : "lazy"} decoding="async" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
            {(kini.judul || kini.keterangan) && <figcaption className="absolute bottom-3 left-3 right-3 rounded-xl bg-black/65 px-3 py-2 text-sm backdrop-blur">{kini.judul && <b>{kini.judul}</b>}{kini.keterangan && <span className="ml-2 text-white/75">{kini.keterangan}</span>}</figcaption>}
          </figure>
          <div className="mt-3 flex items-center gap-3 text-xs text-emerald-50/75"><span>Sudut {index + 1} / {item.length}</span><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/15"><i ref={progress} className="block h-full origin-left rounded-full bg-emerald-300" style={{ transform: "scaleX(0)" }} /></div><span>Gulir</span></div>
        </div>
      </div>
    </section>
  );
}
