/**
 * Pengingat tambahan di lonceng notifikasi (dihitung langsung dari data, tanpa tabel tersendiri):
 *  - TUGAS yang perlu diselesaikan: WO belum ada teknisi, usulan WO menunggu persetujuan, laporan kerusakan tanpa perkembangan,
 *    antrean review SIMGPS (alat, ruangan, konflik), preventive SIMGPS menunggu persetujuan, sinkron SIMGPS bermasalah.
 *  - SELESAI (48 jam terakhir): perintah kerja & laporan kerusakan selesai, kalibrasi dicatat, relokasi/mutasi selesai, sinkron SIMGPS.
 * Butir SIMGPS & persetujuan usulan hanya untuk Admin ke atas; selebihnya mengikuti batas unit Viewer.
 */
import { prisma } from "./prisma";
import { LAPORAN_BATAL, USULAN_MENUNGGU } from "./perintah-batal";
import { batasUnit } from "./pemeliharaan-ringkasan";
import { cukup } from "./peran";
import type { ItemNotif } from "./notifikasi-jenis";

const HARI = 86_400_000;
const tgl = (d: Date) => d.toISOString().slice(0, 10);

export async function notifikasiTugasDanSelesai(o: { unit: string | null; peran: string | null }): Promise<ItemNotif[]> {
  const b = batasUnit(o.unit);
  const kini = new Date();
  const hariIni = new Date(`${tgl(kini)}T00:00:00Z`).toISOString();
  const sejak48 = new Date(kini.getTime() - 2 * HARI);
  const admin = cukup(o.peran, "Admin");
  const item: ItemNotif[] = [];

  /* ── Tugas yang perlu diselesaikan ── */
  const [tanpaTeknisi, usulan, macet] = await Promise.all([
    prisma.perintahKerja.count({ where: { ...b.perintah, status: "Terbuka", teknisiId: null } }),
    admin ? prisma.perintahKerja.count({ where: { ...b.perintah, ...USULAN_MENUNGGU } }) : Promise.resolve(0),
    prisma.permintaanKerja.count({ where: { ...b.permintaan, status: { in: ["Ditinjau", "Diproses"] }, NOT: LAPORAN_BATAL, updatedAt: { lt: new Date(kini.getTime() - 7 * HARI) } } }),
  ]);
  if (tanpaTeknisi) item.push({
    id: `tugas-wo-tanpa-teknisi-${tgl(kini)}-${tanpaTeknisi}`, jenis: "tugas", judul: "Perintah kerja belum ada teknisi",
    isi: `${tanpaTeknisi} perintah kerja berstatus Terbuka belum ditugaskan ke teknisi.`, waktu: hariIni, href: "/admin/pemeliharaan", tingkat: "peringatan",
  });
  if (usulan) item.push({
    id: `tugas-usulan-${tgl(kini)}-${usulan}`, jenis: "tugas", judul: "Usulan perintah kerja menunggu persetujuan",
    isi: `${usulan} usulan (mis. biaya/suku cadang/pihak ketiga) menunggu keputusan Anda.`, waktu: hariIni, href: "/admin/pemeliharaan", tingkat: "peringatan",
  });
  if (macet) item.push({
    id: `tugas-laporan-macet-${tgl(kini)}-${macet}`, jenis: "tugas", judul: "Laporan kerusakan tanpa perkembangan 7 hari",
    isi: `${macet} laporan berstatus Ditinjau/Diproses belum diperbarui lebih dari 7 hari.`, waktu: hariIni, href: "/admin/pemeliharaan", tingkat: "peringatan",
  });

  if (admin) {
    const [alatReview, ruangSaran, ruangBaru, konflik, pmMenunggu, runAkhir, suksesAkhir] = await Promise.all([
      prisma.simgpsEquipmentLink.count({ where: { matchStatus: "PENDING_REVIEW" } }),
      prisma.simgpsRoomAlias.count({ where: { status: "SUGGESTED" } }),
      prisma.simgpsRoomAlias.count({ where: { status: "UNMAPPED" } }),
      prisma.simgpsEquipmentLink.count({ where: { matchStatus: "MATCHED", konflik: { not: null } } }),
      prisma.simgpsRecord.count({ where: { jenis: "PREVENTIVE", status: { in: ["Waiting", "Waiting Approve"] } } }),
      prisma.simgpsSyncRun.findFirst({ where: { dryRun: false, status: { not: "RUNNING" } }, orderBy: { startedAt: "desc" } }),
      prisma.simgpsSyncRun.findFirst({ where: { dryRun: false, status: { in: ["SUCCESS", "PARTIAL"] } }, orderBy: { startedAt: "desc" }, select: { finishedAt: true, startedAt: true } }),
    ]);
    if (alatReview) item.push({
      id: `simgps-review-alat-${tgl(kini)}-${alatReview}`, jenis: "simgps", judul: "Review Alat SIMGPS",
      isi: `${alatReview} alat SIMGPS belum tertaut ke alat STARS — tautkan, buat baru, atau abaikan. Riwayatnya belum tampil sampai ditautkan.`,
      waktu: hariIni, href: "/admin/simgps", tingkat: "peringatan",
    });
    if (ruangSaran || ruangBaru) item.push({
      id: `simgps-review-ruang-${tgl(kini)}-${ruangSaran}-${ruangBaru}`, jenis: "simgps", judul: "Review Ruangan SIMGPS",
      isi: `${ruangSaran} usulan pemetaan ruangan perlu dikonfirmasi${ruangBaru ? `, ${ruangBaru} ruangan belum punya unit kerja` : ""}.`,
      waktu: hariIni, href: "/admin/simgps", tingkat: ruangBaru ? "peringatan" : "info",
    });
    if (konflik) item.push({
      id: `simgps-konflik-${tgl(kini)}-${konflik}`, jenis: "simgps", judul: "Konflik data STARS ↔ SIMGPS",
      isi: `${konflik} alat punya isian berbeda dengan SIMGPS (tidak ditimpa). Periksa mana yang benar.`, waktu: hariIni, href: "/admin/simgps", tingkat: "info",
    });
    if (pmMenunggu) item.push({
      id: `simgps-pm-menunggu-${tgl(kini)}-${pmMenunggu}`, jenis: "simgps", judul: "Preventive menunggu persetujuan di SIMGPS",
      isi: `${pmMenunggu} preventive berstatus Waiting di SIMGPS. Setelah disetujui (Approved) di SIMGPS, otomatis masuk Riwayat Pemeliharaan STARS.`,
      waktu: hariIni, href: "/admin/simgps", tingkat: "info",
    });
    if (runAkhir && runAkhir.status === "FAILED") item.push({
      id: `simgps-gagal-${runAkhir.id}`, jenis: "simgps", judul: "Sinkron SIMGPS gagal",
      isi: runAkhir.errorMessage ?? "Sinkron terakhir gagal. Periksa akun SIMGPS di server.", waktu: (runAkhir.finishedAt ?? runAkhir.startedAt).toISOString(), href: "/admin/simgps", tingkat: "bahaya",
    });
    const terakhirSukses = suksesAkhir ? (suksesAkhir.finishedAt ?? suksesAkhir.startedAt) : null;
    if (runAkhir && (!terakhirSukses || kini.getTime() - terakhirSukses.getTime() > 2 * HARI)) item.push({
      id: `simgps-basi-${tgl(kini)}`, jenis: "simgps", judul: "Data SIMGPS belum diperbarui > 48 jam",
      isi: terakhirSukses ? `Sinkron sukses terakhir ${terakhirSukses.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })}.` : "Belum pernah ada sinkron sukses.",
      waktu: hariIni, href: "/admin/simgps", tingkat: "peringatan",
    });
    // TRILUX CMMS PLUS (data kalibrasi)
    const [tpReview, tpAkhir] = await Promise.all([
      prisma.triluxPlusAlat.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.triluxPlusSyncRun.findFirst({ where: { dryRun: false, status: { not: "RUNNING" } }, orderBy: { startedAt: "desc" } }),
    ]);
    if (tpReview) item.push({
      id: `triluxplus-review-${tgl(kini)}-${tpReview}`, jenis: "simgps", judul: "Review Alat TRILUX CMMS PLUS",
      isi: `${tpReview} aset TRILUX CMMS PLUS belum tertaut ke alat STARS — kalibrasinya belum masuk sampai ditautkan.`,
      waktu: hariIni, href: "/admin/triluxplus?tab=alat", tingkat: "peringatan",
    });
    if (tpAkhir?.status === "FAILED") item.push({
      id: `triluxplus-gagal-${tpAkhir.id}`, jenis: "simgps", judul: "Sinkron TRILUX CMMS PLUS gagal",
      isi: tpAkhir.errorMessage ?? "Sinkron terakhir gagal. Periksa akun TRILUX CMMS PLUS di server.", waktu: (tpAkhir.finishedAt ?? tpAkhir.startedAt).toISOString(), href: "/admin/triluxplus", tingkat: "bahaya",
    });
  }

  /* ── Sudah selesai (48 jam terakhir) ── */
  const [wo, lap, kal, mut] = await Promise.all([
    prisma.perintahKerja.findMany({
      where: { ...b.perintah, status: "Selesai", simgpsRecordId: null, updatedAt: { gte: sejak48 } }, orderBy: { updatedAt: "desc" }, take: 10,
      select: { id: true, nomor: true, jenis: true, updatedAt: true, alat: { select: { kode: true, nama: true } } },
    }),
    prisma.permintaanKerja.findMany({
      where: { ...b.permintaan, status: "Selesai", updatedAt: { gte: sejak48 } }, orderBy: { updatedAt: "desc" }, take: 10,
      select: { nomor: true, namaAlat: true, updatedAt: true },
    }),
    prisma.kalibrasi.count({ where: { ...b.viaAlat, simgpsRecordId: null, createdAt: { gte: sejak48 } } }),
    prisma.mutasiAlat.findMany({
      where: { status: "Selesai", updatedAt: { gte: sejak48 }, ...(o.unit ? { OR: [{ dariUnit: o.unit }, { keUnit: o.unit }] } : {}) }, orderBy: { updatedAt: "desc" }, take: 5,
      select: { nomor: true, keUnit: true, updatedAt: true },
    }),
  ]);
  for (const w of wo) item.push({
    id: `selesai-wo-${w.nomor}`, jenis: "selesai", judul: `Perintah kerja selesai · ${w.nomor}`,
    isi: `${w.jenis}${w.alat ? ` · ${w.alat.nama}` : ""}`, waktu: w.updatedAt.toISOString(), href: w.alat ? `/alat?kode=${encodeURIComponent(w.alat.kode)}` : "/admin/pemeliharaan", tingkat: "sukses",
  });
  for (const p of lap) item.push({
    id: `selesai-lap-${p.nomor}`, jenis: "selesai", judul: `Laporan kerusakan selesai · ${p.nomor}`,
    isi: p.namaAlat, waktu: p.updatedAt.toISOString(), href: "/admin/pemeliharaan", tingkat: "sukses",
  });
  if (kal) item.push({
    id: `selesai-kal-${tgl(kini)}-${kal}`, jenis: "selesai", judul: "Kalibrasi baru dicatat",
    isi: `${kal} catatan kalibrasi/pengujian ditambahkan dalam 48 jam terakhir.`, waktu: hariIni, href: "/kalibrasi#data-kalibrasi", tingkat: "sukses",
  });
  for (const m of mut) item.push({
    id: `selesai-mutasi-${m.nomor}`, jenis: "selesai", judul: `Relokasi/mutasi selesai · ${m.nomor}`,
    isi: `Alat sudah diserahterimakan${m.keUnit ? ` ke ${m.keUnit}` : ""}.`, waktu: m.updatedAt.toISOString(), href: "/admin/mutasi?status=Selesai", tingkat: "sukses",
  });
  if (admin) {
    const run = await prisma.simgpsSyncRun.findFirst({ where: { dryRun: false, status: { in: ["SUCCESS", "PARTIAL"] }, finishedAt: { gte: sejak48 } }, orderBy: { finishedAt: "desc" } });
    if (run) {
      let baru = 0;
      try { for (const r of Object.values(JSON.parse(run.ringkasan ?? "{}") as Record<string, { baru?: number }>)) baru += r.baru ?? 0; } catch { /* ringkasan rusak */ }
      item.push({
        id: `selesai-simgps-${run.id}`, jenis: "selesai", judul: run.status === "SUCCESS" ? "Sinkron SIMGPS selesai" : "Sinkron SIMGPS selesai sebagian",
        isi: `${baru} data baru dari SIMGPS (pemicu ${run.trigger === "CRON" ? "jadwal" : "manual"}).${run.errorMessage ? ` ${run.errorMessage}.` : ""}`,
        waktu: run.finishedAt!.toISOString(), href: "/admin/simgps", tingkat: run.status === "SUCCESS" ? "sukses" : "peringatan",
      });
    }
  }
  return item;
}
