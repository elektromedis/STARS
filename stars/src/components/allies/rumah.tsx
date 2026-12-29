"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";

type Tempat = { el: HTMLElement; lokal: boolean };
const tempat = new Set<Tempat>(), pendengar = new Set<() => void>();
const beri = () => pendengar.forEach((f) => f());
const langganan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };
const digulir = (el: HTMLElement) => el.closest<HTMLElement>(".imms")?.dataset.geser === "1";
/** Bilah bagian menggantikan kepala saat Beranda digulir; ALLIES ikut pindah ke bilah yang sedang terlihat. */
const terlihat = () => { const t = [...tempat]; return (t.find((x) => x.lokal && digulir(x.el)) ?? t.filter((x) => !x.lokal).pop())?.el ?? null; };

/** Tempat duduk ALLIES di kepala EMAS, tepat sebelum tautan logo. lokal = di bilah bagian Beranda. asisten.tsx mengisinya setelah pengguna masuk. */
export function RumahAllies({ lokal = false }: { lokal?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return;
    const t: Tempat = { el, lokal }, imms = lokal ? el.closest(".imms") : null, amati = imms ? new MutationObserver(beri) : null;
    tempat.add(t); beri(); amati?.observe(imms!, { attributes: true, attributeFilter: ["data-geser"] });
    return () => { amati?.disconnect(); tempat.delete(t); beri(); };
  }, [lokal]);
  return <span ref={ref} className="al-tempat" data-lokal={lokal || undefined} />;
}

export const useRumah = () => useSyncExternalStore(langganan, terlihat, () => null);
