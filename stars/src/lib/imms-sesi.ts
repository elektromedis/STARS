import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { cukup, type Peran } from "./peran";
import { HALAMAN_GANTI_SANDI, wajibGantiSandi } from "./wajib-sandi";

/**
 * Peran IMMS dipetakan ke peran STARS (proposal Tabel 3.5):
 * Pengguna ruangan = Viewer (dengan unit kerja) · Teknisi elektromedis = Operator ·
 * Kepala instalasi (validasi nilai EM & jadwal) dan Pimpinan (keputusan usulan) = Operator dengan peran jabatan
 * masing-masing (role "Kepala Instalasi" / "Pimpinan", lihat wewenang() di role.ts) · Admin sistem = Super Admin.
 */
export const PERAN_IMMS: Record<string, string> = { Viewer: "Pengguna ruangan", Operator: "Teknisi elektromedis", Admin: "Administrator", "Super Admin": "Admin sistem", Tamu: "Tamu (baca saja)", Dosen: "Dosen Pembimbing (baca saja)" };

/** Sebutan peran di EMAS: jabatan khusus lebih dulu, lalu tingkatan. */
export async function peranEmas(u: { id?: string | null; peran: string }) {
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
  if (!(await sesiBacaBerlaku(s.user.peran))) redirect("/imms/login?tamu=gagal"); // tautan/mode dicabut → sesi lama ikut mati
  if (await wajibGantiSandi(s.user.id)) redirect(HALAMAN_GANTI_SANDI);
  // Tamu (tautan pratinjau) boleh membuka halaman tingkat Pengguna ruangan; aksi tulis menolak lewat tolakTamu().
  // Dosen Pembimbing melihat SEMUA halaman (baca saja); aksi tulis memakai sesiAksiImms() yang menolaknya.
  if (s.user.peran !== "Dosen" && !(minimal === "Viewer" && s.user.peran === "Tamu") && !cukup(s.user.peran, minimal)) redirect(`/imms?ditolak=${encodeURIComponent(PERAN_IMMS[minimal] ?? minimal)}`);
  // Sakelar halaman per peran (EMAS → CMS Pengguna / Admin → User System). Tamu & Dosen tidak terpengaruh.
  if (s.user.peran !== "Tamu" && s.user.peran !== "Dosen") {
    const path = (await headers()).get("x-stars-path");
    if (path && path !== "/imms" && !path.startsWith("/imms/cms")) {
      const { bolehMenu } = await import("./role");
      if (!(await bolehMenu(s.user.id, path))) redirect("/imms?tertutup=1");
    }
  }
  return s;
}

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

/** Sesi Tamu/Dosen hanya berlaku selama tautan / Mode Dosen masih aktif. Peran biasa selalu benar. */
export async function sesiBacaBerlaku(peran: string | undefined) {
  if (peran !== "Tamu" && peran !== "Dosen") return true;
  const { statusDosen, statusTamu } = await import("./tamu");
  return Boolean(peran === "Dosen" ? await statusDosen() : await statusTamu());
}
