"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { audit, ipDari } from "@/lib/audit";
import { sesiAksiImms } from "@/lib/imms-sesi";
import { batasi } from "@/lib/rate-limit";
import { hariWib, kodeStatus, skemaProfil, STATUS_HARI, type HasilProfil } from "@/lib/profil";
import { fotoSah, gantiFoto, modeBaca } from "@/lib/profil-server";
import { daftarDokumen, hapusDokumen, tambahDokumen } from "@/lib/dokumen-pengguna-server";
import type { HasilDokumen } from "@/lib/dokumen-pengguna";

/** Selalu akun milik sesi ini; id tidak pernah diambil dari formulir. */
async function saya() {
  const s = await sesiAksiImms();
  if (modeBaca()) return { error: "Server ini baca saja." };
  const u = await prisma.pengguna.findUnique({ where: { id: Number(s.user.id) }, select: { id: true, email: true, aktif: true, unitKerjaId: true, telepon: true, nip: true, noStr: true, noSip: true, pangkat: true, ruanganId: true } });
  return u?.aktif ? { u } : { error: "Akun tidak aktif." };
}
const catat = async (email: string, aksi: string, detail: string) => audit(aksi, { email, ip: ipDari(await headers()), objek: email, detail });

/** Simpan isian profil milik sendiri. Nama, nama pengguna, unit, dan peran hanya lewat CMS Pengguna. */
export async function simpanProfilSaya(_prev: HasilProfil, fd: FormData): Promise<HasilProfil> {
  const { u, error } = await saya();
  if (!u) return { error };
  const p = skemaProfil.safeParse(Object.fromEntries(["telepon", "nip", "noStr", "noSip", "pangkat"].map((k) => [k, fd.get(k)])));
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Isian tidak valid.", kolom: String(p.error.issues[0]?.path[0] ?? "") };
  const ruanganId = Number(fd.get("ruanganId")) || null;
  if (ruanganId) {
    const r = await prisma.ruangan.findUnique({ where: { id: ruanganId }, select: { unitKerjaId: true, aktif: true } });
    if (!r?.aktif || (u.unitKerjaId && r.unitKerjaId !== u.unitKerjaId)) return { error: "Ruangan itu di luar unit kerja Anda.", kolom: "ruanganId" };
  }
  const data = { ...p.data, ruanganId };
  const berubah = (Object.keys(data) as (keyof typeof data)[]).filter((k) => data[k] !== u[k]);
  if (!berubah.length) return { ok: "Tidak ada yang berubah." };
  await prisma.pengguna.update({ where: { id: u.id }, data });
  await catat(u.email, "profil.ubah", `kolom: ${berubah.join(", ")}`); // nilainya sengaja tidak dicatat
  revalidatePath("/imms/akun");
  return { ok: "Profil tersimpan." };
}

/** Status hari ini; kosong = hapus. */
export async function aturStatusSaya(kode: string | null): Promise<HasilProfil> {
  const { u, error } = await saya();
  if (!u) return { error };
  const k = kodeStatus(kode);
  if (kode && !k) return { error: "Status tidak dikenal." };
  await prisma.pengguna.update({ where: { id: u.id }, data: { statusHari: k, statusTanggal: k ? hariWib() : null } });
  revalidatePath("/imms/akun");
  return { ok: k ? `Status hari ini: ${STATUS_HARI.find((s) => s.kode === k)!.label}.` : "Status dikosongkan." };
}

export async function simpanFotoSaya(fd: FormData): Promise<HasilProfil> {
  const { u, error } = await saya();
  if (!u) return { error };
  if (!batasi(`foto-profil:${u.id}`, 10, 10 * 60 * 1000).boleh) return { error: "Terlalu sering mengganti foto. Coba lagi nanti." };
  const f = fd.get("foto");
  const isi = f instanceof File && f.size <= 1024 * 1024 ? new Uint8Array(await f.arrayBuffer()) : null;
  if (!isi || !fotoSah(isi)) return { error: "Foto tidak dikenali atau terlalu besar." };
  await gantiFoto(u.id, isi);
  await catat(u.email, "profil.foto", "foto diganti");
  revalidatePath("/imms/akun");
  return { ok: "Foto tersimpan." };
}

export async function hapusFotoSaya(): Promise<HasilProfil> {
  const { u, error } = await saya();
  if (!u) return { error };
  await gantiFoto(u.id, null);
  await catat(u.email, "profil.foto", "foto dihapus");
  revalidatePath("/imms/akun");
  return { ok: "Foto dihapus." };
}

/** Unggah dokumen kepegawaian milik sendiri (STR, SIP, sertifikat, KTP, SK). */
export async function unggahDokumenSaya(fd: FormData): Promise<HasilDokumen> {
  const { u, error } = await saya();
  if (!u) return { ok: false, pesan: error ?? "Akun tidak aktif." };
  if (!batasi(`dokumen:${u.id}`, 20, 10 * 60 * 1000).boleh) return { ok: false, pesan: "Terlalu sering mengunggah. Coba lagi nanti." };
  const r = await tambahDokumen(u.id, fd);
  if ("error" in r) return { ok: false, pesan: r.error };
  await catat(u.email, "profil.dokumen", `unggah: ${r.judul}`);
  revalidatePath("/imms/akun");
  return { ok: true, pesan: "Dokumen tersimpan.", dokumen: await daftarDokumen(u.id) };
}

export async function hapusDokumenSaya(id: number): Promise<HasilDokumen> {
  const { u, error } = await saya();
  if (!u) return { ok: false, pesan: error ?? "Akun tidak aktif." };
  const d = await hapusDokumen(id, u.id);
  if (!d) return { ok: false, pesan: "Dokumen tidak ditemukan." };
  await catat(u.email, "profil.dokumen", `hapus: ${d.judul}`);
  revalidatePath("/imms/akun");
  return { ok: true, pesan: "Dokumen dihapus.", dokumen: await daftarDokumen(u.id) };
}
