import { NextRequest, NextResponse } from "next/server";
import { sesiBacaEmas } from "@/lib/sesi";
import { tolakEkspor } from "@/lib/role";
import { dataLaporan, pdfLaporan, xlsxLaporan } from "@/lib/imms-laporan";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/imms/laporan?p=YYYY-MM|YYYY&unit=<id>&format=xlsx|pdf — laporan periode (Operator+, dan Dosen Pembimbing baca saja). */
export async function GET(req: NextRequest) {
  const { tolak } = await sesiBacaEmas("Operator");
  if (tolak) return tolak;
  const larang = await tolakEkspor();
  if (larang) return larang;
  const sp = req.nextUrl.searchParams, pdf = sp.get("format") === "pdf";
  const d = await dataLaporan(sp.get("p") ?? undefined, Number(sp.get("unit")) || null);
  const buf = pdf ? await pdfLaporan(d) : await xlsxLaporan(d);
  const nama = `EMAS_laporan_${d.pr.kode}${d.unit ? `_${d.unit.nama.replace(/[^\w-]+/g, "_")}` : ""}.${pdf ? "pdf" : "xlsx"}`;
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `${pdf ? "inline" : "attachment"}; filename="${nama}"`, "Cache-Control": "no-store" } });
}
