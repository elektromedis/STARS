import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { statusDosen } from "@/lib/tamu";
import { peranEmas, sesiBacaBerlaku } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { USULAN_MENUNGGU } from "@/lib/perintah-batal";
import { cukup } from "@/lib/peran";
import { HALAMAN_GANTI_SANDI, wajibGantiSandi } from "@/lib/wajib-sandi";
import { ImmsShell, type CmsKerangka } from "@/components/imms/shell";
import { KerangkaBaru } from "@/components/imms/baru/kerangka";
import { versiBaru } from "@/lib/emas-cms";
import { bacaCms, versiTampil } from "@/lib/emas-cms-server";
import { menuMati } from "@/lib/emas-bilah-server";
import { aksesPengguna } from "@/lib/role";
import { bolehKuesioner, lihatPenelitian } from "@/lib/kuesioner";

export const dynamic = "force-dynamic";


/**
 * Kerangka EMAS. Tanpa login hanya Beranda (ringkasan angka) yang terbuka, seperti dasbor publik STARS;
 * setiap halaman data memanggil sesiImms() sendiri sehingga pengunjung dialihkan ke halaman masuk.
 */
export default async function Layout({ children }: { children: React.ReactNode }) {
  const sesi = await auth();
  const s = sesi && (await sesiBacaBerlaku(sesi.user?.peran, sesi.user?.id)) ? sesi : null;
  const c = await bacaCms();
  const cms: CmsKerangka = { identitas: c.identitas, menu: c.menu, grup: c.grup, halaman: c.halaman, logo: c.tampilan.logo, bilahInfo: c.beranda.bilahInfo };
  if (!s?.user && (await statusDosen())) redirect("/imms/tamu?dosen=1"); // Mode Dosen Pembimbing aktif: masuk otomatis
  const { versi } = await versiTampil(), baru = versiBaru(versi);
  if (!s?.user && baru) return <KerangkaBaru publik cms={cms} versi={versi}>{children}</KerangkaBaru>;
  if (!s?.user) return <ImmsShell publik cms={cms} tingkat={-1} nama="Pengunjung" peran="Tanpa akun" menunggu={0}>{children}</ImmsShell>;
  if (await wajibGantiSandi(s.user.id)) redirect(HALAMAN_GANTI_SANDI); // sandi awal dari admin harus diganti dulu
  const menunggu = await prisma.perintahKerja.count({ where: USULAN_MENUNGGU });
  // Menu yang dimatikan untuk peran pengguna (CMS Pengguna) tidak ditampilkan.
  let kuesioner = false;
  const dosen = s.user.peran === "Dosen";
  if (Number(s.user.id) > 0) { // akun sungguhan; Tamu dan Mode Dosen tidak punya baris Pengguna
    const a = await aksesPengguna(s.user.id);
    // aksesPengguna() bernilai null untuk Super Administrator (akses penuh), jadi Super Admin diperiksa dari tingkatannya.
    kuesioner = bolehKuesioner(s.user.peran, a?.role) || lihatPenelitian(a?.role) !== null;
    cms.mati = menuMati(a);
  }
  cms.logoInstansi = c.tampilan.logoInstansi; // bergantian dengan logo EMAS di kepala (merek.tsx)
  const isi = { kuesioner, dosen, cms, menunggu, nama: s.user.nama, peran: await peranEmas(s.user), tingkat: s.user.peran === "Super Admin" ? 3 : dosen || cukup(s.user.peran, "Admin") ? 2 : cukup(s.user.peran, "Operator") ? 1 : 0 };
  return baru ? <KerangkaBaru {...isi} versi={versi}>{children}</KerangkaBaru> : <ImmsShell {...isi}>{children}</ImmsShell>;
}
