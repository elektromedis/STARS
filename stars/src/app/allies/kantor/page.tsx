import type { Metadata } from "next";
import { aksesAllies } from "@/lib/akses";
import { jawabAllies, SARAN_PEMBUKA } from "@/lib/allies";
import { aiAktif, labelAi } from "@/lib/allies-ai";
import { dataKantor } from "@/lib/allies-kantor";
import { sesiHalaman } from "@/lib/sesi";
import { KantorAI } from "@/components/allies/kantor-ai";

export const metadata: Metadata = { title: "Kantor AI ALLIES" };
export const dynamic = "force-dynamic";

export default async function Page() {
  await sesiHalaman("Viewer");
  const scope = await aksesAllies();
  if (!scope.boleh) return <div className="p-8">Akses ALLIES tidak diizinkan.</div>;
  const [divisi, pembuka] = await Promise.all([dataKantor(scope.unitId), jawabAllies("halo", scope.unitId)]);
  return <div className="mx-auto max-w-[96rem] px-4 py-6"><KantorAI divisi={divisi} pembuka={pembuka} saranAwal={SARAN_PEMBUKA} ai={aiAktif()} aiLabel={labelAi()} /></div>;
}
