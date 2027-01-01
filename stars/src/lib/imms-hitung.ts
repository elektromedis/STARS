/**
 * EMAS — hitungan murni (tanpa basis data) agar mudah diuji: nilai EM, interval jadwal, dan indikator kinerja.
 * Dasar: naskah skripsi 2.3.4 (Persamaan 2.1, Tabel 2.3), 3.3.5, dan Tabel 3.9; WHO Medical equipment maintenance
 * programme overview (2011) Lampiran A.1; WHO IMMIS 2025.
 */
import { AMBANG_EM, faktorRiwayat, intervalWho } from "./risiko-who";

export { AMBANG_EM };

const HARI = 86_400_000;
export const BULAN30 = 30 * 30.44 * HARI;
/** Toleransi "tepat waktu" pemeliharaan & inspeksi, dalam hari setelah jatuh tempo (0 = harus pada/sebelum tanggalnya). */
export const TOLERANSI_HARI = 0;
/** Target waktu tanggap layanan (naskah Tabel 3.9). */
export const TARGET_TANGGAP_MENIT = 15;

/** Interval inspeksi (bulan) dari nilai EM: 12–14 = 12, 15–18 = 6, ≥ 19 = 4. */
export const intervalDariEm = (total: number | null): number | null => intervalWho(total, null)?.inspeksiBulan ?? null;
/** Interval pemeliharaan terencana (bulan) dari kebutuhan pemeliharaan M: 4–5 = 6 bulan, 1–3 = 12 bulan. */
export const intervalPmDariEm = (total: number | null, m: number | null): number | null => intervalWho(total, m)?.pmBulan ?? null;
export const labelInterval = (b: number | null | undefined) => (b == null ? "Tidak dijadwalkan" : b === 12 ? "Setahun sekali" : b === 6 ? "Setahun dua kali" : b === 4 ? "Setahun tiga kali" : `Tiap ${b} bulan`);
export const bulanKeHari = (b: number) => Math.round(b * 30.44);

/** Pilihan skor H awal yang diisi teknisi (Tabel faktor riwayat kerusakan WHO). */
export const RIWAYAT_AWAL = [6, 4, 2, 1, 0].map((n) => faktorRiwayat(n));

export type SkorAlat = { emFungsi: number | null; emRisiko: number | null; emPemeliharaan: number | null; emRiwayatAwal: number | null };
export type NilaiEm = {
  f: number | null; a: number | null; m: number | null; h: number;
  /** Asal skor H yang dipakai: "awal" = skor teknisi, "otomatis" = hitungan 30 bulan. */
  asalH: "awal" | "otomatis"; hAwal: number | null; hOtomatis: number;
  kerusakan: number; total: number | null; interval: number | null; intervalPm: number | null; lengkap: boolean;
};

/**
 * EM = F + A + M + H. H awal ditetapkan teknisi; selama data perbaikan di sistem belum mencakup 30 bulan sejak
 * penilaian pertama, dipakai yang lebih tinggi antara H awal dan hitungan otomatis (catatan yang belum lengkap
 * tidak boleh menurunkan nilai). Setelah 30 bulan, H sepenuhnya otomatis.
 */
export function hitungEm(alat: SkorAlat, kerusakan30Bulan: number, dinilaiSejak?: Date | null, kini = new Date()): NilaiEm {
  const hOtomatis = faktorRiwayat(kerusakan30Bulan).nilai, hAwal = alat.emRiwayatAwal;
  const cukupData = dinilaiSejak != null && kini.getTime() - dinilaiSejak.getTime() >= BULAN30;
  const pakaiAwal = hAwal != null && !cukupData && hAwal > hOtomatis;
  const h = pakaiAwal ? hAwal : hOtomatis;
  const lengkap = alat.emFungsi != null && alat.emRisiko != null && alat.emPemeliharaan != null;
  const total = lengkap ? alat.emFungsi! + alat.emRisiko! + alat.emPemeliharaan! + h : null;
  return {
    f: alat.emFungsi, a: alat.emRisiko, m: alat.emPemeliharaan, h, asalH: pakaiAwal ? "awal" : "otomatis", hAwal, hOtomatis,
    kerusakan: kerusakan30Bulan, total, interval: intervalDariEm(total), intervalPm: intervalPmDariEm(total, alat.emPemeliharaan), lengkap,
  };
}

/** Prioritas & batas penyelesaian pemeliharaan korektif (WHO IMMIS 2025, contoh tabel prioritas). */
export const PRIORITAS_WHO: Record<string, { label: string; hari: number; ket: string }> = {
  Darurat: { label: "Darurat (emergent)", hari: 2, ket: "Kegagalan dapat menyebabkan kekurangan serius pelayanan pasien, atau alat kritis" },
  Tinggi: { label: "Mendesak (urgent)", hari: 7, ket: "Kegagalan dapat menyebabkan kekurangan serius pelayanan pasien" },
  Normal: { label: "Rutin (routine)", hari: 30, ket: "Tidak bekerja semestinya, tidak berpengaruh pada pelayanan pasien" },
  Rendah: { label: "Jangka panjang", hari: 90, ket: "Ditunda atas permintaan pengguna atau butuh waktu lama" },
};
export const batasSelesai = (dibuat: Date, prioritas: string) => new Date(dibuat.getTime() + (PRIORITAS_WHO[prioritas]?.hari ?? 30) * HARI);
/**
 * Perbaikan yang selesai dalam batas prioritasnya. Pembagi = semua yang sudah selesai + yang lewat batas dan belum selesai,
 * supaya alat yang lama tidak selesai ikut menurunkan angka (keputusan pengelola 1 Januari 2027). Yang masih dalam batas belum dinilai.
 */
export function tepatPrioritas(daftar: { lapor: Date; selesai: Date | null; prioritas: string }[], kini = new Date()) {
  const selesai = daftar.filter((k) => k.selesai), tepat = selesai.filter((k) => k.selesai! <= batasSelesai(k.lapor, k.prioritas)).length;
  const lewatBelum = daftar.filter((k) => !k.selesai && batasSelesai(k.lapor, k.prioritas) < kini).length, dinilai = selesai.length + lewatBelum;
  return { tepat, terlambat: selesai.length - tepat, lewatBelum, dinilai, persen: dinilai ? Math.round((tepat / dinilai) * 100) : null };
}

/** Nomor hari kalender WIB (UTC+7, tanpa musim panas). */
export const hariWib = (d: Date) => Math.floor((d.getTime() + 7 * 3_600_000) / HARI);

/* ───────── Kepatuhan jadwal ───────── */
export type KegiatanTerencana = { jatuhTempo: Date | null; tanggalSelesai: Date | null; status: string };
export type StatusTempo = "tepat" | "terlambat" | "berjalan";
/** Tepat = selesai pada/sebelum tanggal jatuh tempo (+ toleransi); berjalan = belum selesai dan belum lewat tempo. */
export function statusTempo(k: KegiatanTerencana, kini = new Date(), toleransi = TOLERANSI_HARI): StatusTempo | null {
  if (!k.jatuhTempo) return null;
  const batas = hariWib(k.jatuhTempo) + toleransi;
  if (k.status === "Selesai" && k.tanggalSelesai) return hariWib(k.tanggalSelesai) <= batas ? "tepat" : "terlambat";
  return hariWib(kini) > batas ? "terlambat" : "berjalan";
}
export function kepatuhan(daftar: KegiatanTerencana[], kini = new Date()) {
  const s = daftar.map((k) => statusTempo(k, kini));
  const tepat = s.filter((x) => x === "tepat").length, terlambat = s.filter((x) => x === "terlambat").length;
  return { tepat, terlambat, berjalan: s.filter((x) => x === "berjalan").length, jatuh: tepat + terlambat, persen: tepat + terlambat ? Math.round((tepat / (tepat + terlambat)) * 100) : null };
}

/* ───────── Kerusakan: waktu tanggap, MTTR, downtime ───────── */
export type Kerusakan = {
  alatId: number | null; nama: string; unit: string | null;
  /** Waktu laporan masuk (perintah kerja tanpa laporan: waktu dibuat). */
  lapor: Date;
  analisis: Date | null; mulai: Date | null; selesai: Date | null;
  prioritas: string;
};
export const menitTanggap = (k: { lapor: Date; analisis: Date | null }) => (k.analisis ? Math.max(0, (k.analisis.getTime() - k.lapor.getTime()) / 60_000) : null);

/** Persentase laporan yang ditanggapi ≤ target. Laporan yang belum ditanggapi dan sudah lewat target dihitung gagal. */
export function waktuTanggap(daftar: Kerusakan[], kini = new Date()) {
  const menit = daftar.map(menitTanggap).filter((m): m is number => m != null);
  const cepat = menit.filter((m) => m <= TARGET_TANGGAP_MENIT).length;
  const luput = daftar.filter((k) => !k.analisis && !k.selesai && kini.getTime() - k.lapor.getTime() > TARGET_TANGGAP_MENIT * 60_000).length;
  const n = menit.length + luput;
  return { rataMenit: menit.length ? Math.round((menit.reduce((a, b) => a + b, 0) / menit.length) * 10) / 10 : null, cepat, dinilai: n, belum: luput, persen: n ? Math.round((cepat / n) * 100) : null };
}

export type DowntimeAlat = { alatId: number | null; nama: string; unit: string | null; kejadian: number; jam: number; berjalan: boolean };
/**
 * Downtime per alat dalam periode: dari laporan masuk sampai perbaikan selesai, dipotong ke batas periode; yang belum
 * selesai dihitung sampai sekarang. Laporan yang bertumpuk untuk alat yang sama tidak dihitung dua kali.
 */
export function downtimePerAlat(daftar: Kerusakan[], dari: Date, sampai: Date, kini = new Date()): DowntimeAlat[] {
  const ujung = Math.min(sampai.getTime(), kini.getTime());
  const grup = new Map<string, Kerusakan[]>();
  daftar.forEach((k, i) => { const g = k.alatId == null ? `x${i}` : String(k.alatId); grup.set(g, [...(grup.get(g) ?? []), k]); });
  const hasil: DowntimeAlat[] = [];
  for (const isi of grup.values()) {
    const rentang = isi.map((k) => [Math.max(k.lapor.getTime(), dari.getTime()), Math.min((k.selesai ?? kini).getTime(), ujung)] as [number, number]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
    if (!rentang.length) continue;
    let ms = 0, [awal, akhir] = rentang[0];
    for (const [a, b] of rentang.slice(1)) { if (a > akhir) { ms += akhir - awal; [awal, akhir] = [a, b]; } else akhir = Math.max(akhir, b); }
    ms += akhir - awal;
    hasil.push({ alatId: isi[0].alatId, nama: isi[0].nama, unit: isi[0].unit, kejadian: rentang.length, jam: Math.round((ms / 3_600_000) * 10) / 10, berjalan: isi.some((k) => !k.selesai) });
  }
  return hasil.sort((a, b) => b.jam - a.jam);
}

/** Lama dalam kata: "8 menit", "3,5 jam", "4,2 hari". */
export function fmtMenit(m: number | null | undefined): string {
  if (m == null) return "—";
  const k = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 1 });
  return m < 60 ? `${k(Math.round(m))} menit` : m < 48 * 60 ? `${k(m / 60)} jam` : `${k(m / 1440)} hari`;
}
export const fmtDurasiJam = (j: number | null | undefined) => fmtMenit(j == null ? null : j * 60);
/** Tanggal & jam WIB ringkas untuk berkas laporan: "2026-12-24 08.15". */
export const tglWaktu = (d: Date | null | undefined) => (d ? new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 16).replace("T", " ").replace(":", ".") : "");
