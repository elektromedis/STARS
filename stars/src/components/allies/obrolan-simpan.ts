/** Obrolan ALLIES di tab browser, selalu terikat pada satu akun. Tanpa React, agar bisa diuji langsung. */
export const KUNCI = "allies-obrolan";
export const PERISTIWA_KELUAR = "allies:keluar";
export type Simpanan = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** sessionStorage, atau penyimpan kosong bila browser memblokirnya. */
export function gudang(): Simpanan { try { return window.sessionStorage; } catch { return { getItem: () => null, setItem() {}, removeItem() {} }; } }
export type Isi<P> = { u: boolean; p: P[] };

/** Obrolan milik akun ini; milik akun lain, format lama, atau rusak dibuang. */
export function bacaObrolan<P>(s: Simpanan, akun: string): Isi<P> {
  try {
    const j = JSON.parse(s.getItem(KUNCI) ?? "null") as { a?: string; p?: P[]; u?: boolean } | null;
    if (j && j.a === akun && Array.isArray(j.p)) return { u: Boolean(j.u), p: j.p };
    if (j) s.removeItem(KUNCI);
  } catch { hapusObrolan(s); }
  return { u: false, p: [] };
}
export function simpanObrolan<P>(s: Simpanan, akun: string, isi: Isi<P>) { try { s.setItem(KUNCI, JSON.stringify({ a: akun, ...isi })); } catch { /* penuh atau diblokir */ } }
export function hapusObrolan(s: Simpanan) { try { s.removeItem(KUNCI); } catch { /* diblokir */ } }

/**
 * Langkah setelah status akun diperiksa. akun = akun yang obrolannya sedang dipegang, jawab = status terbaru (null = server tidak terjangkau).
 * tetap: akun sama. muat: pakai simpanan akun baru. lupakan: buang semuanya. sembunyi: belum pasti, jangan tampilkan.
 */
export function langkahAkun(akun: string | null, jawab: { masuk: boolean; akun?: string } | null): "tetap" | "muat" | "lupakan" | "sembunyi" {
  if (!jawab) return "sembunyi";
  if (!jawab.masuk || !jawab.akun) return "lupakan";
  return jawab.akun === akun ? "tetap" : "muat";
}
