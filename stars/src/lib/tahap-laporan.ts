/**
 * Tahap laporan kerusakan yang dilihat pelapor, masing-masing dengan waktunya.
 * Waktu hanya diambil dari catatan yang tersimpan (laporan, perintah kerja, jejak audit). Yang tidak tercatat dibiarkan kosong, tidak diperkirakan.
 */
export type Tahap = { nama: string; keadaan: "lewat" | "kini" | "nanti" | "gagal"; waktu: string | null; ket: string | null };
export type CatatanAudit = { waktu: Date; aksi: string; objek: string | null; detail: string | null };
type Laporan = {
  nomor: string; status: string; createdAt: Date;
  perintah: { nomor: string; status: string; createdAt: Date; tanggapanPada: Date | null; tanggalMulai: Date | null; tanggalSelesai: Date | null } | null;
};

/** Jejak audit yang mencatat perpindahan status laporan atau pembatalan perintah kerjanya. */
export const AKSI_TAHAP = ["permintaan.status", "perintah.ubah", "IMMS: keluhan ditolak", "IMMS: perintah kerja dibatalkan"];

const URUTAN = ["Baru", "Ditinjau", "Diproses", "Selesai"];
const NAMA = ["Terkirim", "Ditinjau", "Diproses", "Selesai"];

export function tahapLaporan(l: Laporan, audit: CatatanAudit[]): Tahap[] {
  const wo = l.perintah, iso = (d: Date | null | undefined) => d?.toISOString() ?? null;
  // Nomor laporan yang dihapus bisa terpakai lagi, jadi jejak sebelum laporan ini dibuat bukan miliknya.
  const milik = audit.filter((a) => a.waktu >= l.createdAt).sort((a, b) => a.waktu.getTime() - b.waktu.getTime());
  const status = (s: string) => milik.filter((a) => a.aksi === "permintaan.status" && a.objek === l.nomor && a.detail === `status ${s}`).map((a) => a.waktu);
  const awal = (...d: (Date | null | undefined)[]) => d.filter((x): x is Date => !!x && x >= l.createdAt).sort((a, b) => a.getTime() - b.getTime())[0];

  const ditinjau = awal(status("Ditinjau")[0], wo?.tanggapanPada, wo?.createdAt); // petugas menerima laporan = perintah kerja dibuka
  const diproses = wo?.tanggalMulai ?? status("Diproses")[0];
  const selesai = wo?.tanggalSelesai ?? status("Selesai").at(-1);
  const tahap = (nama: string, d: Date | null | undefined, keadaan: Tahap["keadaan"]): Tahap => ({ nama, keadaan, waktu: keadaan === "nanti" ? null : iso(d), ket: d || keadaan === "nanti" ? null : "tidak tercatat" });

  const batal = l.status !== "Selesai" && l.status !== "Ditolak" && wo?.status === "Batal";
  if (l.status === "Ditolak" || batal) {
    const akhir = batal
      ? milik.filter((a) => a.objek === wo!.nomor && (a.aksi === "IMMS: perintah kerja dibatalkan" || (a.aksi === "perintah.ubah" && a.detail === "status Batal"))).at(-1)?.waktu
      : [...status("Ditolak"), ...milik.filter((a) => a.aksi === "IMMS: keluhan ditolak" && a.objek === l.nomor).map((a) => a.waktu)].sort((a, b) => a.getTime() - b.getTime()).at(-1);
    return [
      tahap(NAMA[0], l.createdAt, "lewat"),
      ...(ditinjau ? [tahap(NAMA[1], ditinjau, "lewat")] : []),
      ...(diproses ? [tahap(NAMA[2], diproses, "lewat")] : []),
      tahap(batal ? "Dibatalkan" : "Ditolak", akhir, "gagal"),
    ];
  }

  // Perintah kerja sudah dibuka tetapi belum dikerjakan: laporan baru sampai Ditinjau, bilah Diproses belum terisi.
  const belumMulai = l.status === "Diproses" && !diproses && wo?.status === "Terbuka";
  const kini = belumMulai ? 1 : Math.max(0, URUTAN.indexOf(l.status), wo?.status === "Dikerjakan" ? 2 : 0);
  return NAMA.map((nama, i) => {
    const t = tahap(nama, [l.createdAt, ditinjau, diproses, selesai][i], i < kini ? "lewat" : i === kini ? "kini" : "nanti");
    return belumMulai && i === 2 ? { ...t, ket: "belum dimulai" } : t;
  });
}
