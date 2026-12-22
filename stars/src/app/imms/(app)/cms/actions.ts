"use server";

import { unlink } from "node:fs/promises";
import { join } from "node:path";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { audit, ipDari } from "@/lib/audit";
import { bersihkanCms, CMS_BAWAAN, type EmasCms } from "@/lib/emas-cms";
import { folderCms, simpanCms } from "@/lib/emas-cms-server";

/** Semua aksi CMS hanya untuk Super Admin (Dosen/Tamu/Admin biasa ditolak). */
async function superAdmin() {
  const s = await auth();
  if (s?.user?.peran !== "Super Admin") throw new Error("Hanya Super Admin yang dapat mengubah CMS EMAS.");
  return s;
}
const segar = () => revalidatePath("/imms", "layout");

export type HasilCms = { ok: boolean; pesan: string; cms?: EmasCms };

/** Simpan seluruh isian CMS (kecuali daftar berkas media, yang hanya berubah lewat unggah/hapus). */
export async function simpanIsiCms(json: string): Promise<HasilCms> {
  const s = await superAdmin();
  let masuk: EmasCms;
  try { masuk = bersihkanCms(JSON.parse(json)); } catch { return { ok: false, pesan: "Isian tidak terbaca." }; }
  const baru = await simpanCms((lama) => {
    // Daftar berkas tetap dari DB; hanya judul/keterangan/tampil/urutan yang diambil dari formulir.
    const urut = masuk.media.item.map((m) => m.id);
    const item = lama.media.item
      .map((m) => { const f = masuk.media.item.find((x) => x.id === m.id); return f ? { ...m, judul: f.judul, keterangan: f.keterangan, tampil: f.tampil } : m; })
      .sort((a, b) => (urut.indexOf(a.id) + 1 || 999) - (urut.indexOf(b.id) + 1 || 999));
    const logo = masuk.tampilan.logo && lama.media.item.some((m) => m.berkas === masuk.tampilan.logo && m.jenis === "foto") ? masuk.tampilan.logo : "";
    return { ...masuk, tampilan: { ...masuk.tampilan, logo }, media: { ...masuk.media, item } };
  }, s.user.email ?? "");
  await audit("emas.cms.simpan", { email: s.user.email, ip: ipDari(await headers()) });
  segar();
  return { ok: true, pesan: "Perubahan disimpan dan langsung tampil.", cms: baru };
}

/** Hapus satu media (berkas di disk ikut dihapus). */
export async function hapusMediaCms(id: string): Promise<HasilCms> {
  const s = await superAdmin();
  let berkas = "";
  const baru = await simpanCms((c) => {
    berkas = c.media.item.find((m) => m.id === id)?.berkas ?? "";
    return { ...c, tampilan: { ...c.tampilan, logo: c.tampilan.logo === berkas ? "" : c.tampilan.logo }, media: { ...c.media, item: c.media.item.filter((m) => m.id !== id) } };
  }, s.user.email ?? "");
  if (!berkas) return { ok: false, pesan: "Media tidak ditemukan.", cms: baru };
  await unlink(join(folderCms(), berkas)).catch(() => {});
  await audit("emas.cms.hapus-media", { email: s.user.email, ip: ipDari(await headers()), objek: berkas });
  segar();
  return { ok: true, pesan: "Media dihapus.", cms: baru };
}

/** Kembalikan semua isian ke bawaan aplikasi. Media yang sudah diunggah tetap disimpan. */
export async function kembalikanBawaanCms(): Promise<HasilCms> {
  const s = await superAdmin();
  const baru = await simpanCms((c) => ({ ...CMS_BAWAAN, media: { ...CMS_BAWAAN.media, item: c.media.item } }), s.user.email ?? "");
  await audit("emas.cms.bawaan", { email: s.user.email, ip: ipDari(await headers()) });
  segar();
  return { ok: true, pesan: "Semua isian kembali ke bawaan. Media tetap tersimpan.", cms: baru };
}
