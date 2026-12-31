/** Data dan susunan Presentasi EMAS (halaman, pengubah, dan berkas PowerPoint memakai sumber yang sama). Server saja. */
import { prisma } from "@/lib/prisma";
import { periode } from "@/lib/imms-laporan";
import { whereLingkup } from "@/lib/lingkup-alat";
import { AMBANG_EM, fmtDurasiJam, fmtMenit, indikator, penghitungEm } from "@/lib/imms";
import { auth } from "@/auth";
import { sesiBacaBerlaku } from "@/lib/imms-sesi";
import { profilPresentasi } from "@/lib/profil-server";
import { wajibGantiSandi } from "@/lib/wajib-sandi";
import { bacaPengaturan } from "@/lib/pengaturan";
import { bacaIsiDek, dekBawaan, type Dek } from "@/lib/dek-emas";
import type { DataPresentasi } from "@/app/imms/(app)/presentasi/presentasi";

export const kunciDek = (id: number) => `emas-presentasi:${id}`;
export const bacaDek = async (id: number): Promise<Dek> => bacaIsiDek(await bacaPengaturan(kunciDek(id)));

/**
 * Isi presentasi mengikuti akun yang masuk: slide profil miliknya, susunan miliknya, dan untuk Pengguna ruangan hanya data unitnya.
 * Tanpa login (juga Tamu/Dosen) hanya angka ringkasan dengan susunan bawaan, tanpa profil.
 */
export async function siapkanPresentasi(): Promise<{ data: DataPresentasi; dek: Dek; id: number | null; unduh: boolean }> {
  const sesi = await auth();
  const masuk = Boolean(sesi?.user) && (await sesiBacaBerlaku(sesi?.user?.peran, sesi?.user?.id)) && !(await wajibGantiSandi(sesi?.user?.id));
  const profil = masuk ? await profilPresentasi(sesi!.user) : null, id = profil ? Number(sesi!.user.id) : null;
  const [data, dek] = await Promise.all([kumpulkan(masuk, profil), id ? bacaDek(id) : dekBawaan()]);
  return { data, dek, id, unduh: id != null || (masuk && sesi!.user.peran === "Dosen" && Number(sesi!.user.id) > 0) }; // akun dosen: tanpa profil, tetapi boleh mengunduh
}

async function kumpulkan(masuk: boolean, profil: Awaited<ReturnType<typeof profilPresentasi>>): Promise<DataPresentasi> {
  // Batas unit dibaca dari basis data (bukan token sesi), jadi pindah unit langsung berlaku.
  const unit = profil?.unitId ?? null;
  const kini = new Date(), bulanIni = periode(undefined);
  const lk = { ...(await whereLingkup()), ...(unit ? { unitKerjaId: unit } : {}) };
  const jadwalUnit = unit ? { alat: { ...lk, aktif: true } } : {}, woUnit = unit ? { OR: [{ alat: { unitKerjaId: unit } }, { alatId: null, permintaan: { unitKerjaId: unit } }] } : {};
  const [alat, jatuhTempo, terlambat, keluhanBaru, woTerbuka, kpi, kor] = await Promise.all([
    prisma.alat.findMany({ where: { aktif: true, jenis: "Medik", ...lk }, select: { id: true, kondisi: true, statusOperasi: true, emFungsi: true, emRisiko: true, emPemeliharaan: true, emRiwayatAwal: true, kategoriInventaris: true } }),
    prisma.jadwalPreventif.count({ where: { aktif: true, ...jadwalUnit, berikutnya: { lte: new Date(kini.getTime() + 30 * 86_400_000) } } }),
    prisma.jadwalPreventif.count({ where: { aktif: true, ...jadwalUnit, berikutnya: { lt: kini } } }),
    prisma.permintaanKerja.count({ where: { status: { in: ["Baru", "Ditinjau"] }, ...(unit ? { unitKerjaId: unit } : {}) } }),
    prisma.perintahKerja.count({ where: { ...woUnit, status: { in: ["Terbuka", "Dikerjakan"] } } }),
    indikator(bulanIni.dari, bulanIni.sampai, unit),
    masuk ? prisma.perintahKerja.findMany({ where: { ...woUnit, jenis: "Korektif", status: { in: ["Terbuka", "Dikerjakan"] } }, orderBy: { createdAt: "asc" }, take: 6, select: { nomor: true, prioritas: true, alat: { select: { nama: true } }, deskripsi: true } }) : Promise.resolve([]),
  ]);
  const em = alat.map(await penghitungEm());
  const kondisi = new Map<string, number>();
  for (const a of alat) kondisi.set(a.kondisi, (kondisi.get(a.kondisi) ?? 0) + 1);
  return {
    waktu: kini.toISOString(), masuk, unit: unit ? profil!.isi.unit : null, profil: profil?.isi ?? null,
    alat: alat.length, tidakOperasi: alat.filter((a) => a.statusOperasi !== "Beroperasi").length,
    kondisi: [...kondisi.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4),
    dinilai: em.filter((e) => e.lengkap).length, program: em.filter((e) => (e.total ?? 0) >= AMBANG_EM).length, ambang: AMBANG_EM,
    jatuhTempo, terlambat, keluhanBaru, woTerbuka,
    kpi: { kepatuhanPm: kpi.kepatuhanPm, tanggap: fmtMenit(kpi.tanggap.rataMenit), tanggapPersen: kpi.tanggap.persen, mttr: fmtDurasiJam(kpi.mttr), downtime: fmtDurasiJam(kpi.downtime), tepatWaktu: kpi.tepatWaktu, korektif: kpi.korektif },
    perbaikan: kor.map((w) => ({ nomor: w.nomor, nama: w.alat?.nama ?? w.deskripsi ?? "-", prioritas: w.prioritas })),
  };
}
