/**
 * EMAS: penjelasan rumus lima indikator untuk ditampilkan di Beranda dan Laporan & Indikator.
 * Berkas ini HANYA menjelaskan. Hitungannya tetap di imms-hitung.ts dan imms.ts; tests/imms/rumus-indikator.test.ts
 * memastikan contoh di sini sama dengan hasil hitungan itu. Bila rumus berubah, ubah keduanya.
 * Tanpa impor basis data supaya bisa diuji dan dipakai di mana saja.
 */
import { fmtDurasiJam, fmtMenit, TARGET_TANGGAP_MENIT, TOLERANSI_HARI } from "./imms-hitung";

export type KunciRumus = "pm" | "tanggap" | "mttr" | "downtime" | "tepat";
/** Satu hitungan: a dibagi (atau dikurangi) b. `persen` berarti dikali 100%. */
export type Hitungan = { nama?: string; tanda: "÷" | "−"; a: string; b: string; persen?: true };
export type Nilai = { a: string; b: string; hasil: string };
export type Rumus = {
  kunci: KunciRumus; judul: string; arti: string; rumus: Hitungan[];
  /** Angka karangan, satu per hitungan. */
  contoh: { cerita: string; nilai: Nilai[] };
  aturan: string[]; sumber: string[];
};

const ID = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
/** Jam apa adanya, ditambah hari bila panjang, supaya pembagiannya bisa diikuti: "60 jam (2,5 hari)". */
const jam = (j: number) => (j >= 48 ? `${ID(j)} jam (${ID(j / 24)} hari)` : `${ID(j)} jam`);

export const RUMUS_INDIKATOR: Rumus[] = [
  {
    kunci: "pm", judul: "Kepatuhan PM", arti: "Berapa persen pemeliharaan dan inspeksi yang selesai tepat waktu.",
    rumus: [{ tanda: "÷", a: "Jadwal yang selesai tepat waktu", b: "Semua jadwal yang sudah jatuh tempo", persen: true }],
    contoh: { cerita: "10 jadwal sudah jatuh tempo: 8 selesai tepat waktu, 1 selesai terlambat, 1 belum dikerjakan.", nilai: [{ a: "8", b: "10", hasil: "80%" }] },
    aturan: [
      TOLERANSI_HARI === 0 ? "Tepat waktu: selesai pada atau sebelum tanggal jatuh tempo." : `Tepat waktu: selesai paling lambat ${TOLERANSI_HARI} hari setelah jatuh tempo.`,
      "Jadwal yang lewat dan belum dikerjakan ikut membagi.", "Jadwal yang belum jatuh tempo tidak dihitung.",
    ],
    sumber: [
      "Rumus: Kepmenkes 129/2008, Lampiran II bagian XIX no. 2, Ketepatan waktu pemeliharaan alat. Standar 100%.",
      "WHO IMMIS 2025 hlm. 54 berisi pengertian yang sama: persentase pemeliharaan terjadwal yang selesai tepat waktu.",
      "WHO 2011 (Medical equipment maintenance programme overview) hlm. 32: tingkat penyelesaian yang baik di atas 90%.",
    ],
  },
  {
    kunci: "tanggap", judul: "Waktu tanggap", arti: "Berapa lama laporan menunggu sampai teknisi memeriksa alatnya.",
    rumus: [
      { nama: "Rata-rata", tanda: "÷", a: "Jumlah menit dari laporan masuk sampai analisis disimpan", b: "Jumlah laporan yang sudah dianalisis" },
      { nama: `Dalam ${TARGET_TANGGAP_MENIT} menit`, tanda: "÷", a: `Laporan yang ditanggapi paling lama ${TARGET_TANGGAP_MENIT} menit`, b: "Semua laporan yang dinilai", persen: true },
    ],
    contoh: {
      cerita: "4 laporan: ditanggapi setelah 5, 10, dan 30 menit. Satu lagi belum ditanggapi dan sudah lewat 15 menit.",
      nilai: [{ a: "5 + 10 + 30 = 45 menit", b: "3", hasil: "15 menit" }, { a: "2", b: "4", hasil: "50%" }],
    },
    aturan: ["Yang dihitung saat analisis kerusakan pertama disimpan, bukan saat laporan diterima.", `Laporan yang belum ditanggapi dan sudah lewat ${TARGET_TANGGAP_MENIT} menit dihitung gagal.`],
    sumber: [
      "Rumus dan batas 15 menit: Kepmenkes 129/2008, Lampiran II bagian XIX no. 1, Kecepatan waktu menanggapi kerusakan alat. Standar di atas 80%.",
      "WHO IMMIS 2025 hlm. 54 menyebut indikator ini, tanpa batas menit.",
    ],
  },
  {
    kunci: "mttr", judul: "MTTR", arti: "Rata-rata lama memperbaiki satu alat (mean time to repair).",
    rumus: [{ tanda: "÷", a: "Jumlah jam dari perbaikan dimulai sampai selesai", b: "Jumlah perbaikan yang selesai" }],
    contoh: { cerita: "3 perbaikan selesai, lamanya 2, 4, dan 6 jam.", nilai: [{ a: "2 + 4 + 6 = 12 jam", b: "3", hasil: "4 jam" }] },
    aturan: ["Waktu menunggu sebelum perbaikan dimulai tidak masuk MTTR, tetapi masuk Downtime.", "Bila waktu mulai tidak tercatat, dihitung dari laporan masuk."],
    sumber: [
      "WHO IMMIS 2025 hlm. 42: rata-rata waktu memperbaiki alat setelah rusak.",
      "WHO 2011 hlm. 33: lama perbaikan dihitung dari mulai sampai selesai diperbaiki.",
      "Iadanza dkk. 2019, Tabel 3, menghitung sejak alat rusak (mean time to restoration). Cara itu memberi angka lebih besar.",
    ],
  },
  {
    kunci: "downtime", judul: "Downtime", arti: "Berapa lama alat tidak bisa dipakai karena rusak.",
    rumus: [{ nama: "Tiap alat", tanda: "−", a: "Waktu perbaikan selesai", b: "Waktu laporan masuk" }],
    contoh: { cerita: "Laporan masuk Senin 08.00, alat selesai Selasa 14.00.", nilai: [{ a: "Selasa 14.00", b: "Senin 08.00", hasil: "30 jam" }] },
    aturan: ["Angka di kartu adalah jumlah downtime semua alat.", "Perbaikan yang belum selesai dihitung sampai sekarang.", "Hanya jam di dalam periode yang dihitung.", "Dua laporan untuk alat yang sama tidak dihitung dua kali."],
    sumber: [
      "WHO IMMIS 2025 hlm. xiii: masa alat tidak tersedia untuk dipakai. Hlm. 54: karena pemeliharaan atau perbaikan.",
      "WHO 2011 hlm. 33 dan Iadanza dkk. 2019, Tabel 3, menyatakannya sebagai persen waktu. EMAS menampilkan jam.",
    ],
  },
  {
    kunci: "tepat", judul: "Selesai tepat waktu", arti: "Berapa persen perbaikan yang selesai dalam batas prioritasnya.",
    rumus: [{ tanda: "÷", a: "Perbaikan yang selesai dalam batas prioritas", b: "Perbaikan yang selesai + yang lewat batas dan belum selesai", persen: true }],
    contoh: { cerita: "8 perbaikan: 4 selesai dalam batas, 1 selesai terlambat, 3 lewat batas dan belum selesai.", nilai: [{ a: "4", b: "5 + 3 = 8", hasil: "50%" }] },
    aturan: ["Batas sejak laporan masuk: darurat 2 hari, mendesak 7 hari, rutin 30 hari, jangka panjang 90 hari.", "Perbaikan yang lewat batas dan belum selesai ikut membagi.", "Perbaikan yang belum selesai tetapi masih dalam batas tidak dihitung.", "Laporan yang belum dibuatkan perintah kerja tidak dihitung."],
    sumber: ["Batas hari: WHO IMMIS 2025 hlm. 42, Tabel 6.", "Persentasenya disusun EMAS dari batas itu. WHO tidak memuat rumusnya."],
  },
];

/** Bagian hasil indikator() yang dipakai untuk menunjukkan angka periode ini. */
export type BahanRumus = {
  patuh: { tepat: number; jatuh: number; persen: number | null };
  tanggap: { rataMenit: number | null; cepat: number; dinilai: number; persen: number | null };
  korektifSelesai: number; mttr: number | null; tepatWaktu: number | null; downtime: number; perAlat: unknown[];
  rincian: { menitTanggap: number; sudahTanggap: number; jamPerbaikan: number; tepat: number; tepatDinilai: number; lewatBelumSelesai: number };
};
/** Angka periode ini, satu per hitungan. null = belum ada data. Downtime hanya jumlahnya, karena selisihnya per alat. */
export function angkaRumus(k: BahanRumus): Record<KunciRumus, { nilai: (Nilai | null)[]; kalimat?: string }> {
  const r = k.rincian, persen = (n: number | null) => `${n ?? 0}%`;
  return {
    pm: { nilai: [k.patuh.jatuh ? { a: String(k.patuh.tepat), b: String(k.patuh.jatuh), hasil: persen(k.patuh.persen) } : null] },
    tanggap: { nilai: [
      r.sudahTanggap ? { a: `${ID(r.menitTanggap)} menit`, b: String(r.sudahTanggap), hasil: fmtMenit(k.tanggap.rataMenit) } : null,
      k.tanggap.dinilai ? { a: String(k.tanggap.cepat), b: String(k.tanggap.dinilai), hasil: persen(k.tanggap.persen) } : null,
    ] },
    mttr: { nilai: [k.korektifSelesai ? { a: jam(r.jamPerbaikan), b: String(k.korektifSelesai), hasil: fmtDurasiJam(k.mttr) } : null] },
    downtime: { nilai: [], kalimat: k.perAlat.length ? `Jumlah dari ${k.perAlat.length} alat: ${jam(k.downtime)}` : undefined },
    tepat: {
      nilai: [r.tepatDinilai ? { a: String(r.tepat), b: String(r.tepatDinilai), hasil: persen(k.tepatWaktu) } : null],
      kalimat: r.lewatBelumSelesai ? `Termasuk ${r.lewatBelumSelesai} perbaikan yang lewat batas dan belum selesai.` : undefined,
    },
  };
}
