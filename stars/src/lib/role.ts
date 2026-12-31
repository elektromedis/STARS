/**
 * Peran pengguna (jabatan/fungsi, mengikuti pola TRILUX) + pengaturan akses ON/OFF per peran.
 *
 * Dua lapis:
 *  - TINGKATAN sistem (kolom `peran`: Viewer < Operator < Admin < Super Admin) — pengaman dasar yang sudah ada, tidak berubah.
 *  - PERAN (kolom `role`) — menentukan menu/fitur yang tampil & aksi yang diizinkan, diatur Admin di Admin → User System.
 * Izin efektif = tingkatan mengizinkan DAN sakelar peran ON. Super Administrator selalu penuh.
 */
import { cache } from "react";
import { prisma } from "./prisma";
import { bacaPengaturan, simpanPengaturan } from "./pengaturan";

import { AKSI, ROLE, ROLE_DOSEN_TAMU, ROLE_EMAS_SAJA, ROLE_PENUH, SEMUA_MENU, namaRole, roleBawaan, menuPenutup, type KodeAksi, type RoleKustom } from "./role-daftar";
import { adalahPeran, type Peran } from "./peran";
export * from "./role-daftar";

export type AksesRole = { aksi: Record<string, boolean>; menu: Record<string, boolean> };
const KUNCI = "akses_role";
const KUNCI_KUSTOM = "role_kustom";

/** Peran tambahan (EMAS → CMS Pengguna). Nama tidak boleh sama dengan peran bawaan. */
export async function bacaRoleKustom(): Promise<RoleKustom[]> {
  try {
    const d = JSON.parse((await bacaPengaturan(KUNCI_KUSTOM)) ?? "[]") as Partial<RoleKustom>[];
    return d.filter((r) => typeof r.nama === "string" && r.nama.trim() && !namaRole.has(r.nama) && adalahPeran(r.tingkat))
      .map((r) => ({ nama: r.nama!.trim().slice(0, 60), tingkat: r.tingkat as Peran, ket: String(r.ket ?? "").slice(0, 160), kustom: true as const }));
  } catch { return []; }
}
export async function simpanRoleKustom(daftar: RoleKustom[], oleh: string) {
  await simpanPengaturan(KUNCI_KUSTOM, JSON.stringify(daftar.map(({ nama, tingkat, ket }) => ({ nama, tingkat, ket }))), oleh);
}
/** Peran bawaan + peran tambahan. */
export async function semuaRole(): Promise<{ nama: string; tingkat: Peran; ket: string; kustom?: true }[]> {
  return [...ROLE, ...(await bacaRoleKustom())];
}
export async function roleDikenal(nama: string) {
  return namaRole.has(nama) || (await bacaRoleKustom()).some((r) => r.nama === nama);
}

/** Bawaan: semua menu ON; aksi mengikuti tingkatan bawaan peran. */
export function aksesBawaan(role: string, tingkat?: Peran): AksesRole {
  const t = tingkat ?? ROLE.find((r) => r.nama === role)?.tingkat ?? "Viewer";
  const op = t !== "Viewer", ad = t === "Admin" || t === "Super Admin";
  // Pimpinan & kepala instalasi hanya memutuskan; mengubah data dan mengerjakan perbaikan milik teknisi.
  const kerja = op && role !== "Pimpinan" && role !== "Kepala Instalasi";
  const menuBawaan = (h: string) => {
    if (!ROLE_EMAS_SAJA.has(role)) return true;
    if (h !== "/imms" && !h.startsWith("/imms/")) return false;
    if (role === "Pelapor") return h === "/imms" || h === "/imms/keluhan";
    if (role === ROLE_DOSEN_TAMU) return h !== "/imms/audit" && h !== "/imms/sinkron";
    if (role === "Pemantau") return h !== "/imms/penilaian" && h !== "/imms/permintaan-alat";
    return true;
  };
  return {
    // Pimpinan hanya memutuskan usulan & melihat laporan; validasi hanya milik kepala instalasi (naskah Tabel 3.6).
    aksi: { buat: kerja, ubah: kerja, hapus: ad, impor: kerja, ekspor: true, setujui: ad, proses: kerja, validasi: role === "Kepala Instalasi", usulan: role === "Pimpinan" },
    menu: Object.fromEntries(SEMUA_MENU.map((h) => [h, menuBawaan(h)])),
  };
}

export async function bacaSemuaAkses(): Promise<Record<string, AksesRole>> {
  let simpan: Record<string, Partial<AksesRole>> = {};
  try { simpan = JSON.parse((await bacaPengaturan(KUNCI)) ?? "{}"); } catch { simpan = {}; }
  return Object.fromEntries((await semuaRole()).map((r) => {
    const b = aksesBawaan(r.nama, r.tingkat), s = simpan[r.nama] ?? {};
    return [r.nama, { aksi: { ...b.aksi, ...(s.aksi ?? {}) }, menu: { ...b.menu, ...(s.menu ?? {}) } }];
  }));
}

export async function simpanAksesRole(role: string, akses: AksesRole, oleh: string) {
  let simpan: Record<string, AksesRole> = {};
  try { simpan = JSON.parse((await bacaPengaturan(KUNCI)) ?? "{}"); } catch { simpan = {}; }
  simpan[role] = akses;
  await simpanPengaturan(KUNCI, JSON.stringify(simpan), oleh);
}

/** Akses efektif pengguna yang sedang login (sekali per permintaan). null = tanpa pembatasan peran. */
export const aksesPengguna = cache(async (userId: string | undefined | null): Promise<(AksesRole & { role: string }) | null> => {
  const id = Number(userId);
  if (!Number.isInteger(id) || id <= 0) return null;
  const u = await prisma.pengguna.findUnique({ where: { id }, select: { role: true, peran: true } }).catch(() => null);
  if (!u) return null;
  const role = u.role && (await roleDikenal(u.role)) ? u.role : roleBawaan(u.peran);
  if (role === ROLE_PENUH) return null;
  const akses = (await bacaSemuaAkses())[role];
  return akses ? { role, ...akses } : null;
});

export async function bolehMenu(userId: string | undefined | null, path: string) {
  const a = await aksesPengguna(userId);
  if (!a) return true;
  return menuPenutup(path).every((h) => a.menu[h] !== false);
}

export async function bolehAksi(userId: string | undefined | null, aksi: KodeAksi) {
  const a = await aksesPengguna(userId);
  return !a || a.aksi[aksi] !== false;
}

/**
 * Wewenang jabatan EMAS: "validasi" (kepala instalasi) & "usulan" (pimpinan). Berbeda dari bolehAksi(): akun admin sistem
 * TIDAK otomatis berwenang; ia hanya menggantikan selama belum ada pemegang jabatan yang sudah memakai akunnya
 * (akun aktif dan sandi awalnya sudah diganti).
 */
export type Wewenang = { boleh: boolean; pengganti: boolean };
export async function wewenang(userId: string | undefined | null, aksi: "validasi" | "usulan"): Promise<Wewenang> {
  const id = Number(userId), tidak = { boleh: false, pengganti: false };
  if (!Number.isInteger(id) || id <= 0) return tidak;
  const [akses, kustom, orang] = await Promise.all([bacaSemuaAkses(), bacaRoleKustom(), prisma.pengguna.findMany({ where: { aktif: true }, select: { id: true, role: true, peran: true, wajibGantiSandi: true } })]);
  const dikenal = (r: string) => namaRole.has(r) || kustom.some((k) => k.nama === r);
  const roleDari = (u: { role: string | null; peran: string }) => (u.role && dikenal(u.role) ? u.role : roleBawaan(u.peran));
  const saya = orang.find((u) => u.id === id);
  if (!saya) return tidak;
  const pegang = (u: { role: string | null; peran: string }) => { const r = roleDari(u); return r !== ROLE_PENUH && akses[r]?.aksi[aksi] === true; };
  if (pegang(saya)) return { boleh: true, pengganti: false };
  if (roleDari(saya) !== ROLE_PENUH || orang.some((u) => !u.wajibGantiSandi && pegang(u))) return tidak;
  return { boleh: true, pengganti: true };
}

export const labelAksi = (k: KodeAksi) => AKSI.find((a) => a.kode === k)?.label.replace("Izinkan ", "") ?? k;

/** Untuk route unduhan: 403 bila pengguna yang login dimatikan izin "ekspor"-nya. Pengunjung tanpa akun tidak terpengaruh. */
export async function tolakEkspor() {
  const { auth } = await import("@/auth");
  const s = await auth();
  if (!s?.user || (await bolehAksi(s.user.id, "ekspor"))) return null;
  const { NextResponse } = await import("next/server");
  return NextResponse.json({ error: "Peran Anda tidak diizinkan mengunduh/ekspor data (atur di Admin → User System)." }, { status: 403 });
}
