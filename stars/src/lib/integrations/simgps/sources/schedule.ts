/** SCHEDULE (/maintenance/schedule/export) — tanpa kolom ID; kunci = barcode + tipe + tanggal rencana. */
import { z } from "zod";
import { bacaXlsx, kol } from "../tabel";
import { normBarcode, parseSimgpsDate, teks } from "../normalize";
import { tStr, validasi, ymd, type DefSumber } from "./umum";

export const SkemaJadwal = z.object({
  id: z.string().min(1), nama: tStr, tipePenjadwalan: tStr, merk: tStr, tipe: tStr, serial: tStr, barcodeRaw: tStr, barcodeNorm: z.string().min(1, "Barcode kosong"),
  ruangan: tStr, gedung: tStr, tanggal: z.date({ message: "Tanggal Perencanaan tidak terbaca" }), status: tStr,
});
export type BarisJadwal = z.infer<typeof SkemaJadwal>;

export function parseJadwal(buf: Buffer) {
  return validasi(bacaXlsx(buf, "SCHEDULE", ["Nama Alat", "Barcode", "Tanggal Perencanaan"]), SkemaJadwal, (r) => {
    const bc = normBarcode(kol(r, "Barcode")), tgl = parseSimgpsDate(kol(r, "Tanggal Perencanaan")), tp = teks(kol(r, "Tipe Penjadwalan"));
    return {
      id: `${bc ?? "?"}|${(tp ?? "").toUpperCase()}|${tgl ? ymd(tgl) : "?"}`, nama: teks(kol(r, "Nama Alat")), tipePenjadwalan: tp, merk: teks(kol(r, "Merk")), tipe: teks(kol(r, "Tipe")),
      serial: teks(kol(r, "Nomor Serial")), barcodeRaw: teks(kol(r, "Barcode")), barcodeNorm: bc ?? "", ruangan: teks(kol(r, "Ruangan")), gedung: teks(kol(r, "Gedung")),
      tanggal: tgl, status: teks(kol(r, "Status")),
    };
  });
}

export const SCHEDULE: DefSumber<BarisJadwal> = { kode: "SCHEDULE", ekstensi: "xlsx", ambil: (c) => c.get("/maintenance/schedule/export"), parse: parseJadwal };
