import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { folderDokumen, POLA_BERKAS } from "@/lib/dokumen-pengguna-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tidakAda = () => new NextResponse("Tidak ditemukan", { status: 404 });

/** Dokumen kepegawaian: hanya pemilik akun dan Super Admin. Peran dibaca dari basis data, bukan dari sesi. ?unduh=1 untuk mengunduh. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await auth(), saya = Number(s?.user?.id), id = Number((await params).id);
  if (!s?.user || !Number.isInteger(saya) || saya <= 0) return new NextResponse("Perlu masuk", { status: 401 });
  if (!Number.isInteger(id) || id <= 0) return tidakAda();
  const [aku, d] = await Promise.all([
    prisma.pengguna.findUnique({ where: { id: saya }, select: { aktif: true, peran: true } }),
    prisma.dokumenPengguna.findUnique({ where: { id }, select: { penggunaId: true, berkas: true, mime: true, judul: true } }),
  ]);
  if (!aku?.aktif || !d || (d.penggunaId !== saya && aku.peran !== "Super Admin") || !POLA_BERKAS.test(d.berkas)) return tidakAda();
  try {
    const isi = await readFile(join(folderDokumen(), d.berkas));
    const nama = `${d.judul.replace(/[^\p{L}\p{N} ._-]/gu, "").trim() || "dokumen"}.${d.berkas.split(".").pop()}`;
    const unduh = new URL(req.url).searchParams.get("unduh") === "1";
    return new NextResponse(new Uint8Array(isi), { headers: {
      "Content-Type": d.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `${unduh ? "attachment" : "inline"}; filename="${nama.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(nama)}`,
      // Gambar dikunci CSP; PDF tidak (penampil PDF Chrome menolak halaman ber-CSP sandbox).
      ...(d.mime.startsWith("image/") ? { "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" } : {}),
    } });
  } catch { return tidakAda(); }
}
