/**
 * Klien HTTP SIMGPS (Laravel, sesi cookie + CSRF). HANYA-BACA:
 *  - GET hanya ke path di ALLOWLIST_GET; POST hanya login & logout. Path lain → galat sebelum request dikirim.
 *  - 1 request bersamaan, jeda ±1 detik, timeout 60 detik, ulang 3× dengan backoff.
 *  - Sesi kedaluwarsa (diarahkan ke /login atau status 419) → login ulang sekali lalu ulangi.
 * Kredensial hanya dari env (SIMGPS_BASE_URL, SIMGPS_USERNAME, SIMGPS_PASSWORD) dan tidak pernah dicatat.
 */
import * as cheerio from "cheerio";

export const USER_AGENT = "STARS-Sync/1.0 (RSUD Cipayung)";

/** Path GET yang boleh diakses (dicocokkan persis pada pathname). */
export const ALLOWLIST_GET = new Set([
  "/", "/user/login", "/user/dashboard",
  "/inventory/export", "/inventory/export-rekap-semua", "/inventory/export-riwayat-kalibrasi",
  "/record/export/raw", "/maintenance/schedule/export",
  "/maintenance", "/inspection", "/complain", "/condition",
]);
export const ALLOWLIST_POST = new Set(["/user/login", "/user/logout", "/logout"]);
/** Unduhan dokumen (GET, angka saja): sertifikat & laporan kalibrasi, lembar kerja (IPM) preventive. */
export const POLA_GET_DOKUMEN = [/^\/record\/download\/(certificate|report)\/\d+$/, /^\/maintenance\/form\/\d+$/];

export class SimgpsDilarang extends Error {}
export class SimgpsLoginGagal extends Error {}

/** Lempar galat bila metode/path tidak diizinkan. Dipanggil untuk SETIAP request (termasuk tujuan redirect). */
export function cekIzin(method: string, url: URL, base: URL) {
  if (url.origin !== base.origin) throw new SimgpsDilarang(`Host lain tidak diizinkan: ${url.origin}`);
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const m = method.toUpperCase();
  if (m === "GET" && (ALLOWLIST_GET.has(p) || POLA_GET_DOKUMEN.some((r) => r.test(p)))) return;
  if (m === "POST" && ALLOWLIST_POST.has(p)) return;
  throw new SimgpsDilarang(`Request ${m} ${p} ke SIMGPS tidak diizinkan (hanya-baca).`);
}

/** Respons dianggap "sesi habis" bila 419 atau diarahkan ke halaman login. */
export function sesiHabis(status: number, location: string | null, urlAkhir?: string) {
  if (status === 419) return true;
  if (status >= 300 && status < 400 && location && /\/login\b/.test(location)) return true;
  return !!urlAkhir && /\/login\b/.test(new URL(urlAkhir).pathname);
}

export type Unduhan = { body: Buffer; contentType: string; url: string };

/** Antarmuka yang dipakai sync.ts — bisa diganti klien tiruan (fixture) saat uji. */
export interface SumberSimgps {
  get(path: string, query?: Record<string, string>): Promise<Unduhan>;
  logout(): Promise<void>;
}

type Opsi = { baseUrl: string; username: string; password: string; jedaMs?: number; timeoutMs?: number; ulang?: number; fetchFn?: typeof fetch; log?: (s: string) => void };

export class SimgpsClient implements SumberSimgps {
  private base: URL;
  private jar = new Map<string, string>();
  private terakhir = 0;
  private antre: Promise<unknown> = Promise.resolve();
  private masuk = false;
  private f: typeof fetch;

  constructor(private o: Opsi) {
    this.base = new URL(o.baseUrl.replace(/\/+$/, "") + "/");
    if (this.base.protocol !== "https:" && !/^(localhost|127\.)/.test(this.base.hostname) && process.env.SIMGPS_IZINKAN_HTTP !== "1") throw new Error("SIMGPS_BASE_URL harus https.");
    this.f = o.fetchFn ?? fetch;
  }

  static dariEnv(log?: (s: string) => void) {
    const baseUrl = process.env.SIMGPS_BASE_URL, username = process.env.SIMGPS_USERNAME, password = process.env.SIMGPS_PASSWORD;
    if (!baseUrl || !username || !password) throw new Error("Isi SIMGPS_BASE_URL, SIMGPS_USERNAME, dan SIMGPS_PASSWORD di .env.");
    return new SimgpsClient({ baseUrl, username, password, log });
  }

  private cookie() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "); }
  private simpanCookie(h: Headers) {
    const daftar = typeof (h as Headers & { getSetCookie?: () => string[] }).getSetCookie === "function" ? (h as Headers & { getSetCookie: () => string[] }).getSetCookie() : (h.get("set-cookie") ?? "").split(/,(?=\s*[A-Za-z0-9_-]+=)/);
    for (const c of daftar) {
      const [nv] = c.split(";"); const i = nv.indexOf("=");
      if (i > 0) { const k = nv.slice(0, i).trim(), v = nv.slice(i + 1).trim(); if (/max-age=0|expires=Thu, 01 Jan 1970/i.test(c)) this.jar.delete(k); else this.jar.set(k, v); }
    }
  }

  /** Satu request mentah (tanpa ikut redirect otomatis): urut, berjeda, timeout, ulang. */
  private async kirim(method: "GET" | "POST", url: URL, body?: URLSearchParams): Promise<Response> {
    cekIzin(method, url, this.base);
    const jalan = async () => {
      const ulang = this.o.ulang ?? 3;
      for (let n = 0; ; n++) {
        const tunggu = this.terakhir + (this.o.jedaMs ?? 1000) - Date.now();
        if (tunggu > 0) await new Promise((r) => setTimeout(r, tunggu));
        this.terakhir = Date.now();
        try {
          const headers: Record<string, string> = { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,*/*" };
          const ck = this.cookie(); if (ck) headers.Cookie = ck;
          if (body) headers["Content-Type"] = "application/x-www-form-urlencoded";
          const xsrf = this.jar.get("XSRF-TOKEN"); if (method === "POST" && xsrf) headers["X-XSRF-TOKEN"] = decodeURIComponent(xsrf);
          const r = await this.f(url, { method, headers, body, redirect: "manual", signal: AbortSignal.timeout(this.o.timeoutMs ?? 60_000) });
          this.simpanCookie(r.headers);
          if ((r.status >= 500 || r.status === 429) && n < ulang) { await r.arrayBuffer().catch(() => null); await new Promise((x) => setTimeout(x, 2000 * 2 ** n)); continue; }
          return r;
        } catch (e) {
          if (e instanceof SimgpsDilarang || n >= ulang) throw e;
          await new Promise((x) => setTimeout(x, 2000 * 2 ** n));
        }
      }
    };
    const p = this.antre.then(jalan, jalan);
    this.antre = p.catch(() => null);
    return p;
  }

  /** GET dengan mengikuti redirect (maks. 5), setiap tujuan juga diperiksa allowlist. */
  private async ambil(url: URL): Promise<{ r: Response; url: URL }> {
    let u = url;
    for (let i = 0; i < 6; i++) {
      const r = await this.kirim("GET", u);
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) {
        await r.arrayBuffer().catch(() => null);
        const lok = new URL(r.headers.get("location")!, u);
        if (/\/login\b/.test(lok.pathname) && !/\/login\b/.test(url.pathname)) return { r: new Response(null, { status: 302, headers: { location: lok.href } }), url: lok };
        u = lok; continue;
      }
      return { r, url: u };
    }
    throw new Error("Terlalu banyak redirect dari SIMGPS.");
  }

  async login() {
    this.jar.clear();
    const { r, url } = await this.ambil(new URL("user/login", this.base));
    if (!r.ok) throw new SimgpsLoginGagal(`Halaman login SIMGPS menjawab ${r.status}.`);
    const f = bacaFormLogin(await r.text());
    if (!f) throw new SimgpsLoginGagal("Form login SIMGPS tidak ditemukan (struktur halaman berubah?).");
    const aksi = new URL(f.action || url.href, url);
    const isi = new URLSearchParams(f.tersembunyi);
    isi.set(f.namaUser, this.o.username); isi.set(f.namaSandi, this.o.password);
    if (f.ingat) isi.set(f.ingat, "on");
    const p = await this.kirim("POST", aksi, isi);
    await p.arrayBuffer().catch(() => null);
    const lok = p.headers.get("location");
    if (p.status === 419) throw new SimgpsLoginGagal("Login SIMGPS ditolak (CSRF/419).");
    if (!(p.status >= 300 && p.status < 400) || !lok || /\/login\b/.test(new URL(lok, aksi).pathname)) throw new SimgpsLoginGagal("Login SIMGPS gagal — periksa SIMGPS_USERNAME/SIMGPS_PASSWORD.");
    this.masuk = true;
    this.o.log?.(`login SIMGPS berhasil (→ ${new URL(lok, aksi).pathname})`);
  }

  async get(path: string, query?: Record<string, string>): Promise<Unduhan> {
    const url = new URL(path.replace(/^\//, ""), this.base);
    for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, v);
    cekIzin("GET", url, this.base); // tolak lebih awal, bahkan sebelum login
    if (!this.masuk) await this.login();
    for (let coba = 0; coba < 2; coba++) {
      const { r, url: akhir } = await this.ambil(url);
      if (sesiHabis(r.status, r.headers.get("location"), akhir.href) || (r.ok && halamanLogin(r))) {
        if (coba === 0) { this.o.log?.("sesi SIMGPS habis, login ulang"); await this.login(); continue; }
        throw new SimgpsLoginGagal("Sesi SIMGPS terus kedaluwarsa setelah login ulang.");
      }
      if (!r.ok) throw new Error(`SIMGPS ${url.pathname} menjawab ${r.status}.`);
      return { body: Buffer.from(await r.arrayBuffer()), contentType: r.headers.get("content-type") ?? "", url: akhir.href };
    }
    throw new Error("tidak terjangkau");
  }

  async logout() {
    if (!this.masuk) return;
    try {
      const token = this.jar.get("XSRF-TOKEN");
      const r = await this.kirim("POST", new URL("user/logout", this.base), new URLSearchParams(token ? { _token: decodeURIComponent(token) } : {}));
      await r.arrayBuffer().catch(() => null);
    } catch { /* abaikan */ }
    this.masuk = false;
  }
}

/** Respons HTML 200 yang ternyata halaman login (beberapa Laravel tidak redirect). Hanya memeriksa content-type. */
function halamanLogin(r: Response) {
  return /\/login\b/.test(new URL(r.url || "http://x/").pathname) && (r.headers.get("content-type") ?? "").includes("html");
}

/** Cari form yang memiliki input password; kembalikan nama field (tidak berasumsi "email"/"username"). */
export function bacaFormLogin(html: string) {
  const $ = cheerio.load(html);
  const form = $("form").filter((_, el) => $(el).find('input[type="password"]').length > 0).first();
  if (!form.length) return null;
  const tersembunyi: Record<string, string> = {};
  form.find('input[type="hidden"]').each((_, el) => { const n = $(el).attr("name"); if (n) tersembunyi[n] = $(el).attr("value") ?? ""; });
  const namaSandi = form.find('input[type="password"]').first().attr("name");
  const user = form.find("input").filter((_, el) => { const t = ($(el).attr("type") ?? "text").toLowerCase(); return ["text", "email"].includes(t) && !!$(el).attr("name"); }).first();
  const namaUser = user.attr("name");
  if (!namaSandi || !namaUser) return null;
  const ingat = form.find('input[type="checkbox"][name="remember"]').attr("name") ?? null;
  return { action: form.attr("action") ?? "", tersembunyi, namaUser, namaSandi, ingat };
}
