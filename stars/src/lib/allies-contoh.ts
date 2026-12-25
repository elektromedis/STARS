/**
 * ALLIES mode uji: data karangan, tidak ada kaitannya dengan alat, orang, atau laporan RSUD Cipayung.
 * Berkas ini sengaja tidak mengimpor prisma: fungsi di mode uji tidak punya jalan ke data asli.
 */
import type { HasilBaca, Baris } from "./allies-data";
import { JENIS_DRAF, type DrafTampil, type IsianDraf, type KodeDraf } from "./allies-draf-jenis";
import type { BahanDraf, FungsiBaca } from "./allies-niat";

type AlatContoh = { kode: string; nama: string; unit: string; kondisi: string; em: number; kalibrasi: string; jadwal: string; mendesak?: boolean };
export const ALAT_CONTOH: AlatContoh[] = [
  { kode: "CONTOH-A1", nama: "Infusion Pump Merek Satu", unit: "Ruang Satu Contoh", kondisi: "Baik", em: 17, kalibrasi: "Berlaku, 200 hari lagi", jadwal: "Inspeksi 12 hari lagi" },
  { kode: "CONTOH-A2", nama: "Infusion Pump Merek Satu", unit: "Ruang Dua Contoh", kondisi: "Rusak Ringan", em: 17, kalibrasi: "Kedaluwarsa 14 hari", jadwal: "Inspeksi terlambat 3 hari", mendesak: true },
  { kode: "CONTOH-B1", nama: "Patient Monitor Merek Dua", unit: "Ruang Dua Contoh", kondisi: "Baik", em: 19, kalibrasi: "21 hari lagi", jadwal: "Pemeliharaan terencana 5 hari lagi", mendesak: true },
  { kode: "CONTOH-C1", nama: "Ventilator Merek Tiga", unit: "Ruang Satu Contoh", kondisi: "Baik", em: 20, kalibrasi: "Berlaku, 90 hari lagi", jadwal: "Inspeksi 30 hari lagi" },
  { kode: "CONTOH-D1", nama: "Tensimeter Merek Empat", unit: "Poli Contoh", kondisi: "Rusak Berat", em: 11, kalibrasi: "Tidak laik", jadwal: "Tidak dijadwalkan", mendesak: true },
];
const LAPORAN = [{ nomor: "LAPORAN-CONTOH-1", alat: "CONTOH-A2", status: "Baru", prioritas: "Tinggi" }, { nomor: "LAPORAN-CONTOH-2", alat: "CONTOH-D1", status: "Ditinjau", prioritas: "Normal" }];
const STOK = [{ nama: "Baterai contoh", stok: 2, minimum: 5 }, { nama: "Selang contoh", stok: 12, minimum: 4 }];

const barisAlat = (a: AlatContoh): Baris => ({ teks: a.nama, sub: `${a.kode} · ${a.unit} · ${a.kondisi}`, nada: a.kondisi === "Baik" ? undefined : "awas" });
const cari = (q: string) => {
  const k = q.toLowerCase().match(/[a-z0-9-]{2,}/g) ?? [];
  return k.length ? ALAT_CONTOH.filter((a) => k.every((x) => `${a.kode} ${a.nama} ${a.unit}`.toLowerCase().includes(x))) : [];
};
export function bacaContoh(fungsi: FungsiBaca, input: Record<string, unknown>): HasilBaca {
  const s = (n: string) => String(input[n] ?? ""), h = (judul: string, baris: Baris[]): HasilBaca => ({ judul: `${judul} (data contoh)`, total: baris.length, baris });
  switch (fungsi) {
    case "ringkasan": return h("Ringkasan", [{ teks: `${ALAT_CONTOH.length} alat, 2 rusak` }, { teks: `${LAPORAN.length} laporan belum selesai` }, { teks: "1 jadwal terlambat" }, { teks: "3 alat perlu tindakan kalibrasi" }]);
    case "cari_alat": { const c = cari(s("kata")); return h(`${c.length} alat cocok`, c.map(barisAlat)); }
    case "detail_alat": { const c = cari(s("kode")); return c.length === 1 ? h(c[0].nama, [barisAlat(c[0]), { teks: `Nilai EM ${c[0].em}` }, { teks: `Kalibrasi: ${c[0].kalibrasi}` }, { teks: c[0].jadwal }]) : h(c.length ? `Ada ${c.length} alat yang cocok` : "Alat tidak ditemukan", c.map(barisAlat)); }
    case "jadwal": return h("Jadwal", ALAT_CONTOH.map((a) => ({ teks: `${a.jadwal} · ${a.nama}`, sub: `${a.kode} · ${a.unit}`, nada: a.jadwal.includes("terlambat") ? "bahaya" : undefined })));
    case "laporan": return h(`${LAPORAN.length} laporan belum selesai`, LAPORAN.map((l) => ({ teks: `${l.nomor} · ${l.alat}`, sub: `${l.status} · ${l.prioritas}` })));
    case "kalibrasi": return h("Perlu tindakan kalibrasi", ALAT_CONTOH.filter((a) => a.mendesak).map((a) => ({ teks: a.nama, sub: `${a.kode} · ${a.kalibrasi}`, nada: "awas" })));
    case "nilai_em": return h("Nilai EM", [...ALAT_CONTOH].sort((p, q) => q.em - p.em).map((a) => ({ teks: `EM ${a.em} · ${a.nama}`, sub: a.kode })));
    case "stok": return h("Suku cadang", STOK.filter((b) => s("menipis") !== "ya" || b.stok <= b.minimum).map((b) => ({ teks: `${b.nama}: ${b.stok} pcs`, sub: `minimum ${b.minimum}` })));
    case "tugas_saya": return h("Tidak ada perintah kerja terbuka", []);
  }
}

/** Draf contoh: hanya tampilan, id 0, tidak tersimpan dan tidak bisa disetujui. */
export function drafContoh(aksi: KodeDraf, b: BahanDraf): { draf: DrafTampil } | { error: string } {
  const { judul, tombol, akibat } = JENIS_DRAF[aksi], isian: IsianDraf[] = [];
  if (["lapor", "inspeksi", "penghapusan", "jadwal"].includes(aksi)) {
    const c = cari(b.alat ?? "");
    if (!c.length) return { error: "Alat contoh tidak ditemukan. Coba CONTOH-A2." };
    isian.push({ nama: "alat", label: "Alat", tipe: "pilih", nilai: c.length === 1 ? c[0].kode : "", pilihan: c.map((a) => ({ nilai: a.kode, label: `${a.nama} (${a.kode} · ${a.unit})` })) });
  } else if (aksi !== "permintaan") isian.push({ nama: "laporan", label: "Laporan", tipe: "teks", nilai: b.nomor ?? "" });
  for (const [nama, label, v] of [["keluhan", "Keluhan", b.keluhan], ["prioritas", "Prioritas", b.prioritas], ["alasan", "Alasan", b.alasan], ["tujuan", "Tujuan", b.tujuan], ["namaAlat", "Alat yang diminta", b.nama_alat], ["jumlah", "Jumlah", b.jumlah], ["uraian", "Keperluan", b.uraian], ["isi", "Pesan", b.isi]] as const) if (v) isian.push({ nama, label, tipe: "teks", nilai: v });
  return { draf: { id: 0, aksi, judul, tombol, akibat, isian, contoh: true } };
}
