/**
 * ALLIES: draf aksi. Asisten hanya MENYIAPKAN; aksi dijalankan setelah pemilik draf menekan Setuju, lewat server action EMAS
 * yang sama dengan formulirnya (hak akses, validasi, audit, dan pemberitahuan ikut berlaku).
 */
import { prisma } from "./prisma";
import { audit } from "./audit";
import { fmtTgl, labelKegiatan } from "./imms";
import { ALASAN_HAPUS, TUJUAN_HAPUS } from "./penghapusan";
import { PRIORITAS } from "./pemeliharaan";
import { cariAlat, labelAlat, subAlat, whereAlat, type AlatRingkas } from "./allies-data";
import { JENIS_DRAF, periksaIsian, type DrafTampil, type IsianDraf, type KodeDraf, type Pilihan } from "./allies-draf-jenis";
import type { BahanDraf } from "./allies-niat";
import type { AksesAllies } from "./allies-akses";

const UMUR_DRAF = 24 * 3_600_000;
const pilih = (x: readonly string[]): Pilihan[] => x.map((v) => ({ nilai: v, label: v }));
const cocok = (x: readonly string[], v: string | undefined, bawaan = "") => x.find((p) => p.toLowerCase() === (v ?? "").toLowerCase()) ?? bawaan;
const opsiAlat = (a: AlatRingkas[]): Pilihan[] => a.map((x) => ({ nilai: String(x.id), label: `${labelAlat(x)} (${subAlat(x)})` }));

async function isianAlat(akses: AksesAllies, teks: string | undefined): Promise<IsianDraf | { error: string }> {
  if (!teks?.trim()) return { error: "Alat yang mana? Sebutkan kode atau nama alat dan ruangannya." };
  const c = await cariAlat(akses, teks, 20);
  if (!c.total) return { error: `Alat "${teks.slice(0, 80)}" tidak ditemukan di data yang boleh Anda lihat. Coba kode alatnya, atau nama yang lebih pendek.` };
  if (c.total > 20) return { error: `Ada ${c.total} alat yang cocok dengan "${teks.slice(0, 80)}". Tambahkan ruangan atau kode alatnya.` };
  return { nama: "alatId", label: "Alat", tipe: "pilih", wajib: true, nilai: c.pasti ? String(c.alat[0].id) : "", pilihan: opsiAlat(c.alat) };
}
async function isianLaporan(akses: AksesAllies, nomor: string | undefined, hanyaBaru: boolean): Promise<IsianDraf | { error: string }> {
  const n = (nomor ?? "").toUpperCase();
  const wr = n ? await prisma.permintaanKerja.findUnique({ where: { nomor: n }, select: { id: true, nomor: true, namaAlat: true, status: true, prioritas: true, unitKerjaId: true, perintah: { select: { nomor: true } } } }) : null;
  if (!wr || (akses.unit && wr.unitKerjaId !== akses.unit)) return { error: n ? `Laporan ${n} tidak ditemukan.` : "Laporan yang mana? Sebutkan nomornya, misalnya WR-2026-0001." };
  if (hanyaBaru && (wr.perintah || !["Baru", "Ditinjau"].includes(wr.status))) return { error: `Laporan ${wr.nomor} sudah ${wr.perintah ? `punya perintah kerja ${wr.perintah.nomor}` : wr.status.toLowerCase()}.` };
  return { nama: "laporanId", label: "Laporan", tipe: "pilih", wajib: true, nilai: String(wr.id), pilihan: [{ nilai: String(wr.id), label: `${wr.nomor} · ${wr.namaAlat}` }] };
}

async function susunIsian(akses: AksesAllies, aksi: KodeDraf, b: BahanDraf): Promise<IsianDraf[] | { error: string }> {
  const panjang = (nama: string, label: string, nilai: string | undefined, maks: number, wajib = true): IsianDraf => ({ nama, label, tipe: "panjang", nilai: (nilai ?? "").slice(0, maks), maks, wajib });
  if (aksi === "lapor" || aksi === "inspeksi" || aksi === "penghapusan") {
    const alat = await isianAlat(akses, b.alat);
    if ("error" in alat) return alat;
    if (aksi === "inspeksi") return [alat];
    if (aksi === "lapor") return [alat, panjang("keluhan", "Keluhan", b.keluhan, 2000), { nama: "prioritas", label: "Prioritas", tipe: "pilih", wajib: true, nilai: cocok(PRIORITAS, b.prioritas, "Normal"), pilihan: pilih(PRIORITAS) }];
    return [alat, { nama: "alasan", label: "Alasan", tipe: "pilih", wajib: true, nilai: cocok(ALASAN_HAPUS, b.alasan), pilihan: pilih(ALASAN_HAPUS) }, { nama: "tujuan", label: "Tujuan", tipe: "pilih", wajib: true, nilai: cocok(TUJUAN_HAPUS, b.tujuan), pilihan: pilih(TUJUAN_HAPUS) }, panjang("keterangan", "Keterangan", b.keterangan, 500, false)];
  }
  if (aksi === "terima" || aksi === "pesan") {
    const lap = await isianLaporan(akses, b.nomor, aksi === "terima");
    if ("error" in lap) return lap;
    if (aksi === "pesan") return [lap, panjang("isi", "Pesan", b.isi, 1000)];
    const asal = await prisma.permintaanKerja.findUnique({ where: { id: Number(lap.nilai) }, select: { prioritas: true } });
    return [lap, { nama: "prioritas", label: "Prioritas", tipe: "pilih", wajib: true, nilai: cocok(PRIORITAS, b.prioritas, asal?.prioritas ?? "Normal"), pilihan: pilih(PRIORITAS) }];
  }
  if (aksi === "permintaan") return [
    { nama: "namaAlat", label: "Alat yang diminta", tipe: "teks", wajib: true, nilai: (b.nama_alat ?? "").slice(0, 160), maks: 160 },
    { nama: "jumlah", label: "Jumlah", tipe: "angka", wajib: true, nilai: /^\d{1,4}$/.test(b.jumlah ?? "") ? b.jumlah! : "1", maks: 4 },
    { nama: "ruangan", label: "Ruangan", tipe: "teks", nilai: "", maks: 120 }, panjang("uraian", "Keperluan", b.uraian, 1000),
  ];
  // jadwal: jadwal aktif milik alat yang cocok, terdekat lebih dulu
  const c = await cariAlat(akses, b.alat ?? "", 20);
  if (!c.total) return { error: b.alat ? `Alat "${b.alat.slice(0, 80)}" tidak ditemukan di data yang boleh Anda lihat.` : "Jadwal alat yang mana? Sebutkan kode atau nama alatnya." };
  if (c.total > 20) return { error: `Ada ${c.total} alat yang cocok. Tambahkan ruangan atau kode alatnya.` };
  const j = await prisma.jadwalPreventif.findMany({ where: { alatId: { in: c.alat.map((x) => x.id) }, aktif: true, jenisKegiatan: b.jenis === "Inspeksi" || b.jenis === "Preventif" ? b.jenis : { not: null } }, orderBy: { berikutnya: "asc" }, take: 20, select: { id: true, alatId: true, jenisKegiatan: true, berikutnya: true, divalidasiPada: true } });
  if (!j.length) return { error: "Alat itu belum punya jadwal aktif yang sesuai." };
  const nama = new Map(c.alat.map((x) => [x.id, `${labelAlat(x)} (${x.kode})`]));
  return [{ nama: "jadwalId", label: "Jadwal", tipe: "pilih", wajib: true, nilai: j.length === 1 || c.pasti ? String(j[0].id) : "", pilihan: j.map((x) => ({ nilai: String(x.id), label: `${labelKegiatan(x.jenisKegiatan)} ${fmtTgl(x.berikutnya)} · ${nama.get(x.alatId)}${x.divalidasiPada ? "" : " · belum divalidasi"}` })) }];
}

const tampil = (id: number, aksi: KodeDraf, isian: IsianDraf[]): DrafTampil => { const { judul, tombol, akibat } = JENIS_DRAF[aksi]; return { id, aksi, judul, tombol, akibat, isian }; };

/** Menyimpan draf berstatus Menunggu. Tidak mengubah data EMAS/STARS apa pun. */
export async function siapkanDraf(akses: AksesAllies, aksi: KodeDraf, bahan: BahanDraf): Promise<{ draf: DrafTampil } | { error: string }> {
  if (!akses.id || !akses.aksi.includes(aksi)) return { error: `Akun Anda tidak punya izin untuk ${JENIS_DRAF[aksi].judul.toLowerCase()}.` };
  const isian = await susunIsian(akses, aksi, bahan);
  if ("error" in isian) return isian;
  const d = await prisma.drafAllies.create({ data: { penggunaId: akses.id, aksi, isian: JSON.stringify(isian) } });
  return { draf: tampil(d.id, aksi, isian) };
}

/** Tujuan dari redirect() server action (NEXT_REDIRECT;jenis;alamat;kode;), atau null bila bukan pengalihan. */
export function tujuanAlih(e: unknown): string | null {
  const d = (e as { digest?: unknown } | null)?.digest;
  return typeof d === "string" && d.startsWith("NEXT_REDIRECT;") ? d.split(";").slice(2, -2).join(";") : null;
}

async function jalankan(akses: AksesAllies, aksi: KodeDraf, v: Record<string, string>): Promise<string> {
  const f = new FormData(), isi = (o: Record<string, string>) => { for (const [k, x] of Object.entries(o)) f.set(k, x); };
  const emas = await import("@/app/imms/actions");
  let r: { error?: string } | void = undefined, akhir = "/imms";
  if (aksi === "lapor") { isi({ alatId: v.alatId, keluhan: v.keluhan, prioritas: v.prioritas }); await emas.buatKeluhan(f); }
  else if (aksi === "terima") { isi({ id: v.laporanId, prioritas: v.prioritas }); await emas.terimaKeluhan(f); }
  else if (aksi === "jadwal") { isi({ id: v.jadwalId }); await emas.buatPerintahJadwal(f); }
  else if (aksi === "inspeksi") { isi({ alatId: v.alatId }); await emas.buatInspeksiAlat(f); }
  else if (aksi === "penghapusan") {
    const a = await prisma.alat.findFirst({ where: { AND: [await whereAlat(akses), { id: Number(v.alatId) }] }, select: { kode: true } });
    if (!a) throw new Error("Alat tidak ditemukan.");
    isi({ alat: a.kode, alasan: v.alasan, tujuan: v.tujuan, keterangan: v.keterangan }); r = await emas.usulkanPenghapusan(f);
  } else {
    const trilux = await import("@/app/imms/actions-trilux");
    if (aksi === "permintaan") { isi({ nama_0: v.namaAlat, jumlah_0: v.jumlah, ruangan: v.ruangan, uraian: v.uraian }); await trilux.ajukanPermintaanAlat(f); }
    else {
      isi({ permintaanId: v.laporanId, isi: v.isi }); await trilux.kirimPesanKeluhan(f);
      const wr = await prisma.permintaanKerja.findUnique({ where: { id: Number(v.laporanId) }, select: { nomor: true } });
      if (wr) akhir = `/imms/keluhan/${wr.nomor}`;
    }
  }
  if (r?.error) throw new Error(r.error);
  return akhir;
}

export type HasilDraf = { ok: true; href: string } | { ok: false; error: string; ulang: boolean };

/** Dijalankan hanya dari tombol Setuju pemilik draf. Hak akses dihitung ulang; satu draf berjalan paling banyak satu kali. */
export async function setujuiDraf(akses: AksesAllies, id: number, kiriman: Record<string, unknown>, kerjakan = jalankan): Promise<HasilDraf> {
  const d = akses.id ? await prisma.drafAllies.findFirst({ where: { id, penggunaId: akses.id } }) : null;
  if (!d) return { ok: false, error: "Draf tidak ditemukan.", ulang: false };
  if (d.status !== "Menunggu") return { ok: false, error: `Draf ini sudah ${d.status.toLowerCase()}.`, ulang: false };
  if (Date.now() - d.createdAt.getTime() > UMUR_DRAF) return { ok: false, error: "Draf sudah lebih dari 24 jam. Minta ALLIES menyiapkannya lagi.", ulang: false };
  const aksi = d.aksi as KodeDraf;
  if (!akses.aksi.includes(aksi)) return { ok: false, error: "Akun Anda tidak punya izin untuk aksi ini.", ulang: false };
  const cek = periksaIsian(JSON.parse(d.isian) as IsianDraf[], kiriman);
  if ("error" in cek) return { ok: false, error: cek.error, ulang: true };
  if (!(await prisma.drafAllies.updateMany({ where: { id: d.id, status: "Menunggu" }, data: { status: "Diproses", diputuskanPada: new Date() } })).count) return { ok: false, error: "Draf ini sedang diproses.", ulang: false };
  const tutup = (status: string, hasil: string) => prisma.drafAllies.update({ where: { id: d.id }, data: { status, hasil: hasil.slice(0, 500) } });
  let href: string;
  try { href = await kerjakan(akses, aksi, cek.nilai); } catch (e) {
    const t = tujuanAlih(e);
    if (t && !/^\/imms(\/login|\/ganti-sandi|\/?\?(ditolak|tertutup)=)/.test(t)) href = t;
    else if (t) { await tutup("Menunggu", "Sesi atau hak akses ditolak"); return { ok: false, error: "Sesi habis atau hak akses berubah. Masuk lagi, lalu coba sekali lagi.", ulang: true }; }
    else if (e instanceof Error && e.name === "Error") { await tutup("Menunggu", e.message); return { ok: false, error: e.message, ulang: true }; } // ditolak pemeriksaan EMAS sebelum menyimpan
    else { console.error("[allies] draf gagal:", aksi, e instanceof Error ? e.name : "galat"); await tutup("Gagal", "Kesalahan sistem"); return { ok: false, error: "Gagal di tengah proses. Periksa dulu di EMAS apakah datanya sudah tersimpan sebelum mencoba lagi.", ulang: false }; }
  }
  await tutup("Disetujui", href);
  await audit("ALLIES: draf disetujui", { email: akses.kunci, objek: `draf ${d.id}`, detail: JENIS_DRAF[aksi].judul });
  return { ok: true, href };
}

export async function batalkanDraf(akses: AksesAllies, id: number) {
  if (akses.id) await prisma.drafAllies.updateMany({ where: { id, penggunaId: akses.id, status: "Menunggu" }, data: { status: "Dibatalkan", diputuskanPada: new Date() } });
}
