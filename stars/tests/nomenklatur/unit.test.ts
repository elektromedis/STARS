/** Unit test pembaca workbook nomenklatur (node:test lewat tsx): npm test. Data di sini tiruan kecil. */
import { test } from "node:test";
import assert from "node:assert/strict";
import * as XLSX from "xlsx";
import { bacaWorkbookNomenklatur, kunciNomenklatur, unitUntukRuangan } from "../../src/lib/nomenklatur";

function buku(sheets: Record<string, unknown[][]>) {
  const wb = XLSX.utils.book_new();
  for (const [n, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), n);
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
}

test("bacaWorkbookNomenklatur: DATA VALIDASI per kategori, unit kerja & ruangan", () => {
  const h = bacaWorkbookNomenklatur(buku({
    "Sheet Lain": [["abaikan"]],
    "DATA VALIDASI": [
      ["Judul berkas"],
      ["PERMENKES 4 2014", "PERGUB DKI 27 2019", "NILAI ASET PERGUB DKI 27 2019", "SATUAN", "KETERANGAN SATUAN", "KATEGORI PELAYANAN ASPAK", "JENIS PELAYANAN ASPAK", "RUANGAN PELAYANAN ASPAK", "UNIT KERJA", "RUANGAN", "MEREK"],
      ["Alat Elektromedik", "Alat Kedokteran", "> 1.000.000", "UN", "Unit", "Pelayanan Medik", "Rawat Inap", "Ruang Perawatan", "IGD", "IGD RESUSITASI", "Merk A"],
      ["Alat Elektromedik", "Alat Laboratorium", "> 500.000", "SET", "Set", "Pelayanan Medik", "Rawat Inap", "Ruang Isolasi", "igd", "OK", "NA"],
      ["Alat Non Elektromedik", "", "", "", "", "Penunjang", "Laboratorium", "Ruang Sampling", "ICU", "BEDAH LT 2", "baris\ndua"],
    ],
  }));
  assert.deepEqual(h.sheet, ["DATA VALIDASI"]);
  const per = (k: string, kel?: string) => h.baris.filter((b) => b.kategori === k && (!kel || b.kelompok === kel)).map((b) => b.nama);
  assert.deepEqual(per("PERMENKES"), ["Alat Elektromedik", "Alat Non Elektromedik"]); // tanpa duplikat
  assert.equal(h.baris.find((b) => b.kategori === "PERGUB")?.nilai, "> 1.000.000");
  const satuan = h.baris.filter((b) => b.kelompok === "Satuan");
  assert.deepEqual(satuan.map((b) => [b.kode, b.nama]), [["UN", "Unit"], ["SET", "Set"]]);
  assert.deepEqual(per("ASPAK", "Kategori pelayanan"), ["Pelayanan Medik", "Penunjang"]);
  assert.deepEqual(per("ASPAK", "Ruangan pelayanan"), ["Ruang Perawatan", "Ruang Isolasi", "Ruang Sampling"]);
  assert.equal(h.baris.find((b) => b.nama === "Ruang Sampling")?.subInduk, "Laboratorium");
  assert.deepEqual(per("MASTER", "Merek"), ["Merk A"]); // "NA" & teks multi-baris dibuang
  assert.deepEqual(h.unitKerja, ["IGD", "ICU"]); // "igd" dianggap sama
  assert.deepEqual(h.ruangan, ["IGD RESUSITASI", "OK", "BEDAH LT 2"]);
});

test("bacaWorkbookNomenklatur: NOMENKLATUR ALKES → ASPAK kode alat", () => {
  const h = bacaWorkbookNomenklatur(buku({
    "NOMENKLATUR ALKES": [
      ["No", "Kode Alat", "Unit Pelayanan", "Sub Unit Pelayanan", "Nama Alat Kesehatan", "Sinomin"],
      [1, "10 1 01", "Rawat Jalan", "Poli Umum", "Stetoskop", "Stethoscope"],
      [2, "10101", "Rawat Jalan", "Poli Umum", "Stetoskop", ""],
      [3, "20202", "ICU", "", "Ventilator", ""],
    ],
  }));
  assert.equal(h.baris.length, 2);
  assert.deepEqual({ ...h.baris[0], urut: 0 }, { kategori: "ASPAK", sumber: "Nomenklatur Alat Kesehatan Kemenkes", kelompok: "Nomenklatur alat kesehatan", nama: "Stetoskop", kode: "10101", induk: "Rawat Jalan", subInduk: "Poli Umum", sinonim: "Stethoscope", urut: 0 });
  assert.equal(h.baris[1].subInduk, null);
});

test("bacaWorkbookNomenklatur: tanpa sheet yang dikenal → catatan", () => {
  const h = bacaWorkbookNomenklatur(buku({ Lain: [["a", "b"]] }));
  assert.equal(h.baris.length, 0);
  assert.match(h.catatan[0], /tidak ditemukan/);
});

test("kunciNomenklatur: stabil & tidak peka huruf besar/spasi", () => {
  const a = kunciNomenklatur({ kategori: "ASPAK", kelompok: "Jenis pelayanan", kode: null, induk: "Pelayanan Medik", subInduk: null, nama: "Rawat  Inap" });
  const b = kunciNomenklatur({ kategori: "ASPAK", kelompok: "jenis pelayanan", kode: "", induk: "pelayanan medik", subInduk: "", nama: "rawat inap" });
  assert.equal(a, b);
});

test("unitUntukRuangan: alias, awalan terpanjang, null", () => {
  const unit = ["IGD", "OK", "RAWAT INAP", "RAWAT INAP ANAK", "RM", "TIDAK ADA"];
  assert.equal(unitUntukRuangan("BEDAH LT 2", unit), "OK");
  assert.equal(unitUntukRuangan("LOKET PENDAFTARAN LT 1", unit), "RM");
  assert.equal(unitUntukRuangan("RAWAT INAP ANAK LT 4", unit), "RAWAT INAP ANAK");
  assert.equal(unitUntukRuangan("rawat inap lt 5", unit), "RAWAT INAP");
  assert.equal(unitUntukRuangan("IGD", unit), "IGD");
  assert.equal(unitUntukRuangan("IGDX", unit), null);
  assert.equal(unitUntukRuangan("GUDANG BARU", unit), null);
  assert.equal(unitUntukRuangan("POLI TB NURSE STATION LT 1", ["RAJAL", "POLI GIGI"]), "RAJAL");
  assert.equal(unitUntukRuangan("POLI GIGI LT 1", ["RAJAL", "POLI GIGI"]), "POLI GIGI");
});
