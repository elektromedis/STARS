"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, Moon, Sun } from "lucide-react";
import { LogoEmas } from "@/components/imms/logo";
import { KakiHakCipta } from "@/components/imms/kaki-hakcipta";
import { useBahasa, type Bahasa } from "@/lib/bahasa";
import { KUNCI_TAMPILAN } from "@/lib/tampilan-skrip";
import "./masuk.css";

export type MerekMasuk = { nama: string; kepanjangan: string; tagline: string; instansi: string; logo: string };

function TombolTema() {
  const { t } = useBahasa();
  const [gelap, setGelap] = useState(false);
  useEffect(() => setGelap(document.documentElement.classList.contains("dark")), []);
  const ganti = () => {
    const g = !gelap; setGelap(g); document.documentElement.classList.toggle("dark", g);
    try { const s = JSON.parse(localStorage.getItem(KUNCI_TAMPILAN) || "{}"); s.gelap = g; localStorage.setItem(KUNCI_TAMPILAN, JSON.stringify(s)); } catch { /* tetap berlaku untuk halaman ini */ }
  };
  return <button type="button" className="mk-tema" onClick={ganti} aria-label={gelap ? t("Ganti ke mode terang", "Switch to light mode") : t("Ganti ke mode gelap", "Switch to dark mode")}>{gelap ? <Sun aria-hidden /> : <Moon aria-hidden />}</button>;
}

function PilihBahasaMasuk() {
  const { bhs, setBhs } = useBahasa();
  return (
    <div className="mk-bahasa" role="group" aria-label="Bahasa / Language">
      {(["id", "en"] as Bahasa[]).map((b) => <button key={b} type="button" lang={b} aria-pressed={bhs === b} aria-label={b === "id" ? "Bahasa Indonesia" : "English"} onClick={() => setBhs(b)}>{b.toUpperCase()}</button>)}
    </div>
  );
}

/** Bingkai halaman Masuk, Daftar, Syarat & Ketentuan, dan Kebijakan Privasi EMAS. */
export function BingkaiMasuk({ merek, kembali = "/imms", dokumen = false, children }: { merek: MerekMasuk; kembali?: string; dokumen?: boolean; children: React.ReactNode }) {
  const { t } = useBahasa();
  const logo = (ukuran: number) => (merek.logo ? <img src={merek.logo} alt="" width={ukuran} height={ukuran} className="mk-logo-cms" /> : <LogoEmas ukuran={ukuran} />);
  return (
    <div className="mk" data-dokumen={dokumen ? "1" : undefined}>
      <div className="mk-kiri">
        <header className="mk-kepala">
          <Link href={kembali} className="mk-kembali" aria-label={t("Kembali", "Back")}><ArrowLeft aria-hidden /></Link>
          <Link href="/imms" className="mk-merek" aria-label={`${merek.nama}, ${t("ke Beranda", "to home")}`}>{logo(30)}<b>{merek.nama}</b></Link>
          <PilihBahasaMasuk /><TombolTema />
        </header>
        <main className="mk-isi">{children}</main>
        <KakiHakCipta />
      </div>
      {!dokumen && (
        <aside className="mk-samping" aria-hidden>
          {logo(190)}
          <p className="mk-tagline">{merek.tagline.split(/(?<=\.)\s+/).map((k) => <span key={k}>{k}</span>)}</p>
          <p className="mk-ket">{merek.kepanjangan}<br />{merek.instansi}</p>
        </aside>
      )}
    </div>
  );
}
