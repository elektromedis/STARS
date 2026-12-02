/**
 * Membuat fixture SINTETIS (bukan data asli RS) dengan struktur kolom sama seperti ekspor SIMGPS (pemetaan 2 Des 2026).
 * Jalankan ulang bila struktur berubah: npx tsx tests/fixtures/simgps/buat-fixture.ts
 */
import * as XLSX from "xlsx";
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const D = join(process.cwd(), "tests/fixtures/simgps");
const tulis = (nama: string, sheet: Record<string, unknown[][]>) => {
  const wb = XLSX.utils.book_new();
  for (const [n, aoa] of Object.entries(sheet)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), n);
  writeFileSync(join(D, nama), XLSX.write(wb, { type: "buffer", bookType: "xlsx" }));
};

const JUDUL_INV = ["ID", "No Label", "Barcode", "Nama Alat", "Nomenclature ID", "Merk", "Tipe", "Serial Number", "Ruangan", "Gedung", "Lantai", "Tanggal Kalibrasi", "Tanggal Expired Kalibrasi", "Hasil Kalibrasi", "Tanggal Kejadian", "Kondisi", "Keterangan", "Created At", "Jenis", "Status Data Kemampuan"];
const inv = [
  // 101: barcode berspasi = kode STARS "UJI-SG-001" ternormalisasi? → dibuat "UJISG001" di DB uji
  [101, "L-01", "UJI SG 001", "Syringe Pump Sintetis", "N-1", "MerkA", "SP-1", "SN-A-001", "ICU", "Gedung A", "3", "2025-03-10", "2026-03-10", "Laik Pakai", null, "Baik", "fixture", "2024-01-02", "Medis", "Ada"],
  // 102: cocok lewat nomor seri + merk
  [102, "L-02", "0999 00000002", "Patient Monitor Sintetis", null, "MerkB", "PM-2", "SN-B-002", "PERINA LEVEL I LT 2", "Gedung A", "2", 45000, "Dec 23, 2026", "Laik", null, "Rusak Ringan", null, null, "Medis", null],
  // 103: tidak cocok → antrean review
  [103, "L-03", "0999 00000003", "Suction Pump Sintetis", null, "MerkC", "SC-3", "SN-C-003", "Ruang Baru Sintetis LT 9", null, null, null, null, null, null, "Baik", null, null, "Medis", null],
  // 104: barcode sama dua kali di STARS? (tidak) — ruangan ambigu Ponek → UNMAPPED
  [104, "L-04", "0999 00000004", "Infant Warmer Sintetis", null, "MerkD", "IW-4", "", "Ponek", null, null, null, null, null, null, "Kondisi Aneh", null, null, "Medis", null],
];
tulis("inventory.xlsx", { Sheet1: [JUDUL_INV, ...inv] });
tulis("riwayat-kalibrasi.xlsx", { Sheet1: [JUDUL_INV, ...inv] });

const JUDUL_REKAP = ["No", "Nama Alat", "Barcode", "No Seri", "Merk", "Tipe / Model", "Ruangan", "Gedung", "Lantai", "Tahun Pembelian", "Harga", "Sumber Dana", "Kepemilikan", "Risk Level", "Kode ASPAK", "Kalibrasi Terakhir", "Hasil Kalibrasi", "Tanggal Input"];
tulis("rekap.xlsx", {
  Aset: [JUDUL_REKAP, [1, "Syringe Pump Sintetis", "UJI SG 001", "SN-A-001", "MerkA", "SP-1", "ICU", "A", "3", 2021, 15000000, "APBD", "RS", "Tinggi", "20902005", "2025-03-10", "Laik", "2024-01-02"]],
  Tambahan: [JUDUL_REKAP, [1, "Patient Monitor Sintetis", "0999 00000002", "SN-B-002", "MerkB", "PM-2", "PERINA", "A", "2", 2022, "Rp 25.000.000", "BLUD", "RS", "Sedang", null, null, null, null]],
});

tulis("calibration-raw.xlsx", { Sheet1: [
  ["id", "cal_date", "label", "calibration_status", "vendor", "certificate", "report", "result", "activity_id", "inventory_id", "created_at", "updated_at", "labellama", "no_igps", "kode_alat", "nik", "petugas_alat", "barcode", "gedung"],
  [9001, "2025-03-10", "L-01", "done", "Lab Kalibrasi Sintetis", "CERT-1", null, "Laik Pakai", 1, 101, "2025-03-10", "2025-03-11", null, null, null, null, "Petugas X", "UJI SG 001", "A"],
  [9002, "2024-03-01", "L-01", "done", "Lab Kalibrasi Sintetis", "CERT-0", null, "Tidak Laik", 1, 101, null, null, null, null, null, null, null, "UJI SG 001", "A"],
  [9003, "2025-12-23", "L-03", "done", "Lab Lain", "CERT-3", null, "Laik", 1, 103, null, null, null, null, null, null, null, "0999 00000003", null],
] });

tulis("schedule.xlsx", { Sheet1: [
  ["No", "Nama Alat", "Tipe Penjadwalan", "Merk", "Tipe", "Nomor Serial", "Barcode", "Ruangan", "Gedung", "Tanggal Perencanaan", "Status"],
  [1, "Syringe Pump Sintetis", "Kalibrasi", "MerkA", "SP-1", "SN-A-001", "UJI SG 001", "ICU", "A", "2026-03-01", "Terjadwal"],
  [2, "Patient Monitor Sintetis", "Pemeliharaan", "MerkB", "PM-2", "SN-B-002", "0999 00000002", "PERINA", "A", 46100, "Terjadwal"],
] });

const tabelKerja = (id: string) => `<table id="${id}" class="table"><thead><tr><th>Id</th><th>Nama Alat</th><th>No Label</th><th>Nomor Seri</th><th>Ruangan</th><th>Gedung</th><th>Tanggal Pengerjaan</th><th>Petugas</th><th>Status</th><th>Deskripsi</th><th>Action</th><th>barcode</th><th>merk</th><th>model</th><th>result</th></tr></thead><tbody>
<tr><td>5001</td><td>Syringe Pump Sintetis</td><td>L-01</td><td>SN-A-001</td><td>ICU</td><td>A</td><td>2025-06-01</td><td>Teknisi A</td><td>Selesai</td><td>Bersihkan unit<br>Cek alarm oklusi</td><td><a href="/x">Detail</a></td><td>UJI SG 001</td><td>MerkA</td><td>SP-1</td><td>Laik</td></tr>
<tr><td>5002</td><td>Patient Monitor Sintetis</td><td>L-02</td><td>SN-B-002</td><td>PERINA</td><td>A</td><td>2025-07-02</td><td>Teknisi B</td><td>Pending</td><td>Menunggu jadwal</td><td></td><td>0999 00000002</td><td>MerkB</td><td>PM-2</td><td></td></tr>
</tbody></table>`;
writeFileSync(join(D, "maintenance.html"), `<!doctype html><html><body><h1>Maintenance</h1>${tabelKerja("maintenance")}</body></html>`);
writeFileSync(join(D, "inspection.html"), `<!doctype html><html><body>${tabelKerja("inspection")}</body></html>`);
writeFileSync(join(D, "complain.html"), `<!doctype html><html><body><table id="device"><thead><tr><th>No</th><th>Tanggal</th><th>Nama Alat</th><th>Barcode</th><th>Keluhan</th><th>Status</th><th>Action</th></tr></thead><tbody>
<tr><td>1</td><td>2025-08-01</td><td>Syringe Pump Sintetis</td><td>UJI SG 001</td><td>Alarm berbunyi terus</td><td>Selesai</td><td></td></tr></tbody></table></body></html>`);
writeFileSync(join(D, "condition.html"), `<!doctype html><html><body><table id="record"><thead><tr><th>Id</th><th>Nama Alat</th><th>Barcode</th><th>Kondisi</th><th>Tanggal</th></tr></thead><tbody>
<tr><td>77</td><td>Patient Monitor Sintetis</td><td>0999 00000002</td><td>Rusak Ringan</td><td>2025-09-09</td></tr></tbody></table></body></html>`);
writeFileSync(join(D, "login.html"), `<!doctype html><html><body><form method="POST" action="https://simgps.fixture/login"><input type="hidden" name="_token" value="tok123"><input type="email" name="email"><input type="password" name="password"><input type="checkbox" name="remember"><button>Masuk</button></form></body></html>`);
console.log("fixture dibuat di", D);
