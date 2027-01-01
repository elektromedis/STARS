/** Pilihan nomor untuk tombol WhatsApp ruangan. Tanpa akses basis data (aman di komponen browser). */
export const SUMBER_WA = [
  { kode: "mati", label: "Matikan tombol", ket: "Pelapor diminta menemui petugas di ruangan." },
  { kode: "kepala", label: "Nomor pribadi kepala ruangan", ket: "Diambil dari nomor telepon di profil akun Kepala Ruangan atau Penanggung Jawab Ruangan." },
  { kode: "ruangan", label: "Nomor ruangan", ket: "Satu nomor untuk tiap ruangan, diisi di bawah." },
  { kode: "jaga", label: "Satu nomor jaga", ket: "Satu nomor untuk semua ruangan, diisi di bawah." },
] as const;
export type SumberWa = (typeof SUMBER_WA)[number]["kode"];
export type PengaturanWaRuangan = { sumber: SumberWa; unit: Record<string, string>; jaga: string | null };
export type RingkasWaUnit = { id: number; nama: string; alat: number; kepala: { nama: string; adaNomor: boolean }[] };
/** Yang dihubungi, untuk tulisan di tombol dan pesannya. */
export const sebutanKontak = (s: SumberWa, unit: string) => (s === "kepala" ? `kepala ruangan ${unit}` : s === "jaga" ? "petugas jaga" : `ruangan ${unit}`);
