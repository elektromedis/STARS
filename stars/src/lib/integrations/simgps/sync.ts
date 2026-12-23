/**
 * Orkestrasi satu sinkronisasi SIMGPS → STARS (tarik, hanya-baca).
 * Urutan: INVENTORY → INVENTORY_REKAP → CALIBRATION_RAW → CALIBRATION_HISTORY → SCHEDULE → PREVENTIVE → INSPECTION → COMPLAIN → CONDITION,
 * lalu menautkan ulang catatan ke alat & mewujudkan kalibrasi/preventive selesai ke tabel STARS.
 * - Satu run dalam satu waktu (kunci di proses + baris RUNNING di DB; RUNNING > 2 jam dianggap macet).
 * - Sumber yang gagal tidak menggagalkan yang lain → status PARTIAL. Tulis DB per sumber dalam transaksi.
 * - Isi sumber sama (sha256) dengan run sukses sebelumnya → parse dilewati.
 * - Idempoten: upsert berdasar ID SIMGPS; run kedua dengan data sama tidak menambah baris.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { nomorBerikut } from "@/lib/pemeliharaan";
import { SimgpsClient, SimgpsLoginGagal, type SumberSimgps } from "./client";
import { KlienFixture } from "./client-fixture";
import { unduhDokumen } from "./dokumen";
import { petaKondisi, petaLaik, selesai, teks } from "./normalize";
import { Pencocok, rencanaField, type TautanAda } from "./matcher";
import { muatPetaRuangan, pastikanSeedAlias } from "./ruangan";
import { bersihkanSnapshot, sha256, simpanSnapshot } from "./snapshot";
import { INVENTORY, CALIBRATION_HISTORY, type BarisInventori } from "./sources/inventory";
import { INVENTORY_REKAP, type BarisRekap } from "./sources/rekap";
import { CALIBRATION_RAW, type BarisKalibrasi } from "./sources/calibration";
import { SCHEDULE, type BarisJadwal } from "./sources/schedule";
import { PREVENTIVE } from "./sources/preventive";
import { INSPECTION } from "./sources/inspection";
import { COMPLAIN } from "./sources/complain";
import { CONDITION } from "./sources/condition";
import type { BarisKerja } from "./sources/kerja";
import type { BarisBebas } from "./sources/umum-html";
import { ymd, type DefSumber, type KodeSumber } from "./sources/umum";

export const URUTAN: KodeSumber[] = ["INVENTORY", "INVENTORY_REKAP", "CALIBRATION_RAW", "CALIBRATION_HISTORY", "SCHEDULE", "PREVENTIVE", "INSPECTION", "COMPLAIN", "CONDITION"];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const DEF: Record<KodeSumber, DefSumber<any>> = { INVENTORY, INVENTORY_REKAP, CALIBRATION_RAW, CALIBRATION_HISTORY, SCHEDULE, PREVENTIVE, INSPECTION, COMPLAIN, CONDITION };
export const LABEL_SUMBER: Record<KodeSumber, string> = {
  INVENTORY: "Inventori", INVENTORY_REKAP: "Rekap aset", CALIBRATION_RAW: "Riwayat kalibrasi", CALIBRATION_HISTORY: "Status kalibrasi terakhir",
  SCHEDULE: "Jadwal", PREVENTIVE: "Preventive", INSPECTION: "Inspeksi", COMPLAIN: "Komplain", CONDITION: "Kondisi",
};

export type Ringkas = { dibaca: number; baru: number; diperbarui: number; dilewati: number; error: number; status: "OK" | "TIDAK_BERUBAH" | "GAGAL"; catatan: string[] };
export type HasilSinkron = { runId: number | null; status: "SUCCESS" | "PARTIAL" | "FAILED"; ringkasan: Partial<Record<KodeSumber | "TAUTAN" | "DOKUMEN", Ringkas>>; errorMessage?: string };
export type OpsiSinkron = { trigger: "CRON" | "MANUAL"; oleh?: string | null; sumber?: KodeSumber[]; penuh?: boolean; dryRun?: boolean; klien?: SumberSimgps; log?: (s: string) => void; hariIni?: Date };

export class SedangBerjalan extends Error {}

let berjalan = false;
const MACET_MS = 2 * 3_600_000;
const kosong = (): Ringkas => ({ dibaca: 0, baru: 0, diperbarui: 0, dilewati: 0, error: 0, status: "OK", catatan: [] });
const catat = (r: Ringkas, s: string) => { if (r.catatan.length < 30) r.catatan.push(s); };
const json = (v: unknown) => JSON.stringify(v, (_k, x) => (x instanceof Date ? x.toISOString() : x));
const TX = { timeout: 300_000, maxWait: 30_000 };

/** Pilih klien: tiruan (SIMGPS_MOCK_DIR, untuk uji/demo) atau SIMGPS asli dari env. */
export function klienBawaan(log?: (s: string) => void): SumberSimgps {
  if (process.env.SIMGPS_MOCK_DIR) return new KlienFixture(process.env.SIMGPS_MOCK_DIR);
  return SimgpsClient.dariEnv(log);
}

export const sinkronAktif = () => process.env.SIMGPS_SYNC_ENABLED === "true" && process.env.STARS_MODE !== "internet";

export async function jalankanSinkron(o: OpsiSinkron): Promise<HasilSinkron> {
  const log = o.log ?? (() => {});
  if (berjalan) throw new SedangBerjalan("Sinkronisasi SIMGPS sedang berjalan.");
  berjalan = true;
  let runId: number | null = null;
  const ringkasan: HasilSinkron["ringkasan"] = {};
  try {
    if (!o.dryRun) {
      await prisma.simgpsSyncRun.updateMany({ where: { status: "RUNNING", startedAt: { lt: new Date(Date.now() - MACET_MS) } }, data: { status: "FAILED", finishedAt: new Date(), errorMessage: "Dihentikan: berjalan lebih dari 2 jam (macet)." } });
      if (await prisma.simgpsSyncRun.count({ where: { status: "RUNNING", dryRun: false } })) throw new SedangBerjalan("Sinkronisasi SIMGPS lain sedang berjalan.");
      runId = (await prisma.simgpsSyncRun.create({ data: { trigger: o.trigger, triggeredBy: o.oleh ?? null } })).id;
      await pastikanSeedAlias();
    }
    const adaSukses = await prisma.simgpsSyncRun.count({ where: { status: { in: ["SUCCESS", "PARTIAL"] }, dryRun: false } });
    const penuh = o.penuh ?? adaSukses === 0;
    const hariIni = o.hariIni ?? new Date();
    const klien = o.klien ?? klienBawaan(log);
    log(`mulai sinkron SIMGPS (${penuh ? "penuh" : "harian 60 hari"}${o.dryRun ? ", dry-run" : ""})`);
    let gagalLogin: string | null = null;
    const daftar = URUTAN.filter((k) => !o.sumber?.length || o.sumber.includes(k));
    try {
      for (const kode of daftar) {
        const r = kosong(); ringkasan[kode] = r;
        if (gagalLogin) { r.status = "GAGAL"; r.error = 1; catat(r, `dilewati: ${gagalLogin}`); continue; }
        try {
          const def = DEF[kode];
          const u = await def.ambil(klien, { penuh, hariIni });
          const hash = sha256(u.body);
          if (runId) await simpanSnapshot(runId, kode, def.ekstensi, u.body);
          if (!o.dryRun && !penuh && (await hashSamaDenganSukses(kode, hash, runId))) { r.status = "TIDAK_BERUBAH"; catat(r, "isi sama dengan sinkron sukses sebelumnya — parse dilewati"); log(`${kode}: tidak berubah`); continue; }
          const p = def.parse(u.body);
          r.dibaca = p.baris.length; r.error += p.galat.length;
          for (const g of p.galat.slice(0, 10)) catat(r, `baris ${g.baris}: ${g.pesan}`);
          if (!o.dryRun) await PROSES[kode](p.baris, r);
          log(`${kode}: ${r.dibaca} baris dibaca, ${r.baru} baru, ${r.diperbarui} diperbarui, ${r.dilewati} dilewati, ${r.error} galat`);
        } catch (e) {
          r.status = "GAGAL"; r.error += 1; catat(r, (e as Error).message);
          log(`${kode}: GAGAL — ${(e as Error).message}`);
          if (e instanceof SimgpsLoginGagal) gagalLogin = (e as Error).message;
        }
      }
    } finally { await klien.logout().catch(() => {}); }
    if (!o.dryRun) {
      const t = kosong(); ringkasan.TAUTAN = t;
      try { await tautkanDanWujudkan(t); } catch (e) { t.status = "GAGAL"; t.error++; catat(t, (e as Error).message); }
      // Dokumen (sertifikat & laporan kalibrasi) — setelah kalibrasi diwujudkan. Matikan dengan SIMGPS_SYNC_DOKUMEN=false.
      if (!gagalLogin && process.env.SIMGPS_SYNC_DOKUMEN !== "false") {
        const dk = kosong(); ringkasan.DOKUMEN = dk;
        try { await unduhDokumen(klien, dk, log); } catch (e) { dk.status = "GAGAL"; dk.error++; catat(dk, (e as Error).message); log(`DOKUMEN: GAGAL — ${(e as Error).message}`); }
        finally { await klien.logout().catch(() => {}); }
      }
      await bersihkanSnapshot().catch(() => 0);
    }
    const nilai = Object.values(ringkasan);
    const gagal = nilai.filter((x) => x?.status === "GAGAL").length;
    const status: HasilSinkron["status"] = gagalLogin || (gagal && gagal === nilai.length) ? "FAILED" : gagal ? "PARTIAL" : "SUCCESS";
    const errorMessage = gagalLogin ?? (gagal ? `${gagal} sumber gagal` : undefined);
    if (runId) await prisma.simgpsSyncRun.update({ where: { id: runId }, data: { status, finishedAt: new Date(), ringkasan: json(ringkasan), errorMessage: errorMessage ?? null } });
    if (runId) await audit("simgps.sinkron", { email: o.oleh ?? "sistem", objek: `run #${runId}`, detail: `${o.trigger} ${status}` });
    log(`selesai: ${status}`);
    return { runId, status, ringkasan, errorMessage };
  } catch (e) {
    if (runId) await prisma.simgpsSyncRun.update({ where: { id: runId }, data: { status: "FAILED", finishedAt: new Date(), ringkasan: json(ringkasan), errorMessage: (e as Error).message.slice(0, 1000) } }).catch(() => {});
    throw e;
  } finally { berjalan = false; }
}

async function hashSamaDenganSukses(source: string, hash: string, runIni: number | null) {
  const s = await prisma.simgpsRawSnapshot.findFirst({ where: { source, runId: { not: runIni ?? -1 }, run: { status: { in: ["SUCCESS", "PARTIAL"] } } }, orderBy: { fetchedAt: "desc" }, select: { contentHash: true, run: { select: { ringkasan: true } } } });
  if (!s || s.contentHash !== hash) return false;
  // hanya lewati bila sumber itu sendiri sukses di run tersebut
  try { const r = JSON.parse(s.run.ringkasan ?? "{}")[source]; return !!r && r.status !== "GAGAL"; } catch { return false; }
}

// ---------------------------------------------------------------------------
// Pemrosesan per sumber
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Proses = (rows: any[], r: Ringkas) => Promise<void>;
const PROSES: Record<KodeSumber, Proses> = {
  INVENTORY: prosesInventori as Proses,
  INVENTORY_REKAP: prosesRekap as Proses,
  CALIBRATION_RAW: ((rows: BarisKalibrasi[], r) => simpanRecord("CALIBRATION", rows.map((x) => ({ id: x.id, inventoryId: x.inventoryId, barcodeNorm: x.barcodeNorm, tanggal: x.calDate, status: x.result ?? x.status, ringkas: [x.vendor, x.certificate].filter(Boolean).join(" · ") || null, data: x })), r)) as Proses,
  CALIBRATION_HISTORY: prosesRiwayatKalibrasi as Proses,
  SCHEDULE: ((rows: BarisJadwal[], r) => simpanRecord("SCHEDULE", rows.map((x) => ({ id: x.id, inventoryId: null, barcodeNorm: x.barcodeNorm, tanggal: x.tanggal, status: x.status, ringkas: x.tipePenjadwalan, data: x })), r)) as Proses,
  PREVENTIVE: ((rows: BarisKerja[], r) => simpanRecord("PREVENTIVE", rows.map(kerjaKeRecord), r)) as Proses,
  INSPECTION: ((rows: BarisKerja[], r) => simpanRecord("INSPECTION", rows.map(kerjaKeRecord), r)) as Proses,
  COMPLAIN: ((rows: BarisBebas[], r) => simpanRecord("COMPLAIN", rows.map(bebasKeRecord), r)) as Proses,
  CONDITION: ((rows: BarisBebas[], r) => simpanRecord("CONDITION", rows.map(bebasKeRecord), r)) as Proses,
};
const kerjaKeRecord = (x: BarisKerja) => ({ id: x.id, inventoryId: null, barcodeNorm: x.barcodeNorm, tanggal: x.tanggal, status: x.status, ringkas: x.deskripsi?.slice(0, 500) ?? x.result, data: x });
const bebasKeRecord = (x: BarisBebas) => ({ id: x.id, inventoryId: x.inventoryId ?? null, barcodeNorm: x.barcodeNorm, tanggal: x.tanggal, status: x.status, ringkas: x.ringkas, data: x });

type RecordMasuk = { id: string; inventoryId: string | null; barcodeNorm: string | null; tanggal: Date | null; status: string | null; ringkas: string | null; data: unknown };

/** Upsert catatan berdasarkan (jenis, ID SIMGPS); hash sama → dilewati (idempoten). */
async function simpanRecord(jenis: string, rows: RecordMasuk[], r: Ringkas) {
  const ada = new Map((await prisma.simgpsRecord.findMany({ where: { jenis }, select: { id: true, simgpsRecordId: true, hash: true } })).map((x) => [x.simgpsRecordId, x]));
  const kini = new Date(), ops: Prisma.PrismaPromise<unknown>[] = [], dilihat = new Set<string>();
  for (const x of rows) {
    if (dilihat.has(x.id)) { r.dilewati++; catat(r, `ID ganda ${x.id} dilewati`); continue; }
    dilihat.add(x.id);
    const data = json(x.data), hash = sha256(Buffer.from(data));
    const lama = ada.get(x.id);
    const isi = { simgpsInventoryId: x.inventoryId, barcodeNorm: x.barcodeNorm, tanggal: x.tanggal, status: teks(x.status)?.slice(0, 200) ?? null, ringkas: x.ringkas, data, hash, lastSeenAt: kini };
    if (!lama) { ops.push(prisma.simgpsRecord.create({ data: { jenis, simgpsRecordId: x.id, ...isi } })); r.baru++; }
    else if (lama.hash !== hash) { ops.push(prisma.simgpsRecord.update({ where: { id: lama.id }, data: isi })); r.diperbarui++; }
    else { ops.push(prisma.simgpsRecord.update({ where: { id: lama.id }, data: { lastSeenAt: kini } })); r.dilewati++; }
  }
  for (let i = 0; i < ops.length; i += 500) await prisma.$transaction(ops.slice(i, i + 500));
}

const ALAT_FIELD = { id: true, kode: true, merek: true, model: true, nomorSeri: true, kondisi: true, unitKerjaId: true, ruanganId: true, kodeAspak: true, tahunPerolehan: true, hargaPerolehan: true, pendanaan: true } as const;

async function prosesInventori(rows: BarisInventori[], r: Ringkas) {
  const [alat, link] = await Promise.all([
    prisma.alat.findMany({ where: { aktif: true }, select: ALAT_FIELD }), // alat nonaktif (kembaran kurasi) tidak dicocokkan
    prisma.simgpsEquipmentLink.findMany(),
  ]);
  const perAlat = new Map(alat.map((a) => [a.id, a]));
  const perLink = new Map(link.map((l) => [l.simgpsInventoryId, l]));
  const pencocok = new Pencocok(alat, new Map<string, TautanAda>(link.map((l) => [l.simgpsInventoryId, l])));
  const { peta, baru: ruangBaru } = await muatPetaRuangan(rows.map((x) => x.ruangan), true);
  if (ruangBaru.length) catat(r, `${ruangBaru.length} ruangan baru masuk antrean review: ${ruangBaru.slice(0, 5).join(", ")}${ruangBaru.length > 5 ? ", …" : ""}`);
  const ruangan = new Map((await prisma.ruangan.findMany({ select: { id: true, nama: true, unitKerjaId: true } })).map((x) => [`${x.unitKerjaId}|${x.nama}`, x.id]));
  const kini = new Date();
  let konflik = 0, cocok = 0, tunggu = 0;
  await prisma.$transaction(async (tx) => {
    const dilihat = new Set<string>();
    for (const x of rows) {
      if (dilihat.has(x.id)) { r.dilewati++; continue; }
      dilihat.add(x.id);
      const h = pencocok.cocokkan(x);
      const lama = perLink.get(x.id);
      const data = json(x);
      const isi = { simgpsBarcodeRaw: x.barcodeRaw, simgpsBarcodeNorm: x.barcodeNorm, simgpsLabel: x.label, nama: x.nama, merk: x.merk, tipe: x.tipe, serial: x.serial, ruangan: x.ruangan, data, lastSeenAt: kini, alatId: h.alatId, matchMethod: h.matchMethod, matchStatus: h.matchStatus };
      let nilaiTerakhir: Record<string, unknown> | null = lama?.nilaiTerakhir ? JSON.parse(lama.nilaiTerakhir) : null;
      let konflikIni: unknown[] = [];
      if (h.matchStatus === "MATCHED" && h.alatId && perAlat.has(h.alatId)) {
        cocok++;
        const a = perAlat.get(h.alatId)!;
        const baru: Record<string, unknown> = { merek: x.merk, model: x.tipe, nomorSeri: x.serial };
        const k = petaKondisi(x.kondisi);
        if (k) baru.kondisi = k; else if (x.kondisi) catat(r, `kondisi "${x.kondisi}" (ID ${x.id}) tidak dikenali — tidak diterapkan`);
        const al = peta.get(x.ruangan);
        if (al?.status === "CONFIRMED" && al.unitKerjaId && x.ruangan) {
          baru.unitKerjaId = al.unitKerjaId;
          let rid = ruangan.get(`${al.unitKerjaId}|${x.ruangan}`);
          if (!rid) { rid = (await tx.ruangan.create({ data: { nama: x.ruangan, unitKerjaId: al.unitKerjaId, gedung: [x.gedung, x.lantai].filter(Boolean).join(" · ") || null } })).id; ruangan.set(`${al.unitKerjaId}|${x.ruangan}`, rid); }
          baru.ruanganId = rid;
        }
        const rf = rencanaField(a, nilaiTerakhir, baru);
        if (rf.konflik.some((c) => c.field === "unitKerjaId")) { delete rf.ubah.ruanganId; rf.konflik.push({ field: "ruanganId", stars: a.ruanganId, simgps: baru.ruanganId }); }
        if (Object.keys(rf.ubah).length) { await tx.alat.update({ where: { id: a.id }, data: rf.ubah }); Object.assign(a, rf.ubah); r.diperbarui++; }
        nilaiTerakhir = rf.catat; konflikIni = rf.konflik;
        if (rf.konflik.length) { konflik++; catat(r, `konflik ${a.kode}: ${rf.konflik.map((c) => c.field).join(", ")} sudah diubah manual di STARS — tidak ditimpa`); }
      } else if (h.matchStatus === "PENDING_REVIEW") tunggu++;
      const tulis = { ...isi, nilaiTerakhir: nilaiTerakhir ? json(nilaiTerakhir) : null, konflik: konflikIni.length ? json(konflikIni) : null };
      if (lama) await tx.simgpsEquipmentLink.update({ where: { id: lama.id }, data: tulis });
      else { await tx.simgpsEquipmentLink.create({ data: { simgpsInventoryId: x.id, ...tulis } }); r.baru++; }
    }
  }, TX);
  catat(r, `${cocok} alat tertaut, ${tunggu} menunggu review, ${konflik} alat berkonflik`);
}

async function prosesRekap(rows: BarisRekap[], r: Ringkas) {
  const link = await prisma.simgpsEquipmentLink.findMany({ where: { matchStatus: "MATCHED", alatId: { not: null } } });
  const perBc = new Map<string, typeof link>();
  for (const l of link) if (l.simgpsBarcodeNorm) perBc.set(l.simgpsBarcodeNorm, [...(perBc.get(l.simgpsBarcodeNorm) ?? []), l]);
  const alat = new Map((await prisma.alat.findMany({ where: { id: { in: link.map((l) => l.alatId!) } }, select: ALAT_FIELD })).map((a) => [a.id, a]));
  await prisma.$transaction(async (tx) => {
    for (const x of rows) {
      const ls = perBc.get(x.barcodeNorm) ?? [];
      if (ls.length !== 1) { r.dilewati++; continue; }
      const l = ls[0], a = alat.get(l.alatId!);
      if (!a) { r.dilewati++; continue; }
      const terakhir = l.nilaiTerakhir ? JSON.parse(l.nilaiTerakhir) : null;
      const rf = rencanaField(a, terakhir, { kodeAspak: x.kodeAspak, tahunPerolehan: x.tahunPembelian, hargaPerolehan: x.harga, pendanaan: x.sumberDana });
      if (Object.keys(rf.ubah).length) { await tx.alat.update({ where: { id: a.id }, data: rf.ubah }); r.diperbarui++; } else r.dilewati++;
      if (rf.konflik.length) catat(r, `konflik ${a.kode}: ${rf.konflik.map((c) => c.field).join(", ")} — tidak ditimpa`);
      await tx.simgpsEquipmentLink.update({ where: { id: l.id }, data: { nilaiTerakhir: json(rf.catat), ...(rf.konflik.length ? { konflik: json([...(l.konflik ? JSON.parse(l.konflik) : []), ...rf.konflik]) } : {}) } });
    }
  }, TX);
}

/** Status kalibrasi terakhir per alat: dipakai untuk masa berlaku sertifikat (tanggal expired) saat mewujudkan Kalibrasi. */
async function prosesRiwayatKalibrasi(rows: BarisInventori[], r: Ringkas) {
  await simpanRecord("CALIBRATION_LAST", rows.filter((x) => x.tglKalibrasi).map((x) => ({ id: x.id, inventoryId: x.id, barcodeNorm: x.barcodeNorm, tanggal: x.tglKalibrasi, status: x.hasilKalibrasi, ringkas: x.tglExpiredKalibrasi ? `berlaku s.d. ${ymd(x.tglExpiredKalibrasi)}` : null, data: { tglKalibrasi: x.tglKalibrasi, tglExpiredKalibrasi: x.tglExpiredKalibrasi, hasilKalibrasi: x.hasilKalibrasi } })), r);
  r.dilewati += rows.filter((x) => !x.tglKalibrasi).length;
}

// ---------------------------------------------------------------------------
// Tautkan ulang catatan ke alat + wujudkan ke tabel STARS (juga dipanggil setelah review manual, tanpa akses SIMGPS)
// ---------------------------------------------------------------------------

export async function tautkanDanWujudkan(r: Ringkas = kosong()) {
  const link = await prisma.simgpsEquipmentLink.findMany({ where: { matchStatus: "MATCHED", alatId: { not: null } }, select: { simgpsInventoryId: true, simgpsBarcodeNorm: true, alatId: true, data: true, nama: true, ruangan: true } });
  const perInv = new Map(link.map((l) => [l.simgpsInventoryId, l.alatId!]));
  const bcHitung = new Map<string, number[]>();
  for (const l of link) if (l.simgpsBarcodeNorm) bcHitung.set(l.simgpsBarcodeNorm, [...(bcHitung.get(l.simgpsBarcodeNorm) ?? []), l.alatId!]);
  const perBc = new Map([...bcHitung].filter(([, v]) => new Set(v).size === 1).map(([k, v]) => [k, v[0]]));
  // Cadangan untuk komplain/kondisi tanpa id inventory & barcode (halaman /complain tidak memuat barcode):
  // nama alat + ruangan, hanya bila tepat satu alat STARS yang cocok.
  const kunciNR = (nama: unknown, ruangan: unknown) => (typeof nama === "string" && typeof ruangan === "string" && nama.trim() && ruangan.trim() ? `${nama} | ${ruangan}`.toLowerCase().replace(/\s+/g, " ").trim() : null);
  const nrHitung = new Map<string, Set<number>>();
  for (const l of link) { const k = kunciNR(l.nama, l.ruangan); if (k) nrHitung.set(k, (nrHitung.get(k) ?? new Set()).add(l.alatId!)); }
  const perNR = new Map([...nrHitung].filter(([, v]) => v.size === 1).map(([k, v]) => [k, [...v][0]]));
  const tanpaKunci = new Map((await prisma.simgpsRecord.findMany({ where: { jenis: { in: ["COMPLAIN", "CONDITION"] }, simgpsInventoryId: null, barcodeNorm: null }, select: { id: true, data: true } }))
    .map((x) => { try { const d = JSON.parse(x.data) as { nama?: unknown; ruangan?: unknown }; return [x.id, kunciNR(d.nama, d.ruangan)] as const; } catch { return [x.id, null] as const; } }));
  const rec = await prisma.simgpsRecord.findMany({ select: { id: true, simgpsInventoryId: true, barcodeNorm: true, alatId: true } });
  const ubah = new Map<number | null, number[]>();
  for (const x of rec) {
    const nr = tanpaKunci.get(x.id);
    const t = (x.simgpsInventoryId ? perInv.get(x.simgpsInventoryId) : undefined) ?? (x.barcodeNorm ? perBc.get(x.barcodeNorm) : undefined) ?? (nr ? perNR.get(nr) : undefined) ?? null;
    if (t !== x.alatId) ubah.set(t, [...(ubah.get(t) ?? []), x.id]);
  }
  for (const [alatId, ids] of ubah) for (let i = 0; i < ids.length; i += 500) await prisma.simgpsRecord.updateMany({ where: { id: { in: ids.slice(i, i + 500) } }, data: { alatId } });
  r.diperbarui += [...ubah.values()].reduce((n, v) => n + v.length, 0);

  // Kalibrasi: CALIBRATION → Kalibrasi (masa berlaku dari status kalibrasi terakhir bila tanggalnya sama; selain itu +1 tahun, ditandai perkiraan)
  const akhir = new Map((await prisma.simgpsRecord.findMany({ where: { jenis: "CALIBRATION_LAST" }, select: { simgpsInventoryId: true, data: true } })).map((x) => [x.simgpsInventoryId, JSON.parse(x.data) as { tglKalibrasi: string | null; tglExpiredKalibrasi: string | null }]));
  const kal = await prisma.simgpsRecord.findMany({ where: { jenis: "CALIBRATION" } });
  const kalAda = new Map((await prisma.kalibrasi.findMany({ where: { simgpsRecordId: { not: null } }, select: { id: true, simgpsRecordId: true, alatId: true, berkas: true } })).map((k) => [k.simgpsRecordId!, k]));
  const opsK: Prisma.PrismaPromise<unknown>[] = [];
  for (const x of kal) {
    const key = `cal:${x.simgpsRecordId}`, k = kalAda.get(key);
    if (!x.alatId || !x.tanggal) { if (k && !k.berkas) opsK.push(prisma.kalibrasi.delete({ where: { id: k.id } })); continue; }
    const d = JSON.parse(x.data) as Partial<BarisKalibrasi> & { calDate?: string };
    const la = x.simgpsInventoryId ? akhir.get(x.simgpsInventoryId) : undefined;
    const tglSama = la?.tglKalibrasi && ymd(new Date(la.tglKalibrasi)) === ymd(x.tanggal);
    const berlaku = tglSama && la?.tglExpiredKalibrasi ? new Date(la.tglExpiredKalibrasi) : new Date(x.tanggal.getTime() + 365 * 86400000);
    const laik = petaLaik(d.result ?? d.status);
    const isi = {
      alatId: x.alatId, tanggal: x.tanggal, kalibrator: (d.vendor ?? "Vendor SIMGPS").slice(0, 200), petugas: d.petugas ?? null, laik: laik ?? true,
      nomorSertifikat: d.certificate ?? null, berlakuSampai: berlaku,
      keterangan: [`Sinkron SIMGPS (id ${x.simgpsRecordId})`, d.result ? `hasil: ${d.result}` : null, laik == null ? "hasil belum terbaca — dianggap laik, periksa sertifikat" : null, tglSama ? null : "masa berlaku diperkirakan 1 tahun"].filter(Boolean).join("; "),
    };
    if (!k) { opsK.push(prisma.kalibrasi.create({ data: { ...isi, simgpsRecordId: key } })); r.baru++; }
    else opsK.push(prisma.kalibrasi.update({ where: { id: k.id }, data: isi }));
  }
  for (let i = 0; i < opsK.length; i += 500) await prisma.$transaction(opsK.slice(i, i + 500));

  // Preventive yang SELESAI → PerintahKerja (jenis Preventif, status Selesai). Yang belum selesai tetap hanya di catatan SIMGPS.
  const pm = await prisma.simgpsRecord.findMany({ where: { jenis: "PREVENTIVE" } });
  const woAda = new Map((await prisma.perintahKerja.findMany({ where: { simgpsRecordId: { not: null } }, select: { id: true, simgpsRecordId: true } })).map((w) => [w.simgpsRecordId!, w.id]));
  for (const x of pm) {
    const key = `pm:${x.simgpsRecordId}`, wid = woAda.get(key);
    if (!x.alatId || !selesai(x.status)) { if (wid) await prisma.perintahKerja.delete({ where: { id: wid } }).catch(() => {}); continue; }
    const d = JSON.parse(x.data) as BarisKerja;
    const tgl = x.tanggal ?? new Date();
    const isi = {
      alatId: x.alatId, jenis: "Preventif", status: "Selesai", deskripsi: d.deskripsi ?? `Pemeliharaan preventif ${d.nama ?? ""} (SIMGPS)`.trim(),
      tindakan: [d.result ? `Hasil: ${d.result}` : null, d.petugas ? `Petugas SIMGPS: ${d.petugas}` : null, `Sinkron SIMGPS (id ${x.simgpsRecordId})`].filter(Boolean).join("\n"),
      pelaksana: "Internal", tanggalMulai: tgl, tanggalSelesai: tgl, ujiFungsi: petaLaik(d.result) === false ? "Tidak laik" : petaLaik(d.result) ? "Laik" : null,
    };
    if (wid) await prisma.perintahKerja.update({ where: { id: wid }, data: isi });
    else { await prisma.perintahKerja.create({ data: { ...isi, nomor: await nomorBerikut("WO"), simgpsRecordId: key } }); r.baru++; }
  }
  return r;
}

/** Ringkasan kesehatan untuk halaman admin. */
export async function kesehatanSinkron() {
  const [akhir, sukses, berjalanDb] = await Promise.all([
    prisma.simgpsSyncRun.findFirst({ where: { dryRun: false }, orderBy: { startedAt: "desc" } }),
    prisma.simgpsSyncRun.findFirst({ where: { status: { in: ["SUCCESS", "PARTIAL"] }, dryRun: false }, orderBy: { startedAt: "desc" } }),
    prisma.simgpsSyncRun.count({ where: { status: "RUNNING", dryRun: false } }),
  ]);
  const peringatan: string[] = [];
  if (!sukses) peringatan.push("Belum pernah ada sinkronisasi yang berhasil.");
  else if (Date.now() - sukses.startedAt.getTime() > 48 * 3_600_000) peringatan.push(`Sinkronisasi sukses terakhir lebih dari 48 jam lalu.`);
  if (akhir?.status === "FAILED" && /login/i.test(akhir.errorMessage ?? "")) peringatan.push("Login ke SIMGPS gagal pada sinkronisasi terakhir — periksa akun SIMGPS di .env.");
  if (!sinkronAktif()) peringatan.push("Jadwal otomatis nonaktif (SIMGPS_SYNC_ENABLED bukan \"true\").");
  return { akhir, sukses, berjalan: berjalanDb > 0 || berjalan, peringatan };
}
