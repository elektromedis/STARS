import { cache } from "react";
import { prisma } from "./prisma";
import { ROLE_DOSEN_TAMU } from "./role-daftar";

export const HALAMAN_GANTI_SANDI = "/imms/ganti-sandi";
/** Benar bila akun masih memakai sandi buatan admin dan harus menggantinya dulu (sekali baca per permintaan). */
export const wajibGantiSandi = cache(async (userId: string | null | undefined) => {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return false; // Tamu/Dosen
  const u = await prisma.pengguna.findUnique({ where: { id }, select: { wajibGantiSandi: true, role: true } });
  return Boolean(u?.wajibGantiSandi) && u?.role !== ROLE_DOSEN_TAMU; // akun tamu dipakai bergantian: tidak menggantinya
});
