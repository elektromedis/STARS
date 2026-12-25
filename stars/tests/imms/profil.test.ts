/** Uji profil pengguna: pemeriksa isian, status harian (WIB), foto, penanggung jawab, dan migrasi yang tidak mengubah data lama. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hariWib, inisial, kodeStatus, skemaProfil, statusBerlaku } from "../../src/lib/profil";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "emas-profil-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`; process.env.UPLOAD_DIR = join(dir, "unggah");
let prisma: typeof import("../../src/lib/prisma").prisma, srv: typeof import("../../src/lib/profil-server");
before(async () => {
  if (lewati) return;
  execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma")); srv = await import("../../src/lib/profil-server");
});
after(async () => { if (!lewati) await prisma.$disconnect(); rmSync(dir, { recursive: true, force: true }); });
const isi = (d: object) => skemaProfil.safeParse({ telepon: "", nip: "", noStr: "", noSip: "", pangkat: "", ...d });

test("isian kosong menjadi null; STR dan SIP opsional", () => {
  assert.deepEqual(isi({}).data, { telepon: null, nip: null, noStr: null, noSip: null, pangkat: null });
});
test("nomor dirapikan, isian salah ditolak", () => {
  assert.equal(isi({ telepon: "0812-0000 1111" }).data?.telepon, "081200001111");
  assert.equal(isi({ nip: "19900101 202001 1 001" }).data?.nip, "199001012020011001");
  assert.equal(isi({ pangkat: "Penata Muda (III/a)" }).success, true);
  for (const d of [{ telepon: "abc" }, { telepon: "12" }, { nip: "12a45" }, { nip: "1".repeat(21) }, { pangkat: "Jenderal" }, { noStr: "<b>1</b>" }, { noSip: "1".repeat(81) }]) assert.equal(isi(d).success, false, JSON.stringify(d));
});
test("status hanya berlaku pada hari yang sama menurut WIB", () => {
  const malam = new Date("2026-12-25T16:59:00Z"), lewat = new Date("2026-12-25T17:01:00Z"); // 23.59 dan 00.01 WIB
  assert.equal(hariWib(malam), "2026-12-25"); assert.equal(hariWib(lewat), "2026-12-26");
  const u = { statusHari: "bertugas", statusTanggal: "2026-12-25" };
  assert.equal(statusBerlaku(u, malam)?.kode, "bertugas"); assert.equal(statusBerlaku(u, lewat), null);
  assert.equal(kodeStatus("bos"), null);
});
test("inisial melewati gelar bertitik", () => { assert.equal(inisial("dr. Uji Coba"), "UC"); assert.equal(inisial("Sari"), "S"); assert.equal(inisial(""), "?"); });

test("foto: berkas lama dibuang saat diganti, dan hilang saat dihapus", { skip: lewati }, async () => {
  const u = await prisma.pengguna.create({ data: { email: "foto.uji", nama: "Foto Uji", sandiHash: "!" } });
  const jpg = new Uint8Array(200); jpg.set([0xff, 0xd8, 0xff]);
  assert.equal(srv.fotoSah(jpg), true); assert.equal(srv.fotoSah(new TextEncoder().encode("<svg onload=x>".repeat(20))), false);
  await srv.gantiFoto(u.id, jpg); await srv.gantiFoto(u.id, jpg);
  const f = (await prisma.pengguna.findUnique({ where: { id: u.id } }))!.foto!;
  assert.match(f, srv.POLA_FOTO); assert.deepEqual(readdirSync(srv.folderProfil()), [f]);
  await srv.gantiFoto(u.id, null);
  assert.equal(existsSync(join(srv.folderProfil(), f)), false);
});

test("penanggung jawab: pemegang peran di unit itu, lalu kepala ruangan; ruangan dibatasi unit; ruangan dihapus = kosong", { skip: lewati }, async () => {
  const igd = await prisma.unitKerja.create({ data: { nama: "IGD", urut: 1, ruangan: { create: { nama: "Triase", kepala: "Kepala Triase" } } }, include: { ruangan: true } });
  const ok = await prisma.unitKerja.create({ data: { nama: "OK", urut: 2, ruangan: { create: { nama: "OK 1" } } }, include: { ruangan: true } });
  const r = igd.ruangan[0].id;
  assert.deepEqual(await srv.penanggungJawab(igd.id, r), ["Kepala Triase"]); assert.deepEqual(await srv.penanggungJawab(igd.id, null), []);
  await prisma.pengguna.create({ data: { email: "pj.uji", nama: "PJ Uji", sandiHash: "!", role: "Penanggung Jawab Ruangan", unitKerjaId: igd.id } });
  assert.deepEqual(await srv.penanggungJawab(igd.id, r), ["PJ Uji"]); assert.deepEqual(await srv.penanggungJawab(ok.id, null), []);
  assert.deepEqual((await srv.ruanganPilihan(ok.id)).map((x) => x.nama), ["OK 1"]); assert.equal((await srv.ruanganPilihan(null)).length, 2);
  const u = await prisma.pengguna.create({ data: { email: "ruang.uji", nama: "Ruang Uji", sandiHash: "!", ruanganId: r } });
  await prisma.ruangan.delete({ where: { id: r } });
  assert.equal((await prisma.pengguna.findUnique({ where: { id: u.id } }))!.ruanganId, null);
});
