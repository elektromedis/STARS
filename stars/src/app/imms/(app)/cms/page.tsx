import { redirect } from "next/navigation";
import { sesiImms } from "@/lib/imms-sesi";
import { bacaCms } from "@/lib/emas-cms-server";
import { EditorCms } from "./editor";

export const metadata = { title: "CMS Tampilan" };
export const dynamic = "force-dynamic";

/** CMS EMAS: ubah teks, menu, warna, logo, panduan Lapor, dan media dashboard tanpa coding. Khusus Super Admin. */
export default async function HalamanCms() {
  const s = await sesiImms("Super Admin");
  if (s.user.peran !== "Super Admin") redirect(`/imms?ditolak=${encodeURIComponent("Admin sistem (Super Admin)")}`); // Dosen/Tamu lolos sesiImms, tapi tidak boleh ke CMS
  return <EditorCms awal={await bacaCms()} />;
}
