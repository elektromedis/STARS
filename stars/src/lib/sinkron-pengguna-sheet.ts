/**
 * F08: akun dari Google Sheets (tab "Orang") → CMS Pengguna. Hanya dijalankan manual oleh Super Admin.
 *  • Sandi di sheet langsung di-hash; sandi asli tidak disimpan, tidak dicatat, dan tidak dikirim ke browser.
 *  • Ditolak bila sheet terbuka untuk siapa saja yang memiliki link.
 *  • Akun dan peran tingkat Admin / Super Admin tidak pernah dibuat atau diubah dari sheet.
 */
import bcrypt from "bcryptjs";
import { audit } from "./audit";
import { ambilNilai, cariKolom, sidik, terbukaUmum, type AmbilNilai } from "./google-sheet";
import { skemaEmailAtauNama, TANPA_SANDI } from "./nama-pengguna";
import { idSheet } from "./nomenklatur-sheet";
import { bacaPengaturan } from "./pengaturan";
import { prisma } from "./prisma";
import { ROLE_NONAKTIF } from "./role-daftar";
import { semuaRole } from "./role";

export const KUNCI_PENGGUNA_SHEET = "pengguna_sheet";
const KOLOM = { nama: "Nama", jabatan: "Jabatan", unit: "Unit kerja", peran: "Peran", pengguna: "Nama pengguna", catatan: "Catatan", sandi: "Sandi" } as const;
const rapi = (x: string) => x.trim().toLowerCase().replace(/\s+/g, " ");

type Baris = { no: number; nama: string; jabatan: string; unit: string; peran: string; pengguna: string; sandi: string };
export function bacaLembarOrang(isi: string[][]): { baris: Baris[]; dilewati: number; peringatan: string[] } {
  const { mulai, letak } = cariKolom(isi, KOLOM);
  const baris: Baris[] = [], peringatan: string[] = [], hitung = new Map<string, number>();
  let dilewati = 0;
  isi.slice(mulai).forEach((b, i) => {
    const v = (k: keyof typeof KOLOM) => (b[letak[k]] ?? "").trim(), no = mulai + i + 1;
    if (!v("nama") && !v("pengguna")) return;
    if (rapi(v("catatan")).includes("tetap akun lama") || !v("pengguna")) { dilewati++; return; }
    const p = skemaEmailAtauNama.safeParse(v("pengguna"));
    if (!p.success) { peringatan.push(`Baris ${no}: nama pengguna tidak sah, dilewati.`); return; }
    if (v("nama").length < 2 || v("nama").length > 100) { peringatan.push(`Baris ${no}: nama harus 2–100 huruf, dilewati.`); return; }
    if (v("sandi") && (v("sandi").length < 8 || Buffer.byteLength(v("sandi")) > 72)) { peringatan.push(`Baris ${no}: sandi harus 8–72 karakter, dilewati.`); return; }
    hitung.set(p.data, (hitung.get(p.data) ?? 0) + 1);
    baris.push({ no, nama: v("nama").replace(/\s+/g, " "), jabatan: v("jabatan").slice(0, 200), unit: v("unit"), peran: v("peran"), pengguna: p.data, sandi: v("sandi") });
  });
  for (const [k, n] of hitung) if (n > 1) peringatan.push(`Nama pengguna "${k}" dipakai ${n} baris, semuanya dilewati.`);
  return { baris: baris.filter((b) => hitung.get(b.pengguna) === 1), dilewati, peringatan };
}

type Sumber = { ambil: AmbilNilai; terbuka: (id: string) => Promise<boolean> };
const GOOGLE: Sumber = { ambil: ambilNilai, terbuka: terbukaUmum };
type Isi = { nama: string; peran: string; role: string; unitKerjaId: number | null; catatanDaftar: string | null };
/** `aktif` null = tidak diubah. */
type Rencana = { id: number | null; pengguna: string; isi: Isi; perubahan: string[]; sandi: string | null; aktif: boolean | null };

async function susun(sumber: Sumber) {
  const id = idSheet((await bacaPengaturan(KUNCI_PENGGUNA_SHEET)) ?? "");
  if (!id) throw new Error("Tautan sheet Daftar hak akses belum diisi.");
  if (await sumber.terbuka(id)) throw new Error("Sheet masih terbuka untuk siapa saja yang memiliki link. Ubah berbagi menjadi Dibatasi, lalu coba lagi.");
  const { baris, dilewati, peringatan } = bacaLembarOrang(await sumber.ambil(id, "Orang!A1:Z1000"));
  const [units, role, akun] = await Promise.all([
    prisma.unitKerja.findMany({ select: { id: true, nama: true } }), semuaRole(),
    prisma.pengguna.findMany({ where: { email: { in: baris.map((b) => b.pengguna) } }, select: { id: true, email: true, nama: true, peran: true, role: true, unitKerjaId: true, catatanDaftar: true, sandiHash: true, menunggu: true, aktif: true } }),
  ]);
  const rencana: Rencana[] = [];
  for (const b of baris) {
    const lama = akun.find((a) => a.email === b.pengguna), lewat = (s: string) => peringatan.push(`Baris ${b.no} (${b.pengguna}): ${s}, dilewati.`);
    if (lama && (lama.peran === "Admin" || lama.peran === "Super Admin")) { lewat("akun admin hanya diubah di CMS"); continue; }
    if (lama?.menunggu) { lewat("pendaftar belum disetujui"); continue; }
    const r = role.find((x) => rapi(x.nama) === rapi(b.peran));
    if (!r) { lewat(b.peran ? `peran "${b.peran}" tidak dikenal` : "peran kosong"); continue; }
    if (r.tingkat === "Admin" || r.tingkat === "Super Admin") { lewat("peran tingkat admin tidak boleh dari sheet"); continue; }
    const semua = ["semua", "semua unit"].includes(rapi(b.unit)), u = units.find((x) => rapi(x.nama) === rapi(b.unit));
    if (b.unit && !semua && !u) { lewat(`unit "${b.unit}" tidak dikenal`); continue; }
    if (!b.unit && !lama) { lewat('unit kerja kosong (isi "Semua unit" bila memang tanpa batas)'); continue; }
    const isi: Isi = { nama: b.nama, peran: r.tingkat, role: r.nama, unitKerjaId: b.unit ? (u?.id ?? null) : lama!.unitKerjaId, catatanDaftar: b.jabatan || (lama?.catatanDaftar ?? null) };
    const gantiSandi = Boolean(b.sandi) && !(lama && lama.sandiHash !== TANPA_SANDI && (await bcrypt.compare(b.sandi, lama.sandiHash)));
    // Sama dengan Admin Pengguna: peran "Pengguna Tidak Aktif" mematikan akun; peran lain menghidupkan lagi akun yang dimatikan lewat peran itu.
    // Akun yang dimatikan dengan cara lain (di CMS) tidak dihidupkan dari sheet.
    const aktif = isi.role === ROLE_NONAKTIF ? (lama?.aktif === false ? null : false) : lama && !lama.aktif && lama.role === ROLE_NONAKTIF ? true : null;
    const perubahan = lama ? [
      ...(lama.nama !== isi.nama ? ["nama"] : []), ...(lama.role !== isi.role || lama.peran !== isi.peran ? [`peran ${lama.role ?? lama.peran} → ${isi.role}`] : []),
      ...(lama.unitKerjaId !== isi.unitKerjaId ? [`unit → ${u?.nama ?? "semua unit"}`] : []), ...(lama.catatanDaftar !== isi.catatanDaftar ? ["jabatan"] : []), ...(gantiSandi ? ["sandi"] : []),
      ...(aktif === true ? ["diaktifkan kembali"] : aktif === false ? ["dinonaktifkan"] : []),
    ] : [`akun baru: ${isi.role}, ${u?.nama ?? "semua unit"}${b.sandi ? "" : ", tanpa sandi"}`];
    if (perubahan.length) rencana.push({ id: lama?.id ?? null, pengguna: b.pengguna, isi, perubahan, sandi: gantiSandi ? b.sandi : null, aktif: lama ? aktif : isi.role === ROLE_NONAKTIF ? false : null });
  }
  return { rencana, dilewati, peringatan, sidik: sidik(rencana) };
}

/** Pratinjau untuk layar: tanpa sandi. */
export async function rencanaPengguna(sumber: Sumber = GOOGLE) {
  const { rencana, ...r } = await susun(sumber);
  return { ...r, ubah: rencana.map(({ pengguna, isi, perubahan, id }) => ({ pengguna, nama: isi.nama, perubahan, baru: id === null })) };
}

let berjalan = false;
export async function terapkanPengguna(oleh: string | null, sidikPratinjau: string, ip: string | null = null, sumber: Sumber = GOOGLE): Promise<{ dibuat: number; diubah: number }> {
  if (berjalan) throw new Error("Sinkron pengguna sedang berjalan.");
  berjalan = true;
  try {
    const { rencana, sidik: s } = await susun(sumber);
    if (s !== sidikPratinjau) throw new Error("Sheet atau data akun berubah sejak pratinjau. Periksa ulang dulu.");
    const siap: (Rencana & { hash: string | null })[] = [];
    for (const r of rencana) siap.push({ ...r, hash: r.sandi ? await bcrypt.hash(r.sandi, 12) : null });
    await prisma.$transaction(siap.map(({ id, pengguna, isi, hash, aktif }) => {
      const mati = aktif === false ? { aktif: false } : aktif === true ? { aktif: true, gagalLogin: 0, terkunciSampai: null } : {};
      // Sandi di sheet adalah sandi tetap (keputusan pemilik sistem), jadi pemilik akun tidak dipaksa menggantinya.
      const sandi = hash ? { sandiHash: hash, wajibGantiSandi: false, gagalLogin: 0, terkunciSampai: null } : {};
      return id === null ? prisma.pengguna.create({ data: { email: pengguna, sandiHash: TANPA_SANDI, ...isi, ...sandi, ...mati } }) : prisma.pengguna.update({ where: { id }, data: { ...isi, ...sandi, ...mati } });
    }));
    for (const r of siap) await audit("pengguna.sinkron", { email: oleh, ip, objek: r.pengguna, detail: `Google Sheets: ${r.perubahan.join(", ")}`.slice(0, 900) });
    return { dibuat: siap.filter((r) => r.id === null).length, diubah: siap.filter((r) => r.id !== null).length };
  } finally { berjalan = false; }
}
