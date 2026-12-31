import { NextResponse } from "next/server";
import { sesiBacaEmas } from "@/lib/sesi";
import { tolakEkspor } from "@/lib/role";
import { keXlsx } from "@/lib/export";
import { daftarPenghapusan } from "@/lib/penghapusan";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** GET /api/imms/penghapusan — daftar usulan penghapusan alat (XLSX) untuk pengelola aset (Operator+). */
export async function GET() {
  const { tolak } = await sesiBacaEmas("Operator");
  if (tolak) return tolak;
  const larang = await tolakEkspor();
  if (larang) return larang;
  const tgl = (d: Date) => new Date(d.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
  const buf = keXlsx([{ nama: "Usulan penghapusan", baris: (await daftarPenghapusan()).map((h, i) => ({
    No: i + 1, "Nomor usulan": h.nomor, Tanggal: tgl(h.createdAt), Status: h.status, "Kode inventaris": h.alat?.kode ?? "", "Kode barang SIMAK": h.alat?.kodeSimak ?? "", "No urut aset": h.alat?.noUrutAset ?? "",
    "Nama alat": h.alat?.nama ?? "", Merek: h.alat?.merek ?? "", Tipe: h.alat?.model ?? "", "Nomor seri": h.alat?.nomorSeri ?? "", "Tahun perolehan": h.alat?.tahunPerolehan ?? h.alat?.tahunPembelian ?? "", "Harga perolehan (Rp)": h.alat?.hargaPerolehan ?? "",
    "Unit kerja": h.alat?.unitKerja.nama ?? "", Ruangan: h.alat?.ruangan?.nama ?? "", Kepemilikan: h.alat?.statusKepemilikan ?? "", Kondisi: h.alat?.kondisi ?? "", Alasan: h.alasan, Tujuan: h.tujuan, Keterangan: h.keterangan ?? "", Pengusul: h.pengusul,
  })) }]);
  return new NextResponse(new Uint8Array(buf), { headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="EMAS_usulan_penghapusan_${tgl(new Date())}.xlsx"`, "Cache-Control": "no-store" } });
}
