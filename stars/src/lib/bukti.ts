/** Bukti foto, video, atau dokumen (laporan kerusakan & perintah kerja). Aman diimpor komponen klien. */
import { MAKS_FOTO_LAPOR, MAKS_VIDEO_LAPOR } from "./lapor-media";

export type JenisBukti = "foto" | "video" | "dokumen";
export const MAKS_BUKTI: Record<JenisBukti, number> = { foto: MAKS_FOTO_LAPOR, video: MAKS_VIDEO_LAPOR, dokumen: 30 * 1024 * 1024 };
/** Jumlah berkas paling banyak dalam satu kali kirim. */
export const MAKS_BERKAS_BUKTI = 10;
export const EKSTENSI_BUKTI: Record<JenisBukti, string[]> = {
  foto: ["jpg", "jpeg", "png", "webp"],
  video: ["mp4", "mov", "webm"],
  dokumen: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv"],
};
export const TERIMA_BUKTI = Object.values(EKSTENSI_BUKTI).flat().map((e) => `.${e}`).join(",") + ",image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm";
export const KETERANGAN_BUKTI = "Foto JPG/PNG/WEBP maks 5 MB (diperkecil otomatis) · Video MP4/MOV/WEBM maks 20 MB · Dokumen PDF/Word/Excel/PowerPoint/TXT/CSV maks 30 MB";

export const ekstensi = (nama: string) => (nama.split(".").pop() ?? "").toLowerCase();
/** Jenis bukti dari nama/tipe berkas (pemeriksaan isi dilakukan lagi di server). */
export function jenisBukti(nama: string, tipe = ""): JenisBukti | null {
  const e = ekstensi(nama);
  if (EKSTENSI_BUKTI.foto.includes(e) || /^image\/(jpeg|png|webp)$/.test(tipe)) return "foto";
  if (EKSTENSI_BUKTI.video.includes(e) || /^video\/(mp4|quicktime|webm)$/.test(tipe)) return "video";
  if (EKSTENSI_BUKTI.dokumen.includes(e)) return "dokumen";
  return null;
}
export const POLA_BERKAS_BUKTI = /^[0-9a-f-]{36}\.(jpg|png|webp|mp4|mov|webm|pdf|doc|docx|xls|xlsx|ppt|pptx|txt|csv)$/i;
export const MIME_BUKTI: Record<string, string> = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", mov: "video/quicktime", webm: "video/webm",
  pdf: "application/pdf", doc: "application/msword", xls: "application/vnd.ms-excel", ppt: "application/vnd.ms-powerpoint",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  txt: "text/plain; charset=utf-8", csv: "text/csv; charset=utf-8",
};
/** Ditampilkan langsung di browser (selain itu diunduh). */
export const TAMPIL_BUKTI = new Set(["jpg", "png", "webp", "mp4", "mov", "webm", "pdf"]);
export const ukuranBerkas = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
