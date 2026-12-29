/**
 * Teks pedoman untuk perubahan yang kodenya masih di PR lain. Tidak tampil di EMAS dan tidak ikut diunduh.
 *
 * Bila `penanda` (relatif ke src/) sudah ada di repo, PR itu berarti sudah digabung: pindahkan teksnya ke isi.ts,
 * tambah catatan di RIWAYAT, hapus dari sini, lalu `npm run pedoman:kunci`. Uji gagal selama belum dipindah.
 *
 * Urutan penggabungan yang disarankan: 51, 49, 50, lalu PR pedoman ini.
 */
import type { Langkah } from "./isi";

export type Menunggu = { pr: number; penanda: string; riwayat: string; bab: { id: string; petunjuk: string; langkah?: Langkah[]; catatan?: string[] }[] };

export const MENUNGGU: Menunggu[] = [
  {
    pr: 51, penanda: "components/allies/obrolan-simpan.ts",
    riwayat: "ALLIES: status akun dan obrolan di panel disegarkan saat pindah halaman.",
    bab: [{ id: "allies", petunjuk: "Tambahkan ke catatan.", catatan: ["Obrolan disimpan per akun, hanya di tab browser itu. Tekan Obrolan baru untuk mengosongkannya."] }],
  },
  {
    pr: 49, penanda: "components/imms/notifikasi.tsx",
    riwayat: "Setiap isian kini memunculkan notifikasi di atas layar: hijau bila tersimpan, merah bila gagal.",
    bab: [
      {
        id: "notifikasi", petunjuk: "Tambahkan sebagai kelompok langkah.",
        langkah: [{ judul: "Notifikasi setelah mengisi", butir: [
          "Setiap kali isian dikirim, notifikasi muncul di atas layar. Hijau berarti tersimpan. Merah berarti gagal, beserta alasannya.",
          "Bila gagal, isian Anda tidak hilang. Betulkan yang disebut, lalu kirim lagi.",
          "Bila ada isian wajib yang kosong, notifikasi juga memberi tahu.",
        ] }],
        catatan: ["Notifikasi ini hanya di layar, bukan email atau WhatsApp. Halaman Masuk dan Daftar menampilkan pesannya di formulir."],
      },
      { id: "audit-sinkron", petunjuk: "Tambahkan ke catatan.", catatan: ["Notifikasi 'dimulai' berarti sinkron masih berjalan. Hasil akhirnya ada di halaman Sinkron Data."] },
    ],
  },
  {
    pr: 50, penanda: "components/allies/denyut.ts",
    riwayat: "Tombol ALLIES di kanan bawah diganti tokoh Si Denyut yang duduk di logo EMAS dan bisa dipindah.",
    bab: [{
      id: "allies", petunjuk: "Ganti kelompok langkah pertama, dan ganti menu menjadi 'Si Denyut di logo EMAS'.",
      langkah: [
        { butir: [
          "Tekan Si Denyut, bulatan kecil di logo EMAS, lalu ketik pertanyaan. Contoh: ringkasan hari ini.",
          "Bila browser mendukung, tekan mikrofon untuk bertanya dengan suara. Suara diolah oleh pembuat browser.",
          "Untuk pekerjaan seperti membuat laporan kerusakan, ALLIES menyiapkan draf. Periksa isinya, lalu tekan tombol Setuju. Tanpa itu tidak ada yang tersimpan.",
        ] },
        { judul: "Memindahkan Si Denyut", butir: [
          "Seret ke tempat yang Anda mau, atau pakai tombol panah di papan ketik. Saat lepas dari logo, wajahnya muncul dan bentuknya terbentang menjadi pita EKG.",
          "Untuk memulangkan: lepaskan di dekat logo, tekan tombol Home, atau tekan Kembalikan ALLIES ke logo di panel obrolan.",
          "Letaknya diingat di perangkat itu saja.",
        ] },
      ],
      catatan: ["Bila gerakannya mengganggu, hentikan animasi di Aksesibilitas."],
    }],
  },
];
