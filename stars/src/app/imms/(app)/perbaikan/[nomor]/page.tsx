import { sesiImms } from "@/lib/imms-sesi";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { cukup } from "@/lib/peran";
import { urai } from "@/lib/pemeliharaan";
import { batasSelesai, fmtMenit, fmtRp, fmtTgl, menitTanggap, namaJadwal, PRIORITAS_WHO, statusTempo, TAHAP_PERBAIKAN, TARGET_TANGGAP_MENIT, tahapPerbaikan } from "@/lib/imms";
import { wewenang } from "@/lib/role";
import { statusUsulan } from "@/lib/perintah-batal";
import { NAMA_UKUR, UKUR_BAKU, type BarisUkur } from "@/lib/batas-ukur";
import { cocokkanTemplate, kuantBaris } from "@/lib/lembar-kerja";
import { FormAksi } from "@/components/imms/form-aksi";
import { LembarInspeksi } from "@/components/imms/lembar-inspeksi";
import { HapusKonfirmasi } from "@/components/imms/hapus-konfirmasi";
import { hapusPerintahImms, batalkanPerintah, mulaiPerbaikan, putusUsulan, selesaikanPerbaikan, selesaikanTerencana, simpanAnalisis, simpanInspeksi } from "@/app/imms/actions";
import { Lencana } from "@/components/imms/ui";
import { TombolCetak } from "@/components/imms/cetak";
import { DaftarBukti } from "@/components/imms/daftar-bukti";
import { UnggahBukti } from "@/components/imms/bukti";
import { PanelTtd } from "@/components/imms/panel-ttd";

type Inspeksi = Record<string, string>;
const fmtWaktu = (d: Date | null) => (d ? d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

export default async function DetailWo({ params }: { params: Promise<{ nomor: string }> }) {
  await sesiImms();
  const nomor = decodeURIComponent((await params).nomor);
  const s = await auth();
  const w = await prisma.perintahKerja.findUnique({ where: { nomor }, include: { alat: { include: { unitKerja: true, ruangan: true } }, permintaan: { include: { lampiran: { orderBy: { createdAt: "asc" } } } }, lampiran: { orderBy: { createdAt: "asc" } }, teknisi: { select: { nama: true } }, jadwal: true, lembar: true } });
  if (!w) notFound();
  if (s?.user.peran === "Viewer" && s.user.unitKerjaId && w.alat && s.user.unitKerjaId !== w.alat.unitKerjaId) notFound();
  const teknisi = cukup(s?.user.peran, "Operator"), admin = cukup(s?.user.peran, "Admin"), pimpinan = await wewenang(s?.user.id, "usulan");
  const tutup = w.status === "Selesai" || w.status === "Batal";
  const tahap = tahapPerbaikan(w), usulan = statusUsulan(w);
  const lapor = w.permintaan?.createdAt ?? w.createdAt, batas = batasSelesai(lapor, w.prioritas);
  const tanggap = menitTanggap({ lapor, analisis: w.analisisPada }), tempo = statusTempo(w);
  const lk = w.lembar ? (JSON.parse(w.lembar.data) as { emas?: Inspeksi & { sebab?: string[] }; kuantitatif?: BarisUkur[] }) : null;
  const ins: Inspeksi = w.hasilInspeksi ? JSON.parse(w.hasilInspeksi) : lk?.emas ?? {};
  // Batas uji keamanan listrik: templat Kemenkes 2021 yang cocok dengan nama alat, atau batas baku.
  const templat = w.jenis === "Inspeksi" && !tutup && w.alat ? await cocokkanTemplate(w.alat.nama) : null;
  const batasUkur = templat?.kuantitatif ? kuantBaris(templat.kuantitatif) : UKUR_BAKU;
  const baris = (k: string, v: React.ReactNode) => <div className="flex gap-3 py-1.5 text-[13px]"><dt className="redup w-44 shrink-0">{k}</dt><dd className="min-w-0 flex-1 whitespace-pre-wrap">{v || "—"}</dd></div>;
  const pil = (name: string, opsi: string[], bawaan?: string) => (
    <div className="flex flex-wrap gap-3 text-[13px]">{opsi.map((o, i) => <label key={o} className="flex items-center gap-1.5"><input type="radio" name={name} value={o} defaultChecked={bawaan ? bawaan === o : i === 0} required /> {o}</label>)}</div>
  );
  const judulJenis = w.jenis === "Korektif" ? "Perbaikan" : w.jenis === "Preventif" ? "Pemeliharaan terencana" : "Inspeksi";
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href={w.jenis === "Korektif" ? "/imms/perbaikan" : w.jenis === "Preventif" ? "/imms/terencana" : "/imms/inspeksi"} className="tautan cetak-sembunyi text-[13px]">‹ Kembali</Link>
        <h2 className="text-lg font-bold">{judulJenis} {w.nomor}</h2><Lencana t={w.status} />{w.ujiFungsi && <Lencana t={`Uji fungsi: ${w.ujiFungsi}`} nada={w.ujiFungsi === "Laik" ? "hijau" : "merah"} />}
        <div className="ml-auto flex gap-2"><TombolCetak label="Cetak lembar kerja" /></div>
      </div>
      {w.jenis === "Korektif" && w.status !== "Batal" && (
        <div className="langkah" aria-label="Tahap alur perbaikan">{TAHAP_PERBAIKAN.map((t, i) => <span key={t} className={i < tahap ? "lalu" : i === tahap ? "kini" : ""}>{i + 1}. {t}</span>)}</div>
      )}
      <section className="kaca panel" aria-label="Data perintah kerja">
        <dl className="grid md:grid-cols-2 md:gap-x-6">
          {baris("Alat", w.alat ? <Link className="tautan" href={`/imms/inventaris/${encodeURIComponent(w.alat.kode)}`}>{w.alat.nama} ({w.alat.kode})</Link> : w.deskripsi)}
          {baris("Merek / tipe / seri", w.alat && [w.alat.merek, w.alat.model, w.alat.nomorSeri].filter(Boolean).join(" · "))}
          {baris("Lokasi", w.alat && `${w.alat.unitKerja.nama}${w.alat.ruangan ? " — " + w.alat.ruangan.nama : ""}`)}
          {baris("Teknisi", w.teknisi?.nama)}
          {w.jenis === "Korektif" && baris("Prioritas", <>{PRIORITAS_WHO[w.prioritas]?.label ?? w.prioritas} · batas selesai <b style={!tutup && batas < new Date() ? { color: "var(--merah)" } : undefined}>{fmtTgl(batas)}</b></>)}
          {w.permintaan && baris("Laporan keluhan", <>{w.permintaan.nomor} oleh {w.permintaan.pelapor} — {w.permintaan.keluhan}</>)}
          {w.jenis === "Korektif" ? baris("Laporan masuk / diterima", `${fmtWaktu(lapor)} / ${fmtWaktu(w.tanggapanPada)}`) : baris("Dibuat", fmtTgl(w.createdAt))}
          {w.jenis === "Korektif" && baris("Waktu tanggap", tanggap == null ? `Belum ada analisis kerusakan (target ≤ ${TARGET_TANGGAP_MENIT} menit sejak laporan masuk)` : <>{fmtMenit(tanggap)} <Lencana t={tanggap <= TARGET_TANGGAP_MENIT ? `≤ ${TARGET_TANGGAP_MENIT} menit` : `> ${TARGET_TANGGAP_MENIT} menit`} nada={tanggap <= TARGET_TANGGAP_MENIT ? "hijau" : "kuning"} /></>)}
          {w.jenis === "Korektif" && baris("Downtime", `${fmtMenit(((w.tanggalSelesai ?? new Date()).getTime() - lapor.getTime()) / 60_000)}${w.tanggalSelesai ? "" : " (masih berjalan)"}`)}
          {w.jatuhTempo && baris("Jatuh tempo", <>{fmtTgl(w.jatuhTempo)} {tempo && w.status !== "Batal" && <Lencana t={tempo === "tepat" ? "Tepat waktu" : tempo === "terlambat" ? "Terlambat" : "Belum lewat"} nada={tempo === "tepat" ? "hijau" : tempo === "terlambat" ? "merah" : "biru"} />}</>)}
          {baris("Mulai / selesai", `${fmtTgl(w.tanggalMulai)} / ${fmtTgl(w.tanggalSelesai)}`)}
          {w.jadwal && baris("Jadwal", <>{namaJadwal(w.jadwal.nama)} (tiap {w.jadwal.intervalHari} hari){w.jadwalBelumValid && <> <Lencana t="Dari jadwal yang belum divalidasi" nada="kuning" /></>}</>)}
        </dl>
      </section>

      {w.jenis === "Korektif" && (
        <>
          {(w.analisis || w.pelaksana) && (
            <section className="kaca panel" aria-label="Analisis kerusakan">
              <h2>Analisis kerusakan & keputusan</h2>
              <dl>{baris("Analisis", w.analisis)}{baris("Dikerjakan oleh", w.pelaksana === "Pihak Ketiga" ? "Pihak ketiga (diawasi tenaga elektromedis internal)" : "Tenaga elektromedis internal")}{baris("Perlu suku cadang", w.perluSukuCadang ? "Ya" : "Tidak")}</dl>
              {w.usulanStatus && (
                <div className="mt-2 rounded-2xl p-3" style={{ background: "var(--kaca-kuat)", border: "1px solid var(--garis)" }}>
                  <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold">Usulan kepada pimpinan <Lencana t={usulan!} /></div>
                  <dl>{baris("Isi usulan", w.usulan)}{baris("Perkiraan biaya", fmtRp(w.perkiraanBiaya))}{baris("Diajukan", `${w.usulanOleh ?? "—"}, ${fmtTgl(w.usulanPada)}`)}{w.usulanCatatan && baris("Keputusan", w.usulanCatatan)}</dl>
                  {usulan === "Diajukan" && pimpinan.boleh && (
                    <FormAksi aksi={putusUsulan} sukses="Keputusan tersimpan." className="cetak-sembunyi mt-2 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="id" value={w.id} />
                      <div className="min-w-[220px] flex-1"><label className="lbl" htmlFor="catatan">Catatan pimpinan</label><input id="catatan" name="catatan" className="isian" placeholder="Wajib bila menolak" /></div>
                      <button name="putusan" value="setuju" className="kapsul utama" data-aksi="setuju">Setujui</button>
                      <button name="putusan" value="tolak" className="kapsul bahaya" data-aksi="tolak">Tolak</button>
                    </FormAksi>
                  )}
                  {usulan === "Diajukan" && !pimpinan.boleh && <p className="redup2 mt-1 text-[12px]">Menunggu keputusan pimpinan di menu Persetujuan Usulan. Langkah 4 terbuka setelah usulan disetujui.</p>}
                  {usulan === "Diajukan" && pimpinan.pengganti && <p className="redup2 mt-1 text-[12px]">Belum ada akun pimpinan, jadi admin sistem yang memutuskan.</p>}
                </div>
              )}
            </section>
          )}
          {teknisi && !tutup && w.status === "Terbuka" && w.usulanStatus !== "Diajukan" && w.usulanStatus !== "Disetujui" && (
            <section className="kaca panel cetak-sembunyi" aria-label="Form analisis">
              <h2>{w.usulanStatus === "Ditolak" ? "Analisis ulang / usulan baru" : "Pengecekan kondisi & analisis kerusakan"}</h2>
              <FormAksi aksi={simpanAnalisis} sukses="Analisis tersimpan." className="grid gap-3 md:grid-cols-2">
                <input type="hidden" name="id" value={w.id} />
                <div className="md:col-span-2"><label className="lbl" htmlFor="analisis">Analisis kerusakan</label><textarea id="analisis" name="analisis" rows={3} required defaultValue={w.analisis ?? ""} placeholder="Hasil pengecekan kondisi alat dan penyebab kerusakan" /></div>
                <div><span className="lbl">Dapat diperbaiki internal?</span>{pil("pelaksana", ["Internal", "Pihak Ketiga"], w.pelaksana ?? undefined)}</div>
                <div><span className="lbl">Perlu suku cadang?</span><label className="flex items-center gap-2 text-[13px]"><input type="checkbox" name="perluSukuCadang" value="1" defaultChecked={w.perluSukuCadang} /> Ya, perlu suku cadang</label></div>
                <div className="md:col-span-2"><label className="lbl" htmlFor="usulan">Usulan (wajib bila pihak ketiga atau perlu suku cadang)</label><textarea id="usulan" name="usulan" rows={2} defaultValue={w.usulan ?? ""} placeholder="Suku cadang yang diperlukan; atau alasan tidak dapat diperbaiki internal & jasa pihak ketiga" /></div>
                <div><label className="lbl" htmlFor="perkiraanBiaya">Perkiraan harga / jasa (Rp)</label><input id="perkiraanBiaya" name="perkiraanBiaya" type="number" min={0} step={1000} className="isian" defaultValue={w.perkiraanBiaya ?? ""} /></div>
                <div className="flex items-end"><button className="kapsul utama w-full">Simpan analisis</button></div>
                <p className="redup2 text-[11px] md:col-span-2">Bila perlu suku cadang atau pihak ketiga, usulan otomatis diajukan ke pimpinan. Bila tidak, perbaikan internal langsung dimulai.</p>
              </FormAksi>
            </section>
          )}
          {teknisi && w.status === "Terbuka" && w.usulanStatus === "Disetujui" && (
            <FormAksi aksi={mulaiPerbaikan} sukses="Perbaikan dimulai." className="cetak-sembunyi"><input type="hidden" name="id" value={w.id} /><button className="kapsul utama">Mulai perbaikan {w.pelaksana === "Pihak Ketiga" ? "(pihak ketiga, diawasi)" : ""}</button></FormAksi>
          )}
          {teknisi && w.status === "Dikerjakan" && (
            <section className="kaca panel cetak-sembunyi" aria-label="Laporan hasil perbaikan">
              <h2>Laporan hasil perbaikan & uji fungsi</h2>
              <FormAksi aksi={selesaikanPerbaikan} sukses="Hasil perbaikan tersimpan." className="grid gap-3 md:grid-cols-2">
                <input type="hidden" name="id" value={w.id} />
                <div className="md:col-span-2"><label className="lbl" htmlFor="tindakan">Hasil perbaikan</label><textarea id="tindakan" name="tindakan" rows={3} required minLength={5} placeholder="Tindakan yang dilakukan, komponen yang diganti, hasil" /></div>
                <div><label className="lbl" htmlFor="sukuCadang">Suku cadang terpakai</label><input id="sukuCadang" name="sukuCadang" className="isian" defaultValue={w.sukuCadang ?? ""} /></div>
                <div><label className="lbl" htmlFor="biaya">Biaya aktual (Rp)</label><input id="biaya" name="biaya" type="number" min={0} step={1000} className="isian" defaultValue={w.perkiraanBiaya ?? 0} /></div>
                <div><span className="lbl">Hasil uji fungsi</span>{pil("ujiFungsi", ["Laik", "Tidak laik"])}</div>
                <div className="flex items-end"><button className="kapsul utama w-full">Selesai & kembalikan ke ruangan</button></div>
                <p className="redup2 text-[11px] md:col-span-2">Setelah disimpan, riwayat kerusakan diperbarui dan nilai EM alat dihitung ulang sehingga jadwal menyesuaikan.</p>
              </FormAksi>
            </section>
          )}
          {w.status === "Selesai" && <section className="kaca panel" aria-label="Hasil"><h2>Laporan hasil perbaikan</h2><dl>{baris("Hasil", w.tindakan)}{baris("Suku cadang", w.sukuCadang)}{baris("Biaya", fmtRp(w.biaya))}{baris("Uji fungsi", w.ujiFungsi)}</dl></section>}
        </>
      )}

      {w.jenis === "Preventif" && (
        <section className="kaca panel" aria-label="Lembar kerja pemeliharaan terencana">
          <h2>Lembar kerja pemeliharaan terencana</h2>
          {tutup ? (
            <>
              <ul className="mb-2 space-y-1 text-[13px]">{urai(w.checklist).map((b) => <li key={b.tugas}>{b.selesai ? "☑" : "☐"} {b.tugas}</li>)}</ul>
              <dl>{baris("Catatan", w.tindakan)}{baris("Bahan / suku cadang", w.sukuCadang)}{baris("Biaya", fmtRp(w.biaya))}{baris("Uji fungsi", w.ujiFungsi)}</dl>
            </>
          ) : teknisi ? (
            <FormAksi aksi={selesaikanTerencana} sukses="Pemeliharaan tersimpan. Jadwal berikutnya dibuat." className="grid gap-3">
              <input type="hidden" name="id" value={w.id} />
              <fieldset className="space-y-1.5 text-[13px]"><legend className="lbl">Butir pekerjaan</legend>
                {urai(w.checklist).map((b) => <label key={b.tugas} className="flex items-start gap-2"><input type="checkbox" name="butir" value={b.tugas} defaultChecked={b.selesai} className="mt-0.5" /> {b.tugas}</label>)}</fieldset>
              <div className="grid gap-3 md:grid-cols-3">
                <div className="md:col-span-3"><label className="lbl" htmlFor="tindakan">Catatan pelaksanaan (wajib bila ada butir yang tidak dikerjakan)</label><textarea id="tindakan" name="tindakan" rows={2} /></div>
                <div><label className="lbl" htmlFor="sukuCadang">Bahan habis pakai / aksesoris diganti</label><input id="sukuCadang" name="sukuCadang" className="isian" /></div>
                <div><label className="lbl" htmlFor="biaya">Biaya (Rp)</label><input id="biaya" name="biaya" type="number" min={0} step={1000} className="isian" defaultValue={0} /></div>
                <div><span className="lbl">Uji fungsi</span>{pil("ujiFungsi", ["Laik", "Tidak laik"])}</div>
              </div>
              <button className="kapsul utama">Selesai — jadwal berikutnya dibuat otomatis</button>
            </FormAksi>
          ) : <p className="redup text-[13px]">Belum dikerjakan.</p>}
        </section>
      )}

      {w.jenis === "Inspeksi" && (
        <section className="kaca panel" aria-label="Lembar inspeksi">
          <h2>Lembar inspeksi</h2>
          {tutup ? (<>
            {lk?.emas?.kesimpulanSistem && <p className="mb-2 text-[13px]"><b>{w.lembar?.kesimpulan ?? ins.kesimpulanSistem}</b>{ins.alasanUbah ? <> — kesimpulan sistem ({ins.kesimpulanSistem.toLowerCase()}) diubah teknisi: {ins.alasanUbah}</> : lk.emas.sebab?.length ? <> — {lk.emas.sebab.join("; ")}</> : null}</p>}
            <dl className="grid md:grid-cols-2 md:gap-x-6">
              {baris("Keberadaan alat", ins.keberadaan)}{baris("Kondisi fisik", ins.kondisi)}{baris("Kelengkapan aksesoris", ins.kelengkapan)}
              {ins.pembumian && baris("Resistansi pembumian (Ω)", ins.pembumian)}{ins.arusBocor && baris("Arus bocor (µA)", ins.arusBocor)}{baris("Uji keamanan listrik", ins.keselamatan)}
              {baris("Uji unjuk kerja", ins.unjukKerja)}{baris("Alat ukur / ESA", ins.alatUkur)}{baris("Masalah ditemukan", ins.masalah)}{baris("Catatan", ins.catatan)}
            </dl>
            {Boolean(lk?.kuantitatif?.length) && <div className="mt-2 overflow-x-auto"><table className="tabel"><thead><tr><th>Hasil ukur</th><th>Batas</th><th>Nilai</th><th>Putusan</th></tr></thead>
              <tbody>{lk!.kuantitatif!.map((u, i) => <tr key={i}><td>{NAMA_UKUR[u.parameter] ?? u.parameter}</td><td>{u.kriteria || "—"}</td><td>{u.ukur}</td><td><Lencana t={u.hasil === "pass" ? "Lolos" : "Di luar batas"} nada={u.hasil === "pass" ? "hijau" : "merah"} />{u.manual && <span className="redup2 text-[11px]"> ditetapkan teknisi</span>}</td></tr>)}</tbody></table></div>}
          </>) : teknisi ? (
            <LembarInspeksi id={w.id} aksi={simpanInspeksi} template={templat?.nama ?? null} batas={batasUkur} />
          ) : <p className="redup text-[13px]">Belum dikerjakan.</p>}
        </section>
      )}

      {w.permintaan && <PanelTtd nomor={w.permintaan.nomor} pengguna={s?.user} />}
      <section className="kaca panel space-y-4" aria-label="Bukti pekerjaan">
        <h2 className="!mb-0">Bukti pekerjaan ({w.lampiran.length})</h2>
        <DaftarBukti lampiran={w.lampiran} bolehHapus={admin ? "admin" : teknisi ? "pengunggah" : false} saya={s?.user.nama ?? s?.user.email ?? null} />
        {teknisi && s?.user.peran !== "Dosen" && <div className="cetak-sembunyi"><UnggahBukti perintahId={w.id} judul="Unggah foto, video, atau dokumen pekerjaan (sebelum/sesudah, lembar kerja, berita acara)" /></div>}
        {w.permintaan && (w.permintaan.foto || w.permintaan.video || w.permintaan.lampiran.length > 0) && (<>
          <h3 className="text-[13px] font-semibold">Bukti dari laporan {w.permintaan.nomor}</h3>
          <DaftarBukti foto={w.permintaan.foto} video={w.permintaan.video} lampiran={w.permintaan.lampiran} />
        </>)}
      </section>

      {admin && !tutup && (
        <FormAksi aksi={batalkanPerintah} sukses="Perintah kerja dibatalkan." className="cetak-sembunyi flex flex-wrap gap-2"><input type="hidden" name="id" value={w.id} /><input name="alasan" placeholder="Alasan pembatalan" className="isian max-w-xs" aria-label="Alasan pembatalan" /><button className="kapsul bahaya">Batalkan perintah kerja</button></FormAksi>
      )}
      {admin && w.status !== "Selesai" && (
        <div className="cetak-sembunyi"><HapusKonfirmasi aksi={hapusPerintahImms} id={w.id} label="Hapus perintah kerja (salah input / tidak jadi)" pesan={`Hapus ${w.nomor}?${w.permintaan ? ` Laporan ${w.permintaan.nomor} tetap ada dan kembali berstatus Baru.` : ""}\n\nTindakan ini tidak bisa dibatalkan.`} /></div>
      )}
      <div className="hidden print:grid grid-cols-2 gap-8 pt-10 text-center text-[13px]"><div>Pelaksana<br /><br /><br />( {w.teknisi?.nama ?? "………………"} )</div><div>Pengguna ruangan<br /><br /><br />( ……………… )</div></div>
    </div>
  );
}
