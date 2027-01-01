import type { Metadata } from "next";
import "./imms.css";
import "@/components/imms/emas-cms.css";
import "@/components/imms/profil/profil.css";
import "@/components/imms/jendela-mac.css";
import "@/components/imms/rumus.css";
import "@/components/imms/baru/kerangka.css";
import "@/components/imms/baru/beranda.css";
import "@/components/imms/baru/etalase.css";
import "@/components/imms/baru/jelajah.css";
import { PasangMaskot } from "@/components/allies/pasang-maskot";
import { FaviconEmas } from "@/components/imms/favicon-emas";
import { NotifikasiEmas } from "@/components/imms/notifikasi";
import { bacaCms, versiTampil } from "@/lib/emas-cms-server";
import { gayaAksen, versiBaru, versiEtalase } from "@/lib/emas-cms";

const metadata: Metadata = {
  title: { absolute: "EMAS — Elektromedik: Manajemen Alat dan Servis", template: "%s · EMAS" },
  description: "KENALI. RAWAT. KENDALIKAN. Sistem informasi manajemen inventaris dan pemeliharaan peralatan elektromedik berbasis nilai EM (Permenkes 65/2016, WHO IMMIS 2025).",
  applicationName: "EMAS",
  // Manifest EMAS sendiri: tanpa ini domain EMAS memakai manifest STARS (nama STARS, pintasan SI-LOGGER/SI-TRACKING).
  manifest: "/emas.webmanifest",
  icons: { icon: "/emas.svg", apple: "/emas.svg" },
  appleWebApp: { capable: true, title: "EMAS" },
};

/** Nama & kepanjangan dari CMS (bila diisi) menggantikan judul tab bawaan. */
export async function generateMetadata(): Promise<Metadata> {
  const c = await bacaCms();
  if (!c.identitas.nama && !c.identitas.kepanjangan) return metadata;
  const nama = c.identitas.nama || "EMAS", kep = c.identitas.kepanjangan || "Elektromedik: Manajemen Alat dan Servis";
  return { ...metadata, title: { absolute: `${nama} — ${kep}`, template: `%s · ${nama}` }, applicationName: nama, appleWebApp: { capable: true, title: nama } };
}

export default async function ImmsLayout({ children }: { children: React.ReactNode }) {
  const c = await bacaCms(), { versi, dicoba } = await versiTampil();
  // data-versi: 1.0.0 sampai 5.0.0 (CMS Tampilan). data-baru menandai 2.0.0 ke atas; tanpa itu gaya lama berlaku utuh. data-etalase menandai 4.0.0 dan 5.0.0.
  return <div className="imms" data-versi={versi} data-baru={versiBaru(versi) ? "1" : undefined} data-etalase={versiEtalase(versi) ? "1" : undefined} style={gayaAksen(c.tampilan.aksen) as React.CSSProperties | undefined}><FaviconEmas /><PasangMaskot kode={c.tampilan.maskot} />{children}<NotifikasiEmas />
    {dicoba && <p className="emas-coba" role="status">Mencoba v.{versi}, hanya di perangkat ini. <a href="/api/imms/versi">Selesai</a></p>}</div>;
}
