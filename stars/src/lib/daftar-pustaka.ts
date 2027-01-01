/**
 * EMAS: daftar pustaka aplikasi (halaman /imms/daftar-pustaka).
 *
 * Aturan:
 * - Hanya rujukan yang benar-benar dipakai kode EMAS. `bukti` menunjuk berkas dan teksnya; uji
 *   tests/imms/daftar-pustaka.test.ts gagal bila bukti itu hilang, atau bila berkas EMAS menyebut peraturan
 *   yang belum terdaftar di sini.
 * - Rujukan yang hanya dikutip di skripsi atau SOP tidak dicantumkan.
 * - Status peraturan dibaca di situs resmi pada `DICEK`. Ubah tanggalnya hanya setelah semua status dibaca ulang.
 * - Status tidak mengubah hitungan apa pun. Tanpa impor basis data.
 */
export const DICEK = "2027-01-01";

export type Status = { label: "Berlaku" | "Berlaku, sudah diubah" | "Dicabut"; ket?: string };
export type Pustaka = {
  id: string;
  /** Sebutan pendek, seperti yang muncul di layar EMAS. */
  singkat: string;
  /** Kutipan lengkap. */
  lengkap: string;
  /** Hanya untuk peraturan dan keputusan pemerintah. */
  status?: Status;
  dipakai: { bagian: string; guna: string }[];
  /** Halaman resmi tempat judul dan statusnya dibaca. */
  tautan?: string;
  /** Berkas (relatif ke src/) dan teks yang membuktikan pemakaiannya. Tidak ditampilkan. */
  bukti: { berkas: string; teks: string }[];
};
export type Kelompok = { id: string; judul: string; ket: string; isi: Pustaka[] };

const JDIH = "https://jdih.kemkes.go.id/documents/", BPK = "https://peraturan.bpk.go.id/Details/", WHO = "https://www.who.int/publications/i/item/";

export const DAFTAR_PUSTAKA: Kelompok[] = [
  {
    id: "peraturan", judul: "Peraturan dan keputusan", ket: "Menjadi dasar langkah kerja, angka, atau format di EMAS.",
    isi: [
      {
        id: "permenkes-65-2016", singkat: "Permenkes 65/2016",
        lengkap: "Peraturan Menteri Kesehatan Nomor 65 Tahun 2016 tentang Standar Pelayanan Elektromedik. Berita Negara Tahun 2016 Nomor 1995.",
        status: { label: "Berlaku" }, tautan: `${JDIH}peraturan-menteri-kesehatan-nomor-65-tahun-2016`,
        dipakai: [
          { bagian: "Nilai EM", guna: "nilai EM menjadi dasar jadwal, dengan ambang 12" },
          { bagian: "Pemeliharaan Terencana", guna: "urutan pendataan, penyiapan kebutuhan, jadwal, lalu pelaksanaan" },
          { bagian: "Perintah Kerja", guna: "alur perbaikan, termasuk usulan suku cadang atau pihak ketiga" },
        ],
        bukti: [{ berkas: "app/imms/(app)/terencana/page.tsx", teks: "Permenkes 65/2016" }, { berkas: "app/imms/(app)/inventaris/[kode]/page.tsx", teks: "Permenkes 65/2016" }, { berkas: "app/imms/actions.ts", teks: "Permenkes 65/2016" }],
      },
      {
        id: "permenkes-15-2023", singkat: "Permenkes 15/2023",
        lengkap: "Peraturan Menteri Kesehatan Nomor 15 Tahun 2023 tentang Pemeliharaan Alat Kesehatan di Fasilitas Pelayanan Kesehatan. Berita Negara Tahun 2023 Nomor 204.",
        status: { label: "Berlaku" }, tautan: `${JDIH}peraturan-menteri-kesehatan-nomor-15-tahun-2023`,
        dipakai: [{ bagian: "Pemeliharaan Promotif", guna: "arti pemeliharaan promotif, Pasal 3" }],
        bukti: [{ berkas: "app/imms/(app)/promotif/page.tsx", teks: "Permenkes 15/2023 Pasal 3" }],
      },
      {
        id: "kepmenkes-129-2008", singkat: "Kepmenkes 129/2008",
        lengkap: "Keputusan Menteri Kesehatan Nomor 129/Menkes/SK/II/2008 tentang Standar Pelayanan Minimal Rumah Sakit.",
        status: { label: "Berlaku" }, tautan: `${JDIH}keputusan-menteri-kesehatan-nomor-129menkesskii2008`,
        dipakai: [
          { bagian: "Kepatuhan PM", guna: "rumus dan standar 100%, Lampiran II bagian XIX nomor 2" },
          { bagian: "Waktu tanggap", guna: "rumus dan batas 15 menit, Lampiran II bagian XIX nomor 1" },
        ],
        bukti: [{ berkas: "lib/rumus-indikator.ts", teks: "Kepmenkes 129/2008" }],
      },
      {
        id: "permendagri-47-2021", singkat: "Permendagri 47/2021",
        lengkap: "Peraturan Menteri Dalam Negeri Nomor 47 Tahun 2021 tentang Tata Cara Pelaksanaan Pembukuan, Inventarisasi, dan Pelaporan Barang Milik Daerah. Berita Negara Tahun 2021 Nomor 1076.",
        status: { label: "Berlaku" }, tautan: `${BPK}196220/permendagri-no-47-tahun-2021`,
        dipakai: [{ bagian: "Kartu Inventaris Ruangan", guna: "format PDF kartu" }],
        bukti: [{ berkas: "app/imms/(app)/kir/page.tsx", teks: "Permendagri 47/2021" }],
      },
      {
        id: "permendagri-108-2016", singkat: "Permendagri 108/2016",
        lengkap: "Peraturan Menteri Dalam Negeri Nomor 108 Tahun 2016 tentang Penggolongan dan Kodefikasi Barang Milik Daerah. Berita Negara Tahun 2016 Nomor 2083.",
        status: { label: "Berlaku" }, tautan: `${BPK}276593/permendagri-no-108-tahun-2016`,
        dipakai: [{ bagian: "Nomenklatur", guna: "kode dan nama alat menurut SIMAK BMD" }],
        bukti: [{ berkas: "lib/padanan-nomenklatur.ts", teks: "Permendagri 108/2016" }],
      },
      {
        id: "skb-libur-2027", singkat: "SKB 3 Menteri, libur 2027",
        lengkap: "Keputusan Bersama Menteri Agama Nomor 1205 Tahun 2026, Menteri Ketenagakerjaan Nomor 3 Tahun 2026, dan Menteri PANRB Nomor 2 Tahun 2026 tentang Hari Libur Nasional dan Cuti Bersama Tahun 2027.",
        status: { label: "Berlaku", ket: "Hanya untuk tahun 2027." }, tautan: "https://setneg.go.id/baca/index/inilah_skb_3_menteri_libur_nasional_dan_cuti_bersama_2027",
        dipakai: [{ bagian: "Jadwal", guna: "jatuh tempo tidak jatuh pada hari libur dan cuti bersama" }],
        bukti: [{ berkas: "lib/hari-kerja.ts", teks: "SKB 3 Menteri" }],
      },
      {
        id: "uu-27-2022", singkat: "UU 27/2022",
        lengkap: "Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi. Lembaran Negara Tahun 2022 Nomor 196.",
        status: { label: "Berlaku" }, tautan: "https://peraturan.bpk.go.id/Home/Details/229798/uu-no-27-tahun-2022",
        dipakai: [{ bagian: "Kebijakan Privasi", guna: "hak pemilik data" }],
        bukti: [{ berkas: "app/imms/privasi/page.tsx", teks: "UU No. 27 Tahun 2022" }],
      },
    ],
  },
  {
    id: "acuan", judul: "Pedoman, buku, dan artikel", ket: "Acuan teknis untuk hitungan, batas ukur, dan data alat.",
    isi: [
      {
        id: "who-immis-2025", singkat: "WHO IMMIS 2025",
        lengkap: "World Health Organization. Inventory and maintenance management information system for medical devices. Geneva: WHO; 2025. ISBN 978-92-4-011125-7.",
        tautan: `${WHO}9789240111257`,
        dipakai: [
          { bagian: "Beranda dan Laporan & Indikator", guna: "pengertian kelima indikator kinerja" },
          { bagian: "Perintah Kerja", guna: "batas selesai 2, 7, 30, dan 90 hari menurut prioritas" },
          { bagian: "Suku Cadang & BHP", guna: "pengendalian suku cadang" },
        ],
        bukti: [{ berkas: "lib/rumus-indikator.ts", teks: "WHO IMMIS 2025" }, { berkas: "lib/imms-hitung.ts", teks: "WHO IMMIS 2025" }, { berkas: "app/imms/(app)/suku-cadang/page.tsx", teks: "WHO IMMIS" }],
      },
      {
        id: "who-pemeliharaan-2011", singkat: "WHO 2011, program pemeliharaan",
        lengkap: "World Health Organization. Medical equipment maintenance programme overview. WHO Medical device technical series. Geneva: WHO; 2011. ISBN 978-92-4-150153-8.",
        tautan: `${WHO}9789241501538`,
        dipakai: [
          { bagian: "Nilai EM", guna: "skor riwayat kerusakan, dan jarak waktu inspeksi serta pemeliharaan, Lampiran A.1" },
          { bagian: "Jadwal", guna: "perkiraan lama kerja tiap jenis alat, Lampiran C" },
          { bagian: "MTTR", guna: "lama perbaikan dihitung dari mulai sampai selesai" },
        ],
        bukti: [{ berkas: "lib/risiko-who.ts", teks: "WHO Medical equipment maintenance programme overview (2011)" }, { berkas: "lib/hari-kerja.ts", teks: "Lampiran C" }, { berkas: "lib/rumus-indikator.ts", teks: "WHO 2011 hlm. 33" }],
      },
      {
        id: "who-inventaris-2011", singkat: "WHO 2011, inventaris",
        lengkap: "World Health Organization. Introduction to medical equipment inventory management. WHO Medical device technical series. Geneva: WHO; 2011. ISBN 978-92-4-150139-2.",
        tautan: `${WHO}9789241501392`,
        dipakai: [
          { bagian: "Nilai EM", guna: "pilihan skor fungsi, risiko, dan kebutuhan pemeliharaan, Lampiran A" },
          { bagian: "Kelola Data Alat", guna: "isian data inventaris" },
        ],
        bukti: [{ berkas: "lib/risiko-who.ts", teks: "Introduction to medical equipment inventory management" }, { berkas: "components/pemeliharaan/alat-manager.tsx", teks: "Data inventaris (standar WHO)" }],
      },
      {
        id: "fennigkoh-smith-1989", singkat: "Fennigkoh dan Smith 1989",
        lengkap: "Fennigkoh L, Smith B. Clinical equipment management. JCAHO Plant, Technology and Safety Management Series. 1989; no. 2.",
        dipakai: [{ bagian: "Nilai EM", guna: "asal model skor EM" }],
        bukti: [{ berkas: "lib/risiko-who.ts", teks: "Fennigkoh & Smith, 1989" }],
      },
      {
        id: "wang-levenson-2000", singkat: "Wang dan Levenson 2000",
        lengkap: "Wang B, Levenson A. Equipment inclusion criteria: a new interpretation of JCAHO's medical equipment management standard. Journal of Clinical Engineering. 2000;25:26-35.",
        dipakai: [{ bagian: "Kelola Data Alat", guna: "skor EMR. Skor ini tidak dipakai untuk menyusun jadwal" }],
        bukti: [{ berkas: "lib/risiko-who.ts", teks: "Wang & Levenson, 2000" }, { berkas: "components/pemeliharaan/alat-manager.tsx", teks: "Wang–Levenson" }],
      },
      {
        id: "iadanza-2019", singkat: "Iadanza dkk. 2019",
        lengkap: "Iadanza E, Gonnelli V, Satta F, Gherardelli M. Evidence-based medical equipment management: a convenient implementation. Medical & Biological Engineering & Computing. 2019;57(10):2215-2230.",
        tautan: "https://doi.org/10.1007/s11517-019-02021-x",
        dipakai: [{ bagian: "MTTR dan Downtime", guna: "pembanding cara hitung. Rumus EMAS tidak diambil dari sini" }],
        bukti: [{ berkas: "lib/rumus-indikator.ts", teks: "Iadanza dkk. 2019" }],
      },
      {
        id: "kemenkes-2021", singkat: "Pedoman Kemenkes 2021",
        lengkap: "Kementerian Kesehatan RI dan DPP IKATEMI. Pedoman Pengoperasian dan Pemeliharaan Peralatan Kesehatan. Jakarta: Kementerian Kesehatan RI; 2021. ISBN 978-623-301-313-0.",
        tautan: "https://repository.kemkes.go.id/book/261",
        dipakai: [{ bagian: "Inspeksi", guna: "batas uji keamanan listrik di lembar inspeksi" }],
        bukti: [{ berkas: "components/imms/lembar-inspeksi.tsx", teks: "Pedoman Kemenkes 2021" }, { berkas: "lib/batas-ukur.ts", teks: "Pedoman Kemenkes 2021" }],
      },
      {
        id: "ikatemi-1-2023", singkat: "Keputusan IKATEMI 1/2023",
        lengkap: "Keputusan Ketua Umum Ikatan Elektromedis Indonesia Nomor 1 Tahun 2023 tentang Klasifikasi Alat Kesehatan Elektromedik Berdasarkan Tingkat Teknologi dan Risiko, 2 September 2023.",
        dipakai: [{ bagian: "Inventaris Alat dan Kelola Data Alat", guna: "nama baku, tingkat teknologi, dan kelas risiko alat" }],
        bukti: [{ berkas: "lib/klasifikasi-ikatemi.ts", teks: "Nomor 1 Tahun 2023" }, { berkas: "app/imms/(app)/inventaris/[kode]/page.tsx", teks: "Nama baku (IKATEMI)" }],
      },
      {
        id: "brooke-1996", singkat: "Brooke 1996",
        lengkap: "Brooke J. SUS: a \"quick and dirty\" usability scale. Dalam: Jordan PW, dkk., editor. Usability evaluation in industry. London: Taylor and Francis; 1996.",
        dipakai: [{ bagian: "Kuesioner Penelitian", guna: "pernyataan dan cara menghitung skor SUS" }],
        bukti: [{ berkas: "app/imms/(app)/dosen/page.tsx", teks: "Skor SUS" }],
      },
      {
        id: "sauro-2011", singkat: "Sauro 2011",
        lengkap: "Sauro J. A practical guide to the System Usability Scale: background, benchmarks, and best practices. Denver: Measuring Usability LLC; 2011.",
        dipakai: [{ bagian: "Kuesioner Penelitian", guna: "nilai pembanding skor SUS, yaitu 68" }],
        bukti: [{ berkas: "app/imms/(app)/dosen/page.tsx", teks: "Skor SUS" }],
      },
    ],
  },
  {
    id: "allies", judul: "Peraturan yang hanya disebut ALLIES", ket: "Asisten ALLIES mencantumkannya sebagai rujukan jawaban. Tidak ada hitungan atau jadwal EMAS yang memakainya.",
    isi: [
      {
        id: "permenkes-54-2015", singkat: "Permenkes 54/2015",
        lengkap: "Peraturan Menteri Kesehatan Nomor 54 Tahun 2015 tentang Pengujian dan Kalibrasi Alat Kesehatan. Berita Negara Tahun 2015 Nomor 1197.",
        status: { label: "Dicabut", ket: "Dicabut Permenkes 5/2026 tentang Perbekalan Kesehatan, Pasal 125, sejak 4 Mei 2026." }, tautan: `${JDIH}peraturan-menteri-kesehatan-nomor-54-tahun-2015`,
        dipakai: [{ bagian: "Jawaban ALLIES", guna: "tahap pengujian dan kalibrasi" }],
        bukti: [{ berkas: "lib/allies-siklus.ts", teks: "Permenkes No. 54 Tahun 2015" }],
      },
      {
        id: "permenkes-62-2017", singkat: "Permenkes 62/2017",
        lengkap: "Peraturan Menteri Kesehatan Nomor 62 Tahun 2017 tentang Izin Edar Alat Kesehatan, Alat Kesehatan Diagnostik In Vitro dan Perbekalan Kesehatan Rumah Tangga. Berita Negara Tahun 2018 Nomor 82.",
        status: { label: "Dicabut", ket: "Dicabut Permenkes 5/2026 tentang Perbekalan Kesehatan, Pasal 125, sejak 4 Mei 2026." }, tautan: `${JDIH}peraturan-menteri-kesehatan-nomor-62-tahun-2017`,
        dipakai: [{ bagian: "Jawaban ALLIES", guna: "tahap pengadaan" }],
        bukti: [{ berkas: "lib/allies-siklus.ts", teks: "Permenkes No. 62 Tahun 2017" }],
      },
      {
        id: "permendagri-19-2016", singkat: "Permendagri 19/2016",
        lengkap: "Peraturan Menteri Dalam Negeri Nomor 19 Tahun 2016 tentang Pedoman Pengelolaan Barang Milik Daerah.",
        status: { label: "Berlaku, sudah diubah", ket: "Diubah dengan Permendagri 7/2024. Bagian kodefikasinya diganti Permendagri 108/2016." }, tautan: `${BPK}137669/permendagri-no-19-tahun-2016`,
        dipakai: [{ bagian: "Jawaban ALLIES", guna: "tahap penghapusan" }],
        bukti: [{ berkas: "lib/allies-siklus.ts", teks: "Permendagri No. 19 Tahun 2016" }],
      },
    ],
  },
];

export const semuaPustaka = () => DAFTAR_PUSTAKA.flatMap((k) => k.isi);
