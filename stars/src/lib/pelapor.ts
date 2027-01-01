/** Identitas pelapor tanpa akun (Lapor Kerusakan EMAS): peran, petugas pendamping, dan cara menampilkannya. Aman dipakai di browser. */
export const PERAN_PELAPOR = ["Pasien", "Penunggu pasien", "Pengunjung", "Petugas rumah sakit", "Lainnya"] as const;
export const PERAN_PETUGAS = "Petugas rumah sakit";
export const MAKS_PERAN_LAIN = 60;

/** Selain petugas rumah sakit, laporan diisi bersama petugas ruangan. */
export const perluPendamping = (peran: string) => peran !== "" && peran !== PERAN_PETUGAS;

const rapi = (v: unknown, maks: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, maks) : "");

/** Periksa isian peran dan pendamping. Yang disimpan untuk Lainnya: "Lainnya: <peran yang ditulis>". */
export function bacaIdentitasPelapor(d: { peran: unknown; lain: unknown; pendamping: unknown }): { peranPelapor: string; pendamping: string | null } | { error: string } {
  const peran = PERAN_PELAPOR.find((p) => p === d.peran);
  if (!peran) return { error: "Sebutkan peran Anda." };
  const lain = rapi(d.lain, MAKS_PERAN_LAIN), pendamping = rapi(d.pendamping, 120);
  if (peran === "Lainnya" && !lain) return { error: "Tulis peran Anda." };
  if (perluPendamping(peran) && !pendamping) return { error: "Tulis nama petugas yang mendampingi." };
  return { peranPelapor: peran === "Lainnya" ? `Lainnya: ${lain}` : peran, pendamping: perluPendamping(peran) ? pendamping : null };
}

/** "Budi (Penunggu pasien, didampingi Sari)". Laporan lama dan laporan dari akun tidak punya peran: namanya saja. */
export function namaPelapor(l: { pelapor: string; peranPelapor?: string | null; pendamping?: string | null }): string {
  const ket = [l.peranPelapor?.replace(/^Lainnya: /, ""), l.pendamping && `didampingi ${l.pendamping}`].filter(Boolean).join(", ");
  return ket ? `${l.pelapor} (${ket})` : l.pelapor;
}
