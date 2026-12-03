/**
 * Integration test sync.ts dengan klien tiruan (fixture) ke basis data SQLite sementara.
 * Membuat DB baru lewat `prisma migrate deploy` (±1 menit di disk lambat). Lewati dengan SIMGPS_SKIP_DB_TEST=1.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "simgps-uji-"));
const FX = join(process.cwd(), "tests/fixtures/simgps");
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;
process.env.UPLOAD_DIR = join(dir, "uploads");
process.env.SIMGPS_SNAPSHOT_DIR = join(dir, "snap");

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let m: any, prisma: any;
let KlienFixture: typeof import("../../src/lib/integrations/simgps/client-fixture").KlienFixture;

before(async () => {
  if (lewati) return;
  execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma"));
  m = await import("../../src/lib/integrations/simgps/sync");
  ({ KlienFixture } = await import("../../src/lib/integrations/simgps/client-fixture"));
  const { UNIT_KERJA } = await import("../../src/lib/unit-kerja");
  await prisma.unitKerja.createMany({ data: UNIT_KERJA.map((nama: string, i: number) => ({ nama, urut: i })) });
  const icu = await prisma.unitKerja.findUnique({ where: { nama: "HCU-ICU" } });
  await prisma.alat.createMany({ data: [
    { kode: "UJI-SG-001", nama: "Syringe Pump", unitKerjaId: icu.id },
    { kode: "STARS-002", nama: "Monitor", merek: "MerkB", nomorSeri: "SN-B-002", unitKerjaId: icu.id },
    { kode: "STARS-003", nama: "Lain", unitKerjaId: icu.id },
  ] });
});
after(async () => { if (!lewati) await prisma.$disconnect(); rmSync(dir, { recursive: true, force: true }); });

const jumlah = async () => ({
  alat: await prisma.alat.count(), link: await prisma.simgpsEquipmentLink.count(), rec: await prisma.simgpsRecord.count(),
  kal: await prisma.kalibrasi.count(), wo: await prisma.perintahKerja.count(), alias: await prisma.simgpsRoomAlias.count(), ruang: await prisma.ruangan.count(),
});

test("run pertama: cocokkan, simpan, wujudkan; tidak membuat alat baru; barcode STARS tetap", { skip: lewati }, async () => {
  const k = new KlienFixture(FX);
  const h = await m.jalankanSinkron({ trigger: "MANUAL", oleh: "uji@local", klien: k, hariIni: new Date("2026-12-02T03:00:00Z") });
  assert.equal(h.status, "SUCCESS", JSON.stringify(h.ringkasan));
  assert.ok(k.permintaan.includes("/maintenance?start_date=2020-01-01&end_date=2026-12-02"), "sinkron pertama = penuh");
  const l = Object.fromEntries((await prisma.simgpsEquipmentLink.findMany()).map((x: { simgpsInventoryId: string }) => [x.simgpsInventoryId, x]));
  assert.equal(l["101"].matchMethod, "BARCODE"); assert.equal(l["102"].matchMethod, "SERIAL_BRAND");
  assert.equal(l["103"].matchStatus, "PENDING_REVIEW"); assert.equal(l["104"].matchStatus, "PENDING_REVIEW");
  const a1 = await prisma.alat.findUnique({ where: { kode: "UJI-SG-001" } });
  assert.ok(a1, "kode STARS tidak berubah");
  assert.equal(a1.merek, "MerkA"); assert.equal(a1.nomorSeri, "SN-A-001");
  assert.equal(a1.kodeAspak, "20902005"); assert.equal(a1.tahunPerolehan, 2021);
  assert.equal(await prisma.alat.count(), 3, "tidak ada alat dibuat otomatis");
  const kal = await prisma.kalibrasi.findMany({ where: { alatId: a1.id }, orderBy: { tanggal: "asc" } });
  assert.equal(kal.length, 2);
  assert.equal(kal[1].berlakuSampai.toISOString(), "2026-03-09T17:00:00.000Z");
  assert.equal(kal[0].laik, false);
  assert.ok(kal.every((x: { berkas: string | null; diunggahOleh: string | null }) => x.berkas && x.diunggahOleh === "Sinkron SIMGPS"), "sertifikat kalibrasi diunduh & dilampirkan");
  assert.equal(h.ringkasan.DOKUMEN?.baru, 2, JSON.stringify(h.ringkasan.DOKUMEN));
  assert.ok(k.permintaan.includes("/record/download/certificate/9001"));
  assert.ok(!k.permintaan.some((x) => x.startsWith("/record/download/certificate/9003")), "alat belum cocok: sertifikat belum diunduh");
  const wo = await prisma.perintahKerja.findMany();
  assert.equal(wo.length, 1, "hanya preventive selesai yang menjadi WO"); assert.equal(wo[0].alatId, a1.id); assert.equal(wo[0].status, "Selesai");
  const alias = Object.fromEntries((await prisma.simgpsRoomAlias.findMany()).map((x: { rawName: string; status: string }) => [x.rawName, x.status]));
  assert.equal(alias["Ponek"], "UNMAPPED"); assert.equal(alias["Ruang Baru Sintetis LT 9"], "UNMAPPED"); assert.equal(alias["ICU"], "SUGGESTED");
  const rec103 = await prisma.simgpsRecord.findFirst({ where: { jenis: "CALIBRATION", simgpsRecordId: "9003" } });
  assert.equal(rec103.alatId, null, "catatan alat belum cocok tetap disimpan");
  assert.ok(readdirSync(process.env.SIMGPS_SNAPSHOT_DIR!).length > 0, "snapshot tersimpan");
  assert.equal(await prisma.simgpsRawSnapshot.count(), 9);
});

test("run kedua (penuh) idempoten; run ketiga (harian) melewati sumber yang tidak berubah", { skip: lewati }, async () => {
  const awal = await jumlah();
  const h = await m.jalankanSinkron({ trigger: "CRON", klien: new KlienFixture(FX), penuh: true });
  assert.equal(h.status, "SUCCESS");
  assert.deepEqual(await jumlah(), awal);
  for (const [k, r] of Object.entries(h.ringkasan) as [string, { baru: number }][]) assert.equal(r.baru, 0, k);
  const h3 = await m.jalankanSinkron({ trigger: "CRON", klien: new KlienFixture(FX) });
  assert.equal(h3.ringkasan.INVENTORY.status, "TIDAK_BERUBAH");
  assert.deepEqual(await jumlah(), awal);
});

test("ubahan manual di STARS tidak ditimpa (konflik dicatat)", { skip: lewati }, async () => {
  await prisma.alat.update({ where: { kode: "UJI-SG-001" }, data: { merek: "Merk Manual" } });
  await m.jalankanSinkron({ trigger: "CRON", klien: new KlienFixture(FX), penuh: true });
  assert.equal((await prisma.alat.findUnique({ where: { kode: "UJI-SG-001" } })).merek, "Merk Manual");
  const l = await prisma.simgpsEquipmentLink.findUnique({ where: { simgpsInventoryId: "101" } });
  assert.match(l.konflik, /merek/);
});

test("review: tautkan manual → catatan langsung tertaut & diwujudkan", { skip: lewati }, async () => {
  const a3 = await prisma.alat.findUnique({ where: { kode: "STARS-003" } });
  await prisma.simgpsEquipmentLink.update({ where: { simgpsInventoryId: "103" }, data: { alatId: a3.id, matchStatus: "MATCHED", matchMethod: "MANUAL" } });
  await m.tautkanDanWujudkan();
  assert.equal((await prisma.simgpsRecord.findFirst({ where: { simgpsRecordId: "9003" } })).alatId, a3.id);
  assert.equal(await prisma.kalibrasi.count({ where: { alatId: a3.id } }), 1);
  await m.jalankanSinkron({ trigger: "CRON", klien: new KlienFixture(FX), penuh: true });
  assert.equal((await prisma.simgpsEquipmentLink.findUnique({ where: { simgpsInventoryId: "103" } })).matchMethod, "MANUAL", "tautan manual dipertahankan");
});

test("satu sumber gagal → PARTIAL; satu run dalam satu waktu; dry-run tidak menulis", { skip: lewati }, async () => {
  class Rusak extends KlienFixture { async get(p: string, q?: Record<string, string>) { if (p === "/complain") throw new Error("koneksi putus"); return super.get(p, q); } }
  const h = await m.jalankanSinkron({ trigger: "CRON", klien: new Rusak(FX), penuh: true });
  assert.equal(h.status, "PARTIAL"); assert.equal(h.ringkasan.COMPLAIN.status, "GAGAL"); assert.equal(h.ringkasan.CONDITION.status, "OK");
  const a = m.jalankanSinkron({ trigger: "CRON", klien: new KlienFixture(FX), penuh: true });
  await assert.rejects(m.jalankanSinkron({ trigger: "MANUAL", klien: new KlienFixture(FX) }), m.SedangBerjalan);
  await a;
  const run = await prisma.simgpsSyncRun.count(), awal = await jumlah();
  const d = await m.jalankanSinkron({ trigger: "MANUAL", klien: new KlienFixture(FX), dryRun: true, penuh: true });
  assert.equal(d.runId, null); assert.equal(d.ringkasan.INVENTORY.dibaca, 4);
  assert.equal(await prisma.simgpsSyncRun.count(), run); assert.deepEqual(await jumlah(), awal);
});
