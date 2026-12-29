"use client";

import { useLayoutEffect, useRef, useSyncExternalStore } from "react";

let simpul: HTMLElement | null = null;
const pendengar = new Set<() => void>();
const pasang = (el: HTMLElement | null) => { simpul = el; pendengar.forEach((f) => f()); };
const langganan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };

/** Tempat duduk ALLIES di kepala EMAS. Dipasang tepat sebelum tautan logo; asisten.tsx mengisinya setelah pengguna masuk. */
export function RumahAllies() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    pasang(el);
    return () => { if (simpul === el) pasang(null); };
  }, []);
  return <span ref={ref} className="al-tempat" />;
}

export const useRumah = () => useSyncExternalStore(langganan, () => simpul, () => null);
