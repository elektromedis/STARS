-- Profil pengguna EMAS: foto, status harian, ruangan, kontak, dan nomor kepegawaian (hanya menambah kolom, semua boleh kosong).
ALTER TABLE "Pengguna" ADD COLUMN "foto" TEXT;
ALTER TABLE "Pengguna" ADD COLUMN "statusHari" TEXT;
ALTER TABLE "Pengguna" ADD COLUMN "statusTanggal" TEXT;
ALTER TABLE "Pengguna" ADD COLUMN "ruanganId" INTEGER REFERENCES "Ruangan" ("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "Pengguna" ADD COLUMN "telepon" TEXT;
ALTER TABLE "Pengguna" ADD COLUMN "nip" TEXT;
ALTER TABLE "Pengguna" ADD COLUMN "noStr" TEXT;
ALTER TABLE "Pengguna" ADD COLUMN "noSip" TEXT;
ALTER TABLE "Pengguna" ADD COLUMN "pangkat" TEXT;
