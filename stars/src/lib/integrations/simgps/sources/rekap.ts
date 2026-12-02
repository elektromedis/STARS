/** INVENTORY_REKAP (/inventory/export-rekap-semua) — 2 sheet, judul sama; tanpa kolom ID (ditautkan lewat barcode). */
import { z } from "zod";
import { bacaXlsx, kol } from "../tabel";
import { normBarcode, parseSimgpsDate, teks } from "../normalize";
import { tStr, tTgl, validasi, type DefSumber } from "./umum";

const angka = (v: unknown) => { if (v == null || v === "") return null; if (typeof v === "number") return v; const s = String(v).replace(/rp\.?|\s/gi, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."); const n = Number(s); return Number.isFinite(n) ? n : null; };

export const SkemaRekap = z.object({
  barcodeRaw: tStr, barcodeNorm: z.string().min(1, "Barcode kosong"), nama: tStr, serial: tStr, merk: tStr, tipe: tStr, ruangan: tStr, gedung: tStr, lantai: tStr,
  tahunPembelian: z.number().int().min(1950).max(2200).nullable(), harga: z.number().min(0).nullable(), sumberDana: tStr, kepemilikan: tStr, riskLevel: tStr, kodeAspak: tStr,
  kalibrasiTerakhir: tTgl, hasilKalibrasi: tStr, tanggalInput: tTgl,
});
export type BarisRekap = z.infer<typeof SkemaRekap>;

export function parseRekap(buf: Buffer) {
  return validasi(bacaXlsx(buf, "INVENTORY_REKAP", ["Nama Alat", "Barcode"], true), SkemaRekap, (r) => {
    const th = angka(kol(r, "Tahun Pembelian"));
    return {
      barcodeRaw: teks(kol(r, "Barcode")), barcodeNorm: normBarcode(kol(r, "Barcode")) ?? "", nama: teks(kol(r, "Nama Alat")), serial: teks(kol(r, "No Seri")), merk: teks(kol(r, "Merk")),
      tipe: teks(kol(r, "Tipe / Model", "Tipe/Model")), ruangan: teks(kol(r, "Ruangan")), gedung: teks(kol(r, "Gedung")), lantai: teks(kol(r, "Lantai")),
      tahunPembelian: th == null ? null : Math.trunc(th), harga: angka(kol(r, "Harga")), sumberDana: teks(kol(r, "Sumber Dana")), kepemilikan: teks(kol(r, "Kepemilikan")),
      riskLevel: teks(kol(r, "Risk Level")), kodeAspak: teks(kol(r, "Kode ASPAK"))?.replace(/\.0$/, "") ?? null,
      kalibrasiTerakhir: parseSimgpsDate(kol(r, "Kalibrasi Terakhir")), hasilKalibrasi: teks(kol(r, "Hasil Kalibrasi")), tanggalInput: parseSimgpsDate(kol(r, "Tanggal Input")),
    };
  });
}

export const INVENTORY_REKAP: DefSumber<BarisRekap> = { kode: "INVENTORY_REKAP", ekstensi: "xlsx", ambil: (c) => c.get("/inventory/export-rekap-semua"), parse: parseRekap };
