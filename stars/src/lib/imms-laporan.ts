import { prisma } from "./prisma";
import { statusLaporan } from "./perintah-batal";
import { bahanIndikator, batasSelesai, fmtDurasiJam, fmtMenit, indikator, labelKegiatan, menitTanggap, PRIORITAS_WHO, statusTempo, TARGET_TANGGAP_MENIT, tglWaktu } from "./imms";

/** Periode laporan: bulan (YYYY-MM) atau tahun (YYYY), dihitung menurut WIB apa pun zona waktu servernya. */
export function periode(p: string | undefined) {
  const kini = new Date(Date.now() + 7 * 3_600_000), wib = (y: number, b: number) => new Date(Date.UTC(y, b, 1, -7));
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(p ?? "");
  const th = m ? Number(m[1]) : kini.getUTCFullYear();
  const bl = m ? (m[2] ? Math.min(11, Math.max(0, Number(m[2]) - 1)) : null) : kini.getUTCMonth();
  const dari = wib(th, bl ?? 0), sampai = bl == null ? wib(th + 1, 0) : wib(th, bl + 1);
  const label = bl == null ? `Tahun ${th}` : new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(dari);
  return { dari, sampai, label, kode: bl == null ? String(th) : `${th}-${String(bl + 1).padStart(2, "0")}`, tahun: th, tahunan: bl == null };
}

export type RekapUnit = { terencana: number; inspeksi: number; perbaikan: number; selesai: number; tertunda: number; laporan: number; downtime: number; biaya: number };

/**
 * Seluruh isi laporan satu periode, opsional satu unit kerja (naskah F07: indikator, jumlah laporan kerusakan, perintah
 * kerja selesai & tertunda, downtime per alat). Dipakai halaman Laporan, berkas XLSX, dan PDF, jadi angkanya selalu sama.
 */
export async function dataLaporan(p: string | undefined, unitId?: number | null) {
  const pr = periode(p);
  const unit = unitId ? await prisma.unitKerja.findUnique({ where: { id: unitId }, select: { id: true, nama: true } }) : null;
  const kini = new Date(), bahan = await bahanIndikator(pr.dari, pr.sampai, unit?.id, kini);
  const k = await indikator(pr.dari, pr.sampai, unit?.id, bahan);
  const wo = [
    ...[...bahan.kerusakan.filter((x) => x.wo), ...bahan.tunggakan.kerusakan].map((x) => ({
      lama: x.lapor < pr.dari,
      nomor: x.wo!.nomor, jenis: "Perbaikan", alat: x.wo!.alat?.nama ?? x.nama, kode: x.wo!.alat?.kode ?? "", unit: x.unit ?? "Tanpa unit", prioritas: PRIORITAS_WHO[x.prioritas]?.label ?? x.prioritas, status: x.wo!.status, ujiFungsi: x.wo!.ujiFungsi ?? "",
      mulai: x.lapor, batas: batasSelesai(x.lapor, x.prioritas), selesai: x.selesai, tanggap: menitTanggap(x), tepat: (x.selesai ?? kini) > batasSelesai(x.lapor, x.prioritas) ? "Tidak" : x.selesai ? "Ya" : "", biaya: x.wo!.biaya ?? 0, belumValid: false,
    })),
    ...[...bahan.terencana, ...bahan.tunggakan.terencana].map((w) => {
      const t = statusTempo(w, kini);
      return { lama: (w.jatuhTempo ?? w.createdAt) < pr.dari && w.status !== "Selesai", nomor: w.nomor, jenis: labelKegiatan(w.jenis), alat: w.alat?.nama ?? "", kode: w.alat?.kode ?? "", unit: w.alat?.unitKerja.nama ?? "Tanpa unit", prioritas: "", status: w.status, ujiFungsi: w.ujiFungsi ?? "", mulai: w.createdAt, batas: w.jatuhTempo, selesai: w.tanggalSelesai, tanggap: null, tepat: t === "tepat" ? "Ya" : t === "terlambat" ? "Tidak" : "", biaya: w.biaya ?? 0, belumValid: w.jadwalBelumValid };
    }),
  ].sort((a, b) => a.mulai.getTime() - b.mulai.getTime());
  const peta = new Map<string, RekapUnit>();
  const ambil = (u: string) => { const r = peta.get(u) ?? { terencana: 0, inspeksi: 0, perbaikan: 0, selesai: 0, tertunda: 0, laporan: 0, downtime: 0, biaya: 0 }; peta.set(u, r); return r; };
  for (const w of wo) {
    const r = ambil(w.unit);
    if (w.lama) { r.tertunda++; continue; } // tunggakan periode sebelumnya: hanya dihitung tertunda
    if (w.jenis === "Perbaikan") r.perbaikan++; else if (w.jenis === "Inspeksi") r.inspeksi++; else r.terencana++;
    if (w.status === "Selesai") r.selesai++; else r.tertunda++;
    r.biaya += w.biaya;
  }
  for (const l of bahan.laporan) ambil(l.alat?.unitKerja.nama ?? l.unitKerja?.nama ?? "Tanpa unit").laporan++;
  for (const a of k.perAlat) { const r = ambil(a.unit ?? "Tanpa unit"); r.downtime = Math.round((r.downtime + a.jam) * 10) / 10; }
  const jadwalLuput = bahan.jadwalLuput.map((j) => ({ alat: j.alat.nama, kode: j.alat.kode, unit: j.alat.unitKerja.nama, kegiatan: labelKegiatan(j.jenisKegiatan), jatuhTempo: j.berikutnya! })).sort((a, b) => a.jatuhTempo.getTime() - b.jatuhTempo.getTime());
  return { pr, unit, k, wo, rekap: [...peta].sort((a, b) => a[0].localeCompare(b[0])), laporan: bahan.laporan, jadwalLuput, dibuat: kini };
}
export type DataLaporan = Awaited<ReturnType<typeof dataLaporan>>;

const persen = (n: number | null) => (n == null ? "belum ada data" : `${n}%`);
/** Ringkasan indikator sebagai pasangan nama–nilai–keterangan (XLSX & PDF). */
export function ringkasanLaporan({ k }: DataLaporan): [string, string, string][] {
  return [
    ["Laporan kerusakan masuk", String(k.laporan), k.laporanDitolak ? `${k.laporanDitolak} ditolak` : ""],
    ["Perintah kerja selesai", String(k.woSelesai), `perbaikan ${k.korektifSelesai}, terencana & inspeksi ${k.terencanaSelesai}`],
    ["Perintah kerja tertunda", String(k.woTertunda), k.tunggakan ? `belum selesai; ${k.tunggakan} dari periode sebelumnya` : "belum selesai"],
    ["Pemeliharaan & inspeksi tepat waktu", persen(k.kepatuhanPm), `${k.patuh.tepat} dari ${k.patuh.jatuh} yang jatuh tempo; selesai pada atau sebelum tanggal jatuh tempo${k.tanpaTempo ? `; ${k.tanpaTempo} selesai tanpa tanggal jatuh tempo tidak dinilai` : ""}`],
    [`Waktu tanggap ≤ ${TARGET_TANGGAP_MENIT} menit`, persen(k.tanggap.persen), `${k.tanggap.cepat} dari ${k.tanggap.dinilai} laporan; rata-rata ${fmtMenit(k.tanggap.rataMenit)}`],
    ["MTTR", fmtDurasiJam(k.mttr), "rata-rata perbaikan dimulai sampai selesai"],
    ["MTBF", k.mtbf == null ? "belum cukup data" : fmtDurasiJam(k.mtbf), "perkiraan dari alat yang rusak pada periode ini"],
    ["Downtime", fmtDurasiJam(k.downtime), `${k.perAlat.length} alat; sejak laporan masuk sampai selesai, dalam periode ini`],
    ["Perbaikan selesai dalam batas prioritas", persen(k.tepatWaktu), `${k.rincian.tepat} dari ${k.rincian.tepatDinilai}; batas 2 / 7 / 30 / 90 hari menurut prioritas WHO; yang lewat batas dan belum selesai ikut dihitung`],
    ["Biaya", new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(k.biaya), ""],
  ];
}

export async function xlsxLaporan(d: DataLaporan): Promise<Buffer> {
  const { keXlsx } = await import("./export");
  return keXlsx([
    { nama: "Ringkasan", baris: [{ Indikator: "Periode", Nilai: d.pr.label, Keterangan: d.unit?.nama ?? "Semua unit kerja" }, ...ringkasanLaporan(d).map(([a, b, c]) => ({ Indikator: a, Nilai: b, Keterangan: c }))] },
    { nama: "Perintah kerja", baris: d.wo.map((w) => ({ Nomor: w.nomor, Jenis: w.jenis, Alat: w.alat, Kode: w.kode, "Unit kerja": w.unit, Prioritas: w.prioritas, Status: w.status, "Uji fungsi": w.ujiFungsi, "Laporan masuk / dibuat": tglWaktu(w.mulai), "Batas / jatuh tempo": tglWaktu(w.batas), Selesai: tglWaktu(w.selesai), "Tepat waktu": w.tepat, "Waktu tanggap (menit)": w.tanggap == null ? "" : Math.round(w.tanggap * 10) / 10, "Biaya (Rp)": w.biaya, Catatan: w.belumValid ? "Dari jadwal yang belum divalidasi" : "" })) },
    { nama: "Per unit kerja", baris: d.rekap.map(([u, r]) => ({ "Unit kerja": u, "Laporan kerusakan": r.laporan, Terencana: r.terencana, Inspeksi: r.inspeksi, Perbaikan: r.perbaikan, Selesai: r.selesai, Tertunda: r.tertunda, "Downtime (jam)": r.downtime, "Biaya (Rp)": r.biaya })) },
    { nama: "Downtime per alat", baris: d.k.perAlat.map((a) => ({ Alat: a.nama, "Unit kerja": a.unit ?? "", Kejadian: a.kejadian, "Downtime (jam)": a.jam, Status: a.berjalan ? "Masih berjalan" : "Selesai" })) },
    { nama: "Laporan kerusakan", baris: d.laporan.map((l) => ({ Nomor: l.nomor, Masuk: tglWaktu(l.createdAt), Alat: l.alat?.nama ?? l.namaAlat, Kode: l.alat?.kode ?? "", "Unit kerja": l.alat?.unitKerja.nama ?? l.unitKerja?.nama ?? "", Prioritas: PRIORITAS_WHO[l.prioritas]?.label ?? l.prioritas, Status: statusLaporan(l) })) },
    { nama: "Jadwal terlewat", baris: d.jadwalLuput.map((j) => ({ Alat: j.alat, Kode: j.kode, "Unit kerja": j.unit, Kegiatan: j.kegiatan, "Jatuh tempo": tglWaktu(j.jatuhTempo) })) },
  ]);
}

/** PDF A4 laporan pelayanan elektromedik: ringkasan, rekap unit, downtime per alat, daftar perintah kerja, tanda tangan. */
export async function pdfLaporan(d: DataLaporan): Promise<Buffer> {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, M = 14, tgl = (x: Date | null) => (x ? x.toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "short", year: "numeric" }) : "-");
  // Huruf bawaan PDF hanya Latin-1: ganti tanda yang tidak dikenal.
  const l1 = (s: string) => s.replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x00-\xff]/g, "?");
  doc.setFont("helvetica", "bold").setFontSize(13).text(`Laporan ${d.pr.tahunan ? "Tahunan" : "Bulanan"} Pelayanan Elektromedik`, W / 2, 17, { align: "center" });
  doc.setFont("helvetica", "normal").setFontSize(10).text(l1(`RSUD Cipayung | ${d.pr.label} | ${d.unit?.nama ?? "Semua unit kerja"}`), W / 2, 23, { align: "center" });
  let y = 29;
  const tabel = (judul: string, head: string[], body: string[][], kolom?: Record<number, object>) => {
    if (y > 262) { doc.addPage(); y = 16; }
    doc.setFont("helvetica", "bold").setFontSize(10.5).text(judul, M, y);
    if (!body.length) { doc.setFont("helvetica", "normal").setFontSize(9).text("Tidak ada data pada periode ini.", M, y + 5); y += 13; return; }
    autoTable(doc, { startY: y + 2, margin: { left: M, right: M, top: 14, bottom: 16 }, theme: "grid", styles: { fontSize: 8, cellPadding: 1.2, lineColor: 190, lineWidth: 0.1, textColor: 25 }, headStyles: { fillColor: [232, 236, 242], textColor: 15, fontStyle: "bold" }, head: [head], body: body.map((b) => b.map(l1)), columnStyles: kolom });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  };
  const kanan = { halign: "right" as const };
  tabel("Ringkasan", ["Indikator", "Nilai", "Keterangan"], ringkasanLaporan(d), { 0: { cellWidth: 62 }, 1: { cellWidth: 36, fontStyle: "bold" } });
  tabel("Rekap per unit kerja", ["Unit kerja", "Laporan", "Terencana", "Inspeksi", "Perbaikan", "Selesai", "Tertunda", "Downtime (jam)"], d.rekap.map(([u, r]) => [u, ...[r.laporan, r.terencana, r.inspeksi, r.perbaikan, r.selesai, r.tertunda].map(String), r.downtime.toLocaleString("id-ID")]), Object.fromEntries([1, 2, 3, 4, 5, 6, 7].map((i) => [i, kanan])));
  tabel("Downtime per alat", ["Alat", "Unit kerja", "Kejadian", "Downtime", "Status"], d.k.perAlat.map((a) => [a.nama, a.unit ?? "-", String(a.kejadian), fmtDurasiJam(a.jam), a.berjalan ? "Masih berjalan" : "Selesai"]), { 2: kanan });
  tabel("Perintah kerja", ["Nomor", "Jenis", "Alat", "Unit kerja", "Status", "Batas / tempo", "Selesai", "Tepat"], d.wo.map((w) => [w.nomor, w.jenis, w.alat, w.unit, w.status, tgl(w.batas), tgl(w.selesai), w.tepat || "-"]));
  if (d.jadwalLuput.length) tabel("Jadwal yang terlewat tanpa perintah kerja", ["Alat", "Unit kerja", "Kegiatan", "Jatuh tempo"], d.jadwalLuput.map((j) => [`${j.alat} (${j.kode})`, j.unit, j.kegiatan, tgl(j.jatuhTempo)]));
  if (y > 240) { doc.addPage(); y = 20; }
  doc.setFont("helvetica", "normal").setFontSize(9.5);
  doc.text("Mengetahui,", M + 30, y + 4, { align: "center" }); doc.text(l1(`Jakarta, ${tgl(d.dibuat)}`), W - M - 30, y + 4, { align: "center" });
  doc.text("Kepala Instalasi Elektromedis", M + 30, y + 9, { align: "center" }); doc.text("Teknisi Elektromedis", W - M - 30, y + 9, { align: "center" });
  doc.text("(................................)", M + 30, y + 32, { align: "center" }); doc.text("(................................)", W - M - 30, y + 32, { align: "center" });
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7.5).setTextColor(120).text(l1(`Dibuat dari EMAS ${tglWaktu(d.dibuat)} WIB`), M, 290); doc.text(`Halaman ${i} dari ${n}`, W - M, 290, { align: "right" }).setTextColor(0); }
  return Buffer.from(doc.output("arraybuffer"));
}
