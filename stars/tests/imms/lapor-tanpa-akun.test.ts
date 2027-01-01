/** Lapor tanpa akun: peran & pendamping wajib, nomor ruangan tidak bocor, dan pemilihan nomor per alat. Basis data sementara, data tiruan. */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bacaIdentitasPelapor, namaPelapor } from "../../src/lib/pelapor";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "emas-lapor-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`; process.env.UPLOAD_DIR = join(dir, "unggah");
for (const k of ["SMTP_HOST", "WA_GATEWAY_URL", "STARS_MODE", "IMMS_HOST"]) delete process.env[k];

let prisma: typeof import("../../src/lib/prisma").prisma, wa: typeof import("../../src/lib/wa-ruangan"), simpan: typeof import("../../src/lib/lapor-simpan"), rute: typeof import("../../src/app/api/lapor/wa/route"), Permintaan: typeof import("next/server").NextRequest;
let icu = 0, igd = 0, ruangA = 0, ruangB = 0, alatA = 0, alatB = 0, alatIgd = 0;
before(async () => {
  if (lewati) return;
  execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma")); wa = await import("../../src/lib/wa-ruangan"); simpan = await import("../../src/lib/lapor-simpan"); rute = await import("../../src/app/api/lapor/wa/route"); ({ NextRequest: Permintaan } = await import("next/server"));
  icu = (await prisma.unitKerja.create({ data: { nama: "ICU", urut: 1 } })).id; igd = (await prisma.unitKerja.create({ data: { nama: "IGD", urut: 2 } })).id;
  ruangA = (await prisma.ruangan.create({ data: { nama: "ICU A", unitKerjaId: icu } })).id; ruangB = (await prisma.ruangan.create({ data: { nama: "ICU B", unitKerjaId: icu } })).id;
  const alat = async (kode: string, unitKerjaId: number, ruanganId?: number) => (await prisma.alat.create({ data: { kode, nama: `Alat ${kode}`, unitKerjaId, ruanganId } })).id;
  alatA = await alat("A-1", icu, ruangA); alatB = await alat("B-1", icu, ruangB); alatIgd = await alat("G-1", igd);
});
after(async () => { if (!lewati) await prisma.$disconnect(); rmSync(dir, { recursive: true, force: true }); });
const akun = (email: string, d: object) => prisma.pengguna.create({ data: { email, nama: email, sandiHash: "!", role: "Kepala Ruangan", unitKerjaId: icu, ...d } });
const minta = (q: string) => rute.GET(new Permintaan(`https://emas.contoh.id/api/lapor/wa?${q}`, { headers: { host: "emas.contoh.id", "x-forwarded-proto": "https" } }));

test("peran wajib; selain petugas wajib punya pendamping", () => {
  const b = (peran: unknown, lain: unknown = "", pendamping: unknown = "") => bacaIdentitasPelapor({ peran, lain, pendamping });
  for (const x of [b(""), b(null), b("Direktur"), b("Pasien"), b("Lainnya", "", "Sari"), b("Lainnya", "Tamu"), b("Pengunjung", "", "   ")]) assert.ok("error" in x);
  assert.deepEqual(b("Pasien", "", " Sari  Dewi "), { peranPelapor: "Pasien", pendamping: "Sari Dewi" });
  assert.deepEqual(b("Petugas rumah sakit", "", "diabaikan"), { peranPelapor: "Petugas rumah sakit", pendamping: null });
  assert.deepEqual(b("Lainnya", "Tamu", "Sari"), { peranPelapor: "Lainnya: Tamu", pendamping: "Sari" });
  assert.equal(namaPelapor({ pelapor: "Budi", peranPelapor: "Lainnya: Tamu", pendamping: "Sari" }), "Budi (Tamu, didampingi Sari)");
  assert.equal(namaPelapor({ pelapor: "Budi" }), "Budi");
});

test("server menolak peran kosong, menyimpan yang lengkap, dan tetap menerima formulir STARS", { skip: lewati }, async () => {
  const kirim = (d: Record<string, string>) => { const fd = new FormData(); for (const [k, v] of Object.entries({ namaAlat: "Infus", pelapor: "Budi", keluhan: "Mati", ...d })) fd.set(k, v); return simpan.simpanLaporan(fd, "10.0.0.1"); };
  assert.deepEqual(await kirim({ peranPelapor: "" }), { error: "Sebutkan peran Anda.", status: 400 });
  assert.ok("error" in (await kirim({ peranPelapor: "Pasien" })));
  const baca = async (r: Awaited<ReturnType<typeof kirim>>) => { assert.ok("nomor" in r, JSON.stringify(r)); const { peranPelapor, pendamping } = (await prisma.permintaanKerja.findUnique({ where: { nomor: r.nomor } }))!; return [peranPelapor, pendamping]; };
  assert.deepEqual(await baca(await kirim({ peranPelapor: "Penunggu pasien", pendamping: "Sari" })), ["Penunggu pasien", "Sari"]);
  assert.deepEqual(await baca(await kirim({})), [null, null]);
});

test("bawaan mati: tidak ada nomor keluar walaupun kepala ruangan punya nomor", { skip: lewati }, async () => {
  await akun("kepala.unit", { telepon: "0811-1111-1111" });
  assert.equal((await wa.kontakAlat(alatA))!.nomor, null);
  const r = await minta(`alat=${alatA}`);
  assert.deepEqual(await r.json(), { aktif: false, ada: false, sebutan: "ruangan ICU", unit: "ICU" });
  assert.equal((await minta(`alat=${alatA}&buka=1`)).headers.get("location"), "https://emas.contoh.id/imms/lapor?alat=A-1");
  assert.equal((await minta("alat=9999")).status, 404);
});

test("nomor kepala: ruangan yang sama didahulukan; nonaktif, menunggu, telepon kabel, dan peran lain dilewati", { skip: lewati }, async () => {
  await wa.simpanWaRuangan({ sumber: "kepala", unit: {}, jaga: null }, null);
  await akun("kepala.b", { ruanganId: ruangB, telepon: "081222222222" });
  await akun("mati", { ruanganId: ruangA, telepon: "081333333333", aktif: false }); await akun("menunggu", { ruanganId: ruangA, telepon: "081444444444", menunggu: true });
  await akun("kabel", { ruanganId: ruangA, telepon: "0218888888" }); await akun("perawat", { ruanganId: ruangA, telepon: "081555555555", role: "Pengguna Ruangan" });
  await akun("kepala.igd", { unitKerjaId: igd });
  assert.equal((await wa.kontakAlat(alatA))!.nomor, "6281111111111");
  assert.equal((await wa.kontakAlat(alatB))!.nomor, "6281222222222");
  assert.equal((await wa.kontakAlat(alatIgd))!.nomor, null);
  const teks = await (await minta(`alat=${alatB}`)).text();
  assert.match(teks, /"ada":true/); assert.ok(!teks.includes("81222222222") && !teks.includes("kepala.b"), "nomor dan nama tidak ikut di JSON");
  const buka = await minta(`alat=${alatB}&buka=1`), u = new URL(buka.headers.get("location")!);
  assert.equal(buka.status, 302); assert.equal(u.origin + u.pathname, "https://wa.me/6281222222222");
  assert.match(u.searchParams.get("text")!, /Alat: Alat B-1 \(B-1\)\nRuangan: ICU, ICU B\n\nFormulir: https:\/\/emas\.contoh\.id\/imms\/lapor\?alat=B-1$/);
  const k = await wa.ringkasWaUnit();
  assert.deepEqual(k.map((x) => [x.nama, x.alat, x.kepala.some((y) => y.adaNomor)]), [["ICU", 2, true], ["IGD", 1, false]]);
});

test("nomor ruangan dan nomor jaga; isi pengaturan yang rusak dianggap mati", { skip: lewati }, async () => {
  await wa.simpanWaRuangan({ sumber: "ruangan", unit: { [igd]: "6281666666666" }, jaga: null }, null);
  assert.deepEqual([(await wa.kontakAlat(alatIgd))!.nomor, (await wa.kontakAlat(alatA))!.nomor], ["6281666666666", null]);
  await wa.simpanWaRuangan({ sumber: "jaga", unit: {}, jaga: "6281777777777" }, null);
  assert.equal((await wa.kontakAlat(alatA))!.nomor, "6281777777777");
  await prisma.pengaturan.update({ where: { kunci: "wa_ruangan" }, data: { nilai: "{rusak" } });
  assert.deepEqual(await wa.bacaWaRuangan(), { sumber: "mati", unit: {}, jaga: null });
});
