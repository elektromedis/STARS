-- Dokumen kepegawaian pengguna EMAS (STR, SIP, sertifikat, KTP, SK). Hanya menambah tabel.
CREATE TABLE "DokumenPengguna" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "penggunaId" INTEGER NOT NULL,
    "jenis" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "nomor" TEXT,
    "berlakuSampai" TEXT,
    "berkas" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "ukuran" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DokumenPengguna_penggunaId_fkey" FOREIGN KEY ("penggunaId") REFERENCES "Pengguna" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DokumenPengguna_berkas_key" ON "DokumenPengguna"("berkas");
CREATE INDEX "DokumenPengguna_penggunaId_idx" ON "DokumenPengguna"("penggunaId");
