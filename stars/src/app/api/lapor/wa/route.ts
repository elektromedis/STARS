import { NextResponse, type NextRequest } from "next/server";
import { ipDari } from "@/lib/audit";
import { alamatEmas } from "@/lib/alamat";
import { batasi } from "@/lib/rate-limit";
import { tautanWa } from "@/lib/wa";
import { kontakAlat, pesanRuangan } from "@/lib/wa-ruangan";
import { sebutanKontak } from "@/lib/wa-ruangan-jenis";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * PUBLIK. Kontak ruangan tempat sebuah alat tercatat, untuk pelapor tanpa akun.
 *   GET ?alat=<id>         → { aktif, ada, sebutan, unit }; nomornya tidak disertakan
 *   GET ?alat=<id>&buka=1  → dialihkan ke WhatsApp dengan pesan yang sudah terisi
 * Dibatasi per alamat jaringan. Satu rumah sakit bisa memakai satu alamat, jadi batas bukanya dibuat longgar.
 */
export async function GET(req: NextRequest) {
  const buka = req.nextUrl.searchParams.get("buka") === "1", tanpaSimpan = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  const b = batasi(`lapor-wa${buka ? "-buka" : ""}:${ipDari(req.headers) ?? "lokal"}`, buka ? 40 : 300, 15 * 60 * 1000);
  if (!b.boleh) return NextResponse.json({ error: "Terlalu sering. Coba lagi sebentar, atau temui petugas di ruangan." }, { status: 429, headers: tanpaSimpan });
  const k = await kontakAlat(Number(req.nextUrl.searchParams.get("alat")));
  if (!k) return NextResponse.json({ error: "Alat tidak dikenal." }, { status: 404, headers: tanpaSimpan });
  if (!buka) return NextResponse.json({ aktif: k.sumber !== "mati", ada: Boolean(k.nomor), sebutan: sebutanKontak(k.sumber, k.unit), unit: k.unit }, { headers: tanpaSimpan });
  const formulir = `${alamatEmas(req.headers) ?? req.nextUrl.origin}/imms/lapor?alat=${encodeURIComponent(k.kode)}`;
  return NextResponse.redirect(k.nomor ? tautanWa(k.nomor, pesanRuangan(k, formulir)) : formulir, { status: 302, headers: tanpaSimpan });
}
