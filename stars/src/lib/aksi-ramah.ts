import { unstable_rethrow } from "next/navigation";

/** Hasil server action EMAS. `sistem` menandai kesalahan tak terduga (bukan penolakan pemeriksaan), jadi datanya belum tentu utuh. */
export type HasilAksi = { error?: string; sistem?: boolean } | undefined;

/** Untuk formulir FormAksi: pesan galat dikembalikan agar tampil di formulir (di produksi Next menyembunyikan pesan yang dilempar). */
export async function ramah(kerja: () => Promise<void>): Promise<HasilAksi> {
  try { await kerja(); } catch (e) {
    unstable_rethrow(e);
    if (!(e instanceof Error) || e.name !== "Error") { console.error("[emas]", e); return { error: "Gagal menyimpan. Coba lagi, atau hubungi admin sistem.", sistem: true }; }
    return { error: e.message };
  }
}
