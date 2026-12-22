import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

/**
 * GET /imms/alat?kode=<kode> — tujuan QR alat di domain EMAS (QR berisi <EMAS>/alat?kode=…, middleware mengalihkannya ke sini).
 * Petugas yang sudah masuk → detail inventaris EMAS; pengunjung tanpa akun → formulir Lapor Kerusakan yang sudah terisi alatnya.
 */
export async function GET(req: NextRequest) {
  const host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host).split(",")[0].trim();
  const proto = /:(443|8443)$/.test(host) ? "https" : (req.headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? req.nextUrl.protocol.replace(":", ""));
  const dasar = `${proto}://${host}`;
  const kode = req.nextUrl.searchParams.get("kode")?.trim().slice(0, 120);
  if (!kode) return NextResponse.redirect(`${dasar}/imms/lapor`, 307);
  const s = await auth().catch(() => null);
  const tujuan = s?.user ? `/imms/inventaris/${encodeURIComponent(kode)}` : `/imms/lapor?alat=${encodeURIComponent(kode)}`;
  return NextResponse.redirect(`${dasar}${tujuan}`, 307);
}
