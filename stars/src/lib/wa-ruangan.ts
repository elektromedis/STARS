/**
 * Tombol WhatsApp ruangan di Lapor Kerusakan EMAS (pelapor tanpa akun). Server saja.
 * Nomor mana yang dibuka dipilih Super Admin di CMS Pengguna > WhatsApp ruangan. Bawaannya mati: tidak ada nomor yang keluar.
 * Nomor tidak pernah ikut di halaman atau JSON; hanya dipakai untuk mengalihkan ke WhatsApp (/api/lapor/wa).
 */
import { prisma } from "./prisma";
import { bacaPengaturan, KUNCI, simpanPengaturan } from "./pengaturan";
import { ROLE_PJ_RUANGAN } from "./role-daftar";
import { normalWa } from "./wa";
import { SUMBER_WA, type PengaturanWaRuangan, type RingkasWaUnit, type SumberWa } from "./wa-ruangan-jenis";

const ROLE_KEPALA = ["Kepala Ruangan", ROLE_PJ_RUANGAN];
/** Nomor ponsel Indonesia dalam format 62…; telepon kabel dan nomor tidak sah = null. */
export const nomorPonsel = (v: string | null | undefined) => { const n = normalWa(v); return n && /^628\d{7,11}$/.test(n) ? n : null; };

export async function bacaWaRuangan(): Promise<PengaturanWaRuangan> {
  const kosong: PengaturanWaRuangan = { sumber: "mati", unit: {}, jaga: null };
  try {
    const d = JSON.parse((await bacaPengaturan(KUNCI.waRuangan)) ?? "null") as Partial<PengaturanWaRuangan> | null;
    if (!d || typeof d !== "object") return kosong;
    const sumber = SUMBER_WA.find((s) => s.kode === d.sumber)?.kode ?? "mati";
    const unit: Record<string, string> = {};
    for (const [k, v] of Object.entries(d.unit ?? {})) { const n = nomorPonsel(v); if (n && /^\d+$/.test(k)) unit[k] = n; }
    return { sumber, unit, jaga: nomorPonsel(d.jaga) };
  } catch { return kosong; }
}
export const simpanWaRuangan = (d: PengaturanWaRuangan, oleh: string | null) => simpanPengaturan(KUNCI.waRuangan, JSON.stringify(d), oleh);

type Kepala = { nama: string; role: string | null; unitKerjaId: number | null; ruanganId: number | null; telepon: string | null };
const semuaKepala = (unitKerjaId?: number): Promise<Kepala[]> => prisma.pengguna.findMany({
  where: { aktif: true, menunggu: false, role: { in: ROLE_KEPALA }, unitKerjaId: unitKerjaId ?? { not: null } },
  orderBy: { nama: "asc" }, select: { nama: true, role: true, unitKerjaId: true, ruanganId: true, telepon: true },
});
/** Urutan: kepala di ruangan yang sama, lalu kepala untuk seluruh unit, lalu kepala ruangan lain di unit itu. Kepala Ruangan sebelum Penanggung Jawab. */
function pilihKepala(daftar: Kepala[], ruanganId: number | null): string | null {
  const nilai = (k: Kepala) => (ruanganId && k.ruanganId === ruanganId ? 0 : k.ruanganId === null ? 2 : 4) + (k.role === ROLE_PJ_RUANGAN ? 1 : 0);
  return daftar.map((k) => ({ n: nomorPonsel(k.telepon), v: nilai(k) })).filter((x) => x.n).sort((a, b) => a.v - b.v)[0]?.n ?? null;
}

export type KontakAlat = { sumber: SumberWa; unit: string; ruangan: string | null; namaAlat: string; kode: string; nomor: string | null };
/** Kontak untuk satu alat menurut ruangan tempat alat itu tercatat. null = alat tidak dikenal. */
export async function kontakAlat(alatId: number): Promise<KontakAlat | null> {
  const a = Number.isInteger(alatId) && alatId > 0 ? await prisma.alat.findFirst({ where: { id: alatId, aktif: true }, select: { nama: true, kode: true, lokasi: true, unitKerjaId: true, ruanganId: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } } }) : null;
  if (!a) return null;
  const p = await bacaWaRuangan();
  const nomor = p.sumber === "kepala" ? pilihKepala(await semuaKepala(a.unitKerjaId), a.ruanganId) : p.sumber === "ruangan" ? p.unit[String(a.unitKerjaId)] ?? null : p.sumber === "jaga" ? p.jaga : null;
  return { sumber: p.sumber, unit: a.unitKerja.nama, ruangan: a.ruangan?.nama ?? a.lokasi, namaAlat: a.nama, kode: a.kode, nomor };
}

/** Pesan pembuka. Hanya data alat; nama dan peran pelapor ditulis sendiri oleh pelapor bila mau. */
export const pesanRuangan = (k: KontakAlat, tautan: string) => [
  "Halo, saya ingin melaporkan kerusakan alat dan perlu didampingi petugas.", "",
  `Alat: ${k.namaAlat} (${k.kode})`, `Ruangan: ${[k.unit, k.ruangan].filter(Boolean).join(", ")}`, "", `Formulir: ${tautan}`,
].join("\n");

/** Ruangan (unit) yang punya alat aktif: jumlah alat dan ada tidaknya nomor. Untuk CMS Pengguna, tanpa menampilkan nomor kepala ruangan. */
export async function ringkasWaUnit(): Promise<RingkasWaUnit[]> {
  const [units, kepala] = await Promise.all([
    prisma.unitKerja.findMany({ where: { alat: { some: { aktif: true } } }, orderBy: { urut: "asc" }, select: { id: true, nama: true, _count: { select: { alat: { where: { aktif: true } } } } } }),
    semuaKepala(),
  ]);
  return units.map((u) => {
    const k = kepala.filter((x) => x.unitKerjaId === u.id);
    return { id: u.id, nama: u.nama, alat: u._count.alat, kepala: k.map((x) => ({ nama: x.nama, adaNomor: Boolean(nomorPonsel(x.telepon)) })) };
  });
}
