/** COMPLAIN (/complain, tabel #device). */
import { parseBebas, type BarisBebas } from "./umum-html";
import type { DefSumber } from "./umum";

export const COMPLAIN: DefSumber<BarisBebas> = { kode: "COMPLAIN", ekstensi: "html", ambil: (c) => c.get("/complain"), parse: (b) => parseBebas(b, "COMPLAIN", "table#device") };
