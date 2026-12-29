import Link from "next/link";
import { sesiImms } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { bolehAksi } from "@/lib/role";
import { whereLingkup } from "@/lib/lingkup-alat";
import { fmtTgl } from "@/lib/imms";
import { ALASAN_HAPUS, daftarPenghapusan, TUJUAN_HAPUS } from "@/lib/penghapusan";
import { usulkanPenghapusan } from "@/app/imms/actions";
import { FormAksi } from "@/components/imms/form-aksi";
import { Kosong, Lencana, Tabel } from "@/components/imms/ui";

/** Usulan penghapusan alat untuk pengelola aset (naskah F01). Verifikasi & persetujuan ber-TTE tetap di STARS (HTM WHO 2025). */
export default async function Penghapusan({ searchParams }: { searchParams: Promise<{ alat?: string; ok?: string }> }) {
  const s = await sesiImms("Operator");
  const sp = await searchParams, baca = s.user.peran === "Dosen", bisa = !baca && (await bolehAksi(s.user.id, "buat"));
  const lk = await whereLingkup();
  const [daftar, alat, calon] = await Promise.all([
    daftarPenghapusan(),
    bisa ? prisma.alat.findMany({ where: { ...lk, aktif: true }, orderBy: { nama: "asc" }, select: { id: true, nama: true, kode: true } }) : [],
    prisma.alat.findMany({ where: { ...lk, aktif: true, OR: [{ kondisi: { in: ["Rusak Berat", "Afkir"] } }, { alasanTidakOperasi: "Rusak tidak dapat diperbaiki" }] }, orderBy: { nama: "asc" }, select: { id: true, nama: true, kode: true, kondisi: true, unitKerja: { select: { nama: true } } } }),
  ]);
  const proses = new Set(daftar.filter((h) => h.status !== "Ditolak").map((h) => h.alatId)), usul = calon.filter((a) => !proses.has(a.id));
  const teks = (a: { nama: string; kode: string }) => `${a.nama} — ${a.kode}`, dipilih = alat.find((a) => a.id === Number(sp.alat));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2"><p className="redup min-w-0 flex-1 text-[13px]">Alat yang rusak berat atau tidak layak diperbaiki diusulkan di sini untuk pengelola aset. Verifikasi dan persetujuannya dilakukan di STARS, menu HTM WHO 2025.</p>
        {!baca && <a className="kapsul" href="/api/imms/penghapusan">Unduh daftar usulan (XLSX)</a>}</div>
      {sp.ok && /^HPS-\d{4}-\d{4}$/.test(sp.ok) && <div className="kaca panel text-[13px]" role="status">Usulan <b>{sp.ok}</b> diajukan.</div>}
      {bisa && <section className="kaca panel" aria-label="Usulan baru"><h2>Usulan baru</h2>
        <FormAksi key={dipilih?.kode ?? sp.ok ?? "baru"} aksi={usulkanPenghapusan} sukses="Usulan penghapusan diajukan." className="grid gap-3 md:grid-cols-3">
          <div className="md:col-span-3"><label className="lbl" htmlFor="alat">Alat</label><input id="alat" name="alat" list="alat-hapus" required className="isian" defaultValue={dipilih ? teks(dipilih) : ""} placeholder="Ketik nama atau kode, lalu pilih" autoComplete="off" /><datalist id="alat-hapus">{alat.map((a) => <option key={a.id} value={teks(a)} />)}</datalist></div>
          <div><label className="lbl" htmlFor="alasan">Alasan</label><select id="alasan" name="alasan" required>{ALASAN_HAPUS.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div><label className="lbl" htmlFor="tujuan">Tujuan</label><select id="tujuan" name="tujuan" required>{TUJUAN_HAPUS.map((x) => <option key={x}>{x}</option>)}</select></div>
          <div className="flex items-end"><button className="kapsul utama w-full">Ajukan penghapusan</button></div>
          <div className="md:col-span-3"><label className="lbl" htmlFor="keterangan">Keterangan</label><input id="keterangan" name="keterangan" className="isian" placeholder="mis. hasil evaluasi teknis, nomor perintah kerja terakhir" /></div>
        </FormAksi></section>}
      {usul.length > 0 && <section aria-label="Layak diusulkan"><h2 className="mb-2 text-[15px] font-semibold">Layak diusulkan <span className="redup2 text-[12px] font-normal">{usul.length} alat rusak berat atau afkir</span></h2>
        <Tabel><thead><tr><th>Alat</th><th>Unit kerja</th><th>Kondisi</th>{bisa && <th><span className="sr-only">Tindakan</span></th>}</tr></thead>
          <tbody>{usul.slice(0, 100).map((a) => <tr key={a.id}><td><Link className="tautan" href={`/imms/inventaris/${encodeURIComponent(a.kode)}`}>{a.nama}</Link><div className="redup2 text-[11px]">{a.kode}</div></td><td className="redup">{a.unitKerja.nama}</td><td><Lencana t={a.kondisi} /></td>{bisa && <td><Link className="kapsul !h-7" href={`/imms/penghapusan?alat=${a.id}`}>Usulkan</Link></td>}</tr>)}</tbody></Tabel></section>}
      <section aria-label="Daftar usulan"><h2 className="mb-2 text-[15px] font-semibold">Daftar usulan</h2>
        {daftar.length === 0 ? <div className="kaca panel"><Kosong>Belum ada usulan penghapusan.</Kosong></div> : (
          <Tabel><thead><tr><th>Nomor</th><th>Tanggal</th><th>Alat</th><th>Unit kerja</th><th>Alasan</th><th>Tujuan</th><th>Status</th><th>Berkas</th></tr></thead>
            <tbody>{daftar.map((h) => <tr key={h.nomor}><td className="whitespace-nowrap">{h.nomor}</td><td className="redup whitespace-nowrap">{fmtTgl(h.createdAt)}</td><td>{h.alat ? <Link className="tautan" href={`/imms/inventaris/${encodeURIComponent(h.alat.kode)}`}>{h.alat.nama}</Link> : "—"}{h.alat && <div className="redup2 text-[11px]">{h.alat.kode}</div>}{h.keterangan && <div className="redup2 text-[11px]">{h.keterangan}</div>}</td><td className="redup">{h.alat?.unitKerja.nama}</td><td>{h.alasan}</td><td>{h.tujuan}</td><td><Lencana t={h.status} nada={h.status === "Diverifikasi" ? "biru" : undefined} /></td><td>{baca ? "—" : <a className="tautan" href={`/api/admin/htm/penghapusan/${h.nomor}`} target="_blank" rel="noopener">Berita acara</a>}</td></tr>)}</tbody></Tabel>
        )}</section>
    </div>
  );
}
