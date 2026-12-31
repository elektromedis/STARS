import { ROLE_DOSEN, ROLE_DOSEN_TAMU } from "./role-daftar";

/** Peran (Pengguna.role) yang menjadi responden Kuesioner Penelitian EMAS (/imms/kuesioner). */
export const PERAN_KUESIONER = new Set(["Direktur", "Top Manajemen", "Pimpinan", "Kepala Instalasi", "Kepala Ruangan", "Elektromedis", "Super Administrator"]);

/** Dosen melihat hasil penelitian tanpa mengisi: "penuh" = per kode responden, "ringkas" = hanya angka gabungan. */
export const lihatPenelitian = (role: string | null | undefined): "penuh" | "ringkas" | null => (role === ROLE_DOSEN ? "penuh" : role === ROLE_DOSEN_TAMU ? "ringkas" : null);

/** Super Admin (akses penuh) selalu boleh membuka kuesioner sebagai admin peneliti. */
export const bolehKuesioner = (tingkat: string | null | undefined, role: string | null | undefined) =>
  tingkat === "Super Admin" || (!!role && PERAN_KUESIONER.has(role));
