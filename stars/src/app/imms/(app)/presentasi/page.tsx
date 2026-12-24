import { prisma } from "@/lib/prisma";
import { whereLingkup } from "@/lib/lingkup-alat";
import { AMBANG_EM, fmtJam, fmtMenit, indikator, penghitungEm } from "@/lib/imms";
import { auth } from "@/auth";
import { sesiBacaBerlaku } from "@/lib/imms-sesi";
import { Presentasi, type DataPresentasi } from "./presentasi";

export const metadata = { title: "Presentasi" };
export const dynamic = "force-dynamic";

/** Presentasi langsung EMAS: angka diambil saat ini dari basis data, diperbarui otomatis tiap menit. Tanpa login hanya angka ringkasan. */
export default async function HalamanPresentasi() {
  const sesi = await auth();
  const masuk = Boolean(sesi?.user) && (await sesiBacaBerlaku(sesi?.user?.peran));
  const kini = new Date(), awalBulan = new Date(kini.getFullYear(), kini.getMonth(), 1);
  const lk = await whereLingkup();
  const [alat, jatuhTempo, terlambat, keluhanBaru, woTerbuka, kpi, kor] = await Promise.all([
    prisma.alat.findMany({ where: { aktif: true, jenis: "Medik", ...lk }, select: { id: true, kondisi: true, statusOperasi: true, emFungsi: true, emRisiko: true, emPemeliharaan: true, emRiwayatAwal: true, kategoriInventaris: true } }),
    prisma.jadwalPreventif.count({ where: { aktif: true, berikutnya: { lte: new Date(kini.getTime() + 30 * 86_400_000) } } }),
    prisma.jadwalPreventif.count({ where: { aktif: true, berikutnya: { lt: kini } } }),
    prisma.permintaanKerja.count({ where: { status: { in: ["Baru", "Ditinjau"] } } }),
    prisma.perintahKerja.count({ where: { status: { in: ["Terbuka", "Dikerjakan"] } } }),
    indikator(awalBulan, new Date(kini.getFullYear(), kini.getMonth() + 1, 1)),
    masuk ? prisma.perintahKerja.findMany({ where: { jenis: "Korektif", status: { in: ["Terbuka", "Dikerjakan"] } }, orderBy: { createdAt: "asc" }, take: 6, select: { nomor: true, prioritas: true, alat: { select: { nama: true } }, deskripsi: true } }) : Promise.resolve([]),
  ]);
  const em = alat.map(await penghitungEm());
  const kondisi = new Map<string, number>();
  for (const a of alat) kondisi.set(a.kondisi, (kondisi.get(a.kondisi) ?? 0) + 1);
  const data: DataPresentasi = {
    waktu: kini.toISOString(), masuk,
    alat: alat.length, tidakOperasi: alat.filter((a) => a.statusOperasi !== "Beroperasi").length,
    kondisi: [...kondisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
    dinilai: em.filter((e) => e.lengkap).length, program: em.filter((e) => (e.total ?? 0) >= AMBANG_EM).length, ambang: AMBANG_EM,
    jatuhTempo, terlambat, keluhanBaru, woTerbuka,
    kpi: { kepatuhanPm: kpi.kepatuhanPm, tanggap: fmtMenit(kpi.tanggap.rataMenit), tanggapPersen: kpi.tanggap.persen, mttr: fmtJam(kpi.mttr), downtime: fmtJam(kpi.downtime), tepatWaktu: kpi.tepatWaktu, korektif: kpi.korektif },
    perbaikan: kor.map((w) => ({ nomor: w.nomor, nama: w.alat?.nama ?? w.deskripsi ?? "-", prioritas: w.prioritas })),
  };
  return <Presentasi d={data} />;
}
