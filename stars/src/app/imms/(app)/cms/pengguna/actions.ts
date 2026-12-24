"use server";

import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { audit, ipDari } from "@/lib/audit";
import { adalahPeran } from "@/lib/peran";
import { AKSI, MENU_AKSES, ROLE_PENUH, bacaRoleKustom, bacaSemuaAkses, namaRole, roleDikenal, simpanAksesRole, simpanRoleKustom } from "@/lib/role";
import { sandiAcak } from "@/lib/nama-pengguna";
import { buatPengguna, setelUlangSandi, ubahPengguna } from "@/app/admin/pengguna/actions";

export type HasilPengguna = { ok: boolean; pesan: string };

async function superAdmin() {
  const s = await auth();
  if (s?.user?.peran !== "Super Admin") throw new Error("Hanya Super Admin yang dapat mengubah CMS Pengguna.");
  return s;
}
const segar = () => { revalidatePath("/imms", "layout"); revalidatePath("/admin/pengguna"); revalidatePath("/admin/user-system"); };
const hasil = (r: { ok?: string; error?: string } | undefined): HasilPengguna => ({ ok: !r?.error, pesan: r?.error ?? r?.ok ?? "Selesai." });

/** Halaman EMAS yang sakelarnya diatur dari sini: "/imms" (seluruh EMAS) + tiap halaman EMAS. */
const HREF_EMAS = ["/imms", ...(MENU_AKSES.find((g) => g.grup === "EMAS")?.item.map((i) => i.href) ?? [])];

/* ───────── Pengguna (memakai aksi Admin → Pengguna STARS agar aturannya sama) ───────── */
export async function simpanPenggunaCms(d: { id?: number; nama: string; email: string; sandi?: string; peran: string; role: string; unitKerjaId: number | null; aktif: boolean }): Promise<HasilPengguna> {
  await superAdmin();
  const fd = new FormData();
  fd.set("nama", d.nama); fd.set("email", d.email); fd.set("peran", d.peran); fd.set("role", d.role); fd.set("unitKerjaId", d.unitKerjaId ? String(d.unitKerjaId) : "");
  if (d.id) { fd.set("id", String(d.id)); if (d.aktif) fd.set("aktif", "on"); }
  else fd.set("sandi", d.sandi ?? "");
  const r = hasil(d.id ? await ubahPengguna(undefined, fd) : await buatPengguna(undefined, fd));
  segar();
  return r;
}

export async function setelSandiCms(id: number, sandi: string): Promise<HasilPengguna> {
  await superAdmin();
  const fd = new FormData(); fd.set("id", String(id)); fd.set("sandi", sandi);
  return hasil(await setelUlangSandi(undefined, fd));
}

/* ───────── Kartu akun: sandi awal acak, tampil sekali untuk dicetak ───────── */
export type KartuAkun = { nama: string; jabatan: string | null; pengguna: string; sandi: string };
export async function buatKartuAkun(ids: number[]): Promise<{ kartu?: KartuAkun[]; pesan: string }> {
  const s = await superAdmin();
  const id = [...new Set(ids)].filter((x) => Number.isInteger(x) && x > 0 && x !== Number(s.user.id));
  if (!id.length || id.length > 100) return { pesan: "Pilih 1 sampai 100 akun." };
  const orang = await prisma.pengguna.findMany({ where: { id: { in: id }, aktif: true, menunggu: false, peran: { not: "Super Admin" } }, orderBy: { nama: "asc" }, select: { id: true, nama: true, email: true, catatanDaftar: true } });
  if (!orang.length) return { pesan: "Akun tidak ditemukan atau nonaktif." };
  const kartu: (KartuAkun & { id: number; hash: string })[] = [];
  // Sandi acak ±59 bit: cost 10 sudah memadai dan satu ruangan selesai dalam hitungan detik.
  for (const o of orang) { const sandi = sandiAcak(); kartu.push({ id: o.id, nama: o.nama, jabatan: o.catatanDaftar, pengguna: o.email, sandi, hash: await bcrypt.hash(sandi, 10) }); }
  await prisma.$transaction(kartu.map((k) => prisma.pengguna.update({ where: { id: k.id }, data: { sandiHash: k.hash, wajibGantiSandi: true, gagalLogin: 0, terkunciSampai: null } })));
  await audit("pengguna.kartu", { email: s.user.email, ip: ipDari(await headers()), objek: `${kartu.length} akun`, detail: kartu.map((k) => k.pengguna).join(", ").slice(0, 900) });
  revalidatePath("/imms/cms/pengguna");
  return { kartu: kartu.map(({ nama, jabatan, pengguna, sandi }) => ({ nama, jabatan, pengguna, sandi })), pesan: "Kartu dibuat." };
}

/* ───────── Peran tambahan ───────── */
export async function simpanRoleCms(d: { nama: string; tingkat: string; ket: string; lama?: string }): Promise<HasilPengguna> {
  const s = await superAdmin();
  const nama = d.nama.trim().replace(/\s+/g, " ").slice(0, 60);
  if (nama.length < 2) return { ok: false, pesan: "Nama peran minimal 2 huruf." };
  if (!adalahPeran(d.tingkat)) return { ok: false, pesan: "Tingkatan tidak sah." };
  if (namaRole.has(nama)) return { ok: false, pesan: "Nama itu sudah dipakai peran bawaan." };
  const daftar = await bacaRoleKustom();
  const lama = d.lama ? daftar.find((r) => r.nama === d.lama) : undefined;
  if (d.lama && !lama) return { ok: false, pesan: "Peran tidak ditemukan." };
  if (daftar.some((r) => r.nama === nama && r.nama !== d.lama)) return { ok: false, pesan: "Nama peran sudah ada." };
  const baru = { nama, tingkat: d.tingkat, ket: d.ket.trim().slice(0, 160), kustom: true as const };
  await simpanRoleKustom(lama ? daftar.map((r) => (r.nama === lama.nama ? baru : r)) : [...daftar, baru], s.user.email ?? "");
  if (lama && lama.nama !== nama) {
    // Ganti nama: pindahkan pengguna dan sakelar aksesnya ke nama baru.
    await prisma.pengguna.updateMany({ where: { role: lama.nama }, data: { role: nama } });
    const akses = (await bacaSemuaAkses())[lama.nama];
    if (akses) await simpanAksesRole(nama, akses, s.user.email ?? "");
  }
  await audit(lama ? "peran.ubah" : "peran.tambah", { email: s.user.email, ip: ipDari(await headers()), objek: nama, detail: `tingkatan ${d.tingkat}` });
  segar();
  return { ok: true, pesan: lama ? `Peran ${nama} diperbarui.` : `Peran ${nama} ditambahkan. Atur hak aksesnya di tab Hak akses.` };
}

export async function hapusRoleCms(nama: string): Promise<HasilPengguna> {
  const s = await superAdmin();
  const daftar = await bacaRoleKustom();
  if (!daftar.some((r) => r.nama === nama)) return { ok: false, pesan: "Hanya peran tambahan yang bisa dihapus." };
  const dipakai = await prisma.pengguna.count({ where: { role: nama } });
  if (dipakai) return { ok: false, pesan: `Peran masih dipakai ${dipakai} pengguna. Pindahkan dulu ke peran lain.` };
  await simpanRoleKustom(daftar.filter((r) => r.nama !== nama), s.user.email ?? "");
  await audit("peran.hapus", { email: s.user.email, ip: ipDari(await headers()), objek: nama });
  segar();
  return { ok: true, pesan: `Peran ${nama} dihapus.` };
}

/* ───────── Hak akses ON/OFF ───────── */
export async function simpanAksesCms(role: string, aksi: Record<string, boolean>, menu: Record<string, boolean>): Promise<HasilPengguna> {
  const s = await superAdmin();
  if (role === ROLE_PENUH) return { ok: false, pesan: "Super Administrator selalu memiliki akses penuh." };
  if (!(await roleDikenal(role))) return { ok: false, pesan: "Peran tidak dikenal." };
  const lama = (await bacaSemuaAkses())[role];
  const aksiBaru = { ...lama.aksi, ...Object.fromEntries(AKSI.map((a) => [a.kode, aksi[a.kode] !== false])) };
  // Hanya sakelar EMAS yang diubah dari sini; sakelar menu STARS tetap seperti di Admin → User System.
  const menuBaru = { ...lama.menu, ...Object.fromEntries(HREF_EMAS.map((h) => [h, menu[h] !== false])) };
  await simpanAksesRole(role, { aksi: aksiBaru, menu: menuBaru }, s.user.email ?? "");
  const mati = HREF_EMAS.filter((h) => !menuBaru[h]).length;
  await audit("peran.akses", { email: s.user.email, ip: ipDari(await headers()), objek: role, detail: `EMAS: ${AKSI.filter((a) => aksiBaru[a.kode]).length}/${AKSI.length} aksi ON, ${mati} halaman OFF` });
  segar();
  return { ok: true, pesan: `Hak akses ${role} tersimpan. Berlaku saat pengguna membuka halaman berikutnya.` };
}
