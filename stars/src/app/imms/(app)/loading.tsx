/** Kerangka muat EMAS: tampil seketika saat pindah menu sehingga aplikasi terasa langsung menanggapi, sambil server menyiapkan data. */
export default function Muat() {
  return (
    <div className="emas-muat" role="status" aria-live="polite" aria-label="Memuat halaman">
      <i style={{ height: 96 }} />
      <div className="grid gap-3.5 sm:grid-cols-3"><i style={{ height: 88 }} /><i style={{ height: 88 }} /><i style={{ height: 88 }} /></div>
      <i style={{ height: 260 }} />
      <span className="sr-only">Memuat…</span>
    </div>
  );
}
