/**
 * Baca ulang ASPAK → tabel AspakAlat + AspakRuangRef (rekonsiliasi; TIDAK menulis apa pun ke ASPAK maupun ke data alat STARS).
 *  1. Login, ambil "Rincian Alat Kesehatan" dan pohon ruang (Input Data › Alat), logout.
 *  2. Baris diberi kunci stabil; keputusan manual lama (metode MANUAL atau status DIABAIKAN) dipertahankan.
 *  3. Sisanya dicocokkan otomatis ke alat STARS (./cocok.ts). Baris yang sudah hilang dari ASPAK dihapus dari tabel.
 */
import { prisma } from "@/lib/prisma";
import { AspakClient, type AspakDilarang } from "./client";
import { bacaRincian, beriKunci } from "./parse";
import { bedaPasangan, cocokkanAspak, type AlatCocok } from "./cocok";
import { simpanPohonRuang } from "./kirim";

export type RingkasAspak = {
  aspak: number; cocok: number; perluCek: number; hanyaAspak: number; diabaikan: number; manual: number;
  hanyaStarsAktif: number; bedaTahun: number; bedaHarga: number; rusakAspak: number; baru: number; dihapus: number; catatan: string[];
};
export const aspakTerkonfigurasi = () => !!(process.env.ASPAK_USERNAME?.trim() && process.env.ASPAK_PASSWORD);
export class AspakSedangBerjalan extends Error {}
let berjalan = false;
const MACET_MS = 3_600_000;

type Opsi = { trigger: "MANUAL" | "CRON"; oleh?: string | null; log?: (s: string) => void; klien?: Pick<AspakClient, "rincianAlat" | "logout"> & Partial<Pick<AspakClient, "pohonRuang">> };

export async function bacaUlangAspak(o: Opsi): Promise<RingkasAspak> {
  if (berjalan || (await prisma.aspakSyncRun.count({ where: { status: "RUNNING", startedAt: { gt: new Date(Date.now() - MACET_MS) } } }))) throw new AspakSedangBerjalan("Baca ASPAK lain sedang berjalan.");
  berjalan = true;
  const run = await prisma.aspakSyncRun.create({ data: { trigger: o.trigger, triggeredBy: o.oleh ?? null } });
  const log = o.log ?? (() => {});
  try {
    const k = o.klien ?? AspakClient.dariEnv(log);
    let html: string, pohon: string | null = null;
    try {
      html = await k.rincianAlat();
      try { pohon = (await k.pohonRuang?.()) ?? null; } catch (e) { log(`pohon ruang ASPAK tidak terbaca: ${(e as Error).message}`); }
    } finally { await k.logout(); }
    const baris = beriKunci(bacaRincian(html));
    if (!baris.length) throw new Error("Rincian alat ASPAK terbaca kosong — tabel lama tidak diubah.");
    log(`${baris.length} baris alat ASPAK dibaca`);
    const r = await simpanRekon(baris);
    if (pohon) { const n = await simpanPohonRuang(pohon); log(`${n} ruang ASPAK dibaca`); if (!n) r.catatan.push("Pohon ruang ASPAK terbaca kosong."); }
    await prisma.aspakSyncRun.update({ where: { id: run.id }, data: { status: "SUCCESS", finishedAt: new Date(), ringkasan: JSON.stringify(r) } });
    log(`selesai: ${r.cocok} cocok, ${r.perluCek} perlu cek, ${r.hanyaAspak} hanya di ASPAK, ${r.hanyaStarsAktif} hanya di STARS`);
    return r;
  } catch (e) {
    await prisma.aspakSyncRun.update({ where: { id: run.id }, data: { status: "FAILED", finishedAt: new Date(), errorMessage: (e as Error | AspakDilarang).message.slice(0, 500) } });
    throw e;
  } finally { berjalan = false; }
}

/** Simpan hasil baca + pencocokan (juga dipakai ulang setelah keputusan manual). */
export async function simpanRekon(baris: ReturnType<typeof beriKunci>): Promise<RingkasAspak> {
  const lama = new Map((await prisma.aspakAlat.findMany({ select: { kunci: true, alatId: true, status: true, metode: true, skor: true } })).map((x) => [x.kunci, x]));
  const alat = await prisma.alat.findMany({ select: { id: true, nama: true, merek: true, model: true, nomorSeri: true, tahunPerolehan: true, hargaPerolehan: true, aktif: true } });
  const adaAlat = new Map(alat.map((a) => [a.id, a]));
  const kunciBaru = new Set(baris.map((b) => b.kunci));

  // keputusan manual yang tetap berlaku
  const tetap = new Map<string, { alatId: number | null; status: string; metode: string | null; skor: number | null }>();
  const dipakai = new Set<number>();
  for (const b of baris) {
    const l = lama.get(b.kunci);
    if (!l) continue;
    if (l.status === "DIABAIKAN") tetap.set(b.kunci, { alatId: null, status: "DIABAIKAN", metode: l.metode, skor: null });
    else if (l.metode === "MANUAL" && (l.alatId == null || (adaAlat.has(l.alatId) && !dipakai.has(l.alatId)))) {
      tetap.set(b.kunci, { alatId: l.alatId, status: l.alatId ? "COCOK" : "HANYA_ASPAK", metode: "MANUAL", skor: l.skor });
      if (l.alatId) dipakai.add(l.alatId);
    }
  }
  const otomatis = baris.filter((b) => !tetap.has(b.kunci));
  const hasil = cocokkanAspak(otomatis, alat.filter((a) => !dipakai.has(a.id)) as AlatCocok[]);

  const r: RingkasAspak = { aspak: baris.length, cocok: 0, perluCek: 0, hanyaAspak: 0, diabaikan: 0, manual: tetap.size, hanyaStarsAktif: 0, bedaTahun: 0, bedaHarga: 0, rusakAspak: 0, baru: 0, dihapus: 0, catatan: [] };
  const posisi = new Map(otomatis.map((b, i) => [b.kunci, i]));
  const data = baris.map((b) => {
    const t = tetap.get(b.kunci);
    const h: { alatId: number | null; status: string; metode: string | null; skor: number | null } = t ?? hasil.get(posisi.get(b.kunci)!) ?? { alatId: null, status: "HANYA_ASPAK", metode: null, skor: null };
    if (h.status === "COCOK") r.cocok++; else if (h.status === "PERLU_CEK") r.perluCek++; else if (h.status === "DIABAIKAN") r.diabaikan++; else r.hanyaAspak++;
    if (b.kondisi && b.kondisi !== "Baik") r.rusakAspak++;
    if (!lama.has(b.kunci)) r.baru++;
    const s = h.alatId ? adaAlat.get(h.alatId) : null;
    if (s) { const d = bedaPasangan(b, s); if (d.includes("tahun beda")) r.bedaTahun++; if (d.includes("harga beda")) r.bedaHarga++; }
    const { kunci, ...isi } = b;
    return { kunci, ...isi, nomorSeri: b.nomorSeri || null, tipe: b.tipe || null, merek: b.merek || null, distributor: b.distributor || null, sumberDana: b.sumberDana || null, kondisi: b.kondisi || null, keterangan: b.keterangan || null, alatId: h.alatId, status: h.status, metode: h.metode, skor: h.skor };
  });
  const terpasang = new Set(data.filter((d) => d.alatId && (d.status === "COCOK" || d.status === "PERLU_CEK")).map((d) => d.alatId!));
  r.hanyaStarsAktif = alat.filter((a) => a.aktif && !terpasang.has(a.id)).length;
  const hapus = [...lama.keys()].filter((k) => !kunciBaru.has(k));
  r.dihapus = hapus.length;

  await prisma.$transaction(async (tx) => {
    for (let i = 0; i < hapus.length; i += 500) await tx.aspakAlat.deleteMany({ where: { kunci: { in: hapus.slice(i, i + 500) } } });
    for (const d of data) await tx.aspakAlat.upsert({ where: { kunci: d.kunci }, create: d, update: d });
  }, { timeout: 120_000 });
  return r;
}

/** Hitung ulang pencocokan otomatis dari baris yang sudah tersimpan (tanpa membaca ASPAK) — setelah tautan manual dilepas, dsb. */
export async function cocokkanUlangTersimpan() {
  const b = await prisma.aspakAlat.findMany({ orderBy: { id: "asc" } });
  return simpanRekon(b.map((x) => ({ kunci: x.kunci, jenisId: x.jenisId, kelompok: x.kelompok ?? "", pelayanan: x.pelayanan ?? "", ruangan: x.ruangan, nama: x.nama, nomorSeri: x.nomorSeri ?? "", tipe: x.tipe ?? "", merek: x.merek ?? "", distributor: x.distributor ?? "", tahun: x.tahun, sumberDana: x.sumberDana ?? "", kondisi: x.kondisi ?? "", valid: x.valid, harga: x.harga, keterangan: x.keterangan ?? "" })));
}
