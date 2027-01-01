/**
 * Uji EMAS dengan basis data SQLite sementara: jadwal dari nilai EM, validasi, wewenang jabatan, indikator, dan
 * pemberitahuan laporan (gateway WhatsApp tiruan di komputer sendiri; tidak ada pesan sungguhan). Lewati: SIMGPS_SKIP_DB_TEST=1.
 */
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { createServer, type Server } from "node:http";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { hariKerja, lamaKegiatan } from "../../src/lib/hari-kerja";
import { hariWib } from "../../src/lib/imms-hitung";

const lewati = process.env.SIMGPS_SKIP_DB_TEST === "1";
const dir = mkdtempSync(join(tmpdir(), "emas-uji-"));
process.env.DATABASE_URL = `file:${join(dir, "uji.db")}`;
for (const k of ["SMTP_HOST", "SMTP_USER", "SMTP_PASS"]) delete process.env[k];

let prisma: typeof import("../../src/lib/prisma").prisma, imms: typeof import("../../src/lib/imms"), role: typeof import("../../src/lib/role"), notif: typeof import("../../src/lib/notif-laporan"), lapor: typeof import("../../src/lib/imms-laporan");
let gateway: Server, pesan: { target: string; message: string }[] = [], tolak = false, unitId = 0;
const HARI = 86_400_000;
const alatBaru = (kode: string, d: object = {}) => prisma.alat.create({ data: { kode, nama: `Alat ${kode}`, unitKerjaId: unitId, kategoriInventaris: "Alat Elektromedik Non Radiasi", ...d } });
const jadwal = async (alatId: number) => Object.fromEntries((await prisma.jadwalPreventif.findMany({ where: { alatId } })).map((j) => [j.jenisKegiatan, j]));

before(async () => {
  if (lewati) return;
  execSync("npx prisma migrate deploy", { stdio: "ignore", env: process.env });
  ({ prisma } = await import("../../src/lib/prisma"));
  imms = await import("../../src/lib/imms"); role = await import("../../src/lib/role"); notif = await import("../../src/lib/notif-laporan"); lapor = await import("../../src/lib/imms-laporan");
  unitId = (await prisma.unitKerja.create({ data: { nama: "UJI", urut: 1 } })).id;
  gateway = createServer((q, r) => { let b = ""; q.on("data", (c) => (b += c)); q.on("end", () => { if (!tolak) { const p = new URLSearchParams(b); pesan.push({ target: p.get("target")!, message: p.get("message")! }); } r.statusCode = tolak ? 500 : 200; r.end("{}"); }); });
  await new Promise<void>((s) => gateway.listen(0, "127.0.0.1", () => s()));
  process.env.WA_GATEWAY_URL = `http://127.0.0.1:${(gateway.address() as AddressInfo).port}/`; process.env.WA_GATEWAY_TOKEN = "uji";
});
after(async () => { if (!lewati) { await prisma.$disconnect(); gateway.close(); } rmSync(dir, { recursive: true, force: true }); });

test("nilai EM membuat dua jadwal terpisah dengan interval masing-masing", { skip: lewati }, async () => {
  const a = await alatBaru("EM-1", { emFungsi: 10, emRisiko: 5, emPemeliharaan: 3, emRiwayatAwal: 1 });
  const n = await imms.perbaruiEm(a.id, "Penilaian", "uji");
  assert.deepEqual([n!.total, n!.h, n!.interval, n!.intervalPm], [19, 1, 4, 12]);
  let j = await jadwal(a.id);
  assert.deepEqual([j.Inspeksi.intervalHari, j.Preventif.intervalHari], [122, 365]);
  assert.ok(j.Preventif.checklist && !j.Inspeksi.checklist);
  // validasi lalu interval berubah → validasi gugur hanya pada jadwal yang berubah
  await prisma.jadwalPreventif.updateMany({ where: { alatId: a.id }, data: { divalidasiOleh: "K", divalidasiPada: new Date() } });
  await prisma.alat.update({ where: { id: a.id }, data: { emPemeliharaan: 5 } }); // total 21, inspeksi tetap 4 bulan, PM 12 → 6
  await imms.perbaruiEm(a.id, "Penilaian", "uji");
  j = await jadwal(a.id);
  assert.ok(j.Inspeksi.divalidasiPada); assert.equal(j.Preventif.divalidasiPada, null); assert.equal(j.Preventif.intervalHari, 183);
  assert.equal(await prisma.riwayatEm.count({ where: { alatId: a.id } }), 2);
  await imms.perbaruiEm(a.id, "Hitung ulang", "uji"); // tanpa perubahan → tidak ada baris baru
  assert.equal(await prisma.riwayatEm.count({ where: { alatId: a.id } }), 2);
  await prisma.alat.update({ where: { id: a.id }, data: { emFungsi: 2, emRisiko: 1, emPemeliharaan: 1 } }); // EM < 12
  await imms.perbaruiEm(a.id, "Penilaian", "uji");
  j = await jadwal(a.id);
  assert.deepEqual([j.Inspeksi.aktif, j.Preventif.aktif], [false, false]);
});

test("jatuh tempo pertama mengikuti pelaksanaan terakhir jenis kegiatan yang sama", { skip: lewati }, async () => {
  const a = await alatBaru("EM-2", { emFungsi: 9, emRisiko: 3, emPemeliharaan: 4 });
  const selesai = new Date(Date.now() - 100 * HARI);
  await prisma.perintahKerja.create({ data: { nomor: "WO-EM2", alatId: a.id, jenis: "Preventif", deskripsi: "PM", status: "Selesai", tanggalSelesai: selesai } });
  await imms.perbaruiEm(a.id, "Penilaian", "uji");
  const j = await jadwal(a.id);
  // Hari kerja terakhir sebelum (atau tepat pada) selesai + 183 hari; tidak pernah melewati intervalnya.
  const sasaran = selesai.getTime() + 183 * HARI, pm = j.Preventif.berikutnya!;
  assert.ok(hariKerja(pm) && hariWib(pm) <= hariWib(new Date(sasaran)) && sasaran - pm.getTime() < 12 * HARI);
  assert.ok(hariKerja(j.Inspeksi.berikutnya!) && Math.abs(j.Inspeksi.berikutnya!.getTime() - Date.now() - 7 * HARI) < 9 * HARI);
});

test("banyak jadwal baru sekaligus disebar: hari kerja saja, maksimal 5 jam efektif sehari", { skip: lewati }, async () => {
  const id: number[] = [];
  for (let i = 0; i < 12; i++) { const a = await alatBaru(`SEBAR-${i}`, { emFungsi: 9, emRisiko: 5, emPemeliharaan: 4 }); id.push(a.id); await imms.perbaruiEm(a.id, "Penilaian", "uji"); }
  const semua = await prisma.jadwalPreventif.findMany({ where: { aktif: true, jenisKegiatan: { not: null } }, include: { alat: true } });
  assert.equal(semua.filter((x) => id.includes(x.alatId)).length, 24);
  const hari = new Map<number, number>();
  for (const x of semua) { assert.ok(hariKerja(x.berikutnya!)); const n = hariWib(x.berikutnya!); hari.set(n, (hari.get(n) ?? 0) + lamaKegiatan(x.alat.nama, x.alat.emPemeliharaan, x.jenisKegiatan === "Inspeksi")); }
  assert.ok(Math.max(...hari.values()) <= 5 + 1e-9);
  await prisma.jadwalPreventif.deleteMany({ where: { alatId: { in: id } } });
});

test("wewenang: jabatan terpisah; admin sistem hanya menggantikan selama jabatan kosong", { skip: lewati }, async () => {
  const buat = (email: string, peran: string, r: string | null) => prisma.pengguna.create({ data: { email, nama: email, sandiHash: "-", peran, role: r } });
  const sa = await buat("sa@uji", "Super Admin", null), ad = await buat("ad@uji", "Admin", null), tek = await buat("tek@uji", "Operator", null);
  assert.deepEqual(await role.wewenang(String(sa.id), "usulan"), { boleh: true, pengganti: true });
  assert.equal((await role.wewenang(String(ad.id), "usulan")).boleh, false);
  assert.equal((await role.wewenang(String(tek.id), "validasi")).boleh, false);
  const ka = await buat("ka@uji", "Operator", "Kepala Instalasi"), pim = await buat("pim@uji", "Operator", "Pimpinan");
  assert.deepEqual([(await role.wewenang(String(ka.id), "validasi")).boleh, (await role.wewenang(String(ka.id), "usulan")).boleh], [true, false]);
  assert.deepEqual([(await role.wewenang(String(pim.id), "validasi")).boleh, (await role.wewenang(String(pim.id), "usulan")).boleh], [false, true]);
  assert.equal((await role.wewenang(String(sa.id), "usulan")).boleh, false);
  assert.equal((await role.wewenang(undefined, "usulan")).boleh, false);
  await prisma.pengguna.update({ where: { id: pim.id }, data: { aktif: false } });
  assert.equal((await role.wewenang(String(sa.id), "usulan")).pengganti, true);
  await prisma.pengguna.update({ where: { id: pim.id }, data: { aktif: true } });
});

test("indikator & laporan: waktu tanggap dari laporan masuk, kepatuhan, tertunda, saringan unit, XLSX & PDF", { skip: lewati }, async () => {
  const lain = (await prisma.unitKerja.create({ data: { nama: "LAIN", urut: 2 } })).id;
  const a = await alatBaru("LAP-1"), b = await alatBaru("LAP-2", { unitKerjaId: lain });
  const d = (hari: number, jam = 8, menit = 0) => new Date(Date.UTC(2026, 2, hari, jam - 7, menit)); // Maret 2026 WIB
  const rusak = async (nomor: string, alatId: number, unitKerjaId: number, lapor: Date, wo: object | null) => {
    const p = await prisma.permintaanKerja.create({ data: { nomor: `WR-${nomor}`, alatId, unitKerjaId, namaAlat: "x", pelapor: "P", keluhan: "rusak", createdAt: lapor, dikabariPada: lapor, status: wo ? "Diproses" : "Ditolak" } });
    if (wo) await prisma.perintahKerja.create({ data: { nomor: `WO-${nomor}`, alatId, jenis: "Korektif", deskripsi: "x", permintaanId: p.id, ...wo } });
  };
  await rusak("L1", a.id, unitId, d(2), { createdAt: d(2, 12), analisisPada: d(2, 8, 10), tanggalMulai: d(2, 9), tanggalSelesai: d(2, 18), status: "Selesai" }); // tanggap 10 mnt, downtime 10 jam
  await rusak("L2", b.id, lain, d(31, 20), { createdAt: d(32, 9), analisisPada: d(31, 21), tanggalMulai: d(31, 21), tanggalSelesai: d(32, 8), status: "Selesai" }); // WO dibuat April, laporan Maret: tetap Maret; downtime Maret 4 jam
  await rusak("L3", a.id, unitId, d(5), null);
  await prisma.perintahKerja.createMany({ data: [
    { nomor: "WO-P1", alatId: a.id, jenis: "Preventif", deskripsi: "x", status: "Selesai", jatuhTempo: d(10), tanggalSelesai: d(10, 23), createdAt: d(3) },
    { nomor: "WO-P2", alatId: a.id, jenis: "Inspeksi", deskripsi: "x", status: "Selesai", jatuhTempo: d(10), tanggalSelesai: d(11), createdAt: d(3) },
    { nomor: "WO-P3", alatId: b.id, jenis: "Inspeksi", deskripsi: "x", status: "Terbuka", jatuhTempo: d(12), createdAt: d(3) },
    { nomor: "WO-P5", alatId: b.id, jenis: "Preventif", deskripsi: "riwayat tanpa jatuh tempo", status: "Selesai", tanggalSelesai: d(9), createdAt: d(9) },
    { nomor: "WO-P4", alatId: b.id, jenis: "Inspeksi", deskripsi: "x", status: "Batal", jatuhTempo: d(12), createdAt: d(3) },
  ] });
  await prisma.jadwalPreventif.create({ data: { alatId: b.id, nama: "IMMS: Pemeliharaan terencana", jenisKegiatan: "Preventif", intervalHari: 183, berikutnya: d(20) } });
  const L = await lapor.dataLaporan("2026-03"), k = L.k;
  assert.deepEqual([k.laporan, k.laporanDitolak, k.korektif, k.korektifSelesai, k.woSelesai, k.woTertunda], [3, 1, 2, 2, 5, 1]);
  assert.deepEqual([k.tanggap.cepat, k.tanggap.dinilai, k.tanggap.persen, k.tanggap.rataMenit], [1, 2, 50, 35]);
  assert.deepEqual([k.patuh.tepat, k.patuh.jatuh, k.kepatuhanPm, k.tanpaTempo], [1, 4, 25, 1]);
  assert.deepEqual(k.perAlat.map((x) => [x.alatId, x.jam]), [[a.id, 10], [b.id, 4]]);
  const U = await lapor.dataLaporan("2026-03", lain);
  assert.deepEqual([U.k.laporan, U.k.korektif, U.k.patuh.jatuh, U.rekap.map((r) => r[0]).join()], [1, 1, 2, "LAIN"]);
  assert.equal((await lapor.xlsxLaporan(L)).subarray(0, 2).toString(), "PK");
  assert.equal((await lapor.pdfLaporan(L)).subarray(0, 5).toString(), "%PDF-");
  // perintah kerja Maret yang belum selesai tetap tertunda di laporan April, tetapi tidak masuk penyebut kepatuhan April
  const Apr = await lapor.dataLaporan("2026-04");
  assert.deepEqual([Apr.k.woSelesai, Apr.k.woTertunda, Apr.k.tunggakan, Apr.k.patuh.jatuh], [0, 1, 1, 0]);
  assert.deepEqual([Apr.rekap.find((r) => r[0] === "LAIN")![1].tertunda, Apr.rekap.find((r) => r[0] === "LAIN")![1].inspeksi], [1, 0]);
  // selesai tepat waktu: perbaikan yang lewat batas dan belum selesai ikut membagi
  const mei = (hari: number) => new Date(Date.UTC(2026, 4, hari, 1));
  await rusak("L6", a.id, unitId, mei(4), { createdAt: mei(4), analisisPada: mei(4), tanggalMulai: mei(4), tanggalSelesai: mei(5), prioritas: "Darurat", status: "Selesai" });
  await rusak("L7", b.id, lain, mei(4), { createdAt: mei(4), prioritas: "Darurat", status: "Dikerjakan" });
  const Mei = await lapor.dataLaporan("2026-05");
  assert.deepEqual([k.tepatWaktu, Mei.k.tepatWaktu, Mei.k.rincian.tepat, Mei.k.rincian.tepatDinilai, Mei.k.rincian.lewatBelumSelesai], [100, 50, 1, 2, 1]);
  await prisma.perintahKerja.deleteMany({ where: { nomor: { in: ["WO-L6", "WO-L7"] } } });
  await prisma.permintaanKerja.deleteMany({ where: { nomor: { in: ["WR-L6", "WR-L7"] } } });
  const kosong = await lapor.dataLaporan("2020-01");
  assert.equal(kosong.k.tanggap.persen, null); assert.ok((await lapor.pdfLaporan(kosong)).length > 1000);
});

test("pemberitahuan laporan: darurat 24 jam, rutin menunggu jam 07.00, sekali saja, penerima yang tepat", { skip: lewati }, async () => {
  const tek = await prisma.pengguna.findUniqueOrThrow({ where: { email: "tek@uji" } }), pim = await prisma.pengguna.findUniqueOrThrow({ where: { email: "pim@uji" } });
  const farmasi = await prisma.pengguna.create({ data: { email: "f@uji", nama: "F", sandiHash: "-", peran: "Operator", role: "Farmasi" } });
  for (const [u, wa] of [[tek, "62811"], [pim, "62822"], [farmasi, "62833"]] as const) await prisma.pengaturan.create({ data: { kunci: `notif:${u.id}`, nilai: JSON.stringify({ email: true, wa }) } });
  const buat = (nomor: string, prioritas: string, createdAt: Date) => prisma.permintaanKerja.create({ data: { nomor, namaAlat: "Ventilator", unitKerjaId: unitId, pelapor: "Perawat", keluhan: "Tidak menyala", prioritas, createdAt } });
  const malam = new Date("2026-06-10T19:00:00Z"), pagi = new Date("2026-06-11T00:05:00Z"); // 02.00 & 07.05 WIB
  const darurat = await buat("WR-N1", "Darurat", malam), rutin = await buat("WR-N2", "Normal", malam);
  assert.equal(await notif.kabariLaporan(darurat.id, malam), true);
  assert.equal(await notif.kabariLaporan(rutin.id, malam), false);
  assert.deepEqual(pesan.map((p) => p.target), ["62811"]);
  assert.match(pesan[0].message, /WR-N1.*Ventilator[\s\S]*Darurat[\s\S]*Tidak menyala/);
  assert.equal(await notif.kabariLaporan(darurat.id, malam), false); // tidak dikirim ulang
  tolak = true; // gateway mati → tetap menunggu
  assert.equal(await notif.kabariLaporanTertunda(pagi), 0);
  tolak = false; pesan = [];
  assert.equal(await notif.kabariLaporanTertunda(pagi), 1);
  assert.equal(await notif.kabariLaporanTertunda(pagi), 0);
  assert.equal(pesan.length, 1); assert.match(pesan[0].message, /WR-N2/);
});
