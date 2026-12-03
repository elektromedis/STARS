/** Unit test penanda "Ganda (double)" (node:test lewat tsx): npm test. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { kelompokGanda, kunciSeri } from "../../src/lib/alat-ganda";

test("kunciSeri: samakan penulisan, abaikan nilai pengganti", () => {
  assert.equal(kunciSeri(" sn 123-a "), "SN123A");
  assert.equal(kunciSeri("SN123A"), "SN123A");
  for (const v of [null, "", "-", "N/A", "tidak ada", "0", "000", "ab"]) assert.equal(kunciSeri(v), null, String(v));
});

test("kelompokGanda: hanya nomor seri yang dipakai ≥2 alat", () => {
  const g = kelompokGanda([
    { id: 1, nomorSeri: "07942007" }, { id: 2, nomorSeri: "0794 2007" }, { id: 3, nomorSeri: "X1" },
    { id: 4, nomorSeri: "ABC-9" }, { id: 5, nomorSeri: "N/A" }, { id: 6, nomorSeri: "N/A" },
  ]);
  assert.deepEqual([...g.keys()], ["07942007"]);
  assert.deepEqual(g.get("07942007")!.map((a) => a.id), [1, 2]);
});
