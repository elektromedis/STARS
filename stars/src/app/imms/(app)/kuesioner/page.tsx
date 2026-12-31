import { redirect } from "next/navigation";
import { sesiImms } from "@/lib/imms-sesi";
import { aksesPengguna } from "@/lib/role";
import { bolehKuesioner, lihatPenelitian } from "@/lib/kuesioner";
import { BingkaiKuesioner } from "./bingkai";

export const metadata = { title: "Kuesioner Penelitian" };
export const dynamic = "force-dynamic";

/**
 * Modul Kuesioner Penelitian di dalam EMAS. Isinya dilayani layanan kuesioner (/kuesioner) dan tampil di kerangka EMAS
 * (menu, akun, kaki EMAS). Akun = akun EMAS: layanan kuesioner mengenali pengguna lewat /api/imms/kuesioner/sesi.
 */
export default async function HalamanKuesioner({ searchParams }: { searchParams: Promise<{ hal?: string | string[] }> }) {
  const s = await sesiImms();
  const role = (await aksesPengguna(s.user.id))?.role;
  if (!bolehKuesioner(s.user.peran, role) && !lihatPenelitian(role)) redirect(`/imms?ditolak=${encodeURIComponent("Responden kuesioner penelitian")}`);
  // Dosen melihat hasilnya; responden mengisi; Super Admin mengelola.
  const { hal } = await searchParams;
  // Hanya jalur di dalam /kuesioner (tanpa "//" atau skema) yang boleh dibuka di bingkai.
  const jalur = typeof hal === "string" && /^\/(?!\/)[\w\-./?=&%]*$/.test(hal) ? hal : "/";
  return <BingkaiKuesioner src={`/kuesioner${jalur}`} />;
}
