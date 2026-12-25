export type CakupanAllies =
  | { boleh: true; unitId: number | null; peran: "Viewer" | "Operator" | "Admin" | "Super Admin" }
  | { boleh: false; alasan: "TIDAK_LOGIN" | "PERAN_TIDAK_DIDUKUNG" | "OPERATOR_TANPA_UNIT" | "VIEWER_UNIT_TIDAK_VALID" };

/**
 * Kebijakan ALLIES:
 * - Viewer dengan unit valid: hanya unitnya.
 * - Viewer tanpa unit sama sekali: seluruh unit (read-only).
 * - Viewer dengan nama unit tetapi ID hilang: tolak, karena profil tidak konsisten.
 * - Operator: hanya unit valid; tanpa unit ditolak.
 * - Admin/Super Admin: seluruh unit.
 */
export function cakupanAllies(peran: unknown, unitId: unknown, unitNama?: unknown): CakupanAllies {
  const unitValid = typeof unitId === "number" && Number.isInteger(unitId) && unitId > 0;
  if (peran === "Viewer") {
    if (unitValid) return { boleh: true, unitId, peran };
    if (unitNama == null || unitNama === "") return { boleh: true, unitId: null, peran };
    return { boleh: false, alasan: "VIEWER_UNIT_TIDAK_VALID" };
  }
  if (peran === "Operator") {
    if (!unitValid) return { boleh: false, alasan: "OPERATOR_TANPA_UNIT" };
    return { boleh: true, unitId, peran };
  }
  if (peran === "Admin" || peran === "Super Admin") {
    return { boleh: true, unitId: null, peran };
  }
  return { boleh: false, alasan: "PERAN_TIDAK_DIDUKUNG" };
}
