import type { Metadata } from "next";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { AlertTriangle, CheckCircle2, Download, ExternalLink, RefreshCw, Send } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { inp, rp } from "@/lib/aksi-admin";
import { Flash } from "@/components/admin/flash";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { aspakTerkonfigurasi, type RingkasAspak } from "@/lib/integrations/aspak/sync";
import { bedaPasangan } from "@/lib/integrations/aspak/cocok";
import { cn } from "@/lib/utils";
import { abaikanBmhpRuangan, aturAbaikanAspak, bacaUlangSekarang, benarkanAspak, lepasAspak, tautkanAspak } from "./actions";

export const metadata: Metadata = { title: "Rekonsiliasi ASPAK" };
export const dynamic = "force-dynamic";

const HAL = "/admin/aspak-rekon";
const PER = 100;
const waktu = (d: Date | null | undefined) => (d ? d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");
const WARNA: Record<string, string> = { SUCCESS: "bg-emerald-100 text-emerald-800", FAILED: "bg-red-100 text-red-800", RUNNING: "bg-sky-100 text-sky-800", COCOK: "bg-emerald-100 text-emerald-800", PERLU_CEK: "bg-amber-100 text-amber-900", HANYA_ASPAK: "bg-slate-200 text-slate-700", DIABAIKAN: "bg-slate-100 text-slate-500" };
const NAMA_ST: Record<string, string> = { COCOK: "Cocok", PERLU_CEK: "Perlu cek", HANYA_ASPAK: "Hanya di ASPAK", DIABAIKAN: "Diabaikan" };
const Lencana = ({ s }: { s: string }) => <span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", WARNA[s] ?? "bg-muted")}>{NAMA_ST[s] ?? s}</span>;
const TAB = [{ k: "ringkasan", l: "Ringkasan & Riwayat" }, { k: "pasangan", l: "Pasangan" }, { k: "aspak", l: "Hanya di ASPAK" }, { k: "stars", l: "Hanya di STARS" }];

type SP = Record<string, string | undefined>;
const tautan = (sp: SP, ubah: SP) => { const q = new URLSearchParams(); for (const [k, v] of Object.entries({ ...sp, ok: undefined, error: undefined, ...ubah })) if (v) q.set(k, v); return `${HAL}?${q}`; };

export default async function AspakRekonPage({ searchParams }: { searchParams: Promise<SP> }) {
  await sesiHalaman("Admin");
  const sp = await searchParams;
  const tab = TAB.some((t) => t.k === sp.tab) ? sp.tab! : "ringkasan";
  const tulis = process.env.STARS_MODE !== "internet";
  const [akhir, sukses, jumlah] = await Promise.all([
    prisma.aspakSyncRun.findFirst({ orderBy: { startedAt: "desc" } }),
    prisma.aspakSyncRun.findFirst({ where: { status: "SUCCESS" }, orderBy: { startedAt: "desc" } }),
    prisma.aspakAlat.groupBy({ by: ["status"], _count: true }),
  ]);
  const jl: Record<string, number> = Object.fromEntries(jumlah.map((j) => [j.status, j._count]));
  const totalAspak = Object.values(jl).reduce((a, b) => a + b, 0);
  const terpasang = await prisma.aspakAlat.findMany({ where: { status: { in: ["COCOK", "PERLU_CEK"] }, alatId: { not: null } }, select: { alatId: true } });
  const hanyaStars = await prisma.alat.count({ where: { aktif: true, id: { notIn: terpasang.map((t) => t.alatId!) } } });
  const berjalan = akhir?.status === "RUNNING" && Date.now() - akhir.startedAt.getTime() < 3_600_000;
  const peringatan: string[] = [];
  if (!aspakTerkonfigurasi()) peringatan.push("Akun ASPAK belum diisi di .env server: ASPAK_USERNAME, ASPAK_PASSWORD.");
  if (akhir?.status === "FAILED") peringatan.push(`Baca terakhir gagal: ${akhir.errorMessage ?? "tanpa keterangan"}`);
  const ke = (k: string) => tautan({}, { tab: k });

  return (
    <div className="grid gap-4">
      <Flash ok={sp.ok} error={sp.error} />
      <Card>
        <CardHeader>
          <CardTitle>Rekonsiliasi ASPAK</CardTitle>
          <CardDescription>
            STARS membaca daftar &quot;Rincian Alat Kesehatan&quot; di ASPAK (<a href="https://aspak.kemkes.go.id/aplikasi" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">aspak.kemkes.go.id <ExternalLink className="size-3" aria-hidden /></a>) lalu
            mencocokkannya ke alat STARS lewat nomor seri, nama, merek, tipe, tahun, dan harga. Membaca ulang tidak mengirim apa pun ke ASPAK dan tidak mengubah data alat STARS.
            Alat yang hanya ada di STARS dapat ditambahkan ke ASPAK lewat <Link href={`${HAL}/kirim`} className="underline underline-offset-2">Kirim ke ASPAK</Link> (dengan pratinjau; hanya bila ASPAK_TULIS_AKTIF=true).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat judul="Baca terakhir" isi={akhir ? <><span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", WARNA[akhir.status])}>{akhir.status}</span> <span className="text-xs text-muted-foreground">{waktu(akhir.startedAt)}</span></> : "Belum pernah"} />
            <Stat judul="Alat di ASPAK" isi={totalAspak} href={ke("pasangan")} />
            <Stat judul="Cocok" isi={jl.COCOK ?? 0} href={tautan({}, { tab: "pasangan", st: "COCOK" })} />
            <Stat judul="Perlu cek" isi={jl.PERLU_CEK ?? 0} warna="text-amber-700" href={tautan({}, { tab: "pasangan", st: "PERLU_CEK" })} />
            <Stat judul="Hanya di ASPAK" isi={<>{jl.HANYA_ASPAK ?? 0}{!!jl.DIABAIKAN && <span className="block text-xs font-normal text-muted-foreground">+{jl.DIABAIKAN} diabaikan</span>}</>} href={ke("aspak")} />
            <Stat judul="Hanya di STARS (aktif)" isi={hanyaStars} href={ke("stars")} />
          </div>
          {peringatan.length ? (
            <ul className="grid gap-1 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{peringatan.map((p) => <li key={p} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{p}</li>)}</ul>
          ) : sukses ? <p className="flex items-center gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><CheckCircle2 className="size-4" aria-hidden /> Data ASPAK terakhir terbaca {waktu(sukses.startedAt)}.</p> : null}
          <div className="flex flex-wrap items-center gap-3">
            {tulis && (
              <form action={bacaUlangSekarang}>
                <Button variant="teal" disabled={berjalan}><RefreshCw className="size-4" /> {berjalan ? "Sedang membaca…" : "Baca ulang ASPAK"}</Button>
              </form>
            )}
            <Link href={`${HAL}/kirim`} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Send className="size-4" aria-hidden /> Kirim ke ASPAK</Link>
            {totalAspak > 0 && <a href={`${HAL}/unduh`} className="inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium hover:bg-muted"><Download className="size-4" aria-hidden /> Unduh Excel</a>}
            <span className="text-xs text-muted-foreground">±5 permintaan ke ASPAK, ±15–30 detik. Keputusan manual Anda (tautkan, lepas, abaikan) tetap dipakai saat baca ulang.</span>
          </div>
        </CardContent>
      </Card>
      <nav aria-label="Bagian rekonsiliasi ASPAK" className="flex flex-wrap gap-1">
        {TAB.map((t) => <Link key={t.k} href={ke(t.k)} aria-current={t.k === tab ? "page" : undefined} className={cn("rounded-full px-3 py-1.5 text-sm font-medium", t.k === tab ? "bg-navy-800 text-white" : "text-muted-foreground hover:bg-muted")}>{t.l}</Link>)}
      </nav>
      {tab === "ringkasan" && <Riwayat />}
      {tab === "pasangan" && <Pasangan sp={sp} tulis={tulis} />}
      {tab === "aspak" && <HanyaAspak sp={sp} tulis={tulis} />}
      {tab === "stars" && <HanyaStars sp={sp} kecuali={terpasang.map((t) => t.alatId!)} />}
    </div>
  );
}

function Stat({ judul, isi, href, warna }: { judul: string; isi: React.ReactNode; href?: string; warna?: string }) {
  const dalam = <><p className="text-xs text-muted-foreground">{judul}</p><div className={cn("mt-1 text-sm font-semibold tabular-nums text-navy-900", warna)}>{isi}</div></>;
  return href ? <Link href={href} className="rounded-lg border p-3 hover:bg-muted/50">{dalam}</Link> : <div className="rounded-lg border p-3">{dalam}</div>;
}

function Halaman({ sp, total }: { sp: SP; total: number }) {
  const hal = Math.max(1, Number(sp.hal) || 1), maks = Math.max(1, Math.ceil(total / PER));
  if (maks <= 1) return null;
  return (
    <div className="flex items-center gap-2 text-sm">
      {hal > 1 && <Link href={tautan(sp, { hal: String(hal - 1) })} className="rounded border px-2 py-1 hover:bg-muted">‹ Sebelumnya</Link>}
      <span className="text-muted-foreground">Halaman {hal} / {maks}</span>
      {hal < maks && <Link href={tautan(sp, { hal: String(hal + 1) })} className="rounded border px-2 py-1 hover:bg-muted">Berikutnya ›</Link>}
    </div>
  );
}

function Cari({ sp, placeholder, children }: { sp: SP; placeholder: string; children?: React.ReactNode }) {
  return (
    <form action={HAL} className="flex flex-wrap gap-2">
      <input type="hidden" name="tab" value={sp.tab} />
      {sp.st && <input type="hidden" name="st" value={sp.st} />}
      <input name="q" defaultValue={sp.q} placeholder={placeholder} className={cn(inp, "w-64")} aria-label={placeholder} />
      {children}
      <Button size="sm" variant="outline">Cari</Button>
    </form>
  );
}

const LABEL: [keyof RingkasAspak, string][] = [["aspak", "Alat ASPAK"], ["cocok", "Cocok"], ["perluCek", "Perlu cek"], ["hanyaAspak", "Hanya di ASPAK"], ["diabaikan", "Diabaikan"], ["hanyaStarsAktif", "Hanya di STARS"], ["manual", "Keputusan manual"], ["bedaTahun", "Tahun beda"], ["bedaHarga", "Harga beda"], ["rusakAspak", "Rusak di ASPAK"], ["baru", "Baris baru"], ["dihapus", "Baris hilang"]];

async function Riwayat() {
  const run = await prisma.aspakSyncRun.findMany({ orderBy: { startedAt: "desc" }, take: 20 });
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Riwayat baca ASPAK</CardTitle><CardDescription>20 baca terakhir. Kiriman alat ke ASPAK tercatat terpisah di halaman <Link href={`${HAL}/kirim`} className="underline underline-offset-2">Kirim ke ASPAK</Link>.</CardDescription></CardHeader>
      <CardContent className="grid gap-3">
        {!run.length && <p className="text-sm text-muted-foreground">Belum pernah membaca ASPAK. Tekan &quot;Baca ulang ASPAK&quot;.</p>}
        {run.map((r) => {
          let rk: Partial<RingkasAspak> = {};
          try { rk = JSON.parse(r.ringkasan ?? "{}"); } catch { /* kosong */ }
          return (
            <details key={r.id} className="rounded-lg border p-3" open={r.id === run[0].id}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm"><span className={cn("inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", WARNA[r.status])}>{r.status}</span><span className="font-medium">#{r.id} · {r.trigger}</span><span className="text-muted-foreground">{waktu(r.startedAt)}{r.finishedAt ? ` → ${waktu(r.finishedAt)}` : ""}</span>{r.triggeredBy && <span className="text-xs text-muted-foreground">oleh {r.triggeredBy}</span>}</summary>
              {r.errorMessage && <p className="mt-2 text-sm text-red-700">{r.errorMessage}</p>}
              {r.status === "SUCCESS" && <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-6">{LABEL.map(([k, l]) => <div key={k}><dt className="text-xs text-muted-foreground">{l}</dt><dd className="tabular-nums font-medium">{(rk[k] as number | undefined) ?? 0}</dd></div>)}</dl>}
            </details>
          );
        })}
      </CardContent>
    </Card>
  );
}

const cariAspak = (q?: string): Prisma.AspakAlatWhereInput => (q ? { OR: [{ nama: { contains: q } }, { nomorSeri: { contains: q } }, { ruangan: { contains: q } }, { merek: { contains: q } }, { tipe: { contains: q } }] } : {});

async function Pasangan({ sp, tulis }: { sp: SP; tulis: boolean }) {
  const st = sp.st === "PERLU_CEK" || sp.st === "COCOK" ? sp.st : undefined;
  const where: Prisma.AspakAlatWhereInput = { status: st ? st : { in: ["COCOK", "PERLU_CEK"] }, ...cariAspak(sp.q) };
  const semua = await prisma.aspakAlat.findMany({ where, orderBy: [{ status: "desc" }, { pelayanan: "asc" }, { ruangan: "asc" }, { nama: "asc" }] });
  const alat = new Map((await prisma.alat.findMany({ where: { id: { in: semua.map((a) => a.alatId!).filter(Boolean) } }, select: { id: true, kode: true, nama: true, merek: true, model: true, nomorSeri: true, tahunPerolehan: true, hargaPerolehan: true, aktif: true, kodeAspak: true, ruangan: { select: { nama: true } }, unitKerja: { select: { nama: true } } } })).map((a) => [a.id, a]));
  const dgnBeda = semua.map((a) => ({ a, s: alat.get(a.alatId!), beda: alat.get(a.alatId!) ? bedaPasangan(a, alat.get(a.alatId!)!) : [] }));
  const tampil = sp.beda ? dgnBeda.filter((x) => x.beda.some((b) => b.startsWith(sp.beda!))) : dgnBeda;
  const hal = Math.max(1, Number(sp.hal) || 1);
  const FIL = [["", "Semua"], ["tahun", "Tahun beda/kosong"], ["harga", "Harga beda/kosong"], ["ASPAK", "Rusak di ASPAK"]];
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Pasangan ASPAK ↔ STARS</CardTitle>
        <CardDescription>&quot;Perlu cek&quot; = nomor seri sama tapi nama jauh berbeda, atau hanya mirip lewat atribut. Benarkan, atau lepas bila salah pasang.</CardDescription>
        <div className="flex flex-wrap gap-1 pt-1">
          {[[undefined, "Semua"], ["COCOK", "Cocok"], ["PERLU_CEK", "Perlu cek"]].map(([k, l]) => <Link key={l} href={tautan(sp, { st: k, hal: undefined })} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", k === st ? "bg-navy-800 text-white" : "bg-muted text-muted-foreground")}>{l}</Link>)}
          <span className="mx-1 text-muted-foreground">|</span>
          {FIL.map(([k, l]) => <Link key={l} href={tautan(sp, { beda: k || undefined, hal: undefined })} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", (sp.beda ?? "") === k ? "bg-navy-800 text-white" : "bg-muted text-muted-foreground")}>{l}</Link>)}
        </div>
        <Cari sp={sp} placeholder="Cari nama, SN, ruangan, merek…" />
      </CardHeader>
      <CardContent className="grid gap-2">
        <p className="text-xs text-muted-foreground">{tampil.length} pasangan.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2">Status</th><th className="p-2">ASPAK</th><th className="p-2">STARS</th><th className="p-2">Beda</th>{tulis && <th className="p-2" />}</tr></thead>
            <tbody>
              {tampil.slice((hal - 1) * PER, hal * PER).map(({ a, s, beda }) => (
                <tr key={a.id} className="border-b align-top">
                  <td className="p-2"><Lencana s={a.status} /><p className="mt-1 text-[11px] text-muted-foreground">{a.metode === "NOMOR_SERI" ? "nomor seri" : a.metode === "ATRIBUT" ? "atribut" : a.metode === "MANUAL" ? "manual" : ""}{a.skor != null ? ` · skor ${a.skor}` : ""}</p></td>
                  <td className="p-2"><p className="font-medium">{a.nama}</p><p className="text-xs text-muted-foreground">SN {a.nomorSeri || "—"} · {[a.merek, a.tipe].filter(Boolean).join(" ") || "—"} · {a.tahun ?? "—"} · {rp(a.harga)}</p><p className="text-xs text-muted-foreground">{a.ruangan}</p></td>
                  <td className="p-2">{s ? <><p className="font-medium"><Link href={`/alat?kode=${encodeURIComponent(s.kode)}`} className="font-mono underline underline-offset-2">{s.kode}</Link> {s.nama}</p><p className="text-xs text-muted-foreground">SN {s.nomorSeri || "—"} · {[s.merek, s.model].filter(Boolean).join(" ") || "—"} · {s.tahunPerolehan ?? "—"} · {rp(s.hargaPerolehan)}</p><p className="text-xs text-muted-foreground">{s.unitKerja?.nama}{s.ruangan ? ` · ${s.ruangan.nama}` : ""}{s.kodeAspak ? ` · kode ASPAK ${s.kodeAspak}` : ""}</p></> : "—"}</td>
                  <td className="p-2 text-xs">{beda.length ? beda.map((b) => <span key={b} className="mb-1 mr-1 inline-block rounded bg-amber-50 px-1.5 py-0.5 text-amber-900">{b}</span>) : <span className="text-muted-foreground">—</span>}</td>
                  {tulis && (
                    <td className="p-2">
                      <div className="flex flex-wrap justify-end gap-1">
                        {a.status === "PERLU_CEK" && <form action={benarkanAspak}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="kembali" value={tautan(sp, {})} /><Button size="sm" variant="teal">Benar</Button></form>}
                        <form action={lepasAspak}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="kembali" value={tautan(sp, {})} /><Button size="sm" variant="outline">Bukan pasangan</Button></form>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Halaman sp={sp} total={tampil.length} />
      </CardContent>
    </Card>
  );
}

async function HanyaAspak({ sp, tulis }: { sp: SP; tulis: boolean }) {
  const lihatAbaikan = sp.st === "DIABAIKAN";
  const where: Prisma.AspakAlatWhereInput = { status: lihatAbaikan ? "DIABAIKAN" : "HANYA_ASPAK", ...(sp.ruang ? { ruangan: sp.ruang } : {}), ...cariAspak(sp.q) };
  const hal = Math.max(1, Number(sp.hal) || 1);
  const [baris, total, perRuang] = await Promise.all([
    prisma.aspakAlat.findMany({ where, orderBy: [{ pelayanan: "asc" }, { ruangan: "asc" }, { nama: "asc" }], skip: (hal - 1) * PER, take: PER }),
    prisma.aspakAlat.count({ where }),
    prisma.aspakAlat.groupBy({ by: ["ruangan"], where: { status: lihatAbaikan ? "DIABAIKAN" : "HANYA_ASPAK" }, _count: true, orderBy: { _count: { ruangan: "desc" } } }),
  ]);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Hanya di ASPAK</CardTitle>
        <CardDescription>Tercatat di ASPAK tetapi tidak ketemu pasangannya di STARS: belum diinput di STARS, nomor seri berbeda, atau instrumen/BMHP yang di STARS tidak dicatat per unit. Tautkan dengan kode alat STARS, atau abaikan.</CardDescription>
        <div className="flex flex-wrap gap-1 pt-1">
          <Link href={tautan(sp, { st: undefined, hal: undefined, ruang: undefined })} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", !lihatAbaikan ? "bg-navy-800 text-white" : "bg-muted text-muted-foreground")}>Belum ada pasangan</Link>
          <Link href={tautan(sp, { st: "DIABAIKAN", hal: undefined, ruang: undefined })} className={cn("rounded-full px-2.5 py-1 text-xs font-medium", lihatAbaikan ? "bg-navy-800 text-white" : "bg-muted text-muted-foreground")}>Diabaikan</Link>
        </div>
        <Cari sp={sp} placeholder="Cari nama, SN, merek…">
          <select name="ruang" defaultValue={sp.ruang ?? ""} className={cn(inp, "w-72")} aria-label="Ruangan ASPAK">
            <option value="">Semua ruangan</option>
            {perRuang.map((r) => <option key={r.ruangan} value={r.ruangan}>{r.ruangan} ({r._count})</option>)}
          </select>
        </Cari>
        {tulis && sp.ruang && !lihatAbaikan && (
          <form action={abaikanBmhpRuangan} className="pt-1">
            <input type="hidden" name="ruangan" value={sp.ruang} /><input type="hidden" name="kembali" value={tautan(sp, { hal: undefined })} />
            <Button size="sm" variant="outline">Abaikan semua BMHP/instrumen di ruangan ini (SN BMHP atau harga ≤ Rp1)</Button>
          </form>
        )}
      </CardHeader>
      <CardContent className="grid gap-2">
        <p className="text-xs text-muted-foreground">{total} baris.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2">Alat ASPAK</th><th className="p-2">Ruangan</th><th className="p-2">Tahun · Harga · Kondisi</th>{tulis && <th className="p-2" />}</tr></thead>
            <tbody>
              {baris.map((a) => (
                <tr key={a.id} className="border-b align-top">
                  <td className="p-2"><p className="font-medium">{a.nama}</p><p className="text-xs text-muted-foreground">SN {a.nomorSeri || "—"} · {[a.merek, a.tipe].filter(Boolean).join(" ") || "—"}{a.metode === "MANUAL" ? " · dilepas manual" : ""}</p></td>
                  <td className="p-2 text-xs">{a.ruangan}<p className="text-muted-foreground">{a.pelayanan}</p></td>
                  <td className="p-2 text-xs">{a.tahun ?? "—"} · {rp(a.harga)} · {a.kondisi ?? "—"}<p className="text-muted-foreground">{a.sumberDana}</p></td>
                  {tulis && (
                    <td className="p-2">
                      <div className="flex flex-wrap justify-end gap-1">
                        {!lihatAbaikan && (
                          <form action={tautkanAspak} className="flex gap-1">
                            <input type="hidden" name="id" value={a.id} /><input type="hidden" name="kembali" value={tautan(sp, {})} />
                            <input name="kode" required placeholder="Kode alat STARS" className={cn(inp, "h-8 w-36 text-xs")} aria-label={`Kode alat STARS untuk ${a.nama}`} />
                            <Button size="sm" variant="teal">Tautkan</Button>
                          </form>
                        )}
                        <form action={aturAbaikanAspak}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="jadi" value={lihatAbaikan ? "KEMBALI" : "DIABAIKAN"} /><input type="hidden" name="kembali" value={tautan(sp, {})} /><Button size="sm" variant="outline">{lihatAbaikan ? "Kembalikan" : "Abaikan"}</Button></form>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Halaman sp={sp} total={total} />
      </CardContent>
    </Card>
  );
}

async function HanyaStars({ sp, kecuali }: { sp: SP; kecuali: number[] }) {
  const where: Prisma.AlatWhereInput = {
    aktif: true, id: { notIn: kecuali }, ...(sp.unit ? { unitKerja: { nama: sp.unit } } : {}),
    ...(sp.q ? { OR: [{ nama: { contains: sp.q } }, { kode: { contains: sp.q } }, { nomorSeri: { contains: sp.q } }, { merek: { contains: sp.q } }] } : {}),
  };
  const hal = Math.max(1, Number(sp.hal) || 1);
  const [alat, total, unit] = await Promise.all([
    prisma.alat.findMany({ where, orderBy: [{ unitKerja: { nama: "asc" } }, { nama: "asc" }], skip: (hal - 1) * PER, take: PER, select: { id: true, kode: true, nama: true, merek: true, model: true, nomorSeri: true, tahunPerolehan: true, hargaPerolehan: true, kodeAspak: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } } }),
    prisma.alat.count({ where }),
    prisma.unitKerja.findMany({ where: { alat: { some: { aktif: true, id: { notIn: kecuali } } } }, select: { nama: true, _count: { select: { alat: { where: { aktif: true, id: { notIn: kecuali } } } } } }, orderBy: { nama: "asc" } }),
  ]);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Hanya di STARS (alat aktif)</CardTitle>
        <CardDescription>Alat aktif STARS yang belum ada pasangannya di ASPAK. Bila sebenarnya sudah ada di ASPAK, tautkan dari tab &quot;Hanya di ASPAK&quot;; bila belum, isikan ke ASPAK per ruangan lewat <Link href={`${HAL}/kirim`} className="font-medium underline underline-offset-2">Kirim ke ASPAK</Link>.</CardDescription>
        <Cari sp={sp} placeholder="Cari nama, kode, SN, merek…">
          <select name="unit" defaultValue={sp.unit ?? ""} className={cn(inp, "w-56")} aria-label="Unit kerja">
            <option value="">Semua unit kerja</option>
            {unit.map((u) => <option key={u.nama} value={u.nama}>{u.nama} ({u._count.alat})</option>)}
          </select>
        </Cari>
      </CardHeader>
      <CardContent className="grid gap-2">
        <p className="text-xs text-muted-foreground">{total} alat{alat.some((a) => !a.kodeAspak) ? " · yang belum berkode ASPAK perlu diberi kode dulu sebelum bisa diisi ke ASPAK" : ""}.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead><tr className="border-b text-left text-xs text-muted-foreground"><th className="p-2">Alat STARS</th><th className="p-2">Unit · Ruangan</th><th className="p-2">Tahun · Harga</th><th className="p-2">Kode ASPAK</th></tr></thead>
            <tbody>
              {alat.map((a) => (
                <tr key={a.id} className="border-b align-top">
                  <td className="p-2"><p className="font-medium"><Link href={`/alat?kode=${encodeURIComponent(a.kode)}`} className="font-mono underline underline-offset-2">{a.kode}</Link> {a.nama}</p><p className="text-xs text-muted-foreground">SN {a.nomorSeri || "—"} · {[a.merek, a.model].filter(Boolean).join(" ") || "—"}</p></td>
                  <td className="p-2 text-xs">{a.unitKerja?.nama}{a.ruangan ? <p className="text-muted-foreground">{a.ruangan.nama}</p> : null}</td>
                  <td className="p-2 text-xs">{a.tahunPerolehan ?? "—"} · {rp(a.hargaPerolehan)}</td>
                  <td className="p-2 text-xs">{a.kodeAspak ?? <span className="text-amber-700">belum ada</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Halaman sp={sp} total={total} />
      </CardContent>
    </Card>
  );
}
