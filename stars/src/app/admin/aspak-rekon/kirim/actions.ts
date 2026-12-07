"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { sesiHalaman } from "@/lib/sesi";
import { audit, ipDari } from "@/lib/audit";
import { s, pesan } from "@/lib/aksi-admin";
import { izin } from "@/lib/izin-admin";
import { kirimKeAspak, type Pilihan } from "@/lib/integrations/aspak/kirim";

const HAL = "/admin/aspak-rekon/kirim";
const kembali = (fd: FormData) => { const k = s(fd, "kembali", 500); return k.startsWith(HAL) ? k : HAL; };
async function catat(aksi: string, objek: string) {
  const se = await sesiHalaman("Admin");
  await audit(aksi, { email: se.user.email, ip: ipDari(await headers()), objek });
}

/** Padanan ruangan STARS → ruang ASPAK. */
export async function simpanPetaRuang(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const ruanganId = Number(fd.get("ruanganId")), idKategori = Number(fd.get("idKategori"));
  const idRuangan = Number(s(fd, "idRuangan", 20)) || null;
  const ruang = await prisma.ruangan.findUnique({ where: { id: ruanganId }, select: { nama: true } });
  const ref = idKategori ? await prisma.aspakRuangRef.findUnique({ where: { idKategori } }) : null;
  if (!ruang || !ref) pesan(kembali(fd), "error", "Pilih ruangan STARS dan ruang ASPAK yang ada di daftar.");
  await prisma.aspakPetaRuang.upsert({ where: { ruanganId }, create: { ruanganId, idKategori, idRuangan, oleh: se.user.email }, update: { idKategori, idRuangan, oleh: se.user.email } });
  await catat("aspak.kirim.peta-ruang", `${ruang!.nama} → ${ref!.idKategori} ${ref!.nama}${idRuangan ? ` (unit ${idRuangan})` : ""}`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", `Ruangan ${ruang!.nama} dipadankan ke ruang ASPAK "${ref!.nama}".`);
}

export async function hapusPetaRuang(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const ruanganId = Number(fd.get("ruanganId"));
  await prisma.aspakPetaRuang.deleteMany({ where: { ruanganId } });
  await catat("aspak.kirim.peta-ruang-hapus", `ruangan ${ruanganId}`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", "Padanan ruang dihapus.");
}

/** Padanan kode ASPAK STARS → jenis alat ASPAK (berlaku untuk semua alat dengan kode itu). Masukan "1705" atau "1705 — Termometer digital". */
export async function simpanPetaJenis(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const kodeAspak = s(fd, "kodeAspak", 50), teks = s(fd, "jenis", 300);
  const m = /^\s*(\d{1,7})\s*(?:[—–-]\s*(.*))?$/.exec(teks);
  if (!kodeAspak || !m) pesan(kembali(fd), "error", 'Isi jenis alat ASPAK dengan id angka, mis. "1705" atau pilih dari daftar.');
  const idAlat = Number(m![1]);
  const dikenal = await prisma.aspakAlat.findFirst({ where: { jenisId: { startsWith: `${idAlat}-` } }, select: { nama: true } });
  const namaAlat = (dikenal?.nama ?? m![2]?.trim()) || "";
  if (!namaAlat) pesan(kembali(fd), "error", `Id ${idAlat} belum dikenal dari Rincian ASPAK. Tulis juga namanya: "${idAlat} — Nama alat".`);
  await prisma.aspakPetaJenis.upsert({ where: { kodeAspak }, create: { kodeAspak, idAlat, namaAlat, oleh: se.user.email }, update: { idAlat, namaAlat, oleh: se.user.email } });
  await catat("aspak.kirim.peta-jenis", `kode ${kodeAspak} → ${idAlat} ${namaAlat}`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", `Kode ${kodeAspak} dipadankan ke jenis alat ASPAK ${idAlat} "${namaAlat}".`);
}

export async function hapusPetaJenis(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "ubah", kembali(fd));
  const kodeAspak = s(fd, "kodeAspak", 50);
  await prisma.aspakPetaJenis.deleteMany({ where: { kodeAspak } });
  await catat("aspak.kirim.peta-jenis-hapus", `kode ${kodeAspak}`);
  revalidatePath(HAL);
  pesan(kembali(fd), "ok", `Padanan kode ${kodeAspak} dihapus.`);
}

const angka = (v: FormDataEntryValue | null) => (v == null || v === "" ? null : Number.isInteger(Number(v)) ? Number(v) : null);

/** Kirim batch dari pratinjau. Penjaga sebenarnya ada di kirimKeAspak (ASPAK_TULIS_AKTIF, ASPAK_BATCH_MAKS, pemeriksaan ulang). */
export async function kirimAspak(fd: FormData) {
  const se = await sesiHalaman("Admin"); await izin(se, "impor", kembali(fd));
  const ids = fd.getAll("pilih").map(Number).filter((n) => Number.isInteger(n) && n > 0);
  const pilihan = new Map<number, Pilihan>(ids.map((id) => [id, { produk: angka(fd.get(`produk_${id}`)), daya: angka(fd.get(`daya_${id}`)) }]));
  const ruang = s(fd, "ruang", 20);
  const ke = `${HAL}${ruang ? `?ruang=${ruang}` : ""}`;
  await catat("aspak.kirim.mulai", `${ids.length} alat: ${ids.join(", ")}`);
  let hasil;
  try {
    hasil = await kirimKeAspak({ alatIds: ids, pilihan, oleh: se.user.email ?? "admin", log: (x) => console.log(`[aspak-kirim] ${x}`) });
  } catch (e) {
    await catat("aspak.kirim.gagal", (e as Error).message.slice(0, 300));
    pesan(ke, "error", `Kiriman ASPAK tidak dijalankan: ${(e as Error).message}`);
  }
  const n = (st: string) => hasil!.filter((h) => h.status === st).length;
  await catat("aspak.kirim.selesai", `${n("TERKIRIM")} terkirim, ${n("DILEWATI")} dilewati, ${n("GAGAL")} gagal`);
  revalidatePath(HAL); revalidatePath("/admin/aspak-rekon");
  const gagal = hasil!.find((h) => h.status === "GAGAL");
  const ringkas = `${n("TERKIRIM")} terkirim, ${n("DILEWATI")} dilewati, ${n("GAGAL")} gagal dari ${ids.length} alat.`;
  pesan(ke, gagal ? "error" : "ok", gagal ? `${ringkas} Berhenti di ${gagal.kode}: ${gagal.pesan}` : `${ringkas} Tekan "Baca ulang ASPAK" di halaman Rekonsiliasi untuk memasangkannya.`);
}
