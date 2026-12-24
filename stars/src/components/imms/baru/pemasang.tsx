"use client";

import { useEffect, useRef } from "react";
import { pasangGerak } from "./gerak";

/** Menyalakan gerak pada Beranda baru setelah halaman tampil. */
export function PemasangGerak({ mati }: { mati?: boolean }) {
  const jangkar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const akar = jangkar.current?.closest<HTMLElement>(".eb");
    return akar ? pasangGerak(akar, { mati }) : undefined;
  }, [mati]);
  return <span ref={jangkar} hidden />;
}
