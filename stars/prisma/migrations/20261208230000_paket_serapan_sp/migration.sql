-- Serapan berdasarkan Surat Pesanan (SP) pada Paket
ALTER TABLE "Paket" ADD COLUMN "nomorSp" TEXT;
ALTER TABLE "Paket" ADD COLUMN "tanggalSp" DATETIME;
ALTER TABLE "Paket" ADD COLUMN "penyedia" TEXT;
ALTER TABLE "Paket" ADD COLUMN "nilaiSerapan" REAL;
