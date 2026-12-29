"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Save, Trash2, UserCog, X } from "lucide-react";
import { IsianPegawai } from "@/components/imms/profil/isian";
import { inisial, type HasilProfil } from "@/lib/profil";
import { useKabar } from "@/components/imms/pakai-kabar";
import { GAGAL, kabarGalat, kabari } from "@/lib/emas-kabar";
import { DokumenProfil, TabProfil } from "@/components/imms/profil/dokumen-profil";
import { bacaProfilCms, hapusDokumenCms, hapusFotoCms, resetSandiCms, simpanProfilCms, unggahDokumenCms, type ProfilCms } from "./actions";

const TAB = ["Biodata", "Dokumen", "Data Akun"] as const;

export type AkunCms = { id: number; nama: string; email: string; peran: string; role: string | null; unitKerjaId: number | null; aktif: boolean; terakhirLogin: string | null; wajib: boolean; jabatan: string | null };

const waktu = (iso: string | null) => (iso ? new Date(iso).toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "medium", timeStyle: "short" }) + " WIB" : "Belum pernah masuk");

/**
 * Profil lengkap satu pengguna untuk Super Admin (dibuka dengan mengeklik nama di tabel):
 * tab Biodata (nama, login, kontak, nomor kepegawaian), Dokumen (STR, SIP, sertifikat, KTP, SK), dan
 * Data Akun (peran, tingkatan, unit, aktif, reset sandi). Sandi lama tidak bisa dilihat: tersimpan sebagai hash.
 */
export function PanelProfil({ id, tutup, akun, sendiri, role, units, tingkatan, simpanAkun, sibuk: sibukAkun }: {
  id: number; tutup: () => void; akun: AkunCms | null; sendiri: boolean;
  role: { nama: string; tingkat: string }[]; units: { id: number; nama: string }[]; tingkatan: string[];
  simpanAkun: (v: AkunCms) => void; sibuk: boolean;
}) {
  // Hanya perubahan yang disimpan di state; setelah tersimpan, data baru dari server menimpa nilai lama.
  const [ubah, setUbah] = useState<Partial<AkunCms>>({});
  const a: AkunCms | null = akun ? { ...akun, ...ubah } : null;
  const setA = (v: AkunCms) => setUbah({ role: v.role, peran: v.peran, unitKerjaId: v.unitKerjaId, aktif: v.aktif });
  const diubah = !!a && !!akun && (a.role !== akun.role || a.peran !== akun.peran || a.unitKerjaId !== akun.unitKerjaId || a.aktif !== akun.aktif);
  const router = useRouter(), kotak = useRef<HTMLElement>(null), form = useRef<HTMLFormElement>(null);
  const [p, setP] = useState<ProfilCms | null | undefined>(undefined);
  const [st, aksi, sibuk] = useActionState<HasilProfil, FormData>(async (lama, fd) => {
    try { return await simpanProfilCms(id, lama, fd); } catch (e) { const k = kabarGalat(e, "Profil tersimpan."); return k?.jenis === "ok" ? { ok: k.teks } : { error: k?.teks ?? GAGAL }; }
  }, undefined);
  const [pesanFoto, setPesanFoto] = useState("");
  const [tab, setTab] = useState<(typeof TAB)[number]>("Biodata");
  const [reset, setReset] = useState<{ pesan: string; ok: boolean; sandi?: string } | null>(null);
  const [mereset, setMereset] = useState(false);
  useKabar(st); useKabar(reset); // sandi sementara hanya tampil di panel, tidak ikut di notifikasi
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
              try { const r = await hapusFotoCms(id); setPesanFoto(r.pesan); kabari(r.ok ? "ok" : "galat", r.pesan); if (r.ok) setP({ ...p, foto: null }); } catch { setPesanFoto("Foto tidak bisa dihapus."); kabari("galat", "Foto tidak bisa dihapus."); }
            }}><Trash2 aria-hidden /> Hapus foto</button></div>}
            {pesanFoto && <p role="status">{pesanFoto}</p>}
          </div>
        </div>
        <TabProfil tab={tab} pilih={setTab} daftar={TAB} />
        {tab === "Data Akun" && a && (
          <div className="profil-akun my-4" aria-label="Akun">
            <h4 className="mb-2 flex items-center gap-2 text-[13px] font-semibold"><UserCog size={15} aria-hidden /> Akun</h4>
            <p className="text-[13px]">Status: <b>{!a.aktif ? "Nonaktif (tidak dapat masuk)" : a.wajib ? "Belum aktif" : "Aktif"}</b> · Masuk terakhir: <b>{waktu(a.terakhirLogin)}</b></p>
            {a.aktif && a.wajib && <p className="redup mt-1 text-[12px]">Belum aktif = pemilik akun belum mengganti sandi awal dari admin. Akun aktif sendiri setelah ia masuk ke EMAS dengan sandi awal (kartu akun) lalu membuat sandi baru.</p>}
            {a.jabatan && <p className="redup mt-1 text-[12px]">Catatan pendaftaran: {a.jabatan}</p>}
            <div className="profil-grid mt-3">
              <div><label className="lbl" htmlFor="cms-role">Peran</label>
                <select id="cms-role" className="isian" value={a.role ?? ""} onChange={(e) => { const r = role.find((x) => x.nama === e.target.value); setA({ ...a, role: e.target.value || null, ...(r ? { peran: r.tingkat } : {}) }); }}>
                  <option value="">— ikuti tingkatan —</option>{role.map((r) => <option key={r.nama} value={r.nama}>{r.nama}</option>)}</select></div>
              <div><label className="lbl" htmlFor="cms-tingkat">Tingkatan</label>
                <select id="cms-tingkat" className="isian" value={a.peran} disabled={sendiri} onChange={(e) => setA({ ...a, peran: e.target.value })}>{tingkatan.map((t) => <option key={t}>{t}</option>)}</select></div>
              <div><label className="lbl" htmlFor="cms-unit">Unit kerja</label>
                <select id="cms-unit" className="isian" value={a.unitKerjaId ?? ""} onChange={(e) => setA({ ...a, unitKerjaId: e.target.value ? Number(e.target.value) : null })}>
                  <option value="">Semua unit</option>{units.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select></div>
              <div><span className="lbl">Akun aktif</span>
                <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={a.aktif} disabled={sendiri} onChange={(e) => setA({ ...a, aktif: e.target.checked })} /> {a.aktif ? "Aktif, boleh masuk" : "Nonaktif"}</label></div>
            </div>
            <div className="profil-simpan">
              <button type="button" className="kapsul utama" disabled={!diubah || sibukAkun} onClick={() => simpanAkun(a)}><Save aria-hidden /> {sibukAkun ? "Menyimpan…" : "Simpan akun"}</button>
            </div>
            <h4 className="mb-2 mt-6 flex items-center gap-2 text-[13px] font-semibold"><KeyRound size={15} aria-hidden /> Kata sandi</h4>
            <p className="redup text-[12px]">Sandi lama tidak bisa dilihat siapa pun, termasuk Super Admin, karena disimpan teracak satu arah (hash bcrypt). Bila pemilik akun lupa sandi, reset di sini.</p>
            {sendiri ? <p className="mt-2 text-[13px]">Ini akun Anda sendiri. Ganti sandi di <a className="tautan" href="/imms/akun">Akun Saya → Data Akun</a>.</p> : (
              <div className="profil-simpan">
                <button type="button" className="kapsul bahaya" disabled={mereset} onClick={async () => {
                  if (!confirm(`Reset sandi ${a.nama}? Sandi lamanya langsung tidak berlaku.`)) return;
                  setMereset(true);
                  try { setReset(await resetSandiCms(id)); } catch { setReset({ ok: false, pesan: "Gagal mereset. Coba lagi." }); } finally { setMereset(false); }
                }}><KeyRound aria-hidden /> {mereset ? "Mereset…" : "Reset password"}</button>
              </div>
            )}
            {reset && <div className="mt-3" role={reset.ok ? "status" : "alert"}>
              <p className="profil-pesan" data-ok={reset.ok ? "1" : "0"}>{reset.pesan}</p>
              {reset.sandi && <p className="mt-2">Sandi sementara: <span className="sandi-sementara">{reset.sandi}</span></p>}
              {reset.sandi && <p className="redup text-[12px]">Hanya tampil sekali. Catat atau serahkan sekarang; setelah panel ditutup sandi ini tidak bisa dilihat lagi.</p>}
            </div>}
          </div>
        )}
        {tab === "Dokumen" && (
          <div className="my-4">
            <DokumenProfil awal={p.dokumen} unggah={(fd) => unggahDokumenCms(id, fd)} hapus={(d) => hapusDokumenCms(d, id)}
              catatan="Dokumen kepegawaian hanya bisa dibuka oleh pemilik akun dan Super Admin. Setiap unggah dan hapus tercatat di audit." />
          </div>
        )}
        <div hidden={tab !== "Biodata"}>
        <h4 className="mb-2 text-[13px] font-semibold">Biodata</h4>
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
        </div>
      </>)}
    </section>
  );
}
