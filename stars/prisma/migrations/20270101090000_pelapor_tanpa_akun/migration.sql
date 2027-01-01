-- Lapor tanpa akun: peran pelapor dan petugas pendamping (hanya menambah kolom, semua boleh kosong).
ALTER TABLE "PermintaanKerja" ADD COLUMN "peranPelapor" TEXT;
ALTER TABLE "PermintaanKerja" ADD COLUMN "pendamping" TEXT;
