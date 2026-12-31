/** ALLIES: hak akses asisten = hak akses akun yang sedang masuk. Diperiksa ulang pada setiap pertanyaan dan setiap persetujuan. */
import { auth } from "@/auth";
import { cukup } from "./peran";
import { bolehAksi, bolehMenu } from "./role";
import { sesiBacaBerlaku } from "./imms-sesi";
import { wajibGantiSandi } from "./wajib-sandi";
import { unitBatas } from "./emas";
import { JENIS_DRAF, KODE_DRAF, type KodeDraf } from "./allies-draf-jenis";

/** Kelompok data yang bisa dibaca asisten, dengan halaman (dan tingkat) yang sama seperti di EMAS/STARS. */
const DATA = {
  alat: ["Viewer", "/imms/inventaris", "/alat"], jadwal: ["Viewer", "/imms/jadwal"], laporan: ["Viewer", "/imms/keluhan"], em: ["Viewer", "/imms/nilai-em"],
  kalibrasi: ["Viewer", "/imms/kalibrasi", "/kalibrasi"], stok: ["Operator", "/imms/suku-cadang"], tugas: ["Operator", "/imms/perbaikan"],
} as const;
export type KelompokData = keyof typeof DATA;

export type AksesAllies = {
  id: number | null; kunci: string; nama: string; unit: number | null; bacaSaja: boolean; superAdmin: boolean;
  data: Record<KelompokData, boolean>; aksi: KodeDraf[];
};
type Pengguna = { id?: string | null; nama: string; email?: string | null; peran: string; unitKerjaId?: number | null };

export async function hitungAkses(u: Pengguna): Promise<AksesAllies> {
  const bacaSaja = u.peran === "Tamu" || u.peran === "Dosen";
  const id = Number(u.id), sah = Number.isInteger(id) && id > 0;
  const tingkat = (t: "Viewer" | "Operator") => (u.peran === "Dosen" ? true : u.peran === "Tamu" ? t === "Viewer" : cukup(u.peran, t));
  const menu = async (h: string) => (bacaSaja && !sah) || bolehMenu(u.id, h);
  const data = Object.fromEntries(await Promise.all(Object.entries(DATA).map(async ([k, [t, ...h]]) => [k, tingkat(t) && (await Promise.all(h.map(menu))).some(Boolean)]))) as AksesAllies["data"];
  const aksi: KodeDraf[] = [];
  if (!bacaSaja && sah && process.env.STARS_MODE !== "internet") for (const k of KODE_DRAF) {
    const j = JENIS_DRAF[k];
    if (cukup(u.peran, j.tingkat) && (await menu(j.menu)) && (!j.izin || (await bolehAksi(u.id, j.izin)))) aksi.push(k);
  }
  return { id: sah ? id : null, kunci: u.email ?? u.id ?? "?", nama: u.nama, unit: unitBatas(u), bacaSaja, superAdmin: u.peran === "Super Admin", data, aksi };
}

/** null = belum masuk, sesi baca-saja sudah dicabut, atau sandi awal belum diganti. */
export async function aksesAllies(): Promise<AksesAllies | null> {
  const s = await auth();
  if (!s?.user || !(await sesiBacaBerlaku(s.user.peran, s.user.id)) || (await wajibGantiSandi(s.user.id))) return null;
  return hitungAkses(s.user);
}
