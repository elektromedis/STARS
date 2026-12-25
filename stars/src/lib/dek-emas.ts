/** Susunan Presentasi EMAS milik satu akun: urutan, tampil/sembunyi, judul dan teks tiap slide, serta slide buatan sendiri. Aman dipakai di peramban. */
import { z } from "zod";

export const SLIDE_BAWAAN = [
  { kode: "pembuka", judul: "Pembuka", profil: false },
  { kode: "kenal", judul: "Perkenalan", profil: true },
  { kode: "tugas", judul: "Tugas dan ruangan", profil: true },
  { kode: "pegawai", judul: "Data kepegawaian", profil: true },
  { kode: "kerja", judul: "Pekerjaan saya di EMAS", profil: true },
  { kode: "alat", judul: "Inventaris alat elektromedik", profil: false },
  { kode: "em", judul: "Nilai EM dan program pemeliharaan", profil: false },
  { kode: "jadwal", judul: "Jadwal pemeliharaan", profil: false },
  { kode: "keluhan", judul: "Keluhan dan perbaikan", profil: false },
  { kode: "kinerja", judul: "Indikator kinerja bulan ini", profil: false },
] as const;
export type KodeSlide = (typeof SLIDE_BAWAAN)[number]["kode"];
const kodeBawaan = new Set<string>(SLIDE_BAWAAN.map((s) => s.kode));
export const adalahBawaan = (id: string): id is KodeSlide => kodeBawaan.has(id);
export const judulBawaan = (id: string) => SLIDE_BAWAAN.find((s) => s.kode === id)?.judul ?? "";

export const BATAS_DEK = { slide: 40, judul: 120, teks: 1500 } as const;
const skemaSlide = z.object({
  id: z.string().regex(/^(?:[a-z]{2,12}|s-[a-z0-9]{4,12})$/),
  tampil: z.boolean(),
  judul: z.string().trim().max(BATAS_DEK.judul, `Judul slide paling panjang ${BATAS_DEK.judul} huruf.`),
  teks: z.string().trim().max(BATAS_DEK.teks, `Teks slide paling panjang ${BATAS_DEK.teks} huruf.`),
}).refine((s) => adalahBawaan(s.id) || s.id.startsWith("s-"), "Slide tidak dikenal.")
  .refine((s) => adalahBawaan(s.id) || !s.tampil || s.judul || s.teks, "Slide buatan sendiri masih kosong. Isi judul atau teksnya, atau hapus.");
export const skemaDek = z.object({
  otomatis: z.boolean(),
  slide: z.array(skemaSlide).max(BATAS_DEK.slide, `Paling banyak ${BATAS_DEK.slide} slide.`),
}).refine((d) => new Set(d.slide.map((s) => s.id)).size === d.slide.length, "Ada slide ganda.")
  .refine((d) => d.slide.some((s) => s.tampil), "Tampilkan paling sedikit satu slide.");
export type SlideDek = z.infer<typeof skemaSlide>;
export type Dek = z.infer<typeof skemaDek>;

export const dekBawaan = (): Dek => ({ otomatis: true, slide: SLIDE_BAWAAN.map((s) => ({ id: s.kode, tampil: true, judul: "", teks: "" })) });

/** Simpanan rusak → susunan bawaan. Slide bawaan yang belum ada di simpanan ditambahkan di akhir, supaya fitur baru tidak hilang. */
export function bacaIsiDek(json: string | null): Dek {
  if (!json) return dekBawaan();
  try {
    const p = skemaDek.safeParse(JSON.parse(json));
    if (!p.success) return dekBawaan();
    const ada = new Set(p.data.slide.map((s) => s.id));
    return { ...p.data, slide: [...p.data.slide, ...dekBawaan().slide.filter((s) => !ada.has(s.id))] };
  } catch { return dekBawaan(); }
}

export type Potongan = { jenis: "p"; isi: string } | { jenis: "ul"; isi: string[] };
/** Baris berawalan "-", "*" atau "•" menjadi poin; baris lain menjadi paragraf. */
export function uraiTeks(teks: string): Potongan[] {
  const hasil: Potongan[] = [];
  for (const b of teks.split(/\r?\n/).map((x) => x.trim()).filter(Boolean)) {
    const poin = /^[-*•]\s*(.+)$/.exec(b)?.[1], akhir = hasil.at(-1);
    if (!poin) hasil.push({ jenis: "p", isi: b }); else if (akhir?.jenis === "ul") akhir.isi.push(poin); else hasil.push({ jenis: "ul", isi: [poin] });
  }
  return hasil;
}
