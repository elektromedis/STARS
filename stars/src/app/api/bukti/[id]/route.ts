import { open, stat } from "node:fs/promises";
import { join } from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { sesiApi, sesiBacaEmas } from "@/lib/sesi";
import { cukup } from "@/lib/peran";
import { prisma } from "@/lib/prisma";
import { audit, ipDari } from "@/lib/audit";
import { MIME_BUKTI, POLA_BERKAS_BUKTI, TAMPIL_BUKTI } from "@/lib/bukti";
import { folderBukti, hapusBerkasBukti } from "@/lib/bukti-simpan";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function ambil(idTeks: string, s: { user: { peran: string; unitKerjaId?: number | null } }) {
  const id = Number(idTeks);
  if (!Number.isInteger(id) || id <= 0) return { tolak: NextResponse.json({ error: "ID tidak valid." }, { status: 400 }) };
  const l = await prisma.lampiranBukti.findUnique({ where: { id }, include: { permintaan: { select: { nomor: true, unitKerjaId: true } }, perintah: { select: { nomor: true, alat: { select: { unitKerjaId: true } } } } } });
  if (!l || !POLA_BERKAS_BUKTI.test(l.berkas)) return { tolak: NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 }) };
  const unitSaya = s.user.peran === "Viewer" ? s.user.unitKerjaId ?? null : null;
  const unitBerkas = l.permintaan?.unitKerjaId ?? l.perintah?.alat?.unitKerjaId ?? null;
  if (unitSaya && unitBerkas && unitBerkas !== unitSaya) return { tolak: NextResponse.json({ error: "Berkas ini bukan milik unit kerja Anda." }, { status: 403 }) };
  return { l };
}

/** GET /api/bukti/<id> — lihat/unduh bukti (petugas yang masuk). Mendukung Range agar video bisa diputar & digeser. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { sesi, tolak } = await sesiBacaEmas("Viewer");
  if (tolak) return tolak;
  const r0 = await ambil((await params).id, sesi);
  if (!r0.l) return r0.tolak;
  const l = r0.l;
  const ext = l.berkas.split(".").pop()!.toLowerCase();
  const jalur = join(folderBukti(), l.berkas);
  let ukuran: number;
  try { ukuran = (await stat(jalur)).size; } catch { return NextResponse.json({ error: "Berkas tidak ditemukan." }, { status: 404 }); }
  const unduh = req.nextUrl.searchParams.has("unduh") || !TAMPIL_BUKTI.has(ext);
  const namaAman = l.namaBerkas.replace(/[^\w.\- ()]+/g, "_");
  const dasar: Record<string, string> = {
    "Content-Type": MIME_BUKTI[ext] ?? "application/octet-stream", "Accept-Ranges": "bytes", "Cache-Control": "private, max-age=3600", "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${unduh ? "attachment" : "inline"}; filename="${namaAman}"; filename*=UTF-8''${encodeURIComponent(l.namaBerkas)}`,
  };
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  let awal = 0, akhir = ukuran - 1, status = 200;
  if (r && (r[1] || r[2])) {
    if (r[1]) { awal = Number(r[1]); if (r[2]) akhir = Math.min(Number(r[2]), ukuran - 1); }
    else { awal = Math.max(0, ukuran - Number(r[2])); }
    if (awal > akhir || awal >= ukuran) return new NextResponse(null, { status: 416, headers: { ...dasar, "Content-Range": `bytes */${ukuran}` } });
    status = 206;
  }
  const panjang = akhir - awal + 1;
  const fh = await open(jalur, "r");
  try {
    const buf = Buffer.alloc(panjang);
    await fh.read(buf, 0, panjang, awal);
    return new NextResponse(new Uint8Array(buf), { status, headers: { ...dasar, "Content-Length": String(panjang), ...(status === 206 ? { "Content-Range": `bytes ${awal}-${akhir}/${ukuran}` } : {}) } });
  } finally { await fh.close(); }
}

/** DELETE /api/bukti/<id> — hapus bukti: Admin, atau teknisi yang mengunggahnya. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { sesi, tolak } = await sesiApi("Operator");
  if (tolak) return tolak;
  const r0 = await ambil((await params).id, sesi);
  if (!r0.l) return r0.tolak;
  const l = r0.l;
  if (!cukup(sesi.user.peran, "Admin") && l.diunggahOleh !== (sesi.user.nama ?? sesi.user.email)) return NextResponse.json({ error: "Hanya pengunggah atau Admin yang bisa menghapus." }, { status: 403 });
  await prisma.lampiranBukti.delete({ where: { id: l.id } });
  if (!(await prisma.lampiranBukti.count({ where: { berkas: l.berkas } }))) await hapusBerkasBukti(l.berkas);
  const objek = l.permintaan?.nomor ?? l.perintah?.nomor ?? null;
  await audit("bukti.hapus", { email: sesi.user.email, ip: ipDari(req.headers), objek, detail: l.namaBerkas });
  if (l.perintah) revalidatePath(`/imms/perbaikan/${l.perintah.nomor}`);
  if (l.permintaan) revalidatePath(`/imms/keluhan/${l.permintaan.nomor}`);
  return NextResponse.json({ ok: true });
}
