"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { sesiHalaman } from "@/lib/sesi";
import { audit, ipDari } from "@/lib/audit";
import { pesan, modeBaca } from "@/lib/aksi-admin";
import { izin } from "@/lib/izin-admin";
import { bacaWorkbookNomenklatur } from "@/lib/nomenklatur";
import { simpanNomenklatur } from "@/lib/nomenklatur-simpan";

const HAL = "/admin/nomenklatur";

/** Unggah Excel (sheet DATA VALIDASI dan/atau NOMENKLATUR ALKES) → nomenklatur, kode ASPAK, unit kerja & ruangan baru. */
export async function imporNomenklatur(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "impor", HAL);
  if (modeBaca()) pesan(HAL, "error", "Server mode internet bersifat baca saja.");
  const f = fd.get("berkas");
  if (!(f instanceof File) || !f.size) pesan(HAL, "error", "Pilih berkas Excel (.xlsx).");
  const berkas = f as File;
  if (berkas.size > 31 * 1024 * 1024) pesan(HAL, "error", "Berkas lebih dari 31 MB — hapus sheet lain selain DATA VALIDASI & NOMENKLATUR ALKES lalu unggah lagi.");
  if (!/\.(xlsx|xlsm|xls)$/i.test(berkas.name)) pesan(HAL, "error", "Berkas harus Excel (.xlsx/.xls).");
  let h;
  try { h = bacaWorkbookNomenklatur(Buffer.from(await berkas.arrayBuffer())); } catch (e) { pesan(HAL, "error", `Berkas tidak terbaca: ${(e as Error).message}`); }
  if (!h!.baris.length && !h!.ruangan.length && !h!.unitKerja.length) pesan(HAL, "error", h!.catatan.join(" ") || "Tidak ada data yang dikenali.");
  const r = await simpanNomenklatur(h!);
  const per = Object.entries(r.perKategori).map(([k, v]) => `${k} ${v.baru} baru/${v.diperbarui} diperbarui`).join(", ");
  const detail = [`sheet: ${h!.sheet.join(", ")}`, per, `kode ASPAK ${r.aspakKode}`, `unit kerja baru: ${r.unitBaru.join(", ") || "-"}`,
    `ruangan baru (${r.ruanganBaru.length}): ${r.ruanganBaru.map((x) => `${x.nama} → ${x.unit}${x.tebakan ? " (perlu dicek)" : ""}`).join("; ") || "-"}`, `ruangan sudah ada: ${r.ruanganAda}`, ...h!.catatan].join(" · ");
  await audit("nomenklatur.impor", { email: se.user.email, ip: ipDari(await headers()), objek: berkas.name.slice(0, 120), detail: detail.slice(0, 8000) });
  for (const p of [HAL, "/nomenklatur", "/admin/ruangan"]) revalidatePath(p);
  pesan(HAL, "ok", `Impor selesai: ${per || "tanpa nomenklatur"}; ${r.unitBaru.length} unit kerja & ${r.ruanganBaru.length} ruangan baru. Rincian di Riwayat impor.`);
}
