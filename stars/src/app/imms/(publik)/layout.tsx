import Link from "next/link";
import { LogoEmas } from "@/components/imms/logo";
import { QrScan } from "@/components/layout/qr-scan";
import { AksiEmas } from "@/components/imms/aksi-emas";
import { KisahGulir } from "@/components/imms/kisah-gulir";
import { bacaCms } from "@/lib/emas-cms-server";
import { atau, TEKS_BAWAAN, urlMedia } from "@/lib/emas-cms";

/** Halaman EMAS tanpa akun (lapor kerusakan & lacak laporan). Tidak menampilkan data inventaris. */
export default async function LayoutPublik({ children }: { children: React.ReactNode }) {
  const c = await bacaCms(), nama = atau(c.identitas.nama, TEKS_BAWAAN.nama);
  return (
    <>
      <div className="imms-menubar">
        <Link href="/imms" className="flex items-center gap-2" aria-label={`${nama} — ke Dashboard`}>{c.tampilan.logo ? <img src={urlMedia(c.tampilan.logo)} alt="" width={20} height={20} className="emas-logo-cms" style={{ width: 20, height: 20 }} /> : <LogoEmas ukuran={20} />}
          <span className="emas-teks font-bold tracking-[.08em]">{nama}</span></Link>
        <span className="ml-auto flex items-center gap-3 text-[12px]">
          {c.tampilan.logoInstansi && <img src={urlMedia(c.tampilan.logoInstansi)} alt={c.identitas.instansi || "Logo instansi"} className="emas-logo-cms" style={{ width: 22, height: 22, borderRadius: 4 }} />}
          <Link href="/imms/lapor" className="tautan">Lapor</Link>
          <Link href="/imms/riwayat" className="tautan">Lacak laporan</Link>
          <Link href="/imms/login" className="tautan">Masuk petugas</Link>
        </span>
      </div>
      <div className="emas-publik">{children}<KisahGulir /></div>
      <AksiEmas publik />
      <QrScan />
    </>
  );
}
