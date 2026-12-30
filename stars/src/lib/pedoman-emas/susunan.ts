/** Urutan isi dokumen unduhan, dipakai sama oleh PDF dan Word. */
import { babUntuk, NASKAH_RESMI, nomorVersi, RIWAYAT, TANGGAL, tanggalPanjang, VERSI } from "./isi";

export type Blok = { jenis: "sampul" | "keterangan" | "bab" | "sub" | "teks" | "nomor" | "poin"; teks: string; no?: number };

export function susunan(masuk: boolean): Blok[] {
  const h: Blok[] = [], poin = (xs: string[]) => xs.forEach((teks) => h.push({ jenis: "poin", teks }));
  h.push(
    { jenis: "sampul", teks: "Pedoman pengguna EMAS" },
    { jenis: "keterangan", teks: "Elektromedik: Manajemen Alat dan Servis. RSUD Cipayung." },
    { jenis: "keterangan", teks: `Versi ${VERSI}, ${TANGGAL}. Versi terbaru selalu ada di EMAS, menu Bantuan.` },
    { jenis: "keterangan", teks: NASKAH_RESMI.pesan },
  );
  if (!masuk) h.push({ jenis: "keterangan", teks: "Ini bagian untuk umum. Masuk ke EMAS untuk mengunduh pedoman lengkap." });
  babUntuk(masuk).forEach((b, i) => {
    h.push({ jenis: "bab", teks: `${i + 1}. ${b.judul}` }, { jenis: "keterangan", teks: `Menu: ${b.menu}` }, { jenis: "keterangan", teks: `Untuk: ${b.siapa}` }, { jenis: "teks", teks: b.isi });
    for (const l of b.langkah) {
      if (l.judul) h.push({ jenis: "sub", teks: l.judul });
      if (l.poin || l.butir.length === 1) poin(l.butir); else l.butir.forEach((teks, k) => h.push({ jenis: "nomor", teks, no: k + 1 }));
    }
    if (b.catatan?.length) { h.push({ jenis: "sub", teks: "Catatan" }); poin(b.catatan); }
  });
  h.push({ jenis: "bab", teks: "Riwayat perubahan" });
  RIWAYAT.forEach((r, i) => { h.push({ jenis: "sub", teks: `Versi ${nomorVersi(i)}, ${tanggalPanjang(r.tanggal)}` }); poin(r.ubah); });
  if (masuk) { h.push({ jenis: "bab", teks: `Beda dengan naskah ${NASKAH_RESMI.tanggal}` }); poin(NASKAH_RESMI.beda); }
  return h;
}
