"use client";

import { useEffect, useState } from "react";
import { Accessibility, Info, MessageCircle, ShieldCheck, UserCheck } from "lucide-react";
import "./lapor-satu.css";

const ISI = [
  { ikon: Accessibility, judul: "Kemudahan akses", butir: ["Gratis dan tanpa akun. Cukup pindai QR di alat.", "Teks besar dan kontras tinggi ada di tombol Aksesibilitas.", "Sulit mengisi? Minta petugas ruangan mendampingi."] },
  { ikon: ShieldCheck, judul: "Hak Anda", butir: ["Melaporkan alat rusak yang Anda lihat atau pakai.", "Menerima nomor laporan dan PDF, lalu melihat statusnya di Lacak Laporan pada perangkat ini.", "Nama dan kontak Anda hanya untuk menangani laporan, tidak dipublikasikan."] },
  { ikon: UserCheck, judul: "Batas wewenang", butir: ["Pasien, penunggu, dan pengunjung mengisi bersama petugas ruangan.", "Jangan memperbaiki atau memindahkan alat. Serahkan ke petugas.", "Tanpa akun, Anda tidak bisa mengubah data alat, status laporan, atau melihat laporan orang lain."] },
] as const;

/** Kotak informasi yang disorot: akses, hak, dan wewenang pelapor tanpa akun. */
export function InfoTanpaAkun() {
  return (
    <section className="ls-info" aria-labelledby="ls-info-judul">
      <h2 id="ls-info-judul"><Info aria-hidden />Melapor tanpa akun</h2>
      <p className="ls-info-darurat"><b>Pasien dalam bahaya?</b> Panggil petugas sekarang. Jangan menunggu balasan laporan.</p>
      <div className="ls-info-isi">
        {ISI.map(({ ikon: Ikon, judul, butir }) => (
          <div key={judul}><h3><Ikon aria-hidden />{judul}</h3><ul>{butir.map((b) => <li key={b}>{b}</li>)}</ul></div>
        ))}
      </div>
    </section>
  );
}

type Kontak = { aktif: boolean; ada: boolean; sebutan: string };
/** Di bawah alat terpilih: tombol WhatsApp ke ruangan tempat alat tercatat, atau arahan menemui petugas bila nomornya tidak ada. */
export function KontakRuangan({ alatId, unit }: { alatId: number; unit: string }) {
  const [k, setK] = useState<Kontak | null>(null);
  useEffect(() => {
    const ac = new AbortController();
    setK(null);
    fetch(`/api/lapor/wa?alat=${alatId}`, { signal: ac.signal, cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((d: Kontak | null) => setK(d ?? { aktif: false, ada: false, sebutan: "" }), () => { if (!ac.signal.aborted) setK({ aktif: false, ada: false, sebutan: "" }); });
    return () => ac.abort();
  }, [alatId]);
  if (!k) return null;
  const tempat = unit && unit !== "TIDAK ADA" ? `ruangan ${unit}` : "ruangan terdekat";
  return (
    <div className="ls-wa" role="status">
      {k.ada ? (<>
        <p><b>Perlu didampingi?</b> Kabari {k.sebutan}, lalu isi laporan bersama petugas.</p>
        <a href={`/api/lapor/wa?alat=${alatId}&buka=1`} target="_blank" rel="noopener noreferrer nofollow" className="ls-wa-tombol"><MessageCircle aria-hidden />WhatsApp {k.sebutan}</a>
      </>) : <p><b>Perlu didampingi?</b> Temui petugas di {tempat}, lalu isi laporan bersama.{k.aktif ? " Nomor WhatsApp-nya belum tercatat." : ""}</p>}
    </div>
  );
}
