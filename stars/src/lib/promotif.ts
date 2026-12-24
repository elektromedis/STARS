/** Pemeliharaan promotif (naskah F09): foto kegiatan disimpan di UPLOAD_DIR/promotif. Server saja. */
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { BuktiSiap } from "./bukti-simpan";

export const MAKS_FOTO_PROMOTIF = 8;
export const folderPromotif = () => join(process.env.UPLOAD_DIR || join(process.cwd(), "uploads"), "promotif");
export const POLA_FOTO_PROMOTIF = /^[0-9a-f-]{36}\.(jpg|png|webp)$/i;

export function bacaDaftarFoto(t: string | null): string[] {
  try { const d = JSON.parse(t ?? "[]"); return Array.isArray(d) ? d.filter((x): x is string => typeof x === "string" && POLA_FOTO_PROMOTIF.test(x)) : []; } catch { return []; }
}
/** Nama peserta satu per baris (atau dipisah titik koma), tanpa baris kosong. */
export const bacaPeserta = (t: string) => t.split(/[\n;]+/).map((x) => x.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, "").trim()).filter(Boolean).slice(0, 300);

export async function simpanFotoPromotif(foto: BuktiSiap[]): Promise<string[]> {
  if (!foto.length) return [];
  await mkdir(folderPromotif(), { recursive: true });
  const nama: string[] = [];
  try {
    for (const f of foto) { const n = `${randomUUID()}.${f.ext}`; await writeFile(join(folderPromotif(), n), f.buf); nama.push(n); }
    return nama;
  } catch (e) { await hapusFotoPromotif(nama); throw e; }
}
export const hapusFotoPromotif = (nama: string[]) => Promise.all(nama.map((n) => unlink(join(folderPromotif(), n)).catch(() => {})));
