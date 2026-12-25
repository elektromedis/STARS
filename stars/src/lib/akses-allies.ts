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

