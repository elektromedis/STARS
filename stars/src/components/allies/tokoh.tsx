"use client";

import { useLayoutEffect, useRef } from "react";
import type { Maskot } from "@/lib/emas-cms";
import { BADAN } from "./denyut";
import { hidupkan } from "./hidup";
import type { Suasana } from "./jiwa";
import { maskotKini, useMaskot } from "./maskot";
import "./tokoh.css";

export type { Suasana };
/** Lebar pita dari ujung ke ujung: 36 px di obrolan atau lepas, 24 px saat bekerja. Di logo EMAS kotaknya sebesar logo aslinya. */
export const UKURAN = { diam: 36, kerja: 24 } as const;

/**
 * Tokoh ALLIES, semuanya gambar buatan sendiri. Rupanya dipilih di CMS Tampilan (MASKOT di emas-cms.ts); maskot = rupa yang dipaksakan, untuk contoh.
 * Bawaannya Si Denyut, pita cahaya berbentuk garis EKG dengan dua mata.
 * menyatu = menjadi inti logo EMAS: pitanya menggulung jadi bulatan sebesar inti aslinya (ukuran = lebar logo); selain itu pitanya terbentang.
 * sorot = saat menyatu, ia membesar dan wajahnya muncul. Dilukis di kanvas oleh denyut.ts, kunang.ts, dan orb.ts.
 */
export function TokohAllies({ ukuran = UKURAN.diam, suasana = "diam", menyatu = false, sendiri = false, sorot = false, gelap, maskot }: { maskot?: Maskot; ukuran?: number; suasana?: Suasana; menyatu?: boolean; sendiri?: boolean; sorot?: boolean; gelap?: boolean }) {
  const kanvas = useRef<HTMLCanvasElement>(null), kini = useRef({ suasana, sorot }), dipilih = useMaskot(), rupa = maskot ?? dipilih;
  kini.current = { suasana, sorot };
  useLayoutEffect(() => (kanvas.current ? hidupkan(kanvas.current, () => ({ jari: ukuran * BADAN, menyatu, maskot: rupa, ...kini.current, gelap }), { sendiri }) : undefined), [ukuran, menyatu, sendiri, gelap, rupa]);
  return <span className="tk" data-suasana={suasana} style={{ width: ukuran, height: ukuran }} aria-hidden="true"><canvas ref={kanvas} /></span>;
}

/** Tiruan sementara untuk lompatan antartempat; warna, arah mata, dan detaknya melanjutkan tokoh yang sama. */
export function tiruanTokoh(wadah: HTMLElement, ukuran: number, menyatu: boolean, suasana: Suasana) {
  const s = document.createElement("span"), k = document.createElement("canvas");
  s.className = "tk"; s.style.width = s.style.height = `${ukuran}px`; s.append(k); wadah.append(s);
  const maskot = maskotKini();
  return hidupkan(k, () => ({ jari: ukuran * BADAN, menyatu, suasana, maskot }), { tajam: 1.4 });
}
