/** Urutan daftar akun di CMS Pengguna EMAS (dipakai editor-pengguna.tsx). */
export type AkunUrut = { nama: string; peran: string; role: string | null; unitKerjaId: number | null; aktif: boolean; wajib: boolean; terakhirLogin: string | null };
export type KunciUrut = "nama" | "peran" | "unit" | "masuk" | "status";
export type Urutan = { kunci: KunciUrut; turun: boolean };

export const URUTAN_AWAL: Urutan = { kunci: "nama", turun: false };
/** Teks arah: [naik, turun]. */
export const PILIHAN_URUT: { kunci: KunciUrut; label: string; arah: [string, string] }[] = [
  { kunci: "nama", label: "Nama", arah: ["A ke Z", "Z ke A"] },
  { kunci: "peran", label: "Peran", arah: ["A ke Z", "Z ke A"] },
  { kunci: "unit", label: "Unit", arah: ["A ke Z", "Z ke A"] },
  { kunci: "masuk", label: "Terakhir masuk", arah: ["paling lama dulu", "terbaru dulu"] },
  { kunci: "status", label: "Status", arah: ["belum aktif dulu", "sudah aktif dulu"] },
];

/** Tombol yang sama ditekan lagi = balik arah. Tombol lain = mulai dari arah wajarnya (Terakhir masuk: terbaru dulu). */
export const tekanUrut = (kini: Urutan, kunci: KunciUrut): Urutan => (kini.kunci === kunci ? { kunci, turun: !kini.turun } : { kunci, turun: kunci === "masuk" });

const banding = new Intl.Collator("id", { sensitivity: "base", numeric: true }).compare;

/**
 * Mengembalikan daftar baru yang terurut. Akun nonaktif selalu di bawah, dan akun tanpa isian (tanpa unit, belum pernah masuk)
 * selalu sesudah yang terisi, ke mana pun arahnya. Nilai yang sama diurutkan menurut nama A ke Z.
 */
export function urutkanPengguna<T extends AkunUrut>(daftar: readonly T[], { kunci, turun }: Urutan, namaUnit: (id: number) => string | undefined): T[] {
  const isi = (p: T): string | null => {
    if (kunci === "nama") return p.nama;
    if (kunci === "peran") return p.role ?? p.peran;
    if (kunci === "unit") return p.unitKerjaId === null ? null : namaUnit(p.unitKerjaId) ?? null;
    if (kunci === "masuk") return p.terakhirLogin;
    return p.wajib ? "0" : "1";
  };
  return daftar.map((p) => ({ p, v: isi(p) })).sort((a, b) => {
    if (a.p.aktif !== b.p.aktif) return a.p.aktif ? -1 : 1;
    if ((a.v === null) !== (b.v === null)) return a.v === null ? 1 : -1;
    const beda = a.v === null || b.v === null ? 0 : banding(a.v, b.v);
    return (turun ? -beda : beda) || banding(a.p.nama, b.p.nama);
  }).map((x) => x.p);
}
