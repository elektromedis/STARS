"use client";

import { useEffect, useState } from "react";
import { Camera, ChevronDown, ClipboardList, MapPin, PenLine, ScanQrCode, Send, Smartphone, Stethoscope } from "lucide-react";
import { cn } from "@/lib/utils";

const KUNCI = "lapor-panduan-tutup";

/** Kartu panduan singkat (gambar + perintah) di atas formulir Lapor Kerusakan. Bisa diciutkan; pilihan diingat di perangkat. */
const LANGKAH = [
  { warna: "from-sky-500 to-blue-600", ikon: ScanQrCode, ikon2: Smartphone, judul: "Scan QR atau cari alat", perintah: "Arahkan kamera ke stiker QR pada alat, atau ketik nama/merek/nomor seri lalu pilih dari daftar." },
  { warna: "from-teal-500 to-emerald-600", ikon: MapPin, ikon2: Stethoscope, judul: "Pastikan unit & ruangan", perintah: "Pilih unit kerja dan tulis ruangannya, mis. \"ICU, bed 3\", agar teknisi langsung menemukan alat." },
  { warna: "from-amber-500 to-orange-600", ikon: ClipboardList, ikon2: Camera, judul: "Ceritakan masalahnya", perintah: "Tulis gejala, sejak kapan, dan dampaknya ke pelayanan. Tambahkan foto layar error atau video singkat." },
  { warna: "from-violet-500 to-fuchsia-600", ikon: PenLine, ikon2: Send, judul: "Isi nama, lalu kirim", perintah: "Tulis nama dan nomor WhatsApp, goreskan tanda tangan bila mau, periksa ringkasan, lalu tekan Kirim laporan." },
] as const;

export function PanduanLapor() {
  const [buka, setBuka] = useState(true);
  useEffect(() => { try { if (localStorage.getItem(KUNCI) === "1") setBuka(false); } catch { /* mode privat */ } }, []);
  const ubah = () => { const b = !buka; setBuka(b); try { localStorage.setItem(KUNCI, b ? "0" : "1"); } catch { /* abaikan */ } };
  return (
    <section aria-labelledby="judul-panduan-lapor" className="mb-5 rounded-2xl border bg-card/80 p-4 shadow-card backdrop-blur sm:p-5">
      <button type="button" onClick={ubah} aria-expanded={buka} aria-controls="isi-panduan-lapor" className="flex w-full items-center gap-2 text-left">
        <span id="judul-panduan-lapor" className="text-base font-bold text-navy-800 dark:text-white">Cara melapor dalam 4 langkah</span>
        <span className="text-xs text-muted-foreground">± 1 menit</span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-300">{buka ? "Sembunyikan" : "Tampilkan"} <ChevronDown className={cn("size-4 transition", buka && "rotate-180")} aria-hidden /></span>
      </button>
      {buka && (
        <ol id="isi-panduan-lapor" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {LANGKAH.map(({ warna, ikon: Ikon, ikon2: Ikon2, judul, perintah }, i) => (
            <li key={judul} className="flex gap-3 rounded-xl border bg-background/60 p-3 lg:flex-col">
              <div className={cn("relative grid size-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-md lg:h-24 lg:w-full", warna)} aria-hidden>
                <Ikon className="size-8 lg:size-10" strokeWidth={1.75} />
                <span className="absolute bottom-1.5 right-1.5 grid size-7 place-items-center rounded-full bg-white/25 backdrop-blur"><Ikon2 className="size-4" /></span>
                <span className="absolute left-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-white text-xs font-bold text-navy-800">{i + 1}</span>
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-navy-800 dark:text-white">{judul}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{perintah}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
