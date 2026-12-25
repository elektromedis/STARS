import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { folderProfil, POLA_FOTO } from "@/lib/profil-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tidakAda = () => new NextResponse("Tidak ditemukan", { status: 404 });

/** Foto profil: hanya pemilik akun dan Super Admin. Peran dibaca dari basis data, bukan dari sesi. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await auth(), saya = Number(s?.user?.id), id = Number((await params).id);
  if (!s?.user || !Number.isInteger(saya) || saya <= 0) return new NextResponse("Perlu masuk", { status: 401 });
  if (!Number.isInteger(id) || id <= 0) return tidakAda();
  const aku = await prisma.pengguna.findUnique({ where: { id: saya }, select: { aktif: true, peran: true } });
  if (!aku?.aktif || (id !== saya && aku.peran !== "Super Admin")) return tidakAda();
  const foto = (await prisma.pengguna.findUnique({ where: { id }, select: { foto: true } }))?.foto;
  if (!foto || !POLA_FOTO.test(foto)) return tidakAda();
  try {
    const isi = await readFile(join(folderProfil(), foto));
    return new NextResponse(new Uint8Array(isi), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff" } });
  } catch { return tidakAda(); }
}
