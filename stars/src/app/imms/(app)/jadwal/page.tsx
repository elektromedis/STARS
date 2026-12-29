import { sesiImms } from "@/lib/imms-sesi";
import { whereLingkup } from "@/lib/lingkup-alat";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { cukup } from "@/lib/peran";
import { wewenang } from "@/lib/role";
import { fmtTgl, hariWib, labelKegiatan, namaJadwal } from "@/lib/imms";
import { buatPerintahJadwal, validasiJadwal } from "@/app/imms/actions";
import { Kosong, Lencana, Tabel } from "@/components/imms/ui";
import { FormAksi, PilihSemua } from "@/components/imms/form-aksi";

const KEGIATAN = [["", "Semua kegiatan"], ["Inspeksi", "Inspeksi"], ["Preventif", "Pemeliharaan terencana"]] as const;

export default async function Jadwal({ searchParams }: { searchParams: Promise<{ rentang?: string; k?: string; v?: string }> }) {
  await sesiImms();
  const lk = await whereLingkup();
  const { rentang = "90", k = "", v = "" } = await searchParams;
  const s = await auth(); const teknisi = cukup(s?.user.peran, "Operator") && s?.user.peran !== "Dosen", validator = await wewenang(s?.user.id, "validasi");
  const kini = new Date(), hari = [30, 90, 365].includes(Number(rentang)) ? Number(rentang) : null, sampai = hari ? new Date(kini.getTime() + hari * 86_400_000) : undefined;
  const alat: Prisma.AlatWhereInput = { ...lk, aktif: true, ...(s?.user.peran === "Viewer" && s.user.unitKerjaId ? { unitKerjaId: s.user.unitKerjaId } : {}) };
  const belumSah: Prisma.JadwalPreventifWhereInput = { jenisKegiatan: { not: null }, divalidasiPada: null };
  const [jadwal, belum] = await Promise.all([
    prisma.jadwalPreventif.findMany({
      where: { aktif: true, ...(sampai ? { berikutnya: { lte: sampai } } : {}), ...(k ? { jenisKegiatan: k } : {}), ...(v === "belum" ? { ...belumSah, ...(k ? { jenisKegiatan: k } : {}) } : {}), alat },
      orderBy: { berikutnya: "asc" }, take: 1000,
      include: { alat: { select: { kode: true, nama: true, unitKerja: { select: { nama: true } } } }, perintah: { where: { status: { in: ["Terbuka", "Dikerjakan"] } }, select: { nomor: true, jenis: true } } },
    }),
    prisma.jadwalPreventif.count({ where: { aktif: true, ...belumSah, alat } }),
  ]);
  const bulan = new Map<string, typeof jadwal>();
  for (const j of jadwal) { const b = j.berikutnya ? new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(j.berikutnya) : "Tanpa tanggal"; bulan.set(b, [...(bulan.get(b) ?? []), j]); }
  const tujuan = (x: { rentang?: string; k?: string; v?: string }) => `/imms/jadwal?${new URLSearchParams(Object.entries({ rentang, k, v, ...x }).filter(([, y]) => y))}`;
  const perluSah = (j: (typeof jadwal)[number]) => j.jenisKegiatan != null && !j.divalidasiPada, bisa = validator.boleh && jadwal.some(perluSah);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-[13px]">
        {[["30", "30 hari"], ["90", "90 hari"], ["365", "1 tahun"], ["semua", "Semua"]].map(([x, l]) => <Link key={x} href={tujuan({ rentang: x })} className={`kapsul ${rentang === x ? "utama" : ""}`}>{l}</Link>)}
        <span className="w-3" />
        {KEGIATAN.map(([x, l]) => <Link key={x} href={tujuan({ k: x })} className={`kapsul ${k === x ? "utama" : ""}`}>{l}</Link>)}
        <span className="w-3" />
        <Link href={v === "belum" ? tujuan({ v: "" }) : tujuan({ v: "belum", rentang: "semua" })} className={`kapsul ${v === "belum" ? "utama" : ""}`}>Belum divalidasi ({belum})</Link>
      </div>
      <p className="redup text-[13px]">Jadwal dibuat otomatis untuk alat dengan EM ≥ 12: inspeksi mengikuti nilai EM, pemeliharaan terencana mengikuti skor M. Kepala instalasi memvalidasi jadwal baru atau yang intervalnya berubah. Perintah kerja dari jadwal yang belum divalidasi tetap bisa dibuat dan diberi tanda.</p>
      {bisa && <div className="flex flex-wrap items-center gap-2"><FormAksi id="validasi-jadwal" aksi={validasiJadwal} sukses="Jadwal divalidasi." konfirmasi="Validasi jadwal yang dicentang?" className="flex flex-wrap items-center gap-2"><PilihSemua form="validasi-jadwal" nama="jid" /><button className="kapsul utama">Validasi yang dicentang</button></FormAksi>{validator.pengganti && <span className="redup2 text-[12px]">Belum ada akun kepala instalasi, jadi admin sistem yang memvalidasi.</span>}</div>}
      {jadwal.length === 0 ? <div className="kaca panel"><Kosong>Tidak ada jadwal pada saringan ini. Jadwal muncul setelah nilai EM alat diisi di menu Nilai EM.</Kosong></div> : [...bulan].map(([b, isi]) => (
        <section key={b}>
          <h2 className="mb-2 text-[15px] font-semibold">{b} <span className="redup2 text-[12px] font-normal">{isi.length} jadwal</span></h2>
          <Tabel><thead><tr>{bisa && <th className="cetak-sembunyi"><span className="sr-only">Pilih</span></th>}<th>Jatuh tempo</th><th>Alat</th><th>Unit</th><th>Kegiatan</th><th>Interval</th><th>Validasi</th><th className="cetak-sembunyi">Tindakan</th></tr></thead>
            <tbody>{isi.map((j) => { const lewat = j.berikutnya && hariWib(j.berikutnya) < hariWib(kini); return (
              <tr key={j.id}>
                {bisa && <td className="cetak-sembunyi">{perluSah(j) && <input type="checkbox" form="validasi-jadwal" name="jid" value={`${j.id}:${j.intervalHari}`} aria-label={`Pilih ${labelKegiatan(j.jenisKegiatan)} ${j.alat.nama}`} />}</td>}
                <td className="whitespace-nowrap" style={lewat ? { color: "var(--merah)", fontWeight: 600 } : undefined}>{lewat ? "⚠ terlambat " : ""}{fmtTgl(j.berikutnya)}</td>
                <td><Link className="tautan" href={`/imms/inventaris/${encodeURIComponent(j.alat.kode)}`}>{j.alat.nama}</Link></td>
                <td className="redup">{j.alat.unitKerja.nama}</td>
                <td>{j.jenisKegiatan ? <Lencana t={labelKegiatan(j.jenisKegiatan)} nada={j.jenisKegiatan === "Inspeksi" ? "ungu" : "hijau"} /> : <span className="redup">{namaJadwal(j.nama)}</span>}</td>
                <td className="redup whitespace-nowrap">{j.intervalHari} hari</td>
                <td className="redup text-[12px]">{j.jenisKegiatan == null ? "—" : j.divalidasiPada ? `${j.divalidasiOleh}, ${fmtTgl(j.divalidasiPada)}` : <Lencana t="Belum" nada="kuning" />}</td>
                <td className="cetak-sembunyi">
                  {j.perintah.length ? j.perintah.map((p) => <Link key={p.nomor} className="tautan mr-2" href={`/imms/perbaikan/${p.nomor}`}>{p.nomor}</Link>) : teknisi ? (
                    <div className="flex gap-1.5">{(j.jenisKegiatan ? [j.jenisKegiatan] : ["Preventif", "Inspeksi"]).map((x) => (
                      <FormAksi key={x} aksi={buatPerintahJadwal} sukses="Perintah kerja dibuka."><input type="hidden" name="id" value={j.id} /><input type="hidden" name="jenis" value={x} /><button className="kapsul">{j.jenisKegiatan ? "Kerjakan" : x === "Inspeksi" ? "Inspeksi" : "Terencana"}</button></FormAksi>
                    ))}</div>
                  ) : "—"}
                </td>
              </tr>); })}</tbody></Tabel>
        </section>
      ))}
    </div>
  );
}
