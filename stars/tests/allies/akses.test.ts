import { test } from "node:test";
import assert from "node:assert/strict";
import { cakupanAllies } from "../../src/lib/akses-allies";

test("Viewer tanpa unit mendapat akses baca lintas unit", () => {
  assert.deepEqual(cakupanAllies("Viewer", null, null), { boleh: true, unitId: null, peran: "Viewer" });
  assert.deepEqual(cakupanAllies("Viewer", undefined, ""), { boleh: true, unitId: null, peran: "Viewer" });
});

test("Viewer dengan unit valid hanya mendapat unitnya", () => {
  assert.deepEqual(cakupanAllies("Viewer", 12, "ICU"), { boleh: true, unitId: 12, peran: "Viewer" });
});

test("Viewer dengan profil unit tidak konsisten ditolak", () => {
  assert.deepEqual(cakupanAllies("Viewer", null, "ICU"), { boleh: false, alasan: "VIEWER_UNIT_TIDAK_VALID" });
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
