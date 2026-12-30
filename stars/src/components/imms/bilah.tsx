"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type CSSProperties } from "react";
import { Boxes, CircleHelp, House, ScanQrCode, UserRound, type LucideIcon } from "lucide-react";
import { BANTUAN, PINDAI, posisiBilah, susunBilah } from "@/lib/emas-bilah";
import type { MenuCms } from "@/lib/emas-cms";
import { BUKA_PINDAI } from "./pindai-kamera";
import "./bilah.css";

const IKON: Record<string, LucideIcon> = { "/imms": House, "/imms/inventaris": Boxes, [PINDAI]: ScanQrCode, [BANTUAN]: CircleHelp, "/imms/akun": UserRound };
/** Isian yang memunculkan papan ketik di HP. */
const DIKETIK = "textarea, [contenteditable='true'], input:not([type=checkbox], [type=radio], [type=file], [type=range], [type=button], [type=submit], [type=color])";

/**
 * Menu utama EMAS setelah masuk akun, semua versi tampilan. HP dan tablet tegak: bilah kaca di tepi bawah, tombol Pindai menonjol di tengah.
 * Laptop: bilah yang sama berdiri di sisi kanan, hanya ikon; namanya muncul saat mouse diarahkan atau dipilih dengan keyboard. Letak, bentuk, dan ruang yang disisakan di halaman diatur di bilah.css.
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

  if (!n) return null;
  return (
    <nav ref={ref} className="emas-bilah" aria-label="Menu cepat EMAS" data-polos={tengah < 0 ? "1" : undefined} style={{ "--n": n, "--k": tengah, "--di": Math.max(kini, 0) } as CSSProperties}>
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
