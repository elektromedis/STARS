import Link from "next/link";
import { atau, isiTempat, TEKS_BAWAAN as B, urlMedia, type EmasCms } from "@/lib/emas-cms";
import { BABAK, BAGIAN, CONTOH_EM, JADWAL_CONTOH, judulTenang, LEWAT_CONTOH, TTD } from "./isi";
import { GAMBAR_LANGKAH, GAMBAR_PETAK } from "./gambar";
import { KakiMenu, PilMenu } from "./menu-konteks";
import { PemasangGerak } from "./pemasang";
import { GaleriEmas } from "../galeri-emas";

export type Ringkas = { kunci: string; judul: string; nilai: string; ket: string; href?: string; nada?: "merah" | "kuning" };
export type Perbaikan = { nomor: string; nama: string; prioritas: string; nada: string; batas: string; lewat: boolean };

export const Panah = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

/** Bagian berisi angka nyata: dipasang tepat di bawah hero untuk petugas, dan di bawah cerita untuk pengunjung. */
function Ringkasan({ kartu, indikator, judulIndikator, perbaikan, judulPerbaikan, urutan }: { kartu: Ringkas[]; indikator: Ringkas[]; judulIndikator: string; perbaikan: Perbaikan[] | null; judulPerbaikan: string; urutan: number }) {
  if (!kartu.length && !indikator.length && !perbaikan) return null;
  const Isi = ({ k }: { k: Ringkas }) => <><span>{k.judul}</span><strong data-hitung="" data-nada={k.nada}>{k.nilai}</strong><small>{k.ket}</small></>;
  return (
    <section className="eb-band eb-ringkas" id="eb-angka" aria-label="Angka saat ini" data-hal-beranda="ringkas" style={{ order: urutan }}>
      {kartu.length > 0 && <ul className="eb-angka">{kartu.map((k) => <li key={k.kunci}>{k.href ? <Link href={k.href}><Isi k={k} /></Link> : <div><Isi k={k} /></div>}</li>)}</ul>}
      {indikator.length > 0 && <><h3>{judulIndikator} <small>WHO IMMIS 2025</small></h3><ul className="eb-angka eb-lima">{indikator.map((k) => <li key={k.kunci}><div><Isi k={k} /></div></li>)}</ul></>}
      {perbaikan && <div className="eb-kerja"><h3>{judulPerbaikan} <Link href="/imms/perbaikan">Semua</Link></h3>
        {perbaikan.length === 0 ? <p>Tidak ada perbaikan terbuka.</p> : <ul>{perbaikan.map((w) => (
          <li key={w.nomor}><Link href={`/imms/perbaikan/${w.nomor}`}>{w.nomor}</Link><span>{w.nama}</span><i className={`lencana ${w.nada}`}>{w.prioritas}</i><b data-lewat={w.lewat ? "1" : undefined}>{w.lewat ? "lewat batas " : "batas "}{w.batas}</b></li>
        ))}</ul>}</div>}
    </section>
  );
}

/**
 * Beranda versi 2.0.0 dan 3.0.0. Susunan sama; warna dan bahan (polos / kaca cair) diatur beranda.css lewat data-versi.
 * Semua teks CMS yang ada di versi 1.0.0 tetap dipakai: nama, slogan, instansi, cerita, langkah lapor, judul kartu, galeri, dan bagian yang ditampilkan.
 */
export function BerandaBaru({ c, masuk, dosen, nilai, kartu, indikator, perbaikan, galeri, pemberitahuan }: {
  c: EmasCms; masuk: boolean; dosen: boolean; nilai: Record<string, string | number>; kartu: Ringkas[]; indikator: Ringkas[]; perbaikan: Perbaikan[] | null; galeri: React.ReactNode; pemberitahuan?: React.ReactNode;
}) {
  const be = c.beranda, nama = atau(c.identitas.nama, B.nama), kepanjangan = atau(c.identitas.kepanjangan, B.kepanjangan);
  const posisi = (k: string) => c.beranda.urutan.indexOf(k) + 1;
  const fotoHamilton = c.media.item.filter((m) => m.halaman6 && m.jenis === "foto" && !m.aset).map((m) => ({
    id: m.id, src: urlMedia(m.berkas), jenis: "foto" as const, judul: m.judul || "Hamilton C3", keterangan: m.keterangan,
  }));
  const halamanHamilton = fotoHamilton.length > 0 ? <div data-hal-beranda="hamilton" style={{ order: posisi("hamilton") }}>
    {fotoHamilton.length > 1
      ? <GaleriEmas judul="Ventilator Hamilton C3" keterangan="Foto unit RSUD Cipayung, digulir untuk melihat sudut alat. Foto ditampilkan utuh." item={fotoHamilton} otomatis={false} durasi={7} suara={false} tampilan="scroll" scrollLayar={3} />
      : <section className="eb-hamilton" id="eb-hamilton" aria-labelledby="eb-hamilton-title">
        <img src={fotoHamilton[0].src} alt="Ventilator Hamilton C3 RSUD Cipayung" />
        <div className="eb-hamilton-kata"><p>HALAMAN 6 · VENTILATOR</p><h2 id="eb-hamilton-title">Hamilton C3.</h2><span>Foto ditampilkan utuh pada latar gelap.</span></div>
      </section>}
  </div> : null;
  const kisah = B.kisah.map((k, i) => ({ kata: atau(c.kisah[i]?.kata, k.kata), judul: atau(c.kisah[i]?.judul, k.judul), teks: isiTempat(atau(c.kisah[i]?.teks, k.teks), nilai) }));
  const kalimat = kisah.map((k) => k.judul.replace(/[.\s]+$/, "") + ".").join(" ").split(/\s+/);
  const langkah = B.lapor.langkah.map((l, i) => ({ judul: atau(c.lapor.langkah[i]?.judul, l.judul), rinci: atau(c.lapor.langkah[i]?.rinci, l.rinci).split("\n").map((x) => x.trim()).filter(Boolean), media: c.lapor.langkah[i]?.media ?? "" }));
  const ringkasan = <Ringkasan kartu={be.tampilKartu ? kartu : []} indikator={be.tampilIndikator ? indikator : []} perbaikan={be.tampilPerbaikan ? perbaikan : null} judulIndikator={atau(be.judulIndikator, B.judulIndikator)} judulPerbaikan={atau(be.judulPerbaikan, B.judulPerbaikan)} urutan={posisi("ringkas")} />;
  const adaRingkas = (be.tampilKartu && kartu.length > 0) || (be.tampilIndikator && indikator.length > 0) || Boolean(be.tampilPerbaikan && perbaikan);
  return (
    // data-tampak: seluruh Beranda langsung tampil, tidak menunggu pengamat gulir halaman biasa (kisah-gulir.tsx).
    <div><div className="eb" data-tampak="1">
      <div className="eb-lokal">
        <div className="eb-bar">
          <a href="#eb-atas" className="eb-nama">{nama}</a>
          <nav aria-label="Bagian halaman">
            {adaRingkas && <a href="#eb-angka">Angka</a>}<a href="#eb-sorotan">Sorotan</a><a href="#eb-dekat">Lihat dekat</a>{be.tampilKisah && <a href="#eb-isi">Isi alat</a>}<a href="#eb-fitur">Fitur</a><a href="#eb-lapor">Cara lapor</a>
            <i className="eb-garis" aria-hidden="true" />
          </nav>
          <button type="button" className="eb-ikon eb-panah" aria-expanded="false" aria-label="Daftar bagian"><Panah d="m5 9 7 7 7-7" /></button>
          <Link className="eb-pil kecil" href="/imms/lapor">Lapor</Link>
        </div>
      </div>

      {pemberitahuan && <div style={{ order: 0 }}>{pemberitahuan}</div>}
      {c.media.posisi === "atas" && galeri && <div className="eb-galeri" data-hal-beranda="galeri" style={{ order: posisi("galeri") }}>{galeri}</div>}

      <section className="eb-hero" id="eb-atas" aria-labelledby="eb-h1" data-hal-beranda="hero" style={{ order: posisi("hero") }}>
        <div className="eb-kata">
          {dosen && <p className="eb-dosen">{atau(be.labelDosen, B.labelDosen)}</p>}
          <p className="eb-siapa">{c.tampilan.logoInstansi && <img src={urlMedia(c.tampilan.logoInstansi)} alt={c.identitas.instansi || "Logo instansi"} />}<span><b>{nama}</b> {kepanjangan}{c.identitas.instansi && <>, {c.identitas.instansi}</>}</span></p>
          <h1 id="eb-h1">{judulTenang(atau(c.identitas.tagline, B.tagline))}</h1>
          <p className="eb-aksi">
            {masuk ? <><PilMenu href="/imms/inventaris" teks="Inventaris alat" /><PilMenu href="/imms/keluhan" teks="Laporan keluhan" kelas="garisan" /></>
              : <><Link className="eb-pil" href="/imms/lapor">{atau(be.tombolUtama, B.tombolUtama).replace(/\s*›\s*$/, "")}</Link><Link className="eb-pil garisan" href="/imms/riwayat">Lacak laporan</Link></>}
          </p>
        </div>
        <canvas className="eb-k-hero" role="img" aria-label="Monitor pasien GE B650 dan CARESCAPE ONE, tiga dimensi, dengan stiker QR dan stiker kalibrasi" />
      </section>

      {c.media.posisi === "bawah-hero" && galeri && <div className="eb-galeri" data-hal-beranda="galeri" style={{ order: posisi("galeri") }}>{galeri}</div>}
      {masuk && ringkasan}

      <section className="eb-band" id="eb-sorotan" aria-labelledby="eb-hs" data-hal-beranda="sorotan" style={{ order: posisi("sorotan") }}>
        <h2 id="eb-hs">Sorotan.</h2>
        <div className="eb-rel eb-rel-sorotan" tabIndex={0} role="group" aria-label="Galeri sorotan">
          <article className="eb-kartu k1"><p><b>Lapor tanpa akun.</b> Pindai stiker QR, tulis masalahnya, kirim.</p>
            <div className="eb-hp"><div className="eb-hp-isi"><small>Lapor kerusakan</small><strong>Monitor pasien</strong><span>ICU, bed 3</span><div className="eb-gelem a">Layar sering mati sendiri.</div><div className="eb-gelem b">Sejak tadi pagi.</div><em>Kirim laporan</em></div></div></article>
          <article className="eb-kartu k2"><p><b>Nilai EM dihitung otomatis.</b> Alat sering rusak, nilainya naik.</p>
            <div className="eb-batang"><hr /><small>Contoh. Batas program {nilai.ambang}</small>{CONTOH_EM.map(([n, v, naik], k) => <div key={n} className={naik ? "naik" : undefined} style={{ "--n": v, "--k": k } as React.CSSProperties}>{v}<span>{n}</span></div>)}</div></article>
          <article className="eb-kartu k3"><p><b>Jadwal setahun terlihat.</b> Yang lewat tanggal langsung menonjol.</p>
            <div className="eb-tahun">{Array.from({ length: 48 }, (_, k) => <i key={k} className={k === LEWAT_CONTOH ? "l" : JADWAL_CONTOH.includes(k) ? "j" : undefined} style={{ "--k": k } as React.CSSProperties} />)}{[..."JFMAMJJASOND"].map((b, i) => <b key={i}>{b}</b>)}</div></article>
          <article className="eb-kartu k4"><p><b>Tanda tangan sampai tuntas.</b> Pelapor, teknisi, lalu penanggung jawab ruangan.</p>
            <div className="eb-kertas"><strong>Laporan kerusakan</strong><i /><i /><i className="pendek" /><div className="eb-ttd">{TTD.map(([n, d]) => <span key={n}><svg viewBox="0 0 90 40" aria-hidden="true"><path pathLength={1} d={d} /></svg>{n}</span>)}</div></div></article>
        </div>
        <div className="eb-kendali"><div className="eb-titik" role="group" aria-label="Pilih sorotan">{[1, 2, 3, 4].map((i) => <button key={i} type="button" aria-label={`Sorotan ${i}`}><i /></button>)}</div>
          <button type="button" className="eb-bulat eb-putar" data-keadaan="jeda" aria-label="Jeda galeri"><svg viewBox="0 0 24 24" aria-hidden="true"><path className="jeda" d="M9 6v12M15 6v12" /><path className="main" d="M8 5.5v13l10.5-6.5z" fill="currentColor" /><path className="ulang" d="M5 12a7 7 0 1 0 2.4-5.3M5 4v4h4" /></svg></button></div>
      </section>

      <section className="eb-band eb-tanpa-bawah" id="eb-dekat" aria-labelledby="eb-hd" data-hal-beranda="dekat" style={{ order: posisi("dekat") }}><h2 id="eb-hd">Lihat lebih dekat.</h2></section>
      <section className="eb-dekat" aria-label="Penampil alat" data-hal-beranda="dekat" style={{ order: posisi("dekat") }}>
        <canvas className="eb-k-dekat" role="img" aria-label="Monitor pasien, berputar ke bagian yang dipilih" />
        <ul className="eb-pilihan">{BAGIAN.map((b) => <li key={b.n}><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M12 8v8M8 12h8" /></svg>{b.n}</button><p><b>{b.n}.</b> {b.t}</p></li>)}</ul>
        <div className="eb-arah"><button type="button" className="eb-bulat eb-naik" aria-label="Bagian sebelumnya"><Panah d="m5 15 7-7 7 7" /></button><button type="button" className="eb-bulat eb-turun" aria-label="Bagian berikutnya"><Panah d="m5 9 7 7 7-7" /></button></div>
        <button type="button" className="eb-bulat eb-tutup" aria-label="Tutup" hidden><Panah d="m6 6 12 12M18 6 6 18" /></button>
      </section>

      {halamanHamilton}
      {be.tampilKisah && <>
        <section className="eb-paku" id="eb-isi" aria-label="Isi alat, terbuka saat digulir" data-hal-beranda="isi" style={{ order: posisi("isi") }}>
          <div className="eb-lengket">
            <canvas className="eb-k-isi" role="img" aria-label="Monitor pasien terurai: rangka, layar, papan nilai, baterai, dan bodi belakang" />
            <div className="eb-babak">{BABAK.map((b) => <div key={b.j}><h2>{b.j}</h2><p>{b.t}</p></div>)}</div>
          </div>
        </section>
        <section className="eb-nyala" aria-label={`Cerita ${nama}`} data-hal-beranda="isi" style={{ order: posisi("isi") }}>
          <p className="eb-nyala-teks">{kalimat.map((k, i) => <span key={i}>{k}{i < kalimat.length - 1 ? " " : ""}</span>)}</p>
          <div className="eb-tiga">{kisah.map((k) => <div key={k.kata}><h3>{judulTenang(k.kata)}</h3><p>{k.teks}</p></div>)}</div>
        </section>
      </>}

      {!masuk && ringkasan}

      <section className="eb-band" id="eb-fitur" aria-labelledby="eb-hf" data-hal-beranda="fitur" style={{ order: posisi("fitur") }}><h2 id="eb-hf">Semua pekerjaan, satu layar.</h2>
        <div className="eb-petak">
          <article className="p1"><h3>Inventaris</h3><p>Semua alat, satu daftar.</p><PilMenu href="/imms/inventaris" nama="Inventaris" />{GAMBAR_PETAK.inventaris}</article>
          <article className="p2"><h3>Kalibrasi</h3><p>Tanggalnya diingatkan, sertifikatnya tersimpan.</p><PilMenu href="/imms/kalibrasi" nama="Kalibrasi" />{GAMBAR_PETAK.kalibrasi}</article>
          <article className="p3"><h3>Suku cadang</h3><p>Stok menipis langsung terlihat.</p><PilMenu href="/imms/suku-cadang" nama="Suku cadang" />{GAMBAR_PETAK.suku}</article>
          <article className="p4"><h3>Laporan</h3><p>Indikator bulan ini, siap cetak.</p><PilMenu href="/imms/laporan" nama="Laporan" />{GAMBAR_PETAK.laporan}</article>
        </div>
      </section>

      <section className="eb-band eb-lapor" id="eb-lapor" aria-labelledby="eb-hl" data-hal-beranda="lapor" style={{ order: posisi("lapor") }}>
        <h2 id="eb-hl">Lapor dalam tiga langkah.</h2>
        <div className="eb-segmen" role="tablist" aria-label="Langkah lapor"><i aria-hidden="true" />{langkah.map((l, i) => <button key={i} type="button" role="tab" id={`eb-t${i}`} aria-controls={`eb-l${i}`} aria-selected={i === 0}>{l.judul}</button>)}</div>
        <div className="eb-rel eb-langkah" tabIndex={0} role="group" aria-label="Isi langkah">
          {langkah.map((l, i) => <article key={i} role="tabpanel" id={`eb-l${i}`} aria-labelledby={`eb-t${i}`}><div><h3>{l.judul}</h3><ul>{l.rinci.map((r) => <li key={r}>{r}</li>)}</ul></div>
            <div className="eb-adegan">{!l.media ? GAMBAR_LANGKAH[i] : /\.(mp4|webm)$/i.test(l.media) ? <video src={urlMedia(l.media)} muted loop autoPlay playsInline preload="metadata" /> : <img src={urlMedia(l.media)} alt="" loading="lazy" />}</div></article>)}
        </div>
        <p className="eb-aksi"><Link className="eb-pil" href="/imms/lapor">{atau(be.tombolUtama, B.tombolUtama).replace(/\s*›\s*$/, "")}</Link></p>
      </section>

      {c.media.posisi === "bawah" && galeri && <div className="eb-galeri" data-hal-beranda="galeri" style={{ order: posisi("galeri") }}>{galeri}</div>}
      <footer className="eb-kaki" style={{ order: 100 }}><KakiMenu /><p>{nama}. {kepanjangan}. Alur kerja: Permenkes 65/2016 dan WHO IMMIS 2025.</p></footer>
      <PemasangGerak mati={c.tampilan.animasi === "mati"} />
    </div></div>
  );
}
