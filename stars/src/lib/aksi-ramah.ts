import { unstable_rethrow } from "next/navigation";
import { pesanSendiri } from "@/lib/pesan-galat";

/** Hasil server action EMAS. `sistem` menandai kesalahan tak terduga (bukan penolakan pemeriksaan), jadi datanya belum tentu utuh.
 *  `info` = berhasil dengan catatan; menggantikan teks `sukses` di FormAksi. */
export type HasilAksi = { error?: string; sistem?: boolean; info?: string } | undefined;

/** Untuk formulir FormAksi: pesan galat dikembalikan agar tampil di formulir (di produksi Next menyembunyikan pesan yang dilempar). */
export async function ramah(kerja: () => Promise<void | { info: string }>): Promise<HasilAksi> {
  try { return (await kerja()) ?? undefined; } catch (e) {
    unstable_rethrow(e);
    if (!pesanSendiri(e)) { console.error("[emas]", e); return { error: "Gagal menyimpan. Coba lagi, atau hubungi admin sistem.", sistem: true }; }
    return { error: e.message };
  }
}
