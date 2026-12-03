/**
 * Alat "Ganda (double)": nomor seri yang sama dipakai lebih dari satu alat.
 * Nomor seri disamakan dulu (huruf besar, tanpa spasi/tanda baca), jadi "SN 123-A" = "sn123a".
 * Nilai kosong/pengganti (-, N/A, TIDAK ADA, 0, …) dan yang < 3 karakter tidak dihitung.
 * Hanya penanda — tidak menghapus atau menggabungkan data; keputusan tetap di pengguna.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export const LABEL_GANDA = "Ganda (double)";

export function kunciSeri(v: string | null | undefined): string | null {
  const s = (v ?? "").trim();
  if (!s || /^(-+|N\/?A|TIDAK ADA|TIDAK DIKETAHUI|NONE|NULL|NO SN|TANPA SN|0+)$/i.test(s)) return null;
  const n = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return n.length >= 3 && !/^0+$/.test(n) ? n : null;
}

/** Kelompokkan nomor seri ganda. Murni (mudah diuji). */
export function kelompokGanda<T extends { id: number; nomorSeri: string | null }>(alat: T[]): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const a of alat) { const k = kunciSeri(a.nomorSeri); if (k) (m.get(k) ?? m.set(k, []).get(k)!).push(a); }
  for (const [k, v] of m) if (v.length < 2) m.delete(k);
  return m;
}

/** id alat → jumlah alat ber-nomor seri sama (hanya yang ganda). Cakupan opsional (mis. unit kerja). */
export async function petaGanda(where: Prisma.AlatWhereInput = {}): Promise<Map<number, number>> {
  const alat = await prisma.alat.findMany({ where: { ...where, nomorSeri: { not: null } }, select: { id: true, nomorSeri: true } });
  const out = new Map<number, number>();
  for (const g of kelompokGanda(alat).values()) for (const a of g) out.set(a.id, g.length);
  return out;
}

/** Alat lain dengan nomor seri sama dengan alat ini. */
export async function kembaranSeri(id: number, nomorSeri: string | null) {
  const k = kunciSeri(nomorSeri);
  if (!k) return [];
  const calon = await prisma.alat.findMany({
    where: { id: { not: id }, nomorSeri: { not: null } },
    select: { id: true, kode: true, nama: true, merek: true, model: true, nomorSeri: true, aktif: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } },
  });
  return calon.filter((a) => kunciSeri(a.nomorSeri) === k);
}
