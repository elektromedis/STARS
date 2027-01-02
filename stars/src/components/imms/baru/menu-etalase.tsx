"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, LogIn, Menu, Moon, ScanQrCode, Search, Sun, UserRound, X } from "lucide-react";
import { keluarImms as keluar } from "@/app/imms/actions";
import { atau, TEKS_BAWAAN, urlMedia } from "@/lib/emas-cms";
import { KUNCI_TAMPILAN } from "@/lib/tampilan-skrip";
import { LogoEmasHidup } from "../logo-hidup";
import { Lonceng } from "../lonceng";
import { MerekEmas } from "../merek";
import { BUKA_PINDAI, PindaiKamera } from "../pindai-kamera";
import type { CmsKerangka } from "../shell";
import { GambarAlat, gambarMenu } from "./gambar-alat";
import type { MenuGrup } from "./menu-atas";

type Apa = number | "cari" | "akun" | "hp";
const kirim = (n: string) => window.dispatchEvent(new Event(n));
const urut = (i: number) => ({ "--i": i }) as React.CSSProperties;
const cocok = (path: string, href: string) => (href === "/imms" ? path === "/imms" : path === href || path.startsWith(href + "/"));

/** Halaman lain dalam grup menu yang sama, sebagai deret tab bergaris bawah di bawah judul halaman. */
export function TabSaudara({ grup }: { grup: MenuGrup[] }) {
  const path = usePathname() ?? "/imms", g = grup.find((x) => x.item.length > 1 && x.item.some((i) => cocok(path, i.href)));
  const rel = useRef<HTMLElement>(null);
  useEffect(() => { const n = rel.current, a = n?.querySelector<HTMLElement>("[aria-current]"); if (n && a) n.scrollLeft = a.offsetLeft - (n.clientWidth - a.offsetWidth) / 2; }, [path]);
  return g ? <nav className="et-tab" ref={rel} aria-label={`Halaman ${g.judul}`}>{g.item.map((i) => <Link key={i.href} href={i.href} aria-current={cocok(path, i.href) ? "page" : undefined}>{i.label}</Link>)}</nav> : null;
}

/**
 * Menu versi 4.0.0: kepala dua baris, menu besar bergambar per grup, panel cari lebar, dan menu layar penuh di HP.
 * Isinya daftar menu yang sama dengan versi lain (sudah disaring peran dan CMS).
 */
export function MenuEtalase({ grup, publik, masuk = false, nama, peran, menunggu, cms }: { grup: MenuGrup[]; publik: boolean; /** halaman pengunjung yang dibuka dari akun petugas */ masuk?: boolean; nama: string; peran: string; menunggu: number; cms?: CmsKerangka }) {
  const namaApp = atau(cms?.identitas.nama, TEKS_BAWAAN.nama), path = usePathname() ?? "/imms", router = useRouter();
  const [apa, setApa] = useState<Apa>("hp"), [buka, setBuka] = useState(false), [gelap, setGelap] = useState(false), [q, setQ] = useState("");
  const kepala = useRef<HTMLElement>(null), pemicu = useRef<HTMLElement | null>(null), isian = useRef<HTMLInputElement>(null), tunda = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const bacaSaja = peran.startsWith("Tamu") || peran.startsWith("Dosen");

  const tutup = useCallback(() => { clearTimeout(tunda.current); setBuka(false); }, []);
  const batal = () => { tutup(); pemicu.current?.focus(); };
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
  useEffect(() => setGelap(document.documentElement.classList.contains("dark")), []);
  const gantiTema = () => {
    const g = !gelap; setGelap(g); document.documentElement.classList.toggle("dark", g);
    try { const s = JSON.parse(localStorage.getItem(KUNCI_TAMPILAN) || "{}"); s.gelap = g; localStorage.setItem(KUNCI_TAMPILAN, JSON.stringify(s)); } catch {}
  };

  const aktif = (href: string) => cocok(path, href);
  const utama = grup.filter((g) => !(g.item.length === 1 && g.item[0].href === "/imms"));
  const langsung = publik ? utama.flatMap((g) => g.item) : []; // pengunjung: menunya sedikit, langsung jadi tautan
  const cariAlat = !publik && grup.some((g) => g.item.some((i) => i.href === "/imms/inventaris")); // peran tanpa data alat hanya mencari menu
  const angka = (g: MenuGrup) => (menunggu > 0 && g.item.some((i) => i.href === "/imms/persetujuan") ? menunggu : 0);
  const semua = useMemo(() => grup.flatMap((g) => g.item.map((i) => ({ ...i, grup: g.judul }))).filter((i) => i.href !== "/imms"), [grup]);
  const t = q.trim(), hasil = useMemo(() => { const k = t.toLowerCase(); return k ? semua.filter((i) => `${i.label} ${i.grup}`.toLowerCase().includes(k)) : semua; }, [t, semua]);

  const petak = (i: MenuGrup["item"][number], k: number, ket?: string) => (
    <li key={i.href} style={urut(k)}><Link href={i.href} onClick={tutup} aria-current={aktif(i.href) ? "page" : undefined}><span className="et-foto"><GambarAlat n={gambarMenu(i.href)} /></span><b>{i.label}{i.href === "/imms/persetujuan" && menunggu > 0 && <em>{menunggu}</em>}</b>{ket && <small>{ket}</small>}</Link></li>
  );
  const alatBantu = (k: number) => (
    <div className="et-lajur" style={urut(k)}><h3>Alat bantu</h3><ul>
      {cariAlat && <li><button type="button" onClick={() => { tutup(); kirim(BUKA_PINDAI); }}>Pindai QR alat</button></li>}
      <li><button type="button" onClick={gantiTema}>{gelap ? "Mode terang" : "Mode gelap"}</button></li>
      <li><button type="button" onClick={() => { tutup(); kirim("emas:bantuan"); }}>Bantuan</button></li>
      <li><button type="button" onClick={() => { tutup(); kirim("stars:a11y-buka"); }}>Aksesibilitas</button></li>
      <li><Link href="/imms/presentasi" onClick={tutup}>Presentasi</Link></li>
    </ul></div>
  );
  const akun = (k: number) => (
    <div className="et-lajur" style={urut(k)}><h3>{publik ? "Akun" : nama}{!publik && <small>{peran}</small>}</h3><ul>
      {publik ? <li>{masuk ? <Link href="/imms/akun" onClick={tutup}>Akun Saya</Link> : <a href="/imms/login">Masuk petugas</a>}</li> : <>
        <li><Link href="/imms/akun" onClick={tutup}>Akun Saya</Link></li>
        {!bacaSaja && <li><a href="/admin" target="_blank" rel="noopener">Buka STARS<ArrowUpRight aria-hidden /></a></li>}
        <li><form action={keluar}><button type="submit">Keluar</button></form></li>
      </>}
    </ul></div>
  );
  const isi = () => {
    if (apa === "cari") return (
      <form className="et-cari" role="search" onSubmit={(e) => { e.preventDefault(); if (!t) return; tutup(); router.push(!cariAlat ? (hasil[0]?.href ?? "/imms/lapor") : `/imms/inventaris?q=${encodeURIComponent(t)}`); }}>
        <div className="et-kotak"><Search aria-hidden /><input ref={isian} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={cariAlat ? "Cari alat atau menu" : "Cari menu"} aria-label={cariAlat ? "Cari alat atau menu" : "Cari menu"} autoComplete="off" enterKeyHint="search" />
          <button type="button" className="et-ikon" onClick={batal} aria-label="Tutup pencarian"><X aria-hidden /></button></div>
        <div className="et-saran">
          <div><h3>{t ? "Hasil" : "Sering dibuka"}</h3><ul>
            {t && cariAlat && <><li><Link href={`/imms/inventaris?q=${encodeURIComponent(t)}`} onClick={tutup}>Cari “{t}” di Inventaris</Link></li><li><Link href={`/imms/pindai?k=${encodeURIComponent(t)}`} onClick={tutup}>Buka kode alat “{t}”</Link></li></>}
            {hasil.slice(t ? 4 : 0, t ? 9 : 5).map((i) => <li key={i.href}><Link href={i.href} onClick={tutup}>{i.label}</Link></li>)}
            {t && hasil.length === 0 && <li>Tidak ada menu yang cocok.</li>}
          </ul></div>
          {hasil.length > 0 && <div><h3>{t ? "Menu yang cocok" : "Direkomendasikan"}</h3><ul className="et-foto-deret">{hasil.slice(0, 4).map((i, k) => petak(i, k + 1, i.grup))}</ul></div>}
        </div>
      </form>
    );
    if (apa === "akun") return <div className="et-mega et-mega-kecil">{akun(0)}{alatBantu(1)}</div>;
    if (apa === "hp") return (
      <div className="et-penuh">
        <button type="button" className="et-cari-pil" onClick={() => setApa("cari")}><Search aria-hidden />Cari</button>
        <ul className="et-besar">
          <li style={urut(0)}><Link href="/imms" onClick={tutup}>Beranda</Link></li>
          {publik ? langsung.map((i, k) => <li key={i.href} style={urut(k + 1)}><Link href={i.href} onClick={tutup}>{i.label}<ChevronRight aria-hidden /></Link></li>)
            : utama.map((g, k) => <li key={g.judul} style={urut(k + 1)}><button type="button" onClick={() => setApa(k)}>{g.judul}{angka(g) > 0 && <em>{angka(g)}</em>}<ChevronRight aria-hidden /></button></li>)}
        </ul>
        {akun(utama.length + 1)}{alatBantu(utama.length + 2)}
      </div>
    );
    const g = utama[apa]; if (!g) return null;
    return (
      <div className="et-mega">
        <button type="button" className="et-kembali" onClick={() => setApa("hp")}><ChevronLeft aria-hidden />Menu</button>
        <div className="et-sorot"><h3>{g.judul}</h3><ul className="et-foto-deret">{g.item.map((i, k) => petak(i, k))}</ul></div>
        <div className="et-lajur et-hanya-lebar" style={urut(2)}><h3>Semua {g.judul}</h3><ul>{g.item.map((i) => <li key={i.href}><Link href={i.href} onClick={tutup}>{i.label}</Link></li>)}</ul></div>
        <div className="et-lajur et-hanya-lebar" style={urut(3)}><h3>Cepat</h3><ul>
          {cariAlat && <li><button type="button" onClick={() => { tutup(); kirim(BUKA_PINDAI); }}>Pindai QR alat</button></li>}
          <li><button type="button" onClick={() => setApa("cari")}>Cari alat atau menu</button></li>
          <li><Link href="/imms/lapor" onClick={tutup}>Lapor kerusakan</Link></li><li><Link href="/imms/presentasi" onClick={tutup}>Presentasi</Link></li>
        </ul></div>
      </div>
    );
  };

  const hover = (a: Apa) => (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || (buka && apa === "cari")) return;
    const el = e.currentTarget; clearTimeout(tunda.current); tunda.current = setTimeout(() => tampil(a, el), buka ? 60 : 160);
  };
  const tombol = (a: Apa) => ({ "aria-expanded": buka && apa === a, "aria-controls": "et-panel", onClick: (e: React.MouseEvent<HTMLElement>) => tampil(a, e.currentTarget) }) as const;
  return (
    <>
      <header ref={kepala} className="et-menu" data-masuk={publik ? undefined : "1"} data-buka={buka ? "1" : "0"} data-apa={typeof apa === "number" ? "grup" : apa}
        onPointerLeave={(e) => { if (e.pointerType !== "mouse") return; clearTimeout(tunda.current); if (buka && (typeof apa === "number" || apa === "akun")) tunda.current = setTimeout(tutup, 240); }}
        onPointerEnter={() => clearTimeout(tunda.current)}>
        <div className="et-bar">
          <MerekEmas cms={cms} kelas="et-merek">{cms?.logo ? <img src={urlMedia(cms.logo)} alt="" className="emas-logo-cms" /> : <LogoEmasHidup ukuran={22} />}<b>{namaApp}</b></MerekEmas>
          <nav className="et-utama" aria-label="Menu utama">
            {publik ? langsung.map((i) => <Link key={i.href} href={i.href} aria-current={aktif(i.href) ? "page" : undefined}><span>{i.label}</span></Link>)
              : utama.map((g, k) => <button key={g.judul} type="button" {...tombol(k)} onPointerEnter={hover(k)} data-aktif={g.item.some((i) => aktif(i.href)) ? "1" : undefined}><span>{g.judul}</span>{angka(g) > 0 && <em aria-label={`${angka(g)} menunggu persetujuan`}>{angka(g)}</em>}</button>)}
          </nav>
          {/* Tautan utilitas sejajar menu utama. Setelah masuk, Bantuan cukup di bilah kanan, "Alat bantu", dan menu HP, supaya menu tidak bertumpuk. */}
          <div className="et-util">
            {publik && !masuk && <button type="button" onClick={() => kirim("emas:bantuan")}>Bantuan</button>}
            <button type="button" className="et-util-lega" onClick={() => kirim("stars:a11y-buka")}>Aksesibilitas</button>
            {publik ? (masuk ? <Link href="/imms/akun">Akun Saya</Link> : <a href="/imms/login">Masuk petugas</a>) : !bacaSaja && <a href="/admin" target="_blank" rel="noopener">Buka STARS<ArrowUpRight aria-hidden /></a>}
          </div>
          <button type="button" className="et-ikon" {...tombol("cari")} aria-label="Cari"><Search aria-hidden /></button>
          {cariAlat && <button type="button" className="et-ikon et-hanya-lebar" onClick={() => kirim(BUKA_PINDAI)} aria-label="Pindai QR alat"><ScanQrCode aria-hidden /></button>}
          <button type="button" className="et-ikon et-hanya-lebar" onClick={gantiTema} aria-label={gelap ? "Mode terang" : "Mode gelap"}>{gelap ? <Sun aria-hidden /> : <Moon aria-hidden />}</button>
          {!publik && <span className="et-ikon et-lonceng"><Lonceng /></span>}
          <button type="button" className="et-ikon et-hanya-lebar" {...tombol("akun")} onPointerEnter={hover("akun")} aria-label={publik ? "Akun dan alat bantu" : `Akun ${nama}`}><UserRound aria-hidden /></button>
          {/* Pengunjung di HP: langsung ke halaman Masuk. Di layar lebar sudah ada tulisan "Masuk petugas"; setelah masuk, Akun Saya ada di bilah bawah. */}
          {publik && !masuk && <a href="/imms/login" className="et-ikon et-hanya-hp" aria-label="Masuk petugas" title="Masuk petugas"><LogIn aria-hidden /></a>}
          <button type="button" className="et-ikon et-hanya-hp" aria-expanded={buka} aria-controls="et-panel" aria-label={buka ? "Tutup menu" : "Buka menu"} onClick={(e) => (buka ? tutup() : tampil("hp", e.currentTarget))}>{buka ? <X aria-hidden /> : <Menu aria-hidden />}</button>
        </div>
        <div className="et-panel" id="et-panel" inert={!buka}><div key={String(apa)}>{isi()}</div></div>
      </header>
      <div className="et-tirai" data-ada={buka ? "1" : "0"} aria-hidden="true" />
      {!publik && <div className="eb-pindai-tempat"><PindaiKamera /></div>}
    </>
  );
}
