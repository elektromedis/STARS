import { NextRequest } from "next/server";
import { handlers } from "@/auth";
import { asalPermintaan } from "@/lib/alamat";

const KEMBALI_GOOGLE = "/api/auth/callback/google";

/**
 * Kepulangan dari Google memakai alamat yang dilihat browser: di Docker req.url bisa berisi 0.0.0.0:3000, sehingga
 * redirect_uri dan nama cookie tidak cocok. Kegagalan kembali ke halaman Masuk EMAS, bukan halaman galat bawaan.
 */
export async function GET(req: NextRequest) {
  if (req.nextUrl.pathname !== KEMBALI_GOOGLE) return handlers.GET(req);
  const asal = asalPermintaan(req.headers, req.nextUrl.origin);
  const r = await handlers.GET(new NextRequest(new URL(KEMBALI_GOOGLE + req.nextUrl.search, asal), { headers: req.headers }));
  const ke = r.headers.get("location");
  if (r.status < 400 && !(ke && /^\/(login|api\/auth\/(error|signin))$/.test(new URL(ke, asal).pathname))) return r;
  const h = new Headers({ location: `${asal}/imms/login?google=gagal` });
  for (const c of r.headers.getSetCookie()) h.append("set-cookie", c);
  return new Response(null, { status: 302, headers: h });
}

export const { POST } = handlers;
export const runtime = "nodejs";
