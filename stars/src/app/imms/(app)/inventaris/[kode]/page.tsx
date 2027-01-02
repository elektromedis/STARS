import { sesiImms } from "@/lib/imms-sesi";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";
import { statusLaporan } from "@/lib/perintah-batal";
import { auth } from "@/auth";
import { cukup } from "@/lib/peran";
import { wewenang } from "@/lib/role";
import { FormAksi } from "@/components/imms/form-aksi";
import { AMBANG_EM, fmtTgl, fmtRp, labelInterval, labelKegiatan, namaJadwal, penghitungEm, RIWAYAT_AWAL } from "@/lib/imms";
import { FUNGSI_ALAT, RISIKO_FISIK, KEBUTUHAN_PEMELIHARAAN, faktorRiwayat } from "@/lib/risiko-who";
import { simpanEm, buatInspeksiAlat, validasiEm } from "@/app/imms/actions";
import { Lencana } from "@/components/imms/ui";
import { kembaranSeri, LABEL_GANDA } from "@/lib/alat-ganda";
import { NADA_PADANAN, padananAlat, petaPadanan, type Acuan } from "@/lib/padanan-nomenklatur";
import { muatPadanan } from "@/lib/nomenklatur-sheet";
import { JENIS_DOKUMEN_ALAT, KELOMPOK_DOKUMEN_ALAT, urlFotoAlat } from "@/lib/dokumen-alat";

/** Kelompok riwayat pekerjaan (jenis perintah kerja). Jenis lain yang belum dikenal masuk "Lainnya". */
const KELOMPOK_KERJA = [
  { kode: "Preventif", judul: "Pemeliharaan preventif", ket: "Pemeliharaan terencana (PM), termasuk hasil sinkron SIMGPS." },
  { kode: "Korektif", judul: "Korektif / perbaikan", ket: "Perbaikan atas laporan kerusakan atau temuan." },
  { kode: "Inspeksi", judul: "Inspeksi", ket: "Inspeksi berkala sesuai nilai EM." },
] as const;
const JENIS_SIMGPS = [
  { jenis: "SCHEDULE", label: "Jadwal" }, { jenis: "INSPECTION", label: "Inspeksi" },
  { jenis: "COMPLAIN", label: "Komplain" }, { jenis: "CONDITION", label: "Kondisi" },
] as const;
const fmtByte = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1).replace(".", ",")} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default async function Detail({ params }: { params: Promise<{ kode: string }> }) {
  await sesiImms();
  const kode = decodeURIComponent((await params).kode);
  const s = await auth();
  const a = await prisma.alat.findUnique({
    where: { kode },
    include: {
      unitKerja: true, ruangan: true,
      perintah: {
        orderBy: [{ tanggalSelesai: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 200,
        select: { id: true, nomor: true, jenis: true, deskripsi: true, tindakan: true, status: true, ujiFungsi: true, pelaksana: true, biaya: true, createdAt: true, tanggalMulai: true, tanggalSelesai: true, simgpsRecordId: true, teknisi: { select: { nama: true } } },
      },
      permintaan: { orderBy: { createdAt: "desc" }, take: 30, select: { nomor: true, status: true, prioritas: true, createdAt: true, keluhan: true, perintah: { select: { nomor: true, status: true } } } },
      jadwal: { where: { aktif: true }, orderBy: { berikutnya: "asc" } },
      kalibrasi: { orderBy: [{ tanggal: "desc" }, { id: "desc" }], take: 30 },
      dokumen: { orderBy: { createdAt: "desc" } },
      pelatihan: { orderBy: { tanggal: "desc" }, take: 20, select: { id: true, tanggal: true, materi: true, pemateri: true, peserta: true } },
      mutasi: { orderBy: { createdAt: "desc" }, take: 10, select: { nomor: true, jenis: true, status: true, dariUnit: true, dariRuangan: true, keUnit: true, keRuangan: true, createdAt: true, diterimaPada: true } },
      riwayatEm: { orderBy: [{ waktu: "desc" }, { id: "desc" }], take: 10 },
    },
  });
  if (!a) notFound();
  if (s?.user.peran === "Viewer" && s.user.unitKerjaId && s.user.unitKerjaId !== a.unitKerjaId) notFound();
  const teknisi = cukup(s?.user.peran, "Operator"), validator = (await wewenang(s?.user.id, "validasi")).boleh;
  const e = (await penghitungEm([a.id]))(a);
  const h = await headers();
  const asal = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
  const qr = await QRCode.toDataURL(`${asal}/imms/inventaris/${encodeURIComponent(a.kode)}`, { margin: 1, width: 220 });
  const kal = a.kalibrasi[0];
  const sertifikat = a.kalibrasi.find((k) => k.berkas) ?? null;
  const kembar = await kembaranSeri(a.id, a.nomorSeri);
  const catatanSimgps = await prisma.simgpsRecord.findMany({
    where: { alatId: a.id, jenis: { in: JENIS_SIMGPS.map((j) => j.jenis) } },
    orderBy: [{ tanggal: { sort: "desc", nulls: "last" } }, { id: "desc" }], take: 60,
    select: { id: true, jenis: true, tanggal: true, status: true, ringkas: true },
  });
  const foto = urlFotoAlat(a.foto);
  const padanan = padananAlat(petaPadanan(await muatPadanan()), a.nama);
  const acuan = (x: Acuan) => <>{x.kode && <><b className="font-semibold tabular-nums">{x.kode}</b> · {x.nama} </>}<Lencana t={x.status} nada={NADA_PADANAN[x.status]} /></>;
  const tahun = a.tahunPembelian ?? a.tahunPerolehan;
  const umur = tahun ? new Date().getFullYear() - tahun : null;
  const rasioSisa = umur !== null && a.usiaTeknis ? Math.max(0, 1 - umur / a.usiaTeknis) : null;
  const kelompokKerja = [
    ...KELOMPOK_KERJA.map((k) => ({ ...k, daftar: a.perintah.filter((w) => w.jenis === k.kode) })),
    { kode: "Lainnya", judul: "Pekerjaan lainnya", ket: "Jenis pekerjaan selain di atas.", daftar: a.perintah.filter((w) => !KELOMPOK_KERJA.some((k) => k.kode === w.jenis)) },
  ];
  const kelolaDokumen = `/imms/data-alat?kode=${encodeURIComponent(a.kode)}`; // halaman EMAS (dulu /alat di STARS → 404 di domain EMAS)

  const baris = (k: string, v: React.ReactNode) => <div className="flex gap-3 py-1.5 text-[13px]"><dt className="redup w-40 shrink-0">{k}</dt><dd className="min-w-0 flex-1">{v ?? "—"}</dd></div>;
  const isi = (v: string | number | null | undefined) => (v === null || v === undefined || v === "" ? "—" : v);
  const lompat: [string, string, number?][] = [
    ["identitas", "Identitas"], ["nomenklatur", "Nomenklatur"], ["dokumen", "Dokumen", a.dokumen.length + (sertifikat ? 1 : 0)], ["kalibrasi", "Kalibrasi", a.kalibrasi.length],
    ["pekerjaan", "Riwayat pekerjaan", a.perintah.length], ["keluhan", "Laporan kerusakan", a.permintaan.length], ["pelatihan", "Pelatihan", a.pelatihan.length], ["lokasi", "Riwayat lokasi", a.mutasi.length],
    ...(catatanSimgps.length ? [["simgps", "SIMGPS", catatanSimgps.length] as [string, string, number]] : []),
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/imms/inventaris" className="tautan text-[13px]">‹ Inventaris</Link>
        <h2 className="text-lg font-bold">{a.nama}</h2><Lencana t={a.kondisi} /><Lencana t={a.statusOperasi} nada={a.statusOperasi === "Beroperasi" ? "hijau" : "merah"} />
        {!a.aktif && <Lencana t="Nonaktif" nada="merah" />}
        <div className="ml-auto flex flex-wrap gap-2">
          {teknisi && <Link className="kapsul" href={kelolaDokumen}>Ubah data</Link>}
          <a className="kapsul" href={`/api/admin/alat/label?id=${a.id}`} target="_blank" rel="noopener">Cetak label QR</a>
          <Link className="kapsul" href={`/imms/keluhan?alat=${a.id}`}>Laporkan kerusakan</Link>
          {teknisi && a.aktif && (a.kondisi === "Rusak Berat" || a.kondisi === "Afkir") && <Link className="kapsul" href={`/imms/penghapusan?alat=${a.id}`}>Usulkan penghapusan</Link>}
          {teknisi && <FormAksi aksi={buatInspeksiAlat} sukses="Lembar inspeksi dibuka."><input type="hidden" name="alatId" value={a.id} /><button className="kapsul utama">Inspeksi sekarang</button></FormAksi>}
        </div>
      </div>

      <nav aria-label="Bagian halaman" className="flex flex-wrap gap-1.5 text-[12px]">
        {lompat.map(([id, label, n]) => <a key={id} href={`#${id}`} className="kapsul !h-7 !px-3">{label}{n !== undefined && <span className="redup2">{n}</span>}</a>)}
      </nav>

      <div id="identitas" className="grid scroll-mt-20 gap-4 lg:grid-cols-3">
        <section className="kaca panel lg:col-span-2" aria-label="Identitas alat">
          <h2>Identitas &amp; lokasi</h2>
          <dl className="grid md:grid-cols-2 md:gap-x-6">
            {baris("Kode / ID unik", a.kode)}{baris("Nama baku (IKATEMI)", a.ikatemiNama)}
            {baris("Merek", a.merek)}{baris("Tipe / model", a.model)}
            {baris("Nomor seri", a.nomorSeri ? <>{a.nomorSeri}{kembar.length > 0 && <><span className="ml-1.5 whitespace-nowrap rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900" title={`Juga dipakai: ${kembar.map((k) => k.kode).join(", ")}`}>{LABEL_GANDA}</span> <span className="redup text-[11px]">juga: {kembar.map((k, i) => <span key={k.id}>{i ? ", " : ""}<Link href={`/imms/inventaris/${encodeURIComponent(k.kode)}`} className="underline">{k.kode}</Link></span>)}</span></>}</> : null)}{baris("Produsen", a.produsen)}
            {baris("Unit kerja", a.unitKerja.nama)}{baris("Ruangan", a.ruangan ? <>{a.ruangan.nama}{a.ruangan.gedung ? <span className="redup"> · {a.ruangan.gedung}</span> : null}</> : a.lokasi)}
            {baris("Tahun perolehan", tahun)}{baris("Kelas risiko", a.ikatemiRisiko ? `${a.ikatemiRisiko} (IKATEMI)` : a.kelasRisiko ?? a.risiko)}
            {baris("Kalibrasi terakhir", kal ? <>{fmtTgl(kal.tanggal)} · <Lencana t={kal.laik ? "Laik" : "Tidak laik"} /> s.d. {fmtTgl(kal.berlakuSampai)}</> : "Belum ada")}
            {baris("Penyedia servis", a.penyediaServis)}
          </dl>
        </section>
        <section className="kaca panel text-center" aria-label="Foto dan kode QR">
          {foto ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- foto dari API sendiri */}
              <a href={foto} target="_blank" rel="noopener"><img src={foto} alt={`Foto ${a.nama}`} className="mx-auto mb-3 aspect-[4/3] w-full rounded-xl object-cover" /></a>
            </>
          ) : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={qr} alt={`QR ${a.kode}`} className="mx-auto h-40 w-40 rounded-xl bg-white p-2" />
          <p className="redup2 mt-2 text-[12px]">Pindai untuk membuka kartu alat ini.</p>
        </section>
      </div>

      <section id="nomenklatur" className="kaca panel scroll-mt-20" aria-label="Nomenklatur">
        <h2>Nomenklatur</h2>
        <dl className="grid md:grid-cols-2 md:gap-x-6">
          {baris("EMAS dan STARS", a.nama)}
          {baris("Kode ASPAK tercatat", isi(a.kodeAspak))}
          {baris("Kode SIMAK tercatat", isi(a.kodeSimak))}
          {padanan ? <>{baris("ASPAK", acuan(padanan.aspak))}{baris("SIMAK BMD", acuan(padanan.simak))}{baris("SIERA", acuan(padanan.siera))}{padanan.catatan && baris("Catatan", padanan.catatan)}</> : baris("Padanan", <Lencana t="Belum dipetakan" nada="merah" />)}
        </dl>
        <Link className="tautan mt-2 inline-block text-[12px]" href={`/imms/nomenklatur?kategori=semua&q=${encodeURIComponent(a.nama)}`}>Lihat di tabel nomenklatur</Link>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="kaca panel" aria-label="Data teknis">
          <h2>Data teknis</h2>
          <dl>
            {baris("Jenis", <>{a.jenis}{a.kategori ? <span className="redup"> · {a.kategori}</span> : null}</>)}
            {baris("Kelompok teknologi", isi(a.teknologi))}
            {baris("Izin edar (AKL)", isi(a.akl))}
            {baris("Distributor", isi(a.distributor))}
            {baris("Garansi sampai", a.garansiSampai ? fmtTgl(a.garansiSampai) : "—")}
            {baris("Uji fungsi", a.tanggalUjiFungsi ? fmtTgl(a.tanggalUjiFungsi) : "—")}
            {baris("Instalasi", a.tanggalInstalasi ? <>{fmtTgl(a.tanggalInstalasi)}{a.hasilUjiTerima ? <span className="redup block">Uji terima: {a.hasilUjiTerima}</span> : null}</> : "—")}
            {baris("Kebutuhan daya", isi(a.dayaListrik))}
            {baris("Software / firmware", isi(a.versiPerangkatLunak))}
            {a.statusOperasi === "Tidak beroperasi" && a.alasanTidakOperasi && baris("Alasan tidak beroperasi", a.alasanTidakOperasi)}
          </dl>
        </section>
        <section className="kaca panel" aria-label="Pendanaan dan operasional">
          <h2>Pendanaan &amp; operasional</h2>
          <dl>
            {baris("Status kepemilikan", isi(a.statusKepemilikan))}
            {baris("Sumber dana", isi(a.pendanaan))}
            {baris("Harga perolehan", fmtRp(a.hargaPerolehan))}
            {baris("Umur manfaat", a.usiaTeknis ? <>{a.usiaTeknis} tahun{umur !== null ? <span className="redup"> · usia kini {umur} tahun</span> : null}</> : "—")}
            {baris("Nilai sisa (garis lurus)", rasioSisa !== null && a.hargaPerolehan ? <>{fmtRp(Math.round(a.hargaPerolehan * rasioSisa))} <span className="redup">({(rasioSisa * 100).toFixed(1).replace(".", ",")} %)</span></> : "—")}
            {baris("Penanggung jawab", a.penanggungJawab ? <>{a.penanggungJawab}{a.kontakPenanggungJawab ? <span className="redup block">{a.kontakPenanggungJawab}</span> : null}</> : "—")}
            {baris("Pengguna alat", isi(a.penggunaAlat))}
            {baris("Kontrak servis", a.kontrakServis ? <>{a.kontrakServis}{a.kontrakServisSampai ? <span className="redup block">berlaku s.d. {fmtTgl(a.kontrakServisSampai)}</span> : null}</> : "—")}
            {baris("Terakhir diinventarisasi", a.tanggalInventarisasi ? fmtTgl(a.tanggalInventarisasi) : "—")}
          </dl>
        </section>
      </div>

      <section className="kaca panel" aria-label="Nilai EM">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="!mb-0">Nilai Equipment Management</h2>
          <span className="redup2 text-[12px]">EM = F + A + M + H (Permenkes 65/2016)</span>
          <span className="ml-auto angka" style={{ color: e.total != null && e.total >= AMBANG_EM ? "var(--aksen)" : undefined }}>{e.total ?? "—"}</span>
        </div>
        <p className="redup mb-3 text-[13px]">
          {e.total == null ? "Belum dinilai." : e.total >= AMBANG_EM ? `Masuk program terjadwal: inspeksi ${labelInterval(e.interval).toLowerCase()} (dari nilai EM), pemeliharaan terencana ${labelInterval(e.intervalPm).toLowerCase()} (dari skor M).` : `Di bawah ${AMBANG_EM}: tidak dijadwalkan, dipantau saat pakai.`}
          {" "}H = {e.h}, {e.asalH === "awal" ? `dari skor awal teknisi, karena data perbaikan di sistem belum 30 bulan (hitungan otomatis saat ini ${e.hOtomatis})` : `dihitung otomatis: ${faktorRiwayat(e.kerusakan).label.toLowerCase()}`}; {e.kerusakan} perbaikan dalam 30 bulan.
        </p>
        {a.riwayatEm[0] && (
          <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px]">
            {a.riwayatEm[0].divalidasiPada ? <Lencana t={`Divalidasi ${a.riwayatEm[0].divalidasiOleh}, ${fmtTgl(a.riwayatEm[0].divalidasiPada)}`} nada="hijau" /> : <Lencana t="Belum divalidasi kepala instalasi" nada="kuning" />}
            {e.hAwal == null && <Lencana t="Skor H awal belum diisi" nada="kuning" />}
            {validator && !a.riwayatEm[0].divalidasiPada && <FormAksi aksi={validasiEm} sukses="Nilai EM divalidasi." className="flex flex-wrap items-center gap-2"><input type="hidden" name="rid" value={a.riwayatEm[0].id} /><button className="kapsul utama !h-7">Validasi nilai EM {a.riwayatEm[0].total}</button></FormAksi>}
          </div>
        )}
        {teknisi ? (
          <FormAksi aksi={simpanEm} sukses="Nilai EM tersimpan." className="grid gap-3 md:grid-cols-5">
            <input type="hidden" name="alatId" value={a.id} />
            <div><label className="lbl" htmlFor="f">Fungsi alat (F)</label><select id="f" name="f" defaultValue={a.emFungsi ?? ""} required><option value="" disabled>Pilih…</option>{FUNGSI_ALAT.map((p) => <option key={p.nilai} value={p.nilai}>{p.nilai} — {p.label}</option>)}</select></div>
            <div><label className="lbl" htmlFor="a">Risiko aplikasi (A)</label><select id="a" name="a" defaultValue={a.emRisiko ?? ""} required><option value="" disabled>Pilih…</option>{RISIKO_FISIK.map((p) => <option key={p.nilai} value={p.nilai}>{p.nilai} — {p.label}</option>)}</select></div>
            <div><label className="lbl" htmlFor="m">Kebutuhan pemeliharaan (M)</label><select id="m" name="m" defaultValue={a.emPemeliharaan ?? ""} required><option value="" disabled>Pilih…</option>{KEBUTUHAN_PEMELIHARAAN.map((p) => <option key={p.nilai} value={p.nilai}>{p.nilai} — {p.label}</option>)}</select></div>
            <div><label className="lbl" htmlFor="hAwal">Riwayat kerusakan awal (H)</label><select id="hAwal" name="hAwal" defaultValue={a.emRiwayatAwal ?? ""}><option value="">Belum diisi</option>{RIWAYAT_AWAL.map((p) => <option key={p.nilai} value={p.nilai}>{p.nilai > 0 ? `+${p.nilai}` : p.nilai} — {p.label}</option>)}</select></div>
            <div className="flex items-end"><button className="kapsul utama w-full">Simpan & hitung EM</button></div>
          </FormAksi>
        ) : <p className="redup text-[13px]">F {e.f ?? "—"} · A {e.a ?? "—"} · M {e.m ?? "—"} · H {e.h}</p>}
        {a.riwayatEm.length > 0 && (
          <details className="mt-3 text-[13px]"><summary className="tautan cursor-pointer">Riwayat nilai EM ({a.riwayatEm.length})</summary>
            <div className="overflow-x-auto"><table className="tabel mt-2"><thead><tr><th>Waktu</th><th>F</th><th>A</th><th>M</th><th>H</th><th>EM</th><th>Inspeksi</th><th>Sebab</th><th>Validasi</th></tr></thead>
              <tbody>{a.riwayatEm.map((r) => <tr key={r.id}><td>{fmtTgl(r.waktu)}</td><td>{r.fungsi}</td><td>{r.aplikasi}</td><td>{r.pemeliharaan}</td><td>{r.riwayat}</td><td className="font-semibold">{r.total}</td><td>{labelInterval(r.intervalBulan)}</td><td className="redup">{r.sebab}</td><td className="redup">{r.divalidasiPada ? `${r.divalidasiOleh}, ${fmtTgl(r.divalidasiPada)}` : "—"}</td></tr>)}</tbody></table></div>
          </details>
        )}
      </section>

      <section id="dokumen" className="kaca panel scroll-mt-20" aria-label="Dokumen alat">
        <div className="mb-2 flex flex-wrap items-baseline gap-2">
          <h2 className="!mb-0">Dokumen alat</h2>
          <span className="redup2 text-[12px]">Dokumen penerimaan, pendukung, dan sertifikat kalibrasi terbaru.</span>
          {teknisi && <Link href={kelolaDokumen} className="kapsul ml-auto !h-7">Unggah / kelola dokumen</Link>}
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {KELOMPOK_DOKUMEN_ALAT.map((g) => (
            <div key={g.kode}>
              <p className="mb-1.5 text-[13px] font-semibold">{g.judul}</p>
              <ul className="space-y-1.5 text-[13px]">
                {JENIS_DOKUMEN_ALAT.filter((j) => j.kelompok === g.kode).map((j) => {
                  if (j.dariKalibrasi) {
                    return (
                      <li key={j.kode} className="flex flex-wrap items-baseline gap-x-2">
                        <span className="redup w-36 shrink-0">{j.singkat}</span>
                        {sertifikat ? <a className="tautan" href={`/api/kalibrasi/${sertifikat.id}/sertifikat`} target="_blank" rel="noopener">{sertifikat.namaBerkas ?? "Sertifikat"}</a> : <span className="redup2">belum ada</span>}
                        {sertifikat && <span className="redup2 text-[11px]">{fmtTgl(sertifikat.tanggal)}</span>}
                      </li>
                    );
                  }
                  const ada = a.dokumen.filter((d) => d.jenis === j.kode);
                  return (
                    <li key={j.kode} className="flex flex-wrap items-baseline gap-x-2">
                      <span className="redup w-36 shrink-0">{j.singkat}</span>
                      {ada.length === 0 ? <span className="redup2">belum ada</span> : (
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          {ada.map((d) => (
                            <span key={d.id} className="min-w-0">
                              <a className="tautan break-all" href={`/api/alat/dokumen/${d.id}`} target="_blank" rel="noopener">{d.namaBerkas}</a>
                              <span className="redup2 text-[11px]"> · {fmtByte(d.ukuran)}{d.nomor ? ` · No. ${d.nomor}` : ""}{d.tanggal ? ` · ${fmtTgl(d.tanggal)}` : ""}</span>
                            </span>
                          ))}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="kalibrasi" className="kaca panel scroll-mt-20" aria-label="Pengujian dan kalibrasi">
        <div className="mb-2 flex flex-wrap items-baseline gap-2">
          <h2 className="!mb-0">Pengujian &amp; kalibrasi</h2>
          <span className="redup2 text-[12px]">{kal ? `Terakhir ${fmtTgl(kal.tanggal)} oleh ${kal.kalibrator}` : "Belum ada catatan."}</span>
          {teknisi && <Link href="/imms/kalibrasi" className="kapsul ml-auto !h-7">Kalibrasi</Link>}
        </div>
        {a.kalibrasi.length > 0 && (
          <div className="overflow-x-auto"><table className="tabel"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Lembaga</th><th>No. sertifikat</th><th>Hasil</th><th>Berlaku s.d.</th><th>Sertifikat</th></tr></thead>
            <tbody>{a.kalibrasi.map((k) => (
              <tr key={k.id}>
                <td className="whitespace-nowrap">{fmtTgl(k.tanggal)}</td><td>{k.jenis}</td><td>{k.kalibrator}</td>
                <td className="break-all text-[12px]">{k.nomorSertifikat ?? "—"}</td>
                <td><Lencana t={k.laik ? "Laik" : "Tidak laik"} nada={k.laik ? "hijau" : "merah"} /></td>
                <td className="whitespace-nowrap">{fmtTgl(k.berlakuSampai)}</td>
                <td>{k.berkas ? <a className="tautan" href={`/api/kalibrasi/${k.id}/sertifikat`} target="_blank" rel="noopener">Buka</a> : "—"}</td>
              </tr>
            ))}</tbody></table></div>
        )}
      </section>

      <section id="pekerjaan" className="kaca panel scroll-mt-20" aria-label="Riwayat pekerjaan">
        <h2>Riwayat pekerjaan &amp; pemeliharaan</h2>
        {a.jadwal.length > 0 && (
          <div className="mb-3 rounded-xl border border-[var(--garis,rgba(0,0,0,.08))] p-3 text-[13px]">
            <p className="mb-1 font-semibold">Jadwal aktif</p>
            {a.jadwal.map((j) => <p key={j.id}><b>{j.jenisKegiatan ? labelKegiatan(j.jenisKegiatan) : namaJadwal(j.nama)}</b>{j.jenisKegiatan && !j.divalidasiPada ? <span className="redup"> (belum divalidasi)</span> : null} · tiap {j.intervalHari} hari · berikutnya <b>{fmtTgl(j.berikutnya)}</b>{j.terakhir ? <span className="redup"> · terakhir {fmtTgl(j.terakhir)}</span> : null}</p>)}
          </div>
        )}
        {a.perintah.length === 0 ? <p className="redup text-[13px]">Belum ada perintah kerja.</p> : (
          <div className="space-y-2">
            {kelompokKerja.filter((k) => k.daftar.length > 0).map((k, i) => (
              <details key={k.kode} open={i === 0} className="rounded-xl border border-[var(--garis,rgba(0,0,0,.08))] p-3">
                <summary className="cursor-pointer text-[13px] font-semibold">{k.judul} <span className="redup2 font-normal">({k.daftar.length}) · {k.ket}</span></summary>
                <div className="mt-2 overflow-x-auto"><table className="tabel"><thead><tr><th>Nomor</th><th>Uraian / tindakan</th><th>Pelaksana</th><th>Status</th><th>Uji fungsi</th><th>Tanggal</th><th>Biaya</th></tr></thead>
                  <tbody>{k.daftar.map((w) => (
                    <tr key={w.id}>
                      <td className="whitespace-nowrap"><Link className="tautan" href={`/imms/perbaikan/${w.nomor}`}>{w.nomor}</Link>{w.simgpsRecordId && <div className="redup2 text-[11px]">SIMGPS{w.simgpsRecordId.startsWith("pm:") && <> · <a className="tautan" href={`/api/simgps/lembar-kerja/${w.id}`} target="_blank" rel="noopener">lembar kerja</a></>}</div>}</td>
                      <td className="min-w-[220px] max-w-[360px]"><div className="line-clamp-2">{w.deskripsi}</div>{w.tindakan && <div className="redup line-clamp-2 text-[12px]">{w.tindakan}</div>}</td>
                      <td className="text-[12px]">{w.teknisi?.nama ?? w.pelaksana ?? "—"}</td>
                      <td><Lencana t={w.status} /></td><td><Lencana t={w.ujiFungsi} /></td>
                      <td className="redup whitespace-nowrap text-[12px]">{fmtTgl(w.tanggalMulai ?? w.createdAt)}{w.tanggalSelesai && fmtTgl(w.tanggalSelesai) !== fmtTgl(w.tanggalMulai ?? w.createdAt) ? <div>→ {fmtTgl(w.tanggalSelesai)}</div> : null}</td>
                      <td className="whitespace-nowrap text-[12px]">{w.biaya ? fmtRp(w.biaya) : "—"}</td>
                    </tr>
                  ))}</tbody></table></div>
              </details>
            ))}
            {a.perintah.length >= 200 && <p className="redup2 text-[12px]">Menampilkan 200 pekerjaan terbaru.</p>}
          </div>
        )}
      </section>

      <section id="pelatihan" className="kaca panel scroll-mt-20" aria-label="Riwayat pelatihan">
        <div className="mb-2 flex flex-wrap items-baseline gap-2">
          <h2 className="!mb-0">Pelatihan pengguna (pemeliharaan promotif)</h2>
          {teknisi && <Link href={`/imms/promotif?alat=${a.id}`} className="kapsul ml-auto !h-7">Catat pelatihan</Link>}
        </div>
        {a.pelatihan.length === 0 ? <p className="redup2 text-[13px]">Belum ada pelatihan untuk alat ini.</p> : (
          <div className="overflow-x-auto"><table className="tabel"><thead><tr><th>Tanggal</th><th>Materi</th><th>Pemateri</th><th>Peserta</th></tr></thead>
            <tbody>{a.pelatihan.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{fmtTgl(p.tanggal)}</td><td>{p.materi}</td><td>{p.pemateri}</td><td>{p.peserta} orang</td></tr>)}</tbody></table></div>
        )}
      </section>

      <section id="keluhan" className="kaca panel scroll-mt-20" aria-label="Laporan kerusakan">
        <h2>Laporan kerusakan</h2>
        {a.permintaan.length === 0 ? <p className="redup text-[13px]">Belum ada laporan kerusakan untuk alat ini.</p> : (
          <div className="overflow-x-auto"><table className="tabel"><thead><tr><th>Nomor</th><th>Keluhan</th><th>Prioritas</th><th>Status</th><th>Perintah kerja</th><th>Tanggal</th></tr></thead>
            <tbody>{a.permintaan.map((p) => (
              <tr key={p.nomor}>
                <td className="whitespace-nowrap"><Link className="tautan" href={`/imms/keluhan/${p.nomor}`}>{p.nomor}</Link></td>
                <td className="max-w-[360px]"><div className="line-clamp-2">{p.keluhan}</div></td>
                <td><Lencana t={p.prioritas} /></td><td><Lencana t={statusLaporan(p)} /></td>
                <td>{p.perintah ? <Link className="tautan" href={`/imms/perbaikan/${p.perintah.nomor}`}>{p.perintah.nomor}</Link> : "—"}</td>
                <td className="redup whitespace-nowrap text-[12px]">{fmtTgl(p.createdAt)}</td>
              </tr>
            ))}</tbody></table></div>
        )}
      </section>

      <section id="lokasi" className="kaca panel scroll-mt-20" aria-label="Riwayat lokasi">
        <h2>Riwayat lokasi (relokasi &amp; mutasi)</h2>
        {a.mutasi.length === 0 ? <p className="redup text-[13px]">Belum pernah dipindahkan lewat STARS.</p> : (
          <ul className="space-y-1 text-[13px]">{a.mutasi.map((m) => (
            <li key={m.nomor}><span className="font-mono text-[12px]">{m.nomor}</span> · {m.jenis} · <b>{m.status}</b> · {m.dariUnit}{m.dariRuangan ? ` / ${m.dariRuangan}` : ""} → {m.keUnit}{m.keRuangan ? ` / ${m.keRuangan}` : ""} <span className="redup">· {fmtTgl(m.diterimaPada ?? m.createdAt)}</span></li>
          ))}</ul>
        )}
      </section>

      {catatanSimgps.length > 0 && (
        <section id="simgps" className="kaca panel scroll-mt-20" aria-label="Catatan SIMGPS">
          <h2>Catatan SIMGPS</h2>
          <p className="redup2 -mt-1 mb-3 text-[12px]">Jadwal, inspeksi, komplain, dan kondisi dari SIMGPS (sinkron hanya-baca). Preventive selesai tampil di riwayat pekerjaan.</p>
          <div className="grid gap-4 md:grid-cols-2">
            {JENIS_SIMGPS.map(({ jenis, label }) => {
              const daftar = catatanSimgps.filter((c) => c.jenis === jenis);
              if (!daftar.length) return null;
              return (
                <div key={jenis}>
                  <p className="mb-1 text-[13px] font-semibold">{label} <span className="redup2 font-normal">({daftar.length}{daftar.length > 5 ? ", 5 terbaru" : ""})</span></p>
                  <ul className="space-y-1.5 text-[12px]">{daftar.slice(0, 5).map((c) => (
                    <li key={c.id}><span className="redup">{c.tanggal ? fmtTgl(c.tanggal) : "tanpa tanggal"}</span>{c.status && <> · <Lencana t={c.status} /></>}{c.ringkas && <div className="line-clamp-3 whitespace-pre-line">{c.ringkas}</div>}</li>
                  ))}</ul>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
