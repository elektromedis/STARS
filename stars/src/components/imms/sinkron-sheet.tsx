"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useKabar } from "@/components/imms/pakai-kabar";
import { GAGAL, kabarGalat } from "@/lib/emas-kabar";
import { periksaSheet, simpanTautanSheet, terapkanSheet, type HasilSheet, type Jenis } from "@/app/imms/actions-sheet";

/** Sinkron dari Google Sheets dua langkah: periksa (pratinjau), lalu terapkan. */
export function SinkronSheet({ jenis, tautan, ket }: { jenis: Jenis; tautan: string | null; ket: string }) {
  const router = useRouter();
  const [url, setUrl] = useState(tautan ?? "");
  const [h, setH] = useState<HasilSheet | null>(null);
  const [sibuk, mulai] = useTransition();
  const jalan = (f: () => Promise<HasilSheet>, segarkan = false) => mulai(async () => {
    try { const r = await f(); setH(r); if (r.ok && segarkan) router.refresh(); } catch (e) { setH({ ok: false, pesan: kabarGalat(e, GAGAL)?.teks ?? GAGAL }); }
  });
  useKabar(h);
  const p = h?.pratinjau;
  return (
    <details className="kaca panel text-[13px]">
      <summary className="cursor-pointer font-semibold">Sinkron dari Google Sheets</summary>
      <p className="redup mt-2">{ket}</p>
      <form className="mt-3 flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); jalan(() => simpanTautanSheet(jenis, url), true); }}>
        <input className="isian min-w-[220px] flex-1" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://docs.google.com/spreadsheets/d/…" aria-label="Tautan Google Sheets" />
        <button className="kapsul" disabled={sibuk}>Simpan tautan</button>
      </form>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" className="kapsul utama" disabled={sibuk || !tautan} onClick={() => jalan(() => periksaSheet(jenis))}>{sibuk ? "Memproses…" : "Periksa perubahan"}</button>
        {p && p.jumlah > 0 && <button type="button" className="kapsul" disabled={sibuk} onClick={() => { if (confirm(`Terapkan ${p.jumlah} perubahan dari Google Sheets?`)) jalan(() => terapkanSheet(jenis, p.sidik), true); }}>Terapkan {p.jumlah} perubahan</button>}
      </div>
      {h && <p role="status" className="mt-2 font-semibold" style={{ color: h.ok ? "var(--hijau)" : "var(--merah)" }}>{h.pesan}</p>}
      {p && p.contoh.length > 0 && <ul className="mt-2 list-disc pl-5">{p.contoh.map((x) => <li key={x}>{x}</li>)}</ul>}
      {p && p.jumlah > p.contoh.length && <p className="redup mt-1">dan {p.jumlah - p.contoh.length} lainnya.</p>}
      {p && p.peringatan.length > 0 && <><p className="mt-2 font-semibold">Perlu dicek</p><ul className="list-disc pl-5">{p.peringatan.map((x) => <li key={x}>{x}</li>)}</ul></>}
    </details>
  );
}
