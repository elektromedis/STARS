/** Template EMAS: dibuat ulang setiap pindah halaman sehingga isi halaman masuk dengan animasi morph (lihat imms.css). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="emas-morph-masuk">{children}</div>;
}
