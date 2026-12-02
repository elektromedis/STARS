/** COMPLAIN & CONDITION: judul kolom dibaca dari halaman (tidak diasumsikan). Kunci = kolom Id/No bila ada, selain itu sidik isi baris. */
import { createHash } from "node:crypto";
import { z } from "zod";
import { bacaHtml, kol, type Baris } from "../tabel";
import { normBarcode, parseSimgpsDate, teks } from "../normalize";
import { tStr, tTgl, validasi, type KodeSumber } from "./umum";

export const SkemaBebas = z.object({
  id: z.string().min(1), barcodeRaw: tStr, barcodeNorm: tStr, nama: tStr, tanggal: tTgl, status: tStr, ringkas: tStr,
  kolom: z.record(z.string(), z.string().nullable()),
});
export type BarisBebas = z.infer<typeof SkemaBebas>;

const cari = (r: Baris, pola: RegExp) => { for (const [k, v] of Object.entries(r)) if (!k.startsWith("__") && pola.test(k) && teks(v)) return v; return null; };

export function parseBebas(buf: Buffer, sumber: KodeSumber, selector: string) {
  return validasi(bacaHtml(buf.toString("utf8"), sumber, selector, []), SkemaBebas, (r) => {
    const kolom: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(r)) if (!k.startsWith("__") && k !== "action" && k !== "aksi") kolom[k] = teks(v);
    const idAsli = teks(kol(r, "Id", "ID"));
    const id = idAsli ?? createHash("sha1").update(JSON.stringify(Object.entries(kolom).filter(([k]) => !/^(no|#)$/.test(k)))).digest("hex").slice(0, 20);
    const tgl = cari(r, /tanggal|date|waktu/);
    return {
      id, barcodeRaw: teks(kol(r, "barcode", "Barcode")), barcodeNorm: normBarcode(kol(r, "barcode", "Barcode")), nama: teks(kol(r, "Nama Alat", "Nama", "Alat")),
      tanggal: parseSimgpsDate(teks(tgl)?.split("\n")[0]), status: teks(cari(r, /^status|kondisi/)), ringkas: teks(cari(r, /keluhan|deskripsi|keterangan|catatan|kondisi|komplain|complain/))?.slice(0, 500) ?? null,
      kolom,
    };
  });
}
