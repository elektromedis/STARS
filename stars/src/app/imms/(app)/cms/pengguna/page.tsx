import { redirect } from "next/navigation";
import { sesiImms } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { AKSI, MENU_AKSES, bacaSemuaAkses, roleBawaan, semuaRole } from "@/lib/role";
import { PERAN, PERAN_KETERANGAN } from "@/lib/peran";
import { bacaWaRuangan, ringkasWaUnit } from "@/lib/wa-ruangan";
import { EditorPengguna } from "./editor-pengguna";

export const metadata = { title: "CMS Pengguna" };
export const dynamic = "force-dynamic";

/** CMS Pengguna: kelola akun, tambah peran, dan sakelar hak akses EMAS per peran. Khusus Super Admin. */
export default async function HalamanCmsPengguna() {
  const s = await sesiImms("Super Admin");
  if (s.user.peran !== "Super Admin") redirect(`/imms?ditolak=${encodeURIComponent("Admin sistem (Super Admin)")}`);
  const [pengguna, units, role, akses, menunggu, waAwal, waRingkas] = await Promise.all([
    prisma.pengguna.findMany({ where: { menunggu: false }, orderBy: [{ aktif: "desc" }, { nama: "asc" }], select: { id: true, nama: true, email: true, peran: true, role: true, unitKerjaId: true, aktif: true, terakhirLogin: true, wajibGantiSandi: true, catatanDaftar: true } }),
    prisma.unitKerja.findMany({ orderBy: { urut: "asc" }, select: { id: true, nama: true } }),
    semuaRole(), bacaSemuaAkses(), prisma.pengguna.count({ where: { menunggu: true } }), bacaWaRuangan(), ringkasWaUnit(),
  ]);
  const jumlah: Record<string, number> = {};
  for (const p of pengguna) { const r = p.role ?? roleBawaan(p.peran); jumlah[r] = (jumlah[r] ?? 0) + 1; }
  const emas = MENU_AKSES.find((g) => g.grup === "EMAS")?.item ?? [];
  return (
    <EditorPengguna
      saya={Number(s.user.id)}
      menunggu={menunggu}
      pengguna={pengguna.map(({ wajibGantiSandi: wajib, catatanDaftar: jabatan, ...p }) => ({ ...p, wajib, jabatan, terakhirLogin: p.terakhirLogin?.toISOString() ?? null }))}
      units={units}
      role={role.map((r) => ({ nama: r.nama, tingkat: r.tingkat, ket: r.ket, kustom: Boolean(r.kustom), jumlah: jumlah[r.nama] ?? 0 }))}
      akses={akses}
      wa={{ awal: waAwal, ringkas: waRingkas }}
      aksi={AKSI.map((a) => ({ kode: a.kode, label: a.label }))}
      halaman={[{ href: "/imms", label: "Seluruh EMAS (sakelar utama)" }, ...emas.map((i) => ({ href: i.href, label: i.label.replace(/^EMAS · /, "") }))]}
      tingkatan={PERAN.map((p) => ({ nama: p, ket: PERAN_KETERANGAN[p] }))}
    />
  );
}
