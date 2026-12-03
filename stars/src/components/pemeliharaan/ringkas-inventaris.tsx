import Link from "next/link";
import { kelompokGanda, LABEL_GANDA } from "@/lib/alat-ganda";
import { AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { KATEGORI_ALAT, KATEGORI_STOK } from "@/lib/kategori-inventaris";
import { formatNumber } from "@/lib/utils";
import { cn } from "@/lib/utils";

/** Kategori inventaris: 3 kategori alat kesehatan (Daftar Alat) terpisah dari Sparepart & BHP-BMHP (Stok). */
export async function RingkasInventaris({ aktif, unit }: { aktif?: string; unit?: string | null }) {
  const u = unit ? { unitKerja: { nama: unit } } : {};
  const [alat, stok] = await Promise.all([
    prisma.alat.groupBy({ by: ["kategoriInventaris"], where: { aktif: true, ...u }, _count: { _all: true } }),
    prisma.barangStok.groupBy({ by: ["jenis"], where: { aktif: true }, _count: { _all: true } }),
  ]);
  const nA = (k: string | null) => alat.find((x) => x.kategoriInventaris === k)?._count._all ?? 0;
  const nS = (k: string) => stok.find((x) => x.jenis === k)?._count._all ?? 0;
  const kartu = (label: string, n: number, href: string, kunci: string, kelompok: string) => (
    <Link key={kunci} href={href} aria-current={aktif === kunci ? "true" : undefined}
      className={cn("grid min-w-40 flex-1 gap-0.5 rounded-xl border bg-card px-3 py-2 shadow-card transition-colors hover:border-teal-400", aktif === kunci && "border-teal-500 ring-1 ring-teal-400")}>
      <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{kelompok}</span>
      <span className="text-sm font-medium text-navy-800">{label}</span>
      <span className="text-xl font-bold tabular-nums text-navy-900">{formatNumber(n)}</span>
    </Link>
  );
  return (
    <section aria-label="Kategori inventaris" className="flex flex-wrap gap-2">
      {KATEGORI_ALAT.map((k) => kartu(k, nA(k), `/admin/alat?kat=${encodeURIComponent(k)}#daftar-alat`, k, "Alat kesehatan"))}
      {nA(null) > 0 && kartu("Belum dikategorikan", nA(null), "/admin/alat?kat=kosong#daftar-alat", "kosong", "Alat kesehatan")}
      {KATEGORI_STOK.map((k) => kartu(k, nS(k), `/admin/stok?jenis=${encodeURIComponent(k)}`, k, "Sparepart & BHP"))}
    </section>
  );
}

/** Peringatan nomor seri ganda (alat berbeda dengan nomor seri sama). */
export async function PeringatanSeriGanda({ unit }: { unit?: string | null }) {
  // Nomor seri disamakan (huruf besar, tanpa spasi/tanda baca) — lihat src/lib/alat-ganda.ts.
  const alat = await prisma.alat.findMany({ where: { nomorSeri: { not: null }, ...(unit ? { unitKerja: { nama: unit } } : {}) }, select: { id: true, nomorSeri: true } });
  const ganda = [...kelompokGanda(alat).values()].sort((x, y) => y.length - x.length);
  if (!ganda.length) return null;
  const total = ganda.reduce((n, g) => n + g.length, 0);
  return (
    <div role="alert" id="seri-ganda" className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      <p className="flex flex-wrap items-center gap-2 font-semibold"><AlertTriangle className="size-4 text-amber-600" aria-hidden /> {ganda.length} nomor seri {LABEL_GANDA} ({total} alat) — kemungkinan data dobel atau salah ketik.
        <Link href="/admin/alat?ganda=1#daftar-alat" className="font-medium text-teal-800 underline">Tampilkan semua alat ganda</Link></p>
      <p className="mt-1 flex flex-wrap gap-1.5">
        {ganda.slice(0, 20).map((g) => <Link key={g[0].id} href={`/admin/alat?q=${encodeURIComponent(g[0].nomorSeri ?? "")}#daftar-alat`} className="rounded-full bg-white px-2 py-0.5 font-mono text-xs ring-1 ring-amber-300 hover:bg-amber-100">{g[0].nomorSeri} ×{g.length}</Link>)}
        {ganda.length > 20 && <span className="text-xs">… dan {ganda.length - 20} lainnya</span>}
      </p>
    </div>
  );
}
