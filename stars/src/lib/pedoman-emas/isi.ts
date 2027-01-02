/**
 * Pedoman pengguna EMAS: SATU sumber untuk halaman /imms/pedoman, unduhan PDF, dan unduhan Word.
 *
 * Aturan (lihat juga AGENTS.md, "Pedoman EMAS"):
 * - Setiap PR yang mengubah EMAS memperbarui bab terkait di sini, menambah satu catatan teratas di RIWAYAT,
 *   lalu menjalankan `npm run pedoman:kunci`. Uji tests/imms/pedoman-emas.test.ts gagal bila terlewat.
 * - Tulis hanya yang sudah ada di kode PR ini. Fitur di PR lain yang belum digabung masuk menunggu.ts.
 * - Repo ini publik. Jangan menulis alamat server, sandi, batas penguncian akun, rincian keamanan, atau data orang.
 *   Pedoman Teknis tidak disimpan di sini.
 * - Pakai huruf dan tanda baca biasa (font PDF tidak punya panah atau tanda lebih-kecil-sama-dengan).
 *
 * Berkas ini tidak boleh mengimpor modul lain: scripts/pedoman-emas.mjs membacanya langsung dengan Node.
 */

/** `poin`: daftar biasa, bukan langkah berurutan. */
export type Langkah = { judul?: string; poin?: true; butir: string[] };
export type Bab = {
  id: string;
  judul: string;
  /** Terbaca tanpa akun. Tanpa tanda ini, bab hanya tampil setelah masuk. */
  umum?: true;
  menu: string;
  /** Halaman yang dijelaskan bab ini, untuk tautan "Buka halaman". */
  buka?: string;
  siapa: string;
  isi: string;
  langkah: Langkah[];
  catatan?: string[];
  /** Berkas (relatif ke src/) yang perilakunya dijelaskan bab ini. Akhiri dengan "/" untuk seluruh folder. */
  sumber: string[];
};

/** Terbaru di atas. Nomor versi dan tanggal pedoman dihitung dari daftar ini, jadi tidak perlu ditulis lagi. */
export const RIWAYAT: { tanggal: string; bab: string[]; ubah: string[] }[] = [
  {
    tanggal: "2027-01-02",
    bab: ["alur", "terencana", "inspeksi", "penilaian", "permintaan-alat", "penghapusan"],
    ubah: [
      "Bab baru: Alur kerja dari awal sampai akhir. Isinya urutan pekerjaan, siapa menunggu siapa, dan pekerjaan yang dibuat EMAS sendiri.",
      "Langkah pemeliharaan terencana, inspeksi, penilaian perbaikan, permintaan alat, dan penghapusan ditulis lebih lengkap. Aplikasinya tidak berubah.",
    ],
  },
  {
    tanggal: "2027-01-02",
    bab: ["perbaikan", "inventaris", "laporan", "akun"],
    ubah: [
      "Halaman perintah kerja yang batal tidak lagi menulis downtime masih berjalan. Downtime-nya kini tertulis Tidak dihitung (batal), sama dengan hitungan di Beranda dan Laporan & Indikator. Angka indikator tidak berubah.",
      "Laporan yang perintah kerjanya batal kini tertulis Dibatalkan, bukan Diproses, juga di kartu alat, unduhan Excel laporan, dan slide profil di Presentasi.",
    ],
  },
  {
    tanggal: "2027-01-02",
    bab: ["perbaikan", "keluhan", "mengenal"],
    ubah: [
      "Membatalkan perintah kerja kini ikut menutup usulannya. Usulan itu ditandai Dibatalkan, bukan Ditolak, dan tidak lagi dihitung menunggu persetujuan di Beranda, menu, dan lonceng. Perintah kerja yang sudah dibatalkan sebelumnya ikut benar.",
      "Alat kembali Beroperasi sesudah perbaikannya dibatalkan atau dihapus, kecuali masih ada perbaikan lain yang terbuka atau kondisinya Rusak Berat atau Afkir. Pesannya muncul sesudah tombol ditekan.",
      "Laporan yang perbaikannya dibatalkan pindah dari tab Diproses ke tab Selesai / ditolak / batal.",
    ],
  },
  {
    tanggal: "2027-01-01",
    bab: ["daftar-pustaka", "mengenal", "lapor", "notifikasi", "cms-tampilan"],
    ubah: ["Menu baru Daftar Pustaka: peraturan, pedoman, buku, dan artikel yang dipakai EMAS, bagian yang memakainya, dan status tiap peraturan. Bisa dibuka tanpa akun lewat Bantuan.", "Saat teks diperbesar lewat Aksesibilitas, nama menu di bilah ikut membesar dan tetap terbaca utuh. Tombol kecil di tepi kanan, termasuk Kembali ke atas, tidak lagi menutupi tautan Kebijakan Privasi dan Syarat & Ketentuan di kaki halaman.", "Di halaman Lapor, judul, langkah, isian, dan tombol kini membesar dengan perbandingan yang sama saat teks diperbesar, dan tidak ada yang terpotong sampai layar laporan terkirim."],
  },
  {
    tanggal: "2027-01-01",
    bab: ["laporan", "mengenal", "inventaris", "data-alat", "perbaikan"],
    ubah: [
      "Beranda dan Laporan & Indikator kini menampilkan rumus, contoh, dan sumber untuk Kepatuhan PM, Waktu tanggap, MTTR, Downtime, dan Selesai tepat waktu.",
      "Selesai tepat waktu kini ikut menghitung perbaikan yang lewat batas dan belum selesai, jadi angkanya bisa turun. Empat hitungan lain tidak berubah.",
      "Kartu alat punya tombol Ubah data. Harga perolehan bisa diisi angka berapa pun.",
      "Header dan baris modul tidak lagi bergeser saat tombol foto atau berkas dipakai di dalam formulir.",
      "Halaman perbaikan menjelaskan bahwa langkah 4 menunggu persetujuan pimpinan.",
    ],
  },
  {
    tanggal: "2027-01-01",
    bab: ["lapor", "keluhan", "cms-pengguna", "notifikasi", "masuk"],
    ubah: ["Pelapor tanpa akun kini menyebutkan perannya: pasien, penunggu pasien, pengunjung, petugas rumah sakit, atau lainnya. Selain petugas, nama petugas ruangan yang mendampingi wajib diisi.", "Kotak berwarna di halaman Lapor kerusakan menjelaskan kemudahan akses, hak, dan batas wewenang pelapor tanpa akun.", "Setelah alat dipindai atau dipilih, pelapor tanpa akun mendapat tombol WhatsApp ke ruangan tempat alat tercatat. Tombol ini mati sampai Super Administrator memilih nomornya di CMS Pengguna."],
  },
  {
    tanggal: "2026-12-31",
    bab: ["dosen", "peran", "kuesioner", "cms-pengguna", "akun", "audit-sinkron"],
    ubah: ["Akun dosen: dosen pembimbing dan penguji melihat seluruh EMAS dan hasil penelitian lewat Ruang Dosen, tanpa bisa mengubah data. Dosen tamu melihat ringkasannya.", "Kartu akun dosen dicetak dari kelompok tersendiri."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["mengenal", "lapor"],
    ubah: ["Pertanyaan sebelum isian Lapor kerusakan hilang kini juga muncul dari menu atas, logo, menu HP, kotak cari, hasil Scan QR, dan tombol Kembali di browser yang mendukung. Menutup tab atau memuat ulang halaman juga ditanya."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["mengenal", "lapor"],
    ubah: ["EMAS kini bertanya sebelum meninggalkan Lapor kerusakan bila isian apa pun sudah Anda isi, termasuk nama, lokasi, foto, video, dan tanda tangan. Data alat yang terisi sendiri dari QR tidak memicu pertanyaan."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["lapor"],
    ubah: ["Tombol Scan QR di halaman Lapor kerusakan kini berwarna emas menyala supaya mudah ditemukan. Cara memakainya tetap."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["kuesioner"],
    ubah: ["Super Administrator bisa menutup kuesioner penelitian untuk sementara dan membukanya lagi. Jawaban yang tersimpan tidak berubah."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["lacak"],
    ubah: ["Kartu di Lacak Laporan lebih ringkas. Tiap tahap pada bilah progres menampilkan tanggal dan jamnya, dan keterangan yang berulang dihilangkan."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["mengenal", "lapor", "lacak"],
    ubah: ["Setelah masuk akun, bilah menu juga tampil di Lapor Kerusakan dan Lacak Laporan, di HP dan komputer. Tulisan Masuk petugas di sana menjadi Akun Saya.", "Bila laporan sudah mulai diisi lalu tombol bilah ditekan, EMAS bertanya dulu sebelum meninggalkan halaman."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["mengenal", "allies", "notifikasi"],
    ubah: ["Selama logo di kiri atas dipilih dengan keyboard, logo EMAS dan ALLIES tetap tampil. Logo rumah sakit yang diganti di CMS langsung dicoba lagi walau logo sebelumnya gagal dimuat.", "Di komputer, tombol Kembali ke atas kini selebar bilah menu, segaris di bawahnya, dan memakai kaca yang sama."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["mengenal", "notifikasi", "allies", "cms-tampilan"],
    ubah: ["Setelah petugas masuk, logo rumah sakit pindah dari Beranda ke kiri atas dan bergantian halus dengan logo EMAS.", "Di komputer, ikon bilah menu sama besar dan sama jaraknya, dan kacanya lebih bening.", "Di komputer, tombol Bantuan tidak lagi ada di menu atas setelah masuk akun. Bantuan ada di bilah menu dan di panel akun."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["mengenal"],
    ubah: ["Di komputer, bilah menu hanya menampilkan ikon. Namanya muncul saat mouse diarahkan ke ikon itu."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["allies", "cms-tampilan", "mengenal"],
    ubah: ["Maskot ALLIES bisa dipilih di CMS Tampilan: logo EMAS asli, logo bulat tanpa palang, Si Denyut, kunang-kunang, bergantian seperti sebelumnya, atau Si Orb.", "Keenam maskot lebih hidup: tiap maskot punya gerak sendiri saat menunggu, dan menengok ke arah sentuhan."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["allies"],
    ubah: ["Di logo EMAS, Si Denyut sesekali muncul utuh dengan wajahnya, lalu menggulung lagi menjadi bulatan."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["mengenal", "notifikasi"],
    ubah: ["Setelah masuk akun, Bantuan dan Aksesibilitas menjadi satu tombol di bilah menu. Lembar Bantuan punya tanda silang yang selalu terlihat dan bisa ditutup dengan mengetuk di luarnya.", "Di komputer, isi Beranda dan tombol Kembali ke atas tidak lagi bertumpuk dengan bilah di sisi kanan."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["kuesioner"],
    ubah: ["Kuesioner penelitian: formulir berkop EMAS, teks bantu untuk isian tertulis, mode percobaan, dan tanda uji yang memisahkan percobaan dari data penelitian."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["allies", "mengenal"],
    ubah: ["Tombol ALLIES di kanan bawah diganti Si Denyut, tokoh di inti logo EMAS yang bergantian dengan palang medis dan bisa dipindah."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["mengenal", "inventaris", "notifikasi"],
    ubah: ["Setelah masuk akun, bilah menu ada di semua versi tampilan: di bawah pada HP, di sisi kanan pada komputer."],
  },
  {
    tanggal: "2026-12-30",
    bab: ["notifikasi", "audit-sinkron", "allies"],
    ubah: [
      "Setiap isian kini memunculkan notifikasi di atas layar: hijau bila tersimpan, merah bila gagal.",
      "ALLIES: status akun dan obrolan di panel disegarkan saat pindah halaman.",
    ],
  },
  {
    tanggal: "2026-12-30",
    bab: ["masuk"],
    ubah: ["Halaman Masuk kini memberi petunjuk bagi yang lupa sandi. Baris bawah setiap halaman berisi Kebijakan Privasi dan Syarat & Ketentuan."],
  },
  {
    tanggal: "2026-12-29",
    bab: [],
    ubah: [
      "Pedoman pertama yang tersimpan bersama aplikasi. Isinya disusun ulang dari EMAS yang tayang per 29 Desember 2026.",
      "Yang berbeda dari naskah 26 Desember 2026: lapor kerusakan, lacak laporan, nilai EM, jadwal, inspeksi, kalibrasi, suku cadang, penghapusan, dan jejak audit.",
      "Bab baru: ALLIES, presentasi, akun saya, notifikasi, kuesioner penelitian, dan pengaturan tampilan.",
    ],
  },
];

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
export const tanggalPanjang = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${BULAN[m - 1]} ${y}`; };
/** Nomor versi untuk catatan riwayat ke-i (0 = terbaru). Catatan pertama = 1.0, lalu 1.1, 1.2, dan seterusnya. */
export const nomorVersi = (i = 0) => `1.${RIWAYAT.length - 1 - i}`;
export const VERSI = nomorVersi();
export const TANGGAL = tanggalPanjang(RIWAYAT[0].tanggal);

/**
 * Naskah resmi (Keputusan Direktur beserta lampirannya) adalah dokumen terpisah. Isinya tidak ikut berubah dari sini:
 * bila perlu, dibuat naskah versi baru yang ditandatangani lagi.
 */
export const NASKAH_RESMI = {
  tanggal: "26 Desember 2026",
  pesan: "Pedoman ini mengikuti aplikasi dan bisa berubah. Naskah pedoman resmi rumah sakit adalah dokumen terpisah dan tidak berubah sendiri.",
  beda: [
    "Lapor kerusakan: kini satu halaman dengan tiga bagian, bukan empat langkah.",
    "Lacak laporan: kini menampilkan laporan yang dikirim dari perangkat yang sama, bukan mengetik nomor.",
    "Nilai EM: skor diisi di kartu alat, bukan di menu Nilai EM.",
    "Jadwal: kini daftar per bulan dengan pilihan rentang waktu, bukan tampilan bulanan dan tahunan.",
    "Kalibrasi dan suku cadang: di EMAS hanya dibaca. Pencatatannya di STARS.",
    "Penghapusan: pemeriksaan dan persetujuannya di STARS, menu HTM WHO 2025.",
    "Jejak audit: menampilkan 300 catatan terbaru tanpa saringan.",
  ],
};

export const BAB: Bab[] = [
  {
    id: "mengenal",
    judul: "Mengenal EMAS",
    umum: true,
    menu: "Beranda",
    buka: "/imms",
    siapa: "Semua orang",
    isi: "EMAS (Elektromedik: Manajemen Alat dan Servis) mencatat alat elektromedik, menjadwalkan pemeliharaannya, dan mengurus laporan kerusakan sampai selesai.",
    langkah: [
      { poin: true, butir: [
        "Tanpa akun, Beranda menampilkan angka ringkasan. Anda bisa melapor kerusakan dan melacak laporan.",
        "Di bawah angka ringkasan, tekan Cara menghitung angka ini untuk melihat rumus dan contohnya.",
        "Kartu laporan di Beranda menyebut jumlah usulan yang menunggu persetujuan. Usulan dari perintah kerja yang sudah dibatalkan tidak dihitung.",
        "Setelah masuk, Beranda juga menampilkan perbaikan yang sedang berjalan. Menu yang muncul mengikuti hak akses akun Anda.",
        "Di komputer, menu lengkap ada di bagian atas atau kiri. Di HP, tekan tombol menu.",
        "Dasar peraturan dan rujukan EMAS ada di menu Daftar Pustaka.",
        "Setelah masuk, lambang di kiri atas membuka asisten ALLIES. Tulisan EMAS di sampingnya membuka Beranda.",
      ] },
      { judul: "Bilah menu setelah masuk akun", poin: true, butir: [
        "Isinya Beranda, Inventaris, Pindai QR, Bantuan, dan Akun Saya.",
        "Di HP dan tablet tegak, bilah ada di bawah layar. Di komputer, bilah ada di sisi kanan, di kolomnya sendiri sehingga tidak menutupi isi halaman.",
        "Di komputer, bilah hanya menampilkan ikon. Arahkan mouse ke sebuah ikon, atau pilih dengan tombol Tab, untuk melihat namanya.",
        "Tekan tombol bulat Pindai QR untuk membuka kamera dan memindai QR atau barcode alat.",
        "Di kiri atas, logo EMAS bergantian dengan logo rumah sakit. Tekan tulisan EMAS atau logo rumah sakit untuk ke Beranda.",
        "Bilahnya bening. Di komputer, ikonnya menjadi putih atau hitam mengikuti warna halaman di belakangnya supaya tetap terbaca.",
        "Saat halaman digulir ke bawah di komputer, tombol Kembali ke atas muncul segaris di bawah bilah, dengan lebar yang sama.",
        "Tekan Bantuan untuk panduan singkat, Aksesibilitas, dan Presentasi. Notifikasi ada di lonceng pada bilah atas.",
        "Saat mengetik di HP, bilah menepi sebentar lalu muncul lagi.",
        "Bilah yang sama tampil di Lapor Kerusakan dan Lacak Laporan selama Anda masuk akun. Tanpa akun, kedua halaman itu tidak memakai bilah.",
        "Bila laporan sudah Anda isi sebagian, tombol bilah, menu atas, dan logo bertanya dulu sebelum meninggalkan halaman.",
      ] },
    ],
    catatan: [
      "Nama tombol bilah menu bisa berbeda dan sebagian bisa tidak tampil, mengikuti pengaturan pengelola dan hak akses akun Anda.",
      "Susunan dan warna layar bisa berbeda karena pengelola dapat memilih versi tampilan dan maskot ALLIES. Nama menu dan langkah di pedoman ini tetap berlaku.",
      "EMAS dan STARS memakai data yang sama. Data yang diubah di satu tempat ikut berubah di tempat lain.",
    ],
    sumber: [
      "app/imms/(app)/page.tsx", "app/imms/(app)/layout.tsx", "app/imms/(publik)/layout.tsx", "app/imms/layout.tsx",
      "components/imms/shell.tsx", "components/imms/dock.tsx", "components/imms/bilah.tsx", "components/imms/bilah-publik.tsx", "components/imms/merek.tsx", "lib/emas-bilah.ts", "lib/emas-bilah-server.ts", "components/imms/nav-publik-hp.tsx", "components/imms/ui.tsx",
      "components/imms/baru/", "components/imms/kisah-emas.tsx", "components/imms/galeri-emas.tsx",
    ],
  },
  {
    id: "masuk",
    judul: "Masuk, daftar, dan ganti sandi",
    umum: true,
    menu: "Masuk",
    buka: "/imms/login",
    siapa: "Pegawai yang memakai akun",
    isi: "Pegawai yang mendapat kartu akun langsung masuk. Yang belum punya akun mendaftar lalu menunggu persetujuan.",
    langkah: [
      { judul: "Masuk", butir: [
        "Buka halaman Masuk, lalu isi email atau nama pengguna dan kata sandi.",
        "Tekan Masuk. Bila memakai sandi awal dari kartu akun, EMAS meminta sandi baru sebelum halaman lain bisa dibuka.",
      ] },
      { judul: "Daftar akun baru", butir: [
        "Buka tab Daftar.",
        "Isi nama lengkap, email, jabatan atau keperluan, dan kata sandi. Unit kerja boleh kosong.",
        "Kata sandi minimal 8 karakter, berisi huruf dan angka.",
        "Tekan Daftar. Akun baru bisa dipakai setelah disetujui Unit Elektromedik.",
      ] },
    ],
    catatan: [
      "Lupa sandi: hubungi Unit Elektromedik untuk menyetel ulang. Petunjuk ini juga ada di bawah kolom kata sandi.",
      "Kebijakan Privasi dan Syarat & Ketentuan ada di baris paling bawah setiap halaman.",
      "Terlalu banyak sandi salah membuat akun tertahan sebentar. Tunggu beberapa menit, lalu coba lagi.",
      "Kebijakan Privasi menjelaskan data yang disimpan, termasuk kapan nomor kepala ruangan bisa terlihat.",
      "Satu akun untuk satu orang. Tindakan di EMAS tercatat atas nama pemilik akun.",
      "Tekan Keluar setelah memakai komputer bersama.",
    ],
    sumber: ["app/imms/login/", "app/imms/daftar/", "app/imms/ganti-sandi/", "app/imms/syarat/", "app/imms/privasi/", "components/imms/masuk/", "lib/wajib-sandi.ts", "lib/masuk-google.ts"],
  },
  {
    id: "lapor",
    judul: "Lapor kerusakan",
    umum: true,
    menu: "Lapor Kerusakan",
    buka: "/imms/lapor",
    siapa: "Semua orang, tanpa akun",
    isi: "Satu halaman dengan tiga bagian. Yang wajib diisi: nama alat, uraian kerusakan, dan nama pelapor. Tanpa akun, peran pelapor dan petugas pendamping juga wajib. Isian yang sudah terisi diberi tanda Terisi berwarna hijau.",
    langkah: [
      { judul: "1. Scan atau cari", butir: [
        "Tekan tombol emas Scan QR lalu arahkan kamera ke stiker QR pada alat. Bisa juga mengetik nama, merek, atau nomor seri, lalu pilih dari daftar.",
        "Alat yang tidak ada di daftar cukup diketik namanya.",
        "Tanpa akun: setelah alat terpilih, tekan tombol WhatsApp untuk meminta petugas ruangan mendampingi. Bila tombolnya tidak ada, temui petugas di ruangan itu.",
        "Unit kerja dan rincian lokasi boleh diisi agar teknisi cepat menemukan alatnya.",
      ] },
      { judul: "2. Cerita masalah", butir: [
        "Tulis gejalanya, sejak kapan, dan dampaknya ke pelayanan. Contoh gejala bisa diketuk untuk menambah tulisan.",
        "Pilih tingkat urgensi: Rendah, Normal, Tinggi, atau Darurat.",
        "Foto (paling besar 5 MB) atau video (paling besar 20 MB) boleh ditambahkan. Jangan sampai data atau wajah pasien terlihat.",
      ] },
      { judul: "3. Nama dan kirim", butir: [
        "Tanpa akun: pilih peran Anda. Bila Anda bukan petugas rumah sakit, tulis juga nama petugas ruangan yang mendampingi.",
        "Isi nama Anda. Nomor WhatsApp dan tanda tangan boleh kosong.",
        "Periksa ringkasan, lalu tekan Kirim laporan.",
        "Simpan nomor laporan yang muncul. PDF laporan terunduh sendiri, dan salinannya bisa dikirim lewat WhatsApp.",
      ] },
    ],
    catatan: ["Tulisan terlalu kecil? Perbesar teks di Aksesibilitas. Seluruh formulir ikut membesar.", "Hak pelapor tanpa akun: melapor, menerima nomor laporan dan PDF, serta melihat status laporannya di perangkat yang sama. Nama dan kontak hanya untuk menangani laporan.", "Batas wewenang pelapor tanpa akun: tidak bisa mengubah data alat atau status laporan, tidak melihat laporan orang lain, dan tidak memperbaiki atau memindahkan alat.", "Kerusakan yang membahayakan pasien: hubungi petugas Unit Elektromedik secara langsung. Jangan hanya menunggu balasan di EMAS.", "Bila Anda sudah masuk akun, bilah menu tetap ada di halaman ini.", "Bila Anda sudah mengisi apa pun, termasuk nama, lokasi, foto, atau tanda tangan, EMAS bertanya dulu sebelum halaman ditinggalkan supaya isian tidak hilang tanpa sengaja. Data alat yang terisi sendiri dari QR tidak dihitung. Setelah laporan terkirim, EMAS tidak bertanya lagi.", "Tombol Kembali di browser ikut bertanya bila browsernya mendukung. Di sebagian browser, dan bila ditekan dua kali berturut-turut, halaman tetap berpindah.", "Bila gerakan tombol emas mengganggu, hentikan animasi di Aksesibilitas."],
    sumber: ["app/imms/(publik)/lapor/", "app/(sifarmalkes)/lapor/", "app/imms/alat/", "lib/lapor-simpan.ts", "lib/lapor-isian.ts", "lib/lapor-jaga.ts", "lib/pelapor.ts", "lib/wa-ruangan.ts", "lib/wa-ruangan-jenis.ts", "app/api/lapor/wa/"],
  },
  {
    id: "lacak",
    judul: "Lacak laporan dan periksa tanda tangan",
    umum: true,
    menu: "Lacak Laporan",
    buka: "/imms/riwayat",
    siapa: "Semua orang, tanpa akun",
    isi: "Halaman ini menampilkan laporan yang dikirim dari perangkat dan browser yang sama, lengkap dengan statusnya.",
    langkah: [
      { judul: "Melihat status laporan", butir: [
        "Buka Lacak Laporan di HP atau komputer yang dipakai melapor.",
        "Baca bilah progresnya: Terkirim, Ditinjau, Diproses, Selesai. Tanggal dan jam tiap tahap ada di bawah namanya.",
        "Ditinjau berarti petugas sudah menerima laporan. Diproses berarti alat mulai dikerjakan. Laporan yang ditolak atau dibatalkan ditandai merah.",
        "Garis tahap yang sudah lewat berwarna. Belum dimulai berarti laporan sudah diterima tetapi alat belum dikerjakan, jadi garisnya masih abu-abu. Tidak tercatat berarti waktu tahap itu memang tidak tersimpan.",
        "Bila laporan tidak muncul, misalnya karena ganti HP, sebutkan nomor laporan ke Unit Elektromedik.",
      ] },
      { judul: "Memeriksa tanda tangan di PDF", butir: [
        "Pindai kode QR di dekat tanda tangan pada PDF laporan.",
        "Halaman yang terbuka menunjukkan siapa yang menandatangani, kapan, dan apakah isi laporan masih asli.",
      ] },
    ],
    catatan: ["Bila Anda sudah masuk akun, bilah menu tetap ada di halaman ini."],
    sumber: ["app/imms/(publik)/riwayat/", "app/imms/(publik)/verifikasi/", "app/riwayat/", "lib/tahap-laporan.ts"],
  },
  {
    id: "peran",
    judul: "Siapa boleh apa",
    menu: "Semua menu",
    siapa: "Semua pemilik akun",
    isi: "Hak akses mengikuti peran akun. Pengelola juga bisa mematikan halaman atau tindakan tertentu untuk satu peran, jadi menu Anda bisa lebih sedikit dari daftar ini.",
    langkah: [
      { poin: true, butir: [
        "Pelapor: melapor kerusakan dan melihat laporan unitnya, tanpa data alat.",
        "Pengguna Ruangan: melapor kerusakan dan melihat alat di ruangannya.",
        "Penanggung Jawab Ruangan: seperti Pengguna Ruangan, ditambah menandatangani hasil perbaikan.",
        "Pemantau: hanya melihat alat, jadwal, dan laporan kerusakan semua ruangan.",
        "Elektromedis (teknisi): mengelola data alat, menilai EM, serta mengerjakan pemeliharaan, inspeksi, dan perbaikan.",
        "Kepala Instalasi: memvalidasi nilai EM dan jadwal.",
        "Pimpinan: menyetujui atau menolak usulan suku cadang dan pihak ketiga.",
        "Dosen (pembimbing dan penguji): melihat seluruh halaman EMAS dan hasil penelitian, tanpa mengubah data.",
        "Dosen Tamu: seperti Dosen, tanpa jejak audit dan tanpa jawaban responden.",
        "Administrator: ditambah jejak audit, sinkron data, dan keputusan permintaan alat.",
        "Super Administrator: ditambah seluruh pengaturan di CMS.",
      ] },
    ],
    catatan: [
      "Selama belum ada akun Kepala Instalasi atau Pimpinan, admin sistem menggantikan tugasnya. Penggantian itu ditulis di jejak audit.",
      "Tamu dan Dosen hanya melihat. Mereka tidak bisa mengubah data.",
    ],
    sumber: ["lib/role-daftar.ts", "lib/role.ts", "lib/peran.ts", "lib/imms-sesi.ts", "lib/lingkup-alat.ts", "lib/emas.ts"],
  },
  {
    id: "alur",
    judul: "Alur kerja dari awal sampai akhir",
    menu: "Semua menu",
    buka: "/imms",
    siapa: "Semua pemilik akun",
    isi: "Urutan pekerjaan di EMAS, dari alat didata sampai laporannya dibaca pimpinan. Cara mengerjakan tiap langkah ada di babnya sendiri.",
    langkah: [
      { judul: "Alur utama", butir: [
        "Data alat: teknisi mendaftarkan alat dan menempel label QR.",
        "Nilai EM: teknisi menilai, lalu Kepala Instalasi memvalidasi.",
        "Jadwal: EMAS membuat jadwal untuk alat bernilai 12 ke atas, lalu Kepala Instalasi memvalidasi.",
        "Inspeksi dan pemeliharaan terencana: teknisi mengerjakannya dari Jadwal.",
        "Laporan kerusakan: dikirim pelapor, atau dibuat EMAS sendiri bila hasil inspeksi atau pemeliharaan tidak laik.",
        "Perbaikan: teknisi menerima laporan, menganalisis, memperbaiki, lalu menguji alat. Usulan suku cadang dan pihak ketiga diputuskan Pimpinan.",
        "Tanda tangan dan penilaian: teknisi menandatangani, lalu ruangan menilai dan menyetujui hasilnya.",
        "Laporan dan indikator: dihitung dari seluruh catatan di atas.",
      ] },
      { judul: "Siapa menunggu siapa", poin: true, butir: [
        "Perbaikan yang memakai usulan belum bisa dimulai sebelum Pimpinan menyetujuinya. Bila ditolak, teknisi menganalisis ulang.",
        "Teknisi baru bisa menandatangani setelah perbaikan selesai. Ruangan baru bisa menyetujui setelah teknisi menandatangani.",
        "Penghapusan alat menunggu dekontaminasi, penghapusan data pasien, dan persetujuan.",
      ] },
      { judul: "Yang dikerjakan EMAS sendiri", poin: true, butir: [
        "Membuat laporan kerusakan bila inspeksi atau pemeliharaan berakhir Tidak laik.",
        "Membuat laporan tindak lanjut bila ruangan memilih Belum berfungsi.",
        "Menandai alat rusak berat bila perbaikan berakhir Tidak laik, dan kembali baik bila Laik.",
        "Menghitung ulang nilai EM dan jadwal setiap kali perbaikan selesai.",
      ] },
      { judul: "Alur pendukung", poin: true, butir: [
        "Permintaan alat: ruangan meminta, Administrator memutuskan, teknisi memenuhi.",
        "Usulan penghapusan: teknisi mengusulkan di EMAS, pemeriksaan dan persetujuannya di STARS.",
        "Pemeliharaan promotif: teknisi melatih pengguna, lalu mencatatnya.",
        "Akun: pegawai mendaftar, pengelola menyetujui dan menetapkan perannya.",
      ] },
    ],
    catatan: ["Alur ini menjelaskan aplikasi. SOP yang berlaku adalah SOP yang sudah disahkan rumah sakit."],
    sumber: ["lib/imms.ts", "lib/imms-hitung.ts", "lib/emas.ts"],
  },
  {
    id: "inventaris",
    judul: "Mencari alat dan membaca kartu alat",
    menu: "Inventaris > Inventaris Alat",
    buka: "/imms/inventaris",
    siapa: "Semua pemilik akun yang boleh melihat alat",
    isi: "Daftar alat elektromedik aktif. Setiap alat punya kartu berisi data dan seluruh riwayatnya.",
    langkah: [
      { judul: "Mencari alat", butir: [
        "Ketik nama, kode, merek, model, nomor seri, atau kode ASPAK dan SIMAK di kotak cari.",
        "Saring menurut unit kerja atau kondisi. Daftar menampilkan 50 alat per halaman.",
        "Cara cepat: tekan Pindai QR di bilah menu, atau ketik kodenya di kotak barcode. Bila tepat satu alat cocok, kartunya langsung terbuka.",
      ] },
      { judul: "Membaca kartu alat", poin: true, butir: [
        "Kartu berisi identitas, nomenklatur, dokumen, nilai EM, kalibrasi, pekerjaan, laporan kerusakan, pelatihan, dan perpindahan lokasi.",
        "Laporan kerusakan yang perintah kerjanya batal tertulis Dibatalkan.",
        "Teknisi ke atas bisa menekan Ubah data di kartu untuk membetulkan data alat itu.",
        "Tombol di kartu: cetak label QR, laporkan kerusakan, usulkan penghapusan, dan inspeksi sekarang. Tombol yang muncul mengikuti hak akses Anda.",
      ] },
    ],
    catatan: ["Alat dengan nomor seri yang sama diberi tanda. Laporkan ke Unit Elektromedik bila salah satunya keliru."],
    sumber: ["app/imms/(app)/inventaris/", "app/imms/(app)/pindai/", "components/imms/pindai-kamera.tsx", "lib/alat-ganda.ts"],
  },
  {
    id: "data-alat",
    judul: "Menambah dan mengubah data alat",
    menu: "Inventaris > Kelola Data Alat",
    buka: "/imms/data-alat",
    siapa: "Teknisi ke atas",
    isi: "Tempat mendaftarkan alat baru, membetulkan data, dan mengimpor banyak alat sekaligus.",
    langkah: [
      { judul: "Satu alat", butir: [
        "Untuk mengubah: buka kartu alatnya di Inventaris lalu tekan Ubah data, atau cari alatnya di halaman ini lalu tekan Ubah.",
        "Untuk alat baru, mulai isian kosong di halaman ini.",
        "Isi identitas, unit kerja, ruangan, dan foto alat, lalu simpan.",
        "Dokumen seperti buku petunjuk atau sertifikat diunggah setelah data alat tersimpan.",
      ] },
      { judul: "Banyak alat dari Excel atau CSV", butir: [
        "Buka Impor Data Alat, lalu pilih berkas .xlsx, .xls, atau .csv.",
        "Periksa hasil pembacaan berkas sebelum menyimpan.",
        "Akun tanpa izin impor hanya bisa memeriksa berkas, tidak menyimpannya.",
      ] },
    ],
    sumber: ["app/imms/(app)/data-alat/", "components/imms/form-alat.tsx", "lib/dokumen-alat.ts"],
  },
  {
    id: "nomenklatur",
    judul: "Nomenklatur alat",
    menu: "Inventaris > Nomenklatur",
    buka: "/imms/nomenklatur",
    siapa: "Semua pemilik akun yang boleh melihat alat",
    isi: "Padanan nama dan kode alat menurut ASPAK, SIMAK BMD, dan SIERA. Halaman ini hanya untuk dibaca.",
    langkah: [{ poin: true, butir: [
      "Cari nama alat atau kodenya untuk melihat padanannya.",
      "Untuk membetulkan padanan, ubah di Google Sheet nomenklatur. EMAS mengambil perubahannya sendiri secara berkala.",
    ] }],
    sumber: ["app/imms/(app)/nomenklatur/", "lib/nomenklatur-sheet.ts", "lib/padanan-nomenklatur.ts"],
  },
  {
    id: "nilai-em",
    judul: "Nilai EM",
    menu: "Inventaris > Nilai EM",
    buka: "/imms/nilai-em",
    siapa: "Teknisi menilai, Kepala Instalasi memvalidasi",
    isi: "Nilai EM menentukan alat mana yang masuk program pemeliharaan dan seberapa sering diperiksa. Nilai EM = fungsi + risiko + kebutuhan pemeliharaan + riwayat kerusakan.",
    langkah: [
      { judul: "Memberi nilai", butir: [
        "Buka kartu alat dari Inventaris Alat. Skor diisi di sana, bukan di menu Nilai EM.",
        "Pilih skor fungsi (2 sampai 10), risiko (1 sampai 5), dan kebutuhan pemeliharaan (1 sampai 5).",
        "Riwayat awal boleh diisi dari -2 sampai +2 menurut pengetahuan teknisi, lalu simpan.",
      ] },
      { judul: "Memvalidasi", butir: [
        "Buka menu Nilai EM dan saring yang belum divalidasi.",
        "Centang alat yang nilainya sudah benar, lalu tekan tombol validasi.",
        "Nilai yang berubah lagi harus divalidasi ulang.",
      ] },
      { judul: "Arti nilainya", poin: true, butir: [
        "Kurang dari 12: tidak dijadwalkan.",
        "12 sampai 14: inspeksi setahun sekali.",
        "15 sampai 18: inspeksi setahun dua kali.",
        "19 ke atas: inspeksi setahun tiga kali.",
        "Alat yang masuk program juga mendapat pemeliharaan terencana: tiap 6 bulan bila skor pemeliharaannya 4 atau 5, selain itu tiap 12 bulan.",
      ] },
    ],
    catatan: [
      "Skor riwayat dihitung dari kerusakan 30 bulan terakhir. Selama catatan EMAS belum mencapai 30 bulan sejak penilaian pertama, dipakai yang lebih tinggi antara hitungan itu dan riwayat awal dari teknisi.",
      "Nilai EM dan jadwal dihitung ulang setiap kali perbaikan selesai. Administrator juga bisa menekan Hitung ulang semua.",
    ],
    sumber: ["app/imms/(app)/nilai-em/", "app/imms/actions.ts", "lib/imms-hitung.ts", "lib/risiko-who.ts", "lib/imms.ts"],
  },
  {
    id: "jadwal",
    judul: "Jadwal",
    menu: "Pemeliharaan > Jadwal",
    buka: "/imms/jadwal",
    siapa: "Semua melihat, teknisi mengerjakan, Kepala Instalasi memvalidasi",
    isi: "Jadwal inspeksi dan pemeliharaan dibuat otomatis dari nilai EM. Tanggalnya jatuh di hari kerja dan dibagi agar pekerjaan sehari tidak menumpuk.",
    langkah: [
      { judul: "Mengerjakan jadwal", butir: [
        "Pilih rentang 30 hari, 90 hari, 1 tahun, atau Semua. Daftar dikelompokkan per bulan.",
        "Saring menurut kegiatan (inspeksi atau pemeliharaan) atau yang belum divalidasi.",
        "Tekan Kerjakan. EMAS membuat perintah kerja dan langsung membukanya.",
      ] },
      { judul: "Memvalidasi jadwal", butir: ["Centang jadwal yang benar, lalu tekan tombol validasi. Jadwal yang intervalnya berubah harus divalidasi ulang."] },
    ],
    catatan: [
      "Jadwal yang belum divalidasi tetap bisa dikerjakan. Perintah kerjanya diberi tanda belum divalidasi.",
      "Setelah pekerjaan selesai, tanggal berikutnya dihitung sendiri.",
    ],
    sumber: ["app/imms/(app)/jadwal/", "app/imms/actions.ts", "lib/imms.ts", "lib/hari-kerja.ts"],
  },
  {
    id: "terencana",
    judul: "Pemeliharaan terencana",
    menu: "Pemeliharaan > Pemeliharaan Terencana",
    buka: "/imms/terencana",
    siapa: "Teknisi ke atas",
    isi: "Pekerjaan pemeliharaan rutin yang dibuat dari Jadwal.",
    langkah: [{ butir: [
      "Buka perintah kerja dari daftar, atau tekan Kerjakan di Jadwal.",
      "Centang setiap butir yang dikerjakan: persiapan, pembersihan, pelumasan, penggantian aksesoris, dan uji fungsi. Bila ada yang dilewati, alasannya wajib ditulis di catatan.",
      "Isi suku cadang dan biaya bila ada.",
      "Pilih hasil uji fungsi: Laik atau Tidak laik, lalu simpan.",
    ] }],
    catatan: ["Bila hasilnya tidak laik, EMAS membuat laporan kerusakan sendiri."],
    sumber: ["app/imms/(app)/terencana/", "app/imms/actions.ts", "components/imms/daftar-wo.tsx"],
  },
  {
    id: "inspeksi",
    judul: "Inspeksi",
    menu: "Pemeliharaan > Inspeksi",
    buka: "/imms/inspeksi",
    siapa: "Teknisi ke atas",
    isi: "Pemeriksaan keberadaan, fisik, keamanan listrik, dan kinerja alat. Mulai dari Jadwal, atau tekan Inspeksi sekarang di kartu alat.",
    langkah: [{ butir: [
      "Pilih apakah alatnya ada. Bila tidak ada, cukup tulis catatan lalu simpan.",
      "Isi kondisi fisik dan kelengkapan aksesoris.",
      "Tulis hasil ukur keamanan listrik. EMAS langsung membandingkannya dengan batasnya. Kosongkan yang tidak diukur.",
      "Tambahkan hasil ukur kinerja beserta batasnya, lalu tulis alat ukur yang dipakai.",
      "Periksa kesimpulan Laik pakai atau Tidak laik yang muncul di bawah, lalu tekan Simpan hasil inspeksi.",
    ] }],
    catatan: [
      "Hasil yang tidak bisa dibandingkan otomatis meminta Anda memilih Lolos atau Gagal.",
      "Kesimpulan boleh diubah bila tidak tepat. Alasannya wajib ditulis, paling sedikit 10 huruf, dan tercatat di jejak audit.",
      "Tidak laik: laporan kerusakan dibuat sendiri. Masalah aksesoris: dicatat di data alat.",
    ],
    sumber: ["app/imms/(app)/inspeksi/", "app/imms/actions.ts", "components/imms/lembar-inspeksi.tsx", "lib/batas-ukur.ts"],
  },
  {
    id: "promotif",
    judul: "Pemeliharaan promotif",
    menu: "Pemeliharaan > Pemeliharaan Promotif",
    buka: "/imms/promotif",
    siapa: "Semua melihat, teknisi mencatat",
    isi: "Catatan pelatihan cara memakai dan merawat alat untuk pengguna ruangan.",
    langkah: [{ butir: [
      "Catat setelah pelatihan dilaksanakan. Tanggal yang belum terjadi ditolak.",
      "Pilih alat dari daftar yang muncul, lalu isi materi, pemateri, dan nama peserta satu per baris.",
      "Tambahkan foto bila ada (paling banyak 8), lalu simpan.",
      "Lihat catatannya per kegiatan atau per ruangan.",
    ] }],
    catatan: ["Catatan yang salah bisa dihapus oleh pencatatnya atau Administrator."],
    sumber: ["app/imms/(app)/promotif/", "app/imms/actions-promotif.ts", "lib/promotif.ts"],
  },
  {
    id: "keluhan",
    judul: "Menangani laporan kerusakan",
    menu: "Perbaikan > Laporan Keluhan",
    buka: "/imms/keluhan",
    siapa: "Semua melihat laporan yang boleh dilihatnya, teknisi menerima atau menolak",
    isi: "Semua laporan kerusakan, baik dari halaman Lapor Kerusakan maupun yang ditulis di sini. Tersedia tiga tab: Menunggu, Diproses, dan Selesai / ditolak / batal.",
    langkah: [
      { judul: "Melapor dengan akun", butir: [
        "Isi formulir Laporan keluhan baru. Pilih alat dari daftar agar laporan tertaut ke kartunya.",
        "Tambahkan foto, video, atau dokumen bila ada, lalu tekan Kirim laporan.",
      ] },
      { judul: "Menerima atau menolak (teknisi)", butir: [
        "Tetapkan prioritas, lalu tekan Terima. Perintah kerja dibuat dan alat ditandai dalam perbaikan.",
        "Bila laporan tidak tepat, tulis alasannya lalu tekan Tolak.",
      ] },
      { judul: "Berkirim pesan", butir: ["Laporan tanpa akun menampilkan peran pelapor dan petugas pendampingnya di belakang nama.", "Buka nomor laporan untuk membaca bukti, berkirim pesan dengan pelapor, dan melihat tanda tangan."] },
    ],
    catatan: [
      "Batas selesai menurut prioritas: Darurat 2 hari, Mendesak 7 hari, Rutin 30 hari, Jangka panjang 90 hari.",
      "Laporan yang perintah kerjanya dibatalkan tampil sebagai Dibatalkan di tab Selesai / ditolak / batal.",
    ],
    sumber: ["app/imms/(app)/keluhan/", "app/imms/actions.ts", "app/api/imms/keluhan/", "components/imms/form-keluhan.tsx", "components/imms/bukti.tsx", "components/imms/daftar-bukti.tsx", "components/imms/hapus-konfirmasi.tsx", "lib/bukti.ts"],
  },
  {
    id: "perbaikan",
    judul: "Perbaikan, persetujuan, dan tanda tangan",
    menu: "Perbaikan > Perintah Kerja dan Persetujuan Usulan",
    buka: "/imms/perbaikan",
    siapa: "Teknisi mengerjakan, Pimpinan memutuskan usulan",
    isi: "Satu perintah kerja berjalan dari analisis, usulan bila perlu, pelaksanaan, uji fungsi, sampai selesai.",
    langkah: [
      { judul: "Teknisi", butir: [
        "Buka perintah kerja, tulis analisis kerusakan, lalu pilih pelaksana: internal atau pihak ketiga.",
        "Bila perlu suku cadang atau pihak ketiga, isi usulan dan perkiraan biayanya. Usulan dikirim ke pimpinan. Langkah 4 baru terbuka setelah pimpinan menyetujuinya di menu Persetujuan Usulan.",
        "Setelah disetujui, tekan Mulai perbaikan. Tanpa usulan, pekerjaan langsung berjalan.",
        "Tulis laporan hasil, suku cadang, dan biaya, lalu pilih uji fungsi Laik atau Tidak laik.",
        "Unggah bukti sebelum dan sesudah bila ada. Lembar kerja bisa dicetak.",
      ] },
      { judul: "Pimpinan", butir: [
        "Buka Persetujuan Usulan.",
        "Tekan Setujui atau Tolak. Alasan wajib ditulis bila menolak.",
      ] },
      { judul: "Tanda tangan laporan", poin: true, butir: [
        "Pelapor: goresan saat melapor, atau tanda tangan ber-QR.",
        "Teknisi: menandatangani setelah perbaikan selesai.",
        "Penanggung jawab ruangan: menyetujui hasil setelah teknisi menandatangani.",
        "Dokumen lengkap bila ketiganya ada. PDF-nya bisa dibuka dan diunduh dari halaman laporan.",
      ] },
    ],
    catatan: [
      "Selama satu unit belum punya Penanggung Jawab Ruangan yang memakai akunnya, Pengguna Ruangan unit itu boleh mewakili.",
      "Hanya Administrator yang bisa membatalkan atau menghapus perintah kerja.",
      "Saat perintah kerja dibatalkan, usulan yang belum diputuskan ikut ditandai Dibatalkan, bukan Ditolak, dan tidak lagi dihitung menunggu pimpinan.",
      "Perintah kerja yang batal tidak masuk hitungan indikator. Di halamannya, Downtime tertulis Tidak dihitung (batal). Begitu pula Waktu tanggap bila analisis belum pernah disimpan.",
      "Alat yang berhenti karena perbaikan itu kembali Beroperasi bila tidak ada perbaikan lain yang masih terbuka dan kondisinya bukan Rusak Berat atau Afkir. Bila alatnya memang rusak, ubah statusnya di kartu alat.",
    ],
    sumber: ["app/imms/(app)/perbaikan/", "app/imms/(app)/persetujuan/", "app/imms/actions.ts", "app/imms/actions-ttd.ts", "components/imms/panel-ttd.tsx", "components/imms/daftar-wo.tsx", "components/imms/cetak.tsx", "lib/emas-ttd.ts", "lib/lembar-kerja.ts", "lib/perintah-batal.ts"],
  },
  {
    id: "penilaian",
    judul: "Penilaian hasil perbaikan",
    menu: "Perbaikan > Penilaian Perbaikan",
    buka: "/imms/penilaian",
    siapa: "Pengguna ruangan",
    isi: "Setelah teknisi selesai, ruangan memastikan alatnya benar-benar berfungsi.",
    langkah: [{ butir: [
      "Pilih Berfungsi atau Belum berfungsi.",
      "Beri nilai layanan 1 sampai 5 dan catatan bila perlu.",
      "Tekan Kirim konfirmasi.",
    ] }],
    catatan: ["Bila dipilih Belum berfungsi, EMAS membuat laporan tindak lanjut sendiri dengan prioritas Mendesak."],
    sumber: ["app/imms/(app)/penilaian/", "app/imms/actions-trilux.ts", "lib/emas.ts"],
  },
  {
    id: "permintaan-alat",
    judul: "Permintaan alat",
    menu: "Perbaikan > Permintaan Alat",
    buka: "/imms/permintaan-alat",
    siapa: "Semua pemilik akun mengajukan, Administrator memutuskan",
    isi: "Untuk meminta alat baru atau pinjaman dari ruangan lain.",
    langkah: [
      { judul: "Mengajukan", butir: [
        "Isi ruangan dan sampai lima nama alat beserta jumlahnya.",
        "Tulis alasan dan dampaknya pada pelayanan, lalu tekan Kirim permintaan.",
        "Selama belum diputuskan, permintaan masih bisa dibatalkan.",
      ] },
      { judul: "Memutuskan", butir: [
        "Administrator menetapkan jumlah yang disetujui dan memilih Pengadaan, Mutasi, Relokasi, atau Ditolak. Alasan wajib ditulis bila menolak.",
        "Teknisi mencatat jumlah yang sudah terpenuhi. Permintaan selesai bila semuanya terpenuhi.",
      ] },
    ],
    sumber: ["app/imms/(app)/permintaan-alat/", "app/imms/actions-trilux.ts", "lib/emas.ts"],
  },
  {
    id: "penghapusan",
    judul: "Usulan penghapusan alat",
    menu: "Inventaris > Usulan Penghapusan",
    buka: "/imms/penghapusan",
    siapa: "Teknisi ke atas",
    isi: "Mengusulkan alat yang tidak layak dipakai lagi. Alat belum terhapus hanya karena diusulkan.",
    langkah: [
      { judul: "Mengusulkan di EMAS", butir: [
        "Pilih alat, atau tekan Usulkan penghapusan di kartu alat.",
        "Pilih alasan dan tujuan, tambahkan keterangan, lalu ajukan.",
        "Unduh daftar usulan dalam bentuk Excel untuk pengelola aset.",
      ] },
      { judul: "Memeriksa dan memutuskan di STARS, menu HTM WHO 2025", butir: [
        "Teknisi mencentang dekontaminasi dan penghapusan data pasien, lalu memverifikasi usulan.",
        "Administrator menyetujui atau menolak atas nama Direktur.",
        "Bila disetujui, alat menjadi nonaktif dan ditandai Afkir. Berita acaranya bisa diunduh.",
      ] },
    ],
    sumber: ["app/imms/(app)/penghapusan/", "app/api/imms/penghapusan/", "app/imms/actions-trilux.ts", "lib/penghapusan.ts"],
  },
  {
    id: "kalibrasi",
    judul: "Kalibrasi",
    menu: "Inventaris > Kalibrasi",
    buka: "/imms/kalibrasi",
    siapa: "Teknisi ke atas",
    isi: "Menampilkan alat yang kalibrasinya sudah kedaluwarsa atau habis dalam 60 hari. Halaman ini hanya untuk dibaca.",
    langkah: [{ butir: [
      "Periksa daftar yang kedaluwarsa dan yang akan habis.",
      "Unggah sertifikat baru di STARS, menu Kalibrasi. Status di EMAS ikut berubah.",
    ] }],
    sumber: ["app/imms/(app)/kalibrasi/"],
  },
  {
    id: "kir",
    judul: "Kartu inventaris ruangan dan label QR",
    menu: "Inventaris > Kartu Inventaris Ruangan",
    buka: "/imms/kir",
    siapa: "Pemilik akun yang boleh melihat alat. Pengguna ruangan hanya melihat unitnya",
    isi: "Kartu inventaris ruangan (KIR) memuat semua alat aktif di satu ruangan.",
    langkah: [{ butir: [
      "Cari ruangannya, atau saring menurut unit kerja.",
      "Tekan KIR untuk membuka PDF berformat Permendagri 47/2021.",
      "Tekan Label QR untuk mencetak label semua alat di ruangan itu.",
    ] }],
    sumber: ["app/imms/(app)/kir/"],
  },
  {
    id: "suku-cadang",
    judul: "Suku cadang dan bahan habis pakai",
    menu: "Logistik > Suku Cadang & BHP",
    buka: "/imms/suku-cadang",
    siapa: "Teknisi ke atas",
    isi: "Menampilkan persediaan suku cadang dan bahan habis pakai. Halaman ini hanya untuk dibaca.",
    langkah: [{ poin: true, butir: ["Cari barang untuk melihat sisa persediaannya.", "Penambahan dan pengurangan stok dicatat di STARS, menu Stok & BHP."] }],
    sumber: ["app/imms/(app)/suku-cadang/"],
  },
  {
    id: "laporan",
    judul: "Laporan dan indikator",
    menu: "Laporan > Laporan & Indikator",
    buka: "/imms/laporan",
    siapa: "Teknisi ke atas",
    isi: "Rekap pelayanan elektromedik per bulan atau per tahun, untuk semua unit atau satu unit.",
    langkah: [
      { butir: [
        "Pilih periode dan unit kerja, lalu tekan Tampilkan.",
        "Unduh dalam bentuk Excel atau PDF, atau cetak halamannya.",
      ] },
      { judul: "Arti angkanya", poin: true, butir: [
        "Kepatuhan PM: jadwal yang selesai tepat waktu dibagi semua jadwal yang sudah jatuh tempo, dikali 100%.",
        "Waktu tanggap: dari laporan masuk sampai analisis pertama disimpan. Targetnya paling lama 15 menit. Rata-ratanya dihitung dari laporan yang sudah dianalisis.",
        "MTTR: jumlah jam perbaikan dibagi jumlah perbaikan yang selesai, dihitung sejak perbaikan dimulai.",
        "Downtime: dari laporan masuk sampai perbaikan selesai, dijumlahkan untuk semua alat. Perintah kerja yang batal tidak dihitung.",
        "Selesai tepat waktu: perbaikan yang selesai dalam batas prioritasnya dibagi semua perbaikan yang selesai ditambah yang lewat batas dan belum selesai, dikali 100%.",
      ] },
      { judul: "Melihat cara menghitungnya", butir: [
        "Buka bagian Cara menghitung angka ini, di bawah kartu angka pada halaman ini.",
        "Ikuti warnanya: warna yang sama di rumus, contoh, dan angka periode ini menunjukkan bagian yang sama.",
        "Tekan Sumber rumus untuk melihat dokumen dan halamannya.",
        "Di Beranda, penjelasan yang sama terbuka dengan menekan Cara menghitung angka ini.",
      ] },
    ],
    sumber: ["app/imms/(app)/laporan/", "components/imms/rumus.tsx", "lib/rumus-indikator.ts", "lib/imms.ts", "app/api/imms/laporan/", "lib/imms-laporan.ts", "lib/imms-hitung.ts"],
  },
  {
    id: "daftar-pustaka",
    judul: "Daftar pustaka",
    umum: true,
    menu: "Laporan > Daftar Pustaka. Tanpa akun: Bantuan > Daftar pustaka",
    buka: "/imms/daftar-pustaka",
    siapa: "Semua orang",
    isi: "Daftar peraturan, pedoman, buku, dan artikel yang dipakai EMAS.",
    langkah: [
      { poin: true, butir: [
        "Ada tiga kelompok: peraturan dan keputusan; pedoman, buku, dan artikel; serta peraturan yang hanya disebut ALLIES.",
        "Di bawah tiap rujukan tertulis bagian EMAS yang memakainya.",
        "Tanda Berlaku, Berlaku sudah diubah, atau Dicabut mengikuti situs resmi pada tanggal cek yang tertulis di atas halaman.",
        "Tekan Buka sumber untuk membaca halaman resminya di tab baru.",
      ] },
    ],
    catatan: [
      "Status tidak berubah sendiri. Cek lagi di situs resmi sebelum mengutipnya.",
      "Rujukan yang hanya ada di skripsi atau SOP tidak dicantumkan.",
    ],
    sumber: ["app/imms/(app)/daftar-pustaka/", "lib/daftar-pustaka.ts"],
  },
  {
    id: "audit-sinkron",
    judul: "Jejak audit dan sinkron data",
    menu: "Laporan > Jejak Audit dan Sinkron Data",
    buka: "/imms/audit",
    siapa: "Administrator ke atas. Dosen hanya melihat",
    isi: "Jejak Audit mencatat siapa mengubah apa dan kapan. Sinkron Data mengambil data dari sistem lain.",
    langkah: [
      { judul: "Jejak audit", butir: ["Halaman menampilkan 300 catatan terbaru. Catatan tidak bisa diubah dari sini. Untuk dosen, nama akun petugas disamarkan."] },
      { judul: "Sinkron data", poin: true, butir: [
        "Tersedia untuk SIMGPS, TRILUX CMMS PLUS, dan nomenklatur dari Google Sheet. Data TRILUX Lite tinggal arsip.",
        "Sinkron berjalan sendiri menurut jadwalnya. Tekan tombol sinkron bila perlu data terbaru saat itu.",
        "Alat dari sistem lain yang belum cocok dipasangkan sendiri lewat halaman ini.",
      ] },
    ],
    catatan: ["Notifikasi 'dimulai' berarti sinkron masih berjalan. Hasil akhirnya ada di halaman Sinkron Data."],
    sumber: ["app/imms/(app)/audit/", "app/imms/(app)/sinkron/", "app/imms/actions-trilux.ts", "lib/sinkron-trilux.ts"],
  },
  {
    id: "notifikasi",
    judul: "Notifikasi, bantuan, dan aksesibilitas",
    menu: "Lonceng di bilah atas dan tombol Bantuan",
    buka: "/imms/notifikasi",
    siapa: "Semua pemilik akun. Bantuan dan Aksesibilitas juga tanpa akun",
    isi: "Kabar terbaru ada di lonceng. Bantuan singkat dan pengaturan layar ada di tombol Bantuan.",
    langkah: [{ poin: true, butir: [
      "Tekan lonceng untuk melihat laporan dan pekerjaan yang butuh perhatian.",
      "Pemberitahuan laporan baru menyebut peran pelapor dan petugas pendampingnya bila laporan dikirim tanpa akun.",
      "Tekan Bantuan (Alt+H) untuk panduan singkat, pedoman ini, daftar pustaka, dan nomor Unit Elektromedik.",
      "Tekan Aksesibilitas (Alt+A) untuk memperbesar teks, menaikkan kontras, atau menghentikan animasi. Nama menu di bilah ikut membesar selama masih muat.",
      "Setelah masuk akun, Aksesibilitas ada di dalam lembar Bantuan, dan tombol Bantuan ada di bilah menu, bukan di menu atas. Tombol yang tersisa di tepi layar hanya Kembali ke atas. Tanpa akun, keduanya tombol kecil di tepi layar atau di menu.",
      "Tutup lembar Bantuan dengan tanda silang, mengetuk di luarnya, atau tombol Esc.",
      "Ganti mode terang dan gelap dengan tombol matahari atau bulan.",
    ] },
      { judul: "Notifikasi setelah mengisi", poin: true, butir: [
        "Setiap kali isian dikirim, notifikasi muncul di atas layar. Hijau berarti tersimpan. Merah berarti gagal, beserta alasannya.",
        "Bila gagal, isian Anda tidak hilang. Betulkan yang disebut, lalu kirim lagi.",
        "Bila ada isian wajib yang kosong, notifikasi juga memberi tahu.",
      ] },
    ],
    catatan: [
      "Notifikasi setelah mengisi hanya di layar, bukan email atau WhatsApp. Halaman Masuk dan Daftar menampilkan pesannya di formulir.",
    ],
    sumber: ["app/imms/(app)/notifikasi/", "components/imms/lonceng.tsx", "components/imms/aksi-emas.tsx", "lib/notif-laporan.ts", "components/imms/notifikasi.tsx", "components/imms/pakai-kabar.ts", "lib/emas-kabar.ts"],
  },
  {
    id: "allies",
    judul: "Asisten ALLIES",
    menu: "Logo EMAS di kiri atas",
    siapa: "Semua pemilik akun",
    isi: "ALLIES menjawab pertanyaan tentang data yang boleh Anda lihat, dan menyiapkan draf pekerjaan.",
    langkah: [{ butir: [
      "Tekan logo EMAS di kiri atas, lalu ketik pertanyaan, contoh: ringkasan hari ini.",
      "Bila browser mendukung, tekan mikrofon untuk bertanya dengan suara. Suara diolah oleh pembuat browser.",
      "Untuk pekerjaan seperti membuat laporan kerusakan, ALLIES menyiapkan draf. Periksa isinya, lalu tekan tombol Setuju. Tanpa itu tidak ada yang tersimpan.",
    ] }, { judul: "Memindahkan ALLIES", poin: true, butir: [
      "Seret dari logo ke tempat yang Anda mau, atau pakai tombol panah di papan ketik.",
      "Untuk memulangkan: lepaskan di dekat logo, tekan tombol Home, atau tekan Kembalikan ALLIES ke logo di panel obrolan.",
      "Letaknya diingat di perangkat itu saja.",
    ] }],
    catatan: [
      "Bila gerakannya mengganggu, hentikan animasi di Aksesibilitas. Maskotnya lalu diam.",
      "Logo rumah sakit bergantian dengan logo EMAS di tempat yang sama. Bila ALLIES sedang tidak terlihat, arahkan mouse ke logo itu, pilih dengan tombol Tab, atau tunggu beberapa detik. Logo EMAS tetap tampil sampai Anda melepasnya.",
      "Rupa ALLIES dipilih pengelola di CMS Tampilan. Bawaannya bergantian: palang medis dan bulatan pelangi, sesekali Si Denyut muncul utuh sekitar 5 detik. Si Denyut adalah pita EKG bermata, bentuk ALLIES saat lepas dari logo.",
      "Saat menunggu, tiap maskot sesekali bergerak dengan caranya sendiri: logo asli berdenyut, bulatan menggelinding, Si Denyut beriak, kunang-kunang terbang berputar, Si Orb melompat. Itu hiasan, bukan pemberitahuan.",
      "Aurora Si Orb ikut suasana: hijau dan cepat saat ALLIES membaca data, terang saat selesai, jingga saat gagal.",
      "Jawaban ALLIES bisa keliru. Periksa lagi sebelum dipakai mengambil keputusan.",
      "ALLIES tidak memvalidasi nilai EM atau jadwal.",
      "Jangan mengetik data pasien.",
      "Obrolan disimpan per akun, hanya di tab browser itu. Tekan Obrolan baru untuk mengosongkannya.",
    ],
    sumber: ["components/allies/", "app/api/allies/", "lib/allies-akses.ts", "lib/allies-draf-jenis.ts"],
  },
  {
    id: "presentasi",
    judul: "Presentasi",
    menu: "Tombol Presentasi",
    buka: "/imms/presentasi",
    siapa: "Semua orang. Mengubah susunan perlu akun",
    isi: "Ringkasan EMAS layar penuh. Angkanya diambil dari data saat itu dan diperbarui sendiri.",
    langkah: [{ butir: [
      "Tekan Presentasi. Panah kiri dan kanan untuk berpindah, F untuk layar penuh.",
      "Tekan Ubah untuk mengatur urutan, menyembunyikan slide, mengganti teks, atau menambah slide sendiri, lalu simpan.",
      "Unduh sebagai PowerPoint atau PDF. Angkanya mengikuti saat diunduh.",
    ] }],
    sumber: ["app/imms/(app)/presentasi/", "app/api/imms/presentasi/", "components/imms/dek-slide.tsx", "lib/dek-emas.ts", "lib/presentasi-server.ts", "lib/presentasi-berkas.ts"],
  },
  {
    id: "akun",
    judul: "Akun saya",
    menu: "Nama Anda di bilah atas",
    buka: "/imms/akun",
    siapa: "Semua pemilik akun",
    isi: "Foto, biodata, dokumen, status hari ini, dan kata sandi Anda.",
    langkah: [{ poin: true, butir: [
      "Ganti foto dan pilih status hari ini. Status kembali kosong setelah tengah malam.",
      "Isi Biodata dan unggah Dokumen bila diminta. Data pribadi hanya terlihat oleh Anda dan Super Administrator.",
      "Ganti kata sandi di Data Akun.",
      "Teknisi ke atas bisa mengatur notifikasi email dan WhatsApp.",
      "Slide profil di Presentasi memuat laporan terakhir pengguna ruangan. Laporan yang perintah kerjanya batal tertulis Dibatalkan.",
      "Akun dosen hanya memuat nama dan ganti sandi. Sandi Dosen Tamu diganti admin.",
    ] }],
    catatan: ["Administrator juga bisa menyalakan Mode Dosen Pembimbing atau membuat tautan pratinjau. Keduanya hanya untuk melihat dan ada batas waktunya."],
    sumber: ["app/imms/(app)/akun/", "app/imms/tamu/", "app/api/imms/profil/", "components/imms/profil/", "components/imms/tautan-tamu.tsx", "lib/profil.ts", "lib/profil-server.ts", "lib/dokumen-pengguna.ts", "lib/tamu.ts"],
  },
  {
    id: "kuesioner",
    judul: "Kuesioner penelitian",
    menu: "Penelitian > Kuesioner Penelitian",
    buka: "/imms/kuesioner",
    siapa: "Direktur, Top Manajemen, Pimpinan, Kepala Instalasi, Kepala Ruangan, Elektromedis, dan Super Administrator",
    isi: "Empat formulir penelitian tentang EMAS: persetujuan, wawancara, SUS, dan UAT. Menu ini hanya muncul untuk responden yang ditentukan. Dosen membuka hasilnya lewat menu Hasil Penelitian.",
    langkah: [
      { butir: [
        "Buka menunya. Anda tidak perlu masuk lagi.",
        "Isi persetujuan lebih dulu. Bila memilih tidak bersedia, formulir lain tertutup.",
        "Untuk SUS dan UAT, pilih angka 1 (sangat tidak setuju) sampai 5 (sangat setuju).",
        "Untuk isian tertulis, tulis sendiri atau tekan teks bantu di bawah kotak. Teksnya masih bisa diubah. Kalimat yang berakhir titik-titik harus dilengkapi.",
        "Setujui jawaban dengan coretan tanda tangan atau kode QR, lalu tekan Setujui dan simpan. Jawaban yang tersimpan terkunci.",
        "Bila semua formulir selesai, tekan Unduh PDF untuk menyimpan bukti pengisian.",
      ] },
      { judul: "Untuk Super Administrator", poin: true, butir: [
        "Responden: melihat kelengkapan pengisian dan mengunduh formulir kosong.",
        "Menutup sementara: di halaman Responden, tulis alasannya, lalu tekan Tutup sementara. Isian baru ditolak dan jawaban yang tersimpan tidak berubah. Untuk membuka lagi, tekan Buka kuesioner di tempat yang sama.",
        "Coba sebagai responden: pilih peran, lalu tekan Mulai mencoba. Peran akun siapa pun tidak berubah.",
        "Tanda uji: buka satu responden, pilih isiannya, dan tulis alasannya. Isian uji tetap tersimpan, tetapi tidak dihitung dalam rekap dan CSV. Tanda bisa dibatalkan.",
        "Isian uji: melihat semua isian uji dan riwayat siapa yang menandai atau membatalkannya.",
        "Rekap hasil: skor SUS, skor UAT, jawaban wawancara, dan unduhan CSV.",
      ] },
    ],
    catatan: ["Bila tampil tulisan Kuesioner ditutup sementara, isian baru belum diterima. Jawaban Anda yang sudah tersimpan masih bisa dilihat.", "Lembar dan PDF yang bertuliskan \"UJI, bukan data penelitian\" adalah percobaan.", "Bila teks bantu dipakai, pemakaiannya tercatat bersama jawaban."],
    sumber: ["app/imms/(app)/kuesioner/", "app/api/imms/kuesioner/", "lib/kuesioner.ts"],
  },
  {
    id: "dosen",
    judul: "Melihat EMAS dan hasil penelitian sebagai dosen",
    menu: "Penelitian > Ruang Dosen dan Hasil Penelitian",
    buka: "/imms/dosen",
    siapa: "Dosen dan Dosen Tamu",
    isi: "Dosen pembimbing, penguji, dan tamu melihat aplikasi yang dibahas di skripsi. Tidak ada tombol yang bisa mengubah data.",
    langkah: [
      { butir: [
        "Masuk dengan nama pengguna dan sandi di kartu akun. Ikuti petunjuk di kartu.",
        "Buka Ruang Dosen. Isinya tautan ke hasil penelitian, pedoman, presentasi, dan modul F01 sampai F09.",
        "Buka Hasil Penelitian untuk melihat skor SUS dan UAT serta mengunduh instrumen kosong. Dosen juga membaca jawaban wawancara; Dosen Tamu tidak.",
        "Foto bukti, laporan, dan label bisa dibuka dari halamannya masing-masing. Presentasi diunduh dari Ruang Dosen.",
      ] },
    ],
    catatan: ["Hasil penelitian memakai kode responden, tanpa nama, unit, dan tanda tangan. Dosen Tamu hanya melihat angka gabungan.", "Di jejak audit, nama akun petugas disamarkan untuk dosen."],
    sumber: ["app/imms/(app)/dosen/", "lib/kuesioner.ts", "lib/role-daftar.ts", "lib/imms-sesi.ts"],
  },
  {
    id: "cms-tampilan",
    judul: "Mengatur tampilan dan isi EMAS",
    menu: "CMS > CMS Tampilan dan CMS per bagian",
    buka: "/imms/cms",
    siapa: "Super Administrator",
    isi: "Mengubah nama, logo, warna, menu, Beranda, dan petunjuk halaman tanpa menyentuh kode.",
    langkah: [{ poin: true, butir: [
      "CMS Tampilan: pilih versi tampilan, lihat dulu di perangkat Anda, lalu pasang untuk semua.",
      "CMS Tampilan, tab Maskot ALLIES: pilih logo EMAS asli, logo bulat tanpa palang, Si Denyut, kunang-kunang, bergantian, atau Si Orb. Contohnya bergerak di setiap kartu.",
      "Logo instansi tampil di Beranda untuk pengunjung. Setelah petugas masuk, logo itu tampil di kiri atas bergantian dengan logo EMAS. Bila perangkat memakai setelan kurangi gerakan, logonya tetap di Beranda.",
      "Di halaman yang sama, atur identitas, logo, warna, pengumuman, urutan menu, serta foto dan video Beranda.",
      "CMS per bagian: ganti nama menu, judul halaman, dan petunjuk di atas halaman. Menu Daftar Pustaka diatur di CMS Laporan; isi daftarnya tidak bisa diubah dari sini.",
      "Tekan Simpan. Setiap perubahan tercatat di jejak audit.",
    ] }],
    catatan: ["Bila nama menu diganti di sini, sebutannya di pedoman ini tidak ikut berganti."],
    sumber: ["app/imms/(app)/cms/page.tsx", "app/imms/(app)/cms/actions.ts", "app/imms/(app)/cms/unggah.ts", "app/imms/(app)/cms/tampilan/", "app/imms/(app)/cms/[modul]/", "app/api/imms/cms/", "app/api/imms/versi/", "lib/emas-cms.ts", "lib/emas-cms-server.ts"],
  },
  {
    id: "cms-pengguna",
    judul: "Mengatur pengguna dan hak akses",
    menu: "CMS > CMS Pengguna",
    buka: "/imms/cms/pengguna",
    siapa: "Super Administrator",
    isi: "Daftar akun, kartu akun, peran, hak akses, dan nomor WhatsApp ruangan.",
    langkah: [
      { judul: "Pengguna", butir: [
        "Cari nama, atau urutkan menurut Nama, Peran, Unit, Terakhir masuk, atau Status. Tekan tombol yang sama sekali lagi untuk membalik urutan.",
        "Buka satu pengguna untuk mengubah peran, unit, atau status aktif, dan untuk membuat sandi sementara.",
      ] },
      { judul: "Kartu akun", butir: ["Cetak kartu akun per ruangan, lalu serahkan langsung kepada pemiliknya. Sandi di kartu wajib diganti saat pertama masuk, kecuali akun Dosen Tamu.", "Kartu dosen ada di kelompok Dosen."] },
      { judul: "WhatsApp ruangan", butir: [
        "Pilih nomor untuk tombol WhatsApp di Lapor kerusakan: nomor pribadi kepala ruangan, nomor ruangan, atau satu nomor jaga. Pilihan awalnya mati.",
        "Daftar di bawahnya menunjukkan ruangan yang belum punya nomor beserta jumlah alatnya.",
        "Nomor itu terlihat oleh siapa pun yang membuka tombolnya, jadi minta persetujuan pemilik nomor dulu.",
      ] },
      { judul: "Peran dan hak akses", butir: ["Tambah peran baru, lalu nyalakan atau matikan halaman dan tindakan untuk tiap peran."] },
    ],
    catatan: ["Pendaftar baru disetujui di STARS, menu Admin > CMS Pengguna."],
    sumber: ["app/imms/(app)/cms/pengguna/", "lib/urut-pengguna.ts", "lib/nama-pengguna.ts"],
  },
];

/** Berkas EMAS yang tidak perlu dijelaskan ke pengguna: hiasan, kerangka teknis, dan halaman pedoman ini sendiri. */
export const TANPA_BAB: string[] = [
  "app/imms/(app)/pedoman/", "app/api/imms/pedoman/",
  "app/imms/(app)/error.tsx", "app/imms/(app)/loading.tsx", "app/imms/(app)/template.tsx",
  "app/api/imms/promotif/",
  "components/imms/animasi-beranda.tsx", "components/imms/gsap-beranda.tsx", "components/imms/kisah-gulir.tsx", "components/imms/jendela-mac.tsx",
  "components/imms/favicon-emas.tsx", "components/imms/logo.tsx", "components/imms/logo-hidup.tsx", "components/imms/atom.ts", "components/imms/kaki-hakcipta.tsx", "components/imms/form-aksi.tsx",
];

/** Bab yang boleh dibaca: tanpa akun hanya bab umum. */
export const babUntuk = (masuk: boolean) => (masuk ? BAB : BAB.filter((b) => b.umum));
