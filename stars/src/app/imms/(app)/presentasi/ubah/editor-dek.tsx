"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Download, Eye, EyeOff, MonitorPlay, Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { adalahBawaan, BATAS_DEK, dekBawaan, judulBawaan, SLIDE_BAWAAN, type Dek, type SlideDek } from "@/lib/dek-emas";
import { simpanDek } from "./actions";
import { useKabar } from "@/components/imms/pakai-kabar";

const isProfil = (id: string) => SLIDE_BAWAAN.some((s) => s.kode === id && s.profil);
const BANTU: Record<string, string> = {
  pembuka: "Contoh teks: Seminar Proposal, lalu nama dan NIM di baris berikutnya.",
  pegawai: "NIP, telepon, STR, dan SIP tetap tertutup sampai tombol mata ditekan.",
};

/** Pengubah susunan presentasi milik akun ini: urutan, tampil/sembunyi, judul, teks, dan slide tambahan. Angka tetap dari data EMAS. */
export function EditorDek({ awal, unduh }: { awal: Dek; unduh: boolean }) {
  const [dek, setDek] = useState(awal), [simpanan, setSimpanan] = useState(() => JSON.stringify(awal));
  const [buka, setBuka] = useState<string | null>(null), [pesan, setPesan] = useState<{ ok?: string; error?: string }>({}), [sibuk, mulai] = useTransition();
  useKabar(pesan);
  const berubah = JSON.stringify(dek) !== simpanan;
  useEffect(() => {
    if (!berubah) return;
    const f = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f);
  }, [berubah]);

  const ganti = (slide: SlideDek[]) => { setDek((d) => ({ ...d, slide })); setPesan({}); };
  const isi = (id: string, x: Partial<SlideDek>) => ganti(dek.slide.map((s) => (s.id === id ? { ...s, ...x } : s)));
  const geser = (i: number, arah: -1 | 1) => { const s = [...dek.slide], j = i + arah; if (j < 0 || j >= s.length) return; [s[i], s[j]] = [s[j], s[i]]; ganti(s); };
  const tambah = () => {
    const id = `s-${Math.random().toString(36).slice(2, 10).padEnd(4, "0")}`;
    ganti([...dek.slide, { id, tampil: true, judul: "", teks: "" }]); setBuka(id);
    setTimeout(() => document.getElementById(`judul-${id}`)?.focus());
  };
  const kirim = (d: Dek | null) => mulai(async () => {
    try {
      const h = await simpanDek(d); setPesan(h);
      if (h.ok) { const baru = d ?? dekBawaan(); setDek(baru); setSimpanan(JSON.stringify(baru)); }
    } catch { setPesan({ error: "Gagal menyimpan. Periksa sambungan lalu coba lagi." }); }
  });

  let nomor = 0;
  return (
    <div className="space-y-4">
      <section className="kaca panel">
        <p className="text-[14px]">Atur presentasi untuk akun Anda. Judul dan teks bisa diubah. Angka tetap diambil dari data EMAS.</p>
        <div className="profil-tombol">
          <Link href="/imms/presentasi?dari=ubah" className="kapsul" onClick={(e) => { if (berubah && !confirm("Perubahan belum disimpan. Tetap buka presentasi?")) e.preventDefault(); }}><MonitorPlay aria-hidden /> Lihat presentasi</Link>
          {unduh && [["pptx", "Unduh PowerPoint"], ["pdf", "Unduh PDF"]].map(([f, l]) => <a key={f} href={`/api/imms/presentasi?format=${f}`} download className="kapsul" onClick={(e) => { if (berubah && !confirm("Perubahan belum disimpan, jadi tidak ikut terunduh. Lanjut unduh?")) e.preventDefault(); }}><Download aria-hidden /> {l}</a>)}
        </div>
        {unduh && <p className="redup mt-2 text-[12px]">Berkas memakai susunan tersimpan dan angka saat diunduh. NIP, telepon, STR, dan SIP tidak ikut.</p>}
        <label className="dek-saklar"><input type="checkbox" checked={dek.otomatis} onChange={(e) => { setDek({ ...dek, otomatis: e.target.checked }); setPesan({}); }} /> Slide berpindah sendiri tiap 9 detik</label>
      </section>

      <ol className="dek-daftar">
        {dek.slide.map((s, i) => {
          const bawaan = adalahBawaan(s.id), nama = s.judul || judulBawaan(s.id) || "Slide baru", terbuka = buka === s.id;
          if (s.tampil) nomor++;
          return (
            <li key={s.id} className="kaca panel dek-kartu" data-sembunyi={s.tampil ? undefined : "1"}>
              <div className="dek-kepala">
                <button type="button" className="dek-nama" aria-expanded={terbuka} aria-controls={`isi-${s.id}`} onClick={() => setBuka(terbuka ? null : s.id)}>
                  <i aria-hidden>{s.tampil ? nomor : "–"}</i><span><b>{nama}</b><small>{!s.tampil ? "Disembunyikan" : !bawaan ? "Slide buatan sendiri" : isProfil(s.id) ? "Profil Anda" : s.id === "pembuka" ? "Sampul" : "Data EMAS"}</small></span><ChevronDown size={18} aria-hidden />
                </button>
                <div className="dek-aksi">
                  <button type="button" onClick={() => geser(i, -1)} disabled={i === 0} aria-label={`Naikkan ${nama}`}><ArrowUp size={18} aria-hidden /></button>
                  <button type="button" onClick={() => geser(i, 1)} disabled={i === dek.slide.length - 1} aria-label={`Turunkan ${nama}`}><ArrowDown size={18} aria-hidden /></button>
                  <button type="button" onClick={() => isi(s.id, { tampil: !s.tampil })} aria-pressed={!s.tampil} aria-label={`${s.tampil ? "Sembunyikan" : "Tampilkan"} ${nama}`}>{s.tampil ? <Eye size={18} aria-hidden /> : <EyeOff size={18} aria-hidden />}</button>
                  {!bawaan && <button type="button" className="hapus" onClick={() => { if (!(s.judul || s.teks) || confirm(`Hapus slide "${nama}"?`)) ganti(dek.slide.filter((x) => x.id !== s.id)); }} aria-label={`Hapus ${nama}`}><Trash2 size={18} aria-hidden /></button>}
                </div>
              </div>
              <div id={`isi-${s.id}`} className="dek-isi" hidden={!terbuka}>
                <label className="lbl" htmlFor={`judul-${s.id}`}>{s.id === "pembuka" ? "Baris di bawah EMAS" : "Judul"}</label>
                <input id={`judul-${s.id}`} className="isian" value={s.judul} maxLength={BATAS_DEK.judul} placeholder={s.id === "pembuka" ? "Elektromedik: Manajemen Alat dan Servis" : judulBawaan(s.id) || "Judul slide"} onChange={(e) => isi(s.id, { judul: e.target.value })} />
                <label className="lbl" htmlFor={`teks-${s.id}`}>{bawaan && s.id !== "pembuka" ? "Teks tambahan (opsional)" : "Teks"}</label>
                <textarea id={`teks-${s.id}`} className="isian" rows={bawaan ? 3 : 7} value={s.teks} maxLength={BATAS_DEK.teks} onChange={(e) => isi(s.id, { teks: e.target.value })} />
                <p className="redup text-[12px]">{BANTU[s.id] ?? "Awali baris dengan tanda - untuk membuat poin."}</p>
              </div>
            </li>
          );
        })}
      </ol>
      <button type="button" className="kapsul dek-tambah" onClick={tambah} disabled={dek.slide.length >= BATAS_DEK.slide}><Plus aria-hidden /> Tambah slide</button>

      <div className="kaca panel dek-simpan" data-berubah={berubah ? "1" : undefined}>
        <button type="button" className="kapsul utama" disabled={sibuk || !berubah} onClick={() => kirim(dek)}><Save aria-hidden /> {sibuk ? "Menyimpan…" : "Simpan"}</button>
        <button type="button" className="kapsul awal" disabled={sibuk} onClick={() => { if (confirm("Kembalikan ke susunan awal? Teks dan slide buatan Anda akan hilang.")) kirim(null); }}><RotateCcw aria-hidden /> Susunan awal</button>
        <div aria-live="polite">{pesan.error || pesan.ok ? <p className="profil-pesan" data-ok={pesan.ok ? "1" : "0"} role={pesan.ok ? "status" : "alert"}>{pesan.ok ?? pesan.error}</p> : berubah && <p className="redup text-[13px]">Belum disimpan</p>}</div>
      </div>
    </div>
  );
}
