/** Dokumen kepegawaian di profil EMAS: jenis, batas, dan bentuk data. Tanpa akses basis data (aman di browser). */

export const JENIS_DOKUMEN = [
  { kode: "STR", label: "STR", nomor: true, berlaku: true },
  { kode: "SIP", label: "SIP", nomor: true, berlaku: true },
  { kode: "SERTIFIKAT", label: "Sertifikat pelatihan", nomor: true, berlaku: true },
  { kode: "KTP", label: "KTP", nomor: true, berlaku: false },
  { kode: "SK", label: "SK pegawai", nomor: true, berlaku: false },
] as const;
export type KodeDokumen = (typeof JENIS_DOKUMEN)[number]["kode"];
export const jenisDokumen = (v: unknown) => JENIS_DOKUMEN.find((j) => j.kode === v) ?? null;

/** PDF, JPG, atau PNG; paling besar 5 MB per berkas, 30 berkas per akun. */
export const BATAS_DOKUMEN = 5 * 1024 * 1024;
export const MAKS_DOKUMEN = 30;
export const TERIMA_DOKUMEN = "application/pdf,image/jpeg,image/png";

export type Dokumen = { id: number; jenis: string; judul: string; nomor: string | null; berlakuSampai: string | null; mime: string; ukuran: number; dibuat: string; url: string };
export type HasilDokumen = { ok: boolean; pesan: string; dokumen?: Dokumen[] };

export const urlDokumen = (id: number) => `/api/imms/profil/dokumen/${id}`;
export const ukuranTeks = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
/** "habis" bila tanggal berlaku sudah lewat, "segera" bila tinggal ≤ 90 hari. */
export function statusBerlakuDok(sampai: string | null, kini = new Date()) {
  if (!sampai) return null;
  const sisa = (new Date(`${sampai}T23:59:59+07:00`).getTime() - kini.getTime()) / 86400000;
  return sisa < 0 ? "habis" : sisa <= 90 ? "segera" : "berlaku";
}
