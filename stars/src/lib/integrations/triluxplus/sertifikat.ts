/**
 * Sertifikat kalibrasi dari Pustaka Digital TRILUX CMMS PLUS (/storage/default/index) → STARS. Hanya GET.
 *  - Pohon folder: Sertifikat › <nama alat> › <nomor seri>. Folder nomor seri dicocokkan ke alat STARS lewat aset
 *    TRILUX CMMS PLUS yang sudah tertaut (MATCHED), atau nomor seri yang hanya dipakai satu alat STARS.
 *  - Tiap berkas (PDF/JPG/PNG, dikenali dari isi) dipasang ke catatan Kalibrasi alat itu yang belum berberkas dengan tanggal
 *    terdekat sebelum tanggal unggah (≤ 18 bulan) → tampil di tabel Pengujian & Kalibrasi dan slot "Sertifikat Kalibrasi".
 *    Bila tidak ada catatan yang cocok → Dokumen alat (File Lainnya).
 *  - Tidak diunduh ulang: ditandai "Sinkron TRILUX CMMS PLUS (berkas <id>)" (Kalibrasi.diunggahOleh) atau
 *    keterangan "TRILUX CMMS PLUS berkas id <id>" (DokumenAlat).
 *  - Dibatasi TRILUXPLUS_DOKUMEN_MAKS unduhan per sinkron (bawaan 150); TRILUXPLUS_SYNC_DOKUMEN=false mematikan langkah ini.
 */
import { prisma } from "@/lib/prisma";
import { simpanSertifikat } from "@/lib/kalibrasi-berkas";
import { simpanDokumenAlat } from "@/lib/alat-berkas";
import { kenaliBerkas } from "@/lib/integrations/simgps/dokumen";
import { normKunci } from "@/lib/integrations/simgps/normalize";
import { TpLoginGagal, type SumberTp } from "./client";
import { bacaIdPustaka, bacaIsiFolder, bacaPohonFolder, type BerkasTp } from "./parse";

export const TANDA_DOK_TP = "TRILUX CMMS PLUS berkas id ";
export const OLEH_TP = (id: number) => `Sinkron TRILUX CMMS PLUS (berkas ${id})`;
const HARI = 86_400_000;

type Ringkas = { berkasBaru: number; berkasMenunggu: number; galat: number; catatan: string[] };
const catat = (r: Ringkas, s: string) => { if (r.catatan.length < 30) r.catatan.push(s); };

const namaAman = (nama: string, ext: string, cadangan: string) => {
  const n = nama.replace(/[\\/\r\n"]/g, "_").trim().slice(0, 200);
  return n ? (/\.[a-z0-9]+$/i.test(n) ? n : `${n}.${ext}`) : `${cadangan}.${ext}`;
};

/** Pilih catatan kalibrasi untuk berkas yang diunggah pada `diunggah` (yyyy-mm-dd): tanggal ≤ unggah+7 hari dan ≥ unggah−18 bulan, terbaru. Murni. */
export function pilihKalibrasi<K extends { tanggal: Date }>(kal: K[], diunggah: string | null): K | null {
  if (!diunggah) return null;
  const t = new Date(`${diunggah}T23:59:59+07:00`).getTime();
  const cocok = kal.filter((k) => k.tanggal.getTime() <= t + 7 * HARI && k.tanggal.getTime() >= t - 550 * HARI);
  return cocok.sort((a, b) => b.tanggal.getTime() - a.tanggal.getTime())[0] ?? null;
}

export async function unduhSertifikatTp(klien: SumberTp, r: Ringkas, log: (s: string) => void = () => {}) {
  if (!klien.berkas || process.env.TRILUXPLUS_SYNC_DOKUMEN === "false") return;
  const maks = Math.max(0, Number(process.env.TRILUXPLUS_DOKUMEN_MAKS ?? 150) || 0);
  const indeks = await klien.html("/storage/default/index");
  const pustaka = bacaIdPustaka(indeks);
  if (!pustaka) { catat(r, "Pustaka Digital: alamat isi folder tidak ditemukan"); return; }
  const folder = bacaPohonFolder(indeks);

  // Nomor seri → alat STARS
  const keAlat = new Map<string, number | null>();
  for (const a of await prisma.triluxPlusAlat.findMany({ where: { status: "MATCHED", alatId: { not: null } }, select: { nomorSeri: true, alatId: true } })) {
    const k = normKunci(a.nomorSeri); if (k) keAlat.set(k, keAlat.has(k) && keAlat.get(k) !== a.alatId ? null : a.alatId);
  }
  const perSeri = new Map<string, number[]>();
  for (const a of await prisma.alat.findMany({ where: { aktif: true, nomorSeri: { not: null } }, select: { id: true, nomorSeri: true } })) {
    const k = normKunci(a.nomorSeri); if (k) perSeri.set(k, [...(perSeri.get(k) ?? []), a.id]);
  }
  const alatUntuk = (sn: string) => { const k = normKunci(sn); if (!k) return null; if (keAlat.has(k)) return keAlat.get(k) ?? null; const p = perSeri.get(k); return p?.length === 1 ? p[0] : null; };

  const selesai = new Set<number>();
  for (const d of await prisma.dokumenAlat.findMany({ where: { keterangan: { startsWith: TANDA_DOK_TP } }, select: { keterangan: true } })) selesai.add(Number(d.keterangan!.slice(TANDA_DOK_TP.length)));
  for (const k of await prisma.kalibrasi.findMany({ where: { diunggahOleh: { startsWith: "Sinkron TRILUX CMMS PLUS (berkas " } }, select: { diunggahOleh: true } })) selesai.add(Number(k.diunggahOleh!.match(/berkas (\d+)/)?.[1]));

  let n = 0, tanpaAlat = 0;
  for (const f of folder) {
    const alatId = alatUntuk(f.nama);
    if (!alatId) { tanpaAlat++; continue; }
    let isi: BerkasTp[] = [];
    try {
      for (let p = 0; p < 20; p++) {
        const h = bacaIsiFolder(await klien.html(`/storage/folder/view/if/${pustaka}`, { id: String(f.id), p: String(p), t: "50" }));
        isi.push(...h.berkas);
        if (!h.berkas.length || isi.length >= h.total) break;
      }
    } catch (e) {
      if (e instanceof TpLoginGagal) throw e;
      r.galat++; catat(r, `folder ${f.nama}: ${(e as Error).message}`); continue;
    }
    isi = isi.filter((b) => !selesai.has(b.id));
    if (!isi.length) continue;
    const kal = await prisma.kalibrasi.findMany({ where: { alatId, berkas: null }, select: { id: true, tanggal: true } });
    for (const b of isi) {
      if (n >= maks) { r.berkasMenunggu++; continue; }
      try {
        n++;
        const u = await klien.berkas(b.url);
        const t = kenaliBerkas(u.body);
        if (!t) throw new Error(`bukan PDF/JPG/PNG (${u.contentType || "tanpa tipe"})`);
        if (u.body.length > 30 * 1024 * 1024) throw new Error("lebih dari 30 MB");
        const nama = namaAman(b.judul, t.ext, `sertifikat-tp-${b.id}`);
        const k = pilihKalibrasi(kal, b.diunggah);
        if (k) {
          const berkas = await simpanSertifikat({ buf: u.body, ext: t.ext, mime: t.mime, nama, ukuran: u.body.length });
          await prisma.kalibrasi.update({ where: { id: k.id }, data: { berkas, namaBerkas: nama, tipeBerkas: t.mime, ukuranBerkas: u.body.length, diunggahOleh: OLEH_TP(b.id) } });
          kal.splice(kal.indexOf(k), 1);
        } else {
          const berkas = await simpanDokumenAlat({ buf: u.body, ext: t.ext, mime: t.mime, nama, ukuran: u.body.length });
          await prisma.dokumenAlat.create({ data: { alatId, jenis: "LAINNYA", namaBerkas: nama, berkas, tipe: t.mime, ukuran: u.body.length, nomor: `Sertifikat kalibrasi TRILUX CMMS PLUS (SN ${f.nama})`.slice(0, 120), tanggal: b.diunggah ? new Date(`${b.diunggah}T00:00:00+07:00`) : null, keterangan: `${TANDA_DOK_TP}${b.id}`, diunggahOleh: "Sinkron TRILUX CMMS PLUS" } });
        }
        selesai.add(b.id); r.berkasBaru++;
      } catch (e) {
        if (e instanceof TpLoginGagal) throw e;
        r.galat++; catat(r, `berkas ${b.judul} (SN ${f.nama}): ${(e as Error).message}`);
      }
    }
  }
  if (tanpaAlat) catat(r, `Pustaka Digital: ${tanpaAlat} folder nomor seri belum cocok dengan satu alat STARS (tautkan di Review Alat).`);
  if (r.berkasMenunggu) catat(r, `${r.berkasMenunggu} sertifikat menunggu sinkron berikutnya (batas ${maks} unduhan per sinkron).`);
  log(`sertifikat Pustaka Digital: ${r.berkasBaru} diunduh, ${r.berkasMenunggu} menunggu, ${folder.length} folder (${tanpaAlat} tanpa alat)`);
}
