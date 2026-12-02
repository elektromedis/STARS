/** PREVENTIVE (/maintenance?start_date=…&end_date=…, tabel #maintenance). Tanpa parameter tanggal hasilnya 0 baris. */
import { parseKerja, rentang, type BarisKerja } from "./kerja";
import type { DefSumber } from "./umum";

export const PREVENTIVE: DefSumber<BarisKerja> = {
  kode: "PREVENTIVE", ekstensi: "html",
  ambil: (c, o) => c.get("/maintenance", rentang(o)),
  parse: (b) => parseKerja(b, "PREVENTIVE", "table#maintenance"),
};
