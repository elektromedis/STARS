import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { unitTerkunci } from "@/lib/akses";
import { urlLogin } from "@/lib/alamat";
import { klienBawaan } from "@/lib/integrations/simgps/sync";
import { kenaliBerkas } from "@/lib/integrations/simgps/dokumen";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/simgps/lembar-kerja/<id Perintah Kerja> — lembar kerja (IPM) preventive dari SIMGPS, diambil langsung saat dibuka (tidak disimpan).
 * Wajib login; Viewer ber-unit hanya alat unitnya. Hanya WO hasil sinkron SIMGPS (simgpsRecordId "pm:<id>").
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await auth();
  if (!s?.user) return NextResponse.redirect(urlLogin(req.headers, `/api/simgps/lembar-kerja/${encodeURIComponent(id)}`, req.nextUrl.origin));
  const n = Number(id);
  if (!Number.isInteger(n) || n <= 0) return NextResponse.json({ error: "ID tidak valid." }, { status: 400 });
  const wo = await prisma.perintahKerja.findUnique({ where: { id: n }, select: { nomor: true, simgpsRecordId: true, alat: { select: { unitKerja: { select: { nama: true } } } } } });
  const pm = wo?.simgpsRecordId?.match(/^pm:(\d+)$/)?.[1];
  if (!wo || !pm) return NextResponse.json({ error: "Lembar kerja SIMGPS tidak tersedia untuk perintah kerja ini." }, { status: 404 });
  const kunci = await unitTerkunci();
  if (kunci && wo.alat?.unitKerja.nama !== kunci.nama) return NextResponse.json({ error: "Perintah kerja ini bukan milik unit kerja Anda." }, { status: 403 });
  if (!process.env.SIMGPS_MOCK_DIR && !(process.env.SIMGPS_BASE_URL && process.env.SIMGPS_USERNAME && process.env.SIMGPS_PASSWORD))
    return NextResponse.json({ error: "Integrasi SIMGPS belum dikonfigurasi di server." }, { status: 503 });
  const klien = klienBawaan();
  try {
    const u = await klien.get(`/maintenance/form/${pm}`);
    if (kenaliBerkas(u.body)?.ext !== "pdf") return NextResponse.json({ error: "SIMGPS tidak mengembalikan PDF lembar kerja." }, { status: 502 });
    return new NextResponse(new Uint8Array(u.body), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="Lembar_Kerja_${wo.nomor.replace(/[^\w.-]/g, "_")}.pdf"`, "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    console.error("[simgps] lembar kerja:", (e as Error).message);
    return NextResponse.json({ error: "Gagal mengambil lembar kerja dari SIMGPS. Coba lagi nanti." }, { status: 502 });
  } finally { await klien.logout().catch(() => {}); }
}
