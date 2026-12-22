import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { statusDosen } from "@/lib/tamu";
import { PERAN_IMMS, sesiBacaBerlaku } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { cukup } from "@/lib/peran";
import { ImmsShell, type CmsKerangka } from "@/components/imms/shell";
import { bacaCms } from "@/lib/emas-cms-server";

export const dynamic = "force-dynamic";

/**
 * Kerangka EMAS. Tanpa login hanya Beranda (ringkasan angka) yang terbuka, seperti dasbor publik STARS;
 * setiap halaman data memanggil sesiImms() sendiri sehingga pengunjung dialihkan ke halaman masuk.
 */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const sesi = await auth();
  const s = sesi && (await sesiBacaBerlaku(sesi.user?.peran)) ? sesi : null;
  const c = await bacaCms();
  const cms: CmsKerangka = { identitas: c.identitas, menu: c.menu, grup: c.grup, logo: c.tampilan.logo, bilahInfo: c.beranda.bilahInfo };
  if (!s?.user && (await statusDosen())) redirect("/imms/tamu?dosen=1"); // Mode Dosen Pembimbing aktif: masuk otomatis
  if (!s?.user) return <ImmsShell publik cms={cms} tingkat={-1} nama="Pengunjung" peran="Tanpa akun" menunggu={0}>{children}</ImmsShell>;
  const menunggu = await prisma.perintahKerja.count({ where: { usulanStatus: "Diajukan" } });
  return (
    <ImmsShell cms={cms} tingkat={s.user.peran === "Super Admin" ? 3 : s.user.peran === "Dosen" || cukup(s.user.peran, "Admin") ? 2 : cukup(s.user.peran, "Operator") ? 1 : 0} nama={s.user.nama} peran={PERAN_IMMS[s.user.peran] ?? s.user.peran} menunggu={menunggu}>
      {children}
    </ImmsShell>
  );
}
