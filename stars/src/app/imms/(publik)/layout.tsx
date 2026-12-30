import Link from "next/link";
import { RumahAllies } from "@/components/allies/rumah";
import { LogoEmas } from "@/components/imms/logo";
import { QrScan } from "@/components/layout/qr-scan";
import { AksiEmas } from "@/components/imms/aksi-emas";
import { BilahHalamanPublik } from "@/components/imms/bilah-publik";
import { akunBilah } from "@/lib/emas-bilah-server";
import { NavPublikHp } from "@/components/imms/nav-publik-hp";
import { KisahGulir } from "@/components/imms/kisah-gulir";
import { bacaCms, versiTampil } from "@/lib/emas-cms-server";
import { KerangkaPublikBaru } from "@/components/imms/baru/kerangka";
import { atau, TEKS_BAWAAN, urlMedia, versiBaru } from "@/lib/emas-cms";

/** Halaman EMAS tanpa akun (lapor kerusakan & lacak laporan). Tidak menampilkan data inventaris. Yang sudah masuk akun tetap mendapat bilah menunya. */
export default async function LayoutPublik({ children }: { children: React.ReactNode }) {
  const c = await bacaCms(), nama = atau(c.identitas.nama, TEKS_BAWAAN.nama), { versi } = await versiTampil(), akun = await akunBilah();
  if (versiBaru(versi)) return (
    <>
      <KerangkaPublikBaru versi={versi} masuk={Boolean(akun)} cms={{ identitas: c.identitas, menu: c.menu, grup: c.grup, halaman: c.halaman, logo: c.tampilan.logo, bilahInfo: "", mati: akun?.mati }}>{children}</KerangkaPublikBaru>
      <QrScan />
    </>
  );
  return (
    <>
      <div className="imms-menubar">
        <RumahAllies />
        <Link href="/imms" className="imms-menubar-logo flex items-center gap-2" aria-label={`${nama} — ke Dashboard`}>{c.tampilan.logo ? <img src={urlMedia(c.tampilan.logo)} alt="" width={20} height={20} className="emas-logo-cms" style={{ width: 20, height: 20 }} /> : <LogoEmas ukuran={20} />}
          <span className="emas-teks font-bold tracking-[.08em]">{nama}</span></Link>
        <span className="imms-menubar-kanan ml-auto flex items-center gap-3 text-[12px]">
          {c.tampilan.logoInstansi && <img src={urlMedia(c.tampilan.logoInstansi)} alt={c.identitas.instansi || "Logo instansi"} className="emas-logo-cms emas-logo-instansi-bilah" style={{ height: 26, width: "auto", maxWidth: 90, borderRadius: 4 }} />}
          <Link href="/imms/lapor" className="tautan sembunyi-hp">Lapor</Link>
          <Link href="/imms/riwayat" className="tautan sembunyi-hp">Lacak laporan</Link>
          {akun ? <Link href="/imms/akun" className="tautan sembunyi-hp">Akun Saya</Link> : <Link href="/imms/login" className="tautan sembunyi-hp">Masuk petugas</Link>}
        </span>
      </div>
      <div className="emas-publik"><NavPublikHp masuk={Boolean(akun)} />{children}<KisahGulir /></div>
      {akun && <BilahHalamanPublik menu={c.menu} mati={akun.mati} />}
      <AksiEmas publik={!akun} />
      <QrScan />
    </>
  );
}
