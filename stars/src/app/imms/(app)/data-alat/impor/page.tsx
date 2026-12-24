import Link from "next/link";
import { sesiImms } from "@/lib/imms-sesi";
import { bolehAksi } from "@/lib/role";
import { ImporAlatForm } from "@/components/admin/impor-alat-form";

export const metadata = { title: "Impor Data Alat" };

/** Impor inventaris dari Excel/CSV di dalam EMAS (naskah F01). Pemeriksaan & penyimpanannya sama dengan impor STARS. */
export default async function ImporAlatEmas() {
  const s = await sesiImms("Operator");
  const boleh = s.user.peran !== "Dosen" && process.env.STARS_MODE !== "internet" && (await bolehAksi(s.user.id, "impor"));
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2"><Link href="/imms/data-alat" className="tautan text-[13px]">‹ Kelola Data Alat</Link></div>
      <p className="redup text-[13px]">Unggah daftar aset hasil ekspor SIMAK atau TRILUX (.xlsx, .xls, .csv), periksa, lalu simpan. Nomor seri ganda ditandai sebelum disimpan. Kolom “Kode SIMAK” ikut dibaca. Setelah tersimpan, label QR dapat dicetak per ruangan di <Link className="tautan" href="/imms/kir">Kartu Inventaris Ruangan</Link>.</p>
      {!boleh && <div className="kaca panel text-[13px]" role="note">Peran Anda hanya dapat memeriksa berkas, tidak menyimpannya.</div>}
      <div className="form-alat-emas"><ImporAlatForm bolehSimpan={boleh} keDaftar="/imms/inventaris" /></div>
    </div>
  );
}
