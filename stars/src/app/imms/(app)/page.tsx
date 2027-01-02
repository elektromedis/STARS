import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { USULAN_MENUNGGU } from "@/lib/perintah-batal";
import { periode } from "@/lib/imms-laporan";
import { whereLingkup } from "@/lib/lingkup-alat";
import { AMBANG_EM, fmtDurasiJam, fmtMenit, fmtTgl, indikator, penghitungEm, PRIORITAS_WHO, batasSelesai, TARGET_TANGGAP_MENIT } from "@/lib/imms";
import { Kartu, Lencana } from "@/components/imms/ui";
import { RumusLipat } from "@/components/imms/rumus";
import { LogoEmasHidup } from "@/components/imms/logo-hidup";
import { KisahEmas } from "@/components/imms/kisah-emas";
import { auth } from "@/auth";
import { sesiBacaBerlaku } from "@/lib/imms-sesi";
import { bacaCms, versiTampil } from "@/lib/emas-cms-server";
import { atau, isiTempat, TEKS_BAWAAN, urlMedia, versiBaru } from "@/lib/emas-cms";
import { BerandaBaru } from "@/components/imms/baru/beranda";
import { BerandaEtalase } from "@/components/imms/baru/beranda-etalase";
import { BerandaJelajah } from "@/components/imms/baru/beranda-jelajah";
import { GaleriEmas } from "@/components/imms/galeri-emas";
import { AnimasiBeranda } from "@/components/imms/animasi-beranda";
import { GsapBeranda } from "@/components/imms/gsap-beranda";

export default async function Beranda({ searchParams }: { searchParams: Promise<{ ditolak?: string; tertutup?: string }> }) {
  const { ditolak, tertutup } = await searchParams;
  const sesi = await auth();
  const masuk = Boolean(sesi?.user) && (await sesiBacaBerlaku(sesi?.user?.peran, sesi?.user?.id)), dosen = sesi?.user?.peran === "Dosen"; // tanpa login: hanya angka ringkasan, tanpa nama alat / perintah kerja
  const kini = new Date(), bulanIni = periode(undefined);
  const lk = await whereLingkup(); // bawaan: alat elektromedik saja
  const [alat, jatuhTempo, terlambat, keluhanBaru, woTerbuka, usulan, kpi, kor] = await Promise.all([
    prisma.alat.findMany({ where: { aktif: true, jenis: "Medik", ...lk }, select: { id: true, kondisi: true, statusOperasi: true, emFungsi: true, emRisiko: true, emPemeliharaan: true, emRiwayatAwal: true } }),
    prisma.jadwalPreventif.count({ where: { aktif: true, berikutnya: { lte: new Date(kini.getTime() + 30 * 86_400_000) } } }),
    prisma.jadwalPreventif.count({ where: { aktif: true, berikutnya: { lt: kini } } }),
    prisma.permintaanKerja.count({ where: { status: { in: ["Baru", "Ditinjau"] } } }),
    prisma.perintahKerja.count({ where: { status: { in: ["Terbuka", "Dikerjakan"] } } }),
    prisma.perintahKerja.count({ where: USULAN_MENUNGGU }),
    indikator(bulanIni.dari, bulanIni.sampai),
    prisma.perintahKerja.findMany({ where: { jenis: "Korektif", status: { in: ["Terbuka", "Dikerjakan"] } }, orderBy: { createdAt: "asc" }, take: 8, include: { permintaan: { select: { createdAt: true } }, alat: { select: { nama: true, kode: true } } } }),
  ]);
  const em = alat.map(await penghitungEm());
  const dinilai = em.filter((e) => e.lengkap).length, program = em.filter((e) => (e.total ?? 0) >= AMBANG_EM).length;
  const tidakOperasi = alat.filter((a) => a.statusOperasi !== "Beroperasi").length;
  const c = await bacaCms(), B = TEKS_BAWAAN, be = c.beranda;
  const nama = atau(c.identitas.nama, B.nama), tagline = atau(c.identitas.tagline, B.tagline);
  const mediaTampil = c.media.item.filter((m) => m.tampil && !m.aset && !m.halaman6);
  const galeri = c.media.aktif && mediaTampil.length > 0 && (c.media.publik || masuk) ? (
    <GaleriEmas judul={atau(c.media.judul, B.media.judul)} keterangan={c.media.keterangan} otomatis={c.media.otomatis} durasi={c.media.durasi} suara={c.media.suara}
      item={mediaTampil.map((m) => ({ id: m.id, src: urlMedia(m.berkas), jenis: m.jenis, judul: m.judul, keterangan: m.keterangan }))}
      tampilan={c.media.tampilan} scrollLayar={c.media.scrollLayar} />
  ) : null;
  const nilaiKisah = { alat: alat.length, dinilai, program, jatuhTempo, terlambat, keluhan: keluhanBaru, wo: woTerbuka, kepatuhan: kpi.kepatuhanPm ?? "—", ambang: AMBANG_EM,
    terlambatTeks: terlambat ? `, ${terlambat} di antaranya terlambat` : ", tidak ada yang terlambat", kepatuhanTeks: kpi.kepatuhanPm == null ? "" : ` Kepatuhan PM bulan ini ${kpi.kepatuhanPm}%.` };
  const kisah = c.kisah.map((k) => ({ kata: k.kata, judul: k.judul, teks: k.teks ? isiTempat(k.teks, nilaiKisah) : "" }));
  const judulKartu = (k: keyof typeof B.kartu) => isiTempat(atau(be.kartu[k], B.kartu[k]), nilaiKisah);
  const pemberitahuan = (ditolak || tertutup) ? <>
    {ditolak && <div className="kaca panel text-[13px]" role="alert">Halaman itu memerlukan peran <b>{ditolak}</b>.</div>}
    {tertutup && <div className="kaca panel text-[13px]" role="alert">Halaman itu dimatikan untuk peran Anda. Hubungi Admin sistem bila perlu.</div>}
  </> : null;
  // Versi 2.0.0 ke atas: angka dan teks yang sama, susunan berbeda.
  const { versi } = await versiTampil(), BerandaVersi = versi === "5.0.0" ? BerandaJelajah : versi === "4.0.0" ? BerandaEtalase : BerandaBaru;
  if (versiBaru(versi)) return (
    <BerandaVersi c={c} masuk={masuk} dosen={dosen} nilai={nilaiKisah} galeri={galeri} pemberitahuan={pemberitahuan && <div className="eb-kabar">{pemberitahuan}</div>}
      kartu={[
        { kunci: "alat", judul: judulKartu("alat"), nilai: String(alat.length), ket: `${tidakOperasi} tidak beroperasi`, href: masuk ? "/imms/inventaris" : undefined },
        { kunci: "program", judul: judulKartu("program"), nilai: String(program), ket: `${dinilai} dari ${alat.length} sudah dinilai`, href: masuk ? "/imms/nilai-em" : undefined },
        { kunci: "jadwal", judul: judulKartu("jadwal"), nilai: String(jatuhTempo), ket: terlambat ? `${terlambat} terlambat` : "Tidak ada yang terlambat", nada: terlambat ? "merah" : undefined, href: masuk ? "/imms/jadwal" : undefined },
        { kunci: "keluhan", judul: judulKartu("keluhan"), nilai: `${keluhanBaru} / ${woTerbuka}`, ket: usulan ? `${usulan} usulan menunggu persetujuan` : "keluhan baru / WO terbuka", nada: usulan ? "kuning" : undefined, href: masuk ? "/imms/keluhan" : undefined },
      ]}
      rumus={<RumusLipat k={masuk ? kpi : undefined} label={bulanIni.label} />}
      indikator={[
        { kunci: "pm", judul: "Kepatuhan PM", nilai: kpi.kepatuhanPm == null ? "—" : `${kpi.kepatuhanPm}%`, ket: `${kpi.patuh.jatuh ? `${kpi.patuh.tepat} dari ${kpi.patuh.jatuh} tepat waktu` : "belum ada yang jatuh tempo"}${kpi.tanpaTempo ? `. ${kpi.tanpaTempo} selesai tanpa tanggal jatuh tempo` : ""}` },
        { kunci: "tanggap", judul: "Waktu tanggap", nilai: fmtMenit(kpi.tanggap.rataMenit), ket: kpi.tanggap.persen == null ? `target ≤ ${TARGET_TANGGAP_MENIT} menit` : `${kpi.tanggap.persen}% dalam ${TARGET_TANGGAP_MENIT} menit` },
        { kunci: "mttr", judul: "MTTR", nilai: fmtDurasiJam(kpi.mttr), ket: "rata-rata waktu perbaikan" },
        { kunci: "downtime", judul: "Downtime", nilai: fmtDurasiJam(kpi.downtime), ket: `${kpi.perAlat.length} alat` },
        { kunci: "tepat", judul: "Selesai tepat waktu", nilai: kpi.tepatWaktu == null ? "—" : `${kpi.tepatWaktu}%`, ket: "sesuai batas prioritas" },
      ]}
      perbaikan={masuk ? kor.map((w) => { const batas = batasSelesai(w.permintaan?.createdAt ?? w.createdAt, w.prioritas); return { nomor: w.nomor, nama: w.alat?.nama ?? w.deskripsi, prioritas: PRIORITAS_WHO[w.prioritas]?.label ?? w.prioritas, nada: w.prioritas === "Darurat" ? "merah" : w.prioritas === "Tinggi" ? "kuning" : "biru", batas: fmtTgl(batas), lewat: batas < kini }; }) : null} />
  );
  return (
    <div className="space-y-5">
      {pemberitahuan}
      {c.media.posisi === "atas" && galeri}
      <AnimasiBeranda jenis={c.tampilan.animasi} className="kaca panel emas-panggung text-center" label={nama}>
        {c.tampilan.logo ? <img src={urlMedia(c.tampilan.logo)} alt="" width={112} height={112} className="emas-logo-cms mx-auto mb-3 block" style={{ width: 112, height: 112 }} /> : <LogoEmasHidup ukuran={112} className="mx-auto mb-3 block" />}
        {dosen && <p className="mb-1 text-[12px] font-bold tracking-[.18em]" style={{ color: "var(--aksen)" }}>{atau(be.labelDosen, B.labelDosen)}</p>}
        <h1 className="emas-teks text-4xl font-bold tracking-[.06em] md:text-6xl">{nama}</h1>
        <p className="mt-2"><span className="emas-slogan">{atau(c.identitas.kepanjangan, B.kepanjangan)}</span></p>
        <p className="mt-2"><span className="emas-motto-wadah"><span className="emas-motto">{tagline}</span></span></p>
        {(c.identitas.instansi || c.tampilan.logoInstansi) && (
          <p className="emas-instansi redup" data-di-kepala={(masuk && !c.identitas.instansi) || undefined}>
            {c.tampilan.logoInstansi && <span className="emas-instansi-3d" data-di-kepala={masuk || undefined}><img src={urlMedia(c.tampilan.logoInstansi)} alt={c.identitas.instansi || "Logo instansi"} className="emas-logo-cms" /></span>}
            {c.identitas.instansi && <span>{c.identitas.instansi}</span>}
          </p>
        )}
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {masuk ? (<>
            <Link href="/imms/inventaris" className="kapsul utama">Inventaris alat</Link>
            <Link href="/imms/keluhan" className="kapsul">Lapor keluhan ›</Link>
            <Link href="/imms/jadwal" className="kapsul">Jadwal pemeliharaan ›</Link>
            {dosen ? <Link href="/imms/laporan" className="kapsul">Laporan &amp; indikator ›</Link> : <a href="/admin" target="_blank" rel="noopener" className="kapsul emas-kapsul-stars">Buka STARS ›</a>}
          </>) : (<>
            <Link href="/imms/lapor" className="kapsul utama">{atau(be.tombolUtama, B.tombolUtama)}</Link>
            <Link href="/imms/riwayat" className="kapsul">Lacak laporan ›</Link>
            <a href="/imms/login" className="kapsul">Masuk petugas ›</a>
          </>)}
        </div>
      </AnimasiBeranda>
      {c.media.posisi === "bawah-hero" && galeri}
      {be.tampilKisah && <KisahEmas teks={kisah} alat={alat.length} program={program} dinilai={dinilai} jatuhTempo={jatuhTempo} terlambat={terlambat} keluhan={keluhanBaru} wo={woTerbuka} kepatuhan={kpi.kepatuhanPm} />}
      {be.tampilKartu && <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Ringkasan inventaris">
        <Kartu judul={judulKartu("alat")} nilai={alat.length} ket={`${tidakOperasi} tidak beroperasi`} href={masuk ? "/imms/inventaris" : undefined} />
        <Kartu judul={judulKartu("program")} nilai={program} ket={`${dinilai} dari ${alat.length} sudah dinilai`} nada="biru" href={masuk ? "/imms/nilai-em" : undefined} />
        <Kartu judul={judulKartu("jadwal")} nilai={jatuhTempo} ket={terlambat ? `⚠ ${terlambat} terlambat` : "Tidak ada yang terlambat"} nada={terlambat ? "merah" : undefined} href={masuk ? "/imms/jadwal" : undefined} />
        <Kartu judul={judulKartu("keluhan")} nilai={`${keluhanBaru} / ${woTerbuka}`} ket={usulan ? `${usulan} usulan menunggu persetujuan` : "keluhan baru / WO terbuka"} nada={usulan ? "kuning" : undefined} href={masuk ? "/imms/keluhan" : undefined} />
      </section>}
      {be.tampilIndikator && <section aria-label="Indikator kinerja bulan ini">
        <h2 className="mb-2 text-[15px] font-semibold">{atau(be.judulIndikator, B.judulIndikator)} <span className="redup2 text-[12px] font-normal">(WHO IMMIS 2025)</span></h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <Kartu judul="Kepatuhan PM" nilai={kpi.kepatuhanPm == null ? "—" : `${kpi.kepatuhanPm}%`} ket={`${kpi.patuh.jatuh ? `${kpi.patuh.tepat} dari ${kpi.patuh.jatuh} tepat waktu` : "belum ada yang jatuh tempo"}${kpi.tanpaTempo ? ` · ${kpi.tanpaTempo} selesai tanpa tanggal jatuh tempo` : ""}`} />
          <Kartu judul="Waktu tanggap" nilai={fmtMenit(kpi.tanggap.rataMenit)} ket={kpi.tanggap.persen == null ? `target ≤ ${TARGET_TANGGAP_MENIT} menit` : `${kpi.tanggap.persen}% dalam ${TARGET_TANGGAP_MENIT} menit`} />
          <Kartu judul="MTTR" nilai={fmtDurasiJam(kpi.mttr)} ket="rata-rata waktu perbaikan" />
          <Kartu judul="Downtime" nilai={fmtDurasiJam(kpi.downtime)} ket={`${kpi.perAlat.length} alat`} />
          <Kartu judul="Selesai tepat waktu" nilai={kpi.tepatWaktu == null ? "—" : `${kpi.tepatWaktu}%`} ket="sesuai batas prioritas" />
        </div>
        <RumusLipat k={masuk ? kpi : undefined} label={bulanIni.label} />
      </section>}
      {masuk && be.tampilPerbaikan && <section className="kaca panel" aria-label="Perbaikan berjalan">
        <div className="mb-2 flex items-center"><h2 className="!mb-0">{atau(be.judulPerbaikan, B.judulPerbaikan)}</h2><Link href="/imms/perbaikan" className="tautan ml-auto text-[13px]">Semua</Link></div>
        {kor.length === 0 ? <p className="redup text-[13px]">Tidak ada perbaikan terbuka.</p> : (
          <ul className="divide-y" style={{ borderColor: "var(--garis)" }}>
            {kor.map((w) => {
              const batas = batasSelesai(w.permintaan?.createdAt ?? w.createdAt, w.prioritas), lewat = batas < kini;
              return (
                <li key={w.id} className="flex flex-wrap items-center gap-2 py-2 text-[13px]">
                  <Link href={`/imms/perbaikan/${w.nomor}`} className="tautan font-semibold">{w.nomor}</Link>
                  <span className="min-w-0 flex-1 truncate">{w.alat?.nama ?? w.deskripsi}</span>
                  <Lencana t={PRIORITAS_WHO[w.prioritas]?.label ?? w.prioritas} nada={w.prioritas === "Darurat" ? "merah" : w.prioritas === "Tinggi" ? "kuning" : "biru"} />
                  <span className={lewat ? "font-semibold" : "redup"} style={lewat ? { color: "var(--merah)" } : undefined}>{lewat ? "⚠ lewat batas " : "batas "}{fmtTgl(batas)}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>}
      {c.media.posisi === "bawah" && galeri}
      <GsapBeranda />
    </div>
  );
}
