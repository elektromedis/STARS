/** Foto profil (UPLOAD_DIR/emas-profil) dan penanggung jawab ruangan. Server saja. */
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { prisma } from "./prisma";
import { ROLE_PJ_RUANGAN } from "./role-daftar";

export const folderProfil = () => join(process.env.UPLOAD_DIR || join(process.cwd(), "uploads"), "emas-profil");
export const POLA_FOTO = /^[0-9a-f-]{36}\.jpg$/;
/** Browser sudah memotong foto jadi JPEG 480 px (±60 KB); batas ini hanya pagar. */
export const BATAS_FOTO_PROFIL = 1024 * 1024;
export const modeBaca = () => process.env.STARS_MODE === "internet";

const buang = (foto: string | null) => (foto && POLA_FOTO.test(foto) ? unlink(join(folderProfil(), foto)).catch(() => {}) : undefined);

/** Ganti foto (null = hapus). Berkas lama dihapus setelah basis data menunjuk yang baru. */
export async function gantiFoto(id: number, isi: Uint8Array | null) {
  const lama = await prisma.pengguna.findUnique({ where: { id }, select: { foto: true } });
  if (!lama) return false;
  let foto: string | null = null;
  if (isi) {
    foto = `${randomUUID()}.jpg`;
    await mkdir(folderProfil(), { recursive: true });
    await writeFile(join(folderProfil(), foto), isi, { mode: 0o600 });
  }
  try { await prisma.pengguna.update({ where: { id }, data: { foto } }); } catch (e) { await buang(foto); throw e; }
  await buang(lama.foto);
  return true;
}

export const fotoSah = (b: Uint8Array) => b.length > 100 && b.length <= BATAS_FOTO_PROFIL && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/**
 * Nama penanggung jawab untuk sebuah unit: pemegang peran "Penanggung Jawab Ruangan" di unit itu;
 * bila belum ada, kepala ruangan yang tercatat di data ruangan. Kosong = belum ditetapkan.
 */
export async function penanggungJawab(unit: number | null, ruanganId: number | null): Promise<string[]> {
  if (!unit) return [];
  const pj = await prisma.pengguna.findMany({ where: { role: ROLE_PJ_RUANGAN, unitKerjaId: unit, aktif: true, menunggu: false }, orderBy: { nama: "asc" }, select: { nama: true } });
  if (pj.length) return pj.map((p) => p.nama);
  const kepala = ruanganId ? (await prisma.ruangan.findUnique({ where: { id: ruanganId }, select: { kepala: true } }))?.kepala?.trim() : null;
  return kepala ? [kepala] : [];
}

/** Ruangan yang boleh dipilih di profil: ruangan aktif di unitnya, atau semua bila akun tidak dibatasi unit. */
export const ruanganPilihan = (unit: number | null) => prisma.ruangan.findMany({
  where: { aktif: true, ...(unit ? { unitKerjaId: unit } : {}) }, orderBy: [{ unitKerja: { urut: "asc" } }, { nama: "asc" }],
  select: { id: true, nama: true, unitKerjaId: true, unitKerja: { select: { nama: true } } },
});
