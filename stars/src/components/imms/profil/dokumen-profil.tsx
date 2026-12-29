"use client";

import { useRef, useState, useTransition } from "react";
import { Download, Eye, FileText, Trash2, Upload } from "lucide-react";
import { JENIS_DOKUMEN, TERIMA_DOKUMEN, jenisDokumen, statusBerlakuDok, ukuranTeks, type Dokumen, type HasilDokumen } from "@/lib/dokumen-pengguna";
import { useKabar } from "@/components/imms/pakai-kabar";

const tanggal = (v: string) => new Date(v.length === 10 ? `${v}T00:00:00+07:00` : v).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium" });

/**
 * Tab Dokumen: daftar berkas kepegawaian + formulir unggah.
 * Dipakai pemilik akun (Akun Saya) dan Super Admin (CMS Pengguna); keduanya memberi aksi unggah/hapus sendiri.
 */
export function DokumenProfil({ awal, unggah, hapus, catatan }: {
  awal: Dokumen[]; unggah: (fd: FormData) => Promise<HasilDokumen>; hapus: (id: number) => Promise<HasilDokumen>; catatan: string;
}) {
  const [daftar, setDaftar] = useState(awal);
  const [pesan, setPesan] = useState<HasilDokumen | null>(null);
  useKabar(pesan);
  const [jenis, setJenis] = useState<string>(JENIS_DOKUMEN[0].kode);
  const [sibuk, mulai] = useTransition();
  const form = useRef<HTMLFormElement>(null);
  const j = jenisDokumen(jenis);
  const jalan = (f: () => Promise<HasilDokumen>, sesudah?: () => void) => mulai(async () => {
    try { const r = await f(); setPesan(r); if (r.dokumen) setDaftar(r.dokumen); if (r.ok) sesudah?.(); }
    catch { setPesan({ ok: false, pesan: "Gagal. Periksa sambungan lalu coba lagi." }); }
  });

  return (<>
    {daftar.length === 0 ? <p className="redup text-[13px]">Belum ada dokumen.</p> : (
      <ul className="dok-daftar">
        {daftar.map((d) => {
          const st = statusBerlakuDok(d.berlakuSampai);
          return (
            <li key={d.id} className="dok-baris">
              <FileText size={20} aria-hidden className="dok-ikon" />
              <div className="dok-teks">
                <b>{d.judul}</b>
                <span className="redup text-[12px]">
                  {[jenisDokumen(d.jenis)?.label ?? d.jenis, d.nomor && `No. ${d.nomor}`, ukuranTeks(d.ukuran), `diunggah ${tanggal(d.dibuat)}`].filter(Boolean).join(" · ")}
                </span>
                {d.berlakuSampai && <span className="dok-berlaku" data-st={st ?? ""}>Berlaku sampai {tanggal(d.berlakuSampai)}{st === "habis" ? " (habis)" : st === "segera" ? " (segera habis)" : ""}</span>}
              </div>
              <div className="dok-aksi">
                <a className="kapsul" href={d.url} target="_blank" rel="noopener" aria-label={`Lihat ${d.judul}`}><Eye size={14} aria-hidden /> Lihat</a>
                <a className="kapsul" href={`${d.url}?unduh=1`} aria-label={`Unduh ${d.judul}`}><Download size={14} aria-hidden /></a>
                <button type="button" className="kapsul bahaya" disabled={sibuk} aria-label={`Hapus ${d.judul}`}
                  onClick={() => { if (confirm(`Hapus dokumen "${d.judul}"?`)) jalan(() => hapus(d.id)); }}><Trash2 size={14} aria-hidden /></button>
              </div>
            </li>
          );
        })}
      </ul>
    )}

    <h4 className="mb-2 mt-5 text-[13px] font-semibold">Unggah dokumen</h4>
    <form ref={form} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); jalan(() => unggah(fd), () => { form.current?.reset(); setJenis(JENIS_DOKUMEN[0].kode); }); }}>
      <div className="profil-grid">
        <div><label className="lbl" htmlFor="dok-jenis">Jenis dokumen</label>
          <select id="dok-jenis" name="jenis" className="isian" value={jenis} onChange={(e) => setJenis(e.target.value)}>
            {JENIS_DOKUMEN.map((x) => <option key={x.kode} value={x.kode}>{x.label}</option>)}
          </select></div>
        <div><label className="lbl" htmlFor="dok-judul">Judul {jenis === "SERTIFIKAT" ? "(nama pelatihan)" : "(boleh kosong)"}</label>
          <input id="dok-judul" name="judul" className="isian" maxLength={120} required={jenis === "SERTIFIKAT"} placeholder={jenis === "SERTIFIKAT" ? "Contoh: Pelatihan Kalibrasi Alat Kesehatan 2025" : j?.label} /></div>
        <div><label className="lbl" htmlFor="dok-nomor">Nomor dokumen</label>
          <input id="dok-nomor" name="nomor" className="isian" maxLength={80} autoComplete="off" /></div>
        {j?.berlaku && <div><label className="lbl" htmlFor="dok-berlaku">Berlaku sampai</label>
          <input id="dok-berlaku" name="berlakuSampai" type="date" className="isian" /><small>Kosongkan bila berlaku seumur hidup.</small></div>}
        <div><label className="lbl" htmlFor="dok-berkas">Berkas (PDF, JPG, PNG; maks. 5 MB)</label>
          <input id="dok-berkas" name="berkas" type="file" accept={TERIMA_DOKUMEN} required className="isian" /></div>
      </div>
      <div className="profil-simpan">
        <button className="kapsul utama" disabled={sibuk}><Upload aria-hidden /> {sibuk ? "Mengunggah…" : "Unggah"}</button>
        <div aria-live="polite">{!sibuk && pesan && <p className="profil-pesan" data-ok={pesan.ok ? "1" : "0"} role={pesan.ok ? "status" : "alert"}>{pesan.pesan}</p>}</div>
      </div>
      <p className="redup mt-3 text-[12px]">{catatan}</p>
    </form>
  </>);
}

/** Tombol tab sederhana (Biodata | Dokumen | Data Akun). */
export function TabProfil<T extends string>({ tab, pilih, daftar }: { tab: T; pilih: (t: T) => void; daftar: readonly T[] }) {
  return (
    <div className="cms-tab profil-tab" role="tablist" aria-label="Bagian profil">
      {daftar.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className="kapsul" onClick={() => pilih(t)}>{t}</button>)}
    </div>
  );
}
