/** Penjaga isian Lapor Kerusakan EMAS: bertanya sekali sebelum halaman ditinggalkan, dari jalan keluar mana pun. */

const TANYA = "Laporan belum dikirim. Tinggalkan halaman ini? Isiannya akan hilang.";
let dijawabYa = 0; // satu kepergian bisa lewat dua peristiwa (klik lalu muat halaman): cukup sekali bertanya
const baruDijawab = () => Date.now() - dijawabYa < 1500;

/** Penandanya dipasang formulirnya (lapor-satu.tsx) dan hilang begitu laporan terkirim. */
const laporanTerisi = () => Boolean(document.querySelector(".ls[data-diisi]"));

/** Benar bila tidak ada isian yang akan hilang, atau pengguna setuju meninggalkannya. `pergi` salah: jawabannya belum memindahkan halaman (membuka pemindai), jadi tidak berlaku untuk muat ulang sesudahnya. */
export function bolehTinggalkan(pergi = true) {
  if (!laporanTerisi() || baruDijawab()) return true;
  const ya = window.confirm(TANYA);
  if (ya && pergi) dijawabYa = Date.now();
  return ya;
}

/** Alamat tujuan membuka halaman lain. Jangkar di halaman yang sama serta tautan telepon dan email tidak dihitung. */
export function pindahHalaman(tujuan: string, kini: string) {
  const t = new URL(tujuan, kini), k = new URL(kini);
  return /^https?:$/.test(t.protocol) && (t.origin !== k.origin || t.pathname !== k.pathname || t.search !== k.search);
}

/** Untuk perpindahan lewat router: tujuan di halaman yang sama tidak ditanya. */
export const bolehKe = (tujuan: string) => !pindahHalaman(tujuan, location.href) || bolehTinggalkan();

type Pindah = Event & { navigationType: string; destination: { url: string } };

/** Dipasang selama ada isian. Mengembalikan fungsi pelepasnya. */
export function jagaLaporan() {
  // Semua tautan di halaman (menu atas, logo, menu HP, tab, dock, bilah, lembar Bantuan). Perambatannya dibiarkan supaya menu yang terbuka ikut menutup; Link milik Next tidak pindah bila sudah dicegah.
  const klik = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const el = (e.target as Element).closest?.<HTMLElement>("a[href], .bl-pindai"); if (!el) return;
    if (el instanceof HTMLAnchorElement) {
      if ((!el.target || el.target === "_self") && !el.hasAttribute("download") && !bolehKe(el.href)) e.preventDefault();
    } else if (!bolehTinggalkan(false)) { e.preventDefault(); e.stopPropagation(); }
  };
  // Kotak cari di menu atas pindah halaman saat Enter ditekan.
  const cari = (e: SubmitEvent) => {
    const f = e.target as HTMLFormElement;
    if (f.matches('[role="search"]') && f.querySelector("input")?.value.trim() && !bolehTinggalkan()) { e.preventDefault(); e.stopPropagation(); }
  };
  // Tombol Kembali dan Maju browser. Riwayat browser tidak diubah; browser yang tidak mengizinkan pencegahan (cancelable salah) tetap berpindah seperti biasa.
  const riwayat = (e: Event) => {
    const p = e as Pindah;
    if (p.navigationType === "traverse" && p.cancelable && !bolehKe(p.destination.url)) p.preventDefault();
  };
  // Tab ditutup, halaman dimuat ulang, atau kembali ke situs lain: kalimatnya dari browser sendiri.
  const muat = (e: BeforeUnloadEvent) => { if (laporanTerisi() && !baruDijawab()) { e.preventDefault(); e.returnValue = true; } };
  const navigasi = (window as unknown as { navigation?: EventTarget }).navigation;
  window.addEventListener("click", klik, true); window.addEventListener("submit", cari, true); window.addEventListener("beforeunload", muat); navigasi?.addEventListener("navigate", riwayat);
  return () => { window.removeEventListener("click", klik, true); window.removeEventListener("submit", cari, true); window.removeEventListener("beforeunload", muat); navigasi?.removeEventListener("navigate", riwayat); };
}
