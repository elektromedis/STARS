-- Bukti foto/video/dokumen untuk laporan kerusakan (WR) & perintah kerja (WO). Hanya menambah tabel: aman untuk data yang ada.
CREATE TABLE "LampiranBukti" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "permintaanId" INTEGER,
    "perintahId" INTEGER,
    "jenis" TEXT NOT NULL,
    "namaBerkas" TEXT NOT NULL,
    "berkas" TEXT NOT NULL,
    "tipe" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "keterangan" TEXT,
    "diunggahOleh" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LampiranBukti_permintaanId_fkey" FOREIGN KEY ("permintaanId") REFERENCES "PermintaanKerja" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "LampiranBukti_perintahId_fkey" FOREIGN KEY ("perintahId") REFERENCES "PerintahKerja" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "LampiranBukti_permintaanId_idx" ON "LampiranBukti"("permintaanId");
CREATE INDEX "LampiranBukti_perintahId_idx" ON "LampiranBukti"("perintahId");
