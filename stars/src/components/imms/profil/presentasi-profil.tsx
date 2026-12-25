"use client";

import { useCallback, useState } from "react";
import { Eye, EyeOff, MonitorPlay } from "lucide-react";
import { Angka, DekSlide, type Slide } from "../dek-slide";
import { inisial } from "@/lib/profil";
import type { NilaiProfil } from "./isian";

export type DataPresentasiProfil = {
  nama: string; foto: string | null; jabatan: string | null; peran: string; ketPeran: string; status: { label: string; warna: string } | null;
  unit: string; ruangan: string; pj: string[]; angka: { v: number; k: string }[]; nilai: NilaiProfil;
};

/** Presentasi profil akun yang sedang masuk. Nomor pribadi tertutup sampai tombol mata ditekan, dan tertutup lagi saat pindah slide. */
export function PresentasiProfil({ d }: { d: DataPresentasiProfil }) {
  const [buka, setBuka] = useState(false), [lihat, setLihat] = useState(false);
  const tutup = useCallback(() => { setBuka(false); setLihat(false); }, []), sembunyi = useCallback(() => setLihat(false), []);
  const baris = (x: [string, string][]) => <dl className="pp-daftar">{x.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
  const rahasia = (v: string | null) => (v ? (lihat ? v : "••••••••") : "Belum diisi");
  const slide: Slide[] = [
    { judul: "Perkenalan", tanpaJudul: true, isi: (
      <div className="pp-kenal">
        <div className="profil-foto">{d.foto ? <img src={d.foto} alt={`Foto ${d.nama}`} /> : <span aria-hidden>{inisial(d.nama)}</span>}</div>
        <h2>{d.nama}</h2><p>{[d.jabatan, d.unit].filter(Boolean).join(" · ")}</p>
        {d.status && <span className={`lencana ${d.status.warna}`} style={{ fontSize: 15, padding: "6px 16px" }}>{d.status.label}</span>}
      </div>) },
    { judul: "Tugas dan ruangan", isi: baris([["Peran di EMAS", d.peran], ...(d.ketPeran ? [["Tugas", d.ketPeran] as [string, string]] : []), ["Unit kerja", d.unit], ["Ruangan / instalasi", d.ruangan], ["Penanggung jawab", d.pj.join(", ") || "Belum ditetapkan"]]) },
    { judul: "Pekerjaan saya di EMAS", isi: <div className="emas-slide-angka">{d.angka.map((a) => <Angka key={a.k} v={a.v} k={a.k} />)}</div> },
    { judul: "Data kepegawaian", isi: (<>
      {baris([["Pangkat / golongan", d.nilai.pangkat ?? "Belum diisi"], ["NIP", rahasia(d.nilai.nip)], ["Nomor telepon", rahasia(d.nilai.telepon)], ["Nomor STR", rahasia(d.nilai.noStr)], ["Nomor SIP", rahasia(d.nilai.noSip)]])}
      <button type="button" className="kapsul" style={{ height: 44 }} aria-pressed={lihat} onClick={() => setLihat((x) => !x)}>{lihat ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {lihat ? "Sembunyikan nomor" : "Tampilkan nomor"}</button>
    </>) },
  ];
  return (<>
    <button type="button" className="kapsul utama" onClick={() => setBuka(true)}><MonitorPlay aria-hidden /> Presentasi</button>
    {buka && <DekSlide judul="Presentasi profil" slide={slide} onTutup={tutup} onPindah={sembunyi} tahan={lihat} />}
  </>);
}
