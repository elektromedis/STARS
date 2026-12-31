/** Uji akun pegawai: nama pengguna, sandi acak, hak akses bawaan peran EMAS, wewenang pengganti, dan tanda tangan penanggung jawab. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sandiAcak, skemaEmailAtauNama, TANPA_SANDI } from "../../src/lib/nama-pengguna";
import { peranSesi, ROLE_EMAS_SAJA, SEMUA_MENU } from "../../src/lib/role-daftar";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "emas-akun-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;
let prisma: typeof import("../../src/lib/prisma").prisma, role: typeof import("../../src/lib/role"), ttd: typeof import("../../src/lib/emas-ttd");
let igd = 0, ok = 0;
const akun = (email: string, d: object) => prisma.pengguna.create({ data: { email, nama: email, sandiHash: TANPA_SANDI, ...d } });

before(async () => {
  if (lewati) return;
  execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma")); role = await import("../../src/lib/role"); ttd = await import("../../src/lib/emas-ttd");
  igd = (await prisma.unitKerja.create({ data: { nama: "IGD", urut: 1 } })).id; ok = (await prisma.unitKerja.create({ data: { nama: "OK", urut: 2 } })).id;
});
after(async () => { if (!lewati) await prisma.$disconnect(); rmSync(dir, { recursive: true, force: true }); });

test("nama pengguna atau email diterima; isian lain ditolak", () => {
  for (const v of ["budi.santoso", "Wati", "a@b.co"]) assert.equal(skemaEmailAtauNama.safeParse(v).success, true, v);
  for (const v of ["ab", "budi santoso", ".budi", "budi@", ""]) assert.equal(skemaEmailAtauNama.safeParse(v).success, false, v);
});

test("sandi awal acak: bentuk tetap, tidak berulang, tanpa huruf yang mudah tertukar", () => {
  const s = Array.from({ length: 500 }, sandiAcak);
  assert.equal(new Set(s).size, 500);
  for (const x of s) assert.match(x, /^[a-hjkmnp-z2-9]{4}(-[a-hjkmnp-z2-9]{4}){2}$/);
});

test("peran pegawai: menu STARS tertutup, hanya kepala instalasi memvalidasi dan pimpinan memutuskan", { skip: lewati }, () => {
  for (const r of ROLE_EMAS_SAJA) {
    const a = role.aksesBawaan(r);
    assert.ok(SEMUA_MENU.filter((h) => h !== "/imms" && !h.startsWith("/imms/")).every((h) => a.menu[h] === false), r);
    assert.equal(a.menu["/imms/keluhan"], true, r);
    for (const k of ["buat", "ubah", "hapus", "impor", "proses", "setujui"]) assert.equal(a.aksi[k], false, `${r} ${k}`);
    assert.equal(a.aksi.validasi, r === "Kepala Instalasi"); assert.equal(a.aksi.usulan, r === "Pimpinan");
  }
  assert.equal(role.aksesBawaan("Pelapor").menu["/imms/inventaris"], false);
  assert.equal(role.aksesBawaan("Pemantau").menu["/imms/inventaris"], true);
  assert.equal(role.aksesBawaan("Elektromedis").menu["/admin/alat"], true);
});

test("Super Admin menggantikan sampai kepala instalasi memakai akunnya, dan lagi bila sakelar validasinya dimatikan", { skip: lewati }, async () => {
  const sa = await akun("sa@uji.id", { peran: "Super Admin" });
  const kepala = await akun("kepala", { peran: "Operator", role: "Kepala Instalasi", wajibGantiSandi: true });
  assert.deepEqual(await role.wewenang(String(sa.id), "validasi"), { boleh: true, pengganti: true });
  await prisma.pengguna.update({ where: { id: kepala.id }, data: { wajibGantiSandi: false } });
  assert.equal((await role.wewenang(String(sa.id), "validasi")).boleh, false);
  assert.equal((await role.wewenang(String(kepala.id), "validasi")).boleh, true);
  const a = role.aksesBawaan("Kepala Instalasi");
  await role.simpanAksesRole("Kepala Instalasi", { ...a, aksi: { ...a.aksi, validasi: false } }, "uji");
  assert.equal((await role.wewenang(String(sa.id), "validasi")).boleh, true);
  assert.equal((await role.wewenang(String(kepala.id), "validasi")).boleh, false);
});

test("tanda tangan ruangan: penanggung jawab unit itu; pengguna ruangan hanya selama belum ada penanggung jawab aktif", { skip: lewati }, async () => {
  const u = async (p: { id: number; peran: string }, unit: number) => ttd.bolehTtdPj({ id: String(p.id), peran: p.peran }, unit);
  const perawat = await akun("perawat.igd", { role: "Pengguna Ruangan", unitKerjaId: igd }), perawatOk = await akun("perawat.ok", { role: "Pengguna Ruangan", unitKerjaId: ok });
  const karu = await akun("karu.igd", { role: "Penanggung Jawab Ruangan", unitKerjaId: igd, wajibGantiSandi: true });
  const pemantau = await akun("pemantau", { role: "Pemantau" }), pelapor = await akun("pelapor", { role: "Pelapor", unitKerjaId: igd }), teknisi = await akun("teknisi", { peran: "Operator" });
  assert.equal(await u(perawat, igd), true);
  await prisma.pengguna.update({ where: { id: karu.id }, data: { wajibGantiSandi: false } });
  assert.equal(await u(perawat, igd), false);
  assert.equal(await u(karu, igd), true); assert.equal(await u(karu, ok), false);
  assert.equal(await u(perawatOk, ok), true); assert.equal(await u(perawatOk, igd), false);
  for (const p of [pemantau, pelapor, teknisi]) assert.equal(await u(p, igd), false, p.email);
});

test("sesi akun dosen selalu baca saja, apa pun tingkatannya", () => {
  for (const role of ["Dosen", "Dosen Tamu"]) for (const peran of ["Viewer", "Operator", "Admin"]) assert.equal(peranSesi({ peran, role }), "Dosen", `${role} ${peran}`);
  assert.equal(peranSesi({ peran: "Super Admin", role: "Dosen" }), "Super Admin");
  assert.equal(peranSesi({ peran: "Viewer", role: "Pemantau" }), "Viewer");
  assert.equal(peranSesi({ peran: "Operator", role: null }), "Operator");
});

test("hak dosen: penguji melihat jejak audit dan jawaban per kode, tamu hanya ringkasan", { skip: lewati }, async () => {
  const { bolehKuesioner, lihatPenelitian } = await import("../../src/lib/kuesioner");
  assert.equal(role.aksesBawaan("Dosen").menu["/imms/audit"], true);
  assert.equal(role.aksesBawaan("Dosen Tamu").menu["/imms/audit"], false); assert.equal(role.aksesBawaan("Dosen Tamu").menu["/imms/sinkron"], false);
  assert.equal(role.aksesBawaan("Dosen Tamu").menu["/imms/nilai-em"], true);
  assert.equal(lihatPenelitian("Dosen"), "penuh"); assert.equal(lihatPenelitian("Dosen Tamu"), "ringkas");
  for (const r of ["Pemantau", "Kepala Instalasi", null]) assert.equal(lihatPenelitian(r), null);
  for (const r of ["Dosen", "Dosen Tamu"]) assert.equal(bolehKuesioner("Dosen", r), false, "dosen bukan responden");
});

test("sesi akun dosen mati begitu akunnya dinonaktifkan atau perannya diganti", { skip: lewati }, async () => {
  const { sesiBacaBerlaku } = await import("../../src/lib/imms-sesi");
  const d = await akun("dosen.uji", { role: "Dosen" }), id = String(d.id);
  assert.equal(await sesiBacaBerlaku("Dosen", id), true);
  await prisma.pengguna.update({ where: { id: d.id }, data: { aktif: false } });
  assert.equal(await sesiBacaBerlaku("Dosen", id), false);
  await prisma.pengguna.update({ where: { id: d.id }, data: { aktif: true, role: "Pelapor" } });
  assert.equal(await sesiBacaBerlaku("Dosen", id), false);
  assert.equal(await sesiBacaBerlaku("Dosen", "dosen"), false, "Mode Dosen mati");
  assert.equal(await sesiBacaBerlaku("Viewer", "1"), true);
  // Akun petugas yang dijadikan dosen: sesi lamanya mati, jadi tidak ada sisa hak tulis sampai masuk ulang.
  await prisma.pengguna.update({ where: { id: d.id }, data: { peran: "Admin", role: null } });
  assert.equal(await sesiBacaBerlaku("Admin", id), true);
  await prisma.pengguna.update({ where: { id: d.id }, data: { role: "Dosen Tamu" } });
  assert.equal(await sesiBacaBerlaku("Admin", id), false);
});

test("akun Dosen Tamu tidak pernah tertahan di halaman ganti sandi", { skip: lewati }, async () => {
  const { wajibGantiSandi } = await import("../../src/lib/wajib-sandi");
  const tamu = await akun("tamu.uji", { role: "Dosen Tamu", wajibGantiSandi: true }), dosen = await akun("dosen.baru", { role: "Dosen", wajibGantiSandi: true });
  assert.equal(await wajibGantiSandi(String(tamu.id)), false);
  assert.equal(await wajibGantiSandi(String(dosen.id)), true);
});

test("dosen: nama akun petugas disamarkan", async () => {
  const { samarAkun } = await import("../../src/lib/imms-sesi");
  assert.equal(samarAkun({ user: { peran: "Dosen" } }, "petugas@contoh.id"), "pe•••");
  assert.equal(samarAkun({ user: { peran: "Admin" } }, "petugas@contoh.id"), "petugas@contoh.id");
  assert.equal(samarAkun({ user: { peran: "Dosen" } }, null), null);
});
