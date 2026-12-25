"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Check, FileText, Loader2, X } from "lucide-react";
import type { DrafTampil } from "@/lib/allies-draf-jenis";
import "./asisten.css";

type Keadaan = { jenis: "isi" } | { jenis: "kirim" } | { jenis: "selesai"; href: string } | { jenis: "batal" } | { jenis: "tutup"; galat: string };

/** Draf dari ALLIES: boleh diubah, dan baru dijalankan saat tombol Setuju ditekan. */
export function KartuDraf({ draf, padaSelesai }: { draf: DrafTampil; padaSelesai?: () => void }) {
  const [nilai, setNilai] = useState<Record<string, string>>(() => Object.fromEntries(draf.isian.map((f) => [f.nama, f.nilai])));
  const [s, setS] = useState<Keadaan>({ jenis: "isi" });
  const [galat, setGalat] = useState("");
  const uid = useId(), sibuk = s.jenis === "kirim";
  const kosong = draf.isian.filter((f) => f.wajib && !nilai[f.nama]?.trim());

  async function kirim(setuju: boolean) {
    if (draf.contoh) { if (!setuju) setS({ jenis: "batal" }); return; }
    setGalat(""); setS({ jenis: "kirim" });
    try {
      const r = await fetch("/api/allies/draf", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: draf.id, setuju, isian: nilai }) });
      const j = (await r.json()) as { ok?: boolean; href?: string; error?: string; ulang?: boolean };
      if (r.ok && !setuju) return setS({ jenis: "batal" });
      if (r.ok && j.ok) { setS({ jenis: "selesai", href: j.href ?? "/imms" }); padaSelesai?.(); return; }
      if (j.ulang === false) return setS({ jenis: "tutup", galat: j.error ?? "Gagal." });
      setGalat(j.error ?? "Gagal."); setS({ jenis: "isi" });
    } catch { setGalat("Sambungan terputus. Periksa dulu di EMAS apakah sudah tersimpan."); setS({ jenis: "isi" }); }
  }

  if (s.jenis === "selesai") return <div className="al-draf al-draf-ok" role="status"><Check aria-hidden /><span><b>{draf.judul}</b> tersimpan.</span><Link href={s.href} className="al-tautan">Buka</Link></div>;
  if (s.jenis === "batal") return <p className="al-draf-mati">Draf {draf.judul.toLowerCase()} dibatalkan. Tidak ada yang tersimpan.</p>;
  if (s.jenis === "tutup") return <p className="al-galat" role="alert">{s.galat}</p>;
  return (
    <form className="al-draf" onSubmit={(e) => { e.preventDefault(); void kirim(true); }} aria-label={`Draf ${draf.judul}`}>
      <p className="al-draf-judul"><FileText aria-hidden />{draf.judul}<span className="al-cap">{draf.contoh ? "Draf contoh" : "Draf"}</span></p>
      {draf.isian.map((f) => {
        const id = `${uid}-${f.nama}`, umum = { id, value: nilai[f.nama] ?? "", disabled: sibuk, required: f.wajib, maxLength: f.maks, onChange: (e: { target: { value: string } }) => setNilai((v) => ({ ...v, [f.nama]: e.target.value })) };
        const { maxLength: _, ...tanpaMaks } = umum;
        return (
          <div key={f.nama} className="al-isian">
            <label htmlFor={id}>{f.label}{!f.wajib && !draf.contoh && <small> (boleh kosong)</small>}</label>
            {f.tipe === "panjang" ? <textarea rows={3} {...umum} />
              : f.tipe === "pilih" ? <select {...tanpaMaks}>{!f.nilai && <option value="">Pilih…</option>}{f.pilihan?.map((p) => <option key={p.nilai} value={p.nilai}>{p.label}</option>)}</select>
              : <input type="text" inputMode={f.tipe === "angka" ? "numeric" : undefined} {...umum} />}
          </div>
        );
      })}
      <p className="al-akibat">{draf.contoh ? "Mode uji: draf ini tidak bisa disimpan." : draf.akibat}</p>
      {galat && <p className="al-galat" role="alert">{galat}</p>}
      <div className="al-draf-tombol">
        <button type="submit" className="al-utama" disabled={sibuk || draf.contoh || kosong.length > 0}>{sibuk ? <Loader2 className="al-putar" aria-hidden /> : <Check aria-hidden />}{draf.tombol}</button>
        <button type="button" className="al-kedua" disabled={sibuk} onClick={() => void kirim(false)}><X aria-hidden />Batal</button>
      </div>
      {kosong.length > 0 && !draf.contoh && <p className="al-akibat">Lengkapi dulu: {kosong.map((f) => f.label).join(", ")}.</p>}
    </form>
  );
}
