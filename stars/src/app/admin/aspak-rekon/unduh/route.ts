import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sesiApi } from "@/lib/sesi";
import { keXlsx } from "@/lib/export";
import { bedaPasangan } from "@/lib/integrations/aspak/cocok";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /admin/aspak-rekon/unduh → workbook rekonsiliasi ASPAK vs STARS (Ringkasan, Pasangan, Hanya di ASPAK, Hanya di STARS). */
export async function GET() {
  const { tolak } = await sesiApi("Admin");
  if (tolak) return tolak;
  const [aspak, alat, run] = await Promise.all([
    prisma.aspakAlat.findMany({ orderBy: [{ pelayanan: "asc" }, { ruangan: "asc" }, { nama: "asc" }] }),
    prisma.alat.findMany({ select: { id: true, kode: true, nama: true, merek: true, model: true, nomorSeri: true, tahunPerolehan: true, hargaPerolehan: true, aktif: true, kodeAspak: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } } }),
    prisma.aspakSyncRun.findFirst({ where: { status: "SUCCESS" }, orderBy: { startedAt: "desc" } }),
  ]);
  const perId = new Map(alat.map((a) => [a.id, a]));
  const pas = aspak.filter((a) => (a.status === "COCOK" || a.status === "PERLU_CEK") && a.alatId && perId.has(a.alatId));
  const terpasang = new Set(pas.map((a) => a.alatId!));
  const st = (k: string) => aspak.filter((a) => a.status === k).length;
  const ringkas = [
    { Uraian: "Data ASPAK terakhir terbaca", Nilai: run?.startedAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta" }) ?? "—" },
    { Uraian: "Alat di ASPAK", Nilai: aspak.length }, { Uraian: "Cocok", Nilai: st("COCOK") }, { Uraian: "Perlu cek", Nilai: st("PERLU_CEK") },
    { Uraian: "Hanya di ASPAK", Nilai: st("HANYA_ASPAK") }, { Uraian: "Diabaikan", Nilai: st("DIABAIKAN") },
    { Uraian: "Alat aktif STARS", Nilai: alat.filter((a) => a.aktif).length }, { Uraian: "Hanya di STARS (aktif)", Nilai: alat.filter((a) => a.aktif && !terpasang.has(a.id)).length },
  ];
  const buf = keXlsx([
    { nama: "Ringkasan", baris: ringkas },
    { nama: "Pasangan", baris: pas.map((a) => { const s = perId.get(a.alatId!)!; return {
      Status: a.status, Metode: a.metode ?? "", Skor: a.skor ?? "", Beda: bedaPasangan(a, s).join("; "),
      "STARS kode": s.kode, "STARS nama": s.nama, "STARS merek": s.merek ?? "", "STARS model": s.model ?? "", "STARS SN": s.nomorSeri ?? "", "STARS tahun": s.tahunPerolehan ?? "", "STARS harga": s.hargaPerolehan ?? "", "STARS unit": s.unitKerja?.nama ?? "", "STARS ruangan": s.ruangan?.nama ?? "", "STARS kode ASPAK": s.kodeAspak ?? "",
      "ASPAK nama": a.nama, "ASPAK merek": a.merek ?? "", "ASPAK tipe": a.tipe ?? "", "ASPAK SN": a.nomorSeri ?? "", "ASPAK tahun": a.tahun ?? "", "ASPAK harga": a.harga ?? "", "ASPAK ruangan": a.ruangan, "ASPAK pelayanan": a.pelayanan ?? "", "ASPAK kondisi": a.kondisi ?? "", "ASPAK sumber dana": a.sumberDana ?? "",
    }; }) },
    { nama: "Hanya di ASPAK", baris: aspak.filter((a) => a.status === "HANYA_ASPAK" || a.status === "DIABAIKAN").map((a) => ({ Status: a.status === "DIABAIKAN" ? "Diabaikan" : "Belum ada pasangan", Nama: a.nama, Merek: a.merek ?? "", Tipe: a.tipe ?? "", SN: a.nomorSeri ?? "", Tahun: a.tahun ?? "", Harga: a.harga ?? "", Ruangan: a.ruangan, Pelayanan: a.pelayanan ?? "", Kondisi: a.kondisi ?? "", "Sumber dana": a.sumberDana ?? "", Distributor: a.distributor ?? "" })) },
    { nama: "Hanya di STARS", baris: alat.filter((a) => a.aktif && !terpasang.has(a.id)).map((a) => ({ Kode: a.kode, Nama: a.nama, Merek: a.merek ?? "", Model: a.model ?? "", SN: a.nomorSeri ?? "", Tahun: a.tahunPerolehan ?? "", Harga: a.hargaPerolehan ?? "", Unit: a.unitKerja?.nama ?? "", Ruangan: a.ruangan?.nama ?? "", "Kode ASPAK": a.kodeAspak ?? "" })) },
  ]);
  const tgl = new Date().toISOString().slice(0, 10);
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="Rekonsiliasi-ASPAK-STARS-${tgl}.xlsx"`, "Cache-Control": "no-store" } });
}
