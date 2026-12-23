"use client";

import { useEffect, useRef, useState } from "react";
import { Boxes, CalendarClock, Wrench } from "lucide-react";
import { KataKata } from "./gsap-beranda";

type Langkah = { kata: string; judul: string; teks: string; angka: string; satuan: string; ikon: typeof Boxes };

/**
 * Scrollytelling di Beranda: "KENALI. RAWAT. KENDALIKAN." diceritakan per langkah saat digulir.
 * Panel kiri menempel (sticky) dan bentuknya ber-morph (border-radius + gradasi) mengikuti langkah yang sedang dibaca.
 */
export function KisahEmas({ teks, alat, program, dinilai, jatuhTempo, terlambat, keluhan, wo, kepatuhan }: { teks?: { kata: string; judul: string; teks: string }[]; alat: number; program: number; dinilai: number; jatuhTempo: number; terlambat: number; keluhan: number; wo: number; kepatuhan: number | null }) {
  const LANGKAH: Langkah[] = [
    { kata: "KENALI", judul: "Setiap alat tercatat dan dinilai", teks: `${alat} alat elektromedik aktif terdata lengkap. ${dinilai} sudah dinilai dengan nilai EM (fungsi, risiko, pemeliharaan); ${program} masuk program pemeliharaan.`, angka: String(alat), satuan: "alat aktif", ikon: Boxes },
    { kata: "RAWAT", judul: "Pemeliharaan terjadwal, bukan menunggu rusak", teks: `${jatuhTempo} jadwal pemeliharaan jatuh tempo dalam 30 hari${terlambat ? `, ${terlambat} di antaranya terlambat` : ", tidak ada yang terlambat"}.${kepatuhan == null ? "" : ` Kepatuhan PM bulan ini ${kepatuhan}%.`}`, angka: String(jatuhTempo), satuan: "jadwal ≤ 30 hari", ikon: CalendarClock },
    { kata: "KENDALIKAN", judul: "Keluhan cepat ditangani sampai tuntas", teks: `${keluhan} keluhan baru menunggu ditinjau dan ${wo} perintah kerja sedang berjalan. Setiap langkah tercatat sampai berita acara ditandatangani.`, angka: `${keluhan}/${wo}`, satuan: "keluhan / WO", ikon: Wrench },
  ];
  // Isian CMS (bila diisi) menggantikan kata/judul/teks bawaan per langkah; angka besar tetap dari data.
  teks?.forEach((t, i) => { const L = LANGKAH[i]; if (!L) return; if (t.kata.trim()) L.kata = t.kata.trim().toUpperCase(); if (t.judul.trim()) L.judul = t.judul; if (t.teks.trim()) L.teks = t.teks; });
  const [aktif, setAktif] = useState(0);
  const ref = useRef<(HTMLDivElement | null)[]>([]);
  // Langkah aktif = kartu yang melewati garis 55% tinggi layar, dihitung dari posisi di layar (bukan dari wadah gulir),
  // sehingga bulatan angka & tab KENALI/RAWAT/KENDALIKAN selalu mengikuti kartu yang sedang dibaca di laptop maupun HP.
  useEffect(() => {
    let raf = 0;
    const hitung = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const garis = window.innerHeight * 0.55;
        let pilih = 0;
        ref.current.forEach((el, i) => { if (el && el.getBoundingClientRect().top <= garis) pilih = i; });
        setAktif((a) => (a === pilih ? a : pilih));
      });
    };
    hitung();
    document.addEventListener("scroll", hitung, { capture: true, passive: true });
    window.addEventListener("resize", hitung);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("scroll", hitung, { capture: true }); window.removeEventListener("resize", hitung); };
  }, []);
  const L = LANGKAH[aktif], Ikon = L.ikon;
  return (
    <section className="emas-kisah" aria-label="Cara kerja EMAS" data-langkah={aktif}>
      <div className="emas-kisah-panggung" aria-hidden>
        <div className="emas-kisah-bentuk"><Ikon className="size-9" /><b key={L.angka} className="emas-kisah-angka">{L.angka}</b><span>{L.satuan}</span></div>
        <div className="emas-kisah-info">
          <span className="emas-kisah-satuan-hp">{L.satuan}</span>
          <ol className="emas-kisah-titik">{LANGKAH.map((x, i) => <li key={x.kata} data-aktif={i === aktif}>{x.kata}</li>)}</ol>
        </div>
      </div>
      <div className="emas-kisah-teks">
        {LANGKAH.map((x, i) => (
          <div key={x.kata} ref={(el) => { ref.current[i] = el; }} data-i={i} data-aktif={i === aktif} className="emas-kisah-langkah kaca panel"
            onPointerMove={(e) => { const el = e.currentTarget, r = el.getBoundingClientRect(); el.style.setProperty("--ry", `${(((e.clientX - r.left) / r.width) - 0.5) * 10}deg`); el.style.setProperty("--rx", `${(0.5 - (e.clientY - r.top) / r.height) * 8}deg`); }}
            onPointerLeave={(e) => { e.currentTarget.style.removeProperty("--rx"); e.currentTarget.style.removeProperty("--ry"); }}
            onPointerCancel={(e) => { e.currentTarget.style.removeProperty("--rx"); e.currentTarget.style.removeProperty("--ry"); }}>
            <div className="emas-kisah-hero-hp" aria-hidden>
              <span className="emas-kisah-cincin" />
              <div className="emas-kisah-gumpal" data-g={i}><x.ikon className="size-7" /><b>{x.angka}</b><span>{x.satuan}</span></div>
            </div>
            <p className="text-[12px] font-bold tracking-[.2em]" style={{ color: "var(--aksen)" }}>{i + 1}. {x.kata}</p>
            <h3 className="mt-1 text-[18px] font-bold" data-gsap-kata><KataKata teks={x.judul} /></h3>
            <p className="redup mt-1 text-[14px] leading-relaxed" data-gsap-blur>{x.teks}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
