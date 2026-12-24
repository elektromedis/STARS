/** Unit test padanan nomenklatur (ASPAK, SIMAK BMD, SIERA) dan pembaca Spreadsheet-nya. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { cocokPadanan, namaDariKatalog, PADANAN, padananAlat, petaPadanan, STATUS_PADANAN } from "../../src/lib/padanan-nomenklatur";
import { bacaPerbandingan, bedaPadanan, idSheet } from "../../src/lib/nomenklatur-sheet";

const PETA = petaPadanan(PADANAN);
const KEPALA = ["No", "Nama di STARS", "Kode ASPAK", "Nama ASPAK", "Status ASPAK", "Kode SIMAK BMD", "Nama SIMAK BMD", "Sub rincian SIMAK BMD", "Status SIMAK BMD", "Kode SIERA", "Nama SIERA", "Status SIERA", "Catatan"];
const baris = (p: (typeof PADANAN)[number], i: number) => [String(i + 1), p.nama, p.aspak.kode, p.aspak.nama, p.aspak.status, p.simak.kode, p.simak.nama, p.simak.sub, p.simak.status, p.siera.kode, p.siera.nama, p.siera.status, p.catatan];
function buku(rows: string[][], tab = "Perbandingan", kepala = KEPALA) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Ringkasan"]]), "Ringkasan");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([kepala, ...rows]), tab);
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

test("data padanan utuh: nama unik, status dikenal, kode sesuai status", () => {
  assert.equal(PETA.size, PADANAN.length);
  for (const p of PADANAN) for (const a of [p.aspak, p.simak, p.siera]) {
    assert.ok(STATUS_PADANAN.includes(a.status), p.nama);
    assert.equal(a.status === "Tidak ada", a.kode === "", p.nama);
  }
  for (const p of PADANAN) if (p.simak.kode) assert.match(p.simak.kode, /^\d{12}$/, p.nama);
});

test("padananAlat: abaikan huruf besar dan spasi; nama asing null", () => {
  assert.equal(padananAlat(PETA, "  infusion  PUMP ")?.simak.kode, "132070101080");
  assert.equal(padananAlat(PETA, "alat yang tidak ada"), null);
});

test("pencarian lewat kode dan nama katalog", () => {
  const ip = padananAlat(PETA, "Infusion pump")!;
  assert.ok(cocokPadanan(ip, "20902035") && cocokPadanan(ip, "132070101080") && cocokPadanan(ip, ""));
  assert.ok(!cocokPadanan(ip, "99999"));
  assert.ok(namaDariKatalog(PADANAN, "132070101080").includes("Infusion pump"));
  assert.ok(namaDariKatalog(PADANAN, "defibrilator").some((n) => /AED/.test(n)));
  assert.deepEqual(namaDariKatalog(PADANAN, "ab"), []);
});

test("LED: ada di SIMAK BMD, tidak ada di SIERA", () => {
  const led = padananAlat(PETA, "LED")!;
  assert.ok(led.simak.kode); assert.equal(led.siera.status, "Tidak ada");
});

test("idSheet: hanya tautan docs.google.com", () => {
  const k = "A".repeat(44);
  assert.equal(idSheet(`https://docs.google.com/spreadsheets/d/${k}/edit?gid=0`), k);
  assert.equal(idSheet(`https://docs.google.com.contoh.test/spreadsheets/d/${k}`), null);
  assert.equal(idSheet(`http://127.0.0.1/spreadsheets/d/${k}`), null);
});

test("Spreadsheet tanpa ubahan sama dengan data bawaan", () => {
  const { daftar, peringatan } = bacaPerbandingan(buku(PADANAN.map(baris)), PADANAN);
  assert.deepEqual(peringatan, []);
  assert.deepEqual(bedaPadanan(PADANAN, daftar), []);
});

test("satu ubahan terbaca; isi salah memakai nilai lama; nama ganda dilewati", () => {
  const rows = PADANAN.map(baris), i = PADANAN.findIndex((p) => p.nama === "Infusion pump"), j = PADANAN.findIndex((p) => p.nama === "Autoclave");
  rows[i][5] = "1320.7010.1081"; rows[i][8] = "padanan"; rows[j][5] = "12345";
  rows.push([...rows[0]]);
  const { daftar, peringatan } = bacaPerbandingan(buku(rows), PADANAN);
  assert.deepEqual(bedaPadanan(PADANAN, daftar), ["Infusion pump"]);
  const ip = padananAlat(petaPadanan(daftar), "Infusion pump")!;
  assert.equal(ip.simak.kode, "132070101081"); assert.equal(ip.simak.status, "Padanan");
  assert.equal(peringatan.length, 2);
});

test("kode terisi tanpa status jadi Dugaan; kode kosong jadi Tidak ada", () => {
  const r = baris(PADANAN[0], 0); r[2] = ""; r[8] = "";
  const [p] = bacaPerbandingan(buku([r]), []).daftar;
  assert.equal(p.aspak.status, "Tidak ada"); assert.equal(p.simak.status, "Dugaan");
});

test("tab atau kolom hilang ditolak", () => {
  assert.throws(() => bacaPerbandingan(buku([], "Lain"), PADANAN), /Tab/);
  assert.throws(() => bacaPerbandingan(buku([], "Perbandingan", KEPALA.slice(0, 5)), PADANAN), /Kolom/);
});
