import Link from "next/link";
import { redirect } from "next/navigation";
import { sesiImms } from "@/lib/imms-sesi";
import { MODUL_CMS } from "@/lib/emas-cms";

export const metadata = { title: "CMS" };
export const dynamic = "force-dynamic";

const UBIN = [
  { href: "/imms/cms/tampilan", judul: "CMS Tampilan", ket: "Identitas, logo aplikasi & instansi, warna, animasi dashboard, Beranda, menu umum, foto/video dashboard" },
  ...MODUL_CMS.map((m) => ({ href: `/imms/cms/${m.slug}`, judul: `CMS ${m.grup}`, ket: m.ket })),
  { href: "/imms/cms/pengguna", judul: "CMS Pengguna", ket: "Pengguna, tambah peran, hak akses halaman & aksi ON/OFF per peran" },
];

/** Beranda CMS EMAS: satu menu dengan sub menu per bagian. Khusus Super Admin. */
export default async function HalamanCms() {
  const s = await sesiImms("Super Admin");
  if (s.user.peran !== "Super Admin") redirect(`/imms?ditolak=${encodeURIComponent("Admin sistem (Super Admin)")}`);
  return (
    <div className="space-y-4">
      <section className="kaca panel">
        <h2>CMS EMAS</h2>
        <p className="redup text-[13px]">Atur isi dan tampilan EMAS tanpa coding. Pilih bagian di bawah. Setiap simpan tercatat di Jejak Audit.</p>
      </section>
      <div className="cms-ubin">
        {UBIN.map((u) => <Link key={u.href} href={u.href} className="kaca panel"><b>{u.judul}</b><span className="redup text-[12.5px]">{u.ket}</span></Link>)}
      </div>
    </div>
  );
}
