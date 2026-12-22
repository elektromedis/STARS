import type { Metadata } from "next";
import "./imms.css";
import "@/components/imms/emas-cms.css";
import { FaviconEmas } from "@/components/imms/favicon-emas";
import { bacaCms } from "@/lib/emas-cms-server";
import { gayaAksen } from "@/lib/emas-cms";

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
  const c = await bacaCms();
  return <div className="imms" style={gayaAksen(c.tampilan.aksen) as React.CSSProperties | undefined}><FaviconEmas />{children}</div>;
}
