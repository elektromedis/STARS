import test from "node:test";
import assert from "node:assert/strict";
import { bacaAngka, bacaBatas, kesimpulanInspeksi, nilaiUkur, putuskanBaris, UKUR_BAKU } from "../../src/lib/batas-ukur";

test("membaca angka Indonesia; angka ribuan yang ambigu ditolak", () => {
  assert.deepEqual(["0,12", "0.12", "85", "0,120", "1.000", "12,500", "1.250,5", "abc", ""].map(bacaAngka), [0.12, 0.12, 85, 0.12, null, null, 1250.5, null, null]);
});
test("batas baku keselamatan listrik", () => {
  const [g, s, c, l] = UKUR_BAKU.map((u) => u.kriteria);
  assert.deepEqual([nilaiUkur("0,5", g), nilaiUkur("0,51", g), nilaiUkur("0.12 ohm", g)], ["lolos", "gagal", "lolos"]);
  assert.deepEqual([nilaiUkur("500", s), nilaiUkur("501", s), nilaiUkur("85 uA", s), nilaiUkur("0,4 mA", s), nilaiUkur("1.000", s)], ["lolos", "gagal", "lolos", "periksa", "periksa"]);
  assert.deepEqual([nilaiUkur("10", c), nilaiUkur("10,1", c)], ["lolos", "gagal"]);
  assert.deepEqual([nilaiUkur("100", l), nilaiUkur("300", l), nilaiUkur("501", l)], ["lolos", "periksa", "gagal"]);
  assert.equal(nilaiUkur("", g), null);
});
test("batas uji kinerja: rentang, plus-minus, minimal, bukan angka", () => {
  assert.deepEqual([nilaiUkur("95", "95–105"), nilaiUkur("94,9", "95-105"), nilaiUkur("106", "95 s.d. 105")], ["lolos", "gagal", "gagal"]);
  assert.deepEqual([nilaiUkur("104", "100 ± 5%"), nilaiUkur("106", "100 ±5%"), nilaiUkur("60,9", "60 +/- 1")], ["lolos", "gagal", "lolos"]);
  assert.deepEqual([nilaiUkur("5", ">=5"), nilaiUkur("5", ">5"), nilaiUkur("5", "<5")], ["lolos", "gagal", "gagal"]);
  assert.equal(nilaiUkur("55", "% Humidity"), "periksa");
  assert.equal(bacaBatas("105–95"), null);
});
test("putusan baris & kesimpulan", () => {
  assert.deepEqual(putuskanBaris({ ukur: "300", kriteria: UKUR_BAKU[3].kriteria, pilihan: "pass" }), { hasil: "pass", manual: true });
  assert.deepEqual(putuskanBaris({ ukur: "9", kriteria: "≤0,5 Ω", pilihan: "pass" }), { hasil: "fail" }); // pilihan tidak menimpa batas angka
  const d = { keberadaan: "Ada", masalahAlat: false, unjukKerja: "Sesuai", keselamatan: "Lolos", ukur: [{ hasil: "pass" as const }] };
  assert.equal(kesimpulanInspeksi(d).laik, true);
  assert.equal(kesimpulanInspeksi({ ...d, ukur: [{ hasil: "fail" }] }).laik, false);
  assert.equal(kesimpulanInspeksi({ ...d, keberadaan: "Tidak ada" }).laik, null);
});
