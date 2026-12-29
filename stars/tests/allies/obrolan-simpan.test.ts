/** Obrolan ALLIES di tab browser: terikat pada akun, dibuang saat keluar atau akun berganti (tanpa browser). */
import test from "node:test"; import assert from "node:assert/strict";
import { bacaObrolan, hapusObrolan, KUNCI, langkahAkun, simpanObrolan } from "../../src/components/allies/obrolan-simpan";
import { tandaAkun } from "../../src/lib/allies-tanda";

const gudang = (awal?: string) => { const m = new Map<string, string>(awal === undefined ? [] : [[KUNCI, awal]]); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const KOSONG = { u: false, p: [] };

test("obrolan kembali untuk akun yang sama", () => {
  const g = gudang(); simpanObrolan(g, "a", { u: true, p: ["halo"] });
  assert.deepEqual(bacaObrolan(g, "a"), { u: true, p: ["halo"] });
});
test("obrolan akun lain tidak terbaca dan ikut terhapus", () => {
  const g = gudang(); simpanObrolan(g, "a", { u: false, p: ["halo"] });
  assert.deepEqual(bacaObrolan(g, "b"), KOSONG); assert.equal(g.m.size, 0); assert.deepEqual(bacaObrolan(g, "a"), KOSONG);
});
test("format lama tanpa akun, isi rusak, dan penyimpan terblokir aman", () => {
  for (const isi of ['{"u":false,"p":["lama"]}', "{rusak", '{"a":"a","p":1}']) { const g = gudang(isi); assert.deepEqual(bacaObrolan(g, "a"), KOSONG); assert.equal(g.m.size, 0); }
  const blokir = { getItem() { throw new Error(); }, setItem() { throw new Error(); }, removeItem() { throw new Error(); } };
  assert.deepEqual(bacaObrolan(blokir, "a"), KOSONG); simpanObrolan(blokir, "a", KOSONG); hapusObrolan(blokir);
});
test("langkah setelah akun diperiksa", () => {
  assert.equal(langkahAkun("a", { masuk: true, akun: "a" }), "tetap"); assert.equal(langkahAkun(null, { masuk: true, akun: "a" }), "muat");
  assert.equal(langkahAkun("a", { masuk: true, akun: "b" }), "muat"); assert.equal(langkahAkun("a", { masuk: false }), "lupakan");
  assert.equal(langkahAkun("a", { masuk: true }), "lupakan"); assert.equal(langkahAkun("a", null), "sembunyi");
});
test("penanda akun tetap, berbeda antarakun, dan tidak memuat email", () => {
  const a = tandaAkun({ id: 1, kunci: "satu@uji" });
  assert.equal(a, tandaAkun({ id: 1, kunci: "satu@uji" })); assert.notEqual(a, tandaAkun({ id: 2, kunci: "dua@uji" })); assert.match(a, /^[0-9a-f]{20}$/);
});
