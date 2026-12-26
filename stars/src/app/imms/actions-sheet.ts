"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { audit, ipDari } from "@/lib/audit";
import { sesiAksiImms } from "@/lib/imms-sesi";
import { idSheet } from "@/lib/nomenklatur-sheet";
import { simpanPengaturan } from "@/lib/pengaturan";
import { modeBaca } from "@/lib/profil-server";
import { KUNCI_EM_SHEET, rencanaEm, terapkanEm } from "@/lib/sinkron-em-sheet";
import { KUNCI_PENGGUNA_SHEET, rencanaPengguna, terapkanPengguna } from "@/lib/sinkron-pengguna-sheet";

export type Jenis = "em" | "pengguna";
export type HasilSheet = { ok: boolean; pesan: string; pratinjau?: { sidik: string; jumlah: number; contoh: string[]; peringatan: string[] } };

/** Nilai EM: Admin ke atas. Akun: hanya Super Admin. Diperiksa di setiap aksi. */
async function izin(jenis: Jenis) {
  if (jenis !== "em" && jenis !== "pengguna") throw new Error("Jenis sinkron tidak dikenal.");
  const s = await sesiAksiImms(jenis === "em" ? "Admin" : "Super Admin");
  if (jenis === "pengguna" && s.user.peran !== "Super Admin") throw new Error("Hanya Super Admin yang dapat menyinkronkan akun.");
  if (modeBaca()) throw new Error("Server ini baca saja.");
  return s;
}
async function ramah(kerja: () => Promise<HasilSheet>): Promise<HasilSheet> {
  try { return await kerja(); } catch (e) {
    unstable_rethrow(e);
    if (e instanceof Error && e.name === "Error") return { ok: false, pesan: e.message };
    console.error("[sinkron-sheet]", e instanceof Error ? e.name : "galat"); // isi galat tidak dicatat: bisa memuat data akun
    return { ok: false, pesan: "Gagal. Coba lagi, atau hubungi admin sistem." };
  }
}

export async function simpanTautanSheet(jenis: Jenis, url: string): Promise<HasilSheet> { return ramah(async () => {
  const s = await izin(jenis), t = String(url).trim().slice(0, 300), id = idSheet(t);
  if (t && !id) return { ok: false, pesan: "Tautan harus berupa https://docs.google.com/spreadsheets/d/…" };
  await simpanPengaturan(jenis === "em" ? KUNCI_EM_SHEET : KUNCI_PENGGUNA_SHEET, id ? `https://docs.google.com/spreadsheets/d/${id}/edit` : null, s.user.email ?? null);
  await audit(jenis === "em" ? "IMMS: tautan sheet nilai EM" : "pengguna.tautan", { email: s.user.email, detail: id ? "Spreadsheet disambungkan" : "Spreadsheet dilepas" });
  revalidatePath(jenis === "em" ? "/imms/nilai-em" : "/imms/cms/pengguna");
  return { ok: true, pesan: id ? "Tautan tersimpan." : "Tautan dilepas." };
}); }

export async function periksaSheet(jenis: Jenis): Promise<HasilSheet> { return ramah(async () => {
  await izin(jenis);
  if (jenis === "em") {
    const r = await rencanaEm(), timpa = r.ubah.filter((u) => u.tervalidasi).length;
    return { ok: true, pesan: `${r.ubah.length} alat akan berubah, ${timpa} di antaranya sudah divalidasi. ${r.setuju} jenis disetujui tanpa perubahan, ${r.kosong} jenis belum diputuskan.`,
      pratinjau: { sidik: r.sidik, jumlah: r.ubah.length, peringatan: r.peringatan, contoh: r.ubah.slice(0, 20).map((u) => `${u.nama} (${u.kode}): ${u.dari} → F${u.f} A${u.a} M${u.m}${u.tervalidasi ? " · menimpa validasi" : ""}`) } };
  }
  const r = await rencanaPengguna(), baru = r.ubah.filter((u) => u.baru).length;
  return { ok: true, pesan: `${baru} akun baru, ${r.ubah.length - baru} akun berubah, ${r.dilewati} baris dilewati.`,
    pratinjau: { sidik: r.sidik, jumlah: r.ubah.length, peringatan: r.peringatan, contoh: r.ubah.map((u) => `${u.nama} (${u.pengguna}): ${u.perubahan.join(", ")}`) } };
}); }

export async function terapkanSheet(jenis: Jenis, sidik: string): Promise<HasilSheet> { return ramah(async () => {
  const s = await izin(jenis);
  if (typeof sidik !== "string" || !/^[0-9a-f]{64}$/.test(sidik)) return { ok: false, pesan: "Periksa perubahan dulu." };
  if (jenis === "em") {
    const n = await terapkanEm(s.user.email ?? "admin", sidik);
    for (const p of ["/imms", "/imms/nilai-em", "/imms/jadwal"]) revalidatePath(p);
    return { ok: true, pesan: `${n} alat diperbarui. Nilai baru menunggu validasi kepala instalasi.` };
  }
  const r = await terapkanPengguna(s.user.email ?? "admin", sidik, ipDari(await headers()));
  revalidatePath("/imms", "layout"); revalidatePath("/admin/pengguna");
  return { ok: true, pesan: `${r.dibuat} akun dibuat, ${r.diubah} akun diubah.` };
}); }
