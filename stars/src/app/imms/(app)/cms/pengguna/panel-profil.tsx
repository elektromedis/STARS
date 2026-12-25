"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Save, Trash2, X } from "lucide-react";
import { IsianPegawai } from "@/components/imms/profil/isian";
import { inisial, type HasilProfil } from "@/lib/profil";
import { bacaProfilCms, hapusFotoCms, simpanProfilCms, type ProfilCms } from "./actions";

/** Profil satu pengguna untuk Super Admin: nama, nama pengguna, kontak, dan nomor kepegawaian. Unit & peran tetap di tabel. */
export function PanelProfil({ id, tutup }: { id: number; tutup: () => void }) {
  const router = useRouter(), kotak = useRef<HTMLElement>(null), form = useRef<HTMLFormElement>(null);
  const [p, setP] = useState<ProfilCms | null | undefined>(undefined);
  const [st, aksi, sibuk] = useActionState<HasilProfil, FormData>(simpanProfilCms.bind(null, id), undefined);
  const [pesanFoto, setPesanFoto] = useState("");
  useEffect(() => {
    let batal = false;
    bacaProfilCms(id).then((x) => { if (!batal) setP(x); }, () => { if (!batal) setP(null); });
    return () => { batal = true; };
  }, [id]);
  useEffect(() => { kotak.current?.scrollIntoView({ block: "start", behavior: "smooth" }); kotak.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { if (st?.ok) router.refresh(); if (st?.kolom) form.current?.querySelector<HTMLElement>(`[name="${st.kolom}"]`)?.focus(); }, [st, router]);
  return (
    <section ref={kotak} tabIndex={-1} className="kaca panel" aria-label="Profil pengguna" style={{ outline: "none" }}>
      <div className="flex items-start gap-3"><h3 className="text-[14px] font-semibold">Profil pengguna</h3>
        <button type="button" className="kapsul ml-auto" onClick={tutup}><X size={14} aria-hidden /> Tutup</button></div>
      {p === undefined && <p className="redup text-[13px]">Memuat…</p>}
      {p === null && <p className="profil-pesan" data-ok="0" role="alert">Profil tidak bisa dibuka. Tutup lalu coba lagi.</p>}
      {p && (<>
        <div className="profil-kepala my-3">
          <div className="profil-foto">{p.foto ? <img src={p.foto} alt={`Foto ${p.nama}`} width={96} height={96} /> : <span aria-hidden>{inisial(p.nama)}</span>}</div>
          <div className="profil-kepala-teks text-[13px]">
            <p>Status hari ini: <b>{p.status ?? "belum diisi"}</b></p>
            <p>Unit kerja: <b>{p.unit ?? "Semua unit"}</b> · Ruangan: <b>{p.ruangan ?? "Semua Ruangan/Instalasi"}</b></p>
            <p>Penanggung jawab: <b>{p.pj.length ? p.pj.join(", ") : "Belum ditetapkan"}</b></p>
            {p.foto && <div className="profil-tombol"><button type="button" className="kapsul bahaya" onClick={async () => {
              if (!confirm(`Hapus foto ${p.nama}?`)) return;
              try { const r = await hapusFotoCms(id); setPesanFoto(r.pesan); if (r.ok) setP({ ...p, foto: null }); } catch { setPesanFoto("Foto tidak bisa dihapus."); }
            }}><Trash2 aria-hidden /> Hapus foto</button></div>}
            {pesanFoto && <p role="status">{pesanFoto}</p>}
          </div>
        </div>
        <form ref={form} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => aksi(fd)); }}>
          <div className="profil-grid">
            <div><label className="lbl" htmlFor="cms-nama">Nama lengkap</label><input id="cms-nama" name="nama" className="isian" required minLength={2} maxLength={100} defaultValue={p.nama} autoComplete="off" aria-invalid={st?.kolom === "nama" || undefined} /></div>
            <div><label className="lbl" htmlFor="cms-email">Nama pengguna / login</label><input id="cms-email" name="email" className="isian" required maxLength={200} defaultValue={p.email} autoCapitalize="none" spellCheck={false} autoComplete="off" aria-invalid={st?.kolom === "email" || undefined} /></div>
            <IsianPegawai nilai={p.nilai} salah={st?.kolom} awal="cms" />
          </div>
          <div className="profil-simpan">
            <button className="kapsul utama" disabled={sibuk}><Save aria-hidden /> {sibuk ? "Menyimpan…" : "Simpan profil"}</button>
            <div aria-live="polite">{!sibuk && st && <p className="profil-pesan" data-ok={st.ok ? "1" : "0"}>{st.ok ?? st.error}</p>}</div>
          </div>
        </form>
      </>)}
    </section>
  );
}
