"use client";

import { PERISTIWA_KELUAR } from "./obrolan-simpan";

/** Formulir Keluar: obrolan ALLIES di tab ini langsung ditutup, tanpa menunggu halaman berikutnya. */
export function FormKeluar({ action, className, children }: { action: () => Promise<void>; className?: string; children: React.ReactNode }) {
  return <form action={action} className={className} onSubmit={() => window.dispatchEvent(new Event(PERISTIWA_KELUAR))}>{children}</form>;
}
