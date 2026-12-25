/**
 * EMAS — hari kerja elektromedik & pemilihan tanggal jatuh tempo (hitungan murni, tanpa basis data).
 * Hari kerja: Senin–Kamis 07.30–16.00, Jumat 07.30–16.30, jam efektif 5 jam sehari. Sabtu, Minggu, libur nasional,
 * dan cuti bersama tidak dijadwalkan.
 */
const HARI = 86_400_000, WIB = 7 * 3_600_000;

/**
 * Libur nasional & cuti bersama (SKB 3 Menteri), "BBTT" per tahun. TAMBAHKAN tahun baru begitu SKB-nya terbit:
 * tahun yang belum ada di sini hanya menghindari akhir pekan.
 */
const LIBUR: Record<number, string> = {
  2027: "0101 0105 0206 0308 0310 0311 0326 0328 0501 0506 0517 0520 0601 0606 0815 0817 1225 1226" // libur nasional
    + " 0205 0309 0312 0315 0325 0518 0519 1224", // cuti bersama
};

export const JAM_EFEKTIF = 5;
/** Nomor hari kalender WIB (sama dengan hariWib di imms-hitung). */
const nomorHari = (d: Date) => Math.floor((d.getTime() + WIB) / HARI);
const kalender = (n: number) => new Date(n * HARI); // tengah malam UTC pada tanggal WIB itu
/** Batas akhir hari kerja (jam pulang WIB): 16.00, Jumat 16.30. */
const jamPulang = (n: number) => new Date(n * HARI + (kalender(n).getUTCDay() === 5 ? 16.5 : 16) * 3_600_000 - WIB);

function kerja(n: number): boolean {
  const d = kalender(n), h = d.getUTCDay();
  if (h === 0 || h === 6) return false;
  return !(LIBUR[d.getUTCFullYear()] ?? "").split(" ").includes(d.toISOString().slice(5, 10).replace("-", ""));
}
export const hariKerja = (d: Date) => kerja(nomorHari(d));

/** Jam kerja [inspeksi, pemeliharaan] per jenis alat: WHO Medical equipment maintenance programme overview (2011), Lampiran C Bagan A. */
const JAM_WHO: [RegExp, number, number][] = [
  [/cardiotocograph/i, 0.75, 0.75], [/usg|ultrasonograph/i, 3, 5], [/infant radiant warmer/i, 0.75, 1],
  [/ox[iy]met/i, 0.3, 0.4], [/blanket warmer/i, 0.5, 1], [/patient monitor|vital sign/i, 0.75, 1],
  [/doppler/i, 0.3, 0.3], [/syringe pump/i, 0.5, 0.75], [/\besu\//i, 1, 1],
];
/** Perkiraan lama satu kegiatan (jam). Jenis di luar Bagan A memakai kelas Bagan B (0,3 / 0,5 / 1 jam) menurut kebutuhan pemeliharaan M. */
export function lamaKegiatan(nama: string, m: number | null, inspeksi: boolean): number {
  const w = JAM_WHO.find(([pola]) => pola.test(nama));
  if (w) return inspeksi ? w[1] : w[2];
  return (m ?? 3) >= 4 ? 1 : (m ?? 3) === 3 ? 0.5 : 0.3;
}

export type Beban = { tanggal: Date; jam: number };
/**
 * Jatuh tempo pada hari kerja terdekat dengan sasaran yang jam efektifnya masih cukup, paling cepat besok dan paling
 * lambat `batas` (bawaan: sasaran, sehingga interval tidak pernah terlampaui). Bila semua hari penuh, dipakai hari
 * kerja terdekat; bila tidak ada hari kerja sampai `batas`, hari kerja pertama sesudahnya.
 */
export function pilihTempo(sasaran: Date, jam: number, beban: Beban[], kini = new Date(), batas = sasaran): Date {
  const isi = new Map<number, number>();
  for (const b of beban) { const n = nomorHari(b.tanggal); isi.set(n, (isi.get(n) ?? 0) + b.jam); }
  const s = nomorHari(sasaran), awal = nomorHari(kini) + 1, akhir = nomorHari(batas);
  const calon: number[] = [];
  for (let n = awal; n <= akhir; n++) if (kerja(n)) calon.push(n);
  calon.sort((a, b) => Math.abs(a - s) - Math.abs(b - s) || a - b);
  const muat = calon.find((n) => (isi.get(n) ?? 0) + jam <= JAM_EFEKTIF + 1e-9) ?? calon[0];
  if (muat != null) return jamPulang(muat);
  let n = Math.max(awal, akhir + 1);
  while (!kerja(n)) n++;
  return jamPulang(n);
}
