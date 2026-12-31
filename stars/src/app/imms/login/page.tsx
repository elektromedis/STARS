import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { sesiBacaBerlaku } from "@/lib/imms-sesi";
import { BingkaiMasuk } from "@/components/imms/masuk/bingkai";
import { FormMasukEmas } from "@/components/imms/masuk/form-masuk";
import { googleSiap } from "@/lib/masuk-google";
import { merekMasuk } from "@/lib/merek-masuk";

export const metadata: Metadata = { title: "Masuk" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ tamu?: string; google?: string }> }) {
  const sp = await searchParams;
  const s = await auth();
  if (s?.user && s.user.peran !== "Tamu" && s.user.peran !== "Dosen" && (await sesiBacaBerlaku(s.user.peran, s.user.id))) redirect("/imms"); // sesi baca-saja boleh berganti ke akun petugas
  const merek = await merekMasuk();
  return <BingkaiMasuk merek={merek}><FormMasukEmas google={googleSiap()} pesan={sp.tamu === "gagal" ? "tamu" : sp.google} instansi={merek.instansi} /></BingkaiMasuk>;
}
