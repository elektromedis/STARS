"use client";

import { startTransition, useActionState } from "react";
import { masuk, type StatusLogin } from "@/app/login/actions";
import { useBahasa } from "@/lib/bahasa";
import { KalimatSetuju, Kolom, KolomSandi, LanjutDengan, PesanMasuk, TabMasuk } from "./kolom";

export function FormMasukEmas({ google, pesan, instansi }: { google: boolean; pesan?: string; instansi: string }) {
  const { t } = useBahasa();
  const [st, aksi, jalan] = useActionState<StatusLogin, FormData>(masuk, undefined);
  return (
    <>
      <h1>{t("Halo, selamat bertugas", "Hello, welcome back")}</h1>
      <p className="mk-sub">{t(`Masuk untuk mengelola alat elektromedik ${instansi}.`, `Sign in to manage medical equipment at ${instansi}.`)}</p>
      <TabMasuk aktif="masuk" />
      <PesanMasuk kode={pesan} />
      {/* onSubmit: isian tidak ikut kosong saat sandi salah. Tanpa JavaScript, action tetap bekerja. */}
      <form action={aksi} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => aksi(fd)); }}>
        <input type="hidden" name="callbackUrl" value="/imms" />
        <Kolom label={t("Email atau nama pengguna", "Email or username")} name="email" type="text" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={200} required autoComplete="username" placeholder="nama@email.com" />
        <KolomSandi label={t("Kata sandi", "Password")} bantu={t("Lupa sandi? Hubungi Unit Elektromedik untuk menyetel ulang.", "Forgot your password? Ask the Electromedical Unit to reset it.")} name="password" required maxLength={200} autoComplete="current-password" placeholder="••••••••" />
        {st?.error && <p className="mk-pesan" role="alert">{t(st.error, "Wrong email/username or password, the account is not approved yet, inactive or locked, or there were too many attempts. Try again in a few minutes.")}</p>}
        <button className="mk-tombol" disabled={jalan}>{jalan ? t("Memeriksa…", "Checking…") : t("Masuk", "Sign in")}</button>
      </form>
      <LanjutDengan google={google} />
      <KalimatSetuju />
    </>
  );
}
