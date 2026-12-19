/** Unit test integrasi SIMGPS (node:test lewat tsx): npm test */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { normBarcode, normRuangan, parseSimgpsDate, petaKondisi, petaLaik, selesai } from "../../src/lib/integrations/simgps/normalize";
import { ALLOWLIST_GET, bacaFormLogin, cekIzin, sesiHabis, SimgpsClient, SimgpsDilarang, SimgpsLoginGagal } from "../../src/lib/integrations/simgps/client";
import { KlienFixture } from "../../src/lib/integrations/simgps/client-fixture";
import { Pencocok, rencanaField } from "../../src/lib/integrations/simgps/matcher";
import { parseInventori } from "../../src/lib/integrations/simgps/sources/inventory";
import { parseRekap } from "../../src/lib/integrations/simgps/sources/rekap";
import { parseKalibrasi } from "../../src/lib/integrations/simgps/sources/calibration";
import { parseJadwal } from "../../src/lib/integrations/simgps/sources/schedule";
import { parseKerja } from "../../src/lib/integrations/simgps/sources/kerja";
import { parseBebas } from "../../src/lib/integrations/simgps/sources/umum-html";
import { KolomHilang } from "../../src/lib/integrations/simgps/tabel";
import { cocokCron, cronValid } from "../../src/lib/integrations/simgps/jadwal";
import * as XLSX from "xlsx";

const FX = join(process.cwd(), "tests/fixtures/simgps");
const fx = (n: string) => readFileSync(join(FX, n));
const iso = (d: Date | null) => d?.toISOString() ?? null;

test("parseSimgpsDate: semua format → jam dinding WIB", () => {
  assert.equal(iso(parseSimgpsDate("2024-05-22")), "2024-05-21T17:00:00.000Z");
  assert.equal(iso(parseSimgpsDate("2024-05-22 13:45:10")), "2024-05-22T06:45:10.000Z");
  assert.equal(iso(parseSimgpsDate("Dec 23, 2022")), "2022-12-22T17:00:00.000Z");
  assert.equal(iso(parseSimgpsDate("23 Des 2022")), "2022-12-22T17:00:00.000Z");
  assert.equal(iso(parseSimgpsDate("22/05/2024")), "2024-05-21T17:00:00.000Z");
  assert.equal(iso(parseSimgpsDate(45434)), "2024-05-21T17:00:00.000Z"); // serial Excel 2024-05-22
  assert.equal(iso(parseSimgpsDate("45434")), "2024-05-21T17:00:00.000Z");
  assert.equal(iso(parseSimgpsDate("2024-05-22T10:00:00Z")), "2024-05-22T10:00:00.000Z");
  for (const x of [null, "", "-", "0000-00-00", "2024-02-31", "besok", 0]) assert.equal(parseSimgpsDate(x), null, String(x));
});

test("normalisasi barcode, ruangan, kondisi, hasil", () => {
  assert.equal(normBarcode("0921 07942007"), "092107942007");
  assert.equal(normBarcode("0921600265"), "0921600265");
  assert.equal(normBarcode(" uji-sg/001 "), "UJISG001");
  assert.equal(normBarcode("  "), null);
  assert.equal(normRuangan("HCU-ICU GUDANG ALAT LT 3"), "HCU-ICU GUDANG ALAT");
  assert.equal(normRuangan("Workshop  Elektromedik"), "WORKSHOP ELEKTROMEDIK");
  assert.equal(petaKondisi("Baik"), "Baik");
  assert.equal(petaKondisi("Rusak Berat"), "Rusak Berat");
  assert.equal(petaKondisi("rusak ringan"), "Rusak Ringan");
  assert.equal(petaKondisi("Kondisi Aneh"), null);
  assert.equal(petaLaik("Laik Pakai"), true);
  assert.equal(petaLaik("Tidak Laik"), false);
  assert.equal(petaLaik(""), null);
});

test("parser INVENTORY: kolom dicocokkan dari judul, sel kosong aman", () => {
  const p = parseInventori(fx("inventory.xlsx"));
  assert.equal(p.galat.length, 0);
  assert.equal(p.baris.length, 4);
  const a = p.baris[0];
  assert.equal(a.id, "101"); assert.equal(a.barcodeRaw, "UJI SG 001"); assert.equal(a.barcodeNorm, "UJISG001");
  assert.equal(iso(a.tglExpiredKalibrasi), "2026-03-09T17:00:00.000Z");
  assert.equal(p.baris[1].tglExpiredKalibrasi?.toISOString(), "2026-12-22T17:00:00.000Z");
  assert.equal(p.baris[3].serial, null);
});

test("parser: urutan kolom berbeda tetap terbaca; kolom wajib hilang → KolomHilang", () => {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Ruangan", "Nama Alat", "Barcode", "ID"], ["ICU", "Alat", "1 2", 7]]), "S");
  const p = parseInventori(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
  assert.equal(p.baris[0].id, "7"); assert.equal(p.baris[0].ruangan, "ICU"); assert.equal(p.baris[0].barcodeNorm, "12");
  const wb2 = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb2, XLSX.utils.aoa_to_sheet([["ID", "Nama Alat"], [1, "x"]]), "S");
  assert.throws(() => parseInventori(XLSX.write(wb2, { type: "buffer", bookType: "xlsx" })), (e: unknown) => e instanceof KolomHilang && /Barcode/.test((e as Error).message));
});

test("parser REKAP (2 sheet), CALIBRATION_RAW, SCHEDULE", () => {
  const r = parseRekap(fx("rekap.xlsx"));
  assert.equal(r.baris.length, 2);
  assert.equal(r.baris[1].harga, 25000000);
  assert.equal(r.baris[0].kodeAspak, "20902005");
  const k = parseKalibrasi(fx("calibration-raw.xlsx"));
  assert.equal(k.baris.length, 3); assert.equal(k.baris[0].inventoryId, "101");
  const j = parseJadwal(fx("schedule.xlsx"));
  assert.equal(j.baris.length, 2); assert.match(j.baris[0].id, /^UJISG001\|KALIBRASI\|2026-03-01$/);
});

test("parser HTML: preventive (deskripsi multi-baris), complain & condition (judul dibaca sendiri)", () => {
  const m = parseKerja(fx("maintenance.html"), "PREVENTIVE", "table#maintenance");
  assert.equal(m.baris.length, 2);
  assert.equal(m.baris[0].deskripsi, "Bersihkan unit\nCek alarm oklusi");
  assert.equal(m.baris[0].barcodeNorm, "UJISG001");
  const c = parseBebas(fx("complain.html"), "COMPLAIN", "table#device");
  assert.equal(c.baris.length, 1); assert.equal(c.baris[0].ringkas, "Alarm berbunyi terus"); assert.equal(c.baris[0].id.length, 20);
  const k = parseBebas(fx("condition.html"), "CONDITION", "table#record");
  assert.equal(k.baris[0].id, "77"); assert.equal(k.baris[0].status, "Rusak Ringan");
  assert.throws(() => parseKerja(Buffer.from("<table id='lain'></table>"), "PREVENTIVE", "table#maintenance"), KolomHilang);
});

test("parser HTML: format asli /complain (tanpa barcode) & /condition (id inventory)", () => {
  const html = (id: string, th: string[], td: string[]) => Buffer.from(`<table id="${id}"><thead><tr>${th.map((x) => `<th>${x}</th>`).join("")}</tr></thead><tbody><tr>${td.map((x) => `<td>${x}</td>`).join("")}</tr></tbody></table>`);
  const c = parseBebas(html("device", ["Id", "User", "Ruangan", "Tanggal Tiket", "Status", "Durasi Respon", "Nama Alat", "Status Respon", "No. HP Pelapor", "No. HP Teknisi", "Action"],
    ["9", "Perawat Uji", "GIZI LT 1", "2024-10-22", "", "0 hari, 2 jam", "Timbangan Uji", "Replied", "0812000000", "-", ""]), "COMPLAIN", "table#device").baris[0];
  assert.equal(c.id, "9"); assert.equal(c.barcodeNorm, null); assert.equal(c.ruangan, "GIZI LT 1"); assert.equal(c.nama, "Timbangan Uji");
  assert.equal(c.status, "Replied"); // kolom Status kosong → Status Respon
  assert.equal(c.ringkas, "Pelapor: Perawat Uji · Ruangan: GIZI LT 1 · Durasi respon: 0 hari, 2 jam");
  assert.doesNotMatch(c.ringkas ?? "", /0812/); // nomor HP tidak ikut ringkasan
  const k = parseBebas(html("record", ["Id Inventory", "Barcode", "Nama Alat", "Tanggal Kejadian", "Status Alat", "Lembar Kerja"],
    ["104", "0921 UJI-23-0005", "DR Mobile Uji", "2024-07-08", "Baik", "1732244576_LK.pdf"]), "CONDITION", "table#record").baris[0];
  assert.equal(k.inventoryId, "104"); assert.equal(k.barcodeNorm, "0921UJI230005"); assert.equal(k.status, "Baik");
  assert.equal(k.ringkas, "Lembar kerja: 1732244576_LK.pdf");
});

test("matcher: 4 jalur + kandidat ganda", () => {
  const alat = [
    { id: 1, kode: "UJI-SG-001", merek: "MerkA", nomorSeri: "SN-A-001" },
    { id: 2, kode: "STARS-002", merek: "merk b", nomorSeri: "sn b 002" },
    { id: 3, kode: "X-3", merek: "MerkZ", nomorSeri: "DUP" }, { id: 4, kode: "X-4", merek: "MerkZ", nomorSeri: "DUP" },
    { id: 5, kode: "X-5", merek: "M", nomorSeri: "S" },
  ];
  const tautan = new Map([["900", { simgpsInventoryId: "900", alatId: 5, matchStatus: "MATCHED", matchMethod: "MANUAL" }]]);
  const p = new Pencocok(alat, tautan);
  assert.deepEqual(p.cocokkan({ id: "900", barcodeNorm: "APAPUN", serial: null, merk: null }), { alatId: 5, matchMethod: "MANUAL", matchStatus: "MATCHED" });
  assert.equal(p.cocokkan({ id: "1", barcodeNorm: "UJISG001", serial: null, merk: null }).matchMethod, "BARCODE");
  assert.equal(p.cocokkan({ id: "2", barcodeNorm: "0000", serial: "SN-B-002", merk: "MERKB" }).matchMethod, "SERIAL_BRAND");
  const g = p.cocokkan({ id: "3", barcodeNorm: null, serial: "DUP", merk: "MerkZ" });
  assert.equal(g.matchStatus, "PENDING_REVIEW"); assert.match(g.alasan!, /lebih dari satu/);
  assert.equal(p.cocokkan({ id: "4", barcodeNorm: "NOPE", serial: null, merk: null }).matchStatus, "PENDING_REVIEW");
  // alat yang sudah tertaut ke ID lain tidak boleh dipakai dua kali
  assert.equal(p.cocokkan({ id: "5", barcodeNorm: "UJISG001", serial: null, merk: null }).matchStatus, "PENDING_REVIEW");
});

test("rencanaField: tidak menimpa ubahan manual, isi yang kosong, catat konflik", () => {
  const r1 = rencanaField({ merek: null, model: "A" }, null, { merek: "M", model: "B" });
  assert.deepEqual(r1.ubah, { merek: "M" }); assert.equal(r1.konflik[0].field, "model");
  const r2 = rencanaField({ merek: "M", model: "B" }, { merek: "M", model: "B" }, { merek: "M2", model: null });
  assert.deepEqual(r2.ubah, { merek: "M2" }); assert.equal(r2.konflik.length, 0);
  const r3 = rencanaField({ merek: "Manual" }, { merek: "M" }, { merek: "M2" });
  assert.deepEqual(r3.ubah, {}); assert.equal(r3.konflik[0].field, "merek");
});

test("allowlist: GET/POST terlarang melempar galat", () => {
  const b = new URL("https://simgps.example/");
  for (const p of ALLOWLIST_GET) assert.doesNotThrow(() => cekIzin("GET", new URL(p, b), b));
  assert.doesNotThrow(() => cekIzin("POST", new URL("/user/login", b), b));
  for (const [m, p] of [["GET", "/inventory/sync"], ["GET", "/inventory/edit/5"], ["GET", "/inventory/delete/5"], ["POST", "/inventory/image"], ["POST", "/schedule/update-date/3"], ["POST", "/maintenance"], ["PUT", "/user/login"], ["DELETE", "/inventory/export"], ["GET", "/approve/1"]])
    assert.throws(() => cekIzin(m, new URL(p, b), b), SimgpsDilarang, `${m} ${p}`);
  assert.throws(() => cekIzin("GET", new URL("https://lain.example/login"), b), SimgpsDilarang);
});

test("klien fixture juga menegakkan allowlist", async () => {
  const k = new KlienFixture(FX);
  await assert.rejects(k.get("/inventory/sync"), SimgpsDilarang);
  assert.ok((await k.get("/inventory/export")).body.length > 100);
});

test("deteksi sesi kedaluwarsa", () => {
  assert.equal(sesiHabis(419, null), true);
  assert.equal(sesiHabis(302, "https://x/login"), true);
  assert.equal(sesiHabis(302, "https://x/user/dashboard"), false);
  assert.equal(sesiHabis(200, null, "https://x/login"), true);
  assert.equal(sesiHabis(200, null, "https://x/inventory/export"), false);
});

test("form login dibaca dari halaman (nama field tidak diasumsikan)", () => {
  const f = bacaFormLogin(fx("login.html").toString());
  assert.deepEqual(f && { u: f.namaUser, p: f.namaSandi, t: f.tersembunyi._token }, { u: "email", p: "password", t: "tok123" });
  const g = bacaFormLogin(`<form><input name="username"><input type="password" name="pass"></form>`);
  assert.equal(g?.namaUser, "username");
});

test("klien: login, sesi habis → login ulang sekali, POST hanya login", async () => {
  const log: string[] = [];
  let sesi = 0, unduh = 0;
  const loginHtml = fx("login.html").toString().replace("https://simgps.fixture/login", "/user/login");
  const fetchFn = (async (u: URL | string, init?: RequestInit) => {
    const url = new URL(String(u)); const m = init?.method ?? "GET";
    log.push(`${m} ${url.pathname}`);
    const h = (o: Record<string, string>) => new Headers(o);
    if (m === "GET" && url.pathname === "/user/login") return new Response(loginHtml, { status: 200, headers: h({ "content-type": "text/html", "set-cookie": "XSRF-TOKEN=abc; path=/" }) });
    if (m === "POST" && url.pathname === "/user/login") {
      const b = new URLSearchParams(String(init?.body));
      if (b.get("email") !== "u" || b.get("password") !== "p" || b.get("_token") !== "tok123") return new Response("", { status: 302, headers: h({ location: "/user/login" }) });
      sesi++; return new Response("", { status: 302, headers: h({ location: "/user/dashboard", "set-cookie": `laravel_session=s${sesi}; path=/` }) });
    }
    if (m === "GET" && url.pathname === "/inventory/export") {
      unduh++;
      if (unduh === 1) return new Response("", { status: 302, headers: h({ location: "/user/login" }) }); // sesi habis
      return new Response("XLSX", { status: 200, headers: h({ "content-type": "application/vnd.ms-excel" }) });
    }
    if (m === "POST" && url.pathname === "/user/logout") return new Response("", { status: 302, headers: h({ location: "/user/login" }) });
    return new Response("", { status: 404 });
  }) as typeof fetch;
  const c = new SimgpsClient({ baseUrl: "https://simgps.example", username: "u", password: "p", jedaMs: 0, ulang: 0, fetchFn });
  const r = await c.get("/inventory/export");
  assert.equal(r.body.toString(), "XLSX");
  assert.equal(sesi, 2, "login ulang tepat sekali");
  await c.logout();
  assert.ok(log.every((x) => x.startsWith("GET ") || x === "POST /user/login" || x === "POST /user/logout"), log.join(","));
  const salah = new SimgpsClient({ baseUrl: "https://simgps.example", username: "u", password: "SALAH", jedaMs: 0, ulang: 0, fetchFn });
  await assert.rejects(salah.get("/inventory/export"), SimgpsLoginGagal);
  await assert.rejects(c.get("/inventory/delete/1"), SimgpsDilarang);
});

test("jadwal cron (WIB)", () => {
  assert.equal(cocokCron("0 2,13 * * *", new Date("2026-12-01T19:00:00Z")), true); // 02:00 WIB
  assert.equal(cocokCron("0 2,13 * * *", new Date("2026-12-02T06:00:00Z")), true); // 13:00 WIB
  assert.equal(cocokCron("0 2,13 * * *", new Date("2026-12-02T06:01:00Z")), false);
  assert.equal(cocokCron("*/15 8-17 * * 1-5", new Date("2026-12-02T03:30:00Z")), true); // Rabu 10:30 WIB
  assert.equal(cronValid("0 2 * *"), false);
});

test("status selesai: Approved SIMGPS = selesai, Waiting belum", () => {
  for (const s of ["Approved", " approved ", "Selesai", "Done"]) assert.equal(selesai(s), true, s);
  for (const s of ["Waiting", "Waiting Approve", "Not Approved", "", null]) assert.equal(selesai(s), false, String(s));
});

test("allowlist dokumen: hanya GET berangka ke sertifikat/laporan/lembar kerja", () => {
  const b = new URL("https://simgps.fixture/");
  for (const p of ["/record/download/certificate/5", "/record/download/report/12", "/maintenance/form/572"]) assert.doesNotThrow(() => cekIzin("GET", new URL(p, b), b), p);
  for (const [m, p] of [["POST", "/record/download/certificate/5"], ["GET", "/record/download/certificate/5/x"], ["GET", "/maintenance/form/abc"], ["GET", "/record/upload/certificate"], ["GET", "/maintenance/delete/572"]])
    assert.throws(() => cekIzin(m, new URL(p, b), b), SimgpsDilarang, `${m} ${p}`);
});
