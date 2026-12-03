/**
 * Unduh dokumen dari SIMGPS (hanya GET, path di POLA_GET_DOKUMEN):
 *  - sertifikat kalibrasi → berkas catatan Kalibrasi (tampil di tabel Pengujian & Kalibrasi dan slot "Sertifikat Kalibrasi");
 *  - laporan kalibrasi    → Dokumen alat (File Lainnya), ditandai keterangan "SIMGPS laporan kalibrasi id <id>".
 * Lembar kerja (IPM) preventive TIDAK disimpan (±5 MB/berkas) — dibuka langsung dari SIMGPS lewat /api/simgps/lembar-kerja/<id WO>.
 * Hanya catatan yang belum punya berkas; dibatasi SIMGPS_DOKUMEN_MAKS unduhan per sinkron (bawaan 150), sisanya sinkron berikutnya.
 */
import { prisma } from "@/lib/prisma";
import { simpanSertifikat } from "@/lib/kalibrasi-berkas";
import { simpanDokumenAlat } from "@/lib/alat-berkas";
import { SimgpsLoginGagal, type SumberSimgps } from "./client";
import type { Ringkas } from "./sync";

const catat = (r: Ringkas, s: string) => { if (r.catatan.length < 30) r.catatan.push(s); };
export const TANDA_LAPORAN = "SIMGPS laporan kalibrasi id ";

/** Kenali isi berkas dari magic bytes (bukan dari nama/header). Halaman HTML galat → null. */
export function kenaliBerkas(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.subarray(0, 5).toString("latin1") === "%PDF-") return { ext: "pdf", mime: "application/pdf" };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  return null;
}

const namaAman = (nama: string | null | undefined, ext: string, cadangan: string) => {
  const n = (nama ?? "").replace(/[\\/\r\n"]/g, "_").trim().slice(0, 200);
  return n ? (/\.[a-z0-9]+$/i.test(n) ? n : `${n}.${ext}`) : `${cadangan}.${ext}`;
};

export async function unduhDokumen(klien: SumberSimgps, r: Ringkas, log: (s: string) => void = () => {}) {
  const maks = Math.max(0, Number(process.env.SIMGPS_DOKUMEN_MAKS ?? 150) || 0);
  const kal = await prisma.kalibrasi.findMany({ where: { simgpsRecordId: { startsWith: "cal:" } }, select: { id: true, alatId: true, tanggal: true, simgpsRecordId: true, berkas: true }, orderBy: { tanggal: "desc" } });
  const data = new Map((await prisma.simgpsRecord.findMany({ where: { jenis: "CALIBRATION" }, select: { simgpsRecordId: true, data: true } })).map((x) => [x.simgpsRecordId, x.data]));
  const lapAda = new Set((await prisma.dokumenAlat.findMany({ where: { keterangan: { startsWith: TANDA_LAPORAN } }, select: { keterangan: true } })).map((d) => d.keterangan));
  let n = 0;

  const ambil = async (path: string) => {
    n++;
    const u = await klien.get(path);
    const t = kenaliBerkas(u.body);
    if (!t) throw new Error(`${path}: bukan PDF/JPG/PNG (${u.contentType || "tanpa tipe"})`);
    if (u.body.length > 30 * 1024 * 1024) throw new Error(`${path}: lebih dari 30 MB`);
    return { buf: u.body, ...t };
  };

  for (const k of kal) {
    const id = k.simgpsRecordId!.slice(4);
    let d: { certificate?: string | null; report?: string | null } = {};
    try { d = JSON.parse(data.get(id) ?? "{}"); } catch { /* data rusak: lewati */ }
    const tugas: (() => Promise<void>)[] = [];
    if (!k.berkas && d.certificate) tugas.push(async () => {
      const f = await ambil(`/record/download/certificate/${id}`);
      const nama = namaAman(d.certificate, f.ext, `sertifikat-${id}`);
      const berkas = await simpanSertifikat({ buf: f.buf, ext: f.ext, mime: f.mime, nama, ukuran: f.buf.length });
      await prisma.kalibrasi.update({ where: { id: k.id }, data: { berkas, namaBerkas: nama, tipeBerkas: f.mime, ukuranBerkas: f.buf.length, diunggahOleh: "Sinkron SIMGPS" } });
      r.baru++;
    });
    const tanda = `${TANDA_LAPORAN}${id}`;
    if (d.report && !lapAda.has(tanda)) tugas.push(async () => {
      const f = await ambil(`/record/download/report/${id}`);
      const nama = namaAman(d.report, f.ext, `laporan-kalibrasi-${id}`);
      const berkas = await simpanDokumenAlat({ buf: f.buf, ext: f.ext, mime: f.mime, nama, ukuran: f.buf.length });
      await prisma.dokumenAlat.create({ data: { alatId: k.alatId, jenis: "LAINNYA", namaBerkas: nama, berkas, tipe: f.mime, ukuran: f.buf.length, nomor: d.report?.slice(0, 120) ?? null, tanggal: k.tanggal, keterangan: tanda, diunggahOleh: "Sinkron SIMGPS" } });
      lapAda.add(tanda); r.baru++;
    });
    for (const t of tugas) {
      if (n >= maks) { r.dilewati++; continue; }
      try { await t(); } catch (e) {
        if (e instanceof SimgpsLoginGagal) throw e;
        r.error++; catat(r, (e as Error).message);
      }
    }
  }
  if (r.dilewati) catat(r, `${r.dilewati} dokumen menunggu sinkron berikutnya (batas ${maks} unduhan per sinkron).`);
  r.dibaca = n;
  log(`DOKUMEN: ${r.baru} berkas disimpan, ${r.dilewati} menunggu, ${r.error} galat`);
}
