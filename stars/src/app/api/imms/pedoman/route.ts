import { NextResponse } from "next/server";
import { sudahMasuk } from "@/lib/pedoman-emas/akses";
import { docxPedoman, pdfPedoman } from "@/lib/pedoman-emas/berkas";
import { VERSI } from "@/lib/pedoman-emas/isi";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Unduh pedoman pengguna EMAS: ?format=docx, selain itu PDF. Tanpa akun hanya bab umum. */
export async function GET(req: Request) {
  const masuk = await sudahMasuk(), docx = new URL(req.url).searchParams.get("format") === "docx";
  return new NextResponse(new Uint8Array(docx ? await docxPedoman(masuk) : pdfPedoman(masuk)), { headers: {
    "Content-Type": docx ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/pdf",
    "Content-Disposition": `attachment; filename="Pedoman_EMAS_v${VERSI}${masuk ? "" : "_umum"}.${docx ? "docx" : "pdf"}"`, "Cache-Control": "private, no-store",
  } });
}
