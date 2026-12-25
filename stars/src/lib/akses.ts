import { auth } from "@/auth";

/**
 * Akun Viewer yang punya unit kerja hanya boleh melihat data & dokumen unitnya sendiri.
 * Mengembalikan unit yang mengunci tampilan, atau null bila tidak dibatasi.
 */
export async function unitTerkunci(): Promise<{ id: number | null; nama: string } | null> {
  const s = await auth();
  if (s?.user?.peran === "Viewer" && s.user.unitKerja) return { id: s.user.unitKerjaId ?? null, nama: s.user.unitKerja };
  return null;
}



export type CakupanAllies =
  | { boleh: true; unitId: number | null; peran: "Viewer" | "Operator" | "Admin" | "Super Admin" }
  | { boleh: false; alasan: "TIDAK_LOGIN" | "PERAN_TIDAK_DIDUKUNG" | "OPERATOR_TANPA_UNIT" };

/** Resolver murni agar kebijakan akses dapat diuji tanpa sesi atau database. */
export function cakupanAllies(peran: unknown, unitId: unknown): CakupanAllies {
  if (peran === "Viewer" || peran === "Admin" || peran === "Super Admin") {
    return { boleh: true, unitId: null, peran };
  }
  if (peran === "Operator") {
    if (typeof unitId !== "number" || !Number.isInteger(unitId) || unitId <= 0) {
      return { boleh: false, alasan: "OPERATOR_TANPA_UNIT" };
    }
    return { boleh: true, unitId, peran };
  }
  return { boleh: false, alasan: "PERAN_TIDAK_DIDUKUNG" };
}

/**
 * Cakupan khusus ALLIES sesuai kebijakan akses:
 * Viewer = baca semua unit; Operator = unit yang ditetapkan; Admin/Super Admin = semua unit.
 * Null pada unitId hanya berarti semua unit setelah role tervalidasi di sini.
 */
export async function aksesAllies(): Promise<CakupanAllies> {
  const s = await auth();
  if (!s?.user) return { boleh: false, alasan: "TIDAK_LOGIN" };
  return cakupanAllies(s.user.peran, s.user.unitKerjaId);
}
