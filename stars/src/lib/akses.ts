import { auth } from "@/auth";
import { cakupanAllies, type CakupanAllies } from "./akses-allies";

export { cakupanAllies };
export type { CakupanAllies };

/**
 * Akun Viewer lama untuk area non-ALLIES. Jangan gunakan helper ini untuk ALLIES:
 * kebijakan ALLIES tersendiri ada di akses-allies.ts.
 */
export async function unitTerkunci(): Promise<{ id: number | null; nama: string } | null> {
  const s = await auth();
  if (s?.user?.peran === "Viewer" && s.user.unitKerja) return { id: s.user.unitKerjaId ?? null, nama: s.user.unitKerja };
  return null;
}

/** Resolusi akses ALLIES dari identitas sesi yang telah terautentikasi. */
export async function aksesAllies(): Promise<CakupanAllies> {
  const s = await auth();
  if (!s?.user) return { boleh: false, alasan: "TIDAK_LOGIN" };
  return cakupanAllies(s.user.peran, s.user.unitKerjaId, s.user.unitKerja);
}
