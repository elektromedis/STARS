import Link from "next/link";
import { atau, isiTempat, TEKS_BAWAAN as B, urlMedia, type EmasCms } from "@/lib/emas-cms";
import type { Perbaikan, Ringkas } from "./beranda";
import { GambarAlat } from "./gambar-alat";
import { GAMBAR_LANGKAH } from "./gambar";
import { CONTOH_EM, judulTenang, type NamaGambar } from "./isi";
import { KakiMenu, PetakPintasan, PilMenu, TautMenu } from "./menu-konteks";
import { RumahAllies } from "@/components/allies/rumah";
import { PemasangGerak } from "./pemasang";

const urut = (i: number) => ({ "--i": i }) as React.CSSProperties;
export const FOTO: Record<string, NamaGambar> = { alat: "monitor", program: "nilai", jadwal: "jadwal", keluhan: "hp", pm: "periksa", tanggap: "lacak", mttr: "kerja", downtime: "ventilator", tepat: "kalibrasi" };
export const CERITA: NamaGambar[] = ["stiker", "kalibrasi", "tanda"];
const PODIUM: NamaGambar[] = ["timbangan", "suction", "monitor", "monitor", "ventilator"];
const ALAT: [NamaGambar, string, string][] = [["monitor", "Monitor pasien", "monitor"], ["infus", "Infusion pump", "infusion"], ["ventilator", "Ventilator", "ventilator"], ["defibrilator", "Defibrilator", "defibri"]];
const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
export const CATAT = [["Infusion pump", "IGD", "Baterai lemah"], ["Monitor pasien", "ICU", "Layar mati"], ["Suction", "Bedah", "Daya hisap turun"]];

/** Deret kartu yang digeser: garis kemajuan dan dua panah bulat di bawahnya. */
export function Deret({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div data-deret="">
      <ul className="et-rel et-giliran" tabIndex={0} aria-label={label}>{children}</ul>
      <div className="et-kendali" hidden><span className="et-maju" aria-hidden="true"><i /></span>
        <div className="et-panah"><button type="button" aria-label="Sebelumnya"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m6-6-6 6 6 6" /></svg></button><button type="button" aria-label="Berikutnya"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6" /></svg></button></div></div>
    </div>
  );
}

/**
 * Beranda versi 4.0.0 (Etalase): hero, spanduk penuh bertumpuk, petak bergambar, dan deret kartu.
 * Teks CMS, angka, galeri, dan pilihan bagian yang ditampilkan sama dengan versi lain.
 */
export function BerandaEtalase({ c, masuk, dosen, nilai, kartu, indikator, rumus, perbaikan, galeri, pemberitahuan }: {
  c: EmasCms; masuk: boolean; dosen: boolean; nilai: Record<string, string | number>; kartu: Ringkas[]; indikator: Ringkas[]; rumus?: React.ReactNode; perbaikan: Perbaikan[] | null; galeri: React.ReactNode; pemberitahuan?: React.ReactNode;
}) {
  const be = c.beranda, nama = atau(c.identitas.nama, B.nama), kepanjangan = atau(c.identitas.kepanjangan, B.kepanjangan);
  const tombolLapor = atau(be.tombolUtama, B.tombolUtama).replace(/\s*›\s*$/, "");
  const kisah = B.kisah.map((k, i) => ({ kata: atau(c.kisah[i]?.kata, k.kata), judul: atau(c.kisah[i]?.judul, k.judul), teks: isiTempat(atau(c.kisah[i]?.teks, k.teks), nilai) }));
  const langkah = B.lapor.langkah.map((l, i) => ({ judul: atau(c.lapor.langkah[i]?.judul, l.judul), rinci: atau(c.lapor.langkah[i]?.rinci, l.rinci).split("\n").map((x) => x.trim()).filter(Boolean), media: c.lapor.langkah[i]?.media ?? "" }));
  const angka = [...(be.tampilKartu ? kartu : []), ...(be.tampilIndikator ? indikator : [])], kerja = be.tampilPerbaikan ? perbaikan : null;
  const judulAngka = be.tampilKartu && kartu.length > 0 ? "Angka saat ini" : atau(be.judulIndikator, B.judulIndikator);
  const ringkasan = (angka.length > 0 || kerja) && (
    <section className="et-bagian" id="eb-angka" aria-label="Angka saat ini">
      {angka.length > 0 && <><h2>{judulAngka}</h2><Deret label={judulAngka}>{angka.map((k, i) => {
        const isi = <><span className="et-foto"><GambarAlat n={FOTO[k.kunci] ?? "laporan"} /></span><b>{k.judul}</b><strong data-hitung="">{k.nilai}</strong><small data-nada={k.nada}>{k.ket}</small></>;
        return <li key={k.kunci} style={urut(i)}>{k.href ? <Link href={k.href}>{isi}</Link> : <div>{isi}</div>}</li>;
      })}</Deret>{be.tampilIndikator && rumus}</>}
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
    <div><div className="eb et" data-tampak="1">
      <div className="eb-lokal">
        <div className="eb-bar">
          <RumahAllies lokal /><a href="#eb-atas" className="eb-nama">{nama}</a>
          <nav aria-label="Bagian halaman">
            {ringkasan && <a href="#eb-angka">Angka</a>}<a href="#eb-nilai">Nilai EM</a><a href="#eb-stiker">Stiker QR</a><a href="#eb-banding">Kertas dan {nama}</a>{be.tampilKisah && <a href="#eb-cerita">Cerita</a>}<a href="#eb-lapor">Cara lapor</a>
            <i className="eb-garis" aria-hidden="true" />
          </nav>
          <button type="button" className="eb-ikon eb-panah" aria-expanded="false" aria-label="Daftar bagian"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7" /></svg></button>
          <Link className="eb-pil kecil" href="/imms/lapor">Lapor</Link>
        </div>
      </div>

      {pemberitahuan}
      {c.media.posisi === "atas" && galeri && <div className="eb-galeri">{galeri}</div>}

      <section className="eb-hero" id="eb-atas" aria-labelledby="eb-h1">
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
          {(c.tampilan.logoInstansi || c.identitas.instansi) && <p className="eb-siapa" data-di-kepala={(masuk && !c.identitas.instansi) || undefined}>{c.tampilan.logoInstansi && <img src={urlMedia(c.tampilan.logoInstansi)} alt={c.identitas.instansi || "Logo instansi"} data-di-kepala={masuk || undefined} />}{c.identitas.instansi && <span>{c.identitas.instansi}</span>}</p>}
        </div>
        <button type="button" className="et-jeda" aria-label="Jeda gerak gambar"><svg viewBox="0 0 24 24" aria-hidden="true"><path className="jeda" d="M9 7v10M15 7v10" /><path className="main" d="M9 6.5v11l8.5-5.5z" /></svg></button>
      </section>

      {c.media.posisi === "bawah-hero" && galeri && <div className="eb-galeri">{galeri}</div>}

      <PetakPintasan isi={pintasan} />

      {masuk && ringkasan}

      <section className="et-kv et-gelap" id="eb-nilai" aria-labelledby="eb-hn">
        <div className="et-teks et-giliran"><h2 id="eb-hn" style={urut(0)}>Nilai EM mengatur jadwal.</h2><p style={urut(1)}>Fungsi, risiko, pemeliharaan, dan riwayat dijumlahkan. Alat yang sering rusak nilainya naik, inspeksinya lebih rapat.</p>
          <p className="et-aksi" style={urut(2)}><PilMenu href="/imms/nilai-em" teks="Nilai EM" kelas="teksan" /><PilMenu href="/imms/terencana" teks="Pemeliharaan terencana" kelas="garisan" />{!masuk && <a className="eb-pil garisan" href="#eb-lapor">Cara lapor</a>}</p></div>
        <div className="et-podium et-giliran" role="img" aria-label={`Contoh nilai EM: ${CONTOH_EM.map(([n, v]) => `${n} ${v}`).join(", ")}. Batas program ${nilai.ambang}.`}>
          <hr style={{ "--n": Number(nilai.ambang) || 12 } as React.CSSProperties} /><small style={{ "--n": Number(nilai.ambang) || 12 } as React.CSSProperties}>Batas program {nilai.ambang}</small>
          {CONTOH_EM.map(([n, v, naik], i) => <div key={n} style={urut(i)}><GambarAlat n={PODIUM[i]} /><i className={naik ? "naik" : undefined} style={{ "--n": v } as React.CSSProperties}>{v}</i><span>{n}</span></div>)}
        </div>
      </section>

      <ul className="et-petak et-giliran" aria-label="Contoh alat elektromedik">{ALAT.map(([g, t, k], i) => <li key={k} style={urut(i)}><TautMenu menu="/imms/inventaris" href={`/imms/inventaris?q=${k}`}><b>{t}</b><GambarAlat n={g} /></TautMenu></li>)}</ul>

      <section className="et-kv et-abu" id="eb-stiker" aria-labelledby="eb-hs">
        <div className="et-teks et-giliran"><h2 id="eb-hs" style={urut(0)}>Satu stiker. Semua riwayat.</h2><p style={urut(1)}>Pindai stiker di badan alat. Identitas, kalibrasi, dan perbaikannya terbuka di HP. Tidak perlu akun untuk melapor.</p>
          <p className="et-aksi" style={urut(2)}><a className="eb-pil teksan" href="#eb-lapor">Cara lapor</a><Link className="eb-pil garisan" href="/imms/lapor">{tombolLapor}</Link></p></div>
        <div className="et-stiker et-giliran" aria-hidden="true"><GambarAlat n="stiker" />
          <div className="eb-hp"><div className="eb-hp-isi"><small>Contoh</small><strong>Monitor pasien</strong><span>ICU, bed 3</span><ol><li><b>Kalibrasi</b>Laik pakai, 12 Mar</li><li><b>Kabel SpO₂ diganti</b>Selesai, 4 Jun</li><li><b>Inspeksi</b>Selesai, 18 Sep</li></ol><em>Lapor kerusakan</em></div></div></div>
      </section>

      <section className="et-kv et-biru" aria-labelledby="eb-hk">
        <div className="et-teks et-giliran"><h2 id="eb-hk" style={urut(0)}>Kalibrasi setahun, satu pandangan.</h2><p style={urut(1)}>Yang selesai, yang mendekat, dan yang lewat tanggal terlihat bersamaan.</p>
          <p className="et-aksi" style={urut(2)}><PilMenu href="/imms/kalibrasi" teks="Kalibrasi" kelas="garisan" /><PilMenu href="/imms/jadwal" teks="Jadwal" kelas="teksan" /></p></div>
        <div className="et-bulan et-giliran" aria-hidden="true">{BULAN.map((b, i) => <div key={b} data-s={i < 6 ? "selesai" : i === 6 ? "lewat" : i < 9 ? "dekat" : undefined} style={urut(i)}><b>{b}</b><span>{i < 6 ? "Selesai" : i === 6 ? "Lewat" : i < 9 ? "Dekat" : ""}</span></div>)}</div>
      </section>

      <section className="et-bagian" id="eb-banding" aria-labelledby="eb-hb"><h2 id="eb-hb">Dari kertas ke {nama}.</h2>
        <div className="et-banding" style={{ "--p": "50%" } as React.CSSProperties}>
          <div className="et-sisi layar" aria-hidden="true"><h3>Laporan masuk <small>Contoh</small></h3>{CATAT.map(([a, r, m], i) => <p key={a}><b>{a}</b><span>{r}</span><span>{m}</span><i data-s={i}>{["Selesai", "Dikerjakan", "Baru"][i]}</i></p>)}</div>
          <div className="et-sisi kertas" aria-hidden="true"><h3>Buku laporan</h3>{CATAT.map(([a, r, m], i) => <p key={a}><b>{a}</b><span>{r}</span><span>{m}</span><i>{["sudah?", "tgl berapa", "?"][i]}</i></p>)}</div>
          <hr aria-hidden="true" /><input type="range" min={6} max={94} defaultValue={50} aria-label="Geser untuk membandingkan buku laporan dan layar" />
        </div>
      </section>

      {!masuk && ringkasan}

      {be.tampilKisah && <section className="et-bagian" id="eb-cerita" aria-labelledby="eb-hc"><h2 id="eb-hc">Cerita {nama}</h2>
        <Deret label={`Cerita ${nama}`}>{kisah.map((k, i) => <li key={k.kata} className="et-cerita" style={urut(i)}><div><span className="et-foto"><small>{judulTenang(k.kata)}</small><GambarAlat n={CERITA[i]} /></span><b>{k.judul}</b><p>{k.teks}</p></div></li>)}
          <li className="et-cerita" style={urut(3)}><Link href="/imms/presentasi"><span className="et-foto"><small>Presentasi</small><GambarAlat n="ajar" /></span><b>Lihat ringkasan layar penuh</b><p>Angka terbaru, berganti sendiri. Cocok untuk layar ruang rapat.</p></Link></li></Deret>
      </section>}

      <section className="et-bagian et-lapor" id="eb-lapor" aria-labelledby="eb-hl"><h2 id="eb-hl">{atau(c.lapor.judulPanduan, B.lapor.judulPanduan)}</h2>
        <ol className="et-langkah et-giliran">{langkah.map((l, i) => <li key={i} style={urut(i)}><span className="et-adegan">{!l.media ? GAMBAR_LANGKAH[i] : /\.(mp4|webm)$/i.test(l.media) ? <video src={urlMedia(l.media)} muted loop autoPlay playsInline preload="metadata" /> : <img src={urlMedia(l.media)} alt="" loading="lazy" />}</span><h3>{i + 1}. {l.judul}</h3><ul>{l.rinci.map((r) => <li key={r}>{r}</li>)}</ul></li>)}</ol>
        <p className="et-aksi"><Link className="eb-pil" href="/imms/lapor">{tombolLapor}</Link></p>
      </section>

      {c.media.posisi === "bawah" && galeri && <div className="eb-galeri">{galeri}</div>}
      <div className="et-catatan"><p>* Muka monitor dan kedua stikernya memakai foto unit GE B650 dan CARESCAPE ONE di RSUD. Isi alat dan gambar lain adalah ilustrasi. Nilai EM, riwayat, kalender, dan tabel yang diberi tanda contoh bukan data rumah sakit.</p><p>* Batas program nilai EM saat ini {nilai.ambang}. Alur kerja mengikuti Permenkes 65/2016 dan WHO IMMIS 2025.</p></div>
      <footer className="eb-kaki"><KakiMenu /><p>{nama}. {kepanjangan}.{c.identitas.instansi && ` ${c.identitas.instansi}.`}</p></footer>
      <PemasangGerak mati={c.tampilan.animasi === "mati"} etalase />
    </div></div>
  );
}
