import type { Metadata } from "next";
import { VerifikasiTte } from "@/components/tte/verifikasi-tte";

export const metadata: Metadata = { title: "Verifikasi Tanda Tangan — EMAS" };
export const dynamic = "force-dynamic";

/** Hasil pindai QR tanda tangan di dokumen EMAS (tanpa akun). */
export default async function VerifikasiEmas({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  return <div className="px-4 py-8"><VerifikasiTte token={(await searchParams).t} asal="EMAS" /></div>;
}
