"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, FileText, Paperclip, Trash2, Upload, Video, X } from "lucide-react";
import { KETERANGAN_BUKTI, MAKS_BERKAS_BUKTI, MAKS_BUKTI, TERIMA_BUKTI, jenisBukti, ukuranBerkas } from "@/lib/bukti";
import { perkecilFoto } from "@/lib/perkecil-foto";
import { kabari } from "@/lib/emas-kabar";
import { useKabar } from "@/components/imms/pakai-kabar";

/** Kirim FormData lewat XHR agar ada persentase unggah. */
export function kirimDenganProgres(url: string, fd: FormData, onPersen: (p: number) => void): Promise<{ status: number; data: Record<string, unknown> }> {
  return new Promise((selesai) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) onPersen(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => { let data = {}; try { data = JSON.parse(xhr.responseText); } catch { /* bukan JSON */ } selesai({ status: xhr.status, data }); };
    xhr.onerror = () => selesai({ status: 0, data: { error: "Koneksi terputus saat mengirim. Periksa jaringan lalu coba lagi." } });
    xhr.send(fd);
  });
}

function Pratinjau({ f, hapus }: { f: File; hapus: () => void }) {
  const jenis = jenisBukti(f.name, f.type);
  const url = useMemo(() => (jenis === "foto" || jenis === "video" ? URL.createObjectURL(f) : null), [f, jenis]);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  return (
    <figure className="relative w-[132px]">
      {/* eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal (blob:) */}
      {jenis === "foto" && url ? <img src={url} alt={f.name} className="h-24 w-full rounded-[10px] object-cover" style={{ border: "1px solid var(--garis)" }} />
        : jenis === "video" && url ? <video src={url} controls playsInline preload="metadata" className="h-24 w-full rounded-[10px] bg-black object-contain" />
        : <div className="flex h-24 w-full flex-col items-center justify-center gap-1 rounded-[10px] text-[11px]" style={{ border: "1px solid var(--garis)" }}><FileText aria-hidden className="size-6" />{f.name.split(".").pop()?.toUpperCase()}</div>}
      <figcaption className="redup2 mt-1 truncate text-[11px]" title={f.name}>{f.name} · {ukuranBerkas(f.size)}</figcaption>
      <button type="button" onClick={hapus} aria-label={`Hapus ${f.name}`} className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full text-white shadow" style={{ background: "var(--merah)" }}><X className="size-3.5" /></button>
    </figure>
  );
}

/** Pemilih bukti (foto/video/dokumen) dengan pratinjau. Foto besar diperkecil otomatis. */
export function PilihBukti({ berkas, setBerkas, nonaktif }: { berkas: File[]; setBerkas: (f: File[]) => void; nonaktif?: boolean }) {
  const [pesan, setPesan] = useState<string | null>(null);
  async function tambah(daftar: FileList | null, el: HTMLInputElement) {
    const baru = [...(daftar ?? [])]; el.value = ""; setPesan(null);
    const hasil = [...berkas];
    for (const f0 of baru) {
      const jenis = jenisBukti(f0.name, f0.type);
      if (!jenis) { setPesan(`${f0.name}: format tidak didukung.`); continue; }
      const f = jenis === "foto" ? await perkecilFoto(f0) : f0;
      if (f.size > MAKS_BUKTI[jenis]) { setPesan(`${f.name} (${ukuranBerkas(f.size)}) melebihi batas ${jenis} ${ukuranBerkas(MAKS_BUKTI[jenis])}.${jenis === "video" ? " Rekam lebih singkat (±10–20 detik)." : ""}`); continue; }
      if (hasil.length >= MAKS_BERKAS_BUKTI) { setPesan(`Paling banyak ${MAKS_BERKAS_BUKTI} berkas.`); break; }
      hasil.push(f);
    }
    setBerkas(hasil);
  }
  const tombol = (ikon: React.ReactNode, label: string, accept: string, capture?: "environment") => (
    <label className={`kapsul cursor-pointer ${nonaktif ? "opacity-50" : ""}`}>{ikon} {label}
      <input type="file" multiple accept={accept} capture={capture} className="sr-only" disabled={nonaktif} onChange={(e) => tambah(e.target.files, e.currentTarget)} /></label>
  );
  return (
    <fieldset className="space-y-2">
      <legend className="lbl">Bukti foto / video / dokumen (opsional)</legend>
      <div className="flex flex-wrap gap-2">
        {tombol(<Camera aria-hidden />, "Foto", "image/jpeg,image/png,image/webp")}
        {tombol(<Video aria-hidden />, "Video", "video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm")}
        {tombol(<Paperclip aria-hidden />, "Dokumen / berkas", TERIMA_BUKTI)}
      </div>
      <p className="redup2 text-[11px]">{KETERANGAN_BUKTI}. Maks {MAKS_BERKAS_BUKTI} berkas.</p>
      {pesan && <p role="alert" className="text-[12px]" style={{ color: "var(--merah)" }}>{pesan}</p>}
      {berkas.length > 0 && <div className="flex flex-wrap gap-3 pt-1">{berkas.map((f, i) => <Pratinjau key={`${f.name}-${f.size}-${i}`} f={f} hapus={() => setBerkas(berkas.filter((_, j) => j !== i))} />)}</div>}
    </fieldset>
  );
}

/** Panel unggah bukti untuk laporan (permintaanId) atau perintah kerja (perintahId) yang sudah ada. */
export function UnggahBukti({ permintaanId, perintahId, judul = "Tambah bukti" }: { permintaanId?: number; perintahId?: number; judul?: string }) {
  const router = useRouter();
  const [berkas, setBerkas] = useState<File[]>([]);
  const [persen, setPersen] = useState<number | null>(null);
  const [hasil, setHasil] = useState<{ ok?: string; error?: string } | null>(null);
  useKabar(hasil);
  const ket = useRef<HTMLInputElement>(null);
  async function kirim() {
    if (!berkas.length) { setHasil({ error: "Pilih minimal satu berkas." }); return; }
    const fd = new FormData();
    if (permintaanId) fd.set("permintaanId", String(permintaanId));
    if (perintahId) fd.set("perintahId", String(perintahId));
    fd.set("keterangan", ket.current?.value ?? "");
    berkas.forEach((f) => fd.append("bukti", f));
    setPersen(0); setHasil(null);
    const r = await kirimDenganProgres("/api/bukti", fd, setPersen);
    setPersen(null);
    if (r.status === 200) { setBerkas([]); if (ket.current) ket.current.value = ""; setHasil({ ok: `${r.data.jumlah} berkas tersimpan.` }); router.refresh(); }
    else setHasil({ error: String(r.data.error ?? `Gagal mengunggah (kode ${r.status}).`) });
  }
  return (
    <div className="space-y-3">
      <h3 className="text-[13px] font-semibold">{judul}</h3>
      <PilihBukti berkas={berkas} setBerkas={setBerkas} nonaktif={persen !== null} />
      <div className="flex flex-wrap items-center gap-2">
        <input ref={ket} className="isian max-w-sm" placeholder="Keterangan (opsional), mis. foto sebelum/sesudah" aria-label="Keterangan bukti" maxLength={300} />
        <button type="button" className="kapsul utama" onClick={kirim} disabled={persen !== null || !berkas.length}><Upload aria-hidden /> {persen !== null ? `Mengunggah… ${persen}%` : "Unggah bukti"}</button>
      </div>
      {persen !== null && <div className="h-2 overflow-hidden rounded-full" style={{ background: "var(--garis)" }}><div className="h-full rounded-full" style={{ width: `${persen}%`, background: "var(--aksen)" }} /></div>}
      {hasil?.ok && <p role="status" className="text-[12px]" style={{ color: "var(--hijau)" }}>✓ {hasil.ok}</p>}
      {hasil?.error && <p role="alert" className="text-[12px]" style={{ color: "var(--merah)" }}>{hasil.error}</p>}
    </div>
  );
}

/** Tombol hapus satu bukti (Admin atau pengunggah). */
export function HapusBukti({ id, nama }: { id: number; nama: string }) {
  const router = useRouter();
  const [proses, setProses] = useState(false);
  async function hapus() {
    if (!confirm(`Hapus bukti "${nama}"?\n\nTindakan ini tidak bisa dibatalkan.`)) return;
    setProses(true);
    const r = await fetch(`/api/bukti/${id}`, { method: "DELETE" }).catch(() => null);
    setProses(false);
    if (r?.ok) { kabari("ok", "Bukti terhapus."); router.refresh(); } else kabari("galat", (await r?.json().catch(() => null))?.error ?? "Gagal menghapus.");
  }
  return <button type="button" onClick={hapus} disabled={proses} className="kapsul bahaya !h-7 !px-2" aria-label={`Hapus ${nama}`}><Trash2 aria-hidden /></button>;
}
