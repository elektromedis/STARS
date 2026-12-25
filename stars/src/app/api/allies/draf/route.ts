import { NextResponse, type NextRequest } from "next/server";
import { aksesAllies } from "@/lib/allies-akses";
import { batalkanDraf, setujuiDraf } from "@/lib/allies-draf";
import { batasi } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Tombol Setuju / Batal pada draf. Hanya pemilik draf, hanya dari halaman situs ini sendiri. */
export async function POST(req: NextRequest) {
  const asal = req.headers.get("origin"), host = (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? "").split(",")[0].trim();
  // Sebagian browser tidak mengirim Origin untuk permintaan ke situs sendiri; Sec-Fetch-Site tidak bisa dipalsukan halaman lain.
  let sama = req.headers.get("sec-fetch-site") === "same-origin";
  if (asal) try { sama = new URL(asal).host === host; } catch { sama = false; }
  if (!sama || !req.headers.get("content-type")?.startsWith("application/json")) return NextResponse.json({ error: "Permintaan ditolak." }, { status: 403 });
  const akses = await aksesAllies();
  if (!akses?.id) return NextResponse.json({ error: "Masuk dulu." }, { status: 401 });
  if (!batasi(`allies-draf:${akses.id}`, 20, 60_000).boleh) return NextResponse.json({ error: "Terlalu cepat; tunggu sebentar." }, { status: 429 });
  const j = (await req.json().catch(() => null)) as { id?: unknown; setuju?: unknown; isian?: unknown } | null;
  const id = Number(j?.id);
  if (!Number.isInteger(id) || id <= 0 || typeof j?.setuju !== "boolean") return NextResponse.json({ error: "Format salah." }, { status: 400 });
  if (!j.setuju) { await batalkanDraf(akses, id); return NextResponse.json({ ok: true }); }
  const h = await setujuiDraf(akses, id, j.isian && typeof j.isian === "object" ? (j.isian as Record<string, unknown>) : {});
  return NextResponse.json(h, { status: h.ok ? 200 : 409 });
}
