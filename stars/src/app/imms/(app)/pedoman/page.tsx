import type { Metadata } from "next";
import Link from "next/link";
import { FileDown, FileText } from "lucide-react";
import { sudahMasuk } from "@/lib/pedoman-emas/akses";
import { babUntuk, NASKAH_RESMI, nomorVersi, RIWAYAT, TANGGAL, tanggalPanjang, VERSI, type Langkah } from "@/lib/pedoman-emas/isi";

export const metadata: Metadata = { title: "Pedoman EMAS" };
export const dynamic = "force-dynamic";

function Kelompok({ l }: { l: Langkah }) {
  const biasa = l.poin || l.butir.length === 1, Daftar = biasa ? "ul" : "ol";
  return (
    <div>
      {l.judul && <h3 className="mb-1 text-[14px] font-semibold">{l.judul}</h3>}
      <Daftar className={`${biasa ? "list-disc" : "list-decimal"} space-y-1 pl-5 text-[14px] leading-relaxed`}>{l.butir.map((x) => <li key={x}>{x}</li>)}</Daftar>
    </div>
  );
}

/** Pedoman pengguna EMAS. Isinya di lib/pedoman-emas/isi.ts, sama dengan unduhannya. Tanpa akun hanya bab umum. */
export default async function HalamanPedoman() {
  const masuk = await sudahMasuk(), bab = babUntuk(masuk);
  return (
    <div className="mx-auto max-w-[860px] space-y-4">
      <section className="kaca panel" aria-labelledby="judul-pedoman">
        <h2 id="judul-pedoman">Pedoman pengguna EMAS</h2>
        <p className="text-[14px]">Versi {VERSI}, {TANGGAL}</p>
        <p className="redup mt-1 text-[13px]">{NASKAH_RESMI.pesan}</p>
        <div className="cetak-sembunyi mt-3 flex flex-wrap gap-2">
          <a className="kapsul utama" href="/api/imms/pedoman?format=pdf" download><FileDown aria-hidden /> Unduh PDF</a>
          <a className="kapsul" href="/api/imms/pedoman?format=docx" download><FileText aria-hidden /> Unduh Word</a>
        </div>
        {!masuk && <p className="mt-3 text-[13px]">Ini bagian untuk umum. <a className="tautan" href="/imms/login">Masuk</a> untuk membaca pedoman lengkap.</p>}
      </section>

      <nav className="kaca panel cetak-sembunyi" aria-labelledby="judul-isi">
        <h2 id="judul-isi">Daftar isi</h2>
        <ol className="grid list-decimal gap-x-8 gap-y-1.5 pl-5 text-[14px] sm:grid-cols-2">
          {bab.map((b) => <li key={b.id}><a className="tautan" href={`#${b.id}`}>{b.judul}</a></li>)}
        </ol>
        <p className="mt-3 text-[14px]"><a className="tautan" href="#riwayat">Riwayat perubahan</a></p>
      </nav>

      {bab.map((b, i) => (
        <section key={b.id} id={b.id} className="kaca panel space-y-3" style={{ scrollMarginTop: 72 }} aria-labelledby={`judul-${b.id}`}>
          <div>
            <h2 id={`judul-${b.id}`} className="!mb-1 !text-[17px]">{i + 1}. {b.judul}</h2>
            <p className="redup text-[13px]">Menu: {b.menu}<br />Untuk: {b.siapa}</p>
          </div>
          <p className="text-[14px] leading-relaxed">{b.isi}</p>
          {b.langkah.map((l, k) => <Kelompok key={l.judul ?? k} l={l} />)}
          {b.catatan && <Kelompok l={{ judul: "Catatan", poin: true, butir: b.catatan }} />}
          {b.buka && <p className="cetak-sembunyi text-[13px]"><Link className="tautan" href={b.buka}>Buka halamannya</Link></p>}
        </section>
      ))}

      <section id="riwayat" className="kaca panel space-y-3" style={{ scrollMarginTop: 72 }} aria-labelledby="judul-riwayat">
        <h2 id="judul-riwayat">Riwayat perubahan</h2>
        {RIWAYAT.map((r, i) => <Kelompok key={nomorVersi(i)} l={{ judul: `Versi ${nomorVersi(i)}, ${tanggalPanjang(r.tanggal)}`, poin: true, butir: r.ubah }} />)}
      </section>

      {masuk && (
        <section className="kaca panel" aria-labelledby="judul-beda">
          <h2 id="judul-beda">Beda dengan naskah {NASKAH_RESMI.tanggal}</h2>
          <Kelompok l={{ poin: true, butir: NASKAH_RESMI.beda }} />
        </section>
      )}
    </div>
  );
}
