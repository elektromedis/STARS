"use server";

import { headers } from "next/headers";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { audit, ipDari } from "@/lib/audit";
import { adalahPeran } from "@/lib/peran";
import { AKSI, MENU_AKSES, ROLE_PENUH, bacaRoleKustom, bacaSemuaAkses, namaRole, roleDikenal, simpanAksesRole, simpanRoleKustom } from "@/lib/role";
import { ROLE_DOSEN_TAMU } from "@/lib/role-daftar";
import { sandiAcak, skemaEmailAtauNama } from "@/lib/nama-pengguna";
import { skemaProfil, statusBerlaku, urlFoto, type HasilProfil } from "@/lib/profil";
import { gantiFoto, modeBaca, penanggungJawab } from "@/lib/profil-server";
import { nomorPonsel, simpanWaRuangan } from "@/lib/wa-ruangan";
import { SUMBER_WA } from "@/lib/wa-ruangan-jenis";
import { daftarDokumen, hapusDokumen, tambahDokumen } from "@/lib/dokumen-pengguna-server";
import type { Dokumen, HasilDokumen } from "@/lib/dokumen-pengguna";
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

/* ───────── Profil satu pengguna: diambil saat dibuka, tidak ikut dikirim bersama daftar ───────── */
const KOLOM_PROFIL = { telepon: true, nip: true, noStr: true, noSip: true, pangkat: true } as const;
export type ProfilCms = { id: number; nama: string; email: string; foto: string | null; status: string | null; unit: string | null; ruangan: string | null; pj: string[]; nilai: { telepon: string | null; nip: string | null; noStr: string | null; noSip: string | null; pangkat: string | null }; dokumen: Dokumen[] };
export async function bacaProfilCms(id: number): Promise<ProfilCms | null> {
  await superAdmin();
  const u = Number.isInteger(id) ? await prisma.pengguna.findUnique({ where: { id }, select: { id: true, nama: true, email: true, foto: true, statusHari: true, statusTanggal: true, unitKerjaId: true, unitKerja: { select: { nama: true } }, ruangan: { select: { id: true, nama: true, unitKerjaId: true, aktif: true } }, ...KOLOM_PROFIL } }) : null;
  if (!u) return null;
  const r = u.ruangan?.aktif && (!u.unitKerjaId || u.ruangan.unitKerjaId === u.unitKerjaId) ? u.ruangan : null;
  return { id: u.id, nama: u.nama, email: u.email, foto: urlFoto(u.id, u.foto), status: statusBerlaku(u)?.label ?? null, unit: u.unitKerja?.nama ?? null, ruangan: r?.nama ?? null,
    pj: await penanggungJawab(u.unitKerjaId ?? r?.unitKerjaId ?? null, r?.id ?? null), nilai: { telepon: u.telepon, nip: u.nip, noStr: u.noStr, noSip: u.noSip, pangkat: u.pangkat }, dokumen: await daftarDokumen(u.id) };
}

export async function simpanProfilCms(id: number, _prev: HasilProfil, fd: FormData): Promise<HasilProfil> {
  const s = await superAdmin();
  if (modeBaca()) return { error: "Server ini baca saja." };
  const u = Number.isInteger(id) ? await prisma.pengguna.findUnique({ where: { id }, select: { id: true, nama: true, email: true, ...KOLOM_PROFIL } }) : null;
  if (!u) return { error: "Pengguna tidak ditemukan." };
  const nama = String(fd.get("nama") ?? "").trim().replace(/\s+/g, " ");
  if (nama.length < 2 || nama.length > 100) return { error: "Nama 2–100 huruf.", kolom: "nama" };
  const login = skemaEmailAtauNama.safeParse(fd.get("email"));
  if (!login.success) return { error: login.error.issues[0]?.message, kolom: "email" };
  const kembar = await prisma.pengguna.findUnique({ where: { email: login.data }, select: { id: true } });
  if (kembar && kembar.id !== u.id) return { error: "Nama pengguna itu sudah dipakai akun lain.", kolom: "email" };
  const p = skemaProfil.safeParse(Object.fromEntries(Object.keys(KOLOM_PROFIL).map((k) => [k, fd.get(k)])));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Isian tidak valid.", kolom: String(p.error.issues[0]?.path[0] ?? "") };
  const data = { nama, email: login.data, ...p.data };
  const berubah = (Object.keys(data) as (keyof typeof data)[]).filter((k) => data[k] !== u[k]);
  if (!berubah.length) return { ok: "Tidak ada yang berubah." };
  await prisma.pengguna.update({ where: { id: u.id }, data });
  await audit("pengguna.profil", { email: s.user.email, ip: ipDari(await headers()), objek: login.data, detail: `kolom: ${berubah.join(", ")}` }); // nilainya sengaja tidak dicatat
  segar();
  return { ok: berubah.includes("email") ? "Tersimpan. Pemilik akun masuk dengan nama pengguna baru." : "Profil tersimpan." };
}

export async function hapusFotoCms(id: number): Promise<HasilPengguna> {
  const s = await superAdmin();
  if (modeBaca() || !Number.isInteger(id) || !(await gantiFoto(id, null))) return { ok: false, pesan: "Foto tidak bisa dihapus." };
  await audit("pengguna.profil", { email: s.user.email, ip: ipDari(await headers()), objek: `akun ${id}`, detail: "foto dihapus" });
  return { ok: true, pesan: "Foto dihapus." };
}

/* ───────── Dokumen kepegawaian milik pengguna lain (Super Admin) ───────── */
export async function unggahDokumenCms(id: number, fd: FormData): Promise<HasilDokumen> {
  const s = await superAdmin();
  if (modeBaca()) return { ok: false, pesan: "Server ini baca saja." };
  const u = Number.isInteger(id) ? await prisma.pengguna.findUnique({ where: { id }, select: { id: true, email: true } }) : null;
  if (!u) return { ok: false, pesan: "Pengguna tidak ditemukan." };
  const r = await tambahDokumen(u.id, fd);
  if ("error" in r) return { ok: false, pesan: r.error };
  await audit("pengguna.dokumen", { email: s.user.email, ip: ipDari(await headers()), objek: u.email, detail: `unggah: ${r.judul}` });
  return { ok: true, pesan: "Dokumen tersimpan.", dokumen: await daftarDokumen(u.id) };
}

export async function hapusDokumenCms(id: number, penggunaId: number): Promise<HasilDokumen> {
  const s = await superAdmin();
  if (modeBaca()) return { ok: false, pesan: "Server ini baca saja." };
  const d = await hapusDokumen(id, penggunaId);
  if (!d) return { ok: false, pesan: "Dokumen tidak ditemukan." };
  await audit("pengguna.dokumen", { email: s.user.email, ip: ipDari(await headers()), objek: `akun ${penggunaId}`, detail: `hapus: ${d.judul}` });
  return { ok: true, pesan: "Dokumen dihapus.", dokumen: await daftarDokumen(penggunaId) };
}

/**
 * Reset sandi oleh Super Admin. Sandi lama tidak pernah bisa dilihat (disimpan sebagai hash bcrypt).
 * Sandi sementara acak tampil sekali untuk diserahkan; pemilik akun wajib menggantinya saat masuk.
 */
export async function resetSandiCms(id: number): Promise<HasilPengguna & { sandi?: string }> {
  const s = await superAdmin();
  if (modeBaca()) return { ok: false, pesan: "Server ini baca saja." };
  if (String(id) === s.user.id) return { ok: false, pesan: "Untuk akun Anda sendiri, ganti sandi di Akun Saya → Data Akun." };
  const u = Number.isInteger(id) ? await prisma.pengguna.findUnique({ where: { id }, select: { id: true, email: true, peran: true, role: true, aktif: true } }) : null;
  if (!u) return { ok: false, pesan: "Pengguna tidak ditemukan." };
  const sandi = sandiAcak(), tamu = u.role === ROLE_DOSEN_TAMU;
  await prisma.pengguna.update({ where: { id: u.id }, data: { sandiHash: await bcrypt.hash(sandi, 12), wajibGantiSandi: !tamu, gagalLogin: 0, terkunciSampai: null } });
  await audit("pengguna.sandi", { email: s.user.email, ip: ipDari(await headers()), objek: u.email, detail: "reset: sandi sementara" });
  segar();
  return { ok: true, pesan: `Sandi ${u.email} direset. Serahkan sandi ini${tamu ? "" : "; pemilik akun wajib menggantinya saat masuk"}.`, sandi };
}

/* ───────── Kartu akun: sandi awal acak, tampil sekali untuk dicetak ───────── */
export type KartuAkun = { nama: string; jabatan: string | null; pengguna: string; sandi: string; tamu: boolean };
export async function buatKartuAkun(ids: number[]): Promise<{ kartu?: KartuAkun[]; pesan: string }> {
  const s = await superAdmin();
  if (modeBaca()) return { pesan: "Server ini baca saja." };
  const id = [...new Set(ids)].filter((x) => Number.isInteger(x) && x > 0 && x !== Number(s.user.id));
  if (!id.length || id.length > 100) return { pesan: "Pilih 1 sampai 100 akun." };
  const orang = await prisma.pengguna.findMany({ where: { id: { in: id }, aktif: true, menunggu: false, peran: { not: "Super Admin" } }, orderBy: { nama: "asc" }, select: { id: true, nama: true, email: true, catatanDaftar: true, role: true } });
  if (!orang.length) return { pesan: "Akun tidak ditemukan atau nonaktif." };
  const kartu: (KartuAkun & { id: number; hash: string })[] = [];
  // Sandi acak ±59 bit: cost 10 sudah memadai dan satu ruangan selesai dalam hitungan detik.
  for (const o of orang) { const sandi = sandiAcak(); kartu.push({ id: o.id, nama: o.nama, jabatan: o.catatanDaftar, pengguna: o.email, sandi, tamu: o.role === ROLE_DOSEN_TAMU, hash: await bcrypt.hash(sandi, 10) }); }
  // Akun Dosen Tamu dipakai bergantian: sandinya tidak diganti pemakai; kartu baru membuat sandi lama tidak berlaku.
  await prisma.$transaction(kartu.map((k) => prisma.pengguna.update({ where: { id: k.id }, data: { sandiHash: k.hash, wajibGantiSandi: !k.tamu, gagalLogin: 0, terkunciSampai: null } })));
  await audit("pengguna.kartu", { email: s.user.email, ip: ipDari(await headers()), objek: `${kartu.length} akun`, detail: kartu.map((k) => k.pengguna).join(", ").slice(0, 900) });
  revalidatePath("/imms/cms/pengguna");
  return { kartu: kartu.map(({ nama, jabatan, pengguna, sandi, tamu }) => ({ nama, jabatan, pengguna, sandi, tamu })), pesan: "Kartu dibuat." };
}

/* ───────── Nomor untuk tombol WhatsApp di Lapor Kerusakan ───────── */
export async function simpanWaRuanganCms(d: { sumber: string; unit: Record<string, string>; jaga: string }): Promise<HasilPengguna> {
  const s = await superAdmin();
  if (modeBaca()) return { ok: false, pesan: "Server ini baca saja." };
  const sumber = SUMBER_WA.find((x) => x.kode === d?.sumber)?.kode;
  if (!sumber) return { ok: false, pesan: "Pilihan nomor tidak dikenal." };
  const units = new Map((await prisma.unitKerja.findMany({ select: { id: true, nama: true } })).map((u) => [String(u.id), u.nama]));
  const unit: Record<string, string> = {};
  for (const [k, v] of Object.entries(d.unit ?? {})) {
    const nama = units.get(k);
    if (!nama || typeof v !== "string" || !v.trim()) continue;
    const n = nomorPonsel(v);
    if (!n) return { ok: false, pesan: `Nomor ruangan ${nama} tidak sah. Contoh: 0812xxxxxxx.` };
    unit[k] = n;
  }
  const isiJaga = typeof d.jaga === "string" ? d.jaga.trim() : "", jaga = nomorPonsel(isiJaga);
  if (isiJaga && !jaga) return { ok: false, pesan: "Nomor jaga tidak sah. Contoh: 0812xxxxxxx." };
  if (sumber === "jaga" && !jaga) return { ok: false, pesan: "Isi nomor jaga dulu." };
  await simpanWaRuangan({ sumber, unit, jaga }, s.user.email ?? null);
  await audit("lapor.wa", { email: s.user.email, ip: ipDari(await headers()), objek: sumber, detail: `${Object.keys(unit).length} nomor ruangan, nomor jaga ${jaga ? "ada" : "kosong"}` }); // nomornya sengaja tidak dicatat
  segar();
  return { ok: true, pesan: sumber === "mati" ? "Tombol WhatsApp dimatikan." : "Tersimpan. Tombol WhatsApp langsung berlaku." };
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
