"use client";

import { useActionState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { buatAlat, ubahAlat, type StatusAksi } from "@/app/admin/alat/actions";
import { Medan, type Alat, type RuanganRingkas } from "@/components/pemeliharaan/alat-manager";
import { useKabar } from "@/components/imms/pakai-kabar";

/** Formulir data alat EMAS: isian & penyimpanan sama persis dengan formulir Alat di STARS (Admin → Alat). */
export function FormAlatEmas({ a, units, ruangan }: { a?: Alat; units: { id: number; nama: string }[]; ruangan: RuanganRingkas[] }) {
  const router = useRouter();
  const [st, aksi, pend] = useActionState<StatusAksi, FormData>(a ? ubahAlat : buatAlat, undefined);
  useKabar(st);
  const kode = useRef<string>("");
  useEffect(() => {
    if (!st?.ok) return;
    if (!a && kode.current) router.push(`/imms/data-alat?kode=${encodeURIComponent(kode.current)}&baru=1`);
    else router.refresh();
  }, [st, a, router]);
  return (
    <form action={(fd) => { kode.current = String(fd.get("kode") ?? "").trim(); return aksi(fd); }} className="form-alat-emas grid gap-3">
      {a && <input type="hidden" name="id" value={a.id} />}
      <Medan a={a} units={units} ruangan={ruangan} />
      <div className="flex flex-wrap items-center gap-3">
        <button className="kapsul utama" disabled={pend}>{pend ? "Menyimpan…" : a ? "Simpan perubahan" : "Tambah alat"}</button>
        {a && <Link className="tautan text-[13px]" href={`/imms/inventaris/${encodeURIComponent(a.kode)}`}>Lihat detail inventaris ›</Link>}
        {st?.error && <span role="alert" className="text-[13px]" style={{ color: "var(--merah)" }}>{st.error}</span>}
        {st?.ok && <span role="status" className="text-[13px]" style={{ color: "var(--hijau)" }}>✓ {st.ok}</span>}
      </div>
    </form>
  );
}
