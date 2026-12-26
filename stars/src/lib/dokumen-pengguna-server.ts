/** Simpan, baca, dan hapus dokumen kepegawaian (UPLOAD_DIR/emas-dokumen). Server saja. */
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { z } from "zod";
import { prisma } from "./prisma";
import { BATAS_DOKUMEN, MAKS_DOKUMEN, jenisDokumen, urlDokumen, type Dokumen } from "./dokumen-pengguna";

export const folderDokumen = () => join(process.env.UPLOAD_DIR || join(process.cwd(), "uploads"), "emas-dokumen");
export const POLA_BERKAS = /^[0-9a-f-]{36}\.(pdf|jpg|png)$/;

/** Jenis berkas dibaca dari isinya (bukan dari nama atau tipe kiriman browser). */
export function kenaliBerkas(b: Uint8Array): { mime: string; ext: string } | null {
  if (b.length < 8) return null;
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) return { mime: "application/pdf", ext: "pdf" }; // %PDF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { mime: "image/png", ext: "png" };
  return null;
}

const teks = (maks: number) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ") : null), z.string().max(maks).nullable());
const skema = z.object({
  jenis: z.string().refine((v) => !!jenisDokumen(v), "Pilih jenis dokumen."),
  judul: teks(120),
  nomor: teks(80),
  berlakuSampai: z.preprocess((v) => (typeof v === "string" && v ? v : null), z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal berlaku tidak sah.").nullable()),
});

export const keDokumen = (d: { id: number; jenis: string; judul: string; nomor: string | null; berlakuSampai: string | null; mime: string; ukuran: number; createdAt: Date }): Dokumen =>
  ({ id: d.id, jenis: d.jenis, judul: d.judul, nomor: d.nomor, berlakuSampai: d.berlakuSampai, mime: d.mime, ukuran: d.ukuran, dibuat: d.createdAt.toISOString(), url: urlDokumen(d.id) });

export const daftarDokumen = async (penggunaId: number) =>
  (await prisma.dokumenPengguna.findMany({ where: { penggunaId }, orderBy: [{ jenis: "asc" }, { createdAt: "desc" }] })).map(keDokumen);

/** Tambah satu dokumen. Berkas ditulis dulu; bila basis data gagal, berkas dibuang lagi. */
export async function tambahDokumen(penggunaId: number, fd: FormData): Promise<{ error: string } | { judul: string }> {
  const p = skema.safeParse({ jenis: fd.get("jenis"), judul: fd.get("judul"), nomor: fd.get("nomor"), berlakuSampai: fd.get("berlakuSampai") });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Isian tidak valid." };
  const f = fd.get("berkas");
  if (!(f instanceof File) || !f.size) return { error: "Pilih berkas PDF, JPG, atau PNG." };
  if (f.size > BATAS_DOKUMEN) return { error: "Berkas lebih dari 5 MB. Perkecil dulu (scan 150 dpi biasanya cukup)." };
  if ((await prisma.dokumenPengguna.count({ where: { penggunaId } })) >= MAKS_DOKUMEN) return { error: `Paling banyak ${MAKS_DOKUMEN} dokumen per akun. Hapus yang lama dulu.` };
  const isi = new Uint8Array(await f.arrayBuffer());
  const jenis = kenaliBerkas(isi);
  if (!jenis) return { error: "Berkas bukan PDF, JPG, atau PNG." };
  const j = jenisDokumen(p.data.jenis)!;
  const judul = p.data.judul ?? j.label;
  const berkas = `${randomUUID()}.${jenis.ext}`;
  await mkdir(folderDokumen(), { recursive: true });
  await writeFile(join(folderDokumen(), berkas), isi, { mode: 0o600 });
  try {
    await prisma.dokumenPengguna.create({ data: { penggunaId, jenis: j.kode, judul, nomor: p.data.nomor, berlakuSampai: j.berlaku ? p.data.berlakuSampai : null, berkas, mime: jenis.mime, ukuran: isi.length } });
  } catch (e) { await unlink(join(folderDokumen(), berkas)).catch(() => {}); throw e; }
  return { judul };
}

/** Hapus dokumen. pemilik = batasi ke akun itu (dipakai pemilik akun); null = Super Admin. */
export async function hapusDokumen(id: number, pemilik: number | null) {
  const d = Number.isInteger(id) ? await prisma.dokumenPengguna.findUnique({ where: { id } }) : null;
  if (!d || (pemilik !== null && d.penggunaId !== pemilik)) return null;
  await prisma.dokumenPengguna.delete({ where: { id } });
  if (POLA_BERKAS.test(d.berkas)) await unlink(join(folderDokumen(), d.berkas)).catch(() => {});
  return d;
}
