import type { Metadata } from "next";
import { Lencana } from "@/components/imms/ui";
import { DAFTAR_PUSTAKA, DICEK, type Pustaka } from "@/lib/daftar-pustaka";
import { tanggalPanjang } from "@/lib/pedoman-emas/isi";

export const metadata: Metadata = { title: "Daftar Pustaka EMAS" };

const NADA = { Berlaku: "hijau", "Berlaku, sudah diubah": "kuning", Dicabut: "merah" } as const;

function Butir({ p }: { p: Pustaka }) {
  return (
    <li id={p.id} className="space-y-1.5 border-t py-3.5 first:border-t-0 first:pt-0 last:pb-0" style={{ scrollMarginTop: 72, borderColor: "var(--garis)" }}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 [&_.lencana]:!whitespace-normal">
        <h3 className="text-[15px] font-semibold">{p.singkat}</h3>
        {p.status && <Lencana t={p.status.label} nada={NADA[p.status.label]} />}
      </div>
      <p className="break-words text-[14px] leading-relaxed">{p.lengkap}</p>
      {p.status?.ket && <p className="text-[13px] font-medium">{p.status.ket}</p>}
      <ul className="redup list-disc space-y-0.5 pl-5 text-[13px] leading-relaxed" aria-label={`Dipakai untuk, ${p.singkat}`}>
        {p.dipakai.map((d) => <li key={d.bagian}><b>{d.bagian}:</b> {d.guna}</li>)}
      </ul>
      {p.tautan && <p className="cetak-sembunyi text-[13px]"><a className="tautan" href={p.tautan} target="_blank" rel="noopener noreferrer" aria-label={`Buka sumber ${p.singkat} (tab baru)`}>Buka sumber</a></p>}
    </li>
  );
}

/** Daftar pustaka EMAS. Terbuka tanpa akun, tanpa data rumah sakit. Isinya di lib/daftar-pustaka.ts. */
export default function HalamanDaftarPustaka() {
  return (
    <div className="mx-auto max-w-[860px] space-y-4">
      <section className="kaca panel" aria-labelledby="judul-pustaka">
        <h2 id="judul-pustaka">Peraturan dan rujukan yang dipakai EMAS</h2>
        <p className="text-[14px] leading-relaxed">Tiap rujukan disertai bagian EMAS yang memakainya. Status peraturan dicek di situs resmi pada {tanggalPanjang(DICEK)}.</p>
        <nav className="cetak-sembunyi mt-3 flex flex-wrap gap-2" aria-label="Kelompok rujukan">
          {DAFTAR_PUSTAKA.map((k) => <a key={k.id} className="kapsul !h-auto min-h-[34px] max-w-full !whitespace-normal py-1.5 text-left" href={`#${k.id}`}>{k.judul} ({k.isi.length})</a>)}
        </nav>
      </section>

      {DAFTAR_PUSTAKA.map((k) => (
        <section key={k.id} id={k.id} className="kaca panel" style={{ scrollMarginTop: 72 }} aria-labelledby={`judul-${k.id}`}>
          <h2 id={`judul-${k.id}`} className="!mb-1 !text-[17px]">{k.judul}</h2>
          <p className="redup mb-3 text-[13px]">{k.ket}</p>
          <ul>{k.isi.map((p) => <Butir key={p.id} p={p} />)}</ul>
        </section>
      ))}

      <p className="redup px-1 pb-4 text-[13px]">Persentase Selesai tepat waktu disusun sendiri oleh EMAS, jadi tidak punya rujukan rumus di daftar ini.</p>
    </div>
  );
}
