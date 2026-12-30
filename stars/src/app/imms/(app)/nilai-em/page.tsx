import { sesiImms } from "@/lib/imms-sesi";
import { whereLingkup } from "@/lib/lingkup-alat";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { cukup } from "@/lib/peran";
import { wewenang } from "@/lib/role";
import { AMBANG_EM, fmtTgl, labelInterval, penghitungEm } from "@/lib/imms";
import { hitungUlangSemua, validasiEm } from "@/app/imms/actions";
import { Cari, Kartu, Lencana, Tabel, Kosong } from "@/components/imms/ui";
import { FormAksi, PilihSemua } from "@/components/imms/form-aksi";
import { SinkronSheet } from "@/components/imms/sinkron-sheet";
import { bacaPengaturan } from "@/lib/pengaturan";
import { KUNCI_EM_SHEET } from "@/lib/sinkron-em-sheet";

export default async function NilaiEm({ searchParams }: { searchParams: Promise<{ q?: string; f?: string }> }) {
  await sesiImms();
  const sp = await searchParams; const s = await auth();
  const q = (sp.q ?? "").trim();
  const unit = s?.user.peran === "Viewer" ? s.user.unitKerjaId : null;
  const [alat, hitung, validator] = await Promise.all([
    prisma.alat.findMany({
      where: { ...(await whereLingkup()), aktif: true, jenis: "Medik", ...(unit ? { unitKerjaId: unit } : {}), ...(q ? { OR: [{ nama: { contains: q } }, { kode: { contains: q } }] } : {}) },
      orderBy: { nama: "asc" }, select: { id: true, kode: true, nama: true, emFungsi: true, emRisiko: true, emPemeliharaan: true, emRiwayatAwal: true, unitKerja: { select: { nama: true } }, riwayatEm: { orderBy: [{ waktu: "desc" }, { id: "desc" }], take: 1, select: { id: true, total: true, divalidasiOleh: true, divalidasiPada: true } } },
    }),
    penghitungEm(), wewenang(s?.user.id, "validasi"),
  ]);
  const semua = alat.map((a) => ({ a, e: hitung(a), r: a.riwayatEm[0] ?? null })).sort((x, y) => (y.e.total ?? -99) - (x.e.total ?? -99));
  type B = (typeof semua)[number];
  const SARING: Record<string, (b: B) => boolean> = {
    belum: ({ e }) => !e.lengkap, program: ({ e }) => (e.total ?? 0) >= AMBANG_EM, bawah: ({ e }) => e.lengkap && e.total! < AMBANG_EM,
    validasi: ({ e, r }) => e.lengkap && r != null && !r.divalidasiPada,
  };
  const tampil = semua.filter(SARING[sp.f ?? ""] ?? (() => true)).slice(0, 500);
  const n = (f: string) => semua.filter(SARING[f]).length;
  const bisa = validator.boleh && tampil.some((b) => SARING.validasi(b));
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kartu judul="Alat medik" nilai={semua.length} href="/imms/nilai-em" />
        <Kartu judul="Belum dinilai" nilai={n("belum")} nada="kuning" href="/imms/nilai-em?f=belum" />
        <Kartu judul={`EM ≥ ${AMBANG_EM} (dijadwalkan)`} nilai={n("program")} nada="biru" href="/imms/nilai-em?f=program" />
        <Kartu judul={`EM < ${AMBANG_EM}`} nilai={n("bawah")} href="/imms/nilai-em?f=bawah" />
        <Kartu judul="Belum divalidasi" nilai={n("validasi")} nada={n("validasi") ? "kuning" : "hijau"} ket="kepala instalasi" href="/imms/nilai-em?f=validasi" />
      </div>
      <p className="redup text-[13px]">Skor F, A, M, dan H awal diisi teknisi pada kartu alat, lalu divalidasi kepala instalasi. H (−2 s.d. +2) dihitung otomatis dari jumlah perbaikan 30 bulan terakhir; selama data belum 30 bulan dipakai yang lebih tinggi antara H awal dan hitungan otomatis. Inspeksi mengikuti EM: 12–14 setahun sekali, 15–18 dua kali, ≥ 19 tiga kali. Pemeliharaan terencana mengikuti M: 4–5 tiap 6 bulan, 1–3 tiap 12 bulan.</p>
      <Cari q={q} placeholder="Cari alat…"><input type="hidden" name="f" value={sp.f ?? ""} /></Cari>
      <div className="flex flex-wrap items-center gap-2">
        {cukup(s?.user.peran, "Admin") && <FormAksi aksi={hitungUlangSemua} sukses="Nilai EM dan jadwal dihitung ulang."><button className="kapsul">Hitung ulang semua & perbarui jadwal</button></FormAksi>}
        {bisa && <FormAksi id="validasi-em" aksi={validasiEm} sukses="Nilai EM divalidasi." konfirmasi="Validasi nilai EM alat yang dicentang?" className="flex flex-wrap items-center gap-2"><PilihSemua form="validasi-em" nama="rid" /><button className="kapsul utama">Validasi yang dicentang</button></FormAksi>}
        {validator.pengganti && bisa && <span className="redup2 text-[12px]">Belum ada akun kepala instalasi, jadi admin sistem yang memvalidasi.</span>}
      </div>
      {cukup(s?.user.peran, "Admin") && <SinkronSheet jenis="em" tautan={await bacaPengaturan(KUNCI_EM_SHEET)} ket="Mengambil koreksi F, A, M dari baris berkeputusan Ubah di tab Validasi. Nilai baru tetap harus divalidasi kepala instalasi." />}
      {tampil.length === 0 ? <div className="kaca panel"><Kosong>Tidak ada data.</Kosong></div> : (
        <Tabel>
          <thead><tr>{bisa && <th><span className="sr-only">Pilih</span></th>}<th>Alat</th><th>Unit</th><th>F</th><th>A</th><th>M</th><th>H</th><th>EM</th><th>Inspeksi</th><th>Pemeliharaan</th><th>Validasi</th></tr></thead>
          <tbody>{tampil.map((b) => { const { a, e, r } = b; return (
            <tr key={a.id}>
              {bisa && <td>{SARING.validasi(b) && <input type="checkbox" form="validasi-em" name="rid" value={r!.id} aria-label={`Pilih ${a.nama} ${a.kode}`} />}</td>}
              <td><Link className="tautan" href={`/imms/inventaris/${encodeURIComponent(a.kode)}`}>{a.nama}</Link><div className="redup2 text-[11px]">{a.kode}</div></td>
              <td className="redup">{a.unitKerja.nama}</td><td>{e.f ?? "—"}</td><td>{e.a ?? "—"}</td><td>{e.m ?? "—"}</td>
              <td className="whitespace-nowrap">{e.h}{e.asalH === "awal" ? <span className="redup2 text-[11px]"> awal</span> : e.lengkap && e.hAwal == null ? <span className="redup2 text-[11px]" title="Skor H awal belum diisi teknisi"> ⚠</span> : null}</td>
              <td>{e.total == null ? <Lencana t="Belum" nada="kuning" /> : <b style={{ color: e.total >= AMBANG_EM ? "var(--aksen)" : undefined }}>{e.total}</b>}</td>
              <td className="redup">{e.total == null ? "—" : labelInterval(e.interval)}</td><td className="redup">{e.total == null ? "—" : labelInterval(e.intervalPm)}</td>
              <td className="redup text-[12px]">{!e.lengkap || !r ? "—" : r.divalidasiPada ? `${r.divalidasiOleh}, ${fmtTgl(r.divalidasiPada)}` : <Lencana t="Belum" nada="kuning" />}</td>
            </tr>
          ); })}</tbody>
        </Tabel>
      )}
    </div>
  );
}
