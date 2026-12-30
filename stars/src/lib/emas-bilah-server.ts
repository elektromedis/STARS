import { auth } from "@/auth";
import { sesiBacaBerlaku } from "./imms-sesi";
import { aksesPengguna, SEMUA_MENU } from "./role";
import { wajibGantiSandi } from "./wajib-sandi";

type Akses = Awaited<ReturnType<typeof aksesPengguna>>;

/** Halaman EMAS yang dimatikan untuk peran pengguna (CMS Pengguna). null = akses penuh. */
export const menuMati = (a: Akses) => (a ? SEMUA_MENU.filter((h) => h.startsWith("/imms") && h !== "/imms" && a.menu[h] === false) : undefined);

/** Bilah menu di halaman yang juga terbuka tanpa akun (Lapor Kerusakan, Lacak Laporan). null = pengunjung, atau sandi awalnya belum diganti. */
export async function akunBilah(): Promise<{ mati?: string[] } | null> {
  const s = await auth();
  if (!s?.user || !(await sesiBacaBerlaku(s.user.peran)) || (await wajibGantiSandi(s.user.id))) return null;
  return { mati: s.user.peran === "Tamu" || s.user.peran === "Dosen" ? undefined : menuMati(await aksesPengguna(s.user.id)) };
}
