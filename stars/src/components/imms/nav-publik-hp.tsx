"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { Activity, FileClock, LogIn, UserRound } from "lucide-react";

const MENU = [
  { href: "/imms/lapor", label: "Lapor Kerusakan", ikon: Activity },
  { href: "/imms/riwayat", label: "Lacak Laporan", ikon: FileClock },
  { href: "/imms/login", label: "Masuk Petugas", ikon: LogIn },
];

/** Menu halaman publik (Lapor/Lacak) di HP: satu bingkai tiga kolom, tombol aktif bergaya kartu hero 3D yang condong ikut jari. */
export function NavPublikHp({ masuk = false }: { masuk?: boolean }) {
  const menu = masuk ? [...MENU.slice(0, -1), { href: "/imms/akun", label: "Akun Saya", ikon: UserRound }] : MENU;
  const path = usePathname() ?? "";
  const ref = useRef<HTMLElement>(null);
  const lepas = () => { ref.current?.style.removeProperty("--rx"); ref.current?.style.removeProperty("--ry"); };
  return (
    <nav ref={ref} className="emas-nav-hp" data-rapat="1" aria-label="Menu EMAS" style={{ "--n": menu.length } as React.CSSProperties}
      onPointerMove={(e) => { const n = ref.current; if (!n || e.pointerType === "mouse") return; const r = n.getBoundingClientRect(); n.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 16}deg`); n.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 18}deg`); }}
      onPointerUp={lepas} onPointerCancel={lepas}>
      {menu.map(({ href, label, ikon: Ikon }) => (
        <Link key={href} href={href} className="emas-nav-hp-item" aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
          <Ikon aria-hidden size={14} /> <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
