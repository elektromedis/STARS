import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { sesiImms } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { bolehAksi } from "@/lib/role";
import { cukup } from "@/lib/peran";
import { whereLingkup } from "@/lib/lingkup-alat";
import { fmtTgl } from "@/lib/imms";
import { bacaDaftarFoto, MAKS_FOTO_PROMOTIF } from "@/lib/promotif";
import { hapusPromotif } from "@/app/imms/actions-promotif";
import { FormAksi } from "@/components/imms/form-aksi";
import { Cari, Hal, Kosong, Tabel } from "@/components/imms/ui";
import { FormPromotif } from "./form-promotif";

const PER = 30;

export default async function Promotif({ searchParams }: { searchParams: Promise<{ q?: string; ruangan?: string; alat?: string; tampil?: string; hal?: string; ok?: string }> }) {
  const s = await sesiImms();
  const sp = await searchParams, q = (sp.q ?? "").trim(), hal = Math.max(1, Number(sp.hal) || 1), alatId = Number(sp.alat) || null, perRuangan = sp.tampil === "ruangan";
  const unitTerkunci = s.user.peran === "Viewer" ? s.user.unitKerjaId ?? null : null;
  const mencatat = cukup(s.user.peran, "Operator") && s.user.peran !== "Dosen" && (await bolehAksi(s.user.id, "buat"));
  const where: Prisma.KegiatanPromotifWhereInput = { AND: [
    unitTerkunci ? { alat: { unitKerjaId: unitTerkunci } } : {},
    alatId ? { alatId } : {}, sp.ruangan ? { alat: { ruanganId: Number(sp.ruangan) || -1 } } : {},
    q ? { OR: [{ namaAlat: { contains: q } }, { materi: { contains: q } }, { pemateri: { contains: q } }, { alat: { kode: { contains: q } } }] } : {},
  ] };
  const [total, daftar, ruangan, alat, terpilih, semua] = await Promise.all([
    prisma.kegiatanPromotif.count({ where }),
    prisma.kegiatanPromotif.findMany({ where, orderBy: [{ tanggal: "desc" }, { id: "desc" }], skip: (hal - 1) * PER, take: PER, include: { alat: { select: { kode: true, nama: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } } } } }),
    prisma.ruangan.findMany({ where: { alat: { some: { pelatihan: { some: {} } } }, ...(unitTerkunci ? { unitKerjaId: unitTerkunci } : {}) }, orderBy: { nama: "asc" }, select: { id: true, nama: true } }),
    mencatat ? prisma.alat.findMany({ where: { ...(await whereLingkup()), aktif: true }, orderBy: { nama: "asc" }, select: { nama: true, kode: true } }) : [],
    alatId ? prisma.alat.findUnique({ where: { id: alatId }, select: { nama: true, kode: true } }) : null,
    perRuangan ? prisma.kegiatanPromotif.findMany({ where, orderBy: { tanggal: "desc" }, select: { tanggal: true, peserta: true, alatId: true, unit: true, alat: { select: { unitKerja: { select: { nama: true } }, ruangan: { select: { id: true, nama: true } } } } } }) : [],
  ]);
  const rekap = new Map<string, { id: number | null; unit: string; kegiatan: number; peserta: number; alat: Set<number>; terakhir: Date }>();
  for (const x of semua) {
    const nama = x.alat?.ruangan?.nama ?? "Tanpa ruangan", unit = x.alat?.unitKerja.nama ?? x.unit ?? "—", k = `${unit}|${nama}`;
    const r = rekap.get(k) ?? { id: x.alat?.ruangan?.id ?? null, unit, kegiatan: 0, peserta: 0, alat: new Set<number>(), terakhir: x.tanggal };
    r.kegiatan++; r.peserta += x.peserta; if (x.alatId) r.alat.add(x.alatId); rekap.set(k, r);
  }
  const hariIni = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  const dasar = `/imms/promotif?${new URLSearchParams(Object.entries({ q, ruangan: sp.ruangan ?? "", alat: sp.alat ?? "" }).filter(([, v]) => v))}`;
  return (
    <div className="space-y-4">
      <p className="redup text-[13px]">Pemeliharaan promotif adalah pelatihan cara memakai dan merawat alat untuk pengguna ruangan (Permenkes 15/2023 Pasal 3). Riwayatnya tersimpan per alat dan per ruangan.</p>
      {sp.ok && <div className="kaca panel text-[13px]" role="status">Kegiatan tersimpan.</div>}
      {mencatat && <details className="kaca panel" open={Boolean(terpilih)}><summary className="cursor-pointer text-[15px] font-semibold">Catat kegiatan pelatihan</summary><div className="mt-3">
        <FormPromotif key={terpilih?.kode ?? sp.ok ?? "baru"} alat={alat.map((a) => `${a.nama} — ${a.kode}`)} terpilih={terpilih ? `${terpilih.nama} — ${terpilih.kode}` : ""} hariIni={hariIni} maksFoto={MAKS_FOTO_PROMOTIF} /></div></details>}
      <div className="flex flex-wrap gap-2 text-[13px]">
        <Link href="/imms/promotif" className={`kapsul ${perRuangan ? "" : "utama"}`}>Per kegiatan</Link><Link href="/imms/promotif?tampil=ruangan" className={`kapsul ${perRuangan ? "utama" : ""}`}>Per ruangan</Link>
        {terpilih && <span className="lencana">Alat: {terpilih.nama} ({terpilih.kode}) <Link href="/imms/promotif" className="ml-1 font-bold" aria-label="Hapus saringan alat">×</Link></span>}
      </div>
      {perRuangan ? (rekap.size === 0 ? <div className="kaca panel"><Kosong>Belum ada kegiatan pelatihan.</Kosong></div> : (
        <Tabel><thead><tr><th>Ruangan</th><th>Unit kerja</th><th>Kegiatan</th><th>Peserta</th><th>Alat dilatihkan</th><th>Terakhir</th></tr></thead>
          <tbody>{[...rekap].sort((a, b) => a[0].localeCompare(b[0])).map(([k, r]) => <tr key={k}><td>{r.id ? <Link className="tautan" href={`/imms/promotif?ruangan=${r.id}`}>{k.split("|")[1]}</Link> : k.split("|")[1]}</td><td className="redup">{r.unit}</td><td>{r.kegiatan}</td><td>{r.peserta}</td><td>{r.alat.size}</td><td className="redup">{fmtTgl(r.terakhir)}</td></tr>)}</tbody></Tabel>
      )) : (<>
        <Cari q={q} placeholder="Cari alat, materi, pemateri…">
          {alatId && <input type="hidden" name="alat" value={alatId} />}
          <select name="ruangan" defaultValue={sp.ruangan ?? ""} className="!w-auto" aria-label="Ruangan"><option value="">Semua ruangan</option>{ruangan.map((r) => <option key={r.id} value={r.id}>{r.nama}</option>)}</select>
        </Cari>
        {daftar.length === 0 ? <div className="kaca panel"><Kosong>Belum ada kegiatan pelatihan{q || alatId || sp.ruangan ? " pada saringan ini" : ""}.</Kosong></div> : (
          <Tabel><thead><tr><th>Tanggal</th><th>Alat</th><th>Ruangan</th><th>Materi</th><th>Pemateri</th><th>Peserta</th><th>Foto</th><th className="cetak-sembunyi"><span className="sr-only">Tindakan</span></th></tr></thead>
            <tbody>{daftar.map((p) => { const foto = bacaDaftarFoto(p.foto); return (
              <tr key={p.id}>
                <td className="whitespace-nowrap">{fmtTgl(p.tanggal)}</td>
                <td>{p.alat ? <Link className="tautan" href={`/imms/inventaris/${encodeURIComponent(p.alat.kode)}#pelatihan`}>{p.alat.nama}</Link> : p.namaAlat}</td>
                <td className="redup">{p.alat?.ruangan?.nama ?? p.alat?.unitKerja.nama ?? p.unit ?? "—"}</td>
                <td>{p.materi}{p.catatan && <div className="redup2 text-[11px]">{p.catatan}</div>}</td><td>{p.pemateri}</td>
                <td>{p.daftarPeserta && s.user.peran !== "Tamu" ? <details><summary className="tautan cursor-pointer">{p.peserta} orang</summary><ol className="mt-1 list-decimal pl-5 text-[12px]">{p.daftarPeserta.split("\n").map((n, i) => <li key={i}>{n}</li>)}</ol></details> : `${p.peserta} orang`}</td>
                <td><div className="flex flex-wrap gap-1">{foto.map((f, i) => (
                  <a key={f} href={`/api/imms/promotif/${f}`} target="_blank" rel="noopener">
                    {/* eslint-disable-next-line @next/next/no-img-element -- foto dari API sendiri */}
                    <img src={`/api/imms/promotif/${f}`} alt={`Foto kegiatan ${i + 1}`} loading="lazy" className="h-12 w-16 rounded-md object-cover" /></a>))}{!foto.length && "—"}</div></td>
                <td className="cetak-sembunyi">{mencatat && (cukup(s.user.peran, "Admin") || p.dicatatOleh === s.user.nama) && <FormAksi aksi={hapusPromotif} sukses="Catatan pelatihan dihapus." konfirmasi={`Hapus catatan pelatihan "${p.materi}"? Tindakan ini tidak bisa dibatalkan.`}><input type="hidden" name="id" value={p.id} /><button className="kapsul bahaya !h-7">Hapus</button></FormAksi>}</td>
              </tr>); })}</tbody></Tabel>
        )}
        <Hal hal={hal} total={total} per={PER} dasar={dasar} />
      </>)}
    </div>
  );
}
