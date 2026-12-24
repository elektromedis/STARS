/** Usulan penghapusan alat — dipakai EMAS (Usulan Penghapusan) dan STARS (HTM WHO 2025). Server saja. */
import { prisma } from "./prisma";

export const ALASAN_HAPUS = ["Rusak berat", "Usang / obsolete", "Tidak ekonomis diperbaiki", "Tidak aman", "Lainnya"] as const;
export const TUJUAN_HAPUS = ["Dibuang", "Didonasikan", "Dijual / lelang", "Tukar tambah", "Dialihkan internal"] as const;

export async function buatUsulanPenghapusan(d: { alatId: number; alasan: string; tujuan: string; kategoriLimbah?: string; keterangan: string; pengusul: string }): Promise<{ nomor: string } | { error: string }> {
  const alat = await prisma.alat.findUnique({ where: { id: d.alatId }, select: { id: true, aktif: true, kategoriLimbah: true } });
  if (!alat?.aktif) return { error: "Pilih alat aktif." };
  if (await prisma.penghapusan.findFirst({ where: { alatId: alat.id, status: { in: ["Diajukan", "Diverifikasi"] } } })) return { error: "Alat ini sudah dalam proses penghapusan." };
  if (!(ALASAN_HAPUS as readonly string[]).includes(d.alasan) || !(TUJUAN_HAPUS as readonly string[]).includes(d.tujuan)) return { error: "Alasan dan tujuan wajib diisi." };
  const th = new Date().getFullYear();
  const akhir = await prisma.penghapusan.findFirst({ where: { nomor: { startsWith: `HPS-${th}-` } }, orderBy: { nomor: "desc" }, select: { nomor: true } });
  const nomor = `HPS-${th}-${String((Number(akhir?.nomor.slice(9)) || 0) + 1).padStart(4, "0")}`;
  await prisma.penghapusan.create({ data: { nomor, alatId: alat.id, alasan: d.alasan, tujuan: d.tujuan, keterangan: d.keterangan.trim().slice(0, 500) || null, kategoriLimbah: d.kategoriLimbah || alat.kategoriLimbah || null, pengusul: d.pengusul } });
  return { nomor };
}

/** Daftar usulan beserta data alatnya, untuk halaman & berkas daftar usulan bagi pengelola aset. */
export async function daftarPenghapusan() {
  const h = await prisma.penghapusan.findMany({ orderBy: { createdAt: "desc" } });
  const alat = new Map((await prisma.alat.findMany({ where: { id: { in: h.map((x) => x.alatId) } }, select: { id: true, kode: true, nama: true, merek: true, model: true, nomorSeri: true, noUrutAset: true, kodeSimak: true, kodeAspak: true, statusKepemilikan: true, tahunPerolehan: true, tahunPembelian: true, hargaPerolehan: true, kondisi: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } } })).map((a) => [a.id, a]));
  return h.map((x) => ({ ...x, alat: alat.get(x.alatId) ?? null }));
}
