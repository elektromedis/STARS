"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { masukGoogle } from "@/app/login/actions";
import { useBahasa } from "@/lib/bahasa";

/** Dua tab berupa tautan, sehingga Masuk dan Daftar punya alamat sendiri. */
export function TabMasuk({ aktif }: { aktif: "masuk" | "daftar" }) {
  const { t } = useBahasa();
  return (
    <nav className="mk-tab" aria-label={t("Masuk atau daftar", "Sign in or register")}>
      <Link href="/imms/login" replace aria-current={aktif === "masuk" ? "page" : undefined}>{t("Masuk", "Sign in")}</Link>
      <Link href="/imms/daftar" replace aria-current={aktif === "daftar" ? "page" : undefined}>{t("Daftar", "Register")}</Link>
    </nav>
  );
}

export function Kolom({ label, bantu, ...p }: { label: string; bantu?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return <div className="mk-kolom"><label htmlFor={id}>{label}</label><input id={id} className="mk-isian" aria-describedby={bantu ? `${id}b` : undefined} {...p} />{bantu && <small id={`${id}b`}>{bantu}</small>}</div>;
}

export function KolomSandi({ label, bantu, ...p }: { label: string; bantu?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">) {
  const { t } = useBahasa();
  const id = useId(), [lihat, setLihat] = useState(false);
  return (
    <div className="mk-kolom">
      <label htmlFor={id}>{label}</label>
      <div className="mk-sandi">
        <input id={id} className="mk-isian" type={lihat ? "text" : "password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={bantu ? `${id}b` : undefined} {...p} />
        <button type="button" onClick={() => setLihat((v) => !v)} aria-pressed={lihat} aria-label={lihat ? t("Sembunyikan kata sandi", "Hide password") : t("Tampilkan kata sandi", "Show password")}>{lihat ? <EyeOff aria-hidden /> : <Eye aria-hidden />}</button>
      </div>
      {bantu && <small id={`${id}b`}>{bantu}</small>}
    </div>
  );
}

const LogoGoogle = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden>
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);

/** "Atau lanjut dengan": Google bila kuncinya terpasang di server, dan jalan tanpa akun yang selalu ada. */
export function LanjutDengan({ google }: { google: boolean }) {
  const { t } = useBahasa();
  return (
    <>
      <p className="mk-pemisah"><span>{google ? t("Atau lanjut dengan", "Or continue with") : t("Atau lanjut tanpa akun", "Or continue without an account")}</span></p>
      {google && <form action={masukGoogle}><button className="mk-tombol kedua"><LogoGoogle /> {t("Lanjutkan dengan Google", "Continue with Google")}</button></form>}
      {!google && <Link href="/imms/lapor" className="mk-tombol kedua">{t("Lapor kerusakan alat", "Report a broken device")}</Link>}
      <p className="mk-lain">{google && <><Link href="/imms/lapor">{t("Lapor kerusakan tanpa akun", "Report without an account")}</Link><i aria-hidden>·</i></>}<Link href="/imms/riwayat">{t("Lacak laporan", "Track a report")}</Link></p>
    </>
  );
}

export function KalimatSetuju({ daftar = false }: { daftar?: boolean }) {
  const { t } = useBahasa();
  const syarat = <Link href="/imms/syarat">{t("Syarat & Ketentuan", "Terms & Conditions")}</Link>, privasi = <Link href="/imms/privasi">{t("Kebijakan Privasi", "Privacy Policy")}</Link>;
  return <p className="mk-setuju">{daftar ? t("Dengan mendaftar, kamu setuju sama", "By registering, you agree to the") : t("Dengan masuk, kamu setuju sama", "By signing in, you agree to the")} {syarat} {t("dan", "and")} {privasi}.</p>;
}

const PESAN: Record<string, [string, string]> = {
  belum: ["Email Google itu belum punya akun EMAS. Isi pendaftaran di bawah, pakai email yang sama.", "That Google email has no EMAS account yet. Register below with the same email."],
  menunggu: ["Akunmu masih menunggu persetujuan Unit Elektromedik.", "Your account is still waiting for approval from the Electromedical Unit."],
  nonaktif: ["Akunmu sedang nonaktif. Hubungi Unit Elektromedik.", "Your account is inactive. Contact the Electromedical Unit."],
  terkunci: ["Akunmu terkunci sebentar karena sandi salah berkali-kali. Coba lagi 15 menit lagi.", "Your account is locked for now after several wrong passwords. Try again in 15 minutes."],
  tolak: ["Akun Google itu tidak bisa dipakai di sini. Masuk pakai kata sandi.", "That Google account cannot be used here. Sign in with your password."],
  gagal: ["Masuk dengan Google tidak selesai. Coba lagi, atau pakai kata sandi.", "Google sign-in did not finish. Try again, or use your password."],
  tamu: ["Tautan pratinjau tidak berlaku atau sudah dicabut. Minta tautan baru ke Admin elektromedis.", "This preview link has expired or was revoked. Ask the admin for a new one."],
};
export function PesanMasuk({ kode }: { kode?: string }) {
  const { t } = useBahasa();
  const p = kode && Object.hasOwn(PESAN, kode) ? PESAN[kode] : null;
  return p ? <p className="mk-pesan" role="alert">{t(...p)}</p> : null;
}
