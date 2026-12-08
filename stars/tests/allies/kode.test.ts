import { test } from "node:test";
import assert from "node:assert/strict";
import { adaKode } from "../../src/lib/allies-ai";

test("kode pendek tidak cocok di dalam angka lain", () => {
  assert.equal(adaKode("ada 178 nomor seri ganda", "17"), false);
  assert.equal(adaKode("kode a17b", "17"), false);
});

test("kode utuh cocok, termasuk tanda baca dan huruf besar", () => {
  assert.equal(adaKode("status alat 17?", "17"), true);
  assert.equal(adaKode("cek INV-2024.001 dong", "inv-2024.001"), true);
  assert.equal(adaKode("17", "17"), true);
  assert.equal(adaKode("cek inv-2024x001", "inv-2024.001"), false);
});
