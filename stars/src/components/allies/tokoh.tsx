"use client";

import { useLayoutEffect, useRef } from "react";
import { hidupkan } from "./hidup";
import type { Suasana } from "./jiwa";
import "./tokoh.css";

export type { Suasana };
/** Ukuran keseluruhan, ujung pita atau orbit termasuk: 32 px di logo, 36 px di obrolan atau lepas, 24 px saat bekerja. Badannya 26 px, dan 17 px saat bekerja. */
export const UKURAN = { menyatu: 32, diam: 36, kerja: 24 } as const;
const jariBadan = (ukuran: number, menyatu: boolean) => (ukuran * (menyatu ? 13 / 16 : 13 / 18)) / 2;

/**
 * Tokoh ALLIES, gambar buatan sendiri: Si Denyut, pita cahaya berbentuk garis EKG dengan dua mata.
 * menyatu = duduk di dalam logo EMAS (tiga orbit atom), pitanya menggulung jadi bulatan kecil; selain itu pitanya terbentang. Dilukis di kanvas oleh denyut.ts.
 */
export function TokohAllies({ ukuran = UKURAN.diam, suasana = "diam", menyatu = false, sendiri = false, gelap }: { ukuran?: number; suasana?: Suasana; menyatu?: boolean; sendiri?: boolean; gelap?: boolean }) {
  const kanvas = useRef<HTMLCanvasElement>(null), kini = useRef(suasana);
  kini.current = suasana;
  useLayoutEffect(() => (kanvas.current ? hidupkan(kanvas.current, () => ({ jari: jariBadan(ukuran, menyatu), menyatu, suasana: kini.current, gelap }), { sendiri }) : undefined), [ukuran, menyatu, sendiri, gelap]);
  return <span className="tk" data-suasana={suasana} style={{ width: ukuran, height: ukuran }} aria-hidden="true"><canvas ref={kanvas} /></span>;
}

/** Tiruan sementara untuk lompatan antartempat; warna, arah mata, dan detaknya melanjutkan tokoh yang sama. */
export function tiruanTokoh(wadah: HTMLElement, ukuran: number, menyatu: boolean, suasana: Suasana) {
  const s = document.createElement("span"), k = document.createElement("canvas");
  s.className = "tk"; s.style.width = s.style.height = `${ukuran}px`; s.append(k); wadah.append(s);
  return hidupkan(k, () => ({ jari: jariBadan(ukuran, menyatu), menyatu, suasana }), { tajam: 1.4 });
}
