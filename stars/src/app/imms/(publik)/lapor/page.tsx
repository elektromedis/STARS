import { IsiHalamanLapor, type SpLapor } from "@/app/(sifarmalkes)/lapor/isi-lapor";

/** Lapor kerusakan tanpa akun, di domain EMAS: satu halaman tiga bagian. Data & penyimpanan sama dengan /lapor STARS. */
export { metadata } from "@/app/(sifarmalkes)/lapor/page";
export const dynamic = "force-dynamic";

export default function LaporEmas({ searchParams }: { searchParams: Promise<SpLapor> }) {
  return <IsiHalamanLapor searchParams={searchParams} emas />;
}
