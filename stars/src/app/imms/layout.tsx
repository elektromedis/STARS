import type { Metadata } from "next";
import "./imms.css";
import { FaviconEmas } from "@/components/imms/favicon-emas";

export const metadata: Metadata = {
  title: { absolute: "EMAS — Elektromedik: Manajemen Alat dan Servis", template: "%s · EMAS" },
  description: "KENALI. RAWAT. KENDALIKAN. Sistem informasi manajemen inventaris dan pemeliharaan peralatan elektromedik berbasis nilai EM (Permenkes 65/2016, WHO IMMIS 2025).",
  applicationName: "EMAS",
  // Manifest EMAS sendiri: tanpa ini domain EMAS memakai manifest STARS (nama STARS, pintasan SI-LOGGER/SI-TRACKING).
  manifest: "/emas.webmanifest",
  icons: { icon: "/emas.svg", apple: "/emas.svg" },
  appleWebApp: { capable: true, title: "EMAS" },
};

export default function ImmsLayout({ children }: { children: React.ReactNode }) {
  return <div className="imms"><FaviconEmas />{children}</div>;
}
