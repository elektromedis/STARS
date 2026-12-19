/** COMPLAIN & CONDITION: judul kolom dibaca dari halaman (tidak diasumsikan). Kunci = kolom Id/No bila ada, selain itu sidik isi baris.
 *  Format asli (dicek dari data 3 Des 2026):
 *   - /complain : Id, User, Ruangan, Tanggal Tiket, Status, Durasi Respon, Nama Alat, Status Respon, No. HP Pelapor, No. HP Teknisi (TANPA barcode)
 *   - /condition: Id Inventory, Barcode, Nama Alat, Tanggal Kejadian, Status Alat, Lembar Kerja
 *  Ringkasan diambil dari kolom keluhan/deskripsi bila ada; bila tidak, disusun dari kolom lain (nomor HP tidak ikut). */
import { createHash } from "node:crypto";
import { z } from "zod";
import { bacaHtml, kol, type Baris } from "../tabel";
import { normBarcode, parseSimgpsDate, teks } from "../normalize";
import { tStr, tTgl, validasi, type KodeSumber } from "./umum";

export const SkemaBebas = z.object({
  id: z.string().min(1), barcodeRaw: tStr, barcodeNorm: tStr, nama: tStr, tanggal: tTgl, status: tStr, ringkas: tStr,
  inventoryId: tStr.optional(), ruangan: tStr.optional(),
  kolom: z.record(z.string(), z.string().nullable()),
});
export type BarisBebas = z.infer<typeof SkemaBebas>;

/** Kolom pertama (urutan halaman) yang judulnya cocok pola dan isinya tidak kosong → [judul, isi]. */
const cari = (r: Baris, pola: RegExp): [string, string] | null => {
  for (const [k, v] of Object.entries(r)) { const t = teks(v); if (!k.startsWith("__") && pola.test(k) && t) return [k, t]; }
  return null;
};
/** Kolom yang tidak ikut ringkasan susunan: identitas, tanggal, status yang sudah dipakai, kontak pribadi. */
const BUKAN_RINGKAS = /^(id|no|#)$|^id |^no\.? ?(hp|telp)|barcode|^nama( alat)?$|^alat$|tanggal|date|waktu|hp|telp|phone|whatsapp|wa$|e-?mail/;
const LABEL: Record<string, string> = { user: "Pelapor" };
const kapital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function parseBebas(buf: Buffer, sumber: KodeSumber, selector: string) {
  return validasi(bacaHtml(buf.toString("utf8"), sumber, selector, []), SkemaBebas, (r) => {
    const kolom: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(r)) if (!k.startsWith("__") && k !== "action" && k !== "aksi") kolom[k] = teks(v);
    const idAsli = teks(kol(r, "Id", "ID"));
    const id = idAsli ?? createHash("sha1").update(JSON.stringify(Object.entries(kolom).filter(([k]) => !/^(no|#)$/.test(k)))).digest("hex").slice(0, 20);
    const tgl = cari(r, /tanggal|date|waktu/);
    const st = cari(r, /^status|kondisi/);
    const keluhan = cari(r, /keluhan|deskripsi|keterangan|catatan|kondisi|komplain|complain/);
    const susun = Object.entries(kolom)
      .filter(([k, v]) => v && v !== "-" && k !== st?.[0] && !BUKAN_RINGKAS.test(k))
      .map(([k, v]) => `${LABEL[k] ?? kapital(k)}: ${v}`).join(" · ");
    return {
      id, barcodeRaw: teks(kol(r, "barcode", "Barcode")), barcodeNorm: normBarcode(kol(r, "barcode", "Barcode")), nama: teks(kol(r, "Nama Alat", "Nama", "Alat")),
      tanggal: parseSimgpsDate(tgl?.[1].split("\n")[0]), status: st?.[1] ?? null,
      ringkas: (keluhan && keluhan[0] !== st?.[0] ? keluhan[1] : susun || null)?.slice(0, 500) ?? null,
      inventoryId: teks(kol(r, "Id Inventory", "Inventory Id", "Id Inventaris")), ruangan: teks(kol(r, "Ruangan", "Ruang", "Lokasi")),
      kolom,
    };
  });
}
