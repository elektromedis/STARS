/** Notifikasi untuk petugas yang login (Viewer+): dihitung langsung dari data, tanpa tabel tersendiri. */
import { prisma } from "./prisma";
import { batasUnit, getRingkasanPemeliharaan } from "./pemeliharaan-ringkasan";
import type { ItemNotif } from "./notifikasi-jenis";

const HARI = 86_400_000;

export async function notifikasiPetugas(o: { penggunaId: number | null; unit: string | null; peran?: string | null }): Promise<ItemNotif[]> {
  const b = batasUnit(o.unit);
  const kini = new Date();
  const hariIni = new Date(`${kini.toISOString().slice(0, 10)}T00:00:00Z`).toISOString();
  const [baru, woSaya, r] = await Promise.all([
    prisma.permintaanKerja.findMany({
      where: { ...b.permintaan, status: { in: ["Baru", "Ditinjau"] }, perintah: null, createdAt: { gte: new Date(kini.getTime() - 30 * HARI) } }, orderBy: { createdAt: "desc" }, take: 20,
      select: { nomor: true, namaAlat: true, prioritas: true, createdAt: true, video: true, foto: true, unitKerja: { select: { nama: true } } },
    }),
    o.penggunaId
      ? prisma.perintahKerja.findMany({
        where: { teknisiId: o.penggunaId, status: { in: ["Terbuka", "Dikerjakan"] } }, orderBy: { updatedAt: "desc" }, take: 20,
        select: { nomor: true, deskripsi: true, prioritas: true, status: true, updatedAt: true, alat: { select: { nama: true } } },
      })
      : Promise.resolve([]),
    getRingkasanPemeliharaan(o.unit),
  ]);
  const item: ItemNotif[] = [];
  for (const p of baru) item.push({
    id: `wr-${p.nomor}`, jenis: "laporan", judul: `Laporan kerusakan baru · ${p.nomor}`,
    isi: `${p.namaAlat}${p.unitKerja ? ` — ${p.unitKerja.nama}` : ""} · prioritas ${p.prioritas}${p.foto ? " · foto" : ""}${p.video ? " · video" : ""}`,
    waktu: p.createdAt.toISOString(), href: "/admin/pemeliharaan", tingkat: p.prioritas === "Darurat" ? "bahaya" : p.prioritas === "Tinggi" ? "peringatan" : "info",
  });
  for (const w of woSaya) item.push({
    id: `wo-${w.nomor}-${w.updatedAt.getTime()}`, jenis: "wo", judul: `Perintah kerja untuk Anda · ${w.nomor}`,
    isi: `${w.alat?.nama ?? w.deskripsi.slice(0, 80)} · ${w.status} · prioritas ${w.prioritas}`,
    waktu: w.updatedAt.toISOString(), href: "/admin/pemeliharaan", tingkat: w.prioritas === "Darurat" ? "bahaya" : "peringatan",
  });
  if (r.preventifTempo > 0) item.push({
    id: `preventif-${hariIni.slice(0, 10)}-${r.preventifTempo}`, jenis: "preventif", judul: "Pemeliharaan preventif jatuh tempo",
    isi: `${r.preventifTempo} jadwal sudah jatuh tempo${r.preventif30 ? `, ${r.preventif30} lagi dalam 30 hari` : ""}.`, waktu: hariIni, href: "/admin/jadwal", tingkat: "peringatan",
  });
  if (r.kalKedaluwarsa > 0) item.push({
    id: `kal-bermasalah-${hariIni.slice(0, 10)}-${r.kalKedaluwarsa}`, jenis: "kalibrasi", judul: "Kalibrasi kedaluwarsa / tidak laik",
    isi: `${r.kalKedaluwarsa} alat perlu dikalibrasi ulang atau ditindaklanjuti.`, waktu: hariIni, href: "/kalibrasi?status=bermasalah#data-kalibrasi", tingkat: "bahaya",
  });
  if (r.kalSegera > 0) item.push({
    id: `kal-segera-${hariIni.slice(0, 10)}-${r.kalSegera}`, jenis: "kalibrasi", judul: "Kalibrasi segera habis (≤ 30 hari)",
    isi: `${r.kalSegera} alat masa berlaku kalibrasinya habis dalam 30 hari.`, waktu: hariIni, href: "/kalibrasi?status=segera#data-kalibrasi", tingkat: "peringatan",
  });
  // Nomor seri ganda (alat berbeda, nomor seri sama) — kemungkinan data dobel/salah ketik.
  const ganda = await prisma.alat.groupBy({
    by: ["nomorSeri"], where: { nomorSeri: { not: null, notIn: ["", "-", "0", "N/A", "n/a", "NA", "Tidak ada", "tidak ada"] }, ...(o.unit ? { unitKerja: { nama: o.unit } } : {}) },
    _count: { _all: true }, having: { nomorSeri: { _count: { gt: 1 } } }, orderBy: { nomorSeri: "asc" }, take: 200,
  });
  if (ganda.length) item.push({
    id: `seri-ganda-${hariIni.slice(0, 10)}-${ganda.length}`, jenis: "seri", judul: "Nomor seri ganda",
    isi: `${ganda.length} nomor seri dipakai lebih dari satu alat (mis. ${ganda.slice(0, 3).map((g) => g.nomorSeri).join(", ")}). Periksa data dobel.`,
    waktu: hariIni, href: "/admin/alat#seri-ganda", tingkat: "peringatan",
  });
  // Relokasi/mutasi yang menunggu keputusan atau serah terima.
  const mut = await prisma.mutasiAlat.groupBy({ by: ["status"], where: { status: { in: ["Diajukan", "Disetujui"] }, ...(o.unit ? { OR: [{ dariUnit: o.unit }, { keUnit: o.unit }] } : {}) }, _count: { _all: true } });
  for (const m of mut) item.push({
    id: `mutasi-${m.status}-${hariIni.slice(0, 10)}-${m._count._all}`, jenis: "wo", judul: m.status === "Diajukan" ? "Relokasi/mutasi menunggu persetujuan" : "Relokasi/mutasi menunggu serah terima",
    isi: `${m._count._all} pengajuan berstatus ${m.status}.`, waktu: hariIni, href: `/admin/mutasi?status=${m.status}`, tingkat: "peringatan",
  });
  // Laporan kerja Karyawan AI 24 jam terakhir.
  const { bacaLog } = await import("./karyawan-ai");
  for (const c of (await bacaLog()).filter((c) => kini.getTime() - new Date(c.waktu).getTime() < HARI).slice(0, 10)) item.push({
    id: `kai-${c.id}`, jenis: "karyawan-ai", judul: `Karyawan AI · ${c.judul}`, isi: c.isi.slice(0, 2).join(" · "), waktu: c.waktu, href: c.href, tingkat: c.tingkat,
  });
  // Tugas yang perlu diselesaikan & pekerjaan yang sudah selesai (48 jam).
  const { notifikasiTugasDanSelesai } = await import("./notifikasi-tugas");
  item.push(...(await notifikasiTugasDanSelesai({ unit: o.unit, peran: o.peran ?? null })));
  return item.sort((a, b2) => b2.waktu.localeCompare(a.waktu));
}

/* ───────── Perubahan data lintas aplikasi (STARS · EMAS · TRILUX) ───────── */
const AWALAN_DATA = ["alat.", "ruangan.", "perintah.", "permintaan.", "kalibrasi", "stok.", "jadwal", "rkbu.", "paket.", "penghapusan.", "IMMS:", "TRILUX:"];
const LABEL_AKSI: Record<string, string> = {
  "alat.buat": "menambah alat", "alat.ubah": "mengubah data alat", "alat.foto": "memperbarui foto alat", "ruangan.buat": "menambah ruangan",
  "perintah.buat": "membuat perintah kerja", "perintah.ubah": "memperbarui perintah kerja", "permintaan.buat": "membuat laporan kerusakan", "permintaan.status": "mengubah status laporan",
  "stok.mutasi": "mencatat mutasi stok",
};
/** Sumber perubahan menurut kode audit: "IMMS:" = EMAS, "TRILUX:" = hasil sinkron, selainnya STARS. */
export const asalPerubahan = (aksi: string) => (aksi.startsWith("IMMS:") ? "EMAS" : aksi.startsWith("TRILUX:") ? "TRILUX" : "STARS");

/** Notifikasi bila data diubah di salah satu aplikasi oleh orang lain (atau oleh sinkron TRILUX). Untuk Operator ke atas. */
export async function notifikasiPerubahan(o: { email: string | null; hari?: number }): Promise<ItemNotif[]> {
  const log = await prisma.auditLog.findMany({
    where: {
      waktu: { gte: new Date(Date.now() - (o.hari ?? 3) * HARI) },
      OR: AWALAN_DATA.map((a) => ({ aksi: { startsWith: a } })),
      NOT: [{ aksi: "TRILUX: sinkron", detail: "tidak ada perubahan" }, ...(o.email ? [{ email: o.email }] : [])],
    },
    orderBy: { waktu: "desc" }, take: 40,
  });
  return log.map(itemPerubahan);
}

/** Saring AuditLog perubahan data (dipakai lonceng & pengiriman email/WA). */
export const saringPerubahan = { OR: AWALAN_DATA.map((a) => ({ aksi: { startsWith: a } })), NOT: [{ aksi: "TRILUX: sinkron", detail: "tidak ada perubahan" }] };

export function itemPerubahan(l: { id: number; waktu: Date; email: string | null; aksi: string; objek: string | null; detail: string | null }): ItemNotif {
  {
    const asal = asalPerubahan(l.aksi), sinkron = l.aksi.startsWith("TRILUX:");
    const apa = LABEL_AKSI[l.aksi] ?? l.aksi.replace(/^(IMMS|TRILUX): ?/, "").replace(/\./g, " ");
    return {
      id: `ubah-${l.id}`, jenis: "perubahan" as const,
      judul: sinkron ? (l.aksi.includes("gagal") ? "Sinkron TRILUX gagal" : l.aksi.includes("konflik") ? "Konflik data TRILUX (isi STARS dipakai)" : "Data tersinkron dengan TRILUX") : `Perubahan data di ${asal}`,
      isi: sinkron ? [l.objek, l.detail].filter(Boolean).join(" · ") : `${l.email ?? "Sistem"} ${apa}${l.objek ? ` · ${l.objek}` : ""}${l.detail ? ` — ${l.detail}` : ""}`.slice(0, 220),
      waktu: l.waktu.toISOString(), href: sinkron ? "/imms/sinkron" : asal === "EMAS" ? "/imms/audit" : "/admin/audit",
      tingkat: l.aksi.includes("gagal") ? "bahaya" : l.aksi.includes("konflik") ? "peringatan" : "info",
    };
  }
}
