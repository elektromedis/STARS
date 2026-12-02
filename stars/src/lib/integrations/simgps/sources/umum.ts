/** Bagian bersama definisi sumber SIMGPS. */
import { z } from "zod";
import type { SumberSimgps, Unduhan } from "../client";
import type { Baris } from "../tabel";

export type KodeSumber = "INVENTORY" | "INVENTORY_REKAP" | "CALIBRATION_RAW" | "CALIBRATION_HISTORY" | "SCHEDULE" | "PREVENTIVE" | "INSPECTION" | "COMPLAIN" | "CONDITION";
export type OpsiAmbil = { penuh: boolean; hariIni: Date };

export type HasilParse<T> = { baris: T[]; galat: { baris: number; pesan: string }[] };

export interface DefSumber<T> {
  kode: KodeSumber;
  ekstensi: "xlsx" | "html";
  ambil(c: SumberSimgps, o: OpsiAmbil): Promise<Unduhan>;
  parse(buf: Buffer): HasilParse<T>;
}

export const tStr = z.string().nullable();
export const tTgl = z.date().nullable();

/** Validasi tiap baris dengan Zod; baris tidak valid dicatat, bukan menggagalkan seluruh sumber. */
export function validasi<T>(rows: Baris[], skema: z.ZodType<T>, ubah: (r: Baris) => unknown): HasilParse<T> {
  const baris: T[] = [], galat: { baris: number; pesan: string }[] = [];
  for (const r of rows) {
    const p = skema.safeParse(ubah(r));
    if (p.success) baris.push(p.data);
    else galat.push({ baris: r.__baris, pesan: [...new Set(p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`))].join("; ") });
  }
  return { baris, galat };
}

/** YYYY-MM-DD dalam WIB. */
export const ymd = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
