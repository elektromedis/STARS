import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { namaPelapor } from "@/lib/pelapor";
import { prisma } from "@/lib/prisma";
import { ipDari } from "@/lib/audit";
import { batasi } from "@/lib/rate-limit";
import { sesiBacaEmas } from "@/lib/sesi";
import { laporanKerusakanPdf, type GambarPdf, type TteWr } from "@/lib/pdf-wr";
import { folderPermintaan } from "@/lib/lapor-simpan";
import { folderBukti } from "@/lib/bukti-simpan";
import { muatTtdCoret } from "@/lib/ttd-coret";
import { tteUntuk } from "@/lib/tte";
import { alamatEmas, normalAlamat } from "@/lib/alamat";
import { PRIORITAS_WHO } from "@/lib/imms";
import { statusLaporan, statusUsulan } from "@/lib/perintah-batal";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const sama = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

async function gambar(folder: string, nama: string | null | undefined): Promise<GambarPdf | null> {
  if (!nama || !/^[\w-]+\.(jpe?g|png)$/i.test(nama)) return null;
  try { return { data: await readFile(join(folder, nama)), jenis: /\.png$/i.test(nama) ? "PNG" : "JPEG" }; } catch { return null; }
}

const JABATAN: Record<string, string> = { Teknisi: "Teknisi Elektromedis", Pelapor: "Pelapor", PelaporLapor: "Pelapor (TTE saat melapor)", KepalaRuangan: "Penanggung jawab ruangan" };
/** Identitas TTE lama berisi email yang disamarkan: jangan dicetak, pakai nama jabatan. */
const jabatan = (peran: string, identitas: string | null) => (identitas && !/[@•]/.test(identitas) ? identitas : JABATAN[peran] ?? null);

/**
 * GET /api/lapor/<nomor>/pdf?kode=<kodeLacak> — PDF Laporan Kerusakan Alat (dokumen EMAS, Unit Elektromedik).
 * Akses: pemegang kode lacak (pelapor & penerima pesan WhatsApp-nya) atau petugas yang login (Viewer ke atas).
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ nomor: string }> }) {
  const b = batasi(`lapor-pdf:${ipDari(req.headers) ?? "lokal"}`, 60, 10 * 60 * 1000);
  if (!b.boleh) return NextResponse.json({ error: "Terlalu sering. Coba lagi sebentar." }, { status: 429 });
  const nomor = decodeURIComponent((await params).nomor).slice(0, 40);
  const kode = req.nextUrl.searchParams.get("kode")?.slice(0, 40) ?? "";
  const l = await prisma.permintaanKerja.findUnique({
    where: { nomor },
    include: {
      unitKerja: { select: { nama: true } },
      alat: { select: { kode: true, merek: true, model: true, nomorSeri: true, garansiSampai: true, kontrakServis: true, kontrakServisSampai: true, penyediaServis: true, penanggungJawab: true } },
      lampiran: { select: { jenis: true, berkas: true }, orderBy: { createdAt: "asc" } },
      perintah: { include: { teknisi: { select: { nama: true } }, lampiran: { select: { jenis: true, berkas: true }, orderBy: { createdAt: "asc" } } } },
    },
  });
  const bolehKode = !!(l?.kodeLacak && kode && sama(l.kodeLacak, kode));
  if (!l || !(bolehKode || !(await sesiBacaEmas("Viewer")).tolak)) return NextResponse.json({ error: "Laporan tidak ditemukan atau kode tidak cocok." }, { status: 404 });

  const sebelum = (await gambar(folderPermintaan(), l.foto)) ?? (await gambar(folderBukti(), l.lampiran.find((x) => x.jenis === "foto" && /\.(jpe?g|png)$/i.test(x.berkas))?.berkas));
  const fotoSesudah = l.perintah?.lampiran.find((x) => x.jenis === "foto" && /\.(jpe?g|png)$/i.test(x.berkas));
  const sesudah = await gambar(folderBukti(), fotoSesudah?.berkas);
  const coret = await muatTtdCoret(l.ttdPelapor);

  // Dokumen milik EMAS: QR verifikasi & tautan lacak menunjuk ke alamat EMAS (cadangan: alamat STARS / alamat yang dibuka).
  const emas = alamatEmas(req.headers);
  const dasar = emas ? `${emas}/imms` : normalAlamat(process.env.STARS_URL_PUBLIK) ?? req.nextUrl.origin;
  const ttd = await tteUntuk(l.nomor);
  const keTte = (t: Awaited<ReturnType<typeof tteUntuk>>["teknisi"]): TteWr | null =>
    t ? { nama: t.nama, jabatan: jabatan(t.peran, t.identitas), waktu: t.waktu, token: t.token, url: `${dasar}/verifikasi?t=${encodeURIComponent(t.token)}` } : null;
  const kini = l.createdAt;
  const w = l.perintah;
  const pdf = laporanKerusakanPdf({
    nomor: l.nomor, createdAt: l.createdAt, status: statusLaporan(l), prioritas: l.prioritas, prioritasLabel: PRIORITAS_WHO[l.prioritas]?.label ?? null,
    namaAlat: l.namaAlat, keluhan: l.keluhan, pelapor: l.pelapor, pelaporLengkap: namaPelapor(l), kontak: l.kontak, unit: l.unitKerja?.nama ?? null, lokasi: l.lokasi,
    catatanPetugas: l.catatanPetugas, adaVideo: !!l.video,
    jumlahBuktiLain: l.lampiran.length + (w?.lampiran.length ?? 0) - (sebelum && !l.foto ? 1 : 0) - (sesudah ? 1 : 0),
    alat: l.alat ? {
      kode: l.alat.kode, merek: l.alat.merek, model: l.alat.model, nomorSeri: l.alat.nomorSeri,
      garansi: l.alat.garansiSampai ? l.alat.garansiSampai >= kini : null,
      kontrak: l.alat.kontrakServis ? !l.alat.kontrakServisSampai || l.alat.kontrakServisSampai >= kini : null,
      penyediaServis: l.alat.penyediaServis, penanggungJawab: l.alat.penanggungJawab,
    } : null,
    wo: w ? {
      nomor: w.nomor, jenis: w.jenis, status: w.status, teknisi: w.teknisi?.nama ?? ttd.teknisi?.nama ?? null, analisis: w.analisis, pelaksana: w.pelaksana,
      tindakan: w.tindakan, sukuCadang: w.sukuCadang, biaya: w.biaya, perluSukuCadang: w.perluSukuCadang, usulanStatus: statusUsulan(w),
      ujiFungsi: w.ujiFungsi, tanggapanPada: w.analisisPada ?? w.tanggapanPada, tanggalMulai: w.tanggalMulai, tanggalSelesai: w.tanggalSelesai,
      hasilRuangan: w.hasilRuangan, hasilRuanganPada: w.hasilRuanganPada,
    } : null,
    fotoSebelum: sebelum, fotoSesudah: sesudah,
    ttd: { pelaporCoret: coret ? { data: coret, jenis: "PNG" } : null, pelapor: keTte(ttd.pelapor ?? ttd.pelaporLapor), teknisi: keTte(ttd.teknisi), penanggungJawab: keTte(ttd.penanggungJawab) },
    alamatLacak: emas ? `${emas}/imms/riwayat` : `${dasar}/riwayat`,
  });
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${req.nextUrl.searchParams.get("unduh") === "1" ? "attachment" : "inline"}; filename="Laporan-Kerusakan-${l.nomor}-EMAS.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
