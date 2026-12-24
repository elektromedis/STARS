import test from "node:test";
import assert from "node:assert/strict";
import { BULAN30, downtimePerAlat, fmtMenit, hitungEm, intervalDariEm, intervalPmDariEm, kepatuhan, statusTempo, waktuTanggap, type Kerusakan } from "../../src/lib/imms-hitung";

const alat = (f: number, a: number, m: number, h: number | null = null) => ({ emFungsi: f, emRisiko: a, emPemeliharaan: m, emRiwayatAwal: h });
const t = (s: string) => new Date(s + "+07:00");

test("interval inspeksi dari EM dan interval pemeliharaan dari M (Tabel 2.3)", () => {
  assert.deepEqual([11, 12, 14, 15, 18, 19, 22].map(intervalDariEm), [null, 12, 12, 6, 6, 4, 4]);
  assert.deepEqual([1, 2, 3, 4, 5].map((m) => intervalPmDariEm(15, m)), [12, 12, 12, 6, 6]);
  assert.equal(intervalPmDariEm(11, 5), null);
});

test("H awal teknisi dipakai sampai data 30 bulan, yang lebih tinggi menang", () => {
  const kini = t("2027-06-01T08:00"), baru = t("2027-01-01T08:00"), lama = new Date(kini.getTime() - BULAN30 - 1);
  const e = hitungEm(alat(10, 5, 5, 1), 0, baru, kini);
  assert.deepEqual([e.h, e.asalH, e.total], [1, "awal", 21]);
  assert.equal(hitungEm(alat(10, 5, 5, -1), 6, baru, kini).h, 2); // catatan otomatis lebih tinggi
  assert.deepEqual([hitungEm(alat(10, 5, 5, 1), 0, lama, kini).h, hitungEm(alat(10, 5, 5, 1), 0, lama, kini).asalH], [-2, "otomatis"]);
  assert.equal(hitungEm(alat(10, 5, 5), 0, baru, kini).h, -2); // H awal belum diisi → otomatis
  assert.equal(hitungEm({ ...alat(10, 5, 5, 2), emRisiko: null }, 0).total, null);
});

test("kepatuhan: toleransi 0 hari menurut tanggal WIB; yang belum jatuh tempo tidak dihitung", () => {
  const kini = t("2026-12-24T10:00"), jt = t("2026-12-20T00:30");
  assert.equal(statusTempo({ jatuhTempo: jt, tanggalSelesai: t("2026-12-20T23:59"), status: "Selesai" }, kini), "tepat");
  assert.equal(statusTempo({ jatuhTempo: jt, tanggalSelesai: t("2026-12-21T00:01"), status: "Selesai" }, kini), "terlambat");
  assert.equal(statusTempo({ jatuhTempo: jt, tanggalSelesai: null, status: "Terbuka" }, kini), "terlambat");
  assert.equal(statusTempo({ jatuhTempo: t("2026-12-24T07:00"), tanggalSelesai: null, status: "Terbuka" }, kini), "berjalan");
  assert.equal(statusTempo({ jatuhTempo: null, tanggalSelesai: kini, status: "Selesai" }, kini), null);
  const k = kepatuhan([
    { jatuhTempo: jt, tanggalSelesai: t("2026-12-19T10:00"), status: "Selesai" }, { jatuhTempo: jt, tanggalSelesai: null, status: "Terbuka" },
    { jatuhTempo: t("2026-12-30T07:00"), tanggalSelesai: null, status: "Terbuka" },
  ], kini);
  assert.deepEqual([k.tepat, k.terlambat, k.berjalan, k.persen], [1, 1, 1, 50]);
  assert.equal(kepatuhan([], kini).persen, null);
});

const rusak = (lapor: string, analisis: string | null, selesai: string | null, alatId: number | null = 1): Kerusakan => ({ alatId, nama: "Alat", unit: "ICU", lapor: t(lapor), analisis: analisis ? t(analisis) : null, mulai: null, selesai: selesai ? t(selesai) : null, prioritas: "Normal" });

test("waktu tanggap dihitung dari laporan masuk; belum ditanggapi > 15 menit dihitung gagal", () => {
  const kini = t("2026-12-24T10:00");
  const w = waktuTanggap([rusak("2026-12-24T08:00", "2026-12-24T08:10", null), rusak("2026-12-24T08:00", "2026-12-24T08:40", null), rusak("2026-12-24T09:00", null, null), rusak("2026-12-24T09:50", null, null)], kini);
  assert.deepEqual([w.rataMenit, w.cepat, w.dinilai, w.belum, w.persen], [25, 1, 3, 1, 33]);
  assert.equal(waktuTanggap([rusak("2026-12-24T08:00", "2026-12-24T08:15", null)], kini).persen, 100);
});

test("downtime per alat: dari laporan masuk, dipotong ke periode, laporan bertumpuk tidak dobel", () => {
  const dari = t("2026-12-01T00:00"), sampai = t("2027-01-01T00:00"), kini = t("2026-12-24T10:00");
  const d = downtimePerAlat([
    rusak("2026-12-10T08:00", null, "2026-12-10T18:00"), rusak("2026-12-10T12:00", null, "2026-12-10T20:00"), // 12 jam
    rusak("2026-11-30T12:00", null, "2026-12-01T06:00", 2), // 6 jam di Desember
    rusak("2026-12-24T08:00", null, null, 3), // berjalan 2 jam
    rusak("2026-11-01T08:00", null, "2026-11-02T08:00", 4), // di luar periode
    rusak("2026-12-24T09:00", null, null, null), rusak("2026-12-24T09:00", null, null, null), // tanpa alat: masing-masing
  ], dari, sampai, kini);
  assert.deepEqual(d.map((x) => [x.alatId, x.jam, x.kejadian, x.berjalan]), [[1, 12, 2, false], [2, 6, 1, false], [3, 2, 1, true], [null, 1, 1, true], [null, 1, 1, true]]);
});

test("format lama", () => {
  assert.deepEqual([fmtMenit(null), fmtMenit(8.4), fmtMenit(90), fmtMenit(60 * 72)], ["—", "8 menit", "1,5 jam", "3 hari"]);
});
