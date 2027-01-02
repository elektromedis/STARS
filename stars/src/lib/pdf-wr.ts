/**
 * PDF Laporan Kerusakan Alat (EMAS — Unit Elektromedik RSUD Cipayung). Server saja.
 * Tata letak mengikuti lembar servis vendor (jenis kegiatan, data pelapor & alat, masalah, tindakan,
 * suku cadang, status layanan, hasil & rekomendasi, foto sebelum/sesudah) dengan tiga kotak tanda tangan:
 * pelapor (coretan di layar saat melapor), teknisi pelaksana (QR TTE), penanggung jawab alat/ruangan (QR TTE).
 * Kotak yang belum ditandatangani tetap punya garis untuk tanda tangan basah.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { gambarQr } from "./label-qr";
import { formatRupiah } from "./utils";

const NAVY: [number, number, number] = [23, 37, 84];
const TEAL: [number, number, number] = [13, 148, 136];
const ABU: [number, number, number] = [203, 213, 225];

export type GambarPdf = { data: Buffer; jenis: "JPEG" | "PNG" };
export type TteWr = { nama: string; jabatan: string | null; waktu: Date; url: string; token: string };

export type DataPdfWr = {
  nomor: string; createdAt: Date; status: string; prioritas: string; prioritasLabel?: string | null;
  namaAlat: string; keluhan: string; pelapor: string; pelaporLengkap?: string | null; kontak?: string | null; unit?: string | null; lokasi?: string | null;
  catatanPetugas?: string | null; adaVideo?: boolean; jumlahBuktiLain?: number;
  alat?: { kode: string; merek: string | null; model: string | null; nomorSeri: string | null; garansi: boolean | null; kontrak: boolean | null; penyediaServis: string | null; penanggungJawab: string | null } | null;
  wo?: {
    nomor: string; jenis: string; status: string; teknisi: string | null; analisis: string | null; pelaksana: string | null;
    tindakan: string | null; sukuCadang: string | null; biaya: number; perluSukuCadang: boolean; usulanStatus: string | null;
    ujiFungsi: string | null; tanggapanPada: Date | null; tanggalMulai: Date | null; tanggalSelesai: Date | null;
    hasilRuangan: string | null; hasilRuanganPada: Date | null;
  } | null;
  fotoSebelum?: GambarPdf | null; fotoSesudah?: GambarPdf | null;
  ttd: { pelaporCoret: GambarPdf | null; pelapor: TteWr | null; teknisi: TteWr | null; penanggungJawab: TteWr | null };
  alamatLacak?: string | null;
};

/** Logo kop (public/label): RSUD Cipayung (607×367) dan EMAS (persegi). Dibaca sekali, null bila berkas tidak ada. */
let logoKop: { rsud: Buffer | null; emas: Buffer | null } | null = null;
function bacaLogoKop() {
  if (logoKop) return logoKop;
  const baca = (f: string) => { try { return readFileSync(join(process.cwd(), "public", "label", f)); } catch { return null; } };
  logoKop = { rsud: baca("logo-rsud-cipayung.png"), emas: baca("logo-emas.png") };
  return logoKop;
}

const tgl = (d: Date | null | undefined, jam = true) =>
  d ? d.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric", ...(jam ? { hour: "2-digit", minute: "2-digit" } : {}) }).replace(/\./g, ":") + (jam ? " WIB" : "") : "-";

function lamaHenti(dari: Date, sampai: Date | null | undefined) {
  if (!sampai) return "-";
  const jam = Math.max(0, Math.round((sampai.getTime() - dari.getTime()) / 3_600_000));
  return jam < 24 ? `${jam} jam` : `${Math.floor(jam / 24)} hari ${jam % 24} jam`;
}

/** Baris suku cadang dari teks bebas (satu per baris atau dipisah titik koma). */
const barisSukuCadang = (s: string | null | undefined) => (s ?? "").split(/\r?\n|;/).map((x) => x.trim()).filter(Boolean).slice(0, 12);

export function laporanKerusakanPdf(l: DataPdfWr): Buffer {
  const doc = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
  const m = 12, lebar = W - m * 2;
  let y = 0;
  const akhirTabel = () => (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  const muat = (t: number) => { if (y + t > H - 14) { doc.addPage(); y = 14; } };
  const gaya = { font: "helvetica", fontSize: 8.5, cellPadding: 1.6, lineColor: ABU, lineWidth: 0.15, textColor: 30 } as const;
  const kepala = { fillColor: NAVY, textColor: 255, fontStyle: "bold", fontSize: 8.5 } as const;
  const kolomLabel: { cellWidth: number; fontStyle: "bold"; fillColor: [number, number, number] } = { cellWidth: 38, fontStyle: "bold", fillColor: [241, 245, 249] };

  // ── Kop: logo RSUD Cipayung di kiri, logo EMAS di kanan ──
  const logo = bacaLogoKop();
  let xTeks = m, kanan = W - m;
  if (logo.rsud) { const h = 15, w = h * (607 / 367); doc.addImage(logo.rsud, "PNG", m, 8.5, w, h, "logo-rsud-cipayung"); xTeks = m + w + 3.5; }
  if (logo.emas) { const s = 15; doc.addImage(logo.emas, "PNG", W - m - s, 8.5, s, s, "logo-emas"); kanan = W - m - s - 3; }
  if (logo.rsud) doc.setDrawColor(...ABU).setLineWidth(0.3).line(xTeks - 1.8, 10, xTeks - 1.8, 22.5);
  doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...NAVY).text("RSUD CIPAYUNG", xTeks, 13.5);
  doc.setFont("helvetica", "normal").setFontSize(9).setTextColor(60).text("Unit Elektromedik", xTeks, 18);
  doc.setFontSize(7).setTextColor(120).text("EMAS - Elektromedik: Manajemen", xTeks, 21.5).text("Alat dan Servis", xTeks, 24.5);
  doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...NAVY).text("LAPORAN KERUSAKAN ALAT", kanan, 13.5, { align: "right" });
  doc.setFontSize(10).text(`No. ${l.nomor}`, kanan, 19, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(90).text(`Dilaporkan ${tgl(l.createdAt)}`, kanan, 22.5, { align: "right" }).text(`Status: ${l.status}`, kanan, 25.5, { align: "right" });
  doc.setDrawColor(...TEAL).setLineWidth(0.7).line(m, 28, W - m, 28);
  y = 32;

  // ── Kotak centang ──
  const centang = (x: number, yy: number, aktif: boolean, label: string) => {
    doc.setDrawColor(70).setLineWidth(0.25).rect(x, yy - 2.8, 3.2, 3.2);
    if (aktif) { doc.setDrawColor(...TEAL).setLineWidth(0.6).line(x + 0.6, yy - 1.2, x + 1.4, yy - 0.1).line(x + 1.4, yy - 0.1, x + 2.8, yy - 2.4); }
    doc.setFont("helvetica", aktif ? "bold" : "normal").setFontSize(8).setTextColor(30).text(label, x + 4.6, yy);
  };
  const judulBagian = (t: string) => {
    doc.setFillColor(...NAVY).rect(m, y, lebar, 5.2, "F");
    doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(255).text(t, m + 2, y + 3.7);
    y += 5.2;
  };

  // 1. Jenis kegiatan
  const jenis = l.wo?.jenis ?? "Korektif";
  muat(12); judulBagian("Jenis kegiatan");
  doc.setDrawColor(...ABU).setLineWidth(0.15).rect(m, y, lebar, 7);
  [["Perbaikan (breakdown)", jenis === "Korektif"], ["Pemeliharaan preventif", jenis === "Preventif"], ["Inspeksi / uji fungsi", jenis === "Inspeksi"], ["Penanganan keluhan", true], ["Lainnya: ............", false]]
    .forEach(([t, a], i) => centang(m + 2 + i * (lebar / 5), y + 4.8, a as boolean, t as string));
  y += 10;

  // 2. Data pelapor & data alat, berdampingan
  const setengah = (lebar - 4) / 2;
  const ya = (v: boolean | null | undefined) => (v == null ? "-" : v ? "Ya" : "Tidak");
  const awal = y;
  autoTable(doc, {
    startY: y, margin: { left: m }, tableWidth: setengah, theme: "grid", styles: gaya, headStyles: kepala,
    head: [[{ content: "Data pelapor & ruangan", colSpan: 2 }]],
    body: [["Rumah sakit", "RSUD Cipayung"], ["Unit kerja", l.unit ?? "-"], ["Lokasi / ruangan", l.lokasi ?? "-"], ["Pelapor", l.pelaporLengkap ?? l.pelapor], ["Kontak", l.kontak ?? "-"], ["Waktu lapor", tgl(l.createdAt)], ["Urgensi", l.prioritasLabel ?? l.prioritas]],
    columnStyles: { 0: { ...kolomLabel, cellWidth: 30 } },
  });
  const kiri = akhirTabel();
  autoTable(doc, {
    startY: awal, margin: { left: m + setengah + 4 }, tableWidth: setengah, theme: "grid", styles: gaya, headStyles: kepala,
    head: [[{ content: "Data alat", colSpan: 2 }]],
    body: [["Nama alat", l.namaAlat], ["No. inventaris", l.alat?.kode ?? "-"], ["Merek / model", [l.alat?.merek, l.alat?.model].filter(Boolean).join(" / ") || "-"], ["No. seri", l.alat?.nomorSeri ?? "-"], ["Garansi", ya(l.alat?.garansi)], ["Kontrak servis", ya(l.alat?.kontrak)], ["Penyedia servis", l.alat?.penyediaServis ?? "-"]],
    columnStyles: { 0: { ...kolomLabel, cellWidth: 30 } },
  });
  y = Math.max(kiri, akhirTabel()) + 3;

  // 3. Masalah ditemukan
  const w = l.wo;
  autoTable(doc, {
    startY: y, margin: { left: m, right: m }, theme: "grid", styles: gaya, headStyles: kepala,
    head: [[{ content: "Masalah ditemukan", colSpan: 2 }]],
    body: [["Keluhan pelapor", l.keluhan], ["Analisis teknisi", { content: w?.analisis ?? "", styles: { minCellHeight: w?.analisis ? 0 : 10 } }]],
    columnStyles: { 0: kolomLabel },
  });
  y = akhirTabel() + 3;

  // 4. Tindakan perbaikan
  autoTable(doc, {
    startY: y, margin: { left: m, right: m }, theme: "grid", styles: gaya, headStyles: kepala,
    head: [[{ content: "Tindakan perbaikan", colSpan: 2 }]],
    body: [
      ["Perintah kerja", w ? `${w.nomor} · ${w.status}` : "Belum dibuat"],
      ["Teknisi", w?.teknisi ?? ""],
      ["Dikerjakan oleh", w?.pelaksana === "Pihak Ketiga" ? "Pihak ketiga (diawasi teknisi elektromedis)" : w?.pelaksana ? "Teknisi elektromedis internal" : ""],
      ["Tindakan", { content: w?.tindakan ?? "", styles: { minCellHeight: w?.tindakan ? 0 : 16 } }],
    ],
    columnStyles: { 0: kolomLabel },
  });
  y = akhirTabel() + 3;

  // 5. Suku cadang
  const sc = barisSukuCadang(w?.sukuCadang);
  autoTable(doc, {
    startY: y, margin: { left: m, right: m }, theme: "grid", styles: gaya, headStyles: kepala,
    head: [["No", "Suku cadang / bahan", "Jml", "Harga", "Total"]],
    body: (sc.length ? sc.map((s, i) => [String(i + 1), s, "", "", ""]) : [["1", "", "", "", ""], ["2", "", "", "", ""]]).map((r) => r.map((c) => ({ content: c, styles: { minCellHeight: 6 } }))),
    foot: [[{ content: "Total biaya", colSpan: 4, styles: { halign: "right" } }, w && w.biaya > 0 ? formatRupiah(w.biaya) : ""]],
    footStyles: { fillColor: [224, 242, 241], textColor: NAVY, fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 10, halign: "center" }, 2: { cellWidth: 14, halign: "center" }, 3: { cellWidth: 30, halign: "right" }, 4: { cellWidth: 32, halign: "right" } },
  });
  y = akhirTabel() + 3;

  // 6. Status layanan
  autoTable(doc, {
    startY: y, margin: { left: m, right: m }, theme: "grid", styles: { ...gaya, halign: "center" }, headStyles: { ...kepala, halign: "center" },
    head: [["Waktu lapor", "Ditanggapi", "Mulai dikerjakan", "Selesai", "Lama alat tidak berfungsi"]],
    body: [[tgl(l.createdAt), tgl(w?.tanggapanPada), tgl(w?.tanggalMulai), tgl(w?.tanggalSelesai), lamaHenti(l.createdAt, w?.tanggalSelesai)]],
  });
  y = akhirTabel() + 3;

  // 7. Hasil & rekomendasi
  muat(30); judulBagian("Hasil perbaikan & rekomendasi");
  const kotakY = y;
  const kolom3 = lebar / 3;
  const laik = w?.ujiFungsi === "Laik", tidakLaik = w?.ujiFungsi === "Tidak laik";
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...NAVY).text("Hasil", m + 2, y + 4.5).text("Tindak lanjut", m + kolom3 + 2, y + 4.5).text("Rekomendasi", m + kolom3 * 2 + 2, y + 4.5);
  centang(m + 2, y + 9.5, laik, "Alat berfungsi dengan baik");
  centang(m + 2, y + 14.5, tidakLaik, "Alat belum berfungsi");
  centang(m + kolom3 + 2, y + 9.5, !!w?.perluSukuCadang && w.status !== "Selesai", "Menunggu suku cadang");
  centang(m + kolom3 + 2, y + 14.5, w?.pelaksana === "Pihak Ketiga", "Perlu perbaikan pihak ketiga");
  centang(m + kolom3 + 2, y + 19.5, !!w?.usulanStatus, `Perlu usulan biaya${w?.usulanStatus ? ` (${w.usulanStatus.toLowerCase()})` : ""}`);
  centang(m + kolom3 * 2 + 2, y + 9.5, laik, "Alat dapat digunakan");
  centang(m + kolom3 * 2 + 2, y + 14.5, tidakLaik, "Alat tidak dapat digunakan");
  centang(m + kolom3 * 2 + 2, y + 19.5, false, "Alat perlu dikalibrasi");
  y += 22;
  const catatan = [
    l.catatanPetugas ? `Catatan petugas: ${l.catatanPetugas}` : null,
    w?.hasilRuangan ? `Konfirmasi ruangan: ${w.hasilRuangan} (${tgl(w.hasilRuanganPada)})` : null,
  ].filter(Boolean) as string[];
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...NAVY).text("Catatan", m + 2, y + 1.5);
  doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(30);
  const isiCatatan = doc.splitTextToSize(catatan.join("\n") || " ", lebar - 20) as string[];
  doc.text(isiCatatan, m + 18, y + 1.5);
  y += Math.max(8, isiCatatan.length * 3.6 + 3);
  doc.setDrawColor(...ABU).setLineWidth(0.15).rect(m, kotakY, lebar, y - kotakY);
  y += 3;

  // 8. Foto sebelum / sesudah
  muat(60); judulBagian("Foto sebelum & sesudah");
  const tinggiFoto = 50;
  const kotakFoto = (x: number, judul: string, g: GambarPdf | null | undefined) => {
    doc.setDrawColor(...ABU).setLineWidth(0.15).rect(x, y, setengah, tinggiFoto + 6);
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...NAVY).text(judul, x + 2, y + 4);
    if (g) {
      try {
        const p = doc.getImageProperties(g.data);
        const s = Math.min((setengah - 4) / p.width, (tinggiFoto - 1) / p.height);
        doc.addImage(g.data, g.jenis, x + (setengah - p.width * s) / 2, y + 5.5, p.width * s, p.height * s);
        return;
      } catch { /* gambar rusak: tampilkan kosong */ }
    }
    doc.setFont("helvetica", "italic").setFontSize(8).setTextColor(150).text("Tidak ada foto", x + setengah / 2, y + tinggiFoto / 2 + 4, { align: "center" });
  };
  kotakFoto(m, "Foto sebelum (saat dilaporkan)", l.fotoSebelum);
  kotakFoto(m + setengah + 4, "Foto sesudah (bukti pekerjaan)", l.fotoSesudah);
  y += tinggiFoto + 8;
  const lain = [l.adaVideo ? "video laporan" : null, l.jumlahBuktiLain ? `${l.jumlahBuktiLain} berkas bukti lain` : null].filter(Boolean);
  if (lain.length) { doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(100).text(`Lampiran lain tersimpan di EMAS: ${lain.join(", ")}.`, m, y); y += 4; }

  // 9. Tanda tangan
  muat(62); judulBagian("Tanda tangan");
  const jarak = 4, lk = (lebar - jarak * 2) / 3, tk = 50;
  const kotakTtd = (i: number, judul: string, ket: string, isi: (x: number) => void) => {
    const x = m + i * (lk + jarak);
    doc.setDrawColor(...ABU).setLineWidth(0.3).roundedRect(x, y + 2, lk, tk, 1.5, 1.5, "S");
    doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(...NAVY).text(judul, x + lk / 2, y + 7, { align: "center" });
    doc.setFont("helvetica", "normal").setFontSize(6.8).setTextColor(110).text(ket, x + lk / 2, y + 10.5, { align: "center" });
    isi(x);
  };
  const garisBasah = (x: number, nama: string | null | undefined) => {
    doc.setFont("helvetica", "italic").setFontSize(7).setTextColor(160).text("Belum ditandatangani di EMAS", x + lk / 2, y + 26, { align: "center" });
    doc.setDrawColor(120).setLineWidth(0.2).line(x + 6, y + 40, x + lk - 6, y + 40);
    doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(60).text(`( ${nama?.trim() || "................................"} )`, x + lk / 2, y + 44, { align: "center" });
    doc.setFontSize(6.8).setTextColor(130).text("Nama, tanda tangan & tanggal", x + lk / 2, y + 48, { align: "center" });
  };
  const qr = (x: number, t: TteWr) => {
    gambarQr(doc, t.url, x + 2.5, y + 13, 24);
    const tx = x + 28, lb = lk - 30;
    doc.setFont("helvetica", "bold").setFontSize(6.5).setTextColor(...TEAL).text("TTE EMAS", tx, y + 15.5);
    doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(30);
    const nama = doc.splitTextToSize(t.nama, lb) as string[];
    doc.text(nama.slice(0, 2), tx, y + 20);
    let ty = y + 20 + Math.min(2, nama.length) * 3.4;
    doc.setFont("helvetica", "normal").setFontSize(6.8).setTextColor(80);
    // NIP di barisnya sendiri dan dikecilkan bila perlu, supaya 25 angka pegawai BLUD tidak terpotong.
    const [jabatan, nip] = (t.jabatan ?? "").split(" · NIP ");
    if (jabatan) { const j = (doc.splitTextToSize(jabatan, lb) as string[]).slice(0, 2); doc.text(j, tx, ty); ty += j.length * 3; }
    if (nip) { const teks = `NIP ${nip}`; doc.setFontSize(Math.min(6.8, (6.8 * lb) / doc.getTextWidth(teks))).text(teks, tx, ty).setFontSize(6.8); ty += 3; }
    doc.text(tgl(t.waktu), tx, ty + 0.5);
    doc.setFontSize(6).setTextColor(120).text(`ID ${t.token.slice(0, 10)}…`, tx, ty + 3.8);
    doc.setFontSize(6.2).setTextColor(110).text("Pindai QR untuk memeriksa keaslian", x + lk / 2, y + 48, { align: "center" });
  };

  kotakTtd(0, "Pelapor", "Melaporkan kerusakan & menerima hasil", (x) => {
    const c = l.ttd.pelaporCoret;
    if (c) {
      try {
        const p = doc.getImageProperties(c.data);
        const s = Math.min((lk - 10) / p.width, 22 / p.height);
        doc.addImage(c.data, c.jenis, x + (lk - p.width * s) / 2, y + 13, p.width * s, p.height * s);
      } catch { /* abaikan */ }
      doc.setDrawColor(120).setLineWidth(0.2).line(x + 6, y + 37, x + lk - 6, y + 37);
      doc.setFont("helvetica", "bold").setFontSize(7.8).setTextColor(30).text((doc.splitTextToSize(l.pelapor, lk - 6) as string[])[0], x + lk / 2, y + 41, { align: "center" });
      doc.setFont("helvetica", "normal").setFontSize(6.6).setTextColor(110).text(`Digores saat melapor, ${tgl(l.createdAt)}`, x + lk / 2, y + 44.5, { align: "center" });
      if (l.ttd.pelapor) doc.setTextColor(...TEAL).text(`Hasil diterima pelapor: ${tgl(l.ttd.pelapor.waktu)}`, x + lk / 2, y + 48, { align: "center" });
    } else if (l.ttd.pelapor) qr(x, l.ttd.pelapor);
    else garisBasah(x, l.pelapor);
  });
  kotakTtd(1, "Teknisi pelaksana", "Menyatakan perbaikan selesai", (x) => (l.ttd.teknisi ? qr(x, l.ttd.teknisi) : garisBasah(x, w?.teknisi)));
  kotakTtd(2, "Penanggung jawab alat / ruangan", "Menerima & menyetujui hasil perbaikan", (x) => (l.ttd.penanggungJawab ? qr(x, l.ttd.penanggungJawab) : garisBasah(x, l.alat?.penanggungJawab)));
  y += tk + 5;
  const jumlah = [l.ttd.pelaporCoret || l.ttd.pelapor, l.ttd.teknisi, l.ttd.penanggungJawab].filter(Boolean).length;
  doc.setFont("helvetica", "bold").setFontSize(8).setTextColor(...(jumlah === 3 ? TEAL : ([180, 83, 9] as [number, number, number])))
    .text(jumlah === 3 ? "Tanda tangan lengkap (3 dari 3)." : `Tanda tangan belum lengkap: ${jumlah} dari 3. Kotak yang kosong dapat ditandatangani di EMAS atau secara basah.`, m, y);

  // Kaki setiap halaman
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal").setFontSize(7).setTextColor(130);
    doc.text(`EMAS - Unit Elektromedik RSUD Cipayung · dibuat otomatis${l.alamatLacak ? ` · pantau status: ${l.alamatLacak}` : ""}`, m, H - 6);
    doc.text(`${l.nomor} · Halaman ${i}/${n}`, W - m, H - 6, { align: "right" });
  }
  return Buffer.from(doc.output("arraybuffer"));
}
