"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { buatUsulanPenghapusan } from "@/lib/penghapusan";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { cukup } from "@/lib/peran";
import { audit, ipDari } from "@/lib/audit";
import { buatTte, samarkan } from "@/lib/tte";

const balik = (q: string): never => redirect(`/admin/htm?${q}#penghapusan`);
const e = (s: string) => "error=" + encodeURIComponent(s);

export async function ajukanPenghapusan(fd: FormData) {
  const s = await sesiHalaman("Operator");
  if (process.env.STARS_MODE === "internet") return balik(e("Server mode internet bersifat baca saja."));
  const r = await buatUsulanPenghapusan({ alatId: Number(fd.get("alatId")) || 0, alasan: String(fd.get("alasan") ?? ""), tujuan: String(fd.get("tujuan") ?? ""), kategoriLimbah: String(fd.get("kategoriLimbah") ?? ""), keterangan: String(fd.get("keterangan") ?? ""), pengusul: s.user.name ?? s.user.email ?? "Petugas" });
  if ("error" in r) return balik(e(r.error));
  const nomor = r.nomor;
  await audit("penghapusan.ajukan", { email: s.user.email, ip: ipDari(await headers()), objek: nomor });
  revalidatePath("/admin/htm");
  balik("ok=" + encodeURIComponent(`${nomor} diajukan. Lakukan dekontaminasi & penghapusan data pasien, lalu verifikasi.`));
}

/** verifikasi (Operator, TTE PJ Alkes — wajib dekontaminasi & data dihapus) → setujui (Admin, TTE Direktur; alat nonaktif & Afkir) | tolak */
export async function langkahPenghapusan(fd: FormData) {
  const s = await sesiHalaman("Operator");
  const nomor = String(fd.get("nomor") ?? ""), aksi = String(fd.get("aksi") ?? "");
  const h = await prisma.penghapusan.findUnique({ where: { nomor } });
  if (!h) return balik(e("Tidak ditemukan."));
  const ip = ipDari(await headers()), nama = s.user.name ?? s.user.email ?? "Petugas", identitas = samarkan(s.user.email);
  if (aksi === "verifikasi" && h.status === "Diajukan") {
    const dek = fd.get("dekontaminasi") === "on", dat = fd.get("dataDihapus") === "on";
    if (!dek || !dat) return balik(e("Centang dekontaminasi dan penghapusan data pasien terlebih dahulu (WHO 7.11)."));
    await prisma.penghapusan.update({ where: { nomor }, data: { dekontaminasi: true, dataDihapus: true, status: "Diverifikasi" } });
    await buatTte({ nomor, peran: "PjAlkes", nama, identitas, ip });
  } else if ((aksi === "setujui" || aksi === "tolak") && h.status === "Diverifikasi") {
    if (!cukup(s.user.peran, "Admin")) return balik(e("Persetujuan penghapusan memerlukan akun Admin (atas nama Direktur)."));
    if (aksi === "tolak") await prisma.penghapusan.update({ where: { nomor }, data: { status: "Ditolak" } });
    else {
      await buatTte({ nomor, peran: "Direktur", nama, identitas, ip });
      await prisma.$transaction([
        prisma.penghapusan.update({ where: { nomor }, data: { status: "Disetujui" } }),
        prisma.alat.update({ where: { id: h.alatId }, data: { aktif: false, kondisi: "Afkir", statusOperasi: "Tidak beroperasi", alasanTidakOperasi: "Rusak tidak dapat diperbaiki" } }),
      ]);
    }
  } else return balik(e(`Aksi tidak sesuai status ${h.status}.`));
  await audit(`penghapusan.${aksi}`, { email: s.user.email, ip, objek: nomor });
  revalidatePath("/admin/htm");
  balik("ok=" + encodeURIComponent(`${nomor}: ${aksi} berhasil.`));
}
