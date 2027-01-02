"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { audit, ipDari } from "@/lib/audit";
import { cukup } from "@/lib/peran";
import { bolehTtdPj } from "@/lib/emas-ttd";
import { sesiAksiImms } from "@/lib/imms-sesi";
import { unitBatas } from "@/lib/emas";
import { buatTte } from "@/lib/tte";
import { angkaNip } from "@/lib/nip";
import { ramah, type HasilAksi } from "@/lib/aksi-ramah";

/*
 * Tanda tangan laporan kerusakan di EMAS (alur disetujui Aly, 21 Des 2026):
 * pelapor (coretan saat melapor) → teknisi pelaksana (QR TTE) → penanggung jawab alat/ruangan (QR TTE).
 */

const teks = (f: FormData, k: string, maks = 120) => String(f.get(k) ?? "").trim().slice(0, maks);
const segar = (wr: string, wo?: string | null) => { revalidatePath(`/imms/keluhan/${wr}`); if (wo) revalidatePath(`/imms/perbaikan/${wo}`); };

async function ambilWr(f: FormData) {
  const nomor = teks(f, "nomor", 40);
  const wr = await prisma.permintaanKerja.findUnique({ where: { nomor }, select: { nomor: true, unitKerjaId: true, alat: { select: { unitKerjaId: true } }, perintah: { select: { nomor: true, status: true, tindakan: true } } } });
  if (!wr) throw new Error("Laporan tidak ditemukan.");
  return wr;
}

/** Teknisi pelaksana menandatangani penyelesaian perbaikan (QR). Syarat: perintah kerja Selesai & tindakan terisi. */
export async function ttdTeknisiEmas(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiAksiImms("Operator");
  const wr = await ambilWr(f);
  if (!wr.perintah) throw new Error("Laporan ini belum punya perintah kerja.");
  if (wr.perintah.status !== "Selesai" || !wr.perintah.tindakan?.trim()) throw new Error("Selesaikan perbaikan (isi hasil perbaikan & uji fungsi) sebelum menandatangani.");
  if (await prisma.tandaTangan.findUnique({ where: { nomor_peran: { nomor: wr.nomor, peran: "Teknisi" } } })) throw new Error("Teknisi pelaksana sudah menandatangani laporan ini.");
  const n = angkaNip(f.get("nip"));
  const nama = teks(f, "nama") || s.user.nama || s.user.email || "Teknisi";
  const t = await buatTte({ nomor: wr.nomor, peran: "Teknisi", nama, identitas: `Teknisi Elektromedis${n ? ` · NIP ${n}` : ""}`, ip: ipDari(await headers()) });
  await audit("tte.teknisi", { email: s.user.email, objek: wr.nomor, detail: `EMAS ${wr.perintah.nomor}; token …${t.token.slice(-6)}` });
  segar(wr.nomor, wr.perintah.nomor);
}); }

/** Penanggung jawab alat / ruangan menerima & menyetujui hasil perbaikan (QR). Pengguna ruangan unit itu, atau pimpinan. */
export async function ttdPenanggungJawabEmas(f: FormData): Promise<HasilAksi> { return ramah(async () => {
  const s = await sesiAksiImms("Viewer");
  const wr = await ambilWr(f);
  if (!cukup(s.user.peran, "Admin") && s.user.peran !== "Viewer") throw new Error("Persetujuan ruangan dilakukan oleh pengguna ruangan (penanggung jawab alat) atau pimpinan, bukan teknisi.");
  const batas = unitBatas(s.user);
  const unit = wr.unitKerjaId ?? wr.alat?.unitKerjaId ?? null;
  if (batas && unit !== batas) throw new Error("Laporan ini di luar unit kerja Anda.");
  if (!(await bolehTtdPj(s.user, unit))) throw new Error("Hanya penanggung jawab ruangan ini yang dapat menandatangani.");
  if (!(await prisma.tandaTangan.findUnique({ where: { nomor_peran: { nomor: wr.nomor, peran: "Teknisi" } } }))) throw new Error("Teknisi pelaksana belum menandatangani penyelesaian perbaikan.");
  if (await prisma.tandaTangan.findUnique({ where: { nomor_peran: { nomor: wr.nomor, peran: "KepalaRuangan" } } })) throw new Error("Penanggung jawab ruangan sudah menandatangani laporan ini.");
  const nama = teks(f, "nama");
  if (nama.length < 3) throw new Error("Tulis nama lengkap penanggung jawab.");
  const jabatan = teks(f, "jabatan", 80) || "Kepala Ruangan";
  const n = angkaNip(f.get("nip"));
  const t = await buatTte({ nomor: wr.nomor, peran: "KepalaRuangan", nama, identitas: `${jabatan}${n ? ` · NIP ${n}` : ""}`, ip: ipDari(await headers()) });
  await audit("tte.penanggung-jawab", { email: s.user.email, objek: wr.nomor, detail: `${nama} (${jabatan}); token …${t.token.slice(-6)}` });
  segar(wr.nomor, wr.perintah?.nomor);
}); }
