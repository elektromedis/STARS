/** INVENTORY (/inventory/export) dan CALIBRATION_HISTORY (/inventory/export-riwayat-kalibrasi) — format kolom sama. */
import { z } from "zod";
import { bacaXlsx, kol } from "../tabel";
import { normBarcode, parseSimgpsDate, teks } from "../normalize";
import { tStr, tTgl, validasi, type DefSumber, type KodeSumber } from "./umum";

export const SkemaInventori = z.object({
  id: z.string().min(1, "ID kosong"), label: tStr, barcodeRaw: tStr, barcodeNorm: tStr, nama: z.string().min(1, "Nama Alat kosong"),
  nomenclatureId: tStr, merk: tStr, tipe: tStr, serial: tStr, ruangan: tStr, gedung: tStr, lantai: tStr,
  tglKalibrasi: tTgl, tglExpiredKalibrasi: tTgl, hasilKalibrasi: tStr, tglKejadian: tTgl, kondisi: tStr, keterangan: tStr,
  createdAt: tTgl, jenis: tStr, statusKemampuan: tStr,
});
export type BarisInventori = z.infer<typeof SkemaInventori>;

const WAJIB = ["ID", "Barcode", "Nama Alat", "Ruangan"];

export function parseInventori(buf: Buffer, sumber: KodeSumber = "INVENTORY") {
  return validasi(bacaXlsx(buf, sumber, WAJIB), SkemaInventori, (r) => ({
    id: teks(kol(r, "ID"))?.replace(/\.0$/, "") ?? "", label: teks(kol(r, "No Label")), barcodeRaw: teks(kol(r, "Barcode")), barcodeNorm: normBarcode(kol(r, "Barcode")),
    nama: teks(kol(r, "Nama Alat")) ?? "", nomenclatureId: teks(kol(r, "Nomenclature ID")), merk: teks(kol(r, "Merk")), tipe: teks(kol(r, "Tipe")),
    serial: teks(kol(r, "Serial Number")), ruangan: teks(kol(r, "Ruangan")), gedung: teks(kol(r, "Gedung")), lantai: teks(kol(r, "Lantai")),
    tglKalibrasi: parseSimgpsDate(kol(r, "Tanggal Kalibrasi")), tglExpiredKalibrasi: parseSimgpsDate(kol(r, "Tanggal Expired Kalibrasi")),
    hasilKalibrasi: teks(kol(r, "Hasil Kalibrasi")), tglKejadian: parseSimgpsDate(kol(r, "Tanggal Kejadian")), kondisi: teks(kol(r, "Kondisi")),
    keterangan: teks(kol(r, "Keterangan")), createdAt: parseSimgpsDate(kol(r, "Created At")), jenis: teks(kol(r, "Jenis")), statusKemampuan: teks(kol(r, "Status Data Kemampuan")),
  }));
}

export const INVENTORY: DefSumber<BarisInventori> = {
  kode: "INVENTORY", ekstensi: "xlsx",
  ambil: (c) => c.get("/inventory/export"),
  parse: (b) => parseInventori(b, "INVENTORY"),
};

export const CALIBRATION_HISTORY: DefSumber<BarisInventori> = {
  kode: "CALIBRATION_HISTORY", ekstensi: "xlsx",
  ambil: (c) => c.get("/inventory/export-riwayat-kalibrasi"),
  parse: (b) => parseInventori(b, "CALIBRATION_HISTORY"),
};
