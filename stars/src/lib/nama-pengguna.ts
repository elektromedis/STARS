import { randomInt } from "node:crypto";
import { z } from "zod";

/** Isian "email" pada akun boleh berupa email atau nama pengguna (mis. "budi.santoso") untuk pegawai tanpa email. */
export const POLA_NAMA_PENGGUNA = /^[a-z0-9][a-z0-9._-]{2,59}$/;
export const skemaEmailAtauNama = z.string().trim().toLowerCase().max(200)
  .refine((v) => POLA_NAMA_PENGGUNA.test(v) || z.email().safeParse(v).success, "Isi email, atau nama pengguna (3–60 huruf kecil/angka/titik)");
export const adalahEmail = (v: string) => v.includes("@");

const HURUF = "abcdefghjkmnpqrstuvwxyz23456789"; // tanpa i, l, o, 0, 1 agar tidak salah baca di kartu cetak
/** Sandi awal acak, 3 × 4 huruf (±59 bit), mudah diketik di HP: "k7mp-x3rt-9whd". */
export const sandiAcak = () => Array.from({ length: 3 }, () => Array.from({ length: 4 }, () => HURUF[randomInt(HURUF.length)]).join("")).join("-");
/** Isi sandiHash akun yang belum dibuatkan sandi: tidak cocok dengan sandi apa pun. */
export const TANPA_SANDI = "!";
