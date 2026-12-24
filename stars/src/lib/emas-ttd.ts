import { prisma } from "./prisma";
import { cukup } from "./peran";
import { ROLE_PJ_RUANGAN } from "./role-daftar";

/**
 * Siapa yang boleh menandatangani sebagai penanggung jawab ruangan: Admin, atau Penanggung Jawab Ruangan unit itu.
 * Selama unit belum punya Penanggung Jawab yang sudah memakai akunnya, pengguna ruangan unit itu boleh mewakili.
 */
export async function bolehTtdPj(u: { id?: string | null; peran: string } | null | undefined, unit: number | null) {
  if (!u) return false;
  if (cukup(u.peran, "Admin")) return true;
  const id = Number(u.id);
  if (u.peran !== "Viewer" || !Number.isInteger(id) || id <= 0) return false;
  const a = await prisma.pengguna.findUnique({ where: { id }, select: { role: true, unitKerjaId: true, aktif: true } });
  if (!a?.aktif) return false;
  if (a.unitKerjaId ? a.unitKerjaId !== unit : a.role !== null) return false; // peran baru tanpa unit (Pemantau) tidak menandatangani
  if (a.role === ROLE_PJ_RUANGAN) return true;
  if (a.role !== null && a.role !== "Pengguna Ruangan") return false;
  return !unit || !(await prisma.pengguna.count({ where: { role: ROLE_PJ_RUANGAN, unitKerjaId: unit, aktif: true, wajibGantiSandi: false } }));
}
