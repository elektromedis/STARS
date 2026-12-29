/**
 * Teks pedoman untuk perubahan yang kodenya masih di PR lain. Tidak tampil di EMAS dan tidak ikut diunduh.
 *
 * Bila `penanda` (relatif ke src/) sudah ada di repo, PR itu berarti sudah digabung: pindahkan teksnya ke isi.ts,
 * tambah catatan di RIWAYAT, hapus dari sini, lalu `npm run pedoman:kunci`. Uji gagal selama belum dipindah.
 */
import type { Langkah } from "./isi";

export type Menunggu = { pr: number; penanda: string; riwayat: string; bab: { id: string; petunjuk: string; langkah?: Langkah[]; catatan?: string[] }[] };

export const MENUNGGU: Menunggu[] = [];
