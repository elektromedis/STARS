"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ExternalLink, ImagePlus, Save, ShieldCheck } from "lucide-react";
import { MENU, MENU_PUBLIK } from "@/components/imms/shell";
import { MODUL_CMS, TEKS_BAWAAN as B, urlMedia, type EmasCms, type MediaCms, type SlugModul } from "@/lib/emas-cms";
import { simpanModulCms } from "../actions";
import { unggahMediaCms } from "../unggah";
import { useKabar } from "@/components/imms/pakai-kabar";
import { GAGAL, kabarGalat } from "@/lib/emas-kabar";

/** Halaman yang dirender di luar kerangka petugas (tanpa judul/petunjuk dari CMS; teksnya diatur di bagian Lapor). */
const LUAR_KERANGKA = new Set(["/imms/lapor", "/imms/riwayat"]);

function Teks({ label, nilai, bawaan, ubah, maks, panjang, bantuan }: { label: string; nilai: string; bawaan?: string; ubah: (v: string) => void; maks: number; panjang?: boolean; bantuan?: string }) {
  return (
    <label className="cms-baris"><span>{label}</span>
      {panjang ? <textarea className="isian" rows={3} maxLength={maks} value={nilai} placeholder={bawaan} onChange={(e) => ubah(e.target.value)} />
        : <input className="isian" maxLength={maks} value={nilai} placeholder={bawaan} onChange={(e) => ubah(e.target.value)} />}
      {bantuan && <small>{bantuan}</small>}
    </label>
  );
}

export function EditorModul({ slug, awal }: { slug: SlugModul; awal: EmasCms }) {
  const modul = MODUL_CMS.find((m) => m.slug === slug)!;
  const [c, setC] = useState(awal);
  const [pesan, setPesan] = useState<{ ok: boolean; t: string } | null>(null);
  useKabar(pesan);
  const [berubah, setBerubah] = useState(false);
  const [sibuk, mulai] = useTransition();
  const ubah = (f: (x: EmasCms) => EmasCms) => { setC(f); setBerubah(true); };

  const bawaan = (href: string) => [...MENU, ...MENU_PUBLIK].flatMap((g) => g.item.map((i, k) => ({ ...i, posisi: k + 1, grup: g.judul }))).find((i) => i.href === href);
  const halaman = modul.href.map((href) => ({ href, b: bawaan(href) })).filter((h) => h.b);
  const aturMenu = (href: string, v: Partial<EmasCms["menu"][string]>) => ubah((x) => ({ ...x, menu: { ...x.menu, [href]: { ...x.menu[href], ...v } } }));
  const aturHal = (href: string, v: Partial<EmasCms["halaman"][string]>) => ubah((x) => ({ ...x, halaman: { ...x.halaman, [href]: { ...x.halaman[href], ...v } } }));
  const aturLangkah = (i: number, v: Partial<EmasCms["lapor"]["langkah"][number]>) => ubah((x) => ({ ...x, lapor: { ...x.lapor, langkah: x.lapor.langkah.map((l, j) => (j === i ? { ...l, ...v } : l)) } }));

  const simpan = () => mulai(async () => {
    try { const r = await simpanModulCms(slug, JSON.stringify(c)); setPesan({ ok: r.ok, t: r.pesan }); if (r.ok) setBerubah(false); }
    catch (e) { const k = kabarGalat(e, "Tersimpan."); setPesan({ ok: k?.jenis === "ok", t: k?.teks ?? GAGAL }); }
  });

  return (
    <div className="space-y-4">
      <section className="kaca panel">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="!mb-0">CMS {modul.grup}</h2>
          <Link href="/imms/cms" className="tautan ml-auto text-[13px]">‹ Semua CMS</Link>
        </div>
        <p className="redup mt-1 text-[13px]">Atur nama menu, urutan, tampil/sembunyi, judul halaman, dan petunjuk yang tampil di atas tiap halaman {modul.grup}. Isian kosong = teks bawaan.</p>
        <p className="redup2 mt-1 text-[12px]"><ShieldCheck size={13} className="inline" aria-hidden /> Siapa yang boleh membuka halaman ini diatur di <Link href="/imms/cms/pengguna" className="tautan">CMS Pengguna</Link>.</p>
        <div className="mt-3 max-w-sm">
          <Teks label="Judul grup menu" nilai={c.grup[modul.grup] ?? ""} bawaan={modul.grup} maks={40} ubah={(v) => ubah((x) => ({ ...x, grup: { ...x.grup, [modul.grup]: v } }))} />
        </div>
      </section>

      <div className="cms-grid">
        {halaman.map(({ href, b }) => {
          const m = c.menu[href] ?? {}, h = c.halaman[href] ?? {}, luar = LUAR_KERANGKA.has(href);
          return (
            <section key={href} className="kaca panel space-y-2">
              <div className="flex items-center gap-2"><b className="text-[14px]">{b!.label}</b>
                <a href={href} target="_blank" rel="noopener" className="tautan ml-auto text-[12px]" aria-label={`Buka ${b!.label}`}><ExternalLink size={13} /></a></div>
              <Teks label="Nama di menu" nilai={m.label ?? ""} bawaan={b!.label} maks={40} ubah={(v) => aturMenu(href, { label: v })} />
              {!luar && <Teks label="Judul halaman (bilah atas)" nilai={h.judul ?? ""} bawaan={m.label || b!.label} maks={60} ubah={(v) => aturHal(href, { judul: v })} />}
              {!luar && <Teks label="Petunjuk di atas halaman" nilai={h.petunjuk ?? ""} maks={600} panjang ubah={(v) => aturHal(href, { petunjuk: v })} bantuan="Kosong = tidak tampil. Contoh: langkah singkat atau aturan pengisian." />}
              <div className="flex flex-wrap items-center gap-3 text-[13px]">
                <label className="flex items-center gap-2">Urutan
                  <input className="isian" style={{ width: 70 }} type="number" min={1} max={99} value={m.urut ?? ""} placeholder={String(b!.posisi)} onChange={(e) => aturMenu(href, { urut: e.target.value === "" ? undefined : Number(e.target.value) })} /></label>
                <label className="cms-cek"><input type="checkbox" checked={Boolean(m.sembunyi)} onChange={(e) => aturMenu(href, { sembunyi: e.target.checked })} /> Sembunyikan dari menu</label>
              </div>
            </section>
          );
        })}
      </div>

      {slug === "perbaikan" && <BagianLapor c={c} aturLapor={(v) => ubah((x) => ({ ...x, lapor: { ...x.lapor, ...v } }))} aturLangkah={aturLangkah}
        tambahMedia={(item) => setC((x) => ({ ...x, media: { ...x.media, item: [...x.media.item, item] } }))} setPesan={setPesan} />}

      <div className="cms-simpan kaca panel">
        <button type="button" className="kapsul utama" onClick={simpan} disabled={sibuk}><Save size={15} /> {sibuk ? "Menyimpan…" : "Simpan perubahan"}</button>
        {berubah && !sibuk && <span className="text-[12px]" style={{ color: "var(--kuning)" }}>Ada perubahan yang belum disimpan.</span>}
        {pesan && <span className="text-[13px]" role="status" style={{ color: pesan.ok ? "var(--hijau)" : "var(--merah)" }}>{pesan.t}</span>}
      </div>
    </div>
  );
}

/** Teks halaman Lapor Kerusakan + foto/video per kartu panduan (diputar langsung di kartu, menggantikan animasi bawaan). */
function BagianLapor({ c, aturLapor, aturLangkah, tambahMedia, setPesan }: {
  c: EmasCms; aturLapor: (v: Partial<EmasCms["lapor"]>) => void; aturLangkah: (i: number, v: Partial<EmasCms["lapor"]["langkah"][number]>) => void;
  tambahMedia: (m: MediaCms) => void; setPesan: (p: { ok: boolean; t: string }) => void;
}) {
  const ref = useRef<(HTMLInputElement | null)[]>([]);
  const [persen, setPersen] = useState<Record<number, number>>({});
  const unggah = async (i: number, f: File) => {
    setPersen((p) => ({ ...p, [i]: 0 }));
    try {
      const item = await unggahMediaCms(f, { aset: true, kemajuan: (n) => setPersen((p) => ({ ...p, [i]: n })) });
      tambahMedia(item); aturLangkah(i, { media: item.berkas });
      setPesan({ ok: true, t: `${f.name} terunggah untuk kartu ${i + 1}. Tekan Simpan perubahan agar tampil.` });
    } catch (e) { setPesan({ ok: false, t: `${f.name}: ${e instanceof Error ? e.message : "gagal"}` }); }
    setPersen((p) => { const n = { ...p }; delete n[i]; return n; });
  };
  return (
    <section className="kaca panel space-y-4">
      <div className="flex items-center gap-2"><h2 className="!mb-0">Lapor Kerusakan</h2><a href="/imms/lapor" target="_blank" rel="noopener" className="tautan ml-auto text-[12px]">Lihat halaman <ExternalLink size={12} className="inline" /></a></div>
      <div className="cms-grid">
        <Teks label="Judul halaman" nilai={c.lapor.judul} bawaan={B.lapor.judul} maks={80} ubah={(v) => aturLapor({ judul: v })} />
        <Teks label="Judul panduan" nilai={c.lapor.judulPanduan} bawaan={B.lapor.judulPanduan} maks={80} ubah={(v) => aturLapor({ judulPanduan: v })} />
      </div>
      <Teks label="Keterangan di bawah judul" nilai={c.lapor.deskripsi} bawaan={B.lapor.deskripsi} maks={300} panjang ubah={(v) => aturLapor({ deskripsi: v })} />
      <div className="cms-grid">
        {c.lapor.langkah.map((l, i) => {
          const pilihan = c.media.item;
          return (
            <div key={i} className="space-y-2 rounded-2xl border p-3" style={{ borderColor: "var(--garis)" }}>
              <b className="text-[13px]">Kartu {i + 1}</b>
              <div className="overflow-hidden rounded-xl" style={{ aspectRatio: "16/9", background: "#0b0d12" }}>
                {l.media ? (/\.(mp4|webm)$/i.test(l.media)
                  ? <video src={urlMedia(l.media)} autoPlay muted loop playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  : <img src={urlMedia(l.media)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />)
                  : <p className="grid h-full place-items-center text-[12px] text-white/70">Animasi bawaan</p>}
              </div>
              <div className="flex items-center gap-2">
                <select className="isian flex-1" value={l.media} onChange={(e) => aturLangkah(i, { media: e.target.value })} aria-label={`Media kartu ${i + 1}`}>
                  <option value="">Animasi bawaan</option>
                  {pilihan.map((m) => <option key={m.id} value={m.berkas}>{m.jenis === "video" ? "Video" : "Foto"} · {m.judul || m.berkas}</option>)}
                </select>
                <button type="button" className="kapsul" disabled={persen[i] != null} onClick={() => ref.current[i]?.click()}><ImagePlus size={14} /> {persen[i] != null ? `${persen[i]}%` : "Unggah"}</button>
                <input ref={(el) => { ref.current[i] = el; }} type="file" hidden accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime"
                  onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void unggah(i, f); }} />
              </div>
              <Teks label="Judul singkat" nilai={l.judul} bawaan={B.lapor.langkah[i].judul} maks={40} ubah={(v) => aturLangkah(i, { judul: v })} />
              <Teks label="Keterangan (satu poin per baris)" nilai={l.rinci} bawaan={B.lapor.langkah[i].rinci} maks={500} panjang ubah={(v) => aturLangkah(i, { rinci: v })} />
            </div>
          );
        })}
      </div>
      <p className="redup2 text-[12px]">Video diputar otomatis tanpa suara dan berulang di kartu. Foto JPG/PNG/WEBP maks 10 MB, video MP4/WEBM maks 200 MB. Berlaku di Lapor Kerusakan EMAS dan STARS.</p>
    </section>
  );
}
