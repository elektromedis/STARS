# Riwayat Pengembangan STARS 2026

Disusun ulang dari riwayat Git (141 commit) sebagai pengganti catatan chat yang hilang. Kode di kurung adalah hash commit; detail lengkap: `git show <hash>`.

## Ringkasan

| Periode | Fokus utama |
|---|---|
| 9–10 Jan | Prototipe awal `STARS.py` (Python, SQLite, impor Excel) |
| 11–12 Nov | Aplikasi Next.js, Docker, server RS + Tailscale, CMMS Fase 1, impor TRILUX CAMS |
| 13–14 Nov | Inventaris publik + QR, kalibrasi, HTA, cetak RKBU/RKPBU, pindah ke VPS, Live Monitoring |
| 16 Nov | Susun ulang menu (SI-ALKES, SI-FARMALKES, SI-LOGGER, SI-TRACKING), AVICENNA, PWA |
| 18–20 Nov | Standar WHO & IKATEMI, label QR, TTE, KIR, regulasi, pembobotan, HTM, pedoman, JDIH, CMS situs, bridging SMART MFK |
| 23 Nov | ALLIES AI (cloud & lokal Hermes/Ollama), Karyawan AI, tema T1–T4, pintu CMMS |
| 24–26 Nov | EMASCARE (IMMS), sinkron TRILUX, notifikasi, User System 30 peran, menu samping baru, patch TRILUX A–E |
| 27–30 Nov | ASPAK + SIRS RS Online, patch A–I, Perjalanan Alat Kesehatan, rujukan akreditasi KMK 1596/2024 |

## Januari 2026 — prototipe Python

- **9–10 Jan** — `STARS.py` diunggah lewat GitHub, dev container, `requirements.txt`, pindah ke SQLite, tambah `openpyxl`, perapian kode & CSS (29 commit).

## 11 November — fondasi aplikasi Next.js

- Integrasi aplikasi Next.js STARS Tahap 1–3 + perangkat Tahap 4 (5be991e).
- Server RS sekali-klik + domain gratis Tailscale Funnel (4791599); perbaikan Docker: kepemilikan `stars.db`, Prisma CLI di image (d24e045, 6ef1983); Tahap 3 tuntas, intranet + HTTPS internet aktif (d0b4c5c).
- Perbaikan ubah akun sendiri di halaman Pengguna (8ba9cdf).
- Impor mode ganti + ekspor & formulir PDF (aa17eb3); tombol permintaan kerja Fiix (c8a72ea).
- Modul Pemeliharaan internal (CMMS ringan) + lapor kerusakan publik (e06d578).
- **CMMS Fase 1**: ruangan, data alat diperluas, jadwal preventif, kalibrasi, PDF lembar kerja, dashboard pemeliharaan (582434a).

## 12 November — impor & perencanaan

- Impor inventaris langsung dari ekspor Excel TRILUX CAMS (0f6d16f).
- Filter "Semua Tahapan", format Rupiah, penanda data terbaru (d09a5e7); menu Dashboard & Perencanaan-Pengadaan (36ee1af).
- Logo SVG beranimasi, batas akses Viewer, tanpa dobel hitung (ba525ac).
- Sorting tabel paket, dokumen paket + CMS unggah, tombol Scan QR (92e472a); cetak label QR alat (f59cede).

## 13–14 November — inventaris publik, HTA, VPS

- Admin bisa dibuka dari Tailscale/LAN/localhost (528f082).
- Inventaris Alat Kesehatan publik + QR per alat, CMS Kalibrasi isi otomatis dari sertifikat (e92a0f0).
- Lapor dengan pencarian otomatis & video, foto/dokumen alat, Scan QR gaya bank, menu Pengujian & Kalibrasi (09d4bf7).
- Menu HTA (bandingkan alat) & Cetak RKBU/RKPBU ber-kop, PDF/Excel (8558f2b).
- Pindah ke cloud: `vps.bat` + `pasang-vps.sh` + panduan (803272c, 8ecafc3, 12b6ab2).
- Live Monitoring lingkungan alat (76b61ab); menu cepat, dashboard lintas menu, Daftar/Lupa sandi, agen ALLIES (65ac1f7).

## 16 November — struktur menu & PWA

- Beranda gaya panggung, SIFARMALKES, Live Tracking (8547a0e).
- Menu disusun ulang: Dashboard, ALLIES, SI-ALKES, SI-FARMALKES, SI-LOGGER, SI-TRACKING, ADMIN, Dukungan (d742bf0).
- SI-LOGGER: data demo & tampilan panel logger (d9b5486, 098b76f).
- Menu AVICENNA (VR alkes) + TENTANG SAYA (7682eb4); laci menu tombol garis tiga (1e81bb8).
- PWA: STARS bisa dipasang di layar utama (ec3e650).
- Lapor Kerusakan: PDF otomatis + kirim WhatsApp admin & pelapor (4ecf778).
- Penataan beranda & dock Scan QR (d69611e, be5e4a1).

## 18 November — WHO, IKATEMI, label, TTE

- Tema latar heksagon + ilustrasi isometrik (46379e7); ubin HIS-SIMRS, Telemedicine, Telefarma, LIS (30d0a01).
- Kalibrasi: impor massal sertifikat via Excel + banyak file (761e5e9).
- Label QR alat desain baru (UDI/REF/SN/LOT, logo RSUD & STARS, eIFU) (54253b7, 4c18c04).
- Email notifikasi pendaftar & persetujuan (8050327).
- Inventaris standar WHO (status operasi, daya, firmware, servis, recall, dll.) (4f7a0fc).
- Skor risiko inklusi WHO: Fennigkoh-Smith, EMR Wang-Levenson (9ec087a).
- Klasifikasi IKATEMI No. 1/2023, stok suku cadang/BHP/alat uji, audit inventaris tahunan, Analitik WHO (08b7512).
- TTE laporan kerusakan (teknisi & pelapor) dengan QR verifikasi + SHA-256; indikator kinerja pemeliharaan WHO 5.4 (6a2a875).

## 19 November — kalender, KIR, regulasi, HTM

- Kalender pemeliharaan (feed .ics), Peminjaman alat antar unit ber-TTE + PDF, label inspeksi WHO Lampiran E (8382d65).
- Latar animasi 5 adegan (a54e8f6).
- **KIR Ruangan** (Permendagri 47/2021) berkop Pemprov DKI, TTE berurutan sampai Direktur (fcbe6bc).
- Menu Regulasi: Permenkes 54/2015 (wajib uji, label, laporan triwulan), matriks HTA Permenkes 51/2017 (09d8e98).
- **Pembobotan prioritas pemeliharaan** skor 0–100, 7 faktor → Prioritas I–IV dengan interval PM/inspeksi/kalibrasi (53d2c77).
- Menu HTM WHO 2025: EMDN/GMDN/UDI, uji terima, TCO, MTBF, kecukupan tenaga elektromedis, penghapusan ber-TTE + berita acara, API `/api/integrasi/alat` (e500cd4).

## 20 November — pedoman, situs, SMART MFK

- Pedoman Penggunaan STARS (dasar hukum, SOP), unduh PDF & Word (a218762).
- Impor langsung dari Google Sheets (7d09736).
- CMS Situs: pengumuman, kontak, peta, bahasa ID/EN, widget aksesibilitas; Akreditasi & Penghargaan, Mitra; logo RSUD (3680cfd, 4c8cef0, e73777a, db88e9d, e7b31d9).
- JDIH: 18 peraturan dasar + CMS (4ce5505).
- Header baru + pencarian `/`; slideshow presentasi laporan Dashboard (5717325).
- 5 Kegiatan Pemeliharaan (Permenkes 15/2023) + lembar kerja IPM Pedoman Kemenkes 2021 (114 template), alur TTE (87b7063).
- **Bridging SMART MFK**: API kegiatan & permintaan kerja, tombol sinkron (7cae4e8).

## 23 November — ALLIES AI & tema

- ALLIES mode AI (LLM cloud, baca data STARS, saring data pribadi, 5 Karyawan AI) (5998fa6).
- Basis pengetahuan: OCR Pedoman 2021, Kantor AI, unggah dokumen, regulasi alkes & pengadaan, isi dari link web (d65ecb4, 981d61a, c0a91ec).
- ALLIES gratis/lokal: Hermes 3 via Ollama, n8n, STARS ambil data dulu lalu Hermes merangkai; sambung laptop ↔ VPS via Tailscale (3f5d3f8, 9537739, 631335e).
- Slideshow beranda, logo bergantian, tampilan HP, dock kaca, Bantuan & Aksesibilitas (99b1758 … 7970b94).
- Tema T2 galaksi, T3/T4 (Golden Gate, macOS), mode terang/gelap, robot 3D ALLIES, Dashboard 3D Karyawan AI publik, login interaktif (b569ac7 … b5f4e90).
- Menu CMMS sebagai pintu aplikasi pemeliharaan terpisah, alamat diatur dari env (5ae19fb, 75e8711).

## 24–26 November — EMASCARE, TRILUX, User System

- **STARS IMMS → EMASCARE** di subdomain sendiri (Tailscale :8443), identitas "KENALI. RAWAT. KENDALIKAN.", logo atom (555ff14, 18f9827, 4ec1a00, df80dce).
- EMASCARE: barcode, CMS alat (DB bersama STARS), kerangka & dock sendiri, lapor tanpa akun, beranda publik, Mode Dosen Pembimbing (481ce2a, 640909f, e5039f9, c9dcfd9, 14e9f69).
- **Sinkron dua arah STARS/EMASCARE ↔ TRILUX** (573541b); notifikasi lintas aplikasi + email & WhatsApp (1c659f4, f266554).
- Mode Presentasi Pengujian & Kalibrasi (.pptx/.pdf), opsi ganti data lama (dec1030).
- Hapus laporan/WO salah input, WO selesai terlindungi (4457fdb).
- Kinerja ribuan alat: paginasi 50 baris + filter di server, SQLite WAL, indeks (bb2e7ac, 1574923).
- **User System**: 30 peran (pola TRILUX), sakelar izin per menu/fitur (36366e5).
- Menu samping baru (IMMIS, CMMS, EHR, ESP, MDM-IOT, BMS, SCPS, QMS, RCD …), CMS Pengguna/Impor-Ekspor/Pemeliharaan/WHO, Karyawan AI terjadwal (158ad59, ec532d2); pedoman v1.1 (bbb378e).
- Relokasi & mutasi alat ber-berita acara; UAT v2; pedoman v1.2 (3a884a5).
- Patch TRILUX Fase A–E & EMASCARE (penerimaan, log book, SKP, jadwal massal, logistik, kinerja, dll.) + perbaikan izin; pedoman v1.3 (b57c3ae).

## 27–30 November — ASPAK, perencanaan, Perjalanan

- **Fase F ASPAK + SIRS RS Online**: kelengkapan faskes, kompetensi RS per strata, rekonsiliasi inventaris ASPAK, impor CSV RS Online; pedoman v1.4 (0b4e783).
- **Patch A–I**: Fase G (padanan ruang ASPAK, status kalibrasi, usia alat, peta modul), Fase I (usulan → verifikasi → pagu, depresiasi & inflasi), Fase H dilewati; pedoman v1.5 (abc7d2b).
- **Perjalanan Alat Kesehatan** (`/perjalanan`, publik) animasi isometrik 6 tahap; Lapor Kerusakan 3 langkah; pedoman v1.6 (68de506); gedung RSUD Cipayung detail, pedoman v1.7 (62d189d).
- SMART MFK: rujukan akreditasi ke KMK HK.01.07/MENKES/1596/2024 (2e96aa1).

## Pekerjaan yang belum di-commit (per 2 Des 2026)

Ada di working tree, belum tercatat di Git:

- Sinkronisasi **SIMGPS**: migrasi `20261204090000_simgps_sync`, `scripts/simgps-sync.ts`, halaman `admin/simgps`, `src/lib/integrations/`, folder `tests/`.
- Perubahan pada `.env.example`, `deploy/docker-compose.yml`, `schema.prisma`, `admin/layout.tsx`, `instrumentation-node.ts`, `pedoman.ts`, `role-daftar.ts`, README, Panduan Operator & SOP.
- Dokumen baru: `DEVELOPMENT_PROGRESS.md`, teks regulasi di `docs/pengetahuan/`, PDF Pedoman 2021.
