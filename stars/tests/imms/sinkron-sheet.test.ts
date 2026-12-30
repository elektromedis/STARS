/** Uji sinkron Google Sheets (F02 & F08) dengan sheet tiruan dan basis data SQLite sementara. Tidak menghubungi Google. */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import bcrypt from "bcryptjs";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "emas-sheet-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;
process.env.AUTH_SECRET = "rahasia-uji";
delete process.env.EM_SHEET_TIMPA_SAMPAI;

let prisma: typeof import("../../src/lib/prisma").prisma, em: typeof import("../../src/lib/sinkron-em-sheet"), org: typeof import("../../src/lib/sinkron-pengguna-sheet"), gs: typeof import("../../src/lib/google-sheet");
let unitId = 0;
const TAUTAN = `https://docs.google.com/spreadsheets/d/${"x".repeat(30)}/edit`;

before(async () => {
  if (!lewati) execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma"));
  em = await import("../../src/lib/sinkron-em-sheet"); org = await import("../../src/lib/sinkron-pengguna-sheet"); gs = await import("../../src/lib/google-sheet");
  if (lewati) return;
  unitId = (await prisma.unitKerja.create({ data: { nama: "ICU", urut: 1 } })).id;
  await prisma.pengaturan.createMany({ data: [{ kunci: em.KUNCI_EM_SHEET, nilai: TAUTAN }, { kunci: org.KUNCI_PENGGUNA_SHEET, nilai: TAUTAN }] });
});
after(async () => { await prisma.$disconnect(); rmSync(dir, { recursive: true, force: true }); });

const JUDUL_EM = ["No", "Jenis alat", "Unit", "Keyakinan", "F", "A", "M", "H", "Koreksi F", "Koreksi A", "Koreksi M", "Nilai EM", "Inspeksi", "Pemeliharaan", "Alasan", "Keputusan", "Catatan", "Paraf"];
const brs = (nama: string, unit: string, fam: string[], kor: string[], putusan: string) => ["1", nama, unit, "", ...fam, "0", ...kor, "", "", "", "", putusan, "", ""];
const lembar = (...b: string[][]) => [["LEMBAR VALIDASI"], ["Petunjuk"], JUDUL_EM, ...b];

test("lembar EM: hanya Ubah berkoreksi yang dipakai; skor salah, tanpa koreksi, dan nama ganda dilewati", () => {
  const r = em.bacaLembarEm(lembar(
    brs("Tensimeter", "2", ["6", "3", "3"], ["", "", "2"], "Ubah"), brs("Doppler", "1", ["6", "3", "3"], ["", "", ""], "Setuju"), brs("Autoclave", "1", ["2", "4", "5"], ["8", "", ""], ""),
    brs("EKG", "1", ["6", "3", "3"], ["11", "", ""], "Ubah"), brs("USG", "1", ["6", "3", "3"], ["", "", ""], "Ubah"), brs("Pompa", "1", ["6", "3", "3"], ["7", "", ""], "Ubah"), brs("pompa", "1", ["6", "3", "3"], ["8", "", ""], "Ubah")));
  assert.deepEqual(r.koreksi, [{ nama: "Tensimeter", unit: 2, dasar: { f: 6, a: 3, m: 3 }, f: null, a: null, m: 2 }]);
  assert.deepEqual([r.setuju, r.kosong, r.peringatan.length], [1, 1, 4]);
  assert.throws(() => em.bacaLembarEm([["No", "Jenis alat"]]), /Baris judul/);
});

test("izin menimpa berakhir pada tanggalnya (WIB) dan mati bila kosong atau salah tulis", () => {
  assert.equal(em.bolehTimpa(new Date("2027-01-31T16:59:00Z"), "2027-01-31"), true);
  assert.equal(em.bolehTimpa(new Date("2027-01-31T17:00:00Z"), "2027-01-31"), false);
  assert.equal(em.bolehTimpa(new Date(), ""), false); assert.equal(em.bolehTimpa(new Date(), "nanti"), false);
});

test("sinkron EM: validasi terkunci tanpa izin; dengan izin ditimpa, riwayat lama tetap ada, hasil belum divalidasi", { skip: lewati }, async () => {
  const { perbaruiEm } = await import("../../src/lib/imms");
  const a = await prisma.alat.create({ data: { kode: "S-1", nama: "Tensimeter", unitKerjaId: unitId, emFungsi: 6, emRisiko: 3, emPemeliharaan: 3, emRiwayatAwal: 0 } });
  await perbaruiEm(a.id, "Penilaian", "uji");
  await prisma.riwayatEm.updateMany({ where: { alatId: a.id }, data: { divalidasiOleh: "Kepala", divalidasiPada: new Date() } });
  const ambil = async () => lembar(brs("Tensimeter", "7", ["6", "3", "3"], ["", "", "4"], "Ubah"));
  const kunci = await em.rencanaEm(ambil);
  assert.equal(kunci.ubah.length, 0); assert.ok(kunci.peringatan.some((p) => p.includes("tidak ditimpa"))); assert.ok(kunci.peringatan.some((p) => p.includes("7 unit")));
  process.env.EM_SHEET_TIMPA_SAMPAI = "2999-12-31";
  const r = await em.rencanaEm(ambil);
  assert.deepEqual([r.ubah.length, r.ubah[0].tervalidasi], [1, true]);
  await assert.rejects(em.terapkanEm("uji", "0".repeat(64), ambil), /berubah sejak pratinjau/);
  assert.equal(await em.terapkanEm("uji", r.sidik, ambil), 1);
  const riw = await prisma.riwayatEm.findMany({ where: { alatId: a.id }, orderBy: { id: "asc" } });
  assert.deepEqual(riw.map((x) => [x.pemeliharaan, x.divalidasiOleh, x.sebab]), [[3, "Kepala", "Penilaian"], [4, null, em.SEBAB_SHEET]]);
  assert.equal(await em.terapkanEm(null, null, ambil), 0); // ulang: tidak ada perubahan
  delete process.env.EM_SHEET_TIMPA_SAMPAI;
});

test("sinkron EM: skor tanpa koreksi mengikuti EMAS, bukan angka lama di sheet", { skip: lewati }, async () => {
  const a = await prisma.alat.create({ data: { kode: "S-2", nama: "Nebulizer", unitKerjaId: unitId, emFungsi: 8, emRisiko: 4, emPemeliharaan: 3 } });
  const b = await prisma.alat.create({ data: { kode: "S-3", nama: "Suction", unitKerjaId: unitId } });
  const c = await prisma.alat.create({ data: { kode: "S-4", nama: "Lampu", unitKerjaId: unitId } });
  const r = await em.rencanaEm(async () => lembar(brs("Nebulizer", "1", ["6", "3", "3"], ["", "", "2"], "Ubah"), brs("Suction", "1", ["6", "3", "3"], ["", "", "2"], "Ubah"), brs("Lampu", "1", ["", "", ""], ["", "", "2"], "Ubah")));
  assert.deepEqual(r.ubah.map((u) => [u.kode, u.f, u.a, u.m]), [["S-2", 8, 4, 2], ["S-3", 6, 3, 2]]);
  assert.ok(r.peringatan.some((p) => p.includes("S-4") && p.includes("belum lengkap")));
  await prisma.alat.deleteMany({ where: { id: { in: [a.id, b.id, c.id] } } });
});

test("sinkron EM: penerapan yang terputus diulang sampai riwayat dan jadwal lengkap", { skip: lewati }, async () => {
  const a = await prisma.alat.create({ data: { kode: "S-5", nama: "Infus", unitKerjaId: unitId, emFungsi: 6, emRisiko: 3, emPemeliharaan: 3 } });
  const ambil = async () => lembar(brs("Infus", "1", ["6", "3", "3"], ["9", "5", "5"], "Ubah"));
  // Gagal saat menyusun jadwal, yaitu sesudah skor dan riwayat ditulis.
  await prisma.$executeRawUnsafe(`CREATE TRIGGER uji_gagal BEFORE INSERT ON "JadwalPreventif" BEGIN SELECT RAISE(ABORT, 'uji'); END`);
  try { await assert.rejects(em.terapkanEm("uji", (await em.rencanaEm(ambil)).sidik, ambil)); } finally { await prisma.$executeRawUnsafe("DROP TRIGGER uji_gagal"); }
  const skor = () => prisma.alat.findUniqueOrThrow({ where: { id: a.id }, select: { emFungsi: true, emRisiko: true, emPemeliharaan: true } });
  assert.deepEqual(await skor(), { emFungsi: 6, emRisiko: 3, emPemeliharaan: 3 });
  assert.equal(await prisma.riwayatEm.count({ where: { alatId: a.id } }), 0); // riwayat 9/5/5 yang tidak sesuai skor alat ikut dihapus
  assert.equal(await em.terapkanEm("uji", (await em.rencanaEm(ambil)).sidik, ambil), 1);
  assert.deepEqual(await skor(), { emFungsi: 9, emRisiko: 5, emPemeliharaan: 5 });
  assert.equal(await prisma.riwayatEm.count({ where: { alatId: a.id } }), 1); assert.equal(await prisma.jadwalPreventif.count({ where: { alatId: a.id, aktif: true } }), 2);
  assert.equal((await em.rencanaEm(ambil)).ubah.length, 0);
  // Server mati tepat sesudah skor ditulis: skor sudah baru, riwayat belum ada.
  await prisma.riwayatEm.deleteMany({ where: { alatId: a.id } });
  assert.equal((await em.rencanaEm(ambil)).ubah.length, 1); assert.equal(await em.terapkanEm(null, null, ambil), 1);
  assert.equal(await prisma.riwayatEm.count({ where: { alatId: a.id } }), 1);
});

test("sinkron EM: kunci di database menolak sinkron kedua; kunci basi (server mati) dilepas", { skip: lewati }, async () => {
  const ambil = async () => lembar();
  // Kunci dipegang proses lain (bundel lain atau jadwal malam) → ditolak, dan kunci milik proses itu tidak dilepas.
  await prisma.pengaturan.create({ data: { kunci: "em_sheet_berjalan", nilai: "x" } });
  await assert.rejects(em.terapkanEm(null, null, ambil), /sedang berjalan/);
  assert.equal(await prisma.pengaturan.count({ where: { kunci: "em_sheet_berjalan" } }), 1);
  await prisma.pengaturan.delete({ where: { kunci: "em_sheet_berjalan" } });
  assert.equal(await em.terapkanEm(null, null, ambil), 0);
  assert.equal(await prisma.pengaturan.count({ where: { kunci: "em_sheet_berjalan" } }), 0); // dilepas sesudah selesai
  await prisma.pengaturan.create({ data: { kunci: "em_sheet_berjalan", nilai: "x", updatedAt: new Date(Date.now() - 31 * 60_000) } });
  assert.equal(await em.terapkanEm(null, null, ambil), 0);
});

const JUDUL_ORG = ["Nama", "Jabatan", "Unit kerja", "Peran", "Ruangan di EMAS", "Nama pengguna", "Catatan", "Sandi"];
const sumber = (terbuka: boolean, ...b: string[][]) => ({ ambil: async () => [JUDUL_ORG, ...b], terbuka: async () => terbuka });

test("sinkron pengguna: sheet yang terbuka lewat link ditolak", { skip: lewati }, async () => {
  await assert.rejects(org.rencanaPengguna(sumber(true, ["Uji Satu", "", "ICU", "Pengguna Ruangan", "", "uji.satu", "", "sandi-uji-1"])), /terbuka/);
});

test("sinkron pengguna: sandi menjadi hash, tidak muncul di pratinjau atau audit; akun dan peran admin tidak tersentuh", { skip: lewati }, async () => {
  await prisma.pengguna.create({ data: { email: "bos", nama: "Bos", sandiHash: "-", peran: "Super Admin" } });
  const s = sumber(false,
    ["Uji Satu", "Perawat", "ICU", "Pengguna Ruangan", "", "uji.satu", "", "sandi-uji-1"], ["Palsu", "", "ICU", "Pengguna Ruangan", "", "bos", "", "sandi-uji-2"],
    ["Naik", "", "Semua unit", "Super Administrator", "", "uji.naik", "", "sandi-uji-3"], ["Lama", "", "ICU", "Pimpinan", "", "uji.lama", "(tetap akun lama)", "sandi-uji-4"],
    ["Pendek", "", "ICU", "Pimpinan", "", "uji.pendek", "", "abc"], ["Tanpa Unit", "", "", "Pimpinan", "", "uji.unit", "", "sandi-uji-5"]);
  const r = await org.rencanaPengguna(s);
  assert.deepEqual(r.ubah.map((u) => u.pengguna), ["uji.satu"]); assert.equal(r.dilewati, 1); assert.equal(r.peringatan.length, 4);
  assert.ok(!JSON.stringify(r).includes("sandi-uji"));
  await assert.rejects(org.terapkanPengguna("sa", "0".repeat(64), null, s), /berubah sejak pratinjau/);
  assert.deepEqual(await org.terapkanPengguna("sa", r.sidik, null, s), { dibuat: 1, diubah: 0 });
  const u = await prisma.pengguna.findUniqueOrThrow({ where: { email: "uji.satu" } });
  assert.ok(await bcrypt.compare("sandi-uji-1", u.sandiHash)); assert.deepEqual([u.peran, u.role, u.unitKerjaId], ["Viewer", "Pengguna Ruangan", unitId]);
  assert.equal((await prisma.pengguna.findUniqueOrThrow({ where: { email: "bos" } })).nama, "Bos");
  assert.ok(!JSON.stringify(await prisma.auditLog.findMany()).includes("sandi-uji"));
  assert.equal((await org.rencanaPengguna(s)).ubah.length, 0); // sandi sama → tidak diganti lagi
});

test("sinkron pengguna: peran Tidak Aktif mematikan akun, peran lain menghidupkannya lagi; akun yang dimatikan di CMS tetap mati", { skip: lewati }, async () => {
  await prisma.pengguna.create({ data: { email: "uji.cms", nama: "Dimatikan CMS", sandiHash: "-", peran: "Viewer", role: "Pengguna Ruangan", unitKerjaId: unitId, aktif: false } });
  const baris = (peran: string) => sumber(false, ["Uji Dua", "", "ICU", peran, "", "uji.dua", "", ""], ["Dimatikan CMS", "", "ICU", "Pimpinan", "", "uji.cms", "", ""]);
  const terapkan = async (peran: string) => { const r = await org.rencanaPengguna(baris(peran)); await org.terapkanPengguna("sa", r.sidik, null, baris(peran)); return r; };
  const akun = (email: string) => prisma.pengguna.findUniqueOrThrow({ where: { email } });
  await terapkan("Pengguna Ruangan");
  assert.equal((await akun("uji.dua")).aktif, true); assert.equal((await akun("uji.cms")).aktif, false);
  assert.ok((await terapkan("Pengguna Tidak Aktif")).ubah[0].perubahan.includes("dinonaktifkan"));
  assert.equal((await akun("uji.dua")).aktif, false);
  await prisma.pengguna.update({ where: { email: "uji.dua" }, data: { gagalLogin: 5, terkunciSampai: new Date(Date.now() + 3_600_000) } });
  assert.ok((await terapkan("Pengguna Ruangan")).ubah[0].perubahan.includes("diaktifkan kembali"));
  const u = await akun("uji.dua");
  assert.deepEqual([u.aktif, u.gagalLogin, u.terkunciSampai], [true, 0, null]); assert.equal((await akun("uji.cms")).aktif, false);
});

test("pembaca sheet meminta nilai asli sel, bukan tampilannya", async () => {
  const asli = globalThis.fetch, cred = process.env.GOOGLE_SHEETS_SYNC_CREDENTIALS, url: string[] = [];
  const { generateKeyPairSync } = await import("node:crypto");
  process.env.GOOGLE_SHEETS_SYNC_CREDENTIALS = JSON.stringify({ client_email: "uji@x.iam.gserviceaccount.com", private_key: generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs8", format: "pem" }) });
  globalThis.fetch = async (u) => { url.push(String(u)); return String(u).includes("oauth2") ? Response.json({ access_token: "t" }) : Response.json({ values: [["Sandi"], [12345678]] }); };
  try { assert.deepEqual(await gs.ambilNilai("id", "Orang!A1:Z1000"), [["Sandi"], ["12345678"]]); } finally {
    globalThis.fetch = asli; if (cred === undefined) delete process.env.GOOGLE_SHEETS_SYNC_CREDENTIALS; else process.env.GOOGLE_SHEETS_SYNC_CREDENTIALS = cred;
  }
  assert.match(url[1], /valueRenderOption=UNFORMATTED_VALUE/);
});

test("pemeriksa izin sheet: halaman masuk = privat, unduhan = terbuka, selain itu dibatalkan", async () => {
  const asli = globalThis.fetch, balas = (status: number, location?: string) => { globalThis.fetch = async () => new Response(null, { status, headers: location ? { location } : {} }); };
  try {
    balas(307, "https://accounts.google.com/ServiceLogin"); assert.equal(await gs.terbukaUmum("x"), false);
    balas(401); assert.equal(await gs.terbukaUmum("x"), false);
    balas(307, "https://doc-00-sheets.googleusercontent.com/export/a"); assert.equal(await gs.terbukaUmum("x"), true);
    balas(200); assert.equal(await gs.terbukaUmum("x"), true);
    balas(500); await assert.rejects(gs.terbukaUmum("x"));
  } finally { globalThis.fetch = asli; }
});
