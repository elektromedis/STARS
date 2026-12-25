/** Asisten ALLIES dengan SQLite sementara dan server AI tiruan di komputer sendiri. Tidak ada panggilan ke Google atau Anthropic. */
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import type { AksesAllies } from "../../src/lib/allies-akses";

const dir = mkdtempSync(join(tmpdir(), "allies-uji-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;
const ENV = ["ALLIES_PENYEDIA", "ALLIES_MODEL", "ALLIES_LLM_URL", "ALLIES_DATA_ASLI", "ALLIES_BATAS_USD_BULAN", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GEMINI_TINGKAT"];

let prisma: typeof import("../../src/lib/prisma").prisma, otak: typeof import("../../src/lib/allies-otak"), data: typeof import("../../src/lib/allies-data"), draf: typeof import("../../src/lib/allies-draf"), asisten: typeof import("../../src/lib/allies-asisten"), hak: typeof import("../../src/lib/allies-akses");
let server: Server, minta: { url: string; body: any }[] = [], balas: unknown[] = [];
let teknisi: AksesAllies, ruangan: AksesAllies, admin: AksesAllies, alatIcu = 0, unitIcu = 0, unitIgd = 0;

const PEGAWAI = "Siti Karangan Uji";
before(async () => {
  execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma"));
  otak = await import("../../src/lib/allies-otak"); data = await import("../../src/lib/allies-data"); draf = await import("../../src/lib/allies-draf"); asisten = await import("../../src/lib/allies-asisten"); hak = await import("../../src/lib/allies-akses");
  unitIcu = (await prisma.unitKerja.create({ data: { nama: "ICU", urut: 1 } })).id; unitIgd = (await prisma.unitKerja.create({ data: { nama: "IGD", urut: 2 } })).id;
  const alat = (kode: string, nama: string, unitKerjaId: number, d: object = {}) => prisma.alat.create({ data: { kode, nama, unitKerjaId, kategoriInventaris: "Alat Elektromedik Non Radiasi", nomorSeri: `SN-${kode}`, ...d } });
  alatIcu = (await alat("EM-ICU-012", "Infusion Pump", unitIcu)).id;
  await alat("EM-ICU-013", "Ventilator", unitIcu, { kondisi: "Rusak Berat" }); await alat("EM-IGD-001", "Infusion Pump", unitIgd); await alat("EM-IGD-002", "Tensimeter", unitIgd);
  const orang = (email: string, peran: string, d: object = {}) => prisma.pengguna.create({ data: { email, nama: PEGAWAI, sandiHash: "x", peran, ...d } });
  const t = await orang("t@uji", "Operator"), r = await orang("r@uji", "Viewer", { unitKerjaId: unitIgd, role: "Pengguna Ruangan" }), a = await orang("a@uji", "Super Admin");
  [teknisi, ruangan, admin] = await Promise.all([t, r, a].map((u) => hak.hitungAkses({ ...u, id: String(u.id) })));
  await prisma.permintaanKerja.create({ data: { nomor: "WR-2026-0001", alatId: alatIcu, namaAlat: "Infusion Pump", unitKerjaId: unitIcu, pelapor: "Pelapor Rahasia", kontak: "081234567890", keluhan: "isi keluhan rahasia" } });
  await prisma.jadwalPreventif.create({ data: { alatId: alatIcu, nama: "x", intervalHari: 90, jenisKegiatan: "Inspeksi", berikutnya: new Date(Date.now() - 3 * 86_400_000) } });
  await prisma.barangStok.create({ data: { kode: "S1", nama: "Baterai", jenis: "Sparepart", stok: 1, stokMinimum: 2 } });
  server = createServer((q, s) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", () => { minta.push({ url: q.url!, body: JSON.parse(b) }); const j = balas.shift(); s.setHeader("content-type", "application/json"); s.statusCode = j ? 200 : 500; s.end(JSON.stringify(j ?? { error: { type: "api_error", message: "habis" } })); }); });
  await new Promise<void>((s) => server.listen(0, "127.0.0.1", () => s()));
  process.env.GEMINI_BASE_URL = process.env.ANTHROPIC_BASE_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(async () => { await prisma.$disconnect(); server.close(); rmSync(dir, { recursive: true, force: true }); });
beforeEach(() => { for (const k of ENV) delete process.env[k]; minta = []; balas = []; });

const tanya = (akses: AksesAllies, pesan: string, d: object = {}) => asisten.tanyaAsisten({ akses, pesan, riwayat: [], ...d });
const isiTeks = (j: unknown) => JSON.stringify(j);
const gemini = (parts: object[], masuk = 100, keluar = 20) => ({ candidates: [{ content: { role: "model", parts }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: masuk, candidatesTokenCount: keluar } });

test("hak akses: ruangan hanya unitnya, tanpa stok dan tugas; tamu hanya membaca", async () => {
  assert.deepEqual([ruangan.unit, ruangan.data.stok, ruangan.data.tugas, ruangan.data.laporan], [unitIgd, false, false, true]);
  assert.deepEqual(ruangan.aksi, ["lapor", "permintaan", "pesan"]);
  assert.deepEqual(teknisi.aksi, ["lapor", "terima", "jadwal", "inspeksi", "penghapusan", "permintaan", "pesan"]);
  const tamu = await hak.hitungAkses({ id: "tamu", nama: "Tamu", peran: "Tamu" });
  assert.deepEqual([tamu.aksi, tamu.bacaSaja, tamu.data.stok], [[], true, false]);
  const pelapor = await prisma.pengguna.create({ data: { email: "p@uji", nama: "Pelapor Uji Lain", sandiHash: "x", peran: "Viewer", role: "Pelapor", unitKerjaId: unitIgd } });
  const p = await hak.hitungAkses({ ...pelapor, id: String(pelapor.id) });
  assert.deepEqual([p.data.jadwal, p.data.em, p.data.laporan], [false, false, true]);
});
test("data ruangan lain tidak terbaca; nama pelapor dan isi keluhan tidak pernah tampil", async () => {
  assert.equal((await data.bacaData(ruangan, "cari_alat", { kata: "infusion" })).total, 1);
  assert.equal((await data.bacaData(ruangan, "detail_alat", { kode: "EM-ICU-012" })).total, 0);
  assert.equal((await data.bacaData(ruangan, "laporan", { kata: "WR-2026-0001" })).total, 0);
  assert.ok((await data.bacaData(ruangan, "stok", {})).tolak);
  const semua = isiTeks(await Promise.all((["ringkasan", "cari_alat", "detail_alat", "jadwal", "laporan", "kalibrasi", "nilai_em", "stok", "tugas_saya"] as const).map((f) => data.bacaData(teknisi, f, { kata: "", kode: "EM-ICU-012", hari: "30" }))));
  assert.match(semua, /WR-2026-0001/); assert.doesNotMatch(semua, /Rahasia|rahasia|0812/);
  assert.match((await data.bacaData(teknisi, "jadwal", { hari: "0" })).judul, /^1 jadwal terlambat/);
});
test("tanpa AI: pertanyaan rutin dijawab, perintah menjadi draf, tidak ada data yang berubah", async () => {
  const j = await tanya(teknisi, "Lapor EM-ICU-012, layar mati");
  assert.equal(j.draf?.length, 1); assert.deepEqual(j.draf![0].isian.map((f) => f.nilai), [String(alatIcu), "layar mati", "Normal"]);
  assert.equal(await prisma.permintaanKerja.count(), 1);
  const dua = await tanya(teknisi, "lapor infusion pump rusak");
  assert.deepEqual([dua.draf![0].isian[0].nilai, dua.draf![0].isian[0].pilihan!.length], ["", 2]); // dua alat cocok → pengguna memilih
  assert.equal((await tanya(ruangan, "inspeksi EM-IGD-001")).draf, undefined);
  assert.match(isiTeks(await tanya(teknisi, "hapus alat EM-ICU-012")), /tidak bisa menghapus/);
  assert.match(isiTeks(await tanya(ruangan, "cek EM-ICU-012")), /tidak ditemukan di data yang boleh Anda lihat/);
  assert.equal(minta.length, 0);
});
test("draf jalan tepat satu kali, hanya oleh pemiliknya, dan isian diperiksa", async () => {
  const d = (await tanya(teknisi, "Lapor EM-ICU-012, layar mati")).draf![0];
  let kali = 0; const jalan = async (_a: unknown, _k: unknown, v: Record<string, string>) => { kali++; assert.equal(v.keluhan, "layar gelap"); await new Promise((r) => setTimeout(r, 30)); throw Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/imms/keluhan?dibuat=WR-1;307;" }); };
  assert.equal((await draf.setujuiDraf(admin, d.id, {}, jalan)).ok, false);
  const h = await draf.setujuiDraf(teknisi, d.id, { alatId: "999999" }, jalan); assert.ok(!h.ok && h.ulang);
  const dua = await Promise.all([1, 2].map(() => draf.setujuiDraf(teknisi, d.id, { keluhan: "layar gelap" }, jalan)));
  assert.equal(dua.filter((x) => x.ok).length, 1); assert.equal(kali, 1);
  assert.ok(dua.some((x) => x.ok && x.href === "/imms/keluhan?dibuat=WR-1"));
  assert.equal((await prisma.auditLog.count({ where: { aksi: "ALLIES: draf disetujui" } })), 1);
});
test("draf: galat pemeriksaan boleh diulang, sesi habis tidak dianggap berhasil, galat sistem ditutup, draf lama ditolak", async () => {
  const buat = async () => (await tanya(teknisi, "Lapor EM-ICU-012, layar mati")).draf![0].id;
  const lempar = (e: unknown) => async () => { throw e; };
  const a = await buat();
  assert.deepEqual(await draf.setujuiDraf(teknisi, a, {}, lempar(new Error("Tuliskan keluhan."))), { ok: false, error: "Tuliskan keluhan.", ulang: true });
  const s = await draf.setujuiDraf(teknisi, a, {}, lempar(Object.assign(new Error(), { digest: "NEXT_REDIRECT;replace;/imms/login;307;" }))); assert.ok(!s.ok && s.ulang);
  const g = await draf.setujuiDraf(teknisi, a, {}, lempar(new TypeError("x"))); assert.ok(!g.ok && !g.ulang);
  assert.equal((await prisma.drafAllies.findUnique({ where: { id: a } }))!.status, "Gagal");
  const b = await buat(); await prisma.drafAllies.update({ where: { id: b }, data: { createdAt: new Date(Date.now() - 25 * 3_600_000) } });
  assert.equal((await draf.setujuiDraf(teknisi, b, {}, async () => "/")).ok, false);
  const c = await buat(); await draf.batalkanDraf(teknisi, c); assert.equal((await draf.setujuiDraf(teknisi, c, {}, async () => "/")).ok, false);
});
test("Gemini gratis tidak pernah menerima data asli, walau ALLIES_DATA_ASLI=ya", async () => {
  Object.assign(process.env, { GEMINI_API_KEY: "uji", ALLIES_DATA_ASLI: "ya" });
  assert.deepEqual([otak.penyedia(), otak.bolehDataAsli(), otak.ujiTersedia()], ["gemini", false, true]);
  await tanya(teknisi, "apa prosedur serah terima alat"); // tidak dikenali aturan → mesin lama, bukan AI
  await assert.rejects(otak.tanyaOtak({ lingkup: "asli", sistem: "", riwayat: [], pesan: "halo", fungsi: [], jalankan: async () => ({}) }), /belum diizinkan/);
  for (const q of ["cek EM-ICU-012", "nomor seri SN-EM-IGD-001", `tugas ${PEGAWAI}`, "lihat WR-2026-0001", "hubungi 081234567890", "kirim ke a@b.id"]) assert.match(isiTeks(await tanya(admin, q, { uji: true })), /Tidak dikirim/, q);
  assert.match(isiTeks(await tanya(admin, "halo", { uji: true, riwayat: [{ peran: "user", teks: "cek EM-ICU-012" }] })), /Tidak dikirim/);
  assert.equal(minta.length, 0);
  assert.match(isiTeks(await tanya(teknisi, "halo", { uji: true })), /hanya untuk admin sistem/);
});
test("mode uji Gemini: fungsi memakai data contoh, isi model dikembalikan utuh, draf contoh tidak tersimpan", async () => {
  process.env.GEMINI_API_KEY = "uji";
  const isi = [{ functionCall: { id: "p1", name: "draf_lapor", args: { alat: "CONTOH-B1", keluhan: "layar berkedip", prioritas: "Normal" } }, thoughtSignature: "TANDA" }, { functionCall: { id: "p2", name: "kalibrasi", args: {} } }];
  balas = [gemini(isi), gemini([{ text: "pikiran", thought: true }, { text: "Draf siap. Periksa dulu." }])];
  const awal = await prisma.drafAllies.count(), j = await tanya(admin, "Lapor CONTOH-B1, layar berkedip", { uji: true });
  assert.match(isiTeks(j.blok), /Draf siap/); assert.doesNotMatch(isiTeks(j.blok), /pikiran/);
  assert.deepEqual([j.draf![0].contoh, j.draf![0].id], [true, 0]); assert.equal(await prisma.drafAllies.count(), awal);
  assert.match(minta[0].url, /gemini-3\.8-flash:generateContent$/);
  assert.deepEqual(minta[1].body.contents[1].parts, isi);
  assert.deepEqual(minta[1].body.contents[2].parts.map((p: any) => p.functionResponse.id), ["p1", "p2"]);
  assert.doesNotMatch(isiTeks(minta), /EM-ICU|EM-IGD|Karangan|"key"/);
  assert.equal(await otak.biayaBulanIni(), 0); // gratis tetap dicatat, tanpa biaya
  assert.equal(await prisma.pemakaianAi.count(), 2);
});
test("AI berbayar + izin: data sesuai hak akses, draf tersimpan, pertanyaan rutin tetap tanpa token", async () => {
  Object.assign(process.env, { ALLIES_PENYEDIA: "claude", ANTHROPIC_API_KEY: "uji" });
  assert.equal(otak.bolehDataAsli(), false); process.env.ALLIES_DATA_ASLI = "ya"; assert.equal(otak.bolehDataAsli(), true);
  process.env.ALLIES_MODEL = "claude-haiku-5-5";
  const claude = (content: object[], stop_reason: string) => ({ id: "m", type: "message", role: "assistant", model: "x", content, stop_reason, usage: { input_tokens: 1000, output_tokens: 100 } });
  balas = [claude([{ type: "tool_use", id: "t1", name: "cari_alat", input: { kata: "infusion" } }, { type: "tool_use", id: "t2", name: "draf_lapor", input: { alat: "EM-IGD-001", keluhan: "bocor", prioritas: "" } }, { type: "tool_use", id: "t3", name: "draf_inspeksi", input: { alat: "EM-IGD-001" } }], "tool_use"), claude([{ type: "text", text: "EM-IGD-001 ditemukan. Draf siap." }], "end_turn")];
  const j = await tanya(ruangan, "tolong urus pompa infus kami yang bocor itu, hubungi 081234567890");
  assert.equal(j.draf!.length, 1); assert.ok(j.draf![0].id > 0); assert.match(isiTeks(j.blok), /\/imms\/inventaris\/EM-IGD-001/);
  const kirim = isiTeks(minta); assert.doesNotMatch(kirim, /EM-ICU|081234567890|Karangan/); assert.doesNotMatch(kirim, /fallbacks/);
  assert.deepEqual(minta[1].body.messages.at(-1).content.map((c: any) => c.tool_use_id), ["t1", "t2", "t3"]);
  assert.match(minta[1].body.messages.at(-1).content[2].content, /Tidak diizinkan/);
  assert.ok((await otak.biayaBulanIni()) > 0);
  const n = minta.length; await tanya(ruangan, "Laporan yang belum selesai"); assert.equal(minta.length, n);
  process.env.ALLIES_BATAS_USD_BULAN = "0"; assert.match(isiTeks(await tanya(ruangan, "bagaimana cara merawat pompa")), /Batas biaya AI/); assert.equal(minta.length, n);
});
test("AI gagal: tetap dijawab tanpa AI", async () => {
  Object.assign(process.env, { GEMINI_API_KEY: "uji", GEMINI_TINGKAT: "berbayar", ALLIES_DATA_ASLI: "ya" });
  assert.match(isiTeks(await tanya(teknisi, "bagaimana cara merawat pompa")), /tidak tersedia/);
});
test("harga model tidak dikenal dihitung mahal", () => { assert.equal(otak.hitungBiaya("claude", "claude-baru", 1e6, 0), 10); assert.equal(otak.hitungBiaya("ollama", "x", 1e6, 1e6), 0); });

test("AI lokal: hanya untuk akun yang boleh melihat data alat, dan hanya data unitnya", async () => {
  process.env.ALLIES_LLM_URL = process.env.GEMINI_BASE_URL!;
  const jawab = { message: { content: "Ventilator tercatat rusak berat." } };
  balas = [jawab];
  const tanpaAlat = { ...teknisi, data: { ...teknisi.data, alat: false } };
  await asisten.tanyaAsisten({ pesan: "bagaimana keadaan ventilator di gedung", riwayat: [], akses: tanpaAlat });
  assert.equal(minta.length, 0, "tidak boleh memanggil AI lokal");
  const j = await asisten.tanyaAsisten({ pesan: "bagaimana keadaan ventilator di gedung", riwayat: [], akses: teknisi });
  assert.equal(minta.length, 1); assert.match(JSON.stringify(minta[0].body), /EM-ICU-013/); assert.match(String(j.sumber), /data tetap di server/);
  balas = [jawab]; minta = [];
  await asisten.tanyaAsisten({ pesan: "bagaimana keadaan ventilator di gedung", riwayat: [], akses: ruangan });
  assert.doesNotMatch(JSON.stringify(minta), /EM-ICU/, "data unit lain tidak ikut");
});
