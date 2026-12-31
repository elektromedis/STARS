import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { cukup, type Peran } from "./peran";
import { sesiBacaBerlaku } from "./imms-sesi";
import { HALAMAN_GANTI_SANDI, wajibGantiSandi } from "./wajib-sandi";

/** Rute STARS yang dipakai halaman EMAS sendiri (label alat, KIR, PDF penghapusan). */
const API_UNTUK_EMAS = /^\/api\/admin\/(alat\/label|kir\/[^/]+|htm\/penghapusan\/[^/]+)$/;

/** Untuk halaman: pastikan sudah login dan peran mencukupi; kalau tidak, alihkan. */
export async function sesiHalaman(minimal: Peran = "Viewer") {
  const s = await auth();
  if (!s?.user) redirect("/login");
  if (s.user.peran === "Tamu" || s.user.peran === "Dosen") redirect("/imms?ditolak=" + encodeURIComponent("akun STARS")); // tautan pratinjau hanya untuk EMAS
  if (!cukup(s.user.peran, minimal)) redirect(`/admin?ditolak=${encodeURIComponent(minimal)}`);
  if (!(await sesiBacaBerlaku(s.user.peran, s.user.id))) redirect("/login");
  if (await wajibGantiSandi(s.user.id)) redirect(HALAMAN_GANTI_SANDI);
  const path = (await headers()).get("x-stars-path");
  if (path && path !== "/admin") {
    const { bolehMenu } = await import("./role");
    if (!(await bolehMenu(s.user.id, path))) redirect(`/admin?ditolak=${encodeURIComponent("menu ini (dimatikan untuk peran Anda)")}`);
  }
  return s;
}

/** Untuk Route Handler: kembalikan sesi, atau NextResponse 401/403 yang tinggal di-return. */
export async function sesiApi(minimal: Peran = "Viewer") {
  const s = await auth();
  if (!s?.user) return { sesi: null, tolak: NextResponse.json({ error: "Autentikasi diperlukan." }, { status: 401 }) };
  if (!cukup(s.user.peran, minimal)) return { sesi: null, tolak: NextResponse.json({ error: `Peran ${minimal} atau lebih tinggi diperlukan.` }, { status: 403 }) };
  if (!(await sesiBacaBerlaku(s.user.peran, s.user.id))) return { sesi: null, tolak: NextResponse.json({ error: "Sesi berakhir. Silakan masuk lagi." }, { status: 401 }) };
  if (await wajibGantiSandi(s.user.id)) return { sesi: null, tolak: NextResponse.json({ error: "Ganti sandi awal dulu." }, { status: 403 }) };
  // Peran yang seluruh menu Admin STARS-nya OFF (mis. Pengguna Ruangan) juga tidak boleh lewat rute API-nya.
  const path = (await headers()).get("x-stars-path") ?? "";
  if (/^\/(api\/)?admin(\/|$)/.test(path) && !API_UNTUK_EMAS.test(path)) {
    const { aksesPengguna } = await import("./role");
    const a = await aksesPengguna(s.user.id);
    if (a && Object.entries(a.menu).every(([h, on]) => !h.startsWith("/admin") || !on)) return { sesi: null, tolak: NextResponse.json({ error: "Peran Anda tidak memakai Admin STARS." }, { status: 403 }) };
  }
  return { sesi: s, tolak: null };
}

/** Untuk Route Handler GET yang dipakai halaman EMAS: seperti sesiApi, ditambah dosen (baca saja) selama akun atau Mode Dosennya masih berlaku. */
export async function sesiBacaEmas(minimal: Peran = "Viewer") {
  const r = await sesiApi(minimal);
  if (!r.tolak) return r;
  const s = await auth();
  if (s?.user?.peran !== "Dosen" || !(await sesiBacaBerlaku(s.user.peran, s.user.id)) || (await wajibGantiSandi(s.user.id))) return r;
  return { sesi: s, tolak: null };
}
