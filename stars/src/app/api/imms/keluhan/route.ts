import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { sesiApi } from "@/lib/sesi";
import { prisma } from "@/lib/prisma";
import { audit, ipDari } from "@/lib/audit";
import { nomorBerikut, skemaPermintaan } from "@/lib/pemeliharaan";
import { bacaTtdCoret, simpanTtdCoret } from "@/lib/ttd-coret";
import { folderPermintaan } from "@/lib/lapor-simpan";
import { kabariSetelahSimpan } from "@/lib/notif-laporan";
import { bacaBukti, simpanBukti, type BuktiSiap } from "@/lib/bukti-simpan";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * POST /api/imms/keluhan — laporan kerusakan dari petugas yang masuk EMAS (multipart).
 * Isian sama dengan /api/lapor STARS: namaAlat, alatId?, unitKerjaId?, lokasi?, pelapor, kontak?, keluhan, prioritas,
 * ditambah bukti[] (foto/video/dokumen). Foto & video pertama juga diisi ke kolom foto/video laporan agar tampil di STARS.
 */
export async function POST(req: NextRequest) {
  const { sesi, tolak } = await sesiApi("Viewer");
  if (tolak) return tolak;
  if (process.env.STARS_MODE === "internet") return NextResponse.json({ error: "Server mode internet bersifat baca saja." }, { status: 403 });
  let fd: FormData;
  try { fd = await req.formData(); } catch { return NextResponse.json({ error: "Formulir tidak terbaca. Ukuran lampiran mungkin terlalu besar." }, { status: 400 }); }

  const parsed = skemaPermintaan.safeParse({
    namaAlat: fd.get("namaAlat"), alatId: fd.get("alatId") || null, unitKerjaId: fd.get("unitKerjaId") || null,
    lokasi: fd.get("lokasi") || undefined, pelapor: fd.get("pelapor") || sesi.user.nama, kontak: fd.get("kontak") || undefined,
    keluhan: fd.get("keluhan"), prioritas: fd.get("prioritas") || "Normal",
  });
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues.map((i) => i.message).join("; ") }, { status: 400 });
  const d = parsed.data;
  let unitKerjaId = d.unitKerjaId ?? null;
  if (d.alatId) {
    const alat = await prisma.alat.findUnique({ where: { id: d.alatId }, select: { unitKerjaId: true } });
    if (!alat) return NextResponse.json({ error: "Alat tidak dikenal." }, { status: 400 });
    unitKerjaId ??= alat.unitKerjaId;
  }
  // Pengguna ruangan (Viewer dengan unit kerja) hanya melapor untuk unitnya sendiri.
  const unitSaya = sesi.user.peran === "Viewer" ? sesi.user.unitKerjaId ?? null : null;
  if (unitSaya) {
    if (unitKerjaId && unitKerjaId !== unitSaya) return NextResponse.json({ error: "Alat atau unit di luar unit kerja Anda." }, { status: 403 });
    unitKerjaId = unitSaya;
  }
  if (unitKerjaId && !(await prisma.unitKerja.findUnique({ where: { id: unitKerjaId }, select: { id: true } }))) return NextResponse.json({ error: "Unit kerja tidak dikenal." }, { status: 400 });

  const bukti = await bacaBukti(fd);
  if ("error" in bukti) return NextResponse.json({ error: bukti.error }, { status: 400 });
  const ttd = await bacaTtdCoret(fd.get("ttd"));
  if (ttd && "error" in ttd) return NextResponse.json({ error: ttd.error }, { status: 400 });
  // Foto & video pertama → kolom laporan (dilihat STARS di menu Pemeliharaan); sisanya → LampiranBukti.
  const ambil = (j: "foto" | "video") => { const i = bukti.findIndex((b) => b.jenis === j); return i < 0 ? null : bukti.splice(i, 1)[0]; };
  const utama = { foto: ambil("foto"), video: ambil("video") };
  const tertulis: string[] = [];
  const tulis = async (b: BuktiSiap | null) => {
    if (!b) return null;
    await mkdir(folderPermintaan(), { recursive: true });
    const nama = `${randomUUID()}.${b.ext}`;
    await writeFile(join(folderPermintaan(), nama), b.buf);
    tertulis.push(nama);
    return nama;
  };
  try {
    const foto = await tulis(utama.foto), video = await tulis(utama.video);
    const ttdPelapor = ttd ? await simpanTtdCoret(ttd) : null;
    if (ttdPelapor) tertulis.push(ttdPelapor);
    const wr = await prisma.permintaanKerja.create({ data: {
      nomor: await nomorBerikut("WR"), namaAlat: d.namaAlat, alatId: d.alatId ?? null, unitKerjaId, lokasi: d.lokasi || null,
      pelapor: d.pelapor, kontak: d.kontak || sesi.user.email || null, keluhan: d.keluhan, prioritas: d.prioritas,
      foto, video, ttdPelapor, status: "Ditinjau", pelaporId: Number(sesi.user.id) || null,
    } });
    const n = await simpanBukti(bukti, { permintaanId: wr.id }, sesi.user.nama ?? sesi.user.email ?? null);
    const jumlah = (foto ? 1 : 0) + (video ? 1 : 0) + n;
    await audit("IMMS: laporan keluhan", { email: sesi.user.email, ip: ipDari(req.headers), objek: wr.nomor, detail: `${d.namaAlat} — ${d.prioritas}${jumlah ? ` +${jumlah} bukti` : ""}` });
    revalidatePath("/imms/keluhan");
    await kabariSetelahSimpan(wr.id);
    return NextResponse.json({ nomor: wr.nomor });
  } catch (err) {
    console.error("[emas] laporan keluhan:", err);
    await Promise.all(tertulis.map((n) => unlink(join(folderPermintaan(), n)).catch(() => {})));
    return NextResponse.json({ error: "Gagal menyimpan laporan. Coba lagi, atau hubungi petugas elektromedis." }, { status: 500 });
  }
}
