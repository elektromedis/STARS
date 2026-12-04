/**
 * Pencocokan baris ASPAK ↔ alat STARS. Murni (tanpa database).
 *  1. Nomor seri sama (disamakan lewat kunciSeri) → COCOK; bila namanya jauh berbeda → PERLU_CEK.
 *  2. Sisanya lewat atribut: kemiripan nama (+4), merek (+3), tipe (+4), tahun sama (+2) / beda > 1 th (−4), harga ±1% (+4).
 *     Skor ≥ 10 → COCOK, skor ≥ 7 dengan nama mirip ≥ 50% → PERLU_CEK.
 *  Satu alat STARS hanya dipasangkan ke satu baris ASPAK (rakus, skor tertinggi dulu).
 */
import { kunciSeri } from "@/lib/alat-ganda";

export type AlatCocok = { id: number; nama: string; merek: string | null; model: string | null; nomorSeri: string | null; tahunPerolehan: number | null; hargaPerolehan: number | null };
export type AspakCocok = { nama: string; nomorSeri: string | null; tipe: string | null; merek: string | null; tahun: number | null; harga: number | null };
export type HasilCocok = { alatId: number; status: "COCOK" | "PERLU_CEK"; metode: "NOMOR_SERI" | "ATRIBUT"; skor: number };

const STOP = new Set(["DAN", "ATAU", "UNTUK", "DENGAN", "ALAT", "SET", "THE"]);
const token = (s: string | null) => new Set((s ?? "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
const rata = (s: string | null) => (s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const seriAspak = (s: string | null) => (/^BMHP/i.test(s ?? "") ? null : kunciSeri(s === "UNKNOWN" ? null : s));

export function miripNama(a: Set<string>, b: Set<string>) {
  if (!a.size || !b.size) return 0;
  let n = 0; for (const w of a) if (b.has(w)) n++;
  return n / Math.min(a.size, b.size);
}

type Pra = { tok: Set<string>; merek: string; tipe: string };
function skor(a: AspakCocok & Pra, s: AlatCocok & Pra) {
  const nm = miripNama(a.tok, s.tok);
  let v = nm * 4;
  if (a.merek.length > 1 && s.merek.length > 1 && (a.merek.includes(s.merek) || s.merek.includes(a.merek.slice(0, 6)))) v += 3;
  if (a.tipe.length > 2 && s.tipe.length > 1 && (a.tipe === s.tipe || a.tipe.includes(s.tipe) || s.tipe.includes(a.tipe))) v += 4;
  if (a.tahun && s.tahunPerolehan) v += a.tahun === s.tahunPerolehan ? 2 : Math.abs(a.tahun - s.tahunPerolehan) > 1 ? -4 : 0;
  if (a.harga && a.harga > 1 && s.hargaPerolehan && Math.abs(a.harga - s.hargaPerolehan) / a.harga < 0.01) v += 4;
  return { v: Math.round(v * 10) / 10, nm };
}

/**
 * @param aspak  baris ASPAK yang boleh dicocokkan otomatis (indeks = posisi array)
 * @param alat   alat STARS yang masih bebas (yang sudah ditautkan manual dikeluarkan pemanggil)
 * @returns peta indeks baris ASPAK → hasil
 */
export function cocokkanAspak(aspak: AspakCocok[], alat: AlatCocok[]): Map<number, HasilCocok> {
  const A = aspak.map((a) => ({ ...a, tok: token(a.nama), merek: rata(a.merek), tipe: rata(a.tipe) }));
  const S = alat.map((s) => ({ ...s, tok: token(s.nama), merek: rata(s.merek), tipe: rata(s.model) }));
  const hasil = new Map<number, HasilCocok>(), pakai = new Set<number>();
  const ambil = (calon: { i: number; s: (typeof S)[number]; v: number; nm: number }[], putus: (c: { v: number; nm: number }) => HasilCocok["status"] | null, metode: HasilCocok["metode"]) => {
    calon.sort((x, y) => y.v - x.v || x.s.id - y.s.id);
    for (const c of calon) {
      if (hasil.has(c.i) || pakai.has(c.s.id)) continue;
      const st = putus(c); if (!st) continue;
      hasil.set(c.i, { alatId: c.s.id, status: st, metode, skor: c.v }); pakai.add(c.s.id);
    }
  };
  // 1) nomor seri
  const perSeri = new Map<string, (typeof S)[number][]>();
  for (const s of S) { const k = kunciSeri(s.nomorSeri); if (k) perSeri.set(k, [...(perSeri.get(k) ?? []), s]); }
  const c1: Parameters<typeof ambil>[0] = [];
  A.forEach((a, i) => { const k = seriAspak(a.nomorSeri); if (k) for (const s of perSeri.get(k) ?? []) c1.push({ i, s, ...skor(a, s) }); });
  ambil(c1, (c) => (c.nm >= 0.34 || c.v >= 5 ? "COCOK" : "PERLU_CEK"), "NOMOR_SERI");
  // 2) atribut
  const c2: Parameters<typeof ambil>[0] = [];
  A.forEach((a, i) => {
    if (hasil.has(i) || !a.tok.size) return;
    for (const s of S) {
      if (pakai.has(s.id)) continue;
      const r = skor(a, s);
      if (r.nm >= 0.5 && r.v >= 7) c2.push({ i, s, ...r });
    }
  });
  ambil(c2, (c) => (c.v >= 10 ? "COCOK" : "PERLU_CEK"), "ATRIBUT");
  return hasil;
}

/** Perbedaan data pada pasangan (untuk kolom "Beda"). */
export function bedaPasangan(a: { tahun: number | null; harga: number | null; kondisi: string | null }, s: { tahunPerolehan: number | null; hargaPerolehan: number | null; aktif: boolean }) {
  const b: string[] = [];
  if (a.tahun && s.tahunPerolehan && a.tahun !== s.tahunPerolehan) b.push("tahun beda");
  if (a.tahun && !s.tahunPerolehan) b.push("tahun kosong di STARS");
  if (a.harga && a.harga > 1 && s.hargaPerolehan && Math.abs(a.harga - s.hargaPerolehan) / a.harga >= 0.01) b.push("harga beda");
  if (a.harga && a.harga > 1 && !s.hargaPerolehan) b.push("harga kosong di STARS");
  if (!s.aktif) b.push("STARS nonaktif");
  if (a.kondisi && a.kondisi !== "Baik") b.push(`ASPAK: ${a.kondisi}`);
  return b;
}
