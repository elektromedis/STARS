import { createHash } from "node:crypto";

/** Penanda akun untuk browser: cukup untuk membedakan akun, tanpa memuat email atau nomornya. */
export const tandaAkun = (a: { id: number | null; kunci: string }) => createHash("sha256").update(`allies:${a.id ?? ""}:${a.kunci}`).digest("hex").slice(0, 20);
