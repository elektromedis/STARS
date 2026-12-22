/** Tanda tangan coretan (PNG dari kanvas) untuk pelapor laporan kerusakan. Server saja. */
import { readFile, writeFile, mkdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { folderPermintaan } from "./lapor-simpan";

export const MAKS_TTD_CORET = 300 * 1024;
const POLA = /^ttd-[0-9a-f-]{36}\.png$/;

/** Baca isian "ttd" dari formulir. null bila kosong; { error } bila bukan PNG atau terlalu besar. */
export async function bacaTtdCoret(isian: FormDataEntryValue | null): Promise<Buffer | null | { error: string }> {
  if (!(isian instanceof File) || isian.size === 0) return null;
  if (isian.size > MAKS_TTD_CORET) return { error: "Gambar tanda tangan terlalu besar." };
  const buf = Buffer.from(await isian.arrayBuffer());
  if (!(buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47)) return { error: "Tanda tangan harus berupa gambar PNG." };
  return buf;
}

export async function simpanTtdCoret(buf: Buffer): Promise<string> {
  await mkdir(folderPermintaan(), { recursive: true });
  const nama = `ttd-${randomUUID()}.png`;
  await writeFile(join(folderPermintaan(), nama), buf);
  return nama;
}

export async function hapusTtdCoret(nama: string) {
  if (POLA.test(nama)) await unlink(join(folderPermintaan(), nama)).catch(() => {});
}

export async function muatTtdCoret(nama: string | null | undefined): Promise<Buffer | null> {
  if (!nama || !POLA.test(nama)) return null;
  try { return await readFile(join(folderPermintaan(), nama)); } catch { return null; }
}
