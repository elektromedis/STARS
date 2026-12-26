# Aturan kerja AI: STARS dan EMAS

Berlaku untuk Claude Code, Codex, dan alat AI lain yang membuka repo ini. Ini panduan, bukan kunci: pembatas sebenarnya adalah izin akun dan peninjauan pemilik repo.

Pakai Bahasa Indonesia. Laporan singkat.

**Repo ini publik.** Setiap branch, commit, PR, dan komentar dapat dibaca semua orang.

## Peta kode

- `src/app/imms`, `src/lib/imms*.ts`, `src/components/imms`: aplikasi EMAS.
- `src/app` selain `imms`: aplikasi STARS.
- `src/lib/integrations`: sinkron dengan sistem luar. Ikuti daftar izin dan aturan hanya-baca di `README.md`.
- `prisma`: skema, migrasi, dan data awal. Basis data SQLite.
- `tests`: uji otomatis.
- `deploy`: Docker Compose, Caddy, dan skrip server.
- `CODEBASE_INDEX.md`: peta berkas. Cek tanggalnya; berkas yang lebih baru belum tentu tercantum.

STARS dan EMAS memakai **satu aplikasi dan satu basis data**. Perubahan pada yang satu dapat mengganggu yang lain.

## Peran

| Alat | Tugas | Batas |
|---|---|---|
| **Claude Code** (pelaksana) | Tulis kode, uji, siapkan pemasangan | Ubah di branch, lalu buat PR |
| **Codex** (pemeriksa) | Cari bug dan celah keamanan, usulkan uji | Baca dan beri temuan; tidak mengubah berkas, commit, push, atau mengakses server |
| **Gemini, NotebookLM** (peneliti) | Bandingkan regulasi dan aplikasi sejenis | Baca dan usulkan; tidak mengubah kode |
| **Pemilik repo** (penentu) | Setujui PR, pemasangan, dan perubahan data | Keputusan akhir |

Tunggu izin pemilik repo, untuk setiap tindakan, sebelum:

- menggabungkan PR ke `main`;
- memasang ke server atau menjalankan migrasi di server;
- mengubah atau menimpa data massal;
- mengaktifkan penulisan ke sistem luar.

Bentuk temuan pemeriksa: tingkat (tinggi, sedang, rendah), berkas dan baris, akibat, usulan perbaikan. Tulis "tidak yakin" bila tidak yakin. **Celah keamanan yang belum ditutup dilaporkan langsung ke pemilik repo**, jangan ditulis di PR, issue, atau komentar.

## Aturan kode

1. Kerjakan di branch baru. Jangan push langsung ke `main` dan jangan force-push.
2. Jangan mengubah berkas langsung di server. Cadangkan data sebelum memasang, dan pastikan tidak ada sesi lain yang sedang memasang.
3. Perubahan struktur basis data selalu lewat migrasi Prisma baru. Tambah kolom atau tabel; jangan hapus atau ganti nama tanpa rencana pemindahan data.
4. Jangan menimpa nilai yang sudah ada secara massal. Tunjukkan jumlah baris dan contohnya dulu.
5. Rumus nilai EM, jadwal, dan indikator ada di `src/lib/imms-hitung.ts`, `src/lib/imms.ts`, dan `src/lib/risiko-who.ts`. Rumus ini mengikuti dokumen acuan, jadi jangan diubah tanpa persetujuan.
6. AI tidak memvalidasi nilai EM atau jadwal. Itu wewenang pengguna yang berhak di aplikasi.
7. Periksa hak akses di server untuk setiap halaman, aksi, dan API, bukan hanya dengan menyembunyikan tombol.
8. Validasi semua masukan di server.
9. Uji memakai data tiruan. Jangan menyalin data asli ke `tests/fixtures`.

## Data dan rahasia

- Jangan memasukkan ke repo, PR, atau layanan luar: sandi, token, kunci, isi `.env`, alamat IP server, data pegawai, identitas pelapor, berkas unggahan, atau salinan basis data.
- Variabel baru cukup ditambahkan namanya di `.env.example`, tanpa nilai asli.

## Perintah

Dari folder `stars`:

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm test           # termasuk uji basis data sementara, sekitar 2 menit
npm run build
```

Persiapan basis data lokal: lihat bagian "Menjalankan" di `README.md`.

## Sebelum menyatakan selesai

- [ ] `typecheck` dan uji yang relevan dijalankan; hasilnya ditulis apa adanya, termasuk yang gagal atau dilewati.
- [ ] Tidak ada rahasia atau data pribadi di diff.
- [ ] Dampak ke STARS dan EMAS disebutkan.
- [ ] Hal yang harus diputuskan pemilik repo ditulis di awal laporan.
