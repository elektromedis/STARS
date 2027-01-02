/** Uji profil pengguna: pemeriksa isian, status harian (WIB), foto, penanggung jawab, dan migrasi yang tidak mengubah data lama. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { hariWib, inisial, kodeStatus, skemaProfil, statusBerlaku } from "../../src/lib/profil";
import { angkaNip, ketNip } from "../../src/lib/nip";
import { laporanKerusakanPdf } from "../../src/lib/pdf-wr";
import { saring } from "../../src/lib/saring";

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
  for (const d of [{ telepon: "abc" }, { telepon: "12" }, { nip: "12a45" }, { nip: "1".repeat(26) }, { pangkat: "Jenderal" }, { noStr: "<b>1</b>" }, { noSip: "1".repeat(81) }]) assert.equal(isi(d).success, false, JSON.stringify(d));
});
test("panjang NIP mengikuti pangkat: PNS/PPPK 18, BLUD 25, non-ASN lain 5 sampai 25", () => {
  const BLUD = "Pegawai BLUD / non-ASN", n = (k: number) => "1".repeat(k), pesan = (d: object) => isi(d).error?.issues.map((i) => [i.path[0], i.message]);
  assert.equal(isi({ nip: "99999999 19900101 202001 001", pangkat: BLUD }).data?.nip, "9999999919900101202001001");
  for (const pangkat of ["Penata Muda (III/a)", "PPPK Golongan IX"]) {
    assert.equal(isi({ nip: n(18), pangkat }).success, true);
    for (const k of [10, 17, 19, 25]) assert.deepEqual(pesan({ nip: n(k), pangkat }), [["nip", `NIP PNS dan PPPK harus 18 angka. Yang diisi ${k} angka.`]]);
  }
  for (const pangkat of [BLUD, ""]) { // pangkat belum dipilih: panjang mana pun yang mungkin sah diterima
    for (const k of [5, 10, 18, 25]) assert.equal(isi({ nip: n(k), pangkat }).success, true, `${pangkat} ${k}`);
    assert.deepEqual(pesan({ nip: n(26), pangkat }), [["nip", "NIP paling banyak 25 angka. Yang diisi 26 angka."]]);
    assert.deepEqual(pesan({ nip: n(4), pangkat }), [["nip", "NIP paling sedikit 5 angka. Yang diisi 4 angka."]]);
  }
  assert.equal(isi({ nip: "", pangkat: "Penata Muda (III/a)" }).success, true);
  assert.match(ketNip(BLUD), /25 angka/); assert.equal(ketNip("PPPK Golongan IX"), "PNS dan PPPK: 18 angka."); assert.match(ketNip(""), /18 angka.*25 angka/);
});
test("NIP 25 angka utuh di tanda tangan dan dikenali penyaring data pribadi", () => {
  assert.equal(angkaNip("9999 9999.19900101-202001 001"), "9999999919900101202001001"); assert.equal(angkaNip(null), "");
  for (const k of [15, 18, 25]) assert.equal(saring(`NIP ${"1".repeat(k)}.`), "NIP [nomor identitas disaring].");
  assert.equal(saring("harga 12500000"), "harga 12500000");
});
test("PDF laporan memuat NIP 25 angka utuh, juga di samping nama dan jabatan yang panjang", () => {
  const nip = "9999999919900101202001001", t = (jabatan: string) => ({ nama: "Nama Uji yang Cukup Panjang Sekali, S.Tr.Kes", jabatan, waktu: new Date("2027-01-03T03:00:00Z"), url: "https://contoh.test/v", token: "x".repeat(22) });
  const pdf = laporanKerusakanPdf({ nomor: "WR-UJI", createdAt: new Date("2027-01-03T02:00:00Z"), status: "Selesai", prioritas: "Normal", namaAlat: "Alat Uji", keluhan: "uji", pelapor: "Pelapor Uji",
    ttd: { pelaporCoret: null, pelapor: null, teknisi: t(`Teknisi Elektromedis · NIP ${nip}`), penanggungJawab: t(`Kepala Ruangan Instalasi Gawat Darurat · NIP ${nip}`) } }).toString("latin1");
  assert.equal(pdf.split(`NIP ${nip}`).length - 1, 2);
});
test("gaya merek di kepala tidak memakai nama kelas halaman Masuk (gaya halaman itu tetap terpasang setelah masuk)", () => {
  const kelas = (f: string) => new Set(readFileSync(join(process.cwd(), "src/components/imms", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").match(/\.[a-z][\w-]*/g));
  const masuk = kelas("masuk/masuk.css");
  assert.ok(masuk.has(".mk")); assert.deepEqual([...kelas("merek.css")].filter((k) => masuk.has(k) && ![".imms", ".dark"].includes(k)), []);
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
