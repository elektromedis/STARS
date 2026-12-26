/** Peran (Pengguna.role) yang menjadi responden Kuesioner Penelitian EMAS (/imms/kuesioner). */
export const PERAN_KUESIONER = new Set(["Direktur", "Top Manajemen", "Pimpinan", "Kepala Instalasi", "Kepala Ruangan", "Elektromedis", "Super Administrator"]);

/** Super Admin (akses penuh) selalu boleh membuka kuesioner sebagai admin peneliti. */
export const bolehKuesioner = (tingkat: string | null | undefined, role: string | null | undefined) =>
  tingkat === "Super Admin" || (!!role && PERAN_KUESIONER.has(role));
