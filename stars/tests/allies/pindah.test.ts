/** Gerak pindah tempat tokoh ALLIES di EMAS (tanpa browser). */
import test from "node:test"; import assert from "node:assert/strict";
import { bingkaiLompat } from "../../src/components/allies/pindah";

const angka = (s: string) => (s.match(/-?[\d.]+/g) ?? []).map(Number);

test("lompatan berangkat dari tempat lama dan berakhir tepat di tempat baru", () => {
  const { bingkai, lama } = bingkaiLompat({ left: 8, top: 5, width: 38, height: 38 }, { left: 140, top: 350, width: 112, height: 112 });
  const awal = angka(bingkai[0].transform), akhir = angka(bingkai[bingkai.length - 1].transform);
  assert.deepEqual(awal.slice(0, 2), [-169, -382]); assert.equal(awal[3], 0.339);
  assert.deepEqual(akhir.map(Math.abs), [0, 0, 0, 1, 1]); assert.ok(lama >= 420 && lama <= 820);
});

test("lompatan melengkung ke atas, dan aman bila tujuan belum berukuran", () => {
  const { bingkai } = bingkaiLompat({ left: 0, top: 100, width: 40, height: 40 }, { left: 400, top: 100, width: 40, height: 40 });
  assert.ok(angka(bingkai[8].transform)[1] < -80);
  assert.ok(!bingkaiLompat({ left: 0, top: 0, width: 40, height: 40 }, { left: 0, top: 0, width: 0, height: 0 }).bingkai.some((b) => /NaN|Infinity/.test(b.transform)));
});
