import Link from "next/link";
import { redirect } from "next/navigation";
import { sesiImms } from "@/lib/imms-sesi";
import { aksesPengguna } from "@/lib/role";
import { lihatPenelitian } from "@/lib/kuesioner";

export const metadata = { title: "Ruang Dosen" };
export const dynamic = "force-dynamic";

/** Modul skripsi dan halaman EMAS tempat memeriksanya. */
const MODUL: { kode: string; nama: string; ket: string; buka: { href: string; label: string }[] }[] = [
  { kode: "F01", nama: "Inventaris alat", ket: "Data alat, kartu alat, dan kode QR.", buka: [{ href: "/imms/inventaris", label: "Inventaris Alat" }] },
  { kode: "F02", nama: "Nilai EM", ket: "Skor fungsi, risiko, pemeliharaan, dan riwayat, beserta status validasinya.", buka: [{ href: "/imms/nilai-em", label: "Nilai EM" }] },
  { kode: "F03", nama: "Penjadwalan", ket: "Jadwal yang disusun dari nilai EM.", buka: [{ href: "/imms/jadwal", label: "Jadwal" }] },
  { kode: "F04", nama: "Pemeliharaan terencana", ket: "Pekerjaan pemeliharaan dan hasilnya.", buka: [{ href: "/imms/terencana", label: "Pemeliharaan Terencana" }] },
  { kode: "F05", nama: "Inspeksi", ket: "Lembar inspeksi alat.", buka: [{ href: "/imms/inspeksi", label: "Inspeksi" }] },
  { kode: "F06", nama: "Perbaikan", ket: "Dari laporan kerusakan sampai usulan suku cadang.", buka: [{ href: "/imms/keluhan", label: "Laporan Keluhan" }, { href: "/imms/perbaikan", label: "Perintah Kerja" }, { href: "/imms/persetujuan", label: "Persetujuan Usulan" }] },
  { kode: "F07", nama: "Dashboard dan laporan", ket: "Indikator dan laporan bulanan atau tahunan, bisa diunduh.", buka: [{ href: "/imms", label: "Beranda" }, { href: "/imms/laporan", label: "Laporan & Indikator" }] },
  { kode: "F08", nama: "Pengguna dan audit", ket: "Siapa boleh apa, dan catatan setiap perubahan data.", buka: [{ href: "/imms/pedoman", label: "Pedoman: Siapa boleh apa" }, { href: "/imms/audit", label: "Jejak Audit" }] },
  { kode: "F09", nama: "Pemeliharaan promotif", ket: "Pelatihan pemakaian alat untuk pengguna ruangan.", buka: [{ href: "/imms/promotif", label: "Pemeliharaan Promotif" }] },
];

/** Halaman awal dosen: hasil penelitian, modul F01 sampai F09, dan dokumen EMAS. Super Admin bisa membukanya untuk memeriksa. */
export default async function RuangDosen() {
  const s = await sesiImms();
  if (s.user.peran !== "Dosen" && s.user.peran !== "Super Admin") redirect(`/imms?ditolak=${encodeURIComponent("Dosen")}`);
  const a = await aksesPengguna(s.user.id), lihat = s.user.peran === "Super Admin" ? "penuh" : lihatPenelitian(a?.role);
  const terbuka = (h: string) => a?.menu[h] !== false;
  return (
    <div className="space-y-5">
      <section className="kaca panel">
        <h2>Ruang Dosen</h2>
        <p className="redup text-[13px]">Semua halaman di sini hanya untuk dilihat. Tidak ada yang bisa berubah tanpa sengaja.</p>
      </section>
      <section>
        <h2 className="mb-3 text-[17px] font-semibold">Penelitian dan dokumen</h2>
        <div className="cms-ubin">
          {lihat && <Link href="/imms/kuesioner" className="kaca panel"><b>Hasil penelitian</b><span className="redup text-[12.5px]">{lihat === "penuh" ? "Skor SUS, UAT, dan jawaban wawancara. Memakai kode responden, tanpa nama." : "Skor gabungan SUS dan UAT, tanpa jawaban perorangan."}</span></Link>}
          <Link href="/imms/pedoman" className="kaca panel"><b>Pedoman EMAS</b><span className="redup text-[12.5px]">Cara memakai tiap menu dan hak akses tiap peran.</span></Link>
          <Link href="/imms/presentasi" className="kaca panel"><b>Presentasi</b><span className="redup text-[12.5px]">Ringkasan EMAS dengan angka terbaru.</span></Link>
          <a href="/api/imms/presentasi?format=pdf" download className="kaca panel"><b>Unduh presentasi (PDF)</b><span className="redup text-[12.5px]">Angka saat diunduh, siap dibaca tanpa internet.</span></a>
        </div>
      </section>
      <section>
        <h2 className="mb-3 text-[17px] font-semibold">Modul yang dinilai</h2>
        <div className="cms-ubin">
          {MODUL.map((m) => (
            <article key={m.kode} className="kaca panel">
              <h3 className="text-[14px] font-semibold">{m.kode} · {m.nama}</h3>
              <p className="redup my-2 text-[12.5px]">{m.ket}</p>
              <p className="flex flex-wrap gap-x-3 gap-y-1 text-[13px]">{m.buka.filter((b) => terbuka(b.href)).map((b) => <Link key={b.href} href={b.href} className="tautan" style={{ display: "inline" }}>{b.label}</Link>)}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
