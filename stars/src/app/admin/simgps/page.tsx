import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { inp } from "@/lib/aksi-admin";
import { Flash } from "@/components/admin/flash";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { kesehatanSinkron, LABEL_SUMBER, URUTAN, type Ringkas } from "@/lib/integrations/simgps/sync";
import { pastikanSeedAlias } from "@/lib/integrations/simgps/ruangan";
import { normKunci } from "@/lib/integrations/simgps/normalize";
import { cn } from "@/lib/utils";
import { abaikanAlat, buatAlatDariSimgps, lepasAlias, simpanAlias, sinkronSekarang, tautkanAlat } from "./actions";

export const metadata: Metadata = { title: "Integrasi SIMGPS" };
export const dynamic = "force-dynamic";

const waktu = (d: Date | null | undefined) => (d ? d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const WARNA: Record<string, string> = { SUCCESS: "bg-emerald-100 text-emerald-800", PARTIAL: "bg-amber-100 text-amber-900", FAILED: "bg-red-100 text-red-800", RUNNING: "bg-sky-100 text-sky-800", MATCHED: "bg-emerald-100 text-emerald-800", PENDING_REVIEW: "bg-amber-100 text-amber-900", IGNORED: "bg-slate-200 text-slate-700", CONFIRMED: "bg-emerald-100 text-emerald-800", SUGGESTED: "bg-sky-100 text-sky-800", UNMAPPED: "bg-amber-100 text-amber-900" };
const Lencana = ({ s }: { s: string }) => <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", WARNA[s] ?? "bg-muted")}>{s}</span>;
const TAB = [{ k: "ringkasan", l: "Ringkasan & Riwayat" }, { k: "alat", l: "Review Alat" }, { k: "ruangan", l: "Review Ruangan" }];

export default async function SimgpsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const se = await sesiHalaman("Admin");
  const sp = await searchParams;
  const tab = TAB.some((t) => t.k === sp.tab) ? sp.tab! : "ringkasan";
  const tulis = process.env.STARS_MODE !== "internet";
  if (tulis) await pastikanSeedAlias();
  const [sehat, jumlah] = await Promise.all([
    kesehatanSinkron(),
    prisma.simgpsEquipmentLink.groupBy({ by: ["matchStatus"], _count: true }),
  ]);
  const jl = Object.fromEntries(jumlah.map((j) => [j.matchStatus, j._count]));
  const ruangUnmapped = await prisma.simgpsRoomAlias.count({ where: { status: { not: "CONFIRMED" } } });
  void se;
  return (
    <div className="grid gap-4">
      <Flash ok={sp.ok} error={sp.error} />
      <Card>
        <CardHeader>
          <CardTitle>Integrasi SIMGPS</CardTitle>
          <CardDescription>STARS menarik data (hanya-baca) dari SIMGPS GPS Inventory: inventori, kalibrasi, jadwal, preventive, inspeksi, komplain, dan kondisi. Barcode STARS tetap acuan; alat yang tidak cocok masuk antrean review, tidak dibuat otomatis.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat judul="Sinkron terakhir" isi={sehat.akhir ? <><Lencana s={sehat.akhir.status} /> <span className="text-xs text-muted-foreground">{waktu(sehat.akhir.startedAt)}</span></> : "Belum pernah"} />
            <Stat judul="Sukses terakhir" isi={waktu(sehat.sukses?.startedAt)} />
            <Stat judul="Alat tertaut" isi={`${jl.MATCHED ?? 0} / ${(jl.MATCHED ?? 0) + (jl.PENDING_REVIEW ?? 0) + (jl.IGNORED ?? 0)}`} />
            <Stat judul="Perlu review" isi={<span className={(jl.PENDING_REVIEW ?? 0) + ruangUnmapped ? "text-amber-700" : ""}>{jl.PENDING_REVIEW ?? 0} alat · {ruangUnmapped} ruangan</span>} />
          </div>
          {sehat.peringatan.length > 0 ? (
            <ul className="grid gap-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{sehat.peringatan.map((p) => <li key={p} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{p}</li>)}</ul>
          ) : <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 className="size-4" aria-hidden /> Sinkronisasi sehat.</p>}
          {tulis && (
            <form action={sinkronSekarang} className="flex flex-wrap items-center gap-3">
              <Button variant="teal" disabled={sehat.berjalan}><RefreshCw className="size-4" /> {sehat.berjalan ? "Sedang berjalan…" : "Sinkron sekarang"}</Button>
              <span className="text-xs text-muted-foreground">Sinkron pertama menarik semua data sejak 2020; berikutnya 60 hari terakhir. Butuh beberapa menit (jeda 1 detik per permintaan).</span>
            </form>
          )}
        </CardContent>
      </Card>
      <nav aria-label="Bagian integrasi SIMGPS" className="flex flex-wrap gap-1">
        {TAB.map((t) => <Link key={t.k} href={`/admin/simgps?tab=${t.k}`} aria-current={t.k === tab ? "page" : undefined} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", t.k === tab ? "bg-navy-800 text-white" : "text-muted-foreground hover:bg-muted")}>{t.l}</Link>)}
      </nav>
      {tab === "ringkasan" && <Riwayat />}
      {tab === "alat" && <ReviewAlat tulis={tulis} status={sp.status} />}
      {tab === "ruangan" && <ReviewRuangan tulis={tulis} status={sp.status} />}
    </div>
  );
}

function Stat({ judul, isi }: { judul: string; isi: React.ReactNode }) {
  return <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{judul}</p><div className="mt-1 text-sm font-semibold text-navy-900">{isi}</div></div>;
}

async function Riwayat() {
  const run = await prisma.simgpsSyncRun.findMany({ where: { dryRun: false }, orderBy: { startedAt: "desc" }, take: 20 });
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Riwayat sinkronisasi</CardTitle><CardDescription>20 run terakhir. Berkas mentah tiap run disimpan 90 hari sebagai snapshot.</CardDescription></CardHeader>
      <CardContent className="grid gap-3">
        {!run.length && <p className="text-sm text-muted-foreground">Belum ada run.</p>}
        {run.map((r) => {
          let rk: Record<string, Ringkas> = {};
          try { rk = JSON.parse(r.ringkasan ?? "{}"); } catch { /* biarkan kosong */ }
          return (
            <details key={r.id} className="rounded-lg border p-3" open={r.id === run[0].id}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm"><Lencana s={r.status} /><span className="font-medium">#{r.id} · {r.trigger}</span><span className="text-muted-foreground">{waktu(r.startedAt)}{r.finishedAt ? ` → ${waktu(r.finishedAt)}` : ""}</span>{r.triggeredBy && <span className="text-xs text-muted-foreground">oleh {r.triggeredBy}</span>}</summary>
              {r.errorMessage && <p className="mt-2 text-sm text-red-700">{r.errorMessage}</p>}
              <div className="mt-2 overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="text-left text-xs text-muted-foreground"><tr><th className="py-1">Sumber</th><th>Status</th><th className="text-right">Dibaca</th><th className="text-right">Baru</th><th className="text-right">Diperbarui</th><th className="text-right">Dilewati</th><th className="text-right">Galat</th><th className="pl-3">Catatan</th></tr></thead>
                  <tbody>
                    {[...URUTAN, "TAUTAN" as const, "DOKUMEN" as const].filter((k) => rk[k]).map((k) => { const x = rk[k]; return (
                      <tr key={k} className="border-t align-top">
                        <td className="py-1 font-medium">{k === "TAUTAN" ? "Tautan & wujudkan" : k === "DOKUMEN" ? "Dokumen (sertifikat & laporan)" : LABEL_SUMBER[k]}</td>
                        <td className={x.status === "GAGAL" ? "text-red-700" : x.status === "TIDAK_BERUBAH" ? "text-muted-foreground" : "text-emerald-700"}>{x.status === "TIDAK_BERUBAH" ? "tidak berubah" : x.status}</td>
                        <td className="text-right tabular-nums">{x.dibaca}</td><td className="text-right tabular-nums">{x.baru}</td><td className="text-right tabular-nums">{x.diperbarui}</td><td className="text-right tabular-nums">{x.dilewati}</td><td className="text-right tabular-nums">{x.error}</td>
                        <td className="max-w-md pl-3 text-xs text-muted-foreground">{x.catatan.slice(0, 6).map((c, i) => <p key={i}>{c}</p>)}{x.catatan.length > 6 && <p>… {x.catatan.length - 6} catatan lain</p>}</td>
                      </tr>); })}
                  </tbody>
                </table>
              </div>
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}

async function ReviewAlat({ tulis, status }: { tulis: boolean; status?: string }) {
  const st = ["PENDING_REVIEW", "MATCHED", "IGNORED"].includes(status ?? "") ? status! : "PENDING_REVIEW";
  const [link, total, unit] = await Promise.all([
    prisma.simgpsEquipmentLink.findMany({ where: { matchStatus: st }, orderBy: [{ ruangan: "asc" }, { nama: "asc" }], take: 60, include: { alat: { select: { kode: true, nama: true } } } }),
    prisma.simgpsEquipmentLink.count({ where: { matchStatus: st } }),
    prisma.unitKerja.findMany({ orderBy: { urut: "asc" }, select: { id: true, nama: true } }),
  ]);
  // kandidat terdekat: nomor seri sama, lalu nama mirip (untuk antrean review)
  const kandidat = new Map<number, { kode: string; nama: string; alasan: string }[]>();
  if (st === "PENDING_REVIEW" && link.length) {
    const alat = await prisma.alat.findMany({ select: { kode: true, nama: true, merek: true, nomorSeri: true } });
    for (const l of link) {
      const sn = normKunci(l.serial), kata = (l.nama ?? "").toLowerCase().split(/\W+/).filter((k) => k.length > 3);
      const skor = alat.map((a) => {
        let n = 0; const al: string[] = [];
        if (sn && normKunci(a.nomorSeri) === sn) { n += 5; al.push("no. seri sama"); }
        if (l.merk && normKunci(a.merek) === normKunci(l.merk)) { n += 1; al.push("merk sama"); }
        const k = kata.filter((x) => a.nama.toLowerCase().includes(x)).length; if (k) { n += k; al.push("nama mirip"); }
        return { kode: a.kode, nama: a.nama, n, alasan: al.join(", ") };
      }).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3);
      kandidat.set(l.id, skor);
    }
  }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Review alat SIMGPS</CardTitle>
        <CardDescription>Alat SIMGPS yang barcode-nya tidak sama dengan kode STARS dan tidak punya pasangan nomor seri + merk yang unik. Tautkan ke alat STARS, buat alat baru (kode diisi menurut aturan STARS), atau abaikan. Semua aksi tercatat di audit log.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap gap-1 text-sm">{["PENDING_REVIEW", "MATCHED", "IGNORED"].map((x) => <Link key={x} href={`/admin/simgps?tab=alat&status=${x}`} className={cn("rounded-full border px-3 py-1", x === st && "border-navy-800 bg-navy-50 font-semibold")}>{x === "PENDING_REVIEW" ? "Menunggu review" : x === "MATCHED" ? "Tertaut" : "Diabaikan"}</Link>)}</div>
        <p className="text-xs text-muted-foreground">{total} data{total > link.length ? `, ditampilkan ${link.length} pertama` : ""}.</p>
        {link.map((l) => (
          <div key={l.id} className="grid gap-2 rounded-lg border p-3 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p><span className="font-semibold text-navy-900">{l.nama ?? "—"}</span> <span className="text-muted-foreground">{[l.merk, l.tipe].filter(Boolean).join(" ")}</span></p>
              <Lencana s={l.matchStatus} />
            </div>
            <p className="text-xs text-muted-foreground">ID SIMGPS {l.simgpsInventoryId} · barcode SIMGPS {l.simgpsBarcodeRaw ?? "—"} · SN {l.serial ?? "—"} · {l.ruangan ?? "—"}{l.alat ? <> · tertaut ke <b className="text-navy-900">{l.alat.kode}</b> ({l.matchMethod})</> : null}</p>
            {l.konflik && <p className="text-xs text-amber-800">Konflik (tidak ditimpa): {(JSON.parse(l.konflik) as { field: string }[]).map((c) => c.field).join(", ")}</p>}
            {(kandidat.get(l.id) ?? []).length > 0 && <p className="text-xs">Kandidat: {kandidat.get(l.id)!.map((k) => <span key={k.kode} className="mr-2 inline-block rounded bg-muted px-1.5 py-0.5"><b>{k.kode}</b> {k.nama} <span className="text-muted-foreground">({k.alasan})</span></span>)}</p>}
            {tulis && st === "PENDING_REVIEW" && (
              <div className="grid gap-2 lg:grid-cols-[1fr_1.4fr_auto]">
                <form action={tautkanAlat} className="flex gap-2"><input type="hidden" name="id" value={l.id} /><input name="kode" required placeholder="Kode alat STARS" defaultValue={kandidat.get(l.id)?.[0]?.kode ?? ""} className={inp} aria-label="Kode alat STARS untuk ditautkan" /><Button size="sm" variant="teal">Tautkan</Button></form>
                <form action={buatAlatDariSimgps} className="flex gap-2"><input type="hidden" name="id" value={l.id} /><input name="kode" required placeholder="Kode STARS baru" className={inp} aria-label="Kode inventaris STARS untuk alat baru" />
                  <select name="unitKerjaId" required className={inp} aria-label="Unit kerja" defaultValue=""><option value="" disabled>Unit kerja…</option>{unit.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select><Button size="sm" variant="outline">Buat alat</Button></form>
                <form action={abaikanAlat}><input type="hidden" name="id" value={l.id} /><Button size="sm" variant="ghost">Abaikan</Button></form>
              </div>
            )}
            {tulis && st !== "PENDING_REVIEW" && <form action={abaikanAlat}><input type="hidden" name="id" value={l.id} /><input type="hidden" name="kembali" value="1" /><Button size="sm" variant="ghost">Kembalikan ke review</Button></form>}
          </div>
        ))}
        {!link.length && <p className="text-sm text-muted-foreground">Tidak ada data.</p>}
      </CardContent>
    </Card>
  );
}

async function ReviewRuangan({ tulis, status }: { tulis: boolean; status?: string }) {
  const st = ["UNMAPPED", "SUGGESTED", "CONFIRMED"].includes(status ?? "") ? status! : "PERLU";
  const [alias, unit] = await Promise.all([
    prisma.simgpsRoomAlias.findMany({ where: st === "PERLU" ? { status: { not: "CONFIRMED" } } : { status: st }, orderBy: [{ status: "desc" }, { rawName: "asc" }], include: { unitKerja: { select: { nama: true } } } }),
    prisma.unitKerja.findMany({ orderBy: { urut: "asc" }, select: { id: true, nama: true } }),
  ]);
  const pilihUnit = (def?: number | null) => <select name="unitKerjaId" defaultValue={def ?? ""} className={inp} aria-label="Unit kerja STARS"><option value="">Unit kerja…</option>{unit.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select>;
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Review ruangan SIMGPS → unit kerja STARS</CardTitle>
        <CardDescription>Saran awal (SUGGESTED) adalah draf yang wajib diverifikasi teknisi elektromedis. Hanya alias CONFIRMED yang mengubah unit kerja &amp; ruangan alat. Ruangan baru dari SIMGPS otomatis masuk sebagai UNMAPPED (unit sementara TIDAK ADA).</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <div className="flex flex-wrap gap-1 text-sm">{[["PERLU", "Perlu tindakan"], ["SUGGESTED", "Saran"], ["UNMAPPED", "Belum dipetakan"], ["CONFIRMED", "Terkonfirmasi"]].map(([k, l]) => <Link key={k} href={`/admin/simgps?tab=ruangan&status=${k}`} className={cn("rounded-full border px-3 py-1", k === st && "border-navy-800 bg-navy-50 font-semibold")}>{l}</Link>)}</div>
        {tulis && alias.length > 0 && (
          <form id="massal" action={simpanAlias} className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/50 p-2 text-sm">
            <input type="hidden" name="status" value={st} />
            <span className="font-medium">Terpilih:</span>
            <div className="w-56">{pilihUnit()}</div>
            <Button size="sm" variant="teal">Konfirmasi ke unit ini</Button>
            <Button size="sm" variant="outline" name="pakaiSaran" value="1">Konfirmasi sesuai saran</Button>
          </form>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-xs text-muted-foreground"><tr>{tulis && <th className="w-8 py-1"><span className="sr-only">Pilih</span></th>}<th>Nama ruangan SIMGPS</th><th>Status</th><th>Unit kerja STARS</th>{tulis && <th>Ubah</th>}</tr></thead>
            <tbody>
              {alias.map((a) => (
                <tr key={a.id} className="border-t">
                  {tulis && <td className="py-1"><input type="checkbox" name="ids" value={a.id} form="massal" aria-label={`Pilih ${a.rawName}`} /></td>}
                  <td className="py-1.5">{a.rawName}</td>
                  <td><Lencana s={a.status} /></td>
                  <td>{a.unitKerja?.nama ?? a.saranUnit ?? "—"}{a.diubahOleh && <span className="block text-[11px] text-muted-foreground">oleh {a.diubahOleh}</span>}</td>
                  {tulis && <td className="py-1"><div className="flex gap-1">
                    <form action={simpanAlias} className="flex gap-1"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="status" value={st} /><div className="w-44">{pilihUnit(a.unitKerjaId)}</div><Button size="sm" variant="teal">{a.status === "CONFIRMED" ? "Simpan" : "Konfirmasi"}</Button></form>
                    {a.status === "CONFIRMED" && <form action={lepasAlias}><input type="hidden" name="id" value={a.id} /><Button size="sm" variant="ghost">Lepas</Button></form>}
                  </div></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!alias.length && <p className="text-sm text-muted-foreground">Tidak ada data.</p>}
      </CardContent>
    </Card>
  );
}
