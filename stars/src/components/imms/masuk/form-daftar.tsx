"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useId, useRef } from "react";
import { ChevronDown, CircleCheck } from "lucide-react";
import { daftar, type StatusAkun } from "@/app/login/akun-actions";
import { useBahasa } from "@/lib/bahasa";
import { KalimatSetuju, Kolom, KolomSandi, LanjutDengan, PesanMasuk, TabMasuk } from "./kolom";

/** Pesan galat aksi daftar() yang dipakai bersama STARS, untuk pilihan bahasa Inggris. */
const GALAT_EN: Record<string, string> = {
  "Nama minimal 2 huruf": "Name needs at least 2 letters",
  "Email tidak valid": "Email is not valid",
  "Isi jabatan/keperluan": "Fill in your position or purpose",
  "Sandi minimal 8 karakter": "Password needs at least 8 characters",
  "Sandi harus memuat huruf dan angka": "Password needs letters and numbers",
  "Konfirmasi sandi tidak sama": "The two passwords do not match",
  "Unit kerja tidak dikenal.": "Unknown work unit.",
  "Terlalu banyak pendaftaran dari jaringan ini. Coba lagi 1 jam lagi.": "Too many registrations from this network. Try again in 1 hour.",
};

export function FormDaftarEmas({ units, google, pesan }: { units: { id: number; nama: string }[]; google: boolean; pesan?: string }) {
  const { t } = useBahasa();
  const [st, aksi, jalan] = useActionState<StatusAkun, FormData>(daftar, undefined);
  const id = useId(), judul = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (st?.ok) judul.current?.focus(); }, [st]);
  if (st?.ok) return (
    <div className="mk-selesai">
      <CircleCheck aria-hidden />
      <h1 ref={judul} tabIndex={-1}>{t("Pendaftaran terkirim", "Registration sent")}</h1>
      <p className="mk-sub">{t("Akunmu belum bisa dipakai. Unit Elektromedik memeriksa dulu. Setelah disetujui, masuk pakai email dan kata sandi tadi.", "Your account cannot be used yet. The Electromedical Unit checks it first. Once approved, sign in with the same email and password.")}</p>
      <Link href="/imms/login" className="mk-tombol">{t("Ke halaman Masuk", "Go to sign in")}</Link>
    </div>
  );
  return (
    <>
      <h1>{t("Buat akun baru", "Create an account")}</h1>
      <p className="mk-sub">{t("Akun aktif setelah disetujui Unit Elektromedik. Pegawai yang sudah punya kartu akun langsung Masuk saja.", "Accounts work after the Electromedical Unit approves them. Staff who already have an account card can sign in.")}</p>
      <TabMasuk aktif="daftar" />
      <PesanMasuk kode={pesan} />
      <form action={aksi} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => aksi(fd)); }}>
        <input type="text" name="situs" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        <Kolom label={t("Nama lengkap", "Full name")} name="nama" required minLength={2} maxLength={100} autoComplete="name" />
        <Kolom label="Email" name="email" type="email" required maxLength={200} autoComplete="email" placeholder="nama@email.com" />
        <div className="mk-kolom"><label htmlFor={id}>{t("Unit kerja (boleh kosong)", "Work unit (optional)")}</label>
          <div className="mk-pilih"><select id={id} name="unitKerjaId" defaultValue="" className="mk-isian"><option value="">{t("Pilih unit", "Choose a unit")}</option>{units.map((u) => <option key={u.id} value={u.id}>{u.nama}</option>)}</select><ChevronDown aria-hidden /></div></div>
        <Kolom label={t("Jabatan atau keperluan", "Position or purpose")} name="catatan" required minLength={3} maxLength={300} placeholder={t("mis. Perawat ICU", "e.g. ICU nurse")} />
        <KolomSandi label={t("Kata sandi", "Password")} name="sandi" required minLength={8} maxLength={200} autoComplete="new-password" bantu={t("Minimal 8 karakter, ada huruf dan angka.", "At least 8 characters, with letters and numbers.")} />
        <KolomSandi label={t("Ulangi kata sandi", "Repeat password")} name="ulang" required minLength={8} maxLength={200} autoComplete="new-password" />
        {st?.error && <p className="mk-pesan" role="alert">{t(st.error, st.error.split("; ").map((x) => GALAT_EN[x] ?? x).join("; "))}</p>}
        <button className="mk-tombol" disabled={jalan}>{jalan ? t("Mengirim…", "Sending…") : t("Daftar", "Register")}</button>
      </form>
      <LanjutDengan google={google} />
      <KalimatSetuju daftar />
    </>
  );
}
