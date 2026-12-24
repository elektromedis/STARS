-- Akun yang sandinya dibuatkan orang lain wajib menggantinya saat masuk (hanya menambah kolom).
ALTER TABLE "Pengguna" ADD COLUMN "wajibGantiSandi" BOOLEAN NOT NULL DEFAULT false;
