"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChevronUp, CircleHelp, Ellipsis, Library, MessageCircle, MonitorPlay, PersonStanding, X } from "lucide-react";
import { Aksesibilitas } from "@/components/layout/aksesibilitas";
import { useSitus } from "@/components/layout/use-situs";
import { teksTerang } from "@/lib/latar";

/**
 * Tombol mengambang EMAS (meniru STARS): Bantuan, Aksesibilitas, Presentasi langsung, dan Kembali ke atas.
 * Semua tautan tetap di halaman EMAS (/imms); panel aksesibilitas memakai widget yang sama dengan STARS.
 * Setelah masuk akun, Bantuan dan Aksesibilitas menjadi satu tombol "Bantuan" di bilah menu (bilah.tsx); yang mengambang tinggal Kembali ke atas, di layar lebar berupa bulatan kaca seukuran bilah (.bl-atas, bilah.css).
 */
export function AksiEmas({ publik = false }: { publik?: boolean }) {
  const { info } = useSitus();
  const [bantuan, setBantuan] = useState(false), lembar = useRef<HTMLDialogElement>(null);
  // <dialog> modal: Esc dan tombol Kembali HP menutupnya tanpa pindah halaman, dan fokus pulang ke tombol pembukanya.
  useEffect(() => { const d = lembar.current; if (!bantuan || !d || d.open) return; if (d.showModal) d.showModal(); else d.setAttribute("open", ""); }, [bantuan]);
  const tutupBantuan = () => { lembar.current?.close?.(); setBantuan(false); };
  const [keAtas, setKeAtas] = useState(false);
  // HP, pengunjung: tombol bulat disatukan di menu "Lainnya" (dock atau bilah atas) agar tidak menutupi isi halaman.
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
    const esc = (e: KeyboardEvent) => { if (e.altKey && e.key.toLowerCase() === "h") setBantuan((b) => !b); };
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("emas:gulir", f); window.removeEventListener("keydown", esc); };
  }, []);
  // Tampilan 4.0.0 ke atas: tombol selalu samar seperti kaca (data-samar), jelas saat kursor, fokus, atau disentuh (gayanya di etalase.css).
  const path = usePathname();
  useEffect(() => {
    // Ikon mengikuti latar di belakangnya: teks terang berarti latarnya gelap, jadi ikonnya putih.
    const latar = () => {
      if (!document.elementsFromPoint) return;
      document.querySelectorAll<HTMLElement>(".emas-aksi-tombol, .al-buka, .emas-bilah .bl-item").forEach((b) => {
        const r = b.getBoundingClientRect(); if (!r.width) return;
        for (const x of document.elementsFromPoint(r.left + r.width / 2, r.top + r.height / 2)) {
          let pekat = 1; for (let i: Element | null = x; i; i = i.parentElement) pekat *= Number(getComputedStyle(i).opacity || 1);
          // Unsur yang sedang memudar tidak dipakai: warna yang terlihat adalah latar di bawahnya.
          const terang = pekat < 0.7 || x.closest(".emas-aksi, .al, .emas-bilah") ? null : teksTerang(getComputedStyle(x).color);
          if (terang !== null) { b.dataset.latar = terang ? "gelap" : "terang"; break; }
        }
      });
    };
    let jadwal = 0, terakhir = 0;
    const cekLatar = () => { clearTimeout(jadwal); if (Date.now() - terakhir > 120) { terakhir = Date.now(); latar(); } jadwal = window.setTimeout(latar, 140); };
    const tema = new MutationObserver(cekLatar); tema.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    cekLatar(); const susulan = window.setTimeout(latar, 1200); // tombol ALLIES dan isi halaman bisa muncul belakangan
    const f = (e: Event) => { if (e.target instanceof HTMLElement && e.target.matches(".imms-gulir, .emas-publik")) cekLatar(); };
    document.addEventListener("scroll", f, { capture: true, passive: true });
    return () => { document.removeEventListener("scroll", f, { capture: true }); clearTimeout(jadwal); clearTimeout(susulan); tema.disconnect(); };
  }, [path]);
  const naik = () => {
    const g = document.querySelector<HTMLElement>(".imms-gulir, .emas-publik");
    g?.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const wa = info.whatsapp ? `https://wa.me/${info.whatsapp}?text=${encodeURIComponent("Halo Unit Elektromedik, saya butuh bantuan terkait EMAS.")}` : null;
  return (
    <>
      {publik && !adaDock && <button type="button" className="emas-aksi-pemicu" onClick={() => setBukaHp((b) => !b)} aria-expanded={bukaHp} aria-label={bukaHp ? "Tutup menu lainnya" : "Lainnya: bantuan, aksesibilitas, presentasi"}>{bukaHp ? <X aria-hidden /> : <Ellipsis aria-hidden />}</button>}
      <div className="emas-aksi" data-samar="1" role="group" aria-label="Bantuan cepat" data-hp-buka={bukaHp ? "1" : "0"} data-dock={adaDock ? "1" : "0"} onClick={() => setBukaHp(false)}>
        {publik && <><button type="button" className="emas-aksi-tombol" onClick={() => setBantuan(true)} aria-label="Bantuan" title="Bantuan (Alt+H)"><CircleHelp aria-hidden /><span>Bantuan</span></button>
        <button type="button" className="emas-aksi-tombol emas-aksi-a11y" onClick={() => window.dispatchEvent(new Event("stars:a11y-buka"))} aria-label="Aksesibilitas" title="Aksesibilitas (Alt+A)"><PersonStanding aria-hidden /><span>Aksesibilitas</span></button>
        <Link href="/imms/presentasi" className="emas-aksi-tombol" aria-label="Presentasi langsung" title="Presentasi langsung"><MonitorPlay aria-hidden /><span>Presentasi</span></Link></>}
        {keAtas && <button type="button" className={`emas-aksi-tombol emas-aksi-atas${publik ? "" : " bl-atas"}`} onClick={naik} aria-label="Kembali ke atas" title="Kembali ke atas">{!publik && <><i className="bl-bayang" aria-hidden><i /></i><i className="bl-kabur" aria-hidden /><i className="bl-kaca" aria-hidden /><i className="bl-tepi" aria-hidden /></>}<ChevronUp aria-hidden /></button>}
      </div>
      {bantuan && (
        <dialog ref={lembar} className="emas-bantuan kaca" aria-labelledby="judul-bantuan-emas" onClose={() => setBantuan(false)}
          onClick={(e) => { if (e.target !== e.currentTarget) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) tutupBantuan(); }}>
          <div className="emas-bantuan-kepala"><CircleHelp size={18} style={{ color: "var(--aksen)" }} aria-hidden /><b id="judul-bantuan-emas" className="flex-1 text-[16px]">{publik ? "Bantuan EMAS" : "Bantuan dan aksesibilitas"}</b>
            <button type="button" onClick={tutupBantuan} aria-label="Tutup bantuan" title="Tutup (Esc)" className="emas-bantuan-tutup"><X size={20} aria-hidden /></button></div>
          <div className="emas-bantuan-isi">
            <div className="emas-bantuan-pintas">
              <button type="button" className="kapsul" onClick={() => { tutupBantuan(); window.dispatchEvent(new Event("stars:a11y-buka")); }}><PersonStanding aria-hidden /> Aksesibilitas</button>
              <Link href="/imms/presentasi" className="kapsul" onClick={tutupBantuan}><MonitorPlay aria-hidden /> Presentasi</Link>
            </div>
            <ol className="grid gap-2 text-[13px]">
              <li><b>Aksesibilitas:</b> ukuran teks, kontras, dan menghentikan animasi. Mode gelap ada di tombol bulan atau matahari.</li>
              <li><b>Lapor kerusakan:</b> buka <Link className="tautan" href="/imms/lapor" onClick={tutupBantuan}>Lapor Kerusakan</Link>, scan QR pada alat atau cari namanya, tulis gejalanya, lalu kirim. Tidak perlu akun.</li>
              <li><b>Lacak laporan:</b> nomor laporan tersimpan di perangkat ini; lihat statusnya di <Link className="tautan" href="/imms/riwayat" onClick={tutupBantuan}>Lacak Laporan</Link>.</li>
              {!publik && <li><b>Cari alat:</b> tekan Pindai QR di bilah menu, atau ketik kodenya di kotak barcode.</li>}
              <li><b>Presentasi:</b> ringkasan EMAS layar penuh yang diperbarui otomatis. Panah kiri/kanan untuk berpindah, F untuk layar penuh. Setelah masuk, isinya sesuai akun Anda; tekan Ubah untuk mengatur slide atau mengunduh PowerPoint dan PDF.</li>
            </ol>
            <Link href="/imms/pedoman" className="kapsul mt-3 w-full" onClick={tutupBantuan}><BookOpen aria-hidden /> Buka pedoman lengkap</Link>
            <Link href="/imms/daftar-pustaka" className="kapsul mt-2 w-full" onClick={tutupBantuan}><Library aria-hidden /> Daftar pustaka</Link>
            {wa ? <a href={wa} target="_blank" rel="noopener noreferrer" className="kapsul utama mt-3 w-full"><MessageCircle aria-hidden /> Hubungi Unit Elektromedik</a>
              : <p className="redup2 mt-3 text-[12px]">Untuk kerusakan darurat, hubungi petugas Unit Elektromedik secara langsung.</p>}
            <p className="redup2 mt-2 text-[11px]">Pintasan: Alt+H bantuan, Alt+A aksesibilitas, Esc tutup.</p>
          </div>
        </dialog>
      )}
      <Aksesibilitas />
    </>
  );
}
