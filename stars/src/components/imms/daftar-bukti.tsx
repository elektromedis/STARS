/* eslint-disable @next/next/no-img-element -- bukti dilayani API terproteksi login, bukan aset statis */
import { Download, FileText } from "lucide-react";
import { ukuranBerkas } from "@/lib/bukti";
import { HapusBukti } from "./bukti";

export type BuktiTampil = { id: number; jenis: string; namaBerkas: string; ukuran: number; keterangan: string | null; diunggahOleh: string | null; createdAt: Date };
const tgl = (d: Date) => new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(d);

/** Galeri bukti: foto & video laporan (kolom lama, dari Lapor Kerusakan) + LampiranBukti. */
export function DaftarBukti({ foto, video, lampiran, bolehHapus, saya }: { foto?: string | null; video?: string | null; lampiran: BuktiTampil[]; bolehHapus?: "admin" | "pengunggah" | false; saya?: string | null }) {
  if (!foto && !video && lampiran.length === 0) return <p className="redup text-[13px]">Belum ada bukti.</p>;
  const kartu = "w-[180px] rounded-[12px] p-2";
  const gaya = { border: "1px solid var(--garis)" };
  return (
    <div className="flex flex-wrap gap-3">
      {foto && (
        <figure className={kartu} style={gaya}>
          <a href={`/api/pemeliharaan/foto/${foto}`} target="_blank" rel="noopener"><img src={`/api/pemeliharaan/foto/${foto}`} alt="Foto laporan" loading="lazy" className="h-28 w-full rounded-[8px] object-cover" /></a>
          <figcaption className="redup2 mt-1 text-[11px]">Foto laporan</figcaption>
        </figure>
      )}
      {video && (
        <figure className={kartu} style={gaya}>
          <video src={`/api/pemeliharaan/foto/${video}`} controls playsInline preload="metadata" className="h-28 w-full rounded-[8px] bg-black object-contain" />
          <figcaption className="redup2 mt-1 text-[11px]"><a className="tautan" href={`/api/pemeliharaan/foto/${video}`} target="_blank" rel="noopener">Video laporan</a></figcaption>
        </figure>
      )}
      {lampiran.map((l) => {
        const url = `/api/bukti/${l.id}`;
        const hapus = bolehHapus === "admin" || (bolehHapus === "pengunggah" && saya && l.diunggahOleh === saya);
        return (
          <figure key={l.id} className={kartu} style={gaya}>
            {l.jenis === "foto" ? <a href={url} target="_blank" rel="noopener"><img src={url} alt={l.namaBerkas} loading="lazy" className="h-28 w-full rounded-[8px] object-cover" /></a>
              : l.jenis === "video" ? <video src={url} controls playsInline preload="metadata" className="h-28 w-full rounded-[8px] bg-black object-contain" />
              : <a href={url} target="_blank" rel="noopener" className="flex h-28 w-full flex-col items-center justify-center gap-1 rounded-[8px] text-[12px]" style={{ background: "var(--kaca-kuat)" }}><FileText aria-hidden className="size-7" />{l.namaBerkas.split(".").pop()?.toUpperCase()}</a>}
            <figcaption className="mt-1 space-y-0.5 text-[11px]">
              <div className="flex items-start gap-1"><span className="min-w-0 flex-1 truncate font-medium" title={l.namaBerkas}>{l.namaBerkas}</span>
                <a href={`${url}?unduh=1`} className="tautan" aria-label={`Unduh ${l.namaBerkas}`}><Download className="size-3.5" /></a>
                {hapus && <HapusBukti id={l.id} nama={l.namaBerkas} />}</div>
              {l.keterangan && <div className="line-clamp-2">{l.keterangan}</div>}
              <div className="redup2">{ukuranBerkas(l.ukuran)} · {l.diunggahOleh ?? "—"} · {tgl(l.createdAt)}</div>
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}
