import { createWriteStream } from "node:fs";
import { mkdir, rename, unlink } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { audit, ipDari } from "@/lib/audit";
import { BATAS_FOTO, BATAS_VIDEO, MAKS_MEDIA, type MediaCms } from "@/lib/emas-cms";
import { bacaCms, folderCms, jenisDariIsi, simpanCms } from "@/lib/emas-cms-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const tolak = (pesan: string, status = 400) => NextResponse.json({ error: pesan }, { status });

/**
 * Unggah satu foto/video untuk dashboard EMAS (CMS). Hanya Super Admin.
 * Badan permintaan = isi berkas mentah (bukan multipart) dan ditulis langsung ke disk sambil dihitung ukurannya,
 * jadi video besar tidak ditampung di memori. Jenis dikenali dari isi berkas. Rute ini dikecualikan dari middleware
 * (batas 32 MB middleware) — pemeriksaan sesi dilakukan di sini.
 */
export async function POST(req: Request) {
  const s = await auth();
  if (s?.user?.peran !== "Super Admin") return tolak("Hanya Super Admin yang dapat mengunggah media.", 403);
  if (req.headers.get("x-emas-cms") !== "1") return tolak("Permintaan tidak sah.", 403);
  const asal = req.headers.get("origin"), host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (asal && host && new URL(asal).host !== host.split(",")[0].trim()) return tolak("Asal permintaan tidak sah.", 403);
  const cms = await bacaCms();
  if (cms.media.item.length >= MAKS_MEDIA) return tolak(`Maksimal ${MAKS_MEDIA} media. Hapus yang tidak dipakai dulu.`);
  const panjang = Number(req.headers.get("content-length") || 0);
  if (panjang > BATAS_VIDEO) return tolak("Berkas terlalu besar (video maks 200 MB, foto maks 10 MB).", 413);
  if (!req.body) return tolak("Berkas kosong.");

  await mkdir(folderCms(), { recursive: true });
  const id = randomUUID(), sementara = join(folderCms(), `${id}.unggah`);
  const tulis = createWriteStream(sementara);
  const pembaca = req.body.getReader();
  let ukuran = 0, kepala = new Uint8Array(0), jenis: ReturnType<typeof jenisDariIsi> = null, gagal = "";
  try {
    for (;;) {
      const { done, value } = await pembaca.read();
      if (done) break;
      ukuran += value.byteLength;
      if (kepala.length < 16) { const g = new Uint8Array(kepala.length + value.length); g.set(kepala); g.set(value, kepala.length); kepala = g; }
      if (!jenis && kepala.length >= 12) { jenis = jenisDariIsi(kepala); if (!jenis) { gagal = "Jenis berkas tidak didukung. Foto: JPG, PNG, WEBP. Video: MP4 atau WEBM."; break; } }
      if (ukuran > (jenis?.jenis === "foto" ? BATAS_FOTO : BATAS_VIDEO)) { gagal = jenis?.jenis === "foto" ? "Foto maksimal 10 MB." : "Video maksimal 200 MB."; break; }
      if (!tulis.write(value)) await new Promise<void>((r) => tulis.once("drain", () => r()));
    }
  } catch { gagal = "Unggahan terputus. Coba lagi."; }
  await new Promise<void>((r) => tulis.end(() => r()));
  if (!gagal && (!jenis || ukuran === 0)) gagal = "Berkas kosong atau tidak dikenali.";
  if (gagal) { await pembaca.cancel().catch(() => {}); await unlink(sementara).catch(() => {}); return tolak(gagal); }

  const berkas = `${id}.${jenis!.ext}`;
  await rename(sementara, join(folderCms(), berkas));
  const namaAsli = decodeURIComponent(req.headers.get("x-nama-berkas") ?? "").replace(/\.[a-z0-9]+$/i, "").slice(0, 120);
  const aset = req.headers.get("x-untuk") === "aset"; // logo / kartu Lapor: tidak masuk galeri
  const item: MediaCms = { id, berkas, jenis: jenis!.jenis, judul: namaAsli, keterangan: "", tampil: !aset, ukuran, diunggah: new Date().toISOString(), ...(aset ? { aset: true } : {}) };
  await simpanCms((c) => ({ ...c, media: { ...c.media, item: [...c.media.item, item] } }), s.user.email ?? "");
  await audit("emas.cms.media", { email: s.user.email, ip: ipDari(req.headers), objek: berkas, detail: `${jenis!.jenis} ${(ukuran / 1048576).toFixed(1)} MB` });
  return NextResponse.json({ item });
}
