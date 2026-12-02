/** CONDITION (/condition, tabel #record). */
import { parseBebas, type BarisBebas } from "./umum-html";
import type { DefSumber } from "./umum";

export const CONDITION: DefSumber<BarisBebas> = { kode: "CONDITION", ekstensi: "html", ambil: (c) => c.get("/condition"), parse: (b) => parseBebas(b, "CONDITION", "table#record") };
