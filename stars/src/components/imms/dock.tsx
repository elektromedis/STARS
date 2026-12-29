"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Boxes, Ellipsis, History, Home, LogIn, UserRound, Wrench, type LucideIcon } from "lucide-react";
import { BilahEmas } from "./bilah";
import { atau, type MenuCms } from "@/lib/emas-cms";

/** Menu cepat yang namanya bisa diganti atau disembunyikan di CMS Tampilan. */
export const MENU_DOCK: { label: string; href: string; ikon: LucideIcon; warna: string }[] = [
  { label: "Beranda", href: "/imms", ikon: Home, warna: "linear-gradient(#38bdf8,#2563eb)" },
  { label: "Inventaris", href: "/imms/inventaris", ikon: Boxes, warna: "linear-gradient(#a78bfa,#6d28d9)" },
  { label: "Notifikasi", href: "/imms/notifikasi", ikon: Bell, warna: "linear-gradient(#fb7185,#dc2626)" },
  { label: "Akun Saya", href: "/imms/akun", ikon: UserRound, warna: "linear-gradient(#94a3b8,#475569)" },
];

/** Dock pengunjung tanpa akun. Setelah masuk akun dipakai BilahEmas (bilah.tsx). */
export const MENU_DOCK_PUBLIK: typeof MENU_DOCK = [
  { label: "Beranda", href: "/imms", ikon: Home, warna: "linear-gradient(#38bdf8,#2563eb)" },
  { label: "Lapor", href: "/imms/lapor", ikon: Wrench, warna: "linear-gradient(#fb923c,#ea580c)" },
  { label: "Lacak", href: "/imms/riwayat", ikon: History, warna: "linear-gradient(#fbbf24,#d97706)" },
  { label: "Masuk", href: "/imms/login", ikon: LogIn, warna: "linear-gradient(#94a3b8,#475569)" },
];

/** Menu cepat EMAS: dock untuk pengunjung, bilah kaca untuk yang sudah masuk akun. */
export function DockEmas({ publik = false, menu, mati }: { publik?: boolean; menu?: Record<string, MenuCms>; mati?: string[] }) {
  return publik ? <DockPublik menu={menu} /> : <BilahEmas menu={menu} mati={mati} />;
}

function DockPublik({ menu }: { menu?: Record<string, MenuCms> }) {
  const MENU = MENU_DOCK_PUBLIK.map((m) => ({ ...m, label: atau(menu?.[m.href]?.label, m.label) })).filter((m) => !menu?.[m.href]?.sembunyi);
  const path = usePathname() ?? "/imms";
  const aktif = (h: string) => (h === "/imms" ? path === "/imms" : path === h || path.startsWith(h + "/"));
  return (
    <nav className="emas-dock kaca" aria-label="Menu cepat EMAS">
      {MENU.map(({ label, href, ikon: Ikon, warna }) => (
        <Link key={href} href={href} className="emas-dock-item" aria-current={aktif(href) ? "page" : undefined} aria-label={label}>
          <span className="emas-dock-ubin" style={{ background: warna }}><Ikon aria-hidden /></span>
          <span className="emas-dock-label">{label}</span>
        </Link>
      ))}
      <button type="button" className="emas-dock-item emas-dock-lain" onClick={() => window.dispatchEvent(new Event("emas:aksi"))} aria-label="Lainnya: bantuan, aksesibilitas, presentasi">
        <span className="emas-dock-ubin" style={{ background: "linear-gradient(#c4b5fd,#7c3aed)" }}><Ellipsis aria-hidden /></span>
        <span className="emas-dock-label">Lainnya</span>
      </button>
    </nav>
  );
}
