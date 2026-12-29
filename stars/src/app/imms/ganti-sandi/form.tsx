"use client";

import { startTransition, useActionState, useEffect } from "react";
import { ubahSandiSendiri, type StatusSandi } from "@/app/akun/actions";
import { useKabar } from "@/components/imms/pakai-kabar";

const ISIAN = [
  { name: "lama", label: "Sandi awal (di kartu)", auto: "current-password", min: 1 },
  { name: "baru", label: "Sandi baru (minimal 8 karakter)", auto: "new-password", min: 8 },
  { name: "ulang", label: "Ulangi sandi baru", auto: "new-password", min: 8 },
] as const;

export function FormGantiSandi({ pengguna }: { pengguna: string }) {
  const [st, aksi, jalan] = useActionState<StatusSandi, FormData>(ubahSandiSendiri, undefined);
  useKabar(st);
  useEffect(() => { if (st?.ok) window.location.assign("/imms"); }, [st]);
  return (
    <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => aksi(fd)); }} className="space-y-3">
      <input type="text" name="username" value={pengguna} readOnly hidden autoComplete="username" />
      {ISIAN.map((i) => (
        <div key={i.name}><label className="lbl" htmlFor={`gs-${i.name}`}>{i.label}</label>
          <input id={`gs-${i.name}`} name={i.name} type="password" required minLength={i.min} maxLength={200} autoComplete={i.auto} className="isian" /></div>
      ))}
      {st?.error && <p role="alert" className="text-[12px]" style={{ color: "var(--merah)" }}>{st.error}</p>}
      <button className="kapsul utama w-full" disabled={jalan || Boolean(st?.ok)}>{jalan ? "Menyimpan…" : st?.ok ? "Tersimpan" : "Simpan sandi baru"}</button>
    </form>
  );
}
