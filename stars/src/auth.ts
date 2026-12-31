import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { authConfig } from "./auth.config";
import { prisma } from "./lib/prisma";
import { audit, ipDari } from "./lib/audit";
import { batasi } from "./lib/rate-limit";
import { masukBerhasil, mulaiMasuk } from "./lib/batas-masuk";
import { akunDariGoogle, googleSiap, halamanTolakGoogle } from "./lib/masuk-google";
import { peranSesi } from "./lib/role-daftar";
import { cekTamu, PERAN_DOSEN, PERAN_TAMU, statusDosen } from "./lib/tamu";

const MAKS_GAGAL_AKUN = 10; // setelah ini akun dikunci 15 menit
const KUNCI_MENIT = 15;

const skemaLogin = z.object({ email: z.string().trim().toLowerCase().min(3).max(200), password: z.string().min(1).max(200) });

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    /** Google: hanya akun yang sudah ada dan disetujui (lib/masuk-google.ts). Cara masuk lain sudah diperiksa di authorize(). */
    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;
      const ip = ipDari(await headers());
      const r = await akunDariGoogle(profile, ip);
      if (!("akun" in r)) return halamanTolakGoogle(r.sebab);
      Object.assign(user, r.akun); // diteruskan ke jwt(): isi sesi sama dengan masuk memakai sandi
      await prisma.pengguna.update({ where: { id: Number(r.akun.id) }, data: { terakhirLogin: new Date() } });
      await audit("login.google", { email: r.akun.email, ip });
      return true;
    },
  },
  providers: [
    // Bawaan penyedia Google menyimpan alamat foto; di sini hanya id, nama, dan email.
    ...(googleSiap() ? [Google({ profile: (p) => ({ id: p.sub, email: p.email, name: p.name, nama: p.name, peran: "Viewer", unitKerjaId: null, unitKerja: null }) })] : []),
    Credentials({
      name: "Email dan sandi",
      credentials: { email: { label: "Email", type: "email" }, password: { label: "Sandi", type: "password" } },
      async authorize(raw, req) {
        const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "lokal";
        const parsed = skemaLogin.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        // 1) pembatas per akun+IP dan per IP (lihat lib/batas-masuk.ts)
        const b = mulaiMasuk(ip, email);
        if (!b.boleh) {
          await audit("login.dibatasi", { email, ip, detail: `${b.sebab}; coba lagi ${b.sisaDetik}s` });
          return null;
        }

        const u = await prisma.pengguna.findUnique({ where: { email }, include: { unitKerja: true } });
        if (!u || !u.aktif) {
          // tetap hitung hash agar waktu respons mirip (mengurangi enumerasi akun)
          await bcrypt.compare(password, "$2a$10$CwTycUXWue0Thq9StjUM0uJ8ZzYwSxJv1V5nYQmQJmQ9kqXnQYl2y");
          await audit("login.gagal", { email, ip, detail: u ? "akun nonaktif" : "akun tidak ada" });
          return null;
        }
        if (u.terkunciSampai && u.terkunciSampai > new Date()) {
          await audit("login.terkunci", { email, ip, detail: `terkunci sampai ${u.terkunciSampai.toISOString()}` });
          return null;
        }
        const cocok = await bcrypt.compare(password, u.sandiHash);
        if (!cocok) {
          const gagal = u.gagalLogin + 1;
          const kunci = gagal >= MAKS_GAGAL_AKUN;
          await prisma.pengguna.update({
            where: { id: u.id },
            data: { gagalLogin: kunci ? 0 : gagal, terkunciSampai: kunci ? new Date(Date.now() + KUNCI_MENIT * 60 * 1000) : null },
          });
          await audit(kunci ? "akun.dikunci" : "login.gagal", { email, ip, detail: kunci ? `${MAKS_GAGAL_AKUN} kali sandi salah` : `sandi salah (${gagal})` });
          return null;
        }

        await prisma.pengguna.update({ where: { id: u.id }, data: { gagalLogin: 0, terkunciSampai: null, terakhirLogin: new Date() } });
        masukBerhasil(ip, email);
        await audit("login.berhasil", { email, ip });
        return { id: String(u.id), email: u.email, name: u.nama, nama: u.nama, peran: peranSesi(u), unitKerjaId: u.unitKerjaId, unitKerja: u.unitKerja?.nama ?? null };
      },
    }),
    // Tautan pratinjau EMAS (baca saja) — lihat src/lib/tamu.ts.
    Credentials({
      id: "tamu",
      name: "Tautan pratinjau",
      credentials: { token: { label: "Token", type: "text" } },
      async authorize(raw, req) {
        const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "lokal";
        if (!batasi(`tamu:${ip}`, 10, KUNCI_MENIT * 60 * 1000).boleh) return null;
        if (!(await cekTamu((raw as { token?: unknown })?.token))) { await audit("login.tamu-gagal", { ip }); return null; }
        await audit("login.tamu", { email: "tamu@emas", ip });
        return { id: "tamu", email: "tamu@emas", name: "Tamu (pratinjau)", nama: "Tamu (pratinjau)", peran: PERAN_TAMU, unitKerjaId: null, unitKerja: null };
      },
    }),
    // Mode Dosen Pembimbing (diaktifkan Admin, berbatas waktu): masuk otomatis, baca saja, semua fitur EMAS.
    Credentials({
      id: "dosen",
      name: "Dosen Pembimbing",
      credentials: {},
      async authorize(_raw, req) {
        if (!(await statusDosen())) return null;
        const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "lokal";
        await audit("login.dosen", { email: "dosen@emas", ip });
        return { id: "dosen", email: "dosen@emas", name: "Dosen Pembimbing", nama: "Dosen Pembimbing", peran: PERAN_DOSEN, unitKerjaId: null, unitKerja: null };
      },
    }),
  ],
});
