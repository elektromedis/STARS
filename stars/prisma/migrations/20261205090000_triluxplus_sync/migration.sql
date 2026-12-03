-- Integrasi TRILUX CMMS PLUS (tarik hanya-baca data kalibrasi)
ALTER TABLE "Kalibrasi" ADD COLUMN "triluxPlusId" TEXT;
CREATE UNIQUE INDEX "Kalibrasi_triluxPlusId_key" ON "Kalibrasi"("triluxPlusId");

CREATE TABLE "TriluxPlusSyncRun" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "trigger" TEXT NOT NULL,
    "triggeredBy" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "ringkasan" TEXT,
    "errorMessage" TEXT,
    "dryRun" BOOLEAN NOT NULL DEFAULT false
);
CREATE INDEX "TriluxPlusSyncRun_startedAt_idx" ON "TriluxPlusSyncRun"("startedAt");

CREATE TABLE "TriluxPlusAlat" (
    "id" INTEGER NOT NULL PRIMARY KEY,
    "nama" TEXT NOT NULL,
    "nomorSeri" TEXT,
    "merek" TEXT,
    "tipe" TEXT,
    "lokasi" TEXT,
    "ruangan" TEXT,
    "alatId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "metode" TEXT,
    "alasan" TEXT,
    "kalibrasi" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "TriluxPlusAlat_status_idx" ON "TriluxPlusAlat"("status");
CREATE INDEX "TriluxPlusAlat_alatId_idx" ON "TriluxPlusAlat"("alatId");
