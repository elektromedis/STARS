import { test } from "node:test";
import assert from "node:assert/strict";
import { cakupanAllies } from "../../src/lib/akses-allies";

test("Viewer selalu mendapat akses baca lintas unit, termasuk tanpa unit", () => {
  assert.deepEqual(cakupanAllies("Viewer", null), { boleh: true, unitId: null, peran: "Viewer" });
  assert.deepEqual(cakupanAllies("Viewer", 12), { boleh: true, unitId: null, peran: "Viewer" });
});

test("Operator hanya mendapat cakupan unit yang valid", () => {
  assert.deepEqual(cakupanAllies("Operator", 12), { boleh: true, unitId: 12, peran: "Operator" });
  assert.deepEqual(cakupanAllies("Operator", null), { boleh: false, alasan: "OPERATOR_TANPA_UNIT" });
  assert.deepEqual(cakupanAllies("Operator", 0), { boleh: false, alasan: "OPERATOR_TANPA_UNIT" });
  assert.deepEqual(cakupanAllies("Operator", "12"), { boleh: false, alasan: "OPERATOR_TANPA_UNIT" });
});

test("Admin dan Super Admin mendapat cakupan lintas unit", () => {
  assert.deepEqual(cakupanAllies("Admin", null), { boleh: true, unitId: null, peran: "Admin" });
  assert.deepEqual(cakupanAllies("Super Admin", null), { boleh: true, unitId: null, peran: "Super Admin" });
});

test("Peran tidak dikenal ditolak", () => {
  assert.deepEqual(cakupanAllies("Tamu", null), { boleh: false, alasan: "PERAN_TIDAK_DIDUKUNG" });
  assert.deepEqual(cakupanAllies(undefined, undefined), { boleh: false, alasan: "PERAN_TIDAK_DIDUKUNG" });
});
