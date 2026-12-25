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

/** Tautan bila menunya ada untuk pengguna ini; bila tidak, isinya tetap tampil tanpa tautan. */
export function TautMenu({ menu, href, children }: { menu: string; href: string; children: React.ReactNode }) {
  const ada = useContext(MenuKonteks).some((g) => g.item.some((i) => i.href === menu));
  return ada ? <Link href={href}>{children}</Link> : <div>{children}</div>;
}

/** Empat pintasan pertama yang boleh dibuka pengguna ini (4.0.0). Alamat tanpa "menu" selalu boleh. */
export function PetakPintasan({ isi }: { isi: { href: string; judul: string; menu?: boolean; gambar: React.ReactNode }[] }) {
  const grup = useContext(MenuKonteks), boleh = isi.filter((p) => !p.menu || grup.some((g) => g.item.some((i) => i.href === p.href))).slice(0, 4);
  return <ul className="et-petak et-giliran" aria-label="Pintasan">{boleh.map((p, i) => {
    const dalam = <><b>{p.judul}</b>{p.gambar}</>;
    return <li key={p.href} style={{ "--i": i } as React.CSSProperties}>{p.href.startsWith("#") || p.href === "/imms/login" ? <a href={p.href}>{dalam}</a> : <Link href={p.href}>{dalam}</Link>}</li>;
  })}</ul>;
}

/** Daftar menu di kaki Beranda: kolom di laptop, lipatan di HP. */
export function KakiMenu() {
  const grup = useContext(MenuKonteks), [lebar, setLebar] = useState(false);
  useEffect(() => { const m = matchMedia("(min-width:834px)"), f = () => setLebar(m.matches); f(); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  return <div className="eb-kaki-menu">{grup.map((g) => <details key={`${g.judul}${lebar}`} open={lebar}><summary onClick={(e) => { if (lebar) e.preventDefault(); }}>{g.judul}</summary><div>{g.item.map((i) => <Link key={i.href} href={i.href}>{i.label}</Link>)}</div></details>)}</div>;
}
