import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { BingkaiMasuk } from "@/components/imms/masuk/bingkai";
import { FormDaftarEmas } from "@/components/imms/masuk/form-daftar";
import { googleSiap } from "@/lib/masuk-google";
import { merekMasuk } from "@/lib/merek-masuk";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Daftar akun" };
export const dynamic = "force-dynamic";

/** Pendaftaran mandiri di EMAS. Aksi dan aturannya sama dengan /daftar STARS: akun menunggu persetujuan Admin. */
export default async function Page({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const sp = await searchParams;
  const s = await auth();
  if (s?.user && s.user.peran !== "Tamu" && s.user.peran !== "Dosen") redirect("/imms");
  const [merek, units] = await Promise.all([merekMasuk(), prisma.unitKerja.findMany({ where: { nama: { not: "TIDAK ADA" } }, orderBy: { urut: "asc" }, select: { id: true, nama: true } })]);
  return <BingkaiMasuk merek={merek}><FormDaftarEmas units={units} google={googleSiap()} pesan={sp.google} /></BingkaiMasuk>;
}
