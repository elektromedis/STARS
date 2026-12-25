"use client";

import { useCallback } from "react";
import { usePathname } from "next/navigation";

/**
 * Tautan STARS → halaman EMAS yang setara. Komponen bersama (notifikasi, scan QR, sukses lapor) memakai tautan STARS;
 * di EMAS tautan itu dulu membuat tab EMAS berpindah ke STARS (middleware mengalihkan /admin ke domain STARS).
 * Mengembalikan null bila EMAS tidak punya halaman setara: tautan itu dibuka di STARS lewat tab baru.
 */
export function keEmas(href: string): string | null {
  if (!href.startsWith("/") || href.startsWith("//") || href.startsWith("/imms") || href.startsWith("/api/")) return href;
  const u = new URL(href, "http://x");
  const p = u.pathname;
  const kode = u.searchParams.get("kode");
  if (p === "/alat" && kode) return `/imms/inventaris/${encodeURIComponent(kode)}`;
  if (p === "/allies" && u.searchParams.get("alat")) return `/imms/inventaris/${encodeURIComponent(u.searchParams.get("alat")!)}`;
  if (p === "/alat" || p === "/admin/alat" || p === "/admin/mutasi") return "/imms/inventaris";
  if (p === "/admin/pemeliharaan" || p === "/pemeliharaan") return "/imms/perbaikan";
  if (p === "/admin/jadwal") return "/imms/jadwal";
  if (p === "/admin/simgps" || p === "/admin/triluxplus") return "/imms/sinkron";
  if (p === "/kalibrasi" || p === "/admin/kalibrasi") return "/imms/kalibrasi";
  if (p === "/riwayat") return "/imms/riwayat";
  if (p === "/lapor") return `/imms/lapor${u.search}`;
  if (p === "/notifikasi") return "/imms/notifikasi";
  if (p === "/login" || p === "/akun") return p === "/login" ? "/imms/login" : "/imms/akun";
  if (p === "/") return "/imms";
  return null;
}

/** Di halaman /imms: tautan STARS diterjemahkan ke EMAS. Di STARS: tautan dibiarkan apa adanya. */
export function useTautanEmas() {
  const diEmas = usePathname()?.startsWith("/imms") ?? false;
  const ubah = useCallback((href: string) => (diEmas ? keEmas(href) : href), [diEmas]);
  return { diEmas, ubah };
}
