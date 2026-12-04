"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { audit, ipDari } from "@/lib/audit";
import { s, pesan } from "@/lib/aksi-admin";
import { izin } from "@/lib/izin-admin";
import { aspakTerkonfigurasi, bacaUlangAspak, cocokkanUlangTersimpan } from "@/lib/integrations/aspak/sync";

const HAL = "/admin/aspak-rekon";
const kembali = (fd: FormData) => { const k = s(fd, "kembali", 300); return k.startsWith(HAL) ? k : HAL; };

/** Tombol "Baca ulang ASPAK" (hanya baca dari ASPAK; tidak mengubah data alat STARS). */
export async function bacaUlangSekarang() {
  const se = await sesiHalaman("Admin"); await izin(se, "impor", HAL);
  if (!aspakTerkonfigurasi()) pesan(HAL, "error", "Akun ASPAK belum diisi di .env server (ASPAK_USERNAME, ASPAK_PASSWORD).");
  await audit("aspak.rekon.baca", { email: se.user.email, ip: ipDari(await headers()), objek: "Baca ulang ASPAK" });
  const p = bacaUlangAspak({ trigger: "MANUAL", oleh: se.user.email, log: (x) => console.log(`[aspak] ${x}`) });
  const hasil = await Promise.race([p.then((r) => `ok:${r.aspak} alat ASPAK dibaca — ${r.cocok} cocok, ${r.perluCek} perlu cek, ${r.hanyaAspak} hanya di ASPAK, ${r.hanyaStarsAktif} hanya di STARS.`).catch((e: Error) => `error:${e.message}`), new Promise<string>((r) => setTimeout(() => r("jalan"), 45_000))]);
  revalidatePath(HAL);
  if (hasil.startsWith("error:")) pesan(HAL, "error", `Baca ASPAK gagal: ${hasil.slice(6)}`);
  pesan(HAL, "ok", hasil === "jalan" ? "Baca ASPAK masih berjalan di latar belakang. Muat ulang halaman ini sebentar lagi." : hasil.slice(3));
}

async function baris(fd: FormData) {
  const a = await prisma.aspakAlat.findUnique({ where: { id: Number(fd.get("id")) } });
  if (!a) pesan(kembali(fd), "error", "Baris ASPAK tidak ditemukan (mungkin sudah dibaca ulang).");
  return a!;
}
async function catat(aksi: string, objek: string) {
  const se = await sesiHalaman("Admin");
  await audit(aksi, { email: se.user.email, ip: ipDari(await headers()), objek });
}

/** Tautkan baris ASPAK ke alat STARS (kode inventaris) — keputusan manual, dipertahankan saat baca ulang. */
export async function tautkanAspak(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const a = await baris(fd);
  const kode = s(fd, "kode", 100);
  const alat = kode ? await prisma.alat.findUnique({ where: { kode }, select: { id: true, kode: true } }) : null;
  if (!alat) pesan(kembali(fd), "error", `Alat STARS dengan kode "${kode}" tidak ditemukan.`);
  const lain = await prisma.aspakAlat.findFirst({ where: { alatId: alat!.id, status: { in: ["COCOK", "PERLU_CEK"] }, NOT: { id: a.id } } });
  if (lain?.metode === "MANUAL") pesan(kembali(fd), "error", `Alat ${alat!.kode} sudah ditautkan manual ke baris ASPAK "${lain.nama}" (${lain.ruangan}). Lepas dulu tautan itu.`);
  await prisma.$transaction([
    ...(lain ? [prisma.aspakAlat.update({ where: { id: lain.id }, data: { alatId: null, status: "HANYA_ASPAK", metode: null, skor: null } })] : []),
    prisma.aspakAlat.update({ where: { id: a.id }, data: { alatId: alat!.id, status: "COCOK", metode: "MANUAL" } }),
  ]);
  await catat("aspak.rekon.tautkan", `ASPAK "${a.nama}" (${a.ruangan}, SN ${a.nomorSeri ?? "-"}) → ${alat!.kode}`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", `${a.nama} ditautkan ke ${alat!.kode}.${lain ? ` Pasangan otomatis lama ("${lain.nama}") dilepas.` : ""}`);
}

/** Benarkan pasangan "perlu cek". */
export async function benarkanAspak(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const a = await baris(fd);
  if (!a.alatId) pesan(kembali(fd), "error", "Baris ini belum punya pasangan.");
  await prisma.aspakAlat.update({ where: { id: a.id }, data: { status: "COCOK", metode: "MANUAL" } });
  await catat("aspak.rekon.benarkan", `ASPAK "${a.nama}" (${a.ruangan}) ↔ alat ${a.alatId}`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", `Pasangan ${a.nama} dibenarkan.`);
}

/** Bukan pasangan: lepas dan kunci (tidak dicocokkan otomatis lagi ke alat itu). */
export async function lepasAspak(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const a = await baris(fd);
  await prisma.aspakAlat.update({ where: { id: a.id }, data: { alatId: null, status: "HANYA_ASPAK", metode: "MANUAL", skor: null } });
  await catat("aspak.rekon.lepas", `ASPAK "${a.nama}" (${a.ruangan}) dilepas dari alat ${a.alatId ?? "-"}`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", `${a.nama} dilepas dan tidak akan dipasangkan otomatis lagi. Tautkan manual bila pasangannya ada.`);
}

/** Abaikan baris ASPAK (mis. instrumen/BMHP yang tidak dicatat per unit di STARS), atau kembalikan ke pencocokan otomatis. */
export async function aturAbaikanAspak(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const a = await baris(fd);
  const abaikan = s(fd, "jadi", 20) === "DIABAIKAN";
  await prisma.aspakAlat.update({ where: { id: a.id }, data: abaikan ? { status: "DIABAIKAN", alatId: null, metode: null, skor: null } : { status: "HANYA_ASPAK", alatId: null, metode: null, skor: null } });
  if (!abaikan) await cocokkanUlangTersimpan();
  await catat(abaikan ? "aspak.rekon.abaikan" : "aspak.rekon.kembalikan", `ASPAK "${a.nama}" (${a.ruangan})`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", abaikan ? `${a.nama} diabaikan.` : `${a.nama} dikembalikan ke pencocokan otomatis.`);
}

/** Abaikan semua baris "hanya di ASPAK" yang tampak BMHP/instrumen (SN berawalan BMHP atau harga ≤ Rp1) di satu ruangan. */
export async function abaikanBmhpRuangan(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const ruangan = s(fd, "ruangan", 300);
  const calon = await prisma.aspakAlat.findMany({ where: { status: "HANYA_ASPAK", ruangan }, select: { id: true, nomorSeri: true, harga: true } });
  const id = calon.filter((c) => /^BMHP/i.test(c.nomorSeri ?? "") || (c.harga != null && c.harga <= 1)).map((c) => c.id);
  if (!id.length) pesan(kembali(fd), "error", "Tidak ada baris BMHP/instrumen (SN BMHP atau harga ≤ Rp1) di ruangan ini.");
  await prisma.aspakAlat.updateMany({ where: { id: { in: id } }, data: { status: "DIABAIKAN", alatId: null, metode: null, skor: null } });
  await catat("aspak.rekon.abaikan-bmhp", `${id.length} baris di ${ruangan}`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", `${id.length} baris BMHP/instrumen di ${ruangan} diabaikan.`);
}
