import { prisma } from "@/lib/prisma";
import { samarAkun, sesiImms } from "@/lib/imms-sesi";
import { sinkronAktif } from "@/lib/sinkron-trilux";
import { simpanSheetNomenklatur, sinkronNomenklaturSekarang, sinkronSekarang, sinkronSimgpsSekarang, sinkronTriluxPlusSekarang } from "@/app/imms/actions";
import { Kartu, Lencana, Tabel } from "@/components/imms/ui";
import { fmtJam, fmtTgl } from "@/lib/imms";
import { MENIT_SINKRON, statusSheet, tautanSheet } from "@/lib/nomenklatur-sheet";
import { FormAksi } from "@/components/imms/form-aksi";

export const metadata = { title: "Sinkron Data" };
export const dynamic = "force-dynamic";
const LABEL: Record<string, string> = { ruangan: "Ruangan", alat: "Alat", suku: "Suku cadang", perintah: "Perintah kerja", kalibrasi: "Kalibrasi", keluhan: "Keluhan", jadwal: "Jadwal" };
const NADA_RUN: Record<string, string> = { SUCCESS: "hijau", PARTIAL: "kuning", FAILED: "merah", RUNNING: "biru" };
const TEKS_RUN: Record<string, string> = { SUCCESS: "Berhasil", PARTIAL: "Sebagian", FAILED: "Gagal", RUNNING: "Berjalan" };

const jam = (d: Date) => `${fmtTgl(d)} ${new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(d)}`;
const jadwalTeks = (cron: string) => {
  const [m, h] = cron.split(/\s+/);
  return h && m && /^[\d,]+$/.test(h) && /^\d+$/.test(m) ? h.split(",").map((x) => `${x.padStart(2, "0")}.${m.padStart(2, "0")}`).join(" & ") + " WIB" : cron;
};

type Run = { startedAt: Date; status: string; errorMessage: string | null; trigger: string } | null;
function Terakhir({ run }: { run: Run }) {
  if (!run) return <span className="redup">Belum pernah berjalan.</span>;
  return (
    <span className="redup">
      Terakhir {jam(run.startedAt)} ({run.trigger === "CRON" ? "otomatis" : "manual"}) <Lencana t={TEKS_RUN[run.status] ?? run.status} nada={NADA_RUN[run.status]} />
      {run.errorMessage ? <> · {run.errorMessage.slice(0, 120)}</> : null}
    </span>
  );
}

export default async function Sinkron() {
  const s = await sesiImms("Admin");
  const simgpsHidup = process.env.SIMGPS_SYNC_ENABLED === "true" && process.env.STARS_MODE !== "internet";
  const tpAkun = !!(process.env.TRILUXPLUS_BASE_URL && process.env.TRILUXPLUS_USERNAME && process.env.TRILUXPLUS_PASSWORD);
  const tpHidup = tpAkun && process.env.TRILUXPLUS_SYNC_ENABLED === "true" && process.env.STARS_MODE !== "internet";
  const [per, log, sgRun, sgLink, sgRek, tpRun, tpAlat, tpKal] = await Promise.all([
    prisma.sinkronTrilux.groupBy({ by: ["entitas", "asal"], _count: { _all: true } }),
    prisma.auditLog.findMany({ where: { OR: [{ aksi: { startsWith: "TRILUX:" } }, { aksi: { startsWith: "simgps." } }, { aksi: { startsWith: "triluxplus." } }, { aksi: { startsWith: "nomenklatur." } }] }, orderBy: { waktu: "desc" }, take: 30 }),
    prisma.simgpsSyncRun.findFirst({ where: { dryRun: false }, orderBy: { id: "desc" } }),
    prisma.simgpsEquipmentLink.groupBy({ by: ["matchStatus"], _count: { _all: true } }),
    prisma.simgpsRecord.count(),
    prisma.triluxPlusSyncRun.findFirst({ where: { dryRun: false }, orderBy: { id: "desc" } }),
    prisma.triluxPlusAlat.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.kalibrasi.count({ where: { triluxPlusId: { not: null } } }),
  ]);
  const [sheet, sheetSt] = await Promise.all([tautanSheet(), statusSheet()]);
  const jumlah = (e: string, a?: string) => per.filter((p) => p.entitas === e && (a ? p.asal === a : p.asal !== "arsip")).reduce((x, p) => x + p._count._all, 0);
  const sgN = (st: string) => sgLink.find((x) => x.matchStatus === st)?._count._all ?? 0;
  const tpN = (st: string) => tpAlat.find((x) => x.status === st)?._count._all ?? 0;
  const sgCocok = sgN("MATCHED"), sgTunggu = sgN("PENDING_REVIEW"), tpCocok = tpN("MATCHED"), tpTunggu = tpN("PENDING_REVIEW");

  return (
    <div className="space-y-5">
      <section className="kaca panel text-[13px] leading-relaxed">
        <h2>Sinkron data EMAS</h2>
        <p>EMAS menarik data alat dan pekerjaan dari empat sistem, dan nomenklatur dari Google Spreadsheet. Sumber luar hanya <b>dibaca</b>; EMAS tidak menulis ke SIMGPS maupun TRILUX CMMS PLUS.</p>
        <ul className="redup mt-1 list-disc pl-5">
          <li><b>STARS</b>: satu basis data dengan EMAS, jadi setiap perubahan langsung terlihat di kedua aplikasi.</li>
          <li><b>SIMGPS</b> (PT. Global Promedika Service): inventaris, jadwal, PM, inspeksi, kalibrasi, keluhan, dan kondisi alat.</li>
          <li><b>TRILUX CMMS PLUS</b> (calibramed): riwayat dan sertifikat kalibrasi per alat.</li>
          <li><b>TRILUX Lite</b>: arsip lama, sinkron dua arah bila basis datanya tersambung.</li>
        </ul>
        <p className="redup mt-1">Alat yang dinonaktifkan (mis. kembaran hasil kurasi alat ganda) tidak ikut dicocokkan.</p>
      </section>

      <section className="grid gap-3 lg:grid-cols-2">
        <div className="kaca panel text-[13px]">
          <h2>STARS</h2>
          <div className="flex items-center gap-2"><Lencana t="Satu basis data" nada="hijau" /><span className="redup">Tidak perlu jadwal sinkron.</span></div>
        </div>

        <div className="kaca panel text-[13px]">
          <h2>SIMGPS</h2>
          <div className="flex flex-wrap items-center gap-2">
            {simgpsHidup ? <Lencana t={`Otomatis ${jadwalTeks(process.env.SIMGPS_SYNC_CRON || "0 2,13 * * *")}`} nada="hijau" /> : <Lencana t="Belum diaktifkan" nada="kuning" />}
            <FormAksi aksi={sinkronSimgpsSekarang} sukses="Sinkron dimulai. Hasilnya tampil di halaman ini." className="ml-auto"><button className="kapsul utama" disabled={!simgpsHidup}>Sinkron sekarang</button></FormAksi>
          </div>
          <p className="mt-2"><Terakhir run={sgRun} /></p>
          <p className="mt-1">{sgCocok} alat tertaut · {sgTunggu} menunggu dicocokkan · {sgRek} catatan kerja terbaca</p>
          {sgTunggu > 0 && <a href="/admin/simgps?tab=alat" target="_blank" rel="noopener" className="mt-1 inline-block underline underline-offset-2">Cocokkan sisanya di STARS (tab baru)</a>}
        </div>

        <div className="kaca panel text-[13px]">
          <h2>TRILUX CMMS PLUS</h2>
          <div className="flex flex-wrap items-center gap-2">
            {tpHidup ? <Lencana t={`Otomatis ${jadwalTeks(process.env.TRILUXPLUS_SYNC_CRON || "30 2,13 * * *")}`} nada="hijau" /> : <Lencana t={tpAkun ? "Jadwal otomatis mati" : "Akun belum diisi"} nada="kuning" />}
            <FormAksi aksi={sinkronTriluxPlusSekarang} sukses="Sinkron dimulai. Hasilnya tampil di halaman ini." className="ml-auto"><button className="kapsul utama" disabled={!tpAkun}>Sinkron sekarang</button></FormAksi>
          </div>
          <p className="mt-2"><Terakhir run={tpRun} /></p>
          <p className="mt-1">{tpCocok} alat tertaut · {tpTunggu} menunggu dicocokkan · {tpKal} catatan kalibrasi</p>
          {tpTunggu > 0 && <a href="/admin/triluxplus?tab=alat" target="_blank" rel="noopener" className="mt-1 inline-block underline underline-offset-2">Cocokkan sisanya di STARS (tab baru)</a>}
        </div>

        <div className="kaca panel text-[13px]">
          <h2>TRILUX Lite (arsip)</h2>
          <div className="flex flex-wrap items-center gap-2">
            {sinkronAktif() ? <Lencana t="Tersambung" nada="hijau" /> : <Lencana t="Tidak tersambung" nada="kuning" />}
            <FormAksi aksi={sinkronSekarang} sukses="Sinkron selesai." className="ml-auto"><button className="kapsul utama" disabled={!sinkronAktif()}>Sinkron sekarang</button></FormAksi>
          </div>
          <p className="redup mt-2">Data baru atau ubahan di STARS/EMAS dikirim ke TRILUX Lite, dan sebaliknya. Bila keduanya mengubah baris yang sama, isi STARS dipakai dan dicatat sebagai konflik.</p>
        </div>

        <div className="kaca panel text-[13px] lg:col-span-2">
          <h2>Nomenklatur (Google Spreadsheet)</h2>
          <div className="flex flex-wrap items-center gap-2">
            {!sheet ? <Lencana t="Belum disambungkan" nada="kuning" /> : sheetSt?.ok === false ? <Lencana t="Gagal" nada="merah" /> : <Lencana t={`Otomatis tiap ${MENIT_SINKRON} menit`} nada="hijau" />}
            <span className="redup">{sheetSt ? <>Terakhir {fmtJam(sheetSt.waktu)}. {sheetSt.ok ? `${sheetSt.baris} nama terbaca, ${sheetSt.berubah} berubah.` : sheetSt.pesan}</> : "Belum pernah berjalan."}</span>
            <FormAksi aksi={sinkronNomenklaturSekarang} sukses="Sinkron selesai." className="ml-auto"><button className="kapsul utama" disabled={!sheet}>Sinkron sekarang</button></FormAksi>
          </div>
          <p className="redup mt-2">Ubah kode, nama, atau status di tab Perbandingan, lalu EMAS mengikuti. Arahnya hanya dari Spreadsheet ke EMAS, dan data alat di STARS tidak diubah.</p>
          {sheetSt?.peringatan.length ? <ul className="mt-2 list-disc pl-5">{sheetSt.peringatan.map((p) => <li key={p}>{p}</li>)}</ul> : null}
          <FormAksi aksi={simpanSheetNomenklatur} sukses="Tautan tersimpan." className="mt-3 flex flex-wrap gap-2">
            <input name="url" defaultValue={sheet ?? ""} className="isian min-w-[220px] flex-1" placeholder="https://docs.google.com/spreadsheets/d/…" aria-label="Tautan Google Spreadsheet nomenklatur" />
            <button className="kapsul">Simpan tautan</button>
          </FormAksi>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Object.keys(LABEL).map((e) => <Kartu key={e} judul={`${LABEL[e]} (TRILUX Lite)`} nilai={jumlah(e)} ket={`${jumlah(e, "trilux")} berasal dari TRILUX Lite`} />)}
      </section>

      <section className="kaca panel">
        <h2>Riwayat sinkron</h2>
        <Tabel>
          <thead><tr><th>Waktu</th><th>Kejadian</th><th>Rincian</th><th>Oleh</th></tr></thead>
          <tbody>{log.map((l) => (
            <tr key={l.id}><td className="whitespace-nowrap">{jam(l.waktu)}</td>
              <td><Lencana t={l.aksi.replace("TRILUX: ", "TRILUX Lite: ").replace("simgps.", "SIMGPS ").replace("triluxplus.", "TRILUX CMMS PLUS ").replace("nomenklatur.", "Nomenklatur ")} nada={l.aksi.includes("gagal") ? "merah" : l.aksi.includes("konflik") ? "kuning" : "biru"} /></td>
              <td>{[l.objek, l.detail].filter(Boolean).join(" · ")}</td><td className="redup">{samarAkun(s, l.email) ?? "otomatis"}</td></tr>
          ))}</tbody>
        </Tabel>
      </section>
    </div>
  );
}
