import { sesiImms } from "@/lib/imms-sesi";
import { whereLingkup, whereViaAlatOpsional } from "@/lib/lingkup-alat";
import Link from "next/link";
import { namaPelapor } from "@/lib/pelapor";
import { prisma } from "@/lib/prisma";
import { LAPORAN_BATAL, statusLaporan } from "@/lib/perintah-batal";
import { auth } from "@/auth";
import { cukup } from "@/lib/peran";
import { fmtTgl, PRIORITAS_WHO } from "@/lib/imms";
import { hapusKeluhan, terimaKeluhan, tolakKeluhan } from "@/app/imms/actions";
import { FormKeluhan, type AlatPilihan } from "@/components/imms/form-keluhan";
import { HapusKonfirmasi } from "@/components/imms/hapus-konfirmasi";
import { Kosong, Lencana, Tabel } from "@/components/imms/ui";
import { FormAksi } from "@/components/imms/form-aksi";

export default async function Keluhan({ searchParams }: { searchParams: Promise<{ alat?: string; s?: string; dibuat?: string }> }) {
  await sesiImms();
  const [lk, viaAlat] = await Promise.all([whereLingkup(), whereViaAlatOpsional()]);
  const sp = await searchParams; const s = await auth();
  const teknisi = cukup(s?.user.peran, "Operator"), admin = cukup(s?.user.peran, "Admin");
  const unit = s?.user.peran === "Viewer" ? s.user.unitKerjaId : null;
  const st = sp.s ?? "baru";
  const [alat, wr, units, ruangan] = await Promise.all([
    prisma.alat.findMany({ where: { ...lk, aktif: true, ...(unit ? { unitKerjaId: unit } : {}) }, orderBy: { nama: "asc" }, select: { id: true, nama: true, kode: true, merek: true, nomorSeri: true, lokasi: true, unitKerjaId: true, unitKerja: { select: { nama: true } }, ruangan: { select: { nama: true } } }, take: 3000 }),
    prisma.permintaanKerja.findMany({
      where: { ...(unit ? { unitKerjaId: unit } : {}), AND: [viaAlat, st === "baru" ? { status: { in: ["Baru", "Ditinjau"] }, NOT: LAPORAN_BATAL } : st === "proses" ? { status: "Diproses", NOT: LAPORAN_BATAL } : { OR: [{ status: { in: ["Selesai", "Ditolak"] } }, LAPORAN_BATAL] }] },
      orderBy: { createdAt: "desc" }, take: 300, include: { perintah: { select: { nomor: true, status: true } }, unitKerja: { select: { nama: true } }, _count: { select: { lampiran: true } } },
    }),
    prisma.unitKerja.findMany({ where: unit ? { id: unit } : {}, orderBy: { urut: "asc" }, select: { id: true, nama: true } }),
    prisma.ruangan.findMany({ where: unit ? { unitKerjaId: unit } : {}, orderBy: { nama: "asc" }, select: { nama: true, unitKerjaId: true } }),
  ]);
  const pilihan: AlatPilihan[] = alat.map((a) => ({ id: a.id, nama: a.nama, kode: a.kode, merek: a.merek, nomorSeri: a.nomorSeri, unitKerjaId: a.unitKerjaId, unit: a.unitKerja.nama, lokasi: a.ruangan?.nama ?? a.lokasi }));
  const alatAwal = sp.alat ? Number(sp.alat) || null : null;
  return (
    <div className="grid gap-4 xl:grid-cols-[360px_1fr]">
      <section className="kaca panel h-fit" aria-label="Laporan keluhan baru">
        <h2>Laporan keluhan baru</h2>
        {sp.dibuat && <p className="mb-2 text-[13px]" role="status" style={{ color: "var(--hijau)" }}>✓ Laporan {sp.dibuat} terkirim ke unit elektromedis.</p>}
        <FormKeluhan alat={pilihan} units={units} lokasi={ruangan.map((r) => ({ teks: r.nama, unitKerjaId: r.unitKerjaId }))} unitTetap={unit ?? null}
          namaPelapor={s?.user.nama ?? ""} kontakPelapor={s?.user.email ?? ""} alatAwal={alatAwal} />
      </section>
      <section className="space-y-3" aria-label="Daftar keluhan">
        <div className="flex gap-2">{[["baru", "Menunggu"], ["proses", "Diproses"], ["tutup", "Selesai / ditolak / batal"]].map(([v, l]) => <Link key={v} href={`/imms/keluhan?s=${v}`} className={`kapsul ${st === v ? "utama" : ""}`}>{l}</Link>)}</div>
        {wr.length === 0 ? <div className="kaca panel"><Kosong>Tidak ada laporan.</Kosong></div> : (
          <Tabel><thead><tr><th>Nomor</th><th>Alat & keluhan</th><th>Prioritas</th><th>Status</th><th>Tanggal</th>{teknisi && st === "baru" && <th>Tindakan</th>}{admin && <th><span className="sr-only">Hapus</span></th>}</tr></thead>
            <tbody>{wr.map((w) => (
              <tr key={w.id}>
                <td className="whitespace-nowrap font-medium"><Link className="tautan" href={`/imms/keluhan/${w.nomor}`}>{w.nomor}</Link>{w.perintah && <div><Link className="tautan text-[12px]" href={`/imms/perbaikan/${w.perintah.nomor}`}>{w.perintah.nomor}</Link></div>}</td>
                <td><b>{w.namaAlat}</b> <span className="redup2 text-[11px]">{w.unitKerja?.nama}</span><div className="redup line-clamp-2 max-w-[420px]">{w.keluhan}</div><div className="redup2 text-[11px]">Pelapor: {namaPelapor(w)}{(w.foto || w.video || w._count.lampiran > 0) && <> · {(w.foto ? 1 : 0) + (w.video ? 1 : 0) + w._count.lampiran} bukti</>}</div></td>
                <td><Lencana t={PRIORITAS_WHO[w.prioritas]?.label ?? w.prioritas} nada={w.prioritas === "Darurat" ? "merah" : w.prioritas === "Tinggi" ? "kuning" : "biru"} /></td>
                <td><Lencana t={statusLaporan(w)} /></td><td className="redup whitespace-nowrap">{fmtTgl(w.createdAt)}</td>
                {teknisi && st === "baru" && (
                  <td><div className="flex flex-col gap-1.5">
                    <FormAksi aksi={terimaKeluhan} sukses="Laporan diterima. Perintah kerja dibuat." className="flex gap-1"><input type="hidden" name="id" value={w.id} />
                      <select name="prioritas" defaultValue={w.prioritas} aria-label="Tetapkan prioritas" className="!w-auto !py-1 text-[12px]">{Object.entries(PRIORITAS_WHO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
                      <button className="kapsul utama">Terima</button></FormAksi>
                    <FormAksi aksi={tolakKeluhan} sukses="Laporan ditolak." className="flex gap-1"><input type="hidden" name="id" value={w.id} /><input name="alasan" placeholder="Alasan tolak" className="isian !py-1 text-[12px]" aria-label="Alasan tolak" /><button className="kapsul bahaya">Tolak</button></FormAksi>
                  </div></td>
                )}
                {admin && <td>{w.perintah?.status !== "Selesai" && <HapusKonfirmasi aksi={hapusKeluhan} id={w.id} pesan={`Hapus laporan ${w.nomor}?${w.perintah ? ` Perintah kerja ${w.perintah.nomor} ikut dihapus.` : ""}\n\nTindakan ini tidak bisa dibatalkan.`} />}</td>}
              </tr>
            ))}</tbody></Tabel>
        )}
      </section>
    </div>
  );
}
