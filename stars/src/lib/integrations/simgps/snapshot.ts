/** Snapshot mentah (.xlsx/HTML) di disk: <SIMGPS_SNAPSHOT_DIR>/YYYY/MM/DD/<run>-<sumber>.<ext>. Usia > 90 hari dihapus otomatis. */
import { createHash } from "node:crypto";
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { prisma } from "@/lib/prisma";

export const folderSnapshot = () => process.env.SIMGPS_SNAPSHOT_DIR || join(process.env.UPLOAD_DIR || join(process.cwd(), "uploads"), "simgps-snapshots");
export const sha256 = (b: Buffer) => createHash("sha256").update(b).digest("hex");

export async function simpanSnapshot(runId: number, source: string, ext: string, body: Buffer, waktu = new Date()) {
  const w = new Date(waktu.getTime() + 7 * 3_600_000).toISOString();
  const dir = join(folderSnapshot(), w.slice(0, 4), w.slice(5, 7), w.slice(8, 10));
  await mkdir(dir, { recursive: true });
  const file = join(dir, `${runId}-${source.toLowerCase()}.${ext}`);
  await writeFile(file, body);
  const contentHash = sha256(body);
  await prisma.simgpsRawSnapshot.create({ data: { runId, source, contentHash, path: relative(folderSnapshot(), file), ukuran: body.length, fetchedAt: waktu } });
  return contentHash;
}

/** Hapus snapshot > 90 hari (berkas + baris) dan folder tanggal yang kosong. */
export async function bersihkanSnapshot(hari = 90) {
  const batas = new Date(Date.now() - hari * 86400000);
  const lama = await prisma.simgpsRawSnapshot.findMany({ where: { fetchedAt: { lt: batas } }, select: { id: true, path: true } });
  for (const s of lama) await rm(join(folderSnapshot(), s.path), { force: true }).catch(() => {});
  if (lama.length) await prisma.simgpsRawSnapshot.deleteMany({ where: { id: { in: lama.map((s) => s.id) } } });
  const akar = folderSnapshot();
  for (const y of await readdir(akar).catch(() => [] as string[])) for (const m of await readdir(join(akar, y)).catch(() => [] as string[])) for (const d of await readdir(join(akar, y, m)).catch(() => [] as string[])) {
    const t = new Date(`${y}-${m}-${d}T00:00:00+07:00`);
    if (!Number.isNaN(t.getTime()) && t < batas) await rm(join(akar, y, m, d), { recursive: true, force: true }).catch(() => {});
  }
  return lama.length;
}
