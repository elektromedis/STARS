"use server";

import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/auth";
import { sesiBacaBerlaku } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { audit, ipDari } from "@/lib/audit";
import { batasi } from "@/lib/rate-limit";
import { ROLE_DOSEN_TAMU } from "@/lib/role-daftar";

export type StatusSandi = { ok?: string; error?: string } | undefined;

const skema = z.object({
  lama: z.string().min(1, "Isi sandi saat ini").max(200),
  baru: z.string().min(8, "Sandi baru minimal 8 karakter").max(200),
  ulang: z.string().max(200),
}).refine((d) => d.baru === d.ulang, { message: "Ulangi sandi baru dengan tepat", path: ["ulang"] })
  .refine((d) => d.baru !== d.lama, { message: "Sandi baru harus berbeda dari sandi saat ini", path: ["baru"] });

/** Ganti sandi akun sendiri (semua peran). Wajib sandi lama; dibatasi 5 percobaan / 15 menit. */
export async function ubahSandiSendiri(_prev: StatusSandi, fd: FormData): Promise<StatusSandi> {
  const s = await auth();
  if (!s?.user?.email) return { error: "Sesi berakhir. Silakan masuk lagi." };
  if (process.env.STARS_MODE === "internet") return { error: "Server ini baca saja. Ganti sandi di server intranet RS." };
  const ip = ipDari(await headers());
  const b = batasi(`sandi:${s.user.email}`, 5, 15 * 60 * 1000);
  if (!b.boleh) return { error: `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(b.sisaDetik / 60)} menit.` };
  const p = skema.safeParse({ lama: fd.get("lama"), baru: fd.get("baru"), ulang: fd.get("ulang") });
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Isian tidak valid." };
  const u = await prisma.pengguna.findUnique({ where: { email: s.user.email }, select: { id: true, sandiHash: true, aktif: true, role: true } });
  if (!u || !u.aktif) return { error: "Akun tidak aktif." };
  if (u.role === ROLE_DOSEN_TAMU) return { error: "Akun tamu dipakai bergantian. Sandinya hanya diganti admin lewat kartu akun." };
  if (!(await bcrypt.compare(p.data.lama, u.sandiHash))) {
    await audit("pengguna.sandi-sendiri.gagal", { email: s.user.email, ip, detail: "sandi saat ini salah" });
    return { error: "Sandi saat ini salah." };
  }
  await prisma.pengguna.update({ where: { id: u.id }, data: { sandiHash: await bcrypt.hash(p.data.baru, 12), wajibGantiSandi: false, gagalLogin: 0, terkunciSampai: null } });
  await audit("pengguna.sandi-sendiri", { email: s.user.email, ip });
  return { ok: "Sandi berhasil diganti. Gunakan sandi baru saat masuk berikutnya." };
}

export type StatusNotif = { ok?: string; error?: string } | undefined;

/** Simpan preferensi notifikasi perubahan data (email/WA) milik sendiri. Tombol "uji" mengirim pesan percobaan. */
export async function simpanNotifSaya(_prev: StatusNotif, fd: FormData): Promise<StatusNotif> {
  const s = await auth();
  if (!s?.user?.email) return { error: "Sesi berakhir. Silakan masuk lagi." };
  if (s.user.peran === "Dosen" || !(await sesiBacaBerlaku(s.user.peran, s.user.id))) return { error: "Akun dosen hanya untuk melihat." };
  const u = await prisma.pengguna.findUnique({ where: { email: s.user.email }, select: { id: true, nama: true, email: true, peran: true } });
  if (!u) return { error: "Akun tidak ditemukan." };
  const { normalWa } = await import("@/lib/wa");
  const mentah = String(fd.get("wa") ?? "").trim();
  const wa = mentah ? normalWa(mentah) : null;
  if (mentah && !wa) return { error: "Nomor WhatsApp tidak valid. Contoh: 0812xxxxxxx." };
  const email = fd.get("email") === "on";
  const { kunciPref, kirimWa, waSiap } = await import("@/lib/notif-kirim");
  const { simpanPengaturan } = await import("@/lib/pengaturan");
  await simpanPengaturan(kunciPref(u.id), JSON.stringify({ email, wa }), u.email);
  await audit("akun.notifikasi", { email: u.email, ip: ipDari(await headers()), detail: `email ${email ? "aktif" : "mati"}, WA ${wa ? "diisi" : "kosong"}` });
  if (fd.get("uji") !== "1") return { ok: "Tersimpan." };
  const { emailSiap, kirimEmail } = await import("@/lib/email");
  const hasil: string[] = []; let gagal = false;
  const tolak = (nama: string) => (e: unknown) => { gagal = true; console.error(`[uji notifikasi] ${nama}:`, e); return `${nama} gagal dikirim, hubungi Admin`; };
  const teks = `Halo ${u.nama}, ini pesan uji notifikasi STARS. Pengiriman sudah berfungsi.`;
  if (email) hasil.push(!emailSiap() ? ((gagal = true), "email belum diatur Admin") : await kirimEmail(u.email, "Uji notifikasi STARS", teks).then(() => "email terkirim", tolak("email")));
  if (wa) hasil.push(!waSiap() ? ((gagal = true), "WA belum diatur Admin") : await kirimWa(wa, teks).then(() => "WA terkirim", tolak("WA")));
  if (gagal) return { error: `Pilihan tersimpan, tetapi uji belum berhasil: ${hasil.join("; ")}.` };
  return hasil.length ? { ok: `Tersimpan. Uji: ${hasil.join("; ")}.` } : { ok: "Tersimpan. Aktifkan email atau isi nomor WA untuk menguji." };
}
