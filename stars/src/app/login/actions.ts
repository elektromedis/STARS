"use server";

import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { tujuanAman } from "@/lib/alamat";
import { googleSiap } from "@/lib/masuk-google";

export type StatusLogin = { error?: string } | undefined;

/**
 * Login lalu kembali ke path tujuan secara RELATIF, sehingga pengguna tetap di alamat yang sedang dipakai
 * (localhost, IP LAN, atau https Tailscale) — tidak dilempar ke AUTH_URL/localhost.
 */
export async function masuk(_sebelumnya: StatusLogin, formData: FormData): Promise<StatusLogin> {
  const tujuan = tujuanAman(formData.get("callbackUrl"));
  try {
    await signIn("credentials", { email: formData.get("email"), password: formData.get("password"), redirect: false });
  } catch (e) {
    if (e instanceof AuthError) {
      return { error: "Email/nama pengguna atau sandi salah, akun belum disetujui Admin/nonaktif/terkunci, atau terlalu banyak percobaan. Coba lagi dalam beberapa menit." };
    }
    throw e;
  }
  redirect(tujuan);
}

/** Tombol "Lanjutkan dengan Google" di EMAS: ke halaman Google, lalu kembali ke /imms bila akunnya disetujui. */
export async function masukGoogle() {
  if (!googleSiap()) redirect("/imms/login");
  await signIn("google", { redirectTo: "/imms" }, { prompt: "select_account" });
}

export async function keluar() {
  await signOut({ redirect: false });
  redirect("/");
}
