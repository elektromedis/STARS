import type { Metadata } from "next";
import Link from "next/link";
import { BingkaiMasuk } from "@/components/imms/masuk/bingkai";
import { DokumenEmas } from "@/components/imms/masuk/dokumen";
import { merekMasuk } from "@/lib/merek-masuk";

export const metadata: Metadata = { title: "Syarat & Ketentuan" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const m = await merekMasuk();
  return (
    <BingkaiMasuk merek={m} kembali="/imms/login" dokumen>
      <DokumenEmas judul="Syarat & Ketentuan" judulEn="Terms & Conditions" tanggal="25 Desember 2026">
        <h2>1. Tentang {m.nama}</h2>
        <p>{m.nama} ({m.kepanjangan}) dipakai untuk mencatat, merawat, dan melaporkan kerusakan alat elektromedik di {m.instansi}. Pengelola: <mark>nama unit dan penanggung jawab resmi</mark>.</p>
        <h2>2. Akun</h2>
        <ul>
          <li>Akun dibuat oleh pengelola, atau lewat halaman Daftar.</li>
          <li>Akun dari halaman Daftar belum bisa dipakai sampai disetujui pengelola. Pengelola boleh menolak pendaftaran.</li>
          <li>Isi nama, email, dan jabatan dengan benar.</li>
          <li>Satu akun untuk satu orang. Jangan meminjamkan akun atau kata sandi. Tindakan yang memakai akunmu tercatat atas namamu.</li>
          <li>Sandi awal dari kartu akun wajib diganti saat pertama masuk.</li>
          <li>Terlalu banyak sandi salah membuat akun terkunci sebentar.</li>
        </ul>
        <h2>3. Pemakaian yang boleh</h2>
        <ul>
          <li>Pakai {m.nama} untuk pekerjaan yang berkaitan dengan alat elektromedik {m.instansi}.</li>
          <li>Jangan memasukkan nama, foto, nomor rekam medis, atau data lain milik pasien, termasuk di foto layar alat.</li>
          <li>Jangan mengisi laporan palsu, mencoba membuka data di luar hak aksesmu, atau mengganggu layanan.</li>
          <li>Data yang diunduh dari {m.nama} mengikuti aturan kerahasiaan {m.instansi}.</li>
        </ul>
        <h2>4. Lapor kerusakan tanpa akun</h2>
        <p>Siapa pun boleh melapor kerusakan alat tanpa akun. Isi nama dan keluhan sesuai kejadian. Untuk keadaan darurat pasien, hubungi petugas langsung. Jangan menunggu balasan {m.nama}.</p>
        <h2>5. Batas informasi</h2>
        <p>Nilai EM, jadwal, dan jawaban asisten ALLIES adalah alat bantu. Keputusan laik pakai tetap ada pada petugas yang berwenang. {m.nama} bisa berhenti sebentar saat perawatan server.</p>
        <h2>6. Akun dihentikan</h2>
        <p>Pengelola bisa menonaktifkan akun yang tidak dipakai lagi atau melanggar ketentuan ini.</p>
        <h2>7. Perubahan dan kontak</h2>
        <p>Ketentuan ini bisa berubah. Tanggal naskah di atas menunjukkan versi yang berlaku. Pertanyaan: <mark>kontak resmi pengelola</mark>.</p>
        <p>Cara data dipakai ada di <Link href="/imms/privasi">Kebijakan Privasi</Link>.</p>
      </DokumenEmas>
    </BingkaiMasuk>
  );
}
