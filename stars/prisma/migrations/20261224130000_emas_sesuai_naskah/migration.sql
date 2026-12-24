-- EMAS disesuaikan dengan naskah skripsi (Proposal rev.4.6). Semua kolom baru boleh kosong atau punya nilai bawaan,
-- jadi baris lama tetap utuh. Hanya tabel kecil KegiatanPromotif yang dibangun ulang (agar alatId menjadi kunci asing).

-- ───── Kolom baru ─────
ALTER TABLE "Alat" ADD COLUMN "emRiwayatAwal" INTEGER;
ALTER TABLE "Alat" ADD COLUMN "statusKepemilikan" TEXT;

ALTER TABLE "JadwalPreventif" ADD COLUMN "jenisKegiatan" TEXT;
ALTER TABLE "JadwalPreventif" ADD COLUMN "divalidasiOleh" TEXT;
ALTER TABLE "JadwalPreventif" ADD COLUMN "divalidasiPada" DATETIME;

ALTER TABLE "RiwayatEm" ADD COLUMN "riwayatAwal" INTEGER;
ALTER TABLE "RiwayatEm" ADD COLUMN "divalidasiOleh" TEXT;
ALTER TABLE "RiwayatEm" ADD COLUMN "divalidasiPada" DATETIME;

ALTER TABLE "PerintahKerja" ADD COLUMN "analisisPada" DATETIME;
ALTER TABLE "PerintahKerja" ADD COLUMN "jatuhTempo" DATETIME;
ALTER TABLE "PerintahKerja" ADD COLUMN "jadwalBelumValid" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PerintahKerja" ADD COLUMN "usulanDiputuskanOleh" TEXT;
ALTER TABLE "PerintahKerja" ADD COLUMN "usulanDiputuskanPada" DATETIME;

ALTER TABLE "PermintaanKerja" ADD COLUMN "pelaporId" INTEGER REFERENCES "Pengguna" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PermintaanKerja" ADD COLUMN "dikabariPada" DATETIME;

CREATE INDEX "JadwalPreventif_alatId_jenisKegiatan_idx" ON "JadwalPreventif"("alatId", "jenisKegiatan");
CREATE INDEX "PerintahKerja_jatuhTempo_idx" ON "PerintahKerja"("jatuhTempo");

-- ───── Pelatihan & lembar kerja terhubung ke alat / perintah kerja ─────
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_KegiatanPromotif" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "tanggal" DATETIME NOT NULL,
    "alatId" INTEGER,
    "namaAlat" TEXT NOT NULL,
    "unit" TEXT,
    "materi" TEXT NOT NULL,
    "pemateri" TEXT NOT NULL,
    "peserta" INTEGER NOT NULL DEFAULT 0,
    "catatan" TEXT,
    "daftarPeserta" TEXT,
    "foto" TEXT,
    "dicatatOleh" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KegiatanPromotif_alatId_fkey" FOREIGN KEY ("alatId") REFERENCES "Alat" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_KegiatanPromotif" ("alatId", "catatan", "createdAt", "id", "materi", "namaAlat", "pemateri", "peserta", "tanggal", "unit")
SELECT CASE WHEN "alatId" IN (SELECT "id" FROM "Alat") THEN "alatId" END, "catatan", "createdAt", "id", "materi", "namaAlat", "pemateri", "peserta", "tanggal", "unit" FROM "KegiatanPromotif";
DROP TABLE "KegiatanPromotif";
ALTER TABLE "new_KegiatanPromotif" RENAME TO "KegiatanPromotif";
CREATE INDEX "KegiatanPromotif_alatId_idx" ON "KegiatanPromotif"("alatId");
CREATE INDEX "KegiatanPromotif_tanggal_idx" ON "KegiatanPromotif"("tanggal");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

ALTER TABLE "LembarKerja" ADD COLUMN "woId" INTEGER REFERENCES "PerintahKerja" ("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LembarKerja" ADD COLUMN "kesimpulan" TEXT;
CREATE UNIQUE INDEX "LembarKerja_woId_key" ON "LembarKerja"("woId");

-- ───── Data lama ─────
-- Laporan yang sudah ada dianggap sudah dikabarkan, supaya tidak dikirim ulang.
UPDATE "PermintaanKerja" SET "dikabariPada" = "createdAt";

-- Akhir waktu tanggap = analisis kerusakan pertama. Untuk perintah kerja lama, waktunya diambil dari Jejak Audit.
UPDATE "PerintahKerja" SET "analisisPada" = (
  SELECT MIN("waktu") FROM "AuditLog" WHERE "aksi" = 'IMMS: analisis kerusakan' AND "objek" = "PerintahKerja"."nomor"
) WHERE "jenis" = 'Korektif' AND "analisis" IS NOT NULL;

-- Jatuh tempo perintah kerja yang masih berjalan diambil dari jadwalnya.
UPDATE "PerintahKerja" SET "jatuhTempo" = (SELECT "berikutnya" FROM "JadwalPreventif" WHERE "id" = "PerintahKerja"."jadwalId")
WHERE "status" IN ('Terbuka', 'Dikerjakan') AND "jadwalId" IN (SELECT "id" FROM "JadwalPreventif" WHERE "nama" = 'IMMS: Pemeliharaan terencana & inspeksi');

-- Pecah jadwal gabungan: baris lama menjadi jadwal Inspeksi (interval dari nilai EM, tetap) …
INSERT INTO "JadwalPreventif" ("alatId", "nama", "intervalHari", "checklist", "terakhir", "berikutnya", "aktif", "createdAt", "updatedAt", "jenisKegiatan")
SELECT j."alatId", 'IMMS: Pemeliharaan terencana',
  CASE WHEN a."emPemeliharaan" >= 4 THEN 183 ELSE 365 END,
  j."checklist",
  (SELECT MAX(w."tanggalSelesai") FROM "PerintahKerja" w WHERE w."jadwalId" = j."id" AND w."jenis" = 'Preventif' AND w."status" = 'Selesai'),
  COALESCE(
    (SELECT MAX(w."tanggalSelesai") FROM "PerintahKerja" w WHERE w."jadwalId" = j."id" AND w."jenis" = 'Preventif' AND w."status" = 'Selesai')
      + (CASE WHEN a."emPemeliharaan" >= 4 THEN 183 ELSE 365 END) * 86400000,
    CASE WHEN j."terakhir" IS NULL THEN j."berikutnya" ELSE CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 7 * 86400000 END),
  j."aktif", CAST(strftime('%s', 'now') AS INTEGER) * 1000, CAST(strftime('%s', 'now') AS INTEGER) * 1000, 'Preventif'
FROM "JadwalPreventif" j JOIN "Alat" a ON a."id" = j."alatId"
WHERE j."nama" = 'IMMS: Pemeliharaan terencana & inspeksi';

-- … dan perintah kerja preventifnya pindah ke jadwal pemeliharaan terencana yang baru.
UPDATE "PerintahKerja" SET "jadwalId" = (
  SELECT p."id" FROM "JadwalPreventif" p JOIN "JadwalPreventif" g ON g."alatId" = p."alatId"
  WHERE g."id" = "PerintahKerja"."jadwalId" AND p."nama" = 'IMMS: Pemeliharaan terencana' AND p."jenisKegiatan" = 'Preventif'
) WHERE "jenis" = 'Preventif' AND "jadwalId" IN (SELECT "id" FROM "JadwalPreventif" WHERE "nama" = 'IMMS: Pemeliharaan terencana & inspeksi');

UPDATE "JadwalPreventif" SET
  "berikutnya" = COALESCE(
    (SELECT MAX(w."tanggalSelesai") FROM "PerintahKerja" w WHERE w."jadwalId" = "JadwalPreventif"."id" AND w."jenis" = 'Inspeksi' AND w."status" = 'Selesai') + "intervalHari" * 86400000,
    CASE WHEN "terakhir" IS NULL THEN "berikutnya" ELSE CAST(strftime('%s', 'now') AS INTEGER) * 1000 + 7 * 86400000 END),
  "terakhir" = (SELECT MAX(w."tanggalSelesai") FROM "PerintahKerja" w WHERE w."jadwalId" = "JadwalPreventif"."id" AND w."jenis" = 'Inspeksi' AND w."status" = 'Selesai'),
  "checklist" = NULL, "nama" = 'IMMS: Inspeksi', "jenisKegiatan" = 'Inspeksi'
WHERE "nama" = 'IMMS: Pemeliharaan terencana & inspeksi';

-- Hasil inspeksi lama (JSON di PerintahKerja) disalin ke LembarKerja; kolom lama tidak dihapus.
INSERT INTO "LembarKerja" ("nomor", "kegiatan", "alatId", "tanggal", "hasil", "data", "catatan", "status", "pemeriksa", "createdAt", "updatedAt", "woId", "kesimpulan")
SELECT 'LK-' || w."nomor", 'Inspeksi', w."alatId", COALESCE(w."tanggalSelesai", w."createdAt"),
  CASE WHEN w."ujiFungsi" = 'Tidak laik' THEN 'Memerlukan pemeliharaan' ELSE 'Lolos' END,
  json_object('apparatus', json('[]'), 'kualitatif', json('[]'), 'kuantitatif', json('[]'), 'preventif', json('[]'), 'emas', json(w."hasilInspeksi")), w."tindakan", 'Selesai',
  COALESCE((SELECT "nama" FROM "Pengguna" WHERE "id" = w."teknisiId"), 'Teknisi'), w."createdAt", w."updatedAt", w."id", w."ujiFungsi"
FROM "PerintahKerja" w
WHERE w."jenis" = 'Inspeksi' AND w."status" = 'Selesai' AND w."alatId" IS NOT NULL AND w."hasilInspeksi" IS NOT NULL AND json_valid(w."hasilInspeksi");
