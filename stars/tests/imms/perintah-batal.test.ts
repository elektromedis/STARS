/** Uji pembatalan perintah kerja dengan basis data SQLite sementara dan data karangan. Lewati: SIMGPS_SKIP_DB_TEST=1. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "emas-batal-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;

let prisma: typeof import("../../src/lib/prisma").prisma, b: typeof import("../../src/lib/perintah-batal"), hapus: typeof import("../../src/lib/pemeliharaan-hapus"), notif: typeof import("../../src/lib/notifikasi-tugas");
let unitKerjaId = 0, n = 0;
const MATI = { statusOperasi: "Tidak beroperasi", alasanTidakOperasi: "Dalam perbaikan" };
const DIAJUKAN = { analisis: "Modul rusak", perluSukuCadang: true, usulan: "Modul baru", usulanStatus: "Diajukan", usulanPada: new Date() };
const alatBaru = (d: object = MATI) => prisma.alat.create({ data: { kode: `BTL-${++n}`, nama: `Alat ${n}`, unitKerjaId, ...d } });
/** Laporan + perintah kerja korektif, seperti sesudah tombol Terima. */
const rusak = async (alatId: number | null, d: object = {}) => {
  const wr = await prisma.permintaanKerja.create({ data: { nomor: `WR-${++n}`, alatId, unitKerjaId, namaAlat: "x", pelapor: "P", keluhan: "rusak", status: "Diproses", dikabariPada: new Date() } });
  return prisma.perintahKerja.create({ data: { nomor: `WO-${n}`, alatId, permintaanId: wr.id, jenis: "Korektif", deskripsi: "x", ...d } });
};
const keadaan = async (id: number) => { const a = await prisma.alat.findUniqueOrThrow({ where: { id } }); return [a.statusOperasi, a.alasanTidakOperasi]; };
const menunggu = () => prisma.perintahKerja.count({ where: b.USULAN_MENUNGGU });
const HIDUP = ["Beroperasi", null];

before(async () => {
  if (lewati) return;
  execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma"));
  b = await import("../../src/lib/perintah-batal"); hapus = await import("../../src/lib/pemeliharaan-hapus"); notif = await import("../../src/lib/notifikasi-tugas");
  unitKerjaId = (await prisma.unitKerja.create({ data: { nama: "UJI", urut: 1 } })).id;
});
after(async () => { if (!lewati) await prisma.$disconnect(); rmSync(dir, { recursive: true, force: true }); });

test("batal dengan usulan menunggu: tidak lagi terhitung, tidak dicatat ditolak, alat kembali beroperasi", { skip: lewati }, async () => {
  const a = await alatBaru({ ...MATI, alasanTidakOperasi: "Menunggu suku cadang" }), awal = await menunggu(), wo = await rusak(a.id, DIAJUKAN);
  assert.equal(await menunggu(), awal + 1);
  assert.deepEqual(await b.batalkanWo(wo.id, "Laporan percobaan"), { nomor: wo.nomor, pulih: true, alat: "Beroperasi" });
  assert.equal(await menunggu(), awal);
  assert.deepEqual(await keadaan(a.id), HIDUP);
  const w = await prisma.perintahKerja.findUniqueOrThrow({ where: { id: wo.id } });
  assert.deepEqual([w.status, w.tindakan, w.usulanStatus, w.usulanDiputuskanOleh, b.statusUsulan(w)], ["Batal", "Laporan percobaan", "Diajukan", null, "Dibatalkan"]);
  assert.equal(await prisma.perintahKerja.count({ where: { usulanStatus: "Ditolak" } }), 0);
});

test("batal tanpa usulan: alat kembali beroperasi, alasan kosong diisi Dibatalkan", { skip: lewati }, async () => {
  const a = await alatBaru(), wo = await rusak(a.id, { status: "Dikerjakan", analisis: "Kabel putus" });
  assert.deepEqual(await b.batalkanWo(wo.id, ""), { nomor: wo.nomor, pulih: true, alat: "Beroperasi" });
  assert.deepEqual(await keadaan(a.id), HIDUP);
  const w = await prisma.perintahKerja.findUniqueOrThrow({ where: { id: wo.id } });
  assert.deepEqual([w.tindakan, b.statusUsulan(w)], ["Dibatalkan", null]);
});

test("alat yang masih punya perbaikan lain tetap tidak beroperasi sampai perbaikan terakhir dibatalkan", { skip: lewati }, async () => {
  const a = await alatBaru(), satu = await rusak(a.id, DIAJUKAN), dua = await rusak(a.id, { status: "Dikerjakan" });
  assert.deepEqual(await b.batalkanWo(satu.id, "ganda"), { nomor: satu.nomor, pulih: false, alat: "Tidak beroperasi" });
  assert.deepEqual(await keadaan(a.id), ["Tidak beroperasi", "Dalam perbaikan"]);
  assert.equal((await b.batalkanWo(dua.id, "ganda") as { pulih: boolean }).pulih, true);
  assert.deepEqual(await keadaan(a.id), HIDUP);
});

test("pemeliharaan atau inspeksi terjadwal tidak menahan alat", { skip: lewati }, async () => {
  const a = await alatBaru(), wo = await rusak(a.id);
  const pm = await prisma.perintahKerja.create({ data: { nomor: `WO-PM-${++n}`, alatId: a.id, jenis: "Preventif", deskripsi: "PM" } });
  await b.batalkanWo(wo.id, "x");
  assert.deepEqual(await keadaan(a.id), HIDUP);
  await prisma.alat.update({ where: { id: a.id }, data: MATI }); // membatalkan pemeliharaan tidak menyentuh status alat
  assert.equal((await b.batalkanWo(pm.id, "x") as { pulih: boolean }).pulih, false);
  assert.deepEqual(await keadaan(a.id), ["Tidak beroperasi", "Dalam perbaikan"]);
  await prisma.alat.update({ where: { id: a.id }, data: { statusOperasi: "Beroperasi", alasanTidakOperasi: null } });
  assert.deepEqual(await keadaan(a.id), HIDUP);
});

test("alat tidak dihidupkan bila rusak berat, afkir, atau berhenti karena alasan lain", { skip: lewati }, async () => {
  for (const d of [{ ...MATI, kondisi: "Rusak Berat" }, { ...MATI, kondisi: "Afkir" }, { ...MATI, alasanTidakOperasi: "Menunggu kalibrasi" }, { ...MATI, alasanTidakOperasi: "Rusak tidak dapat diperbaiki" }, { ...MATI, alasanTidakOperasi: "Menunggu suku cadang" }, { ...MATI, alasanTidakOperasi: null }]) {
    const a = await alatBaru(d), wo = await rusak(a.id); // tanpa analisis: "Menunggu suku cadang" bukan dari perbaikan ini
    assert.equal((await b.batalkanWo(wo.id, "x") as { pulih: boolean }).pulih, false);
    assert.deepEqual(await keadaan(a.id), ["Tidak beroperasi", d.alasanTidakOperasi]);
  }
});

test("perintah kerja yang sudah ditutup tidak bisa dibatalkan; tanpa alat tetap bisa", { skip: lewati }, async () => {
  const a = await alatBaru(), selesai = await rusak(a.id, { status: "Selesai" }), tanpa = await rusak(null);
  assert.ok("error" in (await b.batalkanWo(selesai.id, "x")));
  assert.deepEqual(await keadaan(a.id), ["Tidak beroperasi", "Dalam perbaikan"]);
  assert.deepEqual(await b.batalkanWo(tanpa.id, "x"), { nomor: tanpa.nomor, pulih: false, alat: null });
  assert.ok("error" in (await b.batalkanWo(tanpa.id, "x")));
});

test("data lama: batal sebelum aturan ini ada ikut benar tanpa diubah", { skip: lewati }, async () => {
  const awal = await menunggu(), wo = await rusak((await alatBaru({})).id, { ...DIAJUKAN, status: "Batal", tindakan: "Laporan percobaan" });
  assert.equal(await menunggu(), awal);
  const lama = new Date(Date.now() - 9 * 86_400_000);
  const biasa = await rusak(null), tanpaWo = await prisma.permintaanKerja.create({ data: { nomor: `WR-${++n}`, unitKerjaId, namaAlat: "x", pelapor: "P", keluhan: "x", status: "Ditinjau" } });
  const ditolak = await rusak(null, { status: "Batal" });
  await prisma.permintaanKerja.update({ where: { id: ditolak.permintaanId! }, data: { status: "Ditolak" } });
  const id = [wo.permintaanId!, biasa.permintaanId!, tanpaWo.id, ditolak.permintaanId!];
  // Laporan tanpa perintah kerja tidak boleh ikut tersaring.
  const sisa = await prisma.permintaanKerja.findMany({ where: { id: { in: id }, NOT: b.LAPORAN_BATAL }, orderBy: { id: "asc" }, include: { perintah: true } });
  assert.deepEqual(sisa.map((x) => x.id), [biasa.permintaanId, tanpaWo.id, ditolak.permintaanId]);
  assert.deepEqual(sisa.map(b.statusLaporan), ["Diproses", "Ditinjau", "Ditolak"]);
  const batal = await prisma.permintaanKerja.findMany({ where: { id: { in: id }, AND: [b.LAPORAN_BATAL] }, include: { perintah: true } });
  assert.deepEqual(batal.map((x) => [x.id, b.statusLaporan(x)]), [[wo.permintaanId, "Dibatalkan"]]);
  // Lonceng: laporan lama yang batal tidak disebut "tanpa perkembangan", usulannya tidak disebut menunggu.
  await prisma.$executeRaw`UPDATE "PermintaanKerja" SET "updatedAt" = ${lama} WHERE "id" IN (${wo.permintaanId}, ${tanpaWo.id})`;
  const item = await notif.notifikasiTugasDanSelesai({ unit: null, peran: "Admin" });
  assert.match(item.find((i) => i.id.startsWith("tugas-laporan-macet"))!.isi, /^1 laporan/);
  assert.equal(item.some((i) => i.id.startsWith("tugas-usulan")), false);
});

test("menghapus perintah kerja memakai aturan alat yang sama", { skip: lewati }, async () => {
  const a = await alatBaru({ ...MATI, alasanTidakOperasi: "Menunggu suku cadang" }), satu = await rusak(a.id, DIAJUKAN), dua = await rusak(a.id);
  assert.ok("ok" in (await hapus.hapusPerintah(dua.id)));
  assert.deepEqual(await keadaan(a.id), ["Tidak beroperasi", "Menunggu suku cadang"]);
  assert.ok("ok" in (await hapus.hapusPermintaan(satu.permintaanId!)));
  assert.deepEqual(await keadaan(a.id), HIDUP);
});

test("downtime yang ditampilkan: WO batal tidak dihitung, WO terbuka masih berjalan, WO selesai berhenti", { skip: lewati }, () => {
  const lapor = new Date("2027-01-01T00:00:00Z"), kini = new Date("2027-01-01T10:00:00Z"), selesai = new Date("2027-01-01T03:00:00Z");
  assert.equal(b.teksDowntime({ status: "Batal", tanggalSelesai: null }, lapor, kini), b.TIDAK_DIHITUNG);
  assert.equal(b.teksDowntime({ status: "Batal", tanggalSelesai: selesai }, lapor, kini), b.TIDAK_DIHITUNG); // pernah selesai lalu dibatalkan
  assert.equal(b.teksDowntime({ status: "Dikerjakan", tanggalSelesai: null }, lapor, kini), "10 jam (masih berjalan)");
  assert.equal(b.teksDowntime({ status: "Selesai", tanggalSelesai: selesai }, lapor, kini), "3 jam");
});
