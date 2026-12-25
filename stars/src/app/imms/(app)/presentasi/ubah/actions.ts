"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sesiAksiImms } from "@/lib/imms-sesi";
import { simpanPengaturan } from "@/lib/pengaturan";
import { modeBaca } from "@/lib/profil-server";
import { kunciDek } from "@/lib/presentasi-server";
import { skemaDek } from "@/lib/dek-emas";

/** Simpan susunan presentasi milik akun sesi ini. null = kembali ke susunan bawaan. Data alat tidak pernah ikut berubah. */
export async function simpanDek(isi: unknown): Promise<{ ok?: string; error?: string }> {
  const s = await sesiAksiImms(), id = Number(s.user.id);
  if (modeBaca()) return { error: "Server ini baca saja." };
  const u = Number.isInteger(id) && id > 0 ? await prisma.pengguna.findUnique({ where: { id }, select: { email: true, aktif: true } }) : null;
  if (!u?.aktif) return { error: "Akun tidak aktif." };
  if (isi === null) { await simpanPengaturan(kunciDek(id), null, u.email); revalidatePath("/imms/presentasi", "layout"); return { ok: "Kembali ke susunan awal." }; }
  const p = skemaDek.safeParse(isi);
  if (!p.success) return { error: p.error.issues[0]?.message ?? "Isian tidak valid." };
  await simpanPengaturan(kunciDek(id), JSON.stringify(p.data), u.email);
  revalidatePath("/imms/presentasi", "layout");
  return { ok: "Presentasi tersimpan." };
}
