/**
 * Sinkron TRILUX CMMS PLUS → STARS (tarik hanya-baca data kalibrasi).
 *  1. Daftar aset: /inventarisr/list?t=0|1 (20 per halaman).
 *  2. Per aset: info aset (hanya bila belum dikenal, atau penuh) + info pemeliharaan (panel "Data Kalibrasi").
 *  3. Pencocokan ke alat STARS lewat nomor seri (+ merk). Tidak pernah membuat alat baru; yang ragu → PENDING_REVIEW.
 *  4. Aset MATCHED → catatan Kalibrasi (kunci "tpx:<id aset>:<tanggal>"). Bila alat itu sudah punya kalibrasi di tanggal yang
 *     sama (input manual / SIMGPS), tidak dibuat ganda.
 *  5. Sertifikat kalibrasi dari Pustaka Digital → berkas Kalibrasi / Dokumen alat (lihat ./sertifikat.ts).
 * Penjadwal: TRILUXPLUS_SYNC_ENABLED=true, TRILUXPLUS_SYNC_CRON (WIB, bawaan "30 2,13 * * *").
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { normKunci } from "@/lib/integrations/simgps/normalize";
import { TriluxPlusClient, TpLoginGagal, type SumberTp } from "./client";
import { bacaAset, bacaDaftar, bacaKalibrasi, type KalTp } from "./parse";
import { unduhSertifikatTp } from "./sertifikat";

export const CRON_TP_BAWAAN = "30 2,13 * * *";
const MACET_MS = 2 * 3_600_000;
const JENIS_DAFTAR = ["0", "1"]; // 0 = Inventaris Alat (medik), 1 = Inventaris Nonmedik

export type RingkasTp = { aset: number; asetBaru: number; dicocokkan: number; menungguReview: number; kalibrasiDibaca: number; baru: number; diperbarui: number; sudahAda: number; dihapus: number; berkasBaru: number; berkasMenunggu: number; galat: number; catatan: string[] };
const kosong = (): RingkasTp => ({ aset: 0, asetBaru: 0, dicocokkan: 0, menungguReview: 0, kalibrasiDibaca: 0, baru: 0, diperbarui: 0, sudahAda: 0, dihapus: 0, berkasBaru: 0, berkasMenunggu: 0, galat: 0, catatan: [] });
const catat = (r: RingkasTp, s: string) => { if (r.catatan.length < 30) r.catatan.push(s); };

export class TpSedangBerjalan extends Error {}
let berjalan = false;

export const tpTerkonfigurasi = () => !!(process.env.TRILUXPLUS_BASE_URL && process.env.TRILUXPLUS_USERNAME && process.env.TRILUXPLUS_PASSWORD);

type AlatRingkas = { id: number; kode: string; merek: string | null; nomorSeri: string | null };

/** Cocokkan satu aset TRILUX CMMS PLUS ke alat STARS. Murni. */
export function cocokkanTp(
  a: { id: number; nomorSeri: string | null; merek: string | null },
  perSeri: Map<string, AlatRingkas[]>, terpakai: Map<number, number>,
): { alatId: number | null; status: "MATCHED" | "PENDING_REVIEW"; metode: string | null; alasan: string | null } {
  const s = normKunci(a.nomorSeri);
  if (!s) return { alatId: null, status: "PENDING_REVIEW", metode: null, alasan: "nomor seri kosong di TRILUX CMMS PLUS" };
  const kand = perSeri.get(s) ?? [];
  const m = normKunci(a.merek);
  const kandMerk = m ? kand.filter((x) => normKunci(x.merek) === m) : [];
  const pilih = kandMerk.length === 1 ? { x: kandMerk[0], metode: "SERIAL_BRAND" } : kand.length === 1 ? { x: kand[0], metode: "SERIAL" } : null;
  if (!pilih) return { alatId: null, status: "PENDING_REVIEW", metode: null, alasan: kand.length ? `nomor seri dipakai ${kand.length} alat STARS (${kand.slice(0, 4).map((x) => x.kode).join(", ")}${kand.length > 4 ? ", …" : ""})` : "tidak ada alat STARS dengan nomor seri ini" };
  const lain = terpakai.get(pilih.x.id);
  if (lain && lain !== a.id) return { alatId: null, status: "PENDING_REVIEW", metode: null, alasan: `alat ${pilih.x.kode} sudah tertaut ke aset TRILUX CMMS PLUS ${lain}` };
  terpakai.set(pilih.x.id, a.id);
  return { alatId: pilih.x.id, status: "MATCHED", metode: pilih.metode, alasan: null };
}

/** Tanggal kalender WIB (STARS & SIMGPS menyimpan tanggal sebagai tengah malam WIB). */
const ymd = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
const wib = (ymdS: string) => new Date(`${ymdS}T00:00:00+07:00`);

/** Wujudkan kalibrasi aset MATCHED ke tabel Kalibrasi (juga dipanggil setelah tautan manual). */
export async function wujudkanKalibrasiTp(r: RingkasTp = kosong()) {
  const aset = await prisma.triluxPlusAlat.findMany({ select: { id: true, alatId: true, status: true, kalibrasi: true } });
  const ada = new Map((await prisma.kalibrasi.findMany({ where: { triluxPlusId: { not: null } }, select: { id: true, triluxPlusId: true, alatId: true, berkas: true } })).map((k) => [k.triluxPlusId!, k]));
  const alatIds = [...new Set(aset.filter((a) => a.status === "MATCHED" && a.alatId).map((a) => a.alatId!))];
  const lain = new Set((await prisma.kalibrasi.findMany({ where: { alatId: { in: alatIds }, triluxPlusId: null }, select: { alatId: true, tanggal: true } })).map((k) => `${k.alatId}|${ymd(k.tanggal)}`));
  const dipakai = new Set<string>();
  const ops: Prisma.PrismaPromise<unknown>[] = [];
  for (const a of aset) {
    if (a.status !== "MATCHED" || !a.alatId) continue;
    let rows: KalTp[] = [];
    try { rows = JSON.parse(a.kalibrasi ?? "[]"); } catch { /* rusak: lewati */ }
    for (const k of rows) {
      const kunci = `tpx:${a.id}:${k.tanggal}`;
      const tanggal = wib(k.tanggal);
      const isi = {
        alatId: a.alatId, tanggal, kalibrator: "TRILUX CMMS PLUS", laik: k.laik ?? true,
        berlakuSampai: k.berlaku ? wib(k.berlaku) : new Date(tanggal.getTime() + 365 * 86_400_000),
        keterangan: [`Sinkron TRILUX CMMS PLUS (aset ${a.id})`, k.hasil ? `hasil: ${k.hasil}` : null, k.laik == null ? "hasil belum terbaca — dianggap laik, periksa sertifikat" : null, k.berlaku ? null : "masa berlaku diperkirakan 1 tahun"].filter(Boolean).join("; "),
      };
      const sudah = ada.get(kunci);
      if (sudah) { dipakai.add(kunci); ops.push(prisma.kalibrasi.update({ where: { id: sudah.id }, data: isi })); r.diperbarui++; continue; }
      if (lain.has(`${a.alatId}|${k.tanggal}`)) { r.sudahAda++; continue; } // sudah tercatat manual / dari SIMGPS
      ops.push(prisma.kalibrasi.create({ data: { ...isi, triluxPlusId: kunci } })); r.baru++;
    }
  }
  // Catatan sinkron yang asetnya tidak lagi tertaut / barisnya hilang → dihapus (kecuali sudah diberi berkas sertifikat).
  for (const [kunci, k] of ada) if (!dipakai.has(kunci) && !k.berkas) { ops.push(prisma.kalibrasi.delete({ where: { id: k.id } })); r.dihapus++; }
  for (let i = 0; i < ops.length; i += 500) await prisma.$transaction(ops.slice(i, i + 500));
  return r;
}

type OpsiTp = { trigger: "CRON" | "MANUAL"; oleh?: string | null; dryRun?: boolean; penuh?: boolean; klien?: SumberTp; log?: (s: string) => void; maksAset?: number };

export async function sinkronTriluxPlus(o: OpsiTp): Promise<{ runId: number | null; status: string; ringkasan: RingkasTp }> {
  const log = o.log ?? (() => {});
  if (berjalan) throw new TpSedangBerjalan("Sinkronisasi TRILUX CMMS PLUS sedang berjalan.");
  berjalan = true;
  const r = kosong();
  let runId: number | null = null, status = "SUCCESS", errorMessage: string | null = null;
  try {
    if (!o.dryRun) {
      await prisma.triluxPlusSyncRun.updateMany({ where: { status: "RUNNING", startedAt: { lt: new Date(Date.now() - MACET_MS) } }, data: { status: "FAILED", finishedAt: new Date(), errorMessage: "Dihentikan: berjalan lebih dari 2 jam (macet)." } });
      if (await prisma.triluxPlusSyncRun.count({ where: { status: "RUNNING", dryRun: false } })) throw new TpSedangBerjalan("Sinkronisasi TRILUX CMMS PLUS lain sedang berjalan.");
      runId = (await prisma.triluxPlusSyncRun.create({ data: { trigger: o.trigger, triggeredBy: o.oleh ?? null } })).id;
    }
    const klien = o.klien ?? TriluxPlusClient.dariEnv(log);
    log(`mulai sinkron TRILUX CMMS PLUS${o.dryRun ? " (dry-run)" : ""}`);

    // 1. Daftar aset
    const ids: number[] = [];
    for (const t of JENIS_DAFTAR) {
      const p1 = bacaDaftar(await klien.html("/inventarisr/list", { t }));
      const per = Math.max(1, p1.ids.length), halaman = p1.total ? Math.ceil(p1.total / per) : 1;
      for (const id of p1.ids) if (!ids.includes(id)) ids.push(id);
      for (let h = 2; h <= Math.min(halaman, 200); h++) for (const id of bacaDaftar(await klien.html("/inventarisr/list", { t, InventoryModel_page: String(h) })).ids) if (!ids.includes(id)) ids.push(id);
    }
    const daftar = o.maksAset ? ids.slice(0, o.maksAset) : ids;
    log(`${ids.length} aset ditemukan${o.maksAset ? ` (diproses ${daftar.length})` : ""}`);

    // 2–3. Per aset + pencocokan
    const dikenal = new Map((await prisma.triluxPlusAlat.findMany()).map((a) => [a.id, a]));
    // Alat nonaktif (mis. kembaran hasil kurasi alat ganda) tidak ikut dicocokkan, agar nomor seri tidak dianggap dipakai 2 alat.
    const alat = await prisma.alat.findMany({ where: { aktif: true }, select: { id: true, kode: true, merek: true, nomorSeri: true } });
    const perSeri = new Map<string, AlatRingkas[]>();
    for (const a of alat) { const s = normKunci(a.nomorSeri); if (s) perSeri.set(s, [...(perSeri.get(s) ?? []), a]); }
    const terpakai = new Map<number, number>([...dikenal.values()].filter((a) => a.status === "MATCHED" && a.alatId).map((a) => [a.alatId!, a.id]));

    for (const id of daftar) {
      try {
        const lama = dikenal.get(id);
        const aset = !lama || o.penuh ? bacaAset(await klien.html(`/info/asset/${id}`)) : null;
        if (!lama && !aset) { r.galat++; catat(r, `aset ${id}: halaman info aset tidak terbaca`); continue; }
        const kal = bacaKalibrasi(await klien.html(`/info/pemeliharaan/${id}`));
        r.aset++; r.kalibrasiDibaca += kal.length; if (!lama) r.asetBaru++;
        const data = { ...(aset ?? {}), kalibrasi: JSON.stringify(kal) };
        const dasar = { nomorSeri: aset?.nomorSeri ?? lama?.nomorSeri ?? null, merek: aset?.merek ?? lama?.merek ?? null };
        let tautan: { alatId: number | null; status: string; metode: string | null; alasan: string | null };
        if (lama && (lama.status === "IGNORED" || (lama.status === "MATCHED" && lama.alatId))) tautan = { alatId: lama.alatId, status: lama.status, metode: lama.metode, alasan: lama.alasan };
        else tautan = cocokkanTp({ id, ...dasar }, perSeri, terpakai);
        if (tautan.status === "MATCHED") r.dicocokkan++; else if (tautan.status === "PENDING_REVIEW") r.menungguReview++;
        if (!o.dryRun) await prisma.triluxPlusAlat.upsert({ where: { id }, create: { id, nama: aset?.nama ?? `Aset ${id}`, ...data, ...tautan }, update: { ...data, ...tautan } });
      } catch (e) {
        if (e instanceof TpLoginGagal) throw e;
        r.galat++; catat(r, `aset ${id}: ${(e as Error).message}`);
      }
    }
    log(`${r.aset} aset dibaca (${r.asetBaru} baru), ${r.dicocokkan} tertaut, ${r.menungguReview} menunggu review, ${r.kalibrasiDibaca} baris kalibrasi`);

    // 4. Wujudkan ke Kalibrasi
    if (!o.dryRun) { await wujudkanKalibrasiTp(r); log(`kalibrasi: ${r.baru} baru, ${r.diperbarui} diperbarui, ${r.sudahAda} sudah ada (manual/SIMGPS), ${r.dihapus} dihapus`); }

    // 5. Sertifikat dari Pustaka Digital
    if (!o.dryRun && !o.maksAset) {
      try { await unduhSertifikatTp(klien, r, log); } catch (e) {
        if (e instanceof TpLoginGagal) throw e;
        r.galat++; catat(r, `sertifikat Pustaka Digital: ${(e as Error).message}`);
      }
    }
    if (r.galat) status = "PARTIAL";
  } catch (e) {
    status = "FAILED"; errorMessage = (e as Error).message; log(`GAGAL — ${errorMessage}`);
    if (e instanceof TpSedangBerjalan && !runId) { berjalan = false; throw e; }
  } finally {
    if (runId) await prisma.triluxPlusSyncRun.update({ where: { id: runId }, data: { status, finishedAt: new Date(), ringkasan: JSON.stringify(r), errorMessage } }).catch(() => null);
    berjalan = false;
  }
  return { runId, status, ringkasan: r };
}
