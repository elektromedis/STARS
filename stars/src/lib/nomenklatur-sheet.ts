/**
 * Sinkron Google Spreadsheet nomenklatur → EMAS (searah, hanya baca dari Spreadsheet).
 * Hasil disimpan di tabel Pengaturan; tabel Alat (dipakai bersama STARS) tidak pernah ditulis.
 * Spreadsheet harus bisa dibaca lewat tautan ("Siapa saja yang memiliki link: Pelihat"), sama seperti impor Google Sheets lain.
 */
import * as XLSX from "xlsx";
import { audit } from "./audit";
import { kunciNama, PADANAN, petaPadanan, STATUS_PADANAN, type Acuan, type Padanan, type StatusPadanan } from "./padanan-nomenklatur";
import { bacaPengaturan, simpanPengaturan } from "./pengaturan";

export const KUNCI_SHEET = { tautan: "nomenklatur_sheet", data: "nomenklatur_sheet_data", status: "nomenklatur_sheet_status" } as const;
export const MENIT_SINKRON = 15;
const TAB = "Perbandingan";
const MAKS_BYTE = 5 * 1024 * 1024, MAKS_BARIS = 5000, MIN_BARIS = 20;

/** Galat yang pesannya ditulis untuk pengguna. Galat lain (pustaka, basis data) hanya masuk catatan server. */
class GalatSheet extends Error {}
const GALAT_UMUM = "Spreadsheet tidak bisa diproses. Data lama dipertahankan. Coba lagi, atau hubungi admin sistem.";

export type StatusSheet = { waktu: string; ok: boolean; pesan: string; baris: number; berubah: number; peringatan: string[] };

/** ID Spreadsheet dari tautan docs.google.com, atau null. */
export const idSheet = (url: string) => /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([A-Za-z0-9_-]{20,80})(?:[/?#]|$)/.exec(url.trim())?.[1] ?? null;

const KOLOM = {
  nama: "Nama di STARS", ak: "Kode ASPAK", an: "Nama ASPAK", as: "Status ASPAK",
  sk: "Kode SIMAK BMD", sn: "Nama SIMAK BMD", sub: "Sub rincian SIMAK BMD", ss: "Status SIMAK BMD",
  rk: "Kode SIERA", rn: "Nama SIERA", rs: "Status SIERA", catatan: "Catatan",
} as const;

/** Baca tab Perbandingan. Baris yang salah isi memakai nilai lama (bila ada) dan masuk daftar peringatan. */
export function bacaPerbandingan(buf: ArrayBuffer | Buffer, lama: readonly Padanan[]): { daftar: Padanan[]; peringatan: string[] } {
  const wb = XLSX.read(buf, { type: "buffer", sheetRows: MAKS_BARIS + 1 });
  const ws = wb.Sheets[TAB];
  if (!ws) throw new GalatSheet(`Tab "${TAB}" tidak ditemukan di Spreadsheet.`);
  const isi = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: "", blankrows: false });
  const kepala = (isi[0] ?? []).map((x) => kunciNama(String(x)));
  const letak = Object.fromEntries(Object.entries(KOLOM).map(([k, judul]) => [k, kepala.indexOf(kunciNama(judul))])) as Record<keyof typeof KOLOM, number>;
  const hilang = Object.entries(KOLOM).filter(([k]) => letak[k as keyof typeof KOLOM] < 0).map(([, j]) => j);
  if (hilang.length) throw new GalatSheet(`Kolom tidak ditemukan: ${hilang.join(", ")}.`);
  const petaLama = petaPadanan(lama);
  const daftar: Padanan[] = [], peringatan: string[] = [], sudah = new Set<string>();
  isi.slice(1).forEach((b, i) => {
    const v = (k: keyof typeof KOLOM) => String(b[letak[k]] ?? "").trim().slice(0, 300);
    const nama = v("nama"), no = i + 2;
    if (!nama) return;
    if (sudah.has(kunciNama(nama))) { peringatan.push(`Baris ${no}: "${nama}" ganda, dilewati.`); return; }
    sudah.add(kunciNama(nama));
    const salah: string[] = [];
    const acuan = (sistem: string, kode: string, namaKatalog: string, status: string, pola: RegExp, bentuk: string): Acuan => {
      const k = kode.replace(sistem === "ASPAK" ? /\s/g : /[\s.]/g, "");
      if (k && !pola.test(k)) salah.push(`kode ${sistem} harus ${bentuk}`);
      const st = STATUS_PADANAN.find((x) => x.toLowerCase() === status.toLowerCase());
      if (status && !st) salah.push(`status ${sistem} "${status}" tidak dikenal`);
      // Kode kosong berarti tidak ada; kode terisi tanpa status yang sesuai dianggap dugaan sampai dipastikan.
      if (!k) return { kode: "", nama: "", status: "Tidak ada" };
      return { kode: k, nama: namaKatalog, status: (!st || st === "Tidak ada" ? "Dugaan" : st) as StatusPadanan };
    };
    const p: Padanan = {
      nama, catatan: v("catatan"),
      aspak: acuan("ASPAK", v("ak"), v("an"), v("as"), /^\d{2,12}[^\s<>"]{0,30}$/, "diawali angka"),
      simak: { ...acuan("SIMAK BMD", v("sk"), v("sn"), v("ss"), /^\d{12}$/, "12 angka"), sub: v("sk") ? v("sub") : "" },
      siera: acuan("SIERA", v("rk"), v("rn"), v("rs"), /^\d{12}$/, "12 angka"),
    };
    if (!salah.length) { daftar.push(p); return; }
    const l = petaLama.get(kunciNama(nama));
    peringatan.push(`Baris ${no} "${nama}": ${salah.join(", ")}. ${l ? "Nilai lama dipakai." : "Baris dilewati."}`);
    if (l) daftar.push(l);
  });
  return { daftar, peringatan };
}

const RINGKAS = (p: Padanan) => JSON.stringify([p.nama, p.catatan, ...[p.aspak, p.simak, p.siera].flatMap((a) => [a.kode, a.nama, a.status]), p.simak.sub]);

/** Perbedaan dua daftar: nama yang isinya berubah, baru, atau hilang. */
export function bedaPadanan(lama: readonly Padanan[], baru: readonly Padanan[]): string[] {
  const l = petaPadanan(lama), b = petaPadanan(baru);
  return [
    ...baru.filter((p) => { const x = l.get(kunciNama(p.nama)); return !x || RINGKAS(x) !== RINGKAS(p); }).map((p) => p.nama),
    ...lama.filter((p) => !b.has(kunciNama(p.nama))).map((p) => `${p.nama} (dihapus)`),
  ];
}

const urai = <T,>(v: string | null): T | null => { try { return v ? (JSON.parse(v) as T) : null; } catch { return null; } };

/** Daftar padanan yang berlaku: dari Spreadsheet bila sudah pernah tersinkron, selain itu bawaan. */
export async function muatPadanan(): Promise<readonly Padanan[]> {
  const d = urai<Padanan[]>(await bacaPengaturan(KUNCI_SHEET.data));
  return Array.isArray(d) && d.length ? d : PADANAN;
}
export const tautanSheet = () => bacaPengaturan(KUNCI_SHEET.tautan);
export const statusSheet = async () => urai<StatusSheet>(await bacaPengaturan(KUNCI_SHEET.status));

async function unduh(id: string): Promise<ArrayBuffer> {
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${id}/export?format=xlsx`, { redirect: "follow", cache: "no-store", signal: AbortSignal.timeout(30_000) }).catch(() => null);
  if (!r) throw new GalatSheet("Google tidak dapat dihubungi. Dicoba lagi pada sinkron berikutnya.");
  if (!r.ok || !(r.headers.get("content-type") ?? "").includes("spreadsheetml")) throw new GalatSheet("Spreadsheet belum bisa dibaca. Bagikan: Siapa saja yang memiliki link, sebagai Pelihat.");
  const buf = await r.arrayBuffer();
  if (buf.byteLength > MAKS_BYTE) throw new GalatSheet("Spreadsheet melebihi 5 MB.");
  return buf;
}

let berjalan: Promise<StatusSheet | null> | null = null;
/** Tarik Spreadsheet sekali. Null bila tautan belum diisi. Kegagalan tidak menghapus data terakhir. */
export function sinkronNomenklatur(oleh: string | null = null, ambil: (id: string) => Promise<ArrayBuffer | Buffer> = unduh): Promise<StatusSheet | null> {
  berjalan ??= jalan(oleh, ambil).finally(() => { berjalan = null; });
  return berjalan;
}
async function jalan(oleh: string | null, ambil: (id: string) => Promise<ArrayBuffer | Buffer>): Promise<StatusSheet | null> {
  const id = idSheet((await tautanSheet()) ?? "");
  if (!id) return null;
  const sebelum = await statusSheet();
  let st: StatusSheet;
  try {
    const lama = await muatPadanan();
    const { daftar, peringatan } = bacaPerbandingan(await ambil(id), lama);
    if (daftar.length < Math.max(MIN_BARIS, lama.length / 2)) throw new GalatSheet(`Hanya ${daftar.length} baris terbaca, sebelumnya ${lama.length}. Data lama dipertahankan.`);
    const beda = bedaPadanan(lama, daftar);
    if (beda.length) {
      await simpanPengaturan(KUNCI_SHEET.data, JSON.stringify(daftar), oleh ?? "sinkron");
      await audit("nomenklatur.sinkron", { email: oleh, objek: `${beda.length} nama berubah`, detail: beda.slice(0, 10).join("; ") });
    }
    st = { waktu: new Date().toISOString(), ok: true, pesan: "", baris: daftar.length, berubah: beda.length, peringatan: peringatan.slice(0, 20) };
  } catch (e) {
    if (!(e instanceof GalatSheet)) console.error("[nomenklatur]", e);
    st = { waktu: new Date().toISOString(), ok: false, pesan: e instanceof GalatSheet ? e.message.slice(0, 300) : GALAT_UMUM, baris: 0, berubah: 0, peringatan: [] };
    if (sebelum?.ok !== false || sebelum.pesan !== st.pesan) await audit("nomenklatur.gagal", { email: oleh, detail: st.pesan });
  }
  await simpanPengaturan(KUNCI_SHEET.status, JSON.stringify(st), oleh ?? "sinkron");
  return st;
}
