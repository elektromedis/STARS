/**
 * Batas sandi salah saat masuk. Satu wifi rumah sakit = satu IP untuk ratusan pegawai, jadi:
 * - 5 sandi salah per akun dari satu IP, dan 40 sandi salah per IP (semua akun), dalam 15 menit;
 * - masuk yang berhasil tidak menghabiskan jatah IP, dan tidak pula menghapus hitungan salah milik akun lain.
 * Kunci akun (10 sandi salah dari mana pun) tetap diurus auth.ts.
 */
import { batasi, kembalikan, reset } from "./rate-limit";

export const MAKS_PER_AKUN = 5, MAKS_PER_IP = 40, JENDELA_MENIT = 15;
const JENDELA_MS = JENDELA_MENIT * 60 * 1000;
const kunciIp = (ip: string) => `login:${ip}`, kunciAkun = (ip: string, akun: string) => `login:${ip}:${akun}`;

/** Catat satu percobaan sebelum sandi diperiksa. `sebab` diisi bila percobaan ditolak. */
export function mulaiMasuk(ip: string, akun: string): { boleh: boolean; sisaDetik: number; sebab?: string } {
  const i = batasi(kunciIp(ip), MAKS_PER_IP, JENDELA_MS);
  if (!i.boleh) return { ...i, sebab: `IP melebihi ${MAKS_PER_IP} percobaan` };
  const a = batasi(kunciAkun(ip, akun), MAKS_PER_AKUN, JENDELA_MS);
  if (!a.boleh) {
    kembalikan(kunciIp(ip)); // sandi tidak diperiksa: jangan habiskan jatah rekan satu wifi
    return { ...a, sebab: `akun melebihi ${MAKS_PER_AKUN} percobaan dari IP ini` };
  }
  return { boleh: true, sisaDetik: 0 };
}

/** Sandi benar: hapus hitungan akun ini, kembalikan jatah IP yang dipakai percobaan ini. */
export function masukBerhasil(ip: string, akun: string) {
  reset(kunciAkun(ip, akun));
  kembalikan(kunciIp(ip));
}
