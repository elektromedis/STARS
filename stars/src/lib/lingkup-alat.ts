/**
 * Lingkup data alat: target pemeliharaan elektromedis RSUD Cipayung hanya alat elektromedik
 * (kategori inventaris "Alat Elektromedik Non Radiasi" & "Alat Elektromedik Radiasi").
 * Bawaan = "elektromedik": beranda, pemeliharaan, kalibrasi & inventaris EMAS hanya menampilkan alat itu.
 * Data non-elektromedik tetap tersimpan & tetap bisa dilihat di Inventarisasi Alat (filter "Semua kategori").
 * Admin dapat mengganti lingkup ke "semua" di Inventarisasi Alat (disimpan di tabel Pengaturan).
 */
import type { Prisma } from "@prisma/client";
import { bacaPengaturan } from "./pengaturan";
import { KATEGORI_ELEKTROMEDIK } from "./kategori-inventaris";

export const KUNCI_LINGKUP = "lingkup_alat";
export const LINGKUP_ALAT = ["elektromedik", "semua"] as const;
export type Lingkup = (typeof LINGKUP_ALAT)[number];

export const WHERE_ELEKTROMEDIK: Prisma.AlatWhereInput = { kategoriInventaris: { in: KATEGORI_ELEKTROMEDIK } };

export async function lingkupAlat(): Promise<Lingkup> {
  return (await bacaPengaturan(KUNCI_LINGKUP)) === "semua" ? "semua" : "elektromedik";
}

/** Klausa `where` untuk model Alat sesuai lingkup (kosong bila "semua"). */
export const whereLingkupDari = (l: Lingkup): Prisma.AlatWhereInput => (l === "semua" ? {} : WHERE_ELEKTROMEDIK);
export async function whereLingkup(): Promise<Prisma.AlatWhereInput> {
  return whereLingkupDari(await lingkupAlat());
}

/**
 * Untuk model yang alatnya opsional (laporan kerusakan, perintah kerja): data tanpa alat terdaftar tetap tampil,
 * data dengan alat ikut lingkup. Kosong bila lingkup "semua".
 */
export async function whereViaAlatOpsional(): Promise<{ AND?: Array<Record<string, unknown>> }> {
  const lk = await whereLingkup();
  return Object.keys(lk).length ? { AND: [{ OR: [{ alatId: null }, { alat: lk }] }] } : {};
}
