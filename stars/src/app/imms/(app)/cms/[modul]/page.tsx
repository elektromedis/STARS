import { notFound, redirect } from "next/navigation";
import { sesiImms } from "@/lib/imms-sesi";
import { bacaCms } from "@/lib/emas-cms-server";
import { MODUL_CMS } from "@/lib/emas-cms";
import { EditorModul } from "./editor-modul";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ modul: string }> }) {
  const { modul: slug } = await params;
  const m = MODUL_CMS.find((x) => x.slug === slug);
  return { title: m ? `CMS ${m.grup}` : "CMS" };
}

/** Sub menu CMS per modul (Inventaris, Pemeliharaan, Perbaikan, Logistik, Laporan). Khusus Super Admin. */
export default async function HalamanCmsModul({ params }: { params: Promise<{ modul: string }> }) {
  const s = await sesiImms("Super Admin");
  if (s.user.peran !== "Super Admin") redirect(`/imms?ditolak=${encodeURIComponent("Admin sistem (Super Admin)")}`);
  const { modul: slug } = await params;
  const modul = MODUL_CMS.find((x) => x.slug === slug);
  if (!modul) notFound();
  return <EditorModul slug={modul.slug} awal={await bacaCms()} />;
}
