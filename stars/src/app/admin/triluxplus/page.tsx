import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, ExternalLink, RefreshCw } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { inp } from "@/lib/aksi-admin";
import { Flash } from "@/components/admin/flash";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { normKunci } from "@/lib/integrations/simgps/normalize";
import { tpTerkonfigurasi, type RingkasTp } from "@/lib/integrations/triluxplus/sync";
import { cn } from "@/lib/utils";
import { aturStatusTp, sinkronTpSekarang, tautkanTp } from "./actions";

export const metadata: Metadata = { title: "Integrasi TRILUX CMMS PLUS" };
export const dynamic = "force-dynamic";

const waktu = (d: Date | null | undefined) => (d ? d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const WARNA: Record<string, string> = { SUCCESS: "bg-emerald-100 text-emerald-800", PARTIAL: "bg-amber-100 text-amber-900", FAILED: "bg-red-100 text-red-800", RUNNING: "bg-sky-100 text-sky-800", MATCHED: "bg-emerald-100 text-emerald-800", PENDING_REVIEW: "bg-amber-100 text-amber-900", IGNORED: "bg-slate-200 text-slate-700" };
const Lencana = ({ s }: { s: string }) => <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", WARNA[s] ?? "bg-muted")}>{s}</span>;
const TAB = [{ k: "ringkasan", l: "Ringkasan & Riwayat" }, { k: "alat", l: "Review Alat" }];
const SITUS = (process.env.TRILUXPLUS_BASE_URL || "http://rsudcipayung.calibramed.cloud").replace(/\/+$/, "");

export default async function TriluxPlusPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await sesiHalaman("Admin");
  const sp = await searchParams;
  const tab = TAB.some((t) => t.k === sp.tab) ? sp.tab! : "ringkasan";
  const tulis = process.env.STARS_MODE !== "internet";
  const [akhir, sukses, jumlah, kal] = await Promise.all([
    prisma.triluxPlusSyncRun.findFirst({ where: { dryRun: false }, orderBy: { startedAt: "desc" } }),
    prisma.triluxPlusSyncRun.findFirst({ where: { dryRun: false, status: { in: ["SUCCESS", "PARTIAL"] } }, orderBy: { startedAt: "desc" } }),
    prisma.triluxPlusAlat.groupBy({ by: ["status"], _count: true }),
    prisma.kalibrasi.count({ where: { triluxPlusId: { not: null } } }),
  ]);
  const jl = Object.fromEntries(jumlah.map((j) => [j.status, j._count]));
  const berjalan = akhir?.status === "RUNNING" && Date.now() - akhir.startedAt.getTime() < 2 * 3_600_000;
  const peringatan: string[] = [];
  if (!tpTerkonfigurasi()) peringatan.push("Akun belum diisi di .env server: TRILUXPLUS_BASE_URL, TRILUXPLUS_USERNAME, TRILUXPLUS_PASSWORD.");
  if (process.env.TRILUXPLUS_SYNC_ENABLED !== "true") peringatan.push("Sinkron otomatis belum aktif (TRILUXPLUS_SYNC_ENABLED=true di .env server). Tombol \"Sinkron sekarang\" tetap bisa dipakai.");
  if (akhir?.status === "FAILED") peringatan.push(`Sinkron terakhir gagal: ${akhir.errorMessage ?? "tanpa keterangan"}`);
  if (/^http:/.test(SITUS)) peringatan.push("Situs TRILUX CMMS PLUS hanya http: username & password terkirim tanpa enkripsi. Pakai akun khusus sinkron dengan sandi yang tidak dipakai di tempat lain.");
  return (
    <div className="grid gap-4">
      <Flash ok={sp.ok} error={sp.error} />
      <Card>
        <CardHeader>
          <CardTitle>Integrasi TRILUX CMMS PLUS</CardTitle>
          <CardDescription>
            STARS membaca (hanya-baca) data kalibrasi tiap aset di TRILUX CMMS PLUS (<a href={`${SITUS}/message/inbox`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">calibramed.cloud <ExternalLink className="size-3" aria-hidden /></a>),
            mencocokkannya ke alat STARS lewat nomor seri, lalu mencatatnya di Pengujian & Kalibrasi. Alat yang tidak cocok masuk antrean review; tidak ada alat yang dibuat otomatis.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-4">
            <Stat judul="Sinkron terakhir" isi={akhir ? <><Lencana s={akhir.status} /> <span className="text-xs text-muted-foreground">{waktu(akhir.startedAt)}</span></> : "Belum pernah"} />
            <Stat judul="Sukses terakhir" isi={waktu(sukses?.startedAt)} />
            <Stat judul="Aset tertaut" isi={`${jl.MATCHED ?? 0} / ${(jl.MATCHED ?? 0) + (jl.PENDING_REVIEW ?? 0) + (jl.IGNORED ?? 0)}`} />
            <Stat judul="Kalibrasi masuk STARS" isi={<>{kal} catatan{(jl.PENDING_REVIEW ?? 0) > 0 && <span className="block text-xs font-normal text-amber-700">{jl.PENDING_REVIEW} aset perlu review</span>}</>} />
          </div>
          {peringatan.length ? (
            <ul className="grid gap-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{peringatan.map((p) => <li key={p} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{p}</li>)}</ul>
          ) : <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 className="size-4" aria-hidden /> Sinkronisasi sehat.</p>}
          {tulis && (
            <form action={sinkronTpSekarang} className="flex flex-wrap items-center gap-3">
              <Button variant="teal" disabled={berjalan}><RefreshCw className="size-4" /> {berjalan ? "Sedang berjalan…" : "Sinkron sekarang"}</Button>
              <span className="text-xs text-muted-foreground">Membaca ±320 aset dengan jeda 1 detik per permintaan: ±5–10 menit. Otomatis tiap 02:30 &amp; 13:30 WIB bila diaktifkan.</span>
            </form>
          )}
        </CardContent>
      </Card>
      <nav aria-label="Bagian integrasi TRILUX CMMS PLUS" className="flex flex-wrap gap-1">
        {TAB.map((t) => <Link key={t.k} href={`/admin/triluxplus?tab=${t.k}`} aria-current={t.k === tab ? "page" : undefined} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", t.k === tab ? "bg-navy-800 text-white" : "text-muted-foreground hover:bg-muted")}>{t.l}</Link>)}
      </nav>
      {tab === "ringkasan" ? <Riwayat /> : <ReviewAlat tulis={tulis} status={sp.status} />}
    </div>
  );
}

function Stat({ judul, isi }: { judul: string; isi: React.ReactNode }) {
  return <div className="rounded-lg border p-3"><p className="text-xs text-muted-foreground">{judul}</p><div className="mt-1 text-sm font-semibold text-navy-900">{isi}</div></div>;
}

const LABEL: [keyof RingkasTp, string][] = [["aset", "Aset dibaca"], ["asetBaru", "Aset baru"], ["dicocokkan", "Tertaut"], ["menungguReview", "Perlu review"], ["kalibrasiDibaca", "Baris kalibrasi"], ["baru", "Kalibrasi baru"], ["diperbarui", "Diperbarui"], ["sudahAda", "Sudah ada (manual/SIMGPS)"], ["dihapus", "Dihapus"], ["berkasBaru", "Sertifikat diunduh"], ["berkasMenunggu", "Sertifikat menunggu"], ["galat", "Galat"]];

async function Riwayat() {
  const run = await prisma.triluxPlusSyncRun.findMany({ where: { dryRun: false }, orderBy: { startedAt: "desc" }, take: 20 });
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Riwayat sinkronisasi</CardTitle><CardDescription>20 run terakhir.</CardDescription></CardHeader>
      <CardContent className="grid gap-3">
        {!run.length && <p className="text-sm text-muted-foreground">Belum ada run.</p>}
        {run.map((r) => {
          let rk: Partial<RingkasTp> = {};
          try { rk = JSON.parse(r.ringkasan ?? "{}"); } catch { /* biarkan kosong */ }
          return (
            <details key={r.id} className="rounded-lg border p-3" open={r.id === run[0].id}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm"><Lencana s={r.status} /><span className="font-medium">#{r.id} · {r.trigger}</span><span className="text-muted-foreground">{waktu(r.startedAt)}{r.finishedAt ? ` → ${waktu(r.finishedAt)}` : ""}</span>{r.triggeredBy && <span className="text-xs text-muted-foreground">oleh {r.triggeredBy}</span>}</summary>
              {r.errorMessage && <p className="mt-2 text-sm text-red-700">{r.errorMessage}</p>}
              <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-5">
                {LABEL.map(([k, l]) => <div key={k}><dt className="text-xs text-muted-foreground">{l}</dt><dd className="tabular-nums font-medium">{(rk[k] as number | undefined) ?? 0}</dd></div>)}
              </dl>
              {!!rk.catatan?.length && <div className="mt-2 text-xs text-muted-foreground">{rk.catatan.slice(0, 8).map((c, i) => <p key={i}>{c}</p>)}</div>}
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}

async function ReviewAlat({ tulis, status }: { tulis: boolean; status?: string }) {
  const st = ["PENDING_REVIEW", "MATCHED", "IGNORED"].includes(status ?? "") ? status! : "PENDING_REVIEW";
  const [aset, total] = await Promise.all([
    prisma.triluxPlusAlat.findMany({ where: { status: st }, orderBy: [{ unitKerja: "asc" }, { ruangan: "asc" }, { nama: "asc" }], take: 80 }),
    prisma.triluxPlusAlat.count({ where: { status: st } }),
  ]);
  const alatIds = aset.map((a) => a.alatId).filter((x): x is number => !!x);
  const seri = [...new Set(aset.map((a) => a.nomorSeri).filter((x): x is string => !!x))];
  const [tertaut, kandidat] = await Promise.all([
    prisma.alat.findMany({ where: { id: { in: alatIds } }, select: { id: true, kode: true, nama: true } }),
    seri.length ? prisma.alat.findMany({ where: { nomorSeri: { in: seri } }, select: { kode: true, nama: true, nomorSeri: true, merek: true, unitKerja: { select: { nama: true } } } }) : Promise.resolve([]),
  ]);
  const perId = new Map(tertaut.map((a) => [a.id, a]));
  const perSeri = new Map<string, typeof kandidat>();
  for (const k of kandidat) { const n = normKunci(k.nomorSeri); if (n) perSeri.set(n, [...(perSeri.get(n) ?? []), k]); }
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Review alat</CardTitle>
        <CardDescription>Tautkan aset TRILUX CMMS PLUS ke alat STARS dengan mengisi kode inventaris STARS. Riwayat kalibrasinya langsung masuk ke alat itu.</CardDescription>
        <div className="flex flex-wrap gap-1 pt-1">
          {["PENDING_REVIEW", "MATCHED", "IGNORED"].map((x) => <Link key={x} href={`/admin/triluxplus?tab=alat&status=${x}`} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", x === st ? "bg-navy-800 text-white" : "bg-muted text-muted-foreground")}>{x === "PENDING_REVIEW" ? "Perlu review" : x === "MATCHED" ? "Tertaut" : "Diabaikan"}</Link>)}
        </div>
      </CardHeader>
      <CardContent className="grid gap-2">
        <p className="text-xs text-muted-foreground">{total} aset{total > aset.length ? ` (menampilkan ${aset.length})` : ""}.</p>
        {aset.map((a) => {
          let n = 0; try { n = (JSON.parse(a.kalibrasi ?? "[]") as unknown[]).length; } catch { /* */ }
          const kand = perSeri.get(normKunci(a.nomorSeri) ?? "") ?? [];
          const t = a.alatId ? perId.get(a.alatId) : null;
          return (
            <div key={a.id} className="grid gap-2 rounded-lg border p-3 text-sm lg:grid-cols-[1fr_auto]">
              <div>
                <p className="font-medium">{a.nama} <span className="text-xs font-normal text-muted-foreground">· aset {a.id}</span> <Lencana s={a.status} /></p>
                <p className="text-xs text-muted-foreground">SN {a.nomorSeri ?? "—"} · {[a.merek, a.tipe].filter(Boolean).join(" ") || "merk —"} · {[a.unitKerja ? `unit ${a.unitKerja}` : null, a.ruangan ? `ruangan ${a.ruangan}` : null].filter(Boolean).join(" · ") || "ruangan —"} · {n} kalibrasi</p>
                {a.alasan && <p className="text-xs text-amber-800">{a.alasan}</p>}
                {t && <p className="text-xs">Tertaut ke <Link href={`/alat?kode=${encodeURIComponent(t.kode)}`} className="font-mono underline underline-offset-2">{t.kode}</Link> · {t.nama} {a.metode && <span className="text-muted-foreground">({a.metode})</span>}</p>}
                {!t && kand.length > 0 && <p className="text-xs text-muted-foreground">Kandidat SN sama: {kand.slice(0, 6).map((k) => `${k.kode} (${k.merek ?? "—"}, ${k.unitKerja.nama})`).join(" · ")}</p>}
              </div>
              {tulis && (
                <div className="flex flex-wrap items-start gap-2">
                  {a.status !== "MATCHED" && (
                    <form action={tautkanTp} className="flex gap-1">
                      <input type="hidden" name="id" value={a.id} />
                      <input name="kode" required placeholder="Kode alat STARS" defaultValue={kand.length === 1 ? kand[0].kode : undefined} className={cn(inp, "h-8 w-40 text-xs")} aria-label={`Kode alat STARS untuk aset ${a.id}`} />
                      <Button size="sm" variant="teal">Tautkan</Button>
                    </form>
                  )}
                  <form action={aturStatusTp}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="status" value={a.status === "PENDING_REVIEW" ? "IGNORED" : "PENDING_REVIEW"} />
                    <Button size="sm" variant="outline">{a.status === "PENDING_REVIEW" ? "Abaikan" : a.status === "MATCHED" ? "Lepas tautan" : "Kembalikan ke review"}</Button>
                  </form>
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
