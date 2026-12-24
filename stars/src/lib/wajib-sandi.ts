import { cache } from "react";
import { prisma } from "./prisma";

export const HALAMAN_GANTI_SANDI = "/imms/ganti-sandi";
/** Benar bila akun masih memakai sandi buatan admin dan harus menggantinya dulu (sekali baca per permintaan). */
export const wajibGantiSandi = cache(async (userId: string | null | undefined) => {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return false; // Tamu/Dosen
  return Boolean((await prisma.pengguna.findUnique({ where: { id }, select: { wajibGantiSandi: true } }))?.wajibGantiSandi);
});
