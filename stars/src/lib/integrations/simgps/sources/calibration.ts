/** CALIBRATION_RAW (/record/export/raw) — riwayat kalibrasi mentah; `inventory_id` → kolom ID INVENTORY. */
import { z } from "zod";
import { bacaXlsx, kol } from "../tabel";
import { normBarcode, parseSimgpsDate, teks } from "../normalize";
import { tStr, tTgl, validasi, type DefSumber } from "./umum";

export const SkemaKalibrasi = z.object({
  id: z.string().min(1, "id kosong"), calDate: z.date({ message: "cal_date tidak terbaca" }), label: tStr, status: tStr, vendor: tStr, certificate: tStr, report: tStr, result: tStr,
  inventoryId: tStr, barcodeRaw: tStr, barcodeNorm: tStr, petugas: tStr, gedung: tStr, updatedAt: tTgl,
});
export type BarisKalibrasi = z.infer<typeof SkemaKalibrasi>;

export function parseKalibrasi(buf: Buffer) {
  return validasi(bacaXlsx(buf, "CALIBRATION_RAW", ["id", "cal_date", "inventory_id"]), SkemaKalibrasi, (r) => ({
    id: teks(kol(r, "id"))?.replace(/\.0$/, "") ?? "", calDate: parseSimgpsDate(kol(r, "cal_date")), label: teks(kol(r, "label")), status: teks(kol(r, "calibration_status")),
    vendor: teks(kol(r, "vendor")), certificate: teks(kol(r, "certificate")), report: teks(kol(r, "report")), result: teks(kol(r, "result")),
    inventoryId: teks(kol(r, "inventory_id"))?.replace(/\.0$/, "") ?? null, barcodeRaw: teks(kol(r, "barcode")), barcodeNorm: normBarcode(kol(r, "barcode")),
    petugas: teks(kol(r, "petugas_alat")), gedung: teks(kol(r, "gedung")), updatedAt: parseSimgpsDate(kol(r, "updated_at")),
  }));
}

export const CALIBRATION_RAW: DefSumber<BarisKalibrasi> = { kode: "CALIBRATION_RAW", ekstensi: "xlsx", ambil: (c) => c.get("/record/export/raw"), parse: parseKalibrasi };
