"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronUp, CircleHelp, Ellipsis, MessageCircle, MonitorPlay, PersonStanding, X } from "lucide-react";
import { Aksesibilitas } from "@/components/layout/aksesibilitas";
import { useSitus } from "@/components/layout/use-situs";
import { teksTerang } from "@/lib/latar";

/**
 * Tombol mengambang EMAS (meniru STARS): Bantuan, Aksesibilitas, Presentasi langsung, dan Kembali ke atas.
 * Semua tautan tetap di halaman EMAS (/imms); panel aksesibilitas memakai widget yang sama dengan STARS.
 */
export function AksiEmas({ publik = false }: { publik?: boolean }) {
  const { info } = useSitus();
  const [bantuan, setBantuan] = useState(false);
  const [keAtas, setKeAtas] = useState(false);
  // HP: tombol bulat disatukan di menu "Lainnya" (dock) agar tidak menutupi isi halaman.
  const [bukaHp, setBukaHp] = useState(false);
  const [adaDock, setAdaDock] = useState(true);
  useEffect(() => {
    setAdaDock(Boolean(document.querySelector(".emas-dock")));
    const t = () => setBukaHp((b) => !b);
    const tutup = () => setBukaHp(false);
    window.addEventListener("emas:aksi", t);
    const bantu = () => setBantuan(true); // dibuka dari menu atas (tampilan 2.0.0 ke atas)
    window.addEventListener("emas:gulir", tutup);
    window.addEventListener("emas:bantuan", bantu);
    return () => { window.removeEventListener("emas:aksi", t); window.removeEventListener("emas:gulir", tutup); window.removeEventListener("emas:bantuan", bantu); };
  }, []);
  useEffect(() => {
    const f = (e: Event) => setKeAtas(((e as CustomEvent<number>).detail ?? 0) > 320);
    window.addEventListener("emas:gulir", f);
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setBantuan(false); if (e.altKey && e.key.toLowerCase() === "h") setBantuan((b) => !b); };
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("emas:gulir", f); window.removeEventListener("keydown", esc); };
  }, []);
  // Tampilan 4.0.0 ke atas: tombol jadi samar seperti kaca saat digulir ke bawah, jelas lagi saat digulir ke atas (gayanya di etalase.css).
  const aksi = useRef<HTMLDivElement>(null), path = usePathname();
  useEffect(() => {
    const jelas = (b: boolean) => { if (aksi.current) aksi.current.dataset.samar = b ? "0" : "1"; };
    // Saat samar, ikon mengikuti latar di belakangnya: teks terang berarti latarnya gelap, jadi ikonnya putih.
    const latar = () => {
      if (!document.elementsFromPoint) return;
      document.querySelectorAll<HTMLElement>(".emas-aksi-tombol, .al-buka").forEach((b) => {
        const r = b.getBoundingClientRect(); if (!r.width) return;
        for (const x of document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)) {
          let pekat = 1; for (let i: Element | null = x; i; i = i.parentElement) pekat *= Number(getComputedStyle(i).opacity || 1);
          // Unsur yang sedang memudar tidak dipakai: warna yang terlihat adalah latar di bawahnya.
          const terang = pekat < 0.7 || x.closest(".emas-aksi, .al") ? null : teksTerang(getComputedStyle(x).color);
          if (terang !== null) { b.dataset.latar = terang ? "gelap" : "terang"; break; }
        }
      });
    };
    let jadwal = 0, terakhir = 0;
    const cekLatar = () => { clearTimeout(jadwal); if (Date.now() - terakhir > 120) { terakhir = Date.now(); latar(); } jadwal = window.setTimeout(latar, 140); };
    const tema = new MutationObserver(cekLatar); tema.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    let layar: HTMLElement | null = null, lalu = 0; jelas(true); cekLatar();
    const f = (e: Event) => {
      const g = e.target as HTMLElement; if (!(g instanceof HTMLElement) || !g.matches(".imms-gulir, .emas-publik")) return;
      const y = Math.max(0, Math.min(g.scrollTop, g.scrollHeight - g.clientHeight)); // pantulan tepi layar HP tidak dihitung
      if (layar !== g) { layar = g; lalu = 0; }
      cekLatar();
      if (y < 24) { jelas(true); lalu = y; } else if (Math.abs(y - lalu) > 8) { jelas(y < lalu); lalu = y; }
    };
    document.addEventListener("scroll", f, { capture: true, passive: true });
    return () => { document.removeEventListener("scroll", f, { capture: true }); clearTimeout(jadwal); tema.disconnect(); };
  }, [path]);
  const naik = () => {
    const g = document.querySelector<HTMLElement>(".imms-gulir, .emas-publik");
    g?.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const wa = info.whatsapp ? `https://wa.me/${info.whatsapp}?text=${encodeURIComponent("Halo Unit Elektromedik, saya butuh bantuan terkait EMAS.")}` : null;
  return (
    <>
      {!adaDock && <button type="button" className="emas-aksi-pemicu" onClick={() => setBukaHp((b) => !b)} aria-expanded={bukaHp} aria-label={bukaHp ? "Tutup menu lainnya" : "Lainnya: bantuan, aksesibilitas, presentasi"}>{bukaHp ? <X aria-hidden /> : <Ellipsis aria-hidden />}</button>}
      <div ref={aksi} className="emas-aksi" role="group" aria-label="Bantuan cepat" data-hp-buka={bukaHp ? "1" : "0"} data-dock={adaDock ? "1" : "0"} onClick={() => setBukaHp(false)}>
        <button type="button" className="emas-aksi-tombol" onClick={() => setBantuan(true)} aria-label="Bantuan" title="Bantuan (Alt+H)"><CircleHelp aria-hidden /><span>Bantuan</span></button>
        <button type="button" className="emas-aksi-tombol emas-aksi-a11y" onClick={() => window.dispatchEvent(new Event("stars:a11y-buka"))} aria-label="Aksesibilitas" title="Aksesibilitas (Alt+A)"><PersonStanding aria-hidden /><span>Aksesibilitas</span></button>
        <Link href="/imms/presentasi" className="emas-aksi-tombol" aria-label="Presentasi langsung" title="Presentasi langsung"><MonitorPlay aria-hidden /><span>Presentasi</span></Link>
        {keAtas && <button type="button" className="emas-aksi-tombol emas-aksi-atas" onClick={naik} aria-label="Kembali ke atas" title="Kembali ke atas"><ChevronUp aria-hidden /></button>}
      </div>
      {bantuan && (
        <div className="emas-bantuan kaca" role="dialog" aria-modal="false" aria-labelledby="judul-bantuan-emas">
          <div className="mb-2 flex items-center gap-2"><CircleHelp size={18} style={{ color: "var(--aksen)" }} aria-hidden /><b id="judul-bantuan-emas" className="flex-1 text-[15px]">Bantuan EMAS</b>
            <button type="button" onClick={() => setBantuan(false)} aria-label="Tutup bantuan" className="kapsul" style={{ height: 28, padding: "0 8px" }}><X size={14} /></button></div>
          <ol className="grid gap-2 text-[13px]">
            <li><b>Lapor kerusakan:</b> buka <Link className="tautan" href="/imms/lapor" onClick={() => setBantuan(false)}>Lapor Kerusakan</Link>, scan QR pada alat atau cari namanya, tulis gejalanya, lalu kirim. Tidak perlu akun.</li>
            <li><b>Lacak laporan:</b> nomor laporan tersimpan di perangkat ini; lihat statusnya di <Link className="tautan" href="/imms/riwayat" onClick={() => setBantuan(false)}>Lacak Laporan</Link>.</li>
            {!publik && <li><b>Cari alat:</b> ketik atau pindai barcode di kotak pencarian kanan atas.</li>}
            <li><b>Presentasi:</b> tombol Presentasi menampilkan ringkasan EMAS layar penuh yang diperbarui otomatis. Panah kiri/kanan untuk berpindah, F untuk layar penuh. Setelah masuk, isinya sesuai akun Anda; tekan Ubah untuk mengatur slide atau mengunduh PowerPoint dan PDF.</li>
            <li><b>Tampilan:</b> tombol Aksesibilitas mengatur ukuran teks, kontras, dan menghentikan animasi. Tombol bulan/matahari di bilah atas mengganti mode gelap.</li>
          </ol>
          {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="kapsul utama mt-3 w-full"><MessageCircle aria-hidden /> Hubungi Unit Elektromedik</a>
            : <p className="redup2 mt-3 text-[12px]">Untuk kerusakan darurat, hubungi petugas Unit Elektromedik secara langsung.</p>}
          <p className="redup2 mt-2 text-[11px]">Pintasan: Alt+H bantuan, Alt+A aksesibilitas, Esc tutup.</p>
        </div>
      )}
      <Aksesibilitas />
    </>
  );
}
