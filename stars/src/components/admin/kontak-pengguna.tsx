"use client";

import { useActionState } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { simpanKontakPengguna, type StatusAksi } from "@/app/admin/pengguna/actions";

type Baris = { id: number; nama: string; email: string; peran: string; unit: string | null; wa: string | null; kirimEmail: boolean };

function BarisKontak({ p }: { p: Baris }) {
  const [st, aksi, jalan] = useActionState<StatusAksi, FormData>(simpanKontakPengguna, undefined);
  return (
    <form action={aksi} className="grid gap-2 border-b py-2 last:border-0 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto_auto] sm:items-center">
      <input type="hidden" name="id" value={p.id} />
      <div className="min-w-0">
        <p className="truncate font-medium text-navy-800">{p.nama}</p>
        <p className="truncate text-xs text-muted-foreground">{p.email} · {p.peran}{p.unit ? ` · ${p.unit}` : ""}</p>
      </div>
      <Input name="wa" defaultValue={p.wa ? `0${p.wa.slice(2)}` : ""} placeholder="No. WA, mis. 0812xxxxxxx" inputMode="tel" maxLength={20} aria-label={`Nomor WA ${p.nama}`} />
      <label className="flex items-center gap-1.5 text-xs"><input type="checkbox" name="email" defaultChecked={p.kirimEmail} className="size-4" /> Email</label>
      <div className="flex items-center gap-2">
        <Button type="submit" size="sm" variant="outline" disabled={jalan}><Save /> Simpan</Button>
        {st?.ok && <span className="text-xs text-emerald-700" role="status">{st.ok}</span>}
        {st?.error && <span className="text-xs text-red-700" role="alert">{st.error}</span>}
      </div>
    </form>
  );
}

/** Nomor WA & email notifikasi semua pengguna (konfirmasi pekerjaan, pengingat, ringkasan perubahan). */
export function KontakPengguna({ data }: { data: Baris[] }) {
  return <div className="text-sm">{data.map((p) => <BarisKontak key={p.id} p={p} />)}</div>;
}
