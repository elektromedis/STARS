"use client";
import { useState, useTransition } from "react";
import { kabarGalat, kabari } from "@/lib/emas-kabar";

/** Formulir EMAS: hasilnya selalu dikabarkan lewat notifikasi, galat juga tampil di tempat, dan isian TIDAK dikosongkan bila gagal.
 *  `aksi` mengembalikan {error}, {info} (berhasil dengan catatan), atau kosong. `kosongkan` mengosongkan isian sesudah berhasil (mis. kolom pesan). */
export function FormAksi({ aksi, children, className, konfirmasi, sukses = "Tersimpan.", kosongkan, ...rest }: { aksi: (f: FormData) => Promise<{ error?: string; info?: string } | undefined | void>; children: React.ReactNode; className?: string; konfirmasi?: string; sukses?: string; kosongkan?: boolean } & Pick<React.ComponentProps<"form">, "id" | "aria-label" | "style">) {
  const [error, setError] = useState<string>();
  const [jalan, mulai] = useTransition();
  return (
    <form className={className} {...rest} aria-busy={jalan}
      onSubmit={(e) => {
        e.preventDefault();
        if (jalan || (konfirmasi && !confirm(konfirmasi))) return;
        const form = e.currentTarget, tombol = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null, f = new FormData(form);
        if (tombol?.name) f.set(tombol.name, tombol.value); // bukan FormData(form, tombol): browser lama mengabaikan argumen kedua
        setError(undefined);
        mulai(async () => {
          try {
            const r = await aksi(f);
            setError(r?.error);
            kabari(r?.error ? "galat" : "ok", r?.error ?? r?.info ?? sukses);
            if (!r?.error && kosongkan) form.reset();
          } catch (x) {
            const k = kabarGalat(x, sukses);
            if (k) kabari(k.jenis, k.teks);
            if (k?.jenis === "ok" && kosongkan) form.reset();
            if (String((x as { digest?: unknown } | null)?.digest ?? "").startsWith("NEXT_")) throw x; // pengalihan dikerjakan Next
            console.error("[emas]", x);
            setError(k?.teks);
          }
        });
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
