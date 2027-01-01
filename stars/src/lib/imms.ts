/**
 * EMAS (STARS IMMS) — logika inti aplikasi Inventaris & Pemeliharaan (domain terpisah).
 *  • Alur kerja: Permenkes 65/2016 Standar Pelayanan Elektromedik (pemeliharaan terencana, inspeksi, perbaikan).
 *  • Kerangka data & indikator: WHO Inventory and Maintenance Management Information System (IMMIS) 2025.
 *  • Nilai EM = F + A + M + H (Fennigkoh & Smith); rumus & indikator murni ada di imms-hitung.ts.
 * Modul server biasa (bukan "use client").
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { BULAN30, batasSelesai, bulanKeHari, downtimePerAlat, hitungEm, kepatuhan, waktuTanggap, type Kerusakan } from "./imms-hitung";
import { lamaKegiatan, pilihTempo } from "./hari-kerja";

export * from "./imms-hitung";

const HARI = 86_400_000;

/** Jumlah perbaikan (WO korektif selain Batal) per alat dalam 30 bulan terakhir. */
export async function kerusakanPerAlat(alatIds?: number[]) {
  const rows = await prisma.perintahKerja.groupBy({
    by: ["alatId"],
    where: { jenis: "Korektif", status: { not: "Batal" }, createdAt: { gte: new Date(Date.now() - BULAN30) }, ...(alatIds ? { alatId: { in: alatIds } } : { alatId: { not: null } }) },
    _count: { _all: true },
  });
  return new Map(rows.map((r) => [r.alatId as number, r._count._all]));
}

/** Tanggal penilaian EM pertama per alat = awal terkumpulnya data perbaikan (skor H awal berlaku 30 bulan sejak itu). */
export async function dinilaiSejak(alatIds?: number[]) {
  const rows = await prisma.riwayatEm.groupBy({ by: ["alatId"], where: alatIds ? { alatId: { in: alatIds } } : {}, _min: { waktu: true } });
  return new Map(rows.map((r) => [r.alatId, r._min.waktu]));
}

/** Penghitung nilai EM untuk banyak alat sekaligus (jumlah perbaikan & tanggal penilaian diambil sekali). */
export async function penghitungEm(alatIds?: number[]) {
  const [rusak, sejak] = await Promise.all([kerusakanPerAlat(alatIds), dinilaiSejak(alatIds)]);
  return (a: { id: number; emFungsi: number | null; emRisiko: number | null; emPemeliharaan: number | null; emRiwayatAwal: number | null }) => hitungEm(a, rusak.get(a.id) ?? 0, sejak.get(a.id));
}

/**
 * Hitung ulang EM satu alat, simpan riwayatnya bila berubah, lalu sesuaikan dua jadwal otomatis (inspeksi &
 * pemeliharaan terencana). Alat EM < 12 → jadwal otomatis dinonaktifkan. Baris riwayat baru selalu belum divalidasi.
 */
export async function perbaruiEm(alatId: number, sebab: string, oleh?: string | null) {
  const alat = await prisma.alat.findUnique({ where: { id: alatId }, select: { id: true, emFungsi: true, emRisiko: true, emPemeliharaan: true, emRiwayatAwal: true } });
  if (!alat) return null;
  const n = (await penghitungEm([alatId]))(alat);
  if (!n.lengkap) return n;
  const akhir = await prisma.riwayatEm.findFirst({ where: { alatId }, orderBy: [{ waktu: "desc" }, { id: "desc" }] });
  const berubah = !akhir || akhir.total !== n.total || akhir.fungsi !== n.f || akhir.aplikasi !== n.a || akhir.pemeliharaan !== n.m || (sebab === "Penilaian" && akhir.riwayatAwal !== n.hAwal);
  if (berubah) {
    await prisma.riwayatEm.create({ data: { alatId, fungsi: n.f!, aplikasi: n.a!, pemeliharaan: n.m!, riwayat: n.h, riwayatAwal: n.hAwal, total: n.total!, kerusakan: n.kerusakan, intervalBulan: n.interval, sebab, oleh: oleh ?? null } });
  }
  await prisma.alat.update({ where: { id: alatId }, data: { emDinilaiPada: new Date() } });
  await sinkronJadwal(alatId, "Inspeksi", n.interval);
  await sinkronJadwal(alatId, "Preventif", n.intervalPm);
  return n;
}

export type JenisKegiatan = "Inspeksi" | "Preventif";
export const JADWAL_EMAS: Record<JenisKegiatan, string> = { Inspeksi: "IMMS: Inspeksi", Preventif: "IMMS: Pemeliharaan terencana" };
export const labelKegiatan = (j: string | null | undefined) => (j === "Inspeksi" ? "Inspeksi" : j === "Preventif" ? "Pemeliharaan terencana" : "Belum dipilah");
/** Nama jadwal untuk ditampilkan (tanpa awalan teknis "IMMS:"). */
export const namaJadwal = (n: string) => n.replace(/^IMMS:\s*/, "");
export const CEKLIS_TERENCANA = [
  "Persiapan: bahan habis pakai, prosedur pemeliharaan, aksesoris",
  "Pembersihan",
  "Pelumasan (bila ada bagian bergerak)",
  "Penggantian aksesoris yang mencapai batas usia pakai",
  "Uji fungsi setelah pemeliharaan",
].join("\n");

/**
 * Jatuh tempo berikutnya untuk satu jadwal EMAS: hari kerja yang jam efektifnya masih cukup, dihitung dari jadwal EMAS
 * lain yang aktif. `batas` = tanggal paling lambat (bawaan: sasaran, agar interval tidak terlampaui).
 */
export async function tempoBerikut(j: { id?: number; alatId: number; jenisKegiatan: string | null }, sasaran: Date, batas = sasaran): Promise<Date> {
  const [alat, lain] = await Promise.all([
    prisma.alat.findUnique({ where: { id: j.alatId }, select: { nama: true, emPemeliharaan: true } }),
    prisma.jadwalPreventif.findMany({
      where: { aktif: true, jenisKegiatan: { not: null }, berikutnya: { gte: new Date(), lte: new Date(batas.getTime() + HARI) }, alat: { aktif: true }, ...(j.id ? { id: { not: j.id } } : {}) },
      select: { berikutnya: true, jenisKegiatan: true, alat: { select: { nama: true, emPemeliharaan: true } } },
    }),
  ]);
  const beban = lain.map((x) => ({ tanggal: x.berikutnya!, jam: lamaKegiatan(x.alat.nama, x.alat.emPemeliharaan, x.jenisKegiatan === "Inspeksi") }));
  return pilihTempo(sasaran, lamaKegiatan(alat?.nama ?? "", alat?.emPemeliharaan ?? null, j.jenisKegiatan === "Inspeksi"), beban, new Date(), batas);
}

async function sinkronJadwal(alatId: number, jenis: JenisKegiatan, bulan: number | null) {
  const nama = JADWAL_EMAS[jenis];
  const ada = await prisma.jadwalPreventif.findFirst({ where: { alatId, nama } });
  if (bulan == null) {
    if (ada?.aktif) await prisma.jadwalPreventif.update({ where: { id: ada.id }, data: { aktif: false } });
    return;
  }
  const intervalHari = bulanKeHari(bulan), kini = Date.now(), pekanDepan = new Date(kini + 7 * HARI);
  if (ada && ada.aktif && ada.intervalHari === intervalHari) return;
  // Dasar jatuh tempo: pelaksanaan terakhir jenis kegiatan itu (termasuk hasil sinkron SIMGPS). Jadwal baru yang sudah lewat → 7 hari lagi.
  const akhir = ada?.terakhir ?? (await prisma.perintahKerja.findFirst({ where: { alatId, jenis, status: "Selesai", tanggalSelesai: { not: null } }, orderBy: { tanggalSelesai: "desc" }, select: { tanggalSelesai: true } }))?.tanggalSelesai ?? null;
  const hitung = akhir ? new Date(akhir.getTime() + intervalHari * HARI) : pekanDepan;
  const sudahLewat = ada?.aktif && ada.berikutnya && ada.berikutnya.getTime() < kini ? ada.berikutnya : null; // yang sudah terlambat tetap terlambat
  const sasaran = hitung.getTime() > kini ? hitung : pekanDepan;
  // Jadwal baru tanpa dasar tanggal boleh mundur sampai satu interval agar beban harian tidak menumpuk.
  const berikutnya = sudahLewat && sasaran === pekanDepan ? sudahLewat : await tempoBerikut({ id: ada?.id, alatId, jenisKegiatan: jenis }, sasaran, sasaran === pekanDepan ? new Date(kini + intervalHari * HARI) : sasaran);
  const isi = { intervalHari, berikutnya, terakhir: akhir, aktif: true, divalidasiOleh: null, divalidasiPada: null };
  if (ada) await prisma.jadwalPreventif.update({ where: { id: ada.id }, data: isi });
  else await prisma.jadwalPreventif.create({ data: { alatId, nama, jenisKegiatan: jenis, checklist: jenis === "Preventif" ? CEKLIS_TERENCANA : null, ...isi } });
}

/** Tahap alur perbaikan (Permenkes 65/2016, diagram alur perbaikan) dari isian perintah kerja. */
export const TAHAP_PERBAIKAN = ["Laporan keluhan", "Analisis kerusakan", "Usulan & persetujuan", "Pelaksanaan perbaikan", "Uji fungsi", "Selesai"] as const;
export function tahapPerbaikan(w: { status: string; analisis: string | null; usulanStatus: string | null; ujiFungsi: string | null; tanggalMulai: Date | null }) {
  if (w.status === "Selesai") return 5;
  if (w.ujiFungsi) return 4;
  if (w.tanggalMulai || w.usulanStatus === "Disetujui") return 3;
  if (w.usulanStatus) return 2;
  if (w.analisis) return 1;
  return 0;
}

const jam = (ms: number) => Math.round((ms / 3_600_000) * 10) / 10;

/**
 * Bahan indikator satu periode (opsional satu unit kerja). Waktu laporan masuk = laporan keluhan dibuat, bukan saat diterima teknisi.
 *  • kerusakan : laporan & perbaikan yang MASUK pada periode ini;
 *  • berjalan  : laporan & perbaikan yang sempat berjalan pada periode ini (dasar downtime);
 *  • terencana : pemeliharaan & inspeksi yang jatuh tempo / dikerjakan pada periode ini;
 *  • tunggakan : perintah kerja dari periode sebelumnya yang sampai kini belum selesai (ikut dihitung "tertunda").
 */
export async function bahanIndikator(dari: Date, sampai: Date, unitId?: number | null, kini = new Date()) {
  const { whereLingkup, whereViaAlatOpsional } = await import("./lingkup-alat");
  const lk = await whereLingkup(), lkOpsional = await whereViaAlatOpsional();
  const unitWo: Prisma.PerintahKerjaWhereInput = unitId ? { OR: [{ alat: { unitKerjaId: unitId } }, { alatId: null, permintaan: { unitKerjaId: unitId } }] } : {};
  const pilihAlat = { select: { nama: true, kode: true, unitKerja: { select: { nama: true } } } } as const;
  const pilihTerencana = { nomor: true, jenis: true, status: true, biaya: true, ujiFungsi: true, createdAt: true, jatuhTempo: true, tanggalSelesai: true, jadwalBelumValid: true, alat: pilihAlat } as const;
  const [wo, laporan, terencana, jadwal, terencanaLama] = await Promise.all([
    prisma.perintahKerja.findMany({
      where: { AND: [lkOpsional, unitWo, { OR: [{ tanggalSelesai: null }, { tanggalSelesai: { gte: dari } }] }, { OR: [{ permintaan: { createdAt: { lt: sampai } } }, { permintaanId: null, createdAt: { lt: sampai } }] }], jenis: "Korektif", status: { not: "Batal" } },
      select: { nomor: true, status: true, prioritas: true, biaya: true, ujiFungsi: true, deskripsi: true, createdAt: true, analisisPada: true, tanggalMulai: true, tanggalSelesai: true, alatId: true, alat: pilihAlat, permintaan: { select: { createdAt: true, namaAlat: true, unitKerja: { select: { nama: true } } } } },
    }),
    prisma.permintaanKerja.findMany({
      where: { ...lkOpsional, ...(unitId ? { unitKerjaId: unitId } : {}), createdAt: { lt: sampai }, OR: [{ createdAt: { gte: dari } }, { perintah: null, status: { in: ["Baru", "Ditinjau"] } }] },
      select: { nomor: true, status: true, prioritas: true, createdAt: true, namaAlat: true, alatId: true, alat: pilihAlat, unitKerja: { select: { nama: true } }, perintah: { select: { id: true } } },
    }),
    prisma.perintahKerja.findMany({
      where: { AND: [lkOpsional, unitWo, { OR: [{ jatuhTempo: { gte: dari, lt: sampai } }, { jatuhTempo: null, tanggalSelesai: { gte: dari, lt: sampai } }, { jatuhTempo: null, tanggalSelesai: null, createdAt: { gte: dari, lt: sampai } }] }], jenis: { in: ["Preventif", "Inspeksi"] }, status: { not: "Batal" } },
      select: pilihTerencana,
    }),
    prisma.jadwalPreventif.findMany({
      where: { aktif: true, berikutnya: { gte: dari, lt: sampai }, alat: { ...lk, aktif: true, ...(unitId ? { unitKerjaId: unitId } : {}) }, perintah: { none: { status: { in: ["Terbuka", "Dikerjakan"] } } } },
      select: { berikutnya: true, jenisKegiatan: true, nama: true, alat: pilihAlat },
    }),
    prisma.perintahKerja.findMany({
      where: { AND: [lkOpsional, unitWo, { OR: [{ jatuhTempo: { lt: dari } }, { jatuhTempo: null, createdAt: { lt: dari } }] }], jenis: { in: ["Preventif", "Inspeksi"] }, status: { in: ["Terbuka", "Dikerjakan"] } },
      select: pilihTerencana,
    }),
  ]);
  const semuaRusak = [
    ...wo.map((w) => ({
      alatId: w.alatId, nama: w.alat ? `${w.alat.nama} (${w.alat.kode})` : w.permintaan?.namaAlat ?? w.deskripsi, unit: w.alat?.unitKerja.nama ?? w.permintaan?.unitKerja?.nama ?? null,
      lapor: w.permintaan?.createdAt ?? w.createdAt, analisis: w.analisisPada, mulai: w.tanggalMulai, selesai: w.tanggalSelesai ?? (w.status === "Selesai" ? w.createdAt : null), prioritas: w.prioritas, wo: w,
    })),
    ...laporan.filter((l) => !l.perintah && ["Baru", "Ditinjau"].includes(l.status)).map((l) => ({
      alatId: l.alatId, nama: l.alat ? `${l.alat.nama} (${l.alat.kode})` : l.namaAlat, unit: l.alat?.unitKerja.nama ?? l.unitKerja?.nama ?? null,
      lapor: l.createdAt, analisis: null, mulai: null, selesai: null, prioritas: l.prioritas, wo: null,
    })),
  ] satisfies (Kerusakan & { wo: (typeof wo)[number] | null })[];
  const berjalan = semuaRusak.filter((k) => k.lapor < sampai);
  return {
    kerusakan: berjalan.filter((k) => k.lapor >= dari), berjalan, laporan: laporan.filter((l) => l.createdAt >= dari),
    tunggakan: { kerusakan: berjalan.filter((k) => k.lapor < dari && k.wo && !k.selesai), terencana: terencanaLama },
    terencana, jadwalLuput: jadwal.filter((j) => j.berikutnya! < kini),
  };
}

/** Indikator kinerja utama (WHO IMMIS 2025 & naskah Tabel 3.9). Lama tanggap dalam menit, lainnya dalam jam. */
export async function indikator(dari: Date, sampai: Date, unitId?: number | null, bahan?: Awaited<ReturnType<typeof bahanIndikator>>) {
  const kini = new Date();
  const b = bahan ?? (await bahanIndikator(dari, sampai, unitId, kini));
  const kor = b.kerusakan.filter((k) => k.wo), selesai = kor.filter((k) => k.selesai);
  const mttr = selesai.length ? jam(selesai.reduce((s, k) => s + Math.max(0, k.selesai!.getTime() - (k.mulai ?? k.lapor).getTime()), 0) / selesai.length) : null;
  const tepat = selesai.filter((k) => k.selesai! <= batasSelesai(k.lapor, k.prioritas)).length;
  const perAlat = downtimePerAlat(b.berjalan, dari, sampai, kini);
  const patuh = kepatuhan([...b.terencana, ...b.jadwalLuput.map((j) => ({ jatuhTempo: j.berikutnya, tanggalSelesai: null, status: "Terbuka" }))], kini);
  const alatRusak = new Set(kor.map((k) => k.alatId).filter(Boolean)).size;
  const jamPeriode = jam(Math.min(sampai.getTime(), Math.max(kini.getTime(), dari.getTime())) - dari.getTime());
  const tunggakan = b.tunggakan.kerusakan.length + b.tunggakan.terencana.length;
  const semuaWo = [...kor.map((k) => k.wo!), ...b.terencana];
  const tanggapan = b.kerusakan.map(menitTanggap).filter((m): m is number => m != null);
  return {
    laporan: b.laporan.length, laporanDitolak: b.laporan.filter((l) => l.status === "Ditolak").length,
    korektif: kor.length, korektifSelesai: selesai.length,
    terencana: b.terencana.length, terencanaSelesai: b.terencana.filter((w) => w.status === "Selesai").length,
    woSelesai: semuaWo.filter((w) => w.status === "Selesai").length, woTertunda: semuaWo.filter((w) => w.status !== "Selesai").length + tunggakan, tunggakan,
    /** Selesai tanpa tanggal jatuh tempo (mis. riwayat SIMGPS/TRILUX): tidak dapat dinilai tepat waktu, jadi di luar persentase. */
    tanpaTempo: b.terencana.filter((w) => !w.jatuhTempo && w.status === "Selesai").length,
    patuh, kepatuhanPm: patuh.persen, tepatWaktu: selesai.length ? Math.round((tepat / selesai.length) * 100) : null,
    tanggap: waktuTanggap(b.kerusakan, kini), mttr, perAlat, downtime: Math.round(perAlat.reduce((s, a) => s + a.jam, 0) * 10) / 10,
    mtbf: kor.length && alatRusak ? Math.round(((jamPeriode * alatRusak) / kor.length) * 10) / 10 : null,
    biaya: semuaWo.reduce((s, w) => s + (w.biaya ?? 0), 0),
    /** Angka pembentuk indikator, hanya untuk ditampilkan di "Cara menghitung" (rumus-indikator.ts). */
    rincian: {
      menitTanggap: Math.round(tanggapan.reduce((s, m) => s + m, 0) * 10) / 10, sudahTanggap: tanggapan.length,
      jamPerbaikan: jam(selesai.reduce((s, k) => s + Math.max(0, k.selesai!.getTime() - (k.mulai ?? k.lapor).getTime()), 0)),
      tepat, lewatBelumSelesai: kor.filter((k) => !k.selesai && batasSelesai(k.lapor, k.prioritas) < kini).length,
    },
  };
}

export const fmtTgl = (d: Date | null | undefined) => (d ? new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Jakarta" }).format(d) : "—");
export const fmtJam = (d: Date | string) => new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(d)) + " WIB";
export const fmtRp = (n: number | null | undefined) => (n == null ? "—" : new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n));
