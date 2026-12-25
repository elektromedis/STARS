/** ALLIES: jenis draf aksi & bentuk tampilannya. Tanpa akses basis data (aman dipakai di komponen browser). */
export const KODE_DRAF = ["lapor", "terima", "jadwal", "inspeksi", "penghapusan", "permintaan", "pesan"] as const;
export type KodeDraf = (typeof KODE_DRAF)[number];

export type Pilihan = { nilai: string; label: string };
export type IsianDraf = { nama: string; label: string; tipe: "teks" | "panjang" | "pilih" | "angka"; nilai: string; pilihan?: Pilihan[]; wajib?: boolean; maks?: number };
/** contoh = draf mode uji: tidak tersimpan dan tidak bisa dijalankan. */
export type DrafTampil = { id: number; aksi: KodeDraf; judul: string; tombol: string; akibat: string; isian: IsianDraf[]; contoh?: boolean };

/** `menu` = halaman EMAS yang harus terbuka bagi pengguna; `tingkat`/`izin` sama dengan aksi EMAS yang dijalankan. */
export const JENIS_DRAF: Record<KodeDraf, { judul: string; tombol: string; akibat: string; menu: string; tingkat: "Viewer" | "Operator"; izin?: "buat" | "proses" }> = {
  lapor: { judul: "Laporan kerusakan", tombol: "Setuju, kirim laporan", akibat: "Laporan masuk ke teknisi atas nama Anda.", menu: "/imms/keluhan", tingkat: "Viewer" },
  terima: { judul: "Terima laporan", tombol: "Setuju, terima", akibat: "Perintah kerja dibuat atas nama Anda dan alat ditandai dalam perbaikan.", menu: "/imms/keluhan", tingkat: "Operator", izin: "proses" },
  jadwal: { judul: "Perintah kerja dari jadwal", tombol: "Setuju, buat", akibat: "Perintah kerja dibuat atas nama Anda.", menu: "/imms/jadwal", tingkat: "Operator", izin: "proses" },
  inspeksi: { judul: "Inspeksi alat", tombol: "Setuju, buat", akibat: "Perintah kerja inspeksi dibuat atas nama Anda.", menu: "/imms/inventaris", tingkat: "Operator", izin: "proses" },
  penghapusan: { judul: "Usulan penghapusan", tombol: "Setuju, ajukan", akibat: "Usulan diajukan. Alat belum dihapus; keputusan tetap di petugas berwenang.", menu: "/imms/penghapusan", tingkat: "Operator", izin: "buat" },
  permintaan: { judul: "Permintaan alat", tombol: "Setuju, kirim", akibat: "Permintaan dikirim atas nama Anda.", menu: "/imms/permintaan-alat", tingkat: "Viewer" },
  pesan: { judul: "Pesan di laporan", tombol: "Setuju, kirim pesan", akibat: "Pesan terlihat oleh pelapor dan teknisi.", menu: "/imms/keluhan", tingkat: "Viewer" },
};

/** Periksa isian yang dikirim browser terhadap draf yang tersimpan: kolom asing dibuang, pilihan harus yang ditawarkan. */
export function periksaIsian(simpan: IsianDraf[], kiriman: Record<string, unknown>): { nilai: Record<string, string> } | { error: string } {
  const nilai: Record<string, string> = {};
  for (const f of simpan) {
    const v = (typeof kiriman[f.nama] === "string" || typeof kiriman[f.nama] === "number" ? String(kiriman[f.nama]) : f.nilai).trim();
    if (!v) { if (f.wajib) return { error: `${f.label} wajib diisi.` }; nilai[f.nama] = ""; continue; }
    if (v.length > (f.maks ?? 200)) return { error: `${f.label} terlalu panjang.` };
    if (f.tipe === "pilih" && !f.pilihan?.some((p) => p.nilai === v)) return { error: `${f.label}: pilihan tidak dikenal.` };
    if (f.tipe === "angka" && !/^\d{1,4}$/.test(v)) return { error: `${f.label} harus angka.` };
    nilai[f.nama] = v;
  }
  return { nilai };
}
