import { atau, type MenuCms } from "./emas-cms";

/** Tombol tengah: membuka pemindai kamera, bukan pindah halaman. */
export const PINDAI = "pindai";
export type ItemBilah = { href: string; label: string };

const BAWAAN: ItemBilah[] = [
  { href: "/imms", label: "Beranda" },
  { href: "/imms/inventaris", label: "Inventaris" },
  { href: PINDAI, label: "Pindai QR" },
  { href: "/imms/notifikasi", label: "Notifikasi" },
  { href: "/imms/akun", label: "Akun Saya" },
];

/** Isi bilah menu: nama dan sembunyi dari CMS Tampilan, dikurangi menu yang dimatikan untuk peran pengguna. Pindai ikut hilang bila Inventaris dimatikan untuk peran itu. */
export function susunBilah(menu?: Record<string, MenuCms>, mati: string[] = []): ItemBilah[] {
  return BAWAAN
    .filter(({ href }) => !menu?.[href]?.sembunyi && !mati.includes(href === PINDAI ? "/imms/inventaris" : href))
    .map((i) => ({ ...i, label: atau(menu?.[i.href]?.label, i.label) }));
}

/** n = jumlah tombol, tengah = letak tombol Pindai, kini = letak halaman yang sedang dibuka (-1 = tidak ada). */
export function posisiBilah(isi: ItemBilah[], path: string) {
  return {
    n: isi.length,
    tengah: isi.findIndex((i) => i.href === PINDAI),
    kini: isi.findIndex(({ href }) => (href === "/imms" ? path === href : path === href || path.startsWith(`${href}/`))),
  };
}
