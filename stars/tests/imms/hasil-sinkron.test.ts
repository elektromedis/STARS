/** Notifikasi sinkron: gagal tanpa galat terlempar tidak boleh hijau, dan galat teknis tidak boleh tampil. DB SQLite sementara; lewati: SIMGPS_SKIP_DB_TEST=1. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ramah } from "../../src/lib/aksi-ramah";
import { kabarSheet, pastikanEntitas, pastikanSinkron, tungguSinkron } from "../../src/lib/hasil-sinkron";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "kabar-uji-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;
const RAHASIA = "connect ECONNREFUSED 10.9.8.7:3306 stars_sync";
const bersih = (r: { error?: string } | undefined) => assert.doesNotMatch(r?.error ?? "", /ECONNREFUSED|10\.9|stars_sync|prisma/i);
const bungkam = console.error;
before(() => { console.error = () => {}; if (!lewati) execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env }); });
after(async () => { console.error = bungkam; if (!lewati) await (await import("../../src/lib/prisma")).prisma.$disconnect(); rmSync(dir, { recursive: true, force: true }); });

test("ramah: penolakan EMAS tampil, galat pustaka disembunyikan, catatan berhasil diteruskan", async () => {
  assert.deepEqual(await ramah(async () => { throw new Error("Pilih keputusan."); }), { error: "Pilih keputusan." });
  for (const e of [Object.assign(new Error(RAHASIA), { code: "ECONNREFUSED" }), Object.assign(new Error(RAHASIA), { errno: -2, syscall: "open" }), new Error(RAHASIA, { cause: new Error("x") }), Object.assign(new Error(RAHASIA), { name: "PrismaClientKnownRequestError" }), new TypeError(RAHASIA), RAHASIA]) {
    const r = await ramah(async () => { throw e; });
    assert.equal(r?.sistem, true); bersih(r);
  }
  assert.equal(await ramah(async () => {}), undefined);
  assert.deepEqual(await ramah(async () => ({ info: "Selesai. 2 baris." })), { info: "Selesai. 2 baris." });
});

test("sinkron latar: FAILED dan PARTIAL = gagal, galat mentah disembunyikan, yang lama = berjalan", async () => {
  class Sibuk extends Error {}
  const sibuk = (e: unknown) => e instanceof Sibuk;
  assert.equal(await tungguSinkron("X", Promise.resolve({ status: "SUCCESS" }), sibuk), "selesai");
  await assert.rejects(tungguSinkron("X", Promise.resolve({ status: "FAILED" }), sibuk), /Sinkron X gagal/);
  await assert.rejects(tungguSinkron("X", Promise.resolve({ status: "PARTIAL" }), sibuk), /hanya berhasil sebagian/);
  const r = await ramah(async () => { await tungguSinkron("X", Promise.reject(new Error(RAHASIA)), sibuk); }); // Error polos tanpa kode pun disaring
  assert.match(r?.error ?? "", /Sinkron X gagal/); bersih(r);
  await assert.rejects(tungguSinkron("X", Promise.reject(new Sibuk("Sinkron lain sedang berjalan.")), sibuk), /sedang berjalan/);
  assert.equal(await tungguSinkron("X", new Promise(() => {}), sibuk, 10), "jalan");
  assert.throws(() => pastikanSinkron("X", "ENTAH"), /gagal/);
});

test("TRILUX Lite: satu jenis data gagal = sebagian, semua gagal = gagal", () => {
  pastikanEntitas("T", [{}, {}]); pastikanEntitas("T", []);
  assert.throws(() => pastikanEntitas("T", [{}, { gagal: true }]), /sebagian/);
  assert.throws(() => pastikanEntitas("T", [{ gagal: true }]), /T gagal/);
});

test("nomenklatur: hasil sinkron asli yang gagal tidak menjadi notifikasi hijau", { skip: lewati }, async () => {
  const { sinkronNomenklatur, statusSheet, KUNCI_SHEET } = await import("../../src/lib/nomenklatur-sheet");
  const { simpanPengaturan } = await import("../../src/lib/pengaturan");
  assert.equal(await sinkronNomenklatur(null), null);
  await simpanPengaturan(KUNCI_SHEET.tautan, `https://docs.google.com/spreadsheets/d/${"a".repeat(30)}/edit`, "uji");
  const st = await sinkronNomenklatur("uji", async () => { throw new Error(RAHASIA); });
  assert.equal(st?.ok, false); bersih({ error: st!.pesan }); bersih({ error: (await statusSheet())!.pesan });
  assert.throws(() => kabarSheet(st!), /^Error: Sinkron gagal: Spreadsheet tidak bisa diproses/);
  assert.throws(() => kabarSheet(st!, "Tautan tersimpan"), /Tautan tersimpan, tetapi sinkron gagal/);
  const kosong = await sinkronNomenklatur("uji", async () => Buffer.from("Nama\nA"));
  assert.match(kosong!.pesan, /Tab "Perbandingan" tidak ditemukan/); // pesan buatan sendiri tetap jelas
  assert.equal(kabarSheet({ ok: true, pesan: "", peringatan: [] }), undefined);
  assert.match(kabarSheet({ ok: true, pesan: "", peringatan: ["Baris 3"] })!.info, /Sinkron selesai\. 1 baris/);
});

test("TRILUX CMMS PLUS: sinkron asli yang gagal mengembalikan FAILED dan dikabarkan gagal", { skip: lewati }, async () => {
  const { sinkronTriluxPlus, TpSedangBerjalan } = await import("../../src/lib/integrations/triluxplus/sync");
  const r = await ramah(async () => { await tungguSinkron("TRILUX CMMS PLUS", sinkronTriluxPlus({ trigger: "MANUAL", klien: { html: async () => { throw new Error(RAHASIA); } } }), (e) => e instanceof TpSedangBerjalan, 20_000); });
  assert.match(r?.error ?? "", /Sinkron TRILUX CMMS PLUS gagal/); bersih(r);
});
