/** Normalisasi nilai dari SIMGPS: barcode, tanggal, nama ruangan, teks. Murni (tanpa I/O) agar mudah diuji. */

/** Huruf besar, tanpa spasi atau tanda baca. "0921 07942007" → "092107942007". */
export function normBarcode(v: unknown): string | null {
  const s = teks(v);
  if (!s) return null;
  const n = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return n || null;
}

/** Untuk nomor seri & merk: huruf besar, tanpa spasi/tanda baca. "-" dan "N/A" dianggap kosong. */
export function normKunci(v: unknown): string | null {
  const s = teks(v);
  if (!s || /^(-+|N\/?A|TIDAK ADA|NONE|NULL|0)$/i.test(s)) return null;
  const n = s.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return n || null;
}

/** Teks rapi (trim, spasi ganda dirapatkan); kosong → null. Baris baru dipertahankan. */
export function teks(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).replace(/\r\n?/g, "\n").replace(/[ \t ]+/g, " ").split("\n").map((x) => x.trim()).join("\n").trim();
  return s ? s : null;
}

/** Nama ruangan untuk dicocokkan: huruf besar, akhiran lantai ("LT 3", "LANTAI 2") dibuang, spasi dirapatkan. */
export function normRuangan(v: unknown): string {
  return (teks(v) ?? "")
    .toUpperCase()
    .replace(/\b(LT|LANTAI)\.?\s*\d+\b/g, " ")
    .replace(/[^A-Z0-9()\-/ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const BULAN: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, agt: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12,
};

/** Bangun Date dari jam dinding WIB. */
function wib(y: number, m: number, d: number, hh = 0, mm = 0, ss = 0): Date | null {
  if (!(y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && hh < 24 && mm < 60 && ss < 61)) return null;
  const t = Date.UTC(y, m - 1, d, hh - 7, mm, ss);
  const cek = new Date(t + 7 * 3_600_000);
  if (cek.getUTCDate() !== d || cek.getUTCMonth() !== m - 1) return null; // 31 Feb dll.
  return new Date(t);
}

/**
 * Tanggal SIMGPS → Date (jam dinding Asia/Jakarta). Menerima:
 * "2024-05-22", "2024-05-22 13:45[:10]", ISO, "Dec 23, 2022", "23 Des 2022", "22/05/2024", "22-05-2024",
 * serial tanggal Excel (angka, mis. 45434), atau objek Date. Selain itu → null.
 */
export function parseSimgpsDate(v: unknown): Date | null {
  if (v == null || v === "") return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  if (typeof v === "number") return dariSerial(v);
  const s = String(v).trim();
  if (!s || /^(-+|0000-00-00.*)$/.test(s)) return null;
  if (/^\d+(\.\d+)?$/.test(s)) { const n = Number(s); return n > 20000 && n < 80000 ? dariSerial(n) : null; }
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/);
  if (m) {
    if (m[7]) { const d = new Date(s.replace(" ", "T")); return Number.isNaN(d.getTime()) ? null : d; }
    return wib(+m[1], +m[2], +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
  }
  m = s.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/); // Dec 23, 2022
  if (m && BULAN[m[1].toLowerCase()]) return wib(+m[3], BULAN[m[1].toLowerCase()], +m[2], +(m[4] ?? 0), +(m[5] ?? 0));
  m = s.match(/^(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})$/); // 23 Des 2022
  if (m && BULAN[m[2].toLowerCase()]) return wib(+m[3], BULAN[m[2].toLowerCase()], +m[1]);
  m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/); // 22/05/2024 (hari dulu)
  if (m) return wib(+m[3], +m[2], +m[1], +(m[4] ?? 0), +(m[5] ?? 0));
  return null;
}

function dariSerial(n: number): Date | null {
  if (!(n > 0 && n < 100000)) return null;
  const hari = Math.floor(n), detik = Math.round((n - hari) * 86400);
  const dasar = new Date(Date.UTC(1899, 11, 30) + hari * 86400000);
  return wib(dasar.getUTCFullYear(), dasar.getUTCMonth() + 1, dasar.getUTCDate(), Math.floor(detik / 3600), Math.floor((detik % 3600) / 60), detik % 60);
}

/** Kondisi SIMGPS → kondisi STARS. Nilai yang tidak dikenali → null (tidak diterapkan, dicatat di laporan). */
export function petaKondisi(v: unknown): "Baik" | "Rusak Ringan" | "Rusak Berat" | "Afkir" | null {
  const s = (teks(v) ?? "").toLowerCase();
  if (!s) return null;
  if (/afkir|dihapus|penghapusan|scrap/.test(s)) return "Afkir";
  if (/berat|tidak dapat diperbaiki|total/.test(s)) return "Rusak Berat";
  if (/ringan|rusak|tidak (baik|berfungsi|layak|laik)|error/.test(s)) return "Rusak Ringan";
  if (/^(baik|bagus|normal|layak|laik|berfungsi|good|ok)\b/.test(s)) return "Baik";
  return null;
}

/** Hasil kalibrasi → laik? "Laik Pakai"/"Pass"/"Lulus" → true; "Tidak Laik"/"Fail" → false; lain → null. */
export function petaLaik(v: unknown): boolean | null {
  const s = (teks(v) ?? "").toLowerCase();
  if (!s) return null;
  if (/tidak|fail|gagal|reject|tdk/.test(s)) return false;
  if (/laik|layak|pass|lulus|baik|ok|sesuai/.test(s)) return true;
  return null;
}

/** Status pekerjaan selesai? */
/** Pekerjaan dianggap selesai. SIMGPS memakai "Approved" untuk preventive yang sudah dikerjakan & disetujui ("Waiting" = menunggu persetujuan). */
export const selesai = (v: unknown) => /selesai|done|complete|finish|closed|sudah|^approved$/i.test((teks(v) ?? "").trim());
