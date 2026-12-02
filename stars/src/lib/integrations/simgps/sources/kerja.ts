/** Bersama PREVENTIVE & INSPECTION (tabel HTML berkolom sama). */
import { z } from "zod";
import { bacaHtml, kol } from "../tabel";
import { normBarcode, parseSimgpsDate, teks } from "../normalize";
import { tStr, tTgl, validasi, ymd, type KodeSumber, type OpsiAmbil } from "./umum";

export const SkemaKerja = z.object({
  id: z.string().min(1, "Id kosong"), nama: tStr, label: tStr, serial: tStr, ruangan: tStr, gedung: tStr, tanggal: tTgl, petugas: tStr, status: tStr,
  deskripsi: tStr, barcodeRaw: tStr, barcodeNorm: tStr, merk: tStr, model: tStr, result: tStr,
});
export type BarisKerja = z.infer<typeof SkemaKerja>;

export function parseKerja(buf: Buffer, sumber: KodeSumber, selector: string) {
  return validasi(bacaHtml(buf.toString("utf8"), sumber, selector, ["Id", "Nama Alat", "Tanggal Pengerjaan"]), SkemaKerja, (r) => ({
    id: teks(kol(r, "Id")) ?? "", nama: teks(kol(r, "Nama Alat")), label: teks(kol(r, "No Label")), serial: teks(kol(r, "Nomor Seri")), ruangan: teks(kol(r, "Ruangan")),
    gedung: teks(kol(r, "Gedung")), tanggal: parseSimgpsDate(teks(kol(r, "Tanggal Pengerjaan"))?.split("\n")[0]), petugas: teks(kol(r, "Petugas")), status: teks(kol(r, "Status")),
    deskripsi: teks(kol(r, "Deskripsi")), barcodeRaw: teks(kol(r, "barcode")), barcodeNorm: normBarcode(kol(r, "barcode")), merk: teks(kol(r, "merk")), model: teks(kol(r, "model")), result: teks(kol(r, "result")),
  }));
}

/** Penuh: 2020-01-01 s.d. hari ini; harian: 60 hari terakhir. */
export const rentang = (o: OpsiAmbil) => ({ start_date: o.penuh ? "2020-01-01" : ymd(new Date(o.hariIni.getTime() - 60 * 86400000)), end_date: ymd(o.hariIni) });
