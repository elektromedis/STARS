"use client";

import { startTransition, useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { Camera, KeyRound, MonitorPlay, Save, Trash2 } from "lucide-react";
import { aturStatusSaya, hapusDokumenSaya, hapusFotoSaya, simpanFotoSaya, simpanProfilSaya, unggahDokumenSaya } from "@/app/imms/(app)/akun/actions";
import { UbahSandi } from "@/app/akun/ubah-sandi";
import { inisial, STATUS_HARI, type HasilProfil } from "@/lib/profil";
import { potongFoto } from "./foto";
import { IsianPegawai, type NilaiProfil } from "./isian";
import { DokumenProfil, TabProfil } from "./dokumen-profil";
import type { Dokumen } from "@/lib/dokumen-pengguna";
import { useKabar } from "@/components/imms/pakai-kabar";

const TAB = ["Biodata", "Dokumen", "Data Akun"] as const;

const Pesan = ({ h }: { h: HasilProfil }) => (h ? <p className="profil-pesan" data-ok={h.ok ? "1" : "0"} role={h.ok ? "status" : "alert"}>{h.ok ?? h.error}</p> : null);

type Isi = {
  nama: string; login: string; peran: string; jabatan: string | null; unit: string | null; foto: string | null; status: string | null;
  ruanganId: number | null; ruangan: { unit: string; item: { id: number; nama: string }[] }[]; pj: string[]; nilai: NilaiProfil; dokumen: Dokumen[];
};

/** Kepala (foto, status hari ini) + tab Biodata, Dokumen, dan Data Akun milik pengguna yang sedang masuk. */
export function ProfilSaya({ nama, login, peran, jabatan, unit, foto, status, ruanganId, ruangan, pj, nilai, dokumen }: Isi) {
  const [tab, setTab] = useState<(typeof TAB)[number]>("Biodata");
  const [hasilAtas, setHasilAtas] = useState<HasilProfil>(undefined);
  const [sibuk, mulai] = useTransition();
  const berkas = useRef<HTMLInputElement>(null);
  const jalan = (f: () => Promise<HasilProfil>) => mulai(async () => { try { setHasilAtas(await f()); } catch { setHasilAtas({ error: "Gagal menyimpan. Periksa sambungan lalu coba lagi." }); } });
  const kirimFoto = (f: File | undefined) => {
    if (!f) return;
    jalan(async () => {
      let b: Blob;
      try { b = await potongFoto(f); } catch { return { error: "Foto ini tidak bisa dibaca. Pakai JPG atau PNG." }; }
      const fd = new FormData(); fd.set("foto", new File([b], "foto.jpg", { type: "image/jpeg" }));
      return simpanFotoSaya(fd);
    });
  };

  const [st, aksi, menyimpan] = useActionState<HasilProfil, FormData>(simpanProfilSaya, undefined);
  useKabar(st); useKabar(hasilAtas);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { if (st?.kolom) form.current?.querySelector<HTMLElement>(`[name="${st.kolom}"]`)?.focus(); }, [st]);

  const semua = unit ? `Semua ruangan di ${unit}` : "Semua Ruangan/Instalasi";
  return (<>
    <section className="kaca panel">
      <div className="profil-kepala">
        <div className="profil-foto">{foto ? <img src={foto} alt={`Foto ${nama}`} width={96} height={96} /> : <span aria-hidden>{inisial(nama)}</span>}</div>
        <div className="profil-kepala-teks">
          <h2>{nama}</h2>
          <p className="redup text-[13px]">{[jabatan, peran].filter(Boolean).join(" · ")}</p>
          <div className="profil-tombol">
            <Link href="/imms/presentasi?dari=akun" className="kapsul utama"><MonitorPlay aria-hidden /> Presentasi</Link>
            <button type="button" className="kapsul" disabled={sibuk} onClick={() => berkas.current?.click()}><Camera aria-hidden /> {foto ? "Ganti foto" : "Pasang foto"}</button>
            {foto && <button type="button" className="kapsul bahaya" disabled={sibuk} onClick={() => { if (confirm("Hapus foto profil?")) jalan(hapusFotoSaya); }}><Trash2 aria-hidden /> Hapus foto</button>}
            <input ref={berkas} type="file" accept="image/*" hidden aria-label="Pilih foto profil" onChange={(e) => { kirimFoto(e.target.files?.[0]); e.target.value = ""; }} />
          </div>
        </div>
      </div>
      <h3 id="status-hari" className="mb-2 mt-5 text-[13px] font-semibold">Status saya hari ini</h3>
      <div className="profil-status" role="group" aria-labelledby="status-hari">
        {STATUS_HARI.map((s) => <button key={s.kode} type="button" className="kapsul" aria-pressed={status === s.kode} disabled={sibuk} onClick={() => jalan(() => aturStatusSaya(status === s.kode ? null : s.kode))}>{s.label}</button>)}
      </div>
      <p className="redup mt-2 text-[12px]">Berlaku sampai tengah malam. Tekan lagi untuk mengosongkan.</p>
      <div className="mt-2" aria-live="polite">{sibuk ? <p className="redup text-[13px]">Menyimpan…</p> : <Pesan h={hasilAtas} />}</div>
    </section>

    <section className="kaca panel">
      <TabProfil tab={tab} pilih={setTab} daftar={TAB} />
      <div hidden={tab !== "Biodata"}>
      <h2>Biodata</h2>
      <form ref={form} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => aksi(fd)); }}>
        <div className="profil-grid">
          <div><span className="lbl">Nama lengkap</span><div className="profil-tetap">{nama}</div></div>
          <div><span className="lbl">Nama pengguna / login</span><div className="profil-tetap">{login}</div></div>
          <div><span className="lbl">Unit kerja</span><div className="profil-tetap">{unit ?? "Semua unit"}</div></div>
          <div><span className="lbl">Penanggung jawab</span><div className="profil-tetap">{pj.length ? pj.join(", ") : "Belum ditetapkan"}</div></div>
          <div><label className="lbl" htmlFor="saya-ruanganId">Ruangan / instalasi</label>
            <select id="saya-ruanganId" name="ruanganId" className="isian" defaultValue={ruanganId ?? ""} aria-invalid={st?.kolom === "ruanganId" || undefined}>
              <option value="">{semua}</option>
              {ruangan.map((g) => <optgroup key={g.unit} label={g.unit}>{g.item.map((r) => <option key={r.id} value={r.id}>{r.nama}</option>)}</optgroup>)}
            </select></div>
          <IsianPegawai nilai={nilai} salah={st?.kolom} awal="saya" />
        </div>
        <p className="redup mt-3 text-[12px]">Nama, nama pengguna, unit kerja, dan penanggung jawab diatur admin EMAS. Kontak, NIP, STR, SIP, dan foto hanya terlihat oleh Anda dan admin.</p>
        <div className="profil-simpan">
          <button className="kapsul utama" disabled={menyimpan}><Save aria-hidden /> {menyimpan ? "Menyimpan…" : "Simpan profil"}</button>
          <div aria-live="polite">{!menyimpan && <Pesan h={st} />}</div>
        </div>
      </form>
      </div>

      {tab === "Dokumen" && (<>
        <h2>Dokumen</h2>
        <DokumenProfil awal={dokumen} unggah={unggahDokumenSaya} hapus={hapusDokumenSaya}
          catatan="STR, SIP, sertifikat pelatihan, KTP, dan SK hanya bisa dibuka oleh Anda dan Super Admin. Pantau tanggal berlaku STR/SIP: tanda kuning muncul 90 hari sebelum habis." />
      </>)}

      {tab === "Data Akun" && (<>
        <h2>Data Akun</h2>
        <div className="profil-grid mb-4">
          <div><span className="lbl">Nama pengguna / login</span><div className="profil-tetap">{login}</div></div>
          <div><span className="lbl">Peran</span><div className="profil-tetap">{peran}</div></div>
        </div>
        <h3 className="mb-2 flex items-center gap-2 text-[13px] font-semibold"><KeyRound size={15} aria-hidden /> Ubah kata sandi</h3>
        <div className="form-alat-emas"><UbahSandi /></div>
        <p className="redup mt-3 text-[12px]">Sandi disimpan teracak satu arah (hash), jadi tidak bisa dilihat siapa pun, termasuk admin. Lupa sandi? Minta Super Admin mereset: Anda mendapat sandi sementara dan wajib menggantinya saat masuk.</p>
      </>)}
    </section>
  </>);
}
