/** Keadaan isian formulir Lapor Kerusakan yang diperiksa sebelum halaman ditinggalkan. */
export type KeadaanLapor = {
  alatId: number | null; namaAlat: string; unit: string; lokasi: string;
  keluhan: string; prioritas: string; pelapor: string; peran: string; peranLain: string; pendamping: string; kontak: string; caraTtd: string;
  foto: unknown; video: unknown; ttd: unknown;
};

/** Benar bila pengguna sudah mengisi sesuatu. Nilai yang sama dengan `awal` (terisi otomatis, misalnya data alat dari tautan QR) tidak dihitung. */
export const laporanDiisi = (kini: KeadaanLapor, awal: KeadaanLapor) =>
  (Object.keys(kini) as (keyof KeadaanLapor)[]).some((k) => {
    const a = kini[k], b = awal[k];
    return typeof a === "string" ? a.trim() !== "" && a.trim() !== String(b ?? "").trim() : a != null && a !== b;
  });
