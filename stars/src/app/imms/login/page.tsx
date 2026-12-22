import Link from "next/link";
import { LogoEmasHidup } from "@/components/imms/logo-hidup";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { FormMasuk } from "./form";

export const metadata: Metadata = { title: "Masuk" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ tamu?: string }> }) {
  const sp = await searchParams;
  const s = await auth();
  if (s?.user && s.user.peran !== "Tamu" && s.user.peran !== "Dosen") redirect("/imms"); // sesi baca-saja boleh berganti ke akun petugas
  return (
    <div className="imms-masuk">
      <div className="kaca w-full max-w-[380px] rounded-[26px] p-7 text-center">
        <Link href="/imms" aria-label="EMAS — ke Dashboard" className="mx-auto mb-4 block w-fit"><LogoEmasHidup ukuran={84} className="block" /></Link>
        <h1 className="emas-teks text-2xl font-bold tracking-[.1em]">EMAS</h1>
        <p className="redup text-[12px]">Elektromedik: Manajemen Alat dan Servis</p>
        <p className="mb-5 mt-2 text-[11px] font-bold tracking-[.18em]" style={{ color: "var(--aksen)" }}>KENALI. RAWAT. KENDALIKAN.</p>
        {sp.tamu === "gagal" && <p className="mb-3 rounded-xl p-2 text-[12px]" style={{ background: "rgba(239,68,68,.12)" }} role="alert">Tautan pratinjau tidak berlaku atau sudah dicabut. Minta tautan baru ke Admin elektromedis.</p>}
        <FormMasuk />
        <div className="mt-4 border-t pt-4" style={{ borderColor: "var(--garis)" }}>
          <p className="redup mb-2 text-[12px]">Tidak punya akun? Alat rusak tetap bisa dilaporkan.</p>
          <a href="/imms/lapor" className="kapsul w-full justify-center">Lapor kerusakan tanpa akun</a>
          <a href="/imms/riwayat" className="tautan mt-2 inline-block text-[12px]">Lacak laporan saya</a>
        </div>
        <p className="redup2 mt-5 text-[11px]">EMAS: Elektromedik — Manajemen Alat dan Servis. Memakai akun STARS. Alur kerja: Permenkes 65/2016 · WHO IMMIS 2025</p>
      </div>
    </div>
  );
}
