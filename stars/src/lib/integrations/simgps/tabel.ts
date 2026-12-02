/** Pembaca tabel .xlsx (SheetJS `xlsx`, sudah ada di STARS) dan HTML (cheerio). Kolom dicocokkan dari TEKS JUDUL, bukan posisi. */
import * as XLSX from "xlsx";
import * as cheerio from "cheerio";

export type Baris = Record<string, unknown> & { __baris: number; __sheet?: string };

export class KolomHilang extends Error {
  constructor(public sumber: string, public kolom: string[]) { super(`${sumber}: kolom wajib tidak ditemukan — ${kolom.join(", ")}. Format ekspor SIMGPS mungkin berubah.`); }
}

/** Kunci judul: huruf kecil, spasi dirapatkan. "Tipe / Model" → "tipe / model". */
export const kunciJudul = (s: unknown) => String(s ?? "").replace(/\s+/g, " ").trim().toLowerCase();

/** Baca semua sheet (atau sheet pertama). Baris judul = baris pertama (dalam 10 baris awal) yang memuat semua kolom wajib. */
export function bacaXlsx(buf: Buffer, sumber: string, wajib: string[], semuaSheet = false): Baris[] {
  const wb = XLSX.read(buf, { type: "buffer", cellDates: false, dense: false });
  const nama = semuaSheet ? wb.SheetNames : wb.SheetNames.slice(0, 1);
  const hasil: Baris[] = [];
  let adaJudul = false, terdekat: string[] = wajib;
  for (const sn of nama) {
    const ws = wb.Sheets[sn];
    if (!ws || !ws["!ref"]) continue;
    // header:1 + defval → sel kosong tetap di posisinya (baca per alamat kolom, aman untuk sel jarang).
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: null, blankrows: false });
    const w = wajib.map(kunciJudul);
    let hi = -1;
    for (let i = 0; i < Math.min(10, aoa.length); i++) {
      const judul = new Set((aoa[i] ?? []).map(kunciJudul));
      const kurang = wajib.filter((_, j) => !judul.has(w[j]));
      if (!kurang.length) { hi = i; break; }
      if (kurang.length < terdekat.length) terdekat = kurang;
    }
    if (hi < 0) continue; // sheet tanpa judul yang cocok (mis. sheet catatan)
    adaJudul = true;
    const judul = (aoa[hi] ?? []).map(kunciJudul);
    for (let i = hi + 1; i < aoa.length; i++) {
      const r = aoa[i] ?? [];
      if (!r.some((v) => v != null && String(v).trim() !== "")) continue;
      const o: Baris = { __baris: i + 1, __sheet: sn };
      judul.forEach((k, j) => { if (k && !(k in o && o[k] != null)) o[k] = r[j] ?? null; });
      hasil.push(o);
    }
  }
  if (!adaJudul) throw new KolomHilang(sumber, terdekat);
  return hasil;
}

/** Baca tabel HTML (DataTables dirender server, tanpa paginasi). `<br>` → baris baru. */
export function bacaHtml(html: string, sumber: string, selector: string, wajib: string[]): Baris[] {
  const $ = cheerio.load(html);
  const t = $(selector).first();
  if (!t.length) throw new KolomHilang(sumber, [`tabel ${selector}`]);
  const kepala = t.find("thead tr").last().find("th,td");
  const judul = (kepala.length ? kepala : t.find("tr").first().find("th")).map((_, el) => kunciJudul($(el).text())).get();
  const kurang = wajib.filter((k) => !judul.includes(kunciJudul(k)));
  if (kurang.length) throw new KolomHilang(sumber, kurang);
  const badan = t.find("tbody tr").length ? t.find("tbody tr") : t.find("tr").slice(1);
  const hasil: Baris[] = [];
  badan.each((i, tr) => {
    const sel = $(tr).find("td");
    if (sel.length < 2) return; // baris "No data available"
    const o: Baris = { __baris: i + 1 };
    sel.each((j, td) => {
      const k = judul[j]; if (!k) return;
      const c = $(td).clone(); c.find("br").replaceWith("\n"); c.find("p,div,li").each((_, el) => { $(el).append("\n"); });
      c.find("script,style").remove();
      o[k] = c.text();
    });
    hasil.push(o);
  });
  return hasil;
}

/** Ambil nilai dari baris berdasarkan beberapa kemungkinan judul. */
export const kol = (r: Baris, ...judul: string[]) => { for (const j of judul) { const k = kunciJudul(j); if (k in r && r[k] != null && String(r[k]).trim() !== "") return r[k]; } return null; };
