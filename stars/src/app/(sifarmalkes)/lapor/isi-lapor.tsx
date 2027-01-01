import { Wrench } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { KUNCI, bacaPengaturan } from "@/lib/pengaturan";
import { LaporForm } from "./lapor-form";
import { LaporSatu } from "./lapor-satu";
import type { AlatQr, SaranLokasi } from "./pakai-lapor";
import { PanduanLapor } from "./panduan-lapor";
import { bacaCms } from "@/lib/emas-cms-server";
import { atau, TEKS_BAWAAN, urlMedia } from "@/lib/emas-cms";
import { akunBilah } from "@/lib/emas-bilah-server";
import { InfoTanpaAkun } from "./tanpa-akun";

export type SpLapor = { alat?: string; aspak?: string };

const pilih = { id: true, kode: true, nama: true, merek: true, nomorSeri: true, foto: true, unitKerjaId: true, lokasi: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } } as const;
type AlatDb = { id: number; kode: string; nama: string; merek: string | null; nomorSeri: string | null; foto: string | null; unitKerjaId: number; lokasi: string | null; unitKerja: { nama: string }; ruangan: { nama: string } | null };
const keQr = (a: AlatDb): AlatQr => ({
  id: a.id, kode: a.kode, nama: a.merek ? `${a.nama} (${a.merek})` : a.nama, nomorSeri: a.nomorSeri, foto: a.foto,
  unitKerjaId: a.unitKerjaId, unit: a.unitKerja.nama, lokasi: a.ruangan?.nama ?? a.lokasi,
});

/**
 * Isian otomatis dari scan QR:
 *  ?alat=<kode>  → QR/teks berisi kode inventaris, no seri, atau no urut aset alat STARS.
 *  ?aspak=<kode> → QR lama Trilux (JSON "codenom" = kode jenis alat ASPAK); bisa cocok ke beberapa alat sejenis.
 */
async function cariAlatQr(sp: SpLapor): Promise<{ kandidat: AlatQr[]; pesan: string | null }> {
  const kode = sp.alat?.trim().slice(0, 120);
  if (kode) {
    const a = await prisma.alat.findFirst({ where: { aktif: true, OR: [{ kode }, { nomorSeri: kode }, { noUrutAset: kode }] }, select: pilih });
    return a ? { kandidat: [keQr(a)], pesan: `Alat dari QR: ${a.nama}. Data alat sudah terisi — lengkapi keluhannya.` }
      : { kandidat: [], pesan: `QR berisi "${kode}", tetapi tidak cocok dengan alat terdaftar. Silakan isi formulir secara manual.` };
  }
  const aspak = sp.aspak?.trim().slice(0, 40);
  if (aspak) {
    const daftar = await prisma.alat.findMany({ where: { aktif: true, kodeAspak: aspak }, select: pilih, orderBy: [{ unitKerja: { urut: "asc" } }, { nama: "asc" }], take: 100 });
    if (daftar.length === 0) return { kandidat: [], pesan: `QR Trilux (kode alat ${aspak}) belum cocok dengan daftar alat. Silakan isi formulir secara manual.` };
    return { kandidat: daftar.map(keQr), pesan: daftar.length === 1 ? `Alat dari QR Trilux: ${daftar[0].nama}. Data alat sudah terisi.` : `QR Trilux menunjuk jenis alat ${daftar[0].nama} — ada ${daftar.length} unit terdaftar, pilih yang dimaksud.` };
  }
  return { kandidat: [], pesan: null };
}

/** Saran "Rincian lokasi": nama ruangan + teks lokasi/pelayanan dari data alat, per unit kerja. */
async function saranLokasi(): Promise<SaranLokasi[]> {
  const [ruangan, alat] = await Promise.all([
    prisma.ruangan.findMany({ where: { aktif: true }, select: { nama: true, gedung: true, unitKerjaId: true }, orderBy: { nama: "asc" } }),
    prisma.alat.findMany({ where: { aktif: true, OR: [{ lokasi: { not: null } }, { pelayanan: { not: null } }] }, select: { lokasi: true, pelayanan: true, unitKerjaId: true }, take: 20000 }),
  ]);
  const hasil = new Map<string, SaranLokasi>();
  const tambah = (teks: string | null, unitKerjaId: number, gedung?: string | null) => {
    const t = teks?.replace(/\s+/g, " ").trim();
    if (!t || t.length < 2 || t === "-") return;
    const k = `${unitKerjaId}|${t.toLowerCase()}`;
    if (!hasil.has(k)) hasil.set(k, { teks: t, unitKerjaId, gedung: gedung ?? null });
  };
  for (const r of ruangan) tambah(r.nama, r.unitKerjaId, r.gedung);
  for (const a of alat) { tambah(a.lokasi, a.unitKerjaId); tambah(a.pelayanan, a.unitKerjaId); }
  return [...hasil.values()].slice(0, 3000);
}

/**
 * Isi halaman Lapor Kerusakan untuk dua aplikasi. `emas` = satu halaman tiga bagian, panduan 15 detik (/imms/lapor);
 * tanpa itu = formulir bertahap STARS, panduan 30 detik (/lapor). Data yang disimpan sama.
 */
export async function IsiHalamanLapor({ searchParams, emas = false }: { searchParams: Promise<SpLapor>; emas?: boolean }) {
  const [units, lokasi, qr, akun] = await Promise.all([
    prisma.unitKerja.findMany({ where: { NOT: { nama: "TIDAK ADA" } }, orderBy: { urut: "asc" }, select: { id: true, nama: true } }),
    saranLokasi(),
    searchParams.then(cariAlatQr),
    emas ? akunBilah() : null,
  ]);
  const cl = (await bacaCms()).lapor, judul = atau(cl.judul, TEKS_BAWAAN.lapor.judul), deskripsi = atau(cl.deskripsi, TEKS_BAWAAN.lapor.deskripsi);
  const tanpaAkun = emas && !akun;
  const Formulir = emas ? LaporSatu : LaporForm;
  return (
    <div className="mx-auto max-w-3xl">
      {emas ? (
        <section className="ls-hero">
          <span className="ls-cahaya" aria-hidden><i /><i /><i /></span><span className="ls-tepi" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element -- berkas statis kecil */}
          <img src="/logo-rsud-bening.png" className="ls-logo" alt="RSUD Cipayung, Rumah Sehat untuk Jakarta" width={896} height={232} />
          <h1>{judul}</h1><p>{deskripsi}</p>
        </section>
      ) : (
        <section className="mb-6 flex items-start gap-4 rounded-2xl bg-gradient-to-br from-navy-800 to-teal-800 p-6 text-white shadow-card">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/15"><Wrench className="size-6" aria-hidden /></div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-100">RSUD Cipayung</p>
            <h1 className="text-2xl font-bold">{judul}</h1>
            <p className="mt-1 text-sm text-navy-100">{deskripsi}</p>
          </div>
        </section>
      )}
      <PanduanLapor detik={emas ? 15 : 30} judul={cl.judulPanduan} langkah={cl.langkah.map((l) => ({ judul: l.judul, rinci: l.rinci, media: l.media ? { src: urlMedia(l.media), jenis: /\.(mp4|webm)$/i.test(l.media) ? "video" as const : "foto" as const } : undefined }))} />
      {tanpaAkun && <InfoTanpaAkun />}
      <Formulir tanpaAkun={tanpaAkun} waAdmin={await bacaPengaturan(KUNCI.waAdminLapor)} units={units} lokasi={lokasi} kandidat={qr.kandidat} pesanQr={qr.pesan} />
    </div>
  );
}
