"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { bolehAksi } from "@/lib/role";
import { cukup } from "@/lib/peran";
import { sesiAksiImms as sesiImms } from "@/lib/imms-sesi";
import { bacaBukti } from "@/lib/bukti-simpan";
import { bacaDaftarFoto, bacaPeserta, hapusFotoPromotif, MAKS_FOTO_PROMOTIF, simpanFotoPromotif } from "@/lib/promotif";
import type { HasilAksi } from "@/lib/aksi-ramah";

const teks = (f: FormData, k: string, maks: number) => String(f.get(k) ?? "").trim().slice(0, maks);

/** Catat kegiatan pelatihan penggunaan alat (naskah F09). */
export async function simpanPromotif(f: FormData): Promise<HasilAksi> {
  const s = await sesiImms("Operator");
  if (!(await bolehAksi(s.user.id, "buat"))) return { error: "Peran Anda tidak diizinkan menambah data." };
  const tgl = teks(f, "tanggal", 10), materi = teks(f, "materi", 500), pemateri = teks(f, "pemateri", 200), catatan = teks(f, "catatan", 1000);
  const tanggal = /^\d{4}-\d{2}-\d{2}$/.test(tgl) ? new Date(`${tgl}T08:00:00+07:00`) : null;
  if (!tanggal || Number.isNaN(tanggal.getTime())) return { error: "Isi tanggal kegiatan." };
  if (tanggal.getTime() > Date.now() + 86_400_000) return { error: "Tanggal kegiatan belum terjadi. Catat setelah pelatihan dilaksanakan." };
  // Alat dipilih dari daftar "Nama — kode": yang dibaca hanya kodenya.
  const pilih = teks(f, "alat", 400), kode = pilih.includes(" — ") ? pilih.slice(pilih.lastIndexOf(" — ") + 3).trim() : pilih;
  const alat = kode ? await prisma.alat.findUnique({ where: { kode }, select: { id: true, nama: true, kode: true, unitKerja: { select: { nama: true } } } }) : null;
  if (!alat) return { error: "Pilih alat dari daftar yang muncul saat mengetik nama atau kode." };
  if (materi.length < 3 || pemateri.length < 3) return { error: "Isi materi dan pemateri." };
  const peserta = bacaPeserta(teks(f, "daftarPeserta", 20_000));
  if (!peserta.length) return { error: "Isi nama peserta, satu per baris." };
  const foto = await bacaBukti(f, "foto");
  if ("error" in foto) return foto;
  if (foto.some((x) => x.jenis !== "foto")) return { error: "Lampiran harus berupa foto JPG, PNG, atau WEBP." };
  if (foto.length > MAKS_FOTO_PROMOTIF) return { error: `Paling banyak ${MAKS_FOTO_PROMOTIF} foto.` };
  let berkas: string[] = [];
  try {
    berkas = await simpanFotoPromotif(foto);
    await prisma.kegiatanPromotif.create({ data: { tanggal, alatId: alat.id, namaAlat: alat.nama, unit: alat.unitKerja.nama, materi, pemateri, peserta: peserta.length, daftarPeserta: peserta.join("\n"), foto: berkas.length ? JSON.stringify(berkas) : null, catatan: catatan || null, dicatatOleh: s.user.nama } });
    await audit("IMMS: pemeliharaan promotif", { email: s.user.email, objek: alat.kode, detail: `${materi.slice(0, 120)}; ${peserta.length} peserta${berkas.length ? `; ${berkas.length} foto` : ""}` });
  } catch (e) {
    await hapusFotoPromotif(berkas);
    console.error("[promotif]", e);
    return { error: "Gagal menyimpan. Coba lagi, atau hubungi admin sistem." };
  }
  revalidatePath("/imms/promotif"); revalidatePath(`/imms/inventaris/${alat.kode}`);
  redirect("/imms/promotif?ok=1");
}

/** Hapus catatan yang salah input: pencatatnya sendiri atau Admin. */
export async function hapusPromotif(f: FormData): Promise<HasilAksi> {
  try {
    const s = await sesiImms("Operator");
    const p = await prisma.kegiatanPromotif.findUnique({ where: { id: Number(f.get("id")) || 0 } });
    if (!p) return { error: "Catatan tidak ditemukan." };
    if (!cukup(s.user.peran, "Admin") && p.dicatatOleh !== s.user.nama) return { error: "Hanya pencatat atau Admin yang bisa menghapus." };
    await prisma.kegiatanPromotif.delete({ where: { id: p.id } });
    await hapusFotoPromotif(bacaDaftarFoto(p.foto));
    await audit("IMMS: pemeliharaan promotif dihapus", { email: s.user.email, objek: p.namaAlat, detail: p.materi.slice(0, 150) });
    revalidatePath("/imms/promotif");
  } catch (e) { unstable_rethrow(e); console.error("[promotif]", e); return { error: "Gagal menghapus." }; }
}
