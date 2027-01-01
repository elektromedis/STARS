import type { Metadata } from "next";
import Link from "next/link";
import { BingkaiMasuk } from "@/components/imms/masuk/bingkai";
import { DokumenEmas } from "@/components/imms/masuk/dokumen";
import { merekMasuk } from "@/lib/merek-masuk";

export const metadata: Metadata = { title: "Kebijakan Privasi" };
export const dynamic = "force-dynamic";

/** Isi bagian 1 sampai 4 mengikuti kolom yang benar-benar disimpan (prisma/schema.prisma). Ubah bersama bila kolomnya berubah. */
export default async function Page() {
  const m = await merekMasuk();
  return (
    <BingkaiMasuk merek={m} kembali="/imms/login" dokumen>
      <DokumenEmas judul="Kebijakan Privasi" judulEn="Privacy Policy" tanggal="1 Januari 2027">
        <h2>1. Data yang disimpan</h2>
        <ul>
          <li><b>Akun:</b> nama, email atau nama pengguna, unit kerja, peran, jabatan atau keperluan yang kamu tulis saat mendaftar, dan waktu terakhir masuk. Kata sandi disimpan dalam bentuk acak satu arah, jadi pengelola tidak bisa membacanya.</li>
          <li><b>Profil, bila diisi:</b> foto, status hari ini, ruangan, nomor telepon, NIP, pangkat, nomor STR, dan nomor SIP.</li>
          <li><b>Laporan kerusakan:</b> nama dan peran pelapor, petugas pendamping, kontak, unit dan lokasi, isi keluhan, foto, video, lampiran, percakapan pada laporan, dan tanda tangan.</li>
          <li><b>Catatan pekerjaan:</b> siapa yang memeriksa, memperbaiki, menyetujui, dan menandatangani, beserta waktunya.</li>
          <li><b>Catatan keamanan:</b> waktu, tindakan, nama akun, dan alamat IP saat masuk, mendaftar, melapor, atau mengubah data.</li>
        </ul>
        <h2>2. Masuk dengan Google</h2>
        <p>Bila tombol Google tersedia dan kamu memakainya, {m.nama} menerima nama, email, dan nomor pengenal akun dari Google. Email dipakai untuk mencocokkan akun yang sudah disetujui. {m.nama} tidak menerima kata sandi Google dan tidak membuka Gmail, Drive, atau kontakmu.</p>
        <h2>3. Data di perangkatmu</h2>
        <p>Cookie menyimpan tanda masuk (berakhir 8 jam setelah terakhir dipakai), pilihan bahasa, dan versi tampilan yang sedang dicoba. Browser juga menyimpan pilihan terang atau gelap dan pengaturan tampilan lain.</p>
        <h2>4. Kamera, mikrofon, dan asisten ALLIES</h2>
        <ul>
          <li>Kamera hanya dipakai saat kamu memindai QR atau mengambil foto.</li>
          <li>Mikrofon hanya dipakai saat kamu menekan tombol bicara. Pengenal suara memakai fitur browser, dan sebagian browser mengirim rekaman ke pembuat browser itu.</li>
          <li>Pertanyaan ke ALLIES diolah di server {m.nama} atau oleh layanan AI yang dipasang pengelola. Layanan yang dipakai sekarang: <mark>dipastikan pengelola</mark>.</li>
        </ul>
        <h2>5. Untuk apa</h2>
        <p>Data dipakai untuk membuka akun, menangani laporan, menjadwalkan pemeliharaan, membuat laporan kerja, dan menjaga keamanan layanan.</p>
        <h2>6. Siapa yang bisa melihat</h2>
        <ul>
          <li>Petugas sesuai hak akses akunnya.</li>
          <li>Data profil seperti telepon, NIP, STR, dan SIP hanya terlihat oleh pemilik akun dan Super Admin. Pengecualian: bila pengelola memilih nomor kepala ruangan untuk tombol WhatsApp di Lapor Kerusakan, nomor itu terlihat oleh orang yang membuka tombolnya.</li>
          <li>{m.nama} memakai basis data dan akun yang sama dengan STARS, aplikasi alat kesehatan {m.instansi}.</li>
          <li>Data berada di server sewaan. Penyedia dan lokasi server: <mark>diisi pengelola</mark>.</li>
        </ul>
        <h2>7. Berapa lama</h2>
        <p>Cadangan basis data dibuat berkala. Lama penyimpanan akun, laporan, dan catatan keamanan: <mark>ditetapkan pengelola</mark>.</p>
        <h2>8. Hakmu</h2>
        <p>Hak atas data pribadi di Indonesia diatur dalam UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi. Untuk melihat, membetulkan, atau meminta penghapusan data, hubungi <mark>kontak resmi pengelola</mark>. Catatan kerja alat mungkin tetap harus disimpan sesuai aturan {m.instansi}.</p>
        <h2>9. Data pasien</h2>
        <p>{m.nama} tidak dibuat untuk data pasien. Bila ada data pasien yang terkirim, misalnya di foto layar alat, segera beri tahu pengelola.</p>
        <p>Aturan pemakaian ada di <Link href="/imms/syarat">Syarat &amp; Ketentuan</Link>.</p>
      </DokumenEmas>
    </BingkaiMasuk>
  );
}
