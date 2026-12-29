"use client";

import { useMemo, useState } from "react";
import { TtdCoret } from "@/components/ttd-coret";
import { useRouter } from "next/navigation";
import { Search, Send, X } from "lucide-react";
import { PRIORITAS_WHO } from "@/lib/imms";
import { kabari } from "@/lib/emas-kabar";
import { PilihBukti, kirimDenganProgres } from "./bukti";

export type AlatPilihan = { id: number; nama: string; kode: string; merek: string | null; nomorSeri: string | null; unitKerjaId: number; unit: string; lokasi: string | null };
type Unit = { id: number; nama: string };
type Lokasi = { teks: string; unitKerjaId: number };
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Formulir laporan kerusakan EMAS: isian sama dengan Lapor Kerusakan STARS, plus bukti foto/video/dokumen. */
export function FormKeluhan({ alat, units, lokasi: daftarLokasi, unitTetap, namaPelapor, kontakPelapor, alatAwal }: {
  alat: AlatPilihan[]; units: Unit[]; lokasi: Lokasi[]; unitTetap: number | null; namaPelapor: string; kontakPelapor: string; alatAwal?: number | null;
}) {
  const router = useRouter();
  const awal = alatAwal ? alat.find((a) => a.id === alatAwal) ?? null : null;
  const [pilih, setPilih] = useState<AlatPilihan | null>(awal);
  const [namaAlat, setNamaAlat] = useState(awal?.nama ?? "");
  const [buka, setBuka] = useState(false);
  const [unitId, setUnitId] = useState(String(unitTetap ?? awal?.unitKerjaId ?? ""));
  const [lokasi, setLokasi] = useState(awal?.lokasi ?? "");
  const [berkas, setBerkas] = useState<File[]>([]);
  const [ttd, setTtd] = useState<Blob | null>(null);
  const [persen, setPersen] = useState<number | null>(null);
  const [galat, setGalat] = useState<string | null>(null);

  const saran = useMemo(() => {
    const k = norm(namaAlat);
    if (!k || (pilih && pilih.nama === namaAlat)) return [];
    return alat.filter((a) => (!unitId || String(a.unitKerjaId) === unitId) && norm(`${a.nama} ${a.merek ?? ""} ${a.kode} ${a.nomorSeri ?? ""}`).includes(k)).slice(0, 12);
  }, [namaAlat, alat, unitId, pilih]);
  const saranLokasi = useMemo(() => [...new Set(daftarLokasi.filter((l) => !unitId || String(l.unitKerjaId) === unitId).map((l) => l.teks))].slice(0, 200), [daftarLokasi, unitId]);

  function pilihAlat(a: AlatPilihan) {
    setPilih(a); setNamaAlat(a.nama); setBuka(false);
    if (!unitTetap) setUnitId(String(a.unitKerjaId));
    if (a.lokasi && !lokasi.trim()) setLokasi(a.lokasi);
  }

  async function kirim(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("alatId", pilih ? String(pilih.id) : "");
    fd.set("unitKerjaId", unitId);
    fd.delete("bukti");
    berkas.forEach((f) => fd.append("bukti", f));
    if (ttd) fd.set("ttd", ttd, "ttd.png");
    setGalat(null); setPersen(0);
    const r = await kirimDenganProgres("/api/imms/keluhan", fd, setPersen);
    setPersen(null);
    if (r.status === 200 && r.data.nomor) { kabari("ok", `Laporan ${r.data.nomor} terkirim.`); router.push(`/imms/keluhan?dibuat=${encodeURIComponent(String(r.data.nomor))}`); router.refresh(); }
    else { const t = String(r.data.error ?? `Gagal mengirim (kode ${r.status}).`); setGalat(t); kabari("galat", t); }
  }

  const mengirim = persen !== null;
  return (
    <form onSubmit={kirim} className="space-y-3">
      {galat && <p role="alert" className="text-[13px]" style={{ color: "var(--merah)" }}>{galat}</p>}
      <div className="relative">
        <label className="lbl" htmlFor="k-alat">Nama / jenis alat yang bermasalah *</label>
        <div className="relative">
          <Search aria-hidden className="redup2 pointer-events-none absolute left-2.5 top-2.5 size-4" />
          <input id="k-alat" name="namaAlat" required maxLength={200} autoComplete="off" className="isian !pl-8" value={namaAlat}
            placeholder="Cari nama alat, merek, kode, atau nomor seri…" role="combobox" aria-expanded={buka && saran.length > 0} aria-controls="k-alat-saran"
            onChange={(e) => { setNamaAlat(e.target.value); setBuka(true); if (pilih && e.target.value !== pilih.nama) setPilih(null); }}
            onFocus={() => setBuka(true)} onBlur={() => setTimeout(() => setBuka(false), 150)} />
        </div>
        {buka && saran.length > 0 && (
          <ul id="k-alat-saran" role="listbox" className="kaca absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-[12px] p-1 text-[13px]">
            {saran.map((a) => (
              <li key={a.id} role="option" aria-selected={false}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pilihAlat(a)} className="w-full rounded-[8px] px-2 py-1.5 text-left hover:bg-[var(--kaca-kuat)]">
                  <b>{a.nama}</b>{a.merek ? ` (${a.merek})` : ""}<div className="redup2 text-[11px]">{a.kode}{a.nomorSeri ? ` · SN ${a.nomorSeri}` : ""} · {a.unit}{a.lokasi ? ` · ${a.lokasi}` : ""}</div>
                </button>
              </li>
            ))}
          </ul>
        )}
        {pilih ? (
          <div className="mt-1.5 flex items-center gap-2 rounded-[10px] px-2.5 py-1.5 text-[12px]" style={{ border: "1px solid var(--garis)" }}>
            <span className="min-w-0 flex-1 truncate">Tertaut ke <b>{pilih.kode}</b> · {pilih.unit}{pilih.lokasi ? ` · ${pilih.lokasi}` : ""}</span>
            <button type="button" className="kapsul !h-6 !px-2" onClick={() => { setPilih(null); setNamaAlat(""); }} aria-label="Ganti alat"><X aria-hidden /> Ganti</button>
          </div>
        ) : <p className="redup2 mt-1 text-[11px]">Pilih dari daftar agar laporan tertaut ke alat terdaftar. Alat yang belum terdaftar cukup diketik namanya.</p>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="lbl" htmlFor="k-unit">Unit kerja</label>
          <select id="k-unit" value={unitId} onChange={(e) => setUnitId(e.target.value)} disabled={Boolean(unitTetap)}>
            <option value="">— pilih unit (opsional) —</option>{units.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select></div>
        <div><label className="lbl" htmlFor="k-lokasi">Rincian lokasi</label>
          <input id="k-lokasi" name="lokasi" className="isian" maxLength={200} value={lokasi} onChange={(e) => setLokasi(e.target.value)} list="k-lokasi-daftar" placeholder="mis. Ruang PERINA, bed 3" />
          <datalist id="k-lokasi-daftar">{saranLokasi.map((l) => <option key={l} value={l} />)}</datalist></div>
      </div>
      <div><label className="lbl" htmlFor="k-keluhan">Uraian keluhan / kerusakan *</label>
        <textarea id="k-keluhan" name="keluhan" rows={4} required maxLength={2000} placeholder="Jelaskan gejala, kapan terjadi, pesan galat, dan dampaknya ke pelayanan." /></div>
      <div><label className="lbl" htmlFor="k-prioritas">Tingkat urgensi (dampak pada pelayanan pasien)</label>
        <select id="k-prioritas" name="prioritas" defaultValue="Normal">{Object.entries(PRIORITAS_WHO).map(([k, v]) => <option key={k} value={k}>{v.label} — selesai ≤ {v.hari} hari</option>)}</select></div>
      <PilihBukti berkas={berkas} setBerkas={setBerkas} nonaktif={mengirim} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label className="lbl" htmlFor="k-pelapor">Nama pelapor *</label><input id="k-pelapor" name="pelapor" className="isian" required maxLength={120} defaultValue={namaPelapor} autoComplete="name" /></div>
        <div><label className="lbl" htmlFor="k-kontak">No. WhatsApp / kontak</label><input id="k-kontak" name="kontak" className="isian" maxLength={120} defaultValue={kontakPelapor} inputMode="tel" placeholder="mis. 0812xxxxxxx" /></div>
      </div>
      <TtdCoret onUbah={setTtd} ket="Opsional. Goreskan tanda tangan pelapor dengan jari; dicetak di PDF laporan kerusakan." />
      {mengirim && berkas.length > 0 && (
        <div aria-live="polite"><div className="h-2 overflow-hidden rounded-full" style={{ background: "var(--garis)" }}><div className="h-full rounded-full" style={{ width: `${persen}%`, background: "var(--aksen)" }} /></div>
          <p className="redup2 mt-1 text-[11px]">Mengunggah bukti… {persen}%</p></div>
      )}
      <button className="kapsul utama w-full" disabled={mengirim}><Send aria-hidden /> {mengirim ? "Mengirim…" : "Kirim laporan"}</button>
      <p className="redup2 text-[11px]">Dengan mengirim, pelapor mengonfirmasi isi laporan keluhan.</p>
    </form>
  );
}
