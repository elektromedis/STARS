import type { Metadata } from "next";
import Link from "next/link";
import { Upload } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { Flash } from "@/components/admin/flash";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { KATEGORI_NOMENKLATUR } from "@/lib/nomenklatur";
import { imporNomenklatur } from "./actions";

export const metadata: Metadata = { title: "Impor Nomenklatur & Data Master" };
export const dynamic = "force-dynamic";
const waktu = (d: Date) => d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function NomenklaturAdmin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await sesiHalaman("Admin");
  const sp = await searchParams;
  const [per, unit, ruang, log] = await Promise.all([
    prisma.nomenklatur.groupBy({ by: ["kategori"], _count: true }),
    prisma.unitKerja.count(), prisma.ruangan.count(),
    prisma.auditLog.findMany({ where: { aksi: "nomenklatur.impor" }, orderBy: { waktu: "desc" }, take: 10 }),
  ]);
  const jml = Object.fromEntries(per.map((p) => [p.kategori, p._count]));
  return (
    <div className="grid gap-4">
      <Flash ok={sp.ok} error={sp.error} />
      <Card>
        <CardHeader>
          <CardTitle>Impor Nomenklatur &amp; Data Master</CardTitle>
          <CardDescription>
            Unggah Excel &quot;Inventaris - Alat Kesehatan RSUD Cipayung&quot; (File → Download → Microsoft Excel). STARS membaca sheet <b>DATA VALIDASI</b> (klasifikasi tiap regulasi,
            pelayanan ASPAK, data master, unit kerja, ruangan) dan <b>NOMENKLATUR ALKES</b> (nomenklatur alat kesehatan Kemenkes / kode ASPAK). Data hanya ditambah atau diperbarui, tidak ada yang dihapus.
            Istilah: <b>Lokasi = Ruangan</b>, <b>Pelayanan = Unit Kerja</b>.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <form action={imporNomenklatur} className="flex flex-wrap items-center gap-3">
            <input type="file" name="berkas" accept=".xlsx,.xlsm,.xls" required className="text-sm" aria-label="Berkas Excel nomenklatur" />
            <Button variant="teal"><Upload className="size-4" /> Impor</Button>
          </form>
          <div className="grid gap-2 sm:grid-cols-4">
            {KATEGORI_NOMENKLATUR.map((k) => (
              <Link key={k.k} href={`/nomenklatur?kategori=${k.k}`} className="rounded-lg border p-3 hover:bg-muted">
                <p className="text-xs text-muted-foreground">{k.l}</p><p className="text-lg font-semibold tabular-nums">{jml[k.k] ?? 0}</p>
              </Link>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Unit kerja: {unit} · Ruangan: {ruang}. Ruangan baru otomatis ikut ke TRILUX CMMS LITE pada sinkron berikutnya; EMASCARE dan SMARTMFK memakai data yang sama.</p>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Riwayat impor</CardTitle></CardHeader>
        <CardContent className="grid gap-2 text-sm">
          {!log.length && <p className="text-muted-foreground">Belum ada impor.</p>}
          {log.map((l) => (
            <details key={l.id} className="rounded-lg border p-3">
              <summary className="cursor-pointer"><span className="font-medium">{l.objek}</span> <span className="text-muted-foreground">· {waktu(l.waktu)}{l.email ? ` · ${l.email}` : ""}</span></summary>
              <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">{(l.detail ?? "").split(" · ").map((x, i) => <li key={i}>{x}</li>)}</ul>
            </details>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
