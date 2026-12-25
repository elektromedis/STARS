-- ALLIES asisten: draf aksi dan catatan pemakaian AI (hanya menambah dua tabel).
-- CreateTable
CREATE TABLE "DrafAllies" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "penggunaId" INTEGER NOT NULL,
    "aksi" TEXT NOT NULL,
    "isian" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'Menunggu',
    "hasil" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "diputuskanPada" DATETIME
);

-- CreateTable
CREATE TABLE "PemakaianAi" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "waktu" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "penyedia" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "tokenMasuk" INTEGER NOT NULL DEFAULT 0,
    "tokenKeluar" INTEGER NOT NULL DEFAULT 0,
    "biayaUsd" REAL NOT NULL DEFAULT 0
);

-- CreateIndex
CREATE INDEX "DrafAllies_penggunaId_status_idx" ON "DrafAllies"("penggunaId", "status");

-- CreateIndex
CREATE INDEX "PemakaianAi_waktu_idx" ON "PemakaianAi"("waktu");
