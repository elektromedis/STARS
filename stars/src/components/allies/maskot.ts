/** Maskot ALLIES yang dipilih di CMS Tampilan. Dipasang oleh kerangka EMAS (PasangMaskot), dibaca oleh tokohnya. */
import { useSyncExternalStore } from "react";
import type { Maskot } from "@/lib/emas-cms";

let kini: Maskot = "gilir";
const pendengar = new Set<() => void>();
export const maskotKini = () => kini;
export function pasangMaskot(m: Maskot) { if (m === kini) return; kini = m; pendengar.forEach((f) => f()); }
const langganan = (f: () => void) => { pendengar.add(f); return () => { pendengar.delete(f); }; };
export const useMaskot = () => useSyncExternalStore(langganan, maskotKini, maskotKini);
