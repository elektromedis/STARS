import test from "node:test";
import assert from "node:assert/strict";
import { JAM_EFEKTIF, hariKerja, lamaKegiatan, pilihTempo } from "../../src/lib/hari-kerja";

const t = (s: string) => new Date(s + "+07:00");
const wib = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 16);
const kini = t("2027-01-04T08:00");

test("akhir pekan, libur nasional, dan cuti bersama bukan hari kerja (menurut tanggal WIB)", () => {
  for (const h of ["2027-01-05", "2027-01-09", "2027-01-10", "2027-03-09", "2027-03-10", "2027-05-18", "2027-08-17", "2027-12-24"]) assert.equal(hariKerja(t(`${h}T00:30`)), false, h);
  for (const h of ["2027-01-04", "2027-03-16", "2027-08-16", "2027-12-31"]) assert.equal(hariKerja(t(`${h}T23:30`)), true, h);
});

test("jatuh tempo mundur ke hari kerja sebelumnya, pada jam pulang", () => {
  assert.equal(wib(pilihTempo(t("2027-01-10T09:00"), 0.5, [], kini)), "2027-01-08T16:30"); // Minggu → Jumat
  assert.equal(wib(pilihTempo(t("2027-08-17T09:00"), 0.5, [], kini)), "2027-08-16T16:00"); // libur → Senin
  assert.equal(wib(pilihTempo(t("2027-03-15T09:00"), 0.5, [], kini)), "2027-03-05T16:30"); // Nyepi & Idulfitri
  assert.equal(wib(pilihTempo(t("2027-06-09T09:00"), 0.5, [], kini)), "2027-06-09T16:00"); // hari kerja tetap
});

test("maksimal 5 jam efektif sehari; hari penuh dilewati", () => {
  const penuh = [{ tanggal: t("2027-06-09T16:00"), jam: 4.6 }, { tanggal: t("2027-06-08T16:00"), jam: 3 }, { tanggal: t("2027-06-08T16:00"), jam: 2 }];
  assert.equal(JAM_EFEKTIF, 5);
  assert.equal(wib(pilihTempo(t("2027-06-09T09:00"), 0.4, penuh, kini)), "2027-06-09T16:00"); // pas 5 jam
  assert.equal(wib(pilihTempo(t("2027-06-09T09:00"), 0.5, penuh, kini)), "2027-06-07T16:00");
  assert.equal(wib(pilihTempo(t("2027-06-09T09:00"), 0.5, penuh, kini, t("2027-06-30T09:00"))), "2027-06-10T16:00"); // batas longgar: boleh maju
});

test("batas sempit: semua hari penuh → terdekat; tanpa hari kerja → hari kerja pertama sesudahnya", () => {
  assert.equal(wib(pilihTempo(t("2027-01-06T09:00"), 1, [{ tanggal: t("2027-01-06T16:00"), jam: 5 }], kini)), "2027-01-06T16:00");
  assert.equal(wib(pilihTempo(t("2027-01-05T09:00"), 1, [], kini)), "2027-01-06T16:00");
});

test("lama kegiatan: contoh WHO Bagan A, selain itu kelas menurut M", () => {
  assert.deepEqual([lamaKegiatan("USG 4D", 3, true), lamaKegiatan("USG 4D", 3, false)], [3, 5]);
  assert.deepEqual([lamaKegiatan("Pulse Oxymeter / Oximeter", 3, true), lamaKegiatan("Syringe Pump", 3, false), lamaKegiatan("Ultrasound theraphy", 3, true)], [0.3, 0.75, 0.5]);
  assert.deepEqual([2, 3, 4, 5].map((m) => lamaKegiatan("Alat lain", m, true)), [0.3, 0.5, 1, 1]);
});
