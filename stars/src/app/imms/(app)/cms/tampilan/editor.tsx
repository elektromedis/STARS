"use client";

import { useRef, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, ExternalLink, ImagePlus, RotateCcw, Save, Trash2 } from "lucide-react";
import { MENU, MENU_PUBLIK } from "@/components/imms/shell";
import { MENU_DOCK } from "@/components/imms/dock";
import { ANIMASI, GRUP_MODUL, HREF_MODUL, MAKS_MEDIA, HALAMAN_BERANDA, TEKS_BAWAAN as B, urlMedia, VERSI_TAMPILAN, type EmasCms, type MediaCms } from "@/lib/emas-cms";
import { hapusMediaCms, kembalikanBawaanCms, simpanIsiCms } from "../actions";
import { unggahMediaCms } from "../unggah";

const TAB = ["Versi", "Identitas & warna", "Beranda", "Urutan Beranda", "Menu umum", "Media dashboard"] as const;
type Tab = (typeof TAB)[number];

/** Semua menu yang bisa diubah: menu samping (petugas + tanpa akun) dan dock bawah, tanpa duplikat. */
const SEMUA_MENU = (() => {
  const peta = new Map<string, { href: string; label: string; grup: string; posisi: number }>();
  for (const g of [...MENU, ...MENU_PUBLIK]) g.item.forEach((i, k) => { if (!peta.has(i.href)) peta.set(i.href, { href: i.href, label: i.label, grup: g.judul, posisi: k + 1 }); });
  for (const d of MENU_DOCK) if (!peta.has(d.href)) peta.set(d.href, { href: d.href, label: d.label, grup: "Dock bawah", posisi: 0 });
  return [...peta.values()].filter((m) => !HREF_MODUL.has(m.href)); // menu modul diatur di sub menu CMS masing-masing
})();
const SEMUA_GRUP = [...new Set([...MENU, ...MENU_PUBLIK].map((g) => g.judul))].filter((g) => !GRUP_MODUL.has(g));

function Isian({ label, nilai, bawaan, ubah, maks, panjang, bantuan }: { label: string; nilai: string; bawaan?: string; ubah: (v: string) => void; maks: number; panjang?: boolean; bantuan?: string }) {
  return (
    <label className="cms-baris">
      <span>{label}</span>
      {panjang
        ? <textarea className="isian" rows={3} maxLength={maks} value={nilai} placeholder={bawaan} onChange={(e) => ubah(e.target.value)} />
        : <input className="isian" maxLength={maks} value={nilai} placeholder={bawaan} onChange={(e) => ubah(e.target.value)} />}
      {(bantuan || bawaan) && <small>{bantuan ?? "Kosongkan untuk memakai teks bawaan (abu-abu)."}</small>}
    </label>
  );
}
const Cek = ({ label, nilai, ubah }: { label: string; nilai: boolean; ubah: (v: boolean) => void }) => (
  <label className="cms-cek"><input type="checkbox" checked={nilai} onChange={(e) => ubah(e.target.checked)} /> {label}</label>
);
const mb = (b: number) => `${(b / 1048576).toFixed(1)} MB`;

/** Pilih logo dari foto yang ada, atau unggah baru (aset). */
function PilihLogo({ label, bantuan, nilai, bawaanLabel, foto, ubah, tambah }: { label: string; bantuan: string; nilai: string; bawaanLabel: string; foto: MediaCms[]; ubah: (v: string) => void; tambah: (f: File) => Promise<string | null> }) {
  const ref = useRef<HTMLInputElement>(null);
  const [sibuk, setSibuk] = useState(false);
  return (
    <div className="cms-baris"><span>{label}</span>
      <div className="flex items-center gap-2">
        {nilai ? <img src={urlMedia(nilai)} alt="" className="emas-logo-cms" style={{ width: 36, height: 36 }} /> : null}
        <select className="isian flex-1" value={nilai} onChange={(e) => ubah(e.target.value)} aria-label={label}>
          <option value="">{bawaanLabel}</option>
          {foto.map((m) => <option key={m.id} value={m.berkas}>{m.judul || m.berkas}{m.aset ? " (logo)" : ""}</option>)}
        </select>
        <button type="button" className="kapsul" disabled={sibuk} onClick={() => ref.current?.click()}><ImagePlus size={14} /> {sibuk ? "…" : "Unggah"}</button>
        <input ref={ref} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = ""; if (!f) return;
          setSibuk(true); const b = await tambah(f); setSibuk(false); if (b) ubah(b);
        }} />
      </div>
      <small>{bantuan}</small>
    </div>
  );
}

export function EditorCms({ awal }: { awal: EmasCms }) {
  const [c, setC] = useState<EmasCms>(awal);
  const [tab, setTab] = useState<Tab>("Versi");
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);
  const [berubah, setBerubah] = useState(false);
  const [sibuk, mulai] = useTransition();
  const [unggah, setUnggah] = useState<{ nama: string; persen: number }[]>([]);
  const [seret, setSeret] = useState(false);
  const pilih = useRef<HTMLInputElement>(null);
  const pilihHamilton = useRef<HTMLInputElement>(null);

  /** Ubah sebagian isian (immutabel). */
  const atur = <K extends keyof EmasCms>(k: K, v: Partial<EmasCms[K]> | EmasCms[K]) => {
    setC((x) => ({ ...x, [k]: Array.isArray(v) ? v : { ...(x[k] as object), ...(v as object) } }));
    setBerubah(true);
  };
  const terima = (r: { ok: boolean; pesan: string; cms?: EmasCms }) => { setPesan({ ok: r.ok, t: r.pesan }); if (r.cms) setC(r.cms); if (r.ok) setBerubah(false); };
  const simpan = () => mulai(async () => { try { terima(await simpanIsiCms(JSON.stringify(c))); } catch (e) { setPesan({ ok: false, t: e instanceof Error ? e.message : "Gagal menyimpan." }); } });
  const bawaan = () => { if (confirm("Kembalikan SEMUA isian CMS (termasuk sub menu modul) ke bawaan? Foto/video yang sudah diunggah tetap disimpan.")) mulai(async () => terima(await kembalikanBawaanCms())); };

  const menu = (href: string) => c.menu[href] ?? {};
  const galeri = c.media.item.filter((m) => !m.aset && !m.halaman6);
  const fotoHamilton = c.media.item.filter((m) => m.halaman6 && m.jenis === "foto" && !m.aset);
  const aturMenu = (href: string, v: { label?: string; sembunyi?: boolean; urut?: number }) => atur("menu", { ...c.menu, [href]: { ...menu(href), ...v } });

  // ---------- Media ----------
  const unggahBanyak = async (daftar: FileList | File[]) => {
    const berkas = [...daftar];
    for (const f of berkas) {
      setUnggah((u) => [...u, { nama: f.name, persen: 0 }]);
      try {
        const item = await unggahMediaCms(f, { kemajuan: (p) => setUnggah((u) => u.map((y) => (y.nama === f.name ? { ...y, persen: p } : y))) });
        setC((x) => ({ ...x, media: { ...x.media, item: [...x.media.item, item] } }));
        setPesan({ ok: true, t: `${f.name} terunggah dan langsung tampil di dashboard.` });
      } catch (e) { setPesan({ ok: false, t: `${f.name}: ${e instanceof Error ? e.message : "gagal"}` }); }
      setUnggah((u) => u.filter((y) => y.nama !== f.name));
    }
  };
  /** Unggah foto khusus sesi Hamilton C3; foto langsung masuk slot halaman 6, terpisah dari media dashboard. */
  const unggahHamilton = async (daftar: FileList | File[]) => {
    for (const f of [...daftar]) {
      setUnggah((u) => [...u, { nama: f.name, persen: 0 }]);
      try {
        const item = await unggahMediaCms(f, { kemajuan: (p) => setUnggah((u) => u.map((y) => (y.nama === f.name ? { ...y, persen: p } : y))) });
        if (item.jenis !== "foto") throw new Error("Sesi 6 hanya menerima berkas foto.");
        setC((x) => ({ ...x, media: { ...x.media, item: [...x.media.item, { ...item, halaman6: true }] } }));
        setBerubah(true);
        setPesan({ ok: true, t: `${f.name} terunggah khusus untuk sesi 6. Tekan Simpan perubahan.` });
      } catch (e) { setPesan({ ok: false, t: `${f.name}: ${e instanceof Error ? e.message : "gagal"}` }); }
      setUnggah((u) => u.filter((y) => y.nama !== f.name));
    }
  };
  const geserHamilton = (id: string, arah: -1 | 1) => {
    const item = [...c.media.item];
    const indeks = item.map((m) => m.id).filter((mid) => fotoHamilton.some((m) => m.id === mid));
    const i = indeks.indexOf(id), j = i + arah;
    if (i < 0 || j < 0 || j >= indeks.length) return;
    const a = item.findIndex((m) => m.id === indeks[i]), b = item.findIndex((m) => m.id === indeks[j]);
    [item[a], item[b]] = [item[b], item[a]];
    atur("media", { item });
  };
  /** Unggah logo (aset, tidak masuk galeri); hasilnya langsung tersimpan di server dan bisa dipilih. */
  const tambahAset = async (f: File) => {
    try {
      const item = await unggahMediaCms(f, { aset: true });
      setC((x) => ({ ...x, media: { ...x.media, item: [...x.media.item, item] } }));
      setPesan({ ok: true, t: `${f.name} terunggah. Tekan Simpan perubahan untuk memakainya.` });
      return item.berkas;
    } catch (e) { setPesan({ ok: false, t: `${f.name}: ${e instanceof Error ? e.message : "gagal"}` }); return null; }
  };
  const aturItem = (id: string, v: Partial<MediaCms>) => atur("media", { item: c.media.item.map((m) => (m.id === id ? { ...m, ...v } : m)) });
  const geserUrutan = (i: number, arah: -1 | 1) => {
    const j = i + arah; if (j < 0 || j >= c.beranda.urutan.length) return;
    const urutan = [...c.beranda.urutan]; [urutan[i], urutan[j]] = [urutan[j], urutan[i]];
    atur("beranda", { urutan });
  };
  const geser = (id: string, d: number) => {
    const g = c.media.item.filter((m) => !m.aset), i = g.findIndex((m) => m.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= g.length) return;
    [g[i], g[j]] = [g[j], g[i]];
    atur("media", { item: [...g, ...c.media.item.filter((m) => m.aset)] });
  };
  const hapus = (m: MediaCms) => { if (confirm(`Hapus "${m.judul || m.berkas}"? Berkas ikut terhapus dari server.`)) mulai(async () => {
    const r = await hapusMediaCms(m.id);
    setPesan({ ok: r.ok, t: r.pesan });
    // Hanya daftar media yang diperbarui, agar isian lain yang belum disimpan tidak hilang.
    if (r.ok) setC((x) => ({ ...x, tampilan: { ...x.tampilan, logo: x.tampilan.logo === m.berkas ? "" : x.tampilan.logo }, media: { ...x.media, item: x.media.item.filter((y) => y.id !== m.id) } }));
  }); };

  return (
    <div className="space-y-4">
      <section className="kaca panel">
        <h2>CMS Tampilan</h2>
        <p className="redup text-[13px]">Pilih versi tampilan, ubah identitas, warna, logo, Beranda, menu umum, dan foto/video dashboard tanpa coding. Isian kosong selalu kembali ke teks bawaan. Khusus Super Admin; setiap simpan tercatat di Jejak Audit.</p>
        <div className="cms-tab mt-3" role="tablist">
          {TAB.map((t) => <button key={t} type="button" role="tab" aria-selected={tab === t} className="kapsul" onClick={() => setTab(t)}>{t}</button>)}
          <a href="/imms" target="_blank" rel="noopener" className="kapsul ml-auto"><ExternalLink size={14} /> Lihat dashboard</a>
        </div>
      </section>

      {tab === "Versi" && (
        <section className="kaca panel" aria-labelledby="judul-versi">
          <h2 id="judul-versi">Versi tampilan EMAS</h2>
          <p className="redup mb-4 text-[13px]">Pilih satu, lalu tekan Simpan perubahan. Semua pengguna langsung memakai versi itu. Data alat, menu, dan akun tidak berubah.</p>
          <div className="cms-versi" role="radiogroup" aria-labelledby="judul-versi">
            {VERSI_TAMPILAN.map((v) => (
              <label key={v.kode} data-pilih={c.tampilan.versi === v.kode ? "1" : undefined}>
                <span className="contoh" data-v={v.kode} aria-hidden="true"><i /><b /><u /><u /><u /><s /></span>
                <span className="flex items-center gap-2"><input type="radio" name="versi-tampilan" checked={c.tampilan.versi === v.kode} onChange={() => atur("tampilan", { versi: v.kode })} />
                  <b>EMAS v.{v.kode}</b> <span className="redup">{v.nama}</span>{awal.tampilan.versi === v.kode && <span className="lencana hijau ml-auto">Dipakai</span>}</span>
                <small>{v.ket}</small>
                <a className="tautan text-[13px]" href={`/api/imms/versi?v=${v.kode}`} target="_blank" rel="noopener">Lihat dulu di perangkat ini</a>
              </label>
            ))}
          </div>
        </section>
      )}

      {tab === "Identitas & warna" && (
        <section className="kaca panel space-y-4">
          <div className="cms-grid">
            <Isian label="Nama aplikasi" nilai={c.identitas.nama} bawaan={B.nama} maks={24} ubah={(v) => atur("identitas", { nama: v })} />
            <Isian label="Kepanjangan" nilai={c.identitas.kepanjangan} bawaan={B.kepanjangan} maks={100} ubah={(v) => atur("identitas", { kepanjangan: v })} />
            <Isian label="Slogan" nilai={c.identitas.tagline} bawaan={B.tagline} maks={60} ubah={(v) => atur("identitas", { tagline: v })} />
            <Isian label="Nama instansi (di bawah slogan Beranda)" nilai={c.identitas.instansi} bawaan={B.instansi} maks={80} ubah={(v) => atur("identitas", { instansi: v })} bantuan="Kosong = tidak ditampilkan." />
          </div>
          <div className="cms-grid">
            <label className="cms-baris"><span>Warna aksen</span>
              <span className="flex items-center gap-2">
                <input type="color" value={c.tampilan.aksen || "#0a84ff"} onChange={(e) => atur("tampilan", { aksen: e.target.value })} aria-label="Pilih warna aksen" />
                <code className="text-[12px]">{c.tampilan.aksen || "bawaan (#0a84ff)"}</code>
                {c.tampilan.aksen && <button type="button" className="tautan text-[12px]" onClick={() => atur("tampilan", { aksen: "" })}>Pakai bawaan</button>}
              </span>
              <small>Warna tombol utama, tautan, dan menu aktif.</small>
            </label>
            <PilihLogo label="Logo aplikasi" bantuan="Menggantikan logo EMAS hidup di bilah atas, menu, dan Beranda. PNG transparan disarankan." nilai={c.tampilan.logo} bawaanLabel="Logo EMAS hidup (bawaan)"
              foto={c.media.item.filter((m) => m.jenis === "foto")} ubah={(v) => atur("tampilan", { logo: v })} tambah={tambahAset} />
            <PilihLogo label="Logo instansi" bantuan="Tampil di Beranda di samping nama instansi, dan di bilah atas halaman tanpa akun." nilai={c.tampilan.logoInstansi} bawaanLabel="Tanpa logo instansi"
              foto={c.media.item.filter((m) => m.jenis === "foto")} ubah={(v) => atur("tampilan", { logoInstansi: v })} tambah={tambahAset} />
            <label className="cms-baris"><span>Animasi dashboard (Beranda)</span>
              <select className="isian" value={c.tampilan.animasi} onChange={(e) => atur("tampilan", { animasi: e.target.value as EmasCms["tampilan"]["animasi"] })}>
                {ANIMASI.map((a) => <option key={a.kode} value={a.kode}>{a.label}</option>)}
              </select>
              <small>Pilihan gaya berlaku di v.1.0.0. Di versi lain hanya “Tanpa animasi” yang berpengaruh.</small>
            </label>
          </div>
        </section>
      )}

      {tab === "Beranda" && (
        <section className="kaca panel space-y-4">
          <Isian label="Bilah info (pengumuman di atas setiap halaman petugas)" nilai={c.beranda.bilahInfo} maks={300} ubah={(v) => atur("beranda", { bilahInfo: v })} panjang bantuan="Kosong = bilah tidak tampil. Contoh: Sidang skripsi EMAS, Selasa 29 Des 2026 pukul 09.00." />
          <div className="cms-grid">
            <Isian label="Label Dashboard Dosen" nilai={c.beranda.labelDosen} bawaan={B.labelDosen} maks={60} ubah={(v) => atur("beranda", { labelDosen: v })} />
            <Isian label="Tombol utama (pengunjung)" nilai={c.beranda.tombolUtama} bawaan={B.tombolUtama} maks={40} ubah={(v) => atur("beranda", { tombolUtama: v })} />
            <Isian label="Judul indikator" nilai={c.beranda.judulIndikator} bawaan={B.judulIndikator} maks={80} ubah={(v) => atur("beranda", { judulIndikator: v })} />
            <Isian label="Judul perbaikan berjalan" nilai={c.beranda.judulPerbaikan} bawaan={B.judulPerbaikan} maks={80} ubah={(v) => atur("beranda", { judulPerbaikan: v })} />
          </div>
          <div>
            <h3 className="mb-2 text-[14px] font-semibold">Bagian yang ditampilkan</h3>
            <div className="flex flex-wrap gap-4">
              <Cek label="Cerita KENALI · RAWAT · KENDALIKAN" nilai={c.beranda.tampilKisah} ubah={(v) => atur("beranda", { tampilKisah: v })} />
              <Cek label="4 kartu ringkasan" nilai={c.beranda.tampilKartu} ubah={(v) => atur("beranda", { tampilKartu: v })} />
              <Cek label="Indikator kinerja" nilai={c.beranda.tampilIndikator} ubah={(v) => atur("beranda", { tampilIndikator: v })} />
              <Cek label="Perbaikan berjalan" nilai={c.beranda.tampilPerbaikan} ubah={(v) => atur("beranda", { tampilPerbaikan: v })} />
            </div>
          </div>
          <div>
            <h3 className="mb-2 text-[14px] font-semibold">Judul 4 kartu ringkasan</h3>
            <div className="cms-grid">
              {(["alat", "program", "jadwal", "keluhan"] as const).map((k) => (
                <Isian key={k} label={B.kartu[k].replace("{ambang}", "…")} nilai={c.beranda.kartu[k]} bawaan={B.kartu[k]} maks={60} ubah={(v) => atur("beranda", { kartu: { ...c.beranda.kartu, [k]: v } })} />
              ))}
            </div>
          </div>
          <div>
            <h3 className="mb-1 text-[14px] font-semibold">Cerita 3 langkah</h3>
            <p className="redup2 mb-2 text-[12px]">Angka bisa disisipkan: {"{alat} {dinilai} {program} {jatuhTempo} {terlambat} {kepatuhan} {keluhan} {wo}"}. Contoh: “{"{alat}"} alat sudah terdata.”</p>
            <div className="cms-grid">
              {c.kisah.map((k, i) => (
                <div key={i} className="space-y-2 rounded-2xl border p-3" style={{ borderColor: "var(--garis)" }}>
                  <b className="text-[13px]">Langkah {i + 1}</b>
                  <Isian label="Kata" nilai={k.kata} bawaan={B.kisah[i].kata} maks={20} ubah={(v) => atur("kisah", c.kisah.map((x, j) => (j === i ? { ...x, kata: v } : x)))} />
                  <Isian label="Judul" nilai={k.judul} bawaan={B.kisah[i].judul} maks={100} ubah={(v) => atur("kisah", c.kisah.map((x, j) => (j === i ? { ...x, judul: v } : x)))} />
                  <Isian label="Teks" nilai={k.teks} bawaan={B.kisah[i].teks} maks={400} panjang ubah={(v) => atur("kisah", c.kisah.map((x, j) => (j === i ? { ...x, teks: v } : x)))} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {tab === "Menu umum" && (
        <section className="kaca panel space-y-4">
          <p className="redup text-[13px]">Menu umum: Beranda, tanpa akun, dock bawah, dan CMS. Menu Inventaris, Pemeliharaan, Perbaikan, Logistik, dan Laporan diatur di sub menu CMS masing-masing. Angka urutan kecil tampil di atas. Menu CMS tidak bisa disembunyikan. Menyembunyikan menu tidak mengunci halaman; untuk mengunci per peran, pakai CMS Pengguna.</p>
          <div className="overflow-x-auto">
            <table className="cms-tabel-menu">
              <thead><tr><th>Grup</th><th>Nama bawaan</th><th>Nama baru</th><th>Urutan</th><th>Sembunyikan</th></tr></thead>
              <tbody>
                {SEMUA_MENU.map((m) => (
                  <tr key={m.href}>
                    <td className="redup2">{c.grup[m.grup] || m.grup}</td>
                    <td>{m.label}</td>
                    <td><input className="isian" maxLength={40} value={menu(m.href).label ?? ""} placeholder={m.label} onChange={(e) => aturMenu(m.href, { label: e.target.value })} aria-label={`Nama baru ${m.label}`} /></td>
                    <td><input className="isian" style={{ width: 70 }} type="number" min={1} max={99} value={menu(m.href).urut ?? ""} placeholder={m.posisi ? String(m.posisi) : "—"} disabled={!m.posisi} onChange={(e) => aturMenu(m.href, { urut: e.target.value === "" ? undefined : Number(e.target.value) })} aria-label={`Urutan ${m.label}`} /></td>
                    <td>{m.href === "/imms/cms" ? <span className="redup2">—</span> : <input type="checkbox" checked={Boolean(menu(m.href).sembunyi)} onChange={(e) => aturMenu(m.href, { sembunyi: e.target.checked })} aria-label={`Sembunyikan ${m.label}`} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3 className="mb-2 text-[14px] font-semibold">Judul grup menu</h3>
            <div className="cms-grid">
              {SEMUA_GRUP.map((g) => <Isian key={g} label={g} nilai={c.grup[g] ?? ""} bawaan={g} maks={40} ubah={(v) => atur("grup", { ...c.grup, [g]: v })} />)}
            </div>
          </div>
        </section>
      )}

      {tab === "Urutan Beranda" && (
        <section className="kaca panel space-y-4">
          <div>
            <h3 className="mb-2 text-[14px] font-semibold">Urutan Tampilan Beranda</h3>
            <p className="redup2 mb-3 text-[12px]">Gunakan panah untuk mengatur urutan halaman. Hamilton C3 ditempatkan setelah “Lihat lebih dekat”.</p>
            <ol className="space-y-2">
              {c.beranda.urutan.map((k, i) => {
                const halaman = HALAMAN_BERANDA.find((h) => h.kunci === k);
                return <li key={k} className="flex items-center gap-3 rounded-xl border border-[var(--garis)] px-3 py-2">
                  <span className="w-7 text-right text-[12px] redup2">{i + 1}.</span><b className="flex-1 text-[13px]">{halaman?.label ?? k}</b>
                  <button type="button" className="kapsul" disabled={i === 0} onClick={() => geserUrutan(i, -1)} aria-label={`Naikkan ${halaman?.label ?? k}`}><ArrowUp size={14} /></button>
                  <button type="button" className="kapsul" disabled={i === c.beranda.urutan.length - 1} onClick={() => geserUrutan(i, 1)} aria-label={`Turunkan ${halaman?.label ?? k}`}><ArrowDown size={14} /></button>
                </li>;
              })}
            </ol>
          </div>
          <div className="cms-baris">
            <span>Hamilton C3 · sesi gulir 6</span>
            <small>Unggah foto langsung di sini. Foto khusus Hamilton tidak masuk Media dashboard dan hanya dipakai pada sesi 6. Tambahkan beberapa sudut agar alat berubah mengikuti scroll; foto ditampilkan utuh supaya stiker kalibrasi dan barcode tetap terlihat. {fotoHamilton.length} foto tersimpan.</small>
            <button type="button" className="kapsul mt-2 w-fit" onClick={() => pilihHamilton.current?.click()} disabled={sibuk}><ImagePlus size={14} /> Unggah foto Hamilton untuk sesi 6</button>
            <input ref={pilihHamilton} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={(e) => { if (e.target.files) void unggahHamilton(e.target.files); e.target.value = ""; }} />
            {unggah.map((u) => <div key={u.nama} className="mt-2 text-left text-[12px]">{u.nama} · {u.persen}%<div className="cms-kemajuan"><i style={{ width: `${u.persen}%` }} /></div></div>)}
            {fotoHamilton.length > 0 && <div className="cms-media mt-3">{fotoHamilton.map((m, i) => <div key={m.id} className="cms-media-kartu"><div className="pratinjau"><img src={urlMedia(m.berkas)} alt={m.judul || "Foto Hamilton C3"} loading="lazy" /></div><div className="flex items-center gap-2 p-3"><span className="flex-1 text-[12px]">Sudut {i + 1} · {m.judul || m.berkas}</span><button type="button" className="kapsul" disabled={i === 0} onClick={() => geserHamilton(m.id, -1)} aria-label="Geser foto Hamilton ke atas"><ArrowUp size={14} /></button><button type="button" className="kapsul" disabled={i === fotoHamilton.length - 1} onClick={() => geserHamilton(m.id, 1)} aria-label="Geser foto Hamilton ke bawah"><ArrowDown size={14} /></button><button type="button" className="kapsul" onClick={() => hapus(m)} aria-label="Hapus foto Hamilton" disabled={sibuk}><Trash2 size={14} /></button></div></div>)}</div>}
          </div>
        </section>
      )}

      {tab === "Media dashboard" && (
        <section className="kaca panel space-y-4">
          <div className="cms-grid">
            <Isian label="Judul galeri" nilai={c.media.judul} bawaan={B.media.judul} maks={80} ubah={(v) => atur("media", { judul: v })} />
            <Isian label="Keterangan galeri" nilai={c.media.keterangan} maks={300} ubah={(v) => atur("media", { keterangan: v })} bantuan="Opsional." />
            <label className="cms-baris"><span>Posisi di Beranda</span>
              <select className="isian" value={c.media.posisi} onChange={(e) => atur("media", { posisi: e.target.value as EmasCms["media"]["posisi"] })}>
                <option value="atas">Paling atas (sebelum logo EMAS)</option>
                <option value="bawah-hero">Di bawah logo EMAS</option>
                <option value="bawah">Paling bawah</option>
              </select>
            </label>
            <label className="cms-baris"><span>Mode galeri</span>
              <select className="isian" value={c.media.tampilan} onChange={(e) => atur("media", { tampilan: e.target.value as EmasCms["media"]["tampilan"] })}>
                <option value="galeri">Galeri foto/video</option>
                <option value="scroll">Putaran 2.5D mengikuti scroll</option>
              </select>
              <small>Mode scroll memakai foto aktif sesuai urutan di bawah. Setiap foto menjadi satu sudut; gunakan foto dari beberapa sisi.</small>
            </label>
            {c.media.tampilan === "scroll" ? <label className="cms-baris"><span>Panjang gerak scroll (layar)</span>
              <input className="isian" type="number" min={2} max={12} value={c.media.scrollLayar} onChange={(e) => atur("media", { scrollLayar: Number(e.target.value) || 6 })} />
              <small>{galeri.filter((m) => m.jenis === "foto" && m.tampil).length} foto aktif dipakai sebagai sudut. Tampilkan minimal 2 foto.</small>
            </label> : <label className="cms-baris"><span>Lama tiap foto (detik)</span>
              <input className="isian" type="number" min={3} max={60} value={c.media.durasi} onChange={(e) => atur("media", { durasi: Number(e.target.value) || 7 })} />
              <small>Video diputar sampai selesai, lalu lanjut.</small>
            </label>}
          </div>
          <div className="flex flex-wrap gap-4">
            <Cek label="Tampilkan galeri di Beranda" nilai={c.media.aktif} ubah={(v) => atur("media", { aktif: v })} />
            <Cek label="Terlihat tanpa login (pengunjung & Mode Dosen)" nilai={c.media.publik} ubah={(v) => atur("media", { publik: v })} />
            <Cek label="Putar otomatis" nilai={c.media.otomatis} ubah={(v) => atur("media", { otomatis: v })} />
            <Cek label="Video bersuara (bila browser mengizinkan)" nilai={c.media.suara} ubah={(v) => atur("media", { suara: v })} />
          </div>

          <div className="cms-unggah" data-seret={seret ? "1" : "0"}
            onDragOver={(e) => { e.preventDefault(); setSeret(true); }} onDragLeave={() => setSeret(false)}
            onDrop={(e) => { e.preventDefault(); setSeret(false); void unggahBanyak(e.dataTransfer.files); }}>
            <ImagePlus className="mx-auto mb-2" aria-hidden />
            <p><b>Seret foto/video ke sini</b> atau <button type="button" className="tautan" onClick={() => pilih.current?.click()}>pilih berkas</button></p>
            <p className="redup2 mt-1 text-[12px]">Foto JPG/PNG/WEBP maks 10 MB · Video MP4/WEBM maks 200 MB · paling banyak {MAKS_MEDIA} berkas termasuk logo & kartu Lapor ({c.media.item.length} terpakai). Langsung tersimpan setelah terunggah.</p>
            <input ref={pilih} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" onChange={(e) => { if (e.target.files) void unggahBanyak(e.target.files); e.target.value = ""; }} />
            {unggah.map((u) => <div key={u.nama} className="mt-2 text-left text-[12px]">{u.nama} · {u.persen}%<div className="cms-kemajuan"><i style={{ width: `${u.persen}%` }} /></div></div>)}
          </div>

          {galeri.length === 0 ? <p className="redup text-[13px]">Belum ada media.</p> : (
            <div className="cms-media">
              {galeri.map((m, i) => (
                <div key={m.id} className="cms-media-kartu" data-tampil={m.tampil ? "1" : "0"}>
                  <div className="pratinjau">{m.jenis === "video" ? <video src={urlMedia(m.berkas)} preload="metadata" muted controls playsInline /> : <img src={urlMedia(m.berkas)} alt={m.judul} loading="lazy" />}</div>
                  <div className="space-y-2 p-3">
                    <p className="redup2 text-[11.5px]">{m.jenis === "video" ? "Video" : "Foto"} · {mb(m.ukuran)}{c.tampilan.logo === m.berkas || c.tampilan.logoInstansi === m.berkas ? " · dipakai sebagai logo" : ""}</p>
                    <input className="isian" maxLength={120} value={m.judul} placeholder="Judul (opsional)" onChange={(e) => aturItem(m.id, { judul: e.target.value })} aria-label="Judul media" />
                    <textarea className="isian" rows={2} maxLength={400} value={m.keterangan} placeholder="Keterangan (opsional)" onChange={(e) => aturItem(m.id, { keterangan: e.target.value })} aria-label="Keterangan media" />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Cek label="Tampil" nilai={m.tampil} ubah={(v) => aturItem(m.id, { tampil: v })} />
                      <span className="ml-auto" />
                      <button type="button" className="kapsul" disabled={i === 0} onClick={() => geser(m.id, -1)} aria-label="Geser ke depan"><ArrowUp size={14} /></button>
                      <button type="button" className="kapsul" disabled={i === galeri.length - 1} onClick={() => geser(m.id, 1)} aria-label="Geser ke belakang"><ArrowDown size={14} /></button>
                      <button type="button" className="kapsul" onClick={() => hapus(m)} aria-label="Hapus media" disabled={sibuk}><Trash2 size={14} /></button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
          {c.media.tampilan === "scroll" && <p className="redup2 text-[12px]">Gunakan foto alat dari sudut berbeda. Foto ditampilkan utuh tanpa pemotongan supaya stiker kalibrasi dan barcode tetap terlihat. Putaran ini memakai rangkaian foto 2.5D; bukan model CAD 3D.</p>}
          <p className="redup2 text-[12px]">Video dari iPhone (.MOV) sebaiknya diubah ke MP4 dulu agar bisa diputar di semua browser.</p>
        </section>
      )}

      <div className="cms-simpan kaca panel">
        <button type="button" className="kapsul utama" onClick={simpan} disabled={sibuk}><Save size={15} /> {sibuk ? "Menyimpan…" : "Simpan perubahan"}</button>
        <button type="button" className="kapsul" onClick={bawaan} disabled={sibuk}><RotateCcw size={15} /> Kembalikan semua ke bawaan</button>
        {berubah && !sibuk && <span className="text-[12px]" style={{ color: "var(--kuning)" }}>Ada perubahan yang belum disimpan.</span>}
        {pesan && <span className="text-[13px]" role="status" style={{ color: pesan.ok ? "var(--hijau)" : "var(--merah)" }}>{pesan.t}</span>}
      </div>
    </div>
  );
}
