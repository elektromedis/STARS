/**
 * Alamat (origin) STARS yang sedang dipakai browser — localhost, IP LAN, atau alamat https Tailscale/domain.
 *
 * Di Docker server mendengarkan di 0.0.0.0:3000, sehingga `req.url`/`req.nextUrl.origin` berisi
 * `http(s)://0.0.0.0:3000` dan tidak bisa dibuka browser. Alamat asli dibaca dari header
 * `x-forwarded-host`/`x-forwarded-proto` (diisi Tailscale Funnel/Caddy, atau oleh Next.js sendiri dari
 * header Host bila diakses langsung). Aman dipakai di middleware (Edge) maupun route handler.
 */
const POLA_HOST = /^(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[0-9a-f:.]+\])(?::\d{1,5})?$/i;

export function asalPermintaan(h: Headers, cadangan?: string): string {
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  const proto = (h.get("x-forwarded-proto") ?? "").split(",")[0].trim().toLowerCase();
  if (host && POLA_HOST.test(host) && !/^0\.0\.0\.0(?::|$)/.test(host)) return `${proto === "https" ? "https" : "http"}://${host}`;
  return cadangan ?? "http://localhost:3000";
}

/** Path tujuan setelah login: hanya path relatif di situs ini (mencegah open redirect), selain itu /admin. */
export function tujuanAman(callbackUrl: unknown, bawaan = "/admin"): string {
  const t = typeof callbackUrl === "string" ? callbackUrl.trim() : "";
  return t.startsWith("/") && !t.startsWith("//") && !t.startsWith("/\\") ? t : bawaan;
}

/** URL halaman login lengkap (di alamat yang sedang dipakai) yang kembali ke `kembaliKe` setelah berhasil masuk. */
export function urlLogin(h: Headers, kembaliKe: string, cadangan?: string): URL {
  const u = new URL("/login", asalPermintaan(h, cadangan));
  u.searchParams.set("callbackUrl", tujuanAman(kembaliKe));
  return u;
}

/** Normalisasi alamat isian (http/https saja) → origin + path tanpa garis miring akhir; null bila tidak valid. */
export function normalAlamat(calon: string | null | undefined): string | null {
  if (!calon) return null;
  try {
    const u = new URL(calon);
    if (u.protocol === "https:" || u.protocol === "http:") return `${u.origin}${u.pathname.replace(/\/+$/, "")}`;
  } catch { /* bukan URL */ }
  return null;
}

/** Alamat STARS yang ditanam di QR alat: isian formulir → STARS_URL_PUBLIK → alamat yang sedang dibuka. */
export function alamatQr(h: Headers, isian?: string | null, cadangan?: string): string {
  return normalAlamat(isian) ?? normalAlamat(process.env.STARS_URL_PUBLIK) ?? asalPermintaan(h, cadangan);
}

/**
 * Alamat publik EMAS untuk isi QR alat dan pesan pemeliharaan (sejak 23 Des 2026, tahap 1b pemisahan EMAS):
 * EMAS_URL_PUBLIK → host pertama di IMMS_HOST (https). null bila EMAS tidak dikonfigurasi.
 */
export function alamatEmasPublik(): string | null {
  const env = normalAlamat(process.env.EMAS_URL_PUBLIK);
  if (env) return env;
  const d = (process.env.IMMS_HOST ?? "").toLowerCase().split(",").map((x) => x.trim()).find((x) => x && POLA_HOST.test(x) && !x.includes(":"));
  return d ? `https://${d}` : null;
}

/** Alamat yang ditanam di QR ALAT: isian formulir → alamat EMAS → STARS_URL_PUBLIK → alamat yang sedang dibuka. */
export function alamatQrAlat(h: Headers, isian?: string | null, cadangan?: string): string {
  return normalAlamat(isian) ?? alamatEmasPublik() ?? alamatQr(h, null, cadangan);
}

/** Tautan formulir Lapor Kerusakan yang langsung terisi alat tersebut (isi QR label lama — tetap dilayani). */
export const tautanLapor = (alamat: string, kode: string) => `${alamat.replace(/\/+$/, "")}/lapor?alat=${encodeURIComponent(kode)}`;
/** Isi QR satu alat (sejak 13 Nov 2026): halaman detail inventaris alat, berisi tombol Lapor Kerusakan. */
export const tautanAlat = (alamat: string, kode: string) => `${alamat.replace(/\/+$/, "")}/alat?kode=${encodeURIComponent(kode)}`;

/**
 * Alamat EMAS untuk tautan di dokumen (QR verifikasi, lacak laporan): host EMAS yang sedang dibuka,
 * atau host pertama di IMMS_HOST bila dokumen dibuka dari alamat lain. null bila EMAS tidak dikonfigurasi.
 */
export function alamatEmas(h: Headers): string | null {
  const daftar = (process.env.IMMS_HOST ?? "").toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim().toLowerCase();
  const nama = host.split(":")[0];
  if (host && POLA_HOST.test(host) && (daftar.some((d) => (d.includes(":") ? host === d : nama === d)) || /^(imms|cmms|emas)\./.test(nama))) return asalPermintaan(h);
  const d = daftar.find((x) => POLA_HOST.test(x) && !x.includes(":"));
  return d ? `https://${d}` : null;
}
