import { cache } from "react";
import { join } from "node:path";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import { bersihkanCms, CMS_BAWAAN, KUKI_LIHAT_VERSI, KUNCI_CMS, VERSI_TAMPILAN, type EmasCms } from "./emas-cms";

export const folderCms = () => join(process.env.UPLOAD_DIR || join(process.cwd(), "uploads"), "emas-cms");

/** Baca CMS EMAS (sekali per permintaan). Gagal baca / belum pernah disimpan → bawaan. */
export const bacaCms = cache(async (): Promise<EmasCms> => {
  try {
    const r = await prisma.pengaturan.findUnique({ where: { kunci: KUNCI_CMS } });
    return r ? bersihkanCms(JSON.parse(r.nilai)) : CMS_BAWAAN;
  } catch { return CMS_BAWAAN; }
});

/** Versi tampilan untuk permintaan ini: yang dicoba di perangkat ini ("Lihat dulu"), atau yang dipilih di CMS Tampilan. */
export const versiTampil = cache(async () => {
  const dipakai = (await bacaCms()).tampilan.versi, coba = (await cookies()).get(KUKI_LIHAT_VERSI)?.value;
  const versi = VERSI_TAMPILAN.find((v) => v.kode === coba)?.kode ?? dipakai;
  return { versi, dicoba: versi !== dipakai };
});

/** Simpan CMS (selalu lewat pembersih). Baca langsung dari DB, bukan cache, agar daftar media tidak tertimpa. */
export async function simpanCms(ubah: (lama: EmasCms) => EmasCms, oleh: string) {
  const r = await prisma.pengaturan.findUnique({ where: { kunci: KUNCI_CMS } }).catch(() => null);
  let lama = CMS_BAWAAN;
  try { if (r) lama = bersihkanCms(JSON.parse(r.nilai)); } catch { /* data rusak → bawaan */ }
  const baru = bersihkanCms(ubah(lama));
  const nilai = JSON.stringify(baru);
  await prisma.pengaturan.upsert({ where: { kunci: KUNCI_CMS }, create: { kunci: KUNCI_CMS, nilai, diubahOleh: oleh }, update: { nilai, diubahOleh: oleh } });
  return baru;
}

/** Kenali jenis berkas dari isinya (bukan dari nama/ekstensi). */
export function jenisDariIsi(b: Uint8Array): { ext: "jpg" | "png" | "webp" | "mp4" | "webm"; jenis: "foto" | "video" } | null {
  const sama = (off: number, t: number[]) => t.every((x, i) => b[off + i] === x);
  if (sama(0, [0xff, 0xd8, 0xff])) return { ext: "jpg", jenis: "foto" };
  if (sama(0, [0x89, 0x50, 0x4e, 0x47])) return { ext: "png", jenis: "foto" };
  if (sama(0, [0x52, 0x49, 0x46, 0x46]) && sama(8, [0x57, 0x45, 0x42, 0x50])) return { ext: "webp", jenis: "foto" };
  if (sama(4, [0x66, 0x74, 0x79, 0x70])) return { ext: "mp4", jenis: "video" }; // "ftyp": MP4/MOV (H.264/H.265)
  if (sama(0, [0x1a, 0x45, 0xdf, 0xa3])) return { ext: "webm", jenis: "video" };
  return null;
}
