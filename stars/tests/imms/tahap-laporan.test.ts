import { test } from "node:test";
import assert from "node:assert/strict";
import { tahapLaporan, type CatatanAudit } from "../../src/lib/tahap-laporan";

const jam = (m: number) => new Date(Date.UTC(2026, 11, 22, 15, m));
const wo = (d: object = {}) => ({ nomor: "WO-1", status: "Terbuka", createdAt: jam(2), tanggapanPada: null, tanggalMulai: null, tanggalSelesai: null, ...d });
const lap = (status: string, perintah: ReturnType<typeof wo> | null = null) => ({ nomor: "WR-1", status, createdAt: jam(0), perintah });
const cat = (m: number, aksi: string, objek: string, detail: string | null = null): CatatanAudit => ({ waktu: jam(m), aksi, objek, detail });
const ringkas = (t: ReturnType<typeof tahapLaporan>) => t.map((x) => `${x.nama}:${x.keadaan}:${x.waktu ? new Date(x.waktu).getUTCMinutes() : x.ket ?? "-"}`);

test("alur EMAS sampai selesai: tiap tahap memakai catatannya sendiri", () => {
  assert.deepEqual(ringkas(tahapLaporan(lap("Selesai", wo({ status: "Selesai", tanggapanPada: jam(2), tanggalMulai: jam(6), tanggalSelesai: jam(7) })), [])),
    ["Terkirim:lewat:0", "Ditinjau:lewat:2", "Diproses:lewat:6", "Selesai:kini:7"]);
});
test("baru dikirim, dan perintah kerja yang belum dimulai", () => {
  assert.deepEqual(ringkas(tahapLaporan(lap("Baru"), [])), ["Terkirim:kini:0", "Ditinjau:nanti:-", "Diproses:nanti:-", "Selesai:nanti:-"]);
  assert.deepEqual(ringkas(tahapLaporan(lap("Diproses", wo()), [])), ["Terkirim:lewat:0", "Ditinjau:kini:2", "Diproses:nanti:belum dimulai", "Selesai:nanti:-"]);
  assert.deepEqual(ringkas(tahapLaporan(lap("Diproses", wo({ status: "Dikerjakan" })), [])).slice(1), ["Ditinjau:lewat:2", "Diproses:kini:tidak tercatat", "Selesai:nanti:-"]);
});
test("status yang diubah lewat Admin memakai jejak audit; yang tidak tercatat tidak diperkirakan", () => {
  assert.deepEqual(ringkas(tahapLaporan(lap("Selesai"), [cat(9, "permintaan.status", "WR-1", "status Selesai")])), ["Terkirim:lewat:0", "Ditinjau:lewat:tidak tercatat", "Diproses:lewat:tidak tercatat", "Selesai:kini:9"]);
  assert.deepEqual(ringkas(tahapLaporan(lap("Ditinjau"), [cat(4, "permintaan.status", "WR-1", "status Ditinjau")]))[1], "Ditinjau:kini:4");
});
test("jejak milik laporan lama bernomor sama atau laporan lain tidak ikut", () => {
  const lama = { ...cat(0, "permintaan.status", "WR-1", "status Ditinjau"), waktu: new Date(Date.UTC(2026, 11, 21)) };
  assert.equal(tahapLaporan(lap("Ditinjau"), [lama, cat(3, "permintaan.status", "WR-2", "status Ditinjau")])[1].ket, "tidak tercatat");
});
test("ditolak dan dibatalkan berakhir merah, tahap yang tidak terjadi tidak ditampilkan", () => {
  assert.deepEqual(ringkas(tahapLaporan(lap("Ditolak"), [cat(5, "IMMS: keluhan ditolak", "WR-1")])), ["Terkirim:lewat:0", "Ditolak:gagal:5"]);
  assert.deepEqual(ringkas(tahapLaporan(lap("Diproses", wo({ status: "Batal" })), [cat(8, "IMMS: perintah kerja dibatalkan", "WO-1")])), ["Terkirim:lewat:0", "Ditinjau:lewat:2", "Dibatalkan:gagal:8"]);
  assert.deepEqual(ringkas(tahapLaporan(lap("Diproses", wo({ status: "Batal", tanggalMulai: jam(4) })), [cat(8, "perintah.ubah", "WO-1", "status Batal")])).slice(2), ["Diproses:lewat:4", "Dibatalkan:gagal:8"]);
});
