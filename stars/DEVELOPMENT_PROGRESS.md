# DEVELOPMENT_PROGRESS — STARS

Catatan kemajuan teknis untuk pengembang. Riwayat tahap lengkap ada di `docs/TAHAPAN-PENGEMBANGAN.md`.

## 24 Des 2026 — EMAS disesuaikan dengan naskah skripsi (rev. 4.6)

Migrasi `20261224130000_emas_sesuai_naskah`. Rumus murni di `src/lib/imms-hitung.ts` dan `src/lib/batas-ukur.ts`; uji di `tests/imms/`.

| Bagian naskah | Yang berubah |
|---|---|
| Jadwal | Dua jadwal per alat: inspeksi (nilai EM, 4/6/12 bulan) dan pemeliharaan terencana (skor pemeliharaan, 6/12 bulan). Jadwal gabungan lama dipecah. |
| Validasi | Kepala instalasi memvalidasi nilai EM dan jadwal. Validasi gugur bila nilai atau interval berubah. Jadwal yang belum divalidasi boleh menjadi perintah kerja, dengan tanda. |
| Skor riwayat (H) | Teknisi mengisi skor awal (`Alat.emRiwayatAwal`). Sebelum data 30 bulan lengkap dipakai yang lebih tinggi antara skor awal dan hitungan otomatis. |
| Waktu tanggap & downtime | Mulai saat laporan masuk. Waktu tanggap berhenti saat analisis kerusakan pertama disimpan (`PerintahKerja.analisisPada`), target ≤ 15 menit. Downtime per alat; laporan yang tumpang tindih tidak dihitung ganda. |
| Kepatuhan | Selesai pada atau sebelum `jatuhTempo` (`TOLERANSI_HARI = 0`), dibagi semua yang sudah jatuh tempo, termasuk jadwal terlewat tanpa perintah kerja. |
| Laporan | `/imms/laporan` dan `/api/imms/laporan`: bulan atau tahun, per unit, XLSX dan PDF. "Tertunda" termasuk perintah kerja periode sebelumnya yang belum selesai. |
| Inspeksi | Hasil ukur dibandingkan dengan batas; putusan dihitung ulang di server. Mengubah kesimpulan sistem wajib beralasan. |
| Peran | "Kepala Instalasi" (aksi `validasi`) dan "Pimpinan" (aksi `usulan`) terpisah. Super Admin hanya menggantikan selama jabatan itu belum punya akun aktif (`wewenang()`). |
| ERD | `LembarKerja.woId` unik (1 : 0..1), kode SIMAK, status kepemilikan, pelatihan (`KegiatanPromotif`), `pelaporId`, `usulanDiputuskanOleh`. |
| Menu baru | Pemeliharaan Promotif, Kartu Inventaris Ruangan, Usulan Penghapusan, Impor alat (Excel/CSV). |
| Notifikasi | `notif-laporan.ts`: laporan baru dikirim seketika. Darurat dan Mendesak 24 jam; lainnya 07.00–20.00 WIB. Sekali per laporan (`dikabariPada`). |

Setelah dipasang, buat akun Kepala Instalasi dan Pimpinan di Kelola Aplikasi → Pengguna.

## 2 Des 2026 — Integrasi SIMGPS → STARS (tarik, hanya-baca)

Kode ada di `src/lib/integrations/simgps/`, halaman di `src/app/admin/simgps/`, CLI di `scripts/simgps-sync.ts`, dan uji di `tests/simgps/` (fixture sintetis di `tests/fixtures/simgps/`).

### Model yang dipakai ulang
| Prompt | STARS |
|---|---|
| alat kesehatan / equipment | `Alat`. Barcode STARS = `Alat.kode` |
| `work_units` | `UnitKerja` (unit sementara: `TIDAK ADA`) |
| riwayat kalibrasi | `Kalibrasi` + kolom baru `simgpsRecordId` (unik, `cal:<id>`) |
| riwayat preventive | `PerintahKerja` (jenis Preventif, status Selesai) + kolom baru `simgpsRecordId` (`pm:<id>`) |
| audit log | `AuditLog` lewat `audit()` |
| peran | `sesiHalaman("Admin")` + sakelar User System (`izin()`) |

### Model baru (migrasi `20261204090000_simgps_sync`) dan alasannya
| Model | Alasan |
|---|---|
| `SimgpsSyncRun` | Riwayat run, status, ringkasan per sumber (JSON), dan penanda kunci "RUNNING". |
| `SimgpsRawSnapshot` | Metadata berkas mentah (hash sha256, path). Isinya di disk, bukan di DB. |
| `SimgpsEquipmentLink` | Tautan ID SIMGPS ↔ `Alat`. Menyimpan barcode SIMGPS sebagai referensi dan `nilaiTerakhir` (nilai yang terakhir ditulis sinkron) untuk mendeteksi ubahan manual tanpa menambah kolom ke `Alat`. |
| `SimgpsRoomAlias` | Nama ruangan SIMGPS → `UnitKerja` (CONFIRMED / SUGGESTED / UNMAPPED). |
| `SimgpsRecord` | Satu tabel untuk semua catatan SIMGPS (kalibrasi, jadwal, preventive, inspeksi, komplain, kondisi). `Kalibrasi.alatId` wajib, padahal catatan alat yang belum cocok harus tetap disimpan. Jadwal/inspeksi/komplain/kondisi juga tidak punya padanan 1:1 di STARS. |

### Penyesuaian terhadap prompt (stack STARS berbeda)
- **ExcelJS → `xlsx` (SheetJS).** `xlsx` sudah ada di STARS. Kolom tetap dicocokkan dari teks judul, dan sel kosong dibaca per alamat.
- **cheerio** ditambahkan sebagai dependensi baru.
- **Advisory lock PostgreSQL → SQLite.** STARS memakai SQLite. Kuncinya berupa flag di proses ditambah baris `RUNNING` di DB; run yang lebih dari 2 jam ditandai FAILED.
- **Service `stars-sync-worker` + node-cron → penjadwal di dalam layanan `app`** (`src/instrumentation-node.ts`), sama seperti sinkron TRILUX. Alasannya:
  - image produksi adalah Next "standalone" tanpa `tsx`/`node_modules` lengkap;
  - SQLite di satu volume lebih aman ditulis oleh satu proses.
  - Ekspresi cron (`SIMGPS_SYNC_CRON`, WIB) dievaluasi oleh `jadwal.ts` tanpa dependensi tambahan.
- **Vitest → `node:test` lewat `tsx --test`** (`npm test`). Tidak ada dependensi baru.
- **E2E Playwright → skrip Puppeteer di luar repo.** STARS belum memakai Playwright. Alur Admin diuji dengan Puppeteer dan klien tiruan (`SIMGPS_MOCK_DIR`): Sinkron sekarang → tautkan alat → konfirmasi alias.
- **Folder snapshot** bawaan `<UPLOAD_DIR>/simgps-snapshots`, karena volume `stars_uploads` sudah persisten. Bisa diubah lewat `SIMGPS_SNAPSHOT_DIR`.
- **CALIBRATION_HISTORY** dipakai untuk mengisi masa berlaku sertifikat. Jika tanggal tidak sama dengan kalibrasi terakhir, masa berlaku diperkirakan +1 tahun dan ditandai di keterangan.
- **Preventive yang belum selesai** tidak dijadikan Perintah Kerja, agar antrean teknisi tidak terisi. Catatannya tetap tersimpan di `SimgpsRecord`.

### Uji
- `npm test`: 14 unit test (tanggal, normalisasi, parser + kolom hilang, matcher 4 jalur + kandidat ganda, aturan field, allowlist, sesi kedaluwarsa + login ulang, cron) dan 5 integration test (idempoten, konflik manual, review manual, PARTIAL, satu run, dry-run).
- Uji nyata oleh pengguna: `npm run simgps:sync -- --dry-run` dengan kredensial asli. Angka acuan: inventori ±380, kalibrasi ±280, jadwal ±480, preventive ±537.

### 19 Des 2026 — komplain/kondisi dengan format asli + kartu di detail alat
- Format asli diperiksa dari data run 3 Des (cadangan VPS):
  - `/complain`: Id, User, Ruangan, Tanggal Tiket, Status, Durasi Respon, Nama Alat, Status Respon, No. HP Pelapor/Teknisi. **Tanpa barcode.**
  - `/condition`: Id Inventory, Barcode, Nama Alat, Tanggal Kejadian, Status Alat, Lembar Kerja.
- `parseBebas` kini membaca `inventoryId` dan `ruangan`. Ringkasan tetap dari kolom keluhan/deskripsi bila ada; bila tidak, disusun dari kolom lain. Nomor HP dan kolom identitas tidak ikut.
- Penautan: `id inventory` dipakai lebih dulu. Untuk komplain tanpa barcode dipakai nama alat + ruangan, hanya bila tepat satu alat (data 3 Des: 2 dari 3 komplain tertaut).
- `/alat?kode=…` menampilkan kartu **Catatan SIMGPS** (jadwal, inspeksi, komplain, kondisi; 5 terbaru per jenis). Kartu hanya muncul untuk pengguna yang login.
- Uji baru: `parser HTML: format asli /complain … & /condition …`.

### TODO
- Mutasi (`/mutasi`) dan data non-medis SIMGPS: di luar cakupan tahap ini.
- VPS: isi `SIMGPS_BASE_URL`, `SIMGPS_USERNAME`, `SIMGPS_PASSWORD` di `deploy/.env`. Run 3 & 4 (18 Des) gagal karena kosong setelah pindah ke VPS.
