/**
 * Simpan hasil baca workbook nomenklatur ke basis data STARS (dipakai juga EMASCARE, SMARTMFK, dan disinkron ke TRILUX CMMS LITE).
 * Hanya MENAMBAH/MEMPERBARUI: nomenklatur di-upsert per kunci; unit kerja & ruangan baru ditambahkan, yang lama tidak diubah/dihapus.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { kunciNomenklatur, unitUntukRuangan, type HasilBacaNomenklatur } from "./nomenklatur";

export type RingkasNomenklatur = {
  perKategori: Record<string, { baru: number; diperbarui: number }>;
  aspakKode: number; unitBaru: string[]; ruanganBaru: { nama: string; unit: string; tebakan: boolean }[]; ruanganAda: number;
};

export async function simpanNomenklatur(h: HasilBacaNomenklatur): Promise<RingkasNomenklatur> {
  const ring: RingkasNomenklatur = { perKategori: {}, aspakKode: 0, unitBaru: [], ruanganBaru: [], ruanganAda: 0 };

  // 1. Nomenklatur (upsert per kunci)
  const kunci = h.baris.map((b) => kunciNomenklatur(b));
  const ada = new Set<string>();
  for (let i = 0; i < kunci.length; i += 500) for (const x of await prisma.nomenklatur.findMany({ where: { kunci: { in: kunci.slice(i, i + 500) } }, select: { kunci: true } })) ada.add(x.kunci);
  const ops: Prisma.PrismaPromise<unknown>[] = [];
  h.baris.forEach((b, i) => {
    const k = kunci[i];
    const data = { kategori: b.kategori, sumber: b.sumber, kelompok: b.kelompok, kode: b.kode ?? null, nama: b.nama, induk: b.induk ?? null, subInduk: b.subInduk ?? null, sinonim: b.sinonim ?? null, nilai: b.nilai ?? null, urut: b.urut, aktif: true };
    ops.push(prisma.nomenklatur.upsert({ where: { kunci: k }, create: { kunci: k, ...data }, update: data }));
    const r = (ring.perKategori[b.kategori] ??= { baru: 0, diperbarui: 0 });
    if (ada.has(k)) r.diperbarui++; else { r.baru++; ada.add(k); }
  });
  // Kode alat ASPAK juga ke tabel AspakKode (dipakai ASPAK/RS Online & klasifikasi alat).
  for (const b of h.baris) if (b.kategori === "ASPAK" && b.kelompok === "Nomenklatur alat kesehatan" && b.kode) {
    ops.push(prisma.aspakKode.upsert({ where: { kode: b.kode }, create: { kode: b.kode, nama: b.nama.slice(0, 300), kelompok: "Alat Kesehatan" }, update: { nama: b.nama.slice(0, 300) } }));
    ring.aspakKode++;
  }
  for (let i = 0; i < ops.length; i += 300) await prisma.$transaction(ops.slice(i, i + 300));

  // 2. Unit kerja ("Pelayanan") — tambah yang belum ada
  const unit = await prisma.unitKerja.findMany({ select: { id: true, nama: true, urut: true } });
  let urut = Math.max(0, ...unit.map((u) => u.urut));
  for (const nama of h.unitKerja) {
    if (unit.some((u) => u.nama.toLowerCase() === nama.toLowerCase())) continue;
    const u = await prisma.unitKerja.create({ data: { nama, urut: ++urut }, select: { id: true, nama: true, urut: true } });
    unit.push(u); ring.unitBaru.push(nama);
  }

  // 3. Ruangan ("Lokasi") — tambah yang belum ada di unit mana pun; unit ditebak dari awalan nama, sisanya ke "TIDAK ADA"
  const ruang = await prisma.ruangan.findMany({ select: { nama: true } });
  const sudah = new Set(ruang.map((r) => r.nama.trim().toLowerCase()));
  const cadangan = unit.find((u) => u.nama.toUpperCase() === "TIDAK ADA");
  for (const nama of h.ruangan) {
    if (sudah.has(nama.toLowerCase())) { ring.ruanganAda++; continue; }
    const tebak = unitUntukRuangan(nama, unit.map((u) => u.nama));
    const u = tebak ? unit.find((x) => x.nama === tebak)! : cadangan;
    if (!u) continue;
    const lantai = nama.match(/\bLT\.?\s*(\d+)\b/i)?.[1];
    await prisma.ruangan.create({ data: { nama, unitKerjaId: u.id, gedung: lantai ? `Lantai ${lantai}` : null } });
    sudah.add(nama.toLowerCase()); ring.ruanganBaru.push({ nama, unit: u.nama, tebakan: !tebak });
  }
  return ring;
}
