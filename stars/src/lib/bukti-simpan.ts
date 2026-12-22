/** Simpan & periksa bukti foto/video/dokumen (UPLOAD_DIR/bukti). Server saja. */
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { prisma } from "./prisma";
import { EKSTENSI_BUKTI, MAKS_BERKAS_BUKTI, MAKS_BUKTI, MIME_BUKTI, ekstensi, jenisBukti, ukuranBerkas, type JenisBukti } from "./bukti";

export const folderBukti = () => join(process.env.UPLOAD_DIR || join(process.cwd(), "uploads"), "bukti");

const awal = (buf: Buffer, b: number[]) => b.every((x, i) => buf[i] === x);

/** Kenali isi berkas (bukan dari nama) → ekstensi simpan. */
function periksaIsi(buf: Buffer, jenis: JenisBukti, ext: string): string | null {
  if (jenis === "foto") {
    if (awal(buf, [0xff, 0xd8, 0xff])) return "jpg";
    if (awal(buf, [0x89, 0x50, 0x4e, 0x47])) return "png";
    if (buf.subarray(0, 4).toString("latin1") === "RIFF" && buf.subarray(8, 12).toString("latin1") === "WEBP") return "webp";
    return null;
  }
  if (jenis === "video") {
    if (buf.subarray(4, 8).toString("latin1") === "ftyp") return buf.subarray(8, 12).toString("latin1") === "qt  " ? "mov" : "mp4";
    if (awal(buf, [0x1a, 0x45, 0xdf, 0xa3])) return "webm";
    return null;
  }
  if (ext === "pdf") return awal(buf, [0x25, 0x50, 0x44, 0x46]) ? "pdf" : null;
  if (["docx", "xlsx", "pptx"].includes(ext)) return awal(buf, [0x50, 0x4b, 0x03, 0x04]) ? ext : null;
  if (["doc", "xls", "ppt"].includes(ext)) return awal(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) ? ext : null;
  if (ext === "txt" || ext === "csv") return buf.subarray(0, 8192).includes(0) ? null : ext;
  return null;
}

export type BuktiSiap = { jenis: JenisBukti; buf: Buffer; ext: string; nama: string; ukuran: number };
type Gagal = { error: string };

/** Ambil & periksa semua berkas "bukti" dari FormData. */
export async function bacaBukti(fd: FormData, kunci = "bukti"): Promise<BuktiSiap[] | Gagal> {
  const berkas = fd.getAll(kunci).filter((f): f is File => f instanceof File && f.size > 0);
  if (berkas.length > MAKS_BERKAS_BUKTI) return { error: `Paling banyak ${MAKS_BERKAS_BUKTI} berkas sekali kirim.` };
  const hasil: BuktiSiap[] = [];
  for (const f of berkas) {
    const nama = (f.name || "berkas").slice(0, 200);
    const jenis = jenisBukti(nama, f.type);
    if (!jenis) return { error: `${nama}: format tidak didukung. Gunakan foto, video, atau dokumen PDF/Word/Excel/PowerPoint/TXT/CSV.` };
    if (f.size > MAKS_BUKTI[jenis]) return { error: `${nama} (${ukuranBerkas(f.size)}) melebihi batas ${jenis} ${ukuranBerkas(MAKS_BUKTI[jenis])}.` };
    const buf = Buffer.from(await f.arrayBuffer());
    const e = ekstensi(nama);
    const ext = periksaIsi(buf, jenis, EKSTENSI_BUKTI.dokumen.includes(e) ? e : e === "jpeg" ? "jpg" : e);
    if (!ext) return { error: `${nama}: isi berkas tidak cocok dengan formatnya.` };
    hasil.push({ jenis, buf, ext, nama, ukuran: f.size });
  }
  return hasil;
}

/** Tulis berkas & catat di LampiranBukti. Berkas yang sudah tertulis dihapus lagi bila gagal. */
export async function simpanBukti(daftar: BuktiSiap[], induk: { permintaanId?: number; perintahId?: number }, oleh: string | null, keterangan?: string | null) {
  if (!daftar.length) return 0;
  await mkdir(folderBukti(), { recursive: true });
  const tertulis: string[] = [];
  try {
    for (const b of daftar) {
      const berkas = `${randomUUID()}.${b.ext}`;
      await writeFile(join(folderBukti(), berkas), b.buf);
      tertulis.push(berkas);
      await prisma.lampiranBukti.create({ data: {
        ...induk, jenis: b.jenis, namaBerkas: b.nama, berkas, tipe: MIME_BUKTI[b.ext] ?? "application/octet-stream", ukuran: b.ukuran,
        keterangan: keterangan?.slice(0, 300) || null, diunggahOleh: oleh,
      } });
    }
    return tertulis.length;
  } catch (err) {
    await Promise.all(tertulis.map((n) => unlink(join(folderBukti(), n)).catch(() => {})));
    await prisma.lampiranBukti.deleteMany({ where: { berkas: { in: tertulis } } }).catch(() => {});
    throw err;
  }
}

export async function hapusBerkasBukti(berkas: string) {
  await unlink(join(folderBukti(), berkas)).catch(() => {});
}
