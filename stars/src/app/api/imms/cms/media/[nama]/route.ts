import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { POLA_BERKAS_CMS } from "@/lib/emas-cms";
import { bacaCms, folderCms } from "@/lib/emas-cms-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MIME: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp", mp4: "video/mp4", webm: "video/webm" };

/** Sajikan media CMS EMAS. Mendukung Range (video bisa digeser & diputar di iPhone/Safari). */
export async function GET(req: Request, { params }: { params: Promise<{ nama: string }> }) {
  const { nama } = await params;
  if (!POLA_BERKAS_CMS.test(nama)) return new NextResponse("Tidak ditemukan", { status: 404 });
  const cms = await bacaCms();
  const item = cms.media.item.find((m) => m.berkas === nama);
  if (!item) return new NextResponse("Tidak ditemukan", { status: 404 });
  // Aset (logo, kartu Lapor) selalu terbuka; isi galeri mengikuti pilihan "terlihat tanpa login".
  const umumSelalu = item.aset || cms.tampilan.logo === nama || cms.tampilan.logoInstansi === nama || cms.lapor.langkah.some((l) => l.media === nama);
  if (!umumSelalu && !cms.media.publik && !(await auth())?.user) return new NextResponse("Perlu masuk", { status: 401 });
  const jalur = join(folderCms(), nama);
  let ukuran: number;
  try { ukuran = (await stat(jalur)).size; } catch { return new NextResponse("Tidak ditemukan", { status: 404 }); }
  const tipe = MIME[nama.split(".").pop()!.toLowerCase()] ?? "application/octet-stream";
  const umum = { "Content-Type": tipe, "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" };
  const rentang = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (rentang) {
    let awal = rentang[1] ? Number(rentang[1]) : NaN, akhir = rentang[2] ? Number(rentang[2]) : ukuran - 1;
    if (Number.isNaN(awal)) { awal = Math.max(0, ukuran - akhir); akhir = ukuran - 1; } // bytes=-N (N byte terakhir)
    akhir = Math.min(akhir, ukuran - 1);
    if (awal > akhir || awal >= ukuran) return new NextResponse(null, { status: 416, headers: { "Content-Range": `bytes */${ukuran}` } });
    const arus = Readable.toWeb(createReadStream(jalur, { start: awal, end: akhir })) as ReadableStream;
    return new NextResponse(arus, { status: 206, headers: { ...umum, "Content-Range": `bytes ${awal}-${akhir}/${ukuran}`, "Content-Length": String(akhir - awal + 1) } });
  }
  const arus = Readable.toWeb(createReadStream(jalur)) as ReadableStream;
  return new NextResponse(arus, { headers: { ...umum, "Content-Length": String(ukuran) } });
}
