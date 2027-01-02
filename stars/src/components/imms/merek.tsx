"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { tenang } from "@/components/allies/pindah";
import { RumahAllies } from "@/components/allies/rumah";
import { atau, TEKS_BAWAAN, urlMedia } from "@/lib/emas-cms";
import type { CmsKerangka } from "./shell";
import "./merek.css";

/** Lama tiap giliran (milidetik). Logo EMAS lebih lama karena maskot ALLIES punya giliran sendiri di tempat itu. */
const LAMA = { emas: 9000, rs: 5000 };

/**
 * Merek di kepala EMAS, semua versi. Setelah masuk (layout mengisi cms.logoInstansi), logo EMAS dan logo rumah sakit bergantian di tempat yang sama.
 * Giliran ditunda selama Si Denyut sedang muncul, ALLIES menyapa, atau merek ditunjuk mouse maupun keyboard, jadi tombol ALLIES selalu bisa dijangkau.
 * Lebarnya mengikuti logo rumah sakit bila logo itu lebih lebar, supaya tidak menimpa menu di sampingnya.
 * "Kurangi gerakan": tetap logo EMAS. Pengunjung tidak punya logoInstansi, jadi tidak ada yang berganti.
 */
export function MerekEmas({ cms, kelas, children }: { cms?: CmsKerangka; kelas: string; children: ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null), [rusak, setRusak] = useState("");
  const nama = atau(cms?.identitas.nama, TEKS_BAWAAN.nama), rs = rusak === cms?.logoInstansi ? "" : cms?.logoInstansi; // rusak = berkas yang gagal dimuat; logo pengganti dari CMS tetap dicoba
  useEffect(() => {
    const a = ref.current, rumah = a?.previousElementSibling as HTMLElement | null; if (!a || !rumah || !rs) return;
    let t = 0, giliran: keyof typeof LAMA = "emas", ditunjuk = false, terfokus = false; // mouse dan keyboard dicatat terpisah: yang satu pergi tidak melepas yang lain
    const ganti = () => {
      const foto = a.querySelector<HTMLImageElement>(".merek-rs");
      if (giliran === "emas" && (ditunjuk || terfokus || tenang() || document.hidden || !foto?.naturalWidth || rumah.querySelector(".al-balon, canvas[data-mekar]"))) { t = window.setTimeout(ganti, 1000); return; }
      pasang(giliran === "emas" ? "rs" : "emas");
    };
    const pasang = (g: keyof typeof LAMA) => { giliran = g; a.dataset.giliran = rumah.dataset.giliran = g; clearTimeout(t); t = window.setTimeout(ganti, LAMA[g]); };
    const kembali = () => { if (giliran === "rs") pasang("emas"); };
    const tunjuk = (e: PointerEvent) => { if (e.pointerType === "mouse") { ditunjuk = true; kembali(); } }, pergi = () => { ditunjuk = false; };
    const fokus = (e: FocusEvent) => { if ((e.target as Element).matches(":focus-visible")) { terfokus = true; kembali(); } }, lepas = () => { terfokus = false; };
    const foto = a.querySelector<HTMLImageElement>(".merek-rs"); if (foto?.naturalWidth) a.style.minWidth = `${foto.offsetWidth}px`; // sudah termuat sebelum halaman hidup
    pasang("emas");
    for (const el of [a, rumah]) { el.addEventListener("pointerenter", tunjuk); el.addEventListener("focusin", fokus); el.addEventListener("pointerleave", pergi); el.addEventListener("focusout", lepas); }
    return () => {
      clearTimeout(t); a.style.minWidth = ""; delete a.dataset.giliran; delete rumah.dataset.giliran;
      for (const el of [a, rumah]) { el.removeEventListener("pointerenter", tunjuk); el.removeEventListener("focusin", fokus); el.removeEventListener("pointerleave", pergi); el.removeEventListener("focusout", lepas); }
    };
  }, [rs]);
  return (
    <>
      <RumahAllies />
      <Link ref={ref} href="/imms" className={`${kelas} merek-emas`} aria-label={`${nama}${rs ? `, ${atau(cms?.identitas.instansi, TEKS_BAWAAN.instansi)}` : ""}, ke Beranda`}>
        {children}{rs && <img src={urlMedia(rs)} alt="" className="merek-rs" onLoad={(e) => { if (ref.current) ref.current.style.minWidth = `${e.currentTarget.offsetWidth}px`; }} onError={() => setRusak(rs)} />}
      </Link>
    </>
  );
}
