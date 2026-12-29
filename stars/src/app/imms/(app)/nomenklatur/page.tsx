import { sesiImms } from "@/lib/imms-sesi";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { whereLingkup } from "@/lib/lingkup-alat";
import { ARTI_PADANAN, cocokPadanan, NADA_PADANAN, padananAlat, petaPadanan, STATUS_PADANAN, type Acuan, type StatusPadanan } from "@/lib/padanan-nomenklatur";
import { MENIT_SINKRON, muatPadanan, statusSheet, tautanSheet } from "@/lib/nomenklatur-sheet";
import { sinkronNomenklaturSekarang } from "@/app/imms/actions";
import { cukup } from "@/lib/peran";
import { fmtJam } from "@/lib/imms";
import { Cari, Hal, Kartu, Kosong, Lencana, Tabel } from "@/components/imms/ui";
import { FormAksi } from "@/components/imms/form-aksi";

const PER = 50;
const BELUM = "Belum dipetakan";

/** Perbandingan nama & kode alat di ASPAK, SIMAK BMD, SIERA, STARS, dan EMAS (hanya baca). */
export default async function Nomenklatur({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; kategori?: string; hal?: string }> }) {
  await sesiImms();
  const sp = await searchParams;
  const s = await auth();
  const q = (sp.q ?? "").trim();
  const semuaKategori = sp.kategori === "semua";
  const status = [...STATUS_PADANAN, BELUM].includes(sp.status ?? "") ? sp.status! : "";
  const unit = s?.user.peran === "Viewer" ? s.user.unitKerjaId : null;
  const where: Prisma.AlatWhereInput = { aktif: true, ...(semuaKategori ? {} : await whereLingkup()), ...(unit ? { unitKerjaId: unit } : {}) };
  const [grup, daftar, tautan, st] = await Promise.all([
    prisma.alat.groupBy({ by: ["nama"], where, _count: { _all: true }, orderBy: { nama: "asc" } }), muatPadanan(), tautanSheet(), statusSheet(),
  ]);
  const peta = petaPadanan(daftar), petugas = cukup(s?.user.peran, "Operator");
  const semua = grup.map((g) => ({ nama: g.nama, jumlah: g._count._all, p: padananAlat(peta, g.nama) }));
  const punya = (r: (typeof semua)[number], st: string) => (r.p ? r.p.aspak.status === st || r.p.simak.status === st || r.p.siera.status === st : st === BELUM);
  const cocok = semua.filter((r) => (!q || (r.p ? cocokPadanan(r.p, q) : r.nama.toLowerCase().includes(q.toLowerCase()))) && (!status || punya(r, status)));
  const maks = Math.max(1, Math.ceil(cocok.length / PER));
  const hal = Math.min(maks, Math.max(1, Math.floor(Number(sp.hal)) || 1));
  const tampil = cocok.slice((hal - 1) * PER, hal * PER);
  const berkode = (f: (r: (typeof semua)[number]) => Acuan | undefined) => semua.filter((r) => { const a = f(r); return a && (a.status === "Cocok" || a.status === "Padanan"); }).length;
  const alamat = (st: string) => `/imms/nomenklatur?q=${encodeURIComponent(q)}&status=${encodeURIComponent(st)}&kategori=${semuaKategori ? "semua" : ""}`;
  const sel = (a: Acuan | undefined, ket?: string) => a ? (
    <td>
      {a.kode && <div className="font-medium tabular-nums">{a.kode}</div>}
      {a.nama && <div className="redup text-[12px]" title={ket}>{a.nama}</div>}
      <Lencana t={a.status} nada={NADA_PADANAN[a.status]} />
    </td>
  ) : <td><Lencana t={BELUM} nada="merah" /></td>;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kartu judul="Nama alat" nilai={semua.length} ket={`${semua.reduce((n, r) => n + r.jumlah, 0)} unit aktif`} href={alamat("")} />
        <Kartu judul="Ada di ASPAK" nilai={berkode((r) => r.p?.aspak)} nada="hijau" ket="cocok atau padanan" />
        <Kartu judul="Ada di SIMAK BMD" nilai={berkode((r) => r.p?.simak)} nada="hijau" ket="cocok atau padanan" />
        <Kartu judul="Perlu dicek" nilai={semua.filter((r) => punya(r, "Dugaan")).length} nada="kuning" ket={`dugaan, ${semua.filter((r) => !r.p).length} nama belum dipetakan`} href={alamat("Dugaan")} />
      </div>
      <p className="redup text-[13px]">Nama di EMAS dan STARS selalu sama karena satu basis data. {STATUS_PADANAN.map((st) => `${st}: ${ARTI_PADANAN[st as StatusPadanan]}`).join(". ")}.</p>
      {tautan && petugas && (
        <div className="kaca panel flex flex-wrap items-center gap-2 text-[13px]">
          <Lencana t={st?.ok === false ? "Sinkron gagal" : `Otomatis tiap ${MENIT_SINKRON} menit`} nada={st?.ok === false ? "merah" : "hijau"} />
          <span className="redup min-w-0 flex-1">{!st ? "Belum pernah sinkron." : st.ok ? `Terakhir dari Spreadsheet ${fmtJam(st.waktu)}, ${st.baris} nama.` : st.pesan}{st?.peringatan.length ? ` ${st.peringatan.length} baris perlu diperbaiki, lihat Sinkron Data.` : ""}</span>
          <a className="kapsul" href={tautan} target="_blank" rel="noopener">Buka Spreadsheet</a>
          {cukup(s?.user.peran, "Admin") && <FormAksi aksi={sinkronNomenklaturSekarang} sukses="Sinkron selesai."><button className="kapsul utama">Sinkron sekarang</button></FormAksi>}
        </div>
      )}
      <Cari q={q} placeholder="Cari nama, kode ASPAK, kode SIMAK BMD…">
        <select name="status" defaultValue={status} className="!w-auto" aria-label="Status padanan">
          <option value="">Semua status</option>{[...STATUS_PADANAN, BELUM].map((st) => <option key={st}>{st}</option>)}
        </select>
        <select name="kategori" defaultValue={semuaKategori ? "semua" : ""} className="!w-auto" aria-label="Kategori alat">
          <option value="">Lingkup EMAS</option><option value="semua">Semua kategori</option>
        </select>
      </Cari>
      {tampil.length === 0 ? <div className="kaca panel"><Kosong>Tidak ada nama alat yang cocok.</Kosong></div> : (
        <Tabel>
          <thead><tr><th>Nama di EMAS dan STARS</th><th>Unit</th><th>ASPAK</th><th>SIMAK BMD</th><th>SIERA</th></tr></thead>
          <tbody>{tampil.map((r) => (
            <tr key={r.nama} className="align-top">
              <td className="min-w-[180px]"><Link className="tautan font-medium" href={`/imms/inventaris?q=${encodeURIComponent(r.nama)}`}>{r.nama}</Link>{r.p?.catatan && <div className="redup2 text-[11px]">{r.p.catatan}</div>}</td>
              <td className="tabular-nums">{r.jumlah}</td>
              {sel(r.p?.aspak)}{sel(r.p?.simak, r.p?.simak.sub)}{sel(r.p?.siera)}
            </tr>
          ))}</tbody>
        </Tabel>
      )}
      <Hal hal={hal} total={cocok.length} per={PER} dasar={alamat(status)} />
    </div>
  );
}
