"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Boxes, CircleHelp, House, ScanQrCode, UserRound, type LucideIcon } from "lucide-react";
import { BANTUAN, PINDAI, posisiBilah, susunBilah } from "@/lib/emas-bilah";
import type { MenuCms } from "@/lib/emas-cms";
import { BUKA_PINDAI } from "./pindai-kamera";
import "./bilah.css";

const IKON: Record<string, LucideIcon> = { "/imms": House, "/imms/inventaris": Boxes, [PINDAI]: ScanQrCode, [BANTUAN]: CircleHelp, "/imms/akun": UserRound };
/** Laporan kerusakan yang sudah mulai diisi hilang bila halamannya ditinggalkan, padahal bilah berada dekat jempol. */
const laporanTerisi = () => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(".ls #lapor-alat, .ls #lapor-keluhan")].some((i) => i.value.trim());
/** Isian yang memunculkan papan ketik di HP. */
const DIKETIK = "textarea, [contenteditable='true'], input:not([type=checkbox], [type=radio], [type=file], [type=range], [type=button], [type=submit], [type=color])";

/** Lensa untuk pembiasan: tengahnya datar, isi halaman hanya melengkung di pinggir kaca. Merah menggeser mendatar, hijau menggeser tegak. */
const petaLensa = (w: number, h: number, r: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#0f0"/><stop offset="1" stop-color="#000"/></linearGradient><filter id="k" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6"/></filter></defs><rect width="100%" height="100%"/><rect width="100%" height="100%" fill="url(#x)"/><rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:screen"/><rect x="10" y="10" width="${w - 20}" height="${h - 20}" rx="${r}" fill="#808000" filter="url(#k)"/></svg>`)}`;

/**
 * Menu utama EMAS setelah masuk akun, semua versi tampilan. HP dan tablet tegak: bilah kaca di tepi bawah, tombol Pindai menonjol di tengah.
 * Laptop: bilah yang sama berdiri di sisi kanan, lurus, ikonnya sama rata tanpa tulisan; namanya muncul saat mouse diarahkan atau dipilih dengan keyboard. Letak, bentuk, dan ruang yang disisakan di halaman diatur di bilah.css.
 */
export function BilahEmas({ menu, mati }: { menu?: Record<string, MenuCms>; mati?: string[] }) {
  const path = usePathname() ?? "/imms", ref = useRef<HTMLElement>(null);
  const isi = susunBilah(menu, mati), { n, tengah, kini } = posisiBilah(isi, path);

  // Papan ketik HP: bilah menepi selama mengetik supaya kolom isian dan tombol simpan tidak terhimpit.
  useEffect(() => {
    const el = ref.current; if (!el || !matchMedia("(pointer: coarse)").matches) return;
    let t = 0;
    const cek = () => { clearTimeout(t); if ((document.activeElement as HTMLElement | null)?.matches(DIKETIK)) el.dataset.ketik = "1"; else t = window.setTimeout(() => { delete el.dataset.ketik; }, 180); }; // jeda: ketukan yang menutup papan ketik tidak mengenai bilah
    const lepas = () => setTimeout(cek);
    document.addEventListener("focusin", cek); document.addEventListener("focusout", lepas);
    return () => { clearTimeout(t); document.removeEventListener("focusin", cek); document.removeEventListener("focusout", lepas); };
  }, []);

  // Laptop: Esc menutup nama tombol yang sedang muncul; terbuka lagi setelah mouse atau fokus berpindah.
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const tutup = (e: KeyboardEvent) => { if (e.key === "Escape") el.dataset.tutup = "1"; }, buka = () => { delete el.dataset.tutup; };
    document.addEventListener("keydown", tutup); el.addEventListener("pointerover", buka); el.addEventListener("focusin", buka);
    return () => { document.removeEventListener("keydown", tutup); el.removeEventListener("pointerover", buka); el.removeEventListener("focusin", buka); };
  }, []);

  // Pembiasan tepi kaca di sisi kanan. Baru ada di Chrome, Edge, dan sejenisnya; Safari dan Firefox memakai kabur biasa (--bl-bias tidak dipasang).
  const [lensa, setLensa] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const el = ref.current; if (!el || !("userAgentData" in navigator) || typeof ResizeObserver !== "function") return;
    const ukur = new ResizeObserver(() => { const w = el.offsetWidth, h = el.offsetHeight; setLensa((l) => (w >= h ? null : l?.w === w && l.h === h ? l : { w, h })); });
    ukur.observe(el); return () => ukur.disconnect();
  }, [n]);

  if (!n) return null;
  return (
    <nav ref={ref} className="emas-bilah" aria-label="Menu cepat EMAS" data-polos={tengah < 0 ? "1" : undefined}
      onClickCapture={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || !(e.target as Element).closest("a, .bl-pindai") || !laporanTerisi() || window.confirm("Laporan belum dikirim. Tinggalkan halaman ini? Isiannya akan hilang.")) return; e.preventDefault(); e.stopPropagation(); }}
      style={{ "--n": n, "--k": tengah, "--di": Math.max(kini, 0), ...(lensa && { "--bl-bias": "url(#bl-bias) blur(1.5px)" }) } as CSSProperties}>
      {lensa && <svg className="bl-lensa-svg" width="0" height="0" aria-hidden>{([["bl-bias", lensa.h], ["bl-bias-bulat", lensa.w]] as const).map(([id, h]) => <filter key={id} id={id} x="0" y="0" width={lensa.w} height={h} filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB"><feImage href={petaLensa(lensa.w, h, id === "bl-bias" ? 20 : (h - 20) / 2)} x="0" y="0" width={lensa.w} height={h} preserveAspectRatio="none" result="peta" /><feDisplacementMap in="SourceGraphic" in2="peta" scale="34" xChannelSelector="R" yChannelSelector="G" /></filter>)}</svg>}
      <span className="bl-bayang" aria-hidden><i /></span><span className="bl-kabur" aria-hidden /><span className="bl-kabur bl-tonjol" aria-hidden /><span className="bl-kaca" aria-hidden /><span className="bl-tepi" aria-hidden />
      <span className="bl-lensa" data-ada={kini < 0 ? undefined : "1"} aria-hidden><i /></span>
      {isi.map(({ href, label }, i) => {
        const Ikon = IKON[href];
        if (href === PINDAI) return (
          <button key={href} type="button" className="bl-item bl-pindai" onClick={() => window.dispatchEvent(new Event(BUKA_PINDAI))} aria-label="Pindai QR alat">
            <span className="bl-bulat"><Ikon aria-hidden /></span><span className="bl-label">{label}</span>
          </button>
        );
        const dalam = <><span className="bl-ikon"><Ikon aria-hidden /></span><span className="bl-label">{label}</span></>;
        if (href === BANTUAN) return <button key={href} type="button" className="bl-item" onClick={() => window.dispatchEvent(new Event("emas:bantuan"))} aria-haspopup="dialog" aria-label="Bantuan dan aksesibilitas" aria-keyshortcuts="Alt+H">{dalam}</button>;
        return <Link key={href} href={href} className="bl-item" aria-current={i === kini ? "page" : undefined} aria-label={label}>{dalam}</Link>;
      })}
    </nav>
  );
}
