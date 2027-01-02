"use client";

import { useState } from "react";
import { ketNip, NIP_KETIK } from "@/lib/nip";
import { PANGKAT } from "@/lib/profil";

export type NilaiProfil = { telepon: string | null; nip: string | null; noStr: string | null; noSip: string | null; pangkat: string | null };

/** Isian kepegawaian yang sama di Akun Saya dan di CMS Pengguna. `awal` = awalan id agar unik di satu halaman. */
export function IsianPegawai({ nilai, salah, awal }: { nilai: NilaiProfil; salah?: string; awal: string }) {
  const [pangkat, setPangkat] = useState(nilai.pangkat ?? ""); // keterangan NIP mengikuti pangkat yang dipilih
  const teks = (k: keyof NilaiProfil, label: string, lain: React.InputHTMLAttributes<HTMLInputElement>, ket?: string) => (
    <div><label className="lbl" htmlFor={`${awal}-${k}`}>{label}</label>
      <input id={`${awal}-${k}`} name={k} className="isian" defaultValue={nilai[k] ?? ""} autoComplete="off" aria-invalid={salah === k || undefined} aria-describedby={ket ? `${awal}-${k}-k` : undefined} {...lain} />
      {ket && <small id={`${awal}-${k}-k`}>{ket}</small>}</div>
  );
  return (<>
    {teks("telepon", "Nomor telepon / kontak", { type: "tel", inputMode: "tel", maxLength: 24, placeholder: "0812xxxxxxx", ...(awal === "saya" ? { autoComplete: "tel" } : {}) })}
    {teks("nip", "NIP", { inputMode: "numeric", maxLength: NIP_KETIK }, ketNip(pangkat))}
    <div><label className="lbl" htmlFor={`${awal}-pangkat`}>Pangkat / golongan</label>
      <select id={`${awal}-pangkat`} name="pangkat" className="isian" value={pangkat} onChange={(e) => setPangkat(e.target.value)} aria-invalid={salah === "pangkat" || undefined}>
        <option value="">— pilih —</option>
        {PANGKAT.map((g) => <optgroup key={g.grup} label={g.grup}>{g.pilihan.map((p) => <option key={p}>{p}</option>)}</optgroup>)}
      </select></div>
    {teks("noStr", "Nomor STR (opsional)", { maxLength: 80 })}
    {teks("noSip", "Nomor SIP (opsional)", { maxLength: 80 })}
  </>);
}
