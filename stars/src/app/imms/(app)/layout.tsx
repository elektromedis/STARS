import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { statusDosen } from "@/lib/tamu";
import { peranEmas, sesiBacaBerlaku } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { cukup } from "@/lib/peran";
import { HALAMAN_GANTI_SANDI, wajibGantiSandi } from "@/lib/wajib-sandi";
import { ImmsShell, type CmsKerangka } from "@/components/imms/shell";
import { bacaCms } from "@/lib/emas-cms-server";
import { aksesPengguna, SEMUA_MENU } from "@/lib/role";

export const dynamic = "force-dynamic";

/**
 * Kerangka EMAS. Tanpa login hanya Beranda (ringkasan angka) yang terbuka, seperti dasbor publik STARS;
 * setiap halaman data memanggil sesiImms() sendiri sehingga pengunjung dialihkan ke halaman masuk.
 */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const sesi = await auth();
  const s = sesi && (await sesiBacaBerlaku(sesi.user?.peran)) ? sesi : null;
  const c = await bacaCms();
  const cms: CmsKerangka = { identitas: c.identitas, menu: c.menu, grup: c.grup, halaman: c.halaman, logo: c.tampilan.logo, bilahInfo: c.beranda.bilahInfo };
  if (!s?.user && (await statusDosen())) redirect("/imms/tamu?dosen=1"); // Mode Dosen Pembimbing aktif: masuk otomatis
  if (!s?.user) return <ImmsShell publik cms={cms} tingkat={-1} nama="Pengunjung" peran="Tanpa akun" menunggu={0}>{children}</ImmsShell>;
  if (await wajibGantiSandi(s.user.id)) redirect(HALAMAN_GANTI_SANDI); // sandi awal dari admin harus diganti dulu
  const menunggu = await prisma.perintahKerja.count({ where: { usulanStatus: "Diajukan" } });
  // Menu yang dimatikan untuk peran pengguna (CMS Pengguna) tidak ditampilkan.
  if (s.user.peran !== "Tamu" && s.user.peran !== "Dosen") {
    const a = await aksesPengguna(s.user.id);
    if (a) cms.mati = SEMUA_MENU.filter((h) => h.startsWith("/imms") && a.menu[h] === false).flatMap((h) => (h === "/imms" ? [] : [h]));
  }
  return (
    <ImmsShell cms={cms} tingkat={s.user.peran === "Super Admin" ? 3 : s.user.peran === "Dosen" || cukup(s.user.peran, "Admin") ? 2 : cukup(s.user.peran, "Operator") ? 1 : 0} nama={s.user.nama} peran={await peranEmas(s.user)} menunggu={menunggu}>
      {children}
    </ImmsShell>
  );
}
