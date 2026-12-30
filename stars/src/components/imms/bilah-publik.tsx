import type { MenuCms } from "@/lib/emas-cms";
import { BilahEmas } from "./bilah";
import { PindaiKamera } from "./pindai-kamera";

/** Bilah menu di halaman Lapor dan Lacak untuk yang sudah masuk akun, beserta pemindai yang dibuka tombol Pindai QR (tombol pemindainya sendiri tidak ditampilkan di sini). */
export function BilahHalamanPublik({ menu, mati }: { menu?: Record<string, MenuCms>; mati?: string[] }) {
  return <><BilahEmas menu={menu} mati={mati} /><div className="eb-pindai-tempat"><PindaiKamera /></div></>;
}
