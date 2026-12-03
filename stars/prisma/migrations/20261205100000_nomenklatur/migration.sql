-- Nomenklatur & data master (RCD › NOMENKLATUR); TRILUX CMMS PLUS: Pelayanan = unit kerja
ALTER TABLE "TriluxPlusAlat" ADD COLUMN "unitKerja" TEXT;

CREATE TABLE "Nomenklatur" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kunci" TEXT NOT NULL,
    "kategori" TEXT NOT NULL,
    "sumber" TEXT NOT NULL,
    "kelompok" TEXT NOT NULL,
    "kode" TEXT,
    "nama" TEXT NOT NULL,
    "induk" TEXT,
    "subInduk" TEXT,
    "sinonim" TEXT,
    "nilai" TEXT,
    "urut" INTEGER NOT NULL DEFAULT 0,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "Nomenklatur_kunci_key" ON "Nomenklatur"("kunci");
CREATE INDEX "Nomenklatur_kategori_kelompok_idx" ON "Nomenklatur"("kategori", "kelompok");
CREATE INDEX "Nomenklatur_kode_idx" ON "Nomenklatur"("kode");
