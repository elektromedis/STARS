import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { cukup, type Peran } from "./peran";
import { roleDosen } from "./role-daftar";
import { HALAMAN_GANTI_SANDI, wajibGantiSandi } from "./wajib-sandi";

/**
 * Peran IMMS dipetakan ke peran STARS (proposal Tabel 3.5):
 * Pengguna ruangan = Viewer (dengan unit kerja) · Teknisi elektromedis = Operator ·
 * Kepala instalasi (validasi nilai EM & jadwal) dan Pimpinan (keputusan usulan) = Operator dengan peran jabatan
 * masing-masing (role "Kepala Instalasi" / "Pimpinan", lihat wewenang() di role.ts) · Admin sistem = Super Admin.
 */
export const PERAN_IMMS: Record<string, string> = { Viewer: "Pengguna ruangan", Operator: "Teknisi elektromedis", Admin: "Administrator", "Super Admin": "Admin sistem", Tamu: "Tamu (baca saja)", Dosen: "Dosen Pembimbing (baca saja)" };

/** Akun sungguhan (ada di tabel Pengguna); sesi tautan Tamu dan Mode Dosen memakai id teks. */
const adaAkun = (id: string | null | undefined) => Number.isInteger(Number(id)) && Number(id) > 0;
const roleAkun = async (id: string | null | undefined) => (await (await import("./role")).aksesPengguna(id))?.role;

/** Sebutan peran di EMAS: jabatan khusus lebih dulu, lalu tingkatan. */
export async function peranEmas(u: { id?: string | null; peran: string }) {
  if (u.peran === "Dosen" && adaAkun(u.id)) return `${(await roleAkun(u.id)) ?? "Dosen"} (baca saja)`;
  if (u.peran === "Operator") {
    const { aksesPengguna } = await import("./role");
    const r = (await aksesPengguna(u.id))?.role;
    if (r === "Kepala Instalasi") return "Kepala instalasi elektromedis";
    if (r && r !== "Elektromedis") return r;
  }
  return PERAN_IMMS[u.peran] ?? u.peran;
}

export async function sesiImms(minimal: Peran = "Viewer") {
  const s = await auth();
  if (!s?.user) redirect("/imms/login");
  if (!(await sesiBacaBerlaku(s.user.peran, s.user.id))) redirect("/imms/login?tamu=gagal"); // tautan/mode dicabut → sesi lama ikut mati
  if (await wajibGantiSandi(s.user.id)) redirect(HALAMAN_GANTI_SANDI);
  // Tamu (tautan pratinjau) boleh membuka halaman tingkat Pengguna ruangan; aksi tulis menolak lewat tolakTamu().
  // Dosen Pembimbing melihat SEMUA halaman (baca saja); aksi tulis memakai sesiAksiImms() yang menolaknya.
  if (s.user.peran !== "Dosen" && !(minimal === "Viewer" && s.user.peran === "Tamu") && !cukup(s.user.peran, minimal)) redirect(`/imms?ditolak=${encodeURIComponent(PERAN_IMMS[minimal] ?? minimal)}`);
  // Sakelar halaman per peran (EMAS → CMS Pengguna / Admin → User System). Tamu & Mode Dosen (tanpa akun) tidak terpengaruh.
  if (adaAkun(s.user.id)) {
    const path = (await headers()).get("x-stars-path");
    if (path && path !== "/imms" && !path.startsWith("/imms/cms")) {
      const { bolehMenu } = await import("./role");
      if (!(await bolehMenu(s.user.id, path))) redirect("/imms?tertutup=1");
    }
  }
  return s;
}

/** Dosen menilai pencatatannya, bukan orangnya: nama akun petugas disamarkan di jejak audit dan riwayat sinkron. */
export const samarAkun = (s: { user: { peran: string } }, e: string | null) => (e && s.user.peran === "Dosen" ? `${e.slice(0, 2)}•••` : e);

/** Untuk aksi tulis yang terbuka bagi Pengguna ruangan: sesi tamu hanya boleh membaca. */
export function tolakTamu(s: { user: { peran: string } }) {
  if (s.user.peran === "Tamu" || s.user.peran === "Dosen") throw new Error("Mode pratinjau hanya untuk melihat. Masuk dengan akun untuk mengubah data.");
}

/** Untuk server action: sesi + peran, dan sesi baca-saja (Tamu/Dosen) selalu ditolak. */
export async function sesiAksiImms(minimal: Peran = "Viewer") {
  const s = await sesiImms(minimal);
  tolakTamu(s);
  return s;
}

/** Sesi Tamu/Dosen hanya berlaku selama tautan / Mode Dosen masih aktif, dan sesi akun dosen selama akunnya aktif dan berperan dosen. Peran lain berlaku, kecuali akunnya baru dijadikan dosen: harus masuk ulang. */
export async function sesiBacaBerlaku(peran: string | undefined, id?: string | null) {
  if (peran !== "Tamu" && peran !== "Dosen") {
    if (peran === "Super Admin" || !adaAkun(id)) return true;
    const { prisma } = await import("./prisma");
    return !roleDosen((await prisma.pengguna.findUnique({ where: { id: Number(id) }, select: { role: true } }))?.role);
  }
  if (peran === "Dosen" && adaAkun(id)) {
    const { prisma } = await import("./prisma");
    const u = await prisma.pengguna.findUnique({ where: { id: Number(id) }, select: { aktif: true, role: true } });
    return Boolean(u?.aktif && roleDosen(u.role));
  }
  const { statusDosen, statusTamu } = await import("./tamu");
  return Boolean(peran === "Dosen" ? await statusDosen() : await statusTamu());
}
