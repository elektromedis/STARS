"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AppWindow } from "lucide-react";

const diam = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-diam");
const UTUH = "polygon(0% 0%, 100% 0%, 100% 50%, 100% 100%, 0% 100%, 0% 50%)";
const BUKA: Keyframe[] = [{ opacity: 0, transform: "scale(.86) translateY(14px)" }, { opacity: 1, transform: "none" }];
const TUTUP: Keyframe[] = [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.9)" }];
/** Mengecil tersedot ke bawah: sisi bawah menyempit dulu, lalu seluruh jendela turun ke tombol kecil di bawah. */
const SEDOT: Keyframe[] = [
  { clipPath: UTUH, transform: "none", opacity: 1, offset: 0 },
  { clipPath: "polygon(0% 0%, 100% 0%, 86% 50%, 57% 100%, 43% 100%, 14% 50%)", transform: "translateY(4%)", opacity: 1, offset: 0.42 },
  { clipPath: "polygon(30% 0%, 70% 0%, 58% 50%, 54% 100%, 46% 100%, 42% 50%)", transform: "translateY(52%) scaleY(.55)", opacity: 0.9, offset: 0.8 },
  { clipPath: "polygon(44% 0%, 56% 0%, 54% 50%, 52% 100%, 48% 100%, 46% 50%)", transform: "translateY(88%) scaleY(.08)", opacity: 0, offset: 1 },
];

type Isi = { judul: string; keterangan?: string; kanan?: React.ReactNode; onTutup: () => void; onKecil?: (kecil: boolean) => void; children: React.ReactNode };

/**
 * Jendela EMAS bergaya macOS: tiga tombol di kiri atas (tutup, kecilkan, layar penuh) dengan animasi buka, sedot, dan tutup.
 * Dipasang di akar .imms agar berada di atas dock dan tombol mengambang. Esc = tutup, F = layar penuh.
 */
export function JendelaMac({ judul, keterangan, kanan, onTutup, onKecil, children }: Isi) {
  const [akar, setAkar] = useState<HTMLElement | null>(null);
  const [kecil, setKecil] = useState(false), [penuh, setPenuh] = useState(false);
  const wadah = useRef<HTMLDivElement>(null), jendela = useRef<HTMLDivElement>(null), tirai = useRef<HTMLDivElement>(null), pulihkan = useRef<HTMLButtonElement>(null);
  const sibuk = useRef(false), pertama = useRef(true);
  useEffect(() => setAkar(document.querySelector<HTMLElement>(".imms")), []);

  /** Jalankan animasi lalu `lanjut`; penghitung waktu dipakai (bukan .finished) agar tetap selesai saat tab tidak terlihat. */
  const gerak = useCallback((bingkai: Keyframe[], ms: number, easing: string, lanjut?: () => void) => {
    const el = jendela.current;
    if (!el || diam() || !el.animate) { lanjut?.(); return; }
    sibuk.current = true;
    const pudar = lanjut ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }];
    const a = [el.animate(bingkai, { duration: ms, easing, fill: "both" }), tirai.current?.animate(pudar, { duration: ms, fill: "both" })];
    setTimeout(() => { sibuk.current = false; lanjut?.(); requestAnimationFrame(() => a.forEach((x) => x?.cancel())); }, ms);
  }, []);

  useEffect(() => {
    if (!akar || kecil) return;
    if (pertama.current) { pertama.current = false; gerak(BUKA, 320, "cubic-bezier(.2, .9, .25, 1.12)"); }
    else gerak([...SEDOT].reverse().map((k) => ({ ...k, offset: 1 - Number(k.offset) })), 460, "cubic-bezier(.3, 0, .2, 1)");
    jendela.current?.focus({ preventScroll: true });
    // Halaman di belakang tidak bisa ditekan atau disorot papan ketik selama jendela terbuka.
    const lain = [...akar.children].filter((x): x is HTMLElement => x instanceof HTMLElement && x !== wadah.current && !x.inert);
    lain.forEach((x) => { x.inert = true; });
    return () => lain.forEach((x) => { x.inert = false; });
  }, [akar, kecil, gerak]);
  useEffect(() => {
    const asal = document.activeElement as HTMLElement | null;
    return () => { setTimeout(() => asal?.isConnected && asal.focus({ preventScroll: true })); };
  }, []);

  const keluarPenuh = () => (document.fullscreenElement ? document.exitFullscreen().catch(() => {}) : Promise.resolve());
  const tutup = useCallback(() => { if (sibuk.current) return; keluarPenuh().then(() => gerak(TUTUP, 200, "ease-in", onTutup)); }, [gerak, onTutup]);
  const kecilkan = () => { if (sibuk.current) return; keluarPenuh().then(() => { setPenuh(false); gerak(SEDOT, 520, "cubic-bezier(.4, 0, .6, 1)", () => { setKecil(true); onKecil?.(true); setTimeout(() => pulihkan.current?.focus()); }); }); };
  const kembalikan = () => { setKecil(false); onKecil?.(false); };
  // Jendela selalu melebar memenuhi EMAS; layar penuh peramban ikut bila didukung (iPhone tidak mendukung).
  const layarPenuh = useCallback(() => {
    if (sibuk.current) return;
    if (penuh) { keluarPenuh(); setPenuh(false); } else { setPenuh(true); wadah.current?.requestFullscreen?.().catch(() => {}); }
  }, [penuh]);
  useEffect(() => { const f = () => { if (!document.fullscreenElement) setPenuh(false); }; document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  useEffect(() => {
    if (kecil) return;
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Escape" && !document.fullscreenElement) tutup(); else if (e.key.toLowerCase() === "f") layarPenuh();
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [kecil, tutup, layarPenuh]);

  if (!akar) return null;
  return createPortal(
    <div ref={wadah} className="mac-wadah" data-kecil={kecil ? "1" : undefined}>
      <div ref={tirai} className="mac-tirai" hidden={kecil} aria-hidden />
      <div ref={jendela} className="emas-presentasi mac-jendela" data-penuh={penuh ? "1" : undefined} hidden={kecil} role="dialog" aria-modal="true" aria-label={judul} tabIndex={-1}>
        <div className="mac-bilah" onDoubleClick={(e) => { if (!(e.target as HTMLElement).closest("button")) layarPenuh(); }}>
          <div className="mac-lampu">
            <button type="button" className="merah" onClick={tutup} aria-label="Tutup" title="Tutup"><i><svg viewBox="0 0 12 12" aria-hidden><path d="M3.4 3.4l5.2 5.2M8.6 3.4L3.4 8.6" /></svg></i></button>
            <button type="button" className="kuning" onClick={kecilkan} aria-label="Kecilkan" title="Kecilkan"><i><svg viewBox="0 0 12 12" aria-hidden><path d="M2.8 6h6.4" /></svg></i></button>
            <button type="button" className="hijau" onClick={layarPenuh} aria-label={penuh ? "Keluar layar penuh" : "Layar penuh"} title={penuh ? "Keluar layar penuh" : "Layar penuh"}><i><svg viewBox="0 0 12 12" aria-hidden><path className="isi" d={penuh ? "M5.6 6.4v3.4L2.2 6.4zM6.4 5.6V2.2l3.4 3.4z" : "M3 5.2V9h3.8zM9 6.8V3H5.2z"} /></svg></i></button>
          </div>
          <div className="mac-judul"><b>{judul}</b>{keterangan && <span>{keterangan}</span>}</div>
          <div className="mac-kanan">{kanan}</div>
        </div>
        {children}
      </div>
      {kecil && <button ref={pulihkan} type="button" className="mac-kecil" onClick={kembalikan} aria-label={`Buka lagi ${judul}`}><AppWindow size={18} aria-hidden /> {judul}</button>}
    </div>,
    akar,
  );
}
