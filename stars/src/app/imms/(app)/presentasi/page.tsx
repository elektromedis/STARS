import { siapkanPresentasi } from "@/lib/presentasi-server";
import { Presentasi } from "./presentasi";

export const metadata = { title: "Presentasi" };
export const dynamic = "force-dynamic";

const ASAL: Record<string, string> = { akun: "/imms/akun", ubah: "/imms/presentasi/ubah" };

/** Presentasi langsung EMAS: angka diambil saat ini dari basis data dan diperbarui otomatis tiap menit. Lihat lib/presentasi-server.ts untuk aturan isinya. */
export default async function HalamanPresentasi({ searchParams }: { searchParams: Promise<{ dari?: string }> }) {
  const [{ data, dek, id }, { dari }] = await Promise.all([siapkanPresentasi(), searchParams]);
  return <Presentasi d={data} dek={dek} bisaUbah={id != null} asal={ASAL[dari ?? ""] ?? "/imms"} />;
}
