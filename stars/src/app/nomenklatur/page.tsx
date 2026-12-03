import type { Metadata } from "next";
import Link from "next/link";
import { Library, Search } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { KATEGORI_NOMENKLATUR } from "@/lib/nomenklatur";

export const metadata: Metadata = { title: "Nomenklatur", description: "Regulatory and Compliance Database: nomenklatur & klasifikasi alat kesehatan menurut ASPAK, Permenkes, Kepmenkes, Pergub DKI, Inkadiskes, IKATEMI" };
export const dynamic = "force-dynamic";
const PER = 100;
const sel = "h-10 rounded-lg border bg-white px-2 text-sm";

export default async function NomenklaturPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const masuk = Boolean((await auth())?.user);
  // Data master (nama teknisi, distributor, dst.) hanya untuk pengguna yang sudah masuk.
  const bolehKat = KATEGORI_NOMENKLATUR.filter((k) => masuk || k.k !== "MASTER").map((k) => k.k as string);
  const kategori = bolehKat.includes(sp.kategori ?? "") ? sp.kategori! : "ASPAK";
  const q = (sp.q ?? "").trim().slice(0, 100);
  const hal = Math.max(1, Number(sp.hal) || 1);
  const where: Prisma.NomenklaturWhereInput = {
    aktif: true, kategori,
    ...(sp.kelompok && { kelompok: sp.kelompok }),
    ...(q && { OR: [{ nama: { contains: q } }, { kode: { contains: q } }, { sinonim: { contains: q } }, { induk: { contains: q } }, { subInduk: { contains: q } }] }),
  };
  const [perKat, perKel, total, daftar] = await Promise.all([
    prisma.nomenklatur.groupBy({ by: ["kategori"], where: { aktif: true, kategori: { in: bolehKat } }, _count: true }),
    prisma.nomenklatur.groupBy({ by: ["kelompok"], where: { aktif: true, kategori }, _count: true, orderBy: { kelompok: "asc" } }),
    prisma.nomenklatur.count({ where }),
    prisma.nomenklatur.findMany({ where, orderBy: [{ kelompok: "asc" }, { urut: "asc" }, { id: "asc" }], skip: (hal - 1) * PER, take: PER }),
  ]);
  const ket = KATEGORI_NOMENKLATUR.find((k) => k.k === kategori)?.ket;
  const adaKode = daftar.some((d) => d.kode), adaInduk = daftar.some((d) => d.induk || d.subInduk), adaNilai = daftar.some((d) => d.nilai), adaSinonim = daftar.some((d) => d.sinonim);
  const url = (o: Record<string, string | number | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ kategori, kelompok: sp.kelompok, q, ...o })) if (v !== undefined && v !== "") u.set(k, String(v));
    return `/nomenklatur?${u}`;
  };
  const halAkhir = Math.max(1, Math.ceil(total / PER));
  return (
    <div className="grid gap-5">
      <section className="rounded-2xl bg-gradient-to-br from-[#1e3a5f] to-teal-700 px-5 py-8 text-white md:px-10">
        <p className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-emerald-200"><Library className="size-5" aria-hidden /> RCD — Regulatory and Compliance Database</p>
        <h1 className="mt-2 text-2xl font-bold md:text-4xl">Nomenklatur Alat Kesehatan</h1>
        <p className="mt-2 max-w-3xl text-sm opacity-90 md:text-base">Nomenklatur dan klasifikasi alat kesehatan menurut ASPAK, Permenkes, Kepmenkes, Pergub DKI, Inkadiskes, dan IKATEMI — acuan pengisian data inventaris di STARS, EMASCARE, SMARTMFK, dan TRILUX CMMS LITE.</p>
        <form method="get" role="search" className="mt-5 flex max-w-3xl flex-wrap gap-2">
          <input type="hidden" name="kategori" value={kategori} />
          <label className="relative min-w-0 flex-1"><span className="sr-only">Kata kunci</span>
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input name="q" defaultValue={q} placeholder="Cari nama, kode, atau sinonim…" className="h-11 w-full rounded-lg bg-white pl-9 pr-3 text-sm text-navy-900" /></label>
          <button className="h-11 rounded-lg bg-emerald-500 px-5 text-sm font-semibold text-white hover:bg-emerald-600">Cari</button>
        </form>
        <nav aria-label="Kategori nomenklatur" className="mt-5 flex flex-wrap gap-2">
          {KATEGORI_NOMENKLATUR.filter((k) => bolehKat.includes(k.k)).map((k) => (
            <Link key={k.k} href={`/nomenklatur?kategori=${k.k}${q ? `&q=${encodeURIComponent(q)}` : ""}`} aria-current={k.k === kategori ? "page" : undefined}
              className={`rounded-full px-3 py-1 text-xs font-semibold ${k.k === kategori ? "bg-white text-[#1e3a5f]" : "bg-white/15 hover:bg-white/25"}`}>
              {k.l} <span className="opacity-70">{perKat.find((x) => x.kategori === k.k)?._count ?? 0}</span></Link>))}
        </nav>
      </section>

      {ket && <p className="text-sm text-muted-foreground">{ket}</p>}
      <form method="get" className="flex flex-wrap items-end gap-2" aria-label="Saring nomenklatur">
        <input type="hidden" name="kategori" value={kategori} />
        {q && <input type="hidden" name="q" value={q} />}
        <label className="grid gap-1 text-xs font-medium">Kelompok
          <select name="kelompok" defaultValue={sp.kelompok ?? ""} className={sel}><option value="">Semua</option>
            {perKel.map((k) => <option key={k.kelompok} value={k.kelompok}>{k.kelompok} ({k._count})</option>)}</select></label>
        <button className="h-10 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white">Terapkan</button>
        {(q || sp.kelompok) && <Link href={`/nomenklatur?kategori=${kategori}`} className="h-10 px-2 text-sm leading-10 text-teal-800 underline">Atur ulang</Link>}
        <p className="ml-auto text-sm text-muted-foreground" role="status">{total.toLocaleString("id-ID")} entri</p>
      </form>

      {daftar.length ? (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-600">
              <tr>
                <th scope="col" className="px-3 py-2">Kelompok</th>
                {adaKode && <th scope="col" className="px-3 py-2">Kode</th>}
                <th scope="col" className="px-3 py-2">Nama</th>
                {adaInduk && <th scope="col" className="px-3 py-2">Induk / Sub</th>}
                {adaSinonim && <th scope="col" className="px-3 py-2">Sinonim</th>}
                {adaNilai && <th scope="col" className="px-3 py-2">Nilai</th>}
                <th scope="col" className="px-3 py-2">Sumber</th>
              </tr>
            </thead>
            <tbody>
              {daftar.map((d) => (
                <tr key={d.id} className="border-t align-top">
                  <td className="px-3 py-2 text-xs text-slate-600">{d.kelompok}</td>
                  {adaKode && <td className="px-3 py-2 font-mono text-xs">{d.kode}</td>}
                  <td className="px-3 py-2 font-medium">{d.nama}</td>
                  {adaInduk && <td className="px-3 py-2 text-xs">{[d.induk, d.subInduk].filter(Boolean).join(" › ")}</td>}
                  {adaSinonim && <td className="px-3 py-2 text-xs">{d.sinonim}</td>}
                  {adaNilai && <td className="px-3 py-2 text-xs">{d.nilai}</td>}
                  <td className="px-3 py-2 text-xs text-muted-foreground">{d.sumber}</td>
                </tr>))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="rounded-xl border border-dashed p-8 text-center text-muted-foreground">
          {total === 0 && !q && !sp.kelompok ? "Nomenklatur kategori ini belum diimpor. Admin dapat mengimpornya di Admin › Impor Nomenklatur." : "Tidak ada entri yang cocok."}
        </p>
      )}
      {halAkhir > 1 && (
        <nav aria-label="Halaman" className="flex items-center justify-center gap-3 text-sm">
          {hal > 1 && <Link href={url({ hal: hal - 1 })} className="rounded-lg border px-3 py-1.5 hover:bg-slate-50">‹ Sebelumnya</Link>}
          <span>Halaman {hal} dari {halAkhir}</span>
          {hal < halAkhir && <Link href={url({ hal: hal + 1 })} className="rounded-lg border px-3 py-1.5 hover:bg-slate-50">Berikutnya ›</Link>}
        </nav>
      )}
      {!masuk && <p className="text-xs text-muted-foreground">Data master (teknisi, distributor, dll.) tampil setelah <Link href="/login" className="underline">masuk</Link>.</p>}
    </div>
  );
}
