/** Uji batas sandi salah saat masuk dari satu wifi (IP) yang dipakai banyak pegawai. */
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { masukBerhasil, mulaiMasuk, MAKS_PER_AKUN, MAKS_PER_IP, JENDELA_MENIT } from "../../src/lib/batas-masuk";

test("satu akun berhenti setelah 5 salah; rekan satu wifi tetap bisa masuk", () => {
  for (let i = 0; i < MAKS_PER_AKUN; i++) assert.equal(mulaiMasuk("ip1", "wati").boleh, true);
  for (let i = 0; i < 100; i++) assert.equal(mulaiMasuk("ip1", "wati").boleh, false); // terus menekan tidak menghabiskan jatah wifi
  assert.equal(mulaiMasuk("ip1", "budi").boleh, true);
  assert.equal(mulaiMasuk("ip2", "wati").boleh, true);
});

test("300 pegawai masuk dengan benar dari satu wifi: tidak ada yang tertolak", () => {
  for (let i = 0; i < 300; i++) { assert.equal(mulaiMasuk("ip3", `p${i}`).boleh, true); masukBerhasil("ip3", `p${i}`); }
});

test("40 sandi salah per wifi, dan masuk benar satu akun tidak menghapusnya", () => {
  for (let i = 0; i < MAKS_PER_IP - 1; i++) assert.equal(mulaiMasuk("ip4", `tebak${i}`).boleh, true);
  assert.equal(mulaiMasuk("ip4", "sah").boleh, true); masukBerhasil("ip4", "sah");
  assert.equal(mulaiMasuk("ip4", "tebak-akhir").boleh, true);
  assert.equal(mulaiMasuk("ip4", "sah").boleh, false);
});

test("jatah pulih setelah 15 menit; masuk benar menghapus salah milik akun itu", () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  for (let i = 0; i < MAKS_PER_AKUN + 1; i++) mulaiMasuk("ip5", "wati");
  assert.equal(mulaiMasuk("ip5", "wati").boleh, false);
  mock.timers.tick(JENDELA_MENIT * 60 * 1000 + 1);
  assert.equal(mulaiMasuk("ip5", "wati").boleh, true);
  for (let i = 0; i < 3; i++) mulaiMasuk("ip5", "wati");
  masukBerhasil("ip5", "wati");
  for (let i = 0; i < MAKS_PER_AKUN; i++) assert.equal(mulaiMasuk("ip5", "wati").boleh, true);
  mock.timers.reset();
});
