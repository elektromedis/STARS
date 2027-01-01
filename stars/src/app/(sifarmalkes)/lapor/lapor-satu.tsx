"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { Building2, Camera, Check, ExternalLink, Loader2, MapPin, Plus, ScanQrCode, Search, Send, Video, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Combobox, Sorot } from "@/components/ui/combobox";
import { BarisSaranAlat, FotoKecilAlat } from "@/components/pemeliharaan/cari-alat";
import { TtdCoret } from "@/components/ttd-coret";
import { PRIORITAS } from "@/lib/pemeliharaan";
import { TERIMA_FOTO_LAPOR, TERIMA_VIDEO_LAPOR, ukuranMb } from "@/lib/lapor-media";
import { urlDetailAlat } from "@/lib/dokumen-alat";
import { jagaLaporan } from "@/lib/lapor-jaga";
import { bukaScan } from "@/lib/lokal";
import { useTautanEmas } from "@/lib/tautan-emas";
import { SuksesLapor } from "./sukses-lapor";
import { CONTOH_GEJALA, usePakaiLapor, type IsiLapor } from "./pakai-lapor";
import { pasangPapanKetik } from "./papan-ketik";
import { BELUM_LENGKAP, kabari } from "@/lib/emas-kabar";
import { MAKS_PERAN_LAIN, PERAN_PELAPOR, perluPendamping } from "@/lib/pelapor";
import { KontakRuangan } from "./tanpa-akun";
import "./lapor-satu.css";

const BAGIAN = [
  { judul: "Scan atau cari", ket: "Alat apa dan di mana." },
  { judul: "Cerita masalah", ket: "Gejala, urgensi, dan bukti." },
  { judul: "Nama dan kirim", ket: "Agar teknisi bisa menghubungi Anda." },
] as const;

/** Gulir hanya area isi EMAS (.emas-publik). scrollIntoView ikut menggeser kerangka .imms, sehingga bilah menu v.1.0.0 hilang.
    "tengah" = sepertiga atas, karena papan ketik HP menutup separuh bawah layar. */
function gulirKe(el: Element | null | undefined, letak: "atas" | "tengah") {
  const area = el?.closest<HTMLElement>(".emas-publik");
  if (!el || !area) return;
  const bilah = area.querySelector<HTMLElement>(".ls-kemajuan"), jarak = parseFloat(getComputedStyle(el).getPropertyValue("--ls-atas")) || 8;
  const r = el.getBoundingClientRect(), y = r.top - area.getBoundingClientRect().top + area.scrollTop;
  const diam = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-diam");
  area.scrollTo({ top: letak === "atas" ? y - jarak - (bilah ? bilah.offsetHeight + 12 : 12) : y - (area.clientHeight - r.height) * .3, behavior: diam ? "auto" : "smooth" });
}

/** Satu isian: nama, tanda "Terisi", isian, lalu satu baris bantuan atau pesan salah. Warna "terisi" diatur lewat data-isi. */
function Kolom({ untuk, label, wajib, opsional, isi, bantuan, salah, lebar, grup, children }: {
  untuk?: string; label: string; wajib?: boolean; opsional?: boolean; isi: boolean; bantuan?: ReactNode; salah?: string | null; lebar?: boolean; grup?: boolean; children: ReactNode;
}) {
  const nama = <>{label}{wajib && <span className="ls-wajib"> wajib</span>}{opsional && <span className="ls-opsional"> opsional</span>}</>;
  return (
    <div className="ls-kolom" data-isi={isi ? "1" : undefined} data-salah={salah ? "1" : undefined} data-lebar={lebar ? "1" : undefined} role={grup ? "group" : undefined} aria-label={grup ? label : undefined}>
      <div className="ls-label">
        {untuk ? <label htmlFor={untuk}>{nama}</label> : <span>{nama}</span>}
        {isi && <span className="ls-terisi"><Check aria-hidden />Terisi</span>}
      </div>
      {children}
      {salah ? <p className="ls-salah" role="alert">{salah}</p> : bantuan ? <p className="ls-bantuan">{bantuan}</p> : null}
    </div>
  );
}

/** Formulir lapor EMAS: satu halaman, tiga bagian. Isian yang sudah terisi berubah hijau dan bertanda "Terisi". */
export function LaporSatu({ units, lokasi: daftarLokasi, kandidat = [], pesanQr = null, waAdmin = null, tanpaAkun = false }: IsiLapor) {
  const { ubah: ubahTautan } = useTautanEmas();
  const {
    alat, setAlat, pilihAlat, namaAlat, setNamaAlat, saranAlat, memuat,
    unitId, setUnitId, unitTeks, setUnitTeks, unitSalah, setUnitSalah, saranUnit, ketikUnit, namaUnitTerpilih, namaUnit, unitTidakDikenal,
    lokasi, setLokasi, setLokasiDariAlat, saranLokasi,
    foto, setFoto, fotoUrl, pilihFoto, video, setVideo, videoUrl, pilihVideo, pesanMedia,
    setTtd, ttd, caraTtd, setCaraTtd, isian, setIsian, tambahGejala, kirim, kirimData, diisi,
  } = usePakaiLapor({ units, lokasi: daftarLokasi, kandidat });
  useEffect(() => { if (kirim.tahap === "selesai") kabari("ok", "Laporan terkirim."); else if (kirim.error) kabari("galat", kirim.error); }, [kirim]);
  const [dicoba, setDicoba] = useState(false); // tombol Kirim pernah ditekan: isian wajib yang kosong ditandai
  const [urgensiDipilih, setUrgensiDipilih] = useState(false);
  const bagian = useRef<(HTMLElement | null)[]>([]);
  const selesai = useRef<HTMLDivElement>(null);
  const formulir = useRef<HTMLFormElement>(null);
  useEffect(() => (formulir.current ? pasangPapanKetik(formulir.current) : undefined), []);
  useEffect(() => (diisi && kirim.tahap !== "selesai" ? jagaLaporan() : undefined), [diisi, kirim.tahap]);
  const ada = (s: string) => Boolean(s.trim());

  const sukses = kirim.tahap === "selesai" && kirim.ringkasan ? kirim.ringkasan : null;
  useEffect(() => { if (sukses) gulirKe(selesai.current, "atas"); }, [sukses]);
  if (sukses) return <div ref={selesai} className="ls-selesai"><SuksesLapor r={sukses} waAdmin={waAdmin} /></div>;

  /** Yang masih menghalangi pengiriman, urut dari atas. */
  const kurang = [
    !ada(namaAlat) && { id: "lapor-alat", bagian: 0, nama: "nama alat" },
    unitTidakDikenal && { id: "lapor-unit", bagian: 0, nama: "unit kerja yang sesuai daftar" },
    !ada(isian.keluhan) && { id: "lapor-keluhan", bagian: 1, nama: "uraian kerusakan" },
    tanpaAkun && !isian.peran && { id: "lapor-peran", bagian: 2, nama: "peran Anda" },
    tanpaAkun && isian.peran === "Lainnya" && !ada(isian.peranLain) && { id: "lapor-peran-lain", bagian: 2, nama: "peran lainnya" },
    !ada(isian.pelapor) && { id: "lapor-pelapor", bagian: 2, nama: "nama pelapor" },
    tanpaAkun && perluPendamping(isian.peran) && !ada(isian.pendamping) && { id: "lapor-pendamping", bagian: 2, nama: "petugas pendamping" },
  ].filter((x) => x !== false);
  const lengkap = BAGIAN.map((_, k) => !kurang.some((x) => x.bagian === k));
  const mengirim = kirim.tahap === "kirim";

  const keBagian = (k: number) => gulirKe(bagian.current[k], "atas");
  function keIsian(id: string) {
    const el = document.getElementById(id);
    el?.focus({ preventScroll: true });
    gulirKe(el?.closest(".ls-kolom"), "tengah");
  }
  function kirimLaporan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (mengirim) return;
    setDicoba(true);
    if (kurang.length) { kabari("galat", BELUM_LENGKAP); if (unitTidakDikenal) setUnitSalah(true); keIsian(kurang[0].id); return; }
    kirimData(e.currentTarget);
  }

  const kepala = (k: number, aksi?: ReactNode) => (
    <header className="ls-kepala">
      <span className="ls-nomor" aria-hidden>{lengkap[k] ? <Check /> : k + 1}</span>
      <div><h2 id={`ls-judul-${k}`}>{BAGIAN[k].judul}</h2><p>{BAGIAN[k].ket}</p></div>
      {aksi}
    </header>
  );
  const atributBagian = (k: number) => ({ ref: (el: HTMLElement | null) => { bagian.current[k] = el; }, className: "ls-bagian", "data-lengkap": lengkap[k] ? "1" : undefined, "aria-labelledby": `ls-judul-${k}` });
  const lampiran = [foto && "1 foto", video && "1 video"].filter(Boolean).join(", ");
  const adaTtd = caraTtd === "tte" || Boolean(ttd);

  return (
    <form ref={formulir} onSubmit={kirimLaporan} noValidate className="ls" data-diisi={diisi ? "1" : undefined} aria-label="Lapor kerusakan alat">
      <nav className="ls-kemajuan" aria-label="Bagian formulir">
        <ol>
          {BAGIAN.map((b, k) => (
            <li key={b.judul}>
              <button type="button" onClick={() => keBagian(k)} data-lengkap={lengkap[k] ? "1" : undefined}>
                <span className="ls-nomor" aria-hidden>{lengkap[k] ? <Check /> : k + 1}</span>
                <span className="ls-nama">{b.judul}</span><span className="sr-only">{lengkap[k] ? ", lengkap" : ", belum lengkap"}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {/* Bagian 1: alat dan lokasi */}
      <section {...atributBagian(0)}>
        {kepala(0, <button type="button" className="ls-pil ls-emas" onClick={bukaScan}><span className="ls-emas-cair" aria-hidden><i /><i /><i /><i /></span><ScanQrCode aria-hidden /> Scan QR</button>)}
        <div className="ls-isi">
          {pesanQr && <p className="ls-pesan" data-lebar="1"><ScanQrCode aria-hidden /> {pesanQr}</p>}
          {kandidat.length > 1 && (
            <Kolom untuk="lapor-kandidat" label="Pilih alat sesuai QR" isi={Boolean(alat)} lebar>
              <Select id="lapor-kandidat" className="ls-isian" value={alat ? String(alat.id) : ""} onChange={(e) => { const a = kandidat.find((k) => String(k.id) === e.target.value); if (a) pilihAlat(a); else setAlat(null); }}>
                <option value="">Pilih unit alat yang dimaksud ({kandidat.length} cocok)</option>
                {kandidat.map((k) => <option key={k.id} value={k.id}>{k.nama}, {k.lokasi ? `${k.lokasi}, ` : ""}{k.unit}</option>)}
              </Select>
            </Kolom>
          )}
          <Kolom untuk="lapor-alat" label="Nama alat" wajib isi={ada(namaAlat)} lebar salah={dicoba && !ada(namaAlat) ? "Isi nama alat, atau scan stiker QR pada alat." : null}
            bantuan={alat ? null : "Pilih dari daftar yang muncul. Alat belum terdaftar? Ketik saja namanya."}>
            <Combobox
              id="lapor-alat" name="namaAlat" required maxLength={200} value={namaAlat} ikon={<Search className="size-4" />} inputClassName="ls-isian"
              placeholder="Nama, merek, atau nomor seri" aria-invalid={dicoba && !ada(namaAlat)}
              onValueChange={(v) => { setNamaAlat(v); if (alat && v !== alat.nama) setAlat(null); }}
              saran={saranAlat} kunciSaran={(a) => a.id} memuat={memuat} onPilih={pilihAlat}
              renderSaran={(a) => <BarisSaranAlat a={a} kunci={namaAlat} />}
              kosong={<>Tidak ada alat terdaftar yang cocok{unitId ? " di unit ini" : ""}. Nama yang Anda ketik tetap bisa dikirim.</>}
            />
            {alat && (
              <div className="ls-alat">
                <FotoKecilAlat foto={alat.foto} nama={alat.nama} ukuran={48} />
                <div>
                  <p>{alat.nama}</p>
                  <p>{[alat.nomorSeri && `SN ${alat.nomorSeri}`, alat.unit, alat.lokasi].filter(Boolean).join(" · ")}</p>
                  <Link href={ubahTautan(urlDetailAlat(alat.kode)) ?? urlDetailAlat(alat.kode)}>Lihat detail alat <ExternalLink aria-hidden /></Link>
                </div>
                <button type="button" className="ls-pil" onClick={() => { setAlat(null); setNamaAlat(""); }} aria-label="Bukan alat ini, ganti">Ganti</button>
              </div>
            )}
            {tanpaAkun && alat && <KontakRuangan alatId={alat.id} unit={alat.unit} />}
          </Kolom>
          <Kolom untuk="lapor-unit" label="Unit kerja" opsional isi={Boolean(unitId)} salah={unitSalah && unitTidakDikenal ? "Unit tidak ada di daftar. Pilih dari daftar, atau kosongkan." : null}>
            {/* Pesan salah ditunda sesaat: bila muncul tepat saat isian ditinggalkan, halaman bergeser dan ketukan ke tombol Kirim meleset. */}
            <Combobox
              id="lapor-unit" value={unitTeks} ikon={<Building2 className="size-4" />} inputClassName="ls-isian" placeholder="Cari unit kerja" bukaSaatFokus
              onValueChange={ketikUnit} onBlur={() => window.setTimeout(() => setUnitSalah(true), 250)} aria-invalid={unitSalah && unitTidakDikenal}
              saran={saranUnit} kunciSaran={(u) => u.id} onPilih={(u) => { setUnitId(String(u.id)); setUnitTeks(u.nama); setUnitSalah(false); }}
              renderSaran={(u) => <span className={String(u.id) === unitId ? "font-semibold" : undefined}><Sorot teks={u.nama} kunci={unitTeks === namaUnitTerpilih ? "" : unitTeks} /></span>}
              kosong="Unit tidak ditemukan. Periksa ejaan."
            />
          </Kolom>
          <Kolom untuk="lapor-lokasi" label="Rincian lokasi" opsional isi={ada(lokasi)}>
            <Combobox
              id="lapor-lokasi" name="lokasi" maxLength={200} value={lokasi} ikon={<MapPin className="size-4" />} inputClassName="ls-isian" bukaSaatFokus placeholder="Contoh: Ruang ICU, bed 3"
              onValueChange={(v) => { setLokasi(v); setLokasiDariAlat(false); }} saran={saranLokasi} kunciSaran={(l) => `${l.unitKerjaId}|${l.teks}`} onPilih={(l) => { setLokasi(l.teks); setLokasiDariAlat(false); }}
              renderSaran={(l) => (
                <span className="block">
                  <span className="block"><Sorot teks={l.teks} kunci={lokasi} /></span>
                  {(!unitId || l.gedung) && <span className="block text-xs text-muted-foreground">{[!unitId ? namaUnit(l.unitKerjaId) : null, l.gedung].filter(Boolean).join(" · ")}</span>}
                </span>
              )}
            />
          </Kolom>
        </div>
      </section>

      {/* Bagian 2: keluhan dan bukti */}
      <section {...atributBagian(1)}>
        {kepala(1)}
        <div className="ls-isi">
          <Kolom untuk="lapor-keluhan" label="Uraian kerusakan" wajib isi={ada(isian.keluhan)} lebar salah={dicoba && !ada(isian.keluhan) ? "Tulis gejalanya, atau ketuk salah satu contoh." : null}>
            <textarea id="lapor-keluhan" name="keluhan" required rows={4} maxLength={2000} className="ls-isian" value={isian.keluhan} aria-invalid={dicoba && !ada(isian.keluhan) ? true : undefined}
              onChange={(e) => setIsian((s) => ({ ...s, keluhan: e.target.value }))} placeholder="Gejala, sejak kapan, dan dampaknya ke pelayanan" />
            <div className="ls-contoh" role="group" aria-label="Contoh gejala, ketuk untuk menambah">
              {CONTOH_GEJALA.map((g) => <button key={g} type="button" onClick={() => tambahGejala(g)}><Plus aria-hidden />{g}</button>)}
            </div>
          </Kolom>
          <Kolom label="Tingkat urgensi" isi={urgensiDipilih} lebar grup>
            <div className="ls-segmen" data-jumlah={PRIORITAS.length}>
              {PRIORITAS.map((p) => (
                <label key={p}><input type="radio" name="prioritas" value={p} checked={isian.prioritas === p} onClick={() => setUrgensiDipilih(true)} onChange={() => { setUrgensiDipilih(true); setIsian((s) => ({ ...s, prioritas: p })); }} /><span>{p}</span></label>
              ))}
            </div>
          </Kolom>
          <Kolom label="Foto atau video" opsional isi={Boolean(foto || video)} lebar grup salah={pesanMedia} bantuan={<span id="ket-media">Foto JPG, PNG, atau WEBP maks 5 MB. Video MP4, MOV, atau WEBM maks 20 MB.</span>}>
            <div className="ls-lampiran">
              <label data-isi={foto ? "1" : undefined}><Camera aria-hidden /> {foto ? "Ganti foto" : "Tambah foto"}<input type="file" accept={TERIMA_FOTO_LAPOR} className="sr-only" onChange={pilihFoto} aria-describedby="ket-media" /></label>
              <label data-isi={video ? "1" : undefined}><Video aria-hidden /> {video ? "Ganti video" : "Tambah video"}<input type="file" accept={TERIMA_VIDEO_LAPOR} className="sr-only" onChange={pilihVideo} aria-describedby="ket-media" /></label>
            </div>
            {(foto || video) && (
              <div className="ls-pratinjau">
                {foto && fotoUrl && (
                  <figure>
                    {/* eslint-disable-next-line @next/next/no-img-element -- pratinjau lokal (blob:) */}
                    <img src={fotoUrl} alt="Pratinjau foto" />
                    <figcaption>Foto, {ukuranMb(foto.size)}</figcaption>
                    <button type="button" onClick={() => setFoto(null)} aria-label="Hapus foto"><X aria-hidden /></button>
                  </figure>
                )}
                {video && videoUrl && (
                  <figure>
                    <video src={videoUrl} controls playsInline preload="metadata" />
                    <figcaption>Video, {ukuranMb(video.size)}</figcaption>
                    <button type="button" onClick={() => setVideo(null)} aria-label="Hapus video"><X aria-hidden /></button>
                  </figure>
                )}
              </div>
            )}
          </Kolom>
        </div>
      </section>

      {/* Bagian 3: pelapor, tanda tangan, kirim */}
      <section {...atributBagian(2)}>
        {kepala(2)}
        <div className="ls-isi">
          {tanpaAkun && (<>
            <Kolom label="Sebutkan peran Anda" wajib isi={Boolean(isian.peran)} lebar grup salah={dicoba && !isian.peran ? "Pilih salah satu." : null}>
              <input type="hidden" name="peranPelapor" value={isian.peran} />
              <div className="ls-peran">
                {PERAN_PELAPOR.map((p, k) => (
                  <label key={p}><input id={k === 0 ? "lapor-peran" : undefined} type="radio" name="pilih-peran" value={p} checked={isian.peran === p} onChange={() => setIsian((s) => ({ ...s, peran: p }))} /><span>{p}</span></label>
                ))}
              </div>
            </Kolom>
            {isian.peran === "Lainnya" && (
              <Kolom untuk="lapor-peran-lain" label="Peran lainnya" wajib isi={ada(isian.peranLain)} lebar salah={dicoba && !ada(isian.peranLain) ? "Tulis peran Anda." : null}>
                <Input id="lapor-peran-lain" name="peranLain" className="ls-isian" maxLength={MAKS_PERAN_LAIN} value={isian.peranLain} onChange={(e) => setIsian((s) => ({ ...s, peranLain: e.target.value }))} placeholder="Contoh: tamu, mahasiswa praktik" aria-invalid={dicoba && !ada(isian.peranLain) ? true : undefined} />
              </Kolom>
            )}
          </>)}
          <Kolom untuk="lapor-pelapor" label="Nama pelapor" wajib isi={ada(isian.pelapor)} salah={dicoba && !ada(isian.pelapor) ? "Isi nama Anda." : null}>
            <Input id="lapor-pelapor" name="pelapor" required className="ls-isian" value={isian.pelapor} onChange={(e) => setIsian((s) => ({ ...s, pelapor: e.target.value }))} maxLength={120} placeholder="Nama lengkap" autoComplete="name" aria-invalid={dicoba && !ada(isian.pelapor) ? true : undefined} />
          </Kolom>
          {tanpaAkun && perluPendamping(isian.peran) && (
            <Kolom untuk="lapor-pendamping" label="Petugas yang mendampingi" wajib isi={ada(isian.pendamping)} salah={dicoba && !ada(isian.pendamping) ? "Isi nama petugas ruangan." : null} bantuan="Minta petugas ruangan menemani saat mengisi.">
              <Input id="lapor-pendamping" name="pendamping" className="ls-isian" maxLength={120} value={isian.pendamping} onChange={(e) => setIsian((s) => ({ ...s, pendamping: e.target.value }))} placeholder="Nama petugas ruangan" autoComplete="off" aria-invalid={dicoba && !ada(isian.pendamping) ? true : undefined} />
            </Kolom>
          )}
          <Kolom untuk="lapor-kontak" label="Nomor WhatsApp" opsional isi={ada(isian.kontak)}>
            <Input id="lapor-kontak" name="kontak" className="ls-isian" maxLength={120} value={isian.kontak} onChange={(e) => setIsian((s) => ({ ...s, kontak: e.target.value }))} placeholder="Contoh: 0812xxxxxxx" autoComplete="tel" inputMode="tel" />
          </Kolom>
          <Kolom label="Tanda tangan pelapor" opsional isi={adaTtd} lebar grup>
            <div className="ls-segmen" data-jumlah={2}>
              {([["goresan", "Goresan jari"], ["tte", "TTE ber-QR"]] as const).map(([v, j]) => (
                <label key={v}><input type="radio" name="cara-ttd" value={v} checked={caraTtd === v} onChange={() => { setCaraTtd(v); setTtd(null); }} /><span>{j}</span></label>
              ))}
            </div>
            {caraTtd === "goresan" ? <div className="ls-ttd"><TtdCoret onUbah={setTtd} label="Kotak tanda tangan" ket="Goreskan tanda tangan dengan jari. Dicetak di PDF laporan." /></div>
              : <p className="ls-bantuan">Saat laporan dikirim, EMAS membuat tanda tangan elektronik atas nama <b>{isian.pelapor.trim() || "pelapor"}</b>. Di PDF tampil sebagai kode QR yang bisa dicek di halaman Verifikasi.</p>}
          </Kolom>
        </div>

        <div className="ls-kirim">
          <dl aria-label="Ringkasan laporan">
            <div><dt>Alat</dt><dd>{namaAlat.trim() || "Belum diisi"}</dd></div>
            <div><dt>Lokasi</dt><dd>{[namaUnitTerpilih, lokasi.trim()].filter(Boolean).join(", ") || "Tidak diisi"}</dd></div>
            <div><dt>Urgensi</dt><dd>{isian.prioritas}</dd></div>
            <div><dt>Lampiran</dt><dd>{lampiran || "Tidak ada"}</dd></div>
          </dl>
          {kirim.error && <p className="ls-salah" role="alert">{kirim.error}</p>}
          {mengirim && (foto || video) && (
            <div className="ls-unggah" aria-live="polite"><i style={{ width: `${kirim.persen}%` }} /><p>Mengunggah lampiran, {kirim.persen}%</p></div>
          )}
          <button type="submit" className="ls-tombol" disabled={mengirim}>{mengirim ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />} {mengirim ? "Mengirim" : "Kirim laporan"}</button>
          <p className="ls-bantuan" aria-live="polite">{kurang.length ? <>Belum diisi: {kurang.map((x) => x.nama).join(", ")}.</> : "Data dipakai untuk pemeliharaan alat, tidak dipublikasikan."}</p>
        </div>
      </section>
    </form>
  );
}
