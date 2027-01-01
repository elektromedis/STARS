import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { tolakEkspor } from "@/lib/role";
import { folderProfil, POLA_FOTO } from "@/lib/profil-server";
import { siapkanPresentasi } from "@/lib/presentasi-server";
import { pdfEmas, pptxEmas } from "@/lib/presentasi-berkas";
import { hariWib } from "@/lib/profil";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Unduh presentasi milik akun yang masuk: ?format=pdf, selain itu .pptx. */
export async function GET(req: Request) {
  const { data, dek, id, unduh } = await siapkanPresentasi();
  if (!unduh) return new NextResponse("Perlu masuk", { status: 401 });
  const tolak = await tolakEkspor(); if (tolak) return tolak;
  const berkas = id && (await prisma.pengguna.findUnique({ where: { id }, select: { foto: true } }))?.foto;
  const foto = berkas && POLA_FOTO.test(berkas) ? await readFile(join(folderProfil(), berkas)).catch(() => null) : null;
  const pdf = new URL(req.url).searchParams.get("format") === "pdf";
  return new NextResponse(new Uint8Array(pdf ? pdfEmas(data, dek, foto) : await pptxEmas(data, dek, foto)), { headers: {
    "Content-Type": pdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "Content-Disposition": `attachment; filename="Presentasi_EMAS_${hariWib()}.${pdf ? "pdf" : "pptx"}"`, "Cache-Control": "no-store",
  } });
}
