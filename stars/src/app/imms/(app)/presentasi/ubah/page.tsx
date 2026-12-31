import { redirect } from "next/navigation";
import { sesiImms } from "@/lib/imms-sesi";
import { bolehAksi } from "@/lib/role";
import { bacaDek } from "@/lib/presentasi-server";
import { EditorDek } from "./editor-dek";

export const metadata = { title: "Ubah Presentasi" };
export const dynamic = "force-dynamic";

export default async function UbahPresentasi() {
  const s = await sesiImms(), id = Number(s.user.id);
  if (!Number.isInteger(id) || id <= 0 || s.user.peran === "Dosen") redirect("/imms/presentasi"); // Tamu & Dosen: baca saja
  return <EditorDek awal={await bacaDek(id)} unduh={await bolehAksi(s.user.id, "ekspor")} />;
}
