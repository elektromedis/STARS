"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ChevronDown, MessageSquareText, ScanQrCode, Search, Send, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import "./panduan-lapor.css";

const KUNCI = "lapor-panduan-tutup";

/** Panduan Lapor Kerusakan: 3 kartu 3D (judul singkat + keterangan rinci). Kartu condong mengikuti kursor/jari secara real-time
 *  dan melayang pelan saat diam; animasi berhenti di luar layar, saat tab tersembunyi, dan bila pengguna memilih gerak dikurangi. */
const LANGKAH = [
  {
    warna: "lapor3d-biru", ikon: ScanQrCode, ikon2: Search, judul: "Scan atau cari",
    rinci: ["Arahkan kamera ke stiker QR pada alat.", "Atau ketik nama, merek, atau nomor seri lalu pilih dari daftar.", "Pastikan unit kerja dan ruangan, mis. \"ICU, bed 3\"."],
  },
  {
    warna: "lapor3d-jingga", ikon: MessageSquareText, ikon2: Camera, judul: "Cerita masalah",
    rinci: ["Tulis gejala dan sejak kapan terjadi.", "Sebutkan dampaknya ke pelayanan pasien.", "Lampirkan foto layar error atau video singkat bila ada."],
  },
  {
    warna: "lapor3d-ungu", ikon: UserRound, ikon2: Send, judul: "Nama dan kirim",
    rinci: ["Tulis nama dan nomor WhatsApp agar teknisi bisa menghubungi.", "Goreskan tanda tangan bila mau.", "Periksa ringkasan, lalu tekan Kirim laporan."],
  },
] as const;

function Kartu3D({ i, warna, Ikon, Ikon2, judul, rinci }: { i: number; warna: string; Ikon: typeof Search; Ikon2: typeof Search; judul: string; rinci: readonly string[] }) {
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
      el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
      el.dataset.aktif = "1";
    });
  };
  const lepas = () => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(bingkai.current);
    el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); el.style.removeProperty("--mx"); el.style.removeProperty("--my");
    delete el.dataset.aktif;
  };
  return (
    <li ref={ref} className="lapor3d-kartu" style={{ "--tunda": `${i * -2.2}s` } as React.CSSProperties}
      onPointerMove={gerak} onPointerLeave={lepas} onPointerCancel={lepas} onPointerUp={(e) => e.pointerType === "touch" && lepas()}>
      <div className="lapor3d-badan">
        <div className={cn("lapor3d-panggung", warna)} aria-hidden>
          <span className="lapor3d-cincin" />
          <span className="lapor3d-ikon"><Ikon strokeWidth={1.6} /></span>
          <span className="lapor3d-ikon2"><Ikon2 /></span>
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
export function PanduanLapor({ judul, langkah }: { judul?: string; langkah?: { judul: string; rinci: string }[] } = {}) {
  const daftarLangkah = LANGKAH.map((L, i) => {
    const c = langkah?.[i];
    const rinci = c?.rinci.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    return { ...L, judul: c?.judul.trim() || L.judul, rinci: rinci?.length ? rinci : L.rinci };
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
  const ubah = () => { const b = !buka; setBuka(b); try { localStorage.setItem(KUNCI, b ? "0" : "1"); } catch { /* abaikan */ } };
  return (
    <section aria-labelledby="judul-panduan-lapor" className="mb-5 rounded-2xl border bg-card/95 p-4 shadow-card sm:p-5">
      <button type="button" onClick={ubah} aria-expanded={buka} aria-controls="isi-panduan-lapor" className="flex w-full items-center gap-2 text-left">
        <span id="judul-panduan-lapor" className="text-base font-bold text-navy-800 dark:text-white">{judul?.trim() || "Cara melapor dalam 3 langkah"}</span>
        <span className="text-xs text-muted-foreground">± 1 menit</span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-300">{buka ? "Sembunyikan" : "Tampilkan"} <ChevronDown className={cn("size-4 transition", buka && "rotate-180")} aria-hidden /></span>
      </button>
      {buka && (
        <ol ref={daftar} id="isi-panduan-lapor" className="lapor3d mt-4 grid gap-4 sm:grid-cols-3" data-jalan="0">
          {daftarLangkah.map(({ warna, ikon, ikon2, judul, rinci }, i) => (
            <Kartu3D key={i} i={i} warna={warna} Ikon={ikon} Ikon2={ikon2} judul={judul} rinci={rinci} />
          ))}
        </ol>
      )}
    </section>
  );
}
