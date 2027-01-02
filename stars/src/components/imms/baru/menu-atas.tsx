"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, CircleHelp, LogIn, LogOut, MonitorPlay, Moon, PersonStanding, ScanQrCode, Search, Sun, UserRound, type LucideIcon } from "lucide-react";
import { keluarImms as keluar } from "@/app/imms/actions";
import { atau, TEKS_BAWAAN, urlMedia } from "@/lib/emas-cms";
import { KUNCI_TAMPILAN } from "@/lib/tampilan-skrip";
import { LogoEmasHidup } from "../logo-hidup";
import { Lonceng } from "../lonceng";
import { MerekEmas } from "../merek";
import { BUKA_PINDAI, PindaiKamera } from "../pindai-kamera";
import type { CmsKerangka } from "../shell";

export type MenuGrup = { judul: string; item: { href: string; label: string; ikon: LucideIcon }[] };
type Apa = number | "cari" | "hp" | "lain";
const KUNCI_KACA = "emas-kadar-kaca";
const kirim = (n: string) => window.dispatchEvent(new Event(n));
const urut = (i: number) => ({ "--i": i }) as React.CSSProperties;

/**
 * Menu atas versi 2.0.0 ke atas: bilah tipis dengan menu turun per grup (laptop), menu layar penuh (HP), dan panel cari.
 * Isinya daftar menu yang sama dengan versi 1.0.0 (sudah disaring peran dan CMS). Kadar kaca hanya ada di 3.0.0.
 */
export function MenuAtas({ grup, publik, masuk = false, nama, peran, menunggu, cms, kaca }: { grup: MenuGrup[]; publik: boolean; /** halaman pengunjung yang dibuka dari akun petugas */ masuk?: boolean; nama: string; peran: string; menunggu: number; cms?: CmsKerangka; kaca: boolean }) {
  const namaApp = atau(cms?.identitas.nama, TEKS_BAWAAN.nama), path = usePathname() ?? "/imms", router = useRouter();
  const [apa, setApa] = useState<Apa>("hp"), [buka, setBuka] = useState(false);
  const [gelap, setGelap] = useState(false), [q, setQ] = useState(""), [kadar, setKadar] = useState(50);
  const kepala = useRef<HTMLElement>(null), pemicu = useRef<HTMLElement | null>(null), isian = useRef<HTMLInputElement>(null), tunda = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const bacaSaja = peran.startsWith("Tamu") || peran.startsWith("Dosen");

  const tutup = useCallback(() => { clearTimeout(tunda.current); setBuka(false); }, []);
  const tampil = (a: Apa, dari?: HTMLElement) => { clearTimeout(tunda.current); if (dari) pemicu.current = dari; setApa(a); setBuka(true); };
  useEffect(tutup, [path, tutup]);
  useEffect(() => {
    if (!buka) return;
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { tutup(); pemicu.current?.focus(); } };
    const luar = (e: PointerEvent) => { if (!kepala.current?.contains(e.target as Node)) tutup(); };
    window.addEventListener("keydown", esc); document.addEventListener("pointerdown", luar);
    return () => { window.removeEventListener("keydown", esc); document.removeEventListener("pointerdown", luar); };
  }, [buka, tutup]);
  useEffect(() => { if (buka && apa === "cari") isian.current?.focus({ preventScroll: true }); }, [buka, apa]);
  useEffect(() => {
    setGelap(document.documentElement.classList.contains("dark"));
    try { const k = localStorage.getItem(KUNCI_KACA); if (k !== null && Number.isFinite(+k)) setKadar(Math.max(0, Math.min(100, +k))); } catch {}
  }, []);
  useEffect(() => { if (kaca) kepala.current?.closest<HTMLElement>(".imms")?.style.setProperty("--kadar", String(kadar / 100)); }, [kadar, kaca]);
  // Bilah kaca baru muncul begitu ada isi yang lewat di bawahnya (3.0.0).
  useEffect(() => {
    if (!kaca) return;
    const k = kepala.current, g = k?.closest(".imms")?.querySelector<HTMLElement>(".imms-gulir, .emas-publik"); if (!k || !g) return;
    const f = () => { const v = g.scrollTop > 6 ? "1" : "0"; if (k.dataset.lepas !== v) k.dataset.lepas = v; };
    f(); g.addEventListener("scroll", f, { passive: true }); return () => g.removeEventListener("scroll", f);
  }, [kaca, path]);
  const gantiKadar = (v: number) => { setKadar(v); try { localStorage.setItem(KUNCI_KACA, String(v)); } catch {} };
  const gantiTema = () => {
    const g = !gelap; setGelap(g); document.documentElement.classList.toggle("dark", g);
    try { const s = JSON.parse(localStorage.getItem(KUNCI_TAMPILAN) || "{}"); s.gelap = g; localStorage.setItem(KUNCI_TAMPILAN, JSON.stringify(s)); } catch {}
  };

  const aktif = (href: string) => (href === "/imms" ? path === "/imms" : path === href || path.startsWith(href + "/"));
  const utama = grup.filter((g) => !(g.item.length === 1 && g.item[0].href === "/imms"));
  // Pengunjung: menunya sedikit, langsung jadi tautan.
  const langsung = publik ? utama.flatMap((g) => g.item) : [];
  const cariAlat = !publik && grup.some((g) => g.item.some((i) => i.href === "/imms/inventaris")); // peran tanpa data alat hanya mencari menu
  const angka = (g: MenuGrup) => (menunggu > 0 && g.item.some((i) => i.href === "/imms/persetujuan") ? menunggu : 0);
  const hasil = useMemo(() => {
    const t = q.trim().toLowerCase(), semua = grup.flatMap((g) => g.item.map((i) => ({ ...i, grup: g.judul })));
    return t ? semua.filter((i) => `${i.label} ${i.grup}`.toLowerCase().includes(t)).slice(0, 7) : semua.filter((i) => i.href !== "/imms").slice(0, 5);
  }, [q, grup]);

  const Baris = ({ i, k }: { i: MenuGrup["item"][number]; k: number }) => { const Ikon = i.ikon; return (
    <li style={urut(k)}><Link href={i.href} onClick={tutup} aria-current={aktif(i.href) ? "page" : undefined}><Ikon className="eb-ikon-menu" aria-hidden />{i.label}{i.href === "/imms/persetujuan" && menunggu > 0 && <em className="lencana merah">{menunggu}</em>}</Link></li>
  ); };
  const alat: { n: string; ikon: LucideIcon; aksi: () => void; ada: boolean }[] = [
    { n: "Pindai QR alat", ikon: ScanQrCode, aksi: () => kirim(BUKA_PINDAI), ada: cariAlat },
    { n: gelap ? "Mode terang" : "Mode gelap", ikon: gelap ? Sun : Moon, aksi: gantiTema, ada: true },
    { n: "Bantuan", ikon: CircleHelp, aksi: () => kirim("emas:bantuan"), ada: true },
    { n: "Aksesibilitas", ikon: PersonStanding, aksi: () => kirim("stars:a11y-buka"), ada: true },
  ];
  const lain = (k: number) => (
    <>
      <div className="besar">
        <small style={urut(k)}>{publik ? "Akun" : nama}{!publik && <span> {peran}</span>}</small>
        <ul>
          {publik ? <li style={urut(k + 1)}>{masuk ? <Link href="/imms/akun" onClick={tutup}><UserRound className="eb-ikon-menu" aria-hidden />Akun Saya</Link> : <a href="/imms/login"><LogIn className="eb-ikon-menu" aria-hidden />Masuk petugas</a>}</li> : <>
            <li style={urut(k + 1)}><Link href="/imms/akun" onClick={tutup}><UserRound className="eb-ikon-menu" aria-hidden />Akun Saya</Link></li>
            {!bacaSaja && <li style={urut(k + 2)}><a href="/admin" target="_blank" rel="noopener"><ArrowUpRight className="eb-ikon-menu" aria-hidden />Buka STARS</a></li>}
            <li style={urut(k + 3)}><form action={keluar}><button type="submit"><LogOut className="eb-ikon-menu" aria-hidden />Keluar</button></form></li>
          </>}
        </ul>
      </div>
      <div className="kecil">
        <small style={urut(k + 2)}>Alat bantu</small>
        <ul>
          {alat.filter((a) => a.ada).map((a, j) => <li key={a.n} style={urut(k + 3 + j)}><button type="button" onClick={() => { tutup(); a.aksi(); }}><a.ikon className="eb-ikon-menu" aria-hidden />{a.n}</button></li>)}
          <li style={urut(k + 7)}><Link href="/imms/presentasi" onClick={tutup}><MonitorPlay className="eb-ikon-menu" aria-hidden />Presentasi</Link></li>
        </ul>
      </div>
      {kaca && <div className="kecil eb-kadar" style={urut(k + 4)}>
        <label htmlFor="eb-kadar"><small>Kadar kaca</small></label>
        <input id="eb-kadar" type="range" min={0} max={100} step={5} value={kadar} onChange={(e) => gantiKadar(+e.target.value)} list="eb-kadar-titik" />
        <datalist id="eb-kadar-titik"><option value="0" /><option value="50" /><option value="100" /></datalist>
        <p><span>Bening</span><span>Buram</span></p>
      </div>}
    </>
  );
  const isi = () => {
    if (apa === "cari") {
      const t = q.trim();
      return (
        <form className="eb-cari" role="search" onSubmit={(e) => { e.preventDefault(); if (!t) return; tutup(); router.push(!cariAlat ? (hasil[0]?.href ?? "/imms/lapor") : `/imms/inventaris?q=${encodeURIComponent(t)}`); }}>
          <div className="kotak"><Search aria-hidden /><input ref={isian} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={!cariAlat ? "Cari menu" : "Cari alat atau menu"} aria-label={!cariAlat ? "Cari menu" : "Cari alat atau menu"} autoComplete="off" enterKeyHint="search" /></div>
          {t && cariAlat && <ul className="alat">
            <li><Link href={`/imms/inventaris?q=${encodeURIComponent(t)}`} onClick={tutup}>Cari “{t}” di Inventaris</Link></li>
            <li><Link href={`/imms/pindai?k=${encodeURIComponent(t)}`} onClick={tutup}>Buka kode alat “{t}”</Link></li>
          </ul>}
          {hasil.length > 0 ? <><small>{t ? "Menu" : "Tautan cepat"}</small><ul>{hasil.map((i, k) => <Baris key={i.href} i={i} k={k + 1} />)}</ul></> : <small>Tidak ada menu yang cocok.</small>}
        </form>
      );
    }
    if (apa === "lain") return lain(0);
    if (apa === "hp") return (
      <>
        <ul className="besar">
          <li style={urut(0)}><Link href="/imms" onClick={tutup}>Beranda</Link></li>
          {publik ? langsung.map((i, k) => <Baris key={i.href} i={i} k={k + 1} />)
            : utama.map((g, k) => <li key={g.judul} style={urut(k + 1)}><button type="button" onClick={() => setApa(k)}>{g.judul}{angka(g) > 0 && <em className="lencana merah">{angka(g)}</em>}<ChevronRight className="eb-kanan" aria-hidden /></button></li>)}
        </ul>
        {lain(utama.length + 1)}
      </>
    );
    const g = utama[apa]; if (!g) return null;
    return (
      <div className="besar">
        <button type="button" className="kembali" onClick={() => setApa("hp")}><ChevronLeft aria-hidden />Menu</button>
        <small style={urut(0)}>{g.judul}</small>
        <ul className={g.item.length > 5 ? "dua" : undefined}>{g.item.map((i, k) => <Baris key={i.href} i={i} k={k + 1} />)}</ul>
      </div>
    );
  };

  const hover = (a: Apa) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || (buka && apa === "cari")) return;
    const el = e.currentTarget; clearTimeout(tunda.current); tunda.current = setTimeout(() => tampil(a, el), buka ? 0 : 140);
  };
  const tombol = (a: Apa) => ({ "aria-expanded": buka && apa === a, "aria-controls": "eb-panel", onClick: (e: React.MouseEvent<HTMLElement>) => (buka && apa === a && a === "cari" ? tutup() : tampil(a, e.currentTarget)) }) as const;
  return (
    <>
      <header ref={kepala} className="eb-menu" data-buka={buka ? "1" : "0"}
        onPointerLeave={(e) => { if (e.pointerType !== "mouse") return; clearTimeout(tunda.current); if (buka && apa !== "cari" && apa !== "hp") tunda.current = setTimeout(tutup, 220); }}
        onPointerEnter={() => clearTimeout(tunda.current)}>
        <div className="eb-bar">
          <MerekEmas cms={cms} kelas="eb-merek">{cms?.logo ? <img src={urlMedia(cms.logo)} alt="" className="emas-logo-cms" /> : <LogoEmasHidup ukuran={30} />}<b>{namaApp}</b></MerekEmas>
          <nav className="eb-utama" aria-label="Menu utama">
            {publik ? langsung.map((i) => <Link key={i.href} href={i.href} aria-current={aktif(i.href) ? "page" : undefined}>{i.label}</Link>)
              : utama.map((g, k) => <button key={g.judul} type="button" {...tombol(k)} onPointerEnter={hover(k)} data-aktif={g.item.some((i) => aktif(i.href)) ? "1" : undefined}>{g.judul}{angka(g) > 0 && <em aria-label={`${angka(g)} menunggu persetujuan`}>{angka(g)}</em>}</button>)}
          </nav>
          {!publik && <span className="eb-ikon eb-lonceng"><Lonceng /></span>}
          <button type="button" className="eb-ikon" {...tombol("cari")} aria-label="Cari"><Search aria-hidden /></button>
          <button type="button" className="eb-ikon eb-orang" {...tombol("lain")} aria-label={publik && !masuk ? "Masuk dan alat bantu" : "Akun dan alat bantu"}><UserRound aria-hidden /></button>
          {/* Pengunjung di HP (2.0.0): langsung ke halaman Masuk. Di 3.0.0 tombol Masuk sudah ada di dock. */}
          {publik && !masuk && !kaca && <a href="/imms/login" className="eb-ikon eb-masuk" aria-label="Masuk petugas" title="Masuk petugas"><LogIn aria-hidden /></a>}
          <button type="button" className="eb-ikon eb-garis2" aria-expanded={buka} aria-controls="eb-panel" aria-label={buka ? "Tutup menu" : "Buka menu"} onClick={(e) => (buka ? tutup() : tampil("hp", e.currentTarget))}><i /><i /></button>
        </div>
        <div className="eb-panel" id="eb-panel" inert={!buka}><div className="eb-panel-isi" key={String(apa)}>{isi()}</div></div>
      </header>
      <div className="eb-tirai" data-ada={buka ? "1" : "0"} aria-hidden="true" />
      {/* Pemindai kamera selalu terpasang; tombol bawaannya disembunyikan, dibuka dari menu atau dock. */}
      {!publik && <div className="eb-pindai-tempat"><PindaiKamera /></div>}
    </>
  );
}
