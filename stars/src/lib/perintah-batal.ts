/**
 * Pembatalan perintah kerja (WO), dipakai EMAS dan STARS.
 * Usulan pada WO batal tidak ditolak dan tidak dihapus: status aslinya tetap tersimpan, tetapi tidak lagi menunggu keputusan.
 * Karena dihitung dari status WO, WO yang dibatalkan sebelum aturan ini ada ikut benar tanpa mengubah data.
 */
import type { Prisma } from "@prisma/client";
import { fmtMenit } from "./imms-hitung";
import { prisma } from "./prisma";

type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

/** Usulan yang benar-benar menunggu pimpinan. */
export const USULAN_MENUNGGU = { usulanStatus: "Diajukan", status: { not: "Batal" } } satisfies Prisma.PerintahKerjaWhereInput;
/** Laporan yang perintah kerjanya dibatalkan. Status laporannya sendiri tetap "Diproses" (sama dengan yang dibaca Lacak). */
export const LAPORAN_BATAL = { status: { notIn: ["Selesai", "Ditolak"] }, perintah: { is: { status: "Batal" } } } satisfies Prisma.PermintaanKerjaWhereInput;

/** Status usulan untuk ditampilkan. Usulan yang belum diputuskan saat WO dibatalkan = "Dibatalkan", bukan "Ditolak". */
export const statusUsulan = (w: { status: string; usulanStatus: string | null }) => (w.status === "Batal" && w.usulanStatus === "Diajukan" ? "Dibatalkan" : w.usulanStatus);
/** Status laporan untuk ditampilkan. */
export const statusLaporan = (l: { status: string; perintah?: { status: string } | null }) => (l.perintah?.status === "Batal" && !["Selesai", "Ditolak"].includes(l.status) ? "Dibatalkan" : l.status);

/** WO batal di luar semua indikator (bahanIndikator di imms.ts), jadi lamanya tidak ditampilkan sebagai angka. */
export const TIDAK_DIHITUNG = "Tidak dihitung (batal)";
/** Downtime satu perbaikan untuk ditampilkan: sejak laporan masuk sampai selesai, atau sampai sekarang bila belum selesai. */
export function teksDowntime(w: { status: string; tanggalSelesai: Date | null }, lapor: Date, kini = new Date()): string {
  if (w.status === "Batal") return TIDAK_DIHITUNG;
  return `${fmtMenit(((w.tanggalSelesai ?? kini).getTime() - lapor.getTime()) / 60_000)}${w.tanggalSelesai ? "" : " (masih berjalan)"}`;
}

/**
 * Kembalikan alat ke "Beroperasi" sesudah WO-nya dibatalkan atau dihapus. Hanya bila alasannya berasal dari perbaikan itu, tidak ada
 * perbaikan lain yang masih terbuka, dan kondisi alat tidak rusak berat. Pemeliharaan dan inspeksi terjadwal tidak menahan alat.
 */
export async function pulihkanAlat(tx: Tx, wo: { jenis: string; alatId: number | null; analisis: string | null }): Promise<boolean> {
  if (!wo.alatId || wo.jenis !== "Korektif") return false;
  if (await tx.perintahKerja.count({ where: { alatId: wo.alatId, jenis: "Korektif", status: { in: ["Terbuka", "Dikerjakan"] } } })) return false;
  // "Menunggu suku cadang" ditulis saat analisis disimpan; tanpa analisis, alasan itu diisi orang untuk hal lain.
  const alasan = ["Dalam perbaikan", ...(wo.analisis ? ["Menunggu suku cadang"] : [])];
  const { count } = await tx.alat.updateMany({ where: { id: wo.alatId, statusOperasi: "Tidak beroperasi", alasanTidakOperasi: { in: alasan }, kondisi: { notIn: ["Rusak Berat", "Afkir"] } }, data: { statusOperasi: "Beroperasi", alasanTidakOperasi: null } });
  return count > 0;
}

/** Batalkan WO yang belum ditutup. `alat` = status operasi alat sesudahnya; null bila WO tanpa alat. */
export async function batalkanWo(id: number, alasan: string): Promise<{ nomor: string; pulih: boolean; alat: string | null } | { error: string }> {
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.perintahKerja.updateMany({ where: { id, status: { in: ["Terbuka", "Dikerjakan"] } }, data: { status: "Batal", tindakan: alasan || "Dibatalkan" } });
    if (!count) return { error: "Perintah kerja sudah ditutup" };
    const wo = await tx.perintahKerja.findUniqueOrThrow({ where: { id }, select: { nomor: true, jenis: true, alatId: true, analisis: true } });
    const pulih = await pulihkanAlat(tx, wo);
    const alat = wo.alatId ? await tx.alat.findUnique({ where: { id: wo.alatId }, select: { statusOperasi: true } }) : null;
    return { nomor: wo.nomor, pulih, alat: alat?.statusOperasi ?? null };
  });
}
