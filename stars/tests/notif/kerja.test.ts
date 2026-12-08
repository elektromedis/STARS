import { test } from "node:test";
import assert from "node:assert/strict";
import { Kotak, bolehIngatkan, susunPesan, tglWib } from "../../src/lib/notif-kerja";

test("tanggal & jam pengingat memakai WIB", () => {
  assert.equal(tglWib(new Date("2026-12-08T17:30:00Z")), "2026-12-09"); // 00.30 WIB
  assert.equal(bolehIngatkan(new Date("2026-12-09T00:00:00Z")), true); // 07.00 WIB
  assert.equal(bolehIngatkan(new Date("2026-12-08T23:59:00Z")), false); // 06.59 WIB
  assert.equal(bolehIngatkan(new Date("2026-12-09T13:00:00Z")), false); // 20.00 WIB
});

test("pesan per penerima digabung per judul tanpa duplikat", () => {
  const k = new Kotak();
  const p = { kunci: "u1", nama: "A", email: "a@x", wa: "62812" };
  k.tambah(p, { judul: "Jadwal hari ini", isi: "09:00 Ventilator" });
  k.tambah(p, { judul: "Jadwal hari ini", isi: "09:00 Ventilator" });
  k.tambah(p, { judul: "Jadwal hari ini", isi: "10:15 CPAP" });
  k.tambah(p, { judul: "Kalibrasi berakhir dalam 30 hari", isi: "EKG" });
  k.tambah({ ...p, kunci: "u2" }, { judul: "Tugas baru untuk Anda", isi: "WO-1" });
  assert.equal(k.isi.length, 2);
  assert.equal(susunPesan(k.isi[0].baris), "*Jadwal hari ini*\n• 09:00 Ventilator\n• 10:15 CPAP\n\n*Kalibrasi berakhir dalam 30 hari*\n• EKG");
});

test("daftar panjang dipotong 20 butir", () => {
  const b = Array.from({ length: 25 }, (_, i) => ({ judul: "J", isi: `x${i}` }));
  assert.match(susunPesan(b), /… dan 5 lainnya$/);
});
