"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { audit, ipDari } from "@/lib/audit";
import { s, pesan } from "@/lib/aksi-admin";
import { izin } from "@/lib/izin-admin";
import { sinkronTriluxPlus, tpTerkonfigurasi, wujudkanKalibrasiTp } from "@/lib/integrations/triluxplus/sync";

const HAL = "/admin/triluxplus";
const ke = (tab?: string) => (tab ? `${HAL}?tab=${tab}` : HAL);

/** Tombol "Sinkron sekarang": run MANUAL di latar belakang; ditolak bila ada run yang berjalan. */
export async function sinkronTpSekarang() {
  const se = await sesiHalaman("Admin"); await izin(se, "impor", HAL);
  if (!tpTerkonfigurasi()) pesan(HAL, "error", "Akun TRILUX CMMS PLUS belum diisi di .env server (TRILUXPLUS_BASE_URL, TRILUXPLUS_USERNAME, TRILUXPLUS_PASSWORD).");
  if (await prisma.triluxPlusSyncRun.count({ where: { status: "RUNNING", dryRun: false, startedAt: { gt: new Date(Date.now() - 2 * 3_600_000) } } })) pesan(HAL, "error", "Sinkronisasi lain sedang berjalan. Tunggu hingga selesai.");
  await audit("triluxplus.sinkron.manual", { email: se.user.email, ip: ipDari(await headers()), objek: "Sinkron sekarang" });
  const p = sinkronTriluxPlus({ trigger: "MANUAL", oleh: se.user.email, log: (x) => console.log(`[triluxplus] ${x}`) });
  const cepat = await Promise.race([p.then(() => "selesai").catch((e: Error) => `gagal: ${e.message}`), new Promise<string>((r) => setTimeout(() => r("jalan"), 1500))]);
  revalidatePath(HAL);
  if (cepat.startsWith("gagal")) pesan(HAL, "error", `Sinkronisasi ${cepat}`);
  pesan(HAL, "ok", cepat === "selesai" ? "Sinkronisasi selesai." : "Sinkronisasi dimulai di latar belakang (±5–10 menit). Muat ulang halaman ini untuk melihat hasilnya.");
}

async function asetAtau(id: number) {
  const a = await prisma.triluxPlusAlat.findUnique({ where: { id } });
  if (!a) pesan(ke("alat"), "error", "Aset TRILUX CMMS PLUS tidak ditemukan.");
  return a!;
}

/** Tautkan aset ke alat STARS (kode inventaris STARS). */
export async function tautkanTp(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", ke("alat"));
  const a = await asetAtau(Number(fd.get("id")));
  const kode = s(fd, "kode", 100);
  const alat = kode ? await prisma.alat.findUnique({ where: { kode }, select: { id: true, kode: true } }) : null;
  if (!alat) pesan(ke("alat"), "error", `Alat STARS dengan kode "${kode}" tidak ditemukan.`);
  const lain = await prisma.triluxPlusAlat.findFirst({ where: { alatId: alat!.id, status: "MATCHED", NOT: { id: a.id } }, select: { id: true } });
  if (lain) pesan(ke("alat"), "error", `Alat ${alat!.kode} sudah tertaut ke aset TRILUX CMMS PLUS ${lain.id}.`);
  await prisma.triluxPlusAlat.update({ where: { id: a.id }, data: { alatId: alat!.id, status: "MATCHED", metode: "MANUAL", alasan: null } });
  await audit("triluxplus.alat.tautkan", { email: se.user.email, ip: ipDari(await headers()), objek: `TRILUX CMMS PLUS ${a.id} → ${alat!.kode}` });
  await wujudkanKalibrasiTp();
  revalidatePath(HAL);
  pesan(ke("alat"), "ok", `${a.nama} (aset ${a.id}) ditautkan ke ${alat!.kode}. Riwayat kalibrasinya langsung masuk STARS.`);
}

/** Abaikan aset (tidak dicocokkan lagi) atau kembalikan ke antrean review. */
export async function aturStatusTp(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", ke("alat"));
  const a = await asetAtau(Number(fd.get("id")));
  const jadi = s(fd, "status", 20) === "IGNORED" ? "IGNORED" : "PENDING_REVIEW";
  await prisma.triluxPlusAlat.update({ where: { id: a.id }, data: { status: jadi, alatId: null, metode: null, alasan: jadi === "IGNORED" ? "diabaikan petugas" : "dikembalikan ke antrean review" } });
  await audit(jadi === "IGNORED" ? "triluxplus.alat.abaikan" : "triluxplus.alat.lepas", { email: se.user.email, ip: ipDari(await headers()), objek: `TRILUX CMMS PLUS ${a.id}` });
  await wujudkanKalibrasiTp();
  revalidatePath(HAL);
  pesan(ke("alat"), "ok", jadi === "IGNORED" ? `${a.nama} (aset ${a.id}) diabaikan.` : `${a.nama} (aset ${a.id}) dikembalikan ke antrean review; kalibrasi sinkronnya dilepas dari alat STARS.`);
}
