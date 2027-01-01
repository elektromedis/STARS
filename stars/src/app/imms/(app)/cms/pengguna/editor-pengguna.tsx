"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, KeyRound, Plus, Save, Search, Trash2, UserRound } from "lucide-react";
import { PILIHAN_URUT, tekanUrut, URUTAN_AWAL, urutkanPengguna, type Urutan } from "@/lib/urut-pengguna";
import { useKabar } from "@/components/imms/pakai-kabar";
import { GAGAL, kabarGalat } from "@/lib/emas-kabar";
import { TabKartuAkun } from "./kartu-akun";
import { PanelProfil } from "./panel-profil";
import { TabWaRuangan } from "./wa-ruangan";
import type { PengaturanWaRuangan, RingkasWaUnit } from "@/lib/wa-ruangan-jenis";
import { hapusRoleCms, setelSandiCms, simpanAksesCms, simpanPenggunaCms, simpanRoleCms, type HasilPengguna } from "./actions";

type Pengguna = { id: number; nama: string; email: string; peran: string; role: string | null; unitKerjaId: number | null; aktif: boolean; terakhirLogin: string | null; wajib: boolean; jabatan: string | null };
type Role = { nama: string; tingkat: string; ket: string; kustom: boolean; jumlah: number };
type Akses = { aksi: Record<string, boolean>; menu: Record<string, boolean> };
const TAB = ["Pengguna", "Kartu akun", "Peran", "Hak akses", "WhatsApp ruangan"] as const;
const PENUH = "Super Administrator";

const Saklar = ({ nilai, ubah, label, kunci }: { nilai: boolean; ubah: (v: boolean) => void; label: string; kunci?: boolean }) => (
  <button type="button" role="switch" aria-checked={nilai} aria-label={label} disabled={kunci} className="cms-saklar" onClick={() => ubah(!nilai)} />
);

export function EditorPengguna({ saya, menunggu, pengguna, units, role, akses, aksi, halaman, tingkatan, wa }: {
  saya: number; menunggu: number; pengguna: Pengguna[]; units: { id: number; nama: string }[]; role: Role[]; akses: Record<string, Akses>;
  aksi: { kode: string; label: string }[]; halaman: { href: string; label: string }[]; tingkatan: { nama: string; ket: string }[];
  wa: { awal: PengaturanWaRuangan; ringkas: RingkasWaUnit[] };
}) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TAB)[number]>("Pengguna");
  const [pesan, setPesan] = useState<HasilPengguna | null>(null);
  useKabar(pesan);
  const [sibuk, mulai] = useTransition();
  const jalankan = (f: () => Promise<HasilPengguna>) => mulai(async () => {
    try { const r = await f(); setPesan(r); if (r.ok) router.refresh(); } catch (e) { const k = kabarGalat(e, "Tersimpan."); setPesan({ ok: k?.jenis === "ok", pesan: k?.teks ?? GAGAL }); }
  });

  // ---------- Pengguna ----------
  const [cari, setCari] = useState("");
  const [ubahan, setUbahan] = useState<Record<number, Pengguna>>({});
  const [baru, setBaru] = useState({ nama: "", email: "", sandi: "", peran: "Operator", role: "", unitKerjaId: null as number | null });
  const [urutan, setUrutan] = useState<Urutan>(URUTAN_AWAL);
  // Diurutkan dari data tersimpan, bukan dari ubahan yang belum disimpan, supaya baris tidak berpindah saat sedang diedit.
  const daftar = useMemo(() => {
    const namaUnit = new Map(units.map((u) => [u.id, u.nama]));
    return urutkanPengguna(pengguna.filter((p) => !cari || `${p.nama} ${p.email} ${p.role ?? ""}`.toLowerCase().includes(cari.toLowerCase())), urutan, (id) => namaUnit.get(id));
  }, [pengguna, units, cari, urutan]);
  const baris = (p: Pengguna) => ubahan[p.id] ?? p;
  const ubahBaris = (p: Pengguna, v: Partial<Pengguna>) => setUbahan((u) => ({ ...u, [p.id]: { ...baris(p), ...v } }));
  const [profil, setProfil] = useState<number | null>(null);
  const pilihRole = (nama: string) => role.find((r) => r.nama === nama);

  // ---------- Peran ----------
  const [roleBaru, setRoleBaru] = useState({ nama: "", tingkat: "Operator", ket: "" });
  const [ubahRole, setUbahRole] = useState<{ lama: string; nama: string; tingkat: string; ket: string } | null>(null);

  // ---------- Hak akses ----------
  const [rolePilih, setRolePilih] = useState(role.find((r) => r.nama !== PENUH)?.nama ?? PENUH);
  const [aksesUbah, setAksesUbah] = useState<Record<string, Akses>>({});
  const a = aksesUbah[rolePilih] ?? akses[rolePilih] ?? { aksi: {}, menu: {} };
  const aturAkses = (v: Partial<Akses>) => setAksesUbah((x) => ({ ...x, [rolePilih]: { aksi: { ...a.aksi, ...(v.aksi ?? {}) }, menu: { ...a.menu, ...(v.menu ?? {}) } } }));
  const penuh = rolePilih === PENUH;

  return (
    <div className="space-y-4">
      <section className="kaca panel">
        <div className="flex flex-wrap items-center gap-2"><h2 className="!mb-0">CMS Pengguna</h2><Link href="/imms/cms" className="tautan ml-auto text-[13px]">‹ Semua CMS</Link></div>
        <p className="redup mt-1 text-[13px]">Kelola akun, tambah peran baru, dan nyalakan/matikan hak akses per peran. Akun dan peran sama dengan STARS (Admin → Pengguna / User System).</p>
        {menunggu > 0 && <p className="mt-3 text-[13px]"><b>{menunggu} pendaftar menunggu persetujuan.</b> <a href="/admin/pengguna" className="tautan">Setujui atau tolak di Admin STARS</a></p>}
        <div className="cms-tab mt-3" role="tablist">
          {TAB.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className="kapsul" onClick={() => { setTab(t); setPesan(null); }}>{t}</button>)}
        </div>
        {pesan && <p className="mt-2 text-[13px]" role="status" style={{ color: pesan.ok ? "var(--hijau)" : "var(--merah)" }}>{pesan.pesan}</p>}
      </section>

      {tab === "Pengguna" && (<>
        <section className="kaca panel space-y-3">
          <h3 className="text-[14px] font-semibold">Tambah pengguna</h3>
          <div className="cms-grid">
            <label className="cms-baris"><span>Nama</span><input className="isian" value={baru.nama} onChange={(e) => setBaru({ ...baru, nama: e.target.value })} /></label>
            <label className="cms-baris"><span>Email atau nama pengguna</span><input className="isian" type="text" autoCapitalize="none" spellCheck={false} value={baru.email} onChange={(e) => setBaru({ ...baru, email: e.target.value })} /></label>
            <label className="cms-baris"><span>Sandi awal (min. 8)</span><input className="isian" value={baru.sandi} onChange={(e) => setBaru({ ...baru, sandi: e.target.value })} autoComplete="new-password" /></label>
            <label className="cms-baris"><span>Peran</span>
              <select className="isian" value={baru.role} onChange={(e) => { const r = pilihRole(e.target.value); setBaru({ ...baru, role: e.target.value, peran: r?.tingkat ?? baru.peran }); }}>
                <option value="">— ikuti tingkatan —</option>{role.map((r) => <option key={r.nama} value={r.nama}>{r.nama}{r.kustom ? " (tambahan)" : ""}</option>)}
              </select></label>
            <label className="cms-baris"><span>Tingkatan sistem</span>
              <select className="isian" value={baru.peran} onChange={(e) => setBaru({ ...baru, peran: e.target.value })}>{tingkatan.map((t) => <option key={t.nama}>{t.nama}</option>)}</select></label>
            <label className="cms-baris"><span>Batas unit kerja</span>
              <select className="isian" value={baru.unitKerjaId ?? ""} onChange={(e) => setBaru({ ...baru, unitKerjaId: e.target.value ? Number(e.target.value) : null })}>
                <option value="">Semua unit</option>{units.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}
              </select></label>
          </div>
          <button type="button" className="kapsul utama" disabled={sibuk} onClick={() => jalankan(async () => {
            const r = await simpanPenggunaCms({ ...baru, aktif: true });
            if (r.ok) setBaru({ nama: "", email: "", sandi: "", peran: "Operator", role: "", unitKerjaId: null });
            return r;
          })}><Plus size={15} /> Tambah pengguna</button>
        </section>

        {profil && (() => {
          const p0 = pengguna.find((x) => x.id === profil);
          return <PanelProfil key={profil} id={profil} tutup={() => setProfil(null)}
            akun={p0 ? baris(p0) : null} sendiri={profil === saya} role={role.map((r) => ({ nama: r.nama, tingkat: r.tingkat }))} units={units} tingkatan={tingkatan.map((t) => t.nama)}
            simpanAkun={(v) => jalankan(async () => {
              const r = await simpanPenggunaCms({ id: v.id, nama: v.nama, email: v.email, peran: v.peran, role: v.role ?? "", unitKerjaId: v.unitKerjaId, aktif: v.aktif });
              if (r.ok) setUbahan((u) => { const n = { ...u }; delete n[v.id]; return n; });
              return r;
            })} sibuk={sibuk} />;
        })()}

        <section className="kaca panel space-y-3">
          <div className="relative max-w-sm"><Search size={15} className="redup2 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
            <input className="isian cari" placeholder="Cari nama, email, peran…" value={cari} onChange={(e) => setCari(e.target.value)} aria-label="Cari pengguna" /></div>
          <div className="cms-urut" role="group" aria-label="Urutkan pengguna">
            <span className="redup text-[13px]">Urutkan</span>
            {PILIHAN_URUT.map(({ kunci, label, arah }) => {
              const pilih = urutan.kunci === kunci, Panah = urutan.turun ? ArrowDown : ArrowUp;
              return <button key={kunci} type="button" className="kapsul" aria-pressed={pilih} title={pilih ? `${arah[urutan.turun ? 1 : 0]}. Tekan lagi untuk membalik.` : `Urutkan menurut ${label.toLowerCase()}`}
                onClick={() => setUrutan((u) => tekanUrut(u, kunci))}>{label}{pilih && <><Panah aria-hidden /><span className="sr-only">, {arah[urutan.turun ? 1 : 0]}</span></>}</button>;
            })}
          </div>
          <p className="redup2 text-[12px]" role="status">{daftar.length ? `${daftar.length} pengguna` : "Tidak ada pengguna yang cocok."}</p>
          <div className="overflow-x-auto">
            <table className="cms-tabel-menu cms-tabel-pengguna">
              <thead><tr><th>Nama / email</th><th>Peran</th><th>Tingkatan</th><th>Unit</th><th>Aktif</th><th /></tr></thead>
              <tbody>
                {daftar.map((p0) => {
                  const p = baris(p0), diubah = Boolean(ubahan[p0.id]), sendiri = p0.id === saya;
                  return (
                    <tr key={p0.id}>
                      <td><button type="button" className="tautan text-left font-semibold" onClick={() => setProfil(p0.id)} title="Buka profil lengkap">{p.nama}</button><div className="redup2 text-[12px]">{p.email}{p.wajib ? " · belum aktif" : ""}{!p.aktif ? " · nonaktif" : ""}</div></td>
                      <td><select className="isian" value={p.role ?? ""} onChange={(e) => { const r = pilihRole(e.target.value); ubahBaris(p0, { role: e.target.value || null, ...(r ? { peran: r.tingkat } : {}) }); }} aria-label={`Peran ${p.nama}`}>
                        <option value="">— ikuti tingkatan —</option>{role.map((r) => <option key={r.nama} value={r.nama}>{r.nama}</option>)}</select></td>
                      <td><select className="isian" value={p.peran} disabled={sendiri} onChange={(e) => ubahBaris(p0, { peran: e.target.value })} aria-label={`Tingkatan ${p.nama}`}>{tingkatan.map((t) => <option key={t.nama}>{t.nama}</option>)}</select></td>
                      <td><select className="isian" value={p.unitKerjaId ?? ""} onChange={(e) => ubahBaris(p0, { unitKerjaId: e.target.value ? Number(e.target.value) : null })} aria-label={`Unit ${p.nama}`}>
                        <option value="">Semua unit</option>{units.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select></td>
                      <td><Saklar nilai={p.aktif} kunci={sendiri} ubah={(v) => ubahBaris(p0, { aktif: v })} label={`Aktif ${p.nama}`} /></td>
                      <td className="whitespace-nowrap">
                        <button type="button" className="kapsul" disabled={!diubah || sibuk} onClick={() => jalankan(async () => {
                          const r = await simpanPenggunaCms({ id: p.id, nama: p.nama, email: p.email, peran: p.peran, role: p.role ?? "", unitKerjaId: p.unitKerjaId, aktif: p.aktif });
                          if (r.ok) setUbahan((u) => { const n = { ...u }; delete n[p0.id]; return n; });
                          return r;
                        })} aria-label={`Simpan ${p.nama}`}><Save size={14} /></button>
                        <button type="button" className="kapsul" onClick={() => setProfil(p0.id)} aria-label={`Profil ${p.nama}`} title="Profil"><UserRound size={14} /></button>
                        <button type="button" className="kapsul" disabled={sibuk} onClick={() => {
                          const s = prompt(`Sandi baru untuk ${p.email} (min. 8 karakter):`);
                          if (s) jalankan(() => setelSandiCms(p.id, s));
                        }} aria-label={`Setel ulang sandi ${p.nama}`}><KeyRound size={14} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </>)}

      {tab === "Kartu akun" && <TabKartuAkun saya={saya} pengguna={pengguna} units={units} />}

      {tab === "WhatsApp ruangan" && <TabWaRuangan {...wa} jalankan={jalankan} sibuk={sibuk} />}

      {tab === "Peran" && (<>
        <section className="kaca panel space-y-3">
          <h3 className="text-[14px] font-semibold">{ubahRole ? `Ubah peran ${ubahRole.lama}` : "Tambah peran"}</h3>
          <div className="cms-grid">
            <label className="cms-baris"><span>Nama peran</span><input className="isian" maxLength={60} value={ubahRole?.nama ?? roleBaru.nama} onChange={(e) => (ubahRole ? setUbahRole({ ...ubahRole, nama: e.target.value }) : setRoleBaru({ ...roleBaru, nama: e.target.value }))} placeholder="mis. Teknisi Magang" /></label>
            <label className="cms-baris"><span>Tingkatan sistem</span>
              <select className="isian" value={ubahRole?.tingkat ?? roleBaru.tingkat} onChange={(e) => (ubahRole ? setUbahRole({ ...ubahRole, tingkat: e.target.value }) : setRoleBaru({ ...roleBaru, tingkat: e.target.value }))}>
                {tingkatan.map((t) => <option key={t.nama} value={t.nama}>{t.nama}</option>)}</select>
              <small>{tingkatan.find((t) => t.nama === (ubahRole?.tingkat ?? roleBaru.tingkat))?.ket}</small></label>
            <label className="cms-baris"><span>Keterangan</span><input className="isian" maxLength={160} value={ubahRole?.ket ?? roleBaru.ket} onChange={(e) => (ubahRole ? setUbahRole({ ...ubahRole, ket: e.target.value }) : setRoleBaru({ ...roleBaru, ket: e.target.value }))} /></label>
          </div>
          <div className="flex gap-2">
            <button type="button" className="kapsul utama" disabled={sibuk} onClick={() => jalankan(async () => {
              const r = ubahRole ? await simpanRoleCms(ubahRole) : await simpanRoleCms(roleBaru);
              if (r.ok) { setRoleBaru({ nama: "", tingkat: "Operator", ket: "" }); setUbahRole(null); }
              return r;
            })}>{ubahRole ? <><Save size={15} /> Simpan peran</> : <><Plus size={15} /> Tambah peran</>}</button>
            {ubahRole && <button type="button" className="kapsul" onClick={() => setUbahRole(null)}>Batal</button>}
          </div>
          <p className="redup2 text-[12px]">Tingkatan = batas hak dasar. Setelah ditambah, atur halaman & aksi yang boleh di tab Hak akses.</p>
        </section>
        <section className="kaca panel">
          <div className="overflow-x-auto">
            <table className="cms-tabel-menu">
              <thead><tr><th>Peran</th><th>Tingkatan</th><th>Keterangan</th><th>Pengguna</th><th /></tr></thead>
              <tbody>
                {role.map((r) => (
                  <tr key={r.nama}>
                    <td className="font-semibold">{r.nama}{r.kustom && <span className="lencana biru ml-1">tambahan</span>}</td>
                    <td>{r.tingkat}</td><td className="redup">{r.ket}</td><td>{r.jumlah}</td>
                    <td className="whitespace-nowrap">
                      <button type="button" className="tautan text-[12px]" onClick={() => { setRolePilih(r.nama); setTab("Hak akses"); }}>Hak akses</button>
                      {r.kustom && <>
                        <button type="button" className="tautan ml-2 text-[12px]" onClick={() => setUbahRole({ lama: r.nama, nama: r.nama, tingkat: r.tingkat, ket: r.ket })}>Ubah</button>
                        <button type="button" className="kapsul ml-2" disabled={sibuk || r.jumlah > 0} title={r.jumlah ? "Masih dipakai pengguna" : "Hapus peran"} onClick={() => { if (confirm(`Hapus peran ${r.nama}?`)) jalankan(() => hapusRoleCms(r.nama)); }} aria-label={`Hapus ${r.nama}`}><Trash2 size={13} /></button>
                      </>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </>)}

      {tab === "Hak akses" && (
        <section className="kaca panel space-y-4">
          <label className="cms-baris max-w-sm"><span>Peran</span>
            <select className="isian" value={rolePilih} onChange={(e) => setRolePilih(e.target.value)}>
              {role.map((r) => <option key={r.nama} value={r.nama}>{r.nama} ({r.jumlah})</option>)}</select></label>
          {penuh && <p className="text-[13px]" style={{ color: "var(--kuning)" }}>Super Administrator selalu memiliki akses penuh dan tidak bisa dibatasi.</p>}
          <div className="cms-grid">
            <div>
              <h3 className="mb-2 text-[14px] font-semibold">Aksi</h3>
              <ul className="space-y-2">{aksi.map((x) => (
                <li key={x.kode} className="flex items-center gap-3 text-[13px]"><Saklar nilai={penuh || a.aksi[x.kode] !== false} kunci={penuh} ubah={(v) => aturAkses({ aksi: { [x.kode]: v } })} label={x.label} /> {x.label}</li>
              ))}</ul>
            </div>
            <div>
              <h3 className="mb-2 text-[14px] font-semibold">Halaman EMAS</h3>
              <ul className="space-y-2">{halaman.map((h) => (
                <li key={h.href} className="flex items-center gap-3 text-[13px]"><Saklar nilai={penuh || a.menu[h.href] !== false} kunci={penuh} ubah={(v) => aturAkses({ menu: { [h.href]: v } })} label={h.label} />
                  <span className={h.href === "/imms" ? "font-semibold" : ""}>{h.label}</span></li>
              ))}</ul>
              <p className="redup2 mt-2 text-[12px]">OFF = menu disembunyikan dan halaman ditolak untuk peran ini. Sakelar utama OFF menutup semua halaman EMAS kecuali Beranda.</p>
            </div>
          </div>
          <button type="button" className="kapsul utama" disabled={sibuk || penuh || !aksesUbah[rolePilih]} onClick={() => jalankan(async () => {
            const r = await simpanAksesCms(rolePilih, a.aksi, a.menu);
            if (r.ok) setAksesUbah((x) => { const n = { ...x }; delete n[rolePilih]; return n; });
            return r;
          })}><Save size={15} /> Simpan hak akses {rolePilih}</button>
        </section>
      )}
    </div>
  );
}
