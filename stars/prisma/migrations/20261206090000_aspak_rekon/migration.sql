-- Rekonsiliasi ASPAK (tahap 0: hanya baca daftar alat ASPAK, dicocokkan ke STARS)
CREATE TABLE "AspakSyncRun" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "trigger" TEXT NOT NULL,
    "triggeredBy" TEXT,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "ringkasan" TEXT,
    "errorMessage" TEXT
);
CREATE INDEX "AspakSyncRun_startedAt_idx" ON "AspakSyncRun"("startedAt");

CREATE TABLE "AspakAlat" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "kunci" TEXT NOT NULL,
    "jenisId" TEXT,
    "kelompok" TEXT,
    "pelayanan" TEXT,
    "ruangan" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "nomorSeri" TEXT,
    "tipe" TEXT,
    "merek" TEXT,
    "distributor" TEXT,
    "tahun" INTEGER,
    "sumberDana" TEXT,
    "kondisi" TEXT,
    "valid" BOOLEAN NOT NULL DEFAULT false,
    "harga" REAL,
    "keterangan" TEXT,
    "alatId" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'HANYA_ASPAK',
    "metode" TEXT,
    "skor" REAL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "AspakAlat_kunci_key" ON "AspakAlat"("kunci");
CREATE INDEX "AspakAlat_status_idx" ON "AspakAlat"("status");
CREATE INDEX "AspakAlat_alatId_idx" ON "AspakAlat"("alatId");
