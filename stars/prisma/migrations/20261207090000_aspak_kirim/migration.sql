-- Tahap 2 ASPAK: padanan ruang/jenis, pohon ruang ASPAK, log kiriman
CREATE TABLE "AspakRuangRef" (
    "idKategori" INTEGER NOT NULL PRIMARY KEY,
    "nama" TEXT NOT NULL,
    "pelayanan" TEXT,
    "kelompok" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "AspakPetaRuang" (
    "ruanganId" INTEGER NOT NULL PRIMARY KEY,
    "idKategori" INTEGER NOT NULL,
    "idRuangan" INTEGER,
    "oleh" TEXT,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "AspakPetaJenis" (
    "kodeAspak" TEXT NOT NULL PRIMARY KEY,
    "idAlat" INTEGER NOT NULL,
    "namaAlat" TEXT NOT NULL,
    "oleh" TEXT,
    "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "AspakKirim" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "alatId" INTEGER NOT NULL,
    "kodeAlat" TEXT NOT NULL,
    "idKategori" INTEGER NOT NULL,
    "idRuangan" INTEGER,
    "idAlat" INTEGER NOT NULL,
    "nomorSeri" TEXT,
    "isian" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "pesan" TEXT,
    "oleh" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "AspakKirim_alatId_idx" ON "AspakKirim"("alatId");
CREATE INDEX "AspakKirim_createdAt_idx" ON "AspakKirim"("createdAt");
