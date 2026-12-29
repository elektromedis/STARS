/** Notifikasi di layar EMAS: antrean kecil di luar React supaya tetap tampil saat halaman berpindah sesudah menyimpan.
 *  Ditampilkan oleh components/imms/notifikasi.tsx (dipasang sekali di app/imms/layout.tsx). Bukan email atau WhatsApp. */

export type JenisKabar = "ok" | "galat";
export type Kabar = { id: number; jenis: JenisKabar; teks: string };

const MAKS = 3;
const KOSONG: Kabar[] = [];
let daftar = KOSONG, urut = 0;
const pendengar = new Set<() => void>();
const siarkan = (d: Kabar[]) => { daftar = d; pendengar.forEach((f) => f()); };

/** Tampilkan notifikasi. Teks yang sama tidak ditumpuk: yang lama diganti supaya waktunya mulai lagi. */
export function kabari(jenis: JenisKabar, teks: string) {
  const t = teks.replace(/\s+/g, " ").trim().slice(0, 300);
  if (!t || !pendengar.size) return; // di luar EMAS (komponen yang dipakai bersama STARS) tidak ada tempatnya
  siarkan([...daftar.filter((k) => k.teks !== t || k.jenis !== jenis), { id: ++urut, jenis, teks: t }].slice(-MAKS));
}
export const tutupKabar = (id: number) => siarkan(daftar.filter((k) => k.id !== id));
export const daftarKabar = () => daftar;
export const kabarServer = () => KOSONG;
export function dengarKabar(f: () => void) { pendengar.add(f); return () => { pendengar.delete(f); }; }

/** Tujuan dari redirect() server action (NEXT_REDIRECT;jenis;alamat;kode;), atau null bila bukan pengalihan. */
export function tujuanAlih(e: unknown): string | null {
  const d = (e as { digest?: unknown } | null)?.digest;
  return typeof d === "string" && d.startsWith("NEXT_REDIRECT;") ? d.split(";").slice(2, -2).join(";") : null;
}
/** Pengalihan karena sesi habis atau hak akses ditolak: datanya TIDAK tersimpan. */
export const alihDitolak = (tujuan: string) => /^\/imms(\/login|\/ganti-sandi|\/?\?(ditolak|tertutup)=)/.test(tujuan);

export const SESI_DITOLAK = "Belum tersimpan. Sesi habis atau akun Anda tidak punya hak untuk ini.";
export const PUTUS = "Belum pasti tersimpan. Sambungan terputus. Muat ulang halaman, lalu periksa sebelum mengirim lagi.";
export const GAGAL = "Gagal menyimpan. Coba lagi, atau hubungi admin sistem.";
export const BELUM_LENGKAP = "Belum terkirim. Ada isian yang kosong atau belum benar.";

/** Kabar untuk galat yang dilempar saat aksi berjalan; null bila galat itu urusan Next (mis. notFound). */
export function kabarGalat(e: unknown, sukses: string): Omit<Kabar, "id"> | null {
  const t = tujuanAlih(e);
  if (t) return alihDitolak(t) ? { jenis: "galat", teks: SESI_DITOLAK } : { jenis: "ok", teks: sukses };
  const digest = String((e as { digest?: unknown } | null)?.digest ?? "");
  if (digest.startsWith("NEXT_")) return null;
  return { jenis: "galat", teks: digest ? GAGAL : PUTUS }; // digest lain = galat di server, tanpa digest = jaringan
}
