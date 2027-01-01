"use client";
import { LogoEmas } from "./logo";
import { LogoEmasHidup } from "./logo-hidup";
import { Lonceng } from "./lonceng";
import { MerekEmas } from "./merek";
import { DockEmas } from "./dock";
import { PindaiKamera } from "./pindai-kamera";
import { AksiEmas } from "./aksi-emas";
import { KisahGulir } from "./kisah-gulir";
import { KakiHakCipta } from "./kaki-hakcipta";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Activity, BarChart3, Boxes, CalendarClock, CheckCircle2, ClipboardCheck, ClipboardList, FileClock, GraduationCap, PackageX, Gauge, Home, LogOut, Menu, Moon, PackageSearch, Stethoscope, Sun, Wrench, DatabaseZap, ScanBarcode, RefreshCw, ShieldCheck, ArrowUpRight, LogIn, Pin, PinOff, PanelsTopLeft, UsersRound, Info, BookOpenCheck, Library,
} from "lucide-react";
import { keluarImms as keluar } from "@/app/imms/actions";
import { KUNCI_TAMPILAN } from "@/lib/tampilan-skrip";
import { atau, terapkanMenu, TEKS_BAWAAN, urlMedia, type EmasCms } from "@/lib/emas-cms";

/** Bagian CMS yang dipakai kerangka (dikirim dari layout server). */
export type CmsKerangka = Pick<EmasCms, "identitas" | "menu" | "grup" | "halaman"> & { logo: string; /** logo rumah sakit di kepala, hanya diisi setelah masuk */ logoInstansi?: string; bilahInfo: string; mati?: string[] };

export const MENU: { judul: string; item: { href: string; label: string; ikon: typeof Home; min?: number }[] }[] = [
  { judul: "Ringkasan", item: [{ href: "/imms", label: "Beranda", ikon: Home }] },
  { judul: "Inventaris", item: [
    { href: "/imms/inventaris", label: "Inventaris Alat", ikon: Boxes },
    { href: "/imms/data-alat", label: "Kelola Data Alat", ikon: DatabaseZap, min: 1 },
    { href: "/imms/nomenklatur", label: "Nomenklatur", ikon: BookOpenCheck },
    { href: "/imms/nilai-em", label: "Nilai EM", ikon: Gauge },
    { href: "/imms/kalibrasi", label: "Kalibrasi", ikon: ShieldCheck, min: 1 },
    { href: "/imms/kir", label: "Kartu Inventaris Ruangan", ikon: ClipboardList },
    { href: "/imms/penghapusan", label: "Usulan Penghapusan", ikon: PackageX, min: 1 },
  ] },
  { judul: "Pemeliharaan", item: [
    { href: "/imms/jadwal", label: "Jadwal", ikon: CalendarClock },
    { href: "/imms/terencana", label: "Pemeliharaan Terencana", ikon: ClipboardCheck, min: 1 },
    { href: "/imms/inspeksi", label: "Inspeksi", ikon: Stethoscope, min: 1 },
    { href: "/imms/promotif", label: "Pemeliharaan Promotif", ikon: GraduationCap },
  ] },
  { judul: "Perbaikan", item: [
    { href: "/imms/keluhan", label: "Laporan Keluhan", ikon: Activity },
    { href: "/imms/penilaian", label: "Penilaian Perbaikan", ikon: CheckCircle2 },
    { href: "/imms/permintaan-alat", label: "Permintaan Alat", ikon: PackageSearch },
    { href: "/imms/perbaikan", label: "Perintah Kerja", ikon: Wrench, min: 1 },
    { href: "/imms/persetujuan", label: "Persetujuan Usulan", ikon: CheckCircle2, min: 1 },
  ] },
  { judul: "Logistik", item: [{ href: "/imms/suku-cadang", label: "Suku Cadang & BHP", ikon: PackageSearch, min: 1 }] },
  { judul: "Laporan", item: [
    { href: "/imms/laporan", label: "Laporan & Indikator", ikon: BarChart3, min: 1 },
    { href: "/imms/daftar-pustaka", label: "Daftar Pustaka", ikon: Library },
    { href: "/imms/audit", label: "Jejak Audit", ikon: FileClock, min: 2 },
    { href: "/imms/sinkron", label: "Sinkron Data", ikon: RefreshCw, min: 2 },
  ] },
  { judul: "CMS", item: [
    { href: "/imms/cms/tampilan", label: "CMS Tampilan", ikon: PanelsTopLeft, min: 3 },
    { href: "/imms/cms/inventaris", label: "CMS Inventaris", ikon: Boxes, min: 3 },
    { href: "/imms/cms/pemeliharaan", label: "CMS Pemeliharaan", ikon: CalendarClock, min: 3 },
    { href: "/imms/cms/perbaikan", label: "CMS Perbaikan", ikon: Wrench, min: 3 },
    { href: "/imms/cms/logistik", label: "CMS Logistik", ikon: PackageSearch, min: 3 },
    { href: "/imms/cms/laporan", label: "CMS Laporan", ikon: BarChart3, min: 3 },
    { href: "/imms/cms/pengguna", label: "CMS Pengguna", ikon: UsersRound, min: 3 },
  ] },
];

/** Grup "Penelitian": responden dan admin membuka kuesioner; dosen membuka Ruang Dosen dan hasilnya. */
export const menuPenelitian = (kuesioner: boolean, dosen: boolean): typeof MENU => {
  const item = [...(dosen ? [{ href: "/imms/dosen", label: "Ruang Dosen", ikon: GraduationCap }] : []), ...(kuesioner ? [{ href: "/imms/kuesioner", label: dosen ? "Hasil Penelitian" : "Kuesioner Penelitian", ikon: ClipboardList }] : [])];
  return item.length ? [{ judul: "Penelitian", item }] : [];
};
/** Tulisan pita baca-saja. Sesi tautan dan Mode Dosen (tanpa akun) ditawari masuk; akun dosen tidak. */
export const pitaBaca = (peran: string) => ({
  judul: peran.startsWith("Dosen Pembimbing") ? "Dashboard Dosen Pembimbing" : peran.startsWith("Dosen") ? `Akun ${peran.replace(/ \(.*$/, "")}` : "Mode pratinjau",
  tombol: peran.startsWith("Dosen") && !peran.startsWith("Dosen Pembimbing") ? "Keluar" : "Masuk dengan akun petugas",
});

export const MENU_PUBLIK: typeof MENU = [
  { judul: "Ringkasan", item: [{ href: "/imms", label: "Beranda", ikon: Home }] },
  { judul: "Tanpa akun", item: [{ href: "/imms/lapor", label: "Lapor Kerusakan", ikon: Activity }, { href: "/imms/riwayat", label: "Lacak Laporan", ikon: FileClock }] },
];

export function judulHalaman(path: string, cms?: CmsKerangka) {
  if (cms?.halaman[path]?.judul) return cms.halaman[path].judul!;
  for (const g of MENU) for (const i of g.item) if (i.href === path) return atau(cms?.menu[i.href]?.label, i.label);
  if (path.startsWith("/imms/pindai")) return "Pindai Barcode";
  if (path === "/imms/data-alat/impor") return "Impor Data Alat";
  if (path === "/imms/notifikasi") return "Notifikasi";
  if (path === "/imms/pedoman") return "Pedoman EMAS";
  if (path === "/imms/akun") return "Akun Saya";
  if (path === "/imms/presentasi") return "Presentasi";
  if (path === "/imms/presentasi/ubah") return "Ubah Presentasi";
  if (path === "/imms/dosen") return "Ruang Dosen";
  if (path === "/imms/cms") return "CMS";
  return atau(cms?.identitas.nama, "EMAS");
}

export function ImmsShell({ kuesioner = false, dosen = false, nama, peran, tingkat, menunggu, publik = false, cms, children }: { kuesioner?: boolean; dosen?: boolean; nama: string; peran: string; tingkat: number; menunggu: number; publik?: boolean; cms?: CmsKerangka; children: React.ReactNode }) {
  const namaApp = atau(cms?.identitas.nama, TEKS_BAWAAN.nama), kepanjangan = atau(cms?.identitas.kepanjangan, TEKS_BAWAAN.kepanjangan), tagline = atau(cms?.identitas.tagline, TEKS_BAWAAN.tagline);
  const logoKecil = (u: number) => (cms?.logo ? <img src={urlMedia(cms.logo)} alt="" width={u} height={u} className="emas-logo-cms" style={{ width: u, height: u }} /> : <LogoEmas ukuran={u} />);
  const path = usePathname() ?? "/imms";
  const [buka, setBuka] = useState(false);
  const [gelap, setGelap] = useState(false);
  const [jam, setJam] = useState("");
  useEffect(() => setBuka(false), [path]);
  // Menu kiri: tersembunyi menjadi logo EMAS hidup; terbuka (morph) saat kursor diarahkan ke logo/menu, tertutup lagi saat kursor pergi.
  // Bisa disematkan agar selalu terbuka; pilihan disimpan di perangkat ini.
  const [terbuka, setTerbuka] = useState(false);
  const [sematan, setSematan] = useState(false);
  const tunda = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => { try { setSematan(localStorage.getItem("emas-menu-sematan") === "1"); } catch {} }, []);
  useEffect(() => setTerbuka(false), [path]);
  const bukaMenu = () => { clearTimeout(tunda.current); setTerbuka(true); };
  const tutupMenu = () => { clearTimeout(tunda.current); tunda.current = setTimeout(() => setTerbuka(false), 280); };
  // Saat menu tertutup, kembalikan gulir menu ke atas agar lingkaran logo selalu memperlihatkan logo EMAS.
  const samping = useRef<HTMLElement>(null);
  useEffect(() => { if (!terbuka && !sematan && samping.current) samping.current.scrollTop = 0; }, [terbuka, sematan, path]);
  const gantiSematan = () => { const v = !sematan; setSematan(v); if (!v) setTerbuka(false); try { localStorage.setItem("emas-menu-sematan", v ? "1" : "0"); } catch {} };
  useEffect(() => {
    setGelap(document.documentElement.classList.contains("dark"));
    const f = () => setJam(new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date()));
    f(); const t = setInterval(f, 30_000); return () => clearInterval(t);
  }, []);
  const ganti = () => {
    const g = !gelap; setGelap(g); document.documentElement.classList.toggle("dark", g);
    try { const s = JSON.parse(localStorage.getItem(KUNCI_TAMPILAN) || "{}"); s.gelap = g; localStorage.setItem(KUNCI_TAMPILAN, JSON.stringify(s)); } catch {}
  };
  const daftarMenu = terapkanMenu(publik ? MENU_PUBLIK : MENU, cms?.menu, cms?.grup).map((g) => ({ ...g, item: g.item.filter((i) => (i.min ?? 0) <= Math.max(tingkat, 0) && !cms?.mati?.includes(i.href)) })).filter((g) => g.item.length)
    .concat(publik ? [] : menuPenelitian(kuesioner, dosen));
  // Menu atas di HP (seperti apple.com): geser otomatis agar menu yang aktif terlihat di tengah.
  const navHp = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = navHp.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const n = navHp.current;
    if (el && n && n.scrollWidth > n.clientWidth) n.scrollTo({ left: el.offsetLeft - (n.clientWidth - el.offsetWidth) / 2 });
  }, [path]);
  const aktif = (href: string) => (href === "/imms" ? path === "/imms" : path === href || path.startsWith(href + "/"));
  return (
    <>
      <div className="imms-menubar">
        <MerekEmas cms={cms} kelas="imms-menubar-logo flex items-center gap-2">{logoKecil(20)}
        <span className="emas-teks font-bold tracking-[.08em]">{namaApp}</span></MerekEmas>
        <span className="sembunyi-hp redup">{kepanjangan}</span>
        <span className="imms-menubar-kanan ml-auto flex items-center gap-3">
          {!publik && <Lonceng />}
          <button type="button" onClick={ganti} aria-label={gelap ? "Mode terang" : "Mode gelap"}>{gelap ? <Sun size={14} /> : <Moon size={14} />}</button>
          <span className="sembunyi-hp tabular-nums" suppressHydrationWarning>{jam}</span>
        </span>
      </div>
      <div className="imms-jendela kaca" data-sematan={sematan ? "1" : "0"}>
        <aside ref={samping} className="imms-samping kaca" data-buka={buka ? "1" : "0"} data-terbuka={terbuka || sematan ? "1" : "0"} aria-label="Navigasi EMAS"
          onMouseEnter={bukaMenu} onMouseLeave={tutupMenu}>
          <div className="imms-samping-kepala">
            <button type="button" className="imms-samping-logo" onClick={() => (terbuka || sematan ? setTerbuka(false) : bukaMenu())}
              aria-expanded={terbuka || sematan} aria-label={terbuka || sematan ? `Sembunyikan menu ${namaApp}` : `Tampilkan menu ${namaApp}`}><LogoEmasHidup ukuran={50} /></button>
            <Link href="/imms" aria-label={`${namaApp} — ke Dashboard`} className="min-w-0 flex-1 rounded-xl"><div className="emas-teks text-[15px] font-bold tracking-[.08em]">{namaApp}</div><div className="redup2 whitespace-nowrap text-[8.5px] font-semibold tracking-[.02em]">{tagline}</div></Link>
            <button type="button" className="imms-samping-sematan" onClick={gantiSematan} aria-pressed={sematan} title={sematan ? "Lepas sematan: menu tersembunyi lagi" : "Sematkan: menu selalu terbuka"} aria-label={sematan ? "Lepas sematan menu" : "Sematkan menu"}>{sematan ? <PinOff size={15} /> : <Pin size={15} />}</button>
          </div>
          {daftarMenu.map((g) => (
            <nav key={g.judul} aria-label={g.judul}>
              <h6>{g.judul}</h6>
              {g.item.map(({ href, label, ikon: Ikon }) => (
                <Link key={href} href={href} className="imms-nav" aria-current={aktif(href) ? "page" : undefined}>
                  <Ikon aria-hidden /> <span className="flex-1">{label}</span>
                  {href === "/imms/persetujuan" && menunggu > 0 && <span className="lencana merah">{menunggu}</span>}
                </Link>
              ))}
            </nav>
          ))}
          <div className="mt-auto space-y-1 border-t pt-3" style={{ borderColor: "var(--garis)" }}>
            {publik ? (
              <a href="/imms/login" className="kapsul utama w-full justify-center"><LogIn aria-hidden size={15} /> Masuk petugas</a>
            ) : (<>
              <div className="px-2 text-[12px]"><div className="font-semibold">{nama}</div><div className="redup2">{peran}</div></div>
              {!peran.startsWith("Tamu") && !peran.startsWith("Dosen") && <a href="/admin" target="_blank" rel="noopener" className="imms-nav emas-nav-stars"><ArrowUpRight aria-hidden /> Buka STARS</a>}
              <form action={keluar}><button className="imms-nav w-full" type="submit"><LogOut aria-hidden /> Keluar</button></form>
            </>)}
          </div>
        </aside>
        <div className="imms-isi" onClick={() => buka && setBuka(false)}>
          <nav ref={navHp} className="emas-nav-hp" aria-label="Menu EMAS" data-rapat={daftarMenu.flatMap((g) => g.item).length <= 4 ? "1" : "0"}
            style={{ "--n": daftarMenu.flatMap((g) => g.item).length } as React.CSSProperties}
            onPointerMove={(e) => { const n = navHp.current; if (!n || e.pointerType === "mouse") return; const r = n.getBoundingClientRect(); n.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width) - 0.5) * 16}deg`); n.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 18}deg`); }}
            onPointerUp={() => { navHp.current?.style.removeProperty("--rx"); navHp.current?.style.removeProperty("--ry"); }}
            onPointerCancel={() => { navHp.current?.style.removeProperty("--rx"); navHp.current?.style.removeProperty("--ry"); }}>
            {daftarMenu.flatMap((g) => g.item).map(({ href, label, ikon: Ikon }) => (
              <Link key={href} href={href} className="emas-nav-hp-item" aria-current={aktif(href) ? "page" : undefined}>
                <Ikon aria-hidden size={14} /> <span>{label}</span>
                {href === "/imms/persetujuan" && menunggu > 0 && <span className="lencana merah">{menunggu}</span>}
              </Link>
            ))}
            {!publik && <form action={keluar}><button className="emas-nav-hp-item" type="submit"><LogOut aria-hidden size={14} /> Keluar</button></form>}
          </nav>
          <div className="imms-alat" data-beranda={path === "/imms" ? "1" : "0"} data-publik={publik ? "1" : "0"}>
            <button type="button" className="kapsul tombol-menu-hp" style={{ padding: "0 10px" }} onClick={(e) => { e.stopPropagation(); setBuka(true); }} aria-label="Buka menu"><Menu /></button>
            <h1 className={path === "/imms" ? "sr-only" : undefined}>{judulHalaman(path, cms)}</h1>
            <span className="ml-auto" />
{!publik && (<>
            <PindaiKamera />
            <form action="/imms/pindai" role="search" className="relative w-full max-w-[280px]">
              <ScanBarcode size={15} className="redup2 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
              <input name="k" className="isian cari" placeholder="Pindai / ketik barcode alat…" aria-label="Barcode alat" autoComplete="off" />
            </form>
            </>)}
          </div>
          {(peran.startsWith("Tamu") || peran.startsWith("Dosen")) && <div className="emas-tamu" role="status"><b>{pitaBaca(peran).judul}</b> — hanya untuk melihat, data tidak dapat diubah. <form action={keluar} className="inline"><button type="submit" className="tautan">{pitaBaca(peran).tombol}</button></form></div>}
          {cms?.bilahInfo && <div className="emas-bilah-info" role="note">{cms.bilahInfo}</div>}
          {cms?.halaman[path]?.petunjuk && <div className="emas-petunjuk" role="note"><Info aria-hidden size={15} /><span>{cms.halaman[path].petunjuk}</span></div>}
          <div className="emas-kemajuan" aria-hidden><i /></div>
          <div className="imms-gulir">{children}<KakiHakCipta /><KisahGulir /></div>
        </div>
      </div>
      <DockEmas publik={publik} menu={cms?.menu} mati={cms?.mati} />
      <AksiEmas publik={publik} />
    </>
  );
}
