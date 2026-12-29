"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CircleAlert, CircleCheck, X } from "lucide-react";
import { BELUM_LENGKAP, daftarKabar, dengarKabar, kabari, kabarServer, tutupKabar, type Kabar } from "@/lib/emas-kabar";
import "./notifikasi.css";

const LAMA = { ok: 6_000, galat: 12_000 } as const;

function Satu({ k }: { k: Kabar }) {
  useEffect(() => { const w = setTimeout(() => tutupKabar(k.id), LAMA[k.jenis]); return () => clearTimeout(w); }, [k]);
  const Ikon = k.jenis === "ok" ? CircleCheck : CircleAlert;
  return (
    <div className="emas-kabar" data-jenis={k.jenis} role={k.jenis === "ok" ? "status" : "alert"}>
      <Ikon aria-hidden size={20} /><span>{k.teks}</span>
      <button type="button" onClick={() => tutupKabar(k.id)} aria-label="Tutup notifikasi"><X aria-hidden size={18} /></button>
    </div>
  );
}

/** Tempat notifikasi seluruh halaman EMAS. Isian wajib yang masih kosong juga dikabarkan, karena gelembung browser mudah terlewat di HP. */
export function NotifikasiEmas() {
  const daftar = useSyncExternalStore(dengarKabar, daftarKabar, kabarServer);
  useEffect(() => {
    const salah = () => kabari("galat", BELUM_LENGKAP);
    document.addEventListener("invalid", salah, true); // "invalid" tidak merambat, jadi ditangkap di fase capture
    return () => document.removeEventListener("invalid", salah, true);
  }, []);
  return <div className="emas-kabar-tempat" aria-live="polite">{daftar.map((k) => <Satu key={k.id} k={k} />)}</div>;
}
