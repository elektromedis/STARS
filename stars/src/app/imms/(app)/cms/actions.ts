"use server";

import { unlink } from "node:fs/promises";
import { join } from "node:path";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { auth } from "@/auth";
import { audit, ipDari } from "@/lib/audit";
import { bersihkanCms, CMS_BAWAAN, GRUP_MODUL, HREF_MODUL, MODUL_CMS, type EmasCms } from "@/lib/emas-cms";

/** Ambil entri `sumber` yang kuncinya lolos `pilih`, ditimpakan ke entri `dasar` yang tidak lolos. */
function gabung<T>(dasar: Record<string, T>, sumber: Record<string, T>, pilih: (k: string) => boolean): Record<string, T> {
  const hasil = Object.fromEntries(Object.entries(dasar).filter(([k]) => !pilih(k)));
  for (const [k, v] of Object.entries(sumber)) if (pilih(k)) hasil[k] = v;
  return hasil;
}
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
    const foto = (b: string) => (b && lama.media.item.some((m) => m.berkas === b && m.jenis === "foto") ? b : "");
    // Bagian milik sub menu modul (menu & teks halaman modul, Lapor Kerusakan) tidak ditimpa dari CMS Tampilan.
    const milikTampilan = (h: string) => !HREF_MODUL.has(h);
    return {
      ...masuk, tampilan: { ...masuk.tampilan, logo: foto(masuk.tampilan.logo), logoInstansi: foto(masuk.tampilan.logoInstansi) }, media: { ...masuk.media, item },
      menu: gabung(lama.menu, masuk.menu, milikTampilan), grup: gabung(lama.grup, masuk.grup, (g) => !GRUP_MODUL.has(g)),
      halaman: gabung(lama.halaman, masuk.halaman, milikTampilan), lapor: lama.lapor,
    };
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
    const lepas = (v: string) => (v === berkas ? "" : v); // lepaskan semua pemakaian berkas ini
    return {
      ...c, tampilan: { ...c.tampilan, logo: lepas(c.tampilan.logo), logoInstansi: lepas(c.tampilan.logoInstansi) },
      lapor: { ...c.lapor, langkah: c.lapor.langkah.map((l) => ({ ...l, media: lepas(l.media) })) },
      media: { ...c.media, item: c.media.item.filter((m) => m.id !== id) },
    };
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

/** Simpan satu sub menu modul (Inventaris, Pemeliharaan, …): nama/urutan/sembunyi menu, judul & petunjuk halaman, judul grup; Perbaikan juga Lapor Kerusakan. */
export async function simpanModulCms(slug: string, json: string): Promise<HasilCms> {
  const s = await superAdmin();
  const modul = MODUL_CMS.find((m) => m.slug === slug);
  if (!modul) return { ok: false, pesan: "Modul tidak dikenal." };
  let masuk: EmasCms;
  try { masuk = bersihkanCms(JSON.parse(json)); } catch { return { ok: false, pesan: "Isian tidak terbaca." }; }
  const milik = (h: string) => (modul.href as readonly string[]).includes(h);
  const baru = await simpanCms((lama) => ({
    ...lama,
    menu: gabung(lama.menu, masuk.menu, milik), halaman: gabung(lama.halaman, masuk.halaman, milik),
    grup: gabung(lama.grup, masuk.grup, (g) => g === modul.grup),
    lapor: slug === "perbaikan" ? { ...masuk.lapor, langkah: masuk.lapor.langkah.map((l) => ({ ...l, media: lama.media.item.some((m) => m.berkas === l.media) ? l.media : "" })) } : lama.lapor,
  }), s.user.email ?? "");
  await audit("emas.cms.modul", { email: s.user.email, ip: ipDari(await headers()), objek: slug });
  segar();
  return { ok: true, pesan: `CMS ${modul.grup} disimpan dan langsung tampil.`, cms: baru };
}
