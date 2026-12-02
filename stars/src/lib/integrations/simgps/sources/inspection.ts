/** INSPECTION (/inspection?start_date=…&end_date=…, tabel pertama). */
import { parseKerja, rentang, type BarisKerja } from "./kerja";
import type { DefSumber } from "./umum";

export const INSPECTION: DefSumber<BarisKerja> = {
  kode: "INSPECTION", ekstensi: "html",
  ambil: (c, o) => c.get("/inspection", rentang(o)),
  parse: (b) => parseKerja(b, "INSPECTION", "table"),
};
