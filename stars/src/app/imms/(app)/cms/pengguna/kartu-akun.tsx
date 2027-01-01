"use client";

import { useMemo, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { roleDosen } from "@/lib/role-daftar";
import { kabari } from "@/lib/emas-kabar";
import { buatKartuAkun, type KartuAkun } from "./actions";

type Orang = { id: number; nama: string; email: string; peran: string; role: string | null; unitKerjaId: number | null; aktif: boolean; wajib: boolean; jabatan: string | null };

/** Tab "Kartu akun": sandi awal acak dibuat saat tombol ditekan, tampil sekali untuk dicetak, dan hanya sidiknya yang disimpan. */
export function TabKartuAkun({ saya, pengguna, units }: { saya: number; pengguna: Orang[]; units: { id: number; nama: string }[] }) {
  const [unit, setUnit] = useState<string>("");
  const [lupa, setLupa] = useState(false);
  const [batal, setBatal] = useState<Set<number>>(new Set()); // yang dicoret dari pilihan
  const [pilihLupa, setPilihLupa] = useState<Set<number>>(new Set());
  const [kartu, setKartu] = useState<KartuAkun[] | null>(null);
  const [galat, setGalat] = useState("");
  const [sibuk, mulai] = useTransition();
  const calon = useMemo(() => pengguna.filter((p) => p.aktif && p.id !== saya && p.peran !== "Super Admin"), [pengguna, saya]);
  const kunci = (p: Orang) => (roleDosen(p.role) ? "dosen" : p.unitKerjaId ? String(p.unitKerjaId) : "0");
  const jumlah = useMemo(() => { const m: Record<string, number> = {}; for (const p of calon) if (p.wajib) m[kunci(p)] = (m[kunci(p)] ?? 0) + 1; return m; }, [calon]);
  const tampil = calon.filter((p) => unit && kunci(p) === unit && p.wajib !== lupa);
  const dipilih = tampil.filter((p) => (lupa ? pilihLupa.has(p.id) : !batal.has(p.id)));
  const balik = (p: Orang) => (lupa ? setPilihLupa : setBatal)((x) => { const n = new Set(x); if (!n.delete(p.id)) n.add(p.id); return n; });
  const namaUnit = (k: string) => (k === "dosen" ? "Dosen (pembimbing, penguji, tamu)" : k === "0" ? "Tanpa batas unit (pimpinan, kepala, pemantau)" : units.find((u) => String(u.id) === k)?.nama ?? k);

  return (
    <section className="kaca panel space-y-3">
      <h3 className="text-[14px] font-semibold">Kartu akun</h3>
      <p className="redup text-[13px]">Pilih ruangan, lalu cetak. Sandi awal dibuat acak saat itu juga dan hanya tampil sekali. Pemilik wajib menggantinya saat masuk pertama. Mencetak ulang membuat kartu lama tidak berlaku.</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="cms-baris"><span>Ruangan</span>
          <select className="isian" value={unit} onChange={(e) => { setUnit(e.target.value); setBatal(new Set()); setPilihLupa(new Set()); }}>
            <option value="">— pilih —</option>
            {["dosen", "0", ...units.map((u) => String(u.id))].filter((k) => calon.some((p) => kunci(p) === k)).map((k) => <option key={k} value={k}>{namaUnit(k)} · {jumlah[k] ?? 0} belum aktif</option>)}
          </select></label>
        <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={lupa} onChange={(e) => setLupa(e.target.checked)} /> Tampilkan yang sudah aktif (lupa sandi)</label>
      </div>
      {unit && (tampil.length ? (
        <ul className="grid gap-1 text-[13px] sm:grid-cols-2">
          {tampil.map((p) => (
            <li key={p.id}><label className="flex items-start gap-2"><input type="checkbox" className="mt-1" checked={lupa ? pilihLupa.has(p.id) : !batal.has(p.id)} onChange={() => balik(p)} />
              <span><b>{p.nama}</b> <span className="redup2">{p.email} · {p.role ?? p.peran}</span></span></label></li>
          ))}
        </ul>
      ) : <p className="redup text-[13px]">{lupa ? "Belum ada akun aktif di ruangan ini." : "Semua akun di ruangan ini sudah aktif."}</p>)}
      {galat && <p role="alert" className="text-[13px]" style={{ color: "var(--merah)" }}>{galat}</p>}
      <button type="button" className="kapsul utama" disabled={sibuk || !dipilih.length} onClick={() => mulai(async () => {
        setGalat("");
        try {
          const r = await buatKartuAkun(dipilih.map((p) => p.id));
          if (r.kartu) { setKartu(r.kartu); kabari("ok", `${r.kartu.length} kartu dibuat. Cetak sekarang, sandinya tampil sekali.`); } else { setGalat(r.pesan); kabari("galat", r.pesan); }
        } catch { setGalat("Gagal membuat kartu. Coba lagi."); kabari("galat", "Gagal membuat kartu. Coba lagi."); }
      })}><Printer size={15} /> {sibuk ? "Membuat sandi…" : `Buat sandi & cetak ${dipilih.length} kartu`}</button>
      {kartu && createPortal(
        <div className="kartu-cetak" role="dialog" aria-modal="true" aria-label="Kartu akun">
          <div className="kartu-bilah">
            <b>{kartu.length} kartu · {namaUnit(unit)}</b>
            <span>Sandi hanya tampil sekali. Cetak sebelum ditutup.</span>
            <button type="button" onClick={() => window.print()}>Cetak</button>
            <button type="button" onClick={() => { if (confirm("Tutup? Sandi di kartu ini tidak bisa dilihat lagi.")) setKartu(null); }}>Selesai</button>
          </div>
          <div className="kartu-lembar">
            {kartu.map((k) => (
              <article key={k.pengguna} className="kartu-akun">
                <header>EMAS · RSUD Cipayung</header>
                <h4>{k.nama}</h4>
                {k.jabatan && <p>{k.jabatan}</p>}
                <dl>
                  <dt>Alamat</dt><dd>{window.location.host}</dd>
                  <dt>Nama pengguna</dt><dd>{k.pengguna}</dd>
                  <dt>Sandi awal</dt><dd>{k.sandi}</dd>
                </dl>
                <footer>{k.tamu ? "Hanya untuk melihat. Sandi berlaku sampai kartu berikutnya dicetak." : "Ganti sandi saat masuk pertama. Jangan dibagikan."}</footer>
              </article>
            ))}
          </div>
        </div>, document.body)}
    </section>
  );
}
