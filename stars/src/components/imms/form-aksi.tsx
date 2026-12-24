"use client";
import { useState, useTransition } from "react";

/** Formulir EMAS yang menampilkan pesan galat di tempat dan TIDAK mengosongkan isian bila gagal. `aksi` mengembalikan {error} atau kosong. */
export function FormAksi({ aksi, children, className, konfirmasi, ...rest }: { aksi: (f: FormData) => Promise<{ error?: string } | undefined | void>; children: React.ReactNode; className?: string; konfirmasi?: string } & Pick<React.ComponentProps<"form">, "id" | "aria-label">) {
  const [error, setError] = useState<string>();
  const [jalan, mulai] = useTransition();
  return (
    <form className={className} {...rest} aria-busy={jalan}
      onSubmit={(e) => {
        e.preventDefault();
        if (jalan || (konfirmasi && !confirm(konfirmasi))) return;
        const f = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        setError(undefined);
        mulai(async () => { const r = await aksi(f); setError(r?.error); });
      }}>
      <fieldset disabled={jalan} className="contents">{children}</fieldset>
      {error && <p role="alert" className="mt-2 basis-full text-[13px] font-semibold md:col-span-full" style={{ color: "var(--merah)" }}>{error}</p>}
    </form>
  );
}

/** Centang/lepas semua kotak bernama `nama` pada formulir `form`. */
export function PilihSemua({ form, nama, label = "Pilih semua" }: { form: string; nama: string; label?: string }) {
  return (
    <label className="flex items-center gap-1.5 text-[13px]">
      <input type="checkbox" onChange={(e) => document.querySelectorAll<HTMLInputElement>(`input[form="${form}"][name="${nama}"], #${form} input[name="${nama}"]`).forEach((x) => { x.checked = e.target.checked; })} /> {label}
    </label>
  );
}
