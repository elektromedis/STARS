import { Eye, EyeOff } from "lucide-react";
import { Angka } from "../dek-slide";
import { inisial } from "@/lib/profil";
import type { NilaiProfil } from "./isian";
import type { KodeSlide } from "@/lib/dek-emas";

export type DataPresentasiProfil = {
  nama: string; foto: string | null; jabatan: string | null; peran: string; ketPeran: string; status: { label: string; warna: string } | null;
  unit: string; ruangan: string; pj: string[]; angka: { v: number; k: string }[]; tugas: { nomor: string; nama: string; status: string }[]; nilai: NilaiProfil;
};

const baris = (x: [string, string][]) => <dl className="pp-daftar">{x.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;

/** Isi slide profil akun yang sedang masuk, bagian dari Presentasi EMAS. Nomor pribadi tertutup sampai tombol mata ditekan. */
export function isiProfil(d: DataPresentasiProfil, lihat: boolean, balikLihat: () => void): Partial<Record<KodeSlide, React.ReactNode>> {
  const rahasia = (v: string | null) => (v ? (lihat ? v : "••••••••") : "Belum diisi");
  return {
    kenal: (
      <div className="pp-kenal">
        <div className="profil-foto">{d.foto ? <img src={d.foto} alt={`Foto ${d.nama}`} /> : <span aria-hidden>{inisial(d.nama)}</span>}</div>
        <h2>{d.nama}</h2><p>{[d.jabatan, d.unit].filter(Boolean).join(" · ")}</p>
        {d.status && <span className={`lencana ${d.status.warna}`} style={{ fontSize: 15, padding: "6px 16px" }}>{d.status.label}</span>}
      </div>),
    tugas: baris(barisTugas(d)),
    pegawai: (<>
      {baris([["Pangkat / golongan", d.nilai.pangkat ?? "Belum diisi"], ["NIP", rahasia(d.nilai.nip)], ["Nomor telepon", rahasia(d.nilai.telepon)], ["Nomor STR", rahasia(d.nilai.noStr)], ["Nomor SIP", rahasia(d.nilai.noSip)]])}
      <button type="button" className="kapsul" style={{ height: 44 }} aria-pressed={lihat} onClick={balikLihat}>{lihat ? <EyeOff aria-hidden /> : <Eye aria-hidden />} {lihat ? "Sembunyikan nomor" : "Tampilkan nomor"}</button>
    </>),
    kerja: (<div className="emas-slide-angka">{d.angka.map((a) => <Angka key={a.k} v={a.v} k={a.k} />)}
      {d.tugas.length > 0 && <ul className="emas-slide-daftar">{d.tugas.map((t) => <li key={t.nomor}><b>{t.nomor}</b> {t.nama} <span className="lencana">{t.status}</span></li>)}</ul>}</div>),
  };
}

export const barisTugas = (d: DataPresentasiProfil): [string, string][] => [["Peran di EMAS", d.peran], ...(d.ketPeran ? [["Tugas", d.ketPeran] as [string, string]] : []), ["Unit kerja", d.unit], ["Ruangan / instalasi", d.ruangan], ["Penanggung jawab", d.pj.join(", ") || "Belum ditetapkan"]];
