"use client";

import { useLayoutEffect } from "react";
import type { Maskot } from "@/lib/emas-cms";
import { pasangMaskot } from "./maskot";

/** Meneruskan pilihan CMS Tampilan ke ALLIES, yang hidup di luar kerangka EMAS. Setelah CMS disimpan, maskotnya langsung berganti. */
export function PasangMaskot({ kode }: { kode: Maskot }) {
  useLayoutEffect(() => pasangMaskot(kode), [kode]);
  return null;
}
