# Codebase Index
> 2026-12-17 · 733 files · ~3.0M tokens total
>
> **How to use:** Read this file first. Navigate to the exact file you need,
> then read only that file. Do not read entire directories.

## Source

**(root)/**
- `next.config.mjs`
- `postcss.config.mjs`
- `tailwind.config.ts`

**deploy\wa/**
- `index.mjs` — Layanan WhatsApp STARS (WA Web lewat Baileys, tanpa gateway berbayar).

**prisma/**
- `seed.ts` — Seed basis data dari prisma/data/paket.json (hasil scripts/konversi-rkpbu.py).

**public/**
- `sw.js`

**scripts/**
- `impor-jadwal-ipm.ts` — Memasukkan jadwal IPM SP PO-B-261126-002 (PT Global Promedika Service, 9–11 Des 2026) ke Perintah Kerja (jenis Preventif).
- `impor-trilux-mysql.ts` — Impor master TRILUX (MySQL) → STARS: rekanan, kalibrator, SKP (sistem kredit poin), master tugas (+ suku cadang), penerimaan alat.
- `konversi-rkpbu.py` — norm, match_unit, kategori_dari, find_header, col_index, to_num, to_bool, main
- `siapkan-env.js` — Menyiapkan berkas .env untuk pemula: salin dari .env.example bila belum ada,
- `simgps-sync.ts` — Sinkron SIMGPS dari baris perintah.
- `sinkron.ts` — Mengirim seluruh data paket dari server INI (intranet) ke server internet.
- `terapkan-emascare-trilux.py` — baca, tulis, sisip
- `terapkan-fase-a-e.py` — baca, tulis, sisip_di_model
- `terapkan-fase-f.py` — baca, tulis
- `terapkan-fase-i.py` — baca, tulis

**src/**
- `auth.config.ts` — authConfig
- `auth.ts`
- `instrumentation-node.ts` — SQLite: mode WAL (baca & tulis tidak saling menunggu) + tunggu kunci 5 detik — tetap gesit dengan ribuan alat & banyak pengguna. · mulai
- `instrumentation.ts` — Dijalankan sekali saat server Next.js mulai. · register
- `middleware.ts` — hostImms, config, default:middleware

**src\app/**
- `layout.tsx` — metadata, viewport, default:RootLayout
- `manifest.ts` — default:manifest
- `page.tsx` — dynamic, default:DashboardPage
- `template.tsx` — default:Template

**src\app\(perencanaan)/**
- `layout.tsx` — default:PerencanaanLayout

**src\app\(perencanaan)\data/**
- `page.tsx` — metadata, dynamic, default:DataPage

**src\app\(perencanaan)\data\lihat\[slug]/**
- `page.tsx` — metadata, dynamic, default:LihatDokumen

**src\app\(perencanaan)\nilai/**
- `page.tsx` — metadata, dynamic, default:NilaiPage

**src\app\(perencanaan)\paket/**
- `page.tsx` — metadata, dynamic, default:PaketPage

**src\app\(perencanaan)\rkbu/**
- `page.tsx` — metadata, dynamic, default:RkbuPage

**src\app\(perencanaan)\rkbu\[id]/**
- `page.tsx` — generateMetadata, dynamic, default:RkbuDokumenPage

**src\app\(perencanaan)\rkbu\baru/**
- `page.tsx` — metadata, dynamic, default:RkbuBaruPage

**src\app\(sifarmalkes)/**
- `layout.tsx` — default:SifarmalkesLayout

**src\app\(sifarmalkes)\kalender/**
- `actions.ts` — buatTautanKalender, kirimKeEmail, StatusAksi
- `kalender-klien.tsx` — KalenderKlien
- `page.tsx` — metadata, dynamic, default:KalenderPage

**src\app\(sifarmalkes)\kalibrasi/**
- `page.tsx` — metadata, dynamic, default:KalibrasiPublikPage

**src\app\(sifarmalkes)\lapor/**
- `lapor-form.tsx` — LaporForm, SaranLokasi, AlatQr
- `page.tsx` — metadata, dynamic, default:LaporPage
- `sukses-lapor.tsx` — SuksesLapor, RingkasanLapor

**src\app\(sifarmalkes)\pemeliharaan/**
- `page.tsx` — metadata, dynamic, default:PemeliharaanPublikPage

**src\app\(sifarmalkes)\peminjaman/**
- `actions.ts` — ajukanPeminjaman, langkahPeminjaman
- `page.tsx` — metadata, dynamic, default:PeminjamanPage

**src\app\about/**
- `page.tsx` — metadata, default:AboutPage

**src\app\about\pedoman/**
- `page.tsx` — metadata, default:PedomanPage

**src\app\admin/**
- `layout.tsx` — metadata, dynamic, default:AdminLayout
- `page.tsx` — default:AdminIndex

**src\app\admin\alat/**
- `actions.ts` — klasifikasiOtomatis, buatRuangan, buatAlat, ubahAlat, kategorikanOtomatis, StatusAksi
- `page.tsx` — metadata, dynamic, default:AlatPage

**src\app\admin\analitik/**
- `page.tsx` — metadata, dynamic, default:AnalitikPage

**src\app\admin\aspak/**
- `actions.ts` — simpanProfil, imporStandar, hapusStandar, isiDaftarBawaan, simpanIzin, simpanPrasarana, simpanNakes, hapusNakes +2
- `page.tsx` — metadata, dynamic, default:AspakPage

**src\app\admin\aspak-rekon/**
- `actions.ts` — bacaUlangSekarang, tautkanAspak, benarkanAspak, lepasAspak, aturAbaikanAspak, abaikanBmhpRuangan
- `page.tsx` — metadata, dynamic, default:AspakRekonPage

**src\app\admin\aspak-rekon\kirim/**
- `actions.ts` — simpanPetaRuang, hapusPetaRuang, simpanPetaJenis, hapusPetaJenis, kirimAspak
- `page.tsx` — metadata, dynamic, default:KirimAspakPage

**src\app\admin\aspak-rekon\unduh/**
- `route.ts` — GET, dynamic, runtime

**src\app\admin\audit/**
- `actions.ts` — buatAudit, catatAuditItem, cariKodeAudit, selesaikanAudit, StatusAksi
- `page.tsx` — metadata, dynamic, default:AuditPage

**src\app\admin\bobot/**
- `page.tsx` — metadata, dynamic, default:BobotPage

**src\app\admin\depresiasi/**
- `actions.ts` — simpanInflasi, hapusInflasi
- `page.tsx` — metadata, dynamic, default:DepresiasiPage

**src\app\admin\dokumen/**
- `page.tsx` — metadata, dynamic, default:DokumenPage

**src\app\admin\dokumen\[kode]/**
- `page.tsx` — metadata, dynamic, default:KelolaDokumenPage

**src\app\admin\ekspor/**
- `page.tsx` — metadata, dynamic, default:EksporPage

**src\app\admin\htm/**
- `actions.ts` — ajukanPenghapusan, langkahPenghapusan
- `page.tsx` — metadata, dynamic, default:HtmPage

**src\app\admin\impor/**
- `bagian.tsx` — default:ImporBagian
- `page.tsx` — default:ImporPage

**src\app\admin\jadwal/**
- `actions.ts` — buatJadwal, ubahJadwal, buatWoDariJadwal, buatSemuaJatuhTempo, StatusAksi
- `page.tsx` — metadata, dynamic, default:JadwalPage

**src\app\admin\jadwal-massal/**
- `actions.ts` — jadwalkanMassal
- `page.tsx` — metadata, dynamic, default:JadwalMassalPage

**src\app\admin\jdih/**
- `actions.ts` — simpanPeraturan, aksiPeraturan
- `page.tsx` — metadata, dynamic, default:CmsJdih

**src\app\admin\kalibrasi/**
- `page.tsx` — metadata, dynamic, default:KalibrasiPage

**src\app\admin\karyawan-ai/**
- `actions.ts` — simpanJadwalKaryawan, jalankanSekarang, StatusKai
- `page.tsx` — metadata, dynamic, default:KaryawanAiPage

**src\app\admin\kinerja/**
- `page.tsx` — metadata, dynamic, default:KinerjaPage

**src\app\admin\kir/**
- `actions.ts` — tandatanganiKir, resetKir
- `page.tsx` — metadata, dynamic, default:KirPage

**src\app\admin\label-inspeksi/**
- `page.tsx` — metadata, dynamic, default:LabelInspeksiPage

**src\app\admin\lembar-kerja/**
- `actions.ts` — simpanLK, putuskanLK, hapusLK, tambahPromotif, hapusPromotif, simpanTemplate
- `data.ts` — alatUntukLK, isiDariTemplate
- `formulir.tsx` — FormulirLK
- `page.tsx` — metadata, dynamic, default:LembarKerjaPage

**src\app\admin\lembar-kerja\[nomor]/**
- `page.tsx` — generateMetadata, dynamic, default:DetailLK

**src\app\admin\lembar-kerja\baru/**
- `page.tsx` — metadata, dynamic, default:BaruLK

**src\app\admin\lembar-kerja\template/**
- `page.tsx` — metadata, dynamic, default:TemplateLK

**src\app\admin\log/**
- `page.tsx` — metadata, dynamic, default:LogPage

**src\app\admin\logbook/**
- `actions.ts` — simpanAsetTambahan
- `page.tsx` — metadata, dynamic, default:LogBookPage

**src\app\admin\logistik/**
- `actions.ts` — catatJemput, gudangkanAtauKembalikan, usulHapus
- `page.tsx` — metadata, dynamic, default:LogistikPage

**src\app\admin\master/**
- `actions.ts` — simpanRekanan, hapusRekanan, simpanMerk, simpanTipe, hapusMerkTipe
- `page.tsx` — metadata, dynamic, default:MasterPage

**src\app\admin\monitoring/**
- `page.tsx` — metadata, dynamic, default:AdminMonitoringPage

**src\app\admin\mutasi/**
- `actions.ts` — ajukanMutasi, putuskanMutasi, terimaMutasi, batalkanMutasi, StatusMutasi
- `page.tsx` — metadata, dynamic, default:MutasiPage

**src\app\admin\mutasi\[nomor]/**
- `page.tsx` — metadata, dynamic, default:BeritaAcara

**src\app\admin\nomenklatur/**
- `actions.ts` — imporNomenklatur
- `page.tsx` — metadata, dynamic, default:NomenklaturAdmin

**src\app\admin\pemeliharaan/**
- `actions.ts` — ubahStatusPermintaan, buatPerintahDariPermintaan, ubahPerintah, hapusPemeliharaan, StatusAksi
- `page.tsx` — metadata, dynamic, default:PemeliharaanPage

**src\app\admin\penerimaan/**
- `actions.ts` — simpanPenerimaan, tautkanAlat, lepasAlat, unggahBerkas, hapusBerkas
- `page.tsx` — metadata, dynamic, default:PenerimaanPage

**src\app\admin\pengadaan/**
- `actions.ts` — ajukanUsulan, batalkanUsulan, verifikasiUsulan, simpanPagu
- `page.tsx` — metadata, dynamic, default:PengadaanPage

**src\app\admin\pengetahuan/**
- `actions.ts` — hapusDokumen
- `page.tsx` — metadata, dynamic, default:Page

**src\app\admin\pengguna/**
- `actions.ts` — buatPengguna, ubahPengguna, setelUlangSandi, setujuiPendaftar, tolakPendaftar, simpanKontakPengguna, StatusAksi
- `page.tsx` — metadata, dynamic, default:PenggunaPage

**src\app\admin\perencanaan/**
- `actions.ts` — simpanPersen
- `page.tsx` — metadata, dynamic, default:PerencanaanPage

**src\app\admin\peta-modul/**
- `page.tsx` — metadata, dynamic, default:PetaModulPage

**src\app\admin\rating/**
- `actions.ts` — beriRating, setujuiWo
- `page.tsx` — metadata, dynamic, default:RatingPage

**src\app\admin\regulasi/**
- `matriks-hta.tsx` — MatriksHta
- `page.tsx` — metadata, dynamic, default:RegulasiPage

**src\app\admin\ruangan-aspak/**
- `actions.ts` — simpanPadanan, isiOtomatis
- `page.tsx` — metadata, dynamic, default:RuanganAspakPage

**src\app\admin\simgps/**
- `actions.ts` — sinkronSekarang, tautkanAlat, buatAlatDariSimgps, abaikanAlat, simpanAlias, lepasAlias
- `page.tsx` — metadata, dynamic, default:SimgpsPage

**src\app\admin\sistem/**
- `actions.ts` — hapusDataPaket, simpanWaAdmin, putuskanWaAksi, ujiWaAksi, StatusAksi
- `page.tsx` — metadata, dynamic, default:SistemPage

**src\app\admin\situs/**
- `actions.ts` — simpanInfo, tambahPengumuman, ubahPengumuman, tambahItem, ubahItem
- `page.tsx` — metadata, dynamic, default:SitusPage

**src\app\admin\status-kalibrasi/**
- `page.tsx` — metadata, dynamic, default:StatusKalibrasiPage

**src\app\admin\stok/**
- `actions.ts` — simpanBarang, catatMutasi, StatusAksi
- `page.tsx` — metadata, dynamic, default:StokPage

**src\app\admin\triluxplus/**
- `actions.ts` — sinkronTpSekarang, tautkanTp, aturStatusTp
- `page.tsx` — metadata, dynamic, default:TriluxPlusPage

**src\app\admin\tugas/**
- `actions.ts` — simpanTugas, hapusTugas, simpanSkp, hapusSkp
- `page.tsx` — metadata, dynamic, default:TugasPage

**src\app\admin\user-system/**
- `actions.ts` — simpanAksesPeran, StatusUs
- `bagian.tsx` — default:UserSystemBagian
- `page.tsx` — default:UserSystemPage

**src\app\akun/**
- `actions.ts` — ubahSandiSendiri, simpanNotifSaya, StatusSandi, StatusNotif
- `atur-notifikasi.tsx` — AturNotifikasi
- `page.tsx` — metadata, dynamic, default:AkunPage
- `pengaturan-perangkat.tsx` — PengaturanPerangkat
- `ubah-sandi.tsx` — UbahSandi

**src\app\alat/**
- `dokumen-alat-panel.tsx` — DokumenAlatPanel, DokumenRingkas
- `foto-alat.tsx` — FotoAlat
- `page.tsx` — generateMetadata, dynamic, default:DetailAlatPage

**src\app\allies/**
- `page.tsx` — metadata, dynamic, default:AlliesPage

**src\app\allies\kantor/**
- `page.tsx` — metadata, dynamic, default:Page

**src\app\api\admin\alat\[id]\foto/**
- `route.ts` — POST, DELETE, dynamic, runtime

**src\app\api\admin\alat\dokumen/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\alat\dokumen\[id]/**
- `route.ts` — DELETE, dynamic, runtime

**src\app\api\admin\alat\dokumen\massal/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\alat\label/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\cadangan/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\dokumen/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\dokumen\[id]/**
- `route.ts` — DELETE, dynamic, runtime

**src\app\api\admin\gsheet/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\hta/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\hta\[id]/**
- `route.ts` — PUT, DELETE, dynamic, runtime

**src\app\api\admin\hta\[id]\foto/**
- `route.ts` — POST, DELETE, dynamic, runtime

**src\app\api\admin\htm\penghapusan\[nomor]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\htm\uji-terima\[id]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\impor/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\impor-alat/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\kalibrasi/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\kalibrasi\[id]/**
- `route.ts` — PATCH, DELETE, dynamic, runtime

**src\app\api\admin\kalibrasi\[id]\sertifikat/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\kalibrasi\baca/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\kalibrasi\impor/**
- `route.ts` — GET, POST, dynamic, runtime

**src\app\api\admin\kalibrasi\label/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\kalibrasi\laporan/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\kir\[ruanganId]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\label-inspeksi/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\lembar-kerja\[nomor]\pdf/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\monitoring\alarm\[id]/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\monitoring\demo/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\monitoring\impor/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\monitoring\inspeksi/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\monitoring\lokasi/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\monitoring\lokasi\[id]/**
- `route.ts` — PUT, DELETE, dynamic, runtime

**src\app\api\admin\monitoring\lokasi\[id]\bacaan/**
- `route.ts` — DELETE, dynamic, runtime

**src\app\api\admin\monitoring\sensor/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\monitoring\sensor\[id]/**
- `route.ts` — PUT, DELETE, dynamic, runtime

**src\app\api\admin\monitoring\sensor\[id]\token/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\monitoring\uji/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\pengetahuan/**
- `route.ts` — POST, dynamic

**src\app\api\admin\pengetahuan\web/**
- `route.ts` — POST, dynamic, maxDuration

**src\app\api\admin\rkbu/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\rkbu\[id]/**
- `route.ts` — PUT, DELETE, dynamic, runtime

**src\app\api\admin\rkbu\gambar/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\admin\template/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\admin\template-alat/**
- `route.ts` — GET, dynamic

**src\app\api\admin\tte/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\akses-saya/**
- `route.ts` — GET, dynamic

**src\app\api\alat\cari/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\alat\dokumen\[id]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\alat\foto\[nama]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\allies/**
- `route.ts` — GET, POST, dynamic, maxDuration

**src\app\api\allies\draf/**
- `route.ts` — POST (Setuju/Batal draf), dynamic, runtime

**src\app\api\auth\[...nextauth]/**
- `route.ts` — runtime

**src\app\api\dataset\[slug]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\dokumen\[id]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\filter-options/**
- `route.ts` — GET, dynamic

**src\app\api\hta\cari/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\imms\laporan/**
- `route.ts` — GET, dynamic

**src\app\api\imms\penghapusan/**
- `route.ts`

**src\app\api\imms\promotif\[berkas]/**
- `route.ts`

**src\app\api\integrasi\alat/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\integrasi\allies/**
- `route.ts` — GET, POST, dynamic, maxDuration

**src\app\api\integrasi\kegiatan/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\integrasi\permintaan/**
- `route.ts` — POST, GET, dynamic, runtime

**src\app\api\iot\bacaan/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\jdih\[id]\berkas/**
- `route.ts` — GET, runtime

**src\app\api\kalender\[token]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\kalibrasi\[id]\sertifikat/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\kalibrasi\ekspor/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\kalibrasi\presentasi/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\lapor/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\lapor\[nomor]\pdf/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\lapor\[nomor]\setujui/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\lapor\lacak/**
- `route.ts` — POST, dynamic, runtime

**src\app\api\monitoring\[kode]\ekspor/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\nilai-per-kategori/**
- `route.ts` — GET, dynamic

**src\app\api\nilai-per-tahun/**
- `route.ts` — GET, dynamic

**src\app\api\nilai-per-unit/**
- `route.ts` — GET, dynamic

**src\app\api\notifikasi/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\paket/**
- `route.ts` — GET, dynamic

**src\app\api\pedoman/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\pemeliharaan\foto\[nama]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\pemeliharaan\wo\[id]\pdf/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\peminjaman\[nomor]\pdf/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\penerimaan\berkas\[id]/**
- `route.ts` — GET

**src\app\api\qr\alat/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\ringkasan/**
- `route.ts` — GET, dynamic

**src\app\api\rkbu\gambar\[nama]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\rkbu\paket/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\simgps\lembar-kerja\[id]/**
- `route.ts` — GET, dynamic, runtime

**src\app\api\situs/**
- `route.ts` — GET, dynamic

**src\app\api\situs\gambar\[nama]/**
- `route.ts` — GET, runtime

**src\app\api\status-sinkron/**
- `route.ts` — GET, dynamic

**src\app\api\sync/**
- `route.ts` — GET, POST, dynamic, runtime

**src\app\avicenna/**
- `page.tsx` — metadata, default:AvicennaPage

**src\app\cmms/**
- `page.tsx` — metadata, dynamic, default:Page

**src\app\daftar/**
- `page.tsx` — metadata, dynamic, default:DaftarPage

**src\app\dalam-pengembangan/**
- `page.tsx` — metadata, default:DalamPengembanganPage

**src\app\dashboard-3d/**
- `page.tsx` — metadata, dynamic, default:Page

**src\app\hta/**
- `layout.tsx` — default:HtaLayout
- `page.tsx` — metadata, dynamic, default:HtaPage

**src\app\hta\banding/**
- `page.tsx` — generateMetadata, dynamic, default:BandingPage

**src\app\imms/**
- `actions-trilux.ts` — kirimPesanKeluhan, nilaiPerbaikan, ajukanPermintaanAlat, batalkanPermintaanAlat, putuskanPermintaanAlat, catatTerpenuhi
- `actions.ts` — simpanEm, hitungUlangSemua, buatPerintahJadwal, buatInspeksiAlat, selesaikanTerencana, simpanInspeksi, buatKeluhan, terimaKeluhan +2
- `layout.tsx` — metadata, default:ImmsLayout
- `actions-promotif.ts`

**src\app\imms\(app)/**
- `error.tsx` — default:Galat
- `layout.tsx` — dynamic, default:Layout
- `page.tsx` — default:Beranda

**src\app\imms\(app)\akun/**
- `actions.ts` — simpanProfilSaya, aturStatusSaya, simpanFotoSaya, hapusFotoSaya
- `page.tsx` — metadata, default:AkunEmas

**src\app\imms\(app)\audit/**
- `page.tsx` — default:Audit

**src\app\imms\(app)\daftar-pustaka/**
- `page.tsx` — metadata, default:HalamanDaftarPustaka

**src\app\imms\(app)\data-alat/**
- `page.tsx` — metadata, default:DataAlat

**src\app\imms\(app)\data-alat\impor/**
- `page.tsx`

**src\app\imms\(app)\inspeksi/**
- `page.tsx` — default:Inspeksi

**src\app\imms\(app)\inventaris/**
- `page.tsx` — default:Inventaris

**src\app\imms\(app)\inventaris\[kode]/**
- `page.tsx` — default:Detail

**src\app\imms\(app)\jadwal/**
- `page.tsx` — default:Jadwal

**src\app\imms\(app)\kalibrasi/**
- `page.tsx` — default:Kalibrasi

**src\app\imms\(app)\keluhan/**
- `page.tsx` — default:Keluhan

**src\app\imms\(app)\keluhan\[nomor]/**
- `page.tsx` — dynamic, default:PercakapanKeluhan

**src\app\imms\(app)\kir/**
- `page.tsx`

**src\app\imms\(app)\laporan/**
- `page.tsx` — default:Laporan

**src\app\imms\(app)\nomenklatur/**
- `page.tsx` — default:Nomenklatur (perbandingan ASPAK, SIMAK BMD, SIERA, STARS, EMAS)

**src\app\imms\(app)\nilai-em/**
- `page.tsx` — default:NilaiEm

**src\app\imms\(app)\notifikasi/**
- `page.tsx` — metadata, default:NotifikasiEmas

**src\app\imms\(app)\penghapusan/**
- `page.tsx`

**src\app\imms\(app)\penilaian/**
- `page.tsx` — metadata, default:Penilaian

**src\app\imms\(app)\perbaikan/**
- `page.tsx` — default:Perbaikan

**src\app\imms\(app)\perbaikan\[nomor]/**
- `page.tsx` — default:DetailWo

**src\app\imms\(app)\permintaan-alat/**
- `page.tsx` — metadata, dynamic, default:PermintaanAlat

**src\app\imms\(app)\persetujuan/**
- `page.tsx` — default:Persetujuan

**src\app\imms\(app)\pindai/**
- `page.tsx` — default:Pindai

**src\app\imms\(app)\promotif/**
- `form-promotif.tsx`
- `page.tsx`

**src\app\imms\(app)\sinkron/**
- `page.tsx` — metadata, default:Sinkron

**src\app\imms\(app)\suku-cadang/**
- `page.tsx` — default:SukuCadang

**src\app\imms\(app)\terencana/**
- `page.tsx` — default:Terencana

**src\app\imms\(publik)/**
- `layout.tsx` — default:LayoutPublik

**src\app\imms\(publik)\lapor/**
- `page.tsx`

**src\app\imms\(publik)\riwayat/**
- `page.tsx`

**src\app\imms\login/**
- `form.tsx` — FormMasuk
- `page.tsx` — metadata, dynamic, default:Page

**src\app\imms\tamu/**
- `route.ts` — GET, dynamic

**src\app\jdih/**
- `page.tsx` — metadata, dynamic, default:JdihPage

**src\app\jdih\[id]/**
- `page.tsx` — generateMetadata, dynamic, default:DetailPeraturan

**src\app\login/**
- `actions.ts` — masuk, keluar, StatusLogin
- `akun-actions.ts` — daftar, mintaSetelUlang, setelSandiBaru, StatusAkun
- `login-form.tsx` — LoginForm
- `page.tsx` — metadata, dynamic, default:LoginPage

**src\app\lupa-sandi/**
- `page.tsx` — metadata, default:LupaSandiPage

**src\app\monitoring/**
- `page.tsx` — metadata, dynamic, default:MonitoringPage

**src\app\monitoring\[kode]/**
- `page.tsx` — generateMetadata, dynamic, default:DetailMonitoringPage

**src\app\nomenklatur/**
- `page.tsx` — metadata, dynamic, default:NomenklaturPage

**src\app\notifikasi/**
- `notifikasi-klien.tsx` — NotifikasiKlien
- `page.tsx` — metadata, dynamic, default:NotifikasiPage

**src\app\perjalanan/**
- `page.tsx` — metadata, dynamic, default:PerjalananPage

**src\app\riwayat/**
- `page.tsx` — metadata, dynamic, default:RiwayatPage
- `riwayat-klien.tsx` — RiwayatKlien, Aktivitas

**src\app\setel-sandi/**
- `page.tsx` — metadata, dynamic, default:SetelSandiPage

**src\app\smart-mfk/**
- `actions.ts` — sinkronSmartMfk
- `page.tsx` — metadata, dynamic, default:SmartMfkPage

**src\app\tracking/**
- `page.tsx` — metadata, dynamic, default:TrackingPage

**src\app\verifikasi/**
- `page.tsx` — metadata, dynamic, default:VerifikasiPage

**src\components\admin/**
- `admin-tabs.tsx` — AdminSubMenu, AdminTabs, TabAdmin, SubMenuAdmin
- `ambil-gsheet.tsx` — AmbilGsheet
- `atur-wa-admin.tsx` — AturWaAdmin
- `audit-manager.tsx` — DaftarAudit, LembarAudit, RingkasAudit, BarisAudit
- `flash.tsx` — Flash
- `hapus-data-paket.tsx` — HapusDataPaket
- `impor-alat-form.tsx` — ImporAlatForm
- `impor-form.tsx` — ImporForm
- `karyawan-ai.tsx` — KaryawanAiPanel
- `kontak-pengguna.tsx` — KontakPengguna
- `mutasi-panel.tsx` — MutasiPanel
- `panel-wa.tsx` — PanelWa
- `pengguna-form.tsx` — FormPenggunaBaru, BarisPengguna, BarisPendaftar
- `slot-dokumen.tsx` — SlotDokumen
- `stok-manager.tsx` — StokManager, Barang
- `sub-tab.tsx` — SubTab
- `tombol-cetak.tsx` — TombolCetak
- `unggah-massal-dokumen.tsx` — UnggahMassalDokumen
- `user-system.tsx` — UserSystem

**src\components\akun/**
- `bingkai-akun.tsx` — BingkaiAkun, PesanAkun
- `form-akun.tsx` — FormDaftar, FormLupa, FormSetelSandi
- `robot-login.tsx` — RobotLogin, ModeRobot

**src\components\allies/**
- `asisten.tsx` — tombol & panel ALLIES mengambang, dipasang sekali di AppShell (EMAS + STARS) · AsistenAllies
- `diagram-siklus.tsx` — DiagramSiklus
- `kantor-ai.tsx` — KantorAI
- `kartu-draf.tsx` — kartu draf dengan tombol Setuju/Batal · KartuDraf
- `obrolan-allies.tsx` — ObrolanAllies
- `suara.ts` — suara browser (Web Speech API) · useSuara, bacakan, diamkan, teksLisan

**src\components\avicenna/**
- `simulasi-vr.tsx` — SimulasiVr

**src\components\beranda/**
- `gulir-halus.tsx` — GulirHalus
- `karyawan-publik.tsx` — KaryawanPublik
- `panggung.tsx` — Panggung, DataPanggung
- `robot-allies.tsx` — RobotAllies
- `slideshow-hero.tsx` — SlideshowHero, SlideHero

**src\components\charts/**
- `bar-list-chart.tsx` — BarListChart
- `category-donut.tsx` — CategoryDonut, CHART_COLORS
- `tahun-chart.tsx` — TahunChart

**src\components\dashboard/**
- `batang-hitung.tsx` — BatangHitung
- `chart-card.tsx` — ChartCard
- `dashboard-3d.tsx` — Dashboard3D
- `data-terbaru.tsx` — DataTerbaru
- `filter-bar.tsx` — FilterBar
- `lapor-cta.tsx` — LaporCta
- `package-table.tsx` — PackageTable, Pengurutan
- `page-header.tsx` — PageHeader
- `pagination.tsx` — Pagination
- `paket-toolbar.tsx` — PaketToolbar
- `perbandingan-tahap.tsx` — PerbandinganTahap
- `perencanaan-tabs.tsx` — PerencanaanTabs
- `presentasi.tsx` — TombolPresentasi
- `sialkes-tabs.tsx` — SialkesTabs
- `sifarmalkes-tabs.tsx` — SifarmalkesTabs
- `stat-card.tsx` — StatCard
- `status-badge.tsx` — StatusBadge
- `tombol-bagikan.tsx` — TombolBagikan

**src\components\hta/**
- `banding-hta.tsx` — BandingHta
- `cari-produk.tsx` — useCariProduk, FotoProduk, BarisSaranProduk, PilihBanding
- `editor-produk.tsx` — EditorProduk, produkKosong, ProdukForm
- `tambah-kandidat.tsx` — TambahKandidat

**src\components\imms\baru/** (tampilan EMAS 2.0.0 ke atas; versi dipilih di CMS Tampilan, 1.0.0 memakai shell.tsx; 4.0.0 memakai menu-etalase, beranda-etalase, gambar-alat, gerak-etalase, etalase.css; 5.0.0 memakai menu-etalase, beranda-jelajah, simulasi, etalase.css + jelajah.css)
- `kerangka.tsx` — KerangkaBaru, KerangkaPublikBaru
- `menu-atas.tsx` — MenuAtas
- `menu-konteks.tsx` — MenuKonteks, PilMenu, KakiMenu
- `beranda.tsx` — BerandaBaru
- `gerak.ts` — pasangGerak (semua animasi Beranda)
- `model-monitor.js` — Model (monitor pasien 3D di canvas)
- `isi.ts`, `gambar.tsx`, `pemasang.tsx`, `kerangka.css`, `beranda.css`

**src\components\imms/**
- `cetak.tsx` — TombolCetak
- `daftar-wo.tsx` — DaftarWo
- `dek-slide.tsx` — Slideshow di jendela bergaya macOS · DekSlide, Angka
- `dock.tsx` — DockEmas
- `favicon-emas.tsx` — FaviconEmas
- `hapus-konfirmasi.tsx` — HapusKonfirmasi
- `logo.tsx` — LogoEmas
- `lonceng.tsx` — Lonceng
- `pindai-kamera.tsx` — PindaiKamera, BUKA_PINDAI
- `shell.tsx` — judulHalaman, ImmsShell
- `tautan-tamu.tsx` — TautanTamu
- `ui.tsx` — Kartu, Cari, Kosong, Tabel, Hal, Lencana
- `form-aksi.tsx`
- `lembar-inspeksi.tsx`

**src\components\kalibrasi/**
- `grafik.tsx` — Grafik ringan (HTML/CSS, tanpa pustaka) untuk menu Pengujian dan Kalibrasi. · LencanaStatus, BatangStatus, KolomSatuSeri, BatangPeringkat, KolomTahun, BatangTipis, WARNA_SERI, STATUS_VIS

**src\components\layout/**
- `aksesibilitas.tsx` — Aksesibilitas
- `aksi-samar.tsx` — AksiSamar
- `app-shell.tsx` — AppShell
- `bilah-situs.tsx` — BilahAtas, KontakSitus, EtalaseSitus, KembaliKeAtas, PopupPengumuman
- `favicon-animasi.tsx` — FaviconAnimasi
- `footer.tsx` — Footer
- `header.tsx` — Header
- `logo-animasi.tsx` — LogoIkon, LogoAnimasi, LogoTegak
- `logo-bergantian.tsx` — LogoBergantian
- `logo.tsx` — Logo, LogoFull
- `menu-aplikasi.tsx` — MenuAplikasi
- `menu-bawah.tsx` — MenuBawah
- `mobile-nav.tsx` — MobileNav
- `pasang-aplikasi.tsx` — PasangAplikasi
- `qr-scan.tsx` — QrScan
- `sidebar-nav.tsx` — SidebarNav
- `sidebar.tsx` — Sidebar
- `status-sinkron.tsx` — StatusSinkron
- `tampilan.tsx` — TombolTampilan, LatarGalaksi, LatarGerbang
- `use-akses.ts` — useMenuTertutup, PenjagaAkses, menuTertutup
- `use-notifikasi.ts` — lacakLaporanSaya, useNotifikasi, StatusLaporanSaya
- `use-situs.ts` — useSitus

**src\components\monitoring/**
- `aksi.tsx` — Pesan, TombolCetak, TombolInspeksi, AkuiAlarm, AlarmUntukAkui, kirim
- `grafik.tsx` — LencanaStatus, MeterRentang, GrafikGaris, KeteranganZona, TitikSeri
- `jam-langsung.tsx` — JamLangsung
- `kalender-harian.tsx` — KalenderHarian
- `kartu-lokasi.tsx` — PilStatus, Penggeser, KartuLokasiPantau
- `monitoring-manager.tsx` — MonitoringManager, LokasiCms, SensorCms
- `pemantau-langsung.tsx` — PemantauLangsung, AlarmPemberitahuan
- `tombol-demo.tsx` — TombolDemo

**src\components\pemeliharaan/**
- `alat-manager.tsx` — RuanganRingkas, Alat
- `cari-alat.tsx` — cariAlat, useSaranAlat, FotoKecilAlat, BarisSaranAlat, AlatSaran
- `impor-sertifikat.tsx` — ImporSertifikat
- `inventaris-alat.tsx` — InventarisAlat, JANGKAR_INVENTARIS, ParamInventaris
- `jadwal-manager.tsx` — JadwalManager, Jadwal
- `kalibrasi-manager.tsx` — KalibrasiManager, AlatPilihan, CatatanKalibrasi, PerluPerhatian
- `kebutuhan-sparepart.tsx` — KebutuhanSparepart
- `perintah-panel.tsx` — PerintahPanel, Perintah
- `permintaan-panel.tsx` — PermintaanPanel, Permintaan
- `qr-alat.tsx` — QrAlat
- `ringkas-inventaris.tsx` — RingkasInventaris, PeringatanSeriGanda
- `tombol-hapus.tsx` — TombolHapus
- `tombol-ikatemi.tsx` — TombolIkatemi
- `tombol-kategori.tsx` — TombolKategori

**src\components\perjalanan/**
- `adegan.tsx` — AdeganPerjalanan, Tahap
- `gedung.tsx` — Primitif isometrik + eksterior gedung RSUD Cipayung untuk adegan /perjalanan. · Balok, Orang, LuarBelakang, Menara, LuarDepan, S, P, pts

**src\components\rkbu/**
- `ambil-paket.tsx` — AmbilPaket, OpsiRkbu
- `bingkai-cetak.tsx` — BingkaiCetak, BingkaiApi
- `dokumen-rkbu.tsx` — Tampilan dokumen RKBU/RKPBU (dirender di dalam iframe agar CSS cetak terpisah dari aplikasi). · gayaCetak, DokumenRkbu
- `editor-rkbu.tsx` — EditorRkbu
- `ekspor-excel.ts` — unduhExcelRkbu
- `hapus-dokumen.tsx` — HapusDokumenRkbu

**src\components\tracking/**
- `segarkan-otomatis.tsx` — SegarkanOtomatis

**src\components\ui/**
- `badge.tsx` — Badge, BadgeProps
- `button.tsx` — ButtonProps, Button, buttonVariants
- `card.tsx` — Card, CardHeader, CardTitle, CardDescription, CardContent
- `combobox.tsx` — Sorot, Combobox
- `input-sandi.tsx` — InputSandi
- `input.tsx` — Input
- `select.tsx` — Select native yang distilkan; dapat diganti Radix Select pada fase berikutnya. · Select
- `skeleton.tsx` — Skeleton
- `table.tsx` — Table, TableHeader, TableBody, TableRow, TableHead, TableCell

**src\lib/**
- `akses.ts` — unitTerkunci
- `aksi-admin.ts` — s, pesan, modeBaca, pesanZod, tglWib, inputTgl, tgl, rp +1
- `alamat.ts` — Alamat (origin) STARS yang sedang dipakai browser — localhost, IP LAN, atau alamat https Tailscale/domain. · asalPermintaan, tujuanAman, urlLogin, normalAlamat, alamatQr, tautanLapor, tautanAlat
- `alat-berkas.ts` — simpanFotoAlat, hapusFotoAlat, periksaDokumenAlat, simpanDokumenAlat, hapusDokumenAlatJikaYatim, folderFotoAlat, folderDokumenAlat, POLA_FOTO_ALAT +2
- `alat-ganda.ts` — Alat "Ganda (double)": nomor seri yang sama dipakai lebih dari satu alat. · kunciSeri, kelompokGanda, petaGanda, kembaranSeri, LABEL_GANDA
- `allies-ai.ts` — adaKode, jawabAI, aiAktif, labelAi, keBlok, Riwayat
- `allies-akses.ts` — hak akses asisten = hak akses akun · aksesAllies, hitungAkses, AksesAllies
- `allies-asisten.ts` — asisten ALLIES EMAS & STARS: aturan (0 token) → AI bila diizinkan → mesin lama · tanyaAsisten, saranAwal
- `allies-contoh.ts` — data karangan mode uji, tanpa prisma · bacaContoh, drafContoh, ALAT_CONTOH
- `allies-data.ts` — fungsi baca data dibatasi hak akses, tanpa nama pelapor/isi keluhan · bacaData, cariAlat, whereAlat
- `allies-draf-jenis.ts` — jenis & isian draf (aman di browser) · JENIS_DRAF, KODE_DRAF, periksaIsian
- `allies-draf.ts` — siapkan, setujui (sekali jalan, lewat server action EMAS), batalkan draf · siapkanDraf, setujuiDraf, batalkanDraf
- `allies-niat.ts` — pengenal maksud pertanyaan rutin, murni · kenaliNiat, pisahKeluhan, calonKode
- `allies-otak.ts` — penghubung model AI (Claude, Gemini), penjaga data asli, batas biaya · tanyaOtak, bolehDataAsli, pastikanContoh, biayaBulanIni
- `allies-kantor.ts` — dataKantor, divisiPublik, TugasKantor, DivisiKantor
- `allies-karyawan.ts` — KARYAWAN, IdKaryawan
- `allies-siklus.ts` — ALLIES — Agen pengelolaan alat medik STARS (tanpa AI eksternal: aturan + data STARS). · LABEL_FASE, SIKLUS, TAHAP, KEPUTUSAN, keputusan, UMUR_TEKNIS_BAWAAN, Fase, IdTahap +2
- `allies.ts` — ALLIES — mesin analisis siklus hidup alat (server). Tanpa AI eksternal: semua kesimpulan dihitung dari data STARS · analisaSemua, ringkasanAllies, jawabAllies, SARAN_PEMBUKA, AnalisaAlat, RingkasanAllies, BlokJawaban, Jawaban
- `ambil-web.ts` — ipPublik, teksHtml, ambilWeb
- `aspak.ts` — parseStandar, hitungPemenuhan, STRATA, KELOMPOK_IZIN, JENIS_PRASARANA, IZIN_BAWAAN, PRASARANA_BAWAAN, skemaProfil +2
- `audit.ts` — audit, ipDari
- `bahasa.tsx` — BahasaProvider, PilihBahasa, NAV_EN, useBahasa, Bahasa
- `bobot-pemeliharaan.ts` — Sistem pembobotan prioritas pemeliharaan alat kesehatan (skor 0–100). · hitungBobot, BOBOT, KATEGORI, KunciBobot, MasukanBobot
- `bootstrap.ts` — bootstrap
- `cache-sekejap.ts` — Cache singkat di memori proses server, untuk ringkasan berat yang dibaca di setiap pembukaan dashboard. · sekejap
- `dashboard-data.ts` — Angka agregat lintas menu untuk Dashboard (publik): HTA, kondisi alat, laporan kerusakan, kalibrasi, data sistem. · ringkasanLintasMenu
- `data-p54.ts` — logoRsud, pilihUji, keDataUji, RADIASI
- `dataset-judul.ts` — JUDUL
- `dataset.ts` — barisDataset
- `dokumen-akses.ts` — aksesKelolaPaket
- `dokumen-alat.ts` — Jenis dokumen alat ala Trilux CAMS (File Penerimaan & File Pendukung). Aman diimpor komponen klien. · KELOMPOK_DOKUMEN_ALAT, JENIS_DOKUMEN_ALAT, JENIS_UNGGAH_ALAT, adalahJenisDokumenAlat, infoJenisDokumenAlat, JUMLAH_SLOT_DOKUMEN, MAKS_DOKUMEN_ALAT, TERIMA_DOKUMEN_ALAT +2
- `dokumen-data.ts` — getStatusDokumen, folderDokumen
- `dokumen-massal.ts` — muatAlatCocok, cocokkan, norm, tebakJenis, KunciCocok, HasilCocok
- `dokumen-office.ts` — keDocx, kePptx
- `dokumen.ts` — Jenis dokumen pendukung paket. Berkas aman diimpor dari komponen klien (tanpa Prisma). · JENIS_DOKUMEN, KODE_JENIS, adalahJenis, labelJenis, MAKS_DOKUMEN, TIPE_DOKUMEN, TERIMA_DOKUMEN, JenisDokumen +1
- `email.ts` — emailSiap, kirimEmail, LampiranEmail
- `emas.ts` — nomorPermintaanAlat, HASIL_RUANGAN, STATUS_PERMINTAAN_ALAT, KEPUTUSAN_PERMINTAAN_ALAT, MAKS_ITEM, unitBatas, bintang
- `export.ts` — keXlsx, keCsv, namaBerkas
- `filter.ts` — tahapTerakhir, getFilterOptions, resolveFilter, whereFilter, whereNilai, filterToQuery, first, SearchParams +2
- `gambar.ts` — perkecilGambar, unggahDenganKemajuan
- `hta-banding.ts` — HTA (Health Technology Assessment) — perbandingan produk alat kesehatan ala versus.com. · formatNilai, bacaAngka, bandingkan, kunciProduk, DOMAIN_HTA, LABEL_DOMAIN, BOBOT_BAWAAN, WARNA_PRODUK +2
- `hta-form.ts` — formProduk, saranParameter
- `hta-simpan.ts` — dataProdukHta, skemaProdukHta, pesanZodHta
- `hta.ts` — Data HTA (server): menyatukan model alat di Inventaris (kelompok merek + tipe) dengan data ProdukHta · daftarSubjek, saringSubjek, kelompokJenis, bacaSpesifikasi, muatSubjek, JENDELA_BULAN, idSubjek
- `htm.ts` — Analitik manajemen teknologi kesehatan (HTM) — WHO Development of medical devices policies, 2nd ed. (2025) · tco, prediksiKerusakan, kecukupanElektromedis
- `imms-laporan.ts` — periode, rekapUnit
- `imms-sesi.ts` — sesiImms, tolakTamu, sesiAksiImms, sesiBacaBerlaku, PERAN_IMMS
- `imms.ts` — EMAS (STARS IMMS) — logika inti aplikasi Inventaris & Pemeliharaan (domain terpisah). · intervalDariEm, hitungEm, kerusakanPerAlat, perbaruiEm, tahapPerbaikan, indikator, labelInterval, NAMA_JADWAL +2
- `impor-alat.ts` — Impor inventaris alat dari Excel — menerima langsung hasil ekspor Trilux CAMS · keAngka, keTanggal, petakanKondisi, petakanRisiko, petakanUnit, bacaExcelAlat, validasiAlat, tandaiStatus +2
- `impor-simpan.ts` — Bagian impor yang menyentuh basis data: penentuan kode paket dan penyimpanan dalam satu transaksi. · grupTahunTahap, lingkupGanti, tentukanKode, simpanImpor, BarisSiap
- `impor.ts` — Pembacaan dan validasi berkas Excel template STARS (murni, tanpa akses basis data). · keAngka, keTanggal, keBoolean, tebakKategori, bacaExcel, validasi, JENIS, TAHAP_KODE +2
- `integrasi.ts` — Bridging STARS <-> SMART MFK (server saja). · tolakTanpaToken, ambilRingkasanMfk, konfigSmartMfk, mintaSinkronSmartMfk, RingkasanMfk
- `inventaris.ts` — getInventaris, getUnitInventaris, KOLOM_INVENTARIS, adalahKolomInventaris, KolomInventaris, BarisInventaris, OpsiInventaris
- `izin-admin.ts` — izin
- `jdih.ts` — simpanPdfJdih, JENIS_PERATURAN, SUBJEK_PERATURAN, STATUS_PERATURAN, folderJdih, POLA_BERKAS_JDIH, namaPeraturan
- `kalender-warna.ts` — WARNA_ACARA, JenisAcara, Acara
- `kalender.ts` — Kalender pemeliharaan & perbaikan (gaya Google Calendar) — server saja. · acaraKalender, keIcs, tautanGoogle
- `kalibrasi-baca.ts` — "Otomatis isi" CMS Kalibrasi: membaca teks sertifikat PDF lalu menebak tanggal kalibrasi, masa berlaku, · cariTanggal, saranDariTeks, cocokkanAlat, teksPdf, SaranKalibrasi, AlatUntukCocok, AlatCocok
- `kalibrasi-berkas.ts` — periksaSertifikat, simpanSertifikat, hapusJikaYatim, folderKalibrasi, POLA_BERKAS, BerkasValid
- `kalibrasi-data.ts` — Data menu "Pengujian dan Kalibrasi" (publik): ringkasan status, jatuh tempo, per unit, per lembaga, per tahun, · getDataKalibrasi, JENIS_UJI, STATUS_DATA, KunciStatus, FilterKalibrasi
- `kalibrasi-impor.ts` — Impor massal catatan kalibrasi dari Excel/CSV (server saja). · bacaImporKalibrasi, templatImporKalibrasi, KOLOM_IMPOR, BarisImpor
- `kalibrasi-presentasi.ts` — Berkas presentasi Pengujian & Kalibrasi: .pptx (bisa diedit — teks, tabel, dan grafik asli PowerPoint) · buatPptx, buatPdf
- `kalibrasi-simpan.ts` — skemaBarisKalibrasi, dataKalibrasi, pesanZod, BarisKalibrasi
- `kalibrasi.ts` — Aturan kalibrasi yang dipakai bersama CMS Kalibrasi, Daftar/Inventaris Alat, dan dashboard. · tambahBulan, statusKalibrasi, HARI, INTERVAL_KALIBRASI_BULAN, PILIHAN_INTERVAL, AMBANG_SEGERA, EKSTENSI_SERTIFIKAT, TERIMA_SERTIFIKAT +2
- `karyawan-ai.ts` — Karyawan AI otomatis: tiap karyawan ALLIES bekerja terjadwal (jam kerja WIB, hari kerja/setiap hari). · bacaJadwal, simpanJadwal, bacaLog, kerjakan, putaranJadwal, TUGAS, JadwalKaryawan, CatatanKerja
- `kategori-inventaris.ts` — tebakKategoriAlat, KATEGORI_ALAT, KATEGORI_STOK, KATEGORI_INVENTARIS
- `kebutuhan-sparepart.ts` — uraiSukuCadang, kebutuhanSparepart
- `kinerja.ts` — ambilKinerja, fmtJam
- `kir.ts` — Kartu Inventaris Ruangan (KIR) — format Permendagri No. 47 Tahun 2021 tentang Tata Cara Pelaksanaan · uraiNomorKir, dataKir, isiKanonikKir, pdfKir, URUTAN_KIR, JUDUL_KIR, nomorKir, keadaan +2
- `klasifikasi-ikatemi.ts` — Klasifikasi Alat Kesehatan Elektromedik berdasarkan Tingkat Teknologi dan Risiko — · tebakIkatemi, FUNGSI_IKATEMI, TEKNOLOGI_IKATEMI, RISIKO_IKATEMI, KLASIFIKASI_IKATEMI, labelKelompok, cariIkatemi, FungsiIkatemi +2
- `label-inspeksi.ts` — Label inspeksi siap cetak — mengacu WHO Medical equipment maintenance programme overview, Lampiran E · pdfLabelInspeksi, JENIS_LABEL_INSPEKSI, warnaTahun, JenisLabelInspeksi, DataLabelInspeksi
- `label-qr.ts` — Label QR alat siap cetak (PDF A4). Tiap QR berisi tautan STARS ke SATU alat: · gambarQr, pdfLabelQr, UKURAN_LABEL, tautanLabel, ALAMAT_RS, UkuranLabel, DataLabel, LogoLabel
- `lapor-media.ts` — MAKS_FOTO_LAPOR, MAKS_VIDEO_LAPOR, TERIMA_FOTO_LAPOR, TERIMA_VIDEO_LAPOR, MIME_MEDIA_LAPOR, POLA_MEDIA_LAPOR, adalahVideoLapor, ukuranMb
- `lapor-simpan.ts` — simpanLaporan, folderPermintaan
- `lembar-kerja.ts` — Lembar kerja Pemeliharaan Alat Kesehatan — Permenkes 15/2023 Pasal 3 (5 kegiatan) dengan format IPM · cocokkanTemplate, nomorLKBaru, isiKanonikLK, sidikLK, KEGIATAN, HASIL_LK, JUDUL_HASIL, baris +2
- `lokal.ts` — Data per perangkat (localStorage) untuk pengunjung tanpa akun: laporan yang pernah dikirim (beserta kode lacak), · tambahLaporanSaya, catatScan, hapusLokal, tandaiDibaca, bukaScan, PERISTIWA_LOKAL, PERISTIWA_DIBACA, PERISTIWA_SCAN +2
- `master.ts` — nomorPenerimaanBaru, hitungPenyusutan, JENIS_REKANAN, TIPE_PENERIMAAN, JENIS_BERKAS, skemaRekanan, skemaMerk, skemaTipe +1
- `monitoring-akses.ts` — penjagaMonitoring, idDari, galat
- `monitoring-data.ts` — Monitoring lingkungan — kueri baca untuk dashboard, grafik, statistik, ringkasan harian, dan tabel data. · bacaRentang, dataDashboard, alarmPerluTindakan, seriGrafik, statistik, ringkasanHarian, halamanBacaan, ringkasanMonitoring +2
- `monitoring-demo.ts` — isiDemo, hapusDemo, AWALAN_DEMO
- `monitoring-impor.ts` — Baca berkas ekspor data logger (LogTag Analyzer / LogTag Online CSV, TXT, atau Excel, maupun CSV logger lain) · bacaBerkasLogger, UrutanTanggal, HasilBaca
- `monitoring-simpan.ts` — Monitoring lingkungan — sisi server: token sensor, simpan bacaan (anti-duplikat), evaluasi alarm, skema CMS. · buatToken, bacaWaktu, normalkanMuatan, simpanBacaan, perbaruiTerakhir, evaluasiAlarm, cekRelasi, kodeLokasiBaru +2
- `monitoring-warna.ts` — Warna grafik & status monitoring (modul biasa, bukan "use client", agar bisa dibaca komponen server maupun klien). · WARNA_SERI, WARNA_ZONA, WARNA_STATUS
- `monitoring.ts` — Live Medical Device Environmental Monitoring — konstanta, status, format, MKT, dan pemindai ekskursi. · zona, statusLokasi, fRentang, relatif, durasi, hariWib, awalHariWib, hitungMkt +2
- `mutasi.ts` — nomorMutasiBaru, STATUS_MUTASI, STATUS_TERBUKA
- `nav.ts` — menuAktif, PERENCANAAN_TABS, SIFARMALKES_TABS, SIALKES_TABS, NAV_ITEMS, NAV_SAMPING, NavItem
- `nomenklatur-simpan.ts` — Simpan hasil baca workbook nomenklatur ke basis data STARS (dipakai juga EMAS, SMARTMFK, dan disinkron ke TRILUX CMMS LITE). · simpanNomenklatur, RingkasNomenklatur
- `nomenklatur.ts` — Nomenklatur & data master (menu RCD › NOMENKLATUR). · bacaWorkbookNomenklatur, unitUntukRuangan, KATEGORI_NOMENKLATUR, kunciNomenklatur, ALIAS_RUANGAN, KategoriNomenklatur, BarisNomenklatur, HasilBacaNomenklatur
- `padanan-nomenklatur.ts` — PADANAN, petaPadanan, padananAlat, cocokPadanan, namaDariKatalog, STATUS_PADANAN (data: `padanan-nomenklatur.json`)
- `nomenklatur-sheet.ts` — sinkron Google Spreadsheet → EMAS · sinkronNomenklatur, muatPadanan, bacaPerbandingan, bedaPadanan, statusSheet, tautanSheet
- `notif-akun.ts` — Notifikasi email seputar akun (server saja). Tidak pernah menggagalkan proses utama: · notifAdminPendaftar, notifHasilPendaftaran
- `notif-kerja.ts` — Konfirmasi pekerjaan & pengingat lewat email dan WhatsApp (server saja). Dipanggil berkala bersama notif-kirim. · susunPesan, kirimNotifKerja, Kotak, tglWib, jamWib, bolehIngatkan
- `notif-kirim.ts` — Kirim ringkasan perubahan data (STARS · EMAS · TRILUX) ke email dan WhatsApp petugas. · bacaPref, kirimWa, kirimNotifPerubahan, kunciPref, waSiap, PrefNotif
- `notifikasi-jenis.ts` — TingkatNotif, ItemNotif
- `notifikasi-tugas.ts` — Pengingat tambahan di lonceng notifikasi (dihitung langsung dari data, tanpa tabel tersendiri): · notifikasiTugasDanSelesai
- `notifikasi.ts` — notifikasiPetugas, notifikasiPerubahan, itemPerubahan, asalPerubahan, saringPerubahan
- `pdf-htm.ts` — pdfUjiTerima, pdfPenghapusan
- `pdf-lk.ts` — pdfLembarKerja
- `pdf-p54.ts` — pdfSertifikat, pdfLabelP54, pdfLaporanTriwulan, DataUji
- `pdf.ts` — Pembuat PDF sisi server (jsPDF + autotable): laporan tabel siap cetak · kePdf, lembarKerjaPdf, laporanKerusakanPdf, formatRpPdf, KolomPdf, TtePdf
- `pedoman.ts` — Pedoman Penggunaan STARS — dasar hukum, SOP/alur penggunaan, dan referensi per fitur. · VERSI_PEDOMAN, DASAR_UMUM, BAB, BabPedoman
- `pemeliharaan-hapus.ts` — Hapus laporan kerusakan (WR) dan perintah kerja (WO) yang salah input / tidak jadi. · hapusPermintaan, hapusPerintah
- `perintah-batal.ts` — Pembatalan perintah kerja untuk EMAS dan STARS: menutup usulan yang menunggu, memulihkan status alat. · batalkanWo, pulihkanAlat, statusUsulan, statusLaporan, teksDowntime, TIDAK_DIHITUNG, USULAN_MENUNGGU, LAPORAN_BATAL
- `pemeliharaan-ringkasan.ts` — batasUnit, getRingkasanPemeliharaan
- `pemeliharaan.ts` — Konstanta, skema validasi, dan pembantu untuk modul Pemeliharaan (CMMS internal). · urai, nomorBerikut, PRIORITAS, STATUS_PERMINTAAN, STATUS_PERINTAH, JENIS_PERINTAH, KONDISI_ALAT, JENIS_ALAT +2
- `pengaturan.ts` — bacaPengaturan, simpanPengaturan, KUNCI
- `pengetahuan.ts` — potongHalaman, halamanDariTeks, simpanDokumen, cariPengetahuan, token
- `peran.ts` — adalahPeran, cukup, PERAN, PERAN_KETERANGAN, Peran
- `perencanaan.ts` — skorAkhir, nilaiTerinflasi, nilaiBuku, SIFAT, KONDISI_GANTI, SUMBER_DANA, skemaUsulan, skemaVerifikasi +1
- `perjalanan.ts` — Angka ringkasan untuk halaman publik /perjalanan ("Perjalanan Alat Kesehatan"). · angkaPerjalanan, AngkaPerjalanan
- `permenkes54.ts` — Permenkes No. 54 Tahun 2015 tentang Pengujian dan Kalibrasi Alat Kesehatan. · klasifikasiP54, statusP54, LAMPIRAN_I, INTERNAL_RS, RisikoP54
- `prisma.ts` — Satu instance PrismaClient untuk seluruh aplikasi (hindari koneksi berlipat saat hot reload). · prisma
- `queries.ts` — getRingkasan, getNilaiPerUnit, getNilaiPerKategori, getNilaiPerTahun, getPaketList, getPaketForExport, getPerbandinganTahap, getDatasets +2
- `rate-limit.ts` — Pembatas percobaan sederhana di memori (per proses): maks `maks` kejadian per `jendelaMs` untuk satu kunci (mis. IP). · batasi, reset
- `risiko-who.ts` — Skor risiko inklusi inventaris alat medis — WHO "Introduction to medical equipment inventory management" (2011), Lampiran A. · hitungSkor, prioritasEmr, faktorRiwayat, intervalWho, FUNGSI_ALAT, RISIKO_FISIK, KEBUTUHAN_PEMELIHARAAN, AMBANG_EM +2
- `rkbu-data.ts` — opsiRkbu, barisDariPaket, isiBaru, FilterPaketRkbu
- `rkbu-simpan.ts` — ringkasRkbu, gambarAda, simpanGambarRkbu, bersihkanGambarRkbu, bacaIsiRkbu, folderRkbu, skemaIsiRkbu, skemaSimpanRkbu +2
- `rkbu.ts` — Dokumen RKBU/RKPBU siap cetak (aman dipakai di browser & server). · judulBawaan, isiBawaan, jumlahBaris, ukuranKertas, KOLOM_RKBU, JENIS_RKBU, MAKS_BARIS_RKBU, MAKS_LAMPIRAN_RKBU +2
- `role-daftar.ts` — menuUntuk, ROLE, ROLE_PENUH, ROLE_NONAKTIF, namaRole, roleBawaan, AKSI, MENU_AKSES +2
- `role.ts` — Peran pengguna (jabatan/fungsi, mengikuti pola TRILUX) + pengaturan akses ON/OFF per peran. · aksesBawaan, bacaSemuaAkses, simpanAksesRole, bolehMenu, bolehAksi, tolakEkspor, aksesPengguna, labelAksi +1
- `rs-online.ts` — ASPAK & SIRS RS Online: impor snapshot CSV (hasil ekstraksi baca-saja dari sirs.kemkes.go.id) dan · bacaCsv, kenaliBerkas, imporRsOnline, stokPerKode, statusKompetensi, BERKAS_RS_ONLINE, Baris, JenisBerkas +1
- `saring.ts` — saring
- `sesi.ts` — sesiHalaman, sesiApi
- `sinkron-trilux.ts` — Sinkronisasi dua arah STARS/EMAS ↔ TRILUX (arsip) tanpa bentrok. · sinkronTrilux, ADAPTOR, ASAL_ARSIP, sinkronAktif, HasilEntitas
- `sinkron.ts` — waktuSinkron
- `situs-server.ts` — bacaInfoSitus, pengumumanAktif, etalaseAktif, simpanGambarSitus, folderSitus, POLA_GAMBAR_SITUS
- `situs.ts` — LOGO_HEADER_BAWAAN, INFO_BAWAAN, urlLogoRsud, TautanSitus, GrupTautan, LogoHeader, InfoSitus, PengumumanPublik +1
- `stok.ts` — statusBarang, JENIS_BARANG, JENIS_MUTASI, HARI_PERINGATAN, skemaBarang, skemaMutasi, StatusBarang
- `tahap.ts` — Pilihan khusus filter tahap: "Semua Tahapan" pada tahun terpilih. · SEMUA_TAHAP, labelTahap, labelFilter, labelNilai, TAHAP_URUT
- `tampilan-skrip.ts` — KUNCI_TAMPILAN, SKRIP_TAMPILAN
- `profil-server.ts` — Foto profil & penanggung jawab ruangan (server saja) · folderProfil, gantiFoto, fotoSah, penanggungJawab, ruanganPilihan, profilPresentasi
- `daftar-pustaka.ts` — Daftar pustaka EMAS: peraturan dan rujukan, bagian yang memakainya, status · DAFTAR_PUSTAKA, semuaPustaka, DICEK, Pustaka, Kelompok
- `dek-emas.ts` — Susunan Presentasi EMAS per akun (urutan, tampil, judul, teks, slide buatan) · skemaDek, bacaIsiDek, dekBawaan, uraiTeks
- `presentasi-server.ts` — Data + susunan presentasi sesuai akun yang masuk (server saja) · siapkanPresentasi, bacaDek, kunciDek
- `presentasi-berkas.ts` — Unduhan Presentasi EMAS .pptx dan .pdf, tanpa nomor pribadi · pptxEmas, pdfEmas
- `profil.ts` — Profil pengguna EMAS: status hari ini, pangkat, skema isian · STATUS_HARI, PANGKAT, skemaProfil, statusBerlaku, hariWib
- `tamu.ts` — Tautan pratinjau EMAS tanpa akun (mis. untuk dosen pembimbing / tamu): baca saja, berbatas waktu, · statusTamu, buatTamu, cekTamu, statusDosen, aturDosen, PERAN_TAMU, cabutTamu, PERAN_DOSEN
- `token-sandi.ts` — cekToken, sidik
- `tracking.ts` — Live Tracking: posisi proses kerja di setiap menu (sudah sampai mana), dihitung langsung dari data STARS. · dataTracking, lacakNomor, Tahapan, Alur, Kejadian
- `tte.ts` — Tanda tangan elektronik (TTE) STARS untuk laporan kerusakan (WR) — server saja. · sidikDokumen, sidikWr, buatTte, tteUntuk, samarkan, urlVerifikasi, PeranTte
- `tugas.ts` — cocokTugas, JENIS_TUGAS, skemaSkp, skemaTugas
- `unit-kerja.ts` — cocokkanUnit, UNIT_KERJA
- `utils.ts` — cn, formatNumber, formatRupiah, formatAxis
- `wa-layanan.ts` — Status layanan WA bawaan (deploy/wa, Baileys) yang dipanggil STARS lewat WA_GATEWAY_URL ".../send". · statusWa, putuskanWa, StatusWa
- `wa.ts` — Bantu WhatsApp tanpa layanan pihak ketiga: menormalkan nomor Indonesia ke format internasional (62…) · normalWa, tautanWa, tampilWa
- `batas-ukur.ts` — hasil ukur vs batas, kesimpulan inspeksi
- `imms-hitung.ts` — rumus EM, jatuh tempo, kepatuhan, waktu tanggap, downtime
- `notif-laporan.ts` — kabar laporan kerusakan baru
- `penghapusan.ts` — usulan penghapusan (EMAS & STARS)
- `promotif.ts` — pelatihan pengguna: peserta & foto

**src\lib\integrations\aspak/**
- `client.ts` — Klien ASPAK (aspak.kemkes.go.id/aplikasi, Yii, sesi cookie PHPSESSID): · baseAspak, cekIzinAspak, AspakDilarang, AspakLoginGagal, AspakClient, USER_AGENT_ASPAK, tulisAspakAktif, batasBatchAspak +1
- `cocok.ts` — Pencocokan baris ASPAK ↔ alat STARS. Murni (tanpa database). · miripNama, cocokkanAspak, bedaPasangan, AlatCocok, AspakCocok, HasilCocok
- `kirim.ts` — Tahap 2 — kirim alat STARS ke ASPAK per batch. · alatTerpasang, rencanaKirim, simpanPohonRuang, saranRuang, saranJenis, jenisDikenal, kirimKeAspak, PILIH_ALAT +2
- `parse.ts` — bacaRincian, beriKunci, bacaPohonRuang, bacaUnitRuang, bacaAuthoring, dekode, halamanLoginAspak, loginDitolak +2
- `sync.ts` — Baca ulang ASPAK → tabel AspakAlat + AspakRuangRef (rekonsiliasi; TIDAK menulis apa pun ke ASPAK maupun ke data alat STARS). · bacaUlangAspak, simpanRekon, cocokkanUlangTersimpan, AspakSedangBerjalan, aspakTerkonfigurasi, RingkasAspak
- `tulis.ts` — Tahap 2 — isian "Tambah alat" ASPAK (POST /nualatrs/add) dari data alat STARS. Murni (tanpa DB/jaringan) supaya mudah diuji. · kodePendanaan, kodeKondisi, fieldIsian, bentukIsian, periksaAlat, isianDariAlat, PENDANAAN_ASPAK, KONDISI_ASPAK +2

**src\lib\integrations\simgps/**
- `client-fixture.ts` — KlienFixture, BERKAS_FIXTURE
- `client.ts` — Klien HTTP SIMGPS (Laravel, sesi cookie + CSRF). HANYA-BACA: · cekIzin, sesiHabis, bacaFormLogin, SimgpsDilarang, SimgpsLoginGagal, SimgpsClient, USER_AGENT, ALLOWLIST_GET +2
- `dokumen.ts` — Unduh dokumen dari SIMGPS (hanya GET, path di POLA_GET_DOKUMEN): · kenaliBerkas, unduhDokumen, TANDA_LAPORAN
- `jadwal.ts` — cocokCron, CRON_BAWAAN, cronValid
- `matcher.ts` — Pencocokan alat SIMGPS ↔ STARS. Barcode STARS (Alat.kode) adalah acuan; TIDAK PERNAH membuat alat baru otomatis. · rencanaField, Pencocok, AlatRingkas, TautanAda, HasilCocok
- `normalize.ts` — normBarcode, normKunci, teks, normRuangan, parseSimgpsDate, petaKondisi, petaLaik, selesai
- `ruangan.ts` — pastikanSeedAlias, muatPetaRuangan, SEED_ALIAS, PetaRuangan
- `snapshot.ts` — simpanSnapshot, bersihkanSnapshot, folderSnapshot, sha256
- `sync.ts` — Orkestrasi satu sinkronisasi SIMGPS → STARS (tarik, hanya-baca). · klienBawaan, jalankanSinkron, tautkanDanWujudkan, kesehatanSinkron, SedangBerjalan, URUTAN, LABEL_SUMBER, sinkronAktif +2
- `tabel.ts` — bacaXlsx, bacaHtml, KolomHilang, kunciJudul, kol, Baris

**src\lib\integrations\simgps\sources/**
- `calibration.ts` — parseKalibrasi, SkemaKalibrasi, CALIBRATION_RAW, BarisKalibrasi
- `complain.ts` — COMPLAIN
- `condition.ts` — CONDITION
- `inspection.ts` — INSPECTION
- `inventory.ts` — parseInventori, SkemaInventori, INVENTORY, CALIBRATION_HISTORY, BarisInventori
- `kerja.ts` — parseKerja, SkemaKerja, rentang, BarisKerja
- `preventive.ts` — PREVENTIVE
- `rekap.ts` — parseRekap, SkemaRekap, INVENTORY_REKAP, BarisRekap
- `schedule.ts` — parseJadwal, SkemaJadwal, SCHEDULE, BarisJadwal
- `umum-html.ts` — parseBebas, SkemaBebas, BarisBebas
- `umum.ts` — validasi, tStr, tTgl, ymd, KodeSumber, OpsiAmbil, HasilParse, DefSumber

**src\lib\integrations\triluxplus/**
- `client.ts` — Klien HTTP TRILUX CMMS PLUS (calibramed.cloud, Yii, sesi cookie). HANYA-BACA: · cekIzinTp, TpDilarang, TpLoginGagal, TriluxPlusClient, USER_AGENT_TP, POLA_GET, SumberTp
- `parse.ts` — Pengurai halaman TRILUX CMMS PLUS (Yii, HTML). Murni (tanpa I/O) agar mudah diuji. · tanggalTp, bacaDaftar, bacaAset, bacaKalibrasi, bacaPohonFolder, bacaIsiFolder, bacaIdPustaka, halamanLoginTp +2
- `sertifikat.ts` — Sertifikat kalibrasi dari Pustaka Digital TRILUX CMMS PLUS (/storage/default/index) → STARS. Hanya GET. · pilihKalibrasi, unduhSertifikatTp, TANDA_DOK_TP, OLEH_TP
- `sync.ts` — Sinkron TRILUX CMMS PLUS → STARS (tarik hanya-baca data kalibrasi). · cocokkanTp, wujudkanKalibrasiTp, sinkronTriluxPlus, TpSedangBerjalan, CRON_TP_BAWAAN, tpTerkonfigurasi, RingkasTp

**src\types/**
- `next-auth.d.ts`

**tests\alat/**
- `ganda.test.ts`

**tests\allies/**
- `kode.test.ts`

**tests\aspak/**
- `tulis.test.ts`
- `unit.test.ts`

**tests\fixtures\simgps/**
- `buat-fixture.ts` — Membuat fixture SINTETIS (bukan data asli RS) dengan struktur kolom sama seperti ekspor SIMGPS (pemetaan 2 Des 2026).

**tests\nomenklatur/**
- `unit.test.ts`

**tests\notif/**
- `kerja.test.ts`

**tests\simgps/**
- `sync.test.ts` — Integration test sync.ts dengan klien tiruan (fixture) ke basis data SQLite sementara.
- `unit.test.ts`

**tests\triluxplus/**
- `unit.test.ts`

## Config
- `.eslintrc.json`
- `components.json`
- `deploy\docker-compose.yml`
- `deploy\n8n\allies-harian.json`
- `deploy\wa\package.json`
- `package.json`
- `prisma\data\paket.json`
- `prisma\migrations\migration_lock.toml`
- `tsconfig.json`

## Docs
- `DEVELOPMENT_PROGRESS.md`
- `docs\CMMS-RANCANGAN.md`
- `docs\DOMAIN-GRATIS.md`
- `docs\INTEGRASI-FIIX.md`
- `docs\MONITORING-IOT.md`
- `docs\PANDUAN-OPERATOR.md`
- `docs\patch\README-FASE-A-E.md`
- `docs\patch\README-FASE-F-ASPAK.md`
- `docs\PINDAH-KE-CLOUD.md`
- `docs\RIWAYAT-PENGEMBANGAN-2026.md`
- `docs\SERAH-TERIMA.md`
- `docs\SOP.md`
- `docs\TAHAPAN-PENGEMBANGAN.md`
- `docs\UAT.md`
- `README.md`

---
*Index: ~14.4k tokens · Full codebase: ~3.0M tokens · Saves ~100%*

**tests\imms/**
- `batas-ukur.test.ts`
- `db.test.ts`
- `hitung.test.ts`
