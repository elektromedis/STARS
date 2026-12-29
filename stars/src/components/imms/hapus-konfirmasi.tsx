"use client";
import { FormAksi } from "./form-aksi";
import type { HasilAksi } from "@/lib/aksi-ramah";

/** Tombol hapus EMAS dengan konfirmasi browser; aksi server dikirim lewat prop. */
export function HapusKonfirmasi({ aksi, id, pesan, label = "Hapus" }: { aksi: (f: FormData) => Promise<HasilAksi>; id: number; pesan: string; label?: string }) {
  return (
    <FormAksi aksi={aksi} konfirmasi={pesan} sukses="Terhapus." className="inline">
      <input type="hidden" name="id" value={id} />
      <button className="kapsul bahaya !py-1 text-[12px]" title="Hapus laporan yang salah input / tidak jadi">{label}</button>
    </FormAksi>
  );
}
