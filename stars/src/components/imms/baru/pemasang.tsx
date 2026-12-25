"use client";

import { useEffect, useRef } from "react";
import { pasangGerak } from "./gerak";
import { pasangEtalase } from "./gerak-etalase";

/** Menyalakan gerak pada Beranda baru setelah halaman tampil. */
export function PemasangGerak({ mati, etalase }: { mati?: boolean; etalase?: boolean }) {
  const jangkar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const akar = jangkar.current?.closest<HTMLElement>(".eb");
    if (!akar) return;
    const lepas = [pasangGerak(akar, { mati }), etalase ? pasangEtalase(akar, { mati }) : () => {}];
    return () => lepas.forEach((f) => f());
  }, [mati, etalase]);
  return <span ref={jangkar} hidden />;
}
