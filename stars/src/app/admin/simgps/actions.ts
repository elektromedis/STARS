"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { audit, ipDari } from "@/lib/audit";
import { s, pesan } from "@/lib/aksi-admin";
import { izin } from "@/lib/izin-admin";
import { jalankanSinkron, tautkanDanWujudkan } from "@/lib/integrations/simgps/sync";
import { normRuangan } from "@/lib/integrations/simgps/normalize";

const HAL = "/admin/simgps";
const ke = (tab?: string) => (tab ? `${HAL}?tab=${tab}` : HAL);

/** Tombol "Sinkron sekarang": run MANUAL di latar belakang; ditolak bila ada run yang berjalan. */
export async function sinkronSekarang() {
  const se = await sesiHalaman("Admin"); await izin(se, "impor", HAL);
  if (await prisma.simgpsSyncRun.count({ where: { status: "RUNNING", dryRun: false, startedAt: { gt: new Date(Date.now() - 2 * 3_600_000) } } })) pesan(HAL, "error", "Sinkronisasi lain sedang berjalan. Tunggu hingga selesai.");
  await audit("simgps.sinkron.manual", { email: se.user.email, ip: ipDari(await headers()), objek: "Sinkron sekarang" });
  const p = jalankanSinkron({ trigger: "MANUAL", oleh: se.user.email, log: (x) => console.log(`[simgps] ${x}`) });
  // tunggu sebentar agar baris run sudah tercatat, lalu biarkan berjalan di latar belakang
  const cepat = await Promise.race([p.then(() => "selesai").catch((e: Error) => `gagal: ${e.message}`), new Promise<string>((r) => setTimeout(() => r("jalan"), 1500))]);
  revalidatePath(HAL);
  if (cepat.startsWith("gagal")) pesan(HAL, "error", `Sinkronisasi ${cepat}`);
  pesan(HAL, "ok", cepat === "selesai" ? "Sinkronisasi selesai." : "Sinkronisasi dimulai di latar belakang. Muat ulang halaman ini untuk melihat hasilnya.");
}

async function linkAtau(id: number, tab: string) {
  const l = await prisma.simgpsEquipmentLink.findUnique({ where: { id } });
  if (!l) pesan(ke(tab), "error", "Data alat SIMGPS tidak ditemukan.");
  return l!;
}

export async function tautkanAlat(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", ke("alat"));
  const l = await linkAtau(Number(fd.get("id")), "alat");
  const kode = s(fd, "kode", 100);
  const a = kode ? await prisma.alat.findUnique({ where: { kode }, select: { id: true, kode: true } }) : null;
  if (!a) pesan(ke("alat"), "error", `Alat STARS dengan kode "${kode}" tidak ditemukan.`);
  const lain = await prisma.simgpsEquipmentLink.findFirst({ where: { alatId: a!.id, matchStatus: "MATCHED", NOT: { id: l.id } }, select: { simgpsInventoryId: true } });
  if (lain) pesan(ke("alat"), "error", `Alat ${a!.kode} sudah tertaut ke ID SIMGPS ${lain.simgpsInventoryId}.`);
  await prisma.simgpsEquipmentLink.update({ where: { id: l.id }, data: { alatId: a!.id, matchStatus: "MATCHED", matchMethod: "MANUAL", nilaiTerakhir: null, konflik: null } });
  await audit("simgps.alat.tautkan", { email: se.user.email, ip: ipDari(await headers()), objek: `SIMGPS ${l.simgpsInventoryId} → ${a!.kode}` });
  await tautkanDanWujudkan();
  revalidatePath(HAL);
  pesan(ke("alat"), "ok", `${l.nama ?? "Alat"} (SIMGPS ${l.simgpsInventoryId}) ditautkan ke ${a!.kode}. Data diperbarui pada sinkron berikutnya; riwayat langsung tertaut.`);
}

/** Buat alat baru di STARS dari data SIMGPS. Kode (barcode STARS) diisi petugas menurut aturan STARS — BUKAN barcode SIMGPS. */
export async function buatAlatDariSimgps(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "buat", ke("alat"));
  const l = await linkAtau(Number(fd.get("id")), "alat");
  const kode = s(fd, "kode", 60), unitKerjaId = Number(fd.get("unitKerjaId")) || 0;
  if (!/^[A-Za-z0-9][A-Za-z0-9.\-/ ]{1,59}$/.test(kode)) pesan(ke("alat"), "error", "Isi kode inventaris STARS (huruf/angka, boleh . - /).");
  if (await prisma.alat.findUnique({ where: { kode } })) pesan(ke("alat"), "error", `Kode ${kode} sudah dipakai alat lain.`);
  if (!(await prisma.unitKerja.findUnique({ where: { id: unitKerjaId } }))) pesan(ke("alat"), "error", "Pilih unit kerja.");
  const a = await prisma.alat.create({ data: { kode, nama: l.nama ?? "Alat dari SIMGPS", merek: l.merk, model: l.tipe, nomorSeri: l.serial, unitKerjaId, catatan: `Dibuat dari SIMGPS ID ${l.simgpsInventoryId}${l.simgpsBarcodeRaw ? ` (barcode SIMGPS ${l.simgpsBarcodeRaw})` : ""}` } });
  await prisma.simgpsEquipmentLink.update({ where: { id: l.id }, data: { alatId: a.id, matchStatus: "MATCHED", matchMethod: "NEW", nilaiTerakhir: JSON.stringify({ merek: l.merk, model: l.tipe, nomorSeri: l.serial }), konflik: null } });
  await audit("simgps.alat.buat", { email: se.user.email, ip: ipDari(await headers()), objek: kode, detail: `dari SIMGPS ${l.simgpsInventoryId}` });
  await tautkanDanWujudkan();
  revalidatePath(HAL); revalidatePath("/admin/alat");
  pesan(ke("alat"), "ok", `Alat ${kode} dibuat dan ditautkan.`);
}

export async function abaikanAlat(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", ke("alat"));
  const l = await linkAtau(Number(fd.get("id")), "alat");
  const kembali = fd.get("kembali") === "1";
  await prisma.simgpsEquipmentLink.update({ where: { id: l.id }, data: kembali ? { matchStatus: "PENDING_REVIEW", alatId: null, matchMethod: null } : { matchStatus: "IGNORED", alatId: null, matchMethod: null } });
  await audit(kembali ? "simgps.alat.review-ulang" : "simgps.alat.abaikan", { email: se.user.email, ip: ipDari(await headers()), objek: `SIMGPS ${l.simgpsInventoryId}` });
  await tautkanDanWujudkan();
  revalidatePath(HAL);
  pesan(ke("alat"), "ok", kembali ? "Dikembalikan ke antrean review." : `${l.nama ?? "Alat"} diabaikan.`);
}

/** Konfirmasi/ubah alias ruangan — satu (id) atau massal (ids[] dari kotak centang). */
export async function simpanAlias(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", ke("ruangan"));
  const kembali = ke("ruangan") + (fd.get("status") ? `&status=${encodeURIComponent(String(fd.get("status")))}` : "");
  const ids = [...fd.getAll("ids"), ...(fd.get("id") ? [fd.get("id")] : [])].map(Number).filter((n) => n > 0);
  if (!ids.length) pesan(kembali, "error", "Pilih minimal satu ruangan.");
  const pakaiSaran = fd.get("pakaiSaran") === "1";
  const unitKerjaId = Number(fd.get("unitKerjaId")) || 0;
  const unit = unitKerjaId ? await prisma.unitKerja.findUnique({ where: { id: unitKerjaId } }) : null;
  if (!pakaiSaran && !unit) pesan(kembali, "error", "Pilih unit kerja.");
  let n = 0;
  for (const id of ids) {
    const a = await prisma.simgpsRoomAlias.findUnique({ where: { id } });
    if (!a) continue;
    const uid = pakaiSaran ? a.unitKerjaId : unit!.id;
    if (!uid) continue;
    await prisma.simgpsRoomAlias.update({ where: { id }, data: { unitKerjaId: uid, status: "CONFIRMED", normalizedName: normRuangan(a.rawName), diubahOleh: se.user.email ?? null } });
    n++;
  }
  await audit("simgps.ruangan.konfirmasi", { email: se.user.email, ip: ipDari(await headers()), objek: `${n} alias`, detail: pakaiSaran ? "sesuai saran" : unit?.nama });
  revalidatePath(HAL);
  pesan(kembali, "ok", `${n} alias ruangan dikonfirmasi. Unit kerja alat diperbarui pada sinkron berikutnya.`);
}

export async function lepasAlias(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", ke("ruangan"));
  const id = Number(fd.get("id")) || 0;
  const tidakAda = await prisma.unitKerja.findUnique({ where: { nama: "TIDAK ADA" }, select: { id: true } });
  const a = await prisma.simgpsRoomAlias.update({ where: { id }, data: { status: "UNMAPPED", unitKerjaId: tidakAda?.id ?? null, diubahOleh: se.user.email ?? null } }).catch(() => null);
  if (!a) pesan(ke("ruangan"), "error", "Alias tidak ditemukan.");
  await audit("simgps.ruangan.lepas", { email: se.user.email, ip: ipDari(await headers()), objek: a!.rawName });
  revalidatePath(HAL);
  pesan(ke("ruangan"), "ok", `${a!.rawName} dikembalikan ke UNMAPPED.`);
}
