import Link from "next/link";
import { sesiImms } from "@/lib/imms-sesi";
import { prisma } from "@/lib/prisma";
import { fmtDurasiJam, fmtMenit, fmtRp, fmtTgl, TARGET_TANGGAP_MENIT } from "@/lib/imms";
import { dataLaporan } from "@/lib/imms-laporan";
import { Kartu, Kosong, Lencana, Tabel } from "@/components/imms/ui";
import { TombolCetak } from "@/components/imms/cetak";
import { RumusIndikator } from "@/components/imms/rumus";

export default async function Laporan({ searchParams }: { searchParams: Promise<{ p?: string; unit?: string }> }) {
  await sesiImms("Operator");
  const sp = await searchParams;
  const [d, unit] = await Promise.all([dataLaporan(sp.p, Number(sp.unit) || null), prisma.unitKerja.findMany({ orderBy: { urut: "asc" }, select: { id: true, nama: true } })]);
  const { k, pr } = d, kini = new Date().getFullYear();
  const tahun = [...new Set([kini, kini - 1, kini - 2, pr.tahun])].sort((a, b) => b - a);
  const unduh = (f: string) => `/api/imms/laporan?p=${pr.kode}${d.unit ? `&unit=${d.unit.id}` : ""}&format=${f}`;
  const tertunda = d.wo.filter((w) => w.status !== "Selesai");
  return (
    <div className="space-y-4">
      <form className="cetak-sembunyi flex flex-wrap items-end gap-2">
        <div><label className="lbl" htmlFor="p">Periode</label>
          <select id="p" name="p" defaultValue={pr.kode} className="!w-auto">
            {tahun.flatMap((y) => [<option key={y} value={y}>Rekap tahun {y}</option>, ...Array.from({ length: 12 }, (_, i) => <option key={`${y}-${i}`} value={`${y}-${String(i + 1).padStart(2, "0")}`}>{new Intl.DateTimeFormat("id-ID", { month: "long" }).format(new Date(y, i, 1))} {y}</option>)])}
          </select></div>
        <div><label className="lbl" htmlFor="unit">Unit kerja</label>
          <select id="unit" name="unit" defaultValue={d.unit?.id ?? ""} className="!w-auto"><option value="">Semua unit</option>{unit.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select></div>
        <button className="kapsul">Tampilkan</button>
        <a className="kapsul" href={unduh("xlsx")}>Unduh XLSX</a>
        <a className="kapsul" href={unduh("pdf")} target="_blank" rel="noopener">Unduh PDF</a>
        <TombolCetak label="Cetak halaman" />
        <Link className="kapsul" href="/imms/kir">Kartu inventaris ruangan ›</Link>
      </form>
      <h2 className="text-lg font-bold">Laporan {pr.tahunan ? "tahunan" : "bulanan"} pelayanan elektromedik, {pr.label}{d.unit ? ` · ${d.unit.nama}` : ""}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kartu judul="Laporan kerusakan" nilai={k.laporan} ket={k.laporanDitolak ? `${k.laporanDitolak} ditolak` : "masuk pada periode ini"} />
        <Kartu judul="Perintah kerja selesai / tertunda" nilai={`${k.woSelesai} / ${k.woTertunda}`} ket={`perbaikan ${k.korektifSelesai}/${k.korektif} · terencana & inspeksi ${k.terencanaSelesai}/${k.terencana}${k.tunggakan ? ` · ${k.tunggakan} tertunda dari periode sebelumnya` : ""}`} />
        <Kartu judul="Kepatuhan PM" nilai={k.kepatuhanPm == null ? "—" : `${k.kepatuhanPm}%`} ket={`${k.patuh.jatuh ? `${k.patuh.tepat} dari ${k.patuh.jatuh} yang jatuh tempo` : "belum ada yang jatuh tempo"}${k.tanpaTempo ? ` · ${k.tanpaTempo} selesai tanpa tanggal jatuh tempo` : ""}`} />
        <Kartu judul={`Waktu tanggap ≤ ${TARGET_TANGGAP_MENIT} menit`} nilai={k.tanggap.persen == null ? "—" : `${k.tanggap.persen}%`} ket={k.tanggap.dinilai ? `${k.tanggap.cepat} dari ${k.tanggap.dinilai} laporan · rata-rata ${fmtMenit(k.tanggap.rataMenit)}` : "belum ada laporan"} />
        <Kartu judul="Downtime" nilai={fmtDurasiJam(k.downtime)} ket={`${k.perAlat.length} alat`} />
        <Kartu judul="MTTR" nilai={fmtDurasiJam(k.mttr)} ket={k.mtbf ? `MTBF ±${fmtDurasiJam(k.mtbf)}` : "MTBF belum cukup data"} />
        <Kartu judul="Selesai tepat waktu" nilai={k.tepatWaktu == null ? "—" : `${k.tepatWaktu}%`} ket={k.rincian.tepatDinilai ? `${k.rincian.tepat} dari ${k.rincian.tepatDinilai} perbaikan, batas 2 / 7 / 30 / 90 hari` : "belum ada yang dinilai"} />
        <Kartu judul="Biaya" nilai={fmtRp(k.biaya)} />
      </div>
      <section className="cetak-sembunyi" aria-label="Cara menghitung" id="rumus">
        <h2 className="mb-2 text-[15px] font-semibold">Cara menghitung angka ini</h2>
        <RumusIndikator k={k} label={pr.label} />
      </section>
      <section aria-label="Rekap per unit kerja">
        <h2 className="mb-2 text-[15px] font-semibold">Rekap per unit kerja</h2>
        {d.rekap.length === 0 ? <div className="kaca panel"><Kosong>Tidak ada kegiatan pada periode ini.</Kosong></div> : (
          <Tabel><thead><tr><th>Unit kerja</th><th>Laporan kerusakan</th><th>Terencana</th><th>Inspeksi</th><th>Perbaikan</th><th>Selesai</th><th>Tertunda</th><th>Downtime</th><th>Biaya</th></tr></thead>
            <tbody>{d.rekap.map(([u, v]) => <tr key={u}><td>{u}</td><td>{v.laporan}</td><td>{v.terencana}</td><td>{v.inspeksi}</td><td>{v.perbaikan}</td><td>{v.selesai}</td><td>{v.tertunda}</td><td>{fmtDurasiJam(v.downtime)}</td><td>{fmtRp(v.biaya)}</td></tr>)}</tbody></Tabel>
        )}
      </section>
      <section aria-label="Downtime per alat">
        <h2 className="mb-2 text-[15px] font-semibold">Downtime per alat</h2>
        {k.perAlat.length === 0 ? <div className="kaca panel"><Kosong>Tidak ada alat yang rusak pada periode ini.</Kosong></div> : (
          <Tabel><thead><tr><th>Alat</th><th>Unit kerja</th><th>Kejadian</th><th>Downtime</th><th>Status</th></tr></thead>
            <tbody>{k.perAlat.slice(0, 200).map((a, i) => <tr key={`${a.alatId}-${i}`}><td>{a.nama}</td><td className="redup">{a.unit ?? "—"}</td><td>{a.kejadian}</td><td>{fmtDurasiJam(a.jam)}</td><td><Lencana t={a.berjalan ? "Masih berjalan" : "Selesai"} nada={a.berjalan ? "kuning" : "hijau"} /></td></tr>)}</tbody></Tabel>
        )}
      </section>
      {tertunda.length > 0 && <section aria-label="Perintah kerja tertunda">
        <h2 className="mb-2 text-[15px] font-semibold">Perintah kerja tertunda</h2>
        <Tabel><thead><tr><th>Nomor</th><th>Jenis</th><th>Alat</th><th>Unit kerja</th><th>Batas / jatuh tempo</th></tr></thead>
          <tbody>{tertunda.slice(0, 200).map((w) => <tr key={w.nomor}><td><Link className="tautan" href={`/imms/perbaikan/${w.nomor}`}>{w.nomor}</Link></td><td>{w.jenis}</td><td>{w.alat}</td><td className="redup">{w.unit}</td><td style={w.batas && w.batas < d.dibuat ? { color: "var(--merah)", fontWeight: 600 } : undefined}>{fmtTgl(w.batas)}</td></tr>)}</tbody></Tabel>
      </section>}
      {d.jadwalLuput.length > 0 && <p className="text-[13px]"><Link className="tautan" href="/imms/jadwal?rentang=semua">{d.jadwalLuput.length} jadwal</Link> pada periode ini terlewat dan belum dibuatkan perintah kerja; dihitung sebagai tidak tepat waktu.</p>}
      <p className="redup2 text-[12px]">Definisi: waktu tanggap = laporan masuk sampai analisis kerusakan pertama disimpan, target ≤ {TARGET_TANGGAP_MENIT} menit; downtime = laporan masuk sampai perbaikan selesai, dihitung dalam periode ini; tepat waktu = pemeliharaan atau inspeksi selesai pada atau sebelum tanggal jatuh tempo, dibagi semua yang sudah jatuh tempo; MTTR = rata-rata perbaikan dimulai sampai selesai; batas prioritas menurut WHO (2/7/30/90 hari), perbaikan yang lewat batas dan belum selesai ikut dihitung.</p>
    </div>
  );
}
