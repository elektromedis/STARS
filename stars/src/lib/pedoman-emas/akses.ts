import { auth } from "@/auth";
import { sesiBacaBerlaku } from "@/lib/imms-sesi";

/** Sudah masuk = seluruh bab; tanpa akun = bab umum saja. Dipakai sama oleh halaman dan unduhan. */
export async function sudahMasuk() {
  const s = await auth();
  return Boolean(s?.user) && (await sesiBacaBerlaku(s?.user?.peran, s?.user?.id));
}
