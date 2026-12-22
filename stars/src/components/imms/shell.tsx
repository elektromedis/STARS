"use client";
import { LogoEmas } from "./logo";
import { Lonceng } from "./lonceng";
import { DockEmas } from "./dock";
import { PindaiKamera } from "./pindai-kamera";
import { AksiEmas } from "./aksi-emas";
import { KisahGulir } from "./kisah-gulir";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity, BarChart3, Boxes, CalendarClock, CheckCircle2, ClipboardCheck, FileClock, Gauge, Home, LogOut, Menu, Moon, PackageSearch, Stethoscope, Sun, Wrench, DatabaseZap, ScanBarcode, RefreshCw, ShieldCheck, ArrowUpRight, LogIn,
} from "lucide-react";
import { keluarImms as keluar } from "@/app/imms/actions";
import { KUNCI_TAMPILAN } from "@/lib/tampilan-skrip";

const MENU: { judul: string; item: { href: string; label: string; ikon: typeof Home; min?: number }[] }[] = [
  { judul: "Ringkasan", item: [{ href: "/imms", label: "Beranda", ikon: Home }] },
  { judul: "Inventaris", item: [
    { href: "/imms/inventaris", label: "Inventaris Alat", ikon: Boxes },
    { href: "/imms/data-alat", label: "Kelola Data Alat", ikon: DatabaseZap, min: 1 },
    { href: "/imms/nilai-em", label: "Nilai EM", ikon: Gauge },
    { href: "/imms/kalibrasi", label: "Kalibrasi", ikon: ShieldCheck, min: 1 },
  ] },
  { judul: "Pemeliharaan", item: [
    { href: "/imms/jadwal", label: "Jadwal", ikon: CalendarClock },
    { href: "/imms/terencana", label: "Pemeliharaan Terencana", ikon: ClipboardCheck, min: 1 },
    { href: "/imms/inspeksi", label: "Inspeksi", ikon: Stethoscope, min: 1 },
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
    { href: "/imms/audit", label: "Jejak Audit", ikon: FileClock, min: 2 },
    { href: "/imms/sinkron", label: "Sinkron TRILUX", ikon: RefreshCw, min: 2 },
  ] },
];

const MENU_PUBLIK: typeof MENU = [
  { judul: "Ringkasan", item: [{ href: "/imms", label: "Beranda", ikon: Home }] },
  { judul: "Tanpa akun", item: [{ href: "/imms/lapor", label: "Lapor Kerusakan", ikon: Activity }, { href: "/imms/riwayat", label: "Lacak Laporan", ikon: FileClock }] },
];

export function judulHalaman(path: string) {
  for (const g of MENU) for (const i of g.item) if (i.href === path) return i.label;
  if (path.startsWith("/imms/pindai")) return "Pindai Barcode";
  if (path === "/imms/notifikasi") return "Notifikasi";
  if (path === "/imms/akun") return "Akun Saya";
  if (path === "/imms/presentasi") return "Presentasi";
  return "EMAS";
}

export function ImmsShell({ nama, peran, tingkat, menunggu, publik = false, children }: { nama: string; peran: string; tingkat: number; menunggu: number; publik?: boolean; children: React.ReactNode }) {
  const path = usePathname() ?? "/imms";
  const [buka, setBuka] = useState(false);
  const [gelap, setGelap] = useState(false);
  const [jam, setJam] = useState("");
  useEffect(() => setBuka(false), [path]);
  // Menu kiri tampil penuh sebentar saat halaman dibuka, lalu memudar (muncul lagi saat kursor diarahkan ke menu).
  const [awal, setAwal] = useState(true);
  useEffect(() => { const t = setTimeout(() => setAwal(false), 2500); return () => clearTimeout(t); }, []);
  useEffect(() => {
    setGelap(document.documentElement.classList.contains("dark"));
    const f = () => setJam(new Intl.DateTimeFormat("id-ID", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date()));
    f(); const t = setInterval(f, 30_000); return () => clearInterval(t);
  }, []);
  const ganti = () => {
    const g = !gelap; setGelap(g); document.documentElement.classList.toggle("dark", g);
    try { const s = JSON.parse(localStorage.getItem(KUNCI_TAMPILAN) || "{}"); s.gelap = g; localStorage.setItem(KUNCI_TAMPILAN, JSON.stringify(s)); } catch {}
  };
  const aktif = (href: string) => (href === "/imms" ? path === "/imms" : path === href || path.startsWith(href + "/"));
  return (
    <>
      <div className="imms-menubar">
        <Link href="/imms" className="flex items-center gap-2" aria-label="EMAS — ke Dashboard"><LogoEmas ukuran={20} />
        <span className="emas-teks font-bold tracking-[.08em]">EMAS</span></Link>
        <span className="sembunyi-hp redup">Elektromedik: Manajemen Alat dan Servis</span>
        <span className="ml-auto flex items-center gap-3">
          {!publik && <Lonceng />}
          <button type="button" onClick={ganti} aria-label={gelap ? "Mode terang" : "Mode gelap"}>{gelap ? <Sun size={14} /> : <Moon size={14} />}</button>
          <span className="sembunyi-hp tabular-nums">{jam}</span>
        </span>
      </div>
      <div className="imms-jendela kaca">
        <aside className="imms-samping kaca" data-buka={buka ? "1" : "0"} data-awal={awal ? "1" : "0"} aria-label="Navigasi EMAS">
          <div className="flex items-center gap-2 px-2 pb-2"><div className="lampu" aria-hidden><i /><i /><i /></div></div>
          <Link href="/imms" aria-label="EMAS — ke Dashboard" className="flex items-center gap-2.5 rounded-xl px-2 pb-1 pt-1"><LogoEmas ukuran={36} /><div><div className="emas-teks text-[15px] font-bold tracking-[.08em]">EMAS</div><div className="redup2 whitespace-nowrap text-[9px] font-semibold tracking-[.06em]">KENALI. RAWAT. KENDALIKAN.</div></div></Link>
          {(publik ? MENU_PUBLIK : MENU).map((g) => ({ ...g, item: g.item.filter((i) => (i.min ?? 0) <= Math.max(tingkat, 0)) })).filter((g) => g.item.length).map((g) => (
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
              {!peran.startsWith("Tamu") && !peran.startsWith("Dosen") && <a href="/admin" target="_blank" rel="noopener" className="imms-nav"><ArrowUpRight aria-hidden /> Buka STARS</a>}
              <form action={keluar}><button className="imms-nav w-full" type="submit"><LogOut aria-hidden /> Keluar</button></form>
            </>)}
          </div>
        </aside>
        <div className="imms-isi" onClick={() => buka && setBuka(false)}>
          <div className="imms-alat">
            <button type="button" className="kapsul tombol-menu-hp" style={{ padding: "0 10px" }} onClick={(e) => { e.stopPropagation(); setBuka(true); }} aria-label="Buka menu"><Menu /></button>
            <h1>{judulHalaman(path)}</h1>
            <span className="ml-auto" />
{!publik && (<>
            <PindaiKamera />
            <form action="/imms/pindai" role="search" className="relative w-full max-w-[280px]">
              <ScanBarcode size={15} className="redup2 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden />
              <input name="k" className="isian cari" placeholder="Pindai / ketik barcode alat…" aria-label="Barcode alat" autoComplete="off" />
            </form>
            </>)}
          </div>
          {(peran.startsWith("Tamu") || peran.startsWith("Dosen")) && <div className="emas-tamu" role="status"><b>{peran.startsWith("Dosen") ? "Dashboard Dosen Pembimbing" : "Mode pratinjau"}</b> — hanya untuk melihat, data tidak dapat diubah. <form action={keluar} className="inline"><button type="submit" className="tautan">Masuk dengan akun petugas</button></form></div>}
          <div className="emas-kemajuan" aria-hidden><i /></div>
          <div className="imms-gulir">{children}<KisahGulir /></div>
        </div>
      </div>
      <DockEmas publik={publik} />
      <AksiEmas publik={publik} />
    </>
  );
}
