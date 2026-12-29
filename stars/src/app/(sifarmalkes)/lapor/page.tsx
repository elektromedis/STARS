import type { Metadata } from "next";
import { IsiHalamanLapor, type SpLapor } from "./isi-lapor";

export const metadata: Metadata = { title: "Lapor Kerusakan Alat" };
export const dynamic = "force-dynamic";

export default function LaporPage({ searchParams }: { searchParams: Promise<SpLapor> }) {
  return <IsiHalamanLapor searchParams={searchParams} />;
}
