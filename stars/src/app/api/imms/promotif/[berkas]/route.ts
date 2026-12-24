import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { sesiApi } from "@/lib/sesi";
import { auth } from "@/auth";
import { folderPromotif, POLA_FOTO_PROMOTIF } from "@/lib/promotif";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** GET /api/imms/promotif/<berkas> — foto kegiatan pelatihan (petugas yang masuk, dan Dosen Pembimbing baca saja). */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ berkas: string }> }) {
  const { tolak } = await sesiApi("Viewer");
  if (tolak && (await auth())?.user?.peran !== "Dosen") return tolak;
  const berkas = (await params).berkas;
  if (!POLA_FOTO_PROMOTIF.test(berkas)) return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 });
  try {
    const buf = await readFile(join(folderPromotif(), berkas));
    return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": MIME[berkas.split(".").pop()!.toLowerCase()], "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" } });
  } catch { return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 }); }
}
