"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, FlaskConical, Loader2, Mic, Sparkles, Square, SquarePen, Undo2, X } from "lucide-react";
import type { BlokJawaban, Jawaban } from "@/lib/allies";
import { useTautanEmas } from "@/lib/tautan-emas";
import { KartuDraf } from "./kartu-draf";
import { bacaLetak, keLetak, kotakTokoh, lompat, simpanLetak, tenang, type Kotak, type Letak } from "./pindah";
import { useRumah } from "./rumah";
import { bacakan, diamkan, teksLisan, useSuara } from "./suara";
import { tengok } from "./hidup";
import { TokohAllies, tiruanTokoh, UKURAN } from "./tokoh";
import "./asisten.css";

type Pesan = { dari: "saya"; teks: string } | { dari: "allies"; jawab: Jawaban };
type Info = { masuk: boolean; nama?: string; saran?: string[]; draf?: boolean; ai?: boolean; label?: string; uji?: boolean };

/** Tempat tokoh ALLIES di EMAS: logo (awal), letak pilihan pengguna, atau di dalam panel mengikuti pekerjaannya. */
type Tempat = "rumah" | "bebas" | "sambut" | "kepala" | "status";

const KUNCI = "allies-obrolan", KENAL = "allies-kenal";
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

/**
 * Asisten ALLIES, satu komponen untuk EMAS dan STARS. Obrolan hanya disimpan di tab browser ini.
 * STARS: tombol mengambang. EMAS: tokoh yang duduk di logo, lalu pindah ke tempat ia bekerja (tokoh.tsx, pindah.ts, rumah.tsx).
 */
export function AsistenAllies() {
  const jalur = usePathname() ?? "/", sembunyi = TANPA.test(jalur);
  const [info, setInfo] = useState<Info>({ masuk: false });
  const [buka, setBuka] = useState(false);
  const [uji, setUji] = useState(false);
  const [pesan, setPesan] = useState<Pesan[]>([]);
  const [teks, setTeks] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const kotak = useRef<HTMLDivElement>(null), isian = useRef<HTMLTextAreaElement>(null), tombol = useRef<HTMLButtonElement>(null), giliran = useRef(0), fokusBalik = useRef(false);

  const diEmas = jalur.startsWith("/imms"), rumah = useRumah();
  const [letak, setLetak] = useState<Letak | null>(null);
  const [seret, setSeret] = useState(false);
  const [rasa, setRasa] = useState<"senang" | "bingung" | null>(null);
  const [kenal, setKenal] = useState(true);
  const [tanpaRumah, setTanpaRumah] = useState(false);
  const wadah = useRef<HTMLDivElement>(null), tokoh = useRef<HTMLSpanElement>(null), asal = useRef<Kotak | null>(null), abaikanKlik = useRef(false);
  const tempat: Tempat | null = !diEmas ? null : !buka ? (letak ? "bebas" : "rumah") : sibuk ? "status" : pesan.length ? "kepala" : "sambut";
  /** Dipanggil tepat sebelum tokoh pindah tempat, agar lompatannya berangkat dari posisi yang terlihat. */
  const catat = useCallback(() => { asal.current = kotakTokoh(tokoh.current); }, []);

  useEffect(() => { setLetak(bacaLetak()); try { setKenal(localStorage.getItem(KENAL) === "1"); } catch { /* diblokir: salam tidak ditampilkan */ } }, []);
  const sudahKenal = useCallback(() => { setKenal(true); try { localStorage.setItem(KENAL, "1"); } catch { /* diblokir */ } }, []);
  // Kepala EMAS dipasang ulang saat pindah kerangka; tombol cadangan baru muncul bila tempatnya memang tidak ada.
  useEffect(() => { setTanpaRumah(false); if (rumah || !diEmas) return; const t = setTimeout(() => setTanpaRumah(true), 500); return () => clearTimeout(t); }, [rumah, diEmas]);
  useEffect(() => { if (!rasa) return; const t = setTimeout(() => setRasa(null), 2200); return () => clearTimeout(t); }, [rasa]);

  // Dicek saat pertama tampil dan tiap pindah halaman selama belum masuk (setelah login tombol muncul sendiri).
  useEffect(() => {
    if (sembunyi || info.masuk) return;
    let batal = false;
    fetch("/api/allies").then((r) => (r.ok ? r.json() : null)).then((j: Info | null) => { if (!batal && j?.masuk) setInfo(j); }).catch(() => {});
    return () => { batal = true; };
  }, [jalur, sembunyi, info.masuk]);

  useEffect(() => { try { const j = JSON.parse(sessionStorage.getItem(KUNCI) ?? "null") as { p?: Pesan[]; u?: boolean } | null; if (Array.isArray(j?.p)) { setPesan(j.p); setUji(Boolean(j.u)); } } catch { /* tab baru */ } }, []);
  useEffect(() => {
    // Draf tidak ikut disimpan: setelah halaman dimuat ulang, draf lama tidak boleh tampak masih bisa disetujui.
    try { sessionStorage.setItem(KUNCI, JSON.stringify({ u: uji, p: pesan.slice(-30).map((m) => (m.dari === "allies" ? { ...m, jawab: m.jawab.draf?.length ? { blok: [{ jenis: "teks", isi: "Draf ini sudah ditutup. Minta lagi bila masih perlu." }], saran: [] } : m.jawab } : m)) })); } catch { /* penuh atau diblokir */ }
  }, [pesan, uji]);
  useEffect(() => { const k = kotak.current; if (k && buka) k.scrollTo({ top: k.scrollHeight }); }, [pesan, sibuk, buka]);
  // Setelah gulir di atas, supaya tujuan lompatan diukur di posisi akhirnya.
  useLayoutEffect(() => { if (asal.current && tokoh.current && !tenang()) tokoh.current.style.visibility = "hidden"; }, [tempat]);
  useEffect(() => {
    const d = asal.current, el = tokoh.current; asal.current = null;
    if (!d || !el || !wadah.current || tenang()) return;
    const r = el.getBoundingClientRect(); tengok((r.left - d.left) / 240, (r.top - d.top) / 240, 0.9); // menoleh ke arah tujuan
    lompat(d, el, wadah.current, (t) => tiruanTokoh(t, r.width, tempat === "rumah", tempat === "status" ? "kerja" : "diam"));
  }, [tempat]);
  useEffect(() => { if (buka) isian.current?.focus({ preventScroll: true }); else if (fokusBalik.current) { fokusBalik.current = false; tombol.current?.focus({ preventScroll: true }); } }, [buka]);

  const suara = useSuara({ padaTeks: setTeks, padaSelesai: (t) => void tanya(t, true) });
  const { berhenti } = suara;
  const tutup = useCallback(() => { catat(); berhenti(); diamkan(); fokusBalik.current = true; setBuka(false); }, [berhenti, catat]);
  const bukaTautan = useCallback(() => { if (window.matchMedia("(max-width: 767px)").matches) { catat(); setBuka(false); } }, [catat]);
  const bersih = (u = uji) => { catat(); setRasa(null); berhenti(); diamkan(); giliran.current++; setPesan([]); setUji(u); setSibuk(false); isian.current?.focus(); };

  /** lisan = ditanya lewat mikrofon, jadi jawabannya juga dibacakan. Aksi tetap menunggu tombol Setuju. */
  async function tanya(q: string, lisan = false) {
    const isi = q.trim();
    if (!isi || sibuk) return;
    diamkan();
    const g = ++giliran.current;
    const riwayat = pesan.filter((m, i) => !(m.dari === "allies" ? m.jawab.tidakDikirim : (pesan[i + 1] as { jawab?: Jawaban } | undefined)?.jawab?.tidakDikirim)).flatMap((m) => (m.dari === "saya" ? [{ peran: "user", teks: m.teks }] : m.jawab.asli ? [{ peran: "assistant", teks: m.jawab.asli }] : []));
    catat(); setRasa(null);
    setPesan((p) => [...p, { dari: "saya", teks: isi }]); setTeks(""); setSibuk(true);
    let jawab: Jawaban, lancar = false;
    try {
      const r = await fetch("/api/allies", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ pesan: isi, riwayat, uji }) }), j = await r.json();
      lancar = r.ok;
      if (r.status === 401) setInfo({ masuk: false });
      jawab = r.ok ? (j as Jawaban) : { blok: [{ jenis: "teks", isi: j.error ?? "Terjadi kesalahan." }], saran: [] };
    } catch { jawab = { blok: [{ jenis: "teks", isi: "Tidak dapat terhubung ke server. Coba lagi." }], saran: [] }; }
    if (g !== giliran.current) return; // obrolan sudah dibersihkan
    catat(); setRasa(lancar ? "senang" : "bingung");
    setPesan((p) => [...p, { dari: "allies", jawab }]); setSibuk(false);
    if (lisan) bacakan(teksLisan(jawab));
  }

  const tekan = () => { if (abaikanKlik.current) return; catat(); sudahKenal(); setBuka((b) => !b); };
  const pulang = () => { if (!buka) catat(); setLetak(null); simpanLetak(null); };
  /** Tokoh bisa diseret ke mana saja; dilepas dekat logo, ia kembali menyatu. Tanpa menyeret: tombol "Kembalikan ke logo" di panel. */
  const mulaiSeret = (e: React.PointerEvent) => {
    if (e.button !== 0 || buka) return;
    const { clientX: x0, clientY: y0, pointerId: id } = e;
    let geser = false, kini: Letak | null = null;
    const gerak = (m: PointerEvent) => {
      if (m.pointerId !== id || (!geser && Math.hypot(m.clientX - x0, m.clientY - y0) < 8)) return;
      if (!geser) { geser = true; setSeret(true); sudahKenal(); }
      tengok(m.movementX / 9, m.movementY / 9, 0.5); kini = keLetak(m.clientX, m.clientY); setLetak(kini);
    };
    const lepas = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      window.removeEventListener("pointermove", gerak); window.removeEventListener("pointerup", lepas); window.removeEventListener("pointercancel", lepas);
      if (!geser) return;
      setSeret(false); abaikanKlik.current = true; setTimeout(() => { abaikanKlik.current = false; }, 60);
      const r = rumah?.getBoundingClientRect();
      if (r && Math.hypot(m.clientX - r.left, m.clientY - r.top) < 72) pulang(); else simpanLetak(kini);
    };
    window.addEventListener("pointermove", gerak); window.addEventListener("pointerup", lepas); window.addEventListener("pointercancel", lepas);
  };

  if (sembunyi || !info.masuk) return null;
  const suasana = sibuk ? "kerja" : rasa ?? "diam";
  const si = (t: Tempat, ukuran: number) => tempat === t && <span ref={tokoh} className="al-tokoh"><TokohAllies ukuran={ukuran} suasana={suasana} menyatu={t === "rumah"} /></span>;
  const sifatTombol = { type: "button", "aria-label": "ALLIES, asisten EMAS", title: "ALLIES: tekan untuk bertanya, seret untuk memindahkan", "aria-expanded": buka, "aria-controls": "al-panel", onClick: tekan, onPointerDown: mulaiSeret } as const;
  const diLogo = (!letak || seret) && (
    <span className="al al-rumah" data-cadangan={!rumah || undefined}>
      <button {...sifatTombol} ref={letak ? undefined : tombol} className="al-rumah-tombol">{si("rumah", UKURAN.menyatu)}</button>
      {!kenal && tempat === "rumah" && <span className="al-balon"><span><b>Halo, saya ALLIES.</b> Tekan saya untuk bertanya, seret untuk memindahkan.</span><button type="button" aria-label="Tutup salam" onClick={sudahKenal}><X aria-hidden /></button></span>}
    </span>
  );
  const akhir = pesan[pesan.length - 1];
  const saran = sibuk ? [] : !akhir ? (uji ? ["Ringkasan hari ini", "Lapor CONTOH-B1, layar berkedip"] : info.saran ?? []) : akhir.dari === "allies" ? akhir.jawab.saran : [];
  return (
    <div ref={wadah} className="al" data-emas={diEmas || undefined}>
      {!diEmas ? <button ref={tombol} type="button" className="al-buka" data-buka={buka || undefined} aria-expanded={buka} aria-controls="al-panel" onClick={() => setBuka((b) => !b)}><Sparkles aria-hidden /><span>ALLIES</span></button>
        : rumah ? createPortal(diLogo, rumah) : tanpaRumah && diLogo}
      {tempat === "bebas" && letak && <button {...sifatTombol} ref={tombol} className="al-bebas" data-seret={seret || undefined} style={{ "--x": letak.x, "--y": letak.y } as React.CSSProperties}>{si("bebas", UKURAN.diam)}</button>}
      {buka && (
        <section id="al-panel" className="al-panel" role="dialog" aria-label="Asisten ALLIES" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); tutup(); } }}>
          <header className="al-kepala">
            <span className="al-logo" data-tokoh={diEmas || undefined} aria-hidden>{diEmas ? si("kepala", UKURAN.diam) : <Sparkles />}</span>
            <div><b>ALLIES</b><small>{uji ? "Mode uji · data contoh" : info.label}</small></div>
            {info.uji && <button type="button" aria-pressed={uji} title="Mode uji AI dengan data contoh" aria-label="Mode uji AI dengan data contoh" onClick={() => bersih(!uji)}><FlaskConical aria-hidden /></button>}
            {diEmas && letak && <button type="button" title="Kembalikan ALLIES ke logo" aria-label="Kembalikan ALLIES ke logo" onClick={pulang}><Undo2 aria-hidden /></button>}
            <button type="button" title="Obrolan baru" aria-label="Obrolan baru" onClick={() => bersih()}><SquarePen aria-hidden /></button>
            <button type="button" title="Tutup" aria-label="Tutup" onClick={tutup}><X aria-hidden /></button>
          </header>
          {uji && <p className="al-uji">Isi obrolan dikirim ke layanan AI di luar rumah sakit. Pakai data contoh saja, jangan ketik data asli.</p>}
          <div ref={kotak} className="al-isi" aria-live="polite">
            {!pesan.length && <div className="al-sambut">{diEmas && <div className="al-sambut-tokoh">{si("sambut", UKURAN.diam)}</div>}<h2>Halo {info.nama}, ada yang bisa dibantu?</h2><p>{info.draf ? "Tanya data, atau minta saya menyiapkan laporan dan perintah kerja. Anda yang menyetujui." : "Tanya data yang boleh Anda lihat."}</p></div>}
            {pesan.map((m, i) => m.dari === "saya" ? <p key={i} className="al-saya">{m.teks}</p> : (
              <div key={i} className="al-jawab">
                {m.jawab.blok.map((b, k) => <Blok key={k} b={b} padaBuka={bukaTautan} />)}
                {m.jawab.draf?.map((d, k) => <KartuDraf key={`${d.id}-${k}`} draf={d} />)}
                {m.jawab.sumber && <small className="al-sumber">{m.jawab.sumber}{m.jawab.ai ? " · bisa keliru, periksa lagi" : ""}</small>}
              </div>
            ))}
            {sibuk && <p className="al-tunggu" role="status">{diEmas ? <span className="al-status-tokoh">{si("status", UKURAN.kerja)}</span> : <Loader2 className="al-putar" aria-hidden />}Membaca data…</p>}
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
