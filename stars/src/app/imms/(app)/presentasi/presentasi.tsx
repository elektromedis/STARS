"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Maximize2, Pause, Play, X } from "lucide-react";
import { LogoEmasHidup } from "@/components/imms/logo-hidup";

export type DataPresentasi = {
  waktu: string; masuk: boolean; alat: number; tidakOperasi: number; kondisi: [string, number][];
  dinilai: number; program: number; ambang: number; jatuhTempo: number; terlambat: number; keluhanBaru: number; woTerbuka: number;
  kpi: { kepatuhanPm: number | null; tanggap: string; tanggapPersen: number | null; mttr: string; downtime: string; tepatWaktu: number | null; korektif: number };
  perbaikan: { nomor: string; nama: string; prioritas: string }[];
};

const DURASI = 9000, SEGAR = 60_000;
const jam = (iso: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(iso));
const n = (v: number | null, s = "") => (v == null ? "—" : `${v}${s}`);

/** Slideshow presentasi EMAS layar penuh. Data disegarkan dari server tiap menit (router.refresh) tanpa memulai ulang slide. */
export function Presentasi({ d }: { d: DataPresentasi }) {
  const router = useRouter();
  const wadah = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [jalan, setJalan] = useState(true);
  const SLIDE: { judul: string; isi: React.ReactNode }[] = [
    { judul: "Pembuka", isi: (<div className="grid place-items-center gap-4 text-center"><LogoEmasHidup ukuran={180} /><h1 className="emas-teks text-6xl font-bold tracking-[.08em] md:text-8xl">EMAS</h1>
      <p className="text-xl md:text-2xl">Elektromedik: Manajemen Alat dan Servis</p><p className="text-sm font-semibold tracking-[.3em]" style={{ color: "var(--aksen)" }}>KENALI. RAWAT. KENDALIKAN.</p><p className="redup">Unit Elektromedik · RSUD Cipayung</p></div>) },
    { judul: "Inventaris alat elektromedik", isi: (<div className="emas-slide-angka"><Angka v={d.alat} k="alat aktif" /><Angka v={d.tidakOperasi} k="tidak beroperasi" nada={d.tidakOperasi ? "merah" : undefined} />
      {d.kondisi.map(([k, v]) => <Angka key={k} v={v} k={`kondisi ${k.toLowerCase()}`} kecil />)}</div>) },
    { judul: "Nilai EM dan program pemeliharaan", isi: (<div className="emas-slide-angka"><Angka v={d.dinilai} k="alat sudah dinilai" /><Angka v={d.program} k={`masuk program (EM ≥ ${d.ambang})`} nada="biru" />
      <Batang label="Cakupan penilaian" nilai={d.alat ? Math.round((d.dinilai / d.alat) * 100) : 0} /></div>) },
    { judul: "Jadwal pemeliharaan", isi: (<div className="emas-slide-angka"><Angka v={d.jatuhTempo} k="jadwal ≤ 30 hari" /><Angka v={d.terlambat} k="terlambat" nada={d.terlambat ? "merah" : "hijau"} />
      <Batang label="Kepatuhan PM bulan ini" nilai={d.kpi.kepatuhanPm ?? 0} kosong={d.kpi.kepatuhanPm == null} /></div>) },
    { judul: "Keluhan dan perbaikan", isi: (<div className="emas-slide-angka"><Angka v={d.keluhanBaru} k="keluhan baru" nada={d.keluhanBaru ? "kuning" : undefined} /><Angka v={d.woTerbuka} k="perintah kerja berjalan" />
      {d.masuk && d.perbaikan.length > 0 && <ul className="emas-slide-daftar">{d.perbaikan.map((w) => <li key={w.nomor}><b>{w.nomor}</b> {w.nama} <span className="lencana">{w.prioritas}</span></li>)}</ul>}</div>) },
    { judul: "Indikator kinerja bulan ini", isi: (<div className="emas-slide-angka"><Angka v={d.kpi.tanggap} k={`waktu tanggap${d.kpi.tanggapPersen == null ? "" : ` (${d.kpi.tanggapPersen}% ≤ 15 menit)`}`} kecil /><Angka v={d.kpi.mttr} k="MTTR" kecil />
      <Angka v={d.kpi.downtime} k={`downtime (${d.kpi.korektif} perbaikan)`} kecil /><Angka v={n(d.kpi.tepatWaktu, "%")} k="selesai tepat waktu" nada="hijau" /></div>) },
  ];
  const maju = useCallback((x = 1) => setI((v) => (v + x + SLIDE.length) % SLIDE.length), [SLIDE.length]);
  useEffect(() => { if (!jalan) return; const t = setTimeout(() => maju(), DURASI); return () => clearTimeout(t); }, [i, jalan, maju]);
  useEffect(() => { const t = setInterval(() => router.refresh(), SEGAR); return () => clearInterval(t); }, [router]);
  const layarPenuh = () => { const el = wadah.current; if (!el) return; if (document.fullscreenElement) document.exitFullscreen(); else el.requestFullscreen?.().catch(() => {}); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); maju(1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") maju(-1);
      else if (e.key.toLowerCase() === "f") layarPenuh();
      else if (e.key.toLowerCase() === "p") setJalan((j) => !j);
      else if (e.key === "Escape" && !document.fullscreenElement) router.push("/imms");
    };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  }, [maju, router]);
  const s = SLIDE[i];
  // Dipasang langsung di akar .imms (bukan di dalam jendela kaca) agar benar-benar layar penuh di atas dock dan tombol mengambang.
  const [akar, setAkar] = useState<HTMLElement | null>(null);
  useEffect(() => setAkar(document.querySelector<HTMLElement>(".imms")), []);
  if (!akar) return null;
  return createPortal(
    <div ref={wadah} className="emas-presentasi" role="region" aria-roledescription="presentasi" aria-label="Presentasi EMAS">
      <div className="emas-presentasi-atas">
        <span className="emas-teks font-bold tracking-[.08em]">EMAS</span><span className="redup text-[13px]">{s.judul}</span>
        <span className="ml-auto flex items-center gap-2 text-[12px]"><span className="emas-langsung" aria-hidden /> Langsung · diperbarui {jam(d.waktu)}</span>
      </div>
      <div key={i} className="emas-slide" aria-live="polite">{i > 0 && <h2 className="emas-slide-judul">{s.judul}</h2>}{s.isi}</div>
      <div className="emas-presentasi-bawah">
        <button type="button" className="kapsul" onClick={() => maju(-1)} aria-label="Slide sebelumnya"><ChevronLeft /></button>
        <button type="button" className="kapsul" onClick={() => setJalan((j) => !j)} aria-label={jalan ? "Jeda" : "Putar"}>{jalan ? <Pause /> : <Play />}</button>
        <button type="button" className="kapsul" onClick={() => maju(1)} aria-label="Slide berikutnya"><ChevronRight /></button>
        <ol className="emas-slide-titik" aria-label="Pilih slide">{SLIDE.map((x, k) => <li key={x.judul}><button type="button" aria-label={x.judul} aria-current={k === i} onClick={() => setI(k)} /></li>)}</ol>
        <button type="button" className="kapsul ml-auto" onClick={layarPenuh} aria-label="Layar penuh"><Maximize2 /></button>
        <button type="button" className="kapsul" onClick={() => router.push("/imms")} aria-label="Tutup presentasi"><X /></button>
      </div>
      {jalan && <i key={`b${i}`} className="emas-slide-waktu" style={{ animationDuration: `${DURASI}ms` }} aria-hidden />}
    </div>,
    akar,
  );
}

function Angka({ v, k, nada, kecil }: { v: number | string; k: string; nada?: "merah" | "biru" | "hijau" | "kuning"; kecil?: boolean }) {
  return <div className={`emas-slide-kartu kaca ${kecil ? "kecil" : ""}`}><b style={nada ? { color: `var(--${nada === "biru" ? "aksen" : nada})` } : undefined}>{v}</b><span>{k}</span></div>;
}
function Batang({ label, nilai, kosong }: { label: string; nilai: number; kosong?: boolean }) {
  return <div className="emas-slide-kartu kaca lebar"><span>{label}</span><div className="emas-batang"><i style={{ width: `${Math.max(0, Math.min(100, nilai))}%` }} /></div><b>{kosong ? "—" : `${nilai}%`}</b></div>;
}
