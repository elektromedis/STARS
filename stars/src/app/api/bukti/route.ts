import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { sesiApi } from "@/lib/sesi";
import { cukup } from "@/lib/peran";
import { prisma } from "@/lib/prisma";
import { audit, ipDari } from "@/lib/audit";
import { bacaBukti, simpanBukti } from "@/lib/bukti-simpan";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/bukti — tambah bukti foto/video/dokumen ke laporan kerusakan (permintaanId) atau perintah kerja (perintahId).
 * Perintah kerja: teknisi (Operator) ke atas. Laporan: teknisi ke atas, atau pengguna ruangan dari unit laporan itu.
 */
export async function POST(req: NextRequest) {
  const { sesi, tolak } = await sesiApi("Viewer");
  if (tolak) return tolak;
  if (process.env.STARS_MODE === "internet") return NextResponse.json({ error: "Server mode internet bersifat baca saja." }, { status: 403 });
  let fd: FormData;
  try { fd = await req.formData(); } catch { return NextResponse.json({ error: "Formulir tidak terbaca. Ukuran lampiran mungkin terlalu besar." }, { status: 400 }); }
  const permintaanId = Number(fd.get("permintaanId")) || null, perintahId = Number(fd.get("perintahId")) || null;
  if (!permintaanId === !perintahId) return NextResponse.json({ error: "Pilih satu laporan atau perintah kerja." }, { status: 400 });
  const teknisi = cukup(sesi.user.peran, "Operator");
  let objek: string, jalur: string;
  if (perintahId) {
    if (!teknisi) return NextResponse.json({ error: "Bukti pekerjaan diunggah oleh teknisi." }, { status: 403 });
    const wo = await prisma.perintahKerja.findUnique({ where: { id: perintahId }, select: { nomor: true } });
    if (!wo) return NextResponse.json({ error: "Perintah kerja tidak ditemukan." }, { status: 404 });
    objek = wo.nomor; jalur = `/imms/perbaikan/${wo.nomor}`;
  } else {
    const wr = await prisma.permintaanKerja.findUnique({ where: { id: permintaanId! }, select: { nomor: true, unitKerjaId: true } });
    if (!wr) return NextResponse.json({ error: "Laporan tidak ditemukan." }, { status: 404 });
    const unitSaya = sesi.user.peran === "Viewer" ? sesi.user.unitKerjaId ?? null : null;
    if (!teknisi && unitSaya && wr.unitKerjaId !== unitSaya) return NextResponse.json({ error: "Laporan ini bukan dari unit kerja Anda." }, { status: 403 });
    objek = wr.nomor; jalur = `/imms/keluhan/${wr.nomor}`;
  }
  const bukti = await bacaBukti(fd);
  if ("error" in bukti) return NextResponse.json({ error: bukti.error }, { status: 400 });
  if (!bukti.length) return NextResponse.json({ error: "Pilih minimal satu berkas." }, { status: 400 });
  try {
    const n = await simpanBukti(bukti, perintahId ? { perintahId } : { permintaanId: permintaanId! }, sesi.user.nama ?? sesi.user.email ?? null, String(fd.get("keterangan") ?? "").trim());
    await audit("bukti.unggah", { email: sesi.user.email, ip: ipDari(req.headers), objek, detail: `${n} berkas` });
    revalidatePath(jalur);
    return NextResponse.json({ jumlah: n });
  } catch (err) {
    return NextResponse.json({ error: `Gagal menyimpan bukti: ${err instanceof Error ? err.message : String(err)}` }, { status: 500 });
  }
}
