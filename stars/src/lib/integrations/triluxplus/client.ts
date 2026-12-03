/**
 * Klien HTTP TRILUX CMMS PLUS (calibramed.cloud, Yii, sesi cookie). HANYA-BACA:
 *  - POST hanya /site/login. GET hanya ke path yang cocok POLA_GET (daftar inventaris, info aset, info pemeliharaan,
 *    Pustaka Digital: pohon folder, isi folder, dan berkas PDF/JPG/PNG di /storages/<n>/docs/sertifikat/…).
 *    Path lain (termasuk /notif/readall yang menandai notifikasi terbaca, dan /site/logout) ditolak sebelum dikirim.
 *  - 1 request bersamaan, jeda ±1 detik, timeout 60 detik, ulang 3× dengan backoff.
 *  - Diarahkan ke /site/login atau menerima halaman login → login ulang sekali.
 * Kredensial hanya dari env (TRILUXPLUS_BASE_URL, TRILUXPLUS_USERNAME, TRILUXPLUS_PASSWORD) dan tidak pernah dicatat.
 * Situs ini hanya melayani http: kredensial terkirim tanpa enkripsi — pakai akun khusus sinkron.
 */
import { halamanLoginTp } from "./parse";

export const USER_AGENT_TP = "STARS-Sync/1.0 (RSUD Cipayung)";
export const POLA_GET = [
  /^\/site\/login$/, /^\/inventarisr\/list$/, /^\/info\/asset\/\d+$/, /^\/info\/pemeliharaan\/\d+$/,
  /^\/storage\/default\/index$/, /^\/storage\/folder\/view\/if\/\d+$/, /^\/storages\/\d+\/docs\/sertifikat\/[^?#]+\.(pdf|jpe?g|png)$/i,
];
const KUERI_BOLEH = new Set(["t", "InventoryModel_page", "id", "p"]);

export class TpDilarang extends Error {}
export class TpLoginGagal extends Error {}

export function cekIzinTp(method: string, url: URL, base: URL) {
  if (url.origin !== base.origin) throw new TpDilarang(`Host lain tidak diizinkan: ${url.origin}`);
  const p = url.pathname.replace(/\/+$/, "") || "/";
  const m = method.toUpperCase();
  if (m === "POST" && p === "/site/login") return;
  if (m === "GET" && POLA_GET.some((r) => r.test(p)) && [...url.searchParams.keys()].every((k) => KUERI_BOLEH.has(k))) return;
  throw new TpDilarang(`Request ${m} ${p}${url.search} ke TRILUX CMMS PLUS tidak diizinkan (hanya-baca).`);
}

export interface SumberTp {
  html(path: string, query?: Record<string, string>): Promise<string>;
  /** Unduh berkas (GET) — URL absolut se-origin atau path. */
  berkas?(url: string): Promise<{ body: Buffer; contentType: string }>;
}

type Opsi = { baseUrl: string; username: string; password: string; jedaMs?: number; timeoutMs?: number; ulang?: number; fetchFn?: typeof fetch; log?: (s: string) => void };

export class TriluxPlusClient implements SumberTp {
  private base: URL;
  private jar = new Map<string, string>();
  private terakhir = 0;
  private antre: Promise<unknown> = Promise.resolve();
  private masuk = false;
  private f: typeof fetch;

  constructor(private o: Opsi) {
    this.base = new URL(o.baseUrl.replace(/\/+$/, "") + "/");
    if (!/^https?:$/.test(this.base.protocol)) throw new Error("TRILUXPLUS_BASE_URL harus http(s).");
    this.f = o.fetchFn ?? fetch;
  }

  static dariEnv(log?: (s: string) => void) {
    const baseUrl = process.env.TRILUXPLUS_BASE_URL, username = process.env.TRILUXPLUS_USERNAME, password = process.env.TRILUXPLUS_PASSWORD;
    if (!baseUrl || !username || !password) throw new Error("Isi TRILUXPLUS_BASE_URL, TRILUXPLUS_USERNAME, dan TRILUXPLUS_PASSWORD di .env.");
    return new TriluxPlusClient({ baseUrl, username, password, log });
  }

  private cookie() { return [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "); }
  private simpanCookie(h: Headers) {
    const daftar = typeof (h as Headers & { getSetCookie?: () => string[] }).getSetCookie === "function" ? (h as Headers & { getSetCookie: () => string[] }).getSetCookie() : (h.get("set-cookie") ?? "").split(/,(?=\s*[A-Za-z0-9_-]+=)/);
    for (const c of daftar) { const [nv] = c.split(";"); const i = nv.indexOf("="); if (i > 0) this.jar.set(nv.slice(0, i).trim(), nv.slice(i + 1).trim()); }
  }

  private async kirim(method: "GET" | "POST", url: URL, body?: URLSearchParams): Promise<Response> {
    cekIzinTp(method, url, this.base);
    const jalan = async () => {
      const ulang = this.o.ulang ?? 3;
      for (let n = 0; ; n++) {
        const tunggu = this.terakhir + (this.o.jedaMs ?? 1000) - Date.now();
        if (tunggu > 0) await new Promise((r) => setTimeout(r, tunggu));
        this.terakhir = Date.now();
        try {
          const headers: Record<string, string> = { "User-Agent": USER_AGENT_TP, Accept: "text/html,*/*" };
          const ck = this.cookie(); if (ck) headers.Cookie = ck;
          if (body) headers["Content-Type"] = "application/x-www-form-urlencoded";
          const r = await this.f(url, { method, headers, body, redirect: "manual", signal: AbortSignal.timeout(this.o.timeoutMs ?? 60_000) });
          this.simpanCookie(r.headers);
          if ((r.status >= 500 || r.status === 429) && n < ulang) { await r.arrayBuffer().catch(() => null); await new Promise((x) => setTimeout(x, 2000 * 2 ** n)); continue; }
          return r;
        } catch (e) {
          if (e instanceof TpDilarang || n >= ulang) throw e;
          await new Promise((x) => setTimeout(x, 2000 * 2 ** n));
        }
      }
    };
    const p = this.antre.then(jalan, jalan);
    this.antre = p.catch(() => null);
    return p;
  }

  /** GET mengikuti redirect (maks. 5); tujuan redirect juga diperiksa. Diarahkan ke login → kembalikan penanda. */
  private async ambil(url: URL): Promise<{ r: Response | null; keLogin: boolean }> {
    let u = url;
    for (let i = 0; i < 6; i++) {
      const lokasi = (r: Response) => r.headers.get("location");
      const r = await this.kirim("GET", u);
      if (r.status >= 300 && r.status < 400 && lokasi(r)) {
        await r.arrayBuffer().catch(() => null);
        const lok = new URL(lokasi(r)!, u);
        if (/\/site\/login$/.test(lok.pathname)) return { r: null, keLogin: true };
        u = lok; continue;
      }
      return { r, keLogin: false };
    }
    throw new Error("Terlalu banyak redirect dari TRILUX CMMS PLUS.");
  }

  async login() {
    this.jar.clear();
    const { r } = await this.ambil(new URL("site/login", this.base));
    if (!r?.ok) throw new TpLoginGagal(`Halaman login TRILUX CMMS PLUS menjawab ${r?.status ?? "redirect"}.`);
    await r.text();
    const isi = new URLSearchParams({ "LoginForm[username]": this.o.username, "LoginForm[password]": this.o.password });
    const p = await this.kirim("POST", new URL("site/login", this.base), isi);
    await p.arrayBuffer().catch(() => null);
    const lok = p.headers.get("location");
    if (!(p.status >= 300 && p.status < 400) || !lok || /\/site\/login/.test(new URL(lok, this.base).pathname)) throw new TpLoginGagal("Login TRILUX CMMS PLUS gagal — periksa TRILUXPLUS_USERNAME/TRILUXPLUS_PASSWORD.");
    this.masuk = true;
    this.o.log?.("login TRILUX CMMS PLUS berhasil");
  }

  async html(path: string, query?: Record<string, string>): Promise<string> {
    const url = new URL(path.replace(/^\//, ""), this.base);
    for (const [k, v] of Object.entries(query ?? {})) url.searchParams.set(k, v);
    cekIzinTp("GET", url, this.base);
    if (!this.masuk) await this.login();
    for (let coba = 0; coba < 2; coba++) {
      const { r, keLogin } = await this.ambil(url);
      const teks = r ? await r.text() : "";
      if (keLogin || halamanLoginTp(teks)) {
        if (coba === 0) { this.o.log?.("sesi TRILUX CMMS PLUS habis, login ulang"); await this.login(); continue; }
        throw new TpLoginGagal("Sesi TRILUX CMMS PLUS terus kedaluwarsa setelah login ulang.");
      }
      if (!r!.ok) throw new Error(`TRILUX CMMS PLUS ${url.pathname} menjawab ${r!.status}.`);
      return teks;
    }
    throw new Error("tidak terjangkau");
  }

  async berkas(alamat: string): Promise<{ body: Buffer; contentType: string }> {
    const url = new URL(alamat.startsWith("http") ? alamat : alamat.replace(/^\//, ""), this.base);
    cekIzinTp("GET", url, this.base);
    if (!this.masuk) await this.login();
    for (let coba = 0; coba < 2; coba++) {
      const { r, keLogin } = await this.ambil(url);
      if (keLogin) { if (coba === 0) { await this.login(); continue; } throw new TpLoginGagal("Sesi TRILUX CMMS PLUS terus kedaluwarsa setelah login ulang."); }
      if (!r!.ok) { await r!.arrayBuffer().catch(() => null); throw new Error(`TRILUX CMMS PLUS ${url.pathname} menjawab ${r!.status}.`); }
      return { body: Buffer.from(await r!.arrayBuffer()), contentType: r!.headers.get("content-type") ?? "" };
    }
    throw new Error("tidak terjangkau");
  }
}
