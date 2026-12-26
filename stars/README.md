# STARS — Sistem Terintegrasi Alat Kesehatan Rumah Sakit

Profil Perencanaan-Pengadaan Alat Kesehatan dan Pemeliharaan Alat Kesehatan di RSUD Cipayung.
Struktur informasi (Overview • Nilai • Paket • Data) terinspirasi dashboard INAPROC; bukan aplikasi resmi INAPROC/LKPP.

Status: **Tahap 1–3 selesai (kode)** — dashboard publik dengan data nyata RKPBU/RKBU BLUD 2024–2027, administrasi Excel di `/admin`, login per pengguna dengan peran, audit log, cadangan, sinkronisasi intranet → internet, dan paket Docker. Kode teruji di **Windows dan Linux** (devcontainer: install, typecheck, build, smoke test API — 11 Nov 2026). Perangkat Tahap 4 siap di `docs/` (UAT, SOP, panduan operator, serah terima). Yang tersisa: uji Docker di server RS dan **pelaksanaan** Tahap 4 bersama pengguna.
Peta jalan lengkap sampai siap pakai: [docs/TAHAPAN-PENGEMBANGAN.md](docs/TAHAPAN-PENGEMBANGAN.md).

## Menjalankan

Cara cepat (Windows): klik dua kali `jalankan-dev.bat` (pengembangan) atau `jalankan-produksi.bat` (build + jalan, bisa diakses dari LAN).
Skrip ini otomatis membuat `.env`, menyiapkan basis data, dan mengisi data bila belum ada.

Lewat terminal:
```bash
npm install                 # juga menjalankan prisma generate
copy .env.example .env      # DATABASE_URL SQLite
npm run db:setup            # migrasi + isi data dari prisma/data/paket.json
npm run dev                 # http://localhost:3000
npm run typecheck
npm run build
```

## Data

- Sumber: kertas kerja `RKPBU Pemeliharaan Alat Kesehatan - Perubahan 2026.xlsx` (sheet per tahun/tahap).
- Konversi ulang bila Excel berubah: `npm run db:konversi -- "C:\path\ke\RKPBU.xlsx"` lalu `npm run db:seed` (idempoten, upsert per kode).
- Skrip konversi: `scripts/konversi-rkpbu.py` (mencari kolom berdasarkan nama header; aturan pemetaan unit kerja dan kategori ada di dalamnya).
- Lihat isi basis data: `npm run db:studio`.

## Login dan peran

- Tombol **Masuk** → `/login`. Akun pertama (Super Admin) dibuat otomatis dari `SUPERADMIN_EMAIL`/`SUPERADMIN_PASSWORD` di `.env` saat seed atau saat server pertama kali start. Ganti sandinya lewat Admin → Pengguna.
- Peran: **Viewer** (lihat admin) < **Operator** (unggah data; bisa dibatasi satu unit kerja) < **Admin** (semua unit, kelola pengguna, cadangan) < **Super Admin**.
- Perlindungan: sesi 8 jam, 5 sandi salah per akun dan 40 per IP dalam 15 menit, akun terkunci 15 menit setelah 10 sandi salah, semua kejadian tercatat di audit log (Admin → Sistem).

## Administrasi Excel (`/admin`)

1. **Impor Excel**: unduh template → isi sheet `paket` → pilih berkas → **Periksa** (pratinjau, error per baris, peringatan) → **Simpan** (aktif bila nol error; satu transaksi).
2. **Ekspor & Template**: unduh data per tahun/tahap/unit berikut kolom `kode`, edit di Excel, unggah kembali untuk memperbarui.
3. **Log Impor**: riwayat 50 impor terakhir; salinan berkas asli tersimpan di `uploads/`.
4. **Pengguna** (Admin+): tambah/ubah/nonaktifkan akun, setel ulang sandi.
5. **Sistem** (Admin+): mode server, unduh cadangan `.db`, petunjuk sinkron, audit log.

Aturan validasi lengkap ada di sheet `petunjuk` pada template (`GET /api/admin/template`).

## Deployment ganda (intranet + internet)

- **Sekali klik (Windows + Docker Desktop):** `deploy\server-rs.bat` — membuat `deploy\.env` berisi rahasia acak (catat sandi Super Admin yang tampil), build + jalankan server untuk seluruh LAN, dan menawarkan pemuatan data awal dari `prisma\dev.db`. Lanjutkan dengan `deploy\domain-gratis.bat` untuk alamat internet gratis `https://….ts.net` (Tailscale Funnel) — lihat `docs/DOMAIN-GRATIS.md`.
- **Tanpa Docker (Windows, intranet):** `jalankan-produksi.bat`, akses `http://<IP>:3000`. Untuk berjalan sebagai layanan, daftarkan dengan NSSM.
- **Docker (intranet / VPS internet):** `copy deploy\.env.example deploy\.env`, isi, lalu
  `docker compose -f deploy/docker-compose.yml --env-file deploy/.env up -d --build` (tambah `--profile internet` di VPS untuk HTTPS otomatis via Caddy). Basis data SQLite tersimpan di volume `stars_data`. *Belum diuji di mesin pengembang.*
- **Sinkronisasi:** di server intranet isi `SYNC_URL` + `SYNC_TOKEN` lalu `npm run sync` (jadwal harian: `deploy/sinkron-harian.ps1`). Server internet (`STARS_MODE=internet`) bersifat baca saja.

## Integrasi SMART MFK (bridging dua arah)

- Menu **SMART MFK** (`/smart-mfk`): nilai bab & standar MFK, risiko area alat medis, recall terbuka, insiden alat, program fasilitas — dibaca langsung dari SMART MFK (`GET {SMARTMFK_URL}/api/integrasi/ringkasan`); tombol **Sinkron ke SMART MFK** (Operator+).
- SMART MFK menarik `GET /api/integrasi/alat` (inventaris) & `/api/integrasi/kegiatan` (kalibrasi/pengujian + perintah kerja selesai) sebagai bukti MFK 7, otomatis tiap 60 menit.
- Laporan kerusakan alat di SMART MFK masuk sebagai Permintaan Kerja lewat `POST /api/integrasi/permintaan` (keluhan diawali `[SMART MFK LPR-…]`, idempoten); status dibaca balik dengan `GET /api/integrasi/permintaan?nomor=`.
- Semua memakai `Authorization: Bearer <INTEGRASI_TOKEN>` (sama di kedua aplikasi). Env STARS: `INTEGRASI_TOKEN`, `SMARTMFK_URL`, `SMARTMFK_URL_PUBLIK`. Di VPS kontainer SMART MFK bergabung ke jaringan `stars_default`.

## Integrasi SIMGPS (tarik hanya-baca dari GPS Inventory)

STARS menarik data dari SIMGPS (`https://rsudcipayung.gps-inventory.com`). Arahnya selalu **STARS → SIMGPS (pull)**, dan SIMGPS tidak pernah mengirim apa pun ke STARS. Kodenya ada di `src/lib/integrations/simgps/`, halamannya di **Admin → CMS Impor-Ekspor → Integrasi SIMGPS** (`/admin/simgps`, khusus Admin dan Super Admin).

**Yang ditarik.** Ada 9 sumber:
- ekspor Excel: inventori, rekap aset, riwayat kalibrasi, status kalibrasi terakhir, jadwal;
- tabel HTML: preventive, inspeksi, komplain, kondisi.

Berkas mentah setiap sumber disimpan 90 hari sebagai snapshot.

**Aturan:**
- **Hanya-baca.** GET hanya boleh ke path di allowlist (termasuk unduhan dokumen berangka `/record/download/{certificate,report}/<id>` dan `/maintenance/form/<id>`), dan POST hanya untuk login/logout (`/user/login`, `/user/logout`). Path lain, misalnya `/inventory/sync`, `/inventory/edit/*`, atau `/schedule/update-date/*`, ditolak sebelum request dikirim.
- **Sopan ke server vendor.** Maksimal 1 request dalam satu waktu, jeda 1 detik, timeout 60 detik, ulang 3× dengan backoff. User-Agent: `STARS-Sync/1.0`.
- **Barcode STARS (`Alat.kode`) adalah acuan.** Barcode SIMGPS hanya disimpan sebagai referensi. Urutan pencocokan:
  1. tautan yang sudah ada;
  2. barcode ternormalisasi sama dengan kode STARS;
  3. nomor seri + merk sama persis dan hanya ada satu kandidat;
  4. selain itu masuk **antrean review**. Alat baru tidak pernah dibuat otomatis.
- **Data yang diubah manual di STARS tidak ditimpa.** Field merk, tipe, nomor seri, kondisi, unit/ruangan, kode ASPAK, tahun, harga, dan sumber dana hanya diperbarui bila nilainya masih sama dengan yang terakhir ditulis sinkron, atau masih kosong. Jika berbeda, dicatat sebagai konflik.
- **Ruangan.** Nama ruangan SIMGPS dipetakan ke unit kerja lewat alias:
  - seed awal berstatus *SUGGESTED* dan wajib diverifikasi;
  - ruangan baru masuk sebagai *UNMAPPED* (unit sementara TIDAK ADA);
  - hanya alias *CONFIRMED* yang mengubah unit kerja alat.
- **Riwayat.**
  - Kalibrasi menjadi catatan Kalibrasi STARS.
  - Preventive yang **selesai** (status SIMGPS *Approved*) menjadi Perintah Kerja Preventif berstatus Selesai. Preventive *Waiting* (menunggu persetujuan) hanya disimpan sebagai catatan SIMGPS.
  - **Dokumen:** sertifikat kalibrasi diunduh menjadi berkas catatan Kalibrasi (tampil di tabel Pengujian & Kalibrasi dan slot *Sertifikat Kalibrasi*), laporan kalibrasi menjadi Dokumen alat (*File Lainnya*). Maksimal `SIMGPS_DOKUMEN_MAKS` unduhan per sinkron (bawaan 150), sisanya dilanjutkan sinkron berikutnya. Matikan dengan `SIMGPS_SYNC_DOKUMEN=false`.
  - **Lembar kerja (IPM) preventive** tidak disimpan (±5 MB per berkas). Tautan *Lembar kerja (SIMGPS)* di Riwayat Pemeliharaan mengambilnya langsung dari SIMGPS saat dibuka (`/api/simgps/lembar-kerja/<id WO>`, wajib login).
  - Jadwal, inspeksi, komplain, dan kondisi disimpan sebagai catatan SIMGPS per alat.
  - Catatan untuk alat yang belum cocok tetap disimpan dan otomatis tertaut setelah alatnya ditautkan.
- **Satu sinkron dalam satu waktu.** Jika satu sumber gagal, status run menjadi *PARTIAL* dan sumber lain tetap diproses. Sinkron bersifat idempoten (upsert berdasarkan ID SIMGPS). Sumber yang isinya sama dengan sinkron sukses sebelumnya dilewati.

**Env** (di `.env` atau `deploy/.env`; jangan masuk Git):

| Variabel | Isi |
|---|---|
| `SIMGPS_SYNC_ENABLED` | `true` untuk menyalakan jadwal otomatis (hanya untuk instalasi On-Premise/VPS, **jangan di Vercel**) |
| `SIMGPS_BASE_URL` | `https://rsudcipayung.gps-inventory.com` |
| `SIMGPS_USERNAME` / `SIMGPS_PASSWORD` | akun SIMGPS **khusus sinkronisasi** dengan hak minimum (lihat & ekspor) |
| `SIMGPS_SYNC_CRON` | jadwal WIB, bawaan `0 2,13 * * *` (pukul 02:00 dan 13:00) |
| `SIMGPS_SNAPSHOT_DIR` | opsional; bawaan `<UPLOAD_DIR>/simgps-snapshots` |

**Cara menjalankan:**
- Jadwal otomatis berjalan di dalam layanan `app` (Docker Compose) bila `SIMGPS_SYNC_ENABLED=true`.
- Sinkron manual: tombol **Sinkron sekarang** di `/admin/simgps` (tercatat di audit log).
- Lewat baris perintah (dari folder kode, butuh `node_modules`): `npm run simgps:sync -- [--source=inventory,calibration_raw] [--full] [--dry-run]`. `--dry-run` hanya mengunduh dan mem-parse, lalu mencetak jumlah baris per sumber. Tidak ada yang ditulis ke DB.
- Uji coba pertama yang disarankan: `npm run simgps:sync -- --dry-run`. Angka acuannya sekitar ±380 inventori, ±280 kalibrasi, ±480 jadwal, dan ±537 preventive.
- Uji otomatis: `npm test` (unit + integration dengan fixture sintetis di `tests/fixtures/simgps/`). Uji integration membuat DB sementara (sekitar 2 menit). Lewati dengan `SIMGPS_SKIP_DB_TEST=1`.

**Troubleshooting:**

| Gejala | Langkah |
|---|---|
| *Login SIMGPS gagal* | Periksa `SIMGPS_USERNAME`/`SIMGPS_PASSWORD`, lalu coba login manual di browser. Nama field form login dibaca otomatis dari halaman. |
| *kolom wajib tidak ditemukan* | Format ekspor SIMGPS berubah. Lihat berkas snapshot terakhir, lalu sesuaikan `sources/*.ts`. |
| *Sinkronisasi lain sedang berjalan* | Tunggu. Run yang macet lebih dari 2 jam otomatis ditandai FAILED. |
| Alat tidak ikut berubah unit | Konfirmasi alias ruangannya di tab **Review Ruangan**. |
| Data tidak berubah walau sudah sinkron | Lihat kolom *Konflik* di Review Alat. Field yang sudah diubah manual di STARS memang tidak ditimpa. |

## Integrasi TRILUX CMMS PLUS (tarik hanya-baca data kalibrasi)

STARS membaca riwayat kalibrasi tiap aset di TRILUX CMMS PLUS (`http://rsudcipayung.calibramed.cloud`, aplikasi Yii) dan mencatatnya di **Pengujian & Kalibrasi**. Halaman admin: **ADMIN › CMS Impor-Ekspor › Integrasi TRILUX CMMS PLUS** (`/admin/triluxplus`). Menu samping: **IMMIS › TRILUX CMMS PLUS** membuka aplikasinya di tab baru.

- **Env** (di `deploy/.env` server): `TRILUXPLUS_BASE_URL`, `TRILUXPLUS_USERNAME`, `TRILUXPLUS_PASSWORD`, `TRILUXPLUS_SYNC_ENABLED=true` (penjadwal), `TRILUXPLUS_SYNC_CRON` (WIB, bawaan `30 2,13 * * *`).
- **Keamanan**: situs hanya http, jadi kredensial terkirim tanpa enkripsi. Pakai akun khusus sinkron (hak lihat saja) dengan sandi unik.
- **Hanya-baca**: klien (`src/lib/integrations/triluxplus/client.ts`) hanya mengirim `POST /site/login` dan `GET` ke `/inventarisr/list` (kueri `t`, `InventoryModel_page`), `/info/asset/<id>`, `/info/pemeliharaan/<id>`. Path lain ditolak sebelum dikirim, termasuk `/notif/readall` (menandai notifikasi terbaca) dan `/site/logout`. Jeda ±1 detik per permintaan; satu sinkron penuh ±5–10 menit untuk ±320 aset.
- **Alur**: daftar aset → info aset (hanya aset baru) → panel *Data Kalibrasi* (tanggal, hasil LAIK/TIDAK LAIK, Exp) → cocokkan ke alat STARS lewat nomor seri (+ merk bila nomor seri dipakai beberapa alat) → aset `MATCHED` menjadi catatan `Kalibrasi` berkunci `triluxPlusId = "tpx:<id aset>:<yyyy-mm-dd>"`, kalibrator `TRILUX CMMS PLUS`. Bila alat sudah punya kalibrasi di tanggal (WIB) yang sama dari input manual/SIMGPS, tidak dibuat ganda. Tidak pernah membuat alat baru; sisanya di tab *Review Alat* (Tautkan dengan kode STARS / Abaikan).
- **Sertifikat** (`src/lib/integrations/triluxplus/sertifikat.ts`): Pustaka Digital `/storage/default/index` → folder nomor seri → isi folder `/storage/folder/view/if/<n>?id=&p=&t=50` (JSON) → unduh PDF `/storages/<n>/docs/sertifikat/…`. Berkas dipasang ke `Kalibrasi` alat itu yang belum berberkas dengan tanggal terdekat sebelum tanggal unggah (≤ 18 bulan; `diunggahOleh = "Sinkron TRILUX CMMS PLUS (berkas <id>)"`), selain itu ke `DokumenAlat` (jenis `LAINNYA`, keterangan `TRILUX CMMS PLUS berkas id <id>`). Batas `TRILUXPLUS_DOKUMEN_MAKS` (bawaan 150) per sinkron; `TRILUXPLUS_SYNC_DOKUMEN=false` mematikan. Hanya path itu yang diizinkan client (create/update/delete/upload Pustaka Digital ditolak).
- **Tabel**: `TriluxPlusAlat` (aset + tautan + kalibrasi terakhir terbaca), `TriluxPlusSyncRun` (riwayat run).
- **Uji**: `npm test` (tests/triluxplus — HTML tiruan, tanpa jaringan).

> Beda dengan **TRILUX CMMS LITE** (menu CMMS): itu disinkronkan dua arah lewat basis data MySQL (`TRILUX_DB_URL`). Baris yang dihapus di STARS ditandai `asal = "arsip"` di `SinkronTrilux` sehingga tetap tersimpan di TRILUX tetapi tidak diimpor ulang ke STARS.

## Integrasi ASPAK (rekonsiliasi + kirim alat)

Halaman **ADMIN › CMS Pemeliharaan › Inventarisasi › Rekonsiliasi ASPAK** (`/admin/aspak-rekon`, Admin) membaca *Rincian Alat Kesehatan* RS di ASPAK (`https://aspak.kemkes.go.id/aplikasi`) lalu mencocokkannya ke alat STARS.

- **Env** (`deploy/.env` server): `ASPAK_BASE_URL` (bawaan `https://aspak.kemkes.go.id/aplikasi`; akhiran `/site/index` dibuang), `ASPAK_USERNAME`, `ASPAK_PASSWORD`. Penulisan: `ASPAK_TULIS_AKTIF` (bawaan `false`; hanya `true` yang mengaktifkan) dan `ASPAK_BATCH_MAKS` (bawaan `1`, maks `50` alat per batch).
- **Daftar izin** (`src/lib/integrations/aspak/client.ts`): `POST /site/index?rid=p` (login); `GET` ke `/site/index`, `/site/logout`, `/mapdata/index`, `/mapdata/<idRs>`, `/mapdata/xload/<idRs>?tag=rincian`, `/nualatrs/index` (pohon ruang), `/nualatrs/index/<idKat>` (unit ruang), `/nualatrs/authoring/<idKat>` (unit alat per ruang). Satu-satunya penulisan: `POST /nualatrs/add?if=<idRs>`, hanya bila klien dibuat dengan mode tulis (`ASPAK_TULIS_AKTIF=true`) dan batas batch belum tercapai. `update`, `delete`, `setroom`, dan path lain selalu ditolak sebelum dikirim. Bila login ditolak, klien berhenti tanpa mencoba ulang supaya akun tidak terkunci.
- **Pencocokan** (`cocok.ts`, murni): nomor seri sama → `COCOK` (nama jauh beda → `PERLU_CEK`; SN berawalan `BMHP` tidak dipakai). Sisanya diberi skor atribut (nama, merek, tipe, tahun, harga ±1%): skor ≥ 10 → `COCOK`, skor ≥ 7 dengan nama mirip → `PERLU_CEK`. Satu alat STARS hanya dipasangkan ke satu baris ASPAK.
- **Tabel**: `AspakAlat` (snapshot baris ASPAK + pasangan; kunci stabil `jenisId|ruangan|SN|tipe|merek|tahun#urutan`, keputusan manual `metode = MANUAL` / `DIABAIKAN` dipertahankan saat baca ulang) dan `AspakSyncRun` (riwayat). Unduh Excel: `/admin/aspak-rekon/unduh`.
- **Kirim ke ASPAK** (`/admin/aspak-rekon/kirim`; `kirim.ts`, `tulis.ts`): padanan ruangan STARS → ruang ASPAK (`AspakPetaRuang`; daftar ruang `AspakRuangRef` dimuat saat baca ulang) dan kode ASPAK STARS → jenis alat ASPAK (`AspakPetaJenis`; `Alat.kodeAspak` bukan id alat ASPAK). Pemeriksaan kesiapan (`periksaAlat`), pratinjau, lalu batch: per alat baca unit ruang + daftar unit (lewati SN yang sudah ada, ambil kode KFA) → `POST /nualatrs/add` → cek SN muncul. Isian meniru form ASPAK: tiap field dikirim sebagai `StoFileModel[x]` dan `AspakRsAlatModel[x]`. Kode: pendanaan APBN 0, APBD 1, Hibah 2, KSO 3, BLU/BLUD 4, JKN 5, DAK 6, Swasta 8; kondisi Baik 1, Rusak 0, Tidak beroperasi 2; produk DN 1, LN 2; daya AC 0, DC 1, tanpa listrik 2. Log: `AspakKirim` (TERKIRIM/GAGAL/DILEWATI + isian).
- **Uji**: `npm test` (tests/aspak — HTML tiruan, tanpa jaringan).

## Nomenklatur & data master

- Halaman publik **/nomenklatur** (menu RCD › NOMENKLATUR): tabel per kategori ASPAK, PERMENKES, KEPMENKES, PERGUB, INKADISKES, IKATEMI, RSUD, dan DATA MASTER (hanya setelah login), dengan saring kelompok, cari, dan halaman.
- EMAS **/imms/nomenklatur** membandingkan nama dan kode tiap alat di ASPAK, SIMAK BMD, dan SIERA (hanya baca). Datanya `src/lib/padanan-nomenklatur.json`, dicocokkan lewat nama alat, dan juga tampil di detail alat serta pencarian Inventaris. Tabel `Alat` tidak diubah.
- Bila tautan Google Spreadsheet diisi di EMAS › Sinkron Data, tab `Perbandingan` ditarik tiap 15 menit dan menggantikan data bawaan itu (`src/lib/nomenklatur-sheet.ts`, disimpan di `Pengaturan`). Spreadsheet harus dapat dibaca lewat tautan. Isi yang salah format memakai nilai lama; bila baris berkurang lebih dari separuh, sinkron ditolak.
- Impor di **/admin/nomenklatur** (Admin + izin impor): unggah .xlsx workbook Inventaris Alat Kesehatan. Hanya sheet `DATA VALIDASI` dan sheet berawalan `NOMENKLATUR` yang dibaca (`src/lib/nomenklatur.ts`), lalu disimpan oleh `src/lib/nomenklatur-simpan.ts`. Prosesnya hanya menambah/memperbarui: upsert tabel `Nomenklatur` per kunci, kode alat ke `AspakKode`, dan unit kerja/ruangan baru ke `UnitKerja`/`Ruangan`.
- Istilah: "Lokasi" = RUANGAN, "Pelayanan" = UNIT KERJA. Ruangan baru ditebak unitnya dari awal nama (`unitUntukRuangan`); yang tidak cocok masuk unit "TIDAK ADA" untuk dicek.
- Batas unggah server action: 32 MB (`next.config.mjs`).

## Sinkron Google Sheets privat (EMAS: nilai EM dan akun)

Hanya membaca sheet, lewat akun layanan Google (`GOOGLE_SHEETS_SYNC_CREDENTIALS`). Bagikan tiap sheet ke email akun layanan sebagai Pelihat. Dua langkah: **Periksa perubahan**, lalu **Terapkan**; penerapan ditolak bila sheet atau data berubah sejak diperiksa.

- **Nilai EM** (EMAS › Nilai EM, Admin ke atas): tab `Validasi`, hanya baris Keputusan `Ubah` yang berisi koreksi. Nama jenis harus sama dengan nama alat. Sinkron tidak memvalidasi; nilai baru menunggu kepala instalasi. Nilai tervalidasi hanya ditimpa sampai `EM_SHEET_TIMPA_SAMPAI`; riwayat lama tetap ada. Jadwal otomatis 00.00 WIB, bawaan mati (`EM_SHEET_SYNC_ENABLED`), dan berjalan tanpa pratinjau.
- **Akun** (EMAS › CMS Pengguna, Super Admin, manual saja): tab `Orang` dengan kolom `Sandi`. Ditolak bila sheet terbuka lewat link. Server hanya menyimpan hash sandi. Akun dan peran tingkat Admin tidak dibuat atau diubah dari sheet.

## API publik (hanya baca)

| Endpoint | Keterangan |
|---|---|
| `GET /api/filter-options` | tahun → tahap, unit kerja, kategori |
| `GET /api/ringkasan?tahun=&tahap=&unit=&kategori=` | KPI |
| `GET /api/nilai-per-unit?…&limit=8` | nilai per unit kerja |
| `GET /api/nilai-per-kategori?…` | nilai per kategori |
| `GET /api/nilai-per-tahun?unit=&kategori=` | nilai per tahun × tahap |
| `GET /api/paket?…&q=&status=terserap\|direncanakan&page=&pageSize=` | daftar paket |
| `GET /api/dataset/{paket\|nilai-per-unit\|nilai-per-kategori\|unit-kerja}?format=xlsx\|csv&…` | unduhan |

## Struktur
- `src/app` — halaman: `/` Overview, `/nilai`, `/paket`, `/data`, `/about`; `src/app/api` — Route Handler
- `src/lib/filter.ts` — filter dari query string; `queries.ts` — kueri Prisma; `export.ts` — XLSX/CSV; `prisma.ts` — klien
- `src/lib/impor.ts` — baca + validasi Excel; `impor-simpan.ts` — kode & simpan transaksi; `unit-kerja.ts` — 28 unit + alias
- `src/auth.ts`, `src/auth.config.ts`, `src/middleware.ts` — Auth.js; `src/lib/peran.ts`, `sesi.ts`, `rate-limit.ts`, `audit.ts`, `bootstrap.ts`
- `src/app/admin` — Impor, Ekspor & Template, Log, Pengguna, Sistem; `src/app/login`; `src/app/api/sync`; `src/components/admin`
- `scripts/sinkron.ts` — kirim data ke server internet; `scripts/siapkan-env.js` — buat `.env` + `AUTH_SECRET`
- `src/components/ui` — primitif gaya shadcn/ui; `layout` — AppShell, Sidebar, Header, Logo; `dashboard` — FilterBar, StatCard, PackageTable, Pagination; `charts` — TahunChart, CategoryDonut, BarListChart
- `prisma/schema.prisma` — model `UnitKerja`, `Paket`; `prisma/seed.ts`; `prisma/data/paket.json`
- `public/stars-logo.png`, `public/stars-icon.png`, `src/app/icon.png` — logo STARS
- `deploy/` — Dockerfile, docker-compose, Caddyfile untuk Tahap 3 (internet + intranet)

Catatan: Next.js 15.5.29 (patch CVE-2025-66478); Prisma 6; jalankan `npm audit` berkala.
