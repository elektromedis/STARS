"use client";

import { useBahasa } from "@/lib/bahasa";

/** Kerangka dokumen Syarat & Ketentuan / Kebijakan Privasi. Selama belum disahkan, tanda DRAF tetap tampil. */
export function DokumenEmas({ judul, judulEn, tanggal, children }: { judul: string; judulEn: string; tanggal: string; children: React.ReactNode }) {
  const { t, bhs } = useBahasa();
  return (
    <article className="mk-dok" lang="id">
      <h1 lang={bhs}>{t(judul, judulEn)}</h1>
      <p className="mk-sub" lang={bhs}>{t(`Naskah ${tanggal}`, `Text of ${tanggal}. This document is only available in Indonesian.`)}</p>
      <p className="mk-draf" role="note"><b>DRAF, belum disahkan.</b> Bagian yang ditandai kuning masih harus diisi pengelola.</p>
      {children}
    </article>
  );
}
