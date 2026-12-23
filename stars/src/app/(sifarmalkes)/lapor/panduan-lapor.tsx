"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ChevronDown, Search, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import "./panduan-lapor.css";

const KUNCI = "lapor-panduan-tutup";

/** Panduan Lapor Kerusakan: 3 kartu 3D (judul singkat + keterangan rinci). Kartu condong mengikuti kursor/jari secara real-time
 *  dan melayang pelan saat diam; animasi berhenti di luar layar, saat tab tersembunyi, dan bila pengguna memilih gerak dikurangi. */
const LANGKAH = [
  {
    warna: "lapor3d-biru", adegan: "scan", judul: "Scan atau cari",
    rinci: ["Arahkan kamera ke stiker QR pada alat.", "Atau ketik nama, merek, atau nomor seri lalu pilih dari daftar.", "Pastikan unit kerja dan ruangan, mis. \"ICU, bed 3\"."],
  },
  {
    warna: "lapor3d-jingga", adegan: "cerita", judul: "Cerita masalah",
    rinci: ["Tulis gejala dan sejak kapan terjadi.", "Sebutkan dampaknya ke pelayanan pasien.", "Lampirkan foto layar error atau video singkat bila ada."],
  },
  {
    warna: "lapor3d-ungu", adegan: "kirim", judul: "Nama dan kirim",
    rinci: ["Tulis nama dan nomor WhatsApp agar teknisi bisa menghubungi.", "Goreskan tanda tangan bila mau.", "Periksa ringkasan, lalu tekan Kirim laporan."],
  },
] as const;

/** Modul QR sederhana 9x9 (tiga penanda sudut + pola isi) untuk adegan pindai. */
const QR = [
  "111101111", "100101001", "101111101", "100100001", "111010111", "000110010", "111011010", "100100111", "111101101",
];

/** Adegan 3D tiap langkah: digambar dengan CSS/SVG ringan, bergerak hanya lewat transform/opacity. */
function Adegan({ jenis }: { jenis: "scan" | "cerita" | "kirim" }) {
  if (jenis === "scan") return (
    <div className="adg adg-scan">
      <div className="adg-hp lapis1">
        <svg viewBox="0 0 9 9" className="adg-qr" shapeRendering="crispEdges">
          {QR.flatMap((baris, y) => [...baris].map((b, x) => b === "1" ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null))}
        </svg>
        <i className="adg-garis-scan" />
      </div>
      <span className="adg-kaca lapis2"><Search strokeWidth={2.4} /></span>
    </div>
  );
  if (jenis === "cerita") return (
    <div className="adg adg-cerita">
      <span className="adg-balon b1 lapis1"><i /><i /><i className="pendek" /></span>
      <span className="adg-balon b2 lapis2"><b /><b /><b /></span>
      <span className="adg-balon b3 lapis3"><Camera /></span>
    </div>
  );
  return (
    <div className="adg adg-kirim">
      <div className="adg-kertas lapis1">
        <svg viewBox="0 0 120 50" className="adg-ttd" fill="none"><path d="M6 36c10-22 18-26 20-14s-6 18 2 8 14-24 18-16-4 20 4 12 10-14 16-10 2 12 10 8 12-8 18-6 10 2 20-2" /></svg>
        <i className="adg-garis-nama" />
      </div>
      <span className="adg-pesawat lapis3"><Send strokeWidth={2.2} /></span>
    </div>
  );
}

/** Media kartu dari CMS EMAS (foto/video), menggantikan adegan animasi bawaan. */
type MediaKartu = { src: string; jenis: "foto" | "video" };

function Kartu3D({ i, warna, adegan, judul, rinci, media }: { i: number; warna: string; adegan: "scan" | "cerita" | "kirim"; judul: string; rinci: readonly string[]; media?: MediaKartu }) {
  const ref = useRef<HTMLLIElement>(null);
  const bingkai = useRef(0);
  const gerak = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || !e.isPrimary) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    cancelAnimationFrame(bingkai.current);
    bingkai.current = requestAnimationFrame(() => {
      el.style.setProperty("--ry", `${((x - 0.5) * 18).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - y) * 14).toFixed(2)}deg`);
      el.style.setProperty("--px", `${((x - 0.5) * 12).toFixed(1)}px`);
      el.style.setProperty("--py", `${((y - 0.5) * 12).toFixed(1)}px`);
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      el.dataset.aktif = "1";
    });
  };
  const lepas = () => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(bingkai.current);
    el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); el.style.removeProperty("--mx"); el.style.removeProperty("--my"); el.style.removeProperty("--px"); el.style.removeProperty("--py");
    delete el.dataset.aktif;
  };
  return (
    <li ref={ref} className="lapor3d-kartu" style={{ "--tunda": `${i * -2.2}s` } as React.CSSProperties}
      onPointerMove={gerak} onPointerLeave={lepas} onPointerCancel={lepas} onPointerUp={(e) => e.pointerType === "touch" && lepas()}>
      <div className="lapor3d-badan">
        <div className={cn("lapor3d-panggung", warna)} aria-hidden>
          <span className="lapor3d-cincin" />
          {media ? (media.jenis === "video"
            ? <video src={media.src} autoPlay muted loop playsInline preload="metadata" className="lapor3d-media" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} />
            // eslint-disable-next-line @next/next/no-img-element
            : <img src={media.src} alt="" loading="lazy" className="lapor3d-media" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", borderRadius: "inherit" }} />)
            : <Adegan jenis={adegan} />}
          <span className="lapor3d-nomor">{i + 1}</span>
          <span className="lapor3d-kilau" />
        </div>
        <div className="lapor3d-teks">
          <p className="text-[11px] font-semibold uppercase tracking-[.14em] text-muted-foreground">Langkah {i + 1}</p>
          <p className="text-base font-bold text-navy-800 dark:text-white">{judul}</p>
          <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-muted-foreground">
            {rinci.map((t) => <li key={t} className="flex gap-1.5"><span className="mt-[7px] size-1 shrink-0 rounded-full bg-current opacity-60" aria-hidden />{t}</li>)}
          </ul>
        </div>
      </div>
    </li>
  );
}

/** `judul`/`langkah` dari CMS EMAS (opsional): isian kosong tetap memakai teks bawaan. Rinci = satu poin per baris. */
export function PanduanLapor({ judul, langkah }: { judul?: string; langkah?: { judul: string; rinci: string; media?: MediaKartu }[] } = {}) {
  const daftarLangkah = LANGKAH.map((L, i) => {
    const c = langkah?.[i];
    const rinci = c?.rinci.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    return { ...L, judul: c?.judul.trim() || L.judul, rinci: rinci?.length ? rinci : L.rinci, media: c?.media };
  });
  const [buka, setBuka] = useState(true);
  const daftar = useRef<HTMLOListElement>(null);
  useEffect(() => { try { if (localStorage.getItem(KUNCI) === "1") setBuka(false); } catch { /* mode privat */ } }, []);
  // Hentikan animasi melayang saat kartu tidak terlihat atau tab disembunyikan (hemat CPU/baterai).
  useEffect(() => {
    const el = daftar.current;
    if (!el) return;
    let tampak = false;
    const atur = () => { el.dataset.jalan = tampak && document.visibilityState === "visible" ? "1" : "0"; };
    const io = new IntersectionObserver(([e]) => { tampak = e.isIntersecting; atur(); }, { rootMargin: "80px" });
    io.observe(el);
    document.addEventListener("visibilitychange", atur);
    return () => { io.disconnect(); document.removeEventListener("visibilitychange", atur); };
  }, [buka]);
  // Tutup otomatis setelah panduan terlihat di layar selama 30 detik (dihitung hanya saat tampak dan tab aktif).
  const [hitung, setHitung] = useState<number | null>(null);
  useEffect(() => {
    const el = daftar.current;
    if (!buka || !el) return;
    let tampak = false, sisa = 30, akhir = 0;
    const io = new IntersectionObserver(([e]) => { tampak = e.intersectionRatio >= 0.5; }, { threshold: [0, 0.5, 1] });
    io.observe(el);
    const t = setInterval(() => {
      if (!tampak || document.hidden) return;
      sisa -= 1; setHitung(sisa);
      if (sisa <= 0 && !akhir) { akhir = 1; clearInterval(t); setBuka(false); setHitung(null); try { localStorage.setItem(KUNCI, "1"); } catch { /* abaikan */ } }
    }, 1000);
    return () => { clearInterval(t); io.disconnect(); };
  }, [buka]);
  const ubah = () => { const b = !buka; setBuka(b); try { localStorage.setItem(KUNCI, b ? "0" : "1"); } catch { /* abaikan */ } };
  return (
    <section aria-labelledby="judul-panduan-lapor" className="mb-5 rounded-2xl border bg-card/95 p-4 shadow-card sm:p-5">
      <button type="button" onClick={ubah} aria-expanded={buka} aria-controls="isi-panduan-lapor" className="flex w-full items-center gap-2 text-left">
        <span id="judul-panduan-lapor" className="text-base font-bold text-navy-800 dark:text-white">{judul?.trim() || "Cara melapor dalam 3 langkah"}</span>
        <span className="text-xs text-muted-foreground">{buka && hitung != null && hitung <= 10 ? `tertutup dalam ${hitung} dtk` : "± 1 menit"}</span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-300">{buka ? "Sembunyikan" : "Tampilkan"} <ChevronDown className={cn("size-4 transition", buka && "rotate-180")} aria-hidden /></span>
      </button>
      {buka && (
        <ol ref={daftar} id="isi-panduan-lapor" className="lapor3d mt-4 grid gap-4 sm:grid-cols-3" data-jalan="0">
          {daftarLangkah.map(({ warna, adegan, judul, rinci, media }, i) => (
            <Kartu3D key={i} i={i} warna={warna} adegan={adegan} judul={judul} rinci={rinci} media={media} />
          ))}
        </ol>
      )}
    </section>
  );
}
