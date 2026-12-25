"use client";

import { useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Angka, DekSlide, type Slide } from "@/components/imms/dek-slide";
import { LogoEmasHidup } from "@/components/imms/logo-hidup";

export type DataPresentasi = {
  waktu: string; masuk: boolean; alat: number; tidakOperasi: number; kondisi: [string, number][];
  dinilai: number; program: number; ambang: number; jatuhTempo: number; terlambat: number; keluhanBaru: number; woTerbuka: number;
  kpi: { kepatuhanPm: number | null; tanggap: string; tanggapPersen: number | null; mttr: string; downtime: string; tepatWaktu: number | null; korektif: number };
  perbaikan: { nomor: string; nama: string; prioritas: string }[];
};

const SEGAR = 60_000;
const jam = (iso: string) => new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(iso));
const n = (v: number | null, s = "") => (v == null ? "—" : `${v}${s}`);

/** Slideshow presentasi EMAS layar penuh. Data disegarkan dari server tiap menit (router.refresh) tanpa memulai ulang slide. */
export function Presentasi({ d }: { d: DataPresentasi }) {
  const router = useRouter();
  const SLIDE: Slide[] = [
    { judul: "Pembuka", tanpaJudul: true, isi: (<div className="grid place-items-center gap-4 text-center"><LogoEmasHidup ukuran={180} /><h1 className="emas-teks text-6xl font-bold tracking-[.08em] md:text-8xl">EMAS</h1>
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
  useEffect(() => { const t = setInterval(() => router.refresh(), SEGAR); return () => clearInterval(t); }, [router]);
  const tutup = useCallback(() => router.push("/imms"), [router]);
  return (<>
    <p className="redup text-[13px]">Presentasi sedang dikecilkan. Tekan tombol di bawah untuk membukanya lagi.</p>
    <DekSlide judul="Presentasi EMAS" slide={SLIDE} onTutup={tutup}
      kanan={<><span className="emas-langsung" aria-hidden /><span className="sembunyi-hp">Langsung · {jam(d.waktu)}</span></>} />
  </>);
}

function Batang({ label, nilai, kosong }: { label: string; nilai: number; kosong?: boolean }) {
  return <div className="emas-slide-kartu kaca lebar"><span>{label}</span><div className="emas-batang"><i style={{ width: `${Math.max(0, Math.min(100, nilai))}%` }} /></div><b>{kosong ? "—" : `${nilai}%`}</b></div>;
}
