import test from "node:test";
import assert from "node:assert/strict";
import { tekanUrut, URUTAN_AWAL, urutkanPengguna, type AkunUrut, type KunciUrut } from "../../src/lib/urut-pengguna";

const akun = (nama: string, v: Partial<AkunUrut> = {}): AkunUrut => ({ nama, peran: "Operator", role: null, unitKerjaId: null, aktif: true, wajib: false, terakhirLogin: null, ...v });
const UNIT: Record<number, string> = { 1: "Radiologi", 2: "IGD" };
const DATA = [
  akun("citra uji", { role: "Teknisi", unitKerjaId: 1, terakhirLogin: "2026-12-20T01:00:00.000Z" }),
  akun("Budi Uji", { unitKerjaId: 2, wajib: true }),
  akun("Zaki Uji", { aktif: false, unitKerjaId: 2, terakhirLogin: "2026-12-29T01:00:00.000Z" }),
  akun("Ani Uji", { role: "Kepala Ruangan", terakhirLogin: "2026-12-28T01:00:00.000Z" }),
  akun("Dedi Uji", { role: "Teknisi", unitKerjaId: 1, wajib: true }),
];
const urut = (kunci: KunciUrut, turun: boolean) => urutkanPengguna(DATA, { kunci, turun }, (id) => UNIT[id]).map((p) => p.nama.split(" ")[0]);

test("nama: huruf besar kecil tidak berpengaruh, akun nonaktif selalu terakhir", () => {
  assert.deepEqual(urut("nama", false), ["Ani", "Budi", "citra", "Dedi", "Zaki"]);
  assert.deepEqual(urut("nama", true), ["Dedi", "citra", "Budi", "Ani", "Zaki"]);
});

test("peran memakai tingkatan bila peran kosong, nilai sama diurutkan menurut nama", () => {
  assert.deepEqual(urut("peran", false), ["Ani", "Budi", "citra", "Dedi", "Zaki"]);
  assert.deepEqual(urut("peran", true), ["citra", "Dedi", "Budi", "Ani", "Zaki"]);
});

test("unit dan terakhir masuk: yang kosong sesudah yang terisi di kedua arah", () => {
  assert.deepEqual(urut("unit", false), ["Budi", "citra", "Dedi", "Ani", "Zaki"]);
  assert.deepEqual(urut("unit", true), ["citra", "Dedi", "Budi", "Ani", "Zaki"]);
  assert.deepEqual(urut("masuk", true), ["Ani", "citra", "Budi", "Dedi", "Zaki"]);
  assert.deepEqual(urut("masuk", false), ["citra", "Ani", "Budi", "Dedi", "Zaki"]);
});

test("status: belum aktif dulu, atau sudah aktif dulu", () => {
  assert.deepEqual(urut("status", false), ["Budi", "Dedi", "Ani", "citra", "Zaki"]);
  assert.deepEqual(urut("status", true), ["Ani", "citra", "Budi", "Dedi", "Zaki"]);
});

test("daftar asli tidak diubah dan tidak ada akun yang hilang", () => {
  const awal = DATA.map((p) => p.nama);
  assert.equal(urut("unit", true).length, DATA.length);
  assert.deepEqual(DATA.map((p) => p.nama), awal);
});

test("menekan tombol yang sama membalik arah, tombol lain mulai dari arah wajarnya", () => {
  assert.deepEqual(tekanUrut(URUTAN_AWAL, "nama"), { kunci: "nama", turun: true });
  assert.deepEqual(tekanUrut(URUTAN_AWAL, "masuk"), { kunci: "masuk", turun: true });
  assert.deepEqual(tekanUrut({ kunci: "masuk", turun: true }, "peran"), { kunci: "peran", turun: false });
});
