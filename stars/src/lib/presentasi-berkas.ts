/**
 * Berkas Presentasi EMAS: .pptx (bisa diedit di PowerPoint atau Google Slides) dan .pdf, dari satu susunan yang sama. Server saja.
 * Angka = keadaan saat diunduh. NIP, telepon, STR, dan SIP sengaja tidak pernah ikut, karena berkas mudah berpindah tangan.
 */
import PptxGenJS from "pptxgenjs";
import { jsPDF } from "jspdf";
import type { DataPresentasi } from "@/app/imms/(app)/presentasi/presentasi";
import { barisTugas } from "@/components/imms/profil/slide-profil";
import { adalahBawaan, judulBawaan, uraiTeks, type Dek, type Potongan } from "./dek-emas";

const BIRU = "2563EB", TUA = "0F172A", ABU = "64748B", MUDA = "EFF4FF", MERAH = "DC2626", PUTIH = "FFFFFF";
const L = 13.33, T = 7.5, KIRI = 0.7, LEBAR = 11.9; // inci, 16:9
type Kotak = { x: number; y: number; w: number; h: number };
type Unsur =
  | (Kotak & { jenis: "bidang"; warna: string; bulat?: boolean })
  | (Kotak & { jenis: "teks"; isi: Potongan[]; ukuran: number; warna: string; tebal?: boolean; rata?: "left" | "center" | "right"; tengah?: boolean })
  | (Kotak & { jenis: "foto"; data: string })
  | { jenis: "tabel"; y: number; baris: string[][]; kolom: number[] };
type Halaman = { latar?: string; unsur: Unsur[] };
type Angka = [string | number, string, string?];

/** Helvetica bawaan PDF hanya mengenal huruf Latin dasar; tanda lain diganti atau dibuang supaya tidak menjadi huruf acak. */
const latin = (s: string) => s.replace(/≤/g, "<=").replace(/≥/g, ">=").replace(/[‐‑]/g, "-").replace(/→/g, "->").replace(/[^\u0020-\u007e\u00a0-\u00ff–—‘’“”•…]/g, "");
const p1 = (isi: string): Potongan[] => [{ jenis: "p", isi }];
const BARIS = 1.22;

/** Pecah teks menjadi baris pada ukuran tertentu; dipakai PDF, dan untuk memilih ukuran huruf yang muat di kedua berkas. */
function susun(doc: jsPDF, isi: Potongan[], w: number, ukuran: number, tebal?: boolean) {
  doc.setFont("helvetica", tebal ? "bold" : "normal").setFontSize(ukuran);
  const inden = (ukuran / 72) * 1.1, baris: { t: string; x: number; poin?: boolean; akhir?: boolean }[] = [];
  const pecah = (t: string, x: number, poin?: boolean) => (doc.splitTextToSize(latin(t) || " ", w - x) as string[]).forEach((b, i, a) => baris.push({ t: b, x, poin: poin && i === 0, akhir: i === a.length - 1 }));
  for (const k of isi) if (k.jenis === "p") pecah(k.isi, 0); else k.isi.forEach((t) => pecah(t, inden, true));
  const tinggi = (ukuran / 72) * BARIS, sela = isi.length > 1 || isi[0]?.jenis === "ul" ? 0.1 : 0;
  return { baris, tinggi, sela, total: baris.length * tinggi + baris.filter((b) => b.akhir).length * sela };
}
function ukuranMuat(doc: jsPDF, u: { isi: Potongan[]; w: number; h: number; ukuran: number; tebal?: boolean }) {
  let n = u.ukuran; while (n > 9 && susun(doc, u.isi, u.w, n, u.tebal).total > u.h) n -= 1; return n;
}

function halaman(d: DataPresentasi, dek: Dek, foto: Buffer | null): Halaman[] {
  const waktu = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date(d.waktu));
  const sub = d.unit ? `Data unit ${d.unit} · ${waktu}` : `Data EMAS · ${waktu}`, pr = d.profil, persen = (v: number | null) => (v == null ? "—" : `${v}%`);
  const hasil: Halaman[] = [];
  const baru = (judul: string, bawah?: string) => {
    const u: Unsur[] = [{ jenis: "bidang", x: 0, y: 0, w: 0.18, h: T, warna: BIRU }];
    if (judul) u.push({ jenis: "teks", x: KIRI, y: 0.4, w: LEBAR, h: 0.9, isi: p1(judul), ukuran: 32, tebal: true, warna: TUA, tengah: true });
    if (bawah) u.push({ jenis: "teks", x: KIRI, y: 1.27, w: LEBAR, h: 0.35, isi: p1(bawah), ukuran: 14, warna: ABU });
    hasil.push({ unsur: u });
    u.push({ jenis: "teks", x: 12, y: 6.98, w: 0.8, h: 0.3, isi: p1(String(hasil.length)), ukuran: 10, warna: ABU, rata: "right" });
    return u;
  };
  const angka = (u: Unsur[], isi: Angka[], y = 1.9) => {
    const kol = isi.length === 4 ? 4 : Math.min(isi.length, 3), w = (LEBAR - (kol - 1) * 0.3) / kol;
    isi.forEach(([v, k, warna], i) => {
      const x = KIRI + (i % kol) * (w + 0.3), yy = y + Math.floor(i / kol) * 1.75;
      u.push({ jenis: "bidang", x, y: yy, w, h: 1.55, warna: MUDA, bulat: true },
        { jenis: "teks", x: x + 0.1, y: yy + 0.12, w: w - 0.2, h: 0.8, isi: p1(String(v)), ukuran: 36, tebal: true, warna: warna ?? TUA, rata: "center", tengah: true },
        { jenis: "teks", x: x + 0.1, y: yy + 0.97, w: w - 0.2, h: 0.45, isi: p1(k), ukuran: 13, warna: ABU, rata: "center" });
    });
    return y + Math.ceil(isi.length / kol) * 1.75;
  };
  const tabel = (u: Unsur[], baris: string[][], y: number, kolom: number[]) => { u.push({ jenis: "tabel", y, baris, kolom }); return y + baris.length * TINGGI_BARIS; };
  const catatan = (u: Unsur[], t: string, y: number) => { const a = Math.min(y + 0.15, 6); if (t) u.push({ jenis: "teks", x: KIRI, y: a, w: LEBAR, h: 6.85 - a, isi: uraiTeks(t), ukuran: 18, warna: TUA }); };

  for (const x of dek.slide.filter((s) => s.tampil)) {
    const judul = x.judul || judulBawaan(x.id);
    if (x.id === "pembuka") {
      hasil.push({ latar: TUA, unsur: [
        { jenis: "teks", x: KIRI, y: 1.5, w: LEBAR, h: 1.4, isi: p1("EMAS"), ukuran: 80, tebal: true, warna: PUTIH, rata: "center", tengah: true },
        { jenis: "teks", x: KIRI, y: 3, w: LEBAR, h: 0.9, isi: p1(x.judul || "Elektromedik: Manajemen Alat dan Servis"), ukuran: 24, warna: PUTIH, rata: "center", tengah: true },
        { jenis: "teks", x: KIRI, y: 4.1, w: LEBAR, h: 2.6, isi: uraiTeks(x.teks || "Unit Elektromedik · RSUD Cipayung").flatMap((b) => (b.jenis === "p" ? [b] : b.isi.flatMap(p1))), ukuran: 18, warna: "CBD5E1", rata: "center" }] });
      continue;
    }
    if (!adalahBawaan(x.id)) {
      const y = x.judul ? 1.6 : 0.8;
      baru(x.judul).push({ jenis: "teks", x: KIRI, y, w: LEBAR, h: 6.8 - y, isi: uraiTeks(x.teks), ukuran: 24, warna: TUA }); continue;
    }
    if (x.id === "kenal" || x.id === "tugas" || x.id === "pegawai" || x.id === "kerja") {
      if (!pr) continue;
      const u = baru(x.id === "kenal" ? x.judul : judul);
      if (x.id === "kenal") {
        if (foto) u.push({ jenis: "foto", x: (L - 2.4) / 2, y: 1.45, w: 2.4, h: 2.4, data: `data:image/jpeg;base64,${foto.toString("base64")}` });
        const y = foto ? 4.05 : 2.6;
        u.push({ jenis: "teks", x: KIRI, y, w: LEBAR, h: 0.9, isi: p1(pr.nama), ukuran: 36, tebal: true, warna: TUA, rata: "center", tengah: true },
          { jenis: "teks", x: KIRI, y: y + 0.95, w: LEBAR, h: 0.45, isi: p1([pr.jabatan, pr.unit].filter(Boolean).join(" · ")), ukuran: 18, warna: ABU, rata: "center" });
        if (x.teks) u.push({ jenis: "teks", x: KIRI, y: y + 1.5, w: LEBAR, h: 6.85 - y - 1.5, isi: uraiTeks(x.teks), ukuran: 18, warna: TUA, rata: "center" });
      } else if (x.id === "tugas") catatan(u, x.teks, tabel(u, barisTugas(pr), 1.6, [3.6, 8.3]));
      else if (x.id === "pegawai") catatan(u, x.teks, tabel(u, [["Pangkat / golongan", pr.nilai.pangkat ?? "Belum diisi"]], 1.6, [3.6, 8.3]));
      else { const y = angka(u, pr.angka.map((a): Angka => [a.v, a.k]), 1.6); catatan(u, x.teks, pr.tugas.length && y < 4 ? tabel(u, pr.tugas.map((t) => [t.nomor, t.nama, t.status]), y + 0.1, [2.8, 7.1, 2]) : y); }
      continue;
    }
    const u = baru(judul, sub);
    if (x.id === "alat") catatan(u, x.teks, angka(u, [[d.alat, "alat aktif"], [d.tidakOperasi, "tidak beroperasi", d.tidakOperasi ? MERAH : undefined], ...d.kondisi.map(([k, v]): Angka => [v, `kondisi ${k.toLowerCase()}`])]));
    else if (x.id === "em") catatan(u, x.teks, angka(u, [[d.dinilai, "alat sudah dinilai"], [d.program, `masuk program (EM ≥ ${d.ambang})`, BIRU], [`${d.alat ? Math.round((d.dinilai / d.alat) * 100) : 0}%`, "cakupan penilaian"]]));
    else if (x.id === "jadwal") catatan(u, x.teks, angka(u, [[d.jatuhTempo, "jadwal ≤ 30 hari"], [d.terlambat, "terlambat", d.terlambat ? MERAH : undefined], [persen(d.kpi.kepatuhanPm), "kepatuhan PM bulan ini"]]));
    else if (x.id === "keluhan") { const y = angka(u, [[d.keluhanBaru, "keluhan baru"], [d.woTerbuka, "perintah kerja berjalan"]]); catatan(u, x.teks, d.perbaikan.length ? tabel(u, d.perbaikan.slice(0, x.teks ? 4 : 6).map((w) => [w.nomor, w.nama, w.prioritas]), y + 0.1, [2.8, 7.1, 2]) : y); }
    else catatan(u, x.teks, angka(u, [[d.kpi.tanggap, "waktu tanggap"], [d.kpi.mttr, "MTTR"], [d.kpi.downtime, `downtime (${d.kpi.korektif} perbaikan)`], [persen(d.kpi.tepatWaktu), "selesai tepat waktu"]]));
  }
  return hasil;
}
const TINGGI_BARIS = 0.52;
const kertas = () => new jsPDF({ orientation: "landscape", unit: "in", format: [L, T] });
/** Isi sel satu baris saja; kepanjangan dipotong dengan "…" agar tinggi tabel tetap. */
const sel = (doc: jsPDF, t: string, w: number) => { doc.setFont("helvetica", "normal").setFontSize(15); let s = t; if (doc.getTextWidth(latin(s)) <= w) return s; while (s && doc.getTextWidth(latin(`${s}…`)) > w) s = s.slice(0, -1); return `${s.trimEnd()}…`; };

export async function pptxEmas(d: DataPresentasi, dek: Dek, foto: Buffer | null): Promise<Buffer> {
  const p = new PptxGenJS(), ukur = kertas();
  p.layout = "LAYOUT_WIDE"; p.title = "Presentasi EMAS"; p.company = "RSUD Cipayung"; p.author = d.profil?.nama ?? "EMAS";
  for (const h of halaman(d, dek, foto)) {
    const s = p.addSlide(); if (h.latar) s.background = { color: h.latar };
    for (const u of h.unsur) {
      if (u.jenis === "bidang") s.addShape(u.bulat ? p.ShapeType.roundRect : p.ShapeType.rect, { x: u.x, y: u.y, w: u.w, h: u.h, fill: { color: u.warna }, line: { color: u.warna }, ...(u.bulat ? { rectRadius: 0.12 } : {}) });
      else if (u.jenis === "foto") s.addImage({ data: u.data, x: u.x, y: u.y, w: u.w, h: u.h, rounding: true });
      else if (u.jenis === "tabel") s.addTable(u.baris.map((r) => r.map((c, i) => ({ text: sel(ukur, c, u.kolom[i] - 0.25), options: { bold: i === 0, color: i === 0 ? ABU : TUA } }))), { x: KIRI, y: u.y, w: LEBAR, colW: u.kolom, rowH: TINGGI_BARIS, fontFace: "Arial", fontSize: 15, border: { type: "solid", pt: 0.5, color: "CBD5E1" }, margin: 0.09, valign: "middle" });
      else {
        const baris = u.isi.flatMap((k) => (k.jenis === "p" ? [{ t: k.isi, poin: false }] : k.isi.map((t) => ({ t, poin: true }))));
        if (baris.length) s.addText(baris.map((b, i) => ({ text: b.t, options: { ...(b.poin ? { bullet: true } : {}), breakLine: i < baris.length - 1 } })), { x: u.x, y: u.y, w: u.w, h: u.h, margin: 0, fontFace: "Arial", fontSize: ukuranMuat(ukur, u), bold: u.tebal, color: u.warna, align: u.rata ?? "left", valign: u.tengah ? "middle" : "top", paraSpaceAfter: baris.length > 1 ? 7 : 0 });
      }
    }
  }
  return (await p.write({ outputType: "nodebuffer" })) as Buffer;
}

export function pdfEmas(d: DataPresentasi, dek: Dek, foto: Buffer | null): Buffer {
  const doc = kertas(), rgb = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  doc.setProperties({ title: "Presentasi EMAS", author: latin(d.profil?.nama ?? "EMAS") });
  halaman(d, dek, foto).forEach((h, no) => {
    if (no) doc.addPage([L, T], "landscape");
    if (h.latar) { doc.setFillColor(...rgb(h.latar)); doc.rect(0, 0, L, T, "F"); }
    for (const u of h.unsur) {
      if (u.jenis === "bidang") { doc.setFillColor(...rgb(u.warna)); if (u.bulat) doc.roundedRect(u.x, u.y, u.w, u.h, 0.12, 0.12, "F"); else doc.rect(u.x, u.y, u.w, u.h, "F"); }
      else if (u.jenis === "foto") { doc.saveGraphicsState(); doc.circle(u.x + u.w / 2, u.y + u.h / 2, u.w / 2, null); doc.clip(); doc.discardPath(); doc.addImage(u.data, "JPEG", u.x, u.y, u.w, u.h); doc.restoreGraphicsState(); }
      else if (u.jenis === "tabel") {
        doc.setDrawColor(203, 213, 225).setLineWidth(0.007);
        u.baris.forEach((r, i) => { let x = KIRI; r.forEach((c, k) => { const y = u.y + i * TINGGI_BARIS, isi = latin(sel(doc, c, u.kolom[k] - 0.25)); doc.rect(x, y, u.kolom[k], TINGGI_BARIS); doc.setFont("helvetica", k ? "normal" : "bold").setFontSize(15).setTextColor(...rgb(k ? TUA : ABU)); doc.text(isi, x + 0.12, y + TINGGI_BARIS / 2 + 0.07); x += u.kolom[k]; }); });
      } else if (u.isi.length) {
        const n = ukuranMuat(doc, u), b = susun(doc, u.isi, u.w, n, u.tebal), rata = u.rata ?? "left", daftar = b.baris.some((z) => z.x);
        let y = u.y + (u.tengah ? Math.max(0, (u.h - b.total) / 2) : 0) + (n / 72) * 0.95;
        doc.setTextColor(...rgb(u.warna));
        for (const z of b.baris) {
          const kiri = rata === "left" || daftar; // daftar berpoin selalu rata kiri
          if (z.poin) doc.text("•", u.x + z.x * 0.3, y);
          doc.text(z.t, kiri ? u.x + z.x : rata === "center" ? u.x + u.w / 2 : u.x + u.w, y, { align: kiri ? "left" : rata });
          y += b.tinggi + (z.akhir ? b.sela : 0);
        }
      }
    }
  });
  return Buffer.from(doc.output("arraybuffer"));
}
