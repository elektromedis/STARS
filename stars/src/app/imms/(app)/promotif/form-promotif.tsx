"use client";
import { useState } from "react";
import { FormAksi } from "@/components/imms/form-aksi";
import { perkecilFoto } from "@/lib/perkecil-foto";
import { simpanPromotif } from "@/app/imms/actions-promotif";

/** Formulir kegiatan pelatihan; foto diperkecil ke 1600 px di perangkat sebelum dikirim. */
export function FormPromotif({ alat, terpilih, hariIni, maksFoto }: { alat: string[]; terpilih: string; hariIni: string; maksFoto: number }) {
  const [peserta, setPeserta] = useState("");
  const [foto, setFoto] = useState<File[]>([]);
  const [siap, setSiap] = useState(true);
  const jumlah = peserta.split(/[\n;]+/).filter((x) => x.trim()).length;
  async function pilih(e: React.ChangeEvent<HTMLInputElement>) {
    const f = [...(e.target.files ?? [])]; e.target.value = "";
    setSiap(false);
    try { const kecil = await Promise.all(f.map((x) => perkecilFoto(x, true))); setFoto((l) => [...l, ...kecil].slice(0, maksFoto)); } finally { setSiap(true); }
  }
  const kirim = (fd: FormData) => { fd.delete("foto"); for (const f of foto) fd.append("foto", f); return simpanPromotif(fd); };
  return (
    <FormAksi aksi={kirim} sukses="Kegiatan tersimpan." className="grid gap-3 md:grid-cols-2" aria-label="Formulir pemeliharaan promotif">
      <div><label className="lbl" htmlFor="tanggal">Tanggal kegiatan</label><input id="tanggal" name="tanggal" type="date" required max={hariIni} defaultValue={hariIni} className="isian" /></div>
      <div><label className="lbl" htmlFor="alat">Alat yang dilatihkan</label><input id="alat" name="alat" list="daftar-alat" required defaultValue={terpilih} className="isian" placeholder="Ketik nama atau kode, lalu pilih" autoComplete="off" />
        <datalist id="daftar-alat">{alat.map((a) => <option key={a} value={a} />)}</datalist></div>
      <div><label className="lbl" htmlFor="materi">Materi</label><input id="materi" name="materi" required minLength={3} className="isian" placeholder="mis. Cara pakai dan perawatan harian infusion pump" /></div>
      <div><label className="lbl" htmlFor="pemateri">Pemateri</label><input id="pemateri" name="pemateri" required minLength={3} className="isian" /></div>
      <div className="md:col-span-2"><label className="lbl" htmlFor="daftarPeserta">Daftar peserta, satu nama per baris{jumlah ? ` (${jumlah} orang)` : ""}</label><textarea id="daftarPeserta" name="daftarPeserta" rows={5} required value={peserta} onChange={(e) => setPeserta(e.target.value)} /></div>
      <div className="md:col-span-2"><label className="lbl" htmlFor="catatan">Catatan (opsional)</label><input id="catatan" name="catatan" className="isian" /></div>
      <div className="space-y-2 md:col-span-2"><span className="lbl">Foto kegiatan (opsional, paling banyak {maksFoto}; diperkecil otomatis)</span>
        <label className="kapsul w-fit cursor-pointer">{siap ? "Pilih foto" : "Memperkecil foto…"}<input type="file" name="foto" multiple accept="image/*" className="sr-only" onChange={pilih} disabled={!siap || foto.length >= maksFoto} /></label>
        {foto.length > 0 && <ul className="flex flex-wrap gap-2 text-[12px]">{foto.map((f, i) => <li key={`${f.name}-${i}`} className="lencana">{f.name} · {Math.max(1, Math.round(f.size / 1024))} KB <button type="button" className="ml-1 font-bold" aria-label={`Hapus foto ${f.name}`} onClick={() => setFoto((l) => l.filter((_, j) => j !== i))}>×</button></li>)}</ul>}</div>
      <div className="md:col-span-2"><button className="kapsul utama" disabled={!siap}>Simpan kegiatan</button></div>
    </FormAksi>
  );
}
