# Riwayat Pengembangan STARS dan EMAS

Dari Januari 2026 sampai 1 Januari 2027. Disusun dari riwayat Git dan pull request (PR), bukan dari ingatan. Kode di kurung adalah hash commit, `#` adalah nomor PR; detail lengkap: `git show <hash>`. Jam dan tanggal dalam WIB.

Cara memperbarui: setiap PR yang mengubah aplikasi menambah satu baris di bagian tanggalnya. Perubahan yang terasa oleh pengguna EMAS juga ditulis di riwayat pedoman (`src/lib/pedoman-emas/isi.ts`), yang tampil di menu Pedoman.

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
| 2–8 Des | Sinkron SIMGPS dan TRILUX CMMS PLUS, nomenklatur, kirim alat ke ASPAK, notifikasi WhatsApp dan email |
| 18–23 Des | EMASCARE berganti nama menjadi EMAS, pemisahan elektromedik, CMS Tampilan, tampilan HP, empat sumber sinkron |
| 24–26 Des | EMAS disesuaikan dengan naskah skripsi, akun pegawai, tampilan 2.0.0 sampai 5.0.0, asisten ALLIES, kuesioner |
| 29–31 Des | Lapor satu halaman, notifikasi setiap isian, pedoman di dalam aplikasi, bilah menu, maskot ALLIES, akun Dosen |
| 1 Jan 2027 | Lapor tanpa akun (peran pelapor, pendamping, kotak informasi) dan rumus indikator |

## Nomor versi

Aplikasi belum memakai satu nomor rilis. `package.json` masih 0.1.0, dan repo tidak punya tag. Nomor yang dipakai ada tiga, masing-masing untuk hal yang berbeda.

### Versi tampilan EMAS

Dipilih Super Administrator di CMS Tampilan. Data, menu, dan alur kerjanya sama di semua versi.

| Versi | Nama | Masuk kode | Isi | Sumber |
|---|---|---|---|---|
| 1.0.0 | Klasik | sebelum 25 Des 2026 | Tampilan awal: logo 3D di kiri, dock di bawah | nomor diberikan di #7 |
| 2.0.0 | Lapang | 25 Des 2026 | Halaman lebar, menu turun, monitor 3D terurai saat digulir. Semula bernomor 1.1.0 | #7, nomor baru di #12 |
| 3.0.0 | Kaca cair | 25 Des 2026 | Kaca tembus pandang, menu mengambang. Semula bernomor 1.1.1 | #7, nomor baru di #12 |
| 4.0.0 | Etalase | 25 Des 2026 | Gaya situs produk: menu besar bergambar, deret kartu | #12 |
| 5.0.0 | Jelajah | 25 Des 2026 | Gabungan 2.0.0 dan 4.0.0, nilai EM bisa dihitung sendiri | #17 |

### Versi pedoman EMAS

Nomornya naik sendiri setiap ada catatan baru. Isi tiap versi ada di aplikasi, menu Pedoman, bagian Riwayat perubahan.

| Versi | Masuk kode | Isi | Sumber |
|---|---|---|---|
| 1.0–1.2 | 30 Des 2026 | Pedoman pertama di dalam aplikasi, petunjuk lupa sandi, notifikasi setiap isian | #54 |
| 1.3–1.5 | 30 Des 2026 | Bilah menu, Si Denyut, kuesioner berkop | #57 |
| 1.6–1.8 | 30 Des 2026 | Bantuan jadi satu tombol, pilihan maskot | #61 |
| 1.9 | 30 Des 2026 | Bilah komputer hanya ikon | #62 |
| 1.10 | 30 Des 2026 | Logo rumah sakit bergantian dengan logo EMAS | #64 |
| 1.11–1.15 | 30 Des 2026 | Tombol ke atas, bilah di Lapor dan Lacak, kartu Lacak ringkas, tutup kuesioner, Scan QR emas | #70 |
| 1.16 | 30 Des 2026 | Bertanya sebelum isian Lapor hilang | #72 |
| 1.17 | 30 Des 2026 | Pertanyaan yang sama dari menu atas dan tombol Kembali | #74 |
| 1.18 | 31 Des 2026 | Akun Dosen dan Dosen Tamu | #76 |
| 1.19 | 1 Jan 2027 | Lapor tanpa akun | #77 |
| 1.20 | 1 Jan 2027 | Rumus lima indikator, tombol Ubah data, header tidak bergeser | #78 |
| 1.21 | 1 Jan 2027 | Menu Daftar Pustaka | #81 |

### Versi pedoman STARS

| Versi | Tanggal | Isi | Sumber |
|---|---|---|---|
| 1.0–1.7 | 20–30 Nov 2026 | Lihat bagian November di bawah | |
| 1.8 | 2 Des 2026 | Integrasi SIMGPS | efb19a1 |
| 1.9 | 3 Des 2026 | Sinkron kalibrasi TRILUX CMMS PLUS | cdd7801 |
| 1.10 | 3 Des 2026 | RCD Nomenklatur | bf45d35 |
| 1.11 | 3 Des 2026 | Sertifikat dari Pustaka Digital TRILUX CMMS PLUS | 97be488 |
| 1.12 | 5 Des 2026 | Rekonsiliasi ASPAK | 356fe6b |
| 1.13 | 7 Des 2026 | Kirim alat ke ASPAK | b659988 |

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

## 2–3 Desember — SIMGPS, TRILUX CMMS PLUS, nomenklatur

- **Integrasi SIMGPS**: sinkron hanya-baca dari GPS Inventory (efb19a1); perbaikan alamat masuk dan keluar (726363c); preventive "Approved" dihitung selesai (e007bce); unduh sertifikat dan laporan kalibrasi (c3a2fb9).
- Notifikasi tugas dan selesai sebagai pengingat (dbb49c5); menu SIMGPS dan TRILUX CMMS PLUS (1af6b1a, 0f03d87); balon kaca di menu samping (467a5f4).
- **Sinkron kalibrasi TRILUX CMMS PLUS**; permintaan dan perintah kerja yang dihapus tidak diimpor ulang (cdd7801); sertifikat dari Pustaka Digital dan tanda nomor seri ganda (97be488).
- **RCD Nomenklatur**: tabel per kategori dan impor data validasi (bf45d35, b172ebc).

## 5–8 Desember — ASPAK, kinerja, notifikasi

- **ASPAK**: rekonsiliasi hanya baca (356fe6b); kirim alat per ruangan dengan pratinjau dan catatan (b659988); perbaikan pengalihan alamat (290044e).
- Kinerja: latar animasi lebih ringan, ringkasan dashboard disimpan 60 detik (caa7898).
- ALLIES: pesan cadangan tidak lagi ditandai AI, kode alat dicocokkan utuh (22ce0e9).
- Tampilan ponsel: header, tombol Bantuan, dan logo (9ef958e, d2896f5, e77cb44).
- **Notifikasi WhatsApp dan email**: konfirmasi pekerjaan, pengingat jadwal dan kalibrasi (c7a4371, 9884ebf).

## 18–20 Desember — nama EMAS, pemisahan elektromedik

- Paket: kolom serapan dari Surat Pesanan (48f2821).
- **EMASCARE berganti nama menjadi EMAS** (Elektromedik: Manajemen Alat dan Servis) (69d69f6).
- Skrip penarik cadangan dan perapian repo (6f8dc4e); SIMGPS mengikuti format asli (9aff4c6).
- EMAS: detail inventaris selengkap STARS (b5c94da).
- **Alat elektromedik dan non-elektromedik dipisah**, kategori alat laboratorium, dan koreksi jenis alat (25c646b, 554eee4, 18622e5, 66af1e5).

## 22–23 Desember — wajah EMAS

- STARS dibuka dari EMAS di tab baru (db7d963); formulir keluhan dan data alat disamakan, bukti foto, video, dan dokumen (d95b473).
- PDF Laporan Kerusakan berkop dengan tanda tangan pelapor dan QR verifikasi (b2894f3); panduan Lapor, tema kaca, presentasi (8f07160, b8f3ea3).
- Label QR baru dan pesan pemeliharaan menunjuk EMAS (68e863d, #1).
- EMAS lebih ringan (8a26fee, 67d19f1); fon disimpan lokal agar pembangunan tidak gagal (bb02536).
- Menu kiri dengan logo hidup (b3de1ee, 7cc0154, c99c56b, 24f7b8e); panduan Lapor 3 langkah dan tampilan HP (5b82ef0, 72ef68b, 8aaec05).
- **CMS Tampilan** khusus Super Administrator (120c111), lalu semua CMS menjadi satu menu (508b572).
- Tampilan HP dan gerak Beranda (3c378f6, 68a764b, 1bc52eb); perbaikan layar kosong saat pindah menu (97b84f8).
- **Sinkron Data** empat sumber: STARS, SIMGPS, TRILUX CMMS PLUS, TRILUX Lite (65aa32f, #3).

## 24 Desember — EMAS sesuai naskah skripsi

- Padanan nomenklatur ASPAK, SIMAK BMD, dan SIERA per nama alat (42e5d0a); sinkron searah dari Google Spreadsheet tiap 15 menit (d0d066f).
- **EMAS disesuaikan dengan naskah skripsi** (0844a34, #4): jadwal inspeksi dan pemeliharaan terencana terpisah dan divalidasi, waktu tanggap dan downtime dihitung sejak laporan masuk, laporan XLSX dan PDF, pemeliharaan promotif, kartu inventaris ruangan, usulan penghapusan.
- Angka Beranda tidak lagi berhenti di 0 (#5).

## 25 Desember — akun pegawai, tampilan 2.0.0 sampai 5.0.0, ALLIES

- **Akun pegawai**, kartu sandi awal, dan peran khusus EMAS (#6); batas salah sandi per akun dan per alamat jaringan (#9).
- **Versi tampilan** dipilih di CMS: 2.0.0 dan 3.0.0 (#7, #8), 4.0.0 Etalase (#12, #14, #15), 5.0.0 Jelajah (#17, #19); suku cadang di Lihat dekat tidak tertutup (#10).
- Profil pengguna dan jendela presentasi (#11); presentasi sesuai akun, unduh PPTX dan PDF (#18).
- **Jadwal ikut hari kerja dan 5 jam efektif** (#13).
- **ALLIES**: asisten baca dan draf di EMAS dan STARS (#20); daftar alat ditutup untuk pengunjung (#21); AI lokal mengikuti hak akses (#24).
- Tombol melayang: letak, ukuran, dan kadar samar (#22, #23, #25–#30).
- Beranda memakai foto monitor GE B650 milik RSUD dan CARESCAPE ONE (#31, #33, #34).

## 26 Desember — halaman Masuk, kuesioner

- Label QR dan stiker kalibrasi asli di monitor B650 (#35).
- **Halaman Masuk dan Daftar baru**, draf Syarat & Ketentuan dan Kebijakan Privasi (#32).
- **Kuesioner Penelitian** menjadi modul EMAS, peran Direktur, profil bertab (#36, #37).
- Galeri putar di CMS dan alat Hamilton C3 di Beranda (#38–#43), lalu Hamilton C3 dilepas dari Beranda (#45, 55286b0); perbaikan Lapor (#41).
- Aturan kerja AI di `AGENTS.md` (#44).

## 29–30 Desember — lapor satu halaman, pedoman, bilah menu

- **Lapor kerusakan satu halaman**, isian terisi berwarna, panduan 15 detik (#46); garis isian jelas di kontras tinggi (#47).
- Daftar CMS Pengguna selalu tampil di HP dan bisa diurutkan (#48); petunjuk lupa sandi (#53).
- **Notifikasi berhasil atau gagal di setiap isian** (#49); ALLIES menyegarkan status akun (#51).
- **Pedoman di dalam aplikasi**, ikut berubah bersama kode dan dijaga uji otomatis (#54).
- Si Denyut di logo, bilah menu setelah masuk akun, bab kuesioner (#57, memuat #50, #55, #56).
- Pilihan maskot ALLIES dan lembar Bantuan (#61, memuat #58, #59, #60); bilah ikon (#62, #63); logo rumah sakit bergantian (#64).
- Tombol ke atas, Scan QR emas, bilah di Lapor dan Lacak, kartu Lacak ringkas, penutupan sementara kuesioner (#70, memuat #65–#69); Scan QR di kontras gelap (#71, #73).
- **Bertanya sebelum isian Lapor hilang** (#72), juga dari menu atas dan tombol Kembali (#74).

## 31 Desember — akun Dosen

- **Peran Dosen dan Dosen Tamu**: melihat EMAS dan hasil penelitian tanpa bisa mengubah data (#76).

## 1 Januari 2027 — lapor tanpa akun, rumus indikator

- **Lapor tanpa akun**: peran pelapor, nama petugas pendamping, kotak informasi hak dan batas wewenang, tombol WhatsApp ruangan. Tombol WhatsApp mati sampai diatur di CMS Pengguna (#77).
- **Rumus lima indikator** beserta contoh dan sumbernya di Beranda dan Laporan; Selesai tepat waktu ikut menghitung perbaikan lewat batas yang belum selesai; tombol Ubah data; header tidak lagi bergeser (#78).
- **Menu Daftar Pustaka**: peraturan dan rujukan yang dipakai EMAS, bagian yang memakainya, dan statusnya per 1 Januari 2027. Uji otomatis menolak peraturan yang disebut EMAS tetapi belum terdaftar (#81).
- **Huruf besar dan HP mendatar**: nama menu di bilah tidak terpotong saat teks diperbesar; tombol kecil di tepi kanan tidak menutupi tautan kaki halaman, di kelima versi tampilan (#81).
- **Lapor di huruf besar**: seluruh alur Lapor membesar dengan perbandingan yang sama; langkah, tombol, isian, dan nama alat tidak terpotong (#81).

## Status per 1 Januari 2027

- **Terpasang di server:** semua sampai #77 (6f3a0a1), dipasang pukul 13.44.
- **Sudah digabung, pemasangan dimulai pukul 13.50:** #78 (263460a).
- **Belum digabung dan belum terpasang:** #16, #52, #75, #79, #81.
- **Ditutup tanpa digabung:** #2; isinya masuk lewat 67d19f1.
