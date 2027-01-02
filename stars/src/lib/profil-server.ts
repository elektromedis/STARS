/** Foto profil (UPLOAD_DIR/emas-profil) dan penanggung jawab ruangan. Server saja. */
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { prisma } from "./prisma";
import { statusLaporan } from "./perintah-batal";
import { ROLE_PJ_RUANGAN } from "./role-daftar";
import { roleBawaan, semuaRole } from "./role";
import { peranEmas } from "./imms-sesi";
import { cukup } from "./peran";
import { STATUS_HARI, statusBerlaku, urlFoto } from "./profil";
import type { DataPresentasiProfil } from "@/components/imms/profil/slide-profil";

export const folderProfil = () => join(process.env.UPLOAD_DIR || join(process.cwd(), "uploads"), "emas-profil");
export const POLA_FOTO = /^[0-9a-f-]{36}\.jpg$/;
/** Browser sudah memotong foto jadi JPEG 480 px (±60 KB); batas ini hanya pagar. */
export const BATAS_FOTO_PROFIL = 1024 * 1024;
export const modeBaca = () => process.env.STARS_MODE === "internet";

const buang = (foto: string | null) => (foto && POLA_FOTO.test(foto) ? unlink(join(folderProfil(), foto)).catch(() => {}) : undefined);

/** Ganti foto (null = hapus). Berkas lama dihapus setelah basis data menunjuk yang baru. */
export async function gantiFoto(id: number, isi: Uint8Array | null) {
  const lama = await prisma.pengguna.findUnique({ where: { id }, select: { foto: true } });
  if (!lama) return false;
  let foto: string | null = null;
  if (isi) {
    foto = `${randomUUID()}.jpg`;
    await mkdir(folderProfil(), { recursive: true });
    await writeFile(join(folderProfil(), foto), isi, { mode: 0o600 });
  }
  try { await prisma.pengguna.update({ where: { id }, data: { foto } }); } catch (e) { await buang(foto); throw e; }
  await buang(lama.foto);
  return true;
}

export const fotoSah = (b: Uint8Array) => b.length > 100 && b.length <= BATAS_FOTO_PROFIL && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

/**
 * Nama penanggung jawab untuk sebuah unit: pemegang peran "Penanggung Jawab Ruangan" di unit itu;
 * bila belum ada, kepala ruangan yang tercatat di data ruangan. Kosong = belum ditetapkan.
 */
export async function penanggungJawab(unit: number | null, ruanganId: number | null): Promise<string[]> {
  if (!unit) return [];
  const pj = await prisma.pengguna.findMany({ where: { role: ROLE_PJ_RUANGAN, unitKerjaId: unit, aktif: true, menunggu: false }, orderBy: { nama: "asc" }, select: { nama: true } });
  if (pj.length) return pj.map((p) => p.nama);
  const kepala = ruanganId ? (await prisma.ruangan.findUnique({ where: { id: ruanganId }, select: { kepala: true } }))?.kepala?.trim() : null;
  return kepala ? [kepala] : [];
}

/** Ruangan yang boleh dipilih di profil: ruangan aktif di unitnya, atau semua bila akun tidak dibatasi unit. */
export const ruanganPilihan = (unit: number | null) => prisma.ruangan.findMany({
  where: { aktif: true, ...(unit ? { unitKerjaId: unit } : {}) }, orderBy: [{ unitKerja: { urut: "asc" } }, { nama: "asc" }],
  select: { id: true, nama: true, unitKerjaId: true, unitKerja: { select: { nama: true } } },
});

/**
 * Slide profil milik akun yang sedang masuk. null untuk Tamu, Dosen, dan tanpa login.
 * unitId terisi hanya untuk Pengguna ruangan yang dibatasi unit: data presentasinya ikut dibatasi, sama seperti halaman Keluhan dan Jadwal.
 */
export async function profilPresentasi(sesi: { id?: string | null; peran: string }): Promise<{ isi: DataPresentasiProfil; unitId: number | null } | null> {
  const id = Number(sesi.id);
  if (!Number.isInteger(id) || id <= 0 || sesi.peran === "Dosen") return null;
  const u = await prisma.pengguna.findUnique({ where: { id }, omit: { sandiHash: true, tokenKalender: true }, include: { unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true, aktif: true, unitKerjaId: true } } } });
  if (!u?.aktif) return null;
  const operator = cukup(u.peran, "Operator"), jalan = { status: { in: ["Terbuka", "Dikerjakan"] } };
  const r = u.ruangan?.aktif && (!u.unitKerjaId || u.ruangan.unitKerjaId === u.unitKerjaId) ? u.ruangan : null;
  const [peran, role, pj, lapor, laporSelesai, kerja, kerjaSelesai, tugas] = await Promise.all([
    peranEmas({ id: String(id), peran: u.peran }), semuaRole(), penanggungJawab(u.unitKerjaId ?? r?.unitKerjaId ?? null, r ? u.ruanganId : null),
    prisma.permintaanKerja.count({ where: { pelaporId: id } }), prisma.permintaanKerja.count({ where: { pelaporId: id, status: "Selesai" } }),
    operator ? prisma.perintahKerja.count({ where: { teknisiId: id, ...jalan } }) : 0, operator ? prisma.perintahKerja.count({ where: { teknisiId: id, status: "Selesai" } }) : 0,
    operator
      ? prisma.perintahKerja.findMany({ where: { teknisiId: id, ...jalan }, orderBy: { createdAt: "asc" }, take: 4, select: { nomor: true, status: true, deskripsi: true, alat: { select: { nama: true } } } }).then((x) => x.map((w) => ({ nomor: w.nomor, nama: w.alat?.nama ?? w.deskripsi ?? "-", status: w.status })))
      : prisma.permintaanKerja.findMany({ where: { pelaporId: id }, orderBy: { createdAt: "desc" }, take: 4, select: { nomor: true, status: true, namaAlat: true, perintah: { select: { status: true } } } }).then((x) => x.map((l) => ({ nomor: l.nomor, nama: l.namaAlat ?? "-", status: statusLaporan(l) }))),
  ]);
  return {
    unitId: u.peran === "Viewer" ? u.unitKerjaId : null,
    isi: {
      nama: u.nama, foto: urlFoto(u.id, u.foto), jabatan: u.catatanDaftar, peran, ketPeran: role.find((x) => x.nama === (u.role ?? roleBawaan(u.peran)))?.ket ?? "",
      status: STATUS_HARI.find((x) => x.kode === statusBerlaku(u)?.kode) ?? null, unit: u.unitKerja?.nama ?? "Semua unit",
      ruangan: r?.nama ?? (u.unitKerja ? `Semua ruangan di ${u.unitKerja.nama}` : "Semua Ruangan/Instalasi"), pj, tugas,
      angka: [{ v: lapor, k: "laporan saya kirim" }, { v: laporSelesai, k: "laporan saya selesai" }, ...(operator ? [{ v: kerja, k: "perintah kerja berjalan" }, { v: kerjaSelesai, k: "perintah kerja selesai" }] : [])],
      nilai: { telepon: u.telepon, nip: u.nip, noStr: u.noStr, noSip: u.noSip, pangkat: u.pangkat },
    },
  };
}
