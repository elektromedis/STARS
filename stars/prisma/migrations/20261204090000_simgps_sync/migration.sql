-- Integrasi SIMGPS (tarik hanya-baca)
ALTER TABLE "Kalibrasi" ADD COLUMN "simgpsRecordId" TEXT;
ALTER TABLE "PerintahKerja" ADD COLUMN "simgpsRecordId" TEXT;
CREATE UNIQUE INDEX "Kalibrasi_simgpsRecordId_key" ON "Kalibrasi"("simgpsRecordId");
CREATE UNIQUE INDEX "PerintahKerja_simgpsRecordId_key" ON "PerintahKerja"("simgpsRecordId");

CREATE TABLE "SimgpsSyncRun" (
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

CREATE TABLE "SimgpsRawSnapshot" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "runId" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "fetchedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contentHash" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    CONSTRAINT "SimgpsRawSnapshot_runId_fkey" FOREIGN KEY ("runId") REFERENCES "SimgpsSyncRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "SimgpsEquipmentLink" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "simgpsInventoryId" TEXT NOT NULL,
    "simgpsBarcodeRaw" TEXT,
    "simgpsBarcodeNorm" TEXT,
    "simgpsLabel" TEXT,
    "nama" TEXT,
    "merk" TEXT,
    "tipe" TEXT,
    "serial" TEXT,
    "ruangan" TEXT,
    "alatId" INTEGER,
    "matchMethod" TEXT,
    "matchStatus" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "data" TEXT,
    "nilaiTerakhir" TEXT,
    "konflik" TEXT,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SimgpsEquipmentLink_alatId_fkey" FOREIGN KEY ("alatId") REFERENCES "Alat" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "SimgpsRoomAlias" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "rawName" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "unitKerjaId" INTEGER,
    "saranUnit" TEXT,
    "status" TEXT NOT NULL DEFAULT 'UNMAPPED',
    "diubahOleh" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SimgpsRoomAlias_unitKerjaId_fkey" FOREIGN KEY ("unitKerjaId") REFERENCES "UnitKerja" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "SimgpsRecord" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "jenis" TEXT NOT NULL,
    "simgpsRecordId" TEXT NOT NULL,
    "simgpsInventoryId" TEXT,
    "barcodeNorm" TEXT,
    "alatId" INTEGER,
    "tanggal" DATETIME,
    "status" TEXT,
    "ringkas" TEXT,
    "data" TEXT NOT NULL,
    "hash" TEXT NOT NULL,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SimgpsRecord_alatId_fkey" FOREIGN KEY ("alatId") REFERENCES "Alat" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "SimgpsSyncRun_startedAt_idx" ON "SimgpsSyncRun"("startedAt");

CREATE INDEX "SimgpsSyncRun_status_idx" ON "SimgpsSyncRun"("status");

CREATE INDEX "SimgpsRawSnapshot_source_fetchedAt_idx" ON "SimgpsRawSnapshot"("source", "fetchedAt");

CREATE INDEX "SimgpsRawSnapshot_runId_idx" ON "SimgpsRawSnapshot"("runId");

CREATE UNIQUE INDEX "SimgpsEquipmentLink_simgpsInventoryId_key" ON "SimgpsEquipmentLink"("simgpsInventoryId");

CREATE INDEX "SimgpsEquipmentLink_simgpsBarcodeNorm_idx" ON "SimgpsEquipmentLink"("simgpsBarcodeNorm");

CREATE INDEX "SimgpsEquipmentLink_alatId_idx" ON "SimgpsEquipmentLink"("alatId");

CREATE INDEX "SimgpsEquipmentLink_matchStatus_idx" ON "SimgpsEquipmentLink"("matchStatus");

CREATE UNIQUE INDEX "SimgpsRoomAlias_rawName_key" ON "SimgpsRoomAlias"("rawName");

CREATE INDEX "SimgpsRoomAlias_status_idx" ON "SimgpsRoomAlias"("status");

CREATE INDEX "SimgpsRoomAlias_normalizedName_idx" ON "SimgpsRoomAlias"("normalizedName");

CREATE INDEX "SimgpsRecord_alatId_idx" ON "SimgpsRecord"("alatId");

CREATE INDEX "SimgpsRecord_simgpsInventoryId_idx" ON "SimgpsRecord"("simgpsInventoryId");

CREATE INDEX "SimgpsRecord_barcodeNorm_idx" ON "SimgpsRecord"("barcodeNorm");

CREATE INDEX "SimgpsRecord_jenis_tanggal_idx" ON "SimgpsRecord"("jenis", "tanggal");

CREATE UNIQUE INDEX "SimgpsRecord_jenis_simgpsRecordId_key" ON "SimgpsRecord"("jenis", "simgpsRecordId");
