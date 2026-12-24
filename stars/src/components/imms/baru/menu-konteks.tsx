"use client";

import Link from "next/link";
import { createContext, useContext, useEffect, useState } from "react";

export type GrupMenu = { judul: string; item: { href: string; label: string }[] };
/** Menu yang benar-benar boleh dibuka pengguna ini (sudah disaring peran dan CMS). Dipakai kaki halaman dan kartu fitur. */
export const MenuKonteks = createContext<GrupMenu[]>([]);

/** Tombol pil yang hanya muncul bila menunya ada untuk pengguna ini. */
export function PilMenu({ href, nama, teks = "Buka", kelas = "" }: { href: string; nama?: string; teks?: string; kelas?: string }) {
  const ada = useContext(MenuKonteks).some((g) => g.item.some((i) => i.href === href));
  return ada ? <Link className={`eb-pil ${kelas}`} href={href} aria-label={nama ? `Buka ${nama}` : undefined}>{teks}</Link> : null;
}

/** Daftar menu di kaki Beranda: kolom di laptop, lipatan di HP. */
export function KakiMenu() {
  const grup = useContext(MenuKonteks), [lebar, setLebar] = useState(false);
  useEffect(() => { const m = matchMedia("(min-width:834px)"), f = () => setLebar(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return <div className="eb-kaki-menu">{grup.map((g) => <details key={`${g.judul}${lebar}`} open={lebar}><summary onClick={(e) => { if (lebar) e.preventDefault(); }}>{g.judul}</summary><div>{g.item.map((i) => <Link key={i.href} href={i.href}>{i.label}</Link>)}</div></details>)}</div>;
}
