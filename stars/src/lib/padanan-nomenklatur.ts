/**
 * Padanan nomenklatur alat: nama STARS/EMAS → ASPAK (Kemenkes), SIMAK BMD (Permendagri 108/2016), SIERA (BPAD DKI).
 * Data: padanan-nomenklatur.json, disusun 24 Des 2026 dari kamus Nomenklatur Alkes, sheet "BMD KIB B", dan katalogbmd.id.
 * Hanya acuan tampilan: tidak menulis ke tabel Alat, jadi data STARS tidak berubah.
 * Kode & nama SIERA sama dengan SIMAK BMD; hanya statusnya yang bisa berbeda (kode yang tidak ada di katalog SIERA).
 */
import data from "./padanan-nomenklatur.json";

export const STATUS_PADANAN = ["Cocok", "Padanan", "Dugaan", "Tidak ada"] as const;
export type StatusPadanan = (typeof STATUS_PADANAN)[number];
export type Acuan = { kode: string; nama: string; status: StatusPadanan };
export type Padanan = { nama: string; aspak: Acuan; simak: Acuan & { sub: string }; siera: Acuan; catatan: string };

export const NADA_PADANAN: Record<StatusPadanan, string> = { Cocok: "hijau", Padanan: "biru", Dugaan: "kuning", "Tidak ada": "" };
export const ARTI_PADANAN: Record<StatusPadanan, string> = {
  Cocok: "nama sama, beda ejaan atau bahasa saja", Padanan: "alat sama, istilah lain atau lebih umum",
  Dugaan: "paling dekat menurut nama, perlu dicek", "Tidak ada": "tidak ditemukan di katalog",
};

const kunci = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();

export const PADANAN: readonly Padanan[] = (data as string[][]).map(([nama, ak, an, as, sk, sn, sub, ss, rs, catatan]) => ({
  nama, catatan,
  aspak: { kode: ak, nama: an, status: as as StatusPadanan },
  simak: { kode: sk, nama: sn, sub, status: ss as StatusPadanan },
  siera: rs === "Tidak ada" ? { kode: "", nama: "", status: "Tidak ada" } : { kode: sk, nama: sn, status: rs as StatusPadanan },
}));
const PETA = new Map(PADANAN.map((p) => [kunci(p.nama), p]));

/** Padanan untuk nama alat, atau null bila nama itu belum dipetakan. */
export const padananAlat = (nama: string): Padanan | null => PETA.get(kunci(nama)) ?? null;

/** Cocok dengan kata kunci: nama alat, awalan kode, atau nama di katalog. */
export function cocokPadanan(p: Padanan, q: string): boolean {
  const k = kunci(q);
  if (!k) return true;
  if (/^\d+$/.test(k)) return p.aspak.kode.startsWith(k) || p.simak.kode.startsWith(k);
  return [p.nama, p.aspak.nama, p.simak.nama].some((n) => kunci(n).includes(k));
}

/** Nama alat yang kode atau nama katalognya cocok, untuk memperluas pencarian Inventaris. Dugaan tidak ikut. */
export function namaDariKatalog(q: string): string[] {
  const k = kunci(q);
  if (k.length < 4) return [];
  const angka = /^\d+$/.test(k);
  const kena = (a: Acuan) => (a.status === "Cocok" || a.status === "Padanan") && (angka ? a.kode.startsWith(k) : kunci(a.nama).includes(k));
  return PADANAN.filter((p) => kena(p.aspak) || kena(p.simak)).map((p) => p.nama);
}
