"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { ArrowUp, FlaskConical, Loader2, Mic, Sparkles, Square, SquarePen, X } from "lucide-react";
import type { BlokJawaban, Jawaban } from "@/lib/allies";
import { useTautanEmas } from "@/lib/tautan-emas";
import { KartuDraf } from "./kartu-draf";
import { bacaObrolan, gudang, hapusObrolan, langkahAkun, PERISTIWA_KELUAR, simpanObrolan } from "./obrolan-simpan";
import { bacakan, diamkan, teksLisan, useSuara } from "./suara";
import "./asisten.css";

type Pesan = { dari: "saya"; teks: string } | { dari: "allies"; jawab: Jawaban };
type Info = { masuk: boolean; akun?: string; nama?: string; saran?: string[]; draf?: boolean; ai?: boolean; label?: string; uji?: boolean };

/** Halaman tanpa tombol: masuk, ganti sandi, dan tampilan layar penuh. /allies sudah punya panel obrolannya sendiri. */
const TANPA = /^\/(login|daftar|lupa-sandi|setel-sandi|perjalanan|allies|imms\/(login|ganti-sandi|presentasi|tamu))(\/|$)/;

const Tebal = ({ isi }: { isi: string }) => <>{isi.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (p.startsWith("**") && p.endsWith("**") ? <strong key={i}>{p.slice(2, -2)}</strong> : <Fragment key={i}>{p}</Fragment>))}</>;

function Blok({ b, padaBuka }: { b: BlokJawaban; padaBuka: () => void }) {
  const { diEmas, ubah } = useTautanEmas();
  const Tautan = ({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) => {
    const h = ubah(href);
    // Halaman yang tidak ada di EMAS dibuka di STARS lewat tab baru.
    if (h === null) return diEmas ? <span className={className}>{children}</span> : null;
    return <Link href={h} className={className} onClick={padaBuka}>{children}</Link>;
  };
  if (b.jenis === "teks") return <p><Tebal isi={b.isi} /></p>;
  if (b.jenis === "langkah") return <div><p className="al-sub">{b.judul}</p><ol className="al-langkah">{b.butir.map((x, i) => <li key={i}>{x}</li>)}</ol></div>;
  if (b.jenis === "tautan") return <div className="al-cip-baris">{b.butir.filter((t) => ubah(t.href) !== null).map((t) => <Tautan key={t.href + t.label} href={t.href} className="al-cip">{t.label}</Tautan>)}</div>;
  return (
    <div>
      {b.judul && <p className="al-sub">{b.judul}</p>}
      <ul className="al-daftar">{b.butir.map((x, i) => {
        const isi = <><span><Tebal isi={x.teks} /></span>{x.sub && <small>{x.sub}</small>}</>;
        return <li key={i} data-nada={x.nada}>{x.href ? <Tautan href={x.href}>{isi}</Tautan> : <div>{isi}</div>}</li>;
      })}</ul>
    </div>
  );
}

/** Asisten ALLIES mengambang, satu komponen untuk EMAS dan STARS. Obrolan hanya disimpan di tab browser ini, per akun. */
export function AsistenAllies() {
  const jalur = usePathname() ?? "/", sembunyi = TANPA.test(jalur);
  const [info, setInfo] = useState<Info>({ masuk: false });
  const [buka, setBuka] = useState(false);
  const [uji, setUji] = useState(false);
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [teks, setTeks] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const kotak = useRef<HTMLDivElement>(null), isian = useRef<HTMLTextAreaElement>(null), tombol = useRef<HTMLButtonElement>(null), giliran = useRef(0), akun = useRef<string | null>(null), periksaKe = useRef(0), hentikanSuara = useRef(() => {});

  const kosongkan = useCallback((p: Pesan[] = [], u = false) => { hentikanSuara.current(); diamkan(); giliran.current++; setPesan(p); setUji(u); setTeks(""); setSibuk(false); }, []);
  const lupakan = useCallback(() => { periksaKe.current++; akun.current = null; hapusObrolan(gudang()); kosongkan(); setBuka(false); setInfo({ masuk: false }); }, [kosongkan]);
  /** Mencocokkan panel dengan akun yang sedang masuk. Jawaban yang sudah kedaluwarsa diabaikan. */
  const periksa = useCallback(async () => {
    const ke = ++periksaKe.current;
    let j: Info | null = null;
    for (let i = 0; i < 3 && !j; i++) {
      if (i) await new Promise((r) => setTimeout(r, 800 * i));
      if (ke !== periksaKe.current) return;
      j = await fetch("/api/allies", { cache: "no-store" }).then((r) => (r.ok ? (r.json() as Promise<Info>) : null)).catch(() => null);
    }
    if (ke !== periksaKe.current) return;
    const l = langkahAkun(akun.current, j);
    if (l === "lupakan") return lupakan();
    if (l === "sembunyi") return setInfo({ masuk: false });
    if (l === "muat") { akun.current = j!.akun!; const o = bacaObrolan<Pesan>(gudang(), akun.current); kosongkan(o.p, o.u); }
    setInfo(j!);
  }, [kosongkan, lupakan]);

  // Setiap pindah halaman, saat tab dibuka lagi, dan saat halaman dipulihkan dari riwayat browser.
  useEffect(() => { void periksa(); }, [jalur, periksa]);
  useEffect(() => {
    const lihat = () => { if (document.visibilityState === "visible") void periksa(); };
    const pulih = (e: PageTransitionEvent) => { if (e.persisted) { setInfo({ masuk: false }); void periksa(); } };
    document.addEventListener("visibilitychange", lihat); window.addEventListener("pageshow", pulih); window.addEventListener(PERISTIWA_KELUAR, lupakan);
    return () => { periksaKe.current++; document.removeEventListener("visibilitychange", lihat); window.removeEventListener("pageshow", pulih); window.removeEventListener(PERISTIWA_KELUAR, lupakan); };
  }, [periksa, lupakan]);
  useEffect(() => {
    if (!akun.current) return;
    // Draf tidak ikut disimpan: setelah halaman dimuat ulang, draf lama tidak boleh tampak masih bisa disetujui.
    simpanObrolan(gudang(), akun.current, { u: uji, p: pesan.slice(-30).map((m) => (m.dari === "allies" ? { ...m, jawab: m.jawab.draf?.length ? { blok: [{ jenis: "teks", isi: "Draf ini sudah ditutup. Minta lagi bila masih perlu." }], saran: [] } : m.jawab } : m)) });
  }, [pesan, uji]);
  useEffect(() => { const k = kotak.current; if (k && buka) k.scrollTo({ top: k.scrollHeight }); }, [pesan, sibuk, buka]);
  useEffect(() => { if (buka) isian.current?.focus(); }, [buka]);

  const suara = useSuara({ padaTeks: setTeks, padaSelesai: (t) => void tanya(t, true) });
  const { berhenti } = suara;
  hentikanSuara.current = berhenti;
  const tutup = useCallback(() => { berhenti(); diamkan(); setBuka(false); tombol.current?.focus(); }, [berhenti]);
  const bukaTautan = useCallback(() => { if (window.matchMedia("(max-width: 767px)").matches) setBuka(false); }, []);
  const bersih = (u = uji) => { berhenti(); diamkan(); giliran.current++; setPesan([]); setUji(u); setSibuk(false); isian.current?.focus(); };

  /** lisan = ditanya lewat mikrofon, jadi jawabannya juga dibacakan. Aksi tetap menunggu tombol Setuju. */
  async function tanya(q: string, lisan = false) {
    const isi = q.trim();
    if (!isi || sibuk || !akun.current) return;
    diamkan();
    const g = ++giliran.current;
    const riwayat = pesan.filter((m, i) => !(m.dari === "allies" ? m.jawab.tidakDikirim : (pesan[i + 1] as { jawab?: Jawaban } | undefined)?.jawab?.tidakDikirim)).flatMap((m) => (m.dari === "saya" ? [{ peran: "user", teks: m.teks }] : m.jawab.asli ? [{ peran: "assistant", teks: m.jawab.asli }] : []));
    setPesan((p) => [...p, { dari: "saya", teks: isi }]); setTeks(""); setSibuk(true);
    let jawab: Jawaban;
    try {
      const r = await fetch("/api/allies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pesan: isi, riwayat, uji, akun: akun.current }) }), j = await r.json();
      if (g !== giliran.current) return;
      if (r.status === 401) return lupakan();
      if (r.status === 409) { lupakan(); return void periksa(); }
      jawab = r.ok ? (j as Jawaban) : { blok: [{ jenis: "teks", isi: j.error ?? "Terjadi kesalahan." }], saran: [] };
    } catch { jawab = { blok: [{ jenis: "teks", isi: "Tidak dapat terhubung ke server. Coba lagi." }], saran: [] }; }
    if (g !== giliran.current) return; // obrolan sudah dibersihkan
    setPesan((p) => [...p, { dari: "allies", jawab }]); setSibuk(false);
    if (lisan) bacakan(teksLisan(jawab));
  }

  if (sembunyi || !info.masuk) return null;
  const akhir = pesan[pesan.length - 1];
  const saran = sibuk ? [] : !akhir ? (uji ? ["Ringkasan hari ini", "Lapor CONTOH-B1, layar berkedip"] : info.saran ?? []) : akhir.dari === "allies" ? akhir.jawab.saran : [];
  return (
    <div className="al" data-emas={jalur.startsWith("/imms") || undefined}>
      <button ref={tombol} type="button" className="al-buka" data-buka={buka || undefined} aria-expanded={buka} aria-controls="al-panel" onClick={() => setBuka((b) => !b)}><Sparkles aria-hidden /><span>ALLIES</span></button>
      {buka && (
        <section id="al-panel" className="al-panel" role="dialog" aria-label="Asisten ALLIES" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); tutup(); } }}>
          <header className="al-kepala">
            <span className="al-logo" aria-hidden><Sparkles /></span>
            <div><b>ALLIES</b><small>{uji ? "Mode uji · data contoh" : info.label}</small></div>
            {info.uji && <button type="button" aria-pressed={uji} title="Mode uji AI dengan data contoh" aria-label="Mode uji AI dengan data contoh" onClick={() => bersih(!uji)}><FlaskConical aria-hidden /></button>}
            <button type="button" title="Obrolan baru" aria-label="Obrolan baru" onClick={() => bersih()}><SquarePen aria-hidden /></button>
            <button type="button" title="Tutup" aria-label="Tutup" onClick={tutup}><X aria-hidden /></button>
          </header>
          {uji && <p className="al-uji">Isi obrolan dikirim ke layanan AI di luar rumah sakit. Pakai data contoh saja, jangan ketik data asli.</p>}
          <div ref={kotak} className="al-isi" aria-live="polite">
            {!pesan.length && <div className="al-sambut"><h2>Halo {info.nama}, ada yang bisa dibantu?</h2><p>{info.draf ? "Tanya data, atau minta saya menyiapkan laporan dan perintah kerja. Anda yang menyetujui." : "Tanya data yang boleh Anda lihat."}</p></div>}
            {pesan.map((m, i) => m.dari === "saya" ? <p key={i} className="al-saya">{m.teks}</p> : (
              <div key={i} className="al-jawab">
                {m.jawab.blok.map((b, k) => <Blok key={k} b={b} padaBuka={bukaTautan} />)}
                {m.jawab.draf?.map((d, k) => <KartuDraf key={`${d.id}-${k}`} draf={d} />)}
                {m.jawab.sumber && <small className="al-sumber">{m.jawab.sumber}{m.jawab.ai ? " · bisa keliru, periksa lagi" : ""}</small>}
              </div>
            ))}
            {sibuk && <p className="al-tunggu" role="status"><Loader2 className="al-putar" aria-hidden />Membaca data…</p>}
          </div>
          {saran.length > 0 && <div className="al-saran">{saran.map((s) => <button key={s} type="button" className="al-cip" onClick={() => void tanya(s)}>{s}</button>)}</div>}
          {suara.catatan && <div className="al-uji al-suara" role="status"><p>{suara.catatan}</p>{suara.perluSetuju && <button type="button" className="al-cip" onClick={suara.setujuMulai}>Mulai bicara</button>}</div>}
          <form className="al-tulis" onSubmit={(e) => { e.preventDefault(); berhenti(); void tanya(teks); }}>
            <label htmlFor="al-tanya" className="al-sr">Pesan untuk ALLIES</label>
            <textarea id="al-tanya" ref={isian} rows={1} value={teks} maxLength={500} placeholder={suara.dengar ? "Mendengarkan…" : "Tanya atau minta siapkan draf"} onChange={(e) => setTeks(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void tanya(teks); } }} />
            {suara.ada && <button type="button" className="al-mik" aria-pressed={suara.dengar} aria-label={suara.dengar ? "Berhenti mendengarkan" : "Bicara"} title={suara.dengar ? "Berhenti mendengarkan" : "Bicara (suara diproses pembuat browser)"} disabled={sibuk} onClick={suara.tekan}>{suara.dengar ? <Square aria-hidden /> : <Mic aria-hidden />}</button>}
            <button type="submit" className="al-kirim" disabled={sibuk || !teks.trim()} aria-label="Kirim"><ArrowUp aria-hidden /></button>
          </form>
        </section>
      )}
    </div>
  );
}
