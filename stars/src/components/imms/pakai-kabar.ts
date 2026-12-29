"use client";

import { useEffect } from "react";
import { kabari } from "@/lib/emas-kabar";

/** Tampilkan hasil useActionState/useState sebagai notifikasi setiap kali nilainya berganti. */
export function useKabar(h: { ok?: string | boolean; error?: string; pesan?: string; t?: string } | null | undefined) {
  useEffect(() => {
    if (!h) return;
    const teks = h.error ?? (typeof h.ok === "string" ? h.ok : h.pesan ?? h.t);
    if (teks) kabari(h.error || !h.ok ? "galat" : "ok", teks);
  }, [h]);
}
