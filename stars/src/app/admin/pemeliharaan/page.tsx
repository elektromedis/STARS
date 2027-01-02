import type { Metadata } from "next";
import { Info } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { statusLaporan } from "@/lib/perintah-batal";
import { sesiHalaman } from "@/lib/sesi";
import { unitTerkunci } from "@/lib/akses";
import { lingkupAlat } from "@/lib/lingkup-alat";
import { batasUnit } from "@/lib/pemeliharaan-ringkasan";
import { cukup } from "@/lib/peran";
import { StatCard } from "@/components/dashboard/stat-card";
import { PermintaanPanel } from "@/components/pemeliharaan/permintaan-panel";
import { PerintahPanel } from "@/components/pemeliharaan/perintah-panel";
import { formatNumber } from "@/lib/utils";

export const metadata: Metadata = { title: "Pemeliharaan" };
export const dynamic = "force-dynamic";

export default async function PemeliharaanPage() {
  const s = await sesiHalaman("Viewer");
  const bolehKelola = cukup(s.user.peran, "Operator") && process.env.STARS_MODE !== "internet";
  const kunci = await unitTerkunci();
  const b = batasUnit(kunci?.nama, await lingkupAlat());

  const [permintaan, perintah, teknisi, cBaru, cProses, cTerbuka, cSelesai] = await Promise.all([
    prisma.permintaanKerja.findMany({ where: b.permintaan, orderBy: [{ createdAt: "desc" }], take: 100, include: { unitKerja: { select: { nama: true } }, perintah: { select: { nomor: true, status: true } } } }),
    prisma.perintahKerja.findMany({ where: b.perintah, orderBy: [{ createdAt: "desc" }], take: 100, include: { teknisi: { select: { nama: true } }, permintaan: { select: { nomor: true } }, alat: { select: { kode: true, nama: true } } } }),
    prisma.pengguna.findMany({ where: { aktif: true, peran: { in: ["Operator", "Admin", "Super Admin"] } }, orderBy: { nama: "asc" }, select: { id: true, nama: true } }),
    prisma.permintaanKerja.count({ where: { ...b.permintaan, status: "Baru" } }),
    prisma.permintaanKerja.count({ where: { ...b.permintaan, status: { in: ["Ditinjau", "Diproses"] } } }),
    prisma.perintahKerja.count({ where: { ...b.perintah, status: { in: ["Terbuka", "Dikerjakan"] } } }),
    prisma.perintahKerja.count({ where: { ...b.perintah, status: "Selesai" } }),
  ]);
  const nomorWr = perintah.map((w) => w.permintaan?.nomor).filter((x): x is string => !!x);
  const ttd = nomorWr.length ? await prisma.tandaTangan.findMany({ where: { nomor: { in: nomorWr } }, select: { nomor: true, peran: true, nama: true, waktu: true } }) : [];
  const ambil = (n: string, p: string) => { const t = ttd.find((x) => x.nomor === n && x.peran === p); return t ? { nama: t.nama, waktu: t.waktu.toISOString() } : null; };
  const perintahTte = perintah.map((w) => ({ ...w, tte: w.permintaan ? { teknisi: ambil(w.permintaan.nomor, "Teknisi"), pelapor: ambil(w.permintaan.nomor, "Pelapor") } : undefined }));

  return (
    <div className="grid gap-6">
      {!bolehKelola && (
        <p className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">
          <Info className="mt-0.5 size-4 shrink-0" />
          <span>{process.env.STARS_MODE === "internet" ? "Server ini mode internet (baca saja): triase dilakukan di server intranet RS." : <>Peran <strong>{s.user.peran}</strong> hanya dapat melihat. Pengelolaan memerlukan peran Operator.</>}</span>
        </p>
      )}

      <section aria-label="Ringkasan" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Laporan baru" value={formatNumber(cBaru)} hint="belum ditinjau" />
        <StatCard label="Dalam proses" value={formatNumber(cProses)} hint="ditinjau / diproses" />
        <StatCard label="Perintah kerja aktif" value={formatNumber(cTerbuka)} hint="terbuka / dikerjakan" />
        <StatCard label="Perintah kerja selesai" value={formatNumber(cSelesai)} hint="total tercatat" />
      </section>

      <PermintaanPanel data={permintaan.map((p) => ({ ...p, statusTampil: statusLaporan(p) }))} teknisi={teknisi} bolehKelola={bolehKelola} bolehHapus={bolehKelola && cukup(s.user.peran, "Admin")} />
      <PerintahPanel data={perintahTte} teknisi={teknisi} bolehKelola={bolehKelola} bolehHapus={bolehKelola && cukup(s.user.peran, "Admin")} />
    </div>
  );
}
