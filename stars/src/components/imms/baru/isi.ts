/** Isi tetap Beranda versi 2.0.0 ke atas: bagian alat, adegan gulir, dan gambar. Angka nyata datang dari server, bukan dari sini. */
export type Pose = { yaw: number; pitch: number; z: number; urai?: number; fx?: number; fy?: number; fz?: number; dx?: number; dy?: number; tembus?: number; buka?: number; kawan?: number };

export const BAGIAN: { n: string; t: string; p: Pose }[] = [
  { n: "Stiker QR", t: "Pindai dengan HP. Halaman alat terbuka, siap lapor.", p: { yaw: 0.3, pitch: 0.12, z: 3.8, fx: -91, fy: -106, fz: 38 } },
  { n: "Stiker kalibrasi", t: "Hijau berarti laik pakai. Tanggal berikutnya ada di EMAS.", p: { yaw: -0.42, pitch: 0.1, z: 3.8, fx: -16.5, fy: 98, fz: 38 } },
  { n: "Nilai EM", t: "Fungsi, risiko, pemeliharaan, dan riwayat dijumlahkan. Nilai 12 ke atas masuk program.", p: { yaw: -0.36, pitch: 0.16, z: 1.16, urai: 0.75, tembus: 1 } },
  { n: "Suku cadang", t: "Pemakaian suku cadang tercatat di perintah kerja dan mengurangi stok.", p: { yaw: 0.42, pitch: 0.18, z: 1.4, urai: 0.95, tembus: 1, buka: 1, fx: 36, fy: 20, fz: -112 } },
  { n: "Riwayat", t: "Semua perbaikan alat ini, dari laporan sampai tanda tangan.", p: { yaw: 0.12, pitch: 0.04, z: 1.22, fx: 0, fy: -6, fz: 36 } },
];

/** [kemajuan gulir 0..1, pose alat] */
export const KUNCI_GULIR: [number, Pose][] = [
  [0, { yaw: 0.5, pitch: 0.16, z: 1 }], [0.16, { yaw: 0.02, pitch: 0.06, z: 1 }], [0.34, { yaw: -0.72, pitch: 0.28, z: 0.78, urai: 0.85 }], [0.48, { yaw: -0.8, pitch: 0.28, z: 0.76, urai: 0.95 }],
  [0.6, { yaw: -0.32, pitch: 0.14, z: 1.12, urai: 0.75, tembus: 1 }], [0.74, { yaw: -0.24, pitch: 0.12, z: 1.16, urai: 0.75, tembus: 1 }], [0.9, { yaw: 0.36, pitch: 0.14, z: 1 }], [1, { yaw: 0.46, pitch: 0.16, z: 1 }],
];
export const JENDELA_BABAK: [number, number][] = [[-1, 0.15], [0.24, 0.47], [0.56, 0.75], [0.84, 2]];
export const BABAK = [
  { j: "Dari luar, satu alat.", t: "Di EMAS, alat ini punya identitas, nilai, jadwal, dan riwayat." },
  { j: "Kenali tiap bagian.", t: "Merek, nomor seri, ruangan, sampai suku cadangnya. Satu stiker QR membuka semuanya." },
  { j: "Nilai EM di intinya.", t: "Fungsi 7, risiko 3, pemeliharaan 3, riwayat 2. Jumlahnya 15. Nilai 12 ke atas masuk program." },
  { j: "Riwayat mengubah jadwal.", t: "Dulu nilainya 13, inspeksi setahun sekali. Setelah beberapa kali rusak jadi 15, inspeksi setahun dua kali." },
];

/** Contoh perhitungan pada kartu sorotan (bukan data rumah sakit). */
export const CONTOH_EM: [string, number, boolean?][] = [["Timbangan", 8], ["Suction", 11], ["Monitor", 13], ["Monitor, setelah sering rusak", 15, true], ["Ventilator", 19]];
export const JADWAL_CONTOH = [1, 7, 14, 20, 27, 33, 39, 46], LEWAT_CONTOH = 28;
export const TTD: [string, string][] = [
  ["Pelapor", "M6 28C16 4 22 6 20 24s8 6 14-6 8 2 6 10 10 2 16-6 6 8 26-2"],
  ["Teknisi", "M8 20c10-14 18-10 10 4s6 10 16-8 12-4 8 6 12 6 20-6 8 6 18 2"],
  ["Ruangan", "M8 30 22 8l8 22M14 22h13M38 28c4-20 14-20 12-8s-6 14 4 6 12-8 26-4"],
];

/** Rincian tiap bagian alat di "Lihat lebih dekat" (5.0.0), urutannya mengikuti BAGIAN. Rentang nilai mengikuti risiko-who.ts. */
export const RINCI_BAGIAN: [string, string][][] = [
  [["Isi", "Identitas, kalibrasi, riwayat"], ["Siapa", "Semua orang, tanpa akun"], ["Lanjut", "Langsung lapor dari halaman itu"]],
  [["Hijau", "Laik pakai"], ["Tersimpan", "Sertifikat dan tanggal berikutnya"], ["Terlihat", "Yang dekat dan yang lewat tanggal"]],
  [["12 sampai 14", "Inspeksi setahun sekali"], ["15 sampai 18", "Setahun dua kali"], ["19 ke atas", "Setahun tiga kali"]],
  [["Dicatat", "Di perintah kerja"], ["Stok", "Berkurang saat dipakai"], ["Menipis", "Ditandai merah"]],
  [["Dihitung", "Kerusakan 30 bulan terakhir"], ["Tidak pernah", "Nilai EM turun 2"], ["Lebih dari 5 kali", "Nilai EM naik 2"]],
];

/** Skor awal contoh pada hitungan nilai EM (5.0.0), bukan data rumah sakit. rusak = jumlah kerusakan dalam 30 bulan. */
export type SkorSimulasi = { nama: string; gambar: NamaGambar; f: number; a: number; m: number; rusak: number };
export const SIMULASI_AWAL: SkorSimulasi[] = [
  { nama: "Timbangan", gambar: "timbangan", f: 6, a: 2, m: 2, rusak: 0 }, { nama: "Suction", gambar: "suction", f: 8, a: 3, m: 2, rusak: 0 },
  { nama: "Monitor", gambar: "monitor", f: 7, a: 3, m: 3, rusak: 2 }, { nama: "Ventilator", gambar: "ventilator", f: 10, a: 5, m: 4, rusak: 2 },
];
export const KALENDER_CONTOH: { bulan: string; s?: "selesai" | "lewat" | "dekat"; status: string; alat: string; ket: string }[] = ([
  ["Januari", "Monitor pasien", "Laik pakai. Sertifikat tersimpan."], ["Februari", "Infusion pump", "Laik pakai. Sertifikat tersimpan."], ["Maret", "Defibrilator", "Laik pakai. Sertifikat tersimpan."], ["April", "Timbangan bayi", "Laik pakai setelah disetel ulang."],
  ["Mei", "Suction", "Laik pakai. Sertifikat tersimpan."], ["Juni", "Ventilator", "Laik pakai. Sertifikat tersimpan."], ["Juli", "EKG", "Lewat tanggal. Perlu dijadwalkan lagi."], ["Agustus", "Tensimeter", "Sudah dekat. Siapkan alat dan ruangannya."],
  ["September", "Syringe pump", "Sudah dekat. Siapkan alat dan ruangannya."], ["Oktober", "Nebulizer", "Terjadwal."], ["November", "Inkubator", "Terjadwal."], ["Desember", "Lampu operasi", "Terjadwal."],
] as const).map(([bulan, alat, ket], i) => ({ bulan, alat, ket, s: i < 6 ? "selesai" : i === 6 ? "lewat" : i < 9 ? "dekat" : undefined, status: i < 6 ? "Selesai" : i === 6 ? "Lewat" : i < 9 ? "Dekat" : "Terjadwal" }));

/** "KENALI. RAWAT. KENDALIKAN." → "Kenali. Rawat. Kendalikan." Teks yang sudah berhuruf kecil dibiarkan. */
export function judulTenang(t: string) {
  if (t !== t.toUpperCase()) return t;
  return t.toLowerCase().replace(/(^|[.!?]\s+)(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
}

/** Gambar milik versi 4.0.0 (gambar-alat.tsx) dan pasangannya untuk tiap halaman menu. */
export type NamaGambar = "monitor" | "infus" | "ventilator" | "defibrilator" | "timbangan" | "suction" | "stiker" | "hp" | "lacak" | "kalibrasi" | "suku" | "laporan" | "jadwal" | "nilai" | "buku" | "ruangan" | "periksa" | "kerja" | "tanda" | "ajar" | "sinkron" | "atur" | "orang";
export const MENU_GAMBAR: Record<string, NamaGambar> = {
  "/imms/inventaris": "monitor", "/imms/data-alat": "infus", "/imms/nomenklatur": "buku", "/imms/nilai-em": "nilai", "/imms/kalibrasi": "kalibrasi", "/imms/kir": "ruangan", "/imms/penghapusan": "suku",
  "/imms/jadwal": "jadwal", "/imms/terencana": "periksa", "/imms/inspeksi": "ventilator", "/imms/promotif": "ajar",
  "/imms/keluhan": "hp", "/imms/penilaian": "periksa", "/imms/permintaan-alat": "defibrilator", "/imms/perbaikan": "kerja", "/imms/persetujuan": "tanda",
  "/imms/suku-cadang": "suku", "/imms/laporan": "laporan", "/imms/daftar-pustaka": "buku", "/imms/audit": "lacak", "/imms/sinkron": "sinkron", "/imms/lapor": "hp", "/imms/riwayat": "lacak", "/imms/presentasi": "ajar", "/imms/dosen": "ajar", "/imms/kuesioner": "nilai",
  "/imms/cms/tampilan": "atur", "/imms/cms/pengguna": "orang", "/imms/cms/inventaris": "monitor", "/imms/cms/pemeliharaan": "jadwal", "/imms/cms/perbaikan": "kerja", "/imms/cms/logistik": "suku", "/imms/cms/laporan": "laporan",
};
