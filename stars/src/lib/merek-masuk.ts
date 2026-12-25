import { bacaCms } from "./emas-cms-server";
import { atau, TEKS_BAWAAN, urlMedia } from "./emas-cms";

/** Nama, slogan, dan logo EMAS (dari CMS bila diisi) untuk halaman Masuk, Daftar, dan dokumennya. */
export async function merekMasuk() {
  const { identitas: i, tampilan } = await bacaCms();
  return { nama: atau(i.nama, TEKS_BAWAAN.nama), kepanjangan: atau(i.kepanjangan, TEKS_BAWAAN.kepanjangan), tagline: atau(i.tagline, TEKS_BAWAAN.tagline), instansi: atau(i.instansi, TEKS_BAWAAN.instansi), logo: tampilan.logo ? urlMedia(tampilan.logo) : "" };
}
