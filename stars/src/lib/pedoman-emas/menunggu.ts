/**
 * Teks pedoman untuk perubahan yang kodenya masih di PR lain. Tidak tampil di EMAS dan tidak ikut diunduh.
 *
 * Bila `penanda` (relatif ke src/) sudah ada di repo, PR itu berarti sudah digabung: pindahkan teksnya ke isi.ts,
 * tambah catatan di RIWAYAT, hapus dari sini, lalu `npm run pedoman:kunci`. Uji gagal selama belum dipindah.
 *
 * PR 50 menyusul sesudah PR pedoman ini.
 */
import type { Langkah } from "./isi";

export type Menunggu = { pr: number; penanda: string; riwayat: string; bab: { id: string; petunjuk: string; langkah?: Langkah[]; catatan?: string[] }[] };

export const MENUNGGU: Menunggu[] = [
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
