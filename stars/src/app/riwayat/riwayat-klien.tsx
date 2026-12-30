"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, FileDown, FileSearch, History, Loader2, PenLine, ScanQrCode, Send, ShieldCheck, Trash2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { lacakLaporanSaya, type StatusLaporanSaya } from "@/components/layout/use-notifikasi";
import type { Tahap } from "@/lib/tahap-laporan";
import { urlDetailAlat } from "@/lib/dokumen-alat";
import { bukaScan, hapusLokal, laporanSaya, PERISTIWA_LOKAL, riwayatScan, type LaporanSaya, type ScanSaya } from "@/lib/lokal";
import { cn } from "@/lib/utils";

export type Aktivitas = { id: number; waktu: string; aksi: string; objek: string | null; detail: string | null };

const waktu = (iso: string) => new Date(iso).toLocaleString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
/** Tanggal pendek; tahun ditulis hanya bila bukan tahun ini. */
const hari = (iso: string) => { const d = new Date(iso); return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) }); };
const jam = (iso: string) => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
const LABEL_AKSI: Record<string, string> = {
  "login.berhasil": "Masuk", "login.gagal": "Percobaan masuk gagal", "akun.dikunci": "Akun dikunci sementara", "permintaan.buat": "Laporan kerusakan dibuat",
  "kalibrasi.simpan": "Catatan kalibrasi disimpan", "kalibrasi.ubah": "Catatan kalibrasi diubah", "kalibrasi.hapus": "Catatan kalibrasi dihapus",
  "alat.foto": "Foto alat", "alat.dokumen": "Dokumen alat diunggah", "alat.dokumen.hapus": "Dokumen alat dihapus", "alat.label": "Label QR dicetak",
  "pengguna.sandi-sendiri": "Sandi akun diganti", "impor.simpan": "Impor Excel paket", "impor.gagal": "Impor Excel gagal", "cadangan.unduh": "Cadangan basis data diunduh",
  "login.dibatasi": "Percobaan masuk dibatasi", "login.terkunci": "Masuk ditolak (akun terkunci)", "alat.buat": "Alat ditambahkan", "alat.ubah": "Data alat diubah",
  "alat.impor": "Impor inventaris alat", "alat.impor.gagal": "Impor inventaris gagal", "dokumen.unggah": "Dokumen paket diunggah", "dokumen.hapus": "Dokumen paket dihapus",
  "jadwal.buat": "Jadwal preventif dibuat", "jadwal.ubah": "Jadwal preventif diubah", "paket.hapus": "Data paket dihapus", "pengguna.buat": "Pengguna dibuat",
  "pengguna.sandi": "Sandi pengguna disetel ulang", "pengguna.ubah": "Pengguna diubah", "perintah.buat": "Perintah kerja dibuat", "perintah.ubah": "Perintah kerja diubah",
  "permintaan.status": "Status laporan diubah", "ruangan.buat": "Ruangan ditambahkan",
};

type Tab = "laporan" | "scan" | "akun";

export function RiwayatKlien({ aktivitas, masuk }: { aktivitas: Aktivitas[]; masuk: boolean }) {
  const [tab, setTab] = useState<Tab>("laporan");
  const [lokal, setLokal] = useState<{ laporan: LaporanSaya[]; scan: ScanSaya[] } | null>(null);
  const [status, setStatus] = useState<Map<string, StatusLaporanSaya> | null>(null);

  useEffect(() => {
    const baca = () => setLokal({ laporan: laporanSaya(), scan: riwayatScan() });
    baca();
    lacakLaporanSaya().then((d) => setStatus(new Map(d.map((l) => [l.nomor, l]))));
    window.addEventListener(PERISTIWA_LOKAL, baca);
    return () => window.removeEventListener(PERISTIWA_LOKAL, baca);
  }, []);

  const tabs: { kode: Tab; label: string; jumlah?: number }[] = [
    { kode: "laporan", label: "Laporan Saya", jumlah: lokal?.laporan.length },
    { kode: "scan", label: "Alat Dipindai", jumlah: lokal?.scan.length },
    ...(masuk ? [{ kode: "akun" as Tab, label: "Aktivitas Akun", jumlah: aktivitas.length }] : []),
  ];

  return (
    <div className="mx-auto grid max-w-3xl gap-4">
      <div role="tablist" aria-label="Jenis riwayat" className="flex gap-1 overflow-x-auto rounded-xl border bg-card p-1 shadow-card">
        {tabs.map((t) => (
          <button key={t.kode} role="tab" type="button" aria-selected={tab === t.kode} onClick={() => setTab(t.kode)}
            className={cn("flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition", tab === t.kode ? "bg-navy-800 text-white shadow" : "text-muted-foreground hover:bg-muted/60 hover:text-navy-800")}>
            {t.label}{typeof t.jumlah === "number" && <span className={cn("rounded-full px-1.5 text-xs", tab === t.kode ? "bg-white/20" : "bg-muted")}>{t.jumlah}</span>}
          </button>
        ))}
      </div>

      {!lokal ? <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Memuat…</p> : null}

      {lokal && tab === "laporan" && (
        lokal.laporan.length === 0 ? (
          <Kosong ikon={ClipboardList} judul="Belum ada laporan dari perangkat ini" isi="Laporan kerusakan yang Anda kirim akan tercatat di sini lengkap dengan statusnya — tanpa perlu akun." aksi={<Button variant="teal" asChild><Link href="/lapor"><Send /> Lapor Kerusakan</Link></Button>} />
        ) : (
          <>
            <ul className="grid gap-3">
              {lokal.laporan.map((l) => {
                const st = status?.get(l.nomor);
                return (
                  <li key={l.nomor}>
                    <Card><CardContent className="grid gap-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold text-navy-800">{st?.namaAlat ?? l.namaAlat}</p>
                          <p className="text-xs text-muted-foreground"><span className="font-mono">{l.nomor}</span>{st?.unit ? ` · ${st.unit}` : ""}{st?.tahap ? "" : ` · dikirim ${waktu(l.waktu)}`}</p>
                        </div>
                        {!st && (status ? <Badge variant="outline">Tidak ditemukan</Badge> : <Loader2 className="size-4 animate-spin text-muted-foreground" aria-label="Memuat status" />)}
                      </div>
                      {st?.tahap && <Langkah tahap={st.tahap} />}
                      <SerahTerima nomor={l.nomor} kode={l.kode} st={st} onSelesai={() => lacakLaporanSaya().then((d) => setStatus(new Map(d.map((x) => [x.nomor, x]))))} />
                    </CardContent></Card>
                  </li>
                );
              })}
            </ul>
            <Hapus onHapus={() => hapusLokal("laporan")} teks="Hapus riwayat laporan di perangkat ini" />
          </>
        )
      )}

      {lokal && tab === "scan" && (
        lokal.scan.length === 0 ? (
          <Kosong ikon={ScanQrCode} judul="Belum ada alat yang dipindai" isi="Scan QR pada label alat untuk melihat detail inventaris atau melapor kerusakan. Alat yang dipindai akan muncul di sini." aksi={<Button variant="teal" onClick={bukaScan}><ScanQrCode /> Scan QR</Button>} />
        ) : (
          <>
            <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
              {lokal.scan.map((s) => (
                <li key={s.kode} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-navy-800">{s.nama}</p>
                    <p className="truncate text-xs text-muted-foreground"><span className="font-mono">{s.kode}</span>{s.keterangan ? ` · ${s.keterangan}` : ""} · {waktu(s.waktu)}</p>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" asChild><Link href={urlDetailAlat(s.kode)}><FileSearch /> Detail</Link></Button>
                    <Button size="sm" variant="teal" asChild><Link href={`/lapor?alat=${encodeURIComponent(s.kode)}`}><Send /> Lapor</Link></Button>
                  </div>
                </li>
              ))}
            </ul>
            <Hapus onHapus={() => hapusLokal("scan")} teks="Hapus riwayat scan di perangkat ini" />
          </>
        )
      )}

      {tab === "akun" && masuk && (
        aktivitas.length === 0 ? <Kosong ikon={ShieldCheck} judul="Belum ada aktivitas" isi="Aktivitas akun Anda (masuk, unggah, perubahan data) akan tercatat di sini." /> : (
          <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-card">
            {aktivitas.map((a) => (
              <li key={a.id} className="grid gap-0.5 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-navy-800">{LABEL_AKSI[a.aksi] ?? a.aksi}</span>
                  <span className="text-xs text-muted-foreground">{waktu(a.waktu)}</span>
                </div>
                {(a.objek || a.detail) && <p className="text-xs text-muted-foreground">{[a.objek, a.detail].filter(Boolean).join(" — ")}</p>}
              </li>
            ))}
          </ul>
        )
      )}
    </div>
  );
}

/** Serah terima: unduh PDF (TTE) dan, bila teknisi sudah menandatangani, pelapor menyetujui hasil perbaikan dengan TTE. */
function SerahTerima({ nomor, kode, st, onSelesai }: { nomor: string; kode: string; st?: StatusLaporanSaya; onSelesai: () => void }) {
  const [buka, setBuka] = useState(false);
  const [nama, setNama] = useState("");
  const [setuju, setSetuju] = useState(false);
  const [pesan, setPesan] = useState<{ ok?: string; error?: string } | null>(null);
  const [jalan, setJalan] = useState(false);
  const pdf = `/api/lapor/${encodeURIComponent(nomor)}/pdf?kode=${encodeURIComponent(kode)}`;
  const t = st?.tte;
  const kirim = async () => {
    setJalan(true);
    const r = await fetch(`/api/lapor/${encodeURIComponent(nomor)}/setujui`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kode, nama }) });
    setPesan(await r.json().catch(() => ({ error: "Gagal." }))); setJalan(false);
    if (r.ok) { setBuka(false); onSelesai(); }
  };
  return (
    <div className="grid gap-2 border-t pt-3 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" asChild><a href={`${pdf}&unduh=1`}><FileDown /> Unduh PDF</a></Button>
        {t?.teknisi && !t.pelapor && !buka && <Button size="sm" variant="teal" onClick={() => setBuka(true)}><PenLine /> Setujui hasil perbaikan (TTE)</Button>}
        {st?.kodeAlat && <Button size="sm" variant="ghost" asChild><Link href={urlDetailAlat(st.kodeAlat)}><FileSearch /> Detail alat</Link></Button>}
        {t?.pelapor && <span className="font-medium text-emerald-700 dark:text-emerald-400 sm:ml-auto">✓ Disetujui {t.pelapor.nama}, {hari(t.pelapor.waktu)} {jam(t.pelapor.waktu)}</span>}
        {t?.teknisi && !t.pelapor && <span className="text-muted-foreground">Teknisi {t.teknisi.nama} telah menandatangani penyelesaian.</span>}
      </div>
      {buka && (
        <div className="grid gap-2 rounded-lg border border-teal-200 bg-teal-50/60 p-3">
          <p className="text-navy-800">Pastikan alat sudah diperiksa dan berfungsi baik. Dengan menyetujui, Anda menandatangani berita acara serah terima secara elektronik.</p>
          <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama lengkap Anda" maxLength={120} className="h-9 bg-white" aria-label="Nama lengkap penanda tangan" />
          <label className="inline-flex items-start gap-2"><input type="checkbox" checked={setuju} onChange={(e) => setSetuju(e.target.checked)} className="mt-0.5 size-4 accent-teal-600" /> Saya menyatakan alat telah diterima kembali dalam keadaan berfungsi baik.</label>
          <div className="flex gap-2">
            <Button size="sm" variant="teal" disabled={jalan || !setuju || nama.trim().length < 2} onClick={kirim}>{jalan ? <Loader2 className="animate-spin" /> : <PenLine />} Tandatangani & setujui</Button>
            <Button size="sm" variant="ghost" onClick={() => setBuka(false)}>Batal</Button>
          </div>
        </div>
      )}
      {pesan?.ok && <p className="text-emerald-700 dark:text-emerald-400" role="status">{pesan.ok}</p>}
      {pesan?.error && <p className="text-red-700 dark:text-red-400" role="alert">{pesan.error}</p>}
    </div>
  );
}

/** Bilah progres laporan: tiap tahap dengan waktunya sendiri. Tahap yang tidak punya catatan waktu ditulis apa adanya. */
function Langkah({ tahap }: { tahap: Tahap[] }) {
  const akhir = tahap.at(-1)!, tuntas = akhir.keadaan === "kini", gagal = akhir.keadaan === "gagal", kini = tahap.find((t) => t.keadaan === "kini" || t.keadaan === "gagal");
  return (
    <div className="grid gap-2">
      <ol className="grid grid-flow-col gap-1 [grid-auto-columns:minmax(0,1fr)]" aria-label={`Tahap laporan: ${kini?.nama ?? tahap[0].nama}`}>
        {tahap.map((t) => (
          <li key={t.nama} aria-current={t === kini ? "step" : undefined} className="grid content-start gap-1 text-center text-xs [overflow-wrap:anywhere]">
            <span aria-hidden className={cn("h-1.5 rounded-full", t.keadaan === "gagal" ? "bg-red-500" : t.keadaan === "nanti" ? "bg-slate-300 dark:bg-slate-600" : tuntas ? "bg-emerald-500" : "bg-teal-500")} />
            <span className={cn(t === kini ? "font-semibold" : "font-medium", t.keadaan === "gagal" ? "text-red-700 dark:text-red-400" : t.keadaan === "nanti" ? "text-muted-foreground" : "text-navy-800")}>{t.nama}</span>
            {t.waktu ? <time dateTime={t.waktu} className="tabular-nums text-muted-foreground"><span className="block sm:inline">{hari(t.waktu)}</span> <span className="block sm:inline">{jam(t.waktu)}</span></time>
              : t.ket && <span className="text-muted-foreground">{t.ket}</span>}
          </li>
        ))}
      </ol>
      {gagal && <p className="text-xs text-red-700 dark:text-red-400">{akhir.nama === "Dibatalkan" ? "Perbaikan dibatalkan petugas." : "Laporan ditutup petugas."} Hubungi Unit Elektromedik bila masih bermasalah.</p>}
    </div>
  );
}

function Kosong({ ikon: Ikon, judul, isi, aksi }: { ikon: typeof History; judul: string; isi: string; aksi?: React.ReactNode }) {
  return (
    <div className="grid justify-items-center gap-2 rounded-2xl border border-dashed bg-card px-6 py-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-teal-50 text-teal-700"><Ikon className="size-7" aria-hidden /></span>
      <h2 className="font-semibold text-navy-800">{judul}</h2>
      <p className="max-w-sm text-sm text-muted-foreground">{isi}</p>
      {aksi && <div className="mt-2">{aksi}</div>}
    </div>
  );
}

function Hapus({ onHapus, teks }: { onHapus: () => void; teks: string }) {
  return (
    <button type="button" onClick={() => { if (window.confirm(`${teks}? Laporan tetap tersimpan di server.`)) onHapus(); }}
      className="mx-auto inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-red-700">
      <Trash2 className="size-3.5" /> {teks}
    </button>
  );
}
