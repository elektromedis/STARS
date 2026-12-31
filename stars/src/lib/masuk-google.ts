/**
 * Masuk dengan Google untuk EMAS. Google hanya membuktikan pemilik email; yang menentukan boleh masuk tetap tabel Pengguna:
 * akun harus sudah ada, sudah disetujui, aktif, dan emailnya sama. Tidak ada akun yang dibuat dari sini.
 * Aktif hanya bila AUTH_GOOGLE_ID dan AUTH_GOOGLE_SECRET diisi di server (deploy/.env).
 */
import { prisma } from "./prisma";
import { audit } from "./audit";
import { peranSesi } from "./role-daftar";

export const googleSiap = () => Boolean(process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim());

type ProfilGoogle = { email?: string | null; email_verified?: boolean | null; hd?: unknown } | null | undefined;

/** Email yang memang dikelola Google (Gmail atau Google Workspace) dan terverifikasi; selain itu null karena pemiliknya bisa sudah berganti. */
export function emailDariGoogle(p: ProfilGoogle): string | null {
  const email = typeof p?.email === "string" ? p.email.trim().toLowerCase() : "";
  if (p?.email_verified !== true || !/^[^@\s]+@[^@\s]+$/.test(email)) return null;
  return /@(gmail|googlemail)\.com$/.test(email) || (typeof p.hd === "string" && p.hd !== "") ? email : null;
}

export type SebabGoogle = "tolak" | "belum" | "menunggu" | "nonaktif" | "terkunci";

/** Cari akun yang boleh dibuka oleh profil Google ini. Penolakan dicatat di log audit. */
export async function akunDariGoogle(p: ProfilGoogle, ip: string | null) {
  const email = emailDariGoogle(p);
  const tolak = async (sebab: SebabGoogle) => { await audit("login.google-gagal", { email: email ?? p?.email ?? null, ip, detail: sebab }); return { sebab }; };
  if (!email) return tolak("tolak");
  const u = await prisma.pengguna.findUnique({ where: { email }, include: { unitKerja: { select: { nama: true } } } });
  if (!u) return tolak("belum");
  if (u.menunggu) return tolak("menunggu");
  if (!u.aktif) return tolak("nonaktif");
  if (u.terkunciSampai && u.terkunciSampai > new Date()) return tolak("terkunci");
  return { akun: { id: String(u.id), email: u.email, name: u.nama, nama: u.nama, peran: peranSesi(u), unitKerjaId: u.unitKerjaId, unitKerja: u.unitKerja?.nama ?? null } };
}

/** Halaman tujuan bila Google berhasil tetapi akunnya tidak bisa dibuka. */
export const halamanTolakGoogle = (s: SebabGoogle) => (s === "belum" ? "/imms/daftar?google=belum" : `/imms/login?google=${s}`);
