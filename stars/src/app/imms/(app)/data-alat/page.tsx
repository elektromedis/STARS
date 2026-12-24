import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { sesiImms } from "@/lib/imms-sesi";
import { whereLingkup } from "@/lib/lingkup-alat";
import { FormAlatEmas } from "@/components/imms/form-alat";
import { FotoAlat } from "@/app/alat/foto-alat";
import { DokumenAlatPanel, type DokumenRingkas } from "@/app/alat/dokumen-alat-panel";
import { Cari, Lencana, Tabel } from "@/components/imms/ui";

export const metadata = { title: "Kelola Data Alat" };

/** CMS input data alat. Menulis ke tabel Alat yang sama dengan STARS, jadi perubahan langsung tampil di kedua aplikasi. */
export default async function DataAlat({ searchParams }: { searchParams: Promise<{ kode?: string; q?: string; baru?: string }> }) {
  await sesiImms("Operator");
  const lk = await whereLingkup();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const [a, unit, ruangan, daftar] = await Promise.all([
    sp.kode ? prisma.alat.findUnique({ where: { kode: sp.kode }, include: { unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } }, _count: { select: { permintaan: true, perintah: true } }, dokumen: { orderBy: { createdAt: "desc" } }, kalibrasi: { where: { berkas: { not: null } }, orderBy: [{ tanggal: "desc" }, { id: "desc" }], take: 1 } } }) : null,
    prisma.unitKerja.findMany({ orderBy: { urut: "asc" }, select: { id: true, nama: true } }),
    prisma.ruangan.findMany({ orderBy: { nama: "asc" }, select: { id: true, nama: true, gedung: true, unitKerjaId: true, unitKerja: { select: { nama: true } } } }),
    prisma.alat.findMany({
      where: { ...lk, ...(q ? { OR: [{ nama: { contains: q } }, { kode: { contains: q } }, { nomorSeri: { contains: q } }] } : {}) },
      orderBy: { updatedAt: "desc" }, take: 30, select: { kode: true, nama: true, merek: true, kondisi: true, aktif: true, unitKerja: { select: { nama: true } } },
    }),
  ]);
  const dokumen: DokumenRingkas[] = (a?.dokumen ?? []).map((d) => ({
    id: d.id, jenis: d.jenis, namaBerkas: d.namaBerkas, berkas: d.berkas, ukuran: d.ukuran, nomor: d.nomor, tanggal: d.tanggal?.toISOString() ?? null,
    keterangan: d.keterangan, createdAt: d.createdAt.toISOString(),
  }));
  const [sejenis, dipakaiBersama] = a ? await Promise.all([
    prisma.alat.count({ where: { aktif: true, nama: a.nama, merek: a.merek, model: a.model, NOT: { id: a.id } } }),
    dokumen.length ? prisma.dokumenAlat.groupBy({ by: ["berkas"], where: { berkas: { in: [...new Set(dokumen.map((d) => d.berkas))] } }, _count: { _all: true } }).then((g) => Object.fromEntries(g.map((x) => [x.berkas, x._count._all]))) : {},
  ]) : [0, {}];
  const sertifikat = a?.kalibrasi[0] ?? null;
  return (
    <div className="space-y-5">
      <section className="kaca panel">
        <div className="mb-3 flex items-center gap-2">
          <h2 className="!mb-0">{a ? `Ubah alat ${a.kode}` : "Tambah alat baru"}</h2>
          <span className="ml-auto" />{a && <Link href="/imms/data-alat" className="kapsul">+ Alat baru</Link>}
          <Link href="/imms/data-alat/impor" className="kapsul">Impor Excel/CSV</Link>
        </div>
        <p className="redup mb-3 text-[12px]">Isian tersimpan di basis data alat bersama, jadi langsung tampil di semua menu.</p>
        <FormAlatEmas key={a?.id ?? "baru"} a={a ?? undefined} units={unit} ruangan={ruangan} />
      </section>
      {a ? (
        <section className="form-alat-emas grid gap-4 lg:grid-cols-[300px_1fr]" aria-label="Foto dan dokumen alat">
          <FotoAlat id={a.id} foto={a.foto} nama={a.nama} bolehKelola />
          <DokumenAlatPanel alat={{ id: a.id, kode: a.kode, nama: a.nama, tipe: [a.merek, a.model].filter(Boolean).join(" ") }} dokumen={dokumen}
            sertifikat={sertifikat ? { id: sertifikat.id, namaBerkas: sertifikat.namaBerkas ?? "Sertifikat", tanggal: sertifikat.tanggal.toISOString(), jenis: sertifikat.jenis } : null}
            masuk bolehKelola diEmas sejenis={sejenis} dipakaiBersama={dipakaiBersama} />
        </section>
      ) : <p className="redup text-[12px]">Foto dan dokumen alat (BA penerimaan, AKD/AKL, manual, garansi, dll.) bisa diunggah setelah alat disimpan.</p>}
      <section className="kaca panel">
        <h2>Data alat (30 terakhir diubah)</h2>
        <Cari q={q} placeholder="Cari nama, kode, nomor seri…" />
        <Tabel>
          <thead><tr><th>Kode</th><th>Nama</th><th>Merek</th><th>Unit</th><th>Kondisi</th><th /></tr></thead>
          <tbody>{daftar.map((d) => (
            <tr key={d.kode}>
              <td><Link className="tautan" href={`/imms/inventaris/${encodeURIComponent(d.kode)}`}>{d.kode}</Link></td>
              <td>{d.nama}{!d.aktif && <> <Lencana t="nonaktif" /></>}</td><td>{d.merek ?? "—"}</td><td>{d.unitKerja.nama}</td>
              <td><Lencana t={d.kondisi} nada={d.kondisi === "Baik" ? "hijau" : d.kondisi === "Afkir" ? undefined : "merah"} /></td>
              <td><Link className="tautan" href={`/imms/data-alat?kode=${encodeURIComponent(d.kode)}`}>Ubah</Link></td>
            </tr>
          ))}</tbody>
        </Tabel>
      </section>
    </div>
  );
}
