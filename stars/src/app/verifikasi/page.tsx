import type { Metadata } from "next";
import { VerifikasiTte } from "@/components/tte/verifikasi-tte";

export const metadata: Metadata = { title: "Verifikasi Tanda Tangan Elektronik" };
export const dynamic = "force-dynamic";

export default async function VerifikasiPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return <VerifikasiTte token={(await searchParams).t} asal="STARS" />;
}
