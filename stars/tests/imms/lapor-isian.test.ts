import { test } from "node:test";
import assert from "node:assert/strict";
import { laporanDiisi, type KeadaanLapor } from "../../src/lib/lapor-isian";

const kosong: KeadaanLapor = { alatId: null, namaAlat: "", unit: "", lokasi: "", keluhan: "", prioritas: "Normal", pelapor: "", peran: "", peranLain: "", pendamping: "", kontak: "", caraTtd: "goresan", foto: null, video: null, ttd: null };
const dariQr: KeadaanLapor = { ...kosong, alatId: 7, namaAlat: "Ventilator", unit: "ICU", lokasi: "Bed 3" };

test("formulir kosong dan isian otomatis tidak dianggap diisi", () => {
  assert.equal(laporanDiisi(kosong, kosong), false);
  assert.equal(laporanDiisi(dariQr, dariQr), false);
  assert.equal(laporanDiisi({ ...kosong, pelapor: "Nama akun" }, { ...kosong, pelapor: "Nama akun" }), false);
  assert.equal(laporanDiisi({ ...kosong, keluhan: "  " }, kosong), false);
});
test("setiap isian pengguna dihitung, satu per satu", () => {
  const ubah: Partial<KeadaanLapor>[] = [{ alatId: 3 }, { namaAlat: "Infus" }, { unit: "IGD" }, { lokasi: "Bed 1" }, { keluhan: "Mati" }, { prioritas: "Darurat" }, { pelapor: "A" }, { peran: "Pasien" }, { peranLain: "Tamu" }, { pendamping: "B" }, { kontak: "0" }, { caraTtd: "tte" }, { foto: {} }, { video: {} }, { ttd: {} }];
  assert.equal(new Set(ubah.flatMap(Object.keys)).size, Object.keys(kosong).length);
  for (const u of ubah) { assert.equal(laporanDiisi({ ...kosong, ...u }, kosong), true, JSON.stringify(u)); assert.equal(laporanDiisi({ ...dariQr, ...u }, dariQr), true, "QR " + JSON.stringify(u)); }
});
