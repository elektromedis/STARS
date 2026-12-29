"use client";

import Link from "next/link";
import { useBahasa } from "@/lib/bahasa";

/** Baris paling bawah di semua halaman EMAS: pengelola serta tautan Privasi dan Syarat. */
export function KakiHakCipta() {
  const { t } = useBahasa();
  return (
    <div className="emas-hakcipta">
      <span>{t("EMAS dikelola Unit Elektromedik RSUD Cipayung", "EMAS is run by the Electromedical Unit, RSUD Cipayung")}</span>
      <span className="emas-hakcipta-tautan"><Link href="/imms/privasi">{t("Kebijakan Privasi", "Privacy Policy")}</Link><Link href="/imms/syarat">{t("Syarat & Ketentuan", "Terms & Conditions")}</Link></span>
    </div>
  );
}
