import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { sesiBacaBerlaku } from "@/lib/imms-sesi";
import { wajibGantiSandi } from "@/lib/wajib-sandi";
import { lihatPenelitian } from "@/lib/kuesioner";

export const dynamic = "force-dynamic";

const TANPA_CACHE = { "Cache-Control": "no-store" };

/**
 * Dipakai modul Kuesioner Penelitian (/kuesioner, layanan terpisah di domain yang sama) untuk mengenali akun EMAS
 * yang sedang masuk. Hanya mengembalikan data akun pemilik cookie sendiri; tanpa sesi → 401.
 */
export async function GET() {
  const s = await auth();
  if (!s?.user || !(await sesiBacaBerlaku(s.user.peran, s.user.id))) return NextResponse.json({ masuk: false }, { status: 401, headers: TANPA_CACHE });
  const id = Number(s.user.id);
  const u = Number.isInteger(id) && id > 0
    ? await prisma.pengguna.findUnique({ where: { id }, select: { email: true, nama: true, role: true, peran: true, aktif: true, unitKerja: { select: { nama: true } } } })
    : null; // Tamu / Mode Dosen: tanpa akun
  if (!u || !u.aktif) return NextResponse.json({ masuk: false }, { status: 403, headers: TANPA_CACHE });
  return NextResponse.json({
    masuk: true,
    email: u.email,
    nama: u.nama,
    role: u.role ?? "",
    unit: u.unitKerja?.nama ?? "",
    admin: u.peran === "Super Admin",
    dosen: s.user.peran === "Dosen" ? lihatPenelitian(u.role) : null, // melihat hasil, bukan responden
    wajibGanti: await wajibGantiSandi(s.user.id),
  }, { headers: TANPA_CACHE });
}
