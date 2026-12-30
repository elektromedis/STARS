import type { JenisKabar } from "@/lib/emas-kabar";

/** Pesan hasil di halaman kuesioner: <p class="pesan pesan-info|pesan-galat">. */
export const pesanKuesioner = (d: Pick<Document, "querySelectorAll">): { jenis: JenisKabar; teks: string }[] =>
  [...d.querySelectorAll(".pesan")].map((p) => ({ jenis: p.classList.contains("pesan-galat") ? "galat" as const : "ok" as const, teks: p.textContent ?? "" }));
