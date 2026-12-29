/** Hasil sinkron → notifikasi EMAS. Sinkron bisa gagal tanpa melempar galat (status FAILED/PARTIAL), jadi statusnya wajib dibaca.
 *  Galat mentah (driver, jaringan, basis data) hanya masuk catatan server, tidak ke layar. */

const LIHAT = "Lihat hasilnya di Sinkron Data, atau hubungi admin sistem.";

/** Lempar galat yang bisa dibaca bila sinkron gagal atau hanya sebagian berhasil. */
export function pastikanSinkron(nama: string, status: string) {
  if (status === "SUCCESS") return;
  throw new Error(status === "PARTIAL" ? `Sinkron ${nama} hanya berhasil sebagian. ${LIHAT}` : `Sinkron ${nama} gagal. ${LIHAT}`);
}

/** Tunggu sinkron latar sebentar. "jalan" = belum selesai, hasilnya menyusul di halaman Sinkron Data.
 *  `sedangJalan` mengenali penolakan "sinkron lain sedang berjalan" yang pesannya memang untuk pengguna. */
export async function tungguSinkron(nama: string, p: Promise<{ status: string }>, sedangJalan: (e: unknown) => boolean, ms = 1500): Promise<"selesai" | "jalan"> {
  let jam: ReturnType<typeof setTimeout> | undefined;
  const hasil = await Promise.race([
    p.then((r) => ({ status: r.status }), (e: unknown) => { console.error(`[sinkron ${nama}]`, e); return { e }; }),
    new Promise<null>((r) => { jam = setTimeout(() => r(null), ms); }),
  ]);
  clearTimeout(jam);
  if (!hasil) return "jalan";
  if ("e" in hasil) { if (sedangJalan(hasil.e)) throw new Error((hasil.e as Error).message); pastikanSinkron(nama, "FAILED"); }
  else pastikanSinkron(nama, hasil.status);
  return "selesai";
}

/** TRILUX Lite: jenis data yang gagal tidak melempar galat, hanya ditandai `gagal`. */
export function pastikanEntitas(nama: string, hasil: readonly { gagal?: boolean }[]) {
  const n = hasil.filter((h) => h.gagal).length;
  pastikanSinkron(nama, !n ? "SUCCESS" : n === hasil.length ? "FAILED" : "PARTIAL");
}

/** Nomenklatur: pesan `st` sudah disaring di nomenklatur-sheet.ts. `awalan` untuk tautan yang tetap tersimpan. */
export function kabarSheet(st: { ok: boolean; pesan: string; peringatan: readonly string[] }, awalan = ""): { info: string } | undefined {
  if (!st.ok) throw new Error(`${awalan ? `${awalan}, tetapi sinkron` : "Sinkron"} gagal: ${st.pesan}`);
  return st.peringatan.length ? { info: `${awalan || "Sinkron selesai"}. ${st.peringatan.length} baris perlu diperbaiki, lihat Sinkron Data.` } : undefined;
}
