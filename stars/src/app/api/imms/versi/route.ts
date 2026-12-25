import { kenaliVersi, KUKI_LIHAT_VERSI } from "@/lib/emas-cms";

export const dynamic = "force-dynamic";

/** "Lihat dulu" di CMS Tampilan: versi dipasang di perangkat ini saja (kuki sesi), pengguna lain tidak terpengaruh. Tanpa v = kembali ke versi yang dipakai. */
export function GET(req: Request) {
  const v = kenaliVersi(new URL(req.url).searchParams.get("v"));
  // Alamat relatif: aplikasi berada di balik proksi, host asli tidak perlu ditebak.
  return new Response(null, { status: 303, headers: { Location: "/imms", "Cache-Control": "no-store", "Set-Cookie": `${KUKI_LIHAT_VERSI}=${v ?? ""}; Path=/; HttpOnly; SameSite=Lax${v ? "" : "; Max-Age=0"}` } });
}
