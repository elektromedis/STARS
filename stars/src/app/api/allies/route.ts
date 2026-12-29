import { NextResponse, type NextRequest } from "next/server";
import { aksesAllies } from "@/lib/allies-akses";
import { saranAwal, tanyaAsisten } from "@/lib/allies-asisten";
import { KARYAWAN, type IdKaryawan } from "@/lib/allies-karyawan";
import { tandaAkun } from "@/lib/allies-tanda";
import { bolehDataAsli, labelOtak, ujiTersedia, type Riwayat } from "@/lib/allies-otak";
import { ipDari } from "@/lib/audit";
import { batasi } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 300;
const TANPA_SIMPAN = { headers: { "Cache-Control": "no-store" } };

/** Keadaan asisten untuk akun yang sedang masuk (tombol mengambang hanya tampil bila masuk = true). */
export async function GET() {
  const a = await aksesAllies();
  if (!a) return NextResponse.json({ masuk: false }, TANPA_SIMPAN);
  const ai = bolehDataAsli() && !a.bacaSaja;
  return NextResponse.json({ masuk: true, akun: tandaAkun(a), nama: a.nama.split(/[ ,]/)[0], saran: saranAwal(a), draf: a.aksi.length > 0, ai, label: ai ? labelOtak() : "Tanpa AI · mesin aturan", uji: a.superAdmin && ujiTersedia() }, TANPA_SIMPAN);
}

/** Tanya ALLIES. Wajib masuk; hak akses mengikuti akun. Percakapan tidak disimpan di server, hanya draf yang disiapkan. */
export async function POST(req: NextRequest) {
  const ip = ipDari(req.headers) ?? "lokal", akses = await aksesAllies();
  if (!akses) return NextResponse.json({ error: "Masuk dulu untuk bertanya ke ALLIES." }, { status: 401 });
  if (!batasi(`allies:${akses.id ?? ip}`, 40, 60_000).boleh) return NextResponse.json({ error: "Terlalu banyak pertanyaan; tunggu sebentar." }, { status: 429 });
  let pesan = "", riwayat: Riwayat = [], karyawan: IdKaryawan = "umum", uji = false;
  try {
    const j = (await req.json()) as { pesan?: unknown; riwayat?: unknown; karyawan?: unknown; uji?: unknown; akun?: unknown };
    // Panel masih memegang obrolan akun sebelumnya: jangan dijawab, minta browser menyegarkan panelnya.
    if (typeof j.akun === "string" && j.akun !== tandaAkun(akses)) return NextResponse.json({ error: "Akun berganti. Tanyakan lagi." }, { status: 409, ...TANPA_SIMPAN });
    pesan = typeof j.pesan === "string" ? j.pesan.trim().slice(0, 500) : "";
    uji = j.uji === true;
    if (KARYAWAN.some((k) => k.id === j.karyawan)) karyawan = j.karyawan as IdKaryawan;
    if (Array.isArray(j.riwayat)) {
      riwayat = j.riwayat.slice(-8).flatMap((m: { peran?: unknown; teks?: unknown }) => ((m?.peran === "user" || m?.peran === "assistant") && typeof m.teks === "string" && m.teks.trim() ? [{ peran: m.peran, teks: m.teks.slice(0, 3000) }] : []));
      while (riwayat[0]?.peran === "assistant") riwayat.shift();
    }
  } catch {
    return NextResponse.json({ error: "Format salah." }, { status: 400 });
  }
  if (!pesan) return NextResponse.json({ error: "Tulis pertanyaannya dulu." }, { status: 400 });
  try {
    return NextResponse.json(await tanyaAsisten({ pesan, riwayat, akses, uji, karyawan, bolehAi: () => batasi(`allies-ai:${akses.kunci}`, 60, 3_600_000).boleh }), TANPA_SIMPAN);
  } catch (e) {
    console.error("[allies] gagal:", e instanceof Error ? e.name : "galat");
    return NextResponse.json({ error: "ALLIES gagal membaca data. Coba lagi." }, { status: 500 });
  }
}
