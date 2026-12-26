import Link from "next/link";
import { atau, isiTempat, TEKS_BAWAAN as B, urlMedia, type EmasCms } from "@/lib/emas-cms";
import { Panah, type Perbaikan, type Ringkas } from "./beranda";
import { CATAT, CERITA, Deret, FOTO } from "./beranda-etalase";
import { GambarAlat } from "./gambar-alat";
import { GAMBAR_LANGKAH } from "./gambar";
import { BABAK, BAGIAN, judulTenang, RINCI_BAGIAN, type NamaGambar } from "./isi";
import { KakiMenu, PetakPintasan, PilMenu } from "./menu-konteks";
import { PemasangGerak } from "./pemasang";
import { GaleriEmas } from "../galeri-emas";
import { KalenderContoh, SimulasiEm } from "./simulasi";

const urut = (i: number) => ({ "--i": i }) as React.CSSProperties;

/**
 * Beranda versi 5.0.0 (Jelajah): gerak dari 2.0.0 (alat 3D, adegan gulir, kalimat menyala, langkah bertab) dan isi dari 4.0.0
 * (angka bergambar, pintasan, stiker, pembanding), ditambah hitungan nilai EM dan kalender yang bisa ditekan (simulasi.tsx).
 * Teks CMS, angka, galeri, dan pilihan bagian yang ditampilkan sama dengan versi lain.
 */
export function BerandaJelajah({ c, masuk, dosen, nilai, kartu, indikator, perbaikan, galeri, pemberitahuan }: {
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
  const tombolLapor = atau(be.tombolUtama, B.tombolUtama).replace(/\s*›\s*$/, "");
  const kisah = B.kisah.map((k, i) => ({ kata: atau(c.kisah[i]?.kata, k.kata), judul: atau(c.kisah[i]?.judul, k.judul), teks: isiTempat(atau(c.kisah[i]?.teks, k.teks), nilai) }));
  const kalimat = kisah.map((k) => k.judul.replace(/[.\s]+$/, "") + ".").join(" ").split(/\s+/);
  const langkah = B.lapor.langkah.map((l, i) => ({ judul: atau(c.lapor.langkah[i]?.judul, l.judul), rinci: atau(c.lapor.langkah[i]?.rinci, l.rinci).split("\n").map((x) => x.trim()).filter(Boolean), media: c.lapor.langkah[i]?.media ?? "" }));
  const angka = [...(be.tampilKartu ? kartu : []), ...(be.tampilIndikator ? indikator : [])], kerja = be.tampilPerbaikan ? perbaikan : null;
  const judulAngka = be.tampilKartu && kartu.length > 0 ? "Angka saat ini" : atau(be.judulIndikator, B.judulIndikator);
  const ringkasan = (angka.length > 0 || kerja) && (
    <section className="et-bagian" id="eb-angka" aria-label="Angka saat ini" data-hal-beranda="ringkas" style={{ order: posisi("ringkas") }}>
      {angka.length > 0 && <><h2>{judulAngka}</h2><Deret label={judulAngka}>{angka.map((k, i) => {
        const isi = <><span className="et-foto"><GambarAlat n={FOTO[k.kunci] ?? "laporan"} /></span><b>{k.judul}</b><strong data-hitung="">{k.nilai}</strong><small data-nada={k.nada}>{k.ket}</small></>;
        return <li key={k.kunci} style={urut(i)}>{k.href ? <Link href={k.href}>{isi}</Link> : <div>{isi}</div>}</li>;
      })}</Deret></>}
      {kerja && <div className="eb-kerja"><h3>{atau(be.judulPerbaikan, B.judulPerbaikan)} <Link href="/imms/perbaikan">Semua</Link></h3>
        {kerja.length === 0 ? <p>Tidak ada perbaikan terbuka.</p> : <ul>{kerja.map((w) => (
          <li key={w.nomor}><Link href={`/imms/perbaikan/${w.nomor}`}>{w.nomor}</Link><span>{w.nama}</span><i className={`lencana ${w.nada}`}>{w.prioritas}</i><b data-lewat={w.lewat ? "1" : undefined}>{w.lewat ? "lewat batas " : "batas "}{w.batas}</b></li>
        ))}</ul>}</div>}
    </section>
  );
  const petak = (g: NamaGambar, judul: string, href: string, menu = false) => ({ href, judul, menu, gambar: <GambarAlat n={g} /> });
  const pintasan = masuk
    ? [petak("monitor", "Inventaris", "/imms/inventaris", true), petak("jadwal", "Jadwal", "/imms/jadwal", true), petak("hp", "Laporan keluhan", "/imms/keluhan", true), petak("nilai", "Nilai EM", "/imms/nilai-em", true), petak("defibrilator", "Permintaan alat", "/imms/permintaan-alat", true), petak("stiker", "Lapor kerusakan", "/imms/lapor"), petak("lacak", "Lacak laporan", "/imms/riwayat"), petak("periksa", "Cara lapor", "#eb-lapor")]
    : [petak("hp", "Lapor kerusakan", "/imms/lapor"), petak("lacak", "Lacak laporan", "/imms/riwayat"), petak("periksa", "Cara lapor", "#eb-lapor"), petak("orang", "Masuk petugas", "/imms/login")];
  return (
    <div><div className="eb et ej" data-tampak="1">
      <div className="eb-lokal">
        <div className="eb-bar">
          <a href="#eb-atas" className="eb-nama">{nama}</a>
          <nav aria-label="Bagian halaman">
            {ringkasan && <a href="#eb-angka">Angka</a>}<a href="#eb-dekat">Lihat dekat</a><a href="#eb-nilai">Hitung EM</a><a href="#eb-stiker">Stiker QR</a><a href="#eb-kalender">Kalibrasi</a><a href="#eb-banding">Kertas dan {nama}</a><a href="#eb-lapor">Cara lapor</a>
            <i className="eb-garis" aria-hidden="true" />
          </nav>
          <button type="button" className="eb-ikon eb-panah" aria-expanded="false" aria-label="Daftar bagian"><Panah d="m5 9 7 7 7-7" /></button>
          <Link className="eb-pil kecil" href="/imms/lapor">Lapor</Link>
        </div>
      </div>

      {pemberitahuan && <div style={{ order: 0 }}>{pemberitahuan}</div>}
      {c.media.posisi === "atas" && galeri && <div className="eb-galeri" data-hal-beranda="galeri" style={{ order: posisi("galeri") }}>{galeri}</div>}

      <section className="eb-hero" id="eb-atas" aria-labelledby="eb-h1" data-hal-beranda="hero" style={{ order: posisi("hero") }}>
        <canvas className="eb-k-hero" role="img" aria-label="Monitor pasien GE B650 dan CARESCAPE ONE, tiga dimensi, dengan stiker QR dan stiker kalibrasi" />
        <div className="eb-kata">
          {dosen && <p className="eb-dosen">{atau(be.labelDosen, B.labelDosen)}</p>}
          <p className="et-kepala">{nama}</p>
          <h1 id="eb-h1">{judulTenang(atau(c.identitas.tagline, B.tagline))}</h1>
          <p className="et-ket">{kepanjangan}</p>
          <p className="et-aksi">
            {masuk ? <><PilMenu href="/imms/jadwal" teks="Lihat jadwal" kelas="teksan" /><PilMenu href="/imms/inventaris" teks="Inventaris alat" kelas="garisan" /></>
              : <><Link className="eb-pil teksan" href="/imms/riwayat">Lacak laporan</Link><Link className="eb-pil garisan" href="/imms/lapor">{tombolLapor}</Link></>}
          </p>
          {(c.tampilan.logoInstansi || c.identitas.instansi) && <p className="eb-siapa">{c.tampilan.logoInstansi && <img src={urlMedia(c.tampilan.logoInstansi)} alt={c.identitas.instansi || "Logo instansi"} />}{c.identitas.instansi && <span>{c.identitas.instansi}</span>}</p>}
        </div>
        <button type="button" className="et-jeda" aria-label="Jeda gerak gambar"><svg viewBox="0 0 24 24" aria-hidden="true"><path className="jeda" d="M9 7v10M15 7v10" /><path className="main" d="M9 6.5v11l8.5-5.5z" /></svg></button>
      </section>

      {c.media.posisi === "bawah-hero" && galeri && <div className="eb-galeri" data-hal-beranda="galeri" style={{ order: posisi("galeri") }}>{galeri}</div>}

      <div data-hal-beranda="pintasan" style={{ order: posisi("pintasan") }}><PetakPintasan isi={pintasan} /></div>

      {ringkasan}

      <section className="eb-band eb-tanpa-bawah" id="eb-dekat" aria-labelledby="eb-hd" data-hal-beranda="dekat" style={{ order: posisi("dekat") }}><h2 id="eb-hd">Lihat lebih dekat.</h2><p className="ej-ket">Pilih satu bagian. Seret alatnya untuk memutar.</p></section>
      <section className="eb-dekat" aria-label="Penampil alat" data-hal-beranda="dekat" style={{ order: posisi("dekat") }}>
        <canvas className="eb-k-dekat" data-putar="" role="img" aria-label="Monitor pasien, berputar ke bagian yang dipilih" />
        <ul className="eb-pilihan">{BAGIAN.map((b, i) => <li key={b.n}><button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M12 8v8M8 12h8" /></svg>{b.n}</button><div className="ej-rinci"><h3>{b.n}</h3><p>{b.t}</p><dl>{RINCI_BAGIAN[i].map(([a, d]) => <div key={a}><dt>{a}</dt><dd>{d}</dd></div>)}</dl></div></li>)}</ul>
        <div className="eb-arah"><button type="button" className="eb-bulat eb-naik" aria-label="Bagian sebelumnya"><Panah d="m5 15 7-7 7 7" /></button><button type="button" className="eb-bulat eb-turun" aria-label="Bagian berikutnya"><Panah d="m5 9 7 7 7-7" /></button></div>
        <button type="button" className="eb-bulat eb-tutup" aria-label="Tutup" hidden><Panah d="m6 6 12 12M18 6 6 18" /></button>
      </section>

      {halamanHamilton}
      {be.tampilKisah && (
        <section className="eb-paku" id="eb-isi" aria-label="Isi alat, terbuka saat digulir" data-hal-beranda="isi" style={{ order: posisi("isi") }}>
          <div className="eb-lengket">
            <canvas className="eb-k-isi" role="img" aria-label="Monitor pasien GE B650 terurai: rangka, layar, papan nilai, baterai, dan bodi belakang" />
            <div className="eb-babak">{BABAK.map((b) => <div key={b.j}><h2>{b.j}</h2><p>{b.t}</p></div>)}</div>
          </div>
        </section>
      )}

      <section className="et-kv et-gelap ej-nilai" id="eb-nilai" aria-labelledby="eb-hn" data-hal-beranda="nilai" style={{ order: posisi("nilai") }}>
        <SimulasiEm><h2 id="eb-hn">Hitung nilai EM sendiri.</h2><p>Pilih alat, lalu geser skornya. Alat yang sering rusak nilainya naik, jadwalnya lebih rapat.</p>
          <p className="et-aksi"><PilMenu href="/imms/nilai-em" teks="Nilai EM semua alat" kelas="garisan" /><PilMenu href="/imms/terencana" teks="Pemeliharaan terencana" kelas="teksan" /></p></SimulasiEm>
      </section>

      <section className="et-kv et-abu" id="eb-stiker" aria-labelledby="eb-hs" data-hal-beranda="stiker" style={{ order: posisi("stiker") }}>
        <div className="et-teks et-giliran"><h2 id="eb-hs" style={urut(0)}>Satu stiker. Semua riwayat.</h2><p style={urut(1)}>Pindai stiker di badan alat. Identitas, kalibrasi, dan perbaikannya terbuka di HP. Tidak perlu akun untuk melapor.</p>
          <p className="et-aksi" style={urut(2)}><a className="eb-pil teksan" href="#eb-lapor">Cara lapor</a><Link className="eb-pil garisan" href="/imms/lapor">{tombolLapor}</Link></p></div>
        <div className="et-stiker et-giliran" aria-hidden="true"><GambarAlat n="stiker" />
          <div className="eb-hp"><div className="eb-hp-isi"><small>Contoh</small><strong>Monitor pasien</strong><span>ICU, bed 3</span><ol><li><b>Kalibrasi</b>Laik pakai, 12 Mar</li><li><b>Kabel SpO₂ diganti</b>Selesai, 4 Jun</li><li><b>Inspeksi</b>Selesai, 18 Sep</li></ol><em>Lapor kerusakan</em></div></div></div>
      </section>

      <section className="et-kv et-biru" id="eb-kalender" aria-labelledby="eb-hk" data-hal-beranda="kalibrasi" style={{ order: posisi("kalibrasi") }}>
        <div className="et-teks et-giliran"><h2 id="eb-hk" style={urut(0)}>Kalibrasi setahun, satu pandangan.</h2><p style={urut(1)}>Tekan satu bulan. Yang selesai, yang mendekat, dan yang lewat tanggal terlihat bersamaan.</p>
          <p className="et-aksi" style={urut(2)}><PilMenu href="/imms/kalibrasi" teks="Kalibrasi" kelas="garisan" /><PilMenu href="/imms/jadwal" teks="Jadwal" kelas="teksan" /></p></div>
        <KalenderContoh />
      </section>

      <section className="et-bagian" id="eb-banding" aria-labelledby="eb-hb" data-hal-beranda="banding" style={{ order: posisi("banding") }}><h2 id="eb-hb">Dari kertas ke {nama}.</h2>
        <div className="et-banding" style={{ "--p": "50%" } as React.CSSProperties}>
          <div className="et-sisi layar" aria-hidden="true"><h3>Laporan masuk <small>Contoh</small></h3>{CATAT.map(([a, r, m], i) => <p key={a}><b>{a}</b><span>{r}</span><span>{m}</span><i data-s={i}>{["Selesai", "Dikerjakan", "Baru"][i]}</i></p>)}</div>
          <div className="et-sisi kertas" aria-hidden="true"><h3>Buku laporan</h3>{CATAT.map(([a, r, m], i) => <p key={a}><b>{a}</b><span>{r}</span><span>{m}</span><i>{["sudah?", "tgl berapa", "?"][i]}</i></p>)}</div>
          <hr aria-hidden="true" /><input type="range" min={6} max={94} defaultValue={50} aria-label="Geser untuk membandingkan buku laporan dan layar" />
        </div>
      </section>

      {be.tampilKisah && <section className="eb-nyala" id="eb-cerita" aria-label={`Cerita ${nama}`} data-hal-beranda="cerita" style={{ order: posisi("cerita") }}>
        <p className="eb-nyala-teks">{kalimat.map((k, i) => <span key={i}>{k}{i < kalimat.length - 1 ? " " : ""}</span>)}</p>
        <Deret label={`Cerita ${nama}`}>{kisah.map((k, i) => <li key={k.kata} className="et-cerita" style={urut(i)}><div><span className="et-foto"><GambarAlat n={CERITA[i]} /></span><b>{judulTenang(k.kata)}</b><p>{k.teks}</p></div></li>)}
          <li className="et-cerita" style={urut(3)}><Link href="/imms/presentasi"><span className="et-foto"><GambarAlat n="ajar" /></span><b>Presentasi</b><p>Ringkasan layar penuh. Angka terbaru, berganti sendiri.</p></Link></li></Deret>
      </section>}

      <section className="eb-band eb-lapor" id="eb-lapor" aria-labelledby="eb-hl" data-hal-beranda="lapor" style={{ order: posisi("lapor") }}>
        <h2 id="eb-hl">{atau(c.lapor.judulPanduan, B.lapor.judulPanduan)}</h2>
        <div className="eb-segmen" role="tablist" aria-label="Langkah lapor"><i aria-hidden="true" />{langkah.map((l, i) => <button key={i} type="button" role="tab" id={`eb-t${i}`} aria-controls={`eb-l${i}`} aria-selected={i === 0}>{l.judul}</button>)}</div>
        <div className="eb-rel eb-langkah" tabIndex={0} role="group" aria-label="Isi langkah">
          {langkah.map((l, i) => <article key={i} role="tabpanel" id={`eb-l${i}`} aria-labelledby={`eb-t${i}`}><div><small>Langkah {i + 1} dari {langkah.length}</small><h3>{l.judul}</h3><ul>{l.rinci.map((r) => <li key={r}>{r}</li>)}</ul></div>
            <div className="eb-adegan">{!l.media ? GAMBAR_LANGKAH[i] : /\.(mp4|webm)$/i.test(l.media) ? <video src={urlMedia(l.media)} muted loop autoPlay playsInline preload="metadata" /> : <img src={urlMedia(l.media)} alt="" loading="lazy" />}</div></article>)}
        </div>
        <p className="et-aksi"><Link className="eb-pil" href="/imms/lapor">{tombolLapor}</Link></p>
      </section>

      {c.media.posisi === "bawah" && galeri && <div className="eb-galeri" data-hal-beranda="galeri" style={{ order: posisi("galeri") }}>{galeri}</div>}
      <div className="et-catatan"><p>* Muka monitor dan kedua stikernya memakai foto unit GE B650 dan CARESCAPE ONE di RSUD. Isi alat dan gambar lain adalah ilustrasi. Hitungan nilai EM, riwayat, kalender, dan tabel contoh bukan data rumah sakit.</p><p>* Batas program nilai EM saat ini {nilai.ambang}. Alur kerja mengikuti Permenkes 65/2016 dan WHO IMMIS 2025.</p></div>
      <footer className="eb-kaki" style={{ order: 100 }}><KakiMenu /><p>{nama}. {kepanjangan}.{c.identitas.instansi && ` ${c.identitas.instansi}.`}</p></footer>
      <PemasangGerak mati={c.tampilan.animasi === "mati"} etalase />
    </div></div>
  );
}
