/** Profil pengguna EMAS: pilihan status & pangkat, pemeriksa isian — tanpa akses basis data (aman di komponen browser). */
import { z } from "zod";
import { salahNip } from "./nip";

export const STATUS_HARI = [
  { kode: "bertugas", label: "Bertugas", warna: "hijau" },
  { kode: "sibuk", label: "Sedang menangani", warna: "kuning" },
  { kode: "dinas-luar", label: "Dinas luar", warna: "biru" },
  { kode: "cuti", label: "Cuti / izin", warna: "ungu" },
  { kode: "libur", label: "Libur / lepas jaga", warna: "" },
] as const;
export const kodeStatus = (v: unknown) => STATUS_HARI.find((s) => s.kode === v)?.kode ?? null;

/** Tanggal hari ini di WIB (YYYY-MM-DD). */
export const hariWib = (d = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
/** Status hanya berlaku pada hari diisi; besoknya kembali kosong. */
export const statusBerlaku = (u: { statusHari: string | null; statusTanggal: string | null }, kini = new Date()) =>
  (u.statusTanggal === hariWib(kini) && STATUS_HARI.find((s) => s.kode === u.statusHari)) || null;

const PNS: [string, string][] = [
  ["I/a", "Juru Muda"], ["I/b", "Juru Muda Tingkat I"], ["I/c", "Juru"], ["I/d", "Juru Tingkat I"],
  ["II/a", "Pengatur Muda"], ["II/b", "Pengatur Muda Tingkat I"], ["II/c", "Pengatur"], ["II/d", "Pengatur Tingkat I"],
  ["III/a", "Penata Muda"], ["III/b", "Penata Muda Tingkat I"], ["III/c", "Penata"], ["III/d", "Penata Tingkat I"],
  ["IV/a", "Pembina"], ["IV/b", "Pembina Tingkat I"], ["IV/c", "Pembina Utama Muda"], ["IV/d", "Pembina Utama Madya"], ["IV/e", "Pembina Utama"],
];
const ROMAWI = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII"];
export const PANGKAT: { grup: string; pilihan: string[] }[] = [
  { grup: "PNS", pilihan: PNS.map(([g, n]) => `${n} (${g})`) },
  { grup: "PPPK", pilihan: ROMAWI.map((g) => `PPPK Golongan ${g}`) },
  { grup: "Lainnya", pilihan: ["Pegawai BLUD / non-ASN"] },
];
const semuaPangkat = new Set(PANGKAT.flatMap((g) => g.pilihan));

const kosong = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ") : null);
const nomorIzin = (nama: string) => z.preprocess(kosong, z.string().max(80, `${nama} maksimal 80 huruf`).regex(/^[\p{L}\p{N} ./\-–_:()]+$/u, `${nama} hanya huruf, angka, titik, garis miring, dan strip`).nullable());

/** Isian profil yang boleh diubah pemilik akun sendiri. Kosong = null. */
export const skemaProfil = z.object({
  telepon: z.preprocess((v) => kosong(v)?.replace(/[\s().-]/g, "") ?? null, z.string().regex(/^\+?\d{4,16}$/, "Nomor telepon 4–16 angka. Contoh: 0812xxxxxxx").nullable()),
  nip: z.preprocess((v) => kosong(v)?.replace(/[\s.-]/g, "") ?? null, z.string().nullable()),
  noStr: nomorIzin("Nomor STR"),
  noSip: nomorIzin("Nomor SIP"),
  pangkat: z.preprocess(kosong, z.string().refine((v) => semuaPangkat.has(v), "Pilih pangkat / golongan dari daftar").nullable()),
}).superRefine((d, c) => { // panjang NIP bergantung pada pangkat yang dipilih
  const pesan = d.nip && salahNip(d.nip, d.pangkat);
  if (pesan) c.addIssue({ code: "custom", path: ["nip"], message: pesan });
});
export type IsiProfil = z.infer<typeof skemaProfil>;
export type HasilProfil = { ok?: string; error?: string; kolom?: string } | undefined;

export const inisial = (nama: string) => nama.split(/\s+/).filter((k) => /^\p{L}/u.test(k) && !/\.$/.test(k)).slice(0, 2).map((k) => k[0].toUpperCase()).join("") || "?";
export const urlFoto = (id: number, foto: string | null) => (foto ? `/api/imms/profil/foto/${id}?v=${foto.slice(0, 8)}` : null);
