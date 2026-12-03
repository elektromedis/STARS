import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { SKRIP_TAMPILAN } from "@/lib/tampilan-skrip";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: { default: "STARS — Sistem Terintegrasi Alat Kesehatan Rumah Sakit", template: "%s | STARS" },
  description: "Sistem Terintegrasi Alat Kesehatan Rumah Sakit - RSUD Cipayung: perencanaan-pengadaan dan pemeliharaan alat kesehatan.",
  applicationName: "STARS",
  appleWebApp: { capable: true, title: "STARS", statusBarStyle: "default" },
  // Ikon tab ditulis eksplisit: bila `icons` diisi, Next.js tidak lagi memasang app/icon.png otomatis (ikon tab sempat hilang).
  icons: {
    icon: [{ url: "/icon.png?v=3", type: "image/png", sizes: "128x128" }, { url: "/favicon.ico?v=3", sizes: "any" }],
    shortcut: "/favicon.ico?v=3",
    apple: "/apple-touch-icon.png?v=2",
  },
  formatDetection: { telephone: false },
};

/** viewport-fit=cover: menu bawah & layar Scan QR memakai area aman (safe-area) ponsel berponi. */
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#0b2545" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={inter.variable} data-latar="1" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: SKRIP_TAMPILAN }} /></head>
      <body className="font-sans">
        <div className="langit" aria-hidden>
          <div className="adegan biru" /><div className="adegan ungu" /><div className="adegan emas" /><div className="adegan rasi" /><div className="adegan perak" />
        </div>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
